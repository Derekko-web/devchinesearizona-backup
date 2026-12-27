'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { FormEvent } from 'react';
import { useState } from 'react';

import { withLocale } from '@/lib/routing';
import type { Locale } from '@/lib/types';
import { useAuth } from './AuthProvider';

type ProfileSettingsTab = 'profile' | 'email';
type StatusTone = 'error' | 'info' | 'success';
type StatusState = {
  message: string;
  tone: StatusTone;
};

export type ProfileSettingsInitialData = {
  aboutMe: string;
  avatarUrl: string;
  email: string;
  firstName: string;
  lastName: string;
  emailDelivery: boolean;
  userId: string;
  username: string;
  website: string;
};

function normalizeUsername(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function isValidUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return /^https?:\/\//i.test(value) && !url.username && !url.password && !/[\s\\]/.test(value);
  } catch {
    return false;
  }
}

function statusClasses(tone: StatusTone): string {
  if (tone === 'error') {
    return 'border-rose-200 bg-rose-50 text-rose-700';
  }

  if (tone === 'success') {
    return 'border-emerald-200 bg-emerald-50 text-emerald-700';
  }

  return 'border-[#dcc7a3] bg-[#fbf6ec] text-[#7d6036]';
}

function inputClasses(readOnly = false): string {
  return [
    'w-full border px-4 py-3 text-lg text-slate-800 outline-none transition',
    readOnly ? 'border-[#ded7cb] bg-[#f7f4ef] text-slate-500' : 'border-[#d8d1c4] bg-white focus:border-[#c9ab77]',
  ].join(' ');
}

function SettingsFieldLabel({
  hint,
  title,
}: {
  hint?: string;
  title: string;
}) {
  return (
    <label className="mb-2 block text-[13px] font-semibold uppercase tracking-[0.14em] text-slate-800">
      <span>{title}</span>
      {hint ? <span className="ml-3 font-medium tracking-[0.12em] text-slate-500">{hint}</span> : null}
    </label>
  );
}

