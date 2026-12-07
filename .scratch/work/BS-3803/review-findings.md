<!--
Written by /senior-review when the verdict holds a 🔴 BLOCKER, and read by /implement-ticket in its Review Fix Pass.
Dashboard contract: the "Review findings" tab renders this file as Markdown. No heading is parsed, so headings may change.
Keep one `### B<n>` section per blocker so /implement-ticket can report each one back by its ID.
-->
# `BS-3803`: Senior Review Findings (`review-findings.md`)

> **Scout output**: `/senior-review` wrote this file and changed no product code. Run `/implement-ticket BS-3803` to fix the blockers below on the existing feature branch, then run `/senior-review BS-3803` again.

- **Reviewed**: 2026-12-03, `brompton-vsf` diff on `feature/BS-3803-test-ride-store-selection` (HEAD `ebb7fef2`) against `origin/dev` @ `7c9c5783`
- **Verdict**: 🔴 BLOCKED (2 blockers, 3 nits)
- **Reviewers**: spec 4 findings (S1, S2, S3, plus the D16 aria-label note), standards 2 findings (R1, R2), 2 dropped after the lines were opened (R1 and R2, see section 3)
- **Gates**: `audit-implementation-blueprint.mjs BS-3803` 0 errors, 0 warnings. `audit-ac-deviations.mjs BS-3803 --stage=DONE` 0 errors. The spec reviewer ran 8 Jest suites (TestRideStoreList, TestRideStoreMap, pages/TestRide, useTestRideLocation, useStoreFinder), 206 tests, all green.

Both blockers come from the same cause: the developer's 3 Dec changes (grill D16 and the place-box handling) went into the code and the tests but not into `agent-tech-spec.md`, `brief.md` or `acDeviations`. Neither is a customer-facing defect on its own. Each needs a person to choose whether the spec moves to the code or the code moves back to the spec.

---

## 1. 🔴 Blockers

### B1: Phone map uses `cooperative` gestures, which the spec rejects and no `acDeviations` row covers (AC6 unmapped on phones)
- **Where**: `components/brompton/molecules/TestRideStoreMap/TestRideStoreMap.vue:20` (`activeGestureHandling` returns `'cooperative'` below 1024px), locked by `TestRideStoreMap.spec.ts:115-120` and `:225`.
- **Found by**: `spec` (S1). AC-trace result: AC6 is unmapped on phones.
- **What breaks**: AC6 says "Drag ... pan and zoom". Below 1024px a one-finger drag now scrolls the page and only a two-finger drag moves the map. `agent-tech-spec.md:65`, `:95`, `:281`, `:284` and "Alternatives rejected" (`:304`) all require `gestureHandling: 'greedy'` and reject `cooperative` for exactly this reason, and `brief.md` AC6 says the same. Grill D16 (`grill-log.md:32`, developer, 3 Dec 2026, audit MS1) changed this on purpose so a swipe that starts on the map scrolls the page, but that decision never reached the spec, the brief, `decisions-fyi.md` or `manifest.json` `acDeviations`. QA testing AC6 on a phone against the spec will fail it.
- **Fix kind**: `decision`. Either (a) keep `cooperative` below 1024px: update the spec rows above and the brief AC6 row, add `acDeviations` V3 (AC6, direction `different`, phones only) with a `decisions-fyi.md` line and `riskAcceptedBy` or a Product reply, and tell QA in the handover; or (b) revert to `greedy` everywhere and drop the two D16 tests.
- **Spec reference**: `agent-tech-spec.md` §3 Chosen approach (`:65`), §4 TestRideStoreMap row (`:95`), §9 rows `:281` and `:284`, Alternatives rejected (`:304`).
- **Test that must catch it**: whichever way is chosen, the spec's §9 row and `TestRideStoreMap.spec.ts` must assert the same `gestureHandling` value below 1024px, and flipping `'cooperative'`/`'greedy'` in `activeGestureHandling` must fail it (it does today for `cooperative`).

### B2: The postcode box staying open on a failed store request is a mutation survivor the spec does not require
- **Where**: `pages/TestRide/TestRide.vue:385` (`&& message.value !== 'requestFailed'`).
- **Found by**: `spec` (S2).
- **What breaks**: nothing a customer would notice today; keeping the box open after "Something went wrong." is reasonable. But spec §4 Behaviour 3 (`agent-tech-spec.md:129`) names only not-found as the case that keeps the box open, and no test covers the `requestFailed` clause: `TestRide.spec.ts:199-204` checks only the message text, and `:390` and `:405` cover success and not-found. Deleting the clause would close the box on a failed request and every test would stay green, so the behaviour is unlocked.
- **Fix kind**: `decision`. Either (a) keep it: add "a failed request also keeps the box open" to Behaviour 3 and a §9 row, then add a test that sets `message` to `'requestFailed'` after Search and asserts the input is still visible; or (b) drop the clause so the code matches the spec as written.
- **Spec reference**: `agent-tech-spec.md` §4 Behaviour 3 (`:129`) and Behaviour 4 (`:130`). Not covered as written.
- **Test that must catch it** (option a): Search with the composable mock returning `message = 'requestFailed'`; expect the place input to stay visible and `placeText` unchanged. The test must fail when `&& message.value !== 'requestFailed'` is removed from `TestRide.vue:385`.

