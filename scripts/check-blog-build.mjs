#!/usr/bin/env node
/**
 * Check the built blog before it can be deployed. Reads only the output directory:
 *   - every RSS item has a page and a sitemap entry, and every sitemap blog URL has a page
 *   - every listed post has one canonical URL and one BlogPosting graph
 *   - no post body contains a script, event handler, unsafe URL, or unknown iframe
 *
 *   node scripts/check-blog-build.mjs [outDir]
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { VIDEO_EMBED_HOSTS } from '../src/lib/blogContent.mjs';

const dist = resolve(process.argv[2] || process.env.ATW_OUT_DIR || 'dist');
const ORIGIN = 'https://atw.net';
const errors = [];

const read = (path) => readFileSync(join(dist, path), 'utf8');
const count = (text, pattern) => (text.match(pattern) ?? []).length;
const pageFile = (url) => join(dist, decodeURI(new URL(url).pathname), 'index.html');

const rssLinks = [...read('blog/rss.xml').matchAll(/<item>[\s\S]*?<link>([^<]+)<\/link>/g)].map((m) => m[1]);
const sitemap = new Set(
  readdirSync(dist)
    .filter((name) => /^sitemap-\d+\.xml$/.test(name))
    .flatMap((name) => [...read(name).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])),
);

if (!rssLinks.length && process.env.ATW_ALLOW_EMPTY_BLOG !== '1') errors.push('RSS feed has no posts');
if (new Set(rssLinks).size !== rssLinks.length) errors.push('RSS feed lists a post twice');

for (const link of rssLinks) {
  if (!sitemap.has(new URL(link).href)) errors.push(`${link} is missing from the sitemap`);
  if (!existsSync(pageFile(link))) {
    errors.push(`${link} is in RSS but has no page`);
    continue;
  }
  const html = readFileSync(pageFile(link), 'utf8');
  if (count(html, /<link rel="canonical"/g) !== 1) errors.push(`${link} needs exactly one canonical URL`);
  if (count(html, /"@type":"BlogPosting"/g) !== 1) errors.push(`${link} needs exactly one BlogPosting graph`);
}
for (const loc of sitemap) {
  if (loc.startsWith(`${ORIGIN}/blog/`) && !existsSync(pageFile(loc))) {
    errors.push(`${loc} is in the sitemap but has no page`);
  }
}

let bodies = 0;
for (const entry of readdirSync(join(dist, 'blog'), { withFileTypes: true })) {
  const file = join(dist, 'blog', entry.name, 'index.html');
  if (!entry.isDirectory() || !existsSync(file)) continue;
  const body = readFileSync(file, 'utf8').match(/<!--post-body-->([\s\S]*?)<!--\/post-body-->/)?.[1];
  if (body === undefined) {
    errors.push(`/blog/${entry.name}/ has no post body`);
    continue;
  }
  bodies += 1;
  if (/<(script|style|object|embed|form|input|base|meta|link)\b/i.test(body)) {
    errors.push(`/blog/${entry.name}/ body has a blocked tag`);
  }
  for (const [tag] of body.matchAll(/<[a-z][^\s>]*(?:\s+[^\s=>]+(?:="[^"]*")?)*\s*\/?>/gi)) {
    if (/\s(on\w+|srcdoc|formaction)=/i.test(tag.replace(/="[^"]*"/g, '='))) {
      errors.push(`/blog/${entry.name}/ body has an event handler or blocked attribute`);
    }
    if (/\s(href|src|poster)="\s*(javascript|vbscript|data:(?!image\/))/i.test(tag)) {
      errors.push(`/blog/${entry.name}/ body has an unsafe URL`);
    }
    const frame = tag.match(/^<iframe\b[^>]*\ssrc="([^"]*)"/i);
    if (/^<iframe\b/i.test(tag) && !VIDEO_EMBED_HOSTS.includes(frame ? new URL(frame[1]).hostname : '')) {
      errors.push(`/blog/${entry.name}/ body has an iframe from an unknown host`);
    }
  }
}

if (errors.length) {
  console.error(`[check-blog-build] ${errors.length} problem(s):\n  ${errors.join('\n  ')}`);
  process.exit(1);
}
console.log(`[check-blog-build] ok: ${rssLinks.length} listed posts, ${bodies} post pages`);
