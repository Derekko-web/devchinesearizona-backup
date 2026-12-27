import {
  closeSync, constants, existsSync, fstatSync, mkdirSync, openSync, readFileSync, readSync, writeFileSync,
} from 'node:fs';
import { dirname } from 'node:path';

export const defaultRuntimeLogPatterns = [
  /Failed to find Server Action/i,
  /Cloudflare[\s\S]*Error/i,
  /Unhandled|uncaught|fatal/i,
];

const END_SAMPLE_BYTES = 128;

function readJsonFile(path) {
  if (!existsSync(path)) {
    return null;
  }

  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    return null;
  }
}

function writeJsonFile(path, value) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`);
}

// Read the same private checkpoint bytes as before without loading the log.
// A short read indicates rotation during the sample. Do not advance its cursor.
function endingAt(fd, end, maximum) {
  const size = Math.min(end, maximum);
  if (!size) return Buffer.alloc(0);
  const bytes = Buffer.alloc(size);
  if (readSync(fd, bytes, 0, size, end - size) !== size) throw new Error('Log changed during sample.');
  return bytes;
}

function previousLogContentStillPresent(previous, state, fd) {
  if (previous.size > state.size) return false;
  if (typeof previous.endSample !== 'string') return previous.ino === state.ino;
  return endingAt(fd, previous.size, END_SAMPLE_BYTES).toString('base64') === previous.endSample;
}

export function readRuntimeLogAppend(logPath, statePath, options = {}) {
  const maxBytes = options.maxBytes ?? 6000;
  const previous = readJsonFile(statePath);
  const fd = existsSync(logPath) ? openSync(logPath, constants.O_RDONLY | constants.O_NONBLOCK) : null;
  try {
    const file = fd === null ? null : fstatSync(fd);
    if (file && !file.isFile()) throw new Error('Runtime log unavailable.');
    const size = file?.size ?? 0;
    const state = {
      checkedAt: new Date(options.now ?? Date.now()).toISOString(),
      endSample: endingAt(fd, size, END_SAMPLE_BYTES).toString('base64'),
      ino: file?.ino ?? null,
      mtimeMs: file?.mtimeMs ?? 0,
      path: logPath,
      size,
    };
    let append = '';
    if (file && previous?.path === logPath && Number.isSafeInteger(previous.size) && previous.size >= 0) {
      const start = previousLogContentStillPresent(previous, state, fd) ? previous.size : 0;
      append = endingAt(fd, size, Math.min(size - start, maxBytes)).toString('utf8');
    }
    writeJsonFile(statePath, state);
    return append;
  } finally {
    if (fd !== null) closeSync(fd);
  }
}

export function hasRuntimeLogPattern(log, patterns = defaultRuntimeLogPatterns) {
  return patterns.some((pattern) => pattern.test(log));
}
