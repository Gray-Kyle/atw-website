/**
 * Turns a post body from the CMS (HTML or Markdown) into sanitized static HTML.
 * Everything not listed here is removed, so new markup must be allowed on purpose.
 */
import { marked } from 'marked';
import sanitizeHtml from 'sanitize-html';

const ONE_ORIGIN = 'https://one.atw.net';
const SITE_HOSTS = new Set(['atw.net', 'www.atw.net']);
export const VIDEO_EMBED_HOSTS = ['www.youtube-nocookie.com', 'player.vimeo.com'];

const VIDEO_FILE = /\.(mp4|m4v|webm|ogv|mov)$/i;
const DATA_IMAGE = /^data:image\/(png|jpe?g|gif|webp|avif);base64,[a-z0-9+/=\s]+$/i;
const RESPONSIVE_SIZES = '(min-width: 1024px) 48rem, 100vw';

/** Links in imported legacy posts that point at pages the site has since renamed. */
const RENAMED_PATHS = new Map([['/team', '/about/']]);

/** @param {string} value */
function decodeAmp(value) {
  return value.replace(/&amp;/g, '&');
}

/** @param {string} value */
function escapeAttr(value) {
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
}

/** @param {string} value @param {string} [base] */
function parseUrl(value, base) {
  try {
    return new URL(value, base);
  } catch {
    return null;
  }
}

/** @param {string | null} value */
function startSeconds(value) {
  const match = (value ?? '').match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/);
  if (!match) return 0;
  return Number(match[1] || 0) * 3600 + Number(match[2] || 0) * 60 + Number(match[3] || 0);
}

/**
 * Canonical embed for a YouTube or Vimeo URL in any of its share forms.
 * @param {string} value
 * @returns {{ src: string, title: string, vertical: boolean } | null}
 */
export function videoEmbed(value) {
  const url = parseUrl(value.trim(), 'https://invalid.example');
  if (!url || !/^https?:$/.test(url.protocol)) return null;
  const host = url.hostname.replace(/^(www|m|music)\./, '');
  const parts = url.pathname.split('/').filter(Boolean);

  if (host === 'youtu.be' || host === 'youtube.com' || host === 'youtube-nocookie.com') {
    const byPath = ['embed', 'shorts', 'live', 'v'].includes(parts[0]) ? parts[1] : null;
    const id = host === 'youtu.be' ? parts[0] : (byPath ?? url.searchParams.get('v'));
    if (!id || !/^[\w-]{11}$/.test(id)) return null;
    const start = startSeconds(url.searchParams.get('start') ?? url.searchParams.get('t'));
    return {
      src: `https://www.youtube-nocookie.com/embed/${id}${start ? `?start=${start}` : ''}`,
      title: 'YouTube video',
      vertical: parts[0] === 'shorts',
    };
  }

  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const index = parts.findIndex((part) => /^\d+$/.test(part));
    if (index < 0) return null;
    // Unlisted Vimeo videos need their hash, as ?h= or as the next path segment.
    const hash = url.searchParams.get('h') ?? parts[index + 1];
    const query = hash && /^[a-z0-9]+$/i.test(hash) ? `?h=${hash}` : '';
    return {
      src: `https://player.vimeo.com/video/${parts[index]}${query}`,
      title: 'Vimeo video',
      vertical: false,
    };
  }
  return null;
}

/** Embed markup for a bare video URL, or null when it is not a video. @param {string} value */
export function videoHtml(value) {
  const embed = videoEmbed(value);
  if (embed) return `<iframe src="${escapeAttr(value.trim())}"></iframe>`;
  const url = parseUrl(value.trim());
  if (url && /^https?:$/.test(url.protocol) && VIDEO_FILE.test(url.pathname)) {
    return `<video src="${escapeAttr(url.href)}"></video>`;
  }
  return null;
}

/** A video URL alone in a paragraph, or an oembed tag, becomes a player. @param {string} html */
function embedBareVideoUrls(html) {
  return html
    .replace(
      /<p\b[^>]*>\s*(?:<a\b[^>]*>\s*)?(https?:\/\/[^\s<]+)\s*(?:<\/a>\s*)?<\/p>/gi,
      (full, url) => videoHtml(decodeAmp(url)) ?? full,
    )
    .replace(
      /<oembed\b[^>]*\burl="([^"]+)"[^>]*>(?:\s*<\/oembed>)?/gi,
      (_full, url) => videoHtml(decodeAmp(url)) ?? '',
    );
}

