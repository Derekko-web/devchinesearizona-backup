import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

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

// Fixture listings: English is the only recorded language, and English with Mandarin and Taiwanese.
const ENGLISH_ONLY_SLUG = 'red-dragon-chinese-food-chandler';
const CHINESE_SLUG = 'tasty-pot-mesa';

function knowsLanguage(html: string): unknown {
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(
    (match) => JSON.parse(match[1]) as Record<string, unknown>
  );
  return blocks.find((block) => block['@type'] !== 'BreadcrumbList')?.knowsLanguage;
}

describe('listingLanguagesToShow (#594)', () => {
  it('shows nothing when English is the only recorded language, or nothing is recorded', async () => {
    const { listingLanguagesToShow } = await import('@/lib/listing-trust');

    expect(listingLanguagesToShow(['English'])).toEqual([]);
    expect(listingLanguagesToShow([' english '])).toEqual([]);
    expect(listingLanguagesToShow(['English', 'English'])).toEqual([]);
    expect(listingLanguagesToShow([])).toEqual([]);
  });

  it('shows any other set as stored, Chinese languages included', async () => {
    const { listingLanguagesToShow } = await import('@/lib/listing-trust');

    expect(listingLanguagesToShow(['English', 'Mandarin'])).toEqual(['English', 'Mandarin']);
    expect(listingLanguagesToShow(['Cantonese'])).toEqual(['Cantonese']);
    expect(listingLanguagesToShow(['English', 'Chinese'])).toEqual(['English', 'Chinese']);
    expect(listingLanguagesToShow(['English', 'Traditional Chinese'])).toEqual(['English', 'Traditional Chinese']);
    expect(listingLanguagesToShow(['English', 'Spanish'])).toEqual(['English', 'Spanish']);
  });
});

describe('listing page language line (#594)', () => {
  it('shows no language chip, row or box when English is all we recorded', async () => {
    const [{ BusinessDetailPageView }, { getDirectoryBusinessBySlug }] = await Promise.all([
      import('@/views/site-pages'),
      import('@/lib/directory'),
    ]);
    const business = await getDirectoryBusinessBySlug(ENGLISH_ONLY_SLUG);
    expect(business?.languages).toEqual(['English']);

    const en = renderToStaticMarkup(await BusinessDetailPageView({ locale: 'en', slug: ENGLISH_ONLY_SLUG }));
    expect(en).not.toMatch(/>English</);
    expect(en).not.toContain('Languages: ');
    expect(en).not.toContain('Bilingual support');

    const zh = renderToStaticMarkup(await BusinessDetailPageView({ locale: 'zh', slug: ENGLISH_ONLY_SLUG }));
    expect(zh).not.toMatch(/>英文</);
    expect(zh).not.toContain('語言：');
    expect(zh).not.toContain('雙語服務');
  });

  it('keeps English in structured data, since it is on record', async () => {
    const { BusinessDetailPageView } = await import('@/views/site-pages');
    const html = renderToStaticMarkup(await BusinessDetailPageView({ locale: 'zh', slug: ENGLISH_ONLY_SLUG }));

    expect(knowsLanguage(html)).toEqual(['English']);
  });

  it('shows a recorded Chinese language exactly as before', async () => {
    const { BusinessDetailPageView } = await import('@/views/site-pages');

    const en = renderToStaticMarkup(await BusinessDetailPageView({ locale: 'en', slug: CHINESE_SLUG }));
    expect(en).toContain('Bilingual support');
    // One short line since #598, instead of a box.
    expect(en).toContain('Languages: ');
    expect(en).toContain('English · Mandarin · Taiwanese');
    expect(knowsLanguage(en)).toEqual(['English', 'Mandarin', 'Taiwanese']);

    const zh = renderToStaticMarkup(await BusinessDetailPageView({ locale: 'zh', slug: CHINESE_SLUG }));
    expect(zh).toContain('雙語服務');
    expect(zh).toContain('語言：');
    expect(zh).toContain('英文 · 國語 · 台語');
  });
});
