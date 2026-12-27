// Run the reviewed production build once on a private loopback port before PM2
// touches the serving process. Use the app's own snapshot reader, holds, public
// visibility, health handlers and bilingual count checks. Never follow redirects.
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { buildSmokeChecks, runSmokeCheck } from '../smoke-dev.mjs';

const hostname = '127.0.0.1';
const secret = randomUUID();
const paths = ['/api/health', '/business', '/zh/business'];
const mode = process.env.DIRECTORY_SOURCE;

async function checkCandidate() {
  if (!['snapshot', 'local'].includes(mode)) throw new Error();
  // Runtime environment labels can change without rebuilding the app. Check
  // the deployment ID written during next build before trusting those labels.
  const manifest = JSON.parse(readFileSync('.next/routes-manifest.json', 'utf8'));
  if (process.env.GIT_SHA && manifest.deploymentId !== process.env.GIT_SHA) throw new Error();
  process.env.NODE_ENV = 'production';
  process.env.NEXT_TELEMETRY_DISABLED = '1';
  const { default: next } = await import('next');
  let handle;
  const server = createServer((req, res) => {
    if (!handle || req.headers['x-release-probe'] !== secret || req.method !== 'GET' || !paths.includes(req.url)) {
      res.writeHead(404).end();
      return;
    }
    delete req.headers['x-release-probe'];
    void handle(req, res).catch(() => res.destroy());
  });
  let app;
  try {
    server.listen(0, hostname);
    await once(server, 'listening');
    const { port } = server.address();
    const origin = `http://${hostname}:${port}`;
    app = next({ dev: false, hostname, port });
    await app.prepare();
    handle = app.getRequestHandler();
    const checks = buildSmokeChecks({
      SMOKE_BASE_URL: origin,
      SMOKE_SKIP_PUBLIC_DOMAINS: '1',
      SMOKE_EXPECTED_DIRECTORY_MODE: mode,
      DIRECTORY_SOURCE: mode,
      DIRECTORY_PUBLIC_INTAKE_ONLY: process.env.DIRECTORY_PUBLIC_INTAKE_ONLY || '0',
      SMOKE_EXPECTED_PUBLIC_INTAKE_ONLY: process.env.SMOKE_EXPECTED_PUBLIC_INTAKE_ONLY,
      SMOKE_MIN_DIRECTORY_COUNT: process.env.SMOKE_MIN_DIRECTORY_COUNT,
    });
    // The independently supplied smoke expectation must agree with the candidate
    // environment. Only its fixed anonymous intake checks can extend the GET list.
    for (const check of checks) {
      if (check.origin === origin && check.id?.startsWith('dev:intake-')) paths.push(check.path);
    }
    for (const path of paths) {
      const check = checks.find((c) => c.origin === origin && c.path === path);
      if (!check) throw new Error();
      const result = await runSmokeCheck(check, {
        expectedGitSha: process.env.GIT_SHA,
        timeoutMs: 20_000,
        userAgent: 'ChineseArizona synthetic release check',
        fetchImpl: (url, { signal, headers }) => fetch(url, {
          signal, redirect: 'manual', cache: 'no-store',
          headers: { ...headers, 'x-release-probe': secret, 'x-directory-test': 'synthetic', dnt: '1' },
        }),
      });
      if (!result.ok) throw new Error();
    }
  } finally {
    server.close();
    server.closeAllConnections();
    await app?.close();
  }
}

// Do not send paths, private data, response bodies or service errors to CI.
const timeout = setTimeout(() => process.exit(1), 90_000);
try {
  await checkCandidate();
} catch {
  console.error('Directory readiness check failed before activation.');
  process.exitCode = 1;
} finally {
  clearTimeout(timeout);
}
