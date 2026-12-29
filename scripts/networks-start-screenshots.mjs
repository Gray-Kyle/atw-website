#!/usr/bin/env node
/**
 * Capture /networks/start/ screenshots from dist (mocked intake API, no real posts).
 */
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, extname } from 'node:path';
import { pathToFileURL } from 'node:url';

const playwrightRoot =
  process.env.PLAYWRIGHT_CORE_ROOT || '/home/atw/.local/lib/node_modules/playwright-core';
const { chromium } = await import(pathToFileURL(`${playwrightRoot}/index.mjs`).href);

const root = process.env.ATW_WEBSITE_ROOT || join(import.meta.dirname, '..');
const dist = process.env.ATW_DIST || join(root, 'dist');
const outDir =
  process.env.ATW_NETWORKS_START_SHOTS ||
  '/home/atw/agents/refs/anrs32-simple-form/shots';

const MIME = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
};

function startStaticServer() {
  return new Promise((resolve) => {
    const server = createServer((req, res) => {
      let path = req.url?.split('?')[0] || '/';
      if (path.endsWith('/')) path += 'index.html';
      const file = join(dist, path);
      if (!existsSync(file) || file.indexOf(dist) !== 0) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const ext = extname(file);
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      res.end(readFileSync(file));
    });
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, base: `http://127.0.0.1:${port}` });
    });
  });
}

async function mockIntakeApi(page) {
  const fulfill = (route, body) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
  await page.route('**/api/public/intake/**/start', (route) => fulfill(route, { sessionToken: 'mock-session-token' }));
  await page.route('**/api/public/intake/**/progress', (route) => fulfill(route, { ok: true }));
  await page.route('**/api/public/intake/**/complete', (route) => fulfill(route, { ok: true }));
}

async function mockTurnstile(page) {
  await page.route('**/challenges.cloudflare.com/**', (route) => {
    if (route.request().url().includes('api.js')) {
      route.fulfill({
        status: 200,
        contentType: 'application/javascript',
        body: `window.turnstile={render:function(c,o){if(c){var s=document.createElement("span");s.className="mock-turnstile";c.appendChild(s);}if(o&&o.callback)setTimeout(function(){o.callback("screenshot-mock-turnstile");},50);return 1;},reset:function(){}};`,
      });
      return;
    }
    route.fulfill({ status: 200, contentType: 'text/plain', body: '' });
  });
}

async function waitForStepReady(page) {
  await page.waitForSelector('.ns-step', { state: 'attached' });
  const reduced = await page.evaluate(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  if (!reduced) await page.waitForTimeout(1000);
  await page.waitForFunction(() => {
    const el = document.querySelector('.ns-step');
    if (!el) return false;
    const op = parseFloat(getComputedStyle(el).opacity);
    return op >= 0.99;
  });
}

async function gotoFlow(page, base) {
  await page.goto(`${base}/networks/start/`, { waitUntil: 'networkidle' });
  await page.waitForSelector('#ns-stepHost h2');
  await waitForStepReady(page);
}

async function shot(page, file, width, height, { fullPage = false } = {}) {
  await page.setViewportSize({ width, height });
  await page.evaluate(() => window.scrollTo(0, 0));
  await waitForStepReady(page);
  await page.screenshot({ path: join(outDir, file), fullPage });
}

async function clickContinue(page) {
  await page.click('#ns-nextBtn');
  await waitForStepReady(page);
}

async function fillContactStep(page) {
  await page.fill('#name', 'Alex Morgan');
  await page.fill('#email', 'alex.morgan@example.com');
  await page.fill('#phone', '2165550142');
  await page.check('#consent');
  await page.waitForSelector('#ns-turnstile .mock-turnstile', { state: 'attached', timeout: 15000 });
  await page.waitForTimeout(200);
}

async function main() {
  mkdirSync(outDir, { recursive: true });
  const { server, base } = await startStaticServer();
  const browser = await chromium.launch({
    headless: true,
    executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome',
  });
  const page = await browser.newPage();
  await mockIntakeApi(page);
  await mockTurnstile(page);

  await gotoFlow(page, base);
  await fillContactStep(page);
  await shot(page, 'phone-step-1-get-started.png', 390, 844);

  await clickContinue(page);
  await shot(page, 'phone-step-2-audience.png', 390, 844);
  await page.click('[data-audience="residential"]');
  await waitForStepReady(page);

  await shot(page, 'phone-step-3-looking-for.png', 390, 844);
  await page.fill('#description', 'Whole-home Wi-Fi and a front door camera.');
  await clickContinue(page);
  await page.waitForSelector('#ns-step-title', { hasText: 'Thank You' });
  await shot(page, 'phone-step-4-thank-you.png', 390, 844);

  await gotoFlow(page, base);
  await fillContactStep(page);
  await shot(page, 'desktop-step-1-get-started.png', 1440, 900);

  await browser.close();
  server.close();
  console.log(`[screenshots] wrote images to ${outDir}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});