#!/usr/bin/env node
// Offline transfer from a reviewed Arizona worker mirror. This script never
// loads credentials, contacts an API, or updates a worker or existing snapshot.
const { createHash, randomUUID } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { MAX_PUBLIC_BYTES, InvalidSnapshot, check, project, validatePublicSnapshot } = require('./public_snapshot.cjs');

function verify(file) {
  check(fs.statSync(file).size <= MAX_PUBLIC_BYTES, 'Snapshot is too large');
  const bytes = fs.readFileSync(file);
  const data = JSON.parse(bytes);
  validatePublicSnapshot(data);
  return {
    published: data.articles.length,
    newest: data.articles.reduce((date, article) => date > article.publishedAt ? date : article.publishedAt, ''),
    sha256: createHash('sha256').update(bytes).digest('hex'),
  };
}

function exportSnapshot(input, output) {
  const store = JSON.parse(fs.readFileSync(input, 'utf8'));
  check(!store.kind && Array.isArray(store.candidates), 'Expected a private worker mirror');
  const snapshot = project(store);
  const temporary = path.join(path.dirname(output), `.radar-${randomUUID()}.tmp`);
  const file = fs.openSync(temporary, 'wx', 0o600);
  try {
    try {
      fs.writeFileSync(file, JSON.stringify(snapshot) + '\n');
      fs.fsyncSync(file);
    } finally {
      fs.closeSync(file);
    }
    const result = verify(temporary);
    // A hard link publishes atomically and refuses to overwrite an existing file.
    fs.linkSync(temporary, output);
    return { ...result, excluded: store.articles.length - result.published };
  } finally {
    fs.unlinkSync(temporary);
  }
}

function main([command, input, output, ...extra]) {
  if (command === 'verify' && input && !output) return verify(input);
  if (command === 'export' && input && output && !extra.length) return exportSnapshot(input, output);
  throw new InvalidSnapshot('Usage: export_public.cjs export <worker-mirror> <new-snapshot> | verify <snapshot>');
}

try {
  console.log(JSON.stringify(main(process.argv.slice(2))));
} catch (error) {
  // Input parse errors can contain excerpts of the private worker file.
  console.error(error instanceof InvalidSnapshot ? error.message : `Radar transfer failed (${error.code || 'invalid input'})`);
  process.exitCode = 1;
}
