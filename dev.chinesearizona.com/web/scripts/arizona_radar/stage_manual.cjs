#!/usr/bin/env node
// Offline Arizona editorial review. Never write to the worker, public tree or an existing file.
const { createHash, randomUUID } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { isIP } = require('node:net');
const { inferSourceTypeFromUrl, normalizeCanonicalUrl, normalizeRadarHeroImageUrl } = require('./core.cjs');
const { MAX_PUBLIC_BYTES, InvalidSnapshot, check, project, validatePublicSnapshot } = require('./public_snapshot.cjs');

const MAX_STORY_BYTES = 256 * 1024;
const digest = (bytes) => createHash('sha256').update(bytes).digest('hex');
const encode = (value) => Buffer.from(JSON.stringify(value) + '\n');

function fields(value, names) {
  check(value && typeof value === 'object' && !Array.isArray(value) &&
    Object.keys(value).length === names.length && names.every((key) => Object.hasOwn(value, key)),
  'Unexpected or missing editorial fields');
}

function text(value) {
  check(typeof value === 'string' && value.length && value === value.trim() && !/\p{Cc}/u.test(value),
    'Expected nonempty plain text');
}

function bilingual(value) {
  fields(value, ['en', 'zh']);
  text(value.en);
  text(value.zh);
  // Match the localization layer's translation trigger. Staged copy must stand on its own.
  check(/[a-z]/i.test(value.en) && !/[\u3400-\u9fff\u3040-\u30ff]/u.test(value.en) &&
    /\p{Script=Han}/u.test(value.zh) && value.zh !== value.en, 'Expected distinct English and Chinese copy');
}

function dated(value, latest) {
  check(typeof value === 'string' && /^\d{4}-/.test(value) && Date.parse(value) <= latest &&
    new Date(value).toISOString() === value, 'Expected a real UTC timestamp in chronological order');
  return Date.parse(value);
}

function originalUrl(value) {
  text(value);
  check(normalizeCanonicalUrl(value) === value, 'Expected a canonical public URL');
  const { protocol, hostname, pathname, port, search } = new URL(value);
  check(protocol === 'https:' && !port && !search && pathname !== '/' && hostname.includes('.') &&
    !hostname.endsWith('.') && !isIP(hostname) && inferSourceTypeFromUrl(value) !== 'social_signal',
  'Expected a direct HTTPS source without tracking, social signals or query parameters');
}

function reviewedArticle(story, articles) {
  fields(story, ['version', 'site', 'slug', 'lane', 'title', 'excerpt', 'body', 'publishedAt', 'sources', 'media', 'review']);
  check(story.version === 1 && story.site === 'arizona', 'Expected an Arizona editorial submission');
  check(['housing', 'chinese', 'openings', 'community', 'official'].includes(story.lane), 'Invalid editorial lane');
  text(story.slug);
  bilingual(story.title);
  bilingual(story.excerpt);
  check(Array.isArray(story.body) && story.body.length, 'Expected a story');
  story.body.forEach(bilingual);

  const { review, media, sources, publishedAt } = story;
  const required = ['humanWritten', 'bilingualCopyChecked', 'arizonaRelevanceChecked', 'sourcesAndDatesChecked', 'imageAndRightsChecked'];
  fields(review, ['reviewerRef', 'reviewedAt', ...required]);
  text(review.reviewerRef);
  check(required.every((key) => review[key] === true), 'Incomplete human review');
  const publication = dated(publishedAt, dated(review.reviewedAt, Date.now()));
  check(Array.isArray(sources) && sources.length && sources[0]?.publishedAt === publishedAt,
    'Publication must match the dated original source');
  for (const source of sources) {
    fields(source, ['name', 'type', 'label', 'url', 'publishedAt']);
    text(source.name);
    check(['local_media', 'official_data', 'airport_newsroom', 'corporate_newsroom'].includes(source.type),
      'Expected an original source');
    bilingual(source.label);
    originalUrl(source.url);
    dated(source.publishedAt, publication);
  }
  fields(media, ['url', 'credit', 'rights', 'evidenceRef']);
  text(media.credit);
  text(media.evidenceRef);
  originalUrl(media.url);
  check(['owned', 'licensed', 'public_domain'].includes(media.rights) &&
    normalizeRadarHeroImageUrl(media.url) === media.url && /\.(?:jpe?g|png|webp|avif)$/i.test(media.url),
  'Expected a usable image with cleared rights');
  check(new Set([...sources.map(({ url }) => url), media.url]).size === sources.length + 1,
    'Repeated source or image');

  const primary = sources[0];
  const sameStory = (old) => old.sourceUrl === primary.url ||
    ['en', 'zh'].some((lang) => old.title[lang].toLowerCase() === story.title[lang].toLowerCase() ||
      old.body.map((p) => p[lang]).join(' ') === story.body.map((p) => p[lang]).join(' '));
  check(!articles.some(sameStory), 'Source, title or copy already archived');
  return {
    id: 'manual-' + story.slug, slug: story.slug, lane: story.lane,
    title: story.title, excerpt: story.excerpt, body: story.body, heroImage: media.url,
    category: 'news', freshnessTier: 'weekly', sourcePolicy: 'summary_link',
    sourceName: primary.name, sourceType: primary.type, sourceUrl: primary.url,
    sourceLinks: [
      ...sources.map(({ label, url, name }) => ({ label, url, source: name })),
      { label: { en: 'Image credit', zh: '圖片來源' }, url: media.url, source: media.credit },
    ],
    publishedAt, updatedAt: publishedAt, lastCheckedAt: review.reviewedAt,
    aiGeneratedSummary: false, isPublished: true,
  };
}

