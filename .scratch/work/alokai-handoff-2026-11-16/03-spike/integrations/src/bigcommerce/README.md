# In-house BigCommerce integration (spike)

Clean-room replacement for the stock methods of `@vsf-enterprise/bigcommerce-api`.

**Provenance:** written only from
- BigCommerce public API docs (links in each file);
- the request/response contract that Brompton's own frontend code relies on (`composables/*`, `stores/*`).

It was *not* written from the `@vsf-enterprise` package source. Keep it that way: don't open `node_modules/@vsf-enterprise/**` while working here.

## Feature flag

`BC_INHOUSE_METHODS` (middleware env), a comma-separated list of method names or `all`:

```bash
BC_INHOUSE_METHODS=getCart,addCartItems,getCategoryTree
```

- Each method named in the flag overrides the enterprise method of the same name, through the existing `trading-platform-extension` in `middleware.config.js`.
- Unset or empty → no change in behaviour.
- Unknown names are ignored and logged.

| Method | BigCommerce endpoint | Frontend caller |
|---|---|---|
| `getCart` | `GET /v3/carts/{id}?include=` | `composables/useCart` |
| `addCartItems` | `POST /v3/carts/{cartId}/items?include=` | `composables/useCart` |
| `getCategoryTree` | `GET /v3/catalog/trees?channel_id:in=` then `GET /v3/catalog/trees/{tree_id}/categories` | `composables/useCategory` |

**Return shape:** each method returns the BigCommerce response body (`{ data, meta }`), which is what the frontend destructures.

**Errors:** axios errors are re-thrown. `@vue-storefront/middleware` (MIT) then maps `error.response.status` onto the HTTP response, so the browser sees BigCommerce's 404/422 etc.

**Env:**
- `BC_CATEGORY_TREE_TTL_SECONDS`: in-memory category tree cache per channel. Default 300; set to 0 to disable.
