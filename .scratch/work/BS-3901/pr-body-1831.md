## Summary (BS-3901)
- **Jira Ticket**: [https://brompton.atlassian.net/browse/BS-3901](https://brompton.atlassian.net/browse/BS-3901)
- **Parent Epic**: [https://brompton.atlassian.net/browse/BS-3798](https://brompton.atlassian.net/browse/BS-3798)
- **What Changed**:
  - Stacked on #1830 (BS-3801), so the diff covers only this story. Merge #1830 first; this PR then targets `dev`.
  - Adds the wide layout of the test ride page from 1024px. Below 1024px nothing changes. All edits are in `pages/TestRide/` (`TestRide.vue`, `TestRide.scss`, `TestRide.spec.ts`).
  - The heading, intro, Model(s) and Closest store sections sit in a centred band with content up to 1400px wide. The banner stays full width.
  - Closest store gets a row with a map box (`#test-ride-map`) and an empty card cell (`#test-ride-store-cards`), which BS-3803 fills. From 1024px the cards sit on the left and the map on the right at equal widths; below that the map sits above the cards.
  - The contact section and Send Request are centred at 45rem.
  - PageHero gets `image-high-fetch-priority`, so the banner image loads with high priority instead of lazily.

## System Invariants & Shared Callers Verified
- [x] Untouched callers verified unbroken: no shared code changed. The styles are scoped to the page, PageHero only receives an existing prop, and `/find-a-store` and `StoreFinderDetails.vue` are not changed.
- [x] Multi-market: the layout is the same CSS on all 11 storefronts on the unprefixed path. Markets differ only in BS-3801's text and banner.
- [x] Zero raw or hashed customer PII added to GTM `dataLayer`. No `dataLayer` push.

## Merge Danger
- **Door**: `Two-way`. A revert alone restores BS-3801's one-column layout. No CMS, config, env or data change ships with it.
- **Blast radius**: Only the `/find-a-store/test-ride` page from 1024px. From 1024px the DOM order is map then cards while the screen shows cards then map; BS-3803 settles that when it fills the cards.

## Verifier Loop Results (Unit Tests & Linters)
- [x] Baseline locking tests passed: `pages/TestRide/TestRide.spec.ts`, `load.spec.ts`, `PageHero.spec.ts`, `StoreFinderBTRF.spec.ts`, `StoreFinderDetails.spec.ts`, `StoreFinderMap.spec.ts`, `useStoreFinder` specs
- [x] New unit tests added & passing: `pages/TestRide/TestRide.spec.ts` (10 new tests, 31 in the file). Full Jest suite: 184 suites, 1581 tests.
- [x] Linter & TypeScript checks passed: ESLint clean on `pages/TestRide`.
- [x] Local browser smoke (Step 5b): `PASS` (`http://us.localhost:3000/find-a-store/test-ride` at 1022, 1024, 1280 and 1600px). Banner not seen in the browser because no `heroImage` is filled in Bloomreach yet; the high-priority prop is covered by a unit test. At 1024px the site header's icons cause a small sideways scroll, which `/find-a-store` also shows.
