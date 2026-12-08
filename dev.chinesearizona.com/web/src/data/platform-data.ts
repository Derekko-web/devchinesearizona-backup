import type {
  Article,
  Business,
  BusinessCategory,
  CommunityPost,
  Guide,
  Profile,
  Review,
} from '@/lib/types';
import { businessReviewOverrides } from '@/data/business-review-overrides';
import { events } from '@/data/events';
import { coreGuides, newcomerGuides, seasonalGuides } from '@/data/guides';
import generatedAustinLocalArticles from '@/data/generated-austin-local-articles.json';
import generatedDirectoryBusinesses from '@/data/generated-directory-businesses.json';
import generatedLosAngelesLocalArticles from '@/data/generated-los-angeles-local-articles.json';
import generatedLocalArticles from '@/data/generated-local-articles.json';
import generatedSfBayDirectoryBusinesses from '@/data/generated-sf-bay-directory-businesses.json';
import generatedSfBayLocalArticles from '@/data/generated-sf-bay-local-articles.json';
import losAngelesDirectoryBusinessesData from '@/data/los-angeles-directory-businesses.json';
import { applyBusinessDirectoryOverride } from '@/lib/business-directory-overrides';
import { formatPhoneNumber } from '@/lib/phone';

type JsonArrayImport<T> = T[] | { default: T[] };

function unwrapJsonArray<T>(value: JsonArrayImport<T>, label: string): T[] {
  const arrayValue = Array.isArray(value) ? value : value.default;

  if (!Array.isArray(arrayValue)) {
    throw new Error(`${label} must be an array`);
  }

  return arrayValue;
}

export type ImportedBusiness = Omit<
  Business,
  'address' | 'serviceAreaText' | 'phone' | 'email' | 'website' | 'menuUrl' | 'priceRange' | 'coordinates'
> & {
  address?: string | null;
  serviceAreaText?: string | null;
  phone?: string | null;
  email?: string | null;
  website?: string | null;
  menuUrl?: string | null;
  priceRange?: string | null;
  coordinates?: Business['coordinates'] | null;
  sourceUrls?: string[];
};

export type ImportedArticle = Omit<
  Article,
  | 'updatedAt'
  | 'sourceName'
  | 'sourceUrl'
  | 'sourceId'
  | 'republishedWithPermission'
  | 'series'
  | 'freshnessTier'
  | 'sourcePolicy'
  | 'relatedCategorySlugs'
  | 'ctaBusinessSlugs'
  | 'personaTargets'
  | 'sourceLinks'
> & {
  updatedAt?: string | null;
  sourceName?: string | null;
  sourceUrl?: string | null;
  sourceId?: string | null;
  republishedWithPermission?: boolean | null;
  series?: Article['series'] | null;
  freshnessTier?: Article['freshnessTier'] | null;
  sourcePolicy?: Article['sourcePolicy'] | null;
  relatedCategorySlugs?: string[] | null;
  ctaBusinessSlugs?: string[] | null;
  personaTargets?: Article['personaTargets'] | null;
  sourceLinks?: Article['sourceLinks'] | null;
};

export function normalizeImportedBusiness(business: ImportedBusiness): Business {
  const reviewOverride = businessReviewOverrides[business.slug];
  const businessFields = { ...business };
  delete businessFields.sourceUrls;

  return applyBusinessDirectoryOverride({
    ...businessFields,
    address: business.address ?? undefined,
    serviceAreaText: business.serviceAreaText ?? undefined,
    phone: formatPhoneNumber(business.phone),
    email: business.email ?? undefined,
    website: business.website ?? undefined,
    menuUrl: business.menuUrl ?? undefined,
    priceRange: business.priceRange ?? undefined,
    coordinates: business.coordinates ?? undefined,
    verified: true,
    newcomerFriendly: business.newcomerFriendly ?? false,
    verificationState: 'editor_verified',
    rating: reviewOverride?.rating ?? business.rating,
    reviewCount: reviewOverride?.reviewCount ?? business.reviewCount,
  });
}

const scrapedBusinesses = (generatedDirectoryBusinesses as ImportedBusiness[])
  .map(normalizeImportedBusiness);

export const losAngelesBusinesses: Business[] = (losAngelesDirectoryBusinessesData as ImportedBusiness[])
  .map(normalizeImportedBusiness);

export const sfBayBusinesses: Business[] = (generatedSfBayDirectoryBusinesses as ImportedBusiness[])
  .map(normalizeImportedBusiness);

