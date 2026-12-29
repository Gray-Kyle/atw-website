#!/usr/bin/env node
/**
 * Capture /networks/start/ screenshots from dist (no real API posts).
 */
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, extname } from 'node:path';
import { chromium } from 'playwright';

const root = process.env.ATW_WEBSITE_ROOT || join(import.meta.dirname, '..');
const dist = process.env.ATW_DIST || join(root, 'dist');
const outDir =
  process.env.ATW_NETWORKS_START_SHOTS ||
  '/home/atw/agents/refs/anrs31-networks-start/build-shots';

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

const sampleContact = {
  first: 'Alex',
  last: 'Morgan',
  email: 'alex.morgan@example.com',
  phone: '2165550142',
  consent: true,
  sms: false,
};

async function mockApi(page) {
  await page.route('**/api/contact', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: '{}' }),
  );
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

/** Wait for step slide-in (~1s) and confirm .ns-step opacity is 1. */
async function waitForStepReady(page) {
  await page.waitForSelector('.ns-step', { state: 'attached' });
  await page.waitForTimeout(1000);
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

async function shot(page, file, width, height, { fullPage = false, scrollY = 0 } = {}) {
  await page.setViewportSize({ width, height });
  if (scrollY) {
    await page.evaluate((y) => window.scrollTo(0, y), scrollY);
  } else {
    await page.evaluate(() => window.scrollTo(0, 0));
  }
  await waitForStepReady(page);
  await page.screenshot({ path: join(outDir, file), fullPage });
}

async function clickContinue(page) {
  await page.click('#ns-nextBtn');
  await waitForStepReady(page);
}

async function fillContactStep(page, c) {
  await page.fill('#first', c.first);
  await page.fill('#last', c.last);
  await page.fill('#email', c.email);
  await page.fill('#phone', c.phone);
  if (c.consent) await page.check('#consent');
  if (c.sms) await page.check('#sms');
}

async function advanceToResidentialNeeds(page) {
  await fillContactStep(page, sampleContact);
  await clickContinue(page);
  await page.click('.ns-opt[data-group="audience"][data-val="residential"]');
  await waitForStepReady(page);
  await clickContinue(page);
}

async function advanceThroughResidentialProperty(page) {
  for (const id of ['security', 'smarthome', 'techhelp']) {
    await page.click(`.ns-opt[data-group="needs"][data-val="${id}"]`);
    await page.waitForTimeout(150);
  }
  await clickContinue(page);
  await page.click('.ns-seg[data-seg="ptype"] button[data-val="Single-Family Home"]');
  await page.click('.ns-seg[data-seg="size"] button[data-val="1,500 to 2,500 sq ft"]');
  await page.click('.ns-seg[data-seg="floors"] button[data-val="2"]');
  await page.fill('#city', 'Cleveland');
  await page.fill('#zip', '44118');
  await clickContinue(page);
}

async function waitForTurnstileToken(page) {
  await page.waitForSelector('#ns-turnstile', { state: 'attached' });
  await page.waitForFunction(
    () => document.querySelector('#ns-turnstile .mock-turnstile') != null,
    { timeout: 15000 },
  );
  await page.waitForTimeout(200);
}

async function submitFromTermStep(page) {
  await waitForTurnstileToken(page);
  await clickContinue(page);
  await page.waitForSelector('#ns-step-title', { hasText: 'Thanks' });
  await waitForStepReady(page);
}

async function main() {
  mkdirSync(outDir, { recursive: true });
  const { server, base } = await startStaticServer();
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  await mockApi(page);
  await mockTurnstile(page);

  const tidy = outDir.includes('tidy-shots');

  if (tidy) {
    // Phone: contact (top, no announcement bar)
    await gotoFlow(page, base);
    await fillContactStep(page, sampleContact);
    await shot(page, 'phone-contact.png', 390, 844);

    // Phone: step 2 heading focus (no visible outline)
    await clickContinue(page);
    await page.waitForSelector('#ns-step-title:focus');
    await page.waitForTimeout(200);
    await shot(page, 'phone-step2-heading-focus.png', 390, 844);

    await page.click('.ns-opt[data-group="audience"][data-val="residential"]');
    await waitForStepReady(page);
    await clickContinue(page);
    for (const id of ['security', 'smarthome', 'techhelp']) {
      await page.click(`.ns-opt[data-group="needs"][data-val="${id}"]`);
      await page.waitForTimeout(150);
    }
    await shot(page, 'phone-residential-needs.png', 390, 844);
    await clickContinue(page);
    await page.click('.ns-seg[data-seg="ptype"] button[data-val="Single-Family Home"]');
    await page.click('.ns-seg[data-seg="size"] button[data-val="1,500 to 2,500 sq ft"]');
    await page.click('.ns-seg[data-seg="floors"] button[data-val="2"]');
    await page.fill('#city', 'Cleveland');
    await page.fill('#zip', '44118');
    await clickContinue(page);
    await page.click('.ns-opt[data-group="equipment"][data-val="Lease"]');
    await clickContinue(page);
    await page.click('.ns-opt[data-group="plan"][data-val="atw"]');
    await shot(page, 'phone-plan-lease.png', 390, 844);
    await clickContinue(page);
    await page.click('.ns-term[data-term="3"]');
    await waitForTurnstileToken(page);
    await shot(page, 'phone-term-turnstile.png', 390, 844);
    await submitFromTermStep(page);
    await shot(page, 'phone-confirm-residential.png', 390, 844);

    // Desktop flow
    await gotoFlow(page, base);
    await shot(page, 'desktop-contact.png', 1440, 900);
    await advanceToResidentialNeeds(page);
    await shot(page, 'desktop-residential-needs.png', 1440, 900);
    await advanceThroughResidentialProperty(page);
    await page.click('.ns-opt[data-group="equipment"][data-val="Buy"]');
    await clickContinue(page);
    await page.click('.ns-opt[data-group="plan"][data-val="self"]');
    await clickContinue(page);
    await page.click('.ns-term[data-term="1"]');
    await page.click('#ns-sumToggle');
    await page.waitForTimeout(300);
    await shot(page, 'desktop-term-summary.png', 1440, 900);

    const networksPage = await browser.newPage();
    await networksPage.goto(`${base}/networks/`, { waitUntil: 'networkidle' });
    await networksPage.setViewportSize({ width: 1440, height: 900 });
    await networksPage.evaluate(() => window.scrollTo(0, 0));
    await networksPage.waitForSelector('.orbit-announce-top-bar');
    await networksPage.screenshot({
      path: join(outDir, 'desktop-networks-page-announce.png'),
      fullPage: false,
    });
    await networksPage.close();
  } else {
    // Phone: contact
    await gotoFlow(page, base);
    await fillContactStep(page, sampleContact);
    await shot(page, 'phone-01-contact.png', 390, 844, { fullPage: true });
    await clickContinue(page);

    await shot(page, 'phone-02-audience.png', 390, 844, { fullPage: true });
    await page.click('.ns-opt[data-group="audience"][data-val="residential"]');
    await waitForStepReady(page);
    await clickContinue(page);

    for (const id of ['security', 'smarthome', 'techhelp']) {
      await page.click(`.ns-opt[data-group="needs"][data-val="${id}"]`);
      await page.waitForTimeout(150);
    }
    await shot(page, 'phone-03-residential-needs.png', 390, 844, { fullPage: true });
    await clickContinue(page);

    await page.click('.ns-seg[data-seg="ptype"] button[data-val="Single-Family Home"]');
    await page.click('.ns-seg[data-seg="size"] button[data-val="1,500 to 2,500 sq ft"]');
    await page.click('.ns-seg[data-seg="floors"] button[data-val="2"]');
    await page.fill('#city', 'Cleveland');
    await page.fill('#zip', '44118');
    await clickContinue(page);

    await page.click('.ns-opt[data-group="equipment"][data-val="Lease"]');
    await clickContinue(page);
    await page.click('.ns-opt[data-group="plan"][data-val="atw"]');
    await shot(page, 'phone-04-plan-lease.png', 390, 844, { fullPage: true });
    await clickContinue(page);

    await page.click('.ns-term[data-term="3"]');
    await page.click('#ns-sumToggle');
    await page.waitForTimeout(300);
    await shot(page, 'phone-05-term-summary.png', 390, 844, { fullPage: true });

    await submitFromTermStep(page);
    await shot(page, 'phone-06-confirm-residential.png', 390, 844, { fullPage: true });

    await gotoFlow(page, base);
    await fillContactStep(page, sampleContact);
    await clickContinue(page);
    await page.click('.ns-opt[data-group="audience"][data-val="business"]');
    await clickContinue(page);
    for (const id of ['wifi', 'cameras']) {
      await page.click(`.ns-opt[data-group="needs"][data-val="${id}"]`);
    }
    await clickContinue(page);
    await page.fill('#bizname', 'Lakeview Dental');
    await page.click('.ns-seg[data-seg="ptype"] button[data-val="Office"]');
    await page.click('.ns-seg[data-seg="sites"] button[data-val="1"]');
    await page.click('.ns-seg[data-seg="size"] button[data-val="Under 2,500 sq ft"]');
    await page.fill('#city', 'Lakewood');
    await page.fill('#zip', '44107');
    await clickContinue(page);
    await page.click('.ns-opt[data-group="equipment"][data-val="Buy"]');
    await clickContinue(page);
    await page.click('.ns-term[data-term="5"]');
    await submitFromTermStep(page);
    await shot(page, 'phone-07-confirm-business.png', 390, 844, { fullPage: true });

    await gotoFlow(page, base);
    await shot(page, 'desktop-01-contact.png', 1440, 900, { fullPage: true });

    await fillContactStep(page, sampleContact);
    await clickContinue(page);
    await page.click('.ns-opt[data-group="audience"][data-val="residential"]');
    await clickContinue(page);
    for (const id of ['security', 'smarthome', 'techhelp']) {
      await page.click(`.ns-opt[data-group="needs"][data-val="${id}"]`);
    }
    await shot(page, 'desktop-02-residential-needs.png', 1440, 900, { fullPage: true });

    await clickContinue(page);
    await page.click('.ns-seg[data-seg="ptype"] button[data-val="Townhome"]');
    await page.click('.ns-seg[data-seg="size"] button[data-val="Under 1,500 sq ft"]');
    await page.click('.ns-seg[data-seg="floors"] button[data-val="2"]');
    await page.fill('#city', 'Cleveland');
    await page.fill('#zip', '44106');
    await clickContinue(page);
    await page.click('.ns-opt[data-group="equipment"][data-val="Buy"]');
    await clickContinue(page);
    await page.click('.ns-opt[data-group="plan"][data-val="self"]');
    await clickContinue(page);
    await page.click('.ns-term[data-term="1"]');
    await page.click('#ns-sumToggle');
    await page.waitForTimeout(300);
    await shot(page, 'desktop-03-term-summary.png', 1440, 900, { fullPage: true });
  }

  await browser.close();
  server.close();
  console.log(`[screenshots] wrote images to ${outDir}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});