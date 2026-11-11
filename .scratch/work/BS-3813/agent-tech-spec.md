# BS-3813 — 9-Point AI-Agent Technical Spec (`agent-tech-spec.md`)

> **Audience**: AI agents (`/implement-ticket`, `/senior-review`) and developers who need exact file paths, line ranges, interfaces, and Red-Green verifier steps.
> **Not for Jira paste**: The Jira field copy lives in `jira-tech-analysis.md`.
> **Model Fit**: Tier Standard (single repository, no checkout or payment code, no cross-repo contract).

---

## 1. Executive Summary
- **Ticket**: `BS-3813` — Analytics: track test ride CTA clicks and request submissions
- **Target Repository**: `brompton-vsf`
- **Verified Against**: `brompton-vsf` `origin/dev` @ `524ef2c5`. The local checkout `HEAD` is `0d0c3677` on `feature/BS-3799-participating-test-ride-stores`. The brief was written at `0a068e28`. `git diff --stat 0a068e28 origin/dev` over `composables/useGTM`, `StoreFinderDetails`, `StoreFinderBTRF`, and `nuxt.config.js` is empty, so every line number below holds on `origin/dev`.
- **Dev Total SPs**: `2.0` · **Complexity Tier**: `M` (the Jira field says `1`; see the sizing table in `jira-tech-analysis.md`)
- **Specification Basis**: Final Agreed Requirements (`requirementsSummary` 4 GREEN, 0 RED, no open PO question)
- **One-sentence outcome**: The Digital Product Manager can read four new Google Tag Manager events (`test_ride_cta_click`, `test_ride_bar_impression`, `test_ride_bar_action`, `test_ride_request_submitted`) in the dataLayer, so the sticky bar click-through rate can be computed and submissions can be reported without personal data.

Google Tag Manager is the tag tool that reads the dataLayer list in the visitor's browser. Alokai (Vue Storefront) is the Nuxt 2 storefront that pushes to it.

---

## 2. System Invariants & Cross-System Contracts

1. **No PII in new dataLayer events**: the four events carry source, page type, action, shop id, models, and storefront only. They carry no name, email, phone, message, marketing tick, hash, shop email, date, or time.
   - Evidence: `brompton-vsf` @ `524ef2c5` — `components/brompton/molecules/StoreFinderBTRF/StoreFinderBTRF.vue:242-253` is the legacy `book_a_test_ride_form` object with `hashed_em`, `hashed_phone_no`, and `dealer_email`. It is not copied.
2. **Existing events stay byte-identical**: `cta_click` from **buildCtaClickEvent** (`composables/useGTM/events/index.ts:304-309`), `book_a_test_ride_form` (`StoreFinderBTRF.vue:242-253`), and the `store_search` push in `composables/useStoreFinder/index.ts` have live container triggers.
3. **Store identity is `locationId`**: the Find a store list links to `/find-a-store/stores/${store.locationInformation.locationId}` (`StoreFinderResults.vue:3-6`). `storeExternalId` (`composables/useRandem/types/index.ts:48`) is not the report key.
4. **Storefront string is `storefrontConfig.name`**: `useStoreFinder` reads `$bigcommerce.config.storefrontConfig` at `composables/useStoreFinder/index.ts:10`. The names are the 11 values of `StorefrontName` (`types/storefront/index.ts:1-13`).
5. **Impression state is browser-only**: a server-side flag (`ssrRef`) could mark the impression as sent before the visitor sees the bar. The flag is a plain variable in the bar component, written only after mount.
6. **Container ceiling**: `@nuxtjs/gtm` is enabled only when `NODE_ENV === 'production'` (`nuxt.config.js:277-283`), and tags and triggers live outside the repository. This story ends at `dataLayer`.

---

## 3. Implementation Approach (Ponytail Minimalism Ladder)

