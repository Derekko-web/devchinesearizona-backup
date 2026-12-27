// Bilingual directory search (#545, #683).
//
// The Postgres word index ('simple' config) cannot split Chinese into words, so
// 醫生 or 會計 found nothing. Search now runs in code over the listings already
// loaded for the page:
// - Chinese text matches as a substring; English matches at the start of a word.
// - Words a reader types for a category, profession, language or city match the
//   listings recorded with it (醫生 → medical, 牙醫 → dentists, 國語 → Mandarin).
// - Simplified input works: query and listing text both go through the same
//   Simplified → Traditional character map.
// A query with several words (or several known terms run together, as in
// 國語牙醫) must match every one of them.
// - A word that names a profession (律師, 保險, 會計) does not find a listing
//   recorded as another profession just because its description mentions the
//   word: a dentist that accepts insurance is not an insurance agent (#622).

import { businessCategories } from '@/data/platform-data';
import simplifiedSearchAliases from '@/data/search-simplified-aliases.json';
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
  // Some intents require evidence stronger than a matching word, e.g. a
  // business in a supermarket plaza is not necessarily a grocer.
  requires?: (business: Business, listing: SearchableListing) => boolean;
  // A named specialty ranks above a passing mention of a service.
  specialty?: RegExp;
};

const PLUMBING = /\bplumb(er|ing)|水管|水電/;
const ELECTRICAL = /\belectric(ian|al)|電工|水電/;
const HVAC = /\bhvac\b|air conditioning|冷氣|空調/;

function tradeMatch(...trades: RegExp[]) {
  return (business: Business, listing: SearchableListing) => {
    if (business.categorySlug !== 'home-services' && business.profession !== 'contractor') {
      return false;
    }
    const text = business.profession === 'contractor' ? listing.all.text : listing.services.text;
    return trades.some((trade) => trade.test(text));
  };
}

// A specialist must actually list the requested field. A physician's
// generic "doctor" alias alone cannot qualify for a family doctor search.
function physicianSpecialty(terms: string[], evidence: RegExp): SearchConcept {
  return {
    terms,
    professions: ['physician'],
    requires: (business, listing) =>
      business.categorySlug === 'medical' &&
      (!business.profession || business.profession === 'physician') &&
      evidence.test(listing.all.text),
  };
}

// A court instruction to contact an attorney, or a bar association's
// referral page, does not make the organization a law practice.
function isLawPractice(business: Business, listing: SearchableListing) {
  if (business.profession) return business.profession === 'attorney';
  return business.categorySlug === 'legal-finance' &&
    !/\b(?:association|referral|court|interpreters?)\b|協會|公會|法院|法庭|口譯/.test(listing.name.text) &&
    /\b(?:law offices?|law firm|law group|lawyers?|attorneys?)\b|律師(?:樓|事務所)?/.test(listing.name.text);
}

function legalSpecialty(terms: string[], evidence: RegExp): SearchConcept {
  return {
    terms,
    professions: ['attorney'],
    requires: (business, listing) => isLawPractice(business, listing) && evidence.test(listing.all.text),
  };
}

// A category alone does not establish a particular service or affiliation.
// Check the public name, services and aliases, excluding nearby places in prose.
function specificService(terms: string[], category: string, evidence: RegExp): SearchConcept {
  return {
    terms,
    categories: [category],
    requires: (business, listing) => business.categorySlug === category && evidence.test(listing.services.text),
  };
}

