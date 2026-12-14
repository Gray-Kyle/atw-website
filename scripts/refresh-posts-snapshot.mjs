#!/usr/bin/env node
/**
 * Refresh src/data/posts-snapshot.json from the live One public posts API.
 * Refuses to write when the API returns zero posts.
 * Skips writing when the posts array is unchanged so re-runs leave git clean.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { defaultSnapshotPath, fetchAllPublicPosts } from './lib/fetch-public-posts.mjs';

const outPath = defaultSnapshotPath();

function postsJson(posts) {
  return JSON.stringify(posts);
}

async function main() {
  const { posts, pagination } = await fetchAllPublicPosts(100);
  if (!posts.length) {
    console.error(`[blog:snapshot] API returned zero posts; refusing to update ${outPath}`);
    process.exit(1);
  }
  const payload = {
    posts,
    pagination,
    source: (process.env.BLOG_API_URL || process.env.BLOG_API_ORIGIN || 'https://one.atw.net').trim(),
  };

  if (existsSync(outPath)) {
    try {
      const existing = JSON.parse(readFileSync(outPath, 'utf8'));
      if (postsJson(existing.posts ?? []) === postsJson(posts)) {
        console.log(`[blog:snapshot] unchanged (${posts.length} posts); ${outPath} not rewritten`);
        return;
      }
    } catch {
      /* rewrite on unreadable snapshot */
    }
  }

  writeFileSync(outPath, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
  console.log(`[blog:snapshot] wrote ${posts.length} posts to ${outPath} (total ${pagination.total})`);
}

main().catch((err) => {
  console.error('[blog:snapshot] failed:', err?.message || err);
  process.exit(1);
});