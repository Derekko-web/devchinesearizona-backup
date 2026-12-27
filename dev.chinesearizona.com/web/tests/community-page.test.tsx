import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: ReactNode;
    [key: string]: unknown;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

describe('CommunityPageView', () => {
  it('renders the redesigned community resource lanes', async () => {
    const { CommunityPageView } = await import('@/views/community-page');

    const html = renderToStaticMarkup(<CommunityPageView locale="en" />);

    expect(html).toContain('Find your people in Arizona.');
    expect(html).toContain('Chinese Schools');
    expect(html).toContain('Chinese Churches');
    expect(html).toContain('Ping Pong Clubs');
    expect(html).toContain('Events');
    expect(html).not.toContain('Festivals, tournaments, and recurring community dates');
    expect(html).not.toContain('The strongest community calendar mixes big annual festivals with smaller sport and culture events.');
    expect(html).toContain('/add-business');
  });

  it('does not serve Arizona community resources for placeholder city sites', async () => {
    const [{ siteProfiles }, { CommunityPageView }] = await Promise.all([
      import('@/lib/site-config'),
      import('@/views/community-page'),
    ]);

    const html = renderToStaticMarkup(<CommunityPageView locale="en" site={siteProfiles.austin} />);

    expect(html).toContain('ChineseAustin community content is not connected yet');
    expect(html).toContain('will not fall back to ChineseArizona community content');
    expect(html).not.toContain('Chinese Linguistic School of Phoenix');
    expect(html).not.toContain('Phoenix Wushu Nationals 2026');
  });
});

describe('community events (#554)', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  async function renderAt(isoDate: string, locale: 'en' | 'zh' = 'zh') {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(isoDate));
    const { CommunityPageView } = await import('@/views/community-page');
    return renderToStaticMarkup(<CommunityPageView locale={locale} />);
  }

  function section(html: string, testId: string): string {
    const start = html.indexOf(`data-testid="${testId}"`);
    if (start === -1) {
      return '';
    }
    const next = html.indexOf('data-testid="', start + 1);
    return html.slice(start, next === -1 ? undefined : next);
  }

  it('lists upcoming events first and past ones only under "Past events"', async () => {
    const html = await renderAt('2026-11-29T12:00:00-07:00');
    const upcoming = section(html, 'upcoming-events');
    const past = section(html, 'past-events');

    expect(upcoming).toContain('即將舉行的活動');
    expect(upcoming).toContain('CCAArizona 美術比賽頒獎典禮（2027）');
    expect(upcoming).toContain('Phoenix Food Fair 農曆新年版（2027）');
    expect(upcoming).toContain('Tarwater 小學 2027 農曆新年慶祝活動');
    expect(upcoming).toContain('CCAArizona 第 37 屆農曆新年文化節（2027）');
    expect(upcoming).toContain('CCAArizona 新春晚宴（2027）');
    expect(upcoming).not.toContain('2026');
    // Soonest first.
    expect(upcoming.indexOf('美術比賽頒獎典禮')).toBeLessThan(upcoming.indexOf('新春晚宴'));

    expect(past).toContain('已結束的活動');
    expect(past).toContain('2026 春節聯歡晚會');
    // Event cards whose dates have passed are not shown at all.
    expect(html).not.toContain('2026 鳳凰城武術全國賽');
  });

  it('links directly to the next event in each language and drops the link after the last event', async () => {
    for (const locale of ['en', 'zh'] as const) {
      const first = await renderAt('2026-12-27T10:00:00-07:00', locale);
      const intro = first.slice(0, first.indexOf('</section>'));
      const prefix = locale === 'zh' ? '/zh' : '';
      expect(intro).toContain(`href="${prefix}/community/events/ccaarizona-art-contest-award-ceremony-2027"`);
      for (const id of ['schools', 'churches', 'ping-pong', 'events']) {
        expect(first).toContain(`href="#${id}"`);
        expect(first).toContain(`id="${id}"`);
      }

      const after = await renderAt('2027-02-21T10:00:00-07:00', locale);
      expect(after.slice(0, after.indexOf('</section>'))).not.toContain('/community/events/');
    }
  });

  it('shows an event card until its last day is over', async () => {
    const before = await renderAt('2026-05-24T20:00:00-07:00', 'en');
    expect(before).toContain('Phoenix Wushu Nationals 2026');
    const after = await renderAt('2026-05-25T08:00:00-07:00', 'en');
    expect(after).not.toContain('Phoenix Wushu Nationals 2026');
  });

  it('keeps an event without an end time listed through its start day in Arizona', async () => {
    const { isPastEvent } = await import('@/lib/content');
    const event = { startDate: '2027-01-09T12:00:00-07:00' };

    expect(isPastEvent(event, new Date('2027-01-09T23:30:00-07:00'))).toBe(false);
    expect(isPastEvent(event, new Date('2027-01-10T00:00:00-07:00'))).toBe(true);
    expect(isPastEvent({ ...event, endDate: '2027-01-09T14:00:00-07:00' }, new Date('2027-01-09T15:00:00-07:00'))).toBe(true);
  });

  it('adds only the 2027 events the Lunar New Year guide records', async () => {
    const [{ getEventBySlug }, { lunarNewYear2027Guide }] = await Promise.all([
      import('@/lib/content'),
      import('@/data/guides/lunar-new-year-2027'),
    ]);
    const guideText = JSON.stringify(lunarNewYear2027Guide);

    const ceremony = getEventBySlug('ccaarizona-art-contest-award-ceremony-2027');
    expect(ceremony?.startDate).toBe('2027-01-09T12:00:00-07:00');
    expect(guideText).toContain(ceremony!.venueName);
    const banquet = getEventBySlug('ccaarizona-chinese-new-year-banquet-2027');
    expect([banquet?.startDate, banquet?.endDate]).toEqual(['2027-02-20T18:00:00-07:00', '2027-02-20T21:00:00-07:00']);
    expect(guideText).toContain(banquet!.venueName);
    for (const event of [ceremony!, banquet!]) {
      expect(lunarNewYear2027Guide.officialResources.map((resource) => resource.url)).toContain(event.ticketUrl);
    }
  });
});
