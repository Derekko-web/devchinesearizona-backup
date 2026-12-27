import { afterEach, describe, expect, it, vi } from 'vitest';

import { getDirectoryPage } from '@/lib/directory';
import {
  broadenDirectorySearch,
  filterBusinessesBySearch,
  normalizeSearchText,
  parseDirectorySearch,
  rankDirectoryMatches,
  searchCategorySuggestions,
} from '@/lib/directory-search';
import { siteProfiles } from '@/lib/site-config';
import type { Business } from '@/lib/types';

const site = siteProfiles.arizona;
const context = { cityNamesZh: site.directory.cityNamesZh };

function listing(overrides: Partial<Business> & Pick<Business, 'slug'>): Business {
  return {
    id: overrides.slug,
    name: { en: overrides.slug },
    categorySlug: 'dining',
    city: 'Phoenix',
    region: 'Arizona',
    gallery: [],
    shortDescription: { en: '' },
    description: { en: '' },
    services: [],
    languages: ['English'],
    searchAliases: [],
    verified: false,
    bilingual: false,
    newcomerFriendly: false,
    sponsored: false,
    featured: false,
    rating: 0,
    reviewCount: 0,
    lastUpdated: '2026-11-20T00:00:00.000Z',
    hours: [],
    ...overrides,
  };
}

// English-only listings, as most imported ones are: no Chinese text to match.
const listings: Business[] = [
  listing({ slug: 'family-md', categorySlug: 'medical', profession: 'physician', name: { en: 'Lin Family Medicine' }, languages: ['English', 'Mandarin'] }),
  listing({ slug: 'smile-dds', categorySlug: 'medical', name: { en: 'Smile Dental Care' }, city: 'Chandler', languages: ['English', 'Mandarin'] }),
  listing({ slug: 'gilbert-dentist', categorySlug: 'medical', profession: 'dentist', name: { en: 'Gilbert Family Dentistry' }, city: 'Gilbert' }),
  listing({ slug: 'desert-realty', categorySlug: 'real-estate', name: { en: 'Desert River Realty' } }),
  listing({ slug: 'grace-cpa', categorySlug: 'legal-finance', name: { en: 'Grace Chen CPA' }, city: 'Tempe' }),
  listing({ slug: 'tax-service', categorySlug: 'legal-finance', name: { en: 'Worldwide Tax Service' }, city: 'Chandler' }),
  listing({ slug: 'lau-insurance', categorySlug: 'legal-finance', profession: 'insurance', name: { en: 'Lau Agency' } }),
  listing({ slug: 'dai-law', categorySlug: 'legal-finance', name: { en: 'Law Offices of David Dai' }, city: 'Tempe' }),
  listing({ slug: 'hope-school', categorySlug: 'education', name: { en: 'AZ Hope Chinese School' }, city: 'Chandler' }),
  listing({ slug: 'noodle-house', categorySlug: 'dining', name: { en: "Chen's Noodle House", zh: '陳家麵館' }, description: { en: 'Beef noodle soup', zh: '台灣牛肉麵' } }),
];

const slugsFor = (query: string) => filterBusinessesBySearch(listings, query, context).map((business) => business.slug);

