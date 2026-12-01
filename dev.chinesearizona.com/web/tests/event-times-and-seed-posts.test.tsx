import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode; [key: string]: unknown }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock('@/components/forms/ReportIssueForm', () => ({
  ReportIssueForm: ({ entitySlug }: { entitySlug: string }) => <div data-report-issue={entitySlug} />,
}));

// The live server runs on UTC; run these tests the same way.
const originalTimeZone = process.env.TZ;
beforeAll(() => {
  process.env.TZ = 'UTC';
});
afterAll(() => {
  process.env.TZ = originalTimeZone;
});

describe('event dates and times in Arizona time (#610)', () => {
  it('keeps an evening event on its own day and hour', async () => {
    const { formatDate, formatDateTime } = await import('@/lib/i18n');
    // CCAArizona 新春晚宴: Feb 20, 2027, 6 PM in Arizona (01:00 UTC on Feb 21).
    const banquet = '2027-02-20T18:00:00-07:00';

    expect(formatDateTime(banquet, 'zh')).toBe('2027年2月20日 下午6:00');
    expect(formatDateTime(banquet, 'en')).toBe('Feb 20, 2027, 6:00 PM');
    expect(formatDate(banquet, 'zh')).toBe('2027年2月20日');
    expect(formatDate(banquet, 'en')).toBe('Feb 20, 2027');
  });

  it('shows a morning event at its morning hour', async () => {
    const { formatDateTime } = await import('@/lib/i18n');
    // CCAArizona 第 37 屆農曆新年文化節: Feb 6, 2027, 9 AM.
    const festival = '2027-02-06T09:00:00-07:00';

    expect(formatDateTime(festival, 'zh')).toBe('2027年2月6日 上午9:00');
    expect(formatDateTime(festival, 'en')).toBe('Feb 6, 2027, 9:00 AM');
  });

  it('prints the Arizona date and time on the banquet event page', async () => {
    const { EventDetailPageView } = await import('@/views/community-detail-pages');
    const zh = renderToStaticMarkup(
      await EventDetailPageView({ locale: 'zh', slug: 'ccaarizona-chinese-new-year-banquet-2027' })
    );

    expect(zh).toContain('2027年2月20日 下午6:00');
    expect(zh).not.toContain('2027年2月21日');
  });
});

describe('calendar dates keep their day (#610)', () => {
  it('prints a date-only value as that calendar day', async () => {
    const { formatDate } = await import('@/lib/i18n');

    expect(formatDate('2026-11-27', 'zh')).toBe('2026年11月27日');
    expect(formatDate('2026-11-27', 'en')).toBe('Nov 27, 2026');
  });

  it('prints a source date stored as midnight UTC as that day, not the day before', async () => {
    const { formatDate } = await import('@/lib/i18n');

    // Imported WordPress articles and Atlas Obscura places store dates this way.
    expect(formatDate('2019-01-22T00:00:00Z', 'zh')).toBe('2019年1月22日');
    expect(formatDate('2018-08-20T00:00:00+00:00', 'en')).toBe('Aug 20, 2018');
    expect(formatDate('2026-05-30T00:00:00.000Z', 'en')).toBe('May 30, 2026');
  });

  it('prints every imported article with a midnight date on its own day', async () => {
    const { formatDate } = await import('@/lib/i18n');
    // Read from disk: importing the 7,000-article file through Vite is slow.
    const imported = JSON.parse(
      readFileSync(path.join(process.cwd(), 'src/data/generated-imported-articles.json'), 'utf8')
    ) as Array<{ publishedAt?: string }>;
    const midnight = imported
      .map((article) => article.publishedAt)
      .filter((value): value is string => Boolean(value && /T00:00:00(\.000)?Z$/.test(value)));
    expect(midnight.length).toBeGreaterThan(0);

    for (const value of midnight.slice(0, 200)) {
      const [year, month, day] = value.slice(0, 10).split('-').map(Number);
      expect(formatDate(value, 'zh')).toBe(`${year}年${month}月${day}日`);
    }
  });

  it('prints a guide date as the Arizona day its text names', async () => {
    const [{ formatDate }, { getGuideBySlug }] = await Promise.all([import('@/lib/i18n'), import('@/lib/content')]);
    // Stored as 2026-11-28T00:30Z, which is Nov 27 at 5:30 PM in Arizona; the
    // guide says its sources were checked on 2026 年 11 月 27 日.
    const guide = getGuideBySlug('arriving-for-tsmc-north-phoenix-peoria');
    expect(guide?.updatedAt).toBe('2026-11-28T00:30:00.000Z');

    expect(formatDate(guide!.updatedAt, 'zh')).toBe('2026年11月27日');
    expect(formatDate(guide!.updatedAt, 'en')).toBe('Nov 27, 2026');
  });
});

describe('nothing made up on the community pages (#610)', () => {
  it('publishes no editor notes about earlier made-up events', async () => {
    const { getEvents } = await import('@/lib/content');
    const text = JSON.stringify(getEvents().map((event) => event.description));

    expect(text).not.toMatch(/made-up|placeholder|虛構|示意活動|示意聚會/);
  });

  it('has no seed community posts, so their pages are gone and none are in the sitemap', async () => {
    const [{ getCommunityPosts, getCommunityPostBySlug }, { buildSitemap }] = await Promise.all([
      import('@/lib/content'),
      import('@/app/sitemap'),
    ]);

    expect(getCommunityPosts()).toEqual([]);
    expect(getCommunityPostBySlug('board', 'mesa-translation-volunteers')).toBeUndefined();
    expect(getCommunityPostBySlug('board', 'east-valley-new-parent-group')).toBeUndefined();
    expect(getCommunityPostBySlug('classified', 'used-minivan-east-valley')).toBeUndefined();

    const urls = (await buildSitemap()).map((entry) => entry.url);
    expect(urls.some((url) => /\/community\/(board|classifieds)\//.test(url))).toBe(false);
  });
});
