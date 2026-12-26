import { createServer } from 'node:http';

/** Local stand-in for both ATW One feeds. A handler returns [status, body]. */
export async function startMockFeeds({ legacy, marketing }) {
  const server = createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const [status, body] = url.pathname.startsWith('/marketing') ? marketing(url) : legacy(url);
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(body));
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  return {
    env: { BLOG_API_URL: `${origin}/legacy`, BLOG_MARKETING_API_URL: `${origin}/marketing/posts` },
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

/** Video entry as listed by the combined feed. */
export const youtubeVideo = (videoId) => ({
  provider: 'youtube',
  videoId,
  url: `https://www.youtube.com/watch?v=${videoId}`,
  embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}`,
  title: null,
  poster: null,
  mimeType: null,
});

/** Video file entry as listed by the combined feed. */
export const fileVideo = (url) => ({
  provider: 'file', videoId: null, url, embedUrl: null, title: null, poster: null, mimeType: 'video/mp4',
});

/** Marketing post as returned by the combined /api/posts/public feed. */
export const combinedMarketingPost = (slug, extra = {}) => {
  const { bodyHtml, seo, author, ...post } = marketingPost(slug);
  return {
    ...post,
    content: bodyHtml,
    featuredImage: null,
    featuredImageAlt: null,
    seoTitle: seo.title,
    seoDescription: seo.description,
    author: { id: null, name: author.name, email: null, image: null },
    images: [],
    videos: [],
    links: [],
    source: 'marketing',
    ...extra,
  };
};

export const legacyPost = (slug, extra = {}) => ({
  id: slug,
  slug,
  title: `Legacy ${slug}`,
  content: `<p>Legacy body ${slug}</p>`,
  excerpt: `Excerpt ${slug}`,
  category: 'Business',
  tags: [],
  publishedAt: '2026-01-02T00:00:00.000Z',
  updatedAt: '2026-01-02T00:00:00.000Z',
  author: { id: 'user-1', name: 'ATW Team', email: 'person@example.com' },
  ...extra,
});

export const marketingPost = (slug, extra = {}) => ({
  id: `post_${slug}`,
  slug,
  title: `Marketing ${slug}`,
  bodyHtml: `<p>Marketing body ${slug}</p>`,
  excerpt: `Excerpt ${slug}`,
  category: null,
  tags: [],
  seo: { title: `SEO ${slug}`, description: `Description ${slug}` },
  publishedAt: '2026-12-20T00:00:00.000Z',
  updatedAt: '2026-12-20T00:00:00.000Z',
  readTime: 1,
  author: { name: 'Ada Lovelace', id: 'user-2' },
  ...extra,
});
