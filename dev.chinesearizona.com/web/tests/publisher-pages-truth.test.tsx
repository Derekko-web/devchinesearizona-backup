import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import { getPublisherPageCopy } from '@/lib/publisher-pages';
import { siteProfiles } from '@/lib/site-config';

vi.mock('@/lib/site-config.server', async () => {
  const { siteProfiles: profiles } = await import('@/lib/site-config');
  return { getCurrentSiteProfile: async () => profiles.arizona };
});

vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode; [key: string]: unknown }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock('@/components/forms/ContactMessageForm', () => ({
  ContactMessageForm: () => <form data-testid="contact-message-form" />,
}));

function pageText(slug: 'about' | 'editorial-policy' | 'contact' | 'privacy', locale: 'en' | 'zh', site = siteProfiles.arizona) {
  const page = getPublisherPageCopy(slug, locale, site);
  return [page.description, ...page.sections.flatMap((section) => [section.heading, ...section.body, ...(section.bullets ?? [])])].join('\n');
}

describe('About, Editorial policy and Contact match the site (#552)', () => {
  it('drops the "Production domain" box from all three pages', async () => {
    const { PublisherPageView } = await import('@/views/publisher-pages');

    for (const slug of ['about', 'editorial-policy', 'contact'] as const) {
      for (const locale of ['en', 'zh'] as const) {
        const html = renderToStaticMarkup(await PublisherPageView({ locale, slug }));
        expect(html, `${slug}/${locale}`).not.toMatch(/Production domain|正式主網域|production domain/);
      }
    }
  });

  it('describes only the labels the site shows today', () => {
    for (const slug of ['about', 'editorial-policy'] as const) {
      const en = pageText(slug, 'en');
      const zh = pageText(slug, 'zh');

      expect(en).not.toMatch(/editor-verified/i);
      expect(zh).not.toContain('編輯驗證');
      expect(en).toContain('Verified / 認證商家: the business owner claimed the listing and we approved the claim.');
      expect(en).toContain('Listed from public sources / 資料來自公開來源');
      expect(en).toContain('Featured / 精選: chosen by our editors. It is never sold.');
      expect(zh).toContain('不顯示星等或評論數');
    }
  });

  it('promises newcomer guides only on the site that has them, and no events or news explainers', () => {
    expect(pageText('about', 'en')).toContain('newcomer guides');
    expect(pageText('about', 'en', siteProfiles.austin)).not.toContain('newcomer guides');
    expect(pageText('about', 'en')).not.toMatch(/news explainers|event information/);
    expect(pageText('about', 'zh')).not.toContain('社群活動資訊');
    // News is paused (newest story July 2026), so About does not promise it.
    for (const site of [siteProfiles.arizona, siteProfiles.austin]) {
      expect(pageText('about', 'en', site)).not.toMatch(/news summaries/i);
      expect(pageText('about', 'zh', site)).not.toContain('新聞摘要');
    }
  });

  it('explains first-party directory counts and attribution in both Arizona languages', () => {
    expect(pageText('privacy', 'en')).toContain('omit your search words and message text');
    expect(pageText('privacy', 'zh')).toContain('來源和活動標籤 30 分鐘');
    expect(pageText('privacy', 'en', siteProfiles.austin)).not.toContain('daily code');
  });

  it('dates the editorial policy to this change', () => {
    expect(getPublisherPageCopy('editorial-policy', 'en').updatedLabel).toBe('Last updated: November 29, 2026');
  });
});
