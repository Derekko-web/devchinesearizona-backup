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

// Fixtures: a plaza import with no description, phone, website or hours, and a
// listing with a description, phone and hours.
const THIN_SLUG = '85-degrees-chandler';
const FULL_SLUG = 'yes-cafe-chandler';

async function renderListing(locale: 'en' | 'zh', slug: string) {
  const { BusinessDetailPageView } = await import('@/views/site-pages');
  const rendered = await BusinessDetailPageView({ locale, slug });
  expect(rendered).toBeTruthy();
  return renderToStaticMarkup(rendered);
}

function count(html: string, text: string): number {
  return html.split(text).length - 1;
}

// Blocks that only repeat the top of the page or say "nothing here".
function expectNoRepeatedOrEmptyBlocks(html: string) {
  expect(html).not.toContain('還沒有站內評論');
  expect(html).not.toContain('No local reviews yet');
  expect(html).not.toContain('id="reviews"');
  expect(html).not.toMatch(/>(城市|分類|City|Category)<\/p>/);
  expect(html).not.toMatch(/>(語言|Languages)<\/p>/);
  expect(html).not.toContain('社區資料修正');
  expect(html).not.toContain('Community corrections');
  expect(html).not.toMatch(/>(收藏|分享|Save|Share)</);
}

describe('listing page clean-up (#598)', () => {
  it('leads a thin listing with the address, map and directions, then one short line', async () => {
    const { getDirectoryBusinessBySlug, hasGeneratedDirectoryCopy } = await import('@/lib/directory');
    const business = await getDirectoryBusinessBySlug(THIN_SLUG);
    expect(business && hasGeneratedDirectoryCopy(business)).toBe(true);
    expect(business?.phone).toBeFalsy();
    expect(business?.hours).toEqual([]);

    const zh = await renderListing('zh', THIN_SLUG);
    const location = zh.indexOf('data-testid="listing-location"');
    const note = zh.indexOf('data-testid="details-not-in-yet"');
    expect(location).toBeGreaterThan(zh.indexOf('</h1>'));
    expect(note).toBeGreaterThan(location);
    expect(count(zh, 'data-testid="listing-location"')).toBe(1);
    expect(zh.slice(location, note)).toContain('查看路線');
    expect(zh).toContain('電話、營業時間和介紹尚未收錄。');
    // No "About" heading with nothing under it, and no Directions button twice in a row.
    expect(zh).not.toContain('關於 85 Degrees');
    expect(zh).not.toContain('我們還沒有這家商家的詳細資料');
    expect(zh).not.toContain('data-testid="hero-contact-actions"');
    expectNoRepeatedOrEmptyBlocks(zh);

    const en = await renderListing('en', THIN_SLUG);
    expect(en).toContain('The phone number, hours and description are not in yet.');
    expectNoRepeatedOrEmptyBlocks(en);
  });

  it('puts one slim claim strip under the top block, and keeps a small report row', async () => {
    const zh = await renderListing('zh', THIN_SLUG);
    const strip = zh.indexOf('data-testid="claim-listing-prompt"');
    const noteStart = zh.indexOf('data-testid="details-not-in-yet"');
    const note = zh.slice(noteStart, zh.indexOf('</p>', noteStart));
    const row = zh.slice(zh.indexOf('data-testid="report-row"'));

    // Under the name, above the map, and the only claim link on the page.
    expect(strip).toBeGreaterThan(zh.indexOf('</h1>'));
    expect(strip).toBeLessThan(zh.indexOf('data-testid="listing-location"'));
    expect(count(zh, '/zh/add-business?businessSlug=85-degrees-chandler')).toBe(1);
    expect(zh.slice(strip, strip + 1500)).toContain('這是你的商家嗎？');
    expect(zh.slice(strip, strip + 1500)).toContain('免費認領此商家');
    // The "not in yet" line is plain text now.
    expect(note).not.toContain('<a ');
    expect(note).not.toContain('免費認領');
    // The bottom row: report a problem and the Advertise link (#409), no claim.
    expect(zh).toMatch(/<summary[^>]*>.*回報問題<\/summary>/);
    expect(zh).toContain('data-report-issue="85-degrees-chandler"');
    expect(row).toContain('推廣這家商家');
    expect(row).not.toContain('免費認領');

    const en = await renderListing('en', THIN_SLUG);
    const enStrip = en.slice(en.indexOf('data-testid="claim-listing-prompt"'));
    expect(enStrip.slice(0, 1500)).toContain('Is this your business?');
    expect(enStrip.slice(0, 1500)).toContain('Claim this listing free');
  });

  it('keeps a full listing’s contact actions, hours and description, without the repeated blocks', async () => {
    const { getDirectoryBusinessBySlug } = await import('@/lib/directory');
    const business = await getDirectoryBusinessBySlug(FULL_SLUG);
    expect(business?.phone).toBeTruthy();
    expect(business?.hours.length).toBeGreaterThan(0);

    const zh = await renderListing('zh', FULL_SLUG);
    expect(zh).toContain('data-testid="hero-contact-actions"');
    expect(zh).toContain('data-contact-action="call"');
    expect(zh).toContain('營業時間');
    expect(zh).toContain(`關於 ${business!.name.zh ?? business!.name.en}`);
    expect(zh).not.toContain('data-testid="details-not-in-yet"');
    // The location card stays beside the description, not ahead of it.
    expect(zh.indexOf('data-testid="listing-location"')).toBeGreaterThan(zh.indexOf('id="overview"'));
    // Languages as one short line, since Taiwanese is on record.
    expect(zh).toContain('語言：');
    expect(zh).toContain('英文 · 台語');
    expectNoRepeatedOrEmptyBlocks(zh);

    // The claim strip sits under the name and contact actions, before About, once.
    const strip = zh.indexOf('data-testid="claim-listing-prompt"');
    expect(strip).toBeGreaterThan(zh.indexOf('data-testid="hero-contact-actions"'));
    expect(strip).toBeLessThan(zh.indexOf('id="overview"'));
    expect(count(zh, '/zh/add-business?businessSlug=yes-cafe-chandler')).toBe(1);
    expect(zh.slice(zh.indexOf('data-testid="report-row"'))).not.toContain('免費認領');
  });

  it('shows no claim strip once an owner has claimed the listing', async () => {
    const directory = await import('@/lib/directory');
    const business = await directory.getDirectoryBusinessBySlug(FULL_SLUG);
    const spy = vi
      .spyOn(directory, 'getDirectoryBusinessBySlug')
      .mockResolvedValue({ ...business!, ownerProfileSlug: 'grace-lin' });

    try {
      const zh = await renderListing('zh', FULL_SLUG);
      expect(zh).not.toContain('claim-listing-prompt');
      expect(zh).not.toContain('免費認領');
    } finally {
      spy.mockRestore();
    }
  });

  it('shows no tab bar when the page has only one section', async () => {
    const zh = await renderListing('zh', THIN_SLUG);
    expect(zh).not.toContain('href="#overview"');
  });
});

describe('listing corrections (#684)', () => {
  it('offers a private report without signing in on thin and full Arizona listings', async () => {
    const english = await renderListing('en', FULL_SLUG);
    expect(english).toContain('Report a change');
    expect(english).toContain('No sign-in needed');
    expect(english).toContain('Permanently closed');
    expect(english).toContain('Send for review');
    const chinese = await renderListing('zh', THIN_SLUG);
    expect(chinese).toContain('回報資料異動');
    expect(chinese).toContain('不需登入');
    expect(chinese).toContain('永久停業');
    expect(chinese).toContain('送交審核');
  });
});
