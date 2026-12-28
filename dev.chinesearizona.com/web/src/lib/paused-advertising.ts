import { intakeEmailNotice } from '@/lib/public-intake-notice';

// Used by the maintenance response and its rendered-page fallback.
export const pausedAdvertising = {
  en: {
    title: 'Advertising is paused',
    note: `Advertising purchases are paused. You can send a general question for private review. This does not reserve space or start an order. ${intakeEmailNotice.en} A reply is not guaranteed.`,
    action: 'Ask a question',
  },
  zh: {
    title: '廣告服務暫停受理',
    note: `目前暫停購買廣告。如有一般問題，歡迎透過聯絡表單留言，供工作人員私下查閱。留言不會預留廣告版位或成立訂單。${intakeEmailNotice.zh}本站不保證回覆。`,
    action: '聯絡我們',
  },
} as const;
