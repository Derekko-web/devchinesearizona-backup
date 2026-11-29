import type { ReactNode } from 'react';
import { NextRequest } from 'next/server';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

// The owner's "Hide this listing" takes the listing off the site and keeps the
// row; it used to delete it for good (#582).

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode; [key: string]: unknown }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

type Call = { table: string; op: string; values?: unknown; id?: unknown };

function fakeDb(listing: { id: string; slug: string; owner_profile_id: string | null }) {
  const calls: Call[] = [];
  return {
    calls,
    client: {
      from(table: string) {
        const builder: Record<string, unknown> = {};
        let pending: Call | null = null;
        builder.select = () => builder;
        builder.maybeSingle = () => Promise.resolve({ data: listing, error: null });
        builder.update = (values: unknown) => {
          pending = { table, op: 'update', values };
          return builder;
        };
        builder.delete = () => {
          pending = { table, op: 'delete' };
          return builder;
        };
        builder.eq = (_column: string, value: unknown) => {
          if (pending) {
            pending.id = value;
            calls.push(pending);
            return Promise.resolve({ error: null });
          }
          return builder;
        };
        return builder;
      },
    },
  };
}

async function loadRoute(profile: { id: string; role: string }) {
  vi.resetModules();
  const db = fakeDb({ id: 'b-1', slug: 'lotus-dental', owner_profile_id: 'p-1' });
  vi.doMock('@/lib/api-auth', () => ({
    requireApiUser: vi.fn(async () => ({ response: null, profile })),
    withApiAuthSession: (response: Response) => response,
  }));
  vi.doMock('@/lib/rate-limit', () => ({ checkRateLimit: () => true }));
  vi.doMock('@/lib/supabase', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/supabase')>()),
    getSupabaseServiceClient: () => db.client,
  }));
  vi.doMock('@/lib/directory-cache', () => ({ invalidateDirectoryCache: vi.fn() }));
  const route = await import('@/app/api/directory/businesses/[slug]/route');
  return { DELETE: route.DELETE, db };
}

function request(locale = 'en') {
  return new NextRequest('http://127.0.0.1:3001/api/directory/businesses/lotus-dental', {
    method: 'DELETE',
    headers: { 'x-locale': locale },
  });
}

const params = { params: Promise.resolve({ slug: 'lotus-dental' }) };

afterEach(() => {
  vi.doUnmock('@/lib/api-auth');
  vi.doUnmock('@/lib/rate-limit');
  vi.doUnmock('@/lib/supabase');
  vi.doUnmock('@/lib/directory-cache');
});

describe('hiding a listing from the dashboard', () => {
  it('hides the owner’s listing and never deletes the row', async () => {
    const { DELETE, db } = await loadRoute({ id: 'p-1', role: 'business_owner' });
    const response = await DELETE(request(), params);

    expect(response.status).toBe(200);
    expect((await response.json()).message).toBe('Listing hidden. It no longer appears on the site.');
    expect(db.calls).toHaveLength(1);
    expect(db.calls[0]).toMatchObject({ table: 'businesses', op: 'update', id: 'b-1', values: { status: 'suppressed' } });
    expect(db.calls.some((call) => call.op === 'delete')).toBe(false);
  });

  it('refuses someone who does not own the listing', async () => {
    const { DELETE, db } = await loadRoute({ id: 'p-2', role: 'business_owner' });
    const response = await DELETE(request(), params);

    expect(response.status).toBe(400);
    expect((await response.json()).message).toBe('You cannot hide this business.');
    expect(db.calls).toHaveLength(0);
  });
});

describe('Hide this listing panel', () => {
  const business = { name: { en: 'Lotus Dental', zh: '蓮花牙醫' }, slug: 'lotus-dental', status: 'live' as const };

  it('explains that hiding keeps the listing, in English and Chinese', async () => {
    const { OwnedBusinessDeleteButton } = await import('@/components/directory/OwnedBusinessDeleteButton');

    const en = renderToStaticMarkup(<OwnedBusinessDeleteButton business={business} locale="en" />);
    expect(en).toContain('Hide this listing');
    expect(en).toContain('Hiding Lotus Dental takes it off the site. Its details and photos are kept');
    expect(en).not.toMatch(/delete/i);

    const zh = renderToStaticMarkup(<OwnedBusinessDeleteButton business={business} locale="zh" />);
    expect(zh).toContain('隱藏這筆商家');
    expect(zh).toContain('隱藏後，蓮花牙醫 不會再出現在網站上');
    expect(zh).not.toContain('刪除');
  });

  it('says a hidden listing is hidden and how to show it again, with no button', async () => {
    const { OwnedBusinessDeleteButton } = await import('@/components/directory/OwnedBusinessDeleteButton');
    const html = renderToStaticMarkup(
      <OwnedBusinessDeleteButton business={{ ...business, status: 'suppressed' }} locale="en" />
    );

    expect(html).toContain('This listing is hidden');
    expect(html).toContain('href="/contact"');
    expect(html).not.toContain('<button');
  });
});
