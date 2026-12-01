// Usage: node smoke-capture.mjs <label>  -> writes <label>.json next to this script.
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire('C:/Users/johash.perera/Brompton Workspace/brompton-vsf-bs4037/package.json');
let pw;
try { pw = require('playwright'); } catch { pw = require('@playwright/test'); }
const { chromium } = pw;

const label = process.argv[2];
if (!label) { console.error('Usage: node smoke-capture.mjs <label>'); process.exit(1); }
const here = dirname(fileURLToPath(import.meta.url));

const MARKETS = {
  UK: { base: 'http://uk.localhost:3000', product: '/p/843/basket-bag-small/' },
  DE: { base: 'http://de.localhost:3000', product: '/p/699/borough-waterproof-bag-small-in-navy/' },
};
const COMMON = ['/', null, '/c/parts-and-accessories', '/checkout-login', '/find-a-store', '/find-a-store/test-ride'];

const norm = (s) => String(s ?? '')
  .replace(/\/_nuxt\/[A-Za-z0-9_.-]*?[0-9a-f]{6,}[A-Za-z0-9_.-]*?(\.[a-z]+)/g, '/_nuxt/*$1')
  .replace(/\?[^\s"'")]*/g, '')
  .replace(/\s+/g, ' ').trim();

async function capture(browser, market, path, cart) {
  const { base } = MARKETS[market];
  const url = base + path;
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  const rec = { market, page: cart ? 'cart-panel' : path, url, error: null,
    consoleErrors: [], pageErrors: [], failedRequests: [], badResponses: [] };
  page.on('console', (m) => { if (m.type() === 'error') rec.consoleErrors.push({ text: norm(m.text()), url: norm(m.location()?.url) }); });
  page.on('pageerror', (e) => rec.pageErrors.push({ message: norm(e.message), stack: norm((e.stack || '').split('\n')[1] || '') }));
  page.on('requestfailed', (r) => rec.failedRequests.push({ url: norm(r.url()), failure: r.failure()?.errorText || '' }));
  page.on('response', (r) => { if (r.status() >= 400) rec.badResponses.push({ url: norm(r.url()), status: r.status() }); });
  try {
    const resp = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    rec.status = resp ? resp.status() : null;
    await page.waitForLoadState('networkidle', { timeout: 30000 }).catch(() => {});
    await page.waitForTimeout(3000);
    rec.finalUrl = norm(page.url());
    const info = await page.evaluate(() => ({
      title: document.title,
      h1: (document.querySelector('h1')?.innerText || '').trim(),
      hydrated: !!window.$nuxt,
      productCards: document.querySelectorAll('.product-card').length,
      bodyTextLength: (document.body?.innerText || '').length,
    }));
    Object.assign(rec, info);
    if (cart) {
      const stay = page.getByText('No, stay here', { exact: false }).first();
      if (await stay.isVisible().catch(() => false)) { await stay.click().catch(() => {}); await page.waitForTimeout(1000); }
      rec.cartPanel = { opened: false, text: '' };
      const btn = page.locator('button.basket-icon').first();
      if (await btn.count()) {
        await btn.click({ timeout: 10000 }).catch((e) => { rec.cartPanel.clickError = norm(e.message).slice(0, 120); });
        await page.waitForTimeout(2000);
        const panel = page.getByText(/Your cart is empty|Ihr Warenkorb ist leer/).first();
        if (await panel.isVisible().catch(() => false)) {
          rec.cartPanel.opened = true;
          rec.cartPanel.text = ((await panel.innerText().catch(() => '')) || '').trim().slice(0, 100);
        }
      } else rec.cartPanel.clickError = 'basket-icon button not found';
    }
  } catch (e) { rec.error = norm(e.message).slice(0, 200); }
  const strs = [
    ...rec.consoleErrors.map((e) => `console: ${e.text} @ ${e.url}`),
    ...rec.pageErrors.map((e) => `pageerror: ${e.message} @ ${e.stack}`),
    ...rec.failedRequests.map((e) => `requestfailed: ${e.url} ${e.failure}`),
    ...rec.badResponses.map((e) => `http${e.status}: ${e.url}`),
  ];
  rec.signature = [...new Set(strs)].sort();
  await ctx.close();
  return rec;
}

let browser;
try { browser = await chromium.launch({ channel: 'msedge', headless: true }); }
catch (e) { console.error('Cannot launch Edge:', e.message); process.exit(2); }

const out = { label, capturedAt: new Date().toISOString(), pages: [] };
for (const market of Object.keys(MARKETS)) {
  for (const p of COMMON) {
    const path = p ?? MARKETS[market].product;
    console.log(`${market} ${path}`);
    out.pages.push(await capture(browser, market, path, false));
  }
  console.log(`${market} cart panel`);
  out.pages.push(await capture(browser, market, MARKETS[market].product, true));
}
await browser.close();
const file = join(here, `${label}.json`);
writeFileSync(file, JSON.stringify(out, null, 2));
console.log('wrote', file);
