import Link from 'next/link';

import { AdminAdvertiseInquiriesPanel } from '@/components/directory/AdminAdvertiseInquiriesPanel';
import { InquiryList } from '@/components/directory/BusinessLeadPanels';
import { getRecentAdvertiseInquiries } from '@/lib/advertise-inquiries';
import { authLoginOptions } from '@/lib/auth-login-options';
import { getRecentBusinessInquiries } from '@/lib/business-leads';
import { emailTransport, getAdminNotificationEmail, isEmailConfigured } from '@/lib/email';
import { withLocale } from '@/lib/routing';
import type { Locale } from '@/lib/types';

export type InboxSearch = { type?: string; page?: string; filter?: string };

const PAGE_SIZE = 20;
const linkStyle = 'inline-flex min-h-11 items-center rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-100 aria-current:bg-slate-900 aria-current:text-white';

// Both routes require the server's trusted staff context before rendering.
export async function StaffInbox({ search, locale }: { search: InboxSearch; locale: Locale }) {
  const zh = locale === 'zh';
  const business = search.type === 'business';
  const unnotified = search.filter === 'unnotified';
  const page = /^[1-9][0-9]{0,4}$/.test(search.page ?? '') ? Number(search.page) : 1;
  const query = { offset: (page - 1) * PAGE_SIZE, unnotified, failOnError: true };
  const businessMessages = business
    ? await getRecentBusinessInquiries({ ...query, limit: PAGE_SIZE + 1 }).catch(() => null)
    : [];
  const messages = business
    ? []
    : await getRecentAdvertiseInquiries(PAGE_SIZE + 1, query).catch(() => null);
  const more = (businessMessages?.length ?? 0) > PAGE_SIZE || (messages?.length ?? 0) > PAGE_SIZE;
  const inboxHref = (kind: boolean, filter: boolean, pageNumber = 1) => {
    const params = new URLSearchParams({ type: kind ? 'business' : 'contact', page: String(pageNumber) });
    if (filter) params.set('filter', 'unnotified');
    return withLocale(locale, '/admin/inbox?' + params.toString());
  };
  const mailOff = !isEmailConfigured() || !getAdminNotificationEmail();
  const options = authLoginOptions();

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-10">
      <div className="space-y-3">
        <Link href={withLocale(locale, '/admin')} className="font-semibold underline">
          {zh ? '返回管理中心' : 'Back to admin'}
        </Link>
        <h1 className="text-3xl font-bold text-slate-900">{zh ? '管理員收件匣' : 'Staff inbox'}</h1>
        <p className="text-sm leading-6 text-slate-600">
          {zh ? '收件匣只顯示已儲存的表單。寄件服務接受通知後，仍無法確認對方已收到。'
            : 'This inbox contains saved forms. A provider can accept a notification without delivering it to the recipient.'}
        </p>
        {!mailOff && emailTransport() === 'capture' ? (
          <p role="status" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
            {zh ? '目前只擷取本機測試通知，並未對外寄信。' : 'Test capture only. Notifications stay on this computer.'}
          </p>
        ) : null}
        {mailOff ? (
          <p role="status" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
            {zh ? '管理員通知尚未啟用。請每天查看此處和商家認領佇列。'
              : 'Admin email notifications are off. Check this inbox and pending claims daily.'}
          </p>
        ) : null}
        <p className="text-sm text-slate-600">
          {options.emailDelivery
            ? (zh ? '帳號確認及密碼重設已啟用。' : 'Account confirmation and reset requests are enabled.')
            : (zh ? '帳號確認及密碼重設已暫停。' : 'Account confirmation and reset requests are paused.')}
        </p>
        <Link className="inline-block text-sm font-semibold underline" href={withLocale(locale, '/admin#admin-trust')}>
          {zh ? '商家認領及資料更正' : 'Claims and corrections'}
        </Link>
      </div>
      <nav className="flex flex-wrap gap-2" aria-label={zh ? '訊息種類' : 'Inbox filters'}>
        <Link href={inboxHref(false, unnotified)} aria-current={!business ? 'page' : undefined} className={linkStyle}>
          {zh ? '聯絡及廣告' : 'Contact and advertising'}
        </Link>
        <Link href={inboxHref(true, unnotified)} aria-current={business ? 'page' : undefined} className={linkStyle}>
          {zh ? '商家詢價' : 'Listing inquiries'}
        </Link>
        <Link href={inboxHref(business, !unnotified)} className={linkStyle}>
          {unnotified ? (zh ? '顯示全部' : 'Show all') : (zh ? '只看未確認通知' : 'Only unconfirmed notifications')}
        </Link>
      </nav>
      {unnotified ? (
        <p className="font-semibold">{zh ? '篩選中：未確認通知' : 'Showing unconfirmed notifications'}</p>
      ) : null}
      {!messages || !businessMessages ? (
        <p role="alert" className="rounded-xl bg-amber-50 p-4 text-amber-950">
          {zh ? '目前無法載入收件匣，請稍後重試。' : 'The inbox is unavailable. Reload and try again shortly.'}
        </p>
      ) : business ? (
        <section>
          <h2 className="text-2xl font-bold text-slate-900">{zh ? '商家詢價' : 'Listing inquiries'}</h2>
          {businessMessages.length ? (
            <InquiryList inquiries={businessMessages.slice(0, PAGE_SIZE)} locale={locale} showBusiness showDelivery />
          ) : <p className="mt-3">{zh ? '此頁沒有符合的詢價。' : 'No matching inquiries on this page.'}</p>}
        </section>
      ) : (
        <AdminAdvertiseInquiriesPanel inquiries={messages.slice(0, PAGE_SIZE)} locale={locale} />
      )}
      <nav className="flex flex-wrap items-center gap-3" aria-label={zh ? '收件匣頁碼' : 'Inbox pages'}>
        {page > 1 ? (
          <Link href={inboxHref(business, unnotified, page - 1)} className={linkStyle}>
            {zh ? '較新' : 'Newer'}
          </Link>
        ) : null}
        <span>{zh ? '頁碼' : 'Page'} {page}</span>
        {more ? (
          <Link href={inboxHref(business, unnotified, page + 1)} className={linkStyle}>
            {zh ? '較早' : 'Older'}
          </Link>
        ) : null}
      </nav>
    </div>
  );
}