describe('Chinese search (#545)', () => {
  it('connects the bilingual dim sum shortcut to dining listings that mention it', () => {
    const restaurants = [
      listing({ slug: 'palace', description: { en: 'Weekend dim sum' } }),
      listing({ slug: 'garden', description: { en: 'Lunch', zh: '港式點心' } }),
      listing({ slug: 'tea-shop', categorySlug: 'shopping', description: { en: 'Dim sum supplies' } }),
      listing({ slug: 'noodles' }),
    ];
    for (const term of ['港式點心', 'Dim sum']) {
      expect(filterBusinessesBySearch(restaurants, term, context).map(item => item.slug)).toEqual(['palace', 'garden']);
    }
  });

  it('finds listings for the Chinese words readers type, on English-only listings', () => {
    expect(slugsFor('醫生')).toEqual(['family-md', 'smile-dds', 'gilbert-dentist']);
    expect(slugsFor('醫師')).toEqual(['family-md', 'smile-dds', 'gilbert-dentist']);
    expect(slugsFor('牙醫')).toEqual(['smile-dds', 'gilbert-dentist']);
    expect(slugsFor('地產經紀')).toEqual(['desert-realty']);
    expect(slugsFor('房仲')).toEqual(['desert-realty']);
    expect(slugsFor('會計')).toEqual(['grace-cpa', 'tax-service']);
    expect(slugsFor('報稅')).toEqual(['grace-cpa', 'tax-service']);
    expect(slugsFor('保險')).toEqual(['lau-insurance']);
    expect(slugsFor('律師')).toEqual(['dai-law']);
    expect(slugsFor('中文學校')).toEqual(['hope-school']);
  });

  it('accepts Simplified input', () => {
    expect(normalizeSearchText('医生 会计 地产经纪')).toBe('醫生 會計 地產經紀');
    expect(slugsFor('医生')).toEqual(slugsFor('醫生'));
    expect(slugsFor('会计')).toEqual(['grace-cpa', 'tax-service']);
    expect(slugsFor('牙医')).toEqual(['smile-dds', 'gilbert-dentist']);
    expect(slugsFor('钱德勒')).toEqual(['smile-dds', 'tax-service', 'hope-school']);
  });

  it('matches Chinese text inside longer text, and names cities and languages in Chinese', () => {
    expect(slugsFor('牛肉麵')).toEqual(['noodle-house']);
    expect(slugsFor('牛肉面')).toEqual(['noodle-house']);
    expect(slugsFor('錢德勒')).toEqual(['smile-dds', 'tax-service', 'hope-school']);
    // Known terms run together must all match: Mandarin AND dentist.
    expect(slugsFor('國語牙醫')).toEqual(['smile-dds']);
    expect(slugsFor('國語 醫生')).toEqual(['family-md', 'smile-dds']);
    // Words between known terms do not block a match.
    expect(slugsFor('找好的會計師')).toEqual(['grace-cpa', 'tax-service']);
    expect(slugsFor('牙醫 吉爾伯特')).toEqual(['gilbert-dentist']);
  });

  it('keeps English search working, plurals included', () => {
    expect(slugsFor('dentist')).toEqual(['smile-dds', 'gilbert-dentist']);
    expect(slugsFor('dentists')).toEqual(['smile-dds', 'gilbert-dentist']);
    expect(slugsFor('noodle')).toEqual(['noodle-house']);
    expect(slugsFor('lawyer')).toEqual(['dai-law']);
    // Start of a word only: "vice" does not find "Service".
    expect(slugsFor('vice')).toEqual([]);
    expect(slugsFor('zzz')).toEqual([]);
    expect(slugsFor('   ')).toHaveLength(listings.length);
  });

  it('names the category pages a query points at', () => {
    expect(searchCategorySuggestions('牙醫', context)).toEqual(['medical']);
    expect(searchCategorySuggestions('房仲', context)).toEqual(['real-estate']);
    expect(searchCategorySuggestions('會計', context)).toEqual(['legal-finance']);
    expect(searchCategorySuggestions('牛肉麵', context)).toEqual([]);
  });
});

