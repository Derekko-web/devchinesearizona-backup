// Called from the verified release's web directory. Never source an environment
// file in a shell or forward its contents to npm, PM2, or the workflow log.
import { linkSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { parseEnv } from 'node:util';

const keys = ['DIRECTORY_SOURCE', 'SMOKE_EXPECTED_DIRECTORY_MODE', 'SMOKE_MIN_DIRECTORY_COUNT', 'DIRECTORY_PUBLIC_INTAKE_ONLY'];
const modes = ['', 'database', 'local', 'snapshot'];

function checked(source, expected, minimum, intake = '') {
  if (intake !== '' && (source !== 'local' || intake !== '1')) throw new Error();
  if (!modes.includes(source) || !modes.includes(expected)) throw new Error();
  // An expectation can block activation. It can never select a data source.
  if (expected && expected !== (source || 'database')) throw new Error();
  if (typeof minimum !== 'string' || (minimum &&
    (!/^[1-9]\d*$/.test(minimum) || !Number.isSafeInteger(Number(minimum))))) {
    throw new Error();
  }
  return { source, mode: expected || source || (minimum ? 'database' : ''), minimum, ...(intake ? { intake } : {}) };
}

function configured() {
  const selected = {};
  // Both web services use NODE_ENV=production. Do not inherit settings from
  // the SSH login shell, a different release or the failed deploy's smoke.
  for (const path of ['.env.production.local', '.env.local', '.env.production', '.env']) {
    let contents;
    try {
      contents = readFileSync(path, 'utf8');
    } catch (error) {
      if (error.code === 'ENOENT') continue;
      throw error;
    }
    const parsed = parseEnv(contents);
    for (const key of keys) selected[key] ??= parsed[key];
  }
  return checked(...keys.map((key) => selected[key] ?? ''));
}

function saved(file) {
  const { source, mode, minimum, intake } = JSON.parse(readFileSync(file, 'utf8'));
  return checked(source, mode, minimum, intake);
}

function resolve(action, file) {
  if (action === 'restore') return saved(file);
  const settings = configured();
  // Never replace a known release's rollback settings, even on a rebuild.
  let existing;
  try {
    existing = saved(file);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  if (existing && JSON.stringify(existing) !== JSON.stringify(settings)) throw new Error();
  if (action === 'prepare') return settings;
  if (action === 'record') {
    const built = checked(...keys.map((key) => process.env[key] ?? ''));
    if (JSON.stringify(built) !== JSON.stringify(settings)) throw new Error();
    if (existing) return settings;
    mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
    const candidate = file + '.' + process.pid;
    writeFileSync(candidate, JSON.stringify(settings) + '\n', { mode: 0o600, flag: 'wx' });
    // Publish atomically without clobbering a record created concurrently.
    try {
      linkSync(candidate, file);
    } finally {
      unlinkSync(candidate);
    }
    return settings;
  }
  if (action === 'activate' && existing) {
    return settings;
  }
  throw new Error();
}

try {
  const { source, mode, minimum, intake } = resolve(process.argv[2], process.argv[3]);
  // The only values read by bash are literals from a fixed allowlist or digits.
  process.stdout.write([source, mode, minimum, ...(intake ? [intake] : [])].join('|') + '\n');
} catch {
  console.error('Directory release settings missing, invalid, or changed since build. Check the approved source, expected mode and minimum count.');
  process.exitCode = 1;
}
