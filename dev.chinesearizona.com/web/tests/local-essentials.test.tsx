import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { BusinessInquiryForm } from '@/components/forms/BusinessInquiryForm';
import { GuideSuggestion, LocalGuideLinks } from '@/components/LocalGuideLinks';
import { essentialsPath, localEssentialsGuide, quickStops, stopIds } from '@/data/guides/local-essentials';
import { applyBusinessDirectoryOverride } from '@/lib/business-directory-overrides';
import { getBusinessDirectionsUrl } from '@/lib/business-display';
import { speaksChinese } from '@/lib/business-seo';
import * as directory from '@/lib/directory';
import { isPublicDirectoryBusiness, qualifiesForHomepageFeature, shouldNoIndexDirectoryBusiness } from '@/lib/directory-visibility';
import { metricSurface } from '@/lib/directory-metrics';
import { directoryLanguageNote } from '@/lib/listing-trust';
import { withLocale } from '@/lib/routing';
import type { Business, Locale } from '@/lib/types';
import { GuideDetailPageView } from '@/views/guide-pages';

afterEach(() => vi.restoreAllMocks());

function dental(overrides: Partial<Business> = {}): Business {
  return applyBusinessDirectoryOverride({
    slug: 'api-dental-group-phoenix', id: 'sample', name: { en: 'Sample dentist', zh: '範例牙醫' },
    categorySlug: 'medical', city: 'Phoenix', region: 'Central', address: '123 Old St',
    description: { en: 'Sample text' }, shortDescription: { en: 'Sample' }, gallery: [],
    phone: '(602) 555-0123', website: 'https://example.invalid/', coordinates: { lat: 30, lng: -110 },
    languages: ['English', 'Mandarin', 'Cantonese'], services: [], searchAliases: [], verified: true, bilingual: true,
    status: 'live', profession: 'dentist', newcomerFriendly: false, sponsored: false, featured: false,
    ...overrides,
  } as Business);
}

async function guide(locale: Locale, rows: Business[]) {
  vi.spyOn(directory, 'getDirectoryBusinesses').mockResolvedValue(rows);
  return renderToStaticMarkup(await GuideDetailPageView({ locale, slug: localEssentialsGuide.slug }));
}

describe('local guide (#685)', () => {
  it.each(['en', 'zh'] as const)('connects the %s landing, search and guide sections without query leakage', async (locale) => {
    const nav = renderToStaticMarkup(<LocalGuideLinks locale={locale} />);
    const html = await guide(locale, [dental()]);
    for (const id of stopIds) {
      const path = withLocale(locale, `${essentialsPath}#${id}`);
      expect(nav).toContain(`href="${path}"`);
      expect(metricSurface(path)).toBe('guides');
      expect(html).toContain(`id="${id}"`);
      const suggestion = renderToStaticMarkup(<GuideSuggestion locale={locale} listings={[{ slug: quickStops[id].listings[0] }]} />);
      expect(suggestion).toContain(`href="${path}"`);
    }
    expect(html).toContain(`"headline":"${localEssentialsGuide.title[locale]}"`);
    expect(html).toContain(`href="${withLocale(locale, '/business/api-dental-group-phoenix')}"`);
    expect(html).toContain('data-contact-action="call"');
    expect(html).not.toContain('data-contact-action="directions"');
    expect(html).not.toContain('example.invalid');
    expect(html).not.toContain('bobby-yang-dds-phoenix');
    expect(html).not.toContain('mykidzdentist.com');
    expect(html).toContain('lang="zh-Hant"');
  });

  it('hides stale, moved, language-mismatched and absent stops along with their sources', async () => {
    const html = await guide('en', [
      dental({ status: 'suppressed' }),
      dental({ city: 'Mesa' }),
      dental({ languages: ['English'] }),
      dental({ slug: 'bobby-yang-dds-phoenix', address: '100 New St' }),
    ]);
    expect(html).not.toContain('Sample dentist');
    expect(html).not.toContain('data-contact-action');
    expect(html).not.toContain('nextweeklyaz.com');
    expect(renderToStaticMarkup(<GuideSuggestion locale="en" listings={[{ slug: 'elsewhere' }]} />)).toBe('');
  });

  it('only shows source-specific tips while the matching location is current', async () => {
    const html = await guide('zh', [
      dental({ slug: 'mekong-palace-mesa', city: 'Mesa', categorySlug: 'dining', address: '66 S Dobson Rd Unit 120 Mesa' }),
      dental({ slug: 'az-hope-chinese-school-chandler', city: 'Chandler', categorySlug: 'education', address: '2626 E Pecos Rd, Chandler' }),
    ]);
    expect(html).toContain('港式點心 · 120 室');
    expect(html).toContain('週六 · 簡體字');
    expect(html).toContain('data-contact-action="directions"');
    expect(html).not.toContain('週日 · 繁體字');
  });

  it('never invents an address or directions when there is a location hold', () => {
    const listing = dental({ phone: '(602) 777-0101', verificationState: 'editor_verified' });
    expect(isPublicDirectoryBusiness(listing)).toBe(true);
    expect(shouldNoIndexDirectoryBusiness(listing)).toBe(true);
    expect(qualifiesForHomepageFeature(listing)).toBe(false);
    expect(listing.website).toBeUndefined();
    expect(listing.coordinates).toBeUndefined();
    expect(listing.address).toBeUndefined();
    expect(getBusinessDirectionsUrl(listing)).toBeUndefined();
    expect(getBusinessDirectionsUrl({ ...listing, address: '123 Old St' })).toBeUndefined();
  });

  it.each(['en', 'zh'] as const)('directs %s medical inquiries to general questions and names the inbox', (locale) => {
    const html = renderToStaticMarkup(<BusinessInquiryForm businessName="Practice" businessSlug="sample" locale={locale} privacyHref="/privacy" medical />);
    expect(html).toContain(locale === 'zh' ? '請勿填寫病情' : 'Keep symptoms');
    expect(html).toContain(locale === 'zh' ? '網站人員' : 'visible to staff');
    expect(html).not.toContain('Request a quote');
    expect(html).not.toContain('索取報價');
    expect(html).toContain('aria-describedby="inquiry-sample-avoid-private"');
  });

  it('distinguishes a named language from an advertisement and from English alone', () => {
    expect(directoryLanguageNote(['English'], 'zh')).toBeUndefined();
    expect(directoryLanguageNote(['Chinese'], 'zh')).toContain('請先確認');
    expect(directoryLanguageNote(['Chinese'], 'en')).not.toContain('Bilingual');
    expect(directoryLanguageNote(['English', 'Mandarin', 'Cantonese'], 'zh')).toContain('國語 · 粵語');
    expect(directoryLanguageNote(['Mandarin'], 'en')).toBe('Mandarin');
    expect(speaksChinese({ languages: ['Chinese'] })).toBe(false);
  });
});
