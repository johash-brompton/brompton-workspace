<!--
Dashboard parser contract: do not rename or renumber these headings or reorder these fences:
- `## 1.` (the branch and commit heading), followed by its three-backtick `text` fence
- `## 2.` (the pull request description heading), whose four-backtick `markdown` fence is the first in the file
- `## 3.` (the Jira QA handover heading), whose four-backtick `markdown` fence is the second in the file
- The dashboard finds these headings by their title text, so keep the three titles below byte-exact; this comment paraphrases them on purpose
-->
# `BS-3803`: Pull Request & QA Handover (`pr-and-qa-handover.md`)

> **Human-Controlled Git Rule**: Agents never run `git commit`, `git push`, or `gh pr create`. Use the copy-ready blocks below when you create your PR and hand the ticket over to QA.

---

## 1. Suggested Branch & Commit Message

```text
Branch: feature/BS-3803-card-address-postcode (cut from origin/dev @ 243cf204, upstream unset)
Commit: fix(BS-3803): show the postcode on test ride store cards, as the request summary does
(Not committed. PR #1838 is already merged to dev as 519fcb49, so this is a follow-up PR into dev.)
```

---

## 2. Copy-Ready Pull Request Description

````markdown
## Summary (BS-3803, QA defect follow-up)
- **Jira Ticket**: [https://brompton.atlassian.net/browse/BS-3803](https://brompton.atlassian.net/browse/BS-3803)
- **Parent Epic**: [https://brompton.atlassian.net/browse/BS-3798](https://brompton.atlassian.net/browse/BS-3798)
- **Follows**: #1838 (BS-3803) and #1839 (BS-3805)
- **What Changed**:
  - QA found that a store card showed a shorter address than the request summary below it. The card printed street and city. The summary added the postcode.
  - A new helper, `getStoreAddressWithPostcode`, in `composables/useStoreFinder/helpers/index.ts` returns street, city and postcode. It leaves out any part Randem does not send, so there is never a trailing space.
  - `TestRideStoreList` and BS-3805's `TestRideSummary` both call the new helper, so the two cannot drift apart again. The summary's text is the same as before, character for character.
  - `getStoreAddress` is unchanged, so Find a Store's list and map popup still show street and city.
  - Adds a test for something the code already did: after a failed store request, the postcode box stays open and keeps the typed text. Senior review B2 found that no test locked it.
- **AC deviations**: V1, V2 and V3, none confirmed by Product yet. See the QA comment below.

## System Invariants & Shared Callers Verified
- [x] Untouched callers (`/find-a-store`, `StoreFinderDetails.vue`, etc.) verified unbroken: `getStoreAddress` has no diff, and `StoreFinderResults.spec.ts`, `StoreFinderMap.spec.ts` and the existing `getStoreAddress` cases pass unedited. `TestRideSummary.spec.ts` ("112 Kingsway, London WC2B 6NS") passes unedited.
- [x] Multi-market behavior checked across all 11 storefronts (`storefronts.config.ts`): the postcode is Randem's `zipCode`, the same field the summary already printed, so every market shows what it already showed in the summary. No copy or `lang/*.js` change.
- [x] Zero raw or hashed customer PII added to GTM `dataLayer`: no event, log or tracking change.

## Merge Danger
- **Door**: Two-way. A revert alone undoes it: one new helper, two call sites and tests, with no CMS, config, env or data change.
- **Blast radius**: `/find-a-store/test-ride` store cards and the request summary, on all 11 storefronts, behind `NUXT_ENV_STORE_FINDER_ENABLED`. Find a Store is untouched.

## Verifier Loop Results (Unit Tests & Linters)
- [x] Baseline locking tests passed: `helpers.spec.ts`, `StoreFinderResults.spec.ts`, `StoreFinderMap.spec.ts`, `TestRideSummary.spec.ts`, `TestRideStoreList.spec.ts`, `TestRideStoreMap.spec.ts`, `TestRide.spec.ts`: 7 suites / 186 tests before the change.
- [x] New unit tests added & passing: four `getStoreAddressWithPostcode` cases, one card address case, one failed-request postcode box case. 7 suites / 192 tests green. Each changed line was flipped once and a test failed every time (7 of 7 mutants killed).
- [x] Linter & TypeScript checks passed: `yarn lint` clean, `tsc --noEmit` shows nothing in the changed files.
- [x] Local browser smoke (Step 5b): PASS for the card and summary address at `http://localhost:3000/find-a-store/test-ride`, locale key `GB`. The failed-request box and phone gestures were not checked in the browser; unit tests cover them.
````

---

## 3. Copy-Ready Jira `@QA` Handover Comment

````markdown
### Ready for QA: BS-3803 (card address defect fixed)

**Where this build differs from the acceptance criteria (please test against this):**
- V1: AC3 says "an error message from the VSF config is shown". Built: the not-found line ("We couldn't find that location. Please try another") is a language-file key with the v1.9 translation sheet row 25 values, because the sheet marks that row "Language file/hardcode". NOT CONFIRMED BY PRODUCT.
- V2: BS-3799 scenario "No participating stores within 300 miles" says the message is "No stores offer test rides within 300 miles of your entered location, please try an alternative location or contact your local Brompton dealer for assistance". Built: that sentence word for word, with no links. Added from prototype v1.8: a "No test ride stores nearby" card replaces the cards, and the map is grey and locked from 1024px and hidden below. Both are English on every storefront. NOT CONFIRMED BY PRODUCT.
- V3: AC6 says dragging pans the map. Built: on a computer (1024px and wider) it does. On a phone, one finger on the map scrolls the page and two fingers move the map, with Google's "use two fingers" hint. Pinch, double-tap and the + and - buttons still work. NOT CONFIRMED BY PRODUCT.

**What was built:**
- Each store card now shows street, city and postcode, the same text as the store in the request summary. Before this fix the card left out the postcode (your comment of 4 Dec).
- When a shop has no postcode in Randem, the card and the summary both show street and city.
- Find a Store's list and map popup still show street and city only.
- After a failed store search the postcode box stays open with what you typed, so you can try again. This was already the behaviour and is now covered by a test.

**Environment / Config / Bloomreach Dependencies:**
- No new environment variable, Bloomreach field or CMS change. The route needs `NUXT_ENV_STORE_FINDER_ENABLED=true`.

**Local browser smoke (dev machine):**
- PASS. URL `http://localhost:3000/find-a-store/test-ride`. Locale key `GB`. After searching London, the cards read "69, Long Acre, London WC2E 9JS" (Brompton Junction Covent Garden) and "4, Air Street, Brighton BN1 3FB" (Evans Cycles Brighton). The request summary showed the same text for each one when it was selected.
- SKIPPED. The failed-request postcode box (the local store service could not be made to fail) and phone map gestures (the dev browser has no touch). Please cover these.

**How to Test (Step-by-Step Smoke Check):**
1. **Happy Path**: On the UK host open `/find-a-store/test-ride`. Each card shows street, city and postcode. Select a card: the request summary shows exactly the same address. Select another card and check again.
2. **Edge Case / Tie-Break / Empty State**: Block `/distance/nearby` in DevTools, open the postcode box, type a postcode and press Search: "Something went wrong." shows, the box stays open with your text, and the previous cards stay. On a phone, swipe up on the map with one finger: the page scrolls. Use two fingers: the map moves (V3).
3. **Regression Check (Untouched Flows)**: On `/find-a-store` the list and the map popup still show street and city, with no postcode. Book a Test Ride on a shop page still opens the overlay.
4. **Multi-Market / Cloudflare Note**: On the US host, check that a New York card and the summary show the same address with the ZIP code.
````

---

### Notes for the developer (not for paste)

- **Why a new branch**: PR #1838 was squash-merged to `dev` as `519fcb49`, and `TestRideSummary.vue` (BS-3805, #1839) exists only on `dev`. `feature/BS-3803-card-address-postcode` was cut from `origin/dev` @ `243cf204` and its upstream was unset, so `git push -u origin feature/BS-3803-card-address-postcode` is the push. The old `feature/BS-3803-test-ride-store-selection` branch is untouched.
- **Files changed**: `composables/useStoreFinder/helpers/index.ts`, `components/brompton/molecules/TestRideStoreList/TestRideStoreList.vue`, `components/brompton/molecules/TestRideSummary/TestRideSummary.vue` (BS-3805's file, grill D17), and the tests `tests/unit/composables/useStoreFinder/helpers.spec.ts`, `TestRideStoreList.spec.ts`, `pages/TestRide/TestRide.spec.ts`. The untracked `.nvmrc` in the repo is not part of this change.
- **Review blockers**: B1 kept `cooperative` below 1024px (no code change; the spec, brief and Jira Technical Analysis now say so, and V3 is in `decisions-fyi.md`). B2 kept the box open after a failed request and added the test. Nits N1 (Loader `language`) and N2 (`aria-label`) are now written into the spec. N3 moved with B1.
- **V3 risk accepted**: you accepted the risk on V3 in chat on 4 Dec 2026, recorded in `manifest.json` `riskAcceptedBy`. Still post the updated `decisions-fyi.md` fence on BS-3803 so David knows about V3; his reply goes in `productConfirmation`.
- **Mutation probe**: dropping the `zipCode`, the `filter(Boolean)` or the `?.` null guard in the helper, unbinding the card, unbinding the summary, removing the `requestFailed` clause, and flipping phone `cooperative` to `greedy` each failed at least one test.
- **Smoke screenshot**: `screenshots/2026-12-04-d17-card-address-postcode.jpg`. London results came from setting a London place on the page, because the dev Maps key has no Geocoding API.
- `node scripts/check-contracts.mjs check BS-3803`: 0 sibling changes. `getStoreAddressWithPostcode` is a new export used by BS-3805's file, but no contract row names the summary's address, so no row changed.
- The handover for the original PR #1838 is archived in `pr-and-qa-handover-pr1838.md`.
