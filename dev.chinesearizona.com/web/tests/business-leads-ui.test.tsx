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

vi.mock('next/image', () => ({
  default: ({ alt, src, fill: _fill, ...props }: { alt: string; src: string; fill?: boolean; [key: string]: unknown }) => {
    void _fill;
    // eslint-disable-next-line @next/next/no-img-element
    return <img alt={alt} src={String(src)} {...props} />;
  },
}));

vi.mock('@/components/forms/ReportIssueForm', () => ({
  ReportIssueForm: ({ entitySlug }: { entitySlug: string }) => <div data-report-issue={entitySlug} />,
}));

// The page reads fixtures in tests; pretend the main site has a real database.
vi.mock('@/lib/business-leads', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/business-leads')>()),
  businessLeadsEnabled: (site: { key: string }) => site.key === 'arizona',
}));

describe('business page leads', () => {
  it('shows the bilingual inquiry form and tracked contact buttons on a real estate listing', async () => {
    const { BusinessDetailPageView } = await import('@/views/site-pages');

    const html = renderToStaticMarkup(await BusinessDetailPageView({ locale: 'en', slug: 'grace-tung-gilbert' }));

    expect(html).toContain('id="inquiry"');
    expect(html).toContain('href="#inquiry"');
    expect(html).toContain('Ask a question / Request a quote');
    expect(html).toContain('詢價');
    expect(html).toContain('name="company_website"');
    expect(html).toContain('By sending, you agree that we share your name');
    expect(html).toContain('href="/privacy"');
    expect(html).toContain('data-contact-action="call"');
    expect(html).toContain('data-contact-action="directions"');
  });

  it('uses Chinese labels first on the Chinese page', async () => {
    const { BusinessDetailPageView } = await import('@/views/site-pages');

    const html = renderToStaticMarkup(await BusinessDetailPageView({ locale: 'zh', slug: 'grace-tung-gilbert' }));

    expect(html).toContain('送出即表示你同意');
    expect(html).toContain('href="/zh/privacy"');
    expect(html).toContain('索取報價');
  });

  it('does not publish a held restaurant or its contact links from old fixtures', async () => {
    const { BusinessDetailPageView } = await import('@/views/site-pages');
    for (const locale of ['en', 'zh'] as const) {
      expect(await BusinessDetailPageView({ locale, slug: 'chili-rush-mesa' })).toBeNull();
    }
  });

  it('tracks clicks but shows no inquiry form on a restaurant listing', async () => {
    const { BusinessDetailPageView } = await import('@/views/site-pages');

    const html = renderToStaticMarkup(await BusinessDetailPageView({ locale: 'en', slug: 'dragon-express-mesa' }));

    expect(html).not.toContain('id="inquiry"');
    expect(html).not.toContain('name="company_website"');
    expect(html).toContain('data-contact-action="call"');
  });

  it('shows neither form nor tracking on city sites that read static listings', async () => {
    const [{ BusinessDetailPageView }, { siteProfiles }] = await Promise.all([
      import('@/views/site-pages'),
      import('@/lib/site-config'),
    ]);

    const html = renderToStaticMarkup(
      await BusinessDetailPageView({
        locale: 'en',
        slug: 'lunasia-dim-sum-house-alhambra',
        site: siteProfiles['los-angeles'],
      })
    );

    expect(html).not.toContain('id="inquiry"');
  });
});

describe('lead panels', () => {
  const counts = [
    {
      businessId: 'b-1',
      slug: 'elite-az-realty-team',
      name: { en: 'Elite AZ Realty Team', zh: '菁英地產' },
      claimed: false,
      callClicks: 12,
      websiteClicks: 4,
      directionsClicks: 3,
      inquiries: 2,
    },
  ];
  const inquiries = [
    {
      id: 'inquiry-1',
      inquiryType: 'quote' as const,
      name: 'Amy Lin',
      email: 'amy@example.com',
      message: 'Looking for a home in Chandler.',
      createdAt: '2026-11-25T18:00:00Z',
      notifyError: 'email_not_configured',
      business: { slug: 'elite-az-realty-team', name: { en: 'Elite AZ Realty Team', zh: '菁英地產' } },
    },
  ];

  it('shows a listing its counts this month, and nothing while there is nothing to count (#631)', async () => {
    const { ListingLeadCounts, hasLeads } = await import('@/components/directory/BusinessLeadPanels');

    const html = renderToStaticMarkup(<ListingLeadCounts counts={counts[0]} locale="en" />);
    expect(html).toContain('12 taps on Call this month');
    expect(html).toContain('>3<');

    const quiet = { ...counts[0], businessId: 'b-2', callClicks: 0, websiteClicks: 0, directionsClicks: 0, inquiries: 0 };
    expect(hasLeads(quiet)).toBe(false);
    expect(renderToStaticMarkup(<ListingLeadCounts counts={quiet} locale="zh" />)).toBe('');
    expect(renderToStaticMarkup(<ListingLeadCounts counts={undefined} locale="zh" />)).toBe('');
  });

  it('words the call count naturally in both languages', async () => {
    const { callHeadline } = await import('@/components/directory/BusinessLeadPanels');

    expect(callHeadline(1, 'en')).toBe('1 tap on Call this month');
    expect(callHeadline(12, 'zh')).toBe('本月記錄了 12 次撥號點擊');
  });

  it('shows admins counts per listing, unclaimed badges, and inquiries that still need forwarding', async () => {
    const { AdminLeadOverview } = await import('@/components/directory/BusinessLeadPanels');

    const html = renderToStaticMarkup(<AdminLeadOverview counts={counts} inquiries={inquiries} locale="en" />);

    expect(html).toContain('Listing taps and inquiries this month');
    expect(html).toContain('href="/business/elite-az-realty-team"');
    expect(html).toContain('Unclaimed');
    expect(html).toContain('>12<');
    expect(html).toContain('Check whether the business needs a copy.');
    expect(html).toContain('Email notifications are off');
    expect(html).not.toContain('email_not_configured');
  });

  it('shows an empty state to admins before any leads arrive', async () => {
    const { AdminLeadOverview } = await import('@/components/directory/BusinessLeadPanels');

    const html = renderToStaticMarkup(<AdminLeadOverview counts={[]} inquiries={[]} locale="zh" />);

    expect(html).toContain('本月還沒有點擊或詢價。');
    expect(html).toContain('還沒有詢價。');
  });
});
