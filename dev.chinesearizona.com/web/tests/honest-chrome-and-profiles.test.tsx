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

vi.mock('@/components/Navbar', () => ({ default: () => <nav data-testid="navbar" /> }));

vi.mock('@/components/NewsletterSignupForm', () => ({
  NewsletterSignupForm: () => <form data-testid="newsletter" />,
}));

describe('footer newsletter line follows the News freshness rule (#614)', () => {
  async function renderShell(locale: 'zh' | 'en', newsIsFresh: boolean) {
    pathname = locale === 'zh' ? '/zh' : '/';
    const [{ AppShell }, { siteProfiles }] = await Promise.all([
      import('@/components/AppShell'),
      import('@/lib/site-config'),
    ]);
    return renderToStaticMarkup(
      <AppShell site={siteProfiles.arizona} newsIsFresh={newsIsFresh}>
        <p>page</p>
      </AppShell>
    );
  }

  it('does not promise news while news is stale', async () => {
    const zh = await renderShell('zh', false);
    const en = await renderShell('en', false);

    expect(zh).toContain('接收活動與商家更新。');
    expect(zh).not.toContain('新聞');
    expect(en).toContain('Get event and business updates.');
    expect(en).not.toMatch(/\bnews\b/i);
  });

  it('mentions news again once there is a recent story', async () => {
    expect(await renderShell('zh', true)).toContain('接收最新新聞、活動與商家更新。');
    expect(await renderShell('en', true)).toContain('Get the latest news, events, and business updates.');
  });
});

describe('made-up sample profiles are gone (#614, #619)', () => {
  it('returns no page and no metadata for the four sample people, so their URLs are 404', async () => {
    const [{ ProfilePageView }, { profileMetadata }] = await Promise.all([
      import('@/views/profile-page'),
      import('@/lib/page-metadata'),
    ]);

    for (const slug of ['phoenix-community-team', 'newcomer-derek', 'grace-lin', 'dr-jason-wu']) {
      for (const locale of ['zh', 'en'] as const) {
        expect(await ProfilePageView({ locale, slug }), `${locale} ${slug}`).toBeNull();
        expect(profileMetadata(locale, slug), `${locale} ${slug}`).toBeNull();
      }
    }
  });

  it('keeps the records for the sample reviews that name them', async () => {
    const { getProfileBySlug, getPublicProfileBySlug } = await import('@/lib/content');

    expect(getProfileBySlug('newcomer-derek')).toBeDefined();
    expect(getPublicProfileBySlug('newcomer-derek')).toBeUndefined();
  });
});
