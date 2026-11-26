# `BS-3802` — 9-Point AI-Agent Technical Spec (`agent-tech-spec.md`)

> **Audience**: AI agents (`/implement-ticket`, `/senior-review`) and developers who need exact file paths, line ranges, interfaces, and Red-Green verifier steps.
> **Not for Jira paste**: Human-facing Three-Amigos copy lives in `jira-tech-analysis.md` (Tier M).
> **🎯 Model Fit**: Tier Standard | **Operating Mode**: Scout (Read-Only Product Code)

---

## 1. Executive Summary
- **Ticket**: `BS-3802` — Request form: choose model(s) of interest
- **Target Repository**: `brompton-vsf`
- **Verified Against**: branch `dev` @ commit `0a068e28` (`0a068e281f008dd6860dc5165d2b8417fcaded02`); `origin/dev` @ `724f0182` re-checked on 4 Nov 2026; `origin/dev` @ `5c262cf7` re-checked on 11 Nov 2026, where `useStoreFinder/helpers/index.ts`, `useStoreFinder/index.ts`, `StoreFinderForm.vue`, `StoreFinderContactFormField.vue`, and `lang/*.js` changed (BS-1461 translations, BS-3799 participating helper, junction pinning removed). Citations to those files below are at `5c262cf7`. No other cited file changed, and `pages/TestRide` is still absent.
- **Dev Total SPs**: `2.5` · **Complexity Tier**: `M`
- **Specification Basis**: Final Agreed Requirements. David Tidy, 21 Oct 2026 09:59 UK, struck grey-out and Interest only. On 22 Oct 2026 16:24 UK the shop-list scenario keeps stores that stock those exact models and are flagged as Test Ride. On 27 Oct 2026 09:25 UK the first group is named Standard.
- **One-sentence outcome**: On the Model(s) section of the test-ride request page, the customer picks Any model or one or more of the nine lines, and the Closest store cards keep participating shops listed for every chosen line and flagged for a test ride.

---

## 2. System Invariants & Cross-System Contracts

1. **Line flags mean "listed as selling", and the finder filters one line**: `getFilteredStores` keeps shops whose single `bikeType` attribute lowercases to `true`. It does not read demo stock. The Test Rides branch of the same function keeps `Test_Ride__c` on its own. BS-3799's `getParticipatingTestRideStores` keeps a shop only when `Test_Ride__c` and `Contactable` are both `true`.
   - Evidence: `brompton-vsf` @ `5c262cf7` — `composables/useStoreFinder/helpers/index.ts:49-51`, `:72-73`, `:89-91`, and `:96-104`
2. **The Book a Test Ride overlay is a single select ending in Not Sure**: Options are labels whose attribute value is exactly `true` (no lowercasing), plus the literal `Not Sure`. The submitted `bikeType` is that label string. Since BS-1461 the option text passes through `$t`, so `Not Sure` shows translated on six shops while the value stays English.
   - Evidence: `brompton-vsf` @ `0a068e28` — `components/brompton/molecules/StoreFinderBTRF/StoreFinderBTRF.vue:158-162`; @ `5c262cf7` — `components/brompton/molecules/StoreFinderCF/StoreFinderContactFormField.vue:29-40`
3. **Find a Store's Bike Type list is a different control**: Order is All Bike Types, A, C, P, T, G, then Electric C, P, T, G. The value is the attribute name or `*`.
   - Evidence: `brompton-vsf` @ `0a068e28` — `composables/useStoreFinder/assets/index.ts:314-356`
4. **Shared finder state stays on Find a Store**: `useStoreFinder` writes `sf_results` from `getFilteredStores`. The request page must not call `useStoreFinder`.
   - Evidence: `brompton-vsf` @ `5c262cf7` — `composables/useStoreFinder/index.ts:13-19` and `:45`
5. **Nine flags, no Electric A Line, no Renewed**: Labels live in `ATTRIBUTE_META_CONFIG`. Electric G is `Electric_G_Line_Dealer__c`. The other electric flags have no `_Dealer` suffix. `TEST_RIDES` is `Test_Ride__c`.
   - Evidence: `brompton-vsf` @ `0a068e28` — `composables/useStoreFinder/types/index.ts:10`, `:14-23`, and `:39-49`
