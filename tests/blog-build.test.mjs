/** Builds the site from mock feeds and checks the static output. */
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { promisify } from 'node:util';
import { combinedMarketingPost, fileVideo, legacyPost, marketingPost, startMockFeeds, youtubeVideo } from './helpers/mock-feeds.mjs';

const run = promisify(execFile);
const image = 'https://cdn.example.com/hero.png';

const richPost = combinedMarketingPost('rich-post', {
  title: 'Rich </script><b>Post</b>',
  category: 'Field Service',
  tags: ['Site Visits', 'AI & Ops'],
  featuredImage: image,
  updatedAt: '2026-12-22T00:00:00.000Z',
  readTime: 4,
  images: [{ url: 'https://cdn.example.com/inline.png', alt: 'Inline chart', caption: null, width: 800, height: 400 }],
  videos: [youtubeVideo('dQw4w9WgXcQ'), fileVideo('https://cdn.example.com/clip.mp4')],
  links: [{ url: 'https://example.com/', text: 'link' }],
  content: `<h2>First &mdash; Section</h2><p onclick="x()">Text with a <a href="https://example.com/">link</a>.</p>
    <script>window.bad = true</script>
    <img src="https://cdn.example.com/inline.png" alt="Inline chart" width="800" height="400">
    <h2>Second</h2><p>https://youtu.be/dQw4w9WgXcQ</p>
    <iframe src="https://player.vimeo.com/video/76979871"></iframe>
    <h2>Third</h2><video src="https://cdn.example.com/clip.mp4"></video>`,
});

describe('blog build', { timeout: 300_000 }, () => {
  let feeds;
  let dist;
  const page = (path) => readFileSync(join(dist, path), 'utf8');

  before(async () => {
    feeds = await startMockFeeds({
      legacy: () => [
        200,
        {
          posts: [
            legacyPost('old-post', { source: 'legacy' }),
            legacyPost('test-post', { source: 'legacy' }),
            richPost,
            combinedMarketingPost('scheduled-visits', {
              title: 'How to Schedule Field Crews',
              author: { name: 'person@example.com' },
            }),
          ],
        },
      ],
      marketing: () => [200, { posts: [marketingPost('rich-post'), marketingPost('scheduled-visits')] }],
    });
    dist = mkdtempSync(join(tmpdir(), 'blog-dist-'));
    await run('npx', ['astro', 'build', '--outDir', dist], {
      env: { ...process.env, ...feeds.env, CF_PAGES: '', ATW_DESIGN_VARIANT: '' },
      maxBuffer: 1 << 26,
    });
  });

  after(async () => {
    await feeds?.close();
    if (dist) rmSync(dist, { recursive: true, force: true });
  });

  it('lists both sources once in the index, RSS, and sitemap', () => {
    const rss = page('blog/rss.xml');
    const sitemap = page('sitemap-0.xml');
    const index = page('blog/index.html');
    for (const slug of ['rich-post', 'scheduled-visits', 'old-post']) {
      const url = `https://atw.net/blog/${slug}/`;
      assert.equal(rss.split(`<link>${url}</link>`).length, 2, `${slug} in RSS`);
      assert.equal(sitemap.split(`<loc>${url}</loc>`).length, 2, `${slug} in sitemap`);
      assert.ok(index.includes(`href="/blog/${slug}/"`), `${slug} in index`);
    }
    assert.ok(!rss.includes('test-post') && !sitemap.includes('test-post'));
    assert.ok(existsSync(join(dist, 'blog/test-post/index.html')), 'existing URL still works');
    assert.match(rss, /<category>Site Visits<\/category>/);
  });

  it('renders rich content as static HTML', () => {
    const html = page('blog/rich-post/index.html');
    const body = html.match(/<!--post-body-->([\s\S]*?)<!--\/post-body-->/)[1];
    assert.match(body, /<h2 id="first-section">First, Section<\/h2>/);
    assert.match(body, /<a href="https:\/\/example\.com\/">link<\/a>/);
    assert.match(body, /<img src="https:\/\/cdn\.example\.com\/inline\.png" alt="Inline chart" width="800" height="400" loading="lazy"/);
    assert.match(body, /youtube-nocookie\.com\/embed\/dQw4w9WgXcQ/);
    assert.match(body, /player\.vimeo\.com\/video\/76979871/);
    assert.match(body, /<video src="https:\/\/cdn\.example\.com\/clip\.mp4" controls/);
    for (const url of ['dQw4w9WgXcQ', 'clip.mp4', 'inline.png', 'https://example.com/']) {
      assert.equal(html.match(/<!--post-body-->[\s\S]*<\/article>/)[0].split(url).length, 2, `${url} appears once`);
    }
    assert.doesNotMatch(body, /<script|onclick/);
    assert.match(html, /data-blog-hero/);
    assert.match(html, /By Ada Lovelace/);
    assert.match(html, /Published December 19, 2026/);
    assert.match(html, /Updated December 21, 2026/);
    assert.match(html, /4 min read/);
    assert.match(html, /href="\/blog\/category\/field-service\/"/);
    assert.match(html, /href="\/blog\/tag\/ai-and-ops\/"/);
    assert.match(html, /Related posts/);
  });

  it('writes SEO metadata and structured data', () => {
    const html = page('blog/rich-post/index.html');
    assert.match(html, /<meta name="description" content="Description rich-post"/);
    assert.match(html, /<link rel="canonical" href="https:\/\/atw\.net\/blog\/rich-post\/"/);
    assert.ok(html.includes(`<meta property="og:image" content="${image}"`));
    assert.doesNotMatch(html, /og:image:width/);
    const graphs = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
    const article = graphs.find((graph) => graph['@type'] === 'BlogPosting');
    assert.equal(article.headline, richPost.title);
    assert.deepEqual(article.image, [image]);
    assert.deepEqual(article.author, { '@type': 'Person', name: 'Ada Lovelace' });
    assert.equal(article.dateModified, richPost.updatedAt);
    assert.equal(article.keywords, 'Site Visits, AI & Ops');
  });

  it('never prints an email address as the byline', () => {
    const html = page('blog/scheduled-visits/index.html');
    assert.doesNotMatch(html, /person@example\.com/);
    assert.match(html, /By ATW\.Net team/);
  });

  it('builds category and tag pages', () => {
    assert.match(page('blog/category/field-service/index.html'), /href="\/blog\/rich-post\/"/);
    assert.match(page('blog/tag/site-visits/index.html'), /content="noindex, nofollow"/);
    assert.match(page('sitemap-0.xml'), /blog\/category\/field-service\//);
    assert.doesNotMatch(page('sitemap-0.xml'), /blog\/tag\//);
  });

  it('passes the build check, which rejects an unsafe body', async () => {
    const check = () => run('node', ['scripts/check-blog-build.mjs', dist]);
    await check();
    const file = join(dist, 'blog/old-post/index.html');
    const html = readFileSync(file, 'utf8');
    for (const bad of ['<script>1</script>', '<p onclick="x">a</p>', '<a href="javascript:x">a</a>', '<iframe src="https://evil.example/"></iframe>']) {
      writeFileSync(file, html.replace('<!--/post-body-->', `${bad}<!--/post-body-->`));
      await assert.rejects(check(), /old-post/, bad);
    }
    writeFileSync(file, html);
  });
});
