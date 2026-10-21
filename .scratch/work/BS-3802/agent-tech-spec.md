# `BS-3802` — 9-Point AI-Agent Technical Spec (`agent-tech-spec.md`)

> **Audience**: AI agents (`/implement-ticket`, `/senior-review`) and developers who need exact file paths, line ranges, interfaces, and Red-Green verifier steps.
> **Not for Jira paste**: Human-facing Three-Amigos copy lives in `jira-tech-analysis.md` (Tier M).
> **🎯 Model Fit**: Tier Standard | **Operating Mode**: Scout (Read-Only Product Code)

---

## 1. Executive Summary
- **Ticket**: `BS-3802` — Request form: choose model(s) of interest
- **Target Repository**: `brompton-vsf`
- **Verified Against**: branch `dev` @ commit `0a068e28` (`0a068e281f008dd6860dc5165d2b8417fcaded02`)
- **Dev Total SPs**: `2.5` · **Complexity Tier**: `M`
- **Specification Basis**: Working Fallback pending PO reply on Question 1 (Option A: tell the shop, do not filter or grey out)
- **One-sentence outcome**: On the Model(s) section of the test-ride request page, the customer picks Any model or one or more of the nine lines, and the Closest store list stays as it was.

---

## 2. System Invariants & Cross-System Contracts

1. **Line flags mean "listed as selling", and the finder filters one line**: `getFilteredStores` keeps shops whose single `bikeType` attribute lowercases to `true`. It does not read demo stock.
   - Evidence: `brompton-vsf` @ `0a068e28` — `composables/useStoreFinder/helpers/index.ts:49-51` and `:109-111`
2. **The Book a Test Ride overlay is a single select ending in Not Sure**: Options are labels whose attribute value is exactly `true` (no lowercasing), plus the literal `Not Sure`. The submitted `bikeType` is that label string.
   - Evidence: `brompton-vsf` @ `0a068e28` — `components/brompton/molecules/StoreFinderBTRF/StoreFinderBTRF.vue:158-162`; `components/brompton/molecules/StoreFinderCF/StoreFinderContactFormField.vue:29-39`
3. **Find a Store's Bike Type list is a different control**: Order is All Bike Types, A, C, P, T, G, then Electric C, P, T, G. The value is the attribute name or `*`.
   - Evidence: `brompton-vsf` @ `0a068e28` — `composables/useStoreFinder/assets/index.ts:314-356`
4. **Shared finder state stays on Find a Store**: `useStoreFinder` writes `sf_results` from `getFilteredStores`. The request page must not call `useStoreFinder`.
   - Evidence: `brompton-vsf` @ `0a068e28` — `composables/useStoreFinder/index.ts:20-26` and `:52`
5. **Nine flags, no Electric A Line, no Renewed**: Labels live in `ATTRIBUTE_META_CONFIG`. Electric G is `Electric_G_Line_Dealer__c`. The other electric flags have no `_Dealer` suffix.
   - Evidence: `brompton-vsf` @ `0a068e28` — `composables/useStoreFinder/types/index.ts:14-23` and `:39-49`
6. **Bloomreach config does not fill a missing key from UK English**: `useBloomreachVsfConfig` loads `vue-storefront/config` for the current channel only. A missing key stays empty. Vue i18n `fallbackLocale` is `en-GB`, and today's line labels are hardcoded English, not `$t` keys.
   - Evidence: `brompton-vsf` @ `0a068e28` — `composables/useBloomreachVsfConfig/index.ts:35-48`; `i18n.config.ts:57-63`
7. **No new hashed PII event**: The overlay pushes `book_a_test_ride_form` with `hashed_em`, `hashed_phone_no`, and `dealer_email`. This control adds no `dataLayer` push. Analytics stays with BS-3813.
   - Evidence: `brompton-vsf` @ `0a068e28` — `components/brompton/molecules/StoreFinderBTRF/StoreFinderBTRF.vue:232-253`
8. **Web stock is not demo stock**: `getStocksByProductId` is used on the bike page and on frequently bought together. Store Finder and the overlay do not call it.
   - Evidence: `brompton-vsf` @ `0a068e28` — `composables/useRandem/index.ts:35-56`; callers `pages/Product/Product.vue:635`

---

## 3. Implementation Approach (Ponytail Minimalism Ladder)

