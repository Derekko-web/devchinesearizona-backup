// Directory search that works in Chinese (issue #545).
//
// The Postgres word index ('simple' config) cannot split Chinese into words, so
// 醫生 or 會計 found nothing. Search now runs in code over the listings already
// loaded for the page:
// - Chinese text matches as a substring; English matches at the start of a word.
// - Words a reader types for a category, profession, language or city match the
//   listings recorded with it (醫生 → medical, 牙醫 → dentists, 國語 → Mandarin).
// - Simplified input works: query and listing text both go through the same
//   Simplified → Traditional character map (医生 = 醫生).
// A query with several words (or several known terms run together, as in
// 國語牙醫) must match every one of them.

import { businessCategories } from '@/data/platform-data';
import { CHINESE_SPOKEN_LANGUAGE_VALUES } from '@/lib/listing-trust';
import { getProfessionDefinition, professionDefinitions, type Profession } from '@/lib/professions';
import type { Business, LanguageOption } from '@/lib/types';

type SearchConcept = {
  // What a reader may type, in Traditional Chinese or English (lowercase).
  terms: string[];
  // A listing matches when it is in one of these categories,
  categories?: string[];
  // or has one of these professions,
  professions?: Profession[];
  // or records one of these languages,
  languages?: readonly LanguageOption[];
  // or is in one of these cities,
  cities?: string[];
  // or its text contains one of these words.
  keywords?: string[];
};

const SEARCH_CONCEPTS: SearchConcept[] = [
  { terms: ['醫生', '醫師', '醫療', '診所', '看病', '看醫生', '醫院', '看診'], categories: ['medical'] },
  {
    terms: ['牙醫', '牙科', '牙醫師', '牙醫診所', '看牙', '牙齒', '洗牙', 'dentist', 'dental'],
    professions: ['dentist'],
    keywords: ['dentist', 'dental', 'dds', 'dmd', 'orthodont', '牙醫', '牙科'],
  },
  {
    terms: ['中醫', '針灸', '推拿', '中藥', 'acupuncture', 'acupuncturist'],
    professions: ['acupuncture'],
    keywords: ['acupunct', 'chinese medicine', 'tcm', '中醫', '針灸'],
  },
  {
    terms: ['心理', '心理醫生', '心理醫師', '心理師', '心理諮商', '心理治療', '諮商', '諮商師', 'counselor', 'counseling'],
    professions: ['mental-health'],
    keywords: ['counsel', 'psycholog', 'psychotherap', 'lpc', 'lmft', 'mental health', '心理', '諮商'],
  },
  {
    terms: ['地產', '房地產', '房產', '房仲', '經紀', '經紀人', '地產經紀', '房地產經紀', '房屋', '買房', '賣房', '租房', '中介', '房產中介', 'realtor'],
    categories: ['real-estate'],
  },
  {
    terms: ['房貸', '貸款', '房屋貸款', 'mortgage'],
    professions: ['mortgage'],
    keywords: ['mortgage', '房貸', '貸款'],
  },
  {
    terms: ['會計', '會計師', '報稅', '稅務', '記帳', 'cpa', 'accountant', 'accounting'],
    professions: ['accountant'],
    keywords: ['cpa', 'accountant', 'accounting', 'tax', 'bookkeep', '會計', '報稅', '稅務'],
  },
  {
    terms: ['保險', '保險經紀', '保險經紀人', '保險代理', 'insurance'],
    professions: ['insurance'],
    keywords: ['insurance', '保險'],
  },
  {
    terms: ['律師', '法律', 'lawyer', 'attorney'],
    professions: ['attorney'],
    keywords: ['attorney', 'lawyer', 'law office', 'law firm', 'law group', '律師'],
  },
  {
    terms: ['理財', '理財顧問', '財務顧問', '財務規劃', '投資'],
    professions: ['financial-advisor'],
    keywords: ['financial advis', 'financial plan', 'wealth', '理財'],
  },
  {
    terms: ['中文學校', '中文班', '中文課', '學中文', '語言學校', '華語學校'],
    professions: ['language-school'],
    keywords: ['chinese school', 'language school', '中文學校'],
  },
  { terms: ['補習', '補習班', '家教', '課輔', 'tutor', 'tutoring'], professions: ['tutor'], keywords: ['tutor', 'test prep', '補習', '家教'] },
  { terms: ['學校', '教育', '才藝', '課程'], categories: ['education'] },
  {
    terms: ['餐廳', '餐館', '美食', '吃飯', '小吃', '中餐', '中餐館', '中餐廳', '飯館', '外賣', 'restaurant'],
    categories: ['dining'],
  },
  { terms: ['超市', '超級市場', 'supermarket', 'grocery'], keywords: ['supermarket', 'grocery', 'market', '超市'] },
  { terms: ['購物', '商店', '購物中心'], categories: ['shopping'] },
  { terms: ['美容', '美髮', '髮廊', '剪髮', '按摩', '美甲', 'salon', 'massage'], categories: ['beauty-wellness'] },
  {
    terms: ['裝修', '維修', '水電', '修理', '居家', '家居', '冷氣', '空調', '水管', '電工', 'contractor', 'plumber', 'plumbing', 'hvac'],
    categories: ['home-services'],
    professions: ['contractor'],
  },
  { terms: ['搬家', '搬遷', 'movers'], categories: ['moving'] },
  { terms: ['教會', '教堂', '寺廟', '佛寺', '佛堂', '團契', 'church', 'temple'], categories: ['faith-community'] },
  { terms: ['旅行社', '旅遊', '機票'], keywords: ['travel', 'tour', '旅行社', '旅遊', '機票'] },
  { terms: ['快遞', '寄件', '寄包裹'], categories: ['local-services'] },
  { terms: ['國語', '普通話', '華語', 'mandarin'], languages: ['Mandarin'] },
  { terms: ['粵語', '廣東話', 'cantonese'], languages: ['Cantonese'] },
  { terms: ['台語', '閩南語', '台灣話', 'taiwanese'], languages: ['Taiwanese'] },
  { terms: ['中文', 'chinese'], languages: CHINESE_SPOKEN_LANGUAGE_VALUES },
];

