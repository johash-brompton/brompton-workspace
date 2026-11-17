<!--
Written by /senior-review when the verdict holds a 🔴 BLOCKER, and read by /implement-ticket in its Review Fix Pass.
Dashboard contract: the "Review findings" tab renders this file as Markdown. No heading is parsed, so headings may change.
Keep one `### B<n>` section per blocker so /implement-ticket can report each one back by its ID.
-->
# `BS-1400`: Senior Review Findings (`review-findings.md`)

> **Scout output**: `/senior-review` wrote this file and changed no product code. Run `/implement-ticket BS-1400` to fix the blockers below on the existing feature branch, then run `/senior-review BS-1400` again.

- **Reviewed**: 2026-11-17 (re-review after fix pass), `brompton-vsf` uncommitted diff on `feature/BS-1400-store-address-rows` against `origin/dev` @ `61bc4263` (HEAD = `origin/dev`; spec written at `5c262cf7`, no relevant file changed in between)
- **Verdict**: 🔴 BLOCKED (1 blocker, 8 nits)
- **Reviewers**: spec 3 findings (S1–S3), standards 3 findings (R1–R3), 0 dropped after the lines were opened. One reviewer claim corrected: R2 says the "1 - JP Ecom stock" location is "probably hidden"; `live-data-check.md:17-20` counts it among the 97 shops the live Japan Find a Store page loaded, so it is customer-visible.
- **Checks**: Jest `StoreFinderDetails` 23/23 pass, ESLint clean, `audit-implementation-blueprint.mjs BS-1400` 0 errors 0 warnings, DevOps ownership check no match, Graphify `affected` shows only `pages/StoreFinder/StoreFinder.vue` as a consumer.

## Previous blockers (fix pass of 2026-11-17)

- **Old B1 (live data vs. spec premise): closed.** `live-data-check.md` shows live Brompton Junction Covent Garden on www.brompton.com stores `69 Long Acre, Covent Garden`, the record the spec assumed, so the code renders the mock-up's five rows. The `69, Long Acre` and `Tsuruma, ` values exist only in the local Randem dataset. Confirmed by reading the evidence file; no code changed.
- **Old B2 (`(field || '')` survivor): closed.** `StoreFinderDetails.spec.ts` now has *should skip an address field that is missing from the store record* (no `city` key) asserting `['1 Long Acre,', 'WC2E 9LX,', 'United Kingdom']`. Both reviewers confirm it kills the mutant.
- **Old R4 (partial assertion): fixed.** The empty-prefecture test now asserts the full row list.

---

## 1. 🔴 Blockers

### B1: Removing `.trim()` survives every test and would show a lone comma row
- **Where**: `components/brompton/molecules/StoreFinderDetails/StoreFinderDetails.vue:149`
- **Found by**: `spec` (`S2`). Last review graded the same line a nit because the leading space looked invisible; this review's spec reviewer showed the mutant is not equivalent, and I reproduced it.
- **What breaks**: Outside Japan, every field is split at its commas, trimmed, and empty parts dropped. If `.trim()` is removed, a street ending in comma-space, such as `6 Lissenden Gardens (KwikFit), `, splits into `['6 Lissenden Gardens (KwikFit)', ' ', …]`. The `' '` part is truthy, so `filter(Boolean)` keeps it, and the customer sees a row holding only `,`. No test catches this: `getAddressRows` reads `row.text()`, which `@vue/test-utils` 1.3.6 trims, and no fixture has a trailing comma-space. `live-data-check.md:15` records 5 live UK streets ending in a comma, so the input class is real.
- **Fix kind**: `decision`. The spec does not require this boundary (§9 has no trailing-comma row), so a person chooses: add a test, or accept the survivor. Recommended: add one test and a matching §9 row via `/technical-analysis BS-1400`.
- **Spec reference**: not covered by the spec. §7 ("An empty field produces no row and no stray comma") states the behaviour but no §9 row locks it.
- **Test that must catch it**: Locale `en-GB`, `street: '6 Lissenden Gardens (KwikFit), '`, `city: 'London'`, `zipCode: 'NW5 1LB'`, `country: 'United Kingdom'`, asserting exactly `['6 Lissenden Gardens (KwikFit),', 'London,', 'NW5 1LB,', 'United Kingdom']`. It must fail (an extra `,` row) when `.map((part) => part.trim())` is removed, and pass when restored.

