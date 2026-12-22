/**
 * Combined blog feed: ATW One Marketing > Blogs posts plus the legacy public posts feed.
 *
 * Plain JS so the Astro build (src/lib/blog.ts) and the Node scripts (snapshot refresh,
 * sitemap lastmod) share one implementation. See docs/blog-rebuild-dispatch.md for the
 * environment variables and fallback rules.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const ATW_PLATFORM_ORG_ID = '4133643';
const DEFAULT_API_ORIGIN = 'https://one.atw.net';
const FETCH_TIMEOUT_MS = 20_000;
const MARKETING_PAGE_LIMIT = 200;
const MAX_PAGES = 50;

/**
 * @typedef {'marketing' | 'legacy'} BlogSource
 *
 * @typedef {object} FeedPost
 * @property {string} [id]
 * @property {string} slug
 * @property {string} title
 * @property {string} [excerpt]
 * @property {string} [content]
 * @property {string} [publishedAt]
 * @property {string} [createdAt]
 * @property {string} [updatedAt]
 * @property {{ name?: string | null } | null} [author]
 * @property {string | null} [status]
 * @property {string | null} [category]
 * @property {string[] | null} [tags]
 * @property {string | null} [featuredImage]
 * @property {string | null} [featuredImageAlt]
 * @property {string | null} [seoTitle]
 * @property {string | null} [seoDescription]
 * @property {string | null} [ogImage]
 * @property {number | null} [readTime]
 * @property {string[]} [videos]
 * @property {{ q: string, a: string }[]} [faqs]
 * @property {string[]} [keyFacts]
 * @property {BlogSource} [source]
 */

/** @param {string} name */
function env(name) {
  return (process.env[name] || '').trim();
}

export function apiOrigin() {
  return (env('BLOG_API_ORIGIN') || DEFAULT_API_ORIGIN).replace(/\/$/, '');
}

export function legacyFeedUrl() {
  return env('BLOG_API_URL') || `${apiOrigin()}/api/posts/public`;
}

/**
 * Marketing Blogs list endpoints, one per publication. BLOG_MARKETING_API_URL may hold
 * several comma-separated URLs.
 */
export function marketingFeedUrls() {
  const custom = env('BLOG_MARKETING_API_URL')
    .split(',')
    .map((url) => url.trim())
    .filter(Boolean);
  if (custom.length) return custom;
  return [
    `${apiOrigin()}/api/marketing/blogs/public/orgs/${ATW_PLATFORM_ORG_ID}/publications/default/posts`,
  ];
}

export function snapshotPath() {
  return env('BLOG_SNAPSHOT_PATH') || join(process.cwd(), 'src/data/posts-snapshot.json');
}

/** @param {unknown[]} values */
function firstString(...values) {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return undefined;
}

/** Text from a plain string or an object such as { name } or { label }. @param {any} value */
function label(value) {
  if (value && typeof value === 'object') {
    return firstString(value.name, value.label, value.title, value.slug);
  }
  return firstString(value);
}

/** URL from a plain string or an object such as { url }. @param {any} value */
function mediaUrl(value) {
  if (value && typeof value === 'object') return firstString(value.url, value.src, value.href);
  return firstString(value);
}

/** @param {any} value @returns {string[]} */
function labelList(value) {
  const items = typeof value === 'string' ? value.split(',') : Array.isArray(value) ? value : [];
  const seen = new Set();
  const out = [];
  for (const item of items) {
    const text = label(item);
    if (!text || seen.has(text.toLowerCase())) continue;
    seen.add(text.toLowerCase());
    out.push(text);
  }
  return out;
}

/** One path segment only, so a feed value can never write outside /blog/. @param {string} slug */
function isSafeSlug(slug) {
  return /^[\p{L}\p{N}][\p{L}\p{N}._~-]*$/u.test(slug);
}

/**
 * Map either feed's post shape to the shape the site renders.
 * Author ids and emails are dropped so they never reach the snapshot or a page.
 * @param {any} raw
 * @param {BlogSource} defaultSource
 * @returns {FeedPost | null} null when the row cannot have a page
 */