// Other names readers use for cities, beside the site's own Chinese names.
const CITY_NAME_VARIANTS: Record<string, string[]> = {
  Tucson: ['圖森'],
  Glendale: ['格倫代爾'],
};

// Simplified → Traditional for the characters readers type in directory
// searches. Applied to both the query and the listing text, so a character
// with two Traditional forms (面/麵) still matches either way.
const SIMPLIFIED_TO_TRADITIONAL_PAIRS =
  '医醫师師会會计計税稅务務产產经經纪紀险險学學语語国國华華广廣东東话話门門车車买買卖賣楼樓贷貸疗療针針诊診补補习習课課业業' +
  '饭飯馆館面麵汤湯鸡雞鱼魚虾蝦饺餃烧燒腊臘点點龙龍凤鳳钱錢尔爾萨薩伦倫图圖兰蘭亚亞达達罗羅维維时時间間问問报報关關现現发發设設' +
  '银銀换換汇匯兑兌签簽证證护護场場厅廳电電脑腦机機网網视視摄攝养養装裝气氣运運输輸递遞邮郵游遊庙廟团團体體区區儿兒园園钢鋼艺藝' +
  '术術画畫书書写寫读讀汉漢级級试試杂雜货貨礼禮宝寶药藥齿齒镜鏡咨諮询詢财財顾顧资資价價专專厨廚锅鍋粤粵闽閩湾灣简簡单單选選项項' +
  '无無线線认認领領评評论論讯訊闻聞节節庆慶动動农農灯燈满滿腾騰帮幫让讓这這个個们們说說讲講请請谁誰绍紹约約规規划劃济濟银銀' +
  '赁賃奥奧购購调調记記账帳辅輔臺台髮發';

const SIMPLIFIED_TO_TRADITIONAL = (() => {
  const map = new Map<string, string>();
  const characters = Array.from(SIMPLIFIED_TO_TRADITIONAL_PAIRS);
  for (let index = 0; index + 1 < characters.length; index += 2) {
    if (characters[index] !== characters[index + 1]) {
      map.set(characters[index], characters[index + 1]);
    }
  }
  return map;
})();

const CJK_CHARACTER = /[㐀-鿿豈-﫿]/;
const CJK_CHARACTERS = /[㐀-鿿豈-﫿]/g;
const QUERY_PARTS = /[㐀-鿿豈-﫿]+|[^\s㐀-鿿豈-﫿]+/g;

export function normalizeSearchText(value: string): string {
  let result = '';
  for (const character of value.normalize('NFKC').toLowerCase()) {
    result += SIMPLIFIED_TO_TRADITIONAL.get(character) ?? character;
  }
  return result.replace(/\s+/g, ' ').trim();
}

// Latin text as single-spaced words, for start-of-word matching.
function toWords(value: string): string {
  return value.replace(CJK_CHARACTERS, ' ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

type QueryPart =
  | { kind: 'chinese'; text: string; concepts: SearchConcept[] }
  | { kind: 'word'; forms: string[]; concepts: SearchConcept[] };

export type DirectorySearch = {
  parts: QueryPart[];
};

export type DirectorySearchContext = {
  // English city name → Chinese name, from the site profile.
  cityNamesZh?: Record<string, string>;
};

type ConceptIndex = {
  byTerm: Map<string, SearchConcept[]>;
  longestChineseTerm: number;
};

function buildConceptIndex(context: DirectorySearchContext): ConceptIndex {
  const cityConcepts: SearchConcept[] = Object.entries(context.cityNamesZh ?? {}).map(([city, name]) => ({
    terms: [name, ...(CITY_NAME_VARIANTS[city] ?? [])],
    cities: [city],
  }));
  const byTerm = new Map<string, SearchConcept[]>();
  let longestChineseTerm = 0;
  for (const concept of [...SEARCH_CONCEPTS, ...cityConcepts]) {
    for (const rawTerm of concept.terms) {
      const term = normalizeSearchText(rawTerm);
      byTerm.set(term, [...(byTerm.get(term) ?? []), concept]);
      if (CJK_CHARACTER.test(term)) {
        longestChineseTerm = Math.max(longestChineseTerm, term.length);
      }
    }
  }
  return { byTerm, longestChineseTerm };
}

// Known terms inside a run of Chinese, longest first: 國語牙醫 → 國語 + 牙醫.
// Characters between known terms (的, 好, 找…) are skipped.
function findChineseConcepts(text: string, index: ConceptIndex): SearchConcept[] {
  const found: SearchConcept[] = [];
  let position = 0;
  while (position < text.length) {
    let matched = 0;
    for (let length = Math.min(index.longestChineseTerm, text.length - position); length >= 1; length -= 1) {
      const concepts = index.byTerm.get(text.slice(position, position + length));
      if (concepts) {
        found.push(...concepts);
        matched = length;
        break;
      }
    }
    position += matched || 1;
  }
  return found;
}

// "dentists" also looks for "dentist"; "bakeries" for "bakery".
function wordForms(word: string): string[] {
  const forms = [word];
  if (word.length > 4 && word.endsWith('ies')) {
    forms.push(`${word.slice(0, -3)}y`);
  } else if (word.length > 3 && word.endsWith('s') && !word.endsWith('ss')) {
    forms.push(word.slice(0, -1));
  }
  return forms;
}

export function parseDirectorySearch(query: string | undefined, context: DirectorySearchContext = {}): DirectorySearch | null {
  const normalized = normalizeSearchText(query ?? '');
  if (!normalized) {
    return null;
  }

  const index = buildConceptIndex(context);
  const parts: QueryPart[] = [];
  for (const piece of normalized.match(QUERY_PARTS) ?? []) {
    if (CJK_CHARACTER.test(piece)) {
      parts.push({ kind: 'chinese', text: piece, concepts: findChineseConcepts(piece, index) });
      continue;
    }
    for (const word of toWords(piece).split(' ').filter(Boolean)) {
      const forms = wordForms(word);
      const concepts = forms.flatMap((form) => index.byTerm.get(form) ?? []);
      parts.push({ kind: 'word', forms, concepts });
    }
  }

  return parts.length > 0 ? { parts } : null;
}

type SearchableListing = {
  text: string;
  words: string;
};

function searchableListing(business: Business, context: DirectorySearchContext): SearchableListing {
  const category = businessCategories.find((item) => item.slug === business.categorySlug);
  const profession = business.profession ? getProfessionDefinition(business.profession) : undefined;
  const text = normalizeSearchText(
    [
      business.name.en,
      business.name.zh ?? '',
      business.shortDescription.en,
      business.shortDescription.zh ?? '',
      business.description.en,
      business.description.zh ?? '',
      ...business.services.flatMap((service) => [service.en, service.zh ?? '']),
      business.city,
      context.cityNamesZh?.[business.city] ?? '',
      business.region,
      business.address ?? '',
      business.serviceAreaText ?? '',
      ...business.searchAliases,
      category?.name.en ?? '',
      category?.name.zh ?? '',
      profession?.label.en ?? '',
      profession?.label.zh ?? '',
    ].join(' ')
  );
  return { text, words: ` ${toWords(text)} ` };
}

function containsWordStart(listing: SearchableListing, phrase: string): boolean {
  return listing.words.includes(` ${phrase}`);
}

function containsKeyword(listing: SearchableListing, keyword: string): boolean {
  const normalized = normalizeSearchText(keyword);
  return CJK_CHARACTER.test(normalized) ? listing.text.includes(normalized) : containsWordStart(listing, toWords(normalized));
}

function matchesConcept(business: Business, listing: SearchableListing, concept: SearchConcept): boolean {
  return Boolean(
    concept.categories?.includes(business.categorySlug) ||
      (business.profession && concept.professions?.includes(business.profession)) ||
      concept.languages?.some((language) => business.languages.includes(language)) ||
      concept.cities?.some((city) => city.toLowerCase() === business.city.trim().toLowerCase()) ||
      concept.keywords?.some((keyword) => containsKeyword(listing, keyword))
  );
}

// Within one Chinese run, each known term must match (國語牙醫: Mandarin AND
// dentist); several terms of the same kind are alternatives.
function matchesConcepts(business: Business, listing: SearchableListing, concepts: SearchConcept[]): boolean {
  return concepts.length > 0 && concepts.every((concept) => matchesConcept(business, listing, concept));
}

function matchesPart(business: Business, listing: SearchableListing, part: QueryPart): boolean {
  if (part.kind === 'chinese') {
    return listing.text.includes(part.text) || matchesConcepts(business, listing, part.concepts);
  }
  return (
    part.forms.some((form) => containsWordStart(listing, form)) ||
    part.concepts.some((concept) => matchesConcept(business, listing, concept))
  );
}

export function matchesDirectorySearch(
  business: Business,
  search: DirectorySearch,
  context: DirectorySearchContext = {}
): boolean {
  const listing = searchableListing(business, context);
  return search.parts.every((part) => matchesPart(business, listing, part));
}

export function filterBusinessesBySearch(
  businesses: Business[],
  query: string | undefined,
  context: DirectorySearchContext = {}
): Business[] {
  const search = parseDirectorySearch(query, context);
  return search ? businesses.filter((business) => matchesDirectorySearch(business, search, context)) : businesses;
}

// Category pages a query points at (牙醫 → medical, 房仲 → real-estate), for
// the "no results" message.
export function searchCategorySuggestions(query: string | undefined, context: DirectorySearchContext = {}): string[] {
  const search = parseDirectorySearch(query, context);
  const slugs = new Set<string>();
  for (const part of search?.parts ?? []) {
    for (const concept of part.concepts) {
      concept.categories?.forEach((slug) => slugs.add(slug));
      concept.professions?.forEach((value) => {
        const definition = professionDefinitions.find((item) => item.value === value);
        if (definition) {
          slugs.add(definition.category);
        }
      });
    }
  }
  return [...slugs];
}
