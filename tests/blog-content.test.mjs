import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { missingVideos, renderPostBody, resolveMediaUrl, videoEmbed } from '../src/lib/blogContent.mjs';
import { fileVideo, youtubeVideo } from './helpers/mock-feeds.mjs';

const marketing = { source: 'marketing', assetExists: () => false };
const render = (html, options = {}) => renderPostBody(html, { ...marketing, ...options });

describe('sanitizing', () => {
  it('removes scripts, handlers, unsafe URLs, and unlisted tags', () => {
    const html = render(`<p onclick="steal()">Hi <script>alert(1)</script></p>
      <img src="https://cdn.example.com/a.png" onerror="alert(1)">
      <a href="javascript:alert(1)">x</a><a href="JaVa&#10;Script:alert(1)">y</a>
      <svg onload="alert(1)"><script>alert(2)</script></svg>
      <form action="https://evil.example"><input name="q"></form>
      <object data="https://evil.example/x.swf"></object><style>body{display:none}</style>
      <iframe srcdoc="<script>alert(3)</script>"></iframe>
      <iframe src="https://evil.example/embed/dQw4w9WgXcQ"></iframe>
      <img src="data:image/svg+xml;base64,PHN2Zz4=">`);
    assert.doesNotMatch(html, /script|alert|onclick|onerror|onload|srcdoc|evil|<form|<input|<object|<style|<svg|data:/i);
    assert.match(html, /<img src="https:\/\/cdn\.example\.com\/a\.png"/);
  });

  it('does not let Marketing posts use site classes or positioning', () => {
    const html = render('<div class="fixed inset-0" style="position:fixed;text-align:center">x</div>');
    assert.equal(html, '<div style="text-align:center">x</div>');
  });

  it('keeps formatting, tables, and code', () => {
    const source =
      '<h2>A</h2><h3>B</h3><ul><li><strong>one</strong></li></ul><blockquote><em>q</em></blockquote>' +
      '<pre><code class="language-js">a &lt; b</code></pre><table><tbody><tr><td colspan="2">c</td></tr></tbody></table>';
    assert.equal(render(source), source);
  });

  it('protects new-tab links and leaves normal links alone', () => {
    assert.equal(
      render('<a href="https://example.com/?a=1&amp;b=2" target="_blank">x</a>'),
      '<a href="https://example.com/?a=1&amp;b=2" target="_blank" rel="noopener noreferrer">x</a>',
    );
    assert.equal(render('<a href="/one/">One</a>'), '<a href="/one/">One</a>');
    assert.equal(render('<a href="mailto:a@atw.net">m</a>'), '<a href="mailto:a@atw.net">m</a>');
  });
});

describe('body text', () => {
  it('renders Markdown and unwraps a code-fenced HTML draft', () => {
    assert.match(render('Intro\n\n## Heading\n\n- item'), /<h2>Heading<\/h2>[\s\S]*<li>item<\/li>/);
    assert.equal(render('```html\n<p>Draft</p>\n```'), '<p>Draft</p>');
  });

  it('drops an h1 that repeats the title and demotes any other', () => {
    assert.equal(render('<h1>Don&#x27;t Wait</h1><p>x</p>', { title: "Don't Wait" }), '<p>x</p>');
    assert.equal(render('<h1>Other</h1>', { title: 'Title' }), '<h2>Other</h2>');
  });

  it('points category links at pages that exist', () => {
    const categorySlugs = new Set(['business']);
    assert.match(render('<a href="/blog/category/business">b</a>', { categorySlugs }), /href="\/blog\/category\/business\/"/);
    assert.match(render('<a href="/blog/category/gone">b</a>', { categorySlugs }), /href="\/blog\/"/);
  });
});