export function normalizeImportedArticle(article: ImportedArticle): Article {
  const sourceName = article.sourceName ?? undefined;
  const sourceUrl = article.sourceUrl ?? undefined;

  return {
    ...article,
    updatedAt: article.updatedAt ?? undefined,
    series: article.series ?? 'community-wire',
    freshnessTier: article.freshnessTier ?? 'archive',
    sourcePolicy: article.sourcePolicy ?? 'republish_with_permission',
    relatedCategorySlugs: article.relatedCategorySlugs ?? [],
    ctaBusinessSlugs: article.ctaBusinessSlugs ?? [],
    personaTargets: article.personaTargets ?? ['local_families'],
    sourceLinks:
      article.sourceLinks ??
      (sourceUrl
        ? [
            {
              label: {
                en: sourceName ?? 'Source',
                zh: sourceName ?? '來源',
              },
              url: sourceUrl,
              source: sourceName ?? 'Source',
            },
          ]
        : []),
    authorProfileSlug: article.authorProfileSlug ?? undefined,
    sourceName,
    sourceUrl,
    sourceId: article.sourceId ?? undefined,
    republishedWithPermission: article.republishedWithPermission ?? false,
  };
}

export const businessCategories: BusinessCategory[] = [
  {
    slug: 'real-estate',
    name: { en: 'Real Estate', 'zh': '房地產' },
    description: {
      en: 'Housing, home buying, mortgages, and relocation support.',
      'zh': '房屋買賣、貸款與搬遷安家服務。',
    },
    icon: 'home',
  },
  {
    slug: 'medical',
    name: { en: 'Medical', 'zh': '醫療保健' },
    description: {
      en: 'Primary care, specialists, urgent care, and family health support.',
      'zh': '家庭醫師、專科、急診與健康支援。',
    },
    icon: 'heart',
  },
  {
    slug: 'legal-finance',
    name: { en: 'Legal & Finance', 'zh': '法律財務' },
    description: {
      en: 'Immigration, tax, business setup, and financial planning.',
      'zh': '移民、報稅、公司設立與財務規劃。',
    },
    icon: 'scale',
  },
  {
    slug: 'dining',
    name: { en: 'Dining', 'zh': '餐廳美食' },
    description: {
      en: 'Restaurants, bakeries, bubble tea, and grocery anchors.',
      'zh': '餐廳、小吃、手搖飲與亞洲超市。',
    },
    icon: 'utensils',
  },
  {
    slug: 'shopping',
    name: { en: 'Shopping', zh: '購物零售' },
    description: {
      en: 'Markets, bookstores, gifts, everyday retail, and plaza shopping anchors.',
      zh: '超市、書店、禮品店、日常零售與商場主力店。',
    },
    icon: 'briefcase',
  },
  {
    slug: 'beauty-wellness',
    name: { en: 'Beauty & Wellness', zh: '美容養生' },
    description: {
      en: 'Salons, massage, skincare, and personal wellness services.',
      zh: '髮廊、按摩、保養與個人養生服務。',
    },
    icon: 'heart',
  },
  {
    slug: 'local-services',
    name: { en: 'Local Services', zh: '在地服務' },
    description: {
      en: 'Shipping, travel, print, and practical neighborhood support.',
      zh: '寄件、旅遊、列印與日常社區支援服務。',
    },
    icon: 'wrench',
  },
  {
    slug: 'home-services',
    name: { en: 'Home Services', 'zh': '居家維修' },
    description: {
      en: 'HVAC, plumbing, electrical, and move-in repairs.',
      'zh': '冷氣、水電、修繕與入住前整理。',
    },
    icon: 'wrench',
  },
  {
    slug: 'moving',
    name: { en: 'Moving & Relocation', 'zh': '搬遷物流' },
    description: {
      en: 'Moving, settling in, and newcomer logistics.',
      'zh': '搬家、安家與新移居民支援。',
    },
    icon: 'truck',
  },
  {
    slug: 'education',
    name: { en: 'Education', 'zh': '教育學習' },
    description: {
      en: 'Schools, tutoring, language programs, and enrichment.',
      'zh': '學校、補習、中文教育與才藝課程。',
    },
    icon: 'graduation-cap',
  },
  {
    slug: 'faith-community',
    name: { en: 'Faith & Community', zh: '信仰社群' },
    description: {
      en: 'Churches, temples, fellowships, and community faith anchors.',
      zh: '教會、寺院、團契與在地信仰社群據點。',
    },
    icon: 'users',
  },
  {
    slug: 'travel',
    name: { en: 'Travel', zh: '旅遊交通' },
    description: {
      en: 'Flights, ticketing support, airport planning, and long-haul family travel help.',
      zh: '機票、機場動線、長途返鄉與家庭旅行支援。',
    },
    icon: 'plane',
  },
  {
    slug: 'jobs',
    name: { en: 'Jobs & Career', zh: '工作職涯' },
    description: {
      en: 'Career support, resume help, and newcomer hiring navigation.',
      zh: '職涯支援、履歷協助與新居民求職指引。',
    },
    icon: 'briefcase',
  },
];

