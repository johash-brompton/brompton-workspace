# BS-3813 — Phase 1 Technical Analysis: Builders First (`jira-tech-analysis-phase1-builders.md`)

> **Status**: Working variant. It does not replace `jira-tech-analysis.md`, which stays the approved full-scope version and is untouched.
> **Source of scope**: the full block in `jira-tech-analysis.md`, narrowed to what can be built and tested today.
> **Basis**: `brief.md` and the existing analysis, read in this chat. Codebase Reality below comes from the brief (`brompton-vsf` `dev` @ `0a068e28`). It was not re-read at `origin/dev` in this session, so re-check the cited lines before `/implement-ticket` (Repo Freshness Gate).

## Developer Note: Why Phase 1 Can Start Now

BS-3813 as a whole waits on BS-3805, BS-3807, BS-3808, BS-3809, BS-3810 and BS-3811. Those stories create the bar, the article card, the bike-page block and link, and the confirmation handler. This story pushes events from inside them.

The event builders and the page-type helper are different. They are pure functions: they take inputs, return a plain object, and touch no page, `window`, or `dataLayer`. They need no sibling story, so they can be written and unit-tested now. The shop-panel push also works today, because `StoreFinderDetails.vue` already exists.

**Phase 1 (can start now)**: the four builders, the page-type helper, the shop-panel second push, and their specs.
**Phase 2 (waits on siblings)**: the one-line pushes in the bar, article card, PDP link, PDP block and request page, plus the bar impression guard. Use the full `jira-tech-analysis.md` for this.

**Rules for Phase 1**
- Add the builders below `buildCtaClickEvent` in `composables/useGTM/events/index.ts`. Do not edit `buildCtaClickEvent` or any other existing builder.
- No `email`, `phone`, `name`, hashed or raw, in any new event. Do not copy the `book_a_test_ride_form` pattern.
- Keep the Phase 1 branch free of any sibling-story file names, so it merges cleanly in any order.
- Product-repo edits are Ship Mode only. Start with `/implement-ticket BS-3813` and name Phase 1 as the scope.

## Copy-Ready Block for Jira `Technical Analysis` Field (Phase 1)

````markdown
### composables\useGTM\events\index.ts
- Currently the file ends with **buildCtaClickEvent** in lines 304 to 309, so the builders can be added below it
  - **buildTestRideCtaClickEvent** (source, pageType, storefront) returning `event: 'test_ride_cta_click'` with `source`, `page_type`, and `storefront`
  - **buildTestRideBarImpressionEvent** (pageType, storefront) returning `event: 'test_ride_bar_impression'` with `page_type` and `storefront`
  - **buildTestRideBarActionEvent** (action, pageType, storefront) returning `event: 'test_ride_bar_action'`, `action`, `page_type`, and `storefront`
    - `action` is `minimise` or `restore`
  - **buildTestRideRequestSubmittedEvent** (storeId, models, storefront) returning `event: 'test_ride_request_submitted'` with `store_id`, `models`, and `storefront`
- The `source` values should be limited to `sticky_bar`, `article_card`, `pdp_link`, `pdp_block`, and `store_finder`
- The `page_type` values should be limited to `home`, `article`, `product`, `store_finder`, and `other`
- **buildCtaClickEvent** and every other existing builder will have to be maintained as-is

### composables\useGTM\helpers\index.ts
- **getTestRidePageType** (routeName, path) can be added as a new export after the last current export in the file, returning `article` for *blog-article*, `product` for *product*, `store_finder` for *store-finder* and *store-finder-details*, `home` for the catch-all *all* at `/`, `article` for every other *all* path, and `other` otherwise
  - **Assumption**: the bar and the article card only appear on home and articles, so a catch-all page that is not `/` is an article. If BS-3808 or BS-3810 ships its own page classifier, that one should be reused and this export dropped
- **buildBreadcrumbsByCategoryURL** and the other current exports will have to be maintained as-is

### components\brompton\molecules\StoreFinderDetails\StoreFinderDetails.vue
- Currently **bookTestRideClickHandler** (defined at line 142) pushes only `cta_click` in line 145, so a second **dataLayerPush** of **buildTestRideCtaClickEvent** with `store_finder`, `store_finder`, and the storefront name can be added directly after it
  - The storefront name is *useContext* `$bigcommerce.config.storefrontConfig.name`. Call `useContext()` in setup and read the name inside the handler, because the existing spec mounts without that context and has no click test today
- The other click handlers and the Book a test ride form flow will have to be maintained as-is

### tests\unit\composables\useGTM\events.spec.ts
- This new spec should follow `helpers.spec.ts` in the same folder
- A test can be added that checks each of the four builders returns exactly the keys above for one set of inputs
- A test can be added that checks the submission event has no key named `email`, `hashed_em`, `hashed_phone_no`, or `dealer_email`, and that `store_id` equals the `locationId` passed in

### tests\unit\composables\useGTM\helpers.spec.ts
- A test can be added that checks **getTestRidePageType** returns `home`, `article`, `article`, `product`, `store_finder`, and `other` for (*all*, `/`), (*all*, `/guides/x`), (*blog-article*, `/blog/a`), (*product*, `/p/1/x/`), (*store-finder-details*, `/find-a-store/stores/9`), and (`null`, `/`)

### components\brompton\molecules\StoreFinderDetails\StoreFinderDetails.spec.ts
- A test can be added that checks a click on Book a test ride calls **dataLayerPush** twice, first with `cta_click` and `book test ride`, then with `test_ride_cta_click`, `store_finder`, `store_finder`, and `Spain`

