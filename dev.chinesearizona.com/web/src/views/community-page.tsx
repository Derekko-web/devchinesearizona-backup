import {
  ArrowRight,
  ArrowUp,
  CalendarDays,
  ChevronDown,
  Church,
  ExternalLink,
  GraduationCap,
  MapPin,
  Trophy,
} from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';

import { EmptyState } from '@/components/EmptyState';
import { getPastEvents, getUpcomingEvents } from '@/lib/content';
import { isPublicIntakeOnly, isReadOnlyDirectory } from '@/lib/directory-mode';
import { t } from '@/lib/i18n';
import { withLocale } from '@/lib/routing';
import { defaultSiteProfile, type SiteProfile } from '@/lib/site-config';
import type { Event, Locale, LocalizedText } from '@/lib/types';
import styles from './reader.module.css';

type CommunityPageViewProps = {
  locale: Locale;
  site?: SiteProfile;
};

type ResourceKind = 'school' | 'church' | 'pingpong';

type CommunityResource = {
  kind: ResourceKind;
  title: LocalizedText;
  eyebrow: LocalizedText;
  city: string;
  address?: string;
  imageUrl: string;
  imagePosition?: string;
  summary: LocalizedText;
  details: LocalizedText[];
  href: string;
  hrefLabel: LocalizedText;
};

type EventSpotlight = {
  title: LocalizedText;
  eyebrow: LocalizedText;
  dateLabel: LocalizedText;
  // Last day (Arizona date); the card is hidden after it (#554).
  endsOn: string;
  city: string;
  venue: LocalizedText;
  imageUrl: string;
  imagePosition?: string;
  summary: LocalizedText;
  href: string;
  hrefLabel: LocalizedText;
};

const schools: CommunityResource[] = [
  {
    kind: 'school',
    title: { en: 'Chinese Linguistic School of Phoenix', zh: '鳳凰城中文學校' },
    eyebrow: { en: 'Traditional Chinese · Sunday classes', zh: '繁體中文 · 週日課程' },
    city: 'Mesa',
    address: 'Mesa Community College, 1833 W. Southern Ave.',
    imageUrl: '/community/schools/chinese-linguistic-school-of-phoenix.webp',
    imagePosition: '50% 42%',
    summary: {
      en: 'A nonprofit Chinese school serving Greater Phoenix families with language and culture classes at Mesa Community College.',
      zh: '服務大鳳凰城家庭的非營利中文學校，在 Mesa Community College 開設語言與文化課程。',
    },
    details: [
      { en: 'Traditional Chinese emphasis', zh: '以繁體中文教學為主' },
      { en: 'Open to Chinese and non-Chinese speakers', zh: '華語與非華語背景學生皆可參加' },
      { en: 'Fall 2026 term listed for August 23', zh: '官網列出 2026 秋季班 8 月 23 日開課' },
    ],
    href: '/business/chinese-linguistic-school-of-phoenix-mesa',
    hrefLabel: { en: 'View school', zh: '查看學校' },
  },
  {
    kind: 'school',
    title: { en: 'AZ Hope Chinese School', zh: '亞省希望中文學校' },
    eyebrow: { en: 'East Valley Chinese learning', zh: '東谷中文教育' },
    city: 'Chandler',
    address: 'Chandler-Gilbert Community College Pecos Campus',
    imageUrl: '/community/schools/az-hope-chinese-school.jpg',
    imagePosition: '50% 42%',
    summary: {
      en: 'A Chandler-area Chinese school for families looking for weekend language, culture, and community learning.',
      zh: '位於 Chandler 一帶的中文學校，適合尋找週末語言、文化與社群學習的家庭。',
    },
    details: [
      { en: 'East Valley location', zh: '東谷上課地點' },
      { en: 'Language and cultural activities', zh: '中文與文化活動' },
      { en: 'Check the school site for current registration', zh: '請以學校官網的最新報名資訊為準' },
    ],
    href: '/business/az-hope-chinese-school-chandler',
    hrefLabel: { en: 'View school', zh: '查看學校' },
  },
  {
    kind: 'school',
    title: { en: 'Contemporary Chinese School of Arizona', zh: '亞省現代中文學校' },
    eyebrow: { en: 'Tempe enrichment', zh: 'Tempe 課後充實' },
    city: 'Tempe',
    address: '851 S. Cady Mall',
    imageUrl: '/community/schools/contemporary-chinese-school-of-arizona.jpg',
    imagePosition: '50% 46%',
    summary: {
      en: 'A Tempe-based weekend school with Chinese language, math, and cultural enrichment for local families.',
      zh: '位於 Tempe 的週末學校，提供中文、數學與文化課程給在地家庭。',
    },
    details: [
      { en: 'ASU-area location', zh: 'ASU 周邊地點' },
      { en: 'Academic and cultural classes', zh: '學科與文化課程' },
      { en: 'Useful for families near Tempe and Chandler', zh: '適合 Tempe、Chandler 一帶家庭' },
    ],
    href: '/business/contemporary-chinese-school-of-arizona-tempe',
    hrefLabel: { en: 'View school', zh: '查看學校' },
  },
  {
    kind: 'school',
    title: { en: 'Tucson Chinese School', zh: '圖森中文學校' },
    eyebrow: { en: 'Southern Arizona anchor', zh: '南亞利桑那據點' },
    city: 'Tucson',
    address: 'Tucson Chinese Cultural Center, 1288 W. River Rd.',
    imageUrl: '/community/schools/tucson-chinese-school.webp',
    imagePosition: '50% 42%',
    summary: {
      en: 'A long-running Tucson school with preschool, youth, adult Chinese, and culture classes at the Chinese Cultural Center.',
      zh: '歷史悠久的 Tucson 中文學校，在中華文化中心開設幼兒、青少年、成人中文與文化課。',
    },
    details: [
      { en: 'Founded in 1950', zh: '創立於 1950 年' },
      { en: 'Simplified, Traditional, and adult tracks', zh: '簡體、繁體與成人課程' },
      { en: 'Culture classes include arts and sports', zh: '文化課包含藝術與運動項目' },
    ],
    href: '/business/tucson-chinese-school-tucson',
    hrefLabel: { en: 'View school', zh: '查看學校' },
  },
];

