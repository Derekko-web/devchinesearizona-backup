import type { SiteFeaturedShowcaseCard, SiteNeighborhoodSpot, SiteProfile } from '@/lib/site-profiles/types';

const losAngelesNeighborhoods: SiteNeighborhoodSpot[] = [
  {
    city: 'Los Angeles',
    cityZh: '洛杉磯',
    regionEn: 'Chinatown and Downtown',
    regionZh: '華埠與市中心',
    imageUrl: '/city-site-images/la-chinatown-downtown.webp',
  },
  {
    city: 'Alhambra',
    cityZh: '阿罕布拉',
    regionEn: 'West San Gabriel Valley',
    regionZh: '西聖蓋博谷',
    imageUrl: '/city-site-images/alhambra-main-street.webp',
  },
  {
    city: 'San Gabriel',
    cityZh: '聖蓋博',
    regionEn: 'San Gabriel Valley',
    regionZh: '聖蓋博谷',
    imageUrl: '/city-site-images/san-gabriel-valley-boulevard.webp',
  },
  {
    city: 'Arcadia',
    cityZh: '亞凱迪亞',
    regionEn: 'Santa Anita corridor',
    regionZh: 'Santa Anita 生活圈',
    imageUrl: '/city-site-images/arcadia-foothills.webp',
  },
];

const losAngelesFeaturedCards: SiteFeaturedShowcaseCard[] = [
  {
    slug: 'lunasia-dim-sum-house-alhambra',
    categoryEn: 'Dining',
    categoryZh: '餐廳美食',
    nameEn: 'Lunasia Dim Sum House',
    nameZh: 'Lunasia 點心坊',
    imageUrl: '/city-site-images/lunasia-dim-sum-house-alhambra.webp',
    line1En: '500 W Main St',
    line1Zh: '500 W Main St',
    line2En: 'Alhambra, CA 91801',
    line2Zh: 'Alhambra, CA 91801',
  },
  {
    slug: 'irn-realty-arcadia',
    categoryEn: 'Real Estate',
    categoryZh: '房地產',
    nameEn: 'IRN Realty Arcadia',
    nameZh: 'IRN Realty Arcadia 房地產',
    imageUrl: '/city-site-images/irn-realty-arcadia.webp',
    line1En: '556 Las Tunas Dr #101',
    line1Zh: '556 Las Tunas Dr #101',
    line2En: 'Arcadia, CA 91007',
    line2Zh: 'Arcadia, CA 91007',
  },
  {
    slug: 'chinatown-service-center-los-angeles',
    categoryEn: 'Local Services',
    categoryZh: '在地服務',
    nameEn: 'Chinatown Service Center',
    nameZh: '華埠服務中心',
    imageUrl: '/city-site-images/chinatown-service-center-los-angeles.webp',
    line1En: '767 N Hill St',
    line1Zh: '767 N Hill St',
    line2En: 'Los Angeles, CA 90012',
    line2Zh: 'Los Angeles, CA 90012',
  },
  {
    slug: 'chinese-american-museum-los-angeles',
    categoryEn: 'Education',
    categoryZh: '教育學習',
    nameEn: 'Chinese American Museum',
    nameZh: '洛杉磯華美博物館',
    imageUrl: '/city-site-images/chinese-american-museum-los-angeles.webp',
    line1En: '425 N Los Angeles St',
    line1Zh: '425 N Los Angeles St',
    line2En: 'Los Angeles, CA 90012',
    line2Zh: 'Los Angeles, CA 90012',
  },
];