export const profiles: Profile[] = [
  {
    slug: 'grace-lin',
    name: 'Grace Lin',
    nameZh: '林雅惠',
    role: 'business_owner',
    city: 'Chandler',
    languages: ['English', 'Mandarin', 'Traditional Chinese', 'Taiwanese'],
    bio: {
      en: 'Relocation specialist helping Chinese-speaking and California families settle near Chandler, North Phoenix, and the TSMC corridor.',
      'zh': '專注協助華語家庭與加州搬遷住戶落腳 Chandler、北鳳凰城與 TSMC 周邊。',
    },
    avatarColor: 'bg-brand-700',
    trustLevel: 'trusted',
  },
  {
    slug: 'dr-jason-wu',
    name: 'Jason Wu, MD',
    nameZh: '吳醫師',
    role: 'business_owner',
    city: 'Phoenix',
    languages: ['English', 'Mandarin', 'Traditional Chinese'],
    bio: {
      en: 'Family physician serving multilingual households and new Arizona residents.',
      'zh': '服務多語家庭與新搬來亞利桑那居民的家庭醫師。',
    },
    avatarColor: 'bg-emerald-700',
    trustLevel: 'trusted',
  },
  {
    slug: 'phoenix-community-team',
    name: 'Phoenix Community Team',
    nameZh: '鳳城社群編輯部',
    role: 'editor',
    city: 'Mesa',
    languages: ['English', 'Mandarin', 'Traditional Chinese'],
    bio: {
      en: 'Editorial team curating newcomer guides, community calendars, and verified local updates.',
      'zh': '整理新手指南、活動月曆與在地可信資訊的編輯團隊。',
    },
    avatarColor: 'bg-slate-700',
    trustLevel: 'trusted',
  },
  {
    slug: 'newcomer-derek',
    name: 'Derek Chen',
    nameZh: '陳德睿',
    role: 'member',
    city: 'Tempe',
    languages: ['English', 'Mandarin'],
    bio: {
      en: 'New arrival from Irvine sharing practical moving notes and apartment leads.',
      'zh': '剛從 Irvine 搬來，分享搬家心得與租屋資訊。',
    },
    avatarColor: 'bg-orange-700',
    trustLevel: 'new',
  },
];