6. **Bloomreach config does not fill a missing key from UK English**: `useBloomreachVsfConfig` loads `vue-storefront/config` for the current channel only. A missing key stays empty. Vue i18n `fallbackLocale` is `en-GB`. Find a Store passes line labels through `$t`, but no `lang/*.js` file holds a line label, so they print in English.
   - Evidence: `brompton-vsf` @ `0a068e28` — `composables/useBloomreachVsfConfig/index.ts:35-48`; `i18n.config.ts:57-63`
7. **No new hashed PII event**: The overlay pushes `book_a_test_ride_form` with `hashed_em`, `hashed_phone_no`, and `dealer_email`. This control adds no `dataLayer` push. Analytics stays with BS-3813.
   - Evidence: `brompton-vsf` @ `0a068e28` — `components/brompton/molecules/StoreFinderBTRF/StoreFinderBTRF.vue:232-253`
8. **Web stock is not demo stock**: `getStocksByProductId` is used on the bike page and on frequently bought together. Store Finder and the overlay do not call it. Salesforce in this repository only reads knowledge articles.
   - Evidence: `brompton-vsf` @ `0a068e28` — `composables/useRandem/index.ts:35-56`; callers `pages/Product/Product.vue:635`

---

## 3. Implementation Approach (Ponytail Minimalism Ladder)

| Rung | Finding |
| :--- | :--- |
| 1. History & Sibling Check | David Tidy struck Interest only and the grey-out scenario at 09:59 UK on 21 Oct 2026. Asitha Navaratne at 10:21 the same morning: "items will not be greyed out". At 16:24 UK on 22 Oct the shop-list scenario requires stores that stock those exact models and are flagged as Test Ride. At 09:25 UK on 27 Oct the first group is named Standard. Feature Descriptions, re-saved 09:19 UK the same day, still puts demo-bike availability by store out of this phase and still says Renewed bikes are not available for test ride. BS-3803 keeps a participating array for this story to narrow. David Tidy's 4 Nov 2026 08:48 UTC reply on BS-3798 says the model and shop limits already exist and should use the existing calls. That fits this spec: the helper reuses the existing selling flags on the participating list and makes no new call. |
| 2. Wiki → Graph → Code | `.wiki/domain/book-a-test-ride.md` and `.wiki/invariants/cross-system-contracts.md` match `dev` @ `0a068e28`. The nine labels, the one-line filter, the Test Rides branch, and the overlay select were re-read at the lines in section 2. |
| 3. Existing Composable / Service | Reuse `StoreAttributeName` and the labels in `ATTRIBUTE_META_CONFIG`. Copy the compare in `hasAttribute` (`helpers/index.ts:49-51`). Do not call `useStoreFinder`, `useRandem`, or `getFilteredStores`. |
| 4. Platform Native | A native button plus checkboxes. Read `route.query.model` in `setup()` so the first HTML can show the pre-selected line. No new `ssrRef` key. |
| 5. Installed Package | No multi-select package in `package.json`. Do not add one. |
| 6. Minimal Extension | A pure helper for parse, toggle, format, product-text match, and the shop filter. The page from BS-3801 mounts the control and passes BS-3803's participating array through the filter. |
| 7. New Logic | The helper and `TestRideModelField` are new. `shopsForModelInterest` is the only new shop-list logic, and it runs on the request page's own array. |

**Chosen approach**: The request page does not exist on `dev`. BS-3801 creates `pages/TestRide/TestRide.vue` with a Model(s) section, element id `test-ride-model`, that holds only its heading (`BS-3801#C1`). This story mounts a new control below that heading. The control opens with the help line "Select all that interest you." above its button, as `BS-3801#C1` assigns it (taken from prototype v1.8, indicative, `grill-log.md` D1). The control's own state starts as Any model. A known `model` query selects that one line and leaves the others available. Toggling Any model clears lines. Toggling a line clears Any model. Clearing the last line returns to Any model so the field always shows a choice. The formatted string is `Any model`, or the chosen labels joined with `, ` in group order. No checkbox is disabled. When the page already holds the participating shops from BS-3803, the Closest store section receives `shopsForModelInterest(participatingShops, interest)`. Any model returns that array unchanged. One or more lines keep a shop only when every selected line flag and `Test_Ride__c` lowercase to `true`. BS-3804 and BS-3805 read the formatted string later.

