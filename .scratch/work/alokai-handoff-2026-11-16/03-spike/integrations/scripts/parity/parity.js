/* eslint-disable no-console */
/**
 * Parity harness: enterprise (@vsf-enterprise/bigcommerce-api) vs in-house BigCommerce methods.
 *
 * Starts two middleware instances from middleware.config.js, one with BC_INHOUSE_METHODS unset and one with
 * the methods under test enabled, sends both the same requests against a BigCommerce SANDBOX store,
 * and diffs the responses (status, Set-Cookie names, body). See ./README.md.
 */
const path = require('path');
const fs = require('fs');

const VSF_ROOT = path.resolve(__dirname, '../../..');
process.chdir(VSF_ROOT);
require('dotenv').config({ path: path.join(VSF_ROOT, '.env') });

const axios = require('axios');
const request = require('supertest');
const { createServer } = require('@vue-storefront/middleware');
const { inhouseApiMethods } = require('../../dist/bigcommerce');

const args = Object.fromEntries(process.argv.slice(2).map((a) => {
  const [k, v] = a.replace(/^--/, '').split('=');
  return [k, v === undefined ? true : v];
}));
const METHODS = (args.methods || Object.keys(inhouseApiMethods).join(',')).split(',').map((m) => m.trim()).filter(Boolean);
const CART_CHANNELS = (args['cart-channels'] || 'UK,US,DE').split(',').map((c) => c.trim().toUpperCase());
const RESULTS_DIR = path.join(__dirname, '.results');

const bc = axios.create({
  baseURL: `https://api.bigcommerce.com/stores/${process.env.BIGCOMMERCE_STORE_ID}`,
  headers: { 'X-Auth-Token': process.env.BIGCOMMERCE_API_ACCESS_TOKEN, Accept: 'application/json', 'Content-Type': 'application/json' }
});

// The `include` value the frontend sends (composables/useCart/helpers getCartIncludeParamValue).
const { CartIncludeEnum } = require('@vsf-enterprise/bigcommerce-api');
const INCLUDE = Object.values(CartIncludeEnum).join(',');
const UNKNOWN_CART_ID = '00000000-0000-0000-0000-000000000000';
const UNKNOWN_PRODUCT_ID = 999999999;

const log = (...a) => console.log(a.join(' '));

async function makeApp(flag) {
  Object.keys(require.cache).filter((k) => k.endsWith('middleware.config.js')).forEach((k) => delete require.cache[k]);
  if (flag) process.env.BC_INHOUSE_METHODS = flag; else delete process.env.BC_INHOUSE_METHODS;
  const { integrations } = require(path.join(VSF_ROOT, 'middleware.config.js'));
  return createServer({ integrations });
}

async function call(app, method, channelId, params) {
  const r = await request(app)
    .post(`/bigcommerce/${method}`)
    .set('x-bigcommerce-channel-id', String(channelId))
    .set('x-locale', 'en-GB')
    .send(params === undefined ? [] : [params]);
  return { status: r.status, body: r.body, setCookie: (r.headers['set-cookie'] || []).map((c) => c.split('=')[0]).sort() };
}

const VOLATILE = new Set(['created_time', 'updated_time', 'redirect_urls']);

// Both implementations put BigCommerce's error body in `message`, with different (deliberately not copied) prefixes.
const ERROR_PREFIXES = [/^Request returned error code: \d+ and body: /, /^BigCommerce API responded \d+: /];
const normalizeMessage = (message) => ERROR_PREFIXES.reduce((m, prefix) => m.replace(prefix, '<bigcommerce error> '), message);

function normalize(value, ids) {
  if (Array.isArray(value)) return value.map((x) => normalize(x, ids));
  if (value && typeof value === 'object') {
    return Object.keys(value).sort().reduce((out, k) => {
      if (VOLATILE.has(k)) out[k] = '<volatile>';
      else if (k === 'message' && typeof value[k] === 'string') out[k] = normalizeMessage(value[k]);
      else out[k] = normalize(value[k], ids);
      return out;
    }, {});
  }
  return typeof value === 'string' && ids[value] ? ids[value] : value;
}

/**
 * Known, intentional differences. Each entry must explain why the in-house behaviour is acceptable.
 * A match is reported as "≈ expected" and doesn't fail the run.
 */
const EXPECTED_DIFFERENCES = [
  {
    why: 'Channel without a category tree: enterprise answers 500, in-house answers the more accurate 404. useCategory handles both with the same generic catch.',
    matches: (label, ent, inh) => label.startsWith('getCategoryTree') && ent.status === 500 && inh.status === 404
  }
];