| Rung | Finding |
| :--- | :--- |
| 1. History & Sibling Check | Interest only has been in the acceptance criteria since 9 Oct 2026 11:42. At 17:39 David Tidy added the stock-filter and grey-out scenarios and did not strike Interest only. Feature Descriptions at 16:34 still puts demo-bike availability by store out of this phase. Asitha's Technical Analysis at 13 Oct 07:05 leans toward filtering. His 07:08 comment has no reply. Question 1 stays open. This spec builds Option A. |
| 2. Wiki → Graph → Code | `.wiki/domain/book-a-test-ride.md` and `.wiki/invariants/cross-system-contracts.md` match `dev` @ `0a068e28`. The nine labels, the one-line filter, and the overlay select were re-read at the lines in section 2. |
| 3. Existing Composable / Service | Reuse `StoreAttributeName` and the labels in `ATTRIBUTE_META_CONFIG`. Do not call `useStoreFinder`, `useRandem`, or `getFilteredStores`. |
| 4. Platform Native | A native button plus checkboxes. Read `route.query.model` in `setup()` so the first HTML can show the pre-selected line. No new `ssrRef` key. |
| 5. Installed Package | No multi-select package in `package.json`. Do not add one. |
| 6. Minimal Extension | A pure helper for parse, toggle, format, and product-text match. The page from BS-3801 only mounts the control. |
| 7. New Logic | The helper and `TestRideModelField` are new. They are the only new logic. Option B is not in this change. |

**Chosen approach**: The request page does not exist on `dev`. BS-3801 creates `pages/TestRide/TestRide.vue` with an empty Model(s) section, element id `test-ride-model`. This story mounts a new control there. The control's own state starts as Any model. A known `model` query selects that one line and leaves the others available. Toggling Any model clears lines. Toggling a line clears Any model. Clearing the last line returns to Any model so the field always shows a choice. The formatted string is `Any model`, or the chosen labels joined with `, ` in group order. The Closest store section does not read that string. BS-3804 and BS-3805 read it later.

---

## 4. Exact Files to Modify & Create

### Modify
| File | Change | Preserve |
| :--- | :--- | :--- |
| `pages/TestRide/TestRide.vue` | Inside `#test-ride-model`, mount `TestRideModelField`. Hold its value in a local ref initialised from `route.query.model`. The file is created by BS-3801 and is absent on `dev` @ `0a068e28`. If the file is missing, stop. Do not create the page shell in this story. | The hero, heading, intro, Closest store section, contact section, and `dynamic-page-container` from BS-3801. Do not import `useStoreFinder`. |

### Create
| File | Purpose |
| :--- | :--- |
| `composables/useTestRideModel/modelInterest.ts` | The nine lines in story order, `ANY_MODEL_LABEL = 'Any model'`, `parseModelQuery`, `matchModelLineFromText`, `selectAny`, `selectLine`, `deselectLine`, and `formatModelInterest`. |
| `tests/unit/composables/useTestRideModel/modelInterest.spec.ts` | Red-Green cases in section 9. |
| `components/brompton/molecules/TestRideModelField/TestRideModelField.vue` | Button showing `formatModelInterest`. Panel with an Any model checkbox and two groups, Pedal and Electric, as checkboxes. No option is disabled. |
| `components/brompton/molecules/TestRideModelField/TestRideModelField.spec.ts` | Renders the groups, emits the formatted value, and does not import the finder or the overlay. |

### Key contracts (interfaces, `ssrRef` keys, env mappings)
- `TestRideModelInterest` — `{ kind: 'any' } | { kind: 'lines', lines: StoreAttributeName[] }`. `lines` uses the attribute names, never the display labels, so a later filter can compare flags without reparsing text.
- Group order, which is also the field order: Pedal `T_LINE`, `C_LINE`, `P_LINE`, `G_LINE`, `A_LINE`; Electric `ELECTRIC_T_LINE`, `ELECTRIC_C_LINE`, `ELECTRIC_P_LINE`, `ELECTRIC_G_LINE`. Labels come from `ATTRIBUTE_META_CONFIG` (`types/index.ts:39-49`). Do not reorder `storeFinderBikeTypes`.
- Query key `model`. BS-3811's Technical Analysis says that story writes "the query param" and does not name the key. This story defines the key as `model`. Accepted values are the English label (`C Line`, `Electric C Line`) or the attribute name (`C_Line_Dealer__c`, `Electric_C_Line__c`). When the query is an array, use the first value. Unknown, empty, `Not Sure`, `Any model`, and `Renewed` all parse to `{ kind: 'any' }`.
- `matchModelLineFromText(text: string): StoreAttributeName | null` — case-insensitive substring, longest label first, so `Electric C Line` wins over `C Line`. BS-3811 calls this when it builds the bike-page link from the product name and `BRAND__Text` (`helpers/customFieldsMapper.ts:1-15`). This page does not read the product. An unknown product name must produce no `model` query, and this page then shows Any model.
- `formatModelInterest` — `Any model`, or labels in group order joined with `, ` (comma, space). Example: C Line and Electric C Line format as `C Line, Electric C Line`.
- `sf_results` — `composables/useStoreFinder/index.ts:25`. This story does not write it. It also does not write `sf_selectedBikeType`.
- No new `process.env` read. Do not touch `DEFAULT_JUNCTION_PRIORITY_RADIUS` (`helpers/index.ts:57`).

