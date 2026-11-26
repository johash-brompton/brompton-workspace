/**
 * Subset of the existing `bigcommerce` integration configuration that the in-house methods need.
 */
export interface BigCommerceSettings {
  storeHash: string;
  accessToken: string;
}

/**
 * Middleware context as passed to `extendApiMethods` / `apiClientFactory` methods.
 */
export interface InhouseContext {
  config: { sdkSettings: BigCommerceSettings };
  req: { headers: Record<string, string | string[] | undefined> };
  res?: unknown;
}

/** Standard BigCommerce v3 REST response envelope. */
export interface BigCommerceResponse<T> {
  data: T;
  meta?: Record<string, unknown>;
}

/**
 * Cart as returned by the Management API. Kept intentionally loose: the frontend owns the detailed type.
 * https://docs.bigcommerce.com/developer/api-reference/rest/admin/management/carts/carts-single/get-cart
 */
export interface BigCommerceCart {
  id: string;
  customer_id: number;
  channel_id: number;
  line_items: Record<string, unknown[]>;
  [key: string]: unknown;
}

export interface GetCartParams {
  id: string;
  include?: string;
}

export interface CartLineItemInput {
  product_id: number;
  quantity: number;
  variant_id?: number;
  list_price?: number;
  name?: string;
  option_selections?: { option_id: number; option_value: number | string }[];
}

export interface AddCartItemsParams {
  cartId: string;
  include?: string;
  data: {
    line_items?: CartLineItemInput[];
    gift_certificates?: unknown[];
  };
}

/**
 * Node of a category tree.
 * https://docs.bigcommerce.com/developer/api-reference/rest/admin/catalog/category-trees/get-category-tree
 */
export interface CategoryTreeNode {
  id: number;
  parent_id: number;
  depth: number;
  path: number[];
  name: string;
  is_visible: boolean;
  url: string;
  children: CategoryTreeNode[];
}

export interface CategoryTreeSummary {
  id: number;
  name: string;
  channels: number[];
}
