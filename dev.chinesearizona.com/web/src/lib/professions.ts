// Professions (issue #533): what a listing is, more precisely than its category,
// so the site can build pages such as "Chinese-speaking dentists in Metro
// Phoenix". Stored in businesses.profession; the values must match the check
// constraint in supabase/migrations/20261129_add_business_profession.sql.
// No server dependencies, so client components can use the labels too.

import type { LocalizedText } from '@/lib/types';

export const PROFESSIONS = [
  'physician',
  'dentist',
  'acupuncture',
  'mental-health',
  'attorney',
  'accountant',
  'insurance',
  'financial-advisor',
  'mortgage',
  'realtor',
  'language-school',
  'tutor',
  'contractor',
] as const;

export type Profession = (typeof PROFESSIONS)[number];

export type ProfessionDefinition = {
  value: Profession;
  // URL segment under its category: /business/category/<category>/<slug>
  slug: string;
  // The category page the profession page belongs to (breadcrumbs, links, URL).
  category: string;
  // Plural, as in "Chinese-speaking dentists" / 「會說中文的牙醫」.
  label: LocalizedText;
  // One listing, for editors: "Dentist" / 「牙醫」.
  singular: LocalizedText;
  // Chinese is the subject itself (Chinese schools), so "Chinese-speaking" would only repeat it.
  omitChineseSpeaking?: boolean;
};

export const professionDefinitions: ProfessionDefinition[] = [
  { value: 'physician', slug: 'doctors', category: 'medical', label: { en: 'Doctors', zh: '醫師' }, singular: { en: 'Doctor (physician)', zh: '醫師' } },
  { value: 'dentist', slug: 'dentists', category: 'medical', label: { en: 'Dentists', zh: '牙醫' }, singular: { en: 'Dentist', zh: '牙醫' } },
  { value: 'acupuncture', slug: 'acupuncture', category: 'medical', label: { en: 'Acupuncturists', zh: '中醫針灸' }, singular: { en: 'Acupuncture', zh: '中醫針灸' } },
  { value: 'mental-health', slug: 'therapists', category: 'medical', label: { en: 'Therapists & Counselors', zh: '心理諮商師' }, singular: { en: 'Therapist or counselor', zh: '心理諮商師' } },
  { value: 'attorney', slug: 'attorneys', category: 'legal-finance', label: { en: 'Attorneys', zh: '律師' }, singular: { en: 'Attorney', zh: '律師' } },
  { value: 'accountant', slug: 'accountants', category: 'legal-finance', label: { en: 'Accountants & Tax Preparers', zh: '會計師與報稅' }, singular: { en: 'Accountant or tax preparer', zh: '會計師／報稅' } },
  { value: 'insurance', slug: 'insurance-agents', category: 'legal-finance', label: { en: 'Insurance Agents', zh: '保險經紀人' }, singular: { en: 'Insurance agent', zh: '保險經紀人' } },
  { value: 'financial-advisor', slug: 'financial-advisors', category: 'legal-finance', label: { en: 'Financial Advisors', zh: '理財顧問' }, singular: { en: 'Financial advisor', zh: '理財顧問' } },
  { value: 'mortgage', slug: 'mortgage-lenders', category: 'real-estate', label: { en: 'Mortgage Lenders & Brokers', zh: '房屋貸款專員' }, singular: { en: 'Mortgage lender or broker', zh: '房屋貸款專員' } },
  { value: 'realtor', slug: 'realtors', category: 'real-estate', label: { en: 'Realtors', zh: '房地產經紀人' }, singular: { en: 'Realtor', zh: '房地產經紀人' } },
  { value: 'language-school', slug: 'language-schools', category: 'education', label: { en: 'Chinese & Language Schools', zh: '中文學校與語言學校' }, singular: { en: 'Chinese or language school', zh: '中文學校／語言學校' }, omitChineseSpeaking: true },
  { value: 'tutor', slug: 'tutors', category: 'education', label: { en: 'Tutors & Test Prep', zh: '家教與補習' }, singular: { en: 'Tutor or test prep', zh: '家教／補習' } },
  { value: 'contractor', slug: 'contractors', category: 'home-services', label: { en: 'Contractors', zh: '裝修承包商' }, singular: { en: 'Contractor', zh: '裝修承包商' } },
];

// A profession page is built, linked and listed in the sitemap only with at
// least this many listings; below it the page would be thin.
export const MIN_PROFESSION_LISTINGS = 3;

export function isProfession(value: unknown): value is Profession {
  return typeof value === 'string' && (PROFESSIONS as readonly string[]).includes(value);
}

export function getProfessionDefinition(value: Profession): ProfessionDefinition {
  return professionDefinitions.find((definition) => definition.value === value)!;
}

export function findProfessionBySlug(category: string, slug: string): ProfessionDefinition | undefined {
  return professionDefinitions.find((definition) => definition.category === category && definition.slug === slug);
}

export function professionsInCategory(category: string): ProfessionDefinition[] {
  return professionDefinitions.filter((definition) => definition.category === category);
}

export function professionPath(definition: ProfessionDefinition): string {
  return `/business/category/${definition.category}/${definition.slug}`;
}
