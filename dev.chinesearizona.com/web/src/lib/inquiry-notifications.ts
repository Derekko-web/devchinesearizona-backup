import type { Locale } from '@/lib/types';

// Keep provider responses and recipient details out of database diagnostics.
export function notificationFailure(error: unknown) {
  return error instanceof Error && /^email_rejected_[0-9]{3}$/.test(error.message)
    ? error.message
    : 'email_failed';
}

export function notificationStatus(code: string | undefined, locale: Locale) {
  const zh = locale === 'zh';
  if (code === 'email_not_configured') return zh ? '尚未啟用郵件通知' : 'Email notifications are off';
  if (code === 'no_recipient') return zh ? '未指定通知收件人' : 'No notification recipient configured';
  if (code) return zh ? '郵件通知失敗' : 'Email notification failed';
  return zh ? '無法確認郵件通知狀態' : 'Email notification status unknown';
}

export type StaffInboxOptions = {
  offset?: number;
  unnotified?: boolean;
  failOnError?: boolean;
};
