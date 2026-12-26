import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import ChineseInbox from '@/app/[locale]/admin/inbox/page';
import EnglishInbox from '@/app/admin/inbox/page';
import { submitAdvertiseInquiry } from '@/lib/advertise-inquiries';
import { submitBusinessInquiry } from '@/lib/business-leads';
import { defaultSiteProfile } from '@/lib/site-config';
import { StaffInbox } from '@/views/staff-inbox';

const { staff, service, email } = vi.hoisted(() => ({
  staff: vi.fn(), service: vi.fn(), email: vi.fn(),
}));
vi.mock('@/lib/page-auth', () => ({ requireStaffPageContext: staff }));
vi.mock('@/lib/page-metadata', () => ({ adminMetadata: () => ({}) }));
vi.mock('@/lib/directory-database', () => ({ getDataServiceClient: service, isDataServiceConfigured: () => true }));
vi.mock('@/lib/email', () => ({
  isEmailConfigured: () => false, getAdminNotificationEmail: () => null, sendEmail: email,
}));

function fake(rows: unknown[] = [], error?: unknown) {
  const methods = {
    select: vi.fn(() => methods),
    order: vi.fn(() => methods),
    is: vi.fn(() => methods),
    range: vi.fn(() => Promise.resolve({ data: rows, error })),
    limit: vi.fn(() => Promise.resolve({ data: rows, error })),
    insert: vi.fn(() => methods),
    update: vi.fn(() => { throw new Error('receipt storage unavailable'); }),
    eq: vi.fn(() => methods),
    maybeSingle: async () => ({
      data: { id: 'b1', slug: 'test-realty', status: 'live', name_en: 'Test Realty', category: { slug: 'real-estate' } },
    }),
    single: async () => ({ data: { id: 'confirmed' }, error: null }),
  };
  service.mockReturnValue({ from: () => methods });
  return methods;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv('DIRECTORY_SOURCE', 'local');
  staff.mockResolvedValue({});
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('staff inbox', () => {
  it('requires server-side staff authorization on both routes before rendering private data', async () => {
    staff.mockRejectedValue(new Error('restricted'));
    await expect(EnglishInbox({ searchParams: Promise.resolve({}) })).rejects.toThrow('restricted');
    await expect(ChineseInbox({
      params: Promise.resolve({ locale: 'zh' }), searchParams: Promise.resolve({}),
    })).rejects.toThrow('restricted');
    expect(service).not.toHaveBeenCalled();
  });

  it('pages through stored messages without leaking backend diagnostics', async () => {
    const db = fake(Array.from({ length: 21 }, (_, n) => ({
      id: 'inquiry-' + n, site_key: 'arizona', plan_id: 'contact-form', name: 'Reader',
      message: 'Private request ' + (n + 20), contact: 'example@shop.test', business_name: '',
      created_at: '2026-05-01T08:12:29Z', notified_at: null, notify_error: 'sensitive provider error',
    })));
    const html = renderToStaticMarkup(await StaffInbox({ locale: 'en', search: { filter: 'unnotified', page: '2' } }));
    expect(db.range).toHaveBeenCalledWith(20, 40);
    expect(db.is).toHaveBeenCalledWith('notified_at', null);
    expect(html).toContain('Private request 20');
    expect(html).toContain('Private request 39');
    expect(html).not.toContain('Private request 40');
    expect(html).toContain('Email notification failed');
    expect(html).not.toContain('sensitive provider error');
    expect(html).toContain('page=3');
    expect(html).toContain('page=1');
    expect(html).toContain('Admin email notifications are off');
  });

  it('shows an outage instead of an empty inbox on failed reads in both tabs', async () => {
    fake([], { message: 'down' });
    for (const type of ['business', 'contact']) {
      const html = renderToStaticMarkup(await StaffInbox({ locale: 'zh', search: { type } }));
      expect(html).toContain('目前無法載入收件匣');
      expect(html).not.toContain('此頁沒有');
    }
  });

  it('does not encourage duplicate submissions when notification receipts fail after durable writes', async () => {
    const db = fake();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const input = {
      site: defaultSiteProfile, locale: 'en' as const,
      inquiry: { kind: 'contact' as const, contact: 'visitor@shop.test', businessName: 'Test', name: 'Reader', message: 'Private' },
    };
    await expect(submitAdvertiseInquiry(input)).resolves.toEqual({ id: 'confirmed', notified: false });
    await expect(submitBusinessInquiry({
      businessSlug: 'test-realty', inquiryType: 'question', name: 'Reader', email: 'visitor@shop.test',
      message: 'Question for business', locale: 'en',
    })).resolves.toEqual({ id: 'confirmed', notified: false });
    expect(db.insert).toHaveBeenCalledTimes(2);
    expect(email).not.toHaveBeenCalled();
  });

  it('never submits a contact or listing inquiry in read-only mode', async () => {
    vi.stubEnv('DIRECTORY_SOURCE', 'snapshot');
    await expect(submitAdvertiseInquiry({
      site: defaultSiteProfile, locale: 'zh',
      inquiry: { kind: 'contact', contact: 'reader@shop.test', businessName: 'Test', name: 'Reader' },
    })).rejects.toMatchObject({ status: 503 });
    await expect(submitBusinessInquiry({
      businessSlug: 'test-realty', inquiryType: 'question', name: 'Reader', email: 'visitor@shop.test',
      message: 'Question for business', locale: 'en',
    })).rejects.toMatchObject({ status: 503 });
    expect(service).not.toHaveBeenCalled();
  });
});