export function normalizeFeedPost(raw, defaultSource) {
  if (!raw || typeof raw !== 'object') return null;
  const slug = firstString(raw.slug)?.replace(/^\/+|\/+$/g, '') ?? '';
  const title = firstString(raw.title);
  if (!title || !isSafeSlug(slug)) return null;

  const seo = raw.seo ?? {};
  const aeo = raw.aeo ?? {};
  const featured = raw.featuredImage ?? raw.coverImage ?? raw.heroImage;
  const createdAt = firstString(raw.createdAt);
  const updatedAt = firstString(raw.updatedAt);
  const authorName = firstString(label(raw.author), raw.authorName);
  const videos = [raw.featuredVideo, raw.videoUrl, ...(Array.isArray(raw.videos) ? raw.videos : [])]
    .map(mediaUrl)
    .filter((url) => url !== undefined);
  const faqs = (Array.isArray(aeo.faq) ? aeo.faq : [])
    .map((/** @type {any} */ item) => ({
      q: firstString(item?.question, item?.q) ?? '',
      a: firstString(item?.answer, item?.a) ?? '',
    }))
    .filter((/** @type {{ q: string, a: string }} */ item) => item.q && item.a);
  const keyFacts = labelList(Array.isArray(aeo.keyFacts) ? aeo.keyFacts : []);

  return {
    id: firstString(raw.id),
    slug,
    title,
    excerpt: firstString(raw.excerpt, raw.summary) ?? '',
    content: firstString(raw.content, raw.bodyHtml, raw.contentHtml, raw.html, raw.body) ?? '',
    publishedAt: firstString(raw.publishedAt, createdAt, updatedAt),
    createdAt,
    updatedAt,
    author: authorName ? { name: authorName } : null,
    status: firstString(raw.status) ?? null,
    category: label(raw.category) ?? labelList(raw.categories)[0] ?? null,
    tags: labelList(raw.tags),
    featuredImage: mediaUrl(featured) ?? null,
    featuredImageAlt: firstString(raw.featuredImageAlt, featured?.alt) ?? null,
    seoTitle: firstString(raw.seoTitle, seo.title) ?? null,
    seoDescription: firstString(raw.seoDescription, seo.description) ?? null,
    ogImage: mediaUrl(raw.ogImage ?? seo.ogImage ?? seo.image) ?? null,
    readTime: typeof raw.readTime === 'number' ? raw.readTime : null,
    ...(videos.length ? { videos } : {}),
    ...(faqs.length ? { faqs } : {}),
    ...(keyFacts.length ? { keyFacts } : {}),
    source: raw.source === 'marketing' || raw.source === 'legacy' ? raw.source : defaultSource,
  };
}

/** @param {any[]} rows @param {BlogSource} source @returns {FeedPost[]} */
function normalizeRows(rows, source) {
  const posts = [];
  for (const row of rows) {
    const post = normalizeFeedPost(row, source);
    if (!post) {
      console.warn(`[blog] WARNING: skipped a ${source} post with a missing title or unusable slug`);
      continue;
    }
    const status = (post.status ?? '').toLowerCase();
    if (source === 'marketing' && status && status !== 'published' && status !== 'public') continue;
    posts.push(post);
  }
  return posts;
}

/** @param {string} url */
async function fetchJson(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
  if (!res.ok) throw new Error(`HTTP ${res.status} from ${url}`);
  return res.json();
}

/**
 * Read every page of a list endpoint. Stops when a page adds no new slug, because the
 * current endpoints accept `offset` but ignore it.
 * @param {string} baseUrl
 * @param {number} limit
 */
async function fetchAllRows(baseUrl, limit) {
  /** @type {any[]} */
  const rows = [];
  const seen = new Set();
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const url = new URL(baseUrl);
    url.searchParams.set('limit', String(limit));
    url.searchParams.set('offset', String(rows.length));
    const data = await fetchJson(url.href);
    const batch = Array.isArray(data) ? data : (data?.posts ?? data?.items ?? data?.data);
    if (!Array.isArray(batch)) throw new Error(`No posts array in response from ${baseUrl}`);
    const fresh = batch.filter((row) => !seen.has(row?.slug));
    for (const row of fresh) seen.add(row?.slug);
    rows.push(...fresh);
    const total = Number(data?.pagination?.total);
    const more = Number.isFinite(total) && total > 0 ? rows.length < total : batch.length >= limit;
    if (!fresh.length || !more) break;
  }
  return rows;
}

/** @param {number} [limit] */
export async function fetchLegacyPosts(limit = 100) {
  const posts = normalizeRows(await fetchAllRows(legacyFeedUrl(), limit), 'legacy');
  if (!posts.length) throw new Error('API returned zero posts');
  return posts;
}

