import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { lunarNewYearEvents2027 } from '@/data/events';
import {
  getEventBySlug,
  getGuideBySlug,
  getGuides,
  getRelatedEvents,
  getUpcomingEvents,
} from '@/lib/content';
import { eventStatus, liveEventLinks } from '@/lib/event-dates';
import { eventMetadata } from '@/lib/page-metadata/community';
import { EventDetailPageView } from '@/views/community-detail-pages';

const guideSlug = 'lunar-new-year-2027-metro-phoenix';
const now = new Date('2026-12-25T15:00:00-07:00');
const slugs = lunarNewYearEvents2027.map((event) => event.slug);

afterEach(() => { vi.useRealTimers(); });

describe('Lunar New Year organizer review (#497)', () => {
  it('keeps the nine confirmed dates, linked venues and corrected admission details together', () => {
    const guide = getGuideBySlug(guideSlug, now)!;
    expect(guide.updatedAt).toMatch(/^2026-12-25/);
    expect(guide.quickChecklist).toHaveLength(9);
    expect(guide.relatedEventSlugs).toEqual(slugs);
    expect(getUpcomingEvents(now).map((event) => event.slug)).toEqual(slugs);
    const confirmed = JSON.stringify(guide.detailSections?.[0]);
    expect(confirmed).toContain('free admission');
    expect(confirmed).toContain('免費入場');
    expect(confirmed).toContain('Mesa Arts Center');
    expect(confirmed).toContain('Green Apple Art Academy');
    expect(confirmed).toContain('Foothills Library');
    expect(confirmed).toContain('Mesa Community College');
    expect(confirmed).not.toMatch(/Deer Valley|Chinese Senior Center|sale in December/);
    expect(JSON.stringify(guide.detailSections?.[1])).toContain('Deer Valley');
    for (const event of lunarNewYearEvents2027) {
      expect(guide.officialResources.map((resource) => resource.url)).toContain(event.ticketUrl);
      expect(event.ticketUrl).not.toMatch(/2025|phoenixchineseweek/);
    }
    expect(getEventBySlug('arizona-art-academy-chinese-new-year-show-2027')?.city).toBe('Mesa');
    expect(getEventBySlug('rhythm-of-china-green-apple-gala-2027')?.city).toBe('Chandler');
  });

  it('drops a finished session, and drops advance-only links once reservations close', () => {
    const fair = getEventBySlug('phoenix-food-fair-lunar-new-year-2027')!;
    const between = new Date('2027-01-23T20:00:00-07:00');
    expect(liveEventLinks(fair, now)).toHaveLength(2);
    expect(liveEventLinks(fair, between).map((link) => link.url)).toEqual([expect.stringContaining('2027-01-24-15')]);
    expect(getGuideBySlug(guideSlug, between)!.officialResources.some((link) => link.url.includes('2027-01-23-15'))).toBe(false);
    const banquet = getEventBySlug('ccaarizona-chinese-new-year-banquet-2027')!;
    const afterDeadline = new Date('2027-02-18T00:00:00-07:00');
    expect(liveEventLinks(banquet, afterDeadline)).toHaveLength(0);
    expect(getUpcomingEvents(afterDeadline)).toEqual([banquet]);
    expect(getGuideBySlug(guideSlug, afterDeadline)?.quickChecklist).toHaveLength(1);
    expect(getGuideBySlug(guideSlug, afterDeadline)?.officialResources.some((link) => link.url === banquet.ticketUrl)).toBe(false);
  });

  it('keeps archives reachable after the final closing time with no scheduled schema or ticket promotion', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2027-02-20T21:00:00-07:00'));
    expect(getRelatedEvents(slugs)).toEqual([]);
    expect(getGuideBySlug(guideSlug)?.quickChecklist).toEqual([]);
    expect(getGuideBySlug(guideSlug)?.title.en).toContain('archive');
    expect(getGuides().map((guide) => guide.slug)).not.toContain(guideSlug);
    const banquet = getEventBySlug('ccaarizona-chinese-new-year-banquet-2027')!;
    expect(eventMetadata('en', banquet.slug)?.robots).toMatchObject({ index: false });
    const html = renderToStaticMarkup(await EventDetailPageView({ slug: banquet.slug, locale: 'zh' }));
    expect(html).toContain('此活動已結束');
    expect(html).not.toContain('EventScheduled');
    expect(html).not.toContain(banquet.ticketUrl);
  });

  it('keeps malformed dates and missing dates out of promotion', () => {
    for (const record of [
      { startDate: '' },
      { startDate: 'to be announced', endDate: '2027-01-29T16:00:00-07:00' },
      { startDate: '2027-02-30T16:00:00-07:00' },
      { startDate: '2027-02-20T16:00:00-07:00', endDate: '2027-02-19T17:00:00-07:00' },
      { startDate: '2027-02-20T16:00:00-07:00', endDate: 'pending' },
    ]) {
      expect(eventStatus(record, now)).toBe('undated');
      expect(liveEventLinks({ ...lunarNewYearEvents2027[0]!, ...record }, now)).toEqual([]);
    }
  });
});
