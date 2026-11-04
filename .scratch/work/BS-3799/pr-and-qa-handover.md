# `BS-3799`: Pull Request & QA Handover (`pr-and-qa-handover.md`)

> **Human-Controlled Git Rule**: Agents never run `git commit`, `git push`, or `gh pr create`. Use the copy-ready blocks below when you create your PR and hand the ticket over to QA.

---

## 1. Suggested Branch & Commit Message

```text
Branch: feature/BS-3799-participating-test-ride-stores
Commit: feat(BS-3799): add getParticipatingTestRideStores helper for the test ride request form
```

---

## 2. Copy-Ready Pull Request Description

````markdown
## Summary (BS-3799)
- **Jira Ticket**: [https://brompton.atlassian.net/browse/BS-3799](https://brompton.atlassian.net/browse/BS-3799)
- **Parent Epic**: [https://brompton.atlassian.net/browse/BS-3798](https://brompton.atlassian.net/browse/BS-3798)
- **What Changed**:
  - Adds `getParticipatingTestRideStores`, a pure function that keeps a Randem nearby store when `checkTestRidesAvailableAtStore` passes (Test ride flag and show-email flag both true).
  - A blank email address does not remove a store, and the function reads no accreditation or dealer-locator value.
  - It accepts `null`, `undefined`, and `[]`, returns the original store objects in input order, and mutates nothing.
  - The filter is `(stores ?? []).filter(item => checkTestRidesAvailableAtStore(item?.locationInformation))`. It has no separate `locationInformation` guard because `hasAttribute` is null-safe.
  - The export lives in `composables/useStoreFinder/helpers/index.ts`, next to `checkTestRidesAvailableAtStore`, with its spec at `tests/unit/composables/useStoreFinder/helpers/getParticipatingTestRideStores.spec.ts`. No existing export changed. BS-3803 will call it and show the 300-mile message.

## System Invariants & Shared Callers Verified
- [x] Untouched callers (`/find-a-store`, `StoreFinderDetails.vue`, etc.) verified unbroken: no existing export edited (one export added to `helpers/index.ts`).
- [x] Multi-market behavior: the function reads no storefront value, so all 11 storefronts behave the same.
- [x] Zero raw or hashed customer PII added to GTM `dataLayer`.

## Verifier Loop Results (Unit Tests & Linters)
- [x] Baseline locking tests passed: `helpers.spec.ts`, `useStoreFinder.spec.ts`, `StoreFinderDetails.spec.ts`.
- [x] New unit tests added & passing: `getParticipatingTestRideStores.spec.ts` (12 tests); the three `useStoreFinder` suites pass (46 tests); the full 63-test run from the first pass was not repeated after the move.
- [x] Mutation probes (one token at a time, file restored and re-run green after each):
  - `item?.` to `item.`: killed by "omits a null item without throwing" (1 failure).
  - Dropping `?? []`: killed by the `null` and `undefined` input tests (2 failures).
  - Check replaced with `true`: killed (5 failures).
  - Old guard `!!item?.locationInformation &&` restored: passes all 12. This is an equivalent mutant and proves the guard was redundant.
- [x] Linter checks passed (ESLint on `helpers/index.ts` and the new spec, exit 0).
- [ ] Local browser smoke (Step 5b): `SKIPPED` (no page calls the helper yet; the request page belongs to BS-3801 and BS-3803)
````

---

## 2b. Divergence Note (not for the PR fence)

The Jira Technical Analysis sketch still shows `!!item?.locationInformation && checkTestRidesAvailableAtStore(item.locationInformation)` and lists a target mutant for it that no test can reach. The code drops the guard because `hasAttribute` (`helpers/index.ts:49-51`) is already null-safe. `agent-tech-spec.md` is corrected. The corrected block in `jira-tech-analysis.md` replaces the Jira field in full (the separate correction file was retired on 4 Nov). `implementation-plan.json` (lines 69 and 163) now carries the corrected sketch too.

---

## 3. Copy-Ready Jira `@QA` Handover Comment

````markdown
### Ready for QA: BS-3799

**What was built:**
- A helper that selects the stores allowed on the test ride request form: Test ride flag and show-email flag both true.
- Nothing is visible on its own. It shows up once BS-3801 and BS-3803 use it.

**Environment / Config / Bloomreach Dependencies:**
- None. No new env variable, CMS field, or Randem call.

**Local browser smoke (dev machine):**
- `SKIPPED`. No page uses the helper yet, so there is nothing to open on `http://localhost:3000`.

**How to Test (Step-by-Step Smoke Check):**
1. **Happy Path**: After BS-3801 and BS-3803 land, search a place with a store that has both flags true. The store appears.
2. **Edge Case / Tie-Break / Empty State**: A store with the show-email flag off is absent. A store with both flags on and a blank email still appears.
3. **Regression Check (Untouched Flows)**: Verify `/find-a-store` and individual shop pages (`/find-a-store/stores/:id`) behave as before.
4. **Multi-Market / Cloudflare Note**: Same rule in every market. The default search centre differs (New York for US, London for UK and Global).
````
