process.env.BIGCOMMERCE_API_CLIENT_ID = 'clientId';
process.env.BIGCOMMERCE_API_CLIENT_SECRET = 'clientSecret';
process.env.BIGCOMMERCE_API_URL = 'https://api.bigcommerce.com/stores/storeId/v3/';
process.env.BIGCOMMERCE_API_ACCESS_TOKEN = 'accessToken';
process.env.BIGCOMMERCE_STORE_ID = 'storeId';
process.env.BC_INHOUSE_METHODS = 'getCart,addCartItems,getCategoryTree';
process.env.BC_CATEGORY_TREE_TTL_SECONDS = '300';

import * as nock from 'nock';
import * as request from 'supertest';
import { createServer } from '@vue-storefront/middleware';
import * as middlewareConfig from '../../../middleware.config';
import { clearCategoryTreeCache } from '../../src/bigcommerce/api/categoryTree';

jest.setTimeout(20000);

const BC_HOST = 'https://api.bigcommerce.com';
const BC_BASE = '/stores/storeId/v3';
const INCLUDE = 'line_items.physical_items.options,line_items.digital_items.options,redirect_urls';
const cartId = '0d3b6a8e-1111-2222-3333-444455556666';
const cart = {
  id: cartId,
  customer_id: 0,
  channel_id: 2,
  currency: { code: 'GBP' },
  line_items: { physical_items: [], digital_items: [], gift_certificates: [], custom_items: [] }
};
const categoryTree = [
  {
    id: 23,
    parent_id: 0,
    depth: 0,
    path: [],
    name: 'Bikes',
    is_visible: true,
    url: '/bikes/',
    children: [
      { id: 24, parent_id: 23, depth: 1, path: [23], name: 'C Line', is_visible: true, url: '/bikes/c-line/', children: [] }
    ]
  }
];

