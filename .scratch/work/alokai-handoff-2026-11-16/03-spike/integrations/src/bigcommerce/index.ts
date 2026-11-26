import { addCartItems, getCart } from './api/cart';
import { getCategoryTree } from './api/categoryTree';

/**
 * Clean-room replacements for `@vsf-enterprise/bigcommerce-api` stock methods. See ./README.md.
 */
export const inhouseApiMethods = {
  getCart,
  addCartItems,
  getCategoryTree
};

export type InhouseMethodName = keyof typeof inhouseApiMethods;

/**
 * Picks the in-house methods enabled by the `BC_INHOUSE_METHODS` flag ("all" or a comma-separated list),
 * so they can be spread into `extendApiMethods` and override the enterprise implementation one by one.
 */
export const selectInhouseApiMethods = (flag?: string): Partial<typeof inhouseApiMethods> => {
  const requested = (flag ?? '')
    .split(',')
    .map((name) => name.trim())
    .filter(Boolean);

  if (!requested.length) return {};

  const names = requested.includes('all')
    ? (Object.keys(inhouseApiMethods) as InhouseMethodName[])
    : requested;

  const selected: Record<string, unknown> = {};
  names.forEach((name) => {
    if (Object.prototype.hasOwnProperty.call(inhouseApiMethods, name)) {
      selected[name] = inhouseApiMethods[name as InhouseMethodName];
    } else {
      console.warn(`BC_INHOUSE_METHODS: no in-house implementation for "${name}", ignoring`);
    }
  });

  return selected as Partial<typeof inhouseApiMethods>;
};
