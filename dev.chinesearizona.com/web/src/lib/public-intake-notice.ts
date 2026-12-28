import type { Locale } from '@/lib/types';

// Bump when the forwarding disclosure changes so an old tab cannot submit under an earlier notice.
export const intakeNoticeHeader = 'x-intake-notice';
export const intakeNoticeVersion = 'gmail-v1';

export function publicFormHeaders(locale: Locale, intakeOnly: boolean) {
  return {
    'Content-Type': 'application/json',
    'x-locale': locale,
    ...(intakeOnly && { [intakeNoticeHeader]: intakeNoticeVersion }),
  };
}

const replyNotice = {
  en: 'You will not receive an automatic confirmation email. A reply is not guaranteed.',
  zh: '你不會收到自動確認信。本站不保證回覆。',
};

export const intakeEmailNotice = {
  en: `We may forward your name, contact details, full message, business details and any links through Google to the directory owner’s private Gmail inbox for review and direct replies. ${replyNotice.en}`,
  zh: `本站可能將你的姓名、聯絡方式、完整留言、商家資料及所附連結透過 Google 轉寄至本站負責人的私人 Gmail 信箱，供查閱及直接回覆。${replyNotice.zh}`,
} as const;

export const correctionEmailNotice = {
  en: `We may forward the listing details, your full note and any source link through Google to the directory owner’s private Gmail inbox for review. ${replyNotice.en}`,
  zh: `本站可能將商家資料、你的完整說明及所附來源連結透過 Google 轉寄至本站負責人的私人 Gmail 信箱，供查閱。${replyNotice.zh}`,
} as const;
