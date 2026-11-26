## Summary (BS-3801)
- **Jira Ticket**: [https://brompton.atlassian.net/browse/BS-3801](https://brompton.atlassian.net/browse/BS-3801)
- **Parent Epic**: [https://brompton.atlassian.net/browse/BS-3798](https://brompton.atlassian.net/browse/BS-3798)
- **What Changed**:
  - New page at `/find-a-store/test-ride`, registered in `nuxt.config.js` inside the existing `NUXT_ENV_STORE_FINDER_ENABLED` block. With the flag off the path falls through to the catch-all as it does today.
  - The page shows the heading, intro, Model(s), Closest store and contact sections, and a Send Request button, in one column. Send Request is `type="button"` and sends nothing yet; BS-3804 adds sending and BS-3803 adds the map and store cards.
  - The text comes from a new Bloomreach config group, `testRideFormConfig`, wired like the other groups (type, store field, one line in `load()`). A channel without the group stores `null` and the page shows fallback text from the code.
  - `whatToExpectItems` is sanitised with the sanitize-html defaults (no `allowedTags` or `allowedAttributes`), because Product fills it with the Bloomreach rich text editor. The defaults keep lists, paragraphs and links and strip scripts. `sanitizeHtmlValue` itself is unchanged.
  - An optional PageHero banner shows when `heroImage` is set. Below 1024px the content sits in a centred column up to 600px wide, with a 16:10 banner and a square map box. Fonts and the Brompton Blue button follow the brand toolkit.

## System Invariants & Shared Callers Verified
- [x] Untouched callers verified unbroken: `useBloomreachVsfConfig()` is still called only from `layouts/default.vue`, no other store reader uses `testRideFormConfig`, and PageHero, `/find-a-store` and `StoreFinderDetails.vue` are not changed.
- [x] Multi-market: the same unprefixed path on all 11 storefronts; each channel reads its own `testRideFormConfig` and falls back to the code text without it. Checked in the browser on US (group present) and UK (group absent).
- [x] Zero raw or hashed customer PII added to GTM `dataLayer`. The page pushes no event.

## Merge Danger
- **Door**: `One-way`. The new route replaces the live Bloomreach content page at `/find-a-store/test-ride` in UK, US, DE, FR, NL, IT, ES and JP. A revert brings that page back, but the edge cache for the URL has to be purged after the deploy (and after a revert) or it keeps serving the old response.
- **Blast radius**: `nuxt.config.js` routes, the Bloomreach config store and its `load()`, and the new `pages/TestRide/` files. Do not promote to prod with the store-finder flag on until BS-3804 makes Send Request work.

## Verifier Loop Results (Unit Tests & Linters)
- [x] Baseline locking tests passed: `load.spec.ts`, `PageHero.spec.ts`, `StoreFinderDetails.spec.ts`, `StoreFinderBTRF.spec.ts`, `StoreFinderMap.spec.ts`, `useStoreFinder` specs, `useGTM/helpers.spec.ts`, `RegistrationForm.spec.ts`, `Register.spec.ts`
- [x] New unit tests added & passing: `pages/TestRide/TestRide.spec.ts`, `tests/unit/composables/useBloomreachVsfConfig/load.spec.ts`. Full Jest suite: 184 suites, 1581 tests.
- [x] Linter & TypeScript checks passed: ESLint clean on `pages/TestRide`, `tsc --noEmit` 0 errors.
- [x] Local browser smoke (Step 5b): `PASS` (`http://us.localhost:3000/find-a-store/test-ride` and `http://uk.localhost:3000/find-a-store/test-ride`, 320px to 1280px). The banner was checked with a local `heroImage` value because the field is not in Bloomreach yet.
