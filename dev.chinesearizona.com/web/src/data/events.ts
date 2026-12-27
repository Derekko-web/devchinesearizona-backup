import type { Event, LocalizedText } from '@/lib/types';

const association = 'Chinese Cultural Association of Arizona (CCAArizona)';
const associationUrl = 'https://ccaarizona.org/';
const dinnerUrl = 'https://ccaarizona.org/products/banquet2027';
const fairUrl = 'https://www.phxfoodfair.com/events/phoenix-food-fair-lunar-new-year-edition-2027-2027-01-';
const festivalImage = '/community/events/phoenix-chinese-week.jpg';

type LunarEvent = Omit<Event, 'tags' | 'languageNote' | 'relatedBusinessSlugs' | 'verifiedOrganizer'> & {
  source?: LocalizedText;
  tags: string[];
};

function lunarEvent({ source, ...event }: LunarEvent): Event {
  return {
    ...event,
    verifiedOrganizer: true,
    languageNote: {
      en: `The listing from ${source?.en ?? event.organizer} was reviewed on December 25, 2026. Check for changes before going.`,
      zh: `資料來源為 ${source?.zh ?? event.organizer}，於 2026 年 12 月 25 日查核。如有變動，以官方公告為準。`,
    },
    relatedBusinessSlugs: [],
    tags: ['lunar new year', '2027', event.city.toLowerCase(), ...event.tags],
  };
}