const curatedBusinesses: Business[] = [
  {
    id: 'biz_1',
    slug: 'elite-az-realty-team',
    name: { en: 'Elite AZ Realty Team', 'zh': '精英亞城房產團隊' },
    categorySlug: 'real-estate',
    city: 'Chandler',
    region: 'Greater Phoenix',
    address: '3200 N Central Ave, Phoenix, AZ 85012',
    phone: '(602) 555-0198',
    email: 'hello@eliteazrealty.com',
    website: 'https://example.com/elite-az-realty-team',
    heroImage:
      'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=1200&q=80',
    gallery: [
      'https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1501183638710-841dd1904471?auto=format&fit=crop&w=1200&q=80',
    ],
    shortDescription: {
      en: 'Relocation-focused real estate advisors for Chinese-speaking families, TSMC hires, and California movers.',
      'zh': '專為華語家庭、TSMC 新進員工與加州搬遷族群服務的房產顧問。',
    },
    description: {
      en: 'Elite AZ Realty Team helps newcomers evaluate Chandler, Gilbert, and North Phoenix neighborhoods with bilingual guidance on commute patterns, school boundaries, utility setup, and closing timelines.',
      'zh': 'Elite AZ Realty Team 以雙語方式協助新居民評估 Chandler、Gilbert 與北鳳凰城社區，包含通勤、學區、公用事業設定與交屋時程。',
    },
    services: [
      { en: 'Home buying strategy', 'zh': '購屋策略規劃' },
      { en: 'Rental landing plans', 'zh': '先租後買安家方案' },
      { en: 'School-boundary walk-throughs', 'zh': '學區邊界解說' },
    ],
    languages: ['English', 'Mandarin', 'Traditional Chinese', 'Taiwanese'],
    searchAliases: ['realtor chandler', 'tsmc relocation', '房仲', '華語房產顧問'],
    verified: true,
    bilingual: true,
    newcomerFriendly: true,
    sponsored: true,
    featured: true,
    ownerProfileSlug: 'grace-lin',
    rating: 4.9,
    reviewCount: 124,
    lastUpdated: '2026-04-05T10:00:00.000Z',
    hours: [
      { label: 'Mon-Fri', value: '9:00 AM - 6:30 PM' },
      { label: 'Sat', value: '10:00 AM - 4:00 PM' },
      { label: 'Sun', value: 'By appointment' },
    ],
    coordinates: { lat: 33.4484, lng: -112.074 },
  },
  {
    id: 'biz_2',
    slug: 'taste-of-taiwan',
    name: { en: 'Taste of Taiwan', 'zh': '台灣古早味' },
    categorySlug: 'dining',
    city: 'Tempe',
    region: 'Greater Phoenix',
    address: '1800 W Main St, Mesa, AZ 85201',
    phone: '(480) 555-0122',
    website: 'https://example.com/taste-of-taiwan',
    heroImage:
      'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=1200&q=80',
    gallery: [
      'https://images.unsplash.com/photo-1555126634-ae23594bab69?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1200&q=80',
    ],
    shortDescription: {
      en: 'Authentic Taiwanese comfort food with dependable bilingual service and family-friendly hours.',
      'zh': '道地台式家常味，雙語服務穩定，適合家庭聚餐。',
    },
    description: {
      en: 'From beef noodle soup to lu rou fan and boba, Taste of Taiwan is a reliable anchor for locals showing visiting family around the East Valley.',
      'zh': '從牛肉麵、滷肉飯到珍珠奶茶，Taste of Taiwan 是東谷地區接待家人朋友的穩定據點。',
    },
    services: [
      { en: 'Family-style dine in', 'zh': '家庭聚餐內用' },
      { en: 'Takeout for school nights', 'zh': '平日晚餐外帶' },
      { en: 'Catering trays', 'zh': '團體外燴餐盤' },
    ],
    languages: ['English', 'Mandarin', 'Traditional Chinese'],
    searchAliases: ['taiwanese restaurant tempe', '牛肉麵', 'boba near asu'],
    verified: false,
    bilingual: true,
    newcomerFriendly: true,
    sponsored: false,
    featured: true,
    ownerProfileSlug: 'phoenix-community-team',
    rating: 4.7,
    reviewCount: 89,
    lastUpdated: '2026-03-28T12:00:00.000Z',
    hours: [
      { label: 'Sun-Thu', value: '11:00 AM - 9:00 PM' },
      { label: 'Fri-Sat', value: '11:00 AM - 10:00 PM' },
    ],
    coordinates: { lat: 33.4255, lng: -111.94 },
  },
  {
    id: 'biz_3',
    slug: 'chen-cpa-associates',
    name: { en: 'Chen CPA & Associates', 'zh': '陳氏會計師事務所' },
    categorySlug: 'legal-finance',
    city: 'Phoenix',
    region: 'Greater Phoenix',
    address: '411 N Central Ave, Phoenix, AZ 85004',
    phone: '(602) 555-0136',
    email: 'tax@chencpa.example',
    website: 'https://example.com/chen-cpa',
    heroImage:
      'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?auto=format&fit=crop&w=1200&q=80',
    gallery: [
      'https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1554224154-26032ffc0d07?auto=format&fit=crop&w=1200&q=80',
    ],
    shortDescription: {
      en: 'Cross-border tax planning for entrepreneurs, W-2 families, and Taiwan-linked households.',
      'zh': '為創業者、受薪家庭與台美跨境家庭提供報稅與規劃。',
    },
    description: {
      en: 'Chen CPA & Associates specializes in Arizona state filings, small-business bookkeeping, and cross-border planning for families balancing Taiwan and US assets.',
      'zh': '陳氏會計師事務所專長為亞州州稅、公司帳務與台美資產配置的跨境規劃。',
    },
    services: [
      { en: 'Individual tax prep', 'zh': '個人報稅' },
      { en: 'LLC and S-corp planning', 'zh': 'LLC 與 S-Corp 規劃' },
      { en: 'Cross-border consultations', 'zh': '跨境稅務諮詢' },
    ],
    languages: ['English', 'Mandarin', 'Traditional Chinese'],
    searchAliases: ['chinese cpa phoenix', '報稅', 'taiwan tax planning arizona'],
    verified: true,
    bilingual: true,
    newcomerFriendly: true,
    sponsored: false,
    featured: true,
    ownerProfileSlug: 'phoenix-community-team',
    rating: 5,
    reviewCount: 33,
    lastUpdated: '2026-04-02T15:00:00.000Z',
    hours: [
      { label: 'Mon-Fri', value: '8:30 AM - 5:30 PM' },
      { label: 'Sat', value: 'By appointment' },
    ],
    coordinates: { lat: 33.4531, lng: -112.0738 },
  },
  {
    id: 'biz_4',
    slug: 'desert-spring-family-medicine',
    name: { en: 'Desert Spring Family Medicine', 'zh': '沙漠泉家庭醫學' },
    categorySlug: 'medical',
    city: 'Phoenix',
    region: 'North Phoenix',
    address: '2140 E Rose Garden Ln, Phoenix, AZ 85024',
    phone: '(602) 555-0150',
    website: 'https://example.com/desert-spring-family-medicine',
    heroImage:
      'https://images.unsplash.com/photo-1584515933487-779824d29309?auto=format&fit=crop&w=1200&q=80',
    gallery: [
      'https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?auto=format&fit=crop&w=1200&q=80',
    ],
    shortDescription: {
      en: 'Family medicine clinic with multilingual staff and strong new-patient onboarding.',
      'zh': '具多語櫃檯與完善新病患流程的家庭醫學診所。',
    },
    description: {
      en: 'Desert Spring helps new residents establish primary care quickly, with pediatric referrals, annual checkups, and easy refill coordination.',
      'zh': 'Desert Spring 協助新居民快速建立家庭醫師關係，並串接小兒科轉診、健檢與慢性處方續領。',
    },
    services: [
      { en: 'Primary care intake', 'zh': '家庭醫學初診' },
      { en: 'Pediatric referral support', 'zh': '小兒科轉介' },
      { en: 'Wellness visits', 'zh': '年度健檢' },
    ],
    languages: ['English', 'Mandarin'],
    searchAliases: ['mandarin doctor phoenix', '家庭醫師', 'primary care phoenix chinese'],
    verified: true,
    bilingual: true,
    newcomerFriendly: true,
    sponsored: false,
    featured: false,
    ownerProfileSlug: 'dr-jason-wu',
    rating: 4.8,
    reviewCount: 52,
    lastUpdated: '2026-04-06T09:00:00.000Z',
    hours: [
      { label: 'Mon-Thu', value: '8:00 AM - 5:00 PM' },
      { label: 'Fri', value: '8:00 AM - 2:00 PM' },
    ],
    coordinates: { lat: 33.6759, lng: -112.0382 },
  },
  {
    id: 'biz_5',
    slug: 'profix-home-services',
    name: { en: 'ProFix Home Services', 'zh': '專業居家維修' },
    categorySlug: 'home-services',
    city: 'Chandler',
    region: 'East Valley',
    address: 'Mobile Service, Chandler, AZ',
    phone: '(480) 555-0175',
    website: 'https://example.com/profix-home-services',
    heroImage:
      'https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=1200&q=80',
    gallery: [
      'https://images.unsplash.com/photo-1504307651254-35680f356dfd?auto=format&fit=crop&w=1200&q=80',
    ],
    shortDescription: {
      en: 'HVAC, plumbing, and move-in repair support for desert homes.',
      'zh': '針對沙漠型住宅提供冷氣、水電與入住維修支援。',
    },
    description: {
      en: 'ProFix is a strong first call for AC tune-ups, water softener installs, and small repair items that surprise first-time Arizona homeowners.',
      'zh': '對第一次住亞利桑那透天厝的家庭來說，ProFix 很適合處理冷氣、水質軟化器與各種入住後的小修繕。',
    },
    services: [
      { en: 'AC tune-ups', 'zh': '冷氣保養' },
      { en: 'Water softener installs', 'zh': '軟水設備安裝' },
      { en: 'Move-in punch lists', 'zh': '入住清單修繕' },
    ],
    languages: ['English', 'Mandarin'],
    searchAliases: ['ac repair chandler', '水電維修', 'desert home repair'],
    verified: false,
    bilingual: true,
    newcomerFriendly: true,
    sponsored: false,
    featured: false,
    ownerProfileSlug: 'phoenix-community-team',
    rating: 4.6,
    reviewCount: 41,
    lastUpdated: '2026-03-15T11:00:00.000Z',
    hours: [
      { label: 'Mon-Sat', value: '7:30 AM - 6:00 PM' },
      { label: 'Emergency', value: 'Available on request' },
    ],
    coordinates: { lat: 33.3062, lng: -111.8413 },
  },
  {
    id: 'biz_6',
    slug: 'desert-bridge-relocation',
    name: { en: 'Desert Bridge Relocation', 'zh': '沙橋搬遷顧問' },
    categorySlug: 'moving',
    city: 'Phoenix',
    region: 'Statewide',
    address: '2415 E Camelback Rd, Phoenix, AZ 85016',
    phone: '(602) 555-0182',
    website: 'https://example.com/desert-bridge-relocation',
    heroImage:
      'https://images.unsplash.com/photo-1600518464441-9154a4dea21b?auto=format&fit=crop&w=1200&q=80',
    gallery: [
      'https://images.unsplash.com/photo-1484154218962-a197022b5858?auto=format&fit=crop&w=1200&q=80',
    ],
    shortDescription: {
      en: 'Move coordination, utility setup checklists, and soft-landing support for families arriving from other states or abroad.',
      'zh': '為跨州與海外搬遷家庭提供搬家協調、公用事業清單與安家支援。',
    },
    description: {
      en: 'Desert Bridge coordinates pre-move timelines, utility handoffs, DMV checklist prep, and vendor introductions so families land with less friction.',
      'zh': 'Desert Bridge 協助安排搬家時程、公用事業銜接、MVD 文件準備與推薦廠商，讓新家庭更順利落地。',
    },
    services: [
      { en: 'Move timeline planning', 'zh': '搬遷時程規劃' },
      { en: 'Utility onboarding checklist', 'zh': '公用事業設定清單' },
      { en: 'School enrollment support', 'zh': '入學準備支援' },
    ],
    languages: ['English', 'Mandarin', 'Traditional Chinese'],
    searchAliases: ['relocation service phoenix', '搬家顧問', 'new to arizona help'],
    verified: true,
    bilingual: true,
    newcomerFriendly: true,
    sponsored: false,
    featured: true,
    ownerProfileSlug: 'phoenix-community-team',
    rating: 4.9,
    reviewCount: 27,
    lastUpdated: '2026-04-08T17:00:00.000Z',
    hours: [
      { label: 'Mon-Fri', value: '9:00 AM - 5:00 PM' },
      { label: 'Sat', value: 'Virtual appointments' },
    ],
    coordinates: { lat: 33.5093, lng: -112.0285 },
  },
  {
    id: 'biz_7',
    slug: 'arizona-chinese-language-academy',
    name: { en: 'Arizona Chinese Language Academy', 'zh': '亞利桑那中文學苑' },
    categorySlug: 'education',
    city: 'Tempe',
    region: 'East Valley',
    address: '1405 E Warner Rd, Tempe, AZ 85284',
    phone: '(480) 555-0144',
    website: 'https://example.com/arizona-chinese-language-academy',
    heroImage:
      'https://images.unsplash.com/photo-1503676260728-1c00da094a0b?auto=format&fit=crop&w=1200&q=80',
    gallery: [
      'https://images.unsplash.com/photo-1524995997946-a1c2e315a42f?auto=format&fit=crop&w=1200&q=80',
    ],
    shortDescription: {
      en: 'Weekend Chinese learning, cultural classes, and newcomer family connections.',
      'zh': '週末中文、文化課程與新家庭社群連結。',
    },
    description: {
      en: 'Arizona Chinese Language Academy serves children growing up bilingual and gives newcomer parents an easy entry point into community life.',
      'zh': '亞利桑那中文學苑服務雙語成長孩子，也讓新搬來的家長更容易進入在地社群。',
    },
    services: [
      { en: 'Weekend Chinese school', 'zh': '週末中文班' },
      { en: 'Culture and dance programs', 'zh': '文化與舞蹈課程' },
      { en: 'Parent newcomer network', 'zh': '家長新手互助網路' },
    ],
    languages: ['English', 'Mandarin', 'Traditional Chinese'],
    searchAliases: ['chinese school tempe', '中文學校', 'taiwanese family classes'],
    verified: true,
    bilingual: true,
    newcomerFriendly: true,
    sponsored: false,
    featured: true,
    ownerProfileSlug: 'phoenix-community-team',
    rating: 4.8,
    reviewCount: 61,
    lastUpdated: '2026-04-01T08:00:00.000Z',
    hours: [
      { label: 'Sat', value: '9:00 AM - 3:00 PM' },
      { label: 'Sun', value: 'Special programs' },
    ],
    coordinates: { lat: 33.3334, lng: -111.9141 },
  },
  {
    id: 'biz_8',
    slug: 'tucson-orchid-immigration-law',
    name: { en: 'Tucson Orchid Immigration Law', 'zh': '圖森蘭亭移民法律' },
    categorySlug: 'legal-finance',
    city: 'Tucson',
    region: 'Southern Arizona',
    address: '177 N Church Ave, Tucson, AZ 85701',
    phone: '(520) 555-0104',
    website: 'https://example.com/tucson-orchid-law',
    heroImage:
      'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?auto=format&fit=crop&w=1200&q=80',
    gallery: [
      'https://images.unsplash.com/photo-1450101499163-c8848c66ca85?auto=format&fit=crop&w=1200&q=80',
    ],
    shortDescription: {
      en: 'Immigration and business setup counsel for families expanding beyond Phoenix.',
      'zh': '服務鳳凰城以外地區家庭的移民與公司設立法律顧問。',
    },
    description: {
      en: 'A useful Tucson anchor for families and founders who need bilingual legal context outside the Phoenix metro.',
      'zh': '若家庭或創業者落腳 Tucson，這是一家提供雙語法律脈絡的實用據點。',
    },
    services: [
      { en: 'Immigration filings', 'zh': '移民申請' },
      { en: 'Business entity setup', 'zh': '公司設立' },
      { en: 'Contract review', 'zh': '合約審閱' },
    ],
    languages: ['English', 'Mandarin', 'Traditional Chinese'],
    searchAliases: ['tucson immigration lawyer', '移民律師', 'southern arizona attorney'],
    verified: false,
    bilingual: true,
    newcomerFriendly: true,
    sponsored: false,
    featured: false,
    ownerProfileSlug: 'phoenix-community-team',
    rating: 4.7,
    reviewCount: 18,
    lastUpdated: '2026-03-22T14:00:00.000Z',
    hours: [
      { label: 'Mon-Fri', value: '9:00 AM - 5:00 PM' },
    ],
    coordinates: { lat: 32.2232, lng: -110.9747 },
  },
  {
    id: 'biz_9',
    slug: 'lotus-travel-center',
    name: { en: 'Lotus Travel Center', zh: '蓮華旅遊中心' },
    categorySlug: 'travel',
    city: 'Phoenix',
    region: 'Greater Phoenix',
    address: '4500 N 7th Ave, Phoenix, AZ 85013',
    phone: '(602) 555-0166',
    email: 'hello@lotustravel.example',
    website: 'https://example.com/lotus-travel-center',
    heroImage:
      'https://images.unsplash.com/photo-1436491865332-7a61a109cc05?auto=format&fit=crop&w=1200&q=80',
    gallery: [
      'https://images.unsplash.com/photo-1529074963764-98f45c47344b?auto=format&fit=crop&w=1200&q=80',
    ],
    shortDescription: {
      en: 'Bilingual airfare, route planning, and family travel support for Arizona-based Asia trips.',
      zh: '提供雙語機票、轉機路線與返鄉探親旅行支援。',
    },
    description: {
      en: 'Lotus Travel Center helps families compare connector airports, baggage rules, and school-break timing when Phoenix does not offer the exact route they want.',
      zh: '當鳳凰城沒有理想直飛航線時，Lotus Travel Center 會協助家庭比較轉機機場、行李規則與寒暑假檔期。',
    },
    services: [
      { en: 'Asia itinerary planning', zh: '亞洲航線規劃' },
      { en: 'Family and student fares', zh: '家庭與學生票務' },
      { en: 'Bilingual airport prep', zh: '雙語機場行前說明' },
    ],
    languages: ['English', 'Mandarin', 'Traditional Chinese'],
    searchAliases: ['phoenix asia flights', 'travel agency phoenix chinese', '返台機票'],
    verified: true,
    bilingual: true,
    newcomerFriendly: true,
    sponsored: false,
    featured: false,
    ownerProfileSlug: 'phoenix-community-team',
    rating: 4.7,
    reviewCount: 22,
    lastUpdated: '2026-04-09T09:30:00.000Z',
    hours: [
      { label: 'Mon-Fri', value: '9:30 AM - 6:00 PM' },
      { label: 'Sat', value: '10:00 AM - 2:00 PM' },
    ],
    coordinates: { lat: 33.5008, lng: -112.0827 },
  },
  {
    id: 'biz_10',
    slug: 'sonoran-career-bridge',
    name: { en: 'Sonoran Career Bridge', zh: '索諾蘭職涯橋梁' },
    categorySlug: 'jobs',
    city: 'Peoria',
    region: 'West Valley',
    address: '9875 N 85th Ave, Peoria, AZ 85345',
    phone: '(623) 555-0118',
    website: 'https://example.com/sonoran-career-bridge',
    heroImage:
      'https://images.unsplash.com/photo-1522202176988-66273c2fd55f?auto=format&fit=crop&w=1200&q=80',
    gallery: [
      'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=1200&q=80',
    ],
    shortDescription: {
      en: 'Resume, interview, and supplier-hiring guidance for newcomers entering Arizona’s manufacturing growth corridor.',
      zh: '協助新居民銜接亞州製造成長走廊的履歷、面試與供應鏈求職資訊。',
    },
    description: {
      en: 'Sonoran Career Bridge focuses on bilingual resume polish, hiring-event prep, and practical introductions for families exploring semiconductor-adjacent roles.',
      zh: 'Sonoran Career Bridge 專注雙語履歷修整、徵才活動準備，以及半導體周邊職缺的實用導覽。',
    },
    services: [
      { en: 'Resume review', zh: '履歷健檢' },
      { en: 'Hiring event prep', zh: '徵才活動準備' },
      { en: 'Career transition workshops', zh: '轉職工作坊' },
    ],
    languages: ['English', 'Mandarin'],
    searchAliases: ['tsmc jobs arizona', 'bilingual resume help', '求職輔導 peoria'],
    verified: true,
    bilingual: true,
    newcomerFriendly: true,
    sponsored: false,
    featured: false,
    ownerProfileSlug: 'phoenix-community-team',
    rating: 4.6,
    reviewCount: 17,
    lastUpdated: '2026-04-08T13:00:00.000Z',
    hours: [
      { label: 'Mon-Fri', value: '9:00 AM - 5:30 PM' },
      { label: 'Sat', value: 'By appointment' },
    ],
    coordinates: { lat: 33.5752, lng: -112.241 },
  },
];

