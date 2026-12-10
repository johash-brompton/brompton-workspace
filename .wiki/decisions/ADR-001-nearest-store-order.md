---
category: decision
repos:
  - brompton-vsf
verifiedCommit:
  - brompton-vsf@9d3af1fe
verifiedOn: 2026-12-10
status: current
tickets:
  - "[[BS-3798]]"
  - "[[BS-3799]]"
  - "[[BS-3800]]"
  - "[[BS-3803]]"
systems:
  - "[[Randem Retail]]"
aliases:
  - ADR-001
---
# ADR-001 — Nearest shop first on Find a Store and the test ride form

- **Status**: Accepted by Product (Dave, 22 Oct 2026). Confirmed again in Jira on 4 Nov 2026 (David Tidy on BS-3798: "The Junction pinning has been requested to be removed"). Absent from `brompton-vsf` `origin/dev` @ `724f0182` (full `724f01820f0c21bedb9158ce753da36927e2abad`). The sort, label, and test lines cited below are unchanged between `0a068e28` and `724f0182`.
- **Implementation status (`2026-11-11` lint)**: `brompton-vsf` `origin/dev` @ `5c262cf7` (PR #1821, “Removed junction pinning”) delivers part of decisions 1 to 3. Every filter sorts by numeric `distance` (`composables/useStoreFinder/helpers/index.ts:87`). The Junction-first branch, the Junction-only sort, `storeJunctionPriorityRadius`, `DEFAULT_JUNCTION_PRIORITY_RADIUS`, and the `junctionPriorityRadius` parameter are deleted, together with the deploy and Dockerfile build arguments. Not in that commit: the `storeName` tie-break with `localeCompare` (decision 1), the `Brompton Junction Store` row label (decision 4), and the request-form sort (decision 5). `helpers.spec.ts:216-227` now locks distance order, and the two radius tests in `useStoreFinder.spec.ts` are gone. BS-3800 is still `READY_TO_IMPLEMENT` with no `shippedTo`. The Context section below describes `0a068e28`.
- **Implementation status (`2026-12-03` sync)**: `origin/dev` @ `d685695f` still sorts by distance alone. A live read of Randem's London nearby response on 3 Dec 2026 found six pairs of shops at exactly the same distance (in metres to two decimals), and four were out of A to Z order, so Randem's order does not deliver decision 1's tie-break. The row label (decision 4) was withdrawn by Product on 19 Nov 2026 and is not built. The developer decided on 3 Dec 2026 that BS-3803 builds `compareStoresByDistanceThenName` in `composables/useStoreFinder/helpers/nearestStoreOrder.ts` (`BS-3803#C4`), and a BS-3800 follow-up wires it into `getFilteredStores`.
- **Implementation status (`2026-12-04` stow, BS-3803)**: decision 1 is built for the test ride request form. `brompton-vsf` `origin/dev` @ `243cf204` (PR #1838, `519fcb49`) adds `compareStoresByDistanceThenName` in `composables/useStoreFinder/helpers/nearestStoreOrder.ts` (whole file): numeric `distance`, then `storeName` with `localeCompare` in the given locale, a missing name last. `useTestRideLocation` sorts a copy of the participating list with it in `i18n.locale` (`composables/useTestRideLocation/index.ts:57-59`). Find a Store (`getFilteredStores`) still sorts by distance alone until BS-3800's follow-up wires the same compare in.
- **Implementation status (`2026-12-10` re-read)**: `brompton-vsf` `origin/dev` @ `9d3af1fe` (full `9d3af1fe98d315e59bf79e08601e1139adcc557f`). Built: decision 2 (no Junction-first branch or Junction-only sort; `getFilteredStores` has one `.sort` at `composables/useStoreFinder/helpers/index.ts:91`), decision 3 (the metafield read, `DEFAULT_JUNCTION_PRIORITY_RADIUS`, and the `junctionPriorityRadius` parameter are all gone from `getFilteredStores`, `helpers/index.ts:61-98`), and decision 5 for the request page (`useTestRideLocation` sorts the participating shops with the compare and pre-selects the first listed one, `selectedStoreId.value = visible[0]?.locationId ?? null`, `composables/useTestRideLocation/index.ts:81-89`). `compareStoresByDistanceThenName` is at `composables/useStoreFinder/helpers/nearestStoreOrder.ts:7-20` and is locked by `tests/unit/composables/useStoreFinder/nearestStoreOrder.spec.ts:12-52`. Not built: decision 1 for Find a Store, because the only production caller `useStoreFinder` still passes the filtered list through `getFilteredStores` without the compare or a locale (`composables/useStoreFinder/index.ts:45`). Decision 4 was withdrawn by Product on 19 Nov 2026 and no label is shown. `helpers.spec.ts:237-249` still locks the distance-only order of All Stores. Shared-caller trap: `getFilteredStores` is not used by the test ride page, so wiring the compare into it changes Find a Store only, but `compareStoresByDistanceThenName` is shared and its default locale and nameless-shop rule are locked by the spec above.
- **Ticket**: [BS-3800](https://brompton.atlassian.net/browse/BS-3800)
- **Parent**: [BS-3798](https://brompton.atlassian.net/browse/BS-3798)
- **Build order (superseded 2026-12-03)**: BS-3803 now builds the compare first, and BS-3800's follow-up depends on it. Earlier text: The Find a Store half (sort, label, tests) needs neither BS-3799 nor BS-3803. Only the request-form wiring needs BS-3799 (which shops participate) and BS-3803 (where the form gets a place, and the Closest store section). BS-3799's helper `getParticipatingTestRideStores` exists only on the local branch `feature/BS-3799-participating-test-ride-stores` @ `0d0c3677` (now merged at `composables/useStoreFinder/helpers/index.ts:105-108` @ `9d3af1fe`) and only filters; it does not sort.

## Context

On `0a068e28`, Find a Store reorders the All Stores filter inside `getFilteredStores`. A Junction shop whose numeric `distance` is less than or equal to `junctionPriorityRadius` goes in a first group. The other shops follow. Inside each group the order is `distance` (`composables/useStoreFinder/helpers/index.ts:90-103`). The Junction-only filter sorts by `distance` alone (`helpers/index.ts:105-107`). The other filters keep the order Randem returned. No comparator reads `storeName`.

When the channel metafield `storeJunctionPriorityRadius` is missing or is not a finite number greater than 0, the radius is `Number(process.env.DEFAULT_JUNCTION_PRIORITY_RADIUS) || 40233` (`helpers/index.ts:57`, `composables/useStoreFinder/index.ts:15-18`). Deploy sets `NUXT_ENV_DEFAULT_JUNCTION_PRIORITY_RADIUS`. `nuxt.config.js` has no `env` block that copies that name onto `DEFAULT_JUNCTION_PRIORITY_RADIUS`, so a missing metafield uses `40233`. The nearby search asks for a 300-mile circle, and `40233` is larger than every shop in that circle, so every Junction shop in the response is in the first group.

A story note saved on 9 Oct 2026 said this work should leave current Find a Store behaviour as it is. Acceptance criteria saved six seconds later said Find a Store lists the nearest shop first. Dave confirmed on 22 Oct 2026 that the closest shop comes first, because a Junction shop can be far from the customer. When two shops share the same numeric distance, their names sort A to Z. That confirmation replaces the story note.

The result row shows `storeName`, Randem's `distanceText`, and street plus city (`components/brompton/molecules/StoreFinderResults/StoreFinderResults.vue:11-16`). The words `Brompton Junction Store` are already the map pin alt (`composables/useStoreFinder/assets/index.ts:186`).

The request form is not a route on this commit. `/find-a-store/test-ride` hits the CMS catch-all. BS-3803 builds the location search and the store cards. BS-3799 decides which shops are participating. The live booking path is still the `StoreFinderBTRF` overlay on a shop the customer has already opened.

## Decision

1. Every Find a Store filter sorts by numeric `distance`, then by `locationInformation.storeName`, using `localeCompare` and the active storefront locale. The compare defaults to `en-GB` when no locale is passed.

   > [!contradicted] On `brompton-vsf` `origin/dev` @ `9d3af1fe` Find a Store sorts by `distance` alone (`composables/useStoreFinder/helpers/index.ts:91`), with no `storeName` tie-break and no locale passed from `useStoreFinder` (`composables/useStoreFinder/index.ts:45`). Only the test ride request page applies the compare (`composables/useTestRideLocation/index.ts:81-82`). The decision itself stands; the Find a Store half is open (2026-12-10)
2. The All Stores Junction-first branch and the separate Junction-filter distance sort both go. One compare runs after the existing membership filters.
3. `storeJunctionPriorityRadius` and `DEFAULT_JUNCTION_PRIORITY_RADIUS` may stay in the tree. They must not change `sf_results` order. `junctionPriorityRadius` may stay on the `getFilteredStores` signature and is not read for ordering.
4. A Junction shop's Find a Store result row, in list view and in grid view, shows `Brompton Junction Store`. The request-form card uses the same phrase. The phrase comes from `Level__c` through `getStoreAccreditationLevel`, using the existing pin alt. The shop details heading and the map popup stay name and address.

   > [!contradicted] Product withdrew the result-row and request-card Junction label on 19 Nov 2026 (see the `2026-12-03` status above). `StoreFinderResults.vue:4-16` and `TestRideStoreList.vue` show no label on `brompton-vsf` `origin/dev` @ `9d3af1fe`; only the pin alt `Brompton Junction Store` exists (`composables/useStoreFinder/assets/index.ts:184-187`) (2026-12-10)
5. The request form sorts the participating list with the same compare and pre-selects the first shop. An empty participating list selects nothing. The form does not call `getFilteredStores`.
6. Shop lists stay Randem `GET /distance/nearby` with `radius: 300` and `measure: 'mi'`. Customer-facing type stays `Level__c`. The finder keeps ignoring numeric `storeType` (`composables/useRandem/types/index.ts:51`) and `priority` (`types/index.ts:65`). The list, the grid, and the map keep sharing `ssrRef` key `sf_results`. Map pins stay on latitude and longitude. This story adds no customer email, phone, or name to analytics.

## Consequences

- Implementing this story updated `tests/unit/composables/useStoreFinder/helpers.spec.ts` (All Stores distance order now at `:237-249` @ `9d3af1fe`) and removed the two Junction-radius tests from `tests/unit/composables/useStoreFinder/useStoreFinder.spec.ts` (PR #1821, `5c262cf7`). On `0a068e28` those tests locked the pin at `helpers.spec.ts:216-227` and `useStoreFinder.spec.ts:222-255` and `:257-289`.
- `getJunctionStoreLabel` is withdrawn. BS-3803 put `compareStoresByDistanceThenName` in `composables/useStoreFinder/helpers/nearestStoreOrder.ts:7-20`, with its spec at `tests/unit/composables/useStoreFinder/nearestStoreOrder.spec.ts`. Both are on `origin/dev` @ `9d3af1fe`; neither was on `0a068e28`.
- `useStoreFinder` passes the storefront `i18n.locale` into `getFilteredStores`. Japan uses that locale for the name tie-break. Not yet done on `9d3af1fe`: `getFilteredStores` takes no locale parameter (`helpers/index.ts:61-65`).
- BS-3803 calls the exported compare in the Closest store section (`useTestRideLocation/index.ts:81-82`). BS-3799 supplies the participating shops (`getParticipatingTestRideStores`, `helpers/index.ts:105-108`). This story does not reimplement either of those.
- Invariant 6 (the `NUXT_ENV_*` name versus `process.env.DEFAULT_JUNCTION_PRIORITY_RADIUS`) was true on `0a068e28`. It no longer applies from `5c262cf7` onward, including `9d3af1fe`, which has no such constant. After implementation the unread fallback no longer changes what the customer sees. A later caller that starts reading the constant would hit the same mapping gap.

## Evidence

- Product answer: Dave, 22 Oct 2026, in `.scratch/work/BS-3800/manifest.json` under `poDecision` (`findAStoreOrder`: `nearest-first-then-alphabetical`).
- Code: `brompton-vsf` @ `0a068e28` for the paths in Context (historical, describes the pre-#1821 pin); current state in the `2026-12-10` status above @ `9d3af1fe`.
- Implementation contract: `.scratch/work/BS-3800/agent-tech-spec.md`.