const SEARCH_CONCEPTS: SearchConcept[] = [
  { terms: ['醫療', 'medical'], categories: ['medical'] },
  specificService(['診所', 'clinic'], 'medical', /\bclinics?\b|診所/),
  specificService(['醫院', 'hospital'], 'medical', /\bhospitals?\b|醫院/),
  specificService(['藥局', '藥房', '藥店', 'pharmacy', 'drugstore'], 'medical', /\b(?:pharmac(?:y|ies)|drug ?stores?)\b|藥[局房店]/),
  {
    terms: ['醫生', '醫師', '看病', '看醫生', '看診', 'doctor', 'physician'],
    professions: ['physician'],
    requires: (business, listing) =>
      business.categorySlug === 'medical' &&
      (business.profession === 'physician' || business.profession === 'dentist' ||
        (!business.profession && /\b(doctors?|physicians?|md|dentistry|dental|clinic|urgent care)\b|醫師|醫生|診所/.test(listing.services.text))),
  },
  physicianSpecialty(
    ['家庭醫學', '家庭醫學科', '家庭醫師', '家庭醫生', '家醫', '家醫科', 'family doctor', 'family physician', 'family medicine'],
    /\bfamily (?:and preventive )?(medicine|practice|physician|doctor)|家庭醫|家醫/
  ),
  physicianSpecialty(['內科', '內科醫師', '內科醫生', 'internal medicine', 'internist'], /\binternal medicine|\binternist|內科/),
  physicianSpecialty(['皮膚科', '皮膚科醫生', '皮膚科醫師', 'dermatologist'], /dermatolog|皮膚科/),
  physicianSpecialty(['心臟科', '心臟科醫生', '心臟科醫師', 'cardiologist'], /cardiolog|cardiac electrophysiolog|心臟科/),
  physicianSpecialty(['小兒科', '兒科', '兒科醫生', '兒科醫師', 'pediatrician'], /\bpediatrician|\bpediatrics\b|兒科醫/),
  {
    terms: ['牙醫', '牙科', '牙醫師', '牙醫診所', '看牙', '牙齒', '洗牙', 'dentist', 'dental'],
    professions: ['dentist'],
    requires: isDentalPractice,
  },
  {
    terms: ['兒童牙醫', '兒童牙科', '小兒牙醫', '小兒牙科', 'pediatric dentist', 'pediatric dentistry', 'kids dentist'],
    professions: ['dentist'],
    requires: (business, listing) =>
      isDentalPractice(business, listing) && /\bpediatric|children.?s dent|kids dent|兒童牙|小兒牙/.test(listing.all.text),
  },
  {
    terms: ['中醫', '針灸', '推拿', '中藥', 'acupuncture', 'acupuncturist', 'chinese medicine'],
    professions: ['acupuncture'],
    keywords: ['acupunct', 'chinese medicine', 'tcm', '中醫', '針灸'],
  },
  {
    terms: ['心理', '心理醫生', '心理醫師', '心理師', '心理諮商', '心理治療', '諮商', '諮商師', 'counselor', 'counseling'],
    professions: ['mental-health'],
    keywords: ['counsel', 'psycholog', 'psychotherap', 'lpc', 'lmft', 'mental health', '心理', '諮商'],
  },
  {
    terms: ['地產', '房地產', '房產', '房屋', '買房', '賣房', '租房', 'real estate'],
    categories: ['real-estate'],
  },
  {
    terms: ['房仲', '經紀', '經紀人', '地產經紀', '房地產經紀', '中介', '房產中介', 'realtor', 'real estate agent'],
    professions: ['realtor'],
    requires: (business, listing) =>
      business.profession === 'realtor' ||
      (!business.profession && business.categorySlug === 'real-estate' &&
        !/\bassociation\b|協會|公會/.test(listing.name.text) &&
        /\brealt(y|or)|\breal estate|\bbroker|地產|房仲/.test(listing.services.text)),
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
    terms: ['律師', '律師事務所', '律師樓', 'lawyer', 'attorney', 'law firm', 'law office'],
    professions: ['attorney'],
    requires: isLawPractice,
  },
  legalSpecialty(
    ['移民律師', '移民法律師', 'immigration lawyer', 'immigration attorney', 'immigration law firm'],
    /\bimmigration\b|移民/
  ),
  legalSpecialty(
    ['家事律師', '家庭律師', '家庭法律師', '家事法律師', 'family lawyer', 'family attorney', 'family law attorney', 'family law'],
    /\bfamily (?:law|lawyer|attorney)\b|家事法|家庭法|家事律師|家庭律師/
  ),
  legalSpecialty(
    ['勞動律師', '勞動法律師', '勞工律師', '勞資律師', '勞資糾紛', '僱傭律師', '就業律師', 'employment attorney', 'employment lawyer', 'labor lawyer', 'labor law'],
    /\b(?:employment|labo[u]?r) (?:law|litigation|attorney|lawyer|dispute)|勞動法|勞資糾紛|勞工律師/
  ),
  legalSpecialty(
    ['離婚律師', 'divorce lawyer', 'divorce attorney'],
    /\bdivorce\b|離婚/
  ),
  legalSpecialty(
    ['民事訴訟律師', 'civil litigation lawyer', 'civil litigation attorney'],
    /\bcivil litigation\b|民事訴訟/
  ),
  legalSpecialty(
    ['車禍律師', '交通事故律師', 'car accident lawyer', 'car accident attorney'],
    /\b(?:car|auto|motor vehicle) (?:accident|crash)|車禍|交通事故/
  ),
  legalSpecialty(
    ['公司律師', '商業律師', '商法律師', '企業律師', 'business lawyer', 'business attorney', 'corporate attorney', 'corporate lawyer'],
    /\b(?:business|corporate) (?:law|formation|lawyer|attorney|litigation|purchases)|商業法|公司法|商業律師|公司律師|企業律師/
  ),
  legalSpecialty(
    ['人身傷害律師', 'personal injury attorney', 'personal injury lawyer'],
    /\bpersonal injury\b|\binjury claims\b|人身傷害/
  ),
  legalSpecialty(
    ['遺產律師', '遺囑律師', '信託律師', 'probate lawyer', 'probate attorney', 'estate planning attorney', 'estate planning lawyer'],
    /\b(?:probate|estate planning|wills and trusts|estates and trusts)\b|遺產|遺囑|信託/
  ),
  legalSpecialty(
    ['刑事律師', '刑事辯護律師', 'criminal lawyer', 'criminal defense attorney', 'criminal defense lawyer'],
    /\bcriminal (?:law|defen[cs]e|attorney|lawyer)|刑事(?:辯護|案件|律師)/
  ),
  {
    terms: ['法律', '法律服務', '法律資源', 'legal services', 'legal resources'],
    categories: ['legal-finance'],
    requires: (business, listing) => isLawPractice(business, listing) ||
      (business.categorySlug === 'legal-finance' &&
        /bar association|legal (?:services|aid)|court|immigration services|律師協會|法院|法律援助|移民服務/.test(listing.services.text)),
  },
  {
    terms: ['律師協會', '律師公會', 'bar association'],
    requires: (business, listing) => business.categorySlug === 'legal-finance' &&
      /bar association|律師協會|律師公會/.test(listing.services.text),
  },
  {
    terms: ['移民服務', '移民協助', '移民援助', 'immigration help', 'immigration services'],
    requires: (business, listing) => business.categorySlug === 'legal-finance' && (
      isLawPractice(business, listing)
        ? /\bimmigration\b|移民/.test(listing.all.text)
        : !business.profession && /immigration (?:assistance|help|services)|移民(?:服務|協助|援助)/.test(listing.services.text)
    ),
  },
  {
    terms: ['法律援助', '法律扶助', '法律救助', '法援', 'legal aid', 'legal assistance'],
    requires: (business, listing) => business.categorySlug === 'legal-finance' && !business.profession &&
      /\blegal (?:aid|assistance)\b|法律(?:援助|扶助|救助)/.test(listing.services.text),
  },
  {
    terms: ['法院口譯員', '法庭口譯員', '法庭口譯', '法院口譯', '法庭翻譯', '法院翻譯', 'court interpreter', 'court interpretation'],
    requires: (_business, listing) =>
      /\bcourt\b.{0,30}\binterpret|法[庭院](?:口|翻)譯/.test(listing.services.text),
  },
  {
    terms: ['口譯', '口譯員', 'interpreter', 'interpretation'],
    requires: (_business, listing) => /\binterpret(?:ers?|ation)\b|口譯/.test(listing.services.text),
  },
  {
    terms: ['理財', '理財顧問', '財務顧問', '財務規劃'],
    professions: ['financial-advisor'],
    keywords: ['financial advis', 'financial plan', 'wealth', '理財'],
  },
  // 投資 names a topic, not a profession: realtors (investment property) and
  // immigration lawyers (investor visas) stay in its results.
  { terms: ['投資'], keywords: ['financial advis', 'financial plan', 'wealth', '理財'] },
  {
    terms: ['中文學校', '中文班', '中文課', '學中文', '語言學校', '華語學校', 'chinese school', 'chinese language school', 'chinese class', 'chinese classes', 'mandarin class', 'mandarin classes'],
    professions: ['language-school'],
    requires: (business, listing) =>
      business.profession === 'language-school' ||
      (business.categorySlug === 'education' && /chinese (linguistic |language )?(school|class|lesson)|mandarin class|中文(學校|班|課)|華語學校/.test(listing.all.text)),
  },
  { terms: ['星期日', '星期天', '週日', '禮拜天', 'sunday'], keywords: ['週日', '星期日', '星期天', '禮拜天', 'sunday'] },
  { terms: ['注音', '注音符號', 'zhuyin', 'bopomofo'], keywords: ['注音', 'zhuyin', 'bopomofo'] },
  { terms: ['繁體', '繁體中文', '繁體字', 'traditional chinese'], keywords: ['繁體', 'traditional chinese'] },
  { terms: ['簡體', '簡體中文', '簡體字', 'simplified chinese'], keywords: ['簡體', 'simplified chinese'] },
  { terms: ['補習', '補習班', '家教', '課輔', 'tutor', 'tutoring'], professions: ['tutor'], keywords: ['tutor', 'test prep', '補習', '家教'] },
  { terms: ['學校', '教育', '才藝', '課程'], categories: ['education'] },
  {
    // Match the tenant's own listing. A different branch can mention
    // the plaza in its description or refer readers there for pickup.
    terms: ['湄公廣場', '湄公河廣場', 'mekong plaza'],
    requires: (business, listing) => normalizeSearchText(business.city) === 'mesa' &&
      (/\bmekong plaza\b|湄公河?廣場/.test(listing.services.text) ||
        /^66 (?:s|south)\.? dobson (?:road|rd)\b/i.test(business.address ?? '')),
  },
  {
    terms: ['餐廳', '餐館', '美食', '吃飯', '小吃', '中餐', '中餐館', '中餐廳', '飯館', '外賣', '午餐', 'lunch', 'restaurant', 'chinese restaurant', 'chinese food'],
    categories: ['dining'],
    requires: (business) => business.categorySlug === 'dining' &&
      !business.searchAliases.some((word) => word.toLowerCase() === 'supermarket'),
  },
  {
    terms: ['港式點心', '飲茶', '早茶', 'dim sum', 'dimsum'],
    categories: ['dining'],
    requires: (business, listing) => business.categorySlug === 'dining' &&
      /\bdim[ -]?sum\b|港式點心|飲茶|早茶/.test(listing.all.text),
  },
  {
    terms: ['火鍋', '涮涮鍋', '麻辣鍋', '麻辣火鍋', 'hot pot', 'hotpot', 'shabu'],
    categories: ['dining'],
    keywords: ['hot pot', 'hotpot', 'shabu', '火鍋', '涮涮鍋', '麻辣鍋'],
    specialty: /hot[ -]?pot (chain|restaurant)|hotpot\b|火鍋(店|連鎖)|\bshabu/,
    requires: (business, listing) => business.categorySlug === 'dining' &&
      /hot[ -]?pots?\b|\bshabu|火鍋|涮涮鍋|麻辣鍋/.test(listing.all.text),
  },
  {
    terms: ['超市', '超級市場', '雜貨店', 'supermarket', 'grocery', 'grocery store', 'grocer', 'asian market', 'chinese market', 'food market', 'chinese grocery', 'chinese grocery store'],
    categories: ['shopping'],
    keywords: ['market', 'supermarket', 'grocery', '超市'],
    requires: isGrocer,
  },
  { terms: ['購物', '商店', '購物中心'], categories: ['shopping'] },
  { terms: ['美容'], categories: ['beauty-wellness'] },
  specificService(['美髮', '髮廊', '剪髮', '理髮', 'haircut', 'hair salon'], 'beauty-wellness', /\b(?:hair|haircuts?|hairstylist|barber)|美發|發廊|剪發|理發/),
  {
    terms: ['按摩', 'massage'],
    categories: ['beauty-wellness'],
    requires: (business, listing) => business.categorySlug === 'beauty-wellness' && (
      /\bmassage|按摩/.test(listing.services.text) ||
      /\b(?:head|foot|body|scalp|sports|swedish|deep tissue) massage\b|[頭足腳身部]按摩/.test(listing.all.text)
    ),
  },
  specificService(['美甲', 'nail salon', 'manicure'], 'beauty-wellness', /\b(?:nail|manicur|pedicur)|美甲/),
  specificService(['salon'], 'beauty-wellness', /\bsalon|髮廊|發廊|美容院/),
  {
    terms: ['裝修', '維修', '修理', '居家', '家居', 'contractor'],
    categories: ['home-services'],
    professions: ['contractor'],
  },
  {
    terms: ['水電', '水電工', '水電維修'],
    categories: ['home-services'],
    requires: tradeMatch(PLUMBING, ELECTRICAL),
  },
  { terms: ['水管', '水管工', 'plumber', 'plumbing'], categories: ['home-services'], requires: tradeMatch(PLUMBING) },
  { terms: ['電工', 'electrician', 'electrical'], categories: ['home-services'], requires: tradeMatch(ELECTRICAL) },
  { terms: ['冷氣', '空調', 'hvac', 'air conditioning'], categories: ['home-services'], requires: tradeMatch(HVAC) },
  { terms: ['搬家', '搬遷', 'movers'], categories: ['moving'] },
  specificService(['教會', '教堂', '團契', 'church', 'churches'], 'faith-community', /\b(?:church|fellowship|chapel)\b|教會|教堂|團契/),
  specificService(['寺廟', 'temple'], 'faith-community', /\btemples?\b|寺廟|佛堂|[寺廟]/),
  specificService(['佛寺', '佛堂', 'buddhist temple'], 'faith-community', /\bbuddhist (?:temple|monastery)|佛[寺堂]|佛教/),
  { terms: ['旅行社', '旅遊', '機票'], keywords: ['travel', 'tour', '旅行社', '旅遊', '機票'] },
  specificService(['快遞', '寄件', '寄包裹', 'courier', 'parcel delivery'], 'local-services', /\b(?:couriers?|shipping|parcel delivery)\b|快遞|寄件|寄包裹/),
  { terms: ['國語', '普通話', '華語', 'mandarin', 'mandarin speaking'], languages: ['Mandarin'] },
  { terms: ['粵語', '廣東話', 'cantonese', 'cantonese speaking'], languages: ['Cantonese'] },
  { terms: ['台語', '閩南語', '台灣話', 'taiwanese'], languages: ['Taiwanese'] },
  { terms: ['中文', '華人', 'chinese'], languages: CHINESE_SPOKEN_LANGUAGE_VALUES },
  // A generic Chinese tag may only document an advertisement.
  {
    terms: ['會說中文', '會講中文', '說中文', '講中文', '會中文', 'chinese speaking', 'speaking chinese', 'speaks chinese'],
    languages: CHINESE_SPOKEN_LANGUAGE_VALUES.filter((language) => language !== 'Chinese'),
  },
];

