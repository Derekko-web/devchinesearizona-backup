import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import type { Business } from '@/lib/types';

vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode; [key: string]: unknown }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

function listing(overrides: Partial<Business> = {}): Business {
  return {
    id: 'lotus-kitchen',
    slug: 'lotus-kitchen',
    name: { en: 'Lotus Kitchen', zh: '蓮花小館' },
    categorySlug: 'dining',
    city: 'Chandler',
    region: 'East Valley',
    address: '100 Main St',
    phone: '(480) 555-0100',
    website: 'https://lotus.example',
    gallery: [],
    shortDescription: { en: 'Noodles and dumplings.', zh: '麵食與水餃。' },
    description: { en: 'Noodles and dumplings.', zh: '麵食與水餃。' },
    services: [],
    languages: ['English', 'Mandarin'],
    searchAliases: [],
    verified: true,
    bilingual: true,
    newcomerFriendly: false,
    sponsored: false,
    featured: false,
    rating: 0,
    reviewCount: 0,
    lastUpdated: '2026-11-01T00:00:00.000Z',
    status: 'live',
    verificationState: 'editor_verified',
    hours: [{ label: 'Monday - Friday', value: '11:00 - 21:00' }],
    ...overrides,
  };
}

async function card(business: Business, locale: 'en' | 'zh' = 'en', props: Record<string, unknown> = {}) {
  const { BusinessCard } = await import('@/components/BusinessCard');
  return renderToStaticMarkup(<BusinessCard business={business} locale={locale} {...props} />);
}

