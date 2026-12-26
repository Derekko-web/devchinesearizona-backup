import type { SiteFeaturedShowcaseCard, SiteNeighborhoodSpot, SiteProfile } from '@/lib/site-profiles/types';

const arizonaFeaturedCards: SiteFeaturedShowcaseCard[] = [
  {
    slug: 'bido-cafe',
    categoryEn: 'Dining',
    categoryZh: '餐廳美食',
    nameEn: 'Bido Cafe',
    nameZh: 'Bido Cafe',
    imageUrl: '/directory-ai-replacements/bido-cafe.webp',
    // No typed address: the listing has none on record (issue #549).
    line1En: '',
    line1Zh: '',
    line2En: '',
    line2Zh: '',
  },
  {
    slug: 'hedy-li-phoenix',
    categoryEn: 'Real Estate',
    categoryZh: '地產服務',
    nameEn: 'Hedy Li',
    nameZh: 'Hedy Li',
    // No AI portrait for a named person; the card shows neutral art until she adds a photo.
    imageUrl: '',
    line1En: 'Phoenix Metro Area',
    line1Zh: '鳳凰城都會區',
    line2En: '',
    line2Zh: '',
  },
  {
    slug: 'old-town-taste-tempe',
    categoryEn: 'Dining',
    categoryZh: '餐廳美食',
    nameEn: 'Old Town Taste',
    nameZh: 'Old Town Taste',
    imageUrl: '/directory-ai-replacements/old-town-taste-tempe-v2.webp',
    line1En: '1845 E Broadway Rd',
    line1Zh: '1845 E Broadway Rd',
    line2En: 'Tempe, AZ 85281',
    line2Zh: 'Tempe, AZ 85281',
  },
  {
    slug: 'chinese-linguistic-school-of-phoenix-mesa',
    categoryEn: 'Education',
    categoryZh: '教育培訓',
    nameEn: 'Chinese Linguistic School of Phoenix',
    nameZh: '鳳凰城中文學校',
    imageUrl: '',
    line1En: '', line1Zh: '', line2En: '', line2Zh: '',
  },
  {
    slug: 'mekong-supermarket-mesa',
    categoryEn: 'Shopping',
    categoryZh: '購物零售',
    nameEn: 'Mekong Supermarket',
    nameZh: 'Mekong Supermarket',
    imageUrl: '',
    line1En: '', line1Zh: '', line2En: '', line2Zh: '',
  },
];

const arizonaNeighborhoods: SiteNeighborhoodSpot[] = [
  {
    city: 'Chandler',
    cityZh: '錢德勒',
    regionEn: 'East Valley',
    regionZh: '東谷',
    imageUrl: '/home-neighborhood/chandler-card.webp',
  },
  {
    city: 'Tempe',
    cityZh: '坦佩',
    regionEn: 'ASU corridor',
    regionZh: '大學走廊',
    imageUrl: '/home-neighborhood/tempe-card.webp',
  },
  {
    city: 'Phoenix',
    cityZh: '鳳凰城',
    regionEn: 'Greater Phoenix',
    regionZh: '都會區',
    imageUrl: '/home-neighborhood/phoenix-card.webp',
  },
  {
    city: 'Scottsdale',
    cityZh: '斯科茨代爾',
    regionEn: 'North East Valley',
    regionZh: '東北谷',
    imageUrl: '/home-neighborhood/scottsdale-card.webp',
  },
];

