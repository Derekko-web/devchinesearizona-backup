import { NextRequest, NextResponse } from 'next/server';

import { requireApiUser, withApiAuthSession } from '@/lib/api-auth';
import { BusinessBasicsError, BusinessBasicsMissingError } from '@/lib/business-basics';
import { updateBusinessBasicsForProfile } from '@/lib/directory-owner';
import { resolveLocale } from '@/lib/i18n';
import { checkRateLimit } from '@/lib/rate-limit';
import { getClientAddress } from '@/lib/request-url';

// Saves a listing's phone, website, opening hours and descriptions (#576).
// Only the approved owner of the listing, or an admin or moderator.
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const locale = resolveLocale(request.headers.get('x-locale') ?? undefined);
  const zh = locale === 'zh';
  const auth = await requireApiUser(request, locale, zh ? '更新商家資料' : 'update listing details');
  if (auth.response) {
    return auth.response;
  }

  const json = (body: unknown, init?: ResponseInit) => withApiAuthSession(NextResponse.json(body, init), auth);

  if (!auth.profile?.id) {
    return json(
      { message: zh ? '目前無法載入你的商家帳號。' : 'Unable to load your business account right now.' },
      { status: 503 }
    );
  }

  if (!checkRateLimit(`directory-business-basics:${getClientAddress(request)}`, 20, 60_000)) {
    return json(
      { message: zh ? '更新太頻繁，請稍候再試。' : 'Too many updates. Please wait a minute and try again.' },
      { status: 429 }
    );
  }

  const { slug } = await params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    body = null;
  }

  if (!slug || !body || typeof body !== 'object' || Array.isArray(body)) {
    return json({ message: zh ? '缺少商家資料。' : 'Missing listing details.' }, { status: 400 });
  }

  try {
    const result = await updateBusinessBasicsForProfile({
      businessSlug: slug,
      basics: body as Record<string, unknown>,
      locale,
      profileId: auth.profile.id,
      role: auth.profile.role,
    });

    return json({
      businessSlug: result.businessSlug,
      basics: result.basics,
      message: zh ? '商家資料已儲存，公開頁面已更新。' : 'Saved. Your public page now shows these details.',
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : zh ? '目前無法儲存商家資料。' : 'Unable to save your listing details right now.';
    const status =
      error instanceof BusinessBasicsMissingError ? 400 : error instanceof BusinessBasicsError ? 422 : 400;
    return json({ message }, { status });
  }
}