describe('search precision and hot pot (#622)', () => {
  const more: Business[] = [
    listing({ slug: 'yu-hot-pot', name: { en: 'Yu Tian Xia Hot Pot' }, city: 'Mesa' }),
    listing({ slug: 'e-hot-pot', name: { en: 'eHotPot' }, description: { en: 'Chinese and Taiwanese hot pot and noodle soups' } }),
    listing({ slug: 'tofu-house', name: { en: 'Hodori' }, description: { en: 'Korean soon tofu hot pots and stews' } }),
    listing({ slug: 'tasty-pot', name: { en: 'Tasty Pot' }, description: { en: '', zh: '台式火鍋連鎖店' } }),
    listing({
      slug: 'comfort-food',
      name: { en: "George's Chinese Cuisine" },
      description: { en: 'Orange chicken, pot stickers and hot and sour soup', zh: '鍋貼與酸辣湯' },
    }),
    listing({ slug: 'immigration-law', categorySlug: 'legal-finance', profession: 'attorney', name: { en: 'Joyce Huang, PLLC' }, searchAliases: ['移民律師'] }),
    listing({
      slug: 'bar-association',
      categorySlug: 'legal-finance',
      name: { en: 'Asian American Bar Association' },
      description: { en: 'Find an attorney', zh: '尋找律師' },
    }),
    listing({
      slug: 'merrill-advisor',
      categorySlug: 'legal-finance',
      profession: 'financial-advisor',
      name: { en: 'Jane Zheng, Merrill' },
      description: { en: "Works with clients' tax advisors and attorneys on estate taxes", zh: '與客戶的稅務顧問及律師合作' },
    }),
    listing({
      slug: 'ex-lawyer-realtor',
      categorySlug: 'real-estate',
      profession: 'realtor',
      name: { en: 'Jill Yen' },
      description: { en: 'Before real estate she practiced law; she advises investors.', zh: '從事房地產前曾執業律師，協助投資客' },
    }),
    listing({
      slug: 'insured-dentist',
      categorySlug: 'medical',
      profession: 'dentist',
      name: { en: 'API Dental Group' },
      shortDescription: { en: 'Accepts most insurance', zh: '接受多數保險' },
    }),
    listing({ slug: 'state-farm', categorySlug: 'legal-finance', profession: 'insurance', name: { en: 'Katie Lau, State Farm Agent' } }),
    listing({
      slug: 'insurance-plus-books',
      categorySlug: 'legal-finance',
      profession: 'insurance',
      name: { en: 'Wong Insurance Agency' },
      searchAliases: ['bookkeeping', '記帳'],
    }),
  ];
  const find = (query: string) => filterBusinessesBySearch(more, query, context).map((business) => business.slug);

  it('finds English-only hot pot places for 火鍋, and keeps "hot pot" together', () => {
    const hotPot = ['yu-hot-pot', 'e-hot-pot', 'tofu-house', 'tasty-pot'];
    expect(find('火鍋')).toEqual(hotPot);
    expect(find('火锅')).toEqual(hotPot);
    expect(find('麻辣火鍋')).toEqual(hotPot);
    // "hot and sour soup" plus "pot stickers" is not hot pot.
    expect(find('hot pot')).toEqual(hotPot);
    expect(find('hot pots')).toEqual(hotPot);
    expect(find('hotpot')).toEqual(hotPot);
    // Single words still match anywhere.
    expect(find('pot')).toContain('comfort-food');
  });

  it('does not find a listing recorded as another profession by a mention in its description', () => {
    expect(find('律師')).toEqual(['immigration-law']);
    expect(find('lawyer')).toEqual(['immigration-law']);
    expect(find('attorney')).toEqual(['immigration-law']);
    expect(find('國語律師')).toEqual([]);
    expect(find('保險')).toEqual(['state-farm', 'insurance-plus-books']);
    expect(find('insurance')).toEqual(['state-farm', 'insurance-plus-books']);
    // Names, services and search aliases still count for another profession.
    expect(find('記帳')).toEqual(['insurance-plus-books']);
    expect(find('移民律師')).toEqual(['immigration-law']);
    expect(find('律師協會')).toEqual(['bar-association']);
    expect(find('bar association')).toEqual(['bar-association']);
    expect(find('法律').sort()).toEqual(['bar-association', 'immigration-law']);
  });

  it('leaves topic words alone: 投資 still finds a realtor who works with investors', () => {
    expect(find('投資')).toContain('ex-lawyer-realtor');
  });
});