export function ProfileSettingsPageClient({
  initialData,
  locale,
}: {
  initialData: ProfileSettingsInitialData;
  locale: Locale;
}) {
  const router = useRouter();
  const { refreshUser } = useAuth();
  const { email: currentEmail, username: currentUsername, emailDelivery } = initialData;
  const [activeTab, setActiveTab] = useState<ProfileSettingsTab>('profile');
  const [busyAction, setBusyAction] = useState<'profile' | 'email' | 'password' | null>(null);
  const [status, setStatus] = useState<StatusState | null>(null);
  const [profileForm, setProfileForm] = useState({
    aboutMe: initialData.aboutMe,
    avatarUrl: initialData.avatarUrl,
    firstName: initialData.firstName,
    lastName: initialData.lastName,
    username: currentUsername,
    website: initialData.website,
  });
  const [emailForm, setEmailForm] = useState({
    nextEmail: '',
  });
  const [passwordForm, setPasswordForm] = useState({
    confirmPassword: '',
    newPassword: '',
  });
  const cancelHref = withLocale(locale, '/dashboard');
  const previewHandle = normalizeUsername(profileForm.username) || currentUsername || 'member';
  const avatarUrl = profileForm.avatarUrl.trim();
  const avatarInitial = (previewHandle.charAt(0) || 'm').toUpperCase();

  async function save(action: 'profile' | 'email' | 'password', fields: Record<string, string>) {
    if (busyAction) return false;
    setBusyAction(action);
    setStatus(null);
    const zh = locale === 'zh';
    let result = 'unavailable';
    try {
      const response = await fetch('/api/auth/profile', {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json', 'x-account-id': initialData.userId },
        body: JSON.stringify({ action, ...fields }),
      });
      const payload = await response.json();
      if (response.ok && payload?.result === 'saved') return true;
      result = payload?.result;
    } catch {
      // The response could have been interrupted after either write.
    } finally {
      setBusyAction(null);
    }
    const errors: Record<string, string> = {
      taken: zh ? '這個使用者名稱已被使用，請換一個。' : 'That username is already taken. Try another one.',
      invalid: zh ? '請檢查欄位內容和長度。' : 'Check the fields and their length, then try again.',
      mail: zh ? '目前暫停變更 Email。' : 'Email changes are paused.',
      partial: zh ? '個人資料已儲存，但帳號資訊未完全同步。請重新整理後再試。' :
        'Your profile was saved, but the account details did not fully sync. Refresh and try again.',
      rate: zh ? '操作太頻繁，請稍後再試。' : 'Please wait a minute before trying again.',
      rejected: zh ? '帳號變更未完成，請確認資料後重新登入。' : 'The account change failed. Check your details and sign in again.',
    };
    const problem = result === 'session' || result === 'forbidden'
      ? (zh ? '登入狀態已變更，請重新登入。' : 'Your session changed. Please sign in again.')
      : (Object.hasOwn(errors, result) && errors[result]) ||
        (zh ? '無法確認變更，請重新整理後再試。' : 'Unable to confirm the change. Refresh and try again.');
    setStatus({ message: problem, tone: 'error' });
    return false;
  }

  async function handleProfileSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const normalizedUsername = normalizeUsername(profileForm.username);
    if (!normalizedUsername) {
      setStatus({
        message:
          locale === 'zh'
            ? '請輸入使用者名稱。'
            : 'Please add a username.',
        tone: 'error',
      });
      return;
    }

    if (profileForm.website.trim() && !isValidUrl(profileForm.website.trim())) {
      setStatus({
        message:
          locale === 'zh'
            ? '網站網址需要以 http:// 或 https:// 開頭。'
            : 'Website URLs must start with http:// or https://.',
        tone: 'error',
      });
      return;
    }

    if (avatarUrl && !isValidUrl(avatarUrl)) {
      setStatus({
        message:
          locale === 'zh'
            ? '頭像網址需要以 http:// 或 https:// 開頭。'
            : 'Avatar URLs must start with http:// or https://.',
        tone: 'error',
      });
      return;
    }

    const next = { ...profileForm, username: normalizedUsername, website: profileForm.website.trim(), avatarUrl };
    if (!(await save('profile', next))) return;
    setProfileForm(next);
    void refreshUser(initialData.userId).catch(() => {});
    setStatus({
      message:
        locale === 'zh'
          ? '個人資料已更新。'
          : 'Your profile has been updated.',
      tone: 'success',
    });
    router.refresh();
  }

  async function handleEmailSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const nextEmail = emailForm.nextEmail.trim();
    if (!nextEmail) {
      setStatus({
        message:
          locale === 'zh'
            ? '請輸入新的 email。'
            : 'Please enter a new email address.',
        tone: 'error',
      });
      return;
    }

    if (!emailDelivery || !(await save('email', { email: nextEmail }))) return;
    setEmailForm({ nextEmail: '' });
    setStatus({
      message:
        locale === 'zh'
          ? '已收到 Email 變更申請。請檢查新舊信箱中的確認說明。'
          : 'Email change requested. Check both inboxes for confirmation instructions.',
      tone: 'success',
    });
    router.refresh();
  }

  async function handlePasswordSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (passwordForm.newPassword.length < 6) {
      setStatus({
        message:
          locale === 'zh'
            ? '新密碼至少需要 6 個字元。'
            : 'Your new password must be at least 6 characters long.',
        tone: 'error',
      });
      return;
    }

    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setStatus({
        message:
          locale === 'zh'
            ? '兩次輸入的新密碼不一致。'
            : 'New password and confirmation do not match.',
        tone: 'error',
      });
      return;
    }

    if (!(await save('password', { password: passwordForm.newPassword }))) return;
    setPasswordForm({
      confirmPassword: '',
      newPassword: '',
    });
    setStatus({
      message:
        locale === 'zh'
          ? '密碼已更新。'
          : 'Your password has been updated.',
      tone: 'success',
    });
  }

  return (
    <div className="w-full bg-[linear-gradient(180deg,#f7f3ec_0%,#f8f5ef_36%,#fbfaf7_100%)]">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
        <div className="max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[#9e8459]">
            {locale === 'zh' ? '帳號設定' : 'Account Settings'}
          </p>
          <h1 className="mt-3 text-4xl font-bold tracking-tight text-[#362615] sm:text-5xl">
            {locale === 'zh' ? '編輯你的個人資料' : 'Edit Your Profile'}
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-7 text-[#6d5a45] sm:text-base">
            {locale === 'zh'
              ? '更新站內顯示名稱、個人簡介、Email 設定與密碼。你的使用者名稱會用在帳號選單與未來的公開個人頁。'
              : 'Update how your account appears across the site, refresh your bio and avatar, and manage your email or password in one place.'}
          </p>
        </div>

        <div className="mt-8 flex flex-wrap gap-2 border-b border-[#d9ccb8]">
          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className={`border px-5 py-3 text-sm font-semibold uppercase tracking-[0.14em] transition ${
              activeTab === 'profile'
                ? 'border-[#d0b183] bg-[#d0b183] text-white'
                : 'border-[#d9ccb8] bg-transparent text-[#b49363] hover:bg-[#fbf6ed]'
            }`}
          >
            {locale === 'zh' ? '個人資料' : 'Profile'}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('email')}
            className={`border px-5 py-3 text-sm font-semibold uppercase tracking-[0.14em] transition ${
              activeTab === 'email'
                ? 'border-[#d0b183] bg-[#d0b183] text-white'
                : 'border-[#d9ccb8] bg-transparent text-[#b49363] hover:bg-[#fbf6ed]'
            }`}
          >
            {locale === 'zh' ? 'Email 與密碼' : 'Email and password'}
          </button>
        </div>

        <section className="border border-t-0 border-[#d9ccb8] bg-[rgba(255,252,247,0.9)] px-5 py-6 shadow-[0_18px_60px_rgba(71,50,25,0.08)] sm:px-8 sm:py-8">
          {status ? (
            <div role="status" className={`mb-6 border px-4 py-3 text-sm font-medium ${statusClasses(status.tone)}`}>
              {status.message}
            </div>
          ) : null}

          {activeTab === 'profile' ? (
            <form onSubmit={handleProfileSubmit} className="space-y-10">
              <div className="space-y-6">
                <h2 className="text-4xl font-bold tracking-tight text-[#362615]">
                  {locale === 'zh' ? '必填欄位' : 'Required'}
                </h2>

                <div>
                  <SettingsFieldLabel
                    title={locale === 'zh' ? '使用者名稱' : 'Username'}
                    hint={locale === 'zh' ? '這是站內顯示名稱與未來個人頁網址' : "How you'll be known on the site"}
                  />
                  <input
                    maxLength={80}
                    value={profileForm.username}
                    onChange={(event) =>
                      setProfileForm((current) => ({
                        ...current,
                        username: event.target.value,
                      }))
                    }
                    className={inputClasses()}
                    autoComplete="username"
                  />
                </div>

                <div>
                  <SettingsFieldLabel
                    title={locale === 'zh' ? 'Email' : 'Email'}
                    hint={locale === 'zh' ? '這是我們聯絡你的方式' : 'How we can reach you'}
                  />
                  <input value={currentEmail} readOnly className={inputClasses(true)} />
                </div>

                <div className="border-b border-[#e7ddd0] pb-6">
                  <SettingsFieldLabel title={locale === 'zh' ? '密碼' : 'Password'} />
                  <button
                    type="button"
                    onClick={() => setActiveTab('email')}
                    className="text-sm font-semibold uppercase tracking-[0.14em] text-[#c4a26b] transition-colors hover:text-[#a37c45]"
                  >
                    {locale === 'zh' ? '變更' : 'Change'}
                  </button>
                </div>
              </div>

              <div className="space-y-6">
                <h2 className="text-4xl font-bold tracking-tight text-[#362615]">
                  {locale === 'zh' ? '選填欄位' : 'Optional'}
                </h2>

                <div className="grid gap-6 md:grid-cols-2">
                  <div>
                    <SettingsFieldLabel title={locale === 'zh' ? '名字' : 'First Name'} />
                    <input
                      maxLength={100}
                      value={profileForm.firstName}
                      onChange={(event) =>
                        setProfileForm((current) => ({
                          ...current,
                          firstName: event.target.value,
                        }))
                      }
                      className={inputClasses()}
                      autoComplete="given-name"
                    />
                  </div>
                  <div>
                    <SettingsFieldLabel title={locale === 'zh' ? '姓氏' : 'Last Name'} />
                    <input
                      maxLength={100}
                      value={profileForm.lastName}
                      onChange={(event) =>
                        setProfileForm((current) => ({
                          ...current,
                          lastName: event.target.value,
                        }))
                      }
                      className={inputClasses()}
                      autoComplete="family-name"
                    />
                  </div>
                </div>

                <div>
                  <SettingsFieldLabel
                    title={locale === 'zh' ? '網站' : 'Website'}
                    hint={locale === 'zh' ? '你的個人網站或社群首頁' : 'Where you live on the internet'}
                  />
                  <input
                    maxLength={2048}
                    value={profileForm.website}
                    onChange={(event) =>
                      setProfileForm((current) => ({
                        ...current,
                        website: event.target.value,
                      }))
                    }
                    className={inputClasses()}
                    placeholder="https://"
                    autoComplete="url"
                  />
                </div>

                <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_13rem] lg:items-start">
                  <div>
                    <SettingsFieldLabel
                      title={locale === 'zh' ? '個人頭像' : 'Profile Image'}
                      hint={locale === 'zh' ? '先貼上圖片網址，之後可再接檔案上傳' : 'Paste an image URL for now'}
                    />
                    <input
                      maxLength={2048}
                      value={profileForm.avatarUrl}
                      onChange={(event) =>
                        setProfileForm((current) => ({
                          ...current,
                          avatarUrl: event.target.value,
                        }))
                      }
                      className={inputClasses()}
                      placeholder="https://images.example.com/avatar.jpg"
                    />
                  </div>
                  <div className="flex justify-start lg:justify-end">
                    <div className="flex h-28 w-28 items-center justify-center overflow-hidden rounded-full border border-[#d9ccb8] bg-[#edf3eb] shadow-sm">
                      {avatarUrl && isValidUrl(avatarUrl) ? (
                        // User-provided remote avatar URLs are not constrained to Next image domains.
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={avatarUrl} referrerPolicy="no-referrer" alt="" className="h-full w-full object-cover" />
                      ) : (
                        <span className="text-3xl font-bold text-[#6f8a60]">{avatarInitial}</span>
                      )}
                    </div>
                  </div>
                </div>

                <div>
                  <SettingsFieldLabel
                    title={locale === 'zh' ? '關於我' : 'About Me'}
                    hint={locale === 'zh' ? '寫幾句介紹自己' : 'Tell us about yourself'}
                  />
                  <textarea
                    maxLength={2000}
                    value={profileForm.aboutMe}
                    onChange={(event) =>
                      setProfileForm((current) => ({
                        ...current,
                        aboutMe: event.target.value,
                      }))
                    }
                    rows={7}
                    className={`${inputClasses()} resize-y`}
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-5 pt-2">
                <button
                  type="submit"
                  disabled={busyAction !== null}
                  className="inline-flex min-w-56 items-center justify-center bg-[#d4674f] px-8 py-4 text-sm font-semibold uppercase tracking-[0.14em] text-white transition-colors hover:bg-[#bf5943] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {busyAction === 'profile'
                    ? locale === 'zh'
                      ? '更新中...'
                      : 'Updating...'
                    : locale === 'zh'
                      ? '更新個人資料'
                      : 'Update Profile'}
                </button>
                <Link
                  href={cancelHref}
                  className="text-sm font-semibold uppercase tracking-[0.16em] text-[#c6a066] transition-colors hover:text-[#a97e44]"
                >
                  {locale === 'zh' ? '取消' : 'Cancel'}
                </Link>
              </div>
            </form>
          ) : (
            <div className="space-y-10">
              <div className="space-y-3">
                <h2 className="text-4xl font-bold tracking-tight text-[#362615]">
                  {locale === 'zh' ? 'Email 與密碼' : 'Email and password'}
                </h2>
                <p className="max-w-3xl text-sm leading-7 text-[#6d5a45] sm:text-base">
                  {emailDelivery
                    ? (locale === 'zh' ? '更新聯絡 Email 或設定新密碼。' : 'Update your email or set a new password.')
                    : (locale === 'zh' ? '目前暫停變更 Email，仍可更新密碼。' : 'Email changes are paused. You can still update your password.')}
                </p>
              </div>

              {emailDelivery && <form onSubmit={handleEmailSubmit} className="space-y-6 border-b border-[#e7ddd0] pb-8">
                <div>
                  <SettingsFieldLabel
                    title={locale === 'zh' ? '目前 Email' : 'Current Email'}
                    hint={locale === 'zh' ? '這是目前登入使用的信箱' : 'Currently attached to this account'}
                  />
                  <input value={currentEmail} readOnly className={inputClasses(true)} />
                </div>

                <div>
                  <SettingsFieldLabel
                    title={locale === 'zh' ? '新的 Email' : 'New Email'}
                    hint={locale === 'zh' ? '我們會寄確認信到新的信箱' : 'We will send a confirmation link'}
                  />
                  <input
                    type="email"
                    value={emailForm.nextEmail}
                    onChange={(event) =>
                      setEmailForm({
                        nextEmail: event.target.value,
                      })
                    }
                    className={inputClasses()}
                    autoComplete="email"
                    placeholder="you@example.com"
                  />
                </div>

                <button
                  type="submit"
                  disabled={busyAction !== null}
                  className="inline-flex min-w-48 items-center justify-center border border-[#d0b183] bg-[#fbf6ec] px-6 py-3 text-sm font-semibold uppercase tracking-[0.14em] text-[#8d6a38] transition-colors hover:bg-[#f5ecd8] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {busyAction === 'email'
                    ? locale === 'zh'
                      ? '更新中...'
                      : 'Updating...'
                    : locale === 'zh'
                      ? '更新 Email'
                      : 'Update Email'}
                </button>
              </form>}

              <form onSubmit={handlePasswordSubmit} className="space-y-6">
                <div className="space-y-2">
                  <h3 className="text-2xl font-bold tracking-tight text-[#362615]">
                    {locale === 'zh' ? '密碼' : 'Password'}
                  </h3>
                  <p className="text-sm leading-7 text-[#6d5a45]">
                    {locale === 'zh'
                      ? '直接在這裡設定新的登入密碼。'
                      : 'Set a new sign-in password for this account right here.'}
                  </p>
                </div>

                <div className="grid gap-6 md:grid-cols-2">
                  <div>
                    <SettingsFieldLabel title={locale === 'zh' ? '新密碼' : 'New Password'} />
                    <input
                      type="password"
                      value={passwordForm.newPassword}
                      onChange={(event) =>
                        setPasswordForm((current) => ({
                          ...current,
                          newPassword: event.target.value,
                        }))
                      }
                      className={inputClasses()}
                      autoComplete="new-password"
                    />
                  </div>
                  <div>
                    <SettingsFieldLabel title={locale === 'zh' ? '確認新密碼' : 'Confirm Password'} />
                    <input
                      type="password"
                      value={passwordForm.confirmPassword}
                      onChange={(event) =>
                        setPasswordForm((current) => ({
                          ...current,
                          confirmPassword: event.target.value,
                        }))
                      }
                      className={inputClasses()}
                      autoComplete="new-password"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-5">
                  <button
                    type="submit"
                    disabled={busyAction !== null}
                    className="inline-flex min-w-52 items-center justify-center bg-[#d4674f] px-8 py-4 text-sm font-semibold uppercase tracking-[0.14em] text-white transition-colors hover:bg-[#bf5943] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {busyAction === 'password'
                      ? locale === 'zh'
                        ? '更新中...'
                        : 'Updating...'
                      : locale === 'zh'
                        ? '更新密碼'
                        : 'Update Password'}
                  </button>
                  <Link
                    href={cancelHref}
                    className="text-sm font-semibold uppercase tracking-[0.16em] text-[#c6a066] transition-colors hover:text-[#a97e44]"
                  >
                    {locale === 'zh' ? '返回後台' : 'Back to dashboard'}
                  </Link>
                </div>
              </form>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
