/**
 * Fetch public blog posts from the One API (with pagination). Used by snapshot refresh
 * and sitemap enrichment. Node-only; keep in sync with src/lib/blog.ts behavior.
 */
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const DEFAULT_API_ORIGIN = 'https://one.atw.net';
const FETCH_TIMEOUT_MS = 20_000;

export function defaultSnapshotPath() {
  if (process.env.BLOG_SNAPSHOT_PATH) {
    return process.env.BLOG_SNAPSHOT_PATH;
  }
  return join(root, 'src/data/posts-snapshot.json');
}

export function buildPostsApiUrl(limit, offset = 0) {
  const base = (process.env.BLOG_API_URL || '').trim();
  if (base) {
    const sep = base.includes('?') ? '&' : '?';
    return `${base}${sep}limit=${limit}&offset=${offset}`;
  }
  const origin = (process.env.BLOG_API_ORIGIN || DEFAULT_API_ORIGIN).replace(/\/$/, '');
  return `${origin}/api/posts/public?limit=${limit}&offset=${offset}`;
}

async function fetchPage(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  const data = await res.json();
  const posts = data.posts ?? [];
  const pagination = data.pagination ?? {};
  return { posts, pagination };
}

/** Fetch all pages when pagination.total exceeds the page limit. */
export async function fetchAllPublicPosts(pageLimit = 100) {
  const firstUrl = buildPostsApiUrl(pageLimit, 0);
  const first = await fetchPage(firstUrl);
  const total = Number(first.pagination.total);
  let all = [...first.posts];
  if (Number.isFinite(total) && total > pageLimit && all.length < total) {
    let offset = all.length;
    while (offset < total) {
      const url = buildPostsApiUrl(pageLimit, offset);
      const page = await fetchPage(url);
      if (!page.posts.length) break;
      all = all.concat(page.posts);
      offset += page.posts.length;
    }
  }
  return {
    posts: all,
    pagination: {
      total: Number.isFinite(total) ? total : all.length,
      limit: pageLimit,
    },
  };
}

export function loadPostsSnapshot(snapshotPath = defaultSnapshotPath()) {
  if (!existsSync(snapshotPath)) {
    return null;
  }
  const raw = readFileSync(snapshotPath, 'utf8');
  const data = JSON.parse(raw);
  const posts = data.posts ?? [];
  return { posts, pagination: data.pagination ?? { total: posts.length } };
}

/**
 * API first; on error, timeout, non-200, or zero posts, use snapshot unless
 * ATW_ALLOW_EMPTY_BLOG=1 (returns [] without snapshot).
 */
export async function resolvePublicPosts(pageLimit = 100) {
  const allowEmpty = process.env.ATW_ALLOW_EMPTY_BLOG === '1';
  let apiError = null;
  try {
    const { posts } = await fetchAllPublicPosts(pageLimit);
    if (posts.length > 0) {
      return { posts, source: 'api' };
    }
    apiError = new Error('API returned zero posts');
  } catch (err) {
    apiError = err instanceof Error ? err : new Error(String(err));
  }

  if (allowEmpty) {
    console.warn(
      `[blog] WARNING: posts API unavailable (${apiError.message}); ATW_ALLOW_EMPTY_BLOG=1, using empty list`,
    );
    return { posts: [], source: 'empty-allowed' };
  }

  const snapshotPath = defaultSnapshotPath();
  const snapshot = loadPostsSnapshot(snapshotPath);
  if (!snapshot?.posts?.length) {
    const missing = snapshot === null ? 'missing' : 'empty';
    throw new Error(
      `Blog posts API failed (${apiError.message}) and snapshot is ${missing} (${snapshotPath})`,
    );
  }
  console.warn(`[blog] WARNING: using posts snapshot (${snapshot.posts.length} posts, ${snapshotPath})`);
  return { posts: snapshot.posts, source: 'snapshot' };
}