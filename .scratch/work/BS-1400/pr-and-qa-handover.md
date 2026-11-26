<!--
Dashboard parser contract: do not rename or renumber these headings or reorder these fences:
- `## 1.` (the branch and commit heading), followed by its three-backtick `text` fence
- `## 2.` (the pull request description heading), whose four-backtick `markdown` fence is the first in the file
- `## 3.` (the Jira QA handover heading), whose four-backtick `markdown` fence is the second in the file
- The dashboard finds these headings by their title text, so keep the three titles below byte-exact; this comment paraphrases them on purpose
-->
# `BS-1400`: Pull Request & QA Handover (`pr-and-qa-handover.md`)

> **Human-Controlled Git Rule**: Agents never run `git commit`, `git push`, or `gh pr create`. Use the copy-ready blocks below when you create your PR and hand the ticket over to QA.

> [!note] Defect fix pass (2026-11-23)
> This handover replaces the 2026-11-17 one. The first PR (#1828, `d2a7a8fb`) is on `dev`. QA (Udana Rathnayaka) moved the story to "35. Defect" on 2026-11-20 because the state did not show outside Japan. This PR adds it, following `grill-log.md` D1-D4. D4 was decided during this run: the live check found the state equal to the city on 65 of 339 UK shops, 22 of 190 German shops and 4 of 44 US shops, which would have printed the city twice (`live-data-check.md`, "State row check for the defect fix").

**Where the code is:** worktree `brompton-vsf-bs1400` on local branch `feature/BS-1400-state-row`, cut from `origin/dev` @ `d2a7a8fb`. Nothing is committed. The main `brompton-vsf` clone and its uncommitted BS-3801/3901 work were not touched. The worktree's `.env` is a copy of the main clone's (git-ignored).

**Stage promotion note:** `stage` takes one cherry-pick PR per ticket. BS-1400's `addressRows` reads `context`, which BS-3813 (`00907fa3`) declared and `stage` does not have yet. The BS-1400 `stage` PR must cherry-pick `d06bc739` and this fix, and add the `useContext` import plus `const context = useContext()` itself (decision Q2 in `.scratch/work/_discussions/2026-11-23-bs-1400-before-bs-3801-bs-3901/notes.md`). BS-3813's own `stage` cherry-pick will then meet a small conflict on that import line.

**Data issues not caused by this change:** on live, 20 UK shops, 3 German shops and 2 US shops repeat a part because the street field already holds the city or postcode (for example `59 Lombard Road, London` then `London`). They repeat on today's page too. 40 UK, 51 German and 6 US shops have no state, so they get no state row.

**New with the state row (Salesforce data, not guarded by D4):** 4 live UK shops hold state `UK`, so their last two rows read `UK,` / `United Kingdom`. D4 compares the state with the city only, so these show. Raise it with Product or the Salesforce data owner if it should be cleaned or guarded.

### Expected data oddities (dev Randem data, from `browser-smoke.md`, 2026-11-23)

Each shop below renders exactly what its Randem record holds, following D1-D4, and the Randem Retail V3 Dev dashboard shows the same values. They look wrong only because the stored data is odd, so QA should expect them and not raise them as defects. Read the dashboard from BigCommerce store **"Brompton Bicycle Limited EU Sandbox 2"** (`wdpwt5ktxk`) > Apps > "Randem Retail V3 - Dev". The same app on the "Brompton Bicycle Sandbox" store (`wmpait84a1`) shows a different dataset, where Covent Garden has a different ID and the state `Greater London`. The dashboard's Address field reads `<street>, <city>, <country>`; it has no separate street field.

- **SG `78be016c-…` DSV - OK1:** the state is the text `N/A`, so the rows end `179105,` / `N/A,` / `Singapore`.
- **UK `d0c56df3-…` [TEST] Brompton Gold Retailer 1:** the street `59 Lombard Road, London` already holds the city, so `London` shows twice.
- **UK `1fa34ee7-…` 01 - EU non FR:** the street `Greenford UB6 0FZ, ` holds the city and postcode, so the postcode shows twice. It is a stock location.
- **FR `a11b9873-…` 01 - EU French stock:** a UK address (`UB6`, London, England) with country `France`, and the postcode shows twice.
- **FR `f2ea1302-…` France Junction Paris:** the street is stored twice (`Rue Jacques de Boissieu, Rue Jacques de Boissieu`), and the city is Lyon despite the name.
- **JP `77853d69-…` Fun Ride Cyclo Yamaguchi:** the street is `Japan, `, so `Japan` shows twice, and the city is Sendai despite the name.
- **JP Toy Factory Tokyo and 1 - JP Ecom stock:** the street ends in `, `, which shows as stored because the Japan layout does not trim.
- **UK district or county states:** `Fulham`, `Putney`, `East Twickenham`, `Kent`, `Middlesex`, `Sussex` and `Warwickshire` show as the state row.
- **State left out on purpose (D4):** UK Mortimer Street (London/London), DE Hamburg, ES DemoStore and the Demo Stores (Madrid/Madrid), BE Velofixer (Bruxelles/Bruxelles).
- **Empty state:** five ES test shops (for example Kliqxe Ramzan 1) render four rows.
- **Not found in dev data:** a shop with an empty postcode or city. Live data (`live-data-check.md`) adds the 4 UK shops whose state is `UK`.
- **Global:** not checked locally, because the worktree `.env` has no `GLOBAL_CHANNEL_ID` or `GLOBAL_BR_CHANNEL`. Global uses the `GB` locale, the same path as UK.

**Contracts:** no `### Cross-story contracts` row changed. `check-contracts.mjs` reports no consumer to sync.

---

## 1. Suggested Branch & Commit Message

```text
Branch: feature/BS-1400-state-row
Commit: fix(BS-1400): show the state after the postcode outside Japan unless it repeats the city
```

---

## 2. Copy-Ready Pull Request Description

````markdown
## Summary (BS-1400)
- **Jira Ticket**: [https://brompton.atlassian.net/browse/BS-1400](https://brompton.atlassian.net/browse/BS-1400)
- **Parent Epic**: [https://brompton.atlassian.net/browse/BS-1443](https://brompton.atlassian.net/browse/BS-1443)
- **What Changed**:
  - Follow-up to #1828 for the QA defect of 20 Nov. Outside Japan the store page address now includes the state, on its own row after the postcode: street, city, postcode, state, country.
  - When the state matches the city, ignoring case and surrounding spaces, the state row is left out so the city does not appear twice. This covers shops stored as London/London, Berlin/Berlin or New York/New York.
  - An empty state still adds no row and no stray comma. The Japan layout is unchanged.
  - `StoreFinderDetails.spec.ts` updates the Covent Garden case and adds three cases: empty state, state equal to city, and the case-and-spaces match.

## System Invariants & Shared Callers Verified
- [x] Untouched callers (`/find-a-store`, `StoreFinderDetails.vue`, etc.) verified unbroken.
- [x] Multi-market behavior checked across all 11 storefronts (`storefronts.config.ts`).
- [x] Zero raw or hashed customer PII added to GTM `dataLayer`.

## Merge Danger
- **Door**: `Two-way`. A revert restores the #1828 rows without the state. No CMS, config, env, data, or external-system change ships with it.
- **Blast radius**: Only the store page (`StoreFinderDetails` on the *store-finder-details* route). Every storefront except Japan gets the state row; Japan keeps its own order, which already showed the state. The Randem record is read, not changed. Result cards and map popups still use `getStoreAddress`, untouched.

## Verifier Loop Results (Unit Tests & Linters)
- [x] Baseline locking tests passed: `StoreFinderDetails.spec.ts`, `tests/unit/composables/useStoreFinder/helpers.spec.ts`, `StoreFinderResults.spec.ts`, `pages/StoreFinder/StoreFinderUtils.spec.ts` (12 suites, 228 tests before any edit)
- [x] New unit tests added & passing: `components/brompton/molecules/StoreFinderDetails/StoreFinderDetails.spec.ts` (26/26). Red confirmed for the state row and for the repeat rule. Mutation probe: removing `state`, moving it before the postcode, and 7 mutants on the repeat check (each `trim`, each `toLowerCase`, `===` flipped, the ternary forced both ways) all killed.
- [x] Linter & TypeScript checks passed: `yarn lint` (whole repo, `--max-warnings 0`), and a 15-suite, 261-test regression run including `StoreFinderMap`, `StoreFinderBTRF` and `OrderSummaryAddressField`.
- [x] Local browser smoke (Step 5b): `PASS` on `uk.localhost` (`en-GB`), `de.localhost` (`de-DE`) and `jp.localhost` (`ja-JP`), server render and client render identical, 375px and 1440px. Live data check: across 573 shops on www, de and us brompton.com the state row adds no exact repeated row; 4 UK shops with state `UK` now show `UK,` above `United Kingdom`.
````

---

## 3. Copy-Ready Jira `@QA` Handover Comment

````markdown
### Ready for QA: BS-1400

**What was built:**
- Outside Japan, the shop page address now shows the state on its own row after the postcode: street, city, postcode, state, country. This fixes the defect raised on 20 Nov.
- If the state is the same as the city (for example London and London), it is not shown again, so the city appears only once.
- Shops with no state show no extra row. The Japan layout has not changed.

**Environment / Config / Bloomreach Dependencies:**
- None. No environment variable, CMS entry, or translation key is added.
- The state comes from Salesforce through Randem, and dev and live hold different values for the same shop. Covent Garden is `England` on dev and `Greater London` on live, so compare against the environment you are testing.

**Local browser smoke (dev machine):**
- `PASS`. URL `http://uk.localhost:3000/find-a-store/stores/0ebaf12b-f777-4d0d-8075-bbd2d7ec7a31`. Locale key `GB` (loads `en-GB`). Seen: `69,` / `Long Acre,` / `London,` / `WC2E 9JS,` / `England,` / `United Kingdom`, identical in the server-rendered HTML and after hydration.
- `PASS`. URL `http://uk.localhost:3000/find-a-store/stores/14bf3144-8590-4fcd-b2a1-ab6be37ca7d7` (Randem state `London`, city `London`). Locale key `GB` (loads `en-GB`). Seen: `62 Mortimer street,` / `Fitzrovia,` / `London,` / `W1W 7RR,` / `United Kingdom`, with London once.
- `PASS`. URL `http://de.localhost:3000/find-a-store/stores/3261b75e-7c49-47e9-a8ca-b82cc61db80c` (state and city `Hamburg`). Locale key `DE` (loads `de-DE`). Seen: `55,` / `Mörkenstraße,` / `Hamburg,` / `22767,` / `Germany`, server and client identical.
- `PASS`. URL `http://jp.localhost:3000/find-a-store/stores/5b03c0e5-5a01-4a8e-a22a-1afaf56338e8`. Locale key `JP` (loads `ja-JP`). Seen: `194-8589` / `Tōkyō, Machida` / `3-chōme-4-1 Tsuruma, ` / `Japan`, unchanged from the first PR. The trailing comma is in the local Randem street value.
- `PASS`. Layout on Covent Garden at 375px and Mortimer Street at 1440px, locale key `GB` (loads `en-GB`). Seen: one 16px row per part, 14px text, pin centre aligned with the address block centre (offset 0), no horizontal scroll.
- `PASS`. Regression on `http://uk.localhost:3000/find-a-store`, locale key `GB` (loads `en-GB`). Seen: all 25 result cards still read street and city on one line (`69, Long Acre, London`). Book a Test Ride on Covent Garden pushed `cta_click` (`book test ride`) then `test_ride_cta_click` (`store_finder`, storefront `United Kingdom`), read at `$gtm.push` because localhost does not fill `window.dataLayer`.
- `SKIPPED`. Map marker popup: Google Maps does not load on localhost ("Oops! Something went wrong"), both with and without this change. `getStoreAddress` and its spec are unchanged.

**How to Test (Step-by-Step Smoke Check):**
1. **Happy Path**: On the UK dev site open Brompton Junction Covent Garden. Rows read street, city, postcode, state (`England` on dev, `Greater London` on live), country, with the pin centred beside them.
2. **State repeats the city**: Open a London shop whose state is London, for example the Mortimer Street shop on dev. London appears once, and there is no state row after the postcode.
3. **Edge Case / Tie-Break / Empty State**: Open a shop with no state (some Spanish dev shops, or the 40 UK live shops without one). No blank row and no doubled comma appear.
4. **Japan**: On the Japan dev site open a Japanese shop, for example Toy Factory Tokyo. Rows read postcode, prefecture and city, street, country, unchanged.
5. **Regression Check (Untouched Flows)**: Verify `/find-a-store` and individual shop pages (`/find-a-store/stores/:id`) behave as before. Result cards and the map popup still show street and city on one line. Book a Test Ride still opens the form and fires both GTM events.
6. **Layout**: At 375px and desktop width the rows stack and the font size matches the phone row.
7. **Multi-Market / Cloudflare Note**: Every storefront except Japan shows the state row, Global included. A few shops repeat a part because their street field already contains the city or postcode; today's page repeats it too, so that is a data issue, not this fix. Four UK shops hold the state `UK`, so they now show `UK,` above `United Kingdom`; that is Salesforce data.
````