function diff(a, b, p = '', out = []) {
  if (out.length > 40) return out;
  const ta = Array.isArray(a) ? 'array' : typeof a;
  const tb = Array.isArray(b) ? 'array' : typeof b;
  if (ta !== tb) { out.push(`${p || '<root>'}: type ${ta} vs ${tb}`); return out; }
  if (ta === 'array') {
    if (a.length !== b.length) out.push(`${p}: length ${a.length} vs ${b.length}`);
    for (let i = 0; i < Math.min(a.length, b.length); i++) diff(a[i], b[i], `${p}[${i}]`, out);
    return out;
  }
  if (a && ta === 'object') {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b || {})])) {
      if (!(k in a)) out.push(`${p}.${k}: only in in-house`);
      else if (!(k in b)) out.push(`${p}.${k}: only in enterprise`);
      else diff(a[k], b[k], `${p}.${k}`, out);
    }
    return out;
  }
  if (a !== b) out.push(`${p}: ${JSON.stringify(a)} vs ${JSON.stringify(b)}`);
  return out;
}

function compare(label, enterprise, inhouse, ids = {}) {
  const issues = [];
  if (enterprise.status !== inhouse.status) issues.push(`status ${enterprise.status} (enterprise) vs ${inhouse.status} (in-house)`);
  if (enterprise.setCookie.join() !== inhouse.setCookie.join()) issues.push(`set-cookie [${enterprise.setCookie}] vs [${inhouse.setCookie}]`);
  issues.push(...diff(normalize(enterprise.body, ids), normalize(inhouse.body, ids)));

  const expected = issues.length && EXPECTED_DIFFERENCES.find((e) => e.matches(label, enterprise, inhouse));
  if (expected) {
    log(`≈ ${label} (expected: ${expected.why})`);
    return { label, ok: true, expected: expected.why, issues, enterprise, inhouse };
  }
  log(issues.length ? `✗ ${label}\n    - ${issues.join('\n    - ')}` : `✓ ${label} (status ${enterprise.status})`);
  return { label, ok: !issues.length, issues, enterprise, inhouse };
}

async function assertSandbox() {
  const { data: store } = await bc.get('/v2/store');
  log(`Store: ${store.name} (${store.domain}) — ${store.plan_level}`);
  if (store.plan_level !== 'Sandbox Store' && !args['allow-non-sandbox']) {
    throw new Error('Refusing to run: the store in .env is not a BigCommerce sandbox (pass --allow-non-sandbox to override).');
  }
}

async function getStorefrontChannels() {
  const { data } = await bc.get('/v3/channels?limit=250');
  return data.data
    .filter((c) => c.type === 'storefront' && c.status === 'active' && /^Brompton /.test(c.name) && !/B2B/.test(c.name))
    .map((c) => ({ id: c.id, code: c.name.replace(/^Brompton /, '').toUpperCase() }));
}

async function findPurchasableItem(channelId) {
  const { data: assigned } = await bc.get(`/v3/catalog/products/channel-assignments?channel_id:in=${channelId}&limit=250`);
  const ids = assigned.data.map((a) => a.product_id).slice(0, 200);
  for (let i = 0; i < ids.length; i += 50) {
    const { data: products } = await bc.get(`/v3/catalog/products?id:in=${ids.slice(i, i + 50).join(',')}&is_visible=true&availability=available&include=variants&limit=50`);
    for (const p of products.data) {
      if (p.type !== 'physical') continue;
      const v = (p.variants || []).find((x) => !x.purchasing_disabled && (p.inventory_tracking === 'none' || x.inventory_level > 0 || p.inventory_level > 0));
      if (v) return { product_id: p.id, variant_id: v.id, name: p.name };
    }
  }
  return null;
}

const countNodes = (nodes) => (nodes || []).reduce((n, c) => n + 1 + countNodes(c.children), 0);

/** Scenarios per method. Add one here for each newly implemented in-house method. */
const scenarios = {
  async getCategoryTree({ apps, channels }) {
    const results = [];
    for (const { id, code } of channels) {
      const ent = await call(apps.enterprise, 'getCategoryTree', id);
      const inh = await call(apps.inhouse, 'getCategoryTree', id);
      results.push(compare(`getCategoryTree ${code} (${id}) — ${countNodes(ent.body.data)} nodes`, ent, inh));
    }
    return results;
  },

  async getCart({ apps, carts }) {
    const results = [];
    for (const c of carts) {
      for (const [label, params] of [['', { id: c.cartA, include: INCLUDE }], [' no include', { id: c.cartA }], [' unknown cart', { id: UNKNOWN_CART_ID, include: INCLUDE }]]) {
        results.push(compare(`getCart ${c.code}${c.hasItem ? ' (with item)' : ' (empty)'}${label}`,
          await call(apps.enterprise, 'getCart', c.channelId, params), await call(apps.inhouse, 'getCart', c.channelId, params)));
      }
    }
    return results;
  },

  async addCartItems({ apps, carts }) {
    const results = [];
    for (const c of carts) {
      const lineItems = [{ product_id: c.item.product_id, quantity: 1, variant_id: c.item.variant_id, name: c.item.name }];
      const ent = await call(apps.enterprise, 'addCartItems', c.channelId, { cartId: c.cartA, include: INCLUDE, data: { line_items: lineItems } });
      const inh = await call(apps.inhouse, 'addCartItems', c.channelId, { cartId: c.cartB, include: INCLUDE, data: { line_items: lineItems } });
      const ids = { [c.cartA]: '<cart>', [c.cartB]: '<cart>' };
      [ent, inh].forEach((r) => (r.body?.data?.line_items?.physical_items || []).forEach((li, i) => { ids[li.id] = `<line-${i}>`; }));
      results.push(compare(`addCartItems ${c.code}`, ent, inh, ids));
      c.hasItem = true;

      const bad = [{ product_id: UNKNOWN_PRODUCT_ID, quantity: 1, name: 'missing' }];
      results.push(compare(`addCartItems ${c.code} unknown product`,
        await call(apps.enterprise, 'addCartItems', c.channelId, { cartId: c.cartA, include: INCLUDE, data: { line_items: bad } }),
        await call(apps.inhouse, 'addCartItems', c.channelId, { cartId: c.cartB, include: INCLUDE, data: { line_items: bad } })));
    }
    return results;
  }
};

