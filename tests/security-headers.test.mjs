/** Security headers: CSP hashes, dist/_headers, and the Pages workers. */
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { applySecurityHeaders, buildCsp, inlineScriptHashes } from '../scripts/security-headers.mjs';

const run = promisify(execFile);
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const sha = (body) => `'sha256-${createHash('sha256').update(body, 'utf8').digest('base64')}'`;

function headerValue(headersFile, name) {
  const lines = headersFile.split('\n');
  const start = lines.findIndex((l) => l.trim() === '/*');
  assert.ok(start >= 0, '/* rule in _headers');
  for (const line of lines.slice(start + 1)) {
    if (line.trim() && !/^\s/.test(line)) break;
    const m = line.match(/^\s+([^:]+):\s*(.*)$/);
    if (m && m[1].toLowerCase() === name.toLowerCase()) return m[2];
  }
  return null;
}

describe('security header helpers', () => {
  it('hashes executable inline scripts and skips data blocks and external scripts', () => {
    const html = [
      '<script>console.log(1)</script>',
      '<script type="module">const a = 1;</script>',
      '<script type="application/ld+json">{"@type":"Thing"}</script>',
      '<script src="/js/contact-form.js" defer></script>',
    ].join('\n');
    assert.deepEqual(inlineScriptHashes(html), [sha('console.log(1)'), sha('const a = 1;')]);
  });

  it('builds a strict policy without unsafe-inline or unsafe-eval for scripts', () => {
    const csp = buildCsp([sha('x')]);
    const scriptSrc = csp.split('; ').find((d) => d.startsWith('script-src '));
    assert.ok(scriptSrc.includes(sha('x')));
    assert.ok(!scriptSrc.includes("'unsafe-inline'"));
    assert.ok(!csp.includes("'unsafe-eval'"));
    for (const directive of [
      "default-src 'self'",
      "base-uri 'self'",
      "object-src 'none'",
      "frame-ancestors 'none'",
      "form-action 'self'",
      'upgrade-insecure-requests',
    ]) {
      assert.ok(csp.split('; ').includes(directive), directive);
    }
  });
});

describe('security headers in the production build', { timeout: 300_000 }, () => {
  let out;
  before(async () => {
    out = mkdtempSync(join(tmpdir(), 'sec-dist-'));
    await run('npm', ['run', 'build'], {
      cwd: root,
      env: { ...process.env, CF_PAGES: '', CF_PAGES_BRANCH: '', ATW_DESIGN_VARIANT: '' },
      maxBuffer: 1 << 26,
    });
    cpSync(join(root, 'dist'), out, { recursive: true });
  });
  after(() => {
    if (out) rmSync(out, { recursive: true, force: true });
  });

  it('writes CSP, frame, permissions, nosniff, and referrer headers to dist/_headers', () => {
    const headers = readFileSync(join(out, '_headers'), 'utf8');
    const csp = headerValue(headers, 'Content-Security-Policy');
    assert.ok(csp, 'CSP present');
    assert.match(csp, /frame-ancestors 'none'/);
    assert.equal(headerValue(headers, 'X-Frame-Options'), 'DENY');
    assert.match(headerValue(headers, 'Permissions-Policy') ?? '', /camera=\(\)/);
    assert.match(headerValue(headers, 'Permissions-Policy') ?? '', /microphone=\(\)/);
    assert.match(headerValue(headers, 'Permissions-Policy') ?? '', /geolocation=\(\)/);
    assert.equal(headerValue(headers, 'X-Content-Type-Options'), 'nosniff');
    assert.equal(headerValue(headers, 'Referrer-Policy'), 'strict-origin-when-cross-origin');
    // Existing cache rules are kept.
    assert.match(headers, /\/_astro\/\*\n\s+Cache-Control: public, max-age=31536000, immutable/);
  });

  it('allows every inline script in the built HTML by hash', () => {
    const csp = headerValue(readFileSync(join(out, '_headers'), 'utf8'), 'Content-Security-Policy');
    const pages = ['index.html', 'blog/index.html', 'contact/index.html', 'book/index.html', 'forms/index.html', 'privacy-choices/index.html'];
    for (const page of pages) {
      for (const hash of inlineScriptHashes(readFileSync(join(out, page), 'utf8'))) {
        assert.ok(csp.includes(hash), `${page} inline script ${hash} missing from CSP`);
      }
    }
  });

  it('embeds the same CSP in the Pages worker and leaves no placeholder', async () => {
    const csp = headerValue(readFileSync(join(out, '_headers'), 'utf8'), 'Content-Security-Policy');
    const worker = readFileSync(join(out, '_worker.js'), 'utf8');
    assert.ok(!worker.includes('__ATW_CSP__'));
    assert.ok(worker.includes(JSON.stringify(csp)));

    const mod = await import(`file://${join(out, '_worker.js')}`);
    const assets = {
      fetch: async () =>
        new Response('<!doctype html><title>ok</title>', {
          headers: { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': csp },
        }),
    };
    const check = (res) => {
      assert.equal(res.headers.get('Content-Security-Policy'), csp);
      assert.equal(res.headers.get('X-Frame-Options'), 'DENY');
      assert.match(res.headers.get('Permissions-Policy') ?? '', /camera=\(\)/);
      assert.equal(res.headers.get('X-Content-Type-Options'), 'nosniff');
      assert.equal(res.headers.get('Referrer-Policy'), 'strict-origin-when-cross-origin');
    };
    const get = (path) => mod.default.fetch(new Request(`https://atw.net${path}`), { ASSETS: assets });

    const home = await get('/');
    assert.equal(home.status, 200);
    assert.equal(await home.text(), '<!doctype html><title>ok</title>');
    check(home);

    const redirect = await get('/orbit');
    assert.equal(redirect.status, 301);
    assert.equal(new URL(redirect.headers.get('Location')).pathname, '/orbit/');
    check(redirect);

    const missingApi = await get('/api/nope');
    assert.equal(missingApi.status, 404);
    check(missingApi);
  });

  it('does not duplicate the generated block when applied twice', () => {
    const dir = mkdtempSync(join(tmpdir(), 'sec-twice-'));
    try {
      mkdirSync(join(dir, 'x'));
      writeFileSync(join(dir, 'index.html'), '<script>1</script>');
      writeFileSync(join(dir, '_headers'), '/js/*\n  Cache-Control: public\n');
      cpSync(join(root, 'pages-worker', '_worker.js'), join(dir, '_worker.js'));
      applySecurityHeaders(dir);
      // Worker placeholder is consumed on the first pass; restore it to simulate a fresh copy.
      cpSync(join(root, 'pages-worker', '_worker.js'), join(dir, '_worker.js'));
      applySecurityHeaders(dir);
      const headers = readFileSync(join(dir, '_headers'), 'utf8');
      assert.equal(headers.split('# BEGIN atw security headers').length, 2);
      assert.match(headers, /\/js\/\*/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