describe('city, profession and spoken language together (#683)', () => {
  const mesaDoctor = listing({
    slug: 'family',
    name: { en: 'Chen, DO' },
    city: 'Mesa',
    profession: 'physician',
    categorySlug: 'medical',
    languages: ['English', 'Cantonese'],
    description: { en: 'Family medicine physician in the Phoenix metro area.' },
  });
  const providers = [
    listing({ ...mesaDoctor, slug: 'cardiologist', description: { en: 'Cardiologist' } }),
    listing({ ...mesaDoctor, slug: 'dentist', profession: 'dentist', description: { en: 'Family dentistry' } }),
    listing({ ...mesaDoctor, slug: 'other-city', city: 'Phoenix', searchAliases: ['Mesa'] }),
    listing({ ...mesaDoctor, slug: 'unknown-language', languages: ['Chinese'], searchAliases: ['Cantonese', '粵語'] }),
    listing({ ...mesaDoctor, slug: 'script-only', languages: ['Traditional Chinese'], searchAliases: ['Chinese-speaking'] }),
    listing({ slug: 'pharmacy', categorySlug: 'medical', description: { en: 'Ask a doctor about your prescription.' } }),
    mesaDoctor,
  ];
  const find = (query: string, rows = providers) => {
    const matches = filterBusinessesBySearch(rows, query, context);
    return rankDirectoryMatches(matches, parseDirectorySearch(query, context)!, context).map(({ slug }) => slug);
  };

  it('accepts mixed script and English without inferring a city or a specific dialect from prose', () => {
    for (const q of [
      'Mesa 粤语 家庭医生', '梅薩粵語家庭醫師', '梅萨广东话家庭医生',
      'Cantonese-speaking family physician in Mesa', 'family doctors Mesa Cantonese',
    ]) {
      expect(find(q), q).toEqual(['family']);
    }
    expect(find('Mesa Mandarin doctor')).toEqual([]);
    expect(find('Phoenix 中文 家庭醫生')).toEqual(['other-city']);
    expect(find('Mesa Chinese doctor')).toContain('unknown-language');
    expect(find('Mesa Chinese doctor')).not.toContain('script-only');
    expect(find('Mesa 心脏科医生')).toEqual(['cardiologist']);
    expect(find('兒童牙醫')).toEqual([]);
  });

  it('ranks physicians above other practices, leaves ties stable and excludes pharmacies', () => {
    const results = find('醫生');
    expect(results).toEqual(['cardiologist', 'other-city', 'unknown-language', 'script-only', 'family', 'dentist']);
    expect(find('医生')).toEqual(results);
    expect(find('doctor')).toEqual(results);
    expect(providers[1].slug).toBe('dentist');
  });

  it('keeps interpreters, public resources and immigration counsel distinct in either script', () => {
    const base = { categorySlug: 'legal-finance', languages: ['Mandarin' as const] };
    const rows = [
      listing({ ...base, slug: 'visas', profession: 'attorney', searchAliases: ['Immigration', 'Family immigration', 'Employment visas'] }),
      listing({ ...base, slug: 'family', profession: 'attorney', shortDescription: { en: 'Family law and divorce.' } }),
      listing({ ...base, slug: 'employment', profession: 'attorney', searchAliases: ['employment litigation'] }),
      listing({ ...base, slug: 'insurance', profession: 'insurance', description: { en: 'Insurance after immigration.' } }),
      listing({ ...base, slug: 'legal-help', name: { en: 'Public Immigration Services' }, searchAliases: ['immigration interpreter'] }),
      listing({ ...base, slug: 'court', name: { en: 'Court Interpretation Services' },
        description: { en: 'Have your attorney file a request.' } }),
      listing({ ...base, slug: 'translation', city: 'Tucson', languages: ['Cantonese'], searchAliases: ['法庭口譯'] }),
      listing({ ...base, slug: 'bar', name: { en: 'Bar Association' }, searchAliases: ['律師協會'] }),
    ];
    for (const q of ['國語移民律師', '国语移民律师', 'Mandarin immigration attorney', '鳳凰城移民律師', 'immigration lawyers']) {
      expect(find(q, rows), q).toEqual(['visas']);
    }
    expect(find('國語勞動法律師', rows)).toEqual(['employment']);
    expect(find('雇佣律师', rows)).toEqual(['employment']);
    expect(find('勞資糾紛', rows)).toEqual(['employment']);
    expect(find('family law attorney', rows)).toEqual(['family']);
    expect(find('家事律师', rows)).toEqual(['family']);
    expect(find('离婚律师', rows)).toEqual(['family']);
    expect(find('國語法庭口譯', rows)).toEqual(['court']);
    expect(find('粤语法院翻译', rows)).toEqual(['translation']);
    expect(find('Tucson court interpreter', rows)).toEqual(['translation']);
    expect(find('immigration services', rows).sort()).toEqual(['legal-help', 'visas']);
    expect(find('移民服務', rows).sort()).toEqual(['legal-help', 'visas']);
    expect(find('律師協會', rows)).toEqual(['bar']);
    expect(find('lawyers', rows).sort()).toEqual(['employment', 'family', 'visas']);
    expect(find('國語律師', rows).sort()).toEqual(['employment', 'family', 'visas']);
    expect(find('我想找會說國語的律師', rows).sort()).toEqual(['employment', 'family', 'visas']);
    expect(find('專利律師', rows)).toEqual([]);
    expect(find('律師專利', rows)).toEqual([]);
    expect(find('專利律師', [...rows, listing({ ...base, slug: 'patent', profession: 'attorney',
      searchAliases: ['專利'] })])).toEqual(['patent']);
    for (const q of ['Cantonese immigration attorney', '商業律師', '車禍律師', '刑事律师', '遺囑律師', '法律援助', 'legal aid']) {
      expect(find(q, rows), q).toEqual([]);
    }
  });

  it('matches a Mesa plaza in both scripts and respects the service and branch', () => {
    const rows = [
      listing({ slug: 'tea', city: 'Mesa', searchAliases: ['Mekong Plaza'] }),
      listing({ slug: 'retail', city: 'Mesa', categorySlug: 'shopping', address: '66 South Dobson Road, Ste 140' }),
      listing({ slug: 'market', city: 'Mesa', searchAliases: ['Mekong Plaza', 'supermarket'], categorySlug: 'shopping' }),
      listing({ slug: 'other-branch', city: 'Chandler', description: { en: 'Also at Mekong Plaza in Mesa.' } }),
      listing({ slug: 'nearby', city: 'Mesa', description: { en: 'Across from Mekong Plaza.' } }),
    ];
    for (const query of ['湄公廣場', '湄公广场', '湄公河廣場', 'Mekong Plaza', '梅薩湄公廣場']) {
      expect(find(query, rows).sort(), query).toEqual(['market', 'retail', 'tea']);
    }
    expect(find('湄公广场超市', rows)).toEqual(['market']);
    expect(find('Mekong Plaza supermarket', rows)).toEqual(['market']);
    expect(find('湄公廣場午餐', rows)).toEqual(['tea']);
    expect(find('Mekong Plaza lunch', rows)).toEqual(['tea']);
    expect(find('Chandler Mekong Plaza', rows)).toEqual([]);
  });

  it('requires grocery evidence, not a marketing keyword, a plaza name or a realty market', () => {
    const rows = [
      listing({ slug: 'retail', categorySlug: 'shopping', searchAliases: ['Mekong Supermarket Plaza', 'marketing'] }),
      listing({ slug: 'agency', categorySlug: 'real-estate', name: { en: 'Asian Market Realty' } }),
      listing({ slug: 'noodles', description: { en: 'Next to a supermarket.', zh: '位於超市旁' } }),
      listing({ slug: 'grocer', name: { en: '99 Ranch Market' }, categorySlug: 'shopping' }),
      listing({ slug: 'foods', categorySlug: 'shopping', searchAliases: ['supermarket'] }),
    ];
    for (const q of ['超市', '超级市场', 'grocery stores', 'supermarkets', 'Asian market']) {
      expect(find(q, rows), q).toEqual(['grocer', 'foods']);
    }
  });

  it('does not substitute unrelated general contractors or retailers for a missing trade', () => {
    const rows = [
      listing({ slug: 'flooring', categorySlug: 'home-services', profession: 'contractor' }),
      listing({ slug: 'light-bulbs', categorySlug: 'shopping', description: { en: 'Electrical supplies' } }),
    ];
    expect(find('水电', rows)).toEqual([]);
    rows.push(listing({ slug: 'plumber', categorySlug: 'home-services', services: [{ en: 'Plumbing repairs' }] }));
    expect(find('水電', rows)).toEqual(['plumber']);
    expect(find('electrician', rows)).toEqual([]);
  });

  it('keeps an unfamiliar Chinese specialty with the city, language or profession regardless of spacing', () => {
    const rows = [
      ...providers,
      listing({ ...mesaDoctor, city: 'Phoenix', slug: 'ent', services: [{ en: 'ENT', zh: '耳鼻喉科' }] }),
      listing({ slug: 'drinks', name: { en: 'Tea' }, languages: ['Mandarin'] }),
    ];
    for (const query of ['鳳凰城耳鼻喉科', '凤凰城 耳鼻喉科', '耳鼻喉科醫生', '耳鼻喉科医生', '粵語耳鼻喉科', '請問鳳凰城有沒有耳鼻喉科醫生']) {
      expect(find(query, rows), query).toEqual(['ent']);
    }
    for (const query of ['梅薩耳鼻喉科', '中文药店', '梅薩藥店', '勞工團體律師', '梅薩助聽器', '助聽器梅薩', '粵語助聽器醫生']) {
      expect(find(query, rows), query).toEqual([]);
    }
    expect(find('鳳凰城藥店', rows)).toEqual(['pharmacy']);
    expect(find('我想找會講粵語的家庭醫生', rows).sort()).toEqual(['ent', 'family', 'other-city']);
    expect(find('请问有没有会说粤语的家庭医生', rows)).toEqual(find('粵語家庭醫生', rows));
    expect(broadenDirectorySearch('梅萨粤语助听器', context)).toEqual({
      withoutCity: '粤语助听器', withoutLanguage: '梅萨助听器',
    });
  });

  it('distinguishes a request for spoken Chinese from a generic language tag', () => {
    const rows = [
      listing({ slug: 'advertisement', profession: 'realtor', languages: ['Chinese'] }),
      listing({ slug: 'speaks', profession: 'realtor', languages: ['Taiwanese'] }),
      listing({ slug: 'document', profession: 'realtor', languages: ['Traditional Chinese'] }),
    ];
    expect(find('中文房仲', rows)).toEqual(['advertisement', 'speaks']);
    for (const query of ['會說中文的房仲', '会讲中文的房仲', '說中文的房仲', 'Chinese-speaking realtor', 'realtor speaking Chinese']) {
      expect(find(query, rows), query).toEqual(['speaks']);
    }
    expect(find('會說中文的房仲', [rows[0]])).toEqual([]);
    expect(find('請問鳳凰城有會說台語的房仲嗎', rows)).toEqual(['speaks']);
  });

  it('matches full business names even when they mention Chinese and no language is recorded', () => {
    const rows = [
      listing({ slug: 'buffet', name: { en: 'High Desert Chinese Buffet' } }),
      listing({ slug: 'school', categorySlug: 'education', name: { en: 'Saguaro Arts', zh: '仙人掌中文藝術學院' } }),
      listing({ slug: 'other', languages: ['Mandarin'] }),
    ];
    expect(find('High Desert Chinese Buffet', rows)).toEqual(['buffet']);
    expect(find('仙人掌中文艺术学院', rows)).toEqual(['school']);
    expect(find('Chinese', rows)).toEqual(['other']);
    expect(find('Mandarin buffet', rows)).toEqual([]);
  });

  it('requires a matching parcel service or affiliation instead of returning a whole category', () => {
    const rows = [
      listing({ slug: 'church', categorySlug: 'faith-community', name: { en: 'Desert Church' } }),
      listing({ slug: 'temple', categorySlug: 'faith-community', name: { en: 'Desert Buddhist Temple' } }),
      listing({ slug: 'tour', categorySlug: 'local-services', name: { en: 'Desert Travel and Tours' } }),
      listing({ slug: 'parcel', categorySlug: 'local-services', name: { en: 'Desert Courier' } }),
      listing({ slug: 'incidental', categorySlug: 'local-services', shortDescription: { en: 'Near a temple and a courier' } }),
    ];
    for (const q of ['教會', 'churches']) expect(find(q, rows), q).toEqual(['church']);
    for (const q of ['寺廟', '佛寺', '寺庙', 'temple']) expect(find(q, rows), q).toEqual(['temple']);
    for (const q of ['快遞', '快递', '寄包裹', 'courier']) expect(find(q, rows), q).toEqual(['parcel']);
    expect(find('旅行社', rows)).toEqual(['tour']);
    expect(find('寺廟', [rows[0]])).toEqual([]);
  });

  it('keeps beauty treatments and medical service types separate', () => {
    const rows = [
      listing({ slug: 'hair', categorySlug: 'beauty-wellness', name: { en: 'Desert Hair Design' } }),
      listing({ slug: 'massage', categorySlug: 'beauty-wellness', services: [{ en: 'Massage' }] }),
      listing({ slug: 'spa', categorySlug: 'beauty-wellness', description: { en: 'Provides head massage and scalp treatments.' } }),
      listing({ slug: 'shop', categorySlug: 'beauty-wellness', description: { en: 'Store next to a massage studio.' } }),
      listing({ slug: 'nails', categorySlug: 'beauty-wellness', services: [{ en: 'Manicures' }] }),
      listing({ slug: 'pharmacy', categorySlug: 'medical', languages: ['Mandarin'], name: { en: 'Desert Pharmacy' } }),
      listing({ ...mesaDoctor, slug: 'clinic', name: { en: 'Community Clinic' } }),
      listing({ slug: 'hospital', categorySlug: 'medical', name: { en: 'Desert Hospital' } }),
    ];
    expect(find('剪髮', rows)).toEqual(['hair']);
    expect(find('按摩', rows)).toEqual(['massage', 'spa']);
    expect(find('美甲', rows)).toEqual(['nails']);
    expect(find('中文药店', rows)).toEqual(['pharmacy']);
    expect(find('醫院', rows)).toEqual(['hospital']);
    expect(find('诊所', rows)).toEqual(['clinic']);
  });

  it('normalizes both scripts for specialty, food and pet-care searches', () => {
    expect(normalizeSearchText('妇产科 肠胃科 肿瘤 矫正 北京烤鸭 煎饼 宠物 盐酥鸡')).toBe('婦產科 腸胃科 腫瘤 矯正 北京烤鴨 煎餅 寵物 鹽酥雞');
  });

  it('recognizes school subject, script and schedule without losing exact names containing another city', () => {
    const rows = [
      listing({
        slug: 'school', city: 'Mesa', name: { en: 'Chinese School of Phoenix' },
        categorySlug: 'education', profession: 'language-school',
        description: { en: 'Traditional Chinese, Zhuyin and Pinyin on Sundays.' },
      }),
      listing({ slug: 'tutor', categorySlug: 'education', profession: 'tutor', languages: ['Mandarin'] }),
    ];
    expect(find('Chinese School of Phoenix', rows)).toEqual(['school']);
    expect(find('Phoenix 中文學校', rows)).toEqual([]);
    expect(find('中文学校 星期日 注音', rows)).toEqual(['school']);
    expect(find('繁體中文 中文學校', rows)).toEqual(['school']);
    expect(find('Mandarin classes', rows)).toEqual(['school']);
  });

  it('ranks businesses named for the service before incidental mentions in either script', () => {
    const rows = [
      listing({ slug: 'menu', description: { en: 'Serves noodles and hot pot.' } }),
      listing({ slug: 'specialist', name: { en: 'Yu Tian Xia Hot Pot' } }),
    ];
    expect(find('火锅', rows)).toEqual(['specialist', 'menu']);
    expect(find('hot pot', rows)).toEqual(['specialist', 'menu']);
  });

  it('can remove only a typed city or language, preserving the other words and original script', () => {
    expect(broadenDirectorySearch('Mesa 粤语 家庭医生', context)).toEqual({
      withoutCity: '粤语 家庭医生', withoutLanguage: 'Mesa 家庭医生',
    });
    expect(broadenDirectorySearch('梅薩粵語家庭醫師', context)).toEqual({
      withoutCity: '粵語家庭醫師', withoutLanguage: '梅薩家庭醫師',
    });
    expect(broadenDirectorySearch('Mandarin-speaking dentist in Phoenix', context)).toEqual({
      withoutCity: 'Mandarin speaking dentist', withoutLanguage: 'dentist Phoenix',
    });
    expect(broadenDirectorySearch('中文學校', context).withoutLanguage).toBeUndefined();
  });
});

