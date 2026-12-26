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
  getDirectoryBusinessBySlug: async (slug: string) =>
    slug === 'tak-sun-comparion-insurance-chandler'
      ? {
          slug,
          name: { en: 'Tak Sun, Comparion Insurance Agency', zh: 'Tak Sun, Comparion Insurance Agency' },
          categorySlug: 'legal-finance',
          city: 'Chandler',
        }
      : undefined,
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
  it('signed out: the business name is the heading, then sign-in, then what happens next; no repeated intro (#615)', async () => {
    const html = await render('en', claimParams);
    const signIn = html.indexOf('<h1 class="mt-3 text-xl font-bold text-slate-900">Sign in to claim Tak Sun, Comparion Insurance Agency</h1>');
    const next = html.indexOf('What happens next');

    expect(signIn).toBeGreaterThan(-1);
    expect(next).toBeGreaterThan(signIn);
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toContain('Claiming is free. Sign in with Google or your email');
    expect(html).toContain('your Google email matches the listing');
    // The general intro, its three boxes and the platform principles only repeat or do not apply.
    for (const gone of ['Claim or add a business', 'Quick approval', 'Platform operating principles', 'Free and paid', 'Submit a new business']) {
      expect(html).not.toContain(gone);
    }
    expect(html).toContain('See plans and prices');
  });

  it('signed out in Chinese: names the business first', async () => {
    const html = await render('zh', claimParams);
    expect(html).toContain('登入以認領「Tak Sun, Comparion Insurance Agency」');
    expect(html).toContain('認領免費。可以用 Google 或 Email 登入');
    expect(html).toContain('接下來會怎樣');
    expect(html).not.toContain('快速核准');
  });

  it.each([
    ['en', 'Sign in to claim', 'What happens next', 'Send the claim', 'Manage your listing'],
    ['zh', '登入以認領', '接下來會怎樣', '送出認領', '管理你的商家頁面'],
  ] as const)('keeps one ordered walkthrough below the signed-out prompt in %s', async (locale, signIn, heading, send, manage) => {
    const html = await render(locale, claimParams);
    const start = html.indexOf(signIn);
    expect(start).toBeGreaterThan(-1);
    expect(html.split(heading)).toHaveLength(2);
    expect(html.indexOf(heading)).toBeGreaterThan(start);
    const steps = html.split(heading)[1].split('</ol>')[0];
    expect(steps.match(/<li /g)).toHaveLength(2);
    expect(steps.indexOf(send)).toBeGreaterThan(-1);
    expect(steps.indexOf(manage)).toBeGreaterThan(steps.indexOf(send));
  });

  it('signed in: the form is titled with the business and names the listing instead of asking again (#615)', async () => {
    authMock.mockReturnValue({ user: { email: 'owner@example.com', user_metadata: {} }, isLoading: false });
    const html = await render('en', claimParams);

    expect(html).toMatch(/<h1 id="business-claim-form-title"[^>]*>Claim Tak Sun, Comparion Insurance Agency<\/h1>/);
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toContain('CLAIM YOUR LISTING');
    expect(html).not.toContain('Business request intake');
    expect(html).not.toContain('Claim or add a business');

    // The listing is a fixed line; its category and city are already known.
    expect(html).toContain('Listing you are claiming');
    expect(html).toContain('name="businessSlug" value="tak-sun-comparion-insurance-chandler"');
    expect(html).not.toContain('Possible duplicate listings');
    expect(html).not.toContain('id="category"');
    expect(html).not.toContain('id="city"');
    expect(html).toContain('Not this one?');
    // The Send button already says how claims are approved; no second copy below it.
    expect(html).not.toContain('What happens next');

    expect(html).toContain('Tak Sun, Comparion Insurance Agency</span><span class="text-[#6d6258]"> · ');
    expect(html).toContain('Chandler');

    const zh = await render('zh', claimParams);
    expect(zh).toContain('要認領的商家');
    expect(zh).toContain('錢德勒');
    expect(zh).not.toContain('找到可能重複的商家');
  });

  it('says how claims are really approved, and labels the button for a claim (#584)', async () => {
    authMock.mockReturnValue({ user: { email: 'owner@example.com', user_metadata: {} }, isLoading: false });

    const claim = await render('en', claimParams);
    expect(claim).toContain('your Google email matches the email on the listing, your claim is approved right away');
    expect(claim).toContain('Other claims are reviewed by hand, usually within one business day');
    expect(claim).toContain('Send claim');
    expect(claim).not.toContain('We verify by email');
    expect(claim).not.toContain('wait for manual verification');

    const zh = await render('zh', claimParams);
    expect(zh).toContain('認領會立即核准');
    expect(zh).toContain('送出認領');
    expect(zh).not.toContain('以 email 確認');

    // Without a named listing the form can be a claim or a new listing.
    const general = await render('en');
    expect(general).toContain('Submit claim / new listing');
    expect(general).toContain('Other claims and new listings are reviewed by hand');
  });

  it('opened directly, without a listing: keeps the intro first, the three boxes once, and the general wording', async () => {
    const html = await render('en');
    const signIn = html.indexOf('Log in to claim or add a business');

    expect(signIn).toBeGreaterThan(html.indexOf('Claim or add'));
    expect(html).not.toContain('Sign in to claim');
    // Each box used to be in the page twice, once per screen size (#615).
    for (const box of ['Quick approval', 'Duplicate check', 'Owner access']) {
      expect(html.split(`>${box}<`)).toHaveLength(2);
    }
    expect((await render('zh')).split('>快速核准<')).toHaveLength(2);
  });

  it('opened directly: no picture, a heading and one line, then sign-in, then the three boxes (#634)', async () => {
    for (const [locale, signInTitle, firstBox] of [
      ['zh', '登入以認領或新增商家', '快速核准'],
      ['en', 'Log in to claim or add a business', 'Quick approval'],
    ] as const) {
      const html = await render(locale);
      const intro = html.indexOf('data-testid="add-business-intro"');
      const signIn = html.indexOf(signInTitle);

      expect(html).not.toContain('<img');
      expect(html).not.toContain('directory-ai-replacements');
      expect(html).not.toContain(locale === 'zh' ? '審核佇列' : 'REVIEW QUEUE');
      expect(intro).toBeGreaterThan(-1);
      expect(signIn).toBeGreaterThan(intro);
      expect(html.indexOf(`>${firstBox}<`)).toBeGreaterThan(signIn);
      // The intro is the h1 and one line; the next section opens with the sign-in card.
      const introSection = html.slice(intro, html.indexOf('</section>', intro));
      expect(introSection.match(/<h1[\s>]/g)).toHaveLength(1);
      expect(introSection.match(/<p[\s>]/g)).toHaveLength(1);
      const introEnd = html.indexOf('</section>', intro) + '</section>'.length;
      expect(html.slice(introEnd, signIn)).not.toContain('</section>');
    }
    expect(await render('zh')).toContain('認領你的商家頁面，完全免費。');
  });

  it('from a listing: none of the general intro or boxes (#634 leaves #630 as it was)', async () => {
    const html = await render('zh', claimParams);

    expect(html).not.toContain('data-testid="add-business-intro"');
    expect(html).not.toContain('data-testid="add-business-facts"');
    expect(html).not.toContain('data-testid="add-business-free-and-paid"');
    expect(html).toContain('登入以認領「Tak Sun, Comparion Insurance Agency」');
  });

  it('opened directly: the side box tells an owner what is free and how paid spots are labeled, in plain words (#637)', async () => {
    const boxes = [
      {
        locale: 'zh',
        title: '免費與付費',
        lines: ['認領商家頁和基本雙語商家頁都免費。', '所有付費版位都會標示「贊助」。', '「精選」標章由編輯挑選，絕不販售。'],
        gone: ['平台營運原則', '自助贊助', '一次性聊天推薦', '編輯狀態', '主推雙語可信商家'],
      },
      {
        locale: 'en',
        title: 'Free and paid',
        lines: [
          'Claiming your page and the basic bilingual listing are free.',
          'Every paid placement is labeled &quot;Sponsored&quot;.',
          'The &quot;Featured&quot; badge is chosen by our editors and is never sold.',
        ],
        gone: ['Platform operating principles', 'Self-serve sponsorship', 'one-off chat', 'editorial status', 'newcomer fit'],
      },
    ] as const;

    for (const { locale, title, lines, gone } of boxes) {
      const html = await render(locale);
      const start = html.indexOf('data-testid="add-business-free-and-paid"');
      expect(start).toBeGreaterThan(-1);
      const box = html.slice(start, html.indexOf('</ul>', start));

      expect(box).toContain(`>${title}</h2>`);
      // The three lines, in this order, and nothing else.
      expect(box.match(/<li[\s>]/g)).toHaveLength(3);
      let at = 0;
      for (const line of lines) {
        const next = box.indexOf(`<span>${line}</span>`);
        expect(next).toBeGreaterThan(at);
        at = next;
      }
      // No prices in the box.
      expect(box).not.toMatch(/\$\d/);
      for (const word of gone) {
        expect(html).not.toContain(word);
      }
    }
  });
});
