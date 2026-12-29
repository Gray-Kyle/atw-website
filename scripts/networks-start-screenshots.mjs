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
const outDir = '/home/atw/agents/refs/anrs31-networks-start/build-shots';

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
        body: `window.turnstile={render:function(c,o){if(o&&o.callback)setTimeout(function(){o.callback("screenshot-mock-turnstile");},50);return 1;},reset:function(){}};`,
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

async function shot(page, file, width, height) {
  await page.setViewportSize({ width, height });
  await waitForStepReady(page);
  await page.screenshot({ path: join(outDir, file), fullPage: true });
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

async function submitFromTermStep(page) {
  await page.waitForSelector('#ns-turnstile', { state: 'attached' });
  await page.waitForTimeout(3500);
  await page.evaluate(() => {
    window.__networksStart?.setTurnstileToken('screenshot-mock-turnstile');
  });
  await page.waitForTimeout(300);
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

  // Phone: contact
  await gotoFlow(page, base);
  await fillContactStep(page, sampleContact);
  await shot(page, 'phone-01-contact.png', 390, 844);
  await clickContinue(page);

  // Phone: audience
  await shot(page, 'phone-02-audience.png', 390, 844);
  await page.click('.ns-opt[data-group="audience"][data-val="residential"]');
  await waitForStepReady(page);
  await clickContinue(page);

  // Phone: residential needs (Smart Security, Smart Home, At-Home Tech Help)
  for (const id of ['security', 'smarthome', 'techhelp']) {
    await page.click(`.ns-opt[data-group="needs"][data-val="${id}"]`);
    await page.waitForTimeout(150);
  }
  await shot(page, 'phone-03-residential-needs.png', 390, 844);
  await clickContinue(page);

  // Property
  await page.click('.ns-seg[data-seg="ptype"] button[data-val="Single-Family Home"]');
  await page.click('.ns-seg[data-seg="size"] button[data-val="1,500 to 2,500 sq ft"]');
  await page.click('.ns-seg[data-seg="floors"] button[data-val="2"]');
  await page.fill('#city', 'Cleveland');
  await page.fill('#zip', '44118');
  await clickContinue(page);

  // Phone: plan (lease)
  await page.click('.ns-opt[data-group="equipment"][data-val="Lease"]');
  await clickContinue(page);
  await page.click('.ns-opt[data-group="plan"][data-val="atw"]');
  await shot(page, 'phone-04-plan-lease.png', 390, 844);
  await clickContinue(page);

  // Phone: term with summary open
  await page.click('.ns-term[data-term="3"]');
  await page.click('#ns-sumToggle');
  await page.waitForTimeout(300);
  await shot(page, 'phone-05-term-summary.png', 390, 844);

  // Phone: residential confirmation (real submit, mocked API)
  await submitFromTermStep(page);
  await shot(page, 'phone-06-confirm-residential.png', 390, 844);

  // Phone: business confirmation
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
  await shot(page, 'phone-07-confirm-business.png', 390, 844);

  // Desktop: contact
  await gotoFlow(page, base);
  await shot(page, 'desktop-01-contact.png', 1440, 900);

  // Desktop: residential needs (via apply for speed, then wait animation)
  await page.evaluate(() => {
    window.__networksStart.apply(
      {
        contact: { first: 'Alex', last: 'Morgan', email: 'alex.morgan@example.com', phone: '2165550142' },
        consent: true,
        audience: 'residential',
        needs: ['security', 'smarthome', 'techhelp'],
      },
      2,
    );
  });
  await waitForStepReady(page);
  await shot(page, 'desktop-02-residential-needs.png', 1440, 900);

  // Desktop: term with summary
  await page.evaluate(() => {
    window.__networksStart.apply(
      {
        property: { ptype: 'Townhome', size: 'Under 1,500 sq ft', floors: '2', city: 'Cleveland', zip: '44106' },
        equipment: 'Buy',
        plan: 'self',
        term: '1',
      },
      6,
    );
    window.__networksStart.openSummary();
  });
  await waitForStepReady(page);
  await page.waitForTimeout(300);
  await shot(page, 'desktop-03-term-summary.png', 1440, 900);

  await browser.close();
  server.close();
  console.log(`[screenshots] wrote images to ${outDir}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});