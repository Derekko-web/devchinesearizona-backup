import { lunarNewYearEvents2027 } from '@/data/events';
import { eventStatus, liveEventLinks } from '@/lib/event-dates';
import { formatDate } from '@/lib/i18n';
import type { Event, Guide, GuideDetailSection, Locale, ResourceLink } from '@/lib/types';

const reviewed = '2026-12-25T23:59:00.000Z';

function dateRange(event: Event, locale: Locale) {
  const start = formatDate(event.startDate, locale);
  const end = event.endDate && formatDate(event.endDate, locale);
  return end && end !== start ? `${start} – ${end}` : start;
}

function resourcesFor(upcoming: Event[], now: Date) {
  const resources = new Map<string, ResourceLink>();
  const calendar = 'https://www.hko.gov.hk/en/gts/time/calendar/text/files/T2027e.txt';
  resources.set(calendar, {
    label: { en: '2027 lunar calendar', zh: '2027 年公農曆對照表' },
    url: calendar,
    source: 'Hong Kong Observatory',
  });

  for (const event of upcoming) {
    for (const link of liveEventLinks(event, now)) {
      // The awards ceremony and free festival share the same organizer calendar.
      const label = link.url === 'https://ccaarizona.org/'
        ? { en: 'CCAArizona event calendar', zh: 'CCAArizona 活動行事曆' }
        : link.label;
      resources.set(link.url, { ...link, label });
    }
    if (event.slug === 'tarwater-elementary-lunar-new-year-2027') {
      const url = 'https://www.chandleraz.gov/connection-and-impact/lunar-new-year-festival';
      resources.set(url, {
        label: { en: 'Tarwater date and location', zh: 'Tarwater 活動日期及地點' },
        source: 'City of Chandler',
        url,
      });
    }
  }
  return [...resources.values()];
}

// Rebuild dated sections at request time. An event that ends while the server
// stays up moves to the archive along with its community-calendar entry.
export function lunarNewYearGuideAt(now: Date): Guide {
  const upcoming = lunarNewYearEvents2027.filter((event) => eventStatus(event, now) === 'upcoming');
  const past = lunarNewYearEvents2027.filter((event) => eventStatus(event, now) === 'past');
  const archived = !upcoming.length;
  const sections: GuideDetailSection[] = [];
  if (!archived) {
    sections.push({
      title: { en: 'Confirmed for 2027', zh: '已確認的 2027 年活動' },
      bullets: upcoming.map((event) => event.excerpt),
    }, {
      title: { en: 'Date not announced yet', zh: '尚未公布日期' },
      intro: {
        en: 'As of December 25, 2026, the City of Phoenix calendar showed only 2026 listings for these celebrations. Check the city calendar before making plans.',
        zh: '截至 2026 年 12 月 25 日，Phoenix 市政府行事曆僅列出以下兩處的 2026 年活動。安排行程前請確認市政府公告。',
      },
      bullets: [
        { en: 'Deer Valley Community Center in north Phoenix', zh: '北鳳凰城 Deer Valley Community Center' },
        { en: 'Chinese Senior Center in Phoenix', zh: '鳳凰城華人老人中心 Chinese Senior Center' },
      ],
    });
  }
  if (past.length) {
    sections.push({
      title: { en: 'Past events', zh: '已結束的活動' },
      bullets: past.map((event) => ({
        en: `${dateRange(event, 'en')} · ${event.title.en} · ${event.venueName}`,
        zh: `${dateRange(event, 'zh')} · ${event.title.zh} · ${event.venueName}`,
      })),
    });
  }

  const resources = resourcesFor(upcoming, now);
  if (!archived) {
    resources.push({
      label: { en: 'Phoenix community center calendar', zh: 'Phoenix 市政府活動行事曆' },
      source: 'City of Phoenix',
      url: 'https://www.phoenix.gov/calendar.html',
    });
  }

  return {
    slug: 'lunar-new-year-2027-metro-phoenix',
    section: 'community',
    title: {
      en: archived ? 'Lunar New Year 2027 in Metro Phoenix (archive)' : 'Lunar New Year 2027 in Metro Phoenix',
      zh: archived ? '2027 大鳳凰城農曆新年活動存檔' : '2027 大鳳凰城農曆新年活動與日期',
    },
    excerpt: archived ? {
      en: 'The 2027 celebrations have ended. These dates are preserved for reference.',
      zh: '2027 年新春活動已結束，以下日期僅供查閱。',
    } : {
      en: 'Find festival hours, family activities, performances and admission details in Tempe, Chandler, Mesa, Glendale and Phoenix.',
      zh: '查詢 Tempe、Chandler、Mesa、Glendale 和 Phoenix 的新春市集、親子活動、表演時間與入場資訊。',
    },
    heroImage: '/community/events/phoenix-chinese-week.jpg',
    readTime: '4 min',
    publishedAt: '2026-11-27T23:00:00.000Z',
    updatedAt: reviewed,
    body: [{
      en: 'The Year of the Goat begins on Saturday, February 6, 2027. Lunar New Year’s Eve falls on February 5 and the Lantern Festival on February 20.',
      zh: '2027 年 2 月 6 日（星期六）是丁未羊年正月初一。除夕是 2 月 5 日，元宵節是 2 月 20 日。',
    }, {
      en: 'Dates and admission details were checked against organizer, city and venue listings on December 25, 2026. Times are local to Arizona.',
      zh: '日期與入場資訊於 2026 年 12 月 25 日依主辦單位、市政府和場館公告查核。所有時間均為亞利桑那當地時間。',
    }],
    quickChecklist: upcoming.map((event) => ({
      en: `${dateRange(event, 'en')} · ${event.title.en} · ${event.venueName}, ${event.city}`,
      zh: `${dateRange(event, 'zh')} · ${event.title.zh} · ${event.city} 的 ${event.venueName}`,
    })),
    detailSections: sections,
    practicalNotes: archived ? [] : [{
      en: 'Use the organizer’s ticket link for the date you plan to attend. Check the venue before leaving, especially for outdoor events.',
      zh: '請依出席日期選用主辦單位的購票連結。出發前請確認地點，戶外活動也請留意場地變更。',
    }],
    officialResources: resources,
    relatedBusinessSlugs: [],
    relatedEventSlugs: upcoming.map((event) => event.slug),
  };
}

// The data catalog retains the reviewed edition for consistency checks.
export const lunarNewYear2027Guide = lunarNewYearGuideAt(new Date(reviewed));
