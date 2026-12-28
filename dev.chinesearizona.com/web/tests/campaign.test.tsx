import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { campaignBreakEven } from '@/components/CampaignCalculator';
import Footer from '@/components/Footer';
import { siteProfiles, type SiteProfile } from '@/lib/site-config';
import { intakeContactMetadata, PublisherPageView } from '@/views/publisher-pages';

const site = vi.hoisted(() => vi.fn<() => SiteProfile>());
vi.mock('@/lib/site-config.server', () => ({ getCurrentSiteProfile: async () => site() }));
vi.mock('next/navigation', () => ({ usePathname: () => '/zh' }));

describe('campaign arithmetic', () => {
  it('rounds up the number of incremental paid sales and includes extra costs', () => {
    expect(campaignBreakEven('75', '0')).toEqual({ count: 4, remainder: 100 });
    expect(campaignBreakEven('75', '1.01')).toEqual({ count: 5, remainder: 7499 });
    expect(campaignBreakEven('149.50', '0')).toEqual({ count: 2, remainder: 0 });
    expect(campaignBreakEven('350', '51')).toEqual({ count: 1, remainder: 0 });
    expect(campaignBreakEven('.10', '0.10')).toEqual({ count: 2991, remainder: 0 });
  });
  it('rejects invalid amounts and nonpositive contributions', () => {
    expect(campaignBreakEven('0', '0')).toBeNull();
    for (const value of ['', '-10', '0.101', '1e2', '1,500', 'NaN', '99999999', '44.']) {
      expect(campaignBreakEven(value, '0')).toBeNull();
      expect(campaignBreakEven('40', value)).toBeNull();
    }
  });
});

describe('Arizona bilingual campaigns', () => {
  beforeEach(() => {
    vi.stubEnv('DIRECTORY_SOURCE', 'local');
    vi.stubEnv('DIRECTORY_PUBLIC_INTAKE_ONLY', '1');
    site.mockReturnValue(siteProfiles.arizona);
  });
  afterEach(() => vi.unstubAllEnvs());

  it.each(['en', 'zh'] as const)('routes the %s inquiry through the disclosed contact form only', async locale => {
    const path = (locale === 'zh' ? '/zh' : '') + '/contact?topic=campaign';
    const props = { slug: 'contact', locale } as const;
    const page = renderToStaticMarkup(await PublisherPageView({ ...props, topic: 'campaign' }));
    const contact = renderToStaticMarkup(await PublisherPageView(props));
    expect(contact).toContain('href="' + path + '"');
    expect(contact).not.toContain('id="campaign-check"');
    expect(page).toContain('id="campaign-check"');
    expect(page).toContain('Ordering lunch for 20');
    expect(page).toContain('訂午餐嗎');
    expect(page).toContain(locale === 'zh' ? '單次 299 美元' : '$299 once');
    expect(page).toContain(locale === 'zh' ? '送出免費諮詢' : 'Request a free check');
    expect(page.match(/<form\b/g)).toHaveLength(1);
    expect(page).toMatch(/<form id="contact-message-form"[\s\S]*Gmail[\s\S]*type="submit"/);
    expect(page).not.toMatch(/name="businessName"|checkout|href="[^"]*advertise/);
    expect(page.match(/<form[\s\S]*?<\/form>/)?.[0]).not.toContain('inputMode="decimal"');
    const meta = intakeContactMetadata(locale, siteProfiles.arizona, 'campaign');
    expect(meta.alternates?.canonical).toBe('https://chinesearizona.com' + path);
    expect(renderToStaticMarkup(await PublisherPageView({ ...props, topic: ['campaign', 'listing'] }))).toBe(contact);
  });

  it('shows the footer shortcut only when enabled in Arizona', () => {
    expect(renderToStaticMarkup(<Footer site={siteProfiles.arizona} showCampaign readOnly />)).toContain('/zh/contact?topic=campaign');
    expect(renderToStaticMarkup(<Footer site={siteProfiles.arizona} readOnly />)).not.toContain('topic=campaign');
    expect(renderToStaticMarkup(<Footer site={siteProfiles.austin} showCampaign readOnly />)).not.toContain('topic=campaign');
  });

  it('excludes unrelated pages, other markets, snapshots and regular accounts', async () => {
    const view = async (slug: 'contact' | 'privacy' = 'contact') =>
      renderToStaticMarkup(await PublisherPageView({ slug, locale: 'en', topic: 'campaign' }));
    expect(await view('privacy')).not.toContain('campaign-check');
    site.mockReturnValue(siteProfiles.austin);
    expect(await view()).not.toMatch(/campaign-check|topic=campaign|<form/);
    site.mockReturnValue(siteProfiles.arizona);
    vi.stubEnv('DIRECTORY_SOURCE', 'snapshot');
    expect(await view()).not.toMatch(/campaign-check|topic=campaign|<form/);
    vi.stubEnv('DIRECTORY_SOURCE', 'database');
    expect(await view()).not.toMatch(/campaign-check|topic=campaign/);
  });
});
