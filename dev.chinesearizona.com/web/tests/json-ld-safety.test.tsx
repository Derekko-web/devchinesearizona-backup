import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import type { Business } from '@/lib/types';

// Owner-editable text that tries to close the JSON-LD script tag (issue #580).
const HOSTILE = '</script><script>window.x=1</script>';
const HOSTILE_SLUG = 'tasty-pot-mesa';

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

vi.mock('@/lib/directory', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/directory')>();
  return {
    ...actual,
    getDirectoryBusinessBySlug: async (slug: string, options?: Parameters<typeof actual.getDirectoryBusinessBySlug>[1]) => {
      const business = await actual.getDirectoryBusinessBySlug(slug, options);
      if (!business || slug !== HOSTILE_SLUG) {
        return business;
      }

      return {
        ...business,
        name: { en: `${business.name.en} ${HOSTILE}`, zh: business.name.zh },
        description: { en: HOSTILE, zh: HOSTILE },
        shortDescription: { en: HOSTILE, zh: HOSTILE },
      } satisfies Business;
    },
  };
});

function jsonLdBlocks(html: string): string[] {
  return [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((match) => match[1]);
}

describe('JSON-LD output is safe for text we do not control (#580)', () => {
  it('escapes <, >, &, U+2028 and U+2029 and still round-trips to the same data', async () => {
    const { serializeJsonLd } = await import('@/lib/schema');
    const data = {
      name: `R&G Lounge ${HOSTILE} <!-- -->`,
      text: 'line\u2028separator\u2029paragraph',
      nested: [{ url: 'https://example.com/?a=1&b=2' }],
    };

    const serialized = serializeJsonLd(data);
    expect(serialized).not.toMatch(/[<>&\u2028\u2029]/);
    expect(JSON.parse(serialized)).toEqual(data);
  });

  it('renders one LocalBusiness JSON-LD block that parses, with no raw </script> from the data', async () => {
    const { BusinessDetailPageView } = await import('@/views/site-pages');
    const html = renderToStaticMarkup(await BusinessDetailPageView({ locale: 'en', slug: HOSTILE_SLUG }));

    expect(html).not.toContain('<script>window.x=1</script>');
    const blocks = jsonLdBlocks(html);
    expect(blocks.length).toBeGreaterThan(0);

    const parsed = blocks.map((block) => JSON.parse(block) as Record<string, unknown>);
    const localBusiness = parsed.filter((item) => item.name && String(item.name).includes(HOSTILE));
    expect(localBusiness).toHaveLength(1);
    expect(localBusiness[0]?.description).toBe(HOSTILE);
    for (const block of blocks) {
      expect(block).not.toContain('</script');
    }
  });

  it('leaves a normal listing’s structured data unchanged in meaning', async () => {
    const [{ BusinessDetailPageView }, { getDirectoryBusinessBySlug }] = await Promise.all([
      import('@/views/site-pages'),
      import('@/lib/directory'),
    ]);
    const slug = 'dragon-express-mesa';
    const business = await getDirectoryBusinessBySlug(slug);
    expect(business).toBeDefined();

    const html = renderToStaticMarkup(await BusinessDetailPageView({ locale: 'en', slug }));
    const parsed = jsonLdBlocks(html).map((block) => JSON.parse(block) as Record<string, unknown>);
    const localBusiness = parsed.find((item) => item.name === business!.name.en);

    expect(localBusiness).toBeDefined();
    expect(localBusiness?.telephone).toBe(business!.phone);
    expect(localBusiness?.url).toMatch(/\/business\/dragon-express-mesa$/);
  });
});