const churches: CommunityResource[] = [
  {
    kind: 'church',
    title: { en: 'First Chinese Baptist Church', zh: '鳳凰城第一華人浸信會' },
    eyebrow: { en: 'English and Mandarin services', zh: '英文與華語崇拜' },
    city: 'Phoenix',
    address: '4910 E. Earll Dr.',
    imageUrl: '/community/churches/first-chinese-baptist-church.jpg',
    imagePosition: '50% 44%',
    summary: {
      en: 'A long-standing Chinese church in the Phoenix Arcadia area with English and Mandarin Sunday worship.',
      zh: '位於 Phoenix Arcadia 一帶的老牌華人教會，週日有英文與華語崇拜。',
    },
    details: [
      { en: 'English service listed at 9:30 AM', zh: '英文崇拜列為上午 9:30' },
      { en: 'Chinese service listed at 11:00 AM', zh: '中文崇拜列為上午 11:00' },
      { en: 'Small groups and family ministries', zh: '小組與家庭事工' },
    ],
    href: '/business/first-chinese-baptist-church-phoenix',
    hrefLabel: { en: 'View church', zh: '查看教會' },
  },
  {
    kind: 'church',
    title: { en: 'Greater Phoenix Chinese Christian Church', zh: '鳳城華人基督教會' },
    eyebrow: { en: 'Chandler Mandarin and English community', zh: 'Chandler 華語與英文社群' },
    city: 'Chandler',
    address: '890 W. Ray Rd.',
    imageUrl: '/community/churches/greater-phoenix-chinese-christian-church.png',
    imagePosition: '50% 46%',
    summary: {
      en: 'A Chandler Chinese Christian church for families looking for Mandarin, English, and East Valley fellowship.',
      zh: 'Chandler 華人基督教會，適合尋找華語、英文與東谷團契的家庭。',
    },
    details: [
      { en: 'Mandarin and English language listing', zh: '資料列有華語與英文聚會' },
      { en: 'Central East Valley location', zh: '東谷核心位置' },
      { en: 'Confirm service times before visiting', zh: '到訪前請確認最新聚會時間' },
    ],
    href: 'http://chinese.gpccc.org',
    hrefLabel: { en: 'Visit site', zh: '前往官網' },
  },
  {
    kind: 'church',
    title: { en: 'Metro Phoenix Chinese Alliance Church', zh: '大鳳凰城華人宣道會' },
    eyebrow: { en: 'Tempe Cantonese and English services', zh: 'Tempe 粵語與英文崇拜' },
    city: 'Tempe',
    address: '1341 E. University Dr.',
    imageUrl: '/community/churches/metro-phoenix-chinese-alliance-church.png',
    imagePosition: '50% 48%',
    summary: {
      en: 'A Tempe Chinese Alliance church with Cantonese and English Sunday services and children ministry references.',
      zh: '位於 Tempe 的華人宣道會，資料列有粵語、英文週日崇拜與兒童事工。',
    },
    details: [
      { en: 'Cantonese service listed at 9:45 AM', zh: '粵語崇拜列為上午 9:45' },
      { en: 'English service listed at 12:30 PM', zh: '英文崇拜列為下午 12:30' },
      { en: 'Near ASU and central Tempe', zh: '鄰近 ASU 與 Tempe 核心區' },
    ],
    href: 'http://www.mpcac.org',
    hrefLabel: { en: 'Visit site', zh: '前往官網' },
  },
  {
    kind: 'church',
    title: { en: 'Tucson Christian Mandarin Church', zh: '圖森華語基督教會' },
    eyebrow: { en: 'Tucson Mandarin church', zh: 'Tucson 華語教會' },
    city: 'Tucson',
    address: '1501 N. Sahuara Ave.',
    imageUrl: '/community/churches/tucson-christian-mandarin-church.jpg',
    imagePosition: '50% 36%',
    summary: {
      en: 'A Tucson Mandarin church and Chinese school connection point for Southern Arizona families.',
      zh: 'Tucson 華語教會，也連結中文學校資源，服務南亞利桑那家庭。',
    },
    details: [
      { en: 'Mandarin church community', zh: '華語教會社群' },
      { en: 'Chinese school information available', zh: '提供中文學校資訊' },
      { en: 'Useful Tucson-area newcomer anchor', zh: '適合作為 Tucson 新居民據點' },
    ],
    href: '/business/tucson-christian-mandarin-church-tucson',
    hrefLabel: { en: 'View church', zh: '查看教會' },
  },
];

