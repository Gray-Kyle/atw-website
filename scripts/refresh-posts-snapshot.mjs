#!/usr/bin/env node
/**
 * Refresh src/data/posts-snapshot.json from the live Marketing Blogs and legacy feeds.
 * Refuses to write when either feed fails or the legacy feed is empty, so an outage can
 * never erase saved posts. Skips writing when nothing changed so re-runs leave git clean.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import {
  fetchLegacyPosts,
  fetchMarketingPosts,
  legacyFeedUrl,
  marketingFeedUrls,
  mergePosts,
  snapshotPath,
} from '../src/lib/blogFeed.mjs';

const outPath = snapshotPath();

function readExistingPosts() {
  if (!existsSync(outPath)) return null;
  try {
    return JSON.stringify(JSON.parse(readFileSync(outPath, 'utf8')).posts ?? []);
  } catch {
    return null;
  }
}

async function main() {
  const [marketing, legacy] = await Promise.all([fetchMarketingPosts(), fetchLegacyPosts(100)]);
  const posts = mergePosts(marketing, legacy);
  if (readExistingPosts() === JSON.stringify(posts)) {
    console.log(`[blog:snapshot] unchanged (${posts.length} posts); ${outPath} not rewritten`);
    return;
  }
  const payload = { posts, sources: [...marketingFeedUrls(), legacyFeedUrl()] };
  writeFileSync(outPath, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
  console.log(`[blog:snapshot] wrote ${posts.length} posts to ${outPath} (${marketing.length} from Marketing Blogs)`);
}

main().catch((err) => {
  console.error(`[blog:snapshot] failed, ${outPath} not updated:`, err?.message || err);
  process.exit(1);
});