function isGrocer(business: Business, listing: SearchableListing): boolean {
  if (!['shopping', 'dining'].includes(business.categorySlug)) return false;
  // Plaza imports include the name of the shopping center in every tenant's
  // aliases. Accept an explicit service or a grocery name, not an address.
  const groceryLabel = /^(supermarkets?|groceries|grocers?|grocery(?: store)?|超市|超級市場|雜貨店)$/;
  const labels = [...business.searchAliases, ...business.services.flatMap(({ en, zh }) => [en, zh ?? ''])];
  if (labels.some((label) => groceryLabel.test(normalizeSearchText(label)))) return true;
  if (/\b(super)?market plaza\b|超市旁/.test(listing.name.text)) return false;
  return /\b(supermarkets?|grocers?|grocery|groceries)\b|超市|超級市場|雜貨店/.test(listing.name.text) ||
    (business.categorySlug === 'shopping' && /\b(markets?|mart)\b/.test(listing.name.text));
}

function isDentalPractice(business: Business, listing: SearchableListing): boolean {
  return business.profession === 'dentist' ||
    (!business.profession && business.categorySlug === 'medical' &&
      /\b(dentist|dental|dds|dmd|orthodont)|牙醫|牙科/.test(listing.services.text));
}

// Other names readers use for cities, beside the site's own Chinese names.
const CITY_NAME_VARIANTS: Record<string, string[]> = {
  Tucson: ['圖森'],
  Glendale: ['格倫代爾'],
};

