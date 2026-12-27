// The offline exporter and server must agree on every permitted field.
const { isDeepStrictEqual } = require('node:util');
const { normalizeCanonicalUrl, normalizeStore } = require('./core.cjs');

const MAX_PUBLIC_BYTES = 64 * 1024 * 1024;

class InvalidSnapshot extends Error {}

function check(condition, message = 'Invalid published article') {
  if (!condition) throw new InvalidSnapshot(message);
}

function text(value) {
  check(typeof value === 'string' && value.trim());
  return value.trim();
}

function translated(value) {
  return { en: text(value.en), zh: text(value.zh) };
}

function publicUrl(value) {
  const url = normalizeCanonicalUrl(text(value));
  check(url, 'Unsafe or invalid article URL');
  const keys = [...new URL(url).searchParams.keys()];
  check(!keys.some((key) => /token|secret|password|signature|api[_-]?key/i.test(key)), 'Private URL parameter');
  return url;
}

function timestamp(value) {
  check(Number.isFinite(Date.parse(text(value))), 'Invalid article date');
  return new Date(value).toISOString();
}

function strings(values) {
  check(Array.isArray(values));
  return values.map(text);
}

// Explicitly project nested objects as well. Never copy candidate IDs, internal
// controls, drafts, worker errors, or unknown metadata into the public file.
function projectArticle(article) {
  check(/^[a-z0-9][a-z0-9-]{0,511}$/.test(text(article.slug)), 'Invalid slug');
  check(Array.isArray(article.body) && article.body.length > 0);
  check(['summary_link', 'republish_with_permission'].includes(article.sourcePolicy));
  check(['breaking', 'weekly', 'monthly', 'evergreen', 'archive'].includes(article.freshnessTier));
  check(['news', 'feature'].includes(article.category));
  check(['housing_portal', 'local_media', 'official_data', 'airport_newsroom', 'corporate_newsroom', 'social_signal']
    .includes(article.sourceType));
  const publishedAt = timestamp(article.publishedAt);
  return {
    id: text(article.id),
    slug: article.slug,
    lane: article.lane,
    title: translated(article.title),
    excerpt: translated(article.excerpt),
    body: article.body.map(translated),
    heroImage: publicUrl(article.heroImage),
    heroImagePolicy: 'source_allowed',
    category: article.category,
    freshnessTier: article.freshnessTier,
    sourcePolicy: article.sourcePolicy,
    sourceType: text(article.sourceType),
    sourceName: text(article.sourceName),
    sourceUrl: publicUrl(article.sourceUrl),
    sourceLinks: (article.sourceLinks ?? []).map((link) => ({
      label: translated(link.label),
      url: publicUrl(link.url),
      source: text(link.source),
    })),
    relatedCategorySlugs: strings(article.relatedCategorySlugs ?? []),
    ctaBusinessSlugs: strings(article.ctaBusinessSlugs ?? []),
    personaTargets: strings(article.personaTargets ?? []),
    publishedAt,
    updatedAt: timestamp(article.updatedAt ?? publishedAt),
    lastCheckedAt: timestamp(article.lastCheckedAt ?? publishedAt),
    isPublished: true,
    aiGeneratedSummary: article.aiGeneratedSummary === true,
  };
}

function project(data) {
  check(data?.version === 1 && Array.isArray(data.articles), 'Expected a version 1 Radar store');
  check((!data.site || data.site === 'arizona') && (!data.siteKey || data.siteKey === 'arizona'), 'Expected Arizona data');
  const store = normalizeStore(data, 'arizona');
  const hidden = new Set(store.candidates
    .filter((candidate) => candidate.moderationState !== 'published')
    .map((candidate) => candidate.id));
  const published = store.articles.filter((article) =>
    article.isPublished === true && !hidden.has(article.candidateId) &&
    article.sourcePolicy !== 'signal_only' && Date.parse(article.publishedAt) <= Date.now()
  );
  const articles = published.map(projectArticle);
  check(articles.length, 'No eligible published articles');
  check(new Set(articles.map((article) => article.slug)).size === articles.length, 'Duplicate published slug');
  check(new Set(articles.map((article) => article.id)).size === articles.length, 'Duplicate article ID');
  return { kind: 'published-radar', site: 'arizona', version: 1, articles };
}

function validatePublicSnapshot(data) {
  check(isDeepStrictEqual(data, project(data)), 'Expected only projected public articles');
}

module.exports = { MAX_PUBLIC_BYTES, InvalidSnapshot, check, project, validatePublicSnapshot };
