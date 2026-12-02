import fs from 'node:fs';
import path from 'node:path';

import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const useAuthMock = vi.fn();
const routerRefreshMock = vi.fn();
const env = process.env as Record<string, string | undefined>;
const originalNodeEnv = env.NODE_ENV;
const originalShopFlag = env.NEXT_PUBLIC_SHOP_PUBLIC_ENABLED;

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

vi.mock('next/navigation', () => ({
  usePathname: () => '/zh/community',
  useRouter: () => ({ refresh: routerRefreshMock }),
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock('@/components/LocaleSwitcher', () => ({
  LocaleSwitcher: ({ currentLocale }: { currentLocale: string }) => (
    <span data-locale={currentLocale}>locale</span>
  ),
}));

vi.mock('@/components/auth/AuthProvider', () => ({
  useAuth: useAuthMock,
}));

beforeEach(() => {
  vi.clearAllMocks();
  useAuthMock.mockReturnValue({
    user: null,
    signOut: vi.fn(async () => null),
  });
});

afterEach(() => {
  if (originalNodeEnv === undefined) {
    delete env.NODE_ENV;
  } else {
    env.NODE_ENV = originalNodeEnv;
  }

  if (originalShopFlag === undefined) {
    delete env.NEXT_PUBLIC_SHOP_PUBLIC_ENABLED;
  } else {
    env.NEXT_PUBLIC_SHOP_PUBLIC_ENABLED = originalShopFlag;
  }
});

describe('public chrome', () => {
  it('uses city-specific generated images instead of starter placeholders for launched non-Arizona city home pages', async () => {
    const { siteProfiles } = await import('@/lib/site-config');
    const starterPlaceholderPaths = new Set(['/window.svg', '/globe.svg']);
    const launchedCityProfiles = [siteProfiles.austin, siteProfiles['los-angeles'], siteProfiles['sf-bay']];

    for (const site of launchedCityProfiles) {
      const imagePaths = [
        site.home.heroImageUrl,
        site.home.heroForegroundImageUrl,
        site.home.mapImageUrl,
        site.home.relocationImageUrl,
        ...site.home.featuredCards.map((card) => card.imageUrl),
        ...site.home.neighborhoods.map((neighborhood) => neighborhood.imageUrl),
      ];

      expect(imagePaths, site.key).not.toContain(Array.from(starterPlaceholderPaths)[0]);
      expect(imagePaths, site.key).not.toContain(Array.from(starterPlaceholderPaths)[1]);

      for (const imagePath of imagePaths) {
        expect(imagePath, `${site.key} ${imagePath}`).toMatch(/^\/city-site-images\/.+\.webp$/);
        expect(fs.existsSync(path.join(process.cwd(), 'public', imagePath.slice(1))), imagePath).toBe(true);
      }
    }

    expect(siteProfiles.arizona.home.heroImageUrl).toBe('/directory-ai-replacements/old-town-taste-tempe-v2.webp');
    expect(siteProfiles.arizona.domains).toContain('dev.chinesearizona.com');
  });

  it('does not expose protected routes to signed-out visitors', async () => {
    const Navbar = (await import('@/components/Navbar')).default;
    const Footer = (await import('@/components/Footer')).default;

    const navbarHtml = renderToStaticMarkup(<Navbar newsIsFresh />);
    const footerHtml = renderToStaticMarkup(<Footer />);

    expect(navbarHtml).not.toContain('/shop');
    expect(navbarHtml).toContain('/zh/business');
    expect(navbarHtml).toContain('商家');
    expect(navbarHtml).toContain('Business');
    expect(navbarHtml).toContain('/zh/news');
    expect(navbarHtml).toContain('亞利桑那新聞');
    expect(navbarHtml).toContain('/zh/relocation-guide');
    expect(navbarHtml).not.toContain('/zh/directory');
    expect(navbarHtml).not.toContain('/zh/discover-arizona');
    expect(navbarHtml).not.toContain('/zh/community#events');

    expect(navbarHtml).not.toContain('/dashboard');
    expect(navbarHtml).not.toContain('/admin');

    expect(footerHtml).not.toContain('/dashboard');
    expect(footerHtml).not.toContain('/admin');
    expect(footerHtml).not.toContain('/shop');
    expect(footerHtml).toContain('/zh/privacy');
    expect(footerHtml).toContain('/zh/contact');
    expect(footerHtml).toContain('/zh/editorial-policy');
  });

  it('hides Arizona-only nav links for placeholder city profiles', async () => {
    const [{ siteProfiles }, { default: Navbar }] = await Promise.all([
      import('@/lib/site-config'),
      import('@/components/Navbar'),
    ]);

    const navbarHtml = renderToStaticMarkup(<Navbar site={siteProfiles.austin} newsIsFresh />);

    expect(navbarHtml).toContain('/zh/business');
    expect(navbarHtml).toContain('/zh/community');
    expect(navbarHtml).toContain('/zh/news');
    expect(navbarHtml).toContain('奧斯汀新聞');
    expect(navbarHtml).not.toContain('/zh/arizona-news');
    expect(navbarHtml).not.toContain('/zh/local-news');
    expect(navbarHtml).not.toContain('/zh/relocation-guide');
  });

  it('uses the SF Bay news route for the SF Bay profile', async () => {
    const [{ siteProfiles }, { default: Navbar }] = await Promise.all([
      import('@/lib/site-config'),
      import('@/components/Navbar'),
    ]);

    const navbarHtml = renderToStaticMarkup(<Navbar site={siteProfiles['sf-bay']} newsIsFresh />);

    expect(navbarHtml).toContain('/zh/news');
    expect(navbarHtml).toContain('灣區新聞');
    expect(navbarHtml).not.toContain('/zh/arizona-news');
    expect(navbarHtml).not.toContain('/zh/local-news');
    expect(navbarHtml).not.toContain('/zh/relocation-guide');
  });

  it('links News only while the newest story is recent (#546)', async () => {
    const { default: Navbar } = await import('@/components/Navbar');

    expect(renderToStaticMarkup(<Navbar />)).not.toContain('/zh/news');
    expect(renderToStaticMarkup(<Navbar newsIsFresh />)).toContain('/zh/news');
  });

  it('keeps relocation as the last top-level navbar item', () => {
    const navbarSource = fs.readFileSync(path.join(process.cwd(), 'src', 'components', 'Navbar.tsx'), 'utf-8');

    expect(navbarSource).not.toContain("path: '/discover-arizona'");
    expect(navbarSource).not.toContain("hash: 'events'");
    expect(navbarSource.lastIndexOf("path: '/relocation-guide'")).toBe(navbarSource.lastIndexOf("path: '"));
  });

  it('shows no Shop links even when the old shop launch flag is still set', async () => {
    env.NODE_ENV = 'production';
    env.NEXT_PUBLIC_SHOP_PUBLIC_ENABLED = '1';
    vi.resetModules();

    const Navbar = (await import('@/components/Navbar')).default;
    const Footer = (await import('@/components/Footer')).default;

    const navbarHtml = renderToStaticMarkup(<Navbar />);
    const footerHtml = renderToStaticMarkup(<Footer />);

    expect(navbarHtml).not.toContain('/shop');
    expect(footerHtml).not.toContain('/shop');
    expect(navbarHtml).toMatch(/<a href="\/zh\/auth\/login" rel="nofollow" aria-label="收藏"/);
  });

  it('renders sign-in links without a per-page return path, so crawlers see one URL', async () => {
    const Navbar = (await import('@/components/Navbar')).default;

    const navbarHtml = renderToStaticMarkup(<Navbar />);

    expect(navbarHtml).not.toContain('next=');
    expect(navbarHtml).toMatch(/href="\/zh\/auth\/login" rel="nofollow"/);
    expect(navbarHtml).toMatch(/href="\/zh\/auth\/join" rel="nofollow"/);
  });

  it('renders the account area as the server did until the header hydrates (#615)', async () => {
    const Navbar = (await import('@/components/Navbar')).default;

    // The sign-in check finished before the header hydrated: the first render
    // must still match the server HTML (loading placeholder), not the account menu.
    useAuthMock.mockReturnValue({
      user: { id: 'u1', email: 'owner@example.com', user_metadata: {} },
      isLoading: false,
      isConfigured: true,
      signOut: vi.fn(async () => null),
    });
    const configured = renderToStaticMarkup(<Navbar />);
    expect(configured).toContain('animate-pulse');
    expect(configured).not.toContain('帳號選單');
    expect(configured).toMatch(/<a href="\/zh\/auth\/login" rel="nofollow" aria-label="收藏"/);

    // Without Supabase the server renders the sign-in link, so the first render does too.
    useAuthMock.mockReturnValue({ user: null, isLoading: false, isConfigured: false, signOut: vi.fn(async () => null) });
    const unconfigured = renderToStaticMarkup(<Navbar />);
    expect(unconfigured).not.toContain('animate-pulse');
    expect(unconfigured).toMatch(/href="\/zh\/auth\/login" rel="nofollow" aria-label="登入"/);
  });
});

describe('no live-news claims (#546)', () => {
  it('describes the news pages without "updated every 5 minutes" or "live"', async () => {
    const [{ communityRadarMetadata: newsMetadata }, { siteProfiles }] = await Promise.all([
      import('@/lib/page-metadata'),
      import('@/lib/site-config'),
    ]);

    for (const locale of ['en', 'zh'] as const) {
      const description = String(newsMetadata(locale, siteProfiles.arizona).description ?? '');
      expect(description).not.toMatch(/every 5 minutes|每 ?5 ?分鐘|\blive\b|即時/i);
    }
  });

  it('labels the breaking tier without claiming the story is live', async () => {
    const { freshnessTierLabel } = await import('@/lib/i18n');

    expect(freshnessTierLabel('breaking', 'zh')).not.toBe('即時');
    expect(freshnessTierLabel('breaking', 'en')).not.toBe('Breaking');
  });
});

describe('relocation guide news block (#546)', () => {
  it('hides "延伸閱讀" when the newest story is over 30 days old and shows it while news is recent', async () => {
    const [{ RelocationGuidePageView }, { getCurrentArticlesAsync }] = await Promise.all([
      import('@/views/guide-pages'),
      import('@/lib/content'),
    ]);
    const newest = Math.max(...(await getCurrentArticlesAsync(6)).map((article) => Date.parse(article.publishedAt)));
    const day = 24 * 60 * 60 * 1000;

    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(newest + 31 * day);
      expect(renderToStaticMarkup(await RelocationGuidePageView({ locale: 'zh' }))).not.toContain('延伸閱讀');

      vi.setSystemTime(newest + day);
      expect(renderToStaticMarkup(await RelocationGuidePageView({ locale: 'zh' }))).toContain('延伸閱讀');
    } finally {
      vi.useRealTimers();
    }
  });
});