---

## 2. 🟡 Nits / Smells

### Spec review
- **S1** — `StoreFinderDetails.spec.ts` holds two `it` blocks §9 does not list: *should skip an address field that is missing from the store record* and *should not render a blank row for an empty postcode on the ja-JP locale*. Each kills a real mutant (`(field || '')` and the outer Japan `.filter(Boolean)`). Keep both; add them as §9 rows with `/technical-analysis BS-1400`.
- **S3** — `.vue:15` class and `.scss:40-42` `display: block` survive in Jest; removing them puts the address back on one line. The spec gives this to the QA "Layout" smoke at 375px and desktop, so make sure that smoke is ticked in `manual-test-checklist.json`.

### Standards review
- **R1 (decision, Product)** — `.vue:143-145`. 40 of 97 live Japanese shops (41%) keep the whole Western-order address in `street` and leave `state` empty, so the postcode-first layout prints the postcode, city and country twice (Toy Factory Tokyo, `live-data-check.md:22-31`). Today's one-line address repeats them too; the new layout makes it obvious. Not a code defect. Write it to `po-questions.md` and the PR/QA note before release; recommended fix is a Salesforce data clean-up, not a code heuristic.
- **R2 (optional code)** — `.vue:144`. The Japan branch does not trim or strip a trailing comma, unlike `:147-150`. The live "1 - JP Ecom stock" location (`Japan, `) shows a trailing comma on its street row, and it is visible on the live page (see header correction). Change only if the spec owner agrees; the §9 Japan oracle does not require it.
- **R3** — `.vue:143` uses the literal `'ja-JP'` rather than `StorefrontLocale.JP` (`types/storefront/index.ts:22`). Matches the BS-1516 precedent; fine to leave.

### Carried over
- Map pin is centred on the whole 3–5 row block (`.scss:23-28`); spec §3 says that is intended. Confirm against the mock-up in the Layout smoke.
- `state` is shown only on Japan (`.vue:147`), deliberately locked by §9 row 1.
- Refresh the spec header from `5c262cf7` to `61bc4263` when `/technical-analysis` next runs.

---

## 3. 🟢 Verified Safe

- Spec conformance: every §4 Modify row delivered; `addressRows` (`.vue:140-153`) matches the spec snippet exactly; all six §4 Leave-unchanged files have no diff; no `### Cross-story contracts` rows exist for this ticket.
- Mutants killed: `.split(',')` removed, trailing-comma ternary removed, `<` → `<=`, `state` added to non-Japan list, `.filter(Boolean)` after trim removed, `'ja-JP'` flipped or removed, `street` split in the Japan branch, `state`/`city` swapped, `join` separator changed, inner and outer Japan `.filter(Boolean)` removed, `(field || '')` reverted.
- Shared callers: `StoreFinderDetails` is mounted only by `pages/StoreFinder/StoreFinder.vue:37,97`; `getStoreAddress` (cards and map popup) untouched; `data-testid="store-details-address"` kept.
- `props.selectedStore` is only destructured, so the test-ride form sends the same `country`; `bookTestRideClickHandler` still makes both GTM pushes and the BS-3813 `'Spain'` test passes.
- SSR and hydration: `plugins/i18n-locale-loader.js:1-8` sets the locale identically on server and browser; no `ssrRef` or `useAsync`.
- 11 storefronts: only Japan maps to `ja-JP`; the other ten and Global get comma rows; no copy keys changed.
- No env vars, logging, `dataLayer` change, or PII; DevOps ownership no match.
- Test shape: one `toEqual` on an exact row array per `it`, no events, `mockI18n.locale` reset in `beforeEach`.

---

## 4. Fix Pass Log

<!-- /implement-ticket appends one line per blocker: `B1: fixed (test <name> red→green, mutant killed)` or `B1: waiting on decision (<question>)`. -->
- B1: accepted by the developer (2026-11-17), no code change. The `.trim()` survivor at `StoreFinderDetails.vue:149` stays untested; the spec does not require the boundary. Residual risk: if the trim is ever removed, a street ending in `", "` would show a lone `,` row and no unit test would fail. Verdict moved to PASSED with 0 open blockers.