export const losAngelesSiteProfile: SiteProfile = {
  key: 'los-angeles',
  launchState: 'live',
  domains: ['chineselosangeles.com', 'www.chineselosangeles.com'],
  domain: 'chineselosangeles.com',
  url: 'https://chineselosangeles.com',
  cityName: 'Los Angeles',
  stateRegion: 'California',
  stateCode: 'CA',
  countryCode: 'US',
  supportedLocales: ['en', 'zh'],
  brandName: 'ChineseLosAngeles',
  brandNameZh: '洛杉磯華人',
  brandParts: {
    enPrefix: 'Chinese',
    enAccent: 'LosAngeles',
    zhPrefix: '洛杉磯',
    zhAccent: '華人',
  },
  regionName: 'Los Angeles',
  regionNameZh: '洛杉磯',
  guideTagline: {
    en: 'Los Angeles bilingual guide',
    zh: '洛杉磯雙語指南',
  },
  localCoverageLabel: {
    en: 'Los Angeles-first coverage',
    zh: '洛杉磯本地優先',
  },
  description: {
    en: 'A bilingual Los Angeles platform for local news summaries, source links, and Chinese community discovery across LA and the San Gabriel Valley.',
    zh: '服務洛杉磯與聖蓋博谷華人社群的雙語平台，提供本地新聞摘要、來源連結與生活發現。',
  },
  directory: {
    categorySlugs: [
      'dining',
      'shopping',
      'real-estate',
      'legal-finance',
      'medical',
      'local-services',
      'education',
      'faith-community',
    ],
    citySelectSuffix: { en: 'CA', zh: 'CA' },
    defaultSearchCity: 'Los Angeles',
    launchCities: [
      'Los Angeles',
      'Alhambra',
      'Arcadia',
      'Monterey Park',
      'San Gabriel',
      'Pasadena',
      'Temple City',
    ],
    cityNamesZh: {
      'Los Angeles': '洛杉磯',
      Alhambra: '阿罕布拉',
      Arcadia: '亞凱迪亞',
      'Monterey Park': '蒙特利公園',
      'San Gabriel': '聖蓋博',
      Pasadena: '帕薩迪納',
      'Temple City': '天普市',
    },
    listingSource: {
      state: 'live',
      label: 'ChineseLosAngeles business directory',
      kind: 'static-json',
      path: 'src/data/los-angeles-directory-businesses.json',
      notes: 'Los Angeles-only static directory listings sourced from LA, SGV, and Southern California community business sources.',
    },
    allowDefaultFallback: false,
  },
  news: {
    routePath: '/news',
    archivePath: '/news/archive',
    articleDataSource: {
      state: 'live',
      label: 'Los Angeles Radar generated summaries',
      kind: 'runtime-json',
      path: 'data/sites/los-angeles/radar-runtime/store.json',
      notes: 'Los Angeles-only generated summary articles and Radar runtime data. Does not read any other city runtime or generated article files.',
    },
    sourceManifest: {
      state: 'live',
      label: 'Los Angeles Radar monitored sources',
      kind: 'static-json',
      path: 'src/data/los-angeles-radar-source-manifest.json',
      notes: 'Los Angeles, SGV, Southern California, LAX, and official-source manifest for summary/link-only generation.',
    },
    allowDefaultFallback: false,
  },
  seo: {
    title: {
      en: 'ChineseLosAngeles | Los Angeles Chinese Community Directory, News, and Resources',
      zh: 'ChineseLosAngeles | 洛杉磯華人商家、新聞與生活資源',
    },
    description: {
      en: 'Bilingual Los Angeles Chinese community directory, local news summaries, and source links for families, students, job seekers, and business owners across LA and the SGV.',
      zh: '面向洛杉磯與聖蓋博谷華人家庭、學生、求職者與商家的雙語商家目錄、本地新聞摘要與來源連結。',
    },
    canonicalBaseUrl: 'https://chineselosangeles.com',
  },
  publisher: {
    contactEmail: 'hello@chineselosangeles.com',
    // Off until the mailbox has MX records and receives mail (#541).
    contactEmailReceivesMail: false,
    updatedLabel: {
      en: 'Last updated: May 30, 2026',
      zh: '最後更新：2026 年 5 月 30 日',
    },
  },
  runtime: {
    rootPath: '/var/www/chineselosangeles.com/web',
    dataPath: '/var/www/chineselosangeles.com/data',
    logsPath: '/var/www/chineselosangeles.com/logs',
  },
  home: {
    headline: {
      en: 'Los Angeles Chinese Community Guide',
      zh: '洛杉磯華人社區指南',
    },
    kicker: {
      en: 'Source-backed directory listings, local summaries, and source links for LA and the San Gabriel Valley',
      zh: '整理洛杉磯與聖蓋博谷的來源佐證商家、本地摘要與來源連結',
    },
    intro: {
      en: 'Find LA-area Chinese restaurants, services, schools, clinics, culture, and local news from Los Angeles-specific sources.',
      zh: '從洛杉磯專屬來源查找華人餐飲、服務、學校、診所、文化據點與本地新聞。',
    },
    citySelectSuffix: { en: 'CA', zh: 'CA' },
    defaultSearchCity: 'Los Angeles',
    launchCities: [
      'Los Angeles',
      'Alhambra',
      'Arcadia',
      'Monterey Park',
      'San Gabriel',
      'Pasadena',
      'Temple City',
    ],
    cityNamesZh: {
      'Los Angeles': '洛杉磯',
      Alhambra: '阿罕布拉',
      Arcadia: '亞凱迪亞',
      'Monterey Park': '蒙特利公園',
      'San Gabriel': '聖蓋博',
      Pasadena: '帕薩迪納',
      'Temple City': '天普市',
    },
    heroImageUrl: '/city-site-images/los-angeles-community-hero.webp',
    heroImageAlt: {
      en: 'Los Angeles city guide image',
      zh: '洛杉磯城市指南圖片',
    },
    heroForegroundImageUrl: '/city-site-images/los-angeles-city-shape.webp',
    heroForegroundAlt: {
      en: 'Los Angeles skyline and palm landscape',
      zh: '洛杉磯天際線與棕櫚城市風景',
    },
    heroForegroundTransparent: true,
    heroBadge: {
      en: 'LOS ANGELES, CALIFORNIA',
      zh: '洛杉磯，加州',
    },
    heroBadgeSubcopy: {
      en: 'LA and SGV local signals',
      zh: '洛杉磯與聖蓋博谷本地訊號',
    },
    focusTitle: {
      en: 'LA Focused',
      zh: '洛杉磯聚焦',
    },
    focusBody: {
      en: 'LA and SGV businesses, schools, clinics, and community resources',
      zh: '洛杉磯與聖蓋博谷商家、學校、診所與社群資源',
    },
    featuredCards: losAngelesFeaturedCards,
    neighborhoods: losAngelesNeighborhoods,
    mapImageUrl: '/city-site-images/san-gabriel-valley-boulevard.webp',
    mapImageAlt: {
      en: 'Los Angeles and San Gabriel Valley community guide image',
      zh: '洛杉磯與聖蓋博谷社區指南圖片',
    },
    relocationImageUrl: '/city-site-images/la-newcomer-corridor.webp',
    relocationImageAlt: {
      en: 'Los Angeles relocation and community guide image',
      zh: '洛杉磯安家與社區指南圖片',
    },
    storyCards: [
      {
        title: {
          en: 'LA opening radar starts with source-linked local summaries',
          zh: '洛杉磯新店雷達使用附來源連結的本地摘要',
        },
        bodyText: {
          en: 'Restaurant, retail, and plaza updates stay tied to LA and SGV sources.',
          zh: '餐飲、零售與商場動態都保持連回洛杉磯與聖蓋博谷來源。',
        },
        date: {
          en: 'May 29, 2026',
          zh: '2026 年 5 月 29 日',
        },
      },
      {
        title: {
          en: 'SGV housing and transit watch stays LA-only',
          zh: '聖蓋博谷住房與交通觀察僅使用洛杉磯資料',
        },
        bodyText: {
          en: 'Neighborhood context covers school pickup, Metro access, freeway time, and parking.',
          zh: '街區脈絡涵蓋接送小孩、Metro、freeway 時間與停車。',
        },
        date: {
          en: 'May 29, 2026',
          zh: '2026 年 5 月 29 日',
        },
      },
      {
        title: {
          en: 'Directory highlights LA and SGV community anchors',
          zh: '目錄整理洛杉磯與聖蓋博谷社區據點',
        },
        bodyText: {
          en: 'Chinatown, Alhambra, San Gabriel, and Arcadia each get local discovery paths.',
          zh: '華埠、Alhambra、San Gabriel 與 Arcadia 都有本地探索入口。',
        },
        date: {
          en: 'May 29, 2026',
          zh: '2026 年 5 月 29 日',
        },
      },
    ],
    newcomerTitle: {
      en: 'Los Angeles Directory Connected',
      zh: '洛杉磯商家目錄已接入',
    },
    newcomerBody: {
      en: 'Directory listings and news summaries use Los Angeles-specific sources. Missing LA content is blocked instead of borrowing another city dataset.',
      zh: '商家目錄與新聞摘要使用洛杉磯專屬來源；缺少洛杉磯內容時會阻止顯示，不借用其他城市資料。',
    },
  },
};
