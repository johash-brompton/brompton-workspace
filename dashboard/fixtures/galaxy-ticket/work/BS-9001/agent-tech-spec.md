# BS-9001 Agent Tech Spec

## 3. Interfaces

`composables/useCart/index.ts` is mentioned here but is not in section 4.

## 4. Exact Files to Modify & Create

### Modify

This story adds one export. A pure helper is a new export in `helpers/index.ts`, never a loose file.

| File | Change | Preserve |
| :--- | :--- | :--- |
| `composables/useStoreFinder/helpers/index.ts` | Add `export const getParticipatingTestRideStores` after `checkTestRidesAvailableAtStore` (`:116-119`). | `getFilteredStores` at `59-114`. |
| `lang/de.js`, `lang/fr.js` | Apply the key table. | Other keys. |
| `tests/unit/composables/useStoreFinder/helpers.spec.ts` | Add the participating cases. | Existing cases. |

### Create (if any)

| File | Purpose | Follows |
| :--- | :--- | :--- |
| `composables/useStoreFinder/helpers/nearestStoreOrder.ts` | The compare helper. | `composables/useStoreFinder/helpers/index.ts` |
| `composables/useTestRideLocation/index.ts` | New composable. | `composables/useStoreFinder/index.ts` |
| `tests/unit/composables/useStoreFinder/nearestStoreOrder.spec.ts` | Red cases in §9. | `tests/unit/composables/useCategory/helpers/createCategoryTreeDictionary.spec.ts` |
| None after review | `tests/unit/lang/findAStoreCopy.spec.ts` was removed. | |

### Key contracts

- `checkTestRidesAvailableAtStore` — `composables/useStoreFinder/helpers/index.ts:116-119`.

### Leave these files unchanged

`composables/useStoreFinder/index.ts`, `nuxt.config.js`, `StoreFinderMap.vue`, `index.ts`, `composables/useGTM/`, `composables/useRandem/**`, `getFilteredStores`, and `pages/Missing/Missing.vue`.

In the finder helpers file, leave every existing function unchanged, in particular `getFilteredStores` (`:59-114`).

Do not create `pages/TestRide/TestRide.vue` or a route.

## 5. Risks

`components/Header.vue` is out of scope.
