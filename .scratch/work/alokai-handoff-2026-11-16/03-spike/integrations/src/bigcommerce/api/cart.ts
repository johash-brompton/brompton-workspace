import { getRestClient, includeQuery } from '../client';
import {
  AddCartItemsParams,
  BigCommerceCart,
  BigCommerceResponse,
  GetCartParams,
  InhouseContext
} from '../types';

/**
 * GET /v3/carts/{cartId}
 * https://docs.bigcommerce.com/developer/api-reference/rest/admin/management/carts/carts-single/get-cart
 */
export const getCart = async (
  context: InhouseContext,
  params: GetCartParams
): Promise<BigCommerceResponse<BigCommerceCart>> => {
  if (!params?.id) {
    throw Object.assign(new Error('Cart id is required'), { statusCode: 400 });
  }

  const client = getRestClient(context.config.sdkSettings);
  const { data } = await client.get(
    `/carts/${encodeURIComponent(params.id)}${includeQuery(params.include)}`
  );

  return data;
};

/**
 * POST /v3/carts/{cartId}/items
 * https://docs.bigcommerce.com/developer/api-reference/rest/admin/management/carts/items/add-cart-line-items
 */
export const addCartItems = async (
  context: InhouseContext,
  params: AddCartItemsParams
): Promise<BigCommerceResponse<BigCommerceCart>> => {
  if (!params?.cartId) {
    throw Object.assign(new Error('Cart id is required'), { statusCode: 400 });
  }

  const client = getRestClient(context.config.sdkSettings);
  const { data } = await client.post(
    `/carts/${encodeURIComponent(params.cartId)}/items${includeQuery(params.include)}`,
    params.data
  );

  return data;
};