// The community calendar and seasonal guide share dates, admission details and links.
export const lunarNewYearEvents2027: Event[] = [
  lunarEvent({
    slug: 'ccaarizona-art-contest-award-ceremony-2027',
    title: { en: 'CCAArizona Art Contest Award Ceremony 2027', zh: 'CCAArizona 美術比賽頒獎典禮（2027）' },
    excerpt: {
      en: 'CCAArizona presents its art contest awards at noon on Saturday, January 9, at the North Tempe Multi-Generational Center in Tempe.',
      zh: 'CCAArizona 美術比賽頒獎典禮於 1 月 9 日（六）中午 12 點在 Tempe 的 North Tempe Multi-Generational Center 舉行。',
    },
    description: [{
      en: 'The awards are held at the community center. The February festival takes place at a different venue, Tempe Beach Park.',
      zh: '頒獎地點在社區中心。2 月的農曆新年文化節則在另一個場地 Tempe Beach Park 舉行。',
    }],
    heroImage: festivalImage,
    organizer: association,
    venueName: 'North Tempe Multi-Generational Center',
    address: '1555 N. Bridalwreath St., Tempe, AZ',
    city: 'Tempe',
    startDate: '2027-01-09T12:00:00-07:00',
    ticketUrl: associationUrl,
    tags: ['ccaarizona', 'art contest'],
  }),
  lunarEvent({
    slug: 'arizona-art-academy-chinese-new-year-show-2027',
    title: { en: 'Arizona Art Academy Chinese New Year Show 2027', zh: 'Arizona Art Academy 2027 春節晚會' },
    excerpt: {
      en: 'Arizona Art Academy performs on Sunday, January 17, at 7 p.m. in the Tom and Janet Ikeda Theater at Mesa Arts Center. The venue lists tickets at $40 to $55.',
      zh: 'Arizona Art Academy 春節晚會於 1 月 17 日（日）晚上 7 點在 Mesa Arts Center 的 Tom and Janet Ikeda Theater 舉行。票價為 40 至 55 美元。',
    },
    description: [{
      en: 'The program includes Chinese classical and folk dance, choral music, Peking opera and face-changing. Children age two or younger can sit on a lap for free.',
      zh: '節目包括中國古典舞、民族舞、合唱、京劇及變臉。兩歲及以下的幼兒由成人抱坐可免費入場。',
    }],
    heroImage: festivalImage,
    organizer: 'Arizona Art Academy',
    source: { en: 'Mesa Arts Center', zh: 'Mesa Arts Center' },
    venueName: 'Mesa Arts Center, Tom and Janet Ikeda Theater',
    address: '1 E. Main St., Mesa, AZ 85201',
    city: 'Mesa',
    startDate: '2027-01-17T19:00:00-07:00',
    ticketUrl: 'https://www.mesaartscenter.com/show-details/arizona-az-art-academy-chinese-new-year-show',
    tags: ['theater', 'dance'],
  }),
  lunarEvent({
    slug: 'phoenix-food-fair-lunar-new-year-2027',
    title: { en: 'Phoenix Food Fair: Lunar New Year Edition 2027', zh: 'Phoenix Food Fair 農曆新年版（2027）' },
    excerpt: {
      en: 'Phoenix Food Fair brings its lantern festival to Kiwanis Park in Tempe on January 23 and 24, from 3 to 8 p.m. each day. Choose a wristband for the day you plan to attend.',
      zh: 'Phoenix Food Fair 農曆新年美食市集與燈會於 1 月 23、24 日在 Tempe 的 Kiwanis Park 舉行，兩天都是下午 3 點至晚上 8 點。請按入場日期選購手環。',
    },
    description: [{
      en: 'Basic admission and lantern packages are sold separately. Check the date and the total with fees on the ticket page.',
      zh: '一般入場與含燈籠的套票價格不同，請在購票頁確認日期以及含手續費的總價。',
    }],
    heroImage: 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=1200&q=80',
    organizer: 'Phoenix Food Fair',
    venueName: 'Kiwanis Park',
    address: '5992 S All America Way, Tempe, AZ 85283',
    city: 'Tempe',
    startDate: '2027-01-23T15:00:00-07:00',
    endDate: '2027-01-24T20:00:00-07:00',
    ticketUrl: `${fairUrl}23-15-00`,
    ticketOptions: [
      {
        label: { en: 'Phoenix Food Fair tickets for January 23', zh: 'Phoenix Food Fair 1 月 23 日門票' },
        url: `${fairUrl}23-15-00`,
        until: '2027-01-23T20:00:00-07:00',
      },
      {
        label: { en: 'Phoenix Food Fair tickets for January 24', zh: 'Phoenix Food Fair 1 月 24 日門票' },
        url: `${fairUrl}24-15-00`,
        until: '2027-01-24T20:00:00-07:00',
      },
    ],
    tags: ['food fair', 'lantern festival'],
  }),
  lunarEvent({
    slug: 'rhythm-of-china-green-apple-gala-2027',
    title: { en: 'Rhythm of China Lunar New Year Gala 2027', zh: 'Green Apple Art Academy 2027 新春晚會《Rhythm of China》' },
    excerpt: {
      en: 'Green Apple Art Academy presents Rhythm of China at Chandler Center for the Arts on Saturday, January 23, at 6:30 p.m. The venue lists $31 general admission and $46 VIP seats.',
      zh: 'Green Apple Art Academy 於 1 月 23 日（六）晚上 6 點半在 Chandler Center for the Arts 舉辦《Rhythm of China》新春晚會。普通票 31 美元，VIP 票 46 美元。',
    },
    description: [{
      en: 'This is the Green Apple production in Chandler. Arizona Art Academy has a separate show in Mesa on January 17.',
      zh: '本場為 Green Apple 在 Chandler 的演出。Arizona Art Academy 的另一場春節晚會於 1 月 17 日在 Mesa 舉行。',
    }],
    heroImage: festivalImage,
    organizer: 'Green Apple Art Academy',
    source: { en: 'Chandler Center for the Arts', zh: 'Chandler Center for the Arts' },
    venueName: 'Chandler Center for the Arts',
    address: '250 N. Arizona Ave., Chandler, AZ 85225',
    city: 'Chandler',
    startDate: '2027-01-23T18:30:00-07:00',
    ticketUrl: 'https://www.chandlercenter.org/events/rhythm-china-lunar-new-year-gala-presented-green-apple-art-academy',
    tags: ['theater', 'dance'],
  }),
  lunarEvent({
    slug: 'tarwater-elementary-lunar-new-year-2027',
    title: { en: 'Tarwater Elementary Lunar New Year Celebration 2027', zh: 'Tarwater 小學 2027 農曆新年慶祝活動' },
    excerpt: {
      en: 'Tarwater Elementary hosts a free celebration on its south playground in Chandler on Friday, January 29, from 5:30 to 8 p.m.',
      zh: 'Tarwater 小學農曆新年活動於 1 月 29 日（五）下午 5 點半至晚上 8 點在 Chandler 校園南側操場舉行，免費入場。',
    },
    description: [{
      en: 'Families can watch student performances and try crafts and other activities at the school booths.',
      zh: '家長與孩子可欣賞學生表演，到攤位體驗手作及文化活動。',
    }],
    heroImage: 'https://images.unsplash.com/photo-1503676260728-1c00da094a0b?auto=format&fit=crop&w=1200&q=80',
    organizer: 'Tarwater Elementary School',
    source: { en: 'Tarwater PTO and the City of Chandler', zh: 'Tarwater 家長教師會與 Chandler 市政府' },
    venueName: 'Tarwater Elementary School',
    address: '2300 S Gardner Dr., Chandler, AZ 85286',
    city: 'Chandler',
    startDate: '2027-01-29T17:30:00-07:00',
    endDate: '2027-01-29T20:00:00-07:00',
    ticketUrl: 'https://www.tarwaterpto.com/lunar-new-year',
    tags: ['school'],
  }),
  lunarEvent({
    slug: 'mesa-asian-festival-2027',
    title: { en: 'Asian Festival at Mesa Community College 2027', zh: '2027 Mesa Community College 亞洲文化節' },
    excerpt: {
      en: 'Mesa Community College hosts the Asian Festival on Saturday, January 30, from 11 a.m. to 8 p.m., and Sunday, January 31, from 11 a.m. to 5 p.m. Admission and parking are free.',
      zh: '亞洲文化節於 1 月 30 日（六）上午 11 點至晚上 8 點，以及 1 月 31 日（日）上午 11 點至下午 5 點在 Mesa Community College 舉行。入場與停車均免費。',
    },
    description: [{
      en: 'The two-day festival brings together performers, food vendors and artists from across Asian communities.',
      zh: '兩天的文化節匯集不同亞洲社群的表演、美食與藝術作品。',
    }],
    heroImage: festivalImage,
    organizer: 'Asian Festival',
    venueName: 'Mesa Community College',
    address: '1833 W. Southern Ave., Mesa, AZ 85202',
    city: 'Mesa',
    startDate: '2027-01-30T11:00:00-07:00',
    endDate: '2027-01-31T17:00:00-07:00',
    ticketUrl: 'https://asianfestivalaz.com/about/',
    tags: ['arts', 'festival'],
  }),
  lunarEvent({
    slug: 'glendale-foothills-library-lion-dance-2027',
    title: { en: 'Lunar New Year Lion Dance at Foothills Library 2027', zh: '2027 Glendale Foothills 圖書館新春舞獅' },
    excerpt: {
      en: 'Families can see a lion dance with live music at Foothills Library in Glendale on Friday, February 5, from 6:30 to 7:30 p.m.',
      zh: '2 月 5 日（五）晚上 6 點半至 7 點半，Glendale 的 Foothills 圖書館將舉行親子舞獅表演，並有現場音樂伴奏。',
    },
    description: [{
      en: 'Golden Phoenix performs outdoors if weather permits. Bring a chair or blanket for seating. If the library moves the show inside, it will distribute limited tickets 15 minutes before the start.',
      zh: '天氣許可時，Golden Phoenix 將在戶外表演，可自備椅子或毯子。若改在室內舉行，圖書館將於開場前 15 分鐘發放限量入場券。',
    }],
    heroImage: festivalImage,
    organizer: 'Glendale Public Library',
    venueName: 'Foothills Library',
    address: '19055 N. 57th Ave., Glendale, AZ 85308',
    city: 'Glendale',
    startDate: '2027-02-05T18:30:00-07:00',
    endDate: '2027-02-05T19:30:00-07:00',
    ticketUrl: 'https://glendaleaz.librarycalendar.com/event/draft-lunar-new-year-lion-dance-afterhours-45565',
    tags: ['lion dance', 'library'],
  }),
  lunarEvent({
    slug: 'ccaarizona-chinese-new-year-festival-2027',
    title: { en: 'CCAArizona 37th Annual Chinese New Year Festival 2027', zh: 'CCAArizona 第 37 屆農曆新年文化節（2027）' },
    excerpt: {
      en: 'The CCAArizona Chinese New Year Festival at Tempe Beach Park has free admission. Hours are 9 a.m. to 5 p.m. on Saturday, February 6, and 10 a.m. to 5 p.m. on Sunday, February 7.',
      zh: 'CCAArizona 第 37 屆農曆新年文化節在 Tempe Beach Park 舉行，免費入場。2 月 6 日（六）上午 9 點至下午 5 點，2 月 7 日（日）上午 10 點至下午 5 點。',
    },
    description: [{
      en: 'The Chinese Cultural Association of Arizona, formerly Phoenix Chinese Week, hosts performances, food vendors and family activities. The raffle on its website is optional and separate from admission.',
      zh: 'Chinese Cultural Association of Arizona（原 Phoenix Chinese Week）安排了表演、美食攤位和親子活動。官網販售的抽獎券可自行選購，入場不需要購買。',
    }],
    heroImage: festivalImage,
    organizer: association,
    venueName: 'Tempe Beach Park',
    address: 'Mill Ave. and Rio Salado Pkwy., Tempe, AZ 85281',
    city: 'Tempe',
    startDate: '2027-02-06T09:00:00-07:00',
    endDate: '2027-02-07T17:00:00-07:00',
    ticketUrl: associationUrl,
    tags: ['spring festival', 'ccaarizona'],
  }),
  lunarEvent({
    slug: 'ccaarizona-chinese-new-year-banquet-2027',
    title: { en: 'CCAArizona Chinese New Year Banquet Dinner 2027', zh: 'CCAArizona 新春晚宴（2027）' },
    excerpt: {
      en: 'CCAArizona holds its banquet at Great Wall Cuisine in Phoenix on Saturday, February 20, from 6 to 9 p.m. Dinner is at 7 p.m. Seats cost $100 per person and must be reserved by February 17.',
      zh: 'CCAArizona 新春晚宴於 2 月 20 日（六）晚上 6 點至 9 點在 Phoenix 的 Great Wall Cuisine 舉行，晚上 7 點開席。每位 100 美元，須於 2 月 17 日前（含當日）訂位。',
    },
    description: [{
      en: 'The organizer requires payment in advance and the names of all guests. There is no walk-in seating or payment at the door.',
      zh: '主辦單位要求提前付款並提供每位賓客的姓名。當天不接受臨時入席或現場付款。',
    }],
    heroImage: festivalImage,
    organizer: association,
    venueName: 'Great Wall Cuisine',
    address: '3446 W. Camelback Road, Phoenix, AZ 85017',
    city: 'Phoenix',
    startDate: '2027-02-20T18:00:00-07:00',
    endDate: '2027-02-20T21:00:00-07:00',
    ticketUrl: dinnerUrl,
    ticketOptions: [{
      label: { en: 'Reserve banquet seats by February 17', zh: '新春晚宴訂位（截至 2 月 17 日）' },
      url: dinnerUrl,
      until: '2027-02-18T00:00:00-07:00',
    }],
    tags: ['ccaarizona', 'banquet'],
  }),
];