const pingPongClubs: CommunityResource[] = [
  {
    kind: 'pingpong',
    title: { en: 'Phoenix Table Tennis Club', zh: '鳳凰城乒乓球俱樂部' },
    eyebrow: { en: 'League and open play', zh: '聯賽與開放練習' },
    city: 'Phoenix',
    address: 'Arizona Recreation Center for the Handicapped',
    imageUrl: '/community/pingpong/phoenix-table-tennis-club.jpg',
    imagePosition: '50% 48%',
    summary: {
      en: 'A nonprofit table tennis club founded in 1947 with weekly activities, league play, and visitor-friendly open play.',
      zh: '創立於 1947 年的非營利乒乓球俱樂部，提供例行活動、聯賽與訪客開放練習。',
    },
    details: [
      { en: 'First-time visitors are welcomed by the club', zh: '俱樂部歡迎第一次到訪者' },
      { en: 'Hosts Arizona tournament play', zh: '承辦亞利桑那賽事' },
      { en: 'Check closures and schedules before going', zh: '出發前請確認休館與活動時間' },
    ],
    href: 'https://www.phoenixtabletennisclub.org/',
    hrefLabel: { en: 'Visit club', zh: '前往俱樂部' },
  },
  {
    kind: 'pingpong',
    title: { en: 'Arizona State Table Tennis Club', zh: '亞利桑那州立大學乒乓球社' },
    eyebrow: { en: 'ASU student club', zh: 'ASU 學生社團' },
    city: 'Tempe',
    address: 'Sun Devil Fitness Complex',
    imageUrl: '/community/pingpong/arizona-state-table-tennis-club.png',
    imagePosition: '50% 52%',
    summary: {
      en: 'The ASU table tennis club gives students and nearby players a campus-based place to find practice and open play.',
      zh: 'ASU 乒乓球社讓學生與附近球友能在校園內找到練習與開放打球機會。',
    },
    details: [
      { en: 'Campus recreation setting', zh: '校園運動場域' },
      { en: 'Open play information is posted online', zh: '開放練習資訊可在線上查詢' },
      { en: 'Best fit for ASU students and Tempe players', zh: '適合 ASU 學生與 Tempe 球友' },
    ],
    href: 'https://pongspace.com/clubs/arizona-state-table-tennis-club/',
    hrefLabel: { en: 'View club', zh: '查看社團' },
  },
  {
    kind: 'pingpong',
    title: { en: 'University of Arizona Table Tennis', zh: '亞利桑那大學乒乓球社' },
    eyebrow: { en: 'Tucson college club', zh: 'Tucson 大學社團' },
    city: 'Tucson',
    address: 'University of Arizona Campus Recreation',
    imageUrl: '/community/pingpong/university-of-arizona-table-tennis.webp',
    imagePosition: '50% 50%',
    summary: {
      en: 'A University of Arizona club sport for open play, collegiate competition, and Tucson student community.',
      zh: '亞利桑那大學俱樂部運動項目，提供開放練習、大學賽事與 Tucson 學生社群。',
    },
    details: [
      { en: 'Competes through college table tennis channels', zh: '參與大學乒乓球賽事系統' },
      { en: 'Lists club officers and contact email', zh: '列有社團幹部與聯絡信箱' },
      { en: 'Good Tucson student entry point', zh: '適合 Tucson 學生入門' },
    ],
    href: 'https://rec.arizona.edu/sports/club-sports/table-tennis',
    hrefLabel: { en: 'Visit club', zh: '前往社團' },
  },
  {
    kind: 'pingpong',
    title: { en: 'Southern Arizona Table Tennis Association', zh: '南亞利桑那乒乓球協會' },
    eyebrow: { en: 'Tucson-area club network', zh: 'Tucson 地區俱樂部網路' },
    city: 'Tucson',
    address: 'Southern Arizona',
    imageUrl: '/community/pingpong/southern-arizona-table-tennis-association.jpg',
    summary: {
      en: 'A practical hub for Southern Arizona table tennis schedules, club links, ratings, and tournament notes.',
      zh: '南亞利桑那乒乓球資訊入口，整理練球時間、俱樂部連結、積分與賽事消息。',
    },
    details: [
      { en: 'Regional schedules and club listings', zh: '地區時間表與俱樂部名單' },
      { en: 'Useful when Tucson venue times change', zh: 'Tucson 場地時間變動時很實用' },
      { en: 'Best for regular players', zh: '適合固定打球者' },
    ],
    href: 'https://sattaonline.org/',
    hrefLabel: { en: 'View network', zh: '查看網路' },
  },
];

