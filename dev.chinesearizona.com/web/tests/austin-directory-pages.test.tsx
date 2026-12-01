import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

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

vi.mock('next/image', () => ({
  default: ({
    alt,
    src,
    fill,
    ...props
  }: {
    alt: string;
    src: string;
    fill?: boolean;
    [key: string]: unknown;
  }) => {
    void fill;

    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img alt={alt} src={String(src)} {...props} />
    );
  },
}));

vi.mock('@/components/forms/BusinessClaimForm', () => ({
  BusinessClaimForm: () => <form data-testid="business-claim-form" />,
}));

vi.mock('@/components/forms/ReportIssueForm', () => ({
  ReportIssueForm: () => <form data-testid="report-issue-form" />,
}));

describe('Austin directory pages', () => {
  it('renders the connected Austin directory listing page instead of the placeholder', async () => {
    const [{ DirectoryPageView }, { siteProfiles }] = await Promise.all([
      import('@/views/site-pages'),
      import('@/lib/site-config'),
    ]);

    const html = renderToStaticMarkup(
      await DirectoryPageView({
        locale: 'en',
        searchParams: {},
        site: siteProfiles.austin,
      })
    );

    expect(html).toContain('Showing 1-24 of 322');
    expect(html).toContain('House of Three Gorges');
    expect(html).toContain('H Mart Austin');
    expect(html).toContain('Din Ho Chinese BBQ');
    expect(html).toContain('Austin Chinese School');
    // Compact cards show "category · city" (#603).
    expect(html).toMatch(/ · Austin</);
    expect(html).toMatch(/ · Cedar Park</);
    expect(html).toContain('/add-business');
    expect(html).not.toContain('directory data is not connected yet');
    expect(html).not.toContain('Hedy Li');
    expect(html).not.toContain('Phoenix');
    expect(html).not.toContain('Chandler');
    expect(html).not.toContain('Austin Arizona');
  });

  it('keeps the Austin placeholder limited to disconnected directory data', async () => {
    const [{ DirectoryPageView }, { siteProfiles }] = await Promise.all([
      import('@/views/site-pages'),
      import('@/lib/site-config'),
    ]);
    const disconnectedAustin = {
      ...siteProfiles.austin,
      directory: {
        ...siteProfiles.austin.directory,
        listingSource: {
          ...siteProfiles.austin.directory.listingSource,
          state: 'required' as const,
        },
      },
    };

    const html = renderToStaticMarkup(
      await DirectoryPageView({
        locale: 'en',
        searchParams: {},
        site: disconnectedAustin,
      })
    );

    expect(html).toContain('ChineseAustin directory data is not connected yet');
    expect(html).toContain('will not fall back to ChineseArizona listings');
    expect(html).not.toContain('House of Three Gorges');
    expect(html).not.toContain('Hedy Li');
  });

  it('renders Austin business detail structured data without Arizona SEO values', async () => {
    const [{ BusinessDetailPageView }, { siteProfiles }] = await Promise.all([
      import('@/views/site-pages'),
      import('@/lib/site-config'),
    ]);

    const rendered = await BusinessDetailPageView({
      locale: 'en',
      site: siteProfiles.austin,
      slug: 'house-of-three-gorges-austin',
    });
    const html = renderToStaticMarkup(rendered);

    expect(html).toContain('https://chineseaustin.com/business/house-of-three-gorges-austin');
    expect(html).toContain('"addressRegion":"TX"');
    expect(html).toContain('Austin, TX');
    // The upper-case city badge sits on a real photo only (#598); this listing has none.
    expect(html).toContain('ChineseAustin will check and update it');
    expect(html).toContain('Listed from public sources');
    expect(html).not.toContain('https://chinesearizona.com/business/house-of-three-gorges-austin');
    expect(html).not.toContain('"addressRegion":"AZ"');
    expect(html).not.toContain('Austin, AZ');
    expect(html).not.toContain('AUSTIN, ARIZONA');
    expect(html).not.toContain('ChineseArizona will check');
  });

  it('renders Austin add-business copy without Arizona fallback content', async () => {
    const [{ AddBusinessPageView }, { siteProfiles }] = await Promise.all([
      import('@/views/site-pages'),
      import('@/lib/site-config'),
    ]);

    const html = renderToStaticMarkup(
      await AddBusinessPageView({ locale: 'en', site: siteProfiles.austin })
    );

    expect(html).toContain('ChineseAustin business directory');
    expect(html).toContain('Claim your business page. It&#x27;s free.');
    expect(html).not.toContain('ChineseArizona business directory');
    expect(html).not.toContain('Arizona Chinese business storefront');
    expect(html).not.toContain('/directory-ai-replacements/lee-lee-oriental-supermarket-chandler.webp');
  });
});
