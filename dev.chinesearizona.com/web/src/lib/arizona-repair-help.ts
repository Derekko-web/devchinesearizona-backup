import { normalizeSearchText, parseDirectorySearch, type DirectorySearchContext } from '@/lib/directory-search';

type Resource = {
  href: string;
  title: { en: string; zh: string };
  detail: { en: string; zh: string };
};

// External references only. Never add them to listing counts, sponsorship
// inventory, search ranking, map pins or business contact analytics.
const registry: Resource = {
  href: 'https://azroc.my.site.com/AZRoc/s/contractor-search',
  title: { en: 'Arizona contractor license lookup', zh: '查詢亞利桑那州承包商執照' },
  detail: {
    en: 'Search by name or ROC number. Compare the license status and trade with your project.',
    zh: '輸入公司名稱或 ROC 執照號碼，核對執照狀態與工程類別。',
  },
};

const consumer: Resource = {
  href: 'https://www.azag.gov/consumer/tips/home-improvement-schemes-solicitations',
  title: { en: 'Check a home repair offer', zh: '核實修繕報價' },
  detail: {
    en: 'The Arizona Attorney General explains how to compare offers and recognize pressure to sign.',
    zh: '州檢察長辦公室說明如何比較報價，並辨識催促簽約的推銷手法。',
  },
};

const referralLine: Resource = {
  href: 'https://211arizona.org/about-us/',
  title: { en: '211 Arizona referral line', zh: '亞利桑那州 211 轉介服務' },
  detail: {
    en: 'Dial 211 to ask about repair assistance and request an interpreter. Confirm eligibility and the contractor’s language separately.',
    zh: '撥打 211 詢問修繕資源，可提出口譯需求。申請資格及承包商的服務語言須另行確認。',
  },
};

function pimaRepairs(locale: 'en' | 'zh'): Resource {
  return {
    href: locale === 'zh'
      ? 'https://pcoa.org/zh-CN/directory?cat_id=252'
      : 'https://pcoa.org/directory?cat_id=252',
    title: { en: 'Pima Council on Aging repair directory', zh: '皮馬縣老年人理事會修繕名錄（簡體中文）' },
    detail: {
      en: 'Clients pay for these services. Ask about costs, licensing and language support before booking.',
      zh: '名錄所列服務需自費。預約前，請確認費用、執照與服務語言。',
    },
  };
}

const homeGuide: Resource = {
  href: 'https://www.epa.gov/lead/protect-your-family-lead-your-home-real-estate-disclosure',
  title: { en: 'EPA guide for homes built before 1978', zh: '美國環保署老屋修繕指南' },
  detail: {
    en: 'Read about lead paint and dust before repairs. Available in English and both Chinese scripts.',
    zh: '翻修 1978 年前建造的房屋，可先閱讀含鉛油漆及粉塵防護指南。提供繁體中文、簡體中文及英文版。',
  },
};

const tucsonWater: Resource = {
  href: 'https://www.tucsonaz.gov/Departments/Tucson-Water/Conservation/Low-Income-Conservation-Programs/Free-Emergency-Plumbing-Repairs',
  title: { en: 'Tucson Water emergency repairs', zh: '土桑水務局緊急水管修繕' },
  detail: {
    en: 'Eligible Tucson Water customers can apply for water or drain repairs. Check income limits and availability.',
    zh: '符合資格的 Tucson Water 用戶可申請供水或排水管修繕。請先查詢收入門檻及受理情形。',
  },
};

const cityPrograms: Record<string, Resource> = {
  tucson: {
    href: 'https://www.tucsonaz.gov/Departments/Housing-and-Community-Development/Homeowner-Repair-Programs',
    title: { en: 'Tucson homeowner repair programs', zh: '土桑自住房屋修繕方案' },
    detail: {
      en: 'Check repair eligibility and ask the city about language assistance with your application.',
      zh: '請向土桑市府查詢申請資格及填表時可用的語言協助。',
    },
  },
  phoenix: {
    href: 'https://www.phoenix.gov/administration/departments/nsd/housing-repairs.html',
    title: { en: 'Phoenix home repair programs', zh: '鳳凰城房屋修繕方案' },
    detail: {
      en: 'Owner-occupants can check income requirements and request an assessment for eligible repairs.',
      zh: '自住屋主可查詢收入門檻，並申請評估符合條件的修繕項目。',
    },
  },
  chandler: {
    href: 'https://www.chandleraz.gov/residents/neighborhood-resources/community-development/housing-rehabilitation-programs',
    title: { en: 'Chandler emergency repairs', zh: '錢德勒緊急修繕方案' },
    detail: {
      en: 'Check eligibility for help with urgent repairs affecting health or safety.',
      zh: '若房屋問題危及健康或安全，請查詢緊急修繕補助條件。',
    },
  },
};

export function arizonaRepairHelp(
  filters: { category?: string; q?: string; city?: string },
  context: DirectorySearchContext,
  locale: 'en' | 'zh' = 'en'
): Resource[] {
  const search = parseDirectorySearch(filters.q, context);
  const concepts = search?.parts.flatMap((part) => part.concepts) ?? [];
  if (filters.category !== 'home-services' && !concepts.some((c) => c.categories?.includes('home-services'))) return [];

  // A conflicting city filter is a reason to offer statewide help only.
  const cities = new Set(concepts.flatMap((c) => c.cities ?? []).map(normalizeSearchText));
  if (filters.city?.trim()) cities.add(normalizeSearchText(filters.city));
  const city = cities.size === 1 ? [...cities][0] : '';
  const program = city === 'tucson' && /\bplumb(?:ing|ers?)\b|水管/.test(search?.normalized ?? '')
    ? tucsonWater
    : Object.hasOwn(cityPrograms, city) ? cityPrograms[city] : consumer;
  return [registry, program, referralLine, ...(city === 'tucson' ? [pimaRepairs(locale)] : []), homeGuide];
}