Leave these files unchanged: `composables/useStoreFinder/**`, `StoreFinderBTRF.vue`, `StoreFinderContactFormField.vue`, `StoreFinderForm.vue`, `StoreFinder.vue`, `StoreFinderDetails.vue`, `pages/Product/Product.vue`, `lang/*.js`, and `VueStorefrontConfigBR.ts`.

---

## 5. Technical Blockers & Story Dependencies
| Item | Status | Impact |
| :--- | :--- | :--- |
| Question 1, Interest only versus filter and grey-out | Open. Working Fallback is Option A | Build Any model, the nine lines, pre-select, and mutual exclusion. Do not filter the shop list. Do not disable a checkbox. Do not add the Option B helper in this change. |
| Option B, if Product later chooses it | Not in this change | A new helper on the request page's own shop list keeps a shop only when every selected line flag lowercases to `true`, copying the compare in `hasAttribute` (`helpers/index.ts:49-51`) without exporting it. Greyed lines are the flags that are not true on the shop already selected. Still do not call `getFilteredStores` or a stock endpoint. Copy must say the shop is listed as selling the range. |
| Live demo stock | Ceiling. Not a build option | `getStocksByProductId` is web stock. The finder has no demo-bike feed. |
| BS-3801 page shell | Blocks mounting | `#test-ride-model` must exist. This story does not register the route. |
| BS-3811 bike-page link | Does not block Any model | Pre-select runs when `?model=` is a known line. Until that link exists, opening the page from Find a Store shows Any model. |
| BS-3803 Closest store | Does not block | This control does not read or write that section's shop list. |
| BS-3804 and BS-3805 | Later readers | They send `formatModelInterest` (one string: `Any model` or the comma-separated labels). This story does not call `sendBookTestRideEmail`. Joi on the current overlay requires `bikeType` to be one non-empty string (`integrations/src/testRide/testRideService.ts:256`). A comma-separated label still fits that shape. Do not change Joi in this story. |

---

## 6. Blast Radius & 11 Storefronts
- **Shared callers**: `getFilteredStores` is called from `useStoreFinder` `index.ts:52`, and the only page caller is `pages/StoreFinder/StoreFinder.vue`. `hasAttribute` is private to `helpers/index.ts`. `ATTRIBUTE_META_CONFIG` feeds `mapAttributeToBikeType` and the store-panel availability strings (`StoreFinderDetails.vue`). `storeFinderBikeTypes` is read by `StoreFinderForm.vue`. `StoreFinderBTRF` is mounted only from `StoreFinder.vue`. `StoreFinderContactFormField` is shared by the overlay and Contact Store, and its `value` is a `String` (`StoreFinderContactFormField.vue:92-95`). This story adds a component those files do not import.
- **Locking tests**: `tests/unit/composables/useStoreFinder/helpers.spec.ts:359-382` expects the A Line store only when `bikeType` is `A_LINE`, and both stores when `bikeType` is `*`. `useStoreFinder.spec.ts` expects `results` to equal `getFilteredStores(...)`. `StoreFinderBTRF.spec.ts` locks overlay visibility, close, and the date split. `StoreFinderDetails.spec.ts` locks availability text `A Line | C Line | P Line` and `Electric C Line | Electric P Line`.
- **11 storefronts**: Belgium, France, Germany, Global, Italy, Japan, Netherlands, Singapore, Spain, United Kingdom, and United States (`types/storefront/index.ts:1-13`).
  - The Model(s) section uses the same nine English line names on every regional shop, because Find a Store already prints those names with no `$t` (`StoreFinderForm.vue:66-72`). `lang/*.js` translates the heading key `Bike Type` and does not contain `A Line`, `Electric C Line`, `All Bike Types`, or `Not Sure`. Any model is a new fixed English label in this control, on the same pattern. The section heading above the field can differ by market, because BS-3801 loads `modelSectionHeading` per channel. This control does not run the finder's default-city search.
- **Env mapping trap**: None added. The route still exists only when `NUXT_ENV_STORE_FINDER_ENABLED === 'true'` (`nuxt.config.js:238-250`). This story does not read that variable.

---

## 7. CMS / Env / Config Dependencies
| Dependency | Owner action | Fallback if missing |
| :--- | :--- | :--- |
| `modelSectionHeading` | Already owned by BS-3801 on `testRidePageConfig`. Editors translate the heading per channel if they want to. | The heading behaviour stays the one BS-3801 specified. This control does not read the heading. |
| Line labels and Any model | No Bloomreach field and no `lang/*.js` key. Do not store Any model in `vue-storefront/config`. A missing key in that document stays empty for the channel (`useBloomreachVsfConfig/index.ts:35-48`). | The control always shows the English strings from `modelInterest.ts`. |
| `model` query | BS-3811 writes `?model=` with a label or an attribute name from `matchModelLineFromText`. | A missing or unknown value shows Any model. |
| Randem, Salesforce, environment variables | No new call and no new variable. | The Closest store section keeps whatever shop list BS-3803 built. |

