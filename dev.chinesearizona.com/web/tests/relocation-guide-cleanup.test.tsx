import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { HousingListingsSection } from '@/components/HousingListingsSection';
import { getGuides } from '@/lib/content';
import { getStaticHousingRegionSnapshots } from '@/lib/housing';

vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode; [key: string]: unknown }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock('next/image', () => ({
  default: ({ alt, src, fill, priority, ...props }: { alt: string; src: string; fill?: boolean; priority?: boolean; [key: string]: unknown }) => {
    void fill;
    void priority;
    // eslint-disable-next-line @next/next/no-img-element
    return <img alt={alt} src={String(src)} {...props} />;
  },
}));

// The live site runs the static housing guide (no live listings feed).
const previousFlag = process.env.HOUSING_LIVE_LISTINGS_ENABLED;
beforeAll(() => {
  delete process.env.HOUSING_LIVE_LISTINGS_ENABLED;
});
afterAll(() => {
  if (previousFlag === undefined) {
    delete process.env.HOUSING_LIVE_LISTINGS_ENABLED;
  } else {
    process.env.HOUSING_LIVE_LISTINGS_ENABLED = previousFlag;
  }
});

function renderMapBox(locale: 'zh' | 'en') {
  return renderToStaticMarkup(<HousingListingsSection locale={locale} regions={getStaticHousingRegionSnapshots()} />);
}

describe('relocation map box (#624)', () => {
  it('shows readers no notes about how the page was built', () => {
    const zh = renderMapBox('zh');
    const en = renderMapBox('en');

    for (const text of ['公開模式', '靜態導覽', '靜態城市導覽', '房源入口', '不讓第三方', '公開版', '靜態示意圖']) {
      expect(zh, text).not.toContain(text);
    }
    for (const text of ['Public mode', 'Static guide', 'Static city orientation', 'Listing entry', 'third-party listing feeds']) {
      expect(en, text).not.toContain(text);
    }
    // The map's own reader label stays.
    expect(zh).toContain('選取區域：');
  });

  it('says on each city-search button that it opens Redfin, in a new tab', () => {
    const zh = renderMapBox('zh');
    const en = renderMapBox('en');

    expect(zh).not.toContain('打開完整城市搜尋');
    expect(en).not.toContain('full city search');
    expect(zh.split('在 Redfin 查看 Chandler 房源').length - 1).toBe(2);
    expect(en.split('See Chandler homes on Redfin').length - 1).toBe(2);
    expect(zh).toContain('（外部網站，另開新分頁）');

    const redfinLinks = [...zh.matchAll(/<a href="(https:\/\/www\.redfin\.com\/city\/3104\/AZ\/Chandler)"([^>]*)>/g)];
    expect(redfinLinks).toHaveLength(2);
    for (const [, , attributes] of redfinLinks) {
      expect(attributes).toContain('target="_blank"');
      expect(attributes).toContain('rel="noreferrer"');
    }
    expect(zh).toContain('目前的房源與價格，請到 Redfin 的城市頁面查看。');
  });
});

describe('relocation guide hub lists each guide once (#624)', () => {
  beforeAll(() => {
    // The expected catalog includes the seasonal guide while events are upcoming.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-25T12:00:00-07:00'));
  });
  afterAll(() => { vi.useRealTimers(); });

  it('shows the featured guide and every other guide once, with no second "all guides" list', async () => {
    const { RelocationGuidePageView } = await import('@/views/site-pages');
    const html = renderToStaticMarkup(await RelocationGuidePageView({ locale: 'zh' }));
    const start = html.indexOf('id="relocation-guides"');
    const guidesSection = html.slice(start, html.indexOf('</section>', start));
    const guides = getGuides();

    expect(guides.length).toBe(25);
    expect(guides.map(({ slug }) => slug)).toEqual(expect.arrayContaining([
      'group-meals-phoenix-catering-buffets',
      'driving-lessons-mandarin-cantonese-phoenix',
      'join-phoenix-chinese-community-activities',
    ]));
    expect(guides.some((guide) => guide.slug === 'local-essentials')).toBe(true);
    // The old second list's heading; the hero button 「瀏覽全部指南」 stays and leads to the one list.
    expect(html).not.toContain('>全部指南<');
    expect(html).toContain('href="#relocation-guides"');
    expect(html).not.toContain('查看更多指南');
    expect(html).not.toContain('id="all-relocation-guides"');
    expect(guidesSection).toContain(`${guides.length} 份指南`);
    for (const guide of guides) {
      const links = guidesSection.split(`href="/zh/relocation-guide/${guide.slug}"`).length - 1;
      expect(links, guide.slug).toBe(1);
    }
  });
});
