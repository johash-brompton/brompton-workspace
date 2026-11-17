<!--
Dashboard parser contract: do not rename or renumber these headings or reorder these fences:
- `## 1.` (the branch and commit heading), followed by its three-backtick `text` fence
- `## 2.` (the pull request description heading), whose four-backtick `markdown` fence is the first in the file
- `## 3.` (the Jira QA handover heading), whose four-backtick `markdown` fence is the second in the file
- The dashboard finds these headings by their title text, so keep the three titles below byte-exact; this comment paraphrases them on purpose
-->
# `BS-1400`: Pull Request & QA Handover (`pr-and-qa-handover.md`)

> **Human-Controlled Git Rule**: Agents never run `git commit`, `git push`, or `gh pr create`. Use the copy-ready blocks below when you create your PR and hand the ticket over to QA.

> [!note] Review fix pass applied (2026-11-17)
> The first local smoke marked the UK mock-up check FAIL because the local Randem dataset (the dealer API that supplies Find a Store's shops) stores Covent Garden as `69, Long Acre`. The live site stores `69 Long Acre, Covent Garden`, the record the spec assumed, so production renders the mock-up's five rows, and the local rows already follow the acceptance criterion of one row after each comma. `/senior-review` blocker B1 is resolved by that live data and B2 is fixed with a new test (see `review-findings.md` Fix Pass Log and `live-data-check.md`). `workflowStage` is `IN_REVIEW`.

**Live Randem records read on the local site (2026-11-17, `brompton-vsf` @ `61bc4263` plus this diff):**

| Shop | `street` | `city` | `state` | `zipCode` | `country` | Rows rendered |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Brompton Junction Covent Garden (`0ebaf12b-…`), `GB` | `69, Long Acre` | `London` | `England` | `WC2E 9JS` | `United Kingdom` | `69,` / `Long Acre,` / `London,` / `WC2E 9JS,` / `United Kingdom` |
| Toy Factory Tokyo (`5b03c0e5-…`), `JP` | `3-chōme-4-1 Tsuruma, ` | `Machida` | `Tōkyō` | `194-8589` | `Japan` | `194-8589` / `Tōkyō, Machida` / `3-chōme-4-1 Tsuruma, ` / `Japan` |
| Fun Ride Cyclo Yamaguchi (`77853d69-…`), `JP` | `Japan, ` | `Sendai` | `Miyagi` | `980-0804` | `Japan` | `980-0804` / `Miyagi, Sendai` / `Japan, ` / `Japan` |

**Notes:**
- Live site check (2026-11-17), see `live-data-check.md`. Live Covent Garden is stored as `69 Long Acre, Covent Garden`, so production renders the mock-up's five rows; the table above is the local Randem dataset only. 20 of 339 live UK shops and 40 of 97 live Japan shops hold the whole address in the street field, so their rows repeat. That is a data issue, noted for now and not yet raised with Product.
- `/senior-review` should know about one extra test beyond the §9 table: *should not render a blank row for an empty postcode on the ja-JP locale*. The Step 4b probe found that removing the Japan branch's outer `.filter(Boolean)` survived the four specified cases. `agent-tech-spec.md` §7 ("An empty field produces no row and no stray comma") and brief R8 ("Skip empty parts in both layouts") require that boundary, so the test asserts it.
- No `### Cross-story contracts` row changed. `check-contracts.mjs` reports no consumer to sync.
- `.claude/launch.json` in the workspace gained `vsf-gb` and `vsf-jp` entries that start `yarn --cwd brompton-vsf dev` with `LOCALHOST_ISO_CODE` set in the server's environment. `brompton-vsf/.env` was not edited.

---

## 1. Suggested Branch & Commit Message

```text
Branch: feature/BS-1400-store-address-rows
Commit: feat(BS-1400): show the store page address one row per comma, postcode first on Japan
```

---

## 2. Copy-Ready Pull Request Description

````markdown
## Summary (BS-1400)
- **Jira Ticket**: [https://brompton.atlassian.net/browse/BS-1400](https://brompton.atlassian.net/browse/BS-1400)
- **Parent Epic**: [https://brompton.atlassian.net/browse/BS-1443](https://brompton.atlassian.net/browse/BS-1443)
- **What Changed**:
  - The store page used to print the address as one comma-joined line. `StoreFinderDetails.vue` now builds an `addressRows` list and prints each entry as its own block row inside the existing address span, so the map pin stays centred on the whole address.
  - Outside Japan the street, city, postcode and country are split at every comma, trimmed, and empty parts dropped. Every row except the last keeps its trailing comma.
  - On the `ja-JP` locale the rows follow the order order-confirmation already uses for Japan (BS-1516): postcode, then prefecture and city, then street, then country. The street is not split there, and empty parts are dropped.
  - `StoreFinderDetails.scss` adds `.store-details__address-row { display: block; }`.
  - The address test in `StoreFinderDetails.spec.ts` was replaced by five cases. The `useContext` mock gained an `i18n.locale` that resets to `en-GB` before each test.
  - The result cards and map popup still use `getStoreAddress` and show `street, city` as before.

## System Invariants & Shared Callers Verified
- [x] Untouched callers (`/find-a-store`, `StoreFinderDetails.vue`, etc.) verified unbroken.
- [x] Multi-market behavior checked across all 11 storefronts (`storefronts.config.ts`).
- [x] Zero raw or hashed customer PII added to GTM `dataLayer`.

## Merge Danger
- **Door**: `Two-way`. A revert of this commit restores the single-line address. No CMS, config, env, data, or external-system change ships with it.
- **Blast radius**: Only the store page (`pages/StoreFinder/StoreFinder.vue` renders `StoreFinderDetails` on the *store-finder-details* route). Ten storefronts and Global (`en-GB`) get the comma rows; Japan alone gets the Japanese order. The Randem record is read, never changed, so the test ride form still sends the same `country`. Cards and map popups are untouched.

## Verifier Loop Results (Unit Tests & Linters)
- [x] Baseline locking tests passed: `StoreFinderDetails.spec.ts`, `tests/unit/composables/useStoreFinder/helpers.spec.ts`, `StoreFinderResults.spec.ts`, `pages/StoreFinder/StoreFinderUtils.spec.ts` (12 suites, 223 tests before; 227 after; fix pass: Jest `StoreFinder useStoreFinder` 13 suites, 137 tests)
- [x] New unit tests added & passing: `components/brompton/molecules/StoreFinderDetails/StoreFinderDetails.spec.ts` (23/23; 11 of 11 diff mutants killed, plus the `(field || '')` guard mutant killed by the missing-field test)
- [x] Linter & TypeScript checks passed.
- [x] Local browser smoke (Step 5b): `PASS` against the acceptance criterion. Local `GB` rows follow each comma; the live Covent Garden record (`69 Long Acre, Covent Garden`) gives the five mock-up rows. `JP` order PASS, and a live check found the stray street comma only on one stock location.
````

---

## 3. Copy-Ready Jira `@QA` Handover Comment

````markdown
### Ready for QA: BS-1400

**What was built:**
- The address on a shop page now shows on separate rows, one row after each comma, and each row except the last ends with its comma.
- On the Japan website the rows read postcode, then prefecture and city, then street, then country, the same order as the Japanese order confirmation page.
- Shop pages with an empty address field show no blank row and no doubled comma.
- The result cards and the map popup are unchanged.

**Environment / Config / Bloomreach Dependencies:**
- None. No environment variable, CMS entry, or translation key is added.
- Find a Store must be on (`NUXT_ENV_STORE_FINDER_ENABLED=true`).

**Local browser smoke (dev machine):**
- `PASS`. URL `http://localhost:3000/find-a-store/stores/0ebaf12b-f777-4d0d-8075-bbd2d7ec7a31`. Locale key `GB` (loads `en-GB`). Seen: `69,` / `Long Acre,` / `London,` / `WC2E 9JS,` / `United Kingdom`, one row after each comma. The local dataset stores the street as `69, Long Acre`; live Covent Garden stores `69 Long Acre, Covent Garden`, which gives the mock-up's five rows.
- `PASS`. Same URL at 375px width, locale key `GB` (loads `en-GB`). Seen: the rows stack, the pin centre and text centre are both at y=324, and the address font is 14px like the phone row. A direct server-rendered visit logged no hydration warning.
- `PASS`. URL `http://localhost:3000/find-a-store/stores/5b03c0e5-5a01-4a8e-a22a-1afaf56338e8`. Locale key `JP` (loads `ja-JP`). Seen: `194-8589` / `Tōkyō, Machida` / `3-chōme-4-1 Tsuruma, ` / `Japan`. The order is right; the trailing comma on the street comes from the Randem value.
- `PASS`. Result cards on `/find-a-store` with locale key `GB` (loads `en-GB`) still read `69, Long Acre, London`. Book a Test Ride opens the form.
- `SKIPPED`. GTM events on Book a Test Ride: `window.dataLayer` is not filled on localhost. The unit test that asserts both pushes passes.

**How to Test (Step-by-Step Smoke Check):**
1. **Happy Path**: On the UK dev site open Find a Store, search Covent Garden, open Brompton Junction Covent Garden. The address shows on separate rows with the pin centred beside them. Compare with the "future" mock-up on the ticket.
2. **Japan**: On the Japan dev site open a Japanese shop, for example Toy Factory Tokyo. Rows read postcode, prefecture and city, street, country.
3. **Edge Case / Tie-Break / Empty State**: Open a shop with no postcode or no city. No blank row and no doubled comma appear.
4. **Regression Check (Untouched Flows)**: Verify `/find-a-store` and individual shop pages (`/find-a-store/stores/:id`) behave as before. Result cards and the map popup still show street and city on one line. Book a Test Ride still opens the form and fires both GTM events.
5. **Layout**: At 375px and desktop width the rows stack and the font size matches the phone row.
6. **Multi-Market / Cloudflare Note**: Every storefront except Japan shows the comma rows, Global included. Only the Japan storefront shows the Japanese order.
````