---

## 8. Security / PII / GDPR
- **PII touched?** No — the control stores line labels only. It does not read email, phone, or name.
- **GTM / analytics**: Push no `dataLayer` event. Do not copy `book_a_test_ride_form` (`StoreFinderBTRF.vue:232-253`). BS-3813 owns analytics for this form.
- **Cookies / consent**: No new cookie. The option list is fixed strings, so the panel needs no `v-html`.
- **Secrets**: No credential and no new endpoint. Do not call `sendBookTestRideEmail`, `sendTestRideEvent`, or `getStocksByProductId`.

---

## 9. Verifier Loop, Locking Tests & QA Smoke Plan

### Red-Green Verifier Loop (`/implement-ticket`)
1. **Baseline Green**: Run `helpers.spec.ts`, `useStoreFinder.spec.ts`, `StoreFinderBTRF.spec.ts`, and `StoreFinderDetails.spec.ts` before editing. The expected result is that they pass on `dev` @ `0a068e28`.
2. **Red**: Add `modelInterest.spec.ts` and `TestRideModelField.spec.ts`. Confirm they fail because the helper and the component do not exist.
3. **Green**: Add the helper and the component, then mount the component in `#test-ride-model` once `pages/TestRide/TestRide.vue` exists. Stop if that page file is absent.
4. **Regression**: Re-run the four locking specs. They stay green because those files are untouched.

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
| `components/brompton/molecules/TestRideModelField/TestRideModelField.spec.ts` | Mount with no query | The button text is Any model. Both group headings are present. Nine line checkboxes are enabled. |
| `components/brompton/molecules/TestRideModelField/TestRideModelField.spec.ts` | Module imports | The component module does not import `useStoreFinder`, `StoreFinderBTRF`, or `getFilteredStores`. |

### Locking tests (must stay green)
| Spec file | What it asserts today |
| :--- | :--- |
| `tests/unit/composables/useStoreFinder/helpers.spec.ts` | One bike line versus `*`, including `:359-382`. |
| `tests/unit/composables/useStoreFinder/useStoreFinder.spec.ts` | `results` equals `getFilteredStores(...)`. |
| `components/brompton/molecules/StoreFinderBTRF/StoreFinderBTRF.spec.ts` | Overlay visibility, close, and the date split. |
| `components/brompton/molecules/StoreFinderDetails/StoreFinderDetails.spec.ts` | Availability strings built from `ATTRIBUTE_META_CONFIG`. |

### QA smoke (human)
- [ ] Happy path: Open `/find-a-store/test-ride` with no `model` query. The Model(s) field shows Any model. The two groups list the nine lines in the story order. Renewed is absent.
- [ ] Mutual exclusion: Choose Electric C Line, then C Line. The field reads `C Line, Electric C Line`. Choose Any model. The field reads Any model.
- [ ] Last line cleared: Clear the only chosen line. The field returns to Any model.
- [ ] Pre-select: Open `?model=C%20Line`. C Line is selected and P Line can be added. Open `?model=Renewed`. The field shows Any model.
- [ ] Shop list: Choose C Line. The Closest store cards do not change, and every line checkbox stays enabled.
- [ ] Market: On the Japan shop, Any model and the line names are English.
- [ ] Untouched regression: On a shop page, Book a Test Ride still offers one line and ends with Not Sure. On Find a Store, Bike Type A Line still keeps that one line.

### Postman (if API/payload changes)
- No Postman change. This story adds no request. Do not fire a request at a production Randem, Bloomreach, or Salesforce URL from this work.

---

## How to Defend This in Refinement
- **Why this approach**: The agreed fallback is that the customer tells the shop which lines they hope to ride. A control that lives only on the request page can do that, and the shop list stays with the Closest store section.
- **Alternatives rejected**: Editing `getFilteredStores` would change Find a Store's one-line Bike Type filter. Putting a multi-select inside `StoreFinderContactFormField` would change the Book a Test Ride overlay and Contact Store. Calling `getStocksByProductId` would show online-shop stock as if it were a demo bike. Storing Any model in Bloomreach would leave the words blank on a channel that has not filled the key, because that loader does not substitute UK English.
- **Invariants protected**: Shop lists stay on Randem. Line flags stay "listed as selling" and are not applied on this page under Option A. `helpers.spec.ts:359-382` stays green. The overlay stays a single select ending in Not Sure. No new analytics event copies hashed email or phone.