export const businesses: Business[] = [...curatedBusinesses, ...scrapedBusinesses];

export const reviews: Review[] = [
  {
    id: 'rev_1',
    businessSlug: 'elite-az-realty-team',
    authorSlug: 'newcomer-derek',
    rating: 5,
    title: {
      en: 'Made our Chandler move much less stressful',
      'zh': '讓我們搬到 Chandler 的過程安心很多',
    },
    content: {
      en: 'Grace translated builder paperwork, explained school zones, and even flagged which neighborhoods feel easiest for two-working-parent schedules.',
      'zh': 'Grace 幫我們翻譯建商文件、說明學區，也提醒哪些社區更適合雙薪家庭的生活節奏。',
    },
    createdAt: '2026-04-07T10:00:00.000Z',
  },
  {
    id: 'rev_2',
    businessSlug: 'chen-cpa-associates',
    authorSlug: 'grace-lin',
    rating: 5,
    title: {
      en: 'Clear advice for cross-border families',
      'zh': '對台美家庭來說解釋非常清楚',
    },
    content: {
      en: 'They helped a client family understand state tax timing after relocating mid-year from California.',
      'zh': '他們協助一個家庭理解從加州中途搬來亞州後的州稅時程。',
    },
    createdAt: '2026-04-04T08:00:00.000Z',
  },
  {
    id: 'rev_3',
    businessSlug: 'desert-spring-family-medicine',
    authorSlug: 'phoenix-community-team',
    rating: 4,
    title: {
      en: 'Helpful for getting established quickly',
      'zh': '很適合剛搬來時快速建立就醫關係',
    },
    content: {
      en: 'The office handled new patient intake smoothly and had referral context for pediatric specialists nearby.',
      'zh': '診所的新病患流程順暢，也能提供附近小兒專科的轉介資訊。',
    },
    createdAt: '2026-03-30T11:00:00.000Z',
  },
];