---

## 2. 🟡 Nits / Smells

- **N1 (spec wording, S3)**: `agent-tech-spec.md:75` lists the Loader options as `id`, `apiKey` and `version`, "the same options as `StoreFinder.vue:163-168`". The code also passes `language`, which `StoreFinder.vue:163-168` does too. The code is right; add `language` to the spec row.
- **N2 (spec wording, grill D16 MT1)**: `pages/TestRide/TestRide.vue` gives the postcode input `aria-label="Postcode"` (existing key). It is an accessibility fix the developer decided in D16, but no spec row asks for it. Record it in §4 Behaviour 3 and §9 so the next review does not flag it as unrequested.
- **N3 (spec drift)**: `brief.md` AC6 row still recommends `greedy` everywhere. It moves with whatever B1 decides.

---

## 3. 🟢 Verified Safe

- **Shared callers**: `useStoreFinder`, `helpers/index.ts`, `StoreFinderMap`, `StoreFinderResults`, `StoreFinderForm` and `StoreFinderDetails` are untouched. `useTestRideLocation` writes no `sf_*` ssrRef. No file on the spec's "leave unchanged" list is modified.
- **Contracts**: BS-3799#C1 and #C2 (failure checked on `error.value.findNearestStores` before `getParticipatingTestRideStores`), BS-3800#C2 (no Junction line), BS-3801#C1/#C2, BS-3812#C1 (`$t` keys), BS-3901#C1, and this ticket's C1, C3 and C4 (`compareStoresByDistanceThenName`, missing name last) all match.
- **SSR**: `navigator`, `window` and `google` are used only in `onMounted`/`onBeforeMount` paths; the `typeof google === 'undefined'` guard covers ad blockers.
- **Race handling**: the `latestRequest` counter drops stale answers; a failed request keeps the previous shops.
- **Env vars**: no new `process.env` key; `NUXT_ENV_STORE_FINDER_API_KEY` and `NUXT_ENV_STORE_FINDER_MAP_ID` are already in use.
- **PII and logging**: no `dataLayer` push, no dealer email, no `useLogger`.
- **Storefronts**: `storeFinderDefaultLocations` has a `StorefrontName.GLOBAL` entry (`composables/useStoreFinder/assets/index.ts:53`), so the reviewer's question about `defaultLocation.country.iso2` throwing on Global is answered: it does not.
- **Dropped R1 (English-only keys)**: the three no-store keys exist only in `lang/en.js:513-519`. This is what the spec asks for (`agent-tech-spec.md:78` and `:196`, "English on every storefront until the sheet gets rows") and is part of deviation V2.
- **Dropped R2 (hardcoded 300 miles)**: `radius: 300, measure: 'mi'` and the sentence are the literal BS-3799 S5 acceptance criterion, word for word, covered by V2.
- **AC trace**: AC1, AC2, AC4, AC5 and AC7 map to spec rows the diff satisfies; AC3 maps to V1; S5 maps to V2; AC6 is mapped on desktop and unmapped on phones (B1).

---

## 4. Fix Pass Log

<!-- /implement-ticket appends one line per blocker: `B1: fixed (test <name> red→green, mutant killed)` or `B1: waiting on decision (<question>)`. -->
- B1: fixed by decision (a), 2026-12-04. Developer kept `cooperative` below 1024px. No code change. Spec §3, §4 and §9, Alternatives rejected, brief AC6, the Jira Technical Analysis and the blueprint now say greedy from 1024px and cooperative below. Deviation V3 was added to `manifest.json` and `decisions-fyi.md`. Mutant `'cooperative'`→`'greedy'` in `activeGestureHandling` was killed (`TestRideStoreMap.spec.ts`, 2 failures). The developer accepted the risk on V3 in chat on 4 Dec 2026.
- B2: fixed by decision (a), 2026-12-04. Spec §4 Behaviour 3 and §9 now say a failed request keeps the box open. New test `TestRide.spec.ts` "keeps the box open with the typed text when the store request fails (review B2)" passes. Removing `&& message.value !== 'requestFailed'` fails it (mutant killed). It is a characterization test, because the behaviour was already built. On branch `feature/BS-3803-card-address-postcode`, since PR #1838 is merged.
- N1 and N2 were written into the spec (Loader `language`, the postcode `aria-label`). N3 moved with B1.
