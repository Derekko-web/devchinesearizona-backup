import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// From a listing's "Claim this listing free" link, the claim page names the
// business and shows the claim step first (#543).

const authMock = vi.fn(() => ({ user: null as null | { email: string; user_metadata: object }, isLoading: false }));

vi.mock('@/components/auth/AuthProvider', () => ({ useAuth: () => authMock() }));

vi.mock('next/navigation', () => ({
  usePathname: () => '/add-business',
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
}));

vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode; [key: string]: unknown }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock('next/image', () => ({
  // eslint-disable-next-line @next/next/no-img-element
  default: ({ alt, src }: { alt: string; src: string }) => <img alt={alt} src={String(src)} />,
}));

vi.mock('@/lib/directory', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/directory')>()),
  getDirectoryBusinesses: async () => [],
}));

const claimParams = {
  businessSlug: 'tak-sun-comparion-insurance-chandler',
  businessName: 'Tak Sun, Comparion Insurance Agency',
};

async function render(locale: 'en' | 'zh', searchParams?: typeof claimParams) {
  const { AddBusinessPageView } = await import('@/views/add-business-page');
  return renderToStaticMarkup(await AddBusinessPageView({ locale, searchParams }));
}

beforeEach(() => {
  authMock.mockReturnValue({ user: null, isLoading: false });
});

describe('claim page opened from a listing', () => {
  it('signed out: names the business and shows the sign-in step before the intro', async () => {
    const html = await render('en', claimParams);
    const signIn = html.indexOf('Sign in to claim Tak Sun, Comparion Insurance Agency');
    const intro = html.indexOf('Claim or add');

    expect(signIn).toBeGreaterThan(-1);
    expect(intro).toBeGreaterThan(signIn);
    expect(html).toContain('Claiming is free. Sign in with Google or your email');
  });

  it('signed out in Chinese: names the business first', async () => {
    const html = await render('zh', claimParams);
    expect(html).toContain('登入以認領「Tak Sun, Comparion Insurance Agency」');
    expect(html).toContain('認領免費。可以用 Google 或 Email 登入');
  });

  it('signed in: the claim form, titled with the business, comes before the intro', async () => {
    authMock.mockReturnValue({ user: { email: 'owner@example.com', user_metadata: {} }, isLoading: false });
    const html = await render('en', claimParams);
    const form = html.indexOf('Claim Tak Sun, Comparion Insurance Agency');
    const intro = html.indexOf('Claim or add');

    expect(form).toBeGreaterThan(-1);
    expect(intro).toBeGreaterThan(form);
    expect(html).toContain('CLAIM YOUR LISTING');
    expect(html).not.toContain('Business request intake');

    const zh = await render('zh', claimParams);
    expect(zh).toContain('認領「Tak Sun, Comparion Insurance Agency」');
  });

  it('says how claims are really approved, and labels the button for a claim (#584)', async () => {
    authMock.mockReturnValue({ user: { email: 'owner@example.com', user_metadata: {} }, isLoading: false });

    const claim = await render('en', claimParams);
    expect(claim).toContain('your Google email matches the email on the listing, your claim is approved right away');
    expect(claim).toContain('usually within one business day');
    expect(claim).toContain('Send claim');
    expect(claim).not.toContain('We verify by email');
    expect(claim).not.toContain('wait for manual verification');
    expect(claim).toContain('Quick approval');

    const zh = await render('zh', claimParams);
    expect(zh).toContain('認領會立即核准');
    expect(zh).toContain('送出認領');
    expect(zh).not.toContain('以 email 確認');

    // Without a named listing the form can be a claim or a new listing.
    const general = await render('en');
    expect(general).toContain('Submit claim / new listing');
  });

  it('opened directly, without a listing: keeps the intro first and the general wording', async () => {
    const html = await render('en');
    const signIn = html.indexOf('Log in to claim or add a business');

    expect(signIn).toBeGreaterThan(html.indexOf('Claim or add'));
    expect(html).not.toContain('Sign in to claim');
  });
});