// Simplified → Traditional character pairs, applied to both the query and the
// listing text, so a reader typing Simplified finds Traditional listings and a
// character with two Traditional forms (面/麵) matches either way. The pairs
// live in a data file under "aliases": Simplified spellings are allowed only in
// search aliases.
const SIMPLIFIED_TO_TRADITIONAL = new Map(
  simplifiedSearchAliases.aliases.map((pair) => Array.from(pair) as [string, string])
);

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
  | { kind: 'chinese'; text: string; source: string; concepts: SearchConcept[] }
  | { kind: 'word'; forms: string[]; source: string; concepts: SearchConcept[] };

export type DirectorySearch = {
  parts: QueryPart[];
  normalized: string;
};

export type DirectorySearchContext = {
  // English city name → Chinese name, from the site profile.
  cityNamesZh?: Record<string, string>;
};

type ConceptIndex = {
  byTerm: Map<string, SearchConcept[]>;
  longestChineseTerm: number;
  // Most words in an English term ("hot pot" is 2).
  longestWordTerm: number;
};

function buildConceptIndex(context: DirectorySearchContext): ConceptIndex {
  const cityConcepts: SearchConcept[] = Object.entries(context.cityNamesZh ?? {}).map(([city, name]) => ({
    terms: [city, name, ...(CITY_NAME_VARIANTS[city] ?? [])],
    cities: [city],
  }));
  const byTerm = new Map<string, SearchConcept[]>();
  let longestChineseTerm = 0;
  let longestWordTerm = 1;
  for (const concept of [...SEARCH_CONCEPTS, ...cityConcepts]) {
    for (const rawTerm of concept.terms) {
      const term = normalizeSearchText(rawTerm);
      byTerm.set(term, [...(byTerm.get(term) ?? []), concept]);
      if (CJK_CHARACTER.test(term)) {
        longestChineseTerm = Math.max(longestChineseTerm, term.length);
      } else {
        longestWordTerm = Math.max(longestWordTerm, term.split(' ').length);
      }
    }
  }
  return { byTerm, longestChineseTerm, longestWordTerm };
}