describe('directory page search (#545)', () => {
  it('returns results for Chinese queries on the directory listings', async () => {
    for (const query of ['醫生', '地產經紀', '會計', '牙醫', '医生', '会计']) {
      const page = await getDirectoryPage({ q: query }, 1, 24, { site });
      expect(page.totalCount, query).toBeGreaterThan(0);
    }
  });
});

describe('search against Supabase (#545)', () => {
  afterEach(() => {
    vi.doUnmock('@/lib/supabase');
    vi.resetModules();
  });

  it('loads listings without the query and filters them in code', async () => {
    const env = process.env as Record<string, string | undefined>;
    const originalNodeEnv = env.NODE_ENV;
    env.NODE_ENV = 'development';
    const calls: string[] = [];
    const row = (slug: string, category: string, name: string) => ({
      id: slug,
      slug,
      name_en: name,
      name_zh_tw: null,
      city: 'Phoenix',
      status: 'live',
      phone: '602-800-1234',
      address: '1 Main St',
      description_en: name,
      languages: ['English'],
      category: { slug: category },
    });
    const rows = [row('desert-realty', 'real-estate', 'Desert River Realty'), row('noodles', 'dining', 'Noodle House')];
    const query = {
      then(resolve: (value: unknown) => unknown) {
        return Promise.resolve({ data: rows, error: null }).then(resolve);
      },
    } as Record<string, unknown>;
    for (const method of ['contains', 'eq', 'gte', 'ilike', 'in', 'limit', 'neq', 'order', 'overlaps', 'textSearch']) {
      query[method] = (...args: unknown[]) => {
        calls.push(`${method}:${JSON.stringify(args)}`);
        return query;
      };
    }
    vi.resetModules();
    vi.doMock('@/lib/supabase', async (importOriginal) => ({
      ...(await importOriginal<typeof import('@/lib/supabase')>()),
      getSupabaseClient: () => ({ from: () => ({ select: () => query }) }),
      getSupabaseServiceClient: () => null,
      isSupabaseConfigured: () => true,
      isSupabaseServiceConfigured: () => false,
    }));

    try {
      const directory = await import('@/lib/directory');
      const results = await directory.getDirectoryBusinesses({ q: '房仲' }, { site });

      expect(results.map((business) => business.slug)).toEqual(['desert-realty']);
      expect(calls.some((call) => call.startsWith('textSearch'))).toBe(false);
      expect(calls.join('\n')).not.toContain('房仲');
    } finally {
      env.NODE_ENV = originalNodeEnv;
    }
  });
});
