import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

let pathname = '/zh';

vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode; [key: string]: unknown }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock('next/navigation', () => ({ usePathname: () => pathname }));

vi.mock('@/components/NewsletterSignupForm', () => ({
  NewsletterSignupForm: () => <form data-testid="newsletter" />,
}));

describe('footer professional links (#561)', () => {
  it('use the heading of the page each one opens', async () => {
    const [{ default: Footer }, { getMetroCategoryHeading }, { getDirectoryCategories }, { siteProfiles }] = await Promise.all([
      import('@/components/Footer'),
      import('@/lib/metro-categories'),
      import('@/lib/directory'),
      import('@/lib/site-config'),
    ]);
    const categories = await getDirectoryCategories(siteProfiles.arizona);

    for (const locale of ['zh', 'en'] as const) {
      pathname = locale === 'zh' ? '/zh' : '/';
      // Every professional category, so each label is checked (the footer links only
      // categories with 3+ listings, #562).
      const html = renderToStaticMarkup(
        <Footer
          site={siteProfiles.arizona}
          linkedCategorySlugs={['real-estate', 'legal-finance', 'medical', 'education', 'home-services']}
        />
      );
      const links = [...html.matchAll(/href="(?:\/(?:zh|en))?\/business\/category\/([a-z-]+)"[^>]*>([^<]+)</g)];
      expect(links.length).toBeGreaterThan(0);

      for (const [, slug, label] of links) {
        const category = categories.find((item) => item.slug === slug);
        expect(category, slug).toBeDefined();
        const heading = getMetroCategoryHeading(category!, locale).replace(/&/g, '&amp;');
        expect(label.trim(), `${locale} ${slug}`).toBe(heading);
      }
    }
  });
});
