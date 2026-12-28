import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { POST as contact } from '@/app/api/advertise/inquiries/route';
import { POST as correct } from '@/app/api/directory/corrections/route';
import { POST as inquire } from '@/app/api/directory/inquiries/route';
import { GET as health } from '@/app/api/health/route';
import { isPublicIntakeOnly } from '@/lib/directory-mode';
import { publicFormHeaders } from '@/lib/public-intake-notice';
import { proxy } from '@/proxy';

const mock = vi.hoisted(() => ({
  rate: vi.fn(), correction: vi.fn(), contact: vi.fn(), inquiry: vi.fn(), metrics: vi.fn(),
  auth: vi.fn(), writes: vi.fn(), reads: vi.fn(), session: vi.fn(),
}));
vi.mock('@/lib/rate-limit', () => ({ checkRateLimit: mock.rate }));
vi.mock('@/lib/directory-correction-store', () => ({ storeCorrection: mock.correction }));
vi.mock('@/lib/directory-metrics.server', () => ({ recordDirectoryMetric: mock.metrics }));
vi.mock('@/lib/local-auth', () => ({ probeLocalAuth: mock.auth }));
vi.mock('@/lib/directory-database', async (load) => ({
  ...await load<typeof import('@/lib/directory-database')>(),
  probeDirectoryDatabase: mock.reads, probeLocalDirectoryWrites: mock.writes,
}));
vi.mock('@/lib/business-leads', async (load) => ({
  ...await load<typeof import('@/lib/business-leads')>(), submitBusinessInquiry: mock.inquiry,
}));
vi.mock('@/lib/advertise-inquiries', async (load) => ({
  ...await load<typeof import('@/lib/advertise-inquiries')>(), submitAdvertiseInquiry: mock.contact,
}));
vi.mock('@/lib/server-auth', async (load) => ({
  ...await load<typeof import('@/lib/server-auth')>(), getServerAuthFromRequest: mock.session,
}));

const origin = 'https://chinesearizona.com';
const forms = [
  { path: '/api/advertise/inquiries', send: contact, store: mock.contact,
    body: { kind: 'contact', name: 'Lee', contact: 'test@example.com', message: 'Please check a link.' }, status: 200 },
  { path: '/api/directory/corrections', send: correct, store: mock.correction,
    body: { slug: 'example', field: 'phone', note: 'Check the new number.' }, status: 201 },
  { path: '/api/directory/inquiries', send: inquire, store: mock.inquiry,
    body: { businessSlug: 'example', inquiryType: 'quote', name: 'Lee', email: 'test@example.com',
      message: 'Looking for a quote.', metrics: { surface: 'listing', source: 'direct', locale: 'en' } }, status: 200 },
];

function request(path: string, method = 'GET', body?: unknown, headers: Record<string, string> = {}) {
  return new NextRequest(origin + path, {
    method, body: JSON.stringify(body),
    headers: { host: 'chinesearizona.com', origin, ...publicFormHeaders('en', method === 'POST' && isPublicIntakeOnly()), ...headers },
  });
}

beforeEach(() => {
  vi.stubEnv('DIRECTORY_SOURCE', 'local');
  vi.stubEnv('DIRECTORY_PUBLIC_INTAKE_ONLY', '1');
  vi.stubEnv('NEXT_PUBLIC_SITE_URL', origin);
  vi.stubEnv('DIRECTORY_IMAGE_ROOT', '');
  vi.clearAllMocks();
  mock.rate.mockReturnValue(true);
  mock.correction.mockResolvedValue(true);
  mock.reads.mockResolvedValue({ ok: true, message: 'Ready.' });
  mock.writes.mockResolvedValue(true);
  mock.auth.mockResolvedValue(false);
});
afterEach(() => vi.unstubAllEnvs());