export const events: Event[] = [
  ...lunarNewYearEvents2027,
  {
    slug: 'spring-festival-gala-arizona-art-academy-2026',
    title: { en: '2026 Spring Festival Gala: Chinese New Year Show', 'zh': '2026 春節聯歡晚會：中國新年演出' },
    excerpt: {
      en: 'Arizona Art Academy\'s annual Chandler gala celebrates Lunar New Year with Chinese dance, martial arts, and guest performances.',
      'zh': 'Arizona Art Academy 在 Chandler 舉辦的年度春節晚會，以中國舞、武術與特別演出慶祝農曆新年。',
    },
    description: [
      {
        en: 'The Chandler Center for the Arts event page describes this as a Year of the Horse celebration featuring a Chinese hand-shadow master, a local magician, traditional martial arts, and cultural dance.',
        'zh': 'Chandler Center for the Arts 的官方活動頁把這場演出列為「馬年」春節慶祝活動，內容包含中國手影藝術、在地魔術演出、傳統武術與文化舞蹈。',
      },
    ],
    heroImage:
      'https://images.unsplash.com/photo-1507676184212-d03ab07a01bf?auto=format&fit=crop&w=1200&q=80',
    organizer: 'Arizona Art Academy',
    verifiedOrganizer: true,
    venueName: 'Chandler Center for the Arts',
    address: '250 N Arizona Ave, Chandler, AZ 85225',
    city: 'Chandler',
    startDate: '2026-01-31T19:00:00-07:00',
    ticketUrl: 'https://www.chandlercenter.org/events/2026-spring-festival-gala-chinese-new-year-show-presented-arizona-art-academy',
    languageNote: {
      en: 'Use the Chandler Center page for current ticket and seating details.',
      'zh': '請以 Chandler Center 官方頁面上的票務與座位資訊為準。',
    },
    relatedBusinessSlugs: [],
    tags: ['spring festival', 'lunar new year', 'performance', 'chandler'],
  },
  {
    slug: 'phoenix-chinese-week-lunar-new-year-festival-2026',
    title: { en: 'Phoenix Chinese Week 2026 Lunar New Year Festival', 'zh': '鳳凰城中國周 2026 農曆新年文化節' },
    excerpt: {
      en: 'The 36th annual Phoenix Chinese Week festival brings live performances, food, exhibits, and hands-on Chinese cultural activities to downtown Phoenix.',
      'zh': '第 36 屆鳳凰城中國周把舞台演出、美食、文化展區與多種華人文化體驗活動帶到市中心 Phoenix。',
    },
    description: [
      {
        en: 'Phoenix Chinese Week\'s official festival page says the event is presented in cooperation with the City of Phoenix and Phoenix Sister Cities Commission and includes dragon and lion dances, music, tai chi, martial arts, children\'s activities, and food vendors.',
        'zh': 'Phoenix Chinese Week 官方活動頁說明，這場文化節與鳳凰城市府及 Phoenix Sister Cities Commission 合作舉辦，內容包含舞龍舞獅、音樂、太極、武術、兒童活動與餐飲攤位。',
      },
      {
        en: 'This is exactly the sort of real community festival people look for when they ask what Arizona\'s Chinese community is actually doing around Spring Festival.',
        'zh': '如果有人想知道亞利桑那華人社群在春節期間真正會辦什麼活動，這就是最有代表性的實際案例之一。',
      },
    ],
    heroImage:
      'https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?auto=format&fit=crop&w=1200&q=80',
    organizer: 'Phoenix Chinese Week',
    verifiedOrganizer: true,
    venueName: 'Heritage Square',
    address: '113 N 6th St, Phoenix, AZ 85004',
    city: 'Phoenix',
    startDate: '2026-02-14T09:00:00-07:00',
    endDate: '2026-02-15T17:00:00-07:00',
    ticketUrl: 'https://phoenixchineseweek.org/pages/festival-details',
    languageNote: {
      en: 'The official page includes festival details, schedule references, directions, and related Phoenix Chinese Week programming.',
      'zh': '官方頁面整理了活動說明、節目資訊、交通位置與中國周相關延伸活動。',
    },
    relatedBusinessSlugs: [],
    tags: ['phoenix chinese week', 'spring festival', 'lunar new year', 'phoenix'],
  },
  {
    slug: 'ua-lunar-new-year-celebration-2026',
    title: { en: 'University of Arizona Lunar New Year Celebration 2026', 'zh': '亞利桑那大學 2026 農曆新年慶祝活動' },
    excerpt: {
      en: 'The University of Arizona Chinese Language Program hosts a Tucson Lunar New Year celebration with games, music, lion dance, and Chinese food.',
      'zh': '亞利桑那大學中文課程在 Tucson 舉辦農曆新年活動，內容包含遊戲、音樂、舞獅與中式餐點。',
    },
    description: [
      {
        en: 'The Department of East Asian Studies describes it as an afternoon of traditional Chinese games, authentic music, lion dance performances, and cuisine hosted by the Chinese Language Program.',
        'zh': '亞利桑那大學東亞研究系把這場活動介紹為一個由中文課程主辦的下午慶典，包含傳統中國遊戲、音樂、舞獅表演與中式美食。',
      },
      {
        en: 'It also gives the page one real Tucson entry, so the community calendar is not overly Phoenix-only.',
        'zh': '它也讓這份活動名單不只侷限於鳳凰城，對整個亞利桑那華人社群來說更完整。',
      },
    ],
    heroImage:
      'https://images.unsplash.com/photo-1523580494863-6f3031224c94?auto=format&fit=crop&w=1200&q=80',
    organizer: 'University of Arizona Chinese Language Program',
    verifiedOrganizer: true,
    venueName: 'Poetry Center, Rubel Room',
    address: '1508 E Helen St, Tucson, AZ 85721',
    city: 'Tucson',
    startDate: '2026-02-16T15:30:00-07:00',
    endDate: '2026-02-16T17:30:00-07:00',
    ticketUrl: 'https://eas.arizona.edu/events/lunar-new-year-celebration-2026',
    languageNote: {
      en: 'No prior experience is needed; the official university page frames it as a welcoming public celebration.',
      'zh': '官方大學頁面把它定位為開放且友善的慶祝活動，不需要先有中文或文化背景。',
    },
    relatedBusinessSlugs: [],
    tags: ['lunar new year', 'tucson', 'university of arizona', 'community'],
  },
  {
    slug: 'arizona-dragon-boat-festival-2026',
    title: { en: 'Arizona Dragon Boat Festival 2026', 'zh': '2026 亞利桑那龍舟節' },
    excerpt: {
      en: 'A long-running Tempe festival rooted in Chinese dragon boat tradition, with races, cultural performances, food vendors, and teams from across the region.',
      'zh': '在 Tempe 舉辦、源自中國龍舟文化的年度活動，包含比賽、文化表演、美食攤位與各地隊伍參與。',
    },
    description: [
      {
        en: 'Tempe Tourism and AZDBA both describe the 2026 event as the 20th annual Arizona Dragon Boat Festival at Tempe Town Lake, bringing racing and cultural programming together in one weekend.',
        'zh': 'Tempe Tourism 與 AZDBA 都把 2026 年的活動列為第 20 屆亞利桑那龍舟節，在 Tempe Town Lake 以一個週末結合競賽與文化節目。',
      },
    ],
    heroImage:
      'https://images.unsplash.com/photo-1500375592092-40eb2168fd21?auto=format&fit=crop&w=1200&q=80',
    organizer: 'Arizona Dragon Boat Association',
    verifiedOrganizer: true,
    venueName: 'Tempe Town Lake and Tempe Beach Park',
    address: '550 E Tempe Town Lake, Tempe, AZ 85281',
    city: 'Tempe',
    startDate: '2026-03-28T08:00:00-07:00',
    ticketUrl: 'https://azdba.org/festival/',
    languageNote: {
      en: 'Use the AZDBA festival page for race registration, logistics, and updated entertainment details.',
      'zh': '請以 AZDBA 官方活動頁查看隊伍報名、交通安排與最新表演資訊。',
    },
    relatedBusinessSlugs: [],
    tags: ['dragon boat', 'duanwu', 'tempe', 'festival'],
  },
];
