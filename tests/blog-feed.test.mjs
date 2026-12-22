import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, it } from 'node:test';
import { fetchMarketingPosts, normalizeFeedPost, resolveBlogPosts } from '../src/lib/blogFeed.mjs';
import { legacyPost, marketingPost, startMockFeeds } from './helpers/mock-feeds.mjs';

const ENV = ['BLOG_API_URL', 'BLOG_MARKETING_API_URL', 'BLOG_SNAPSHOT_PATH', 'ATW_ALLOW_EMPTY_BLOG'];
let feeds;

async function setup({ legacy, marketing, snapshot = [] }) {
  feeds = await startMockFeeds({
    legacy: typeof legacy === 'function' ? legacy : () => legacy,
    marketing: typeof marketing === 'function' ? marketing : () => marketing,
  });
  const path = join(mkdtempSync(join(tmpdir(), 'blog-')), 'snapshot.json');
  writeFileSync(path, JSON.stringify({ posts: snapshot }));
  Object.assign(process.env, feeds.env, { BLOG_SNAPSHOT_PATH: path });
}

afterEach(async () => {
  await feeds?.close();
  feeds = undefined;
  for (const name of ENV) delete process.env[name];
});

const ok = (posts) => [200, { posts }];
const down = [503, { error: 'down' }];
const bySlug = (posts) => Object.fromEntries(posts.map((post) => [post.slug, post]));

describe('combined feed', () => {
  it('merges both feeds and prefers Marketing for a shared slug', async () => {
    await setup({
      legacy: ok([legacyPost('old'), legacyPost('shared')]),
      marketing: ok([marketingPost('new'), marketingPost('Shared'), marketingPost('draft', { status: 'draft' })]),
    });
    const posts = await resolveBlogPosts();
    assert.deepEqual(posts.map((post) => post.slug).sort(), ['new', 'old', 'shared']);
    const map = bySlug(posts);
    assert.equal(map.shared.source, 'marketing');
    assert.equal(map.shared.content, '<p>Marketing body Shared</p>');
    assert.equal(map.new.seoTitle, 'SEO new');
    assert.equal(map.old.source, 'legacy');
  });

  it('accepts an empty Marketing feed', async () => {
    await setup({
      legacy: ok([legacyPost('old')]),
      marketing: ok([]),
      snapshot: [{ ...marketingPost('unpublished'), source: 'marketing' }],
    });
    assert.deepEqual((await resolveBlogPosts()).map((post) => post.slug), ['old']);
  });

  it('reads every page, and stops when the endpoint ignores offset', async () => {
    const all = Array.from({ length: 5 }, (_, i) => legacyPost(`p${i}`));
    await setup({
      legacy: (url) => {
        const offset = Number(url.searchParams.get('offset'));
        const limit = Number(url.searchParams.get('limit'));
        return [200, { posts: all.slice(offset, offset + limit), pagination: { total: 5 } }];
      },
      marketing: () => ok(Array.from({ length: 200 }, (_, i) => marketingPost(`m${i}`))),
    });
    const posts = await resolveBlogPosts(2);
    assert.equal(posts.length, 205);
  });

  it('loads the body from the detail route when the list has summaries', async () => {
    await setup({
      legacy: ok([legacyPost('old')]),
      marketing: (url) =>
        url.pathname.endsWith('/posts')
          ? ok([marketingPost('new', { bodyHtml: undefined })])
          : [200, { post: marketingPost('new', { bodyHtml: '<p>Detail</p>' }) }],
    });
    assert.equal((await fetchMarketingPosts())[0].content, '<p>Detail</p>');
  });
});

describe('fallback', () => {
  const snapshot = [legacyPost('saved'), { ...marketingPost('saved-mkt'), source: 'marketing' }];

  it('uses saved Marketing posts when only that feed fails', async () => {
    await setup({ legacy: ok([legacyPost('live')]), marketing: down, snapshot });
    assert.deepEqual((await resolveBlogPosts()).map((p) => p.slug).sort(), ['live', 'saved-mkt']);
  });

  it('uses saved legacy posts when that feed is empty or fails', async () => {
    for (const legacy of [ok([]), down]) {
      await setup({ legacy, marketing: ok([marketingPost('live-mkt')]), snapshot });
      assert.deepEqual((await resolveBlogPosts()).map((p) => p.slug).sort(), ['live-mkt', 'saved']);
      await feeds.close();
    }
    feeds = undefined;
  });

  it('uses the whole snapshot when both fail', async () => {
    await setup({ legacy: down, marketing: down, snapshot });
    assert.equal((await resolveBlogPosts()).length, 2);
  });

  it('fails without legacy posts unless an empty blog is allowed', async () => {
    await setup({ legacy: ok([]), marketing: ok([marketingPost('new')]) });
    await assert.rejects(resolveBlogPosts(), /snapshot is missing or empty/);
    process.env.ATW_ALLOW_EMPTY_BLOG = '1';
    assert.deepEqual((await resolveBlogPosts()).map((p) => p.slug), ['new']);
  });
});

describe('normalizeFeedPost', () => {
  it('accepts alternate field shapes', () => {
    const post = normalizeFeedPost(
      {
        slug: '/a/',
        title: 'A',
        html: '<p>x</p>',
        coverImage: { url: 'https://c.example/a.png', alt: 'Alt' },
        categories: [{ name: 'News' }],
        tags: [{ name: 'One' }, 'two', 'ONE'],
        videoUrl: 'https://youtu.be/dQw4w9WgXcQ',
        aeo: { faq: [{ question: 'Q?', answer: 'A.' }] },
        authorName: 'Ada',
      },
      'marketing',
    );
    assert.equal(post.slug, 'a');
    assert.equal(post.content, '<p>x</p>');
    assert.equal(post.featuredImage, 'https://c.example/a.png');
    assert.equal(post.featuredImageAlt, 'Alt');
    assert.equal(post.category, 'News');
    assert.deepEqual(post.tags, ['One', 'two']);
    assert.deepEqual(post.videos, ['https://youtu.be/dQw4w9WgXcQ']);
    assert.deepEqual(post.faqs, [{ q: 'Q?', a: 'A.' }]);
    assert.deepEqual(post.author, { name: 'Ada' });
  });

  it('drops author emails and rejects unsafe slugs', () => {
    assert.doesNotMatch(JSON.stringify(normalizeFeedPost(legacyPost('a'), 'legacy')), /person@example|user-1/);
    for (const slug of ['', '../x', 'a/b', '.hidden', undefined]) {
      assert.equal(normalizeFeedPost({ slug, title: 'x' }, 'legacy'), null);
    }
  });
});