// Methods that need throw-away carts.
const CART_METHODS = ['getCart', 'addCartItems'];

/** Run order: getCart runs again after addCartItems so it is also compared on a cart with an item. */
const planSteps = (methods) => {
  const has = (m) => methods.includes(m);
  const steps = Object.keys(scenarios).filter((m) => has(m) && !CART_METHODS.includes(m));
  if (has('getCart')) steps.push('getCart');
  if (has('addCartItems')) steps.push('addCartItems', ...(has('getCart') ? ['getCart'] : []));
  return steps;
};

async function createTestCarts(apps, channels, createdCarts) {
  const carts = [];
  for (const code of CART_CHANNELS) {
    const channel = channels.find((c) => c.code === code);
    if (!channel) { log(`-- ${code}: no active storefront channel, skipped`); continue; }
    const { data: cur } = await bc.get(`/v3/channels/${channel.id}/currency-assignments`);
    const currency = cur.data?.default_currency;
    const item = await findPurchasableItem(channel.id);
    if (!item) { log(`-- ${code}: no purchasable product, skipped`); continue; }

    const ids = [];
    for (let i = 0; i < 2; i++) {
      // createCart stays on the enterprise implementation until it is reimplemented.
      const r = await call(apps.enterprise, 'createCart', channel.id, { data: { line_items: [], currency: { code: currency } }, include: INCLUDE });
      if (r.status !== 200 || !r.body?.data?.id) throw new Error(`createCart failed for ${code}: ${r.status}`);
      ids.push(r.body.data.id);
      createdCarts.push(r.body.data.id);
    }
    log(`-- ${code} (${channel.id}) currency=${currency} item=${item.product_id}/${item.variant_id}`);
    carts.push({ code, channelId: channel.id, item, cartA: ids[0], cartB: ids[1], hasItem: false });
  }
  return carts;
}

(async () => {
  const unknown = METHODS.filter((m) => !scenarios[m]);
  if (unknown.length) throw new Error(`No parity scenario for: ${unknown.join(', ')}`);

  await assertSandbox();
  const apps = { enterprise: await makeApp(''), inhouse: await makeApp(METHODS.join(',')) };
  const channels = await getStorefrontChannels();
  log(`Methods: ${METHODS.join(', ')} | storefronts: ${channels.map((c) => c.code).join(', ')}`);

  const results = [];
  const createdCarts = [];
  try {
    const carts = METHODS.some((m) => CART_METHODS.includes(m)) ? await createTestCarts(apps, channels, createdCarts) : [];
    for (const method of planSteps(METHODS)) {
      log(`\n## ${method}`);
      results.push(...await scenarios[method]({ apps, channels, carts }));
    }
  } finally {
    let deleted = 0;
    for (const id of createdCarts) {
      try { await bc.delete(`/v3/carts/${id}`); deleted++; } catch (e) { log(`cleanup: cart ${id} -> ${e.response?.status || e.message}`); }
    }
    if (createdCarts.length) log(`\nCleanup: deleted ${deleted}/${createdCarts.length} sandbox cart(s).`);
  }

  const failed = results.filter((r) => !r.ok);
  fs.mkdirSync(RESULTS_DIR, { recursive: true });
  const file = path.join(RESULTS_DIR, `parity-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
  fs.writeFileSync(file, JSON.stringify(results, null, 2));
  log(`\nSummary: ${results.length - failed.length}/${results.length} comparisons identical. Details: ${path.relative(VSF_ROOT, file)}`);
  process.exit(failed.length ? 1 : 0);
})().catch((e) => {
  console.error(`parity run failed: ${e.response?.status || ''} ${e.message}`);
  process.exit(2);
});