### Deferred to Phase 2 (not in this change)
- The pushes and specs for the sticky bar, article card, PDP link, PDP block, and `pages\TestRide\TestRide.vue`, which land once BS-3805, BS-3807, BS-3808, BS-3809, BS-3810, and BS-3811 are merged
````

## Phase 1 Sizing (Do Not Paste into Jira)

> Brompton rule: **`1.0 SP` ≈ 4 hours** of tracked coding, unit tests, story testing, and PR creation.

| Item | Value (SP) | Note |
| :--- | :--- | :--- |
| Phase 1 estimate | `1.0` | Four pure builders, one helper, one extra push, three spec files. Matches the 1.0 SP the Jira field shows (Asitha Navaratne, 15 Oct 2026). |
| Phase 2 remainder | `1.0` | Six call sites in sibling files, the browser-only impression guard, and the manual `NODE_ENV=production` check. |
| Full story | `2.0` (`M`) | Unchanged from `jira-tech-analysis.md` and `manifest.json`. |

This split is a delivery plan only. It does not change the story total in `manifest.json`.

## Phase 1 Verification Gates

1. Run the existing `useGTM` and `StoreFinderDetails` specs first to get a green baseline.
2. Write each new test, run ReadLints on the spec, and confirm it fails (Red) before implementing.
3. Implement until green, then flip each changed line once to confirm a test catches it.
4. The Google Tag Manager container mapping is not in the repository and is not proven by Jest. Phase 2 owns the manual production-mode check.

## Findings Record (5 Nov 2026) — Read This Before `/implement-ticket`

**What happened.** The first draft of this note was written from `brief.md` and `jira-tech-analysis.md` only, with no code read. After BS-3799 shipped with a placement mistake, the developer asked whether the plan matched current repo patterns. A read-only check of `brompton-vsf` `origin/dev` @ `524ef2c5` (local checkout was on `feature/BS-3799-participating-test-ride-stores` @ `0d0c3677`) gave the results below. A plan drawn from tickets alone should not be trusted before this kind of check.

**Verified against `origin/dev` @ `524ef2c5`**

| Claim | Result |
| :--- | :--- |
| `buildCtaClickEvent` at `composables/useGTM/events/index.ts:304` | Confirmed. File has 339 lines. |
| Click handler in `StoreFinderDetails.vue` | Defined at line 142; its `cta_click` push is at line 145. The original "line 145" was right. An earlier correction in this chat to "142" mixed up the definition with the push and was itself wrong. |
| Route names used by `getTestRidePageType` | Confirmed in `nuxt.config.js:157-245`: `product` (`/p/:id/:slug/`), `blog-article` (`/blog/:article`), `all` (`/*`, `pages/_.vue`, no `pages/index.vue` exists), `store-finder`, `store-finder-details`. |
| `book_a_test_ride_form` push in `StoreFinderBTRF.vue` | Confirmed at lines 242 to 253, with hashed email, hashed phone, and shop email. |
| `helpers/index.ts` has no page-type helper | Confirmed. New export fits the placement rule. |
| `tests/unit/composables/useGTM/helpers.spec.ts` exists, no `events.spec.ts` anywhere | Confirmed, so `events.spec.ts` is the only new file. |
| `useGTM` and `StoreFinderDetails` unchanged since `0a068e28` | Confirmed. |

**Item 2: storefront name in `StoreFinderDetails.vue`.** The component imports `useGTM` from `~/composables` and does not use `useContext` today. The repo pattern for the market name is `const { $bigcommerce: { config: { storefrontConfig }}} = useContext();` from `@nuxtjs/composition-api`, used in `StoreFinderForm.vue:108`, `StoreFinderMap.vue:30`, and `CountrySelector.vue:69`. Follow that pattern. Call `useContext()` in setup and read `storefrontConfig.name` inside the handler. The existing spec has no click test, so a handler-time read does not break it.

**Item 3: spec mocking.** `StoreFinderDetails.spec.ts` does not mock `useGTM` or `useContext`, and it contains no click tests. The new two-push test needs both mocks. The closest repo pattern is `StoreFinderForm.spec.ts`: `jest.mock('@nuxtjs/composition-api', ...)` returning `useContext` with `$bigcommerce.config.storefrontConfig.name`, and `jest.mock('~/composables', ...)` returning a `useGTM` with a `dataLayerPush` mock. `ProductJobRadPlacement.spec.ts` shows the shared-`dataLayerPush` variant with `mockClear()` in `beforeEach`. Mocking `~/composables` affects the whole spec file, so re-run the 17 existing tests after adding it. `buildCtaClickEvent` is imported from `~/composables/useGTM/events` and stays real.

**Rules for the implementing agent**
1. Cut the Phase 1 branch from `origin/dev`, not from the BS-3799 branch.
2. Put new pure helpers in `helpers/index.ts` and new builders in `events/index.ts`. Do not add loose files at a composable's folder root (the BS-3799 mistake).
3. Re-read lines 142 and 304 to 309 at the SHA you record before editing, and record that SHA in the handover.
4. Not checked: how the event-builder specs in other composables are laid out, because no events spec exists to copy. Use `helpers.spec.ts` in the same folder as the layout sibling.

## Open Points (Fail Loud)

- **Not verified this session**: line numbers 145 and 304 to 309 come from the brief. Re-read them at `origin/dev` before editing.
- **Branch naming**: the `StoreFinderDetails` edit touches a component shared by two routes. Keep the new push beside `cta_click` and leave the old event as-is.
- **Jira Dev Total SPs** still shows 1.0 against the 2.0 estimate. Updating Jira is manual, because Jira is read-only for agents.