const eventSpotlights: EventSpotlight[] = [
  {
    title: { en: 'Phoenix Wushu Nationals 2026', zh: '2026 鳳凰城武術全國賽' },
    eyebrow: { en: 'Chinese martial arts', zh: '中華武術' },
    dateLabel: { en: 'May 23-24, 2026', zh: '2026 年 5 月 23-24 日' },
    endsOn: '2026-05-24',
    city: 'Phoenix',
    venue: { en: 'Phoenix Convention Center South Building', zh: 'Phoenix Convention Center South Building' },
    imageUrl: '/community/events/phoenix-wushu-nationals.jpg',
    imagePosition: '50% 42%',
    summary: {
      en: 'A national Chinese martial arts competition with athlete events, performances, lion dance, and vendor activity.',
      zh: '全國性中華武術賽事，包含選手比賽、表演、舞獅與攤商活動。',
    },
    href: 'https://www.phoenixwushunationals.com/',
    hrefLabel: { en: 'Event site', zh: '活動官網' },
  },
  {
    title: { en: 'Arizona State Table Tennis Championship', zh: '亞利桑那州乒乓球錦標賽' },
    eyebrow: { en: 'Tournament watch', zh: '賽事關注' },
    dateLabel: { en: 'July 25-26, 2026', zh: '2026 年 7 月 25-26 日' },
    endsOn: '2026-07-26',
    city: 'Phoenix',
    venue: { en: 'Hosted by Phoenix Table Tennis Club', zh: 'Phoenix Table Tennis Club 主辦' },
    imageUrl: '/community/events/arizona-state-table-tennis-championship.jpg',
    imagePosition: '50% 50%',
    summary: {
      en: 'A useful event for players who want serious matches, ratings, and a reason to meet the broader Arizona table tennis circle.',
      zh: '適合想打正式比賽、累積積分並認識亞利桑那乒乓球圈的球友。',
    },
    href: 'https://www.phoenixtabletennisclub.org/index.php?p=tou&sitelg=en',
    hrefLabel: { en: 'Tournament page', zh: '賽事頁面' },
  },
  {
    title: { en: 'Arizona Dragon Boat Festival', zh: '亞利桑那龍舟節' },
    eyebrow: { en: 'Tempe water festival', zh: 'Tempe 水上文化節' },
    dateLabel: { en: '2026 edition: Mar. 28-29', zh: '2026 場次：3 月 28-29 日' },
    endsOn: '2026-03-29',
    city: 'Tempe',
    venue: { en: 'Tempe Town Lake', zh: 'Tempe Town Lake' },
    imageUrl: '/community/events/arizona-dragon-boat-festival.jpg',
    imagePosition: '50% 50%',
    summary: {
      en: 'A Tempe Town Lake weekend built around dragon boat racing, teamwork, culture, and regional community turnout.',
      zh: '在 Tempe Town Lake 舉辦的龍舟週末，結合競賽、團隊精神、文化與地區社群參與。',
    },
    href: 'https://azdba.org/festival/',
    hrefLabel: { en: 'Festival page', zh: '活動頁面' },
  },
];