/** @param {string} value */
function comparable(value) {
  return value
    .replace(/<[^>]+>/g, '')
    .replace(/&#?\w+;/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '');
}

/** The page template prints the title, so a matching leading h1 would repeat it. */
function dropTitleHeading(/** @type {string} */ html, /** @type {string} */ title) {
  return html.replace(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i, (full, inner) =>
    comparable(inner) === comparable(title.replace(/['"\u2019]/g, '')) ? '' : full,
  );
}

/**
 * @typedef {object} RenderOptions
 * @property {'marketing' | 'legacy'} [source]
 * @property {string} [title] Post title, used to drop a repeated h1.
 * @property {string[]} [videos] Video URLs stored outside the body.
 * @property {(path: string) => boolean} [assetExists] Whether a root-relative file ships with this site.
 * @property {ReadonlySet<string>} [categorySlugs] Category pages that exist.
 */

/**
 * Absolute https URL (or a root-relative path that ships with this site) for an image or
 * video, or null when it cannot load.
 * @param {string | undefined} value
 * @param {RenderOptions} [options]
 */
export function resolveMediaUrl(value, options = {}) {
  const src = (value ?? '').trim();
  if (!src) return null;
  if (/^data:/i.test(src)) return DATA_IMAGE.test(src) ? src : null;
  const url = parseUrl(src, 'https://atw.net');
  if (!url || !/^https?:$/.test(url.protocol)) return null;
  if (SITE_HOSTS.has(url.hostname) && options.assetExists) {
    const path = decodeURI(url.pathname);
    if (options.assetExists(path)) return `${url.pathname}${url.search}`;
    // Marketing uploads may be stored as paths on the One app.
    if (options.source === 'marketing' && !/^(https?:)?\/\//i.test(src)) {
      return new URL(src, ONE_ORIGIN).href;
    }
    return null;
  }
  url.protocol = 'https:';
  return url.href;
}

/** @param {string | undefined} srcset @param {RenderOptions} options */
function resolveSrcset(srcset, options) {
  if (!srcset) return '';
  return srcset
    .split(/,\s+/)
    .map((entry) => {
      const [src, descriptor = ''] = entry.trim().split(/\s+/);
      const resolved = resolveMediaUrl(src, options);
      return resolved && /^(\d+(\.\d+)?[wx])?$/.test(descriptor) ? `${resolved} ${descriptor}`.trim() : '';
    })
    .filter(Boolean)
    .join(', ');
}

/** @param {string | undefined} href @param {RenderOptions} options */
function resolveHref(href, options) {
  const value = (href ?? '').trim();
  if (/^www\./i.test(value)) return `https://${value}`;
  if (value.startsWith('//')) return `https:${value}`;
  const path = value.replace(/^https?:\/\/(www\.)?atw\.net(?=\/)/i, '').replace(/\/$/, '');
  const category = path.match(/^\/blog\/category\/([^/?#]+)$/);
  if (category) return options.categorySlugs?.has(category[1]) ? `${path}/` : '/blog/';
  return RENAMED_PATHS.get(path) ?? value;
}

/** Keep only attributes with a value. @param {Record<string, string | null | undefined>} attribs */
function compact(attribs) {
  /** @type {Record<string, string>} */
  const out = {};
  for (const [name, value] of Object.entries(attribs)) {
    if (value !== null && value !== undefined) out[name] = value;
  }
  return out;
}

const digits = (/** @type {string | undefined} */ value) =>
  /^\d{1,5}$/.test(value ?? '') ? value : undefined;

const TEXT_TAGS = [
  'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'div', 'section', 'article', 'header', 'footer', 'nav', 'aside',
  'span', 'br', 'hr', 'wbr', 'strong', 'b', 'em', 'i', 'u', 's', 'del', 'ins', 'mark', 'small', 'sub',
  'sup', 'abbr', 'cite', 'q', 'kbd', 'samp', 'var', 'code', 'pre', 'blockquote', 'ul', 'ol', 'li',
  'dl', 'dt', 'dd', 'details', 'summary', 'time', 'address', 'figure', 'figcaption', 'table',
  'caption', 'colgroup', 'col', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td', 'a',
];
const MEDIA_TAGS = ['img', 'picture', 'source', 'video', 'audio', 'track', 'iframe'];
const SVG_ATTRIBUTES = [
  'xmlns', 'viewbox', 'fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin',
  'width', 'height', 'aria-hidden', 'd', 'fill-rule', 'clip-rule',
];

/** @param {string} html @param {RenderOptions} [options] */
export function sanitizePostHtml(html, options = {}) {
  // Imported legacy posts were written with this site's utility classes and inline icons.
  // Marketing posts get neither, so a class name cannot restyle or cover the page.
  const legacy = options.source !== 'marketing';

  return sanitizeHtml(html, {
    allowedTags: [...TEXT_TAGS, ...MEDIA_TAGS, ...(legacy ? ['svg', 'path'] : [])],
    allowedAttributes: {
      '*': ['style', 'lang', 'dir', 'title', 'aria-label', ...(legacy ? ['class'] : [])],
      ...Object.fromEntries(['h2', 'h3', 'h4', 'h5', 'h6', 'p', 'li', 'sup', 'section'].map((tag) => [tag, ['id']])),
      a: ['id', 'href', 'target', 'rel'],
      code: ['class'],
      ol: ['start', 'reversed', 'type'],
      time: ['datetime'],
      th: ['colspan', 'rowspan', 'scope'],
      td: ['colspan', 'rowspan'],
      col: ['span'],
      details: ['open'],
      img: ['src', 'srcset', 'sizes', 'alt', 'width', 'height', 'loading', 'decoding'],
      source: ['src', 'srcset', 'sizes', 'type', 'media'],
      video: ['src', 'poster', 'width', 'height', 'controls', 'preload', 'playsinline'],
      audio: ['src', 'controls', 'preload'],
      track: ['src', 'kind', 'srclang', 'label', 'default'],
      iframe: ['src', 'title', 'loading', 'allow', 'allowfullscreen', 'referrerpolicy', 'class'],
      svg: SVG_ATTRIBUTES,
      path: SVG_ATTRIBUTES,
    },
    allowedClasses: legacy ? {} : { code: ['language-*'], iframe: ['blog-video-vertical'] },
    allowedStyles: { '*': { 'text-align': [/^(left|right|center|justify)$/] } },
    allowedSchemes: ['http', 'https', 'mailto', 'tel'],
    allowedSchemesByTag: { img: ['https', 'data'], video: ['https'], audio: ['https'], source: ['https'], track: ['https'] },
    allowedIframeHostnames: VIDEO_EMBED_HOSTS,
    allowIframeRelativeUrls: false,
    transformTags: {
      h1: 'h2',
      main: 'div',
      a: (tagName, attribs) => ({
        tagName,
        attribs: compact({
          ...attribs,
          href: attribs.href === undefined ? undefined : resolveHref(attribs.href, options),
          target: attribs.target === '_blank' ? '_blank' : undefined,
          rel: attribs.target === '_blank' ? 'noopener noreferrer' : undefined,
        }),
      }),
      img: (tagName, attribs) => {
        const srcset = resolveSrcset(attribs.srcset, options) || undefined;
        return {
          tagName,
          attribs: compact({
            ...attribs,
            src: resolveMediaUrl(attribs.src, options),
            srcset,
            sizes: srcset ? attribs.sizes || RESPONSIVE_SIZES : undefined,
            alt: (attribs.alt ?? attribs.title ?? '').trim(),
            width: digits(attribs.width),
            height: digits(attribs.height),
            loading: 'lazy',
            decoding: 'async',
          }),
        };
      },
      source: (tagName, attribs) => ({
        tagName,
        attribs: compact({
          ...attribs,
          src: resolveMediaUrl(attribs.src, options),
          srcset: resolveSrcset(attribs.srcset, options) || undefined,
        }),
      }),
      video: (tagName, attribs) => ({
        tagName,
        attribs: compact({
          src: resolveMediaUrl(attribs.src, options),
          poster: resolveMediaUrl(attribs.poster, options),
          title: attribs.title,
          width: digits(attribs.width),
          height: digits(attribs.height),
          controls: '',
          playsinline: '',
          preload: 'metadata',
        }),
      }),
      audio: (tagName, attribs) => ({
        tagName,
        attribs: compact({
          src: resolveMediaUrl(attribs.src, options),
          controls: '',
          preload: 'metadata',
        }),
      }),
      track: (tagName, attribs) => ({
        tagName,
        attribs: compact({ ...attribs, src: resolveMediaUrl(attribs.src, options) }),
      }),
      iframe: (tagName, attribs) => {
        const embed = videoEmbed(attribs.src ?? '');
        if (!embed) return { tagName, attribs: {} };
        return {
          tagName,
          attribs: compact({
            src: embed.src,
            title: attribs.title?.trim() || embed.title,
            class: embed.vertical ? 'blog-video-vertical' : undefined,
            loading: 'lazy',
            allow: 'accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share',
            allowfullscreen: '',
            referrerpolicy: 'strict-origin-when-cross-origin',
          }),
        };
      },
    },
    exclusiveFilter: (frame) => {
      if (frame.tag === 'img' || frame.tag === 'iframe' || frame.tag === 'track') return !frame.attribs.src;
      if (frame.tag === 'source') return !frame.attribs.src && !frame.attribs.srcset;
      return false;
    },
  }).replace(/<(video|audio)\b([^>]*)>([\s\S]*?)<\/\1>/g, (full, _tag, attribs, inner) =>
    / src="/.test(attribs) || inner.includes('<source ') ? full : '',
  );
}

/**
 * @param {string} content HTML or Markdown from the CMS
 * @param {RenderOptions} [options]
 */
export function renderPostBody(content, options = {}) {
  // AI-drafted bodies sometimes arrive wrapped in a Markdown code fence.
  const body = content
    .trim()
    .replace(/^```(?:html|markdown|md)?\s*\n([\s\S]*?)\n```$/i, '$1')
    .trim();
  let html = body.startsWith('<') ? body : String(marked.parse(body));
  html = embedBareVideoUrls(dropTitleHeading(html, options.title ?? ''));

  const clean = sanitizePostHtml(html, options);
  const extra = (options.videos ?? [])
    .map((url) => sanitizePostHtml(videoHtml(url) ?? '', options))
    .filter((video) => {
      const src = video.match(/ src="([^"?]+)/)?.[1];
      return src && !clean.includes(src);
    });
  return [...extra, clean].join('\n');
}
