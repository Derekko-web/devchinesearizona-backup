import type { Locale } from '@/lib/types';

// Leave space for the staff search prefix and localized labels inside the
// existing 2,000-character contact message. Never truncate a source URL.
export const listingSuggestionLimits = {
  businessName: 160,
  businessCity: 80,
  businessSource: 500,
  message: 1100,
} as const;

export const listingSuggestionLabels = {
  en: {
    businessName: 'Business name',
    businessCity: 'Arizona city',
    businessSource: 'Public business website, phone or source',
    message: 'Details',
  },
  zh: {
    businessName: '商家名稱',
    businessCity: '亞利桑那州的城市',
    businessSource: '商家公開網站、電話或資料來源',
    message: '補充說明',
  },
} as const;

type Field = keyof typeof listingSuggestionLimits;

export function buildListingSuggestion(locale: Locale, data: FormData):
  | { message: string }
  | { error: string; field: Field } {
  const labels = listingSuggestionLabels[locale];
  const lines = ['[Listing suggestion]'];
  // Only these four fields belong in the suggestion. The visitor's private
  // name and contact stay in their own fields in the staff inbox.
  for (const field of ['businessName', 'businessCity', 'businessSource', 'message'] as const) {
    const raw = data.get(field);
    const value = typeof raw === 'string' ? raw.trim().replace(/\s+/gu, ' ') : '';
    if (!value && field === 'message') continue;
    const label = labels[field];
    if (!value) {
      return { field, error: locale === 'zh' ? `請填寫「${label}」。` : `Please fill in “${label}”.` };
    }
    const limit = listingSuggestionLimits[field];
    if (value.length > limit) {
      return { field, error: locale === 'zh'
        ? `「${label}」請控制在 ${limit} 字以內。`
        : `Keep “${label}” to ${limit} characters or fewer.` };
    }
    lines.push(`${label}${locale === 'zh' ? '：' : ': '}${value}`);
  }
  const message = lines.join('\n');
  if (message.length >= 2000) {
    return { field: 'message', error: locale === 'zh'
      ? '建議內容過長，請縮短後再試。'
      : 'Please shorten your suggestion and try again.' };
  }
  return { message };
}
