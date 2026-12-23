import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, it } from 'node:test';
import {
  fetchMarketingPosts,
  fetchPublicFeed,
  isTestSlug,
  marketingFeedUrls,
  mergePosts,
  normalizeFeedPost,
  publicFeedUrl,
  resolveBlogPosts,
} from '../src/lib/blogFeed.mjs';
import { combinedMarketingPost, legacyPost, marketingPost, startMockFeeds, youtubeVideo } from './helpers/mock-feeds.mjs';

const ENV = ['BLOG_API_URL', 'BLOG_MARKETING_API_URL', 'BLOG_SNAPSHOT_PATH', 'ATW_ALLOW_EMPTY_BLOG', 'BLOG_API_ORIGIN', 'GITHUB_JOB'];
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
  it('merges both feeds and keeps the Marketing post for a shared slug', async () => {
    await setup({
      legacy: ok([legacyPost('old'), legacyPost('shared')]),
      marketing: ok([marketingPost('new'), marketingPost('Shared'), marketingPost('draft', { status: 'draft' })]),
    });
    const posts = await resolveBlogPosts();
    assert.deepEqual(
      posts.map((post) => post.slug.toLowerCase()).sort(),
      ['new', 'old', 'shared'],
    );
    const map = bySlug(posts);
    assert.equal((map.Shared ?? map.shared).source, 'marketing');
    assert.equal(map.new.seoTitle, 'SEO new');
    assert.equal(map.old.source, 'legacy');
  });

  it('prefers Marketing over legacy on matching slug (case-insensitive)', () => {
    const merged = mergePosts(
      [normalizeFeedPost(legacyPost('Shared'), 'legacy')],
      [normalizeFeedPost(marketingPost('shared'), 'marketing')],
    );
    assert.equal(merged.length, 1);
    assert.equal(merged[0].source, 'marketing');
    assert.equal(merged[0].title, 'Marketing shared');
  });

  it('uses only the combined feed when it already includes Marketing posts', async () => {
    let directCalls = 0;
    await setup({
      legacy: ok([
        legacyPost('old', { source: 'legacy' }),
        combinedMarketingPost('new', { featuredImageAlt: 'Alt', videos: [youtubeVideo('dQw4w9WgXcQ')] }),
      ]),
      marketing: () => {
        directCalls += 1;
        return ok([marketingPost('new'), marketingPost('not-in-combined')]);
      },
    });
    const posts = await resolveBlogPosts();
    assert.deepEqual(posts.map((post) => post.slug).sort(), ['new', 'old']);
    assert.equal(directCalls, 0);
    const post = bySlug(posts).new;
    assert.equal(post.source, 'marketing');
    assert.equal(post.featuredImageAlt, 'Alt');
    assert.equal(post.videos[0].embedUrl, 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ');
  });

  it('accepts an empty Marketing feed', async () => {
    await setup({
      legacy: ok([legacyPost('old')]),
      marketing: ok([]),
      snapshot: [{ ...marketingPost('unpublished'), source: 'marketing' }],
    });
    assert.deepEqual((await resolveBlogPosts()).map((post) => post.slug), ['old']);
  });

  it('paginates past 100 posts without truncation or duplicates', async () => {
    const all = Array.from({ length: 115 }, (_, i) => legacyPost(`p${i}`));
    await setup({
      legacy: (url) => {
        const offset = Number(url.searchParams.get('offset'));
        const limit = Number(url.searchParams.get('limit'));
        return [200, { posts: all.slice(offset, offset + limit), pagination: { total: 115 } }];
      },
      marketing: ok([]),
    });
    const posts = await resolveBlogPosts();
    assert.equal(posts.length, 115);
    assert.equal(new Set(posts.map((post) => post.slug)).size, 115);
  });

  it('reads every page, and stops when the endpoint ignores offset', async () => {
    const all = Array.from({ length: 5 }, (_, i) => legacyPost(`p${i}`));
    await setup({
      legacy: (url) => {
        const offset = Number(url.searchParams.get('offset'));
        const limit = Number(url.searchParams.get('limit'));
        return [200, { posts: all.slice(offset, offset + limit), pagination: { total: 5 } }];
      },
      marketing: ok([]),
    });
    const { posts } = await fetchPublicFeed(2);
    assert.equal(posts.length, 5);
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

  it('does not inject snapshot legacy when the combined feed has only Marketing posts', async () => {
    await setup({ legacy: ok([combinedMarketingPost('live-mkt')]), marketing: down, snapshot });
    assert.deepEqual((await resolveBlogPosts()).map((p) => p.slug), ['live-mkt']);
  });

  it('succeeds without snapshot fallback when the combined feed has zero legacy and Marketing posts', async () => {
    await setup({ legacy: ok([combinedMarketingPost('only-mkt')]), marketing: ok([]) });
    const posts = await resolveBlogPosts();
    assert.deepEqual(posts.map((p) => p.slug), ['only-mkt']);
    assert.equal(posts[0].source, 'marketing');
  });

  it('uses the whole snapshot when both fail', async () => {
    await setup({ legacy: down, marketing: down, snapshot });
    assert.equal((await resolveBlogPosts()).length, 2);
  });

  it('loads Marketing-only posts without legacy rows or snapshot fallback', async () => {
    await setup({ legacy: ok([]), marketing: ok([marketingPost('new')]) });
    assert.deepEqual((await resolveBlogPosts()).map((p) => p.slug), ['new']);
  });

  it('fails with no posts from the API or snapshot unless an empty blog is allowed', async () => {
    await setup({ legacy: ok([]), marketing: ok([]) });
    await assert.rejects(resolveBlogPosts(), /snapshot is missing or empty/);
    process.env.ATW_ALLOW_EMPTY_BLOG = '1';
    assert.deepEqual(await resolveBlogPosts(), []);
  });
});

describe('API origin', () => {
  const hosts = () => [publicFeedUrl(), ...marketingFeedUrls()].map((url) => new URL(url).host);

  it('defaults to production', () => {
    assert.deepEqual(hosts(), ['one.atw.net', 'one.atw.net']);
    process.env.GITHUB_JOB = 'deploy';
    assert.deepEqual(hosts(), ['one.atw.net', 'one.atw.net']);
  });

  it('uses staging for both feeds in the staging workflow', () => {
    const workflow = readFileSync('.github/workflows/pages-deploy-stg.yml', 'utf8');
    process.env.BLOG_API_ORIGIN = workflow.match(/BLOG_API_ORIGIN: (\S+)/)[1];
    assert.deepEqual(hosts(), ['one.stg.atw.net', 'one.stg.atw.net']);
    delete process.env.BLOG_API_ORIGIN;
    process.env.GITHUB_JOB = workflow.match(/^jobs:\n {2}([\w-]+):/m)[1];
    assert.deepEqual(hosts(), ['one.stg.atw.net', 'one.stg.atw.net']);
    assert.doesNotMatch(readFileSync('.github/workflows/pages-deploy.yml', 'utf8'), /BLOG_API_ORIGIN|stg/);
  });
});

describe('test posts', () => {
  it('matches known test slugs but not ordinary words', () => {
    for (const slug of ['new-post', 'test-post', 'test-schedule', 'schudled-post-7-30pm', 'post-with-image', 'codex-scheduler-smoke-2025-11-11t00-36-25-953z']) {
      assert.equal(isTestSlug(slug), true, slug);
    }
    for (const slug of ['how-to-schedule-field-crews', 'scheduled-maintenance-guide', 'test-your-backups', 'smoke-detector-monitoring']) {
      assert.equal(isTestSlug(slug), false, slug);
    }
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
