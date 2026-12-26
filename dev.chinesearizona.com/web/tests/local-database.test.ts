import { chmodSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { GET } from '@/app/api/health/route';
import { getDataServiceClient, getPublicDataClient, isDataServiceConfigured, probeDirectoryDatabase } from '@/lib/directory-database';

let directory: string;
let socket: string;
let server: http.Server | undefined;

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'ca-'));
  socket = join(directory, 'db');
  vi.stubEnv('DIRECTORY_SOURCE', 'local');
  vi.stubEnv('LOCAL_AUTH_PORT', undefined);
  vi.stubEnv('NEXT_PUBLIC_AUTH_ORIGIN', undefined);
  vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://chinesearizona.com');
  vi.stubEnv('DIRECTORY_REST_SOCKET', socket);
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://previous-host.invalid');
  vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'unused-in-local-mode');
});

afterEach(async () => {
  if (server) {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server!.close(() => resolve()));
    server = undefined;
  }
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  rmSync(directory, { recursive: true, force: true });
});

async function listen(handler: http.RequestListener) {
  server = http.createServer(handler);
  await new Promise<void>((resolve, reject) => server!.once('error', reject).listen(socket, resolve));
  chmodSync(socket, 0o600);
}

describe('local PostgreSQL transport', () => {
  it('requires an existing owner-only socket, never a TCP address or a fallback service', async () => {
    const network = vi.fn();
    vi.stubGlobal('fetch', network);
    expect(getDataServiceClient()).toBeNull();
    expect(getPublicDataClient()).toBeNull();
    expect(isDataServiceConfigured()).toBe(false);
    writeFileSync(socket, 'not a socket');
    expect(getDataServiceClient()).toBeNull();
    vi.stubEnv('DIRECTORY_REST_SOCKET', 'https://external.example');
    expect(getDataServiceClient()).toBeNull();
    const health = await GET();
    expect(health.status).toBe(503);
    expect(await health.text()).not.toContain('previous-host');
    expect(network).not.toHaveBeenCalled();
  });

  it('rejects a shared directory or socket', async () => {
    await listen((_, response) => response.end());
    chmodSync(directory, 0o755);
    expect(isDataServiceConfigured()).toBe(false);
    chmodSync(directory, 0o700);
    chmodSync(socket, 0o660);
    expect(isDataServiceConfigured()).toBe(false);
  });

  it('probes a listing and sends JSON writes only to the private socket', async () => {
    const seen: { url?: string; body: string; headers: http.IncomingHttpHeaders }[] = [];
    await listen((req, res) => {
      let body = '';
      req.on('data', (data) => { body += data; });
      req.on('end', () => {
        seen.push({ url: req.url, headers: req.headers, body });
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(req.url?.includes('directory_write_ready') ? 'true' : '[{"slug":"test"}]');
      });
    });
    vi.stubEnv('LOCAL_AUTH_PORT', '44888');
    vi.stubEnv('NEXT_PUBLIC_AUTH_ORIGIN', 'https://chinesearizona.com');
    const auth = vi.fn(async () => Response.json({ name: 'GoTrue' }));
    vi.stubGlobal('fetch', auth);
    const response = await GET();
    expect(auth).toHaveBeenCalledWith('http://127.0.0.1:44888/health', expect.any(Object));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ ok: true, mode: 'local', readOnly: false, checks: { postgres: { ok: true }, accountService: { required: true, ok: true } } });
    const client = getDataServiceClient();
    expect(client).toBeTruthy();
    const result = await client!.from('businesses').insert({ slug: 'test' }).select('slug');
    expect(result.error).toBeNull();
    expect(seen.some((r) => r.url?.includes('directory_write_ready'))).toBe(true);
    seen.splice(seen.findIndex((r) => r.url?.includes('directory_write_ready')), 1);
    expect(seen).toHaveLength(2);
    expect(seen[0].url).toContain('status=eq.live');
    expect(seen[1].body).toEqual('{"slug":"test"}');
    expect(seen[1].headers.authorization).toBeUndefined();
    expect(seen[1].headers.apikey).toBeUndefined();
    expect(JSON.stringify(seen)).not.toContain('unused-in-local-mode');
  });

  it.each([undefined, 'https://different.example', 'https://chinesearizona.com'])(
    'rejects an unconfigured, mismatched or unavailable account service (%s) with healthy data',
    async (origin) => {
      await listen((request, res) => {
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(request.url?.includes('directory_write_ready') ? 'true' : '[{"slug":"test"}]');
      });
      vi.stubEnv('NEXT_PUBLIC_AUTH_ORIGIN', origin);
      if (origin) vi.stubEnv('LOCAL_AUTH_PORT', '44888');
      const auth = vi.fn(async () => Response.json({ name: 'unavailable' }, { status: 503 }));
      vi.stubGlobal('fetch', auth);

      const response = await GET();
      expect(response.status).toBe(503);
      expect(await response.json()).toMatchObject({ ok: false, checks: {
        postgres: { ok: true }, writes: { ok: true }, accountService: { required: true, ok: false },
      } });
      expect(auth).toHaveBeenCalledTimes(origin === 'https://chinesearizona.com' ? 1 : 0);
    }
  );

  it('fails readiness when reads still work but write grants or review migrations are missing', async () => {
    await listen((req, res) => {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(req.url?.includes('directory_write_ready') ? 'false' : '[{"slug":"test"}]');
    });
    const response = await GET();
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({ ok: false, checks: {
      postgres: { ok: true }, writes: { ok: false, required: true },
    } });
  });

  it('does not follow redirects or publish the configured path', async () => {
    await listen((_, res) => {
      res.writeHead(302, { Location: 'http://unexpected.invalid' });
      res.end();
    });
    const probe = await probeDirectoryDatabase();
    expect(probe.ok).toBe(false);
    expect(probe.message).not.toContain(socket);
  });
});