describe('images', () => {
  it('keeps alt text and size, lazy loads, and sizes a srcset', () => {
    const html = render(
      '<img src="https://c.example/a.png" srcset="https://c.example/a.png 800w, https://c.example/b.png 1600w" alt="Chart" width="800" height="400">',
    );
    assert.match(html, /alt="Chart"/);
    assert.match(html, /width="800" height="400"/);
    assert.match(html, /loading="lazy"/);
    assert.match(html, /srcset="https:\/\/c\.example\/a\.png 800w, https:\/\/c\.example\/b\.png 1600w"/);
    assert.match(html, /sizes="/);
    assert.match(render('<img src="https://c.example/a.png">'), /alt=""/);
  });

  it('resolves relative, http, and missing files', () => {
    assert.equal(resolveMediaUrl('/uploads/gone.png', marketing), null);
    assert.equal(resolveMediaUrl('http://c.example/a.png', marketing), 'https://c.example/a.png');
    assert.equal(resolveMediaUrl('/images/a.png', { source: 'legacy', assetExists: () => true }), '/images/a.png');
    assert.equal(resolveMediaUrl('/images/gone.png', { source: 'legacy', assetExists: () => false }), null);
  });
});

describe('video', () => {
  it('normalizes YouTube and Vimeo URLs', () => {
    const yt = 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ';
    for (const url of [
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=abc',
      'https://youtu.be/dQw4w9WgXcQ?si=abc',
      'https://www.youtube.com/embed/dQw4w9WgXcQ',
      '//www.youtube.com/embed/dQw4w9WgXcQ',
      'https://m.youtube.com/shorts/dQw4w9WgXcQ',
    ]) {
      assert.equal(videoEmbed(url)?.src, yt, url);
    }
    assert.equal(videoEmbed('https://youtu.be/dQw4w9WgXcQ?t=1m30s')?.src, `${yt}?start=90`);
    assert.equal(videoEmbed('https://vimeo.com/76979871')?.src, 'https://player.vimeo.com/video/76979871');
    assert.equal(videoEmbed('https://vimeo.com/76979871/abc123')?.src, 'https://player.vimeo.com/video/76979871?h=abc123');
    assert.equal(videoEmbed('https://youtube.com.evil.example/embed/dQw4w9WgXcQ'), null);
  });

  it('keeps iframes and uploaded files, with controls and no autoplay', () => {
    assert.match(render('<iframe src="https://www.youtube.com/embed/dQw4w9WgXcQ"></iframe>'), /title="YouTube video"/);
    const html = render('<video autoplay loop src="https://c.example/v.mp4" poster="https://c.example/p.jpg"></video>');
    assert.match(html, /<video src="https:\/\/c\.example\/v\.mp4" poster="https:\/\/c\.example\/p\.jpg" controls/);
    assert.doesNotMatch(html, /autoplay|loop/);
    assert.match(
      render('<video controls><source src="https://c.example/v.webm" type="video/webm"></video>'),
      /<source src="https:\/\/c\.example\/v\.webm" type="video\/webm"/,
    );
  });

  it('turns a video URL alone in a paragraph into a player', () => {
    assert.match(render('<p>https://youtu.be/dQw4w9WgXcQ</p>'), /^<iframe /);
    assert.match(render('<p><a href="https://vimeo.com/76979871">https://vimeo.com/76979871</a></p>'), /^<iframe /);
    assert.match(render('<p>https://c.example/v.mp4</p>'), /^<video /);
    assert.equal(render('<p>https://example.com/</p>'), '<p>https://example.com/</p>');
  });

  it('reports listed videos that are not in the body', () => {
    const html = render(
      '<iframe src="https://www.youtube.com/embed/dQw4w9WgXcQ"></iframe><video src="https://c.example/v.mp4?a=1&amp;b=2"></video>',
    );
    assert.deepEqual(missingVideos(html, [youtubeVideo('dQw4w9WgXcQ'), fileVideo('https://c.example/v.mp4?a=1&b=2')]), []);
    assert.equal(missingVideos(html, [youtubeVideo('aqz-KE-bpKQ')]).length, 1);
  });
});