| Rung | Finding |
| :--- | :--- |
| 1. History & Sibling Check | Settled in the brief (Bucket A): AC saved 9 Oct 2026 11:45; BS-3808 replaced category pages with articles at 16:58-16:59 on 9 Oct; BS-3801 keeps the existing overlay; no PO question is open. |
| 2. Wiki → Graph → Code | Opened `composables/useGTM/index.ts`, `events/index.ts`, `types/index.ts:44-47`, `StoreFinderDetails.vue:142-146`, and `StoreFinderBTRF.vue:231-255` at `origin/dev`. |
| 3. Existing Composable / Service | `useGTM().dataLayerPush` already accepts any keys (`DataLayerGTM`, `types/index.ts:44-47`). No change to `useGTM`. |
| 4. Platform Native | `@nuxtjs/gtm` `$gtm.push`. `onMounted` and a route watcher give the browser-only impression. |
| 5. Installed Package | None needed. |
| 6. Minimal Extension | Four builders beside `buildCtaClickEvent` in `events/index.ts` (the folder's existing events module), and one page-type helper as a new export in the existing `helpers/index.ts`. |
| 7. New Logic | Only the five functions in the fence below, each with a spec. |

**Chosen approach**: Every call site builds an event with a pure builder and hands it to the `dataLayerPush` the component already holds. The builders keep the field names in one file, so the sticky bar, article card, PDP link, PDP block, and shop panel all emit the same shape. A tap on a test ride button pushes `test_ride_cta_click` with its source, the page type, and the storefront. The bar pushes one `test_ride_bar_impression` per page the first time the full bar is visible, and `test_ride_bar_action` on minimise and restore. The request page pushes `test_ride_request_submitted` right after it opens the Request sent sheet, with the shop's `locationId` and the models shown. The marketing team divides `source: sticky_bar` clicks by impressions to get the click-through rate.

```ts
export type TestRideCtaSource = 'sticky_bar' | 'article_card' | 'pdp_link' | 'pdp_block' | 'store_finder';
export type TestRidePageType = 'home' | 'article' | 'product' | 'store_finder' | 'other';

export const buildTestRideCtaClickEvent = (source: TestRideCtaSource, pageType: TestRidePageType, storefront: string) => ({
  event: 'test_ride_cta_click',
  source,
  page_type: pageType,
  storefront
});

export const buildTestRideBarImpressionEvent = (pageType: TestRidePageType, storefront: string) => ({
  event: 'test_ride_bar_impression',
  page_type: pageType,
  storefront
});

export const buildTestRideBarActionEvent = (action: 'minimise' | 'restore', pageType: TestRidePageType, storefront: string) => ({
  event: 'test_ride_bar_action',
  action,
  page_type: pageType,
  storefront
});

export const buildTestRideRequestSubmittedEvent = (storeId: string, models: string, storefront: string) => ({
  event: 'test_ride_request_submitted',
  store_id: storeId,
  models,
  storefront
});

export const getTestRidePageType = (routeName: string | null | undefined, path: string): TestRidePageType => {
  if (routeName === 'blog-article') return 'article';
  if (routeName === 'product') return 'product';
  if (routeName === 'store-finder' || routeName === 'store-finder-details') return 'store_finder';
  if (routeName === 'all') return path === '/' ? 'home' : 'article';
  return 'other';
};
```

---

## 4. Exact Files to Modify & Create

### Modify
| File | Change | Preserve |
| :--- | :--- | :--- |
| `composables/useGTM/events/index.ts` | Add the four builders and the two types from the fence below `buildCtaClickEvent` (ends line 309; file is 339 lines). | **buildCtaClickEvent** and every other exported builder, byte for byte. |
| `composables/useGTM/helpers/index.ts` | Add the export **getTestRidePageType** from the fence. | Every existing export (**buildBreadcrumbsByCategoryURL**, **buildFilterCombination**, **isOrderItemOnSale**, and the others the current spec imports). |
| `components/brompton/molecules/StoreFinderDetails/StoreFinderDetails.vue` | In **bookTestRideClickHandler** (lines 142-146), after line 145, push **buildTestRideCtaClickEvent**(`'store_finder'`, `'store_finder'`, storefront). Read the storefront from `useContext().$bigcommerce.config.storefrontConfig.name` inside the handler, because the existing spec mounts without that context. | `bookTestRideClickHandler` still calls `showBookTestRideForm`, `hideStoreContactForm`, and `buildCtaClickEvent('book test ride')`. `contactStoreClickHandler`, `phoneNumberClickHandler`, `getDirectionsClickHandler`, and `websiteClickHandler` stay as they are. |
| `components/brompton/molecules/TestRideStickyBar/TestRideStickyBar.vue` | BS-3808 creates it and BS-3809 adds the minimise logic. Push the click on the bar's Test ride a Brompton button, `minimise` on the minimise button, `restore` on the tab, and the impression through the watcher described in Section 6. | Route rules, offsets, link target, session key `testRideBarMinimised`. |
| The article card component BS-3810 creates | Push `test_ride_cta_click` with `article_card` on its button. | Card layout and copy keys. |
| `pages/Product/Product.vue` (the `product__test-ride-link` `BrLink`) and `components/brompton/molecules/ProductStickyBar/ProductStickyBar.vue` (the `product-sticky-bar__test-ride-link` `BrLink`), both from BS-3811#C1 | Add an `@link-click` handler to each, because BS-3811 ships them with none, and push `test_ride_cta_click` with `pdp_link` and `product` in it. Render stays gated by `testRideCta`. | `storeFinderClickHandler` and its `store_finder_click` push (around line 1006). |
| No file | BS-3811#C1 states the bike page has no test ride block, so no element exists for `pdp_block`. Keep `pdp_block` in the `TestRideCtaSource` type and push nothing for it. | Block layout and copy keys do not exist. |
| `pages/TestRide/TestRide.vue` | BS-3801 creates it and BS-3807 adds the `request-sent` handler. Directly after **presentTestRideConfirmation** is called in that handler, push **buildTestRideRequestSubmittedEvent**(`selectedStore.locationId`, the model string, storefront). | Handler order, `router.push(returnPath)`, `StoreFinderBTRF.vue` submit path. |
| `tests/unit/composables/useGTM/helpers.spec.ts` | Add **getTestRidePageType** cases. | Existing imports and cases. |
| `components/brompton/molecules/StoreFinderDetails/StoreFinderDetails.spec.ts` | Add the Book a test ride click case in Section 9. | Existing address, website, and phone cases. |
| `components/brompton/molecules/TestRideStickyBar/TestRideStickyBar.spec.ts` | BS-3808 creates it. Add the click, impression, and action cases in Section 9. | Existing cases. |
| `pages/TestRide/TestRide.spec.ts` | BS-3801 creates it. Add the two submission cases in Section 9. | Existing cases. |
| The specs for the article card and the two PDP links | Add one click case each. | Existing cases. |

### Create
| File | Purpose | Follows |
| :--- | :--- | :--- |
| `tests/unit/composables/useGTM/events.spec.ts` | One case per builder, with exact keys. | `tests/unit/composables/useGTM/helpers.spec.ts` |

### Leave these files unchanged
`components/brompton/molecules/StoreFinderBTRF/StoreFinderBTRF.vue`, `composables/useGTM/index.ts`, `composables/useStoreFinder/index.ts`, `nuxt.config.js`, `types/index.ts`.

### Key contracts (interfaces, `ssrRef` keys, env mappings)
- `DataLayerGTM` allows any extra key — `types/index.ts:44-47`
- `dataLayerPush` — `composables/useGTM/index.ts:7-9`
- `buildCtaClickEvent` — `composables/useGTM/events/index.ts:304-309`
- `storefrontConfig.name` — `composables/useStoreFinder/index.ts:10`
- No `ssrRef` key is added. No `NUXT_ENV_*` variable is added.

---

## 5. Technical Blockers & Story Dependencies
| Item | Status | Impact |
| :--- | :--- | :--- |
| BS-3808 sticky bar component | Open (unshipped) | Bar click, impression, and the page type route list wait for the file. |
| BS-3809 minimise and restore | Open (unshipped) | `test_ride_bar_action` waits for the minimise button and tab. |
| BS-3810 article card and article bar gate | Open (unshipped) | `article_card` click and the article impression gate wait. |
| BS-3811#C1 PDP links | Open (unshipped) | `pdp_link` clicks wait. There is no PDP block, so `pdp_block` has no push. |
| BS-3807 Request sent sheet and BS-3805 shop email result | Open (unshipped) | `test_ride_request_submitted` waits for the `request-sent` handler on `pages/TestRide/TestRide.vue`. |
| Merge-alone check | Assumption | If this story merged first, only the shop panel click (`StoreFinderDetails.vue`) and the builders would ship, and the other events would not exist yet. `/implement-ticket` should start after the six `dependsOn` stories merge. |
| Google Tag Manager container mapping | Outside repo | A person maps the four names in the container. This story cannot verify it. |

Cross-story contracts: this story provides none. It consumes the file names and handlers of BS-3801, BS-3807, BS-3808, BS-3809, BS-3810, and BS-3811 (BS-3811#C1 for the two bike-page links). Names for the article card and PDP block files were not fixed when this analysis was written; the implementer takes them from the merged siblings.

---

## 6. Blast Radius & 11 Storefronts
- **Shared callers**: `StoreFinderDetails.vue` is rendered by `pages/StoreFinder/StoreFinder.vue:37` for `/find-a-store` and `/find-a-store/stores/:id`. The added push runs only inside the click handler, so rendering is unchanged. `events/index.ts` and `helpers/index.ts` gain exports and no existing import changes.
- **Locking tests**: `components/brompton/molecules/StoreFinderDetails/StoreFinderDetails.spec.ts` renders address, website, and phone and never clicks the button, so it keeps passing as long as the storefront is read inside the handler. `tests/unit/composables/useGTM/helpers.spec.ts` imports six helpers and stays valid. `StoreFinderBTRF.spec.ts` mocks `dataLayerPush` and does not assert the legacy object, so nothing locks `book_a_test_ride_form`; the protection is leaving that file unedited.
- **11 storefronts**: all markets run the same builders, and `storefront` is the channel's `storefrontConfig.name`, so a report splits by market without a lookup table. The differences are which markets have participating shops (the bar, card, and PDP surfaces hide where BS-3799 finds none, so those markets emit fewer or no click events) and that `models` is the English or translated string the confirmation shows, so a report that groups by model in a non-English market sees local-language names. Global and the 10 country storefronts need no code branch.
- **Impression flag**: a plain `let` in the bar's `setup`, reset when `route.path` changes, set only from `onMounted` or a watcher. It is never in `ssrRef`, so server render cannot mark it sent.
- **Page type helper**: `getTestRidePageType` maps route name `blog-article` to `article`, `product` to `product`, `store-finder` and `store-finder-details` to `store_finder`, catch-all `all` at path `/` to `home`, other `all` pages to `article`, and anything else to `other`. This is an **Assumption** from `nuxt.config.js` route names and the BS-3808 and BS-3810 scope (home and articles). If BS-3808 or BS-3810 ships its own page classifier, the implementer reuses it and drops this helper.
- **Env mapping trap**: no new environment variable.

---

## 7. CMS / Env / Config Dependencies
| Dependency | Owner action | Fallback if missing |
| :--- | :--- | :--- |
| Google Tag Manager container tags and triggers for the four event names | Digital Product Manager or analytics owner | Events still reach `dataLayer`; reports stay empty until mapped. |
| `GOOGLE_TAG_MANAGER_ID` and `NODE_ENV=production` | Already set in deployed environments | Local runs do not load the container (`nuxt.config.js:277-283`). |

---

## 8. Security / PII / GDPR
- **PII touched?** No. The events carry `source`, `page_type`, `action`, `store_id`, `models`, and `storefront`. The shop id is a public shop identifier.
- **GTM / analytics**: no raw or hashed email, phone, or name, and no `dealer_email`. The tests assert the exact key set so an added field fails.
- **Cookies / consent**: the container's consent handling is unchanged; the new events use the same `$gtm.push` path as `cta_click`.
- **Secrets**: none.

---

## 9. Verifier Loop, Locking Tests & QA Smoke Plan

### Red-Green Verifier Loop (`/implement-ticket`)
1. **Baseline Green**: run `StoreFinderDetails.spec.ts`, `StoreFinderBTRF.spec.ts`, and `tests/unit/composables/useGTM/helpers.spec.ts`.
2. **Red**: write `events.spec.ts` first and confirm it fails because the builders do not exist.
3. **Green**: add the builders, the helper, then each call site with its spec.
4. **Regression**: re-run the three locking specs from step 1.

### Unit test cases to add or update

| Spec file | Scenario and exact input | Oracle | Target mutant killed |
| :--- | :--- | :--- | :--- |
| `tests/unit/composables/useGTM/events.spec.ts` | **buildTestRideCtaClickEvent**(`'sticky_bar'`, `'home'`, `'United Kingdom'`) | Equals `{ event: 'test_ride_cta_click', source: 'sticky_bar', page_type: 'home', storefront: 'United Kingdom' }` | A renamed `event` string or a dropped `page_type`. |
| `tests/unit/composables/useGTM/events.spec.ts` | **buildTestRideBarImpressionEvent**(`'article'`, `'France'`) | Equals `{ event: 'test_ride_bar_impression', page_type: 'article', storefront: 'France' }` | A dropped `storefront`. |
| `tests/unit/composables/useGTM/events.spec.ts` | **buildTestRideBarActionEvent**(`'restore'`, `'home'`, `'Japan'`) | Equals `{ event: 'test_ride_bar_action', action: 'restore', page_type: 'home', storefront: 'Japan' }` | `action` hard-coded to `minimise`. |
| `tests/unit/composables/useGTM/events.spec.ts` | **buildTestRideRequestSubmittedEvent**(`'123'`, `'C Line, Electric C Line'`, `'United States'`) | Equals `{ event: 'test_ride_request_submitted', store_id: '123', models: 'C Line, Electric C Line', storefront: 'United States' }`, and `Object.keys` has no `email`, `hashed_em`, `hashed_phone_no`, or `dealer_email` | An added PII key, or `store_id` mapped from `storeExternalId`. |
| `tests/unit/composables/useGTM/helpers.spec.ts` | **getTestRidePageType** with (`'all'`, `'/'`), (`'all'`, `'/guides/x'`), (`'blog-article'`, `'/blog/a'`), (`'product'`, `'/p/1/x/'`), (`'store-finder-details'`, `'/find-a-store/stores/9'`), (`null`, `'/'`) | `home`, `article`, `article`, `product`, `store_finder`, `other` | The `path === '/'` comparison flipped, or a missing `store-finder-details` branch. |
| `components/brompton/molecules/StoreFinderDetails/StoreFinderDetails.spec.ts` | Mock `useGTM` and `useContext` (storefront `Spain`), mount with `locationId` `L1`, click the Book a test ride button | `dataLayerPush` is called twice: first `{ event: 'cta_click', click_name: 'book test ride' }`, then `{ event: 'test_ride_cta_click', source: 'store_finder', page_type: 'store_finder', storefront: 'Spain' }` | Deleting the new push, or replacing the old one. |
| `components/brompton/molecules/TestRideStickyBar/TestRideStickyBar.spec.ts` | Mount in full on route `all` at `/`, click the Test ride a Brompton button | One push with `source: 'sticky_bar'`, `page_type: 'home'` | Wrong source string. |
| `components/brompton/molecules/TestRideStickyBar/TestRideStickyBar.spec.ts` | Mount full, then mount-time watcher runs twice for the same `route.path` | Exactly one `test_ride_bar_impression` | Removing the `impressedPath` guard. |
| `components/brompton/molecules/TestRideStickyBar/TestRideStickyBar.spec.ts` | Mount with `testRideBarMinimised` = `1` | No impression on mount. Clicking the tab pushes `test_ride_bar_action` with `restore`, then one impression. A second minimise and restore pushes no second impression. | Firing the impression on mount while minimised. |
| `components/brompton/molecules/TestRideStickyBar/TestRideStickyBar.spec.ts` | Click the minimise button, then click the tab | `test_ride_bar_action` `minimise`, then `restore`; no `test_ride_cta_click` | Pushing a CTA click from the tab. |
| `components/brompton/molecules/TestRideStickyBar/TestRideStickyBar.spec.ts` | Route changes from `/` to `/blog/a` while the bar stays mounted | A second impression with `page_type: 'article'` | Never resetting the flag. |
| Article card and PDP link specs | Click each button, including the sticky banner link | One `test_ride_cta_click` with `article_card` or `pdp_link` and `page_type` `article` or `product` | Copy-pasted source value. |
| `pages/TestRide/TestRide.spec.ts` | Emit `request-sent` with shop `locationId` `L1` and model string `C Line` | `dataLayerPush` called with `{ event: 'test_ride_request_submitted', store_id: 'L1', models: 'C Line', storefront: <name> }` after the confirmation flag is true | Pushing before the sheet opens, or pushing on `is_valid: false` (no emit then). |
| `pages/TestRide/TestRide.spec.ts` | Component emits nothing (failed send) | `dataLayerPush` is not called with `test_ride_request_submitted` | Pushing outside the `request-sent` handler. |

### QA smoke (human)
- [ ] Build with `NODE_ENV=production`, open `/`, and read `window.dataLayer`. Confirm one `test_ride_bar_impression`, then a bar click shows `source: sticky_bar`.
- [ ] Minimise then restore. Confirm two `test_ride_bar_action` entries and no second impression.
- [ ] Send a valid request from `/find-a-store/test-ride`. Confirm `test_ride_request_submitted` has the shop's `locationId` and no email, phone, or hash.
- [ ] Untouched regression: on a shop page click Book a test ride and confirm `cta_click` is still pushed, and a submitted overlay still pushes `book_a_test_ride_form`.

### Postman (if API/payload changes)
Not applicable: no API or server payload changes.

---

## How to Defend This in Refinement
- **Why this approach**: the story asks for new measurements, not new behaviour. Builders plus one push per call site keep the field names in one file and leave the events the container already reads untouched.
- **Alternatives rejected**: folding fields into `cta_click` or `book_a_test_ride_form` (breaks live triggers); reusing the 15 Oct sample payload (it carries hashed email, hashed phone, and the shop email, which the acceptance criteria exclude); keeping the impression flag in `ssrRef` (server could mark it sent before the visitor sees the bar); retargeting the old overlay (BS-3801 keeps it and it has no confirmation).
- **Invariants protected**: no PII (§2.1), existing events unchanged (§2.2), `locationId` as shop id (§2.3), per-market `storefrontConfig.name` (§2.4), browser-only impression flag (§2.5).
