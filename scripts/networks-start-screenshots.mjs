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

async function gotoFlow(page, base) {
  await page.goto(`${base}/networks/start/`, { waitUntil: 'networkidle' });
  await page.waitForSelector('#ns-stepHost h2');
}

async function shot(page, file, width, height) {
  await page.setViewportSize({ width, height });
  await page.screenshot({ path: join(outDir, file), fullPage: true });
}

async function main() {
  mkdirSync(outDir, { recursive: true });
  const { server, base } = await startStaticServer();
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  await mockApi(page);

  await gotoFlow(page, base);
  await shot(page, 'phone-01-contact.png', 390, 844);

  await page.evaluate((c) => {
    window.__networksStart.apply(
      { contact: { first: c.first, last: c.last, email: c.email, phone: c.phone }, consent: c.consent, sms: c.sms },
      1,
    );
  }, sampleContact);
  await shot(page, 'phone-02-audience.png', 390, 844);

  await page.evaluate(() => {
    window.__networksStart.apply({ audience: 'residential', needs: ['security', 'smarthome'] }, 2);
  });
  await shot(page, 'phone-03-residential-needs.png', 390, 844);

  await page.evaluate(() => {
    window.__networksStart.apply(
      {
        property: { ptype: 'Single-Family Home', size: '1,500 to 2,500 sq ft', floors: '2', city: 'Cleveland', zip: '44118' },
        equipment: 'Lease',
      },
      5,
    );
  });
  await shot(page, 'phone-04-plan-lease.png', 390, 844);

  await page.evaluate(() => {
    window.__networksStart.apply({ plan: 'atw', term: '3' }, 6);
    window.__networksStart.openSummary();
  });
  await shot(page, 'phone-05-term-summary.png', 390, 844);

  await page.evaluate(() => {
    window.__networksStart.setIdx(7);
  });
  await shot(page, 'phone-06-confirm-residential.png', 390, 844);

  await page.evaluate(() => {
    window.__networksStart.apply(
      {
        audience: 'business',
        needs: ['wifi', 'cameras'],
        property: {
          bizname: 'Lakeview Dental',
          ptype: 'Office',
          sites: '1',
          size: 'Under 2,500 sq ft',
          city: 'Lakewood',
          zip: '44107',
        },
        equipment: 'Buy',
        plan: null,
        term: '5',
      },
      6,
    );
  });
  await shot(page, 'phone-07-confirm-business.png', 390, 844);

  await gotoFlow(page, base);
  await shot(page, 'desktop-01-contact.png', 1440, 900);

  await page.evaluate(() => {
    window.__networksStart.apply(
      {
        contact: { first: 'Alex', last: 'Morgan', email: 'alex.morgan@example.com', phone: '2165550142' },
        consent: true,
        audience: 'residential',
        needs: ['security', 'smarthome', 'wifi'],
      },
      2,
    );
  });
  await shot(page, 'desktop-02-residential-needs.png', 1440, 900);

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
  });
  await shot(page, 'desktop-03-term-summary.png', 1440, 900);

  await browser.close();
  server.close();
  console.log(`[screenshots] wrote images to ${outDir}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});