import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { Business } from '@/lib/types';

// Owner dashboard on a phone (#631): the listing and its tools first, counters
// once, one way to add a business, the plan offer once after the tools.

const state = vi.hoisted(() => ({
  businesses: [] as unknown[],
  pendingClaims: [] as unknown[],
  leadCounts: [] as unknown[],
  inquiries: [] as unknown[],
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

vi.mock('next/navigation', () => ({
  usePathname: () => '/zh/dashboard',
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
}));

vi.mock('@/lib/server-auth', () => ({
  getServerUserFromCookies: async () => ({ id: 'user-1', email: 'owner@example.com' }),
}));

vi.mock('@/lib/profile-auth', () => ({
  ensureProfileForAuthUser: async () => ({ id: 'profile-1', slug: 'owner-1', name: 'Funnel Test', role: 'business_owner' }),
}));

vi.mock('@/lib/supabase', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/supabase')>()),
  isSupabaseConfigured: () => true,
  isSupabaseServiceConfigured: () => true,
}));

vi.mock('@/lib/directory', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/directory')>()),
  getDirectoryBusinesses: async () => state.businesses,
}));

vi.mock('@/lib/directory-ads', () => ({
  getDirectoryAdCampaignsForOwnerBusinesses: async () => new Map(),
}));

vi.mock('@/lib/business-leads', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/business-leads')>()),
  getBusinessLeadCounts: async () => state.leadCounts,
  getRecentBusinessInquiries: async () => state.inquiries,
}));

vi.mock('@/lib/listing-plans', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/listing-plans')>()),
  confirmListingPlanCheckoutForProfile: async () => undefined,
  getListingPlanAvailability: async () => ({ mode: 'live' }),
  getListingPlanStatesForOwnerBusinesses: async (businesses: Business[]) =>
    new Map(
      businesses.map((business) => [
        business.id,
        [
          { planId: 'enhanced-listing', foundingPrice: true, soldOut: false },
          { planId: 'sponsored-category', foundingPrice: true, soldOut: false },
        ],
      ])
    ),
}));

vi.mock('@/lib/directory-moderation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/directory-moderation')>()),
  getPendingBusinessClaimsForProfile: async () => state.pendingClaims,
}));

vi.mock('@/lib/directory-owner', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/directory-owner')>()),
  getStoredBusinessBasics: async () => new Map(),
}));

const listing: Business = {
  id: 'b-1',
  slug: 'lotus-kitchen',
  name: { en: 'Lotus Kitchen', zh: '蓮花小館' },
  categorySlug: 'dining',
  city: 'Chandler',
  region: 'East Valley',
  address: '100 Main St',
  phone: '(480) 555-0100',
  gallery: [],
  shortDescription: { en: 'Noodles.', zh: '麵食。' },
  description: { en: 'Noodles.', zh: '麵食。' },
  services: [],
  languages: ['English', 'Mandarin'],
  searchAliases: [],
  verified: true,
  bilingual: true,
  newcomerFriendly: false,
  sponsored: false,
  featured: false,
  rating: 0,
  reviewCount: 0,
  lastUpdated: '2026-11-01T00:00:00.000Z',
  status: 'live',
  verificationState: 'claimed',
  hours: [],
  ownerProfileSlug: 'owner-1',
};

async function dashboard(locale: 'en' | 'zh' = 'zh') {
  const { DashboardPageView } = await import('@/views/dashboard-page');
  return renderToStaticMarkup(await DashboardPageView({ locale }));
}

function count(html: string, text: string) {
  return html.split(text).length - 1;
}

beforeEach(() => {
  state.businesses = [listing];
  state.pendingClaims = [];
  state.leadCounts = [];
  state.inquiries = [];
});

describe('owner dashboard (#631)', () => {
  it('puts the listing first: name, public link, then basics, photos, bilingual details and hide, then plans once', async () => {
    const html = await dashboard();
    const order = [
      '>蓮花小館</h3>',
      'href="/zh/business/lotus-kitchen"',
      'id="basics-lotus-kitchen"',
      'id="photos-lotus-kitchen"',
      'id="bilingual-lotus-kitchen"',
      'id="hide-lotus-kitchen"',
      'id="plans-lotus-kitchen"',
      'href="/zh/add-business"',
    ].map((marker) => html.indexOf(marker));

    expect(order.every((index) => index > -1)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    // The only listing is open on arrival.
    expect(html).toMatch(/<details id="listing-lotus-kitchen" open=""/);
  });

  it('shows one claim entry, one plan offer and no counter blocks', async () => {
    const html = await dashboard();

    expect(count(html, 'href="/zh/add-business"')).toBe(1);
    expect(count(html, 'data-testid="listing-plan-panel"')).toBe(1);
    expect(html).toContain('創始商家價格');
    for (const gone of ['今天從這裡開始', '目前概況', '近期評論', '待認領符合項', '保持商家頁面可用', '下一步：讓更多客人找到']) {
      expect(html).not.toContain(gone);
    }
  });

  it('says once that there are no leads yet, and shows counts and inquiries when there are', async () => {
    const quiet = await dashboard();
    expect(count(quiet, '本月還沒有客人透過商家頁聯絡你')).toBe(1);
    expect(quiet).not.toContain('data-testid="listing-lead-counts"');

    state.leadCounts = [
      { businessId: 'b-1', slug: 'lotus-kitchen', name: listing.name, claimed: true, callClicks: 2, websiteClicks: 0, directionsClicks: 1, inquiries: 1 },
    ];
    state.inquiries = [
      {
        id: 'i-1',
        inquiryType: 'question',
        name: 'Amy Lin',
        email: 'amy@example.com',
        message: '請問週末有營業嗎？',
        createdAt: '2026-11-25T18:00:00Z',
        business: { slug: 'lotus-kitchen', name: listing.name },
      },
    ];
    const busy = await dashboard();
    expect(busy).not.toContain('本月還沒有客人透過商家頁聯絡你');
    expect(busy).toContain('本月有 2 人點擊撥打你的電話');
    expect(busy).toContain('最近的詢價（1）');
    expect(busy).toContain('請問週末有營業嗎？');
    expect(busy.indexOf('id="inquiries-lotus-kitchen"')).toBeLessThan(busy.indexOf('id="basics-lotus-kitchen"'));
  });

  it('shows a claim under review first, with the review time, and nothing that looks empty', async () => {
    state.businesses = [];
    state.pendingClaims = [{ id: 'c-1', businessName: 'Golden Dragon', createdAt: '2026-11-27T18:00:00.000Z' }];
    const html = await dashboard();

    expect(html.indexOf('你的認領正在審核中')).toBeGreaterThan(html.indexOf('商家後台'));
    expect(html).toContain('通常在一個工作天內完成');
    expect(html).not.toContain('目前還沒有可管理的商家');
    expect(count(html, 'href="/zh/add-business"')).toBe(1);
    expect(html.indexOf('href="/zh/add-business"')).toBeGreaterThan(html.indexOf('你的認領正在審核中'));
  });

  it('with nothing yet, says so once and offers one way to claim', async () => {
    state.businesses = [];
    const html = await dashboard('en');

    expect(count(html, 'No managed listings yet')).toBe(1);
    expect(count(html, 'href="/add-business"')).toBe(1);
    expect(html).not.toContain('Leads will show here');
  });
});