describe('Arizona public intake before account migration', () => {
  it.each(['snapshot', 'database', ''])('never changes the %s mode', (mode) => {
    vi.stubEnv('DIRECTORY_SOURCE', mode);
    expect(isPublicIntakeOnly()).toBe(false);
  });

  it('requires an exact opt-in and keeps the full local account gate by default', async () => {
    for (const value of [undefined, '0', 'true']) {
      vi.stubEnv('DIRECTORY_PUBLIC_INTAKE_ONLY', value);
      expect(isPublicIntakeOnly()).toBe(false);
      const response = await health();
      expect(response.status).toBe(503);
      expect((await response.json()).checks.accountService.required).toBe(true);
    }
  });

  it('requires database reads and write readiness, without querying an account service', async () => {
    const response = await health();
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      mode: 'local', publicIntakeOnly: true, readOnly: false,
      checks: {
        accountService: { ok: false, required: false },
        writes: { ok: true, required: true }, postgres: { ok: true, required: true },
      },
    });
    mock.writes.mockResolvedValueOnce(false);
    expect((await health()).status).toBe(503);
    mock.reads.mockResolvedValueOnce({ ok: false, message: 'Unavailable.' });
    expect((await health()).status).toBe(503);
    expect(mock.auth).not.toHaveBeenCalled();
  });

  it.each(['/', '/business', '/zh/business', '/contact', '/api/health', '/_next/static/example.js', '/ads.txt'])(
    'serves %s without carrying a prior session into the app', async (path) => {
      for (const method of ['GET', 'HEAD']) {
        const response = await proxy(request(path, method, undefined, { cookie: 'old=1', authorization: 'Bearer old' }));
        expect(response.status).toBe(200);
        expect(response.headers.get('x-middleware-request-cookie')).toBeNull();
        expect(response.headers.get('x-middleware-request-authorization')).toBeNull();
      }
    }
  );

  it.each(['/admin/inbox', '/en/dashboard', '/zh/admin', '/auth/v1/user', '/zh/auth/login',
    '/zh-TW/auth/confirm', '/profile/example', '/add-business', '/zh/advertise', '/shop', '/ads',
    '/newsletter/unsubscribe', '/%61dmin', '/zh/%61uth', '/api/auth/callback', '/api/report',
    '/api/directory/inquiries', '/api/analytics', '/api/health/extra', '/zh/api/admin'])(
    'holds private GET and HEAD paths before account refresh on %s', async (path) => {
      for (const method of ['GET', 'HEAD']) {
        const response = await proxy(request(path, method));
        expect(response.status).toBe(503);
        expect(response.headers.get('retry-after')).toBe('120');
        expect(response.headers.get('cache-control')).toContain('no-store');
        if (method === 'HEAD') expect(response.body).toBeNull();
      }
      expect(mock.session).not.toHaveBeenCalled();
    }
  );

  it.each(['', '/zh', '/en'])('offers only a general question link for paused Arizona advertising in %s', async (prefix) => {
    const path = prefix + '/advertise?plan=boost&email=private-token';
    const target = prefix === '/zh' ? '/zh' : '';
    const response = await proxy(request(path));
    expect(response.status).toBe(503);
    expect(response.headers.get('referrer-policy')).toBe('no-referrer');
    expect(response.headers.get('cache-control')).toContain('no-store');
    expect(response.headers.get('retry-after')).toBe('120');
    const html = await response.text();
    expect(html).toContain('href="' + target + '/contact#contact-message"');
    expect(html).toContain('href="' + target + '/business"');
    expect(html).toContain(target ? '<h1>廣告服務暫停受理</h1>' : '<h1>Advertising is paused</h1>');
    expect(html).toContain(target ? '不保證回覆' : 'reply is not guaranteed');
    expect(html).toContain(target ? '你不會收到自動確認信' : 'You will not receive an automatic confirmation email');
    expect(html).toContain(target ? '透過 Google 轉寄至本站負責人的私人 Gmail 信箱' : 'through Google to the directory owner’s private Gmail inbox');
    expect(html).not.toMatch(/private-token|boost|topic=|<form|mailto:|checkout/i);
    const head = await proxy(request(path, 'HEAD'));
    expect(head.status).toBe(503);
    expect(head.body).toBeNull();
    expect((await proxy(request(path, 'POST', {}))).status).toBe(503);
    expect(mock.session).not.toHaveBeenCalled();
  });

  it('does not add the contact link to other paused routes or other metros', async () => {
    for (const path of ['/ads', '/dashboard', '/advertise/checkout', '/zh/add-business']) {
      expect(await (await proxy(request(path))).text()).not.toContain('contact#contact-message');
    }
    const other = await proxy(request('/advertise', 'GET', undefined, { host: 'chineseaustin.com' }));
    expect(await other.text()).not.toContain('contact#contact-message');
  });

  it.each(['', '/zh'])('keeps the legacy owner page paused with a clean review option in %s', async (prefix) => {
    const response = await proxy(request(prefix + '/add-business?businessName=private-token&businessSlug=secret'));
    expect(response.status).toBe(503);
    expect(response.headers.get('referrer-policy')).toBe('no-referrer');
    const text = await response.text();
    expect(text).toContain('href="' + prefix + '/contact?topic=listing"');
    expect(text).not.toMatch(/private-token|secret|<form|mailto:/);
    expect(await (await proxy(request(prefix + '/advertise'))).text()).not.toContain('topic=listing');
    expect((await proxy(request(prefix + '/add-business', 'POST', {}))).status).toBe(503);
    expect((await proxy(request(prefix + '/contact?topic=listing', 'POST', {}))).status).toBe(503);
    expect(mock.session).not.toHaveBeenCalled();
  });

  it.each(['/api/auth/login', '/api/auth/session', '/auth/v1/token', '/api/newsletter/subscribe',
    '/api/business-claims', '/api/analytics', '/api/discover/articles', '/api/radar/unpublish',
    '/api/shop/webhooks/stripe', '/api/directory/ads/events', '/api/directory/contact-clicks',
    '/zh/api/directory/inquiries', '/api/directory/corrections/', '/api/health', '/contact', '/'])(
    'accepts no write on %s', async (path) => {
      expect((await proxy(request(path, 'POST', {}))).status).toBe(503);
    }
  );

  it('versions only public intake form requests', () => {
    expect(publicFormHeaders('zh', true)).toEqual({
      'Content-Type': 'application/json', 'x-locale': 'zh', 'x-intake-notice': 'gmail-v1',
    });
    expect(publicFormHeaders('en', false)).toEqual({ 'Content-Type': 'application/json', 'x-locale': 'en' });
  });

  for (const { path, send, body, store, status } of forms) {
    it('rejects old forms before saving on ' + path, async () => {
      for (const locale of ['en', 'zh']) {
        const stale = request(path, 'POST', body, { 'x-locale': locale });
        for (const version of [null, 'obsolete']) {
          if (version) stale.headers.set('x-intake-notice', version);
          else stale.headers.delete('x-intake-notice');
          for (const check of [proxy, send]) {
            const response = await check(stale);
            expect(response.status).toBe(409);
            const { message } = await response.json();
            expect(message).toContain(locale === 'zh' ? '訊息未儲存。請先複製' : 'Message not saved. Copy your message');
            expect(message).toContain(locale === 'zh' ? '重新載入頁面' : 'reload the page');
          }
        }
      }
      expect(mock.rate).not.toHaveBeenCalled();
      expect(store).not.toHaveBeenCalled();
    });

    it('stores a same-origin JSON submission for review on ' + path, async () => {
      expect((await proxy(request(path, 'POST', body))).status).toBe(200);
      for (const locale of ['en', 'zh']) {
        const response = await send(request(path, 'POST', body, { 'x-locale': locale, 'sec-fetch-site': 'same-origin' }));
        expect(response.status).toBe(status);
        const { message } = await response.json();
        const zh = locale === 'zh';
        expect(message).toContain(zh ? '已儲存' : 'Saved for review');
        expect(message).toContain(zh ? '你不會收到自動確認信' : 'You will not receive an automatic confirmation email');
        expect(message).toContain(zh ? '透過 Google 轉寄至本站負責人的私人 Gmail 信箱' : 'through Google to the directory owner’s private Gmail inbox');
        if (send === correct) {
          expect(message).toContain(zh ? '完整說明及所附來源連結' : 'full note and any source link');
        } else {
          expect(message).toContain(zh ? '聯絡方式、完整留言' : 'contact details, full message');
        }
        expect(message).toContain(zh ? '不保證回覆' : 'A reply is not guaranteed');
      }
      expect(store).toHaveBeenCalledTimes(2);
      expect(mock.metrics).not.toHaveBeenCalled();
    });

    if (send !== correct) {
      it('never confirms an unsaved autofilled message on ' + path, async () => {
        const filled = { ...body, company_website: 'https://example.com' };
        for (const locale of ['en', 'zh']) {
          const response = await send(request(path, 'POST', filled, { 'x-locale': locale }));
          expect(response.status).toBe(400);
          const { message } = await response.json();
          expect(message).toContain(locale === 'zh' ? '訊息未儲存' : 'Message not saved');
          expect(message).not.toMatch(/已儲存|Saved for review|example\.com/);
        }
        expect(store).not.toHaveBeenCalled();
        expect(mock.metrics).not.toHaveBeenCalled();
      });

      it('preserves the ordinary honeypot response on ' + path, async () => {
        vi.stubEnv('DIRECTORY_PUBLIC_INTAKE_ONLY', '0');
        const response = await send(request(path, 'POST', { ...body, company_website: 'https://example.com' }));
        expect(response.status).toBe(200);
        expect(store).not.toHaveBeenCalled();
      });
    }

    it('enforces the same route, origin, body and rate limits on ' + path, async () => {
      for (const method of ['PUT', 'PATCH', 'DELETE', 'OPTIONS']) {
        expect((await proxy(request(path, method))).status).toBe(503);
      }
      for (const [key, value] of [
        ['origin', 'https://example.com'], ['origin', 'null'], ['origin', ''],
        ['host', 'chineseaustin.com'], ['x-forwarded-host', 'chineseaustin.com'],
        ['sec-fetch-site', 'same-site'], ['content-type', 'text/plain'],
      ]) {
        const expected = key === 'content-type' ? 415 : 403;
        expect((await proxy(request(path, 'POST', body, { [key]: value }))).status).toBe(expected);
        expect((await send(request(path, 'POST', body, { [key]: value }))).status).toBe(expected);
      }
      expect((await send(request('/wrong-path', 'POST', body))).status).toBe(503);
      expect((await send(request(path, 'POST', { ...body, extra: 'x'.repeat(13000) }))).status).toBe(400);
      mock.rate.mockReturnValueOnce(false);
      expect((await send(request(path, 'POST', body))).status).toBe(429);
      expect(store).not.toHaveBeenCalled();
    });
  }

  it('requires a configured Arizona origin, even for matching third-party Origin and Host', async () => {
    const { path, body } = forms[0];
    const absent = request(path, 'POST', body);
    absent.headers.delete('origin');
    expect((await contact(absent)).status).toBe(403);
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', '');
    expect((await contact(request(path, 'POST', body))).status).toBe(503);
    const peer = 'chineseaustin.com';
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://' + peer);
    expect((await contact(request(path, 'POST', body, { origin: 'https://' + peer, host: peer }))).status).toBe(403);
    expect(mock.contact).not.toHaveBeenCalled();
  });

  it('keeps paid advertising out of the shared contact endpoint', async () => {
    for (const kind of ['advertise', undefined, 'CONTACT']) {
      expect((await contact(request(forms[0].path, 'POST', { ...forms[0].body, kind }))).status).toBe(503);
    }
    expect(mock.contact).not.toHaveBeenCalled();
  });
});