/** An empty list is valid here: it means nothing is published in Marketing > Blogs. */
export async function fetchMarketingPosts() {
  /** @type {FeedPost[]} */
  const posts = [];
  for (const listUrl of marketingFeedUrls()) {
    for (const post of normalizeRows(await fetchAllRows(listUrl, MARKETING_PAGE_LIMIT), 'marketing')) {
      if (post.content) {
        posts.push(post);
        continue;
      }
      // Some list endpoints return summaries only; the detail route has the body.
      const detailUrl = new URL(listUrl);
      detailUrl.pathname = `${detailUrl.pathname.replace(/\/$/, '')}/${encodeURIComponent(post.slug)}`;
      const data = await fetchJson(detailUrl.href);
      posts.push(normalizeFeedPost(data?.post ?? data, 'marketing') ?? post);
    }
  }
  return posts;
}

/**
 * Marketing posts win over legacy posts with the same slug. The legacy spelling of the
 * slug is kept so the existing URL does not change.
 * @param {FeedPost[]} marketing
 * @param {FeedPost[]} legacy
 */
export function mergePosts(marketing, legacy) {
  /** @type {Map<string, FeedPost>} */
  const bySlug = new Map();
  for (const post of [...marketing, ...legacy]) {
    const key = post.slug.toLowerCase();
    const existing = bySlug.get(key);
    if (!existing) bySlug.set(key, post);
    else if (existing.source === 'marketing' && post.source === 'legacy') {
      bySlug.set(key, { ...existing, slug: post.slug });
    }
  }
  return [...bySlug.values()];
}

/** @returns {FeedPost[]} */
export function loadSnapshotPosts(path = snapshotPath()) {
  if (!existsSync(path)) return [];
  const data = JSON.parse(readFileSync(path, 'utf8'));
  return normalizeRows(Array.isArray(data.posts) ? data.posts : [], 'legacy');
}

/** @template T @param {Promise<T>} promise */
async function settle(promise) {
  try {
    return { value: await promise, error: null };
  } catch (err) {
    return { value: null, error: err instanceof Error ? err : new Error(String(err)) };
  }
}

/**
 * Load both feeds. A feed that fails falls back to its own posts in the snapshot, so one
 * outage never removes the other feed's posts or drops pages that were live.
 * Throws when no legacy posts are available, unless ATW_ALLOW_EMPTY_BLOG=1.
 * @param {number} [limit]
 */
export async function resolveBlogPosts(limit = 100) {
  const [legacyResult, marketingResult] = await Promise.all([
    settle(fetchLegacyPosts(limit)),
    settle(fetchMarketingPosts()),
  ]);
  const path = snapshotPath();
  const snapshot = legacyResult.error || marketingResult.error ? loadSnapshotPosts(path) : [];

  let legacy = legacyResult.value;
  if (!legacy) {
    legacy = snapshot.filter((post) => post.source !== 'marketing');
    const reason = legacyResult.error?.message;
    if (legacy.length) {
      console.warn(
        `[blog] WARNING: using posts snapshot (${legacy.length} posts, ${path}); legacy feed failed: ${reason}`,
      );
    } else if (env('ATW_ALLOW_EMPTY_BLOG') === '1') {
      console.warn(
        `[blog] WARNING: legacy feed failed (${reason}) and the snapshot has no posts; ATW_ALLOW_EMPTY_BLOG=1, continuing without them`,
      );
    } else {
      throw new Error(`Blog posts fetch failed (${reason}) and snapshot is missing or empty (${path})`);
    }
  }

  let marketing = marketingResult.value;
  if (!marketing) {
    // When the legacy feed already carries Marketing posts, stale copies are not needed.
    const covered = legacy.some((post) => post.source === 'marketing');
    marketing = covered ? [] : snapshot.filter((post) => post.source === 'marketing');
    console.warn(
      `[blog] WARNING: Marketing Blogs feed failed (${marketingResult.error?.message}); using ${marketing.length} Marketing posts from the snapshot`,
    );
  }

  const posts = mergePosts(marketing, legacy);
  const marketingCount = posts.filter((post) => post.source === 'marketing').length;
  console.log(
    `[blog] ${posts.length} posts: ${marketingCount} from Marketing Blogs, ${posts.length - marketingCount} legacy`,
  );
  return posts;
}