describe('business cards (#603)', () => {
  it('shows no AI illustration or stock picture; a category icon sits beside the name instead', async () => {
    const html = await card(listing({ heroImage: '/directory-ai-replacements/lotus-kitchen.webp' }));
    expect(html).not.toContain('<img');
    expect(html).not.toContain('directory-ai-replacements');
    expect(html).toContain('data-testid="business-card-icon"');
    expect(html).not.toContain('示意圖');

    const city = await card(listing({ heroImage: '/city-site-images/lotus-kitchen.webp' }));
    expect(city).not.toContain('<img');
  });

  it("keeps the business's own photo as a small square", async () => {
    const html = await card(listing({ heroImage: 'https://example.supabase.co/storage/v1/object/public/lotus.jpg' }));
    expect(html).toContain('src="https://example.supabase.co/storage/v1/object/public/lotus.jpg"');
    expect(html).not.toContain('data-testid="business-card-icon"');
  });

  it('shows no photo when the caller found only a stock picture (null override)', async () => {
    const html = await card(listing({ heroImage: 'https://example.com/real.jpg' }), 'en', { imageUrlOverride: null });
    expect(html).not.toContain('<img');
  });

  it('leads with the Chinese name on Chinese pages and the English name on English pages', async () => {
    const zh = await card(listing(), 'zh');
    expect(zh.indexOf('蓮花小館')).toBeLessThan(zh.indexOf('Lotus Kitchen'));
    expect(zh).toContain('餐廳美食 · 錢德勒');

    const en = await card(listing(), 'en', { cityLabel: 'Chandler' });
    expect(en.indexOf('Lotus Kitchen')).toBeLessThan(en.indexOf('蓮花小館'));

    // One line when there is no separate Chinese name.
    const same = await card(listing({ name: { en: 'Hedy Li', zh: 'Hedy Li' } }), 'zh');
    expect(same.match(/Hedy Li/g)).toHaveLength(1);
  });

  it.each(['en', 'zh'] as const)('prints a combined Arizona name once per language in %s', async (locale) => {
    const html = await card(listing({ name: { en: 'Lotus Kitchen', zh: 'Lotus Kitchen / 蓮花小館' } }), locale);
    expect(html.match(/Lotus Kitchen/g)).toHaveLength(1);
    expect(html.match(/蓮花小館/g)).toHaveLength(1);
    expect(html.indexOf('Lotus Kitchen') < html.indexOf('蓮花小館')).toBe(locale === 'en');
  });

  it('opens the listing from the whole card, offers Call / Directions / Website, and drops the footer row', async () => {
    const html = await card(listing());
    expect(html).toContain('href="/business/lotus-kitchen"');
    expect(html).toContain('data-contact-business="lotus-kitchen"');
    expect(html).toContain('data-directory-event="directory_click"');
    for (const action of ['call', 'directions', 'website']) {
      expect(html.split('data-contact-action="' + action + '"')).toHaveLength(2);
    }
    expect(html).toContain('after:absolute after:inset-0');
    expect(html).toContain('href="tel:+14805550100"');
    expect(html).toContain('>Directions<');
    expect(html).toContain('href="https://lotus.example"');
    for (const gone of ['View full profile', 'Last updated', 'Report issue', 'Claim this listing']) {
      expect(html).not.toContain(gone);
    }
    // Hours are left out of the compact card.
    expect(html).not.toContain('11:00 - 21:00');
  });

  it.each(['en', 'zh'] as const)('keeps calls and sites but omits area-only directions in %s', async (locale) => {
    const item = listing({ address: undefined, serviceAreaText: 'East Valley', coordinates: { lat: 33, lng: -111 } });
    const html = await card(item, locale, { stateLabel: 'AZ' });
    expect(html).not.toContain('data-contact-action="directions"');
    expect(html).not.toContain('google.com/maps');
    expect(html).toContain('data-contact-action="call"');
    expect(html).toContain('data-contact-action="website"');
    const partner = await card(item, locale, { stateLabel: 'TX' });
    expect(partner).toContain('destination=33%2C-111');
  });

  it('drops the "Listed from public sources" badge but keeps the owner-verified one', async () => {
    const imported = await card(listing());
    expect(imported).not.toContain('Listed from public sources');
    expect(await card(listing(), 'zh')).not.toContain('資料來自公開來源');

    const claimed = await card(listing({ ownerProfileSlug: 'grace-lin' }), 'zh');
    expect(claimed).toContain('認證商家');
  });

  it('leaves out the badge row when a card has no badge', async () => {
    const plain = await card(listing({ languages: ['English'] }));
    // Only the actions row is left; no empty badge row adds a gap.
    expect(plain.match(/class="flex flex-wrap gap-2"/g)).toHaveLength(1);
    expect(await card(listing({ languages: ['English'], sponsored: true }))).toMatch(
      /(class="flex flex-wrap gap-2"[\s\S]*){2}/
    );
  });

  it('keeps the Sponsored label on paid cards', async () => {
    expect(await card(listing({ sponsored: true }))).toContain('Sponsored');
    expect(await card(listing({ sponsored: true }), 'zh')).toContain('贊助');
  });

  it('shows no Bilingual badge when English is the only language on record (#594)', async () => {
    expect(await card(listing({ languages: ['English'] }))).not.toContain('Bilingual');
    expect(await card(listing({ languages: ['English', 'Mandarin'] }))).toContain('Bilingual');
  });
});

describe('home page cards and facts (#603)', () => {
  it('shows no illustration or letter tile in Featured businesses', async () => {
    const { HomePageView } = await import('@/views/home-page');
    const html = renderToStaticMarkup(await HomePageView({ locale: 'zh' }));
    const featured = html.slice(html.indexOf('精選商家'), html.indexOf('按社區探索'));

    expect(featured).not.toContain('directory-ai-replacements');
    expect(featured).not.toContain('示意圖');
    expect(featured).not.toMatch(/text-3xl font-semibold text-\[#9a826f\]/);
  });

  it('breaks the Chinese facts only between words', async () => {
    const { HomePageView } = await import('@/views/home-page');
    const html = renderToStaticMarkup(await HomePageView({ locale: 'zh' }));

    expect(html).toContain('業主可<wbr/>免費<wbr/>認領');
    expect(html).toContain('每頁<wbr/>都能<wbr/>切換<wbr/>中英文');
    // 初來亞利桑那？ fits one line; the 10ch limit that split it is English-only.
    expect(html).not.toMatch(/max-w-\[10ch\][^>]*>初來亞利桑那/);
    expect(html).toContain('初來亞利桑那？');
  });
});
