#!/usr/bin/env node
/**
 * Refresh src/data/posts-snapshot.json from the live One public posts API.
 * Refuses to write when the API returns zero posts.
 */
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defaultSnapshotPath, fetchAllPublicPosts } from './lib/fetch-public-posts.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outPath = defaultSnapshotPath();

async function main() {
  const { posts, pagination } = await fetchAllPublicPosts(100);
  if (!posts.length) {
    console.error(`[blog:snapshot] API returned zero posts; refusing to update ${outPath}`);
    process.exit(1);
  }
  const payload = {
    posts,
    pagination,
    generatedAt: new Date().toISOString(),
    source: (process.env.BLOG_API_URL || process.env.BLOG_API_ORIGIN || 'https://one.atw.net').trim(),
  };
  writeFileSync(outPath, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
  console.log(`[blog:snapshot] wrote ${posts.length} posts to ${outPath} (total ${pagination.total})`);
}

main().catch((err) => {
  console.error('[blog:snapshot] failed:', err?.message || err);
  process.exit(1);
});