// Known terms inside a run of Chinese, longest first: 國語牙醫 → 國語 + 牙醫.
// Only conversational connectors can be dropped. Keep the same constraints
// whether the reader adds spaces between a city and a specialty or not.
function findChineseConcepts(text: string, index: ConceptIndex): SearchConcept[] {
  const found: SearchConcept[] = [];
  let position = 0;
  let gapStart = 0;
  const qualifiers: string[] = [];
  while (position < text.length) {
    let matched = 0;
    for (let length = Math.min(index.longestChineseTerm, text.length - position); length >= 1; length -= 1) {
      const concepts = index.byTerm.get(text.slice(position, position + length));
      if (concepts) {
        if (position > gapStart) qualifiers.push(text.slice(gapStart, position));
        gapStart = position + length;
        found.push(...concepts);
        matched = length;
        break;
      }
    }
    position += matched || 1;
  }
  if (!found.length) return found;
  if (gapStart < text.length) qualifiers.push(text.slice(gapStart));
  for (const gap of qualifiers) {
    // Strip request phrases only at the boundaries. A character such as
    // 好 inside an unfamiliar name can be significant.
    const word = gap
      .replace(/^(?:我想|請問|請推薦|推薦|附近|有沒有|有會說|有會講|能否|尋找|會說|會講|專業|好的|好吃的|找|的|說|講)+/, '')
      .replace(/(?:附近|推薦|的|嗎)$/, '');
    if (!word || /^(?:有|好|在|會|哪家|哪間|哪裡|哪裏|可以|能|店)$/.test(word)) continue;
    found.push({ terms: [word], requires: (_business, listing) => listing.all.text.includes(word) });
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

// English words, with a known term of several words kept together: "hot pot"
// is one part, so "hot and sour soup" plus "pot stickers" is not a match.
function wordParts(rawWords: string[], index: ConceptIndex): QueryPart[] {
  const words = rawWords.map(normalizeSearchText);
  const parts: QueryPart[] = [];
  let position = 0;
  while (position < words.length) {
    let length = Math.min(index.longestWordTerm, words.length - position);
    for (; length >= 1; length -= 1) {
      const leading = words.slice(position, position + length - 1);
      const forms = wordForms(words[position + length - 1]).map((form) => [...leading, form].join(' '));
      const concepts = forms.flatMap((form) => index.byTerm.get(form) ?? []);
      if (length === 1 || concepts.length > 0) {
        const source = rawWords.slice(position, position + length).join(' ');
        parts.push({ kind: 'word', forms, source, concepts });
        break;
      }
    }
    position += length;
  }
  return parts;
}

export function parseDirectorySearch(query: string | undefined, context: DirectorySearchContext = {}): DirectorySearch | null {
  const original = (query ?? '').normalize('NFKC');
  const normalized = normalizeSearchText(original);
  if (!normalized) {
    return null;
  }

  const index = buildConceptIndex(context);
  const parts: QueryPart[] = [];
  let words: string[] = [];
  for (const piece of original.match(QUERY_PARTS) ?? []) {
    if (CJK_CHARACTER.test(piece)) {
      parts.push(...wordParts(words, index));
      words = [];
      const text = normalizeSearchText(piece);
      parts.push({ kind: 'chinese', text, source: piece, concepts: findChineseConcepts(text, index) });
      continue;
    }
    words.push(...toWords(piece).split(' ').filter(Boolean));
  }
  parts.push(...wordParts(words, index));

  // An English preposition connecting a service and a recognized city
  // does not require the listing to contain that literal preposition.
  const meaningful = parts.filter((part, position) =>
    !(part.kind === 'word' && part.forms[0] === 'in' &&
      parts[position + 1]?.concepts.some((concept) => concept.cities))
  );
  return meaningful.length > 0 ? { parts: meaningful, normalized } : null;
}

type SearchableText = {
  text: string;
  words: string;
};

type SearchableListing = {
  // Everything a reader can see on the listing.
  all: SearchableText;
  // What the listing is: names, services, search aliases, place, category and
  // profession, without the descriptions.
  identity: SearchableText;
  // Explicit services exclude location, generic category labels and prose.
  services: SearchableText;
  name: SearchableText;
};

function searchableText(values: string[]): SearchableText {
  const text = normalizeSearchText(values.join(' '));
  return { text, words: ` ${toWords(text)} ` };
}

function searchableListing(business: Business, context: DirectorySearchContext): SearchableListing {
  const category = businessCategories.find((item) => item.slug === business.categorySlug);
  const profession = business.profession ? getProfessionDefinition(business.profession) : undefined;
  const name = [business.name.en, business.name.zh ?? ''];
  const services = [...name, ...business.services.flatMap((service) => [service.en, service.zh ?? '']), ...business.searchAliases];
  const identity = [
    ...services,
    business.city,
    context.cityNamesZh?.[business.city] ?? '',
    business.region,
    business.address ?? '',
    business.serviceAreaText ?? '',
    category?.name.en ?? '',
    category?.name.zh ?? '',
    profession?.label.en ?? '',
    profession?.label.zh ?? '',
  ];
  const descriptions = [
    business.shortDescription.en,
    business.shortDescription.zh ?? '',
    business.description.en,
    business.description.zh ?? '',
  ];
  return {
    all: searchableText([...identity, ...descriptions]),
    identity: searchableText(identity),
    services: searchableText(services),
    name: searchableText(name),
  };
}

function containsWordStart(listing: SearchableText, phrase: string): boolean {
  return listing.words.includes(` ${phrase}`);
}

function containsKeyword(listing: SearchableText, keyword: string): boolean {
  const normalized = normalizeSearchText(keyword);
  return CJK_CHARACTER.test(normalized) ? listing.text.includes(normalized) : containsWordStart(listing, toWords(normalized));
}

function matchesConcept(business: Business, searchable: SearchableListing, listing: SearchableText, concept: SearchConcept): boolean {
  if (concept.requires) {
    return concept.requires(business, searchable);
  }
  return Boolean(
    concept.categories?.includes(business.categorySlug) ||
      (business.profession && concept.professions?.includes(business.profession)) ||
      concept.languages?.some((language) => business.languages.includes(language)) ||
      concept.cities?.some((city) => city.toLowerCase() === business.city.trim().toLowerCase()) ||
      concept.keywords?.some((keyword) => containsKeyword(listing, keyword))
  );
}

// 律師 names attorneys. A listing recorded as another profession (a financial
// advisor who works with clients' attorneys, a realtor who once practised
// law) is not found by a mention in its descriptions; its name, services and
// search aliases still count (#622).
function namesAnotherProfession(business: Business, part: QueryPart): boolean {
  if (!business.profession) {
    return false;
  }
  const named = part.concepts.flatMap((concept) => concept.professions ?? []);
  return named.length > 0 && !named.includes(business.profession);
}

function matchesPart(business: Business, searchable: SearchableListing, part: QueryPart): boolean {
  const listing = namesAnotherProfession(business, part) ? searchable.identity : searchable.all;
  const matches = (concept: SearchConcept) => matchesConcept(business, searchable, listing, concept);
  // A city in a business description or a language in an alias does not
  // establish coverage. Enforce these even when the full phrase is present.
  if (part.concepts.some((concept) => concept.requires || concept.languages || concept.cities)) {
    return part.concepts.every(matches);
  }
  if (part.kind === 'chinese') {
    return listing.text.includes(part.text) || (part.concepts.length > 0 && part.concepts.every(matches));
  }
  return part.forms.some((form) => containsWordStart(listing, form)) || part.concepts.some(matches);
}

export function matchesDirectorySearch(
  business: Business,
  search: DirectorySearch,
  context: DirectorySearchContext = {}
): boolean {
  // Preserve an exact name even when it contains "Chinese" or a different
  // city. Explicit dropdown filters still apply, and no language is inferred.
  if (isExactName(business, search)) {
    return true;
  }
  const listing = searchableListing(business, context);
  return search.parts.every((part) => matchesPart(business, listing, part));
}

function isExactName(business: Business, search: DirectorySearch): boolean {
  return [business.name.en, business.name.zh].some((name) => name && normalizeSearchText(name) === search.normalized);
}

// A stable sort: recorded profession and listing name beat incidental mentions.
// Existing promotion and completeness order is preserved within equal scores.
// Explicit distance, date and alphabetic sorts bypass this function.
export function rankDirectoryMatches(
  businesses: Business[],
  search: DirectorySearch,
  context: DirectorySearchContext = {}
): Business[] {
  const topics = search.parts.filter((part) =>
    !part.concepts.length || part.concepts.some((concept) => !concept.cities && !concept.languages)
  );
  const professions = topics.flatMap((part) => part.concepts.flatMap((concept) => concept.professions ?? []));
  const score = (business: Business) => {
    if (isExactName(business, search)) return 4;
    if (business.profession && professions.includes(business.profession)) return 3;
    if (!topics.length) return 0;
    const listing = searchableListing(business, context);
    const matchesName = topics.some((part) => {
      if (part.concepts.some((concept) => concept.keywords?.some((word) => containsKeyword(listing.name, word)))) {
        return true;
      }
      return part.kind === 'chinese'
        ? listing.name.text.includes(part.text)
        : part.forms.some((form) => containsWordStart(listing.name, form));
    });
    if (matchesName) return 2;
    return Number(topics.some((part) => part.concepts.some((concept) =>
      concept.specialty?.test(listing.all.text) ||
      concept.keywords?.some((word) => containsKeyword(listing.services, word))
    )));
  };
  return businesses
    .map((business) => ({ business, score: score(business) }))
    .sort((left, right) => right.score - left.score)
    .map(({ business }) => business);
}

// Offer a broader search only as an explicit link. Removing a constraint from
// 國語牙醫 or Mesa Cantonese family doctor must keep the rest of the intent.
export function broadenDirectorySearch(query: string | undefined, context: DirectorySearchContext = {}) {
  const search = parseDirectorySearch(query, context);
  function remove(key: 'languages' | 'cities') {
    if (!search?.parts.some((part) => part.concepts.some((concept) => concept[key]))) return undefined;
    const kept = search.parts.map((part) => {
      const matching = part.concepts.filter((concept) => concept[key]);
      if (!matching.length) return part.source;
      if (part.kind === 'word') return '';
      let text = part.source;
      for (const concept of matching) {
        // Character aliases are one-to-one, so the normalized match offsets
        // also preserve the script the reader used in the retained words.
        const normalized = normalizeSearchText(text);
        const term = concept.terms.map(normalizeSearchText)
          .sort((a, b) => b.length - a.length)
          .find((word) => normalized.includes(word));
        if (term) {
          const start = normalized.indexOf(term);
          text = text.slice(0, start) + text.slice(start + term.length);
        }
      }
      const remaining = normalizeSearchText(text).replace(/^(?:會說|說|的)+/, '');
      return text.slice(text.length - remaining.length).replace(/的$/, '');
    });
    return kept.filter(Boolean).join(' ');
  }
  return { withoutCity: remove('cities'), withoutLanguage: remove('languages') };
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