export const arizonaSiteProfile: SiteProfile = {
  key: 'arizona',
  launchState: 'live',
  domains: ['chinesearizona.com', 'www.chinesearizona.com', 'dev.chinesearizona.com'],
  domain: 'chinesearizona.com',
  url: 'https://chinesearizona.com',
  cityName: 'Phoenix',
  stateRegion: 'Arizona',
  stateCode: 'AZ',
  countryCode: 'US',
  supportedLocales: ['en', 'zh'],
  brandName: 'ChineseArizona',
  brandNameZh: '亞利桑那華人',
  brandParts: {
    enPrefix: 'Chinese',
    enAccent: 'Arizona',
    zhPrefix: '亞利桑那',
    zhAccent: '華人',
  },
  regionName: 'Arizona',
  regionNameZh: '亞利桑那',
  guideTagline: {
    en: 'Arizona bilingual guide',
    zh: '亞利桑那雙語指南',
  },
  localCoverageLabel: {
    en: 'Arizona-first coverage',
    zh: '本地優先',
  },
  description: {
    en: 'A modern bilingual Arizona platform for trusted local businesses, newcomer resources, community events, and local Chinese-language discovery.',
    zh: '服務亞利桑那華人與新移民的雙語平台，整合可信商家、生活資源、社群活動與在地發現。',
  },
  directory: {
    categorySlugs: [
      'dining',
      'real-estate',
      'local-services',
      'education',
      'medical',
      'legal-finance',
      'home-services',
      'shopping',
      'beauty-wellness',
      'faith-community',
      'moving',
    ],
    citySelectSuffix: { en: 'AZ', zh: 'AZ' },
    // All cities: a first search limited to one city usually found nothing (#545).
    defaultSearchCity: '',
    launchCities: ['Phoenix', 'Chandler', 'Tempe', 'Mesa', 'Gilbert', 'Scottsdale'],
    cityNamesZh: {
      Phoenix: '鳳凰城',
      Chandler: '錢德勒',
      Tempe: '坦佩',
      Mesa: '梅薩',
      Gilbert: '吉爾伯特',
      Scottsdale: '斯科茨代爾',
      // Cities that already have listings, so Chinese titles name them in Chinese.
      Peoria: '皮奧里亞',
      Buckeye: '巴克艾',
      Glendale: '格蘭岱爾',
      Tucson: '土桑',
    },
    listingSource: {
      state: 'live',
      label: 'ChineseArizona business directory',
      kind: 'supabase',
      path: 'src/data/generated-directory-businesses.json',
      env: ['NEXT_PUBLIC_SUPABASE_URL'],
      notes: 'Arizona-only listings generated from Arizona directory sources and owner submissions.',
    },
    allowDefaultFallback: true,
  },
  news: {
    routePath: '/news',
    archivePath: '/news/archive',
    articleDataSource: {
      state: 'live',
      label: 'Arizona Radar and editorial articles',
      kind: 'runtime-json',
      path: 'src/data/generated-local-articles.json',
      env: ['NEXT_PUBLIC_SUPABASE_URL'],
      notes: 'Arizona-only generated articles, Radar items, and licensed imported articles.',
    },
    sourceManifest: {
      state: 'live',
      label: 'Arizona Radar monitored sources',
      kind: 'static-json',
      path: 'src/data/radar-source-manifest.json',
      notes: 'Arizona-specific source manifest and scoring rules.',
    },
    allowDefaultFallback: true,
  },
  seo: {
    title: {
      en: 'ChineseArizona | Arizona Chinese Community Directory, News, and Resources',
      zh: 'ChineseArizona | 亞利桑那華人商家、新聞與生活資源',
    },
    description: {
      en: 'A modern bilingual Arizona platform for trusted local businesses, newcomer resources, community events, and local Chinese-language discovery.',
      zh: '服務亞利桑那華人與新移民的雙語平台，整合可信商家、生活資源、社群活動與在地發現。',
    },
    canonicalBaseUrl: 'https://chinesearizona.com',
  },
  publisher: {
    contactEmail: 'hello@chinesearizona.com',
    // Off until the mailbox has MX records and receives mail (#541).
    contactEmailReceivesMail: false,
    updatedLabel: {
      en: 'Last updated: May 17, 2026',
      zh: '最後更新：2026 年 5 月 17 日',
    },
  },
  runtime: {
    rootPath: '/var/www/dev.chinesearizona.com/web',
    dataPath: '/var/www/dev.chinesearizona.com/web/src/data',
    logsPath: '/var/www/dev.chinesearizona.com/logs',
  },
  home: {
    headline: {
      en: "Your Guide to Arizona's Chinese Community",
      zh: '亞利桑那華人社區指南',
    },
    kicker: {
      en: "Arizona’s Chinese community guide",
      zh: '亞利桑那華人生活指南',
    },
    intro: {
      en: 'Find local businesses by city, service or language.',
      zh: '依城市、服務項目或語言找商家。',
    },
    citySelectSuffix: { en: 'AZ', zh: 'AZ' },
    // All cities: a first search limited to one city usually found nothing (#545).
    defaultSearchCity: '',
    launchCities: ['Phoenix', 'Chandler', 'Tempe', 'Mesa', 'Gilbert', 'Scottsdale'],
    cityNamesZh: {
      Phoenix: '鳳凰城',
      Chandler: '錢德勒',
      Tempe: '坦佩',
      Mesa: '梅薩',
      Gilbert: '吉爾伯特',
      Scottsdale: '斯科茨代爾',
    },
    heroImageUrl: '/directory-ai-replacements/old-town-taste-tempe-v2.webp',
    heroImageAlt: {
      en: 'Featured Arizona Chinese cuisine',
      zh: '亞利桑那華人美食',
    },
    heroForegroundImageUrl: '/hero/tempe-landscape-transparent-cropped.png',
    heroForegroundSize: { width: 1216, height: 483 },
    heroForegroundAlt: {
      en: 'Tempe landscape',
      zh: '坦佩城市風景',
    },
    heroForegroundTransparent: true,
    heroBadge: {
      en: 'TEMPE, ARIZONA',
      zh: '坦佩，亞利桑那',
    },
    heroBadgeSubcopy: {
      en: 'City of sunshine · Active community',
      zh: '陽光之城 · 活力社區',
    },
    focusTitle: {
      en: 'AZ Focused',
      zh: '亞省聚焦',
    },
    focusBody: {
      en: 'Local neighborhoods and services',
      zh: '在地社區與服務',
    },
    featuredCards: arizonaFeaturedCards,
    neighborhoods: arizonaNeighborhoods,
    mapImageUrl: '/home-neighborhood/map-reference.png',
    mapImageAlt: {
      en: 'Arizona neighborhood map',
      zh: '亞利桑那社區地圖',
    },
    relocationImageUrl: '/home-neighborhood/relocation-cactus.webp',
    relocationImageAlt: {
      en: 'Arizona desert landscape',
      zh: '亞利桑那沙漠風景',
    },
    newcomerTitle: {
      en: 'New to Arizona?',
      zh: '初來亞利桑那？',
    },
    newcomerBody: {
      en: 'Your guide to settling in, finding services, schools, and more.',
      zh: '從學校到服務，把安家路線上需要的資訊整理清楚。',
    },
  },
};
