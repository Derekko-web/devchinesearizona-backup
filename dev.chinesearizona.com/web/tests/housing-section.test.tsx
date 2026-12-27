import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import { HousingListingsSection } from '@/components/HousingListingsSection';
import { getStaticHousingRegionSnapshots } from '@/lib/housing';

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

describe('HousingListingsSection', () => {
  it('renders the Greater Phoenix map and removes the old route-placeholder copy', () => {
    const html = renderToStaticMarkup(
      <HousingListingsSection locale="en" regions={getStaticHousingRegionSnapshots()} />
    );

    expect(html).toContain('Greater Phoenix map');
    expect(html).toContain('Schematic Greater Phoenix map with Chandler selected');
    expect(html).toContain('Phoenix');
    expect(html).toContain('Chandler');
    expect(html).toContain('I-10');
    expect(html).toContain('US 60');
    expect(html).toContain('Compare the area first, then look at homes');
    expect(html).not.toContain('local center');
    expect(html).not.toContain('airport / work');
    expect(html).not.toContain('check by actual drive time');
  });

  it('makes every city directly selectable and keeps the road curves unfilled', () => {
    const regions = getStaticHousingRegionSnapshots();
    for (const locale of ['en', 'zh'] as const) {
      const html = renderToStaticMarkup(<HousingListingsSection locale={locale} regions={regions} />);
      expect(html.match(/<select\b/g)).toHaveLength(2);
      expect(html).toContain('aria-live="polite"');
      for (const region of regions) {
        expect(html).toContain(`<option value="${region.id}"`);
      }
      expect(html).toContain('<g fill="none" stroke-linecap="round">');
    }
  });

  it('renders the relocation page with the static housing fallback by default', async () => {
    const previousFlag = process.env.HOUSING_LIVE_LISTINGS_ENABLED;
    delete process.env.HOUSING_LIVE_LISTINGS_ENABLED;

    try {
      const { RelocationGuidePageView } = await import('@/views/site-pages');
      const html = renderToStaticMarkup(await RelocationGuidePageView({ locale: 'en' }));

      expect(html).toContain('Relocation and Newcomer');
      expect(html).toContain('Greater Phoenix map');
      expect(html).toContain('Compare the area first, then look at homes');
      expect(html).toContain('See Chandler homes on Redfin');
      expect(html).not.toContain('Live housing listings are temporarily unavailable');
      expect(html).not.toContain('local center');
      expect(html).not.toContain('airport / work');
      expect(html).not.toContain('check by actual drive time');
    } finally {
      if (previousFlag === undefined) {
        delete process.env.HOUSING_LIVE_LISTINGS_ENABLED;
      } else {
        process.env.HOUSING_LIVE_LISTINGS_ENABLED = previousFlag;
      }
    }
  });
});
