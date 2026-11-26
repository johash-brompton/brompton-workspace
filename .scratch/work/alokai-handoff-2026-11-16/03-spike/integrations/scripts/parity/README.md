# BigCommerce parity harness

Compares each in-house method (`integrations/src/bigcommerce`) with the `@vsf-enterprise/bigcommerce-api` method it replaces. Run it before enabling a method in `BC_INHOUSE_METHODS` on any environment.

How it works:
1. Starts two middleware instances from `middleware.config.js`:
   - one with `BC_INHOUSE_METHODS` unset (enterprise);
   - one with the methods under test enabled (in-house).
2. Sends both the same requests for every active Brompton storefront channel.
3. Diffs the status code, the `Set-Cookie` names and the body. Cart/line-item IDs and timestamps are masked.

## Safety

- **Sandbox only.** The harness reads the BigCommerce store configured in `brompton-vsf/.env`. It refuses to run unless that store's plan is a sandbox. `--allow-non-sandbox` overrides this; don't use it on production.
- **Test carts.** Cart scenarios create throw-away guest carts (2 per cart channel) and always delete them at the end.
- **No secrets in output.** Credentials are never printed.

## Run

```bash
# from brompton-vsf/
cd integrations && yarn build && cd ..   # the harness loads integrations/dist
yarn parity:bigcommerce                  # all implemented methods
yarn parity:bigcommerce --methods=getCategoryTree
yarn parity:bigcommerce --methods=getCart,addCartItems --cart-channels=UK,DE
```

Exit codes:
- `0`: all comparisons identical
- `1`: differences found
- `2`: the run failed

Full request/response details are written to `integrations/scripts/parity/.results/` (gitignored).

## Adding a method

1. Implement it in `integrations/src/bigcommerce/` and register it in `inhouseApiMethods`.
2. Add a scenario under the same name to `scenarios` in `parity.js`. Cover:
   - the frontend's real call shapes (see `composables/*`);
   - an error case.
3. If it needs carts, add it to `CART_METHODS`. If it mutates state, also adjust `planSteps`.
4. Run the harness. A difference that is intentional goes in `EXPECTED_DIFFERENCES`, with a `why`. It is then reported as `≈` and doesn't fail the run. Example: `getCategoryTree` returns 404 instead of 500 for a channel without a tree.

Error messages are compared after removing each implementation's prefix, so the BigCommerce error body itself must still match.

**Clean-room rule:** write scenarios from BigCommerce docs and Brompton call sites. Use observed responses to check behaviour, never the enterprise source.

## First run (28 Oct 2026, EU Sandbox 2)

All comparisons matched: every successful response, every status code and every BigCommerce error body.

The one intentional difference is a channel without a category tree (GLOBAL): it returns 404 instead of 500. It is listed in `EXPECTED_DIFFERENCES`.