export const guides: Guide[] = [
  ...coreGuides,
  ...newcomerGuides,
  ...seasonalGuides,
];

export const localArticles: Article[] = unwrapJsonArray(
  generatedLocalArticles as JsonArrayImport<ImportedArticle>,
  'generated-local-articles'
).map((article) =>
  normalizeImportedArticle(article)
);

export const austinLocalArticles: Article[] = unwrapJsonArray(
  generatedAustinLocalArticles as JsonArrayImport<ImportedArticle>,
  'generated-austin-local-articles'
).map((article) =>
  normalizeImportedArticle(article)
);

export const losAngelesLocalArticles: Article[] = unwrapJsonArray(
  generatedLosAngelesLocalArticles as JsonArrayImport<ImportedArticle>,
  'generated-los-angeles-local-articles'
).map((article) =>
  normalizeImportedArticle(article)
);

export const sfBayLocalArticles: Article[] = unwrapJsonArray(
  generatedSfBayLocalArticles as JsonArrayImport<ImportedArticle>,
  'generated-sf-bay-local-articles'
).map((article) =>
  normalizeImportedArticle(article)
);

export const articles: Article[] = localArticles;

export { events };

// No community posts yet. The three seed posts that were here (a volunteer
// team, a parents' group and a minivan sale, each linking to example.com) were
// made up, so they are gone until readers submit real ones (issue #610).
export const communityPosts: CommunityPost[] = [];