function prepare(baseBytes, storyBytes) {
  const base = JSON.parse(baseBytes);
  validatePublicSnapshot(base);
  const story = JSON.parse(storyBytes);
  const addition = reviewedArticle(story, base.articles);
  const snapshot = project({ ...base, articles: [...base.articles, addition] });
  check(snapshot.articles.length === base.articles.length + 1, 'Article did not pass public projection');
  validatePublicSnapshot(snapshot);
  check(encode(snapshot).length <= MAX_PUBLIC_BYTES, 'Candidate archive is too large');
  return {
    kind: 'private-arizona-editorial-stage', version: 1,
    baseSha256: digest(baseBytes), submissionSha256: digest(storyBytes),
    review: story.review, sources: story.sources, media: story.media, snapshot,
  };
}

function privatePaths(files) {
  const dir = fs.realpathSync(path.dirname(files[0]));
  const stat = fs.statSync(dir);
  check(stat.isDirectory() && stat.uid === process.getuid() && !(stat.mode & 0o077),
    'Use an owner-only staging directory');
  const checkout = path.resolve(__dirname, '../../../..');
  const runtime = process.env.CHINESEARIZONA_RUNTIME_DATA_ROOT;
  for (const root of [checkout, runtime].filter(Boolean)) {
    const real = fs.existsSync(root) ? fs.realpathSync(root) : path.resolve(root);
    check(dir !== real && !dir.startsWith(real + path.sep), 'Keep staging outside checkout and runtime');
  }
  const stores = [process.env.RADAR_STORE_PATH, process.env.RADAR_STORE_PATH_ARIZONA,
    process.env.RADAR_PUBLIC_STORE_PATH_ARIZONA].filter(Boolean);
  check(!stores.some((file) => fs.existsSync(path.dirname(file)) && fs.realpathSync(path.dirname(file)) === dir),
    'Use a separate directory from configured Radar files');
  return files.map((file) => {
    check(fs.realpathSync(path.dirname(file)) === dir, 'Use one isolated staging directory');
    return path.join(dir, path.basename(file));
  });
}

function read(file, limit) {
  const fd = fs.openSync(file, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK);
  try {
    const stat = fs.fstatSync(fd);
    check(stat.isFile() && stat.size <= limit, 'Expected a regular file within size limits');
    return fs.readFileSync(fd);
  } finally {
    fs.closeSync(fd);
  }
}

function create(file, bytes) {
  const temp = path.join(path.dirname(file), '.review-' + randomUUID());
  const fd = fs.openSync(temp, 'wx', 0o600);
  try {
    try {
      fs.writeFileSync(fd, bytes);
      fs.fsyncSync(fd);
    } finally {
      fs.closeSync(fd);
    }
    check(read(temp, bytes.length).equals(bytes), 'Incomplete staging write');
    fs.linkSync(temp, file); // Atomic and fails if anything already exists at the destination.
  } finally {
    fs.unlinkSync(temp);
  }
}

function main([command, ...files]) {
  check((['stage', 'verify'].includes(command) && files.length === 3) || (command === 'preview' && files.length === 4),
    'Usage: stage_manual.cjs stage|verify <base> <submission> <stage> OR preview <base> <submission> <stage> <new-preview>');
  const [base, submission, stage, preview] = privatePaths(files);
  const envelope = prepare(read(base, MAX_PUBLIC_BYTES), read(submission, MAX_STORY_BYTES));
  const expected = encode(envelope);
  if (command === 'stage') {
    create(stage, expected);
  } else {
    check(read(stage, expected.length).equals(expected), 'Stage differs from the reviewed inputs');
  }
  const candidate = encode(envelope.snapshot);
  if (command === 'preview') create(preview, candidate);
  return { command, published: false, articles: envelope.snapshot.articles.length,
    stageSha256: digest(expected), candidateSha256: digest(candidate) };
}

try {
  console.log(JSON.stringify(main(process.argv.slice(2))));
} catch (error) {
  // Parser and file errors may include paths, review evidence and private copy.
  console.error(error instanceof InvalidSnapshot ? error.message :
    error.code === 'EEXIST' ? 'Output already exists' : 'Editorial staging failed. Check files and JSON.');
  process.exitCode = 1;
}