---

## 4. Exact Files to Modify & Create

### Modify
| File | Change | Preserve |
| :--- | :--- | :--- |
| `pages/TestRide/TestRide.vue` | Inside `section#test-ride-model`, after its section heading (`BS-3801#C1`), mount `TestRideModelField`. Import the interest type and helpers from `useTestRideModel/modelInterest`, not from `useStoreFinder`. Hold its value in a local ref initialised from `route.query.model`. When the page already holds BS-3803's participating shop array, pass `shopsForModelInterest(participatingShops, interest)` into the Closest store section. The file is created by BS-3801 and is absent on `dev` @ `0a068e28`. If the file is missing, stop. If the participating array is not on the page yet, mount the field and stop the filter wiring. Do not create the page shell or the dealer search in this story. | The PageHero picture, `h1.test-ride__heading`, `div.test-ride__intro`, the model heading at the top of `#test-ride-model`, `#test-ride-closest-store` with `#test-ride-map`, `#test-ride-contact`, and `button#test-ride-submit` as the last child (`BS-3801#C1`). Add no `<br-component>` and nothing after the button. The Randem call, the participating rule, and the distance order from BS-3803 and BS-3799. Do not import `useStoreFinder`. |

### Create
| File | Purpose |
| :--- | :--- |
| `composables/useTestRideModel/modelInterest.ts` | The nine lines in story order, `ANY_MODEL_LABEL = 'Any model'`, `MODEL_HELP_TEXT = 'Select all that interest you.'`, `parseModelQuery`, `matchModelLineFromText`, `selectAny`, `selectLine`, `deselectLine`, `formatModelInterest`, and `shopsForModelInterest`. |
| `tests/unit/composables/useTestRideModel/modelInterest.spec.ts` | Red-Green cases in section 9. |
| `components/brompton/molecules/TestRideModelField/TestRideModelField.vue` | A help line `<p id="test-ride-model-help">` with `MODEL_HELP_TEXT`, then the button showing `formatModelInterest`, with `aria-describedby="test-ride-model-help"`. Panel with an Any model checkbox and two groups, Standard and Electric, as checkboxes. No option is disabled. |
| `components/brompton/molecules/TestRideModelField/TestRideModelField.spec.ts` | Renders the groups, emits the formatted value, and does not import the finder or the overlay. |

