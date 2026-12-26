import type { Guide } from '@/lib/types';

export const essentialsPath = '/relocation-guide/local-essentials';

export const quickStops = {
  dentists: {
    title: { en: 'Find a Mandarin-speaking dentist', zh: '找會說國語的牙醫' },
    label: { en: 'Mandarin dentists', zh: '國語牙醫' },
    city: { en: 'Phoenix', zh: '鳳凰城' },
    search: { en: 'Mandarin dentist', zh: '國語牙醫' },
    more: '/relocation-guide/mandarin-speaking-doctor-dentist-phoenix',
    listings: ['bobby-yang-dds-phoenix', 'api-dental-group-phoenix'],
  },
  schools: {
    title: { en: 'Compare weekend Chinese schools', zh: '比較週末中文學校' },
    label: { en: 'Chinese schools', zh: '週末中文學校' },
    city: { en: 'Mesa & Chandler', zh: '梅薩與錢德勒' },
    search: { en: 'Chinese school', zh: '中文學校' },
    more: '/relocation-guide/chinese-classes-for-kids-phoenix-traditional-simplified',
    listings: ['az-hope-chinese-school-chandler', 'chinese-linguistic-school-of-phoenix-mesa'],
  },
  mekong: {
    title: { en: 'Lunch and groceries at Mekong Plaza', zh: '在 Mekong Plaza 吃午餐、買菜' },
    label: { en: 'Mekong Plaza lunch', zh: '湄公廣場午餐' },
    city: { en: 'Mesa', zh: '梅薩' },
    search: { en: 'Mekong Plaza', zh: 'Mekong Plaza' },
    listings: ['happy-bao-s-mesa', 'mekong-palace-mesa', 'mekong-supermarket-mesa'],
  },
};

export type StopId = keyof typeof quickStops;
export const stopIds = Object.keys(quickStops) as StopId[];

export const localEssentialsGuide: Guide = {
  slug: 'local-essentials',
  section: 'community',
  title: { en: 'A local guide to Phoenix and the East Valley', zh: '鳳凰城與東谷生活指南' },
  excerpt: {
    en: 'Find a Mandarin-speaking dentist, compare weekend Chinese schools or plan a lunch stop with groceries in Mesa.',
    zh: '在鳳凰城找國語牙醫，比較梅薩與錢德勒的中文學校，或在湄公廣場吃午餐、買菜。',
  },
  heroImage: '/hero/tempe-landscape.webp',
  readTime: '4 min',
  publishedAt: '2026-12-26T00:40:00.000Z',
  updatedAt: '2026-12-26T00:40:00.000Z',
  body: [
    { en: 'Ask which dentist speaks Mandarin at your branch and whether they see new patients of your age.', zh: '請先向分院確認哪位牙醫能以國語看診，並詢問是否接受您這個年齡層的新病人。' },
    { en: 'Compare the school day, script and placement options before choosing a class.', zh: '選課時先比較上課日、繁簡體和分班方式。' },
    { en: 'Plan lunch for around 11:30 a.m. and save cold groceries for last. Confirm holiday hours before you leave.', zh: '建議上午 11 點半左右用餐，最後再買冷藏食品。假日出發前請先確認營業時間。' },
  ],
  officialResources: [
    { label: { en: 'Find an Arizona dentist’s license', zh: '查詢亞利桑那州牙醫執照' }, url: 'https://dentalboard.az.gov/search-dental-professional', source: 'Arizona State Board of Dental Examiners' },
    { label: { en: 'Plaza directory', zh: '廣場商店名錄' }, url: 'https://mekongplaza.com/stores-1', source: 'Mekong Plaza' },
  ],
  directoryPrompt: {
    note: { en: 'Confirm schedules, languages and availability directly with each place.', zh: '請直接向各單位確認時間、服務語言與名額。' },
    categorySlugs: ['medical', 'education', 'dining', 'shopping'],
  },
  // The view resolves each stop against the current public directory at request time.
  relatedBusinessSlugs: [],
  relatedEventSlugs: [],
};
