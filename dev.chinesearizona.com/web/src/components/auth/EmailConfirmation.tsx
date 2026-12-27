'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { buildJoinPath, buildResetPasswordPath } from '@/lib/auth';
import { persistServerSession } from '@/lib/client-auth';
import { readEmailLink, type EmailLink } from '@/lib/email-link';
import { getSupabaseBrowserClient } from '@/lib/supabase';

// Mail scanners can safely preview this page. Only an explicit button press
// submits the single-use value to the account service.
export function EmailConfirmation() {
  const read = useRef(false);
  const [link, setLink] = useState<EmailLink | null>(null);
  const [status, setStatus] = useState<'reading' | 'ready' | 'checking' | 'invalid' | 'retry'>('reading');
  useEffect(() => {
    if (read.current) return;
    read.current = true;
    const parsed = readEmailLink(location.hash, location.origin);
    history.replaceState(history.state, '', location.pathname);
    setLink(parsed);
    setStatus(parsed ? 'ready' : 'invalid');
  }, []);

  async function confirm() {
    if (!link || status !== 'ready') return;
    setStatus('checking');
    try {
      const client = getSupabaseBrowserClient();
      if (!client) throw new Error();
      const { data, error } = await client.auth.verifyOtp({ token_hash: link.token, type: link.type });
      if (error || !data.session) {
        setStatus('invalid');
        return;
      }
      await persistServerSession(data.session);
      location.replace(link.destination);
    } catch {
      setStatus('retry');
    }
  }

  const locale = link?.locale ?? 'en';
  const zh = locale === 'zh';
  const reset = link?.type === 'recovery';
  const action = reset ? (zh ? '繼續重設密碼' : 'Continue to reset password')
    : (zh ? '確認信箱並登入' : 'Confirm email and sign in');
  const invalid = status === 'invalid' || status === 'retry';
  return (
    <section lang={zh ? 'zh-Hant' : 'en'} className="mx-auto my-12 w-full max-w-lg px-5 sm:my-20">
      <div className="rounded-3xl bg-white p-7 text-[#3b2a1a] sm:p-10">
        <h1 className="text-balance text-3xl font-bold tracking-tight">
          {reset ? (zh ? '重設密碼' : 'Reset your password') : (zh ? '確認電子信箱' : 'Confirm your email')}
        </h1>
        <div aria-live="polite" className="mt-4 leading-relaxed">
          {invalid ? (
            <>
              <p>{status === 'retry'
                ? (zh ? '暫時無法完成驗證，請再試一次。' : 'We couldn’t finish confirming your account. Try again shortly.')
                : (zh ? '此連結已失效或已使用，請申請新連結。' : 'This link is missing, expired or already used. Request a new link.')}</p>
              <Link className="mt-4 inline-block font-semibold underline underline-offset-4" href={reset ? buildResetPasswordPath(locale) : buildJoinPath(locale)}>
                {zh ? '申請新連結' : 'Request a new link'}
              </Link>
            </>
          ) : (
            <>
              <p>{zh ? '請確認這是你本人提出的申請。若不是，請關閉此頁。' : 'Continue only if you requested this email. Otherwise, close this page.'}</p>
              <button type="button" disabled={status !== 'ready'} onClick={confirm}
                className="mt-6 min-h-12 w-full rounded-xl bg-[#814225] px-4 py-3 font-semibold text-white hover:bg-[#63321d] disabled:opacity-60">
                {status === 'ready' ? action : (zh ? '驗證中…' : 'Checking…')}
              </button>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