describe('in-house BigCommerce methods (BC_INHOUSE_METHODS)', () => {
  let app;

  beforeAll(async () => {
    nock.disableNetConnect();
    nock.enableNetConnect('127.0.0.1');
    app = await createServer({ integrations: middlewareConfig.integrations });
  });

  afterEach(() => {
    nock.cleanAll();
    clearCategoryTreeCache();
  });

  afterAll(() => {
    nock.enableNetConnect();
  });

  describe('getCart', () => {
    it('returns the BigCommerce cart envelope', async () => {
      const scope = nock(BC_HOST, { reqheaders: { 'X-Auth-Token': 'accessToken' } })
        .get(`${BC_BASE}/carts/${cartId}`)
        .query({ include: INCLUDE })
        .reply(200, { data: cart, meta: {} });

      const result = await request(app)
        .post('/bigcommerce/getCart')
        .set('x-bigcommerce-channel-id', '2')
        .send([{ id: cartId, include: INCLUDE }]);

      expect(result.status).toBe(200);
      expect(result.body).toEqual({ data: cart, meta: {} });
      expect(scope.isDone()).toBe(true);
    });

    it('passes the BigCommerce status through when the cart does not exist', async () => {
      nock(BC_HOST)
        .get(`${BC_BASE}/carts/${cartId}`)
        .query(true)
        .reply(404, { status: 404, title: 'Cart not found' });

      const result = await request(app)
        .post('/bigcommerce/getCart')
        .send([{ id: cartId, include: INCLUDE }]);

      expect(result.status).toBe(404);
    });

    it('returns 400 when no cart id is given', async () => {
      const result = await request(app)
        .post('/bigcommerce/getCart')
        .send([{}]);

      expect(result.status).toBe(400);
    });
  });

  describe('addCartItems', () => {
    const lineItems = [{ product_id: 112, quantity: 1, variant_id: 501, name: 'C Line Explore' }];

    it('posts line items and returns the updated cart', async () => {
      const updatedCart = { ...cart, line_items: { ...cart.line_items, physical_items: [{ id: 'li-1', product_id: 112, variant_id: 501, quantity: 1 }] } };
      const scope = nock(BC_HOST)
        .post(`${BC_BASE}/carts/${cartId}/items`, { line_items: lineItems })
        .query({ include: INCLUDE })
        .reply(201, { data: updatedCart, meta: {} });

      const result = await request(app)
        .post('/bigcommerce/addCartItems')
        .send([{ cartId, include: INCLUDE, data: { line_items: lineItems } }]);

      expect(result.status).toBe(200);
      expect(result.body.data).toEqual(updatedCart);
      expect(scope.isDone()).toBe(true);
    });

    it('passes 422 through for an unpurchasable item', async () => {
      nock(BC_HOST)
        .post(`${BC_BASE}/carts/${cartId}/items`)
        .query(true)
        .reply(422, { status: 422, title: 'Product is out of stock' });

      const result = await request(app)
        .post('/bigcommerce/addCartItems')
        .send([{ cartId, include: INCLUDE, data: { line_items: lineItems } }]);

      expect(result.status).toBe(422);
      expect(result.body.message).toContain('Product is out of stock');
    });
  });

  describe('getCategoryTree', () => {
    const mockTreeForChannel = (channelId: number, treeId: number) =>
      nock(BC_HOST)
        .get(`${BC_BASE}/catalog/trees`)
        .query({ 'channel_id:in': String(channelId) })
        .reply(200, { data: [{ id: treeId, name: `Tree ${treeId}`, channels: [channelId] }], meta: {} });

    it('resolves the tree for the request channel and returns nested categories', async () => {
      const trees = mockTreeForChannel(2, 7);
      const categories = nock(BC_HOST)
        .get(`${BC_BASE}/catalog/trees/7/categories`)
        .reply(200, { data: categoryTree, meta: {} });

      const result = await request(app)
        .post('/bigcommerce/getCategoryTree')
        .set('x-bigcommerce-channel-id', '2')
        .send([]);

      expect(result.status).toBe(200);
      expect(result.body.data).toEqual(categoryTree);
      expect(trees.isDone()).toBe(true);
      expect(categories.isDone()).toBe(true);
    });

    it('serves repeat requests for the same channel from cache', async () => {
      mockTreeForChannel(2, 7);
      nock(BC_HOST).get(`${BC_BASE}/catalog/trees/7/categories`).once().reply(200, { data: categoryTree, meta: {} });

      const first = await request(app).post('/bigcommerce/getCategoryTree').set('x-bigcommerce-channel-id', '2').send([]);
      const second = await request(app).post('/bigcommerce/getCategoryTree').set('x-bigcommerce-channel-id', '2').send([]);

      expect(first.status).toBe(200);
      expect(second.status).toBe(200);
      expect(second.body).toEqual(first.body);
    });

    it('keeps channels separate', async () => {
      mockTreeForChannel(2, 7);
      mockTreeForChannel(3, 8);
      nock(BC_HOST).get(`${BC_BASE}/catalog/trees/7/categories`).reply(200, { data: categoryTree, meta: {} });
      nock(BC_HOST).get(`${BC_BASE}/catalog/trees/8/categories`).reply(200, { data: [], meta: {} });

      const uk = await request(app).post('/bigcommerce/getCategoryTree').set('x-bigcommerce-channel-id', '2').send([]);
      const de = await request(app).post('/bigcommerce/getCategoryTree').set('x-bigcommerce-channel-id', '3').send([]);

      expect(uk.body.data).toEqual(categoryTree);
      expect(de.body.data).toEqual([]);
    });

    it('returns 404 when the channel has no category tree', async () => {
      nock(BC_HOST)
        .get(`${BC_BASE}/catalog/trees`)
        .query({ 'channel_id:in': '99' })
        .reply(200, { data: [], meta: {} });

      const result = await request(app)
        .post('/bigcommerce/getCategoryTree')
        .set('x-bigcommerce-channel-id', '99')
        .send([]);

      expect(result.status).toBe(404);
    });
  });
});
