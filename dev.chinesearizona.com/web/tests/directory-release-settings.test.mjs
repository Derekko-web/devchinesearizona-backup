import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const script = path.resolve('scripts/directory/release-settings.mjs');
let cwd;
let record;

beforeEach(() => {
  cwd = mkdtempSync(path.join(tmpdir(), 'directory-release-'));
  record = path.join(cwd, 'runtime', 'settings.json');
});

afterEach(() => rmSync(cwd, { recursive: true, force: true }));

function set(contents, file = '.env.local') {
  writeFileSync(path.join(cwd, file), contents);
}

function run(action, env = {}) {
  return spawnSync(process.execPath, [script, action, record], { cwd, encoding: 'utf8', env });
}

describe('deployment directory settings', () => {
  it('binds intake-only operation to the local release and rollback', () => {
    const env = { DIRECTORY_SOURCE: 'local', DIRECTORY_PUBLIC_INTAKE_ONLY: '1' };
    set('DIRECTORY_SOURCE=local\nDIRECTORY_PUBLIC_INTAKE_ONLY=1');
    expect(run('prepare').stdout).toBe('local|local||1\n');
    expect(run('record', env).status).toBe(0);
    set('DIRECTORY_SOURCE=local');
    expect(run('activate').status).not.toBe(0);
    expect(run('restore').stdout).toBe('local|local||1\n');
    set('DIRECTORY_SOURCE=snapshot\nDIRECTORY_PUBLIC_INTAKE_ONLY=1');
    expect(run('prepare').status).not.toBe(0);
  });

  it('honors production Next file order, comments and quotes without running commands or exposing secrets', () => {
    set("export DIRECTORY_SOURCE='snapshot' # selected\r\n", '.env.production.local');
    set('DIRECTORY_SOURCE=local\nSMOKE_MIN_DIRECTORY_COUNT="18"\nSECRET=$(touch leaked)\n');
    set('SMOKE_MIN_DIRECTORY_COUNT=99\n', '.env.production');
    set('SMOKE_EXPECTED_DIRECTORY_MODE=snapshot\n', '.env');
    const result = run('prepare', { DIRECTORY_SOURCE: 'database', SMOKE_MIN_DIRECTORY_COUNT: '1' });
    expect(result.status).toBe(0);
    expect(result.stdout).toBe('snapshot|snapshot|18\n');
    expect(result.stderr).toBe('');
    expect(existsSync(path.join(cwd, 'leaked'))).toBe(false);
  });

  it.each([
    ['', '||'],
    ['DIRECTORY_SOURCE=local', 'local|local|'],
    ['DIRECTORY_SOURCE=snapshot', 'snapshot|snapshot|'],
    ['SMOKE_EXPECTED_DIRECTORY_MODE=database', '|database|'],
    ['SMOKE_MIN_DIRECTORY_COUNT=75', '|database|75'],
  ])('keeps defaults and never assigns an expected mode to the runtime for %s', (contents, result) => {
    set(contents);
    expect(run('prepare').stdout).toBe(result + '\n');
  });

  it.each([
    'DIRECTORY_SOURCE=$(touch leaked)',
    'SMOKE_EXPECTED_DIRECTORY_MODE=local',
    'DIRECTORY_SOURCE=local\nSMOKE_EXPECTED_DIRECTORY_MODE=snapshot',
    'DIRECTORY_SOURCE=snapshot\nSMOKE_MIN_DIRECTORY_COUNT=0',
    'SMOKE_MIN_DIRECTORY_COUNT=1e3',
    'SMOKE_MIN_DIRECTORY_COUNT=9007199254740992',
    'SMOKE_MIN_DIRECTORY_COUNT="100|malicious"',
    'SMOKE_MIN_DIRECTORY_COUNT=\${SECRET}',
    'SMOKE_MIN_DIRECTORY_COUNT=DO_NOT_LOG_ME',
  ])('rejects invalid settings without printing file contents (%#)', (contents) => {
    set(contents + '\nSECRET=DO_NOT_LOG_ME');
    const result = run('prepare');
    expect(result.status).not.toBe(0);
    expect(result.stdout).toBe('');
    expect(result.stderr).not.toContain('DO_NOT_LOG_ME');
    expect(existsSync(path.join(cwd, 'leaked'))).toBe(false);
    expect(existsSync(record)).toBe(false);
  });

  it('keeps an existing record immutable even if settings change after prepare', () => {
    const env = { DIRECTORY_SOURCE: 'snapshot', SMOKE_MIN_DIRECTORY_COUNT: '25' };
    set('DIRECTORY_SOURCE=snapshot\nSMOKE_MIN_DIRECTORY_COUNT=25');
    expect(run('record', env).status).toBe(0);
    const original = readFileSync(record, 'utf8');
    expect(run('record', env).status).toBe(0);
    expect(run('activate').status).toBe(0);
    set('DIRECTORY_SOURCE=local\nSMOKE_MIN_DIRECTORY_COUNT=25');
    expect(run('prepare').status).toBe(1);
    expect(run('record', { ...env, DIRECTORY_SOURCE: 'local' }).status).toBe(1);
    expect(run('restore').stdout).toBe('snapshot|snapshot|25\n');
    expect(readFileSync(record, 'utf8')).toBe(original);
  });

  it('restores only the snapshot selector after shared settings change, leaving its path private', () => {
    const privatePath = 'DIRECTORY_SNAPSHOT_PATH=/private/DO_NOT_LOG_ME';
    set('DIRECTORY_SOURCE=snapshot\nSMOKE_MIN_DIRECTORY_COUNT=29\n' + privatePath);
    expect(run('record', { DIRECTORY_SOURCE: 'snapshot', SMOKE_MIN_DIRECTORY_COUNT: '29' }).status).toBe(0);
    set('DIRECTORY_SOURCE=local\nSMOKE_EXPECTED_DIRECTORY_MODE=local\n' + privatePath);
    const restored = run('restore');
    expect(restored.status).toBe(0);
    expect(restored.stdout).toBe('snapshot|snapshot|29\n');
    expect(restored.stderr + readFileSync(record, 'utf8')).not.toContain('DO_NOT_LOG_ME');
    expect(readFileSync(path.join(cwd, '.env.local'), 'utf8')).toContain(privatePath);
  });

  it('checks for mid-build changes and validates a restored record before returning values to bash', () => {
    const built = { DIRECTORY_SOURCE: 'local', SMOKE_MIN_DIRECTORY_COUNT: '99' };
    set('DIRECTORY_SOURCE=snapshot\nSMOKE_MIN_DIRECTORY_COUNT=99');
    expect(run('record', built).status).not.toBe(0);
    expect(existsSync(record)).toBe(false);
    set('DIRECTORY_SOURCE=local\nSMOKE_MIN_DIRECTORY_COUNT=99\nSECRET=DO_NOT_LOG_ME');
    expect(run('record', built).status).toBe(0);
    expect(readFileSync(record, 'utf8')).not.toContain('DO_NOT_LOG_ME');
    set('DIRECTORY_SOURCE=local\nSMOKE_MIN_DIRECTORY_COUNT=100');
    expect(run('activate').status).not.toBe(0);
    expect(run('restore').stdout).toBe('local|local|99\n');
    writeFileSync(record, JSON.stringify({ source: 'local', mode: 'local', minimum: '77\nmalicious' }));
    expect(run('restore').status).not.toBe(0);
    expect(run('restore').stdout).toBe('');
  });
});