function copy(locale: Locale, value: LocalizedText): string {
  return t(value, locale);
}

function resourceHref(locale: Locale, href: string): string {
  return href.startsWith('/') ? withLocale(locale, href) : href;
}

function isExternalHref(href: string): boolean {
  return /^https?:\/\//.test(href);
}

function formatEventDate(event: Event, locale: Locale): string {
  const start = new Date(event.startDate);
  const end = event.endDate ? new Date(event.endDate) : null;

  if (Number.isNaN(start.getTime())) {
    return event.startDate;
  }

  const formatter = new Intl.DateTimeFormat(locale === 'zh' ? 'zh-TW' : 'en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'America/Phoenix',
  });

  if (!end || Number.isNaN(end.getTime()) || formatter.format(start) === formatter.format(end)) {
    return formatter.format(start);
  }

  return `${formatter.format(start)} - ${formatter.format(end)}`;
}

const resourceSections = [
  { id: 'schools', title: { en: 'Chinese Schools', zh: '中文學校' }, shortName: 'Schools', icon: GraduationCap, items: schools },
  { id: 'churches', title: { en: 'Chinese Churches', zh: '華人教會' }, shortName: 'Churches', icon: Church, items: churches },
  { id: 'ping-pong', title: { en: 'Ping Pong Clubs', zh: '乒乓球俱樂部' }, shortName: 'Ping pong', icon: Trophy, items: pingPongClubs },
];

