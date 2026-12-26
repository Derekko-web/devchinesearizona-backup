import type { Business } from '@/lib/types';

export const correctionFields = {
  phone: { en: 'Phone number', zh: '電話' },
  website: { en: 'Website', zh: '官方網站' },
  menu_url: { en: 'Menu link', zh: '菜單連結' },
  address: { en: 'Address', zh: '地址' },
  hours_json: { en: 'Opening hours', zh: '營業時間' },
  languages: { en: 'Spoken languages', zh: '服務語言' },
  status: { en: 'Permanently closed', zh: '永久停業' },
} as const;

export type CorrectionField = keyof typeof correctionFields;
export type CorrectionValue = string | string[] | Business['hours'] | null;

export type Correction = {
  id: string;
  business_slug: string;
  field: CorrectionField;
  observed_value: CorrectionValue;
  reader_note: string;
  reported_source: string | null;
  created_at: string;
  status: 'pending' | 'applied' | 'dismissed' | 'verified';
  reviewed_at: string | null;
  review_source: string | null;
  published_value: CorrectionValue;
  next_review_at: string | null;
};

export type CorrectionQueue = {
  pending: Correction[];
  count: number;
  history: Correction[];
  due: Correction[];
};
