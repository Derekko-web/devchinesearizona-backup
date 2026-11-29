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

async function renderListing(locale: 'en' | 'zh', slug: string) {
  const { BusinessDetailPageView } = await import('@/views/site-pages');
  const rendered = await BusinessDetailPageView({ locale, slug });
  expect(rendered).toBeTruthy();
  return renderToStaticMarkup(rendered);
}

async function listingWithPhoneAndChineseName() {
  const { getDirectoryBusinesses } = await import('@/lib/directory');
  const businesses = await getDirectoryBusinesses({}, { limit: 1000 });
  const match = businesses.find((business) => business.phone && business.name.zh && business.name.zh !== business.name.en);
  expect(match).toBeDefined();
  return match!;
}

describe('listing page on phones (#555)', () => {
  it('puts Call / Directions / Website right under the name, before the picture panel', async () => {
    const business = await listingWithPhoneAndChineseName();
    const html = await renderListing('zh', business.slug);

    const heroActions = html.indexOf('data-testid="hero-contact-actions"');
    const firstCall = html.indexOf('data-contact-action="call"');
    expect(heroActions).toBeGreaterThan(-1);
    expect(firstCall).toBeGreaterThan(heroActions);
    expect(firstCall).toBeLessThan(html.indexOf('</h1>') + 2000);
    // Phones get the hero copy; desktop keeps the action row.
    expect(html).toMatch(/data-testid="hero-contact-actions" class="[^"]*lg:hidden/);
    expect(html).toMatch(/data-testid="row-contact-actions" class="hidden lg:contents"/);
  });

  it('shows the other-language name only when it differs from the name shown', async () => {
    const business = await listingWithPhoneAndChineseName();
    const zh = await renderListing('zh', business.slug);
    const h1 = zh.match(/<h1[^>]*>([^<]*)<\/h1>/)?.[1];
    const after = zh.slice(zh.indexOf('</h1>'), zh.indexOf('</h1>') + 300);

    expect(h1).toBe(business.name.zh);
    expect(after).not.toContain(`>${business.name.zh}</p>`);
    expect(after).toContain(business.name.en.replace(/&/g, '&amp;').replace(/'/g, '&#x27;'));
  });

  it('has no "Write a review" button, since there is no review form', async () => {
    const business = await listingWithPhoneAndChineseName();

    expect(await renderListing('en', business.slug)).not.toContain('Write a review');
    expect(await renderListing('zh', business.slug)).not.toContain('寫評價');
  });

  it('hides the empty picture panel on phones when there is no real photo', async () => {
    // Plaza import with only an AI illustration, so no real photo.
    const html = await renderListing('zh', 'wong-insurance-agency-mesa');
    expect(html).toMatch(/class="relative overflow-hidden bg-\[#d8c7b5\] lg:block lg:min-h-\[25rem\] hidden"/);
  });
});
