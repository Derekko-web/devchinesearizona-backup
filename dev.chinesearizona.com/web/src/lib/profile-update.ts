import 'server-only';

import { PostgrestClient } from '@supabase/postgrest-js';

import { stripMarkup } from '@/lib/business-basics';
import { getDataServiceClient, isLocalDirectory } from '@/lib/directory-database';
import { isReadOnlyDirectory } from '@/lib/directory-mode';

type Profile = {
  action: 'profile';
  username: string;
  firstName: string;
  lastName: string;
  aboutMe: string;
  avatarUrl: string;
  website: string;
};
type Change = Profile | { action: 'password'; password: string } | { action: 'email'; email: string };

function safeLink(input: string) {
  if (!input) return true;
  try {
    const url = new URL(input);
    return input.length <= 2048 && /^https?:\/\//i.test(input) && !url.username && !url.password &&
      !/[\s\\]/.test(input);
  } catch {
    return false;
  }
}

export function parseProfileChange(body: Record<string, unknown> | null): Change | null {
  if (!body) return null;
  const exact = (...keys: string[]) => Object.keys(body).length === keys.length + 1 &&
    keys.every((key) => typeof body[key] === 'string');

  if (body.action === 'password' && exact('password')) {
    const password = body.password as string;
    return password.length >= 6 && password.length <= 1024 ? { action: 'password', password } : null;
  }
  if (body.action === 'email' && exact('email')) {
    const email = (body.email as string).trim();
    return email.length <= 254 && /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email) ? { action: 'email', email } : null;
  }
  if (body.action !== 'profile' ||
      !exact('username', 'firstName', 'lastName', 'aboutMe', 'avatarUrl', 'website')) return null;
  const change = body as Profile;
  const { username, firstName, lastName, aboutMe, website, avatarUrl } = change;
  if (username.length > 80 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(username) ||
      firstName.length > 100 || lastName.length > 100 || aboutMe.length > 2000 ||
      [firstName, lastName, aboutMe, website, avatarUrl].some((text) => stripMarkup(text) !== text) ||
      /[\r\n\t]/.test(firstName + lastName) || !safeLink(website) || !safeLink(avatarUrl)) return null;
  return { action: 'profile', username, firstName: firstName.trim(), lastName: lastName.trim(),
    aboutMe: aboutMe.trim(), avatarUrl, website };
}

type Account = { origin: string; publicKey: string; token: string; userId: string };

// The session has already been validated. Use the same user token for Auth,
// including when a form sign-in established only the HTTP-only session cookies.
async function updateAccount(account: Account, payload: object) {
  const response = await fetch(account.origin + '/auth/v1/user', {
    method: 'PUT',
    headers: { apikey: account.publicKey, authorization: 'Bearer ' + account.token, 'content-type': 'application/json' },
    body: JSON.stringify(payload), redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) {
    await response.body?.cancel();
    return false;
  }
  return (await response.json())?.id === account.userId;
}

export async function updateProfile(account: Account, change: Change) {
  if (isReadOnlyDirectory()) return 'unavailable';
  if (change.action !== 'profile') {
    const fields = change.action === 'email' ? { email: change.email } : { password: change.password };
    return await updateAccount(account, fields) ? 'saved' : 'rejected';
  }

  // Public-key-only hosted installations retain the existing authenticated
  // RLS path. A missing local socket must never activate a hosted fallback.
  const client = getDataServiceClient() ?? (!isLocalDirectory() && !process.env.NEXT_PUBLIC_AUTH_ORIGIN
    ? new PostgrestClient(account.origin + '/rest/v1', {
        headers: { apikey: account.publicKey, Authorization: 'Bearer ' + account.token },
      })
    : null);
  if (!client) return 'unavailable';

  const { data: old, error: lookupError } = await client.from('profiles')
    .select('id,auth_user_id,name,name_zh_tw,bio_en,bio_zh_tw')
    .eq('auth_user_id', account.userId).maybeSingle();
  if (lookupError || !old?.id || old.auth_user_id !== account.userId) return 'unavailable';

  const { username, firstName, lastName, aboutMe, avatarUrl, website } = change;
  const name = `${firstName} ${lastName}`.trim() || username;
  // Leave separately translated fields untouched. No client can submit a
  // role, target ID or replacement translation through this form.
  const { data, error } = await client.from('profiles').update({
    slug: username, name, bio_en: aboutMe,
    ...(!old.name_zh_tw || old.name_zh_tw === old.name ? { name_zh_tw: name } : {}),
    ...(!old.bio_zh_tw || old.bio_zh_tw === old.bio_en ? { bio_zh_tw: aboutMe } : {}),
  }).eq('auth_user_id', account.userId).eq('id', old.id).select('id').maybeSingle();
  if (error?.code === '23505') return 'taken';
  if (error || data?.id !== old.id) return 'unavailable';

  const synced = await updateAccount(account, { data: {
    avatar_url: avatarUrl || null, picture: avatarUrl || null, first_name: firstName || null,
    last_name: lastName || null, full_name: name, name, username, website: website || null,
  } }).catch(() => false);
  return synced ? 'saved' : 'partial';
}