function ResourceCard({ resource, locale }: { resource: CommunityResource; locale: Locale }) {
  const title = copy(locale, resource.title);
  const external = isExternalHref(resource.href);
  return (
    <article className={styles.resource}>
      <div className={styles.thumbnail}>
        {/* The panorama sources need up to 3× the displayed width for a crisp square crop. */}
        <Image
          src={resource.imageUrl}
          alt=""
          fill
          sizes="(max-width: 575px) 256px, (max-width: 1023px) 320px, 480px"
          className="object-cover"
          style={{ objectPosition: resource.imagePosition ?? 'center' }}
        />
      </div>
      <div className={styles.resourceHeading}>
        <p className="flex items-center gap-1.5 text-sm font-medium text-[#635b54]">
          <MapPin className="size-4 text-brand-600" aria-hidden="true" />
          {resource.city}
        </p>
        <h3 className="mt-1.5 text-lg font-semibold leading-snug tracking-tight sm:text-xl">
          <Link
            href={resourceHref(locale, resource.href)}
            target={external ? '_blank' : undefined}
            rel={external ? 'noreferrer' : undefined}
            aria-label={title + ' · ' + copy(locale, resource.hrefLabel)}
            className="underline-offset-4 transition-colors hover:text-brand-600 hover:underline"
          >
            {title}
            {external
              ? <ExternalLink className="ml-1.5 inline size-4 text-brand-600" aria-hidden="true" />
              : <ArrowRight className="ml-1.5 inline size-4 text-brand-600" aria-hidden="true" />}
          </Link>
        </h3>
      </div>
      <p className="text-[0.9375rem] leading-6 text-[#5e5750]">{copy(locale, resource.summary)}</p>
      <details className="min-w-0">
        <summary>
          {copy(locale, { en: 'Location & details', zh: '地點與詳情' })}
          <span className="sr-only"> · {title}</span>
          <ChevronDown className="size-4 transition-transform" aria-hidden="true" />
        </summary>
        {resource.address ? <p className="mt-1 text-sm font-medium leading-6">{resource.address}</p> : null}
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-6 text-[#5e5750] marker:text-brand-600">
          {resource.details.map((detail) => <li key={detail.en}>{copy(locale, detail)}</li>)}
        </ul>
      </details>
    </article>
  );
}

function EventSpotlightCard({ event, locale }: { event: EventSpotlight; locale: Locale }) {
  return (
    <article className="flex min-w-0 flex-col items-start gap-3">
      <div className={styles.thumbnail}>
        <Image
          src={event.imageUrl}
          alt=""
          fill
          sizes="(max-width: 639px) 100vw, (max-width: 1023px) 48vw, 384px"
          className="object-cover"
          style={{ objectPosition: event.imagePosition ?? 'center' }}
        />
      </div>
      <h3 className="text-xl font-semibold leading-snug">{copy(locale, event.title)}</h3>
      <div className="space-y-1.5 text-sm text-[#625951]">
        <p className="flex items-start gap-2">
          <CalendarDays className="mt-0.5 size-4 shrink-0 text-brand-600" aria-hidden="true" />
          {copy(locale, event.dateLabel)}
        </p>
        <p className="flex items-start gap-2">
          <MapPin className="mt-0.5 size-4 shrink-0 text-brand-600" aria-hidden="true" />
          {event.city} · {copy(locale, event.venue)}
        </p>
      </div>
      <p className="text-[0.9375rem] leading-6 text-[#5e5750]">{copy(locale, event.summary)}</p>
      <a href={event.href} target="_blank" rel="noreferrer" className={styles.link}>
        {copy(locale, event.hrefLabel)}
        <ExternalLink className="size-4" aria-hidden="true" />
      </a>
    </article>
  );
}

function isUpcomingSpotlight(spotlight: EventSpotlight, now: Date): boolean {
  // Over at the end of its last day in Arizona (UTC-7 all year).
  const day = Date.parse(spotlight.endsOn);
  return Number.isFinite(day) && new Date(day).toISOString().slice(0, 10) === spotlight.endsOn &&
    Date.parse(`${spotlight.endsOn}T23:59:59.999-07:00`) >= now.getTime();
}

function PublishedEventLink({ event, locale }: { event: Event; locale: Locale }) {
  return (
    <Link
      href={withLocale(locale, `/community/events/${event.slug}`)}
      className="group flex items-center justify-between gap-4 py-4 transition-colors hover:text-brand-600"
    >
      <span>
        <span className="mb-1.5 flex flex-wrap gap-x-3 gap-y-1 text-sm text-[#615951]">
          <time dateTime={event.startDate} className="font-medium text-brand-600">{formatEventDate(event, locale)}</time>
          <span>{event.city}</span>
        </span>
        <span className="font-semibold leading-snug">{copy(locale, event.title)}</span>
      </span>
      <ArrowRight className="size-4 shrink-0 text-brand-600 transition-transform motion-safe:group-hover:translate-x-1" aria-hidden="true" />
    </Link>
  );
}

function SectionHeading({ title, locale }: { title: string; locale: Locale }) {
  return (
    <div className="mb-2 flex items-center justify-between gap-4 sm:mb-3">
      <h2 className={styles.heading}>{title}</h2>
      <a href="#community-top" className={styles.link + ' min-w-11'}>
        <span className="sr-only sm:not-sr-only">{locale === 'zh' ? '回到頁首' : 'Back to top'}</span>
        <ArrowUp className="size-4" aria-hidden="true" />
      </a>
    </div>
  );
}

export function CommunityPageView({ locale, site = defaultSiteProfile }: CommunityPageViewProps) {
  if (site.key !== defaultSiteProfile.key) {
    return (
      <div className="flex-1 overflow-x-hidden bg-transparent px-6 py-12 text-[#261b15] sm:px-8 xl:px-10">
        <EmptyState
          title={
            locale === 'zh'
              ? `${site.brandName} 社群內容尚未接入`
              : `${site.brandName} community content is not connected yet`
          }
          description={
            locale === 'zh'
              ? '此城市設定必須先接入自己的學校、教會、活動與商家資料；平台不會回退顯示 ChineseArizona 社群內容。'
              : 'This city config must connect its own schools, churches, events, and business data first; the platform will not fall back to ChineseArizona community content.'
          }
        />
      </div>
    );
  }

  // Upcoming events first; past ones only under their own heading (#554).
  const now = new Date();
  const upcomingEvents = getUpcomingEvents(now);
  const nextEvent = upcomingEvents[0];
  const calendarLabel = nextEvent && Date.parse(nextEvent.startDate) <= now.getTime()
    ? { en: 'On the calendar', zh: '活動日曆' }
    : { en: 'Next event', zh: '近期活動' };
  const pastEvents = getPastEvents(now).slice(0, 4);
  const upcomingSpotlights = eventSpotlights.filter((spotlight) => isUpcomingSpotlight(spotlight, now));
  const submissionsPaused = isReadOnlyDirectory() || isPublicIntakeOnly();

  return (
    <div className={styles.page}>
      <div className={styles.wrap}>
        <section id="community-top" className={styles.intro}>
          <div>
            <p className={styles.kicker}>{copy(locale, { en: 'Community', zh: '社區' })}</p>
            <h1 className={styles.title}>
              {locale === 'zh' ? (
                <>在亞利桑那<span className="inline-block">找到你的社群。</span></>
              ) : 'Find your people in Arizona.'}
            </h1>
            <p className={styles.lede}>
              {copy(locale, {
                en: 'Weekend classes, local clubs and events in Greater Phoenix and Tucson.',
                zh: '探索大鳳凰城與圖森的週末課程、球社和社區活動。',
              })}
            </p>
            {nextEvent ? (
              <Link className={styles.nextEvent} href={withLocale(locale, `/community/events/${nextEvent.slug}`)}>
                <CalendarDays aria-hidden="true" className="hidden size-6 shrink-0 sm:block" strokeWidth={1.6} />
                <span>
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.8125rem]">
                    <span className="font-semibold">{copy(locale, calendarLabel)}</span>
                    <time dateTime={nextEvent.startDate}>{formatEventDate(nextEvent, locale)}</time>
                    <span>· {nextEvent.city}</span>
                  </span>
                  <span className="mt-1 block text-balance text-sm font-semibold leading-snug sm:text-base">{copy(locale, nextEvent.title)}</span>
                </span>
                <ArrowRight className="ml-auto size-5 shrink-0" aria-hidden="true" />
              </Link>
            ) : null}
          </div>
          <div className={styles.cover}>
            <Image
              src="/community/events/phoenix-chinese-week.jpg"
              alt={copy(locale, { en: 'Lion dance at Phoenix Chinese Week', zh: '鳳凰城中國周舞獅表演' })}
              fill
              loading="eager"
              sizes="(max-width: 767px) 100vw, (max-width: 1280px) 48vw, 584px"
              className="object-cover object-[60%_50%] md:object-[60%_63%]"
            />
          </div>
        </section>

        <nav aria-label={locale === 'zh' ? '社區資源' : 'Community resources'} className={styles.communityNav}>
          {resourceSections.map(({ id, title, shortName, icon: Icon }) => (
            <a key={id} href={`#${id}`}>
              <Icon aria-hidden="true" />
              <span className="hidden md:inline">{copy(locale, title)}</span>
              <span className="md:hidden">{locale === 'zh' ? title.zh : shortName}</span>
            </a>
          ))}
          <a href="#events">
            <CalendarDays aria-hidden="true" />
            {copy(locale, { en: 'Events', zh: '活動' })}
          </a>
        </nav>

        {resourceSections.map(({ id, title, items }) => (
          <section key={id} id={id} className={styles.divider}>
            <SectionHeading title={copy(locale, title)} locale={locale} />
            <div className="grid gap-x-12 lg:grid-cols-2">
              {items.map((resource) => (
                <ResourceCard key={resource.title.en} resource={resource} locale={locale} />
              ))}
            </div>
          </section>
        ))}

        <section id="events" className={styles.divider}>
          <SectionHeading title={copy(locale, { en: 'Events', zh: '活動' })} locale={locale} />
          {upcomingSpotlights.length > 0 ? (
            <div className="my-8 grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
              {upcomingSpotlights.map((event) => (
                <EventSpotlightCard key={event.title.en} event={event} locale={locale} />
              ))}
            </div>
          ) : null}
          <div className="mt-6 grid items-start gap-10 lg:grid-cols-[1.5fr_1fr] lg:gap-16">
            <div data-testid="upcoming-events">
              <h3 className="mb-3 text-xl font-semibold">{copy(locale, { en: 'Upcoming events', zh: '即將舉行的活動' })}</h3>
              {upcomingEvents.length > 0 ? (
                <div className="divide-y divide-[#e7e1d8] border-t border-[#e7e1d8]">
                  {upcomingEvents.map((event) => (
                    <PublishedEventLink key={event.slug} event={event} locale={locale} />
                  ))}
                </div>
              ) : (
                <p className="text-[#615951]">
                  {copy(locale, submissionsPaused ? {
                    en: 'No upcoming events are listed yet.',
                    zh: '目前還沒有收錄即將舉行的活動。',
                  } : {
                    en: 'No upcoming events are listed yet. Know one? Submit it below.',
                    zh: '目前還沒有收錄即將舉行的活動。知道活動嗎？歡迎在下方提交。',
                  })}
                </p>
              )}
            </div>
            {pastEvents.length > 0 ? (
              <div data-testid="past-events">
                <h3 className="mb-3 text-xl font-semibold text-[#615951]">{copy(locale, { en: 'Past events', zh: '已結束的活動' })}</h3>
                <div className="divide-y divide-[#e7e1d8] border-t border-[#e7e1d8] text-[#615951]">
                  {pastEvents.map((event) => <PublishedEventLink key={event.slug} event={event} locale={locale} />)}
                </div>
              </div>
            ) : null}
          </div>
        </section>

        {!submissionsPaused && (
          <section className={styles.divider}>
            <div className="flex flex-wrap items-center justify-between gap-6">
              <h2 className={styles.heading}>
                {copy(locale, { en: 'Know a school, church, club, or event we should add?', zh: '知道該加入的學校、教會、球社或活動嗎？' })}
              </h2>
              <Link href={withLocale(locale, '/add-business')} className={styles.button}>
                {copy(locale, { en: 'Submit a resource', zh: '提交資源' })}
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
