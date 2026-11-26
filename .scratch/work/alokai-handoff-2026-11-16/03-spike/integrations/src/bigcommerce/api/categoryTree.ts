import { getChannelIdFromHeader } from '../../auth/utils';
import { getRestClient } from '../client';
import {
  BigCommerceResponse,
  CategoryTreeNode,
  CategoryTreeSummary,
  InhouseContext
} from '../types';

const DEFAULT_TTL_SECONDS = 300;

interface CacheEntry {
  expiresAt: number;
  value: Promise<BigCommerceResponse<CategoryTreeNode[]>>;
}

const treeCache = new Map<string, CacheEntry>();

const getTtlMs = (): number => {
  const ttl = Number(process.env.BC_CATEGORY_TREE_TTL_SECONDS ?? DEFAULT_TTL_SECONDS);
  return Number.isFinite(ttl) && ttl > 0 ? ttl * 1000 : 0;
};

export const clearCategoryTreeCache = (): void => treeCache.clear();

/**
 * Resolves the category tree assigned to the storefront channel, then returns its nested categories.
 * GET /v3/catalog/trees?channel_id:in={channelId}
 *   https://docs.bigcommerce.com/developer/api-reference/rest/admin/catalog/category-trees/get-category-trees
 * GET /v3/catalog/trees/{tree_id}/categories
 *   https://docs.bigcommerce.com/developer/api-reference/rest/admin/catalog/category-trees/get-category-tree
 */
const fetchCategoryTree = async (
  context: InhouseContext,
  channelId: number
): Promise<BigCommerceResponse<CategoryTreeNode[]>> => {
  const client = getRestClient(context.config.sdkSettings);

  const { data: trees } = await client.get<BigCommerceResponse<CategoryTreeSummary[]>>(
    `/catalog/trees?channel_id:in=${channelId}`
  );
  const tree = trees.data?.[0];
  if (!tree) {
    throw Object.assign(
      new Error(`No category tree is assigned to channel ${channelId}`),
      { statusCode: 404 }
    );
  }

  const { data } = await client.get<BigCommerceResponse<CategoryTreeNode[]>>(
    `/catalog/trees/${tree.id}/categories`
  );

  return data;
};

export const getCategoryTree = async (
  context: InhouseContext
): Promise<BigCommerceResponse<CategoryTreeNode[]>> => {
  const channelId = getChannelIdFromHeader(context.req.headers);
  const ttlMs = getTtlMs();
  if (!ttlMs) {
    return fetchCategoryTree(context, channelId);
  }

  const key = `${context.config.sdkSettings.storeHash}:${channelId}`;
  const cached = treeCache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  // Cache the promise so concurrent SSR requests share a single upstream call.
  const value = fetchCategoryTree(context, channelId);
  treeCache.set(key, { expiresAt: Date.now() + ttlMs, value });
  value.catch(() => treeCache.delete(key));

  return value;
};