### Key contracts (interfaces, `ssrRef` keys, env mappings)
- `TestRideModelInterest` — `{ kind: 'any' } | { kind: 'lines', lines: StoreAttributeName[] }`. `lines` uses the attribute names, never the display labels.
- Group order, which is also the field order: Standard `T_LINE`, `C_LINE`, `P_LINE`, `G_LINE`, `A_LINE`; Electric `ELECTRIC_T_LINE`, `ELECTRIC_C_LINE`, `ELECTRIC_P_LINE`, `ELECTRIC_G_LINE`. The headings the customer sees are the strings `Standard` and `Electric`. Labels come from `ATTRIBUTE_META_CONFIG` (`types/index.ts:39-49`). Do not reorder `storeFinderBikeTypes`.
- Query key `model`. BS-3811's Technical Analysis says that story writes "the query param" and does not name the key. This story defines the key as `model`. Accepted values are the English label (`C Line`, `Electric C Line`) or the attribute name (`C_Line_Dealer__c`, `Electric_C_Line__c`). When the query is an array, use the first value. Unknown, empty, `Not Sure`, `Any model`, and `Renewed` all parse to `{ kind: 'any' }`.
- `matchModelLineFromText(text: string)`, returning a `StoreAttributeName` or `null`,| null` — case-insensitive substring, longest label first, so `Electric C Line` wins over `C Line`. BS-3811 calls this when it builds the bike-page link from the product name and `BRAND__Text` (`helpers/customFieldsMapper.ts:1-15`). This page does not read the product. An unknown product name must produce no `model` query, and this page then shows Any model.
- `formatModelInterest` — `Any model`, or labels in group order joined with `, ` (comma, space). Example: C Line and Electric C Line format as `C Line, Electric C Line`.
- `shopsForModelInterest` — copy the compare from `hasAttribute` (`helpers/index.ts:49-51`). Do not export or edit `hasAttribute`. Any model, including a null or undefined input list, returns the input list (or `[]` when the input is null). A lines selection keeps a shop only when `Test_Ride__c` and every selected line lowercase to `true`. Uppercase `TRUE` stays, because the finder compare lowercases and the overlay's exact `true` check does not apply here. The returned order is the input order. BS-3800 and BS-3803 already sorted that array.

```ts
export const shopsForModelInterest = (
  stores: FindNearestStoresResponseItem[] | null | undefined,
  interest: TestRideModelInterest
): FindNearestStoresResponseItem[] => {
  const list = stores ?? [];
  if (interest.kind !== 'lines') return list;
  return list.filter((store) => {
    const attributes = store.locationInformation?.attributes;
    const listed = (name: StoreAttributeName) =>
      attributes?.some((attribute) => attribute.name === name && attribute.value.toLowerCase() === 'true') ?? false;
    return listed(StoreAttributeName.TEST_RIDES) && interest.lines.every(listed);
  });
};
```

- `sf_results` — `composables/useStoreFinder/index.ts:18` @ `5c262cf7`. This story does not write it. It also does not write `sf_selectedBikeType`.
- No new `process.env` read. `DEFAULT_JUNCTION_PRIORITY_RADIUS` no longer exists: `5c262cf7` (Removed junction pinning) deleted it, and `getFilteredStores` now sorts by distance only (`helpers/index.ts:87`).

Leave these files unchanged: `composables/useStoreFinder/**`, `StoreFinderBTRF.vue`, `StoreFinderContactFormField.vue`, `StoreFinderForm.vue`, `StoreFinder.vue`, `StoreFinderDetails.vue`, `pages/Product/Product.vue`, `lang/*.js`, and `VueStorefrontConfigBR.ts`.

### Cross-story contracts

| ID | Provides | Consumers | Contract |
| :--- | :--- | :--- | :--- |
| C1 | `matchModelLineFromText(text: string)`, returning a `StoreAttributeName` or `null`, in `composables/useTestRideModel/modelInterest.ts`, and the request-page query key `model` read by `parseModelQuery` | BS-3811 | The matcher is case-insensitive, matches a substring, and tries the longest label first, so `Electric C Line Explore` returns `ELECTRIC_C_LINE` and `C LINE` returns `C_LINE`. It returns only the nine line attribute names, never `Workshop__c` or `Test_Ride__c`, and returns `null` for `''`, `Renewed`, and unknown text. `parseModelQuery` accepts the English label (`C Line`) or the attribute name (`C_Line_Dealer__c`) under `?model=`, uses the first value of an array, and treats a missing or unknown value as Any model. A renamed module path, return type, or query key is a change to this row. |

---

## 5. Technical Blockers & Story Dependencies
| Item | Status | Impact |
| :--- | :--- | :--- |
| Shop list and grey-out | Settled. David Tidy, 21 Oct 2026 09:59 UK and 22 Oct 2026 16:24 UK | Build Any model, the nine lines, pre-select, and mutual exclusion. Narrow the participating list with `shopsForModelInterest`. Do not disable a checkbox. |
| Live demo stock | Ceiling. Feature Descriptions, re-saved 27 Oct 2026 09:19 UK, still excludes demo-bike availability by store | `getStocksByProductId` is web stock. The finder has no demo-bike feed. Do not call Salesforce for shop stock. The word "stock" in the scenario is the selling flag. |
| BS-3801 page shell | Blocks mounting | `section#test-ride-model` must exist with its heading as the first child (`BS-3801#C1`). This story does not register the route. |
| BS-3812 `testRideFormConfig` model fields (`BS-3812#C4`) | Pending developer decision (`grill-log.md` D4) | The fields exist in Bloomreach. Until the developer decides, this story keeps its code labels and reads no field. |
| BS-3803 participating list | Blocks the visible shop filter | The helper is unit-tested without that page. Wire it only when `participatingShops` already exists. Do not add a second `findNearestStores` call. |
| BS-3811 bike-page link | Does not block Any model | Pre-select runs when `?model=` is a known line. Until that link exists, opening the page from Find a Store shows Any model. |
| BS-3804 and BS-3805 | Later readers | They send `formatModelInterest` (one string: `Any model` or the comma-separated labels). This story does not call `sendBookTestRideEmail`. Joi on the current overlay requires `bikeType` to be one non-empty string (`integrations/src/testRide/testRideService.ts:256`). A comma-separated label still fits that shape. Do not change Joi in this story. |

---

## 6. Blast Radius & 11 Storefronts
- **Shared callers**: `getFilteredStores` is called from `useStoreFinder` `index.ts:45` @ `5c262cf7`, and the only page caller is `pages/StoreFinder/StoreFinder.vue`. `hasAttribute` is private to `helpers/index.ts`. `ATTRIBUTE_META_CONFIG` feeds `mapAttributeToBikeType` and the store-panel availability strings (`StoreFinderDetails.vue`). `storeFinderBikeTypes` is read by `StoreFinderForm.vue`. `StoreFinderBTRF` is mounted only from `StoreFinder.vue`. `StoreFinderContactFormField` is shared by the overlay and Contact Store, and its `value` is a `String` (`StoreFinderContactFormField.vue:92-95`). This story adds a component those files do not import.
- **Locking tests**: `tests/unit/composables/useStoreFinder/helpers.spec.ts:359-382` expects the A Line store only when `bikeType` is `A_LINE`, and both stores when `bikeType` is `*`. `useStoreFinder.spec.ts` expects `results` to equal `getFilteredStores(...)`. `StoreFinderBTRF.spec.ts` locks overlay visibility, close, and the date split. `StoreFinderDetails.spec.ts` locks availability text `A Line | C Line | P Line` and `Electric C Line | Electric P Line`.
- **11 storefronts**: Belgium, France, Germany, Global, Italy, Japan, Netherlands, Singapore, Spain, United Kingdom, and United States (`types/storefront/index.ts:1-13`).
  - The Model(s) section uses the same nine English line names, and the headings Standard and Electric, on every regional shop, because no `lang/*.js` file holds a line label. Find a Store passes each line name through `$t` (`StoreFinderForm.vue:71` @ `5c262cf7`), and with no key Vue i18n prints the English name. Since BS-1461, `lang/*.js` translates `Bike Type`, `All Bike Types`, and `Not Sure` on de, es, fr, it, ja, and nl, and still has no `A Line` or `Electric C Line`. Any model is a new fixed English label in this control. **Open choice**: wrapping the labels in `$t`, as `StoreFinderForm.vue:71` does, changes nothing on screen today and would let a later story add translations without touching this component. Either way, this story adds no `lang/*.js` key. The section heading above the field can differ by market, because BS-3801 renders `useTestRideCopy().text('modelSectionHeading')` from BS-3812's `testRideConfig` group (`BS-3812#C3`), which falls back to the UK English "Which model(s) do you want to try?" when a market leaves it blank. The help line "Select all that interest you." under it stays English on every market, like the line names. This control does not run the finder's default-city search. The shop filter uses the same flags on every storefront.
- **Env mapping trap**: None added. The route still exists only when `NUXT_ENV_STORE_FINDER_ENABLED === 'true'` (`nuxt.config.js:238-250`). This story does not read that variable.

---

## 7. CMS / Env / Config Dependencies
| Dependency | Owner action | Fallback if missing |
| :--- | :--- | :--- |
| `modelSectionHeading` | Owned by BS-3812 on `testRideConfig` (`BS-3812#C3`) and rendered by BS-3801 (`BS-3801#C1`). Editors translate the heading per channel if they want to. | BS-3812's reader shows "Which model(s) do you want to try?" and logs the key. This control does not read the heading. |
| Line labels, Standard, Electric, Any model, and the help line | No Bloomreach field and no `lang/*.js` key. Do not store Any model in `vue-storefront/config`. A missing key in that document stays empty for the channel (`useBloomreachVsfConfig/index.ts:35-48`). | The control always shows the English strings from `modelInterest.ts`. |
| `model` query | BS-3811 writes `?model=` with a label or an attribute name from `matchModelLineFromText`. | A missing or unknown value shows Any model. |
| Participating shops | BS-3799 defines the set. BS-3803 loads it with one Randem nearby search. | This story does not call Randem. Until that array exists, the field still works and the filter stays unwired. |

---

## 8. Security / PII / GDPR
- **PII touched?** No. The control stores line labels only. It does not read email, phone, or name. The shop filter reads flags already on the dealer record.
- **GTM / analytics**: Push no `dataLayer` event. Do not copy `book_a_test_ride_form` (`StoreFinderBTRF.vue:232-253`). BS-3813 owns analytics for this form.
- **Cookies / consent**: No new cookie. The option list is fixed strings, so the panel needs no `v-html`.
- **Secrets**: No credential and no new endpoint. Do not call `sendBookTestRideEmail`, `sendTestRideEvent`, or `getStocksByProductId`.

---

## 9. Verifier Loop, Locking Tests & QA Smoke Plan

### Red-Green Verifier Loop (`/implement-ticket`)
1. **Baseline Green**: Run `helpers.spec.ts`, `useStoreFinder.spec.ts`, `StoreFinderBTRF.spec.ts`, and `StoreFinderDetails.spec.ts` before editing. The expected result is that they pass on `origin/dev` @ `5c262cf7`.
2. **Red**: Add `modelInterest.spec.ts` and `TestRideModelField.spec.ts`. Confirm they fail because the helper and the component do not exist. The filter rows must call `shopsForModelInterest` during Red.
3. **Green**: Add the helper and the component, then mount the component in `#test-ride-model`, below its heading, so the help line sits directly under the heading, once `pages/TestRide/TestRide.vue` exists. Add no `<br-component>` and nothing after `#test-ride-submit`. Wire the participating array when BS-3803 has put it on the page (`BS-3803#C1`), and pass the narrowed copy to `TestRideStoreList` and `TestRideStoreMap` as `stores` (`BS-3803#C2`). When the narrowed array no longer contains `selectedStoreId`, call `selectStore(stores[0]?.locationId ?? null)`. A new array resets the visible count to 4 inside those components. Stop if that page file is absent.
4. **Regression**: Re-run the four locking specs. They stay green because those files are untouched. On `shopsForModelInterest`, confirm the two-line row fails if `every` is changed to `some`, and fails if the `TEST_RIDES` check is removed. Confirm the uppercase `TRUE` row fails if the compare uses `=== 'true'`.

### Unit test cases to add or update
| Spec file | Case | Expected |
| :--- | :--- | :--- |
| `tests/unit/composables/useTestRideModel/modelInterest.spec.ts` | `parseModelQuery(undefined)`, `''`, `Renewed`, `Not Sure`, `Any model` | `{ kind: 'any' }` |
| `tests/unit/composables/useTestRideModel/modelInterest.spec.ts` | `parseModelQuery('C Line')` and `parseModelQuery('C_Line_Dealer__c')` | `{ kind: 'lines', lines: [C_LINE] }` |
| `tests/unit/composables/useTestRideModel/modelInterest.spec.ts` | `parseModelQuery('Electric C Line')` | Electric C only. C Line is not also selected. |
| `tests/unit/composables/useTestRideModel/modelInterest.spec.ts` | `parseModelQuery(['P Line', 'C Line'])` | P Line only, the first value. |
| `tests/unit/composables/useTestRideModel/modelInterest.spec.ts` | `selectLine` from any, then `selectAny` | Lines replace any. Any clears every line. |
| `tests/unit/composables/useTestRideModel/modelInterest.spec.ts` | `deselectLine` of the last line | Returns `{ kind: 'any' }`. |
| `tests/unit/composables/useTestRideModel/modelInterest.spec.ts` | `formatModelInterest` after Electric C then C | `C Line, Electric C Line` |
| `tests/unit/composables/useTestRideModel/modelInterest.spec.ts` | `matchModelLineFromText('Electric C Line Explore')` | `ELECTRIC_C_LINE`, not `C_LINE`. |
| `tests/unit/composables/useTestRideModel/modelInterest.spec.ts` | `matchModelLineFromText('C Line')` | `C_LINE`. |
| `tests/unit/composables/useTestRideModel/modelInterest.spec.ts` | `matchModelLineFromText('Renewed')` and `''` | `null`. |
| `tests/unit/composables/useTestRideModel/modelInterest.spec.ts` | `shopsForModelInterest` with `{ kind: 'any' }` and a list that includes a shop whose `Test_Ride__c` is `false` | The same list, in the same order. Removing the `interest.kind !== 'lines'` return fails this row. |
| `tests/unit/composables/useTestRideModel/modelInterest.spec.ts` | Lines `C_LINE` and `ELECTRIC_C_LINE`. Shop A has both line flags and `Test_Ride__c` `TRUE`. Shop B has both line flags and `Test_Ride__c` `false`. Shop C has `C_LINE`, `Test_Ride__c` `true`, and no Electric C flag. | Only shop A. Changing `every` to `some` keeps shop C and fails this row. Removing the `TEST_RIDES` check keeps shop B and fails this row. Comparing with `=== 'true'` drops shop A and fails this row. |
| `tests/unit/composables/useTestRideModel/modelInterest.spec.ts` | `shopsForModelInterest(null, { kind: 'any' })` | `[]`. |
| `components/brompton/molecules/TestRideModelField/TestRideModelField.spec.ts` | Mount with no query | The button text is Any model. `#test-ride-model-help` reads "Select all that interest you." once, comes before the button, and its id is the button's `aria-describedby`. Headings are Standard and Electric. Nine line checkboxes are enabled. |
| `components/brompton/molecules/TestRideModelField/TestRideModelField.spec.ts` | Module imports | The component module does not import `useStoreFinder`, `StoreFinderBTRF`, or `getFilteredStores`. |

### Locking tests (must stay green)
| Spec file | What it asserts today |
| :--- | :--- |
| `tests/unit/composables/useStoreFinder/helpers.spec.ts` | One bike line versus `*`, including `:359-382`. |
| `tests/unit/composables/useStoreFinder/useStoreFinder.spec.ts` | `results` equals `getFilteredStores(...)`. |
| `components/brompton/molecules/StoreFinderBTRF/StoreFinderBTRF.spec.ts` | Overlay visibility, close, and the date split. |
| `components/brompton/molecules/StoreFinderDetails/StoreFinderDetails.spec.ts` | Availability strings built from `ATTRIBUTE_META_CONFIG`. |

### QA smoke (human)
- [ ] Happy path: Open `/find-a-store/test-ride` with no `model` query. The help line "Select all that interest you." sits under the model heading, and the field shows Any model. Standard lists T Line, C Line, P Line, G Line, and A Line. Electric lists the four electric lines. Renewed is absent.
- [ ] Mutual exclusion: Choose Electric C Line, then C Line. The field reads `C Line, Electric C Line`. Choose Any model. The field reads Any model.
- [ ] Last line cleared: Clear the only chosen line. The field returns to Any model.
- [ ] Pre-select: Open `?model=C%20Line`. C Line is selected and P Line can be added. Open `?model=Renewed`. The field shows Any model.
- [ ] Shop list: Choose C Line and Electric C Line. The Closest store cards are participating shops listed for both lines and flagged for a test ride. A shop listed for only one of those lines is absent. Choose Any model. The participating cards return. Every line checkbox stays enabled after a shop is selected.
- [ ] Market: On the Japan shop, the help line, Any model, Standard, Electric, and the line names are English.
- [ ] Untouched regression: On a shop page, Book a Test Ride still offers one line and ends with Not Sure. On Find a Store, Bike Type A Line still keeps that one line.

### Postman (if API/payload changes)
- No Postman change. This story adds no request. Do not fire a request at a production Randem, Bloomreach, or Salesforce URL from this work.

---

## How to Defend This in Refinement
- **Why this approach**: David Tidy struck Interest only and the grey-out scenario on 21 Oct 2026, kept the shop filter and the test-ride flag on 22 Oct, and named the first group Standard on 27 Oct. A helper on the request page can apply those flags to the participating list BS-3803 already holds.
- **Alternatives rejected**: Editing `getFilteredStores` would change Find a Store's one-line Bike Type filter. Putting a multi-select inside `StoreFinderContactFormField` would change the Book a Test Ride overlay and Contact Store. Calling `getStocksByProductId` would show online-shop stock as if it were a demo bike. Storing Any model in Bloomreach would leave the words blank on a channel that has not filled the key, because that loader does not substitute UK English.
- **Invariants protected**: Shop lists stay on Randem. Line flags stay "listed as selling", and this page applies them only to its own participating list, together with the Test Ride flag. `helpers.spec.ts:359-382` stays green. The overlay stays a single select ending in Not Sure. Every line stays clickable. No new analytics event copies hashed email or phone.
