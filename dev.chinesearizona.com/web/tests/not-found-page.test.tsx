import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

let pageLocale = 'en';

vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode; [key: string]: unknown }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock('next/headers', () => ({
  headers: async () => new Headers({ 'x-page-locale': pageLocale }),
}));

vi.mock('@/lib/site-config.server', async () => {
  const { siteProfiles } = await import('@/lib/site-config');
  return { getCurrentSiteProfile: async () => siteProfiles.arizona };
});

async function renderNotFound(locale: 'en' | 'zh') {
  pageLocale = locale;
  const { default: NotFound } = await import('@/app/not-found');
  return renderToStaticMarkup(await NotFound());
}

describe('not-found page', () => {
  it('gives lost visitors a heading, a search box and links back into the site', async () => {
    const html = await renderNotFound('en');

    expect(html).toContain('<h1');
    expect(html).toContain('找不到這個頁面');
    expect(html).toMatch(/action="(\/en)?\/business"/);
    expect(html).toContain('name="q"');
    expect(html).toMatch(/href="(\/en)?\/business"/);
  });

  it('leads with Chinese and links to Chinese pages on a Chinese URL (#561)', async () => {
    const html = await renderNotFound('zh');
    const h1 = html.match(/<h1[^>]*>([^<]*)<\/h1>/)?.[1];

    expect(h1).toBe('找不到這個頁面');
    expect(html).toContain('action="/zh/business"');
    expect(html).toContain('href="/zh/business"');
    expect(html).toContain('瀏覽商家 · Browse businesses');
  });

  it('offers News only while the newest story is recent, and never as "Latest news"', async () => {
    const { getCurrentArticlesAsync } = await import('@/lib/content');
    const newest = Math.max(...(await getCurrentArticlesAsync(1)).map((article) => Date.parse(article.publishedAt)));
    const day = 24 * 60 * 60 * 1000;

    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(newest + 31 * day);
      const stale = await renderNotFound('zh');
      expect(stale).not.toContain('新聞 · News');

      vi.setSystemTime(newest + day);
      const fresh = await renderNotFound('zh');
      expect(fresh).toContain('新聞 · News');
      expect(fresh).not.toContain('最新新聞');
    } finally {
      vi.useRealTimers();
    }
  });
});
