# Spike: in-house BigCommerce methods (snapshot, 28 Oct 2026)

**Status:** uncommitted, in the `brompton-vsf` working tree on Yasas's machine (branch `dev`). This folder is a copy of it.

The spike went beyond the requested analysis scope. Agree with Yasas whether to keep it, commit it to a branch, or delete it from the working tree.

## What it is

Clean-room replacements for 3 of the 29 enterprise methods: `getCart`, `addCartItems`, `getCategoryTree`.
- They are written from BigCommerce public API docs and Brompton's own call sites only. The enterprise package source was not opened while writing them.
- They are enabled per method by the env flag `BC_INHOUSE_METHODS` (`all`, or a comma-separated list). With the flag unset, behaviour doesn't change.

| Path (relative to `brompton-vsf/`) | Content |
|---|---|
| `integrations/src/bigcommerce/` | client (axios, `X-Auth-Token`, error details), `api/cart.ts`, `api/categoryTree.ts` (per-channel tree + TTL cache), flag selector, README |
| `integrations/test/bigcommerce/` | 9 integration tests (real middleware server + nock) and 4 unit tests. All pass. |
| `integrations/scripts/parity/` | Parity harness (`yarn parity:bigcommerce`): sandbox-only guard, enterprise vs in-house diff. **Paused: legal question F21 must be answered before it is used again.** |

## Wiring changes in existing files (not in this folder)

`integrations/src/index.ts`:
```ts
import {selectInhouseApiMethods} from './bigcommerce';
// … in module.exports:
  selectInhouseApiMethods: selectInhouseApiMethods
```

`middleware.config.js`:
```js
const selectInhouseApiMethods = require('integrations').selectInhouseApiMethods;
// … first entry inside trading-platform-extension → extendApiMethods:
  // Clean-room replacements for enterprise methods, enabled per method via BC_INHOUSE_METHODS
  ...selectInhouseApiMethods(process.env.BC_INHOUSE_METHODS),
```

`package.json` (scripts):
```json
"parity:bigcommerce": "node integrations/scripts/parity/parity.js",
```

## Results

- **Unit/integration tests:** all 541 integrations tests that run pass. One suite fails before running, `test/bikeRegistration/tradePlatformService.spec.ts`, because of the pre-existing orphaned files below.
- **Sandbox parity** (store "Brompton Bicycle Limited EU Sandbox 2", 28 Oct 2026):
  - **36/36 comparisons identical**: 12 storefront category trees, and guest carts on UK/US/DE (empty, with item, error cases);
  - the one intentional difference is 404 vs 500 for a channel without a category tree.
  - Logged-in customer carts were not tested.

## Known issue in the working tree (not caused by the spike)

`integrations/src/tradePlatform/*` and `integrations/src/bikeRegistration/tradePlatformService.ts` are leftovers from copying the updated source over an old checkout. Nothing imports them and they don't compile, so `yarn build` (`ttsc --build`) fails.

The spike was built with a temporary tsconfig that excludes them. Delete them after comparing with the upstream repo.
