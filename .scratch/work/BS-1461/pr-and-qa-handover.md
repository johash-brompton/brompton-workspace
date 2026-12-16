<!--
Dashboard parser contract: do not rename or renumber these headings or reorder these fences:
- `## 1.` (the branch and commit heading), followed by its three-backtick `text` fence
- `## 2.` (the pull request description heading), whose four-backtick `markdown` fence is the first in the file
- `## 3.` (the Jira QA handover heading), whose four-backtick `markdown` fence is the second in the file
- The dashboard finds these headings by their title text, so keep the three titles below byte-exact; this comment paraphrases them on purpose
-->
# `BS-1461`: Pull Request & QA Handover (`pr-and-qa-handover.md`)

> **Human-Controlled Git Rule**: Agents never run `git commit`, `git push`, or `gh pr create`. Use the copy-ready blocks below when you create your PR and hand the ticket over to QA.
>
> **This handover is for the defect fix** (QA comment `473444` of 12 November 2026, David Tidy's workbook in comment `476307` of 1 December 2026, grill decisions G1 to G5). The first build merged to `dev` as `524ef2c5` (PR #1810) on 4 November 2026; its history is in section 4.
>
> **Built on**: `brompton-vsf` worktree `brompton-vsf-bs1461`, branch `feature/BS-1461-store-type-defect` cut from `origin/dev` @ `bb8aa8d9` on 7 December 2026. Committed as two local commits and rebased onto `origin/dev` @ `8d9d049a` on 7 December 2026.

---

## 1. Suggested Branch & Commit Message

```text
Branch: feature/BS-1461-store-type-defect
Commit: fix(BS-1461): translate Find a Store store types and apply the reviewed finder phrases
Commit: test(BS-1461): lock the searched address in the Find a Store result line
```

---

## 2. Copy-Ready Pull Request Description

````markdown
## Summary (BS-1461)
- **Jira Ticket**: [https://brompton.atlassian.net/browse/BS-1461](https://brompton.atlassian.net/browse/BS-1461)
- **Parent Epic**: [https://brompton.atlassian.net/browse/BS-1443](https://brompton.atlassian.net/browse/BS-1443)
- **Why**: QA failed the first build (PR #1810) because the Store Type dropdown on Find a Store stayed in English on the German, French, Spanish, Italian, Dutch and Japanese shops. This PR fixes that and applies the corrected finder wording from the translation workbook attached to the ticket on 1 December 2026.
- **What Changed**:
  - The Store Type dropdown option text now goes through `$t(storeType.name)` (`StoreFinderForm.vue`). The option value is still the English name, so the search, the Channel Metafield flags, the GTM `store_type` value and the saved `sf_selectedStoreType` state are unchanged.
  - `de.js`, `fr.js`, `es.js`, `it.js`, `nl.js` and `ja.js` each get seven store-type keys next to `Store Type`.
  - The same six files take the workbook's corrected wording for `As soon as possible`, `Apply`, `All Bike Types`, `available near` and `Product availability:`. Where the workbook already matched the file, the line is untouched.
  - The result line now passes the searched address into `available near` as `{location}`, in both the map view and the grid view (`pages/StoreFinder/StoreFinder.vue`). Each language file decides where the address goes, which Japanese needs (`{location} 周辺の店舗`). The bold store count is still its own `<b>`.
  - `en.js`, `en-US.js` and `en-SG.js` change only `available near` to `available near {location}`, so the English shops read exactly as before.
  - Tests: the existing `StoreFinderForm.spec.ts` case now expects the translated label while the option value stays English. The new `tests/unit/lang/availableNearPlaceholder.spec.ts` checks that all nine language files keep `{location}` (it checks the placeholder only, not the wording). The new `pages/StoreFinder/StoreFinder.spec.ts` mounts the page and fails if either result line stops passing the address.
- **Known gaps against the acceptance criteria** (AC1 to AC6 ask for the copy to be "entirely" in each language; Product has not yet confirmed these, and the risk is accepted for this release):
  - Labels that have no line in the translation sheet or workbook stay in English: Map, Grid, Store Details, the country list, the Bloomreach article under the map, and the marketing tick box.
  - "Brompton Bike Hire Dock" in the Store Type dropdown, and "Workshop and servicing" and "Test rides" on the store details page, stay in English because the workbook has no wording for them. Choosing Bike Hire Dock still finds bike hire docks.

## System Invariants & Shared Callers Verified
- [x] Untouched callers (`/find-a-store`, `StoreFinderDetails.vue`, etc.) verified unbroken.
- [x] Multi-market behavior checked across all 11 storefronts (`storefronts.config.ts`).
- [x] Zero raw or hashed customer PII added to GTM `dataLayer`.

## Merge Danger
- **Door**: Two-way. A revert restores the old dropdown text, the old phrases and the old result line, and nothing outside the repository changes. The one thing a revert cannot recall: dealer emails sent while this is live carry the new German, Italian or Japanese "As soon as possible" wording as the customer's preferred date and time.
- **Blast radius**: All eleven shops render the changed result line. The six non-English shops get the new store-type labels and phrases. The UK, Global, Belgium, US and Singapore shops keep their English wording but now rely on `{location}` in `available near`. The `As soon as possible` value is sent to the dealer email from the Find a Store booking overlay and the Book a Test Ride page; no code parses the wording, it is only compared with the same `$t` value in the same render. The branch is rebased on `dev` @ `8d9d049a`, which already includes BS-3801, BS-3802 and BS-3803, the other stories that edit these language files.

## Verifier Loop Results (Unit Tests & Linters)
- [x] Baseline locking tests passed before the change: the Find a Store component specs (`StoreFinderForm`, `StoreFinderContactFormField`, `StoreFinderDateTimePicker`, `StoreFinderBTRF`, `StoreFinderCF`, `StoreFinderDetails`) and the `tests/unit/composables/useStoreFinder/` specs.
- [x] New unit tests added & passing: `tests/unit/lang/availableNearPlaceholder.spec.ts` (9 cases), `pages/StoreFinder/StoreFinder.spec.ts` (2 cases, map view and grid view), and the updated store-type case in `StoreFinderForm.spec.ts`. Removing `{ location }` from either result line, or reverting `$t(storeType.name)`, fails its own test.
- [x] After rebasing on `dev` @ `8d9d049a`: the Find a Store component specs, `useStoreFinder` specs, `pages/TestRide`, `pages/StoreFinder` and the new lang spec pass (17 suites, 266 tests).
- [x] Linter & TypeScript checks passed. `eslint . --ext .ts,.vue --max-warnings 0` is clean. The repository has no separate type-check script; `ts-jest` compiled the specs.
- [x] Local browser smoke: PASS on the German, Japanese, UK, French, Spanish, Italian and Dutch shops (`http://<shop>.localhost:3000/find-a-store`). The date-picker button and the dealer email could not be shown locally (the local maps key cannot geocode, and a test-ride submission emails a real dealer), so QA checks those on the dev shops.
````

---

## 3. Copy-Ready Jira `@QA` Handover Comment

````markdown
### Ready for QA: BS-1461

**Where this build differs from the acceptance criteria (please test against this):**
- V1: AC1 to AC6 say "the copy is entirely in German" (and French, Italian, Japanese, Dutch, Spanish). Built: labels with no line in the translation sheet stay English: Map, Grid, Store Details, the country list, the Bloomreach article under the map, and the marketing tick box. NOT CONFIRMED BY PRODUCT; risk accepted for this release.
- V2: AC1 to AC6 say "the copy is entirely in German" (and French, Italian, Japanese, Dutch, Spanish). Built: Brompton Bike Hire Dock in the Store Type dropdown, and Workshop and servicing and Test rides on the store details, stay English because the translation workbook has no row for them. NOT CONFIRMED BY PRODUCT; risk accepted for this release.

**What was built:**
- The Store Type dropdown is in the shop's language on the German, French, Spanish, Italian, Dutch and Japanese shops, using the translation workbook attached to the ticket on 1 December. Choosing an option still searches the same shops as before.
- "As soon as possible", the date picker's Apply button, "All Bike Types", the store details "Product availability" heading and the result line use the workbook's corrected wording.
- The result line puts the address where each language needs it. German reads "131 Geschäfte in der Nähe von Berlin" and Japanese reads "131 東京 周辺の店舗", with the number still in bold.
- The UK, Global, Belgium, US and Singapore shops read exactly as before.

**Environment / Config / Bloomreach Dependencies:**
- No new configuration, environment variable or Bloomreach change.
- Dev shops: https://de-dev.brompton.com/find-a-store and the same path on fr-dev, es-dev, it-dev, nl-dev, jp-dev, uk-dev, be-dev, us-dev and sg-dev.

**Local browser smoke (dev machine):**
- PASS. URL `http://de.localhost:3000/find-a-store`. Locale key `DE` channel host (loads `de-DE`). Seen: Store Type options "Alle Geschäfte | Probefahrten | Brompton Junction Geschäft | Brompton Bike Hire Dock | Nur Werkstatt | E-Bike-Händler | Gold-Händler | Händler", each option value still the English name; first bike option "Alle Fahrradtypen". The local Geocoder is not authorised on the dev key, so the search state was set on the page instance (address "Berlin, Deutschland", one result): list view and grid view both read "**1** Geschäfte in der Nähe von Berlin, Deutschland".
- PASS. URL `http://jp.localhost:3000/find-a-store`. Locale key `JP` channel host (loads `ja-JP`). Seen: Store Type options "すべての店舗 | 試乗 | Brompton Junction 店 | Brompton Bike Hire Dock | メンテナンスのみ | 電動アシスト自転車取扱店 | ゴールド取扱店 | 取扱店"; first bike option "すべての車種"; with the address set to "東京都", the result line reads "**1** 東京都 周辺の店舗".
- PASS. URL `http://uk.localhost:3000/find-a-store`. Locale key `GB` (loads `en-GB`). Seen: "**25 Stores** available near London, UK" with the address present, and "All Stores" as the first store type.
- PASS. URLs `http://fr.localhost:3000/find-a-store`, `es`, `it`, `nl` (load `fr-FR`, `es-ES`, `it-IT`, `nl-NL`). Seen: each dropdown matches the workbook (French "Tous les magasins … Revendeur", Spanish "Todas las tiendas … Distribuidor", Italian "Tutti i negozi … Rivenditore", Dutch "Alle winkels … Dealer"), and the page's loaded dictionary returns the workbook values for Apply, All Bike Types, Product availability and the nearby phrase. The Italian and Dutch dropdowns have no Bike Hire Dock option because that shop's flag is off.
- SKIPPED. Date-picker Apply button and "As soon as possible" on screen: the picker renders only after a store is chosen, which needs the Geocoder the dev key lacks. The live German dictionary on `http://de.localhost:3000/find-a-store/test-ride` returns "Anwenden", "So bald wie möglich", "Produktverfügbarkeit" and "Nicht sicher".
- SKIPPED. Dealer email: a test-ride submission emails a real dealer, so it stays a human check.

**How to Test (Step-by-Step Smoke Check):**
1. **Happy Path**: On each of the six shops open Find a Store and read the Store Type list. It should match the table below. Choose "Test Rides" in the local language and search: the results are still test-ride shops.
2. **Result line**: Search a city on each of the six shops. German reads a bold number, then "Geschäfte in der Nähe von" and the address. Japanese reads a bold number, then the address, then "周辺の店舗". Switch to Grid View and check the same line there, including that a long address wraps cleanly.
3. **Corrected phrases**: The date picker button reads "Anwenden" on the German shop and "Appliquer" on the French one. "All Bike Types" reads "Alle Fahrradtypen" on the German shop. The Dutch store details heading reads "Productbeschikbaarheid". "As soon as possible" reads "So bald wie möglich" on the German shop and "できるだけ早く" on the Japanese one.
4. **Dealer email**: On the German shop, book a test ride with "So bald wie möglich" and "Nicht sicher" using a safe test address. The dealer email shows "So bald wie möglich" as the date and time and "Not Sure" as the bike.
5. **Edge Case**: On a shop with bike hire switched on, "Brompton Bike Hire Dock" stays English (V2). Choosing it still finds bike hire docks. On a store's details page, the ticked rows "Test rides" and "Workshop and servicing" under the translated "Services available" heading also stay English (V2).
6. **Regression Check (Untouched Flows)**: The UK, Belgium, Global, US and Singapore shops still read "Stores available near" with the address present, and their Store Type list stays English. `/find-a-store/stores/:id` behaves as before. Dutch "Not Sure" still reads "Onzeker", Spanish booking reads "Agenda una prueba de manejo", and Dutch Morning and Afternoon read "Ochtend" and "Middag". The contact-the-store form has no translated dropdown. Map and Grid labels stay as they are today.
7. **Multi-Market Note**: If a home-country search shows the empty-state message, the dev store service has no shop there; search London with Country set to United Kingdom, as in the first round.

| Store Type | DE | FR | ES | IT | NL | JA |
|---|---|---|---|---|---|---|
| All Stores | Alle Geschäfte | Tous les magasins | Todas las tiendas | Tutti i negozi | Alle winkels | すべての店舗 |
| Test Rides | Probefahrten | Essais | Pruebas | Prove su strada | Proefritten | 試乗 |
| Brompton Junction Store | Brompton Junction Geschäft | Magasin Brompton Junction | Tienda Brompton Junction | Negozio Brompton Junction | Brompton Junction-winkel | Brompton Junction 店 |
| Service Only | Nur Werkstatt | Atelier uniquement | Solo taller | Solo assistenza | Alleen werkplaats | メンテナンスのみ |
| Electric Bike Retailers | E-Bike-Händler | Revendeurs vélos électriques | Distribuidores de bicis eléctricas | Rivenditori bici elettriche | E-bikedealers | 電動アシスト自転車取扱店 |
| Gold Retailer | Gold-Händler | Revendeur Gold | Distribuidor Gold | Rivenditore Gold | Gold-dealer | ゴールド取扱店 |
| Retailer | Händler | Revendeur | Distribuidor | Rivenditore | Dealer | 取扱店 |
````

---

## 4. First build history (PR #1810, merged 4 November 2026)

```text
Branch: feature/BS-1461-find-a-store-translations
b2a1d1b6  feat(BS-1461): add Find a Store sheet phrases for six shops
ea69891a  (BS-1461): apply review copy fixes and drop dictionary spec      <- 14 phrases moved off the sheet
498125ac  Revert "(BS-1461): apply review copy fixes and drop dictionary spec"   <- Kamil's change request, 29 Oct
89ac964b  (BS-1461): remove findAStoreCopy dictionary spec                   <- Sindujan's request kept
e356c3bf  Merge branch 'dev'
e7b25e1f  (BS-1461): trigger PR sync
Merged:   524ef2c5 on dev, 4 November 2026
```

- 28 October: Asitha Navaratne asked about `:value="option"`, `Apply` / `Time`, and `available near`; all three were answered on the PR. Sindujan Krishnamoorthy asked to delete `findAStoreCopy.spec.ts`, and it was removed. The new `availableNearPlaceholder.spec.ts` is narrower (placeholder only, no wording), and the spec marks it as droppable if review objects again.
- 29 October: Kamil Stepien requested changes so the copy matched the sheet; the 14 review phrases were reverted and he approved on 4 November.
- 11 November: the merged copy was checked on the six dev shops plus uk-dev and be-dev; every check passed except the Dutch booking email, which would have emailed a real dealer.
- 12 November: QA failed the story on the English Store Type list (comment `473444`). This defect fix answers that.

## 5. Step 4b mutation probe (7 December 2026)

| Changed line | Mutant | Result |
| :--- | :--- | :--- |
| `StoreFinderForm.vue:58` `{{ $t(storeType.name) }}` | Back to `{{ storeType.name }}` | Killed: the store-type case fails ("Test Rides" instead of "Translated Test Rides") |
| `lang/ja.js:408` `{location} 周辺の店舗` | `{location}` removed | Killed: the `ja.js` placeholder case fails |
| `pages/StoreFinder/StoreFinder.vue:30` `{ location: … }` argument | Argument removed | Killed: the map view case fails (received "near"), the grid view case still passes |
| `pages/StoreFinder/StoreFinder.vue:55` `{ location: … }` argument | Argument removed | Killed: the grid view case fails (received "near"), the map view case still passes |
| Wording values in the nine language files | Not mutated | Language files are excluded from the probe; review and QA check the wording |

## 6. Notes

- `node scripts/check-contracts.mjs check BS-1461` flags no consumer: the built code matches contracts C1 and C2 as written.
- Review fix pass, 7 December 2026: B1 needed no code (grill G7 keeps `tests/unit/lang/`). B2 added `pages/StoreFinder/StoreFinder.spec.ts` (grill G6). The spec asked for one mount in grid view to render both result lines, but `StoreFinder.vue:21` renders the sidebar line only in map view and `:44` the grid line only in grid view, so the page spec mounts each view in its own case. `agent-tech-spec.md` section 9 now says so.
- Step 5b for the fix pass: SKIPPED. The pass adds one test file and changes no product file, so nothing new appears on screen; the earlier smoke on `61c051dd` above still describes the page.
- `origin/dev` moved to `8d9d049a` (BS-3802, #1842) after the review. It touches `lang/en.js` and `pages/TestRide/`, not `pages/StoreFinder/`; the branch was not moved, so expect a small `lang/en.js` merge.
- No `[DEBUG-BS-1461]` log line is in the diff. No endpoint or payload changed, so there is no Postman file.

## 7. Stage (UAT) promotion PR (prepared 2026-12-15)

**Why now**: QA (Udana Rathnayaka) passed BS-1461 on the DEV shops (FR, DE, IT, JP, NL, ES) and asked for the UAT merge in Jira comment `479179` on 14 December 2026. Jira already shows `80. UAT`, but the code is not on `stage`, so the UAT shops still show the English Store Type list and the old result line.

**What `stage` already has** (verified read-only, `brompton-vsf` `origin/stage` @ `873f76ae`, `origin/dev` @ `f3c56780`): the language-file values from PR #1810 reached `stage` inside Asitha's "Merging to stage" PR #1847 (`e3aec5e0`, 8 December 2026). None of the BS-1461 template or test changes did, and nothing from the defect fix PR #1843 did. A push to `stage` deploys the VSF Cloud `stage` instance (UAT) through `.github/workflows/deploy-vue-storefront-cloud.yml` (`STAGE_BRANCH: stage`).

**What the stage PR must carry**: the whole difference between `origin/stage` and `8381a9f8` (the #1843 merge) on the files below is BS-1461 only. Each file on `stage` equals the version just before BS-1461's change, and no other ticket touched them on `dev` between `b2a1d1b6^` and `8381a9f8`.

| File | From | Change |
| --- | --- | --- |
| `components/brompton/molecules/StoreFinderCF/StoreFinderContactFormField.vue` + `.spec.ts` | #1810 | Booking dropdown options shown through `$t(option)`, value stays English |
| `components/brompton/molecules/StoreFinderForm/StoreFinderForm.vue` + `.spec.ts` | #1810, #1843 | Bike type and Store Type labels shown through `$t(...)`, values stay English |
| `pages/StoreFinder/StoreFinder.vue` + `pages/StoreFinder/StoreFinder.spec.ts` | #1843 | Result line passes the address as `{location}` in map and grid view |
| `lang/{de,es,fr,it,ja,nl,en,en-US,en-SG}.js` | #1843 | Store-type keys, reviewed phrases, `available near {location}` |
| `tests/unit/lang/availableNearPlaceholder.spec.ts` | #1843 | Placeholder lock for all nine files |

**Merge danger**: the language files and `StoreFinder.vue` must ship together. `stage` renders `$t('available near')` followed by the address; if the new values (`available near {location}`) land without the template change, every shop shows a literal `{location}`.

**Recommended route (no conflicts)**: take the 16 files exactly as they were at `8381a9f8`, which adds only BS-1461's changes on top of `stage`. Cherry-picking (`b2a1d1b6 ea69891a 498125ac 89ac964b aee327e4 78775b14`) also works but will conflict in the language files, where #1847 already applied #1810's lines among other tickets' keys, and `89ac964b` deletes a spec that is not on `stage`.

Run in `brompton-vsf`, one at a time:

1. `git fetch --all --prune`
2. `git switch -c feature/BS-1461-stage origin/stage`
3. `git checkout 8381a9f8 -- components/brompton/molecules/StoreFinderCF/StoreFinderContactFormField.vue components/brompton/molecules/StoreFinderCF/StoreFinderContactFormField.spec.ts components/brompton/molecules/StoreFinderForm/StoreFinderForm.vue components/brompton/molecules/StoreFinderForm/StoreFinderForm.spec.ts pages/StoreFinder/StoreFinder.vue pages/StoreFinder/StoreFinder.spec.ts lang/de.js lang/es.js lang/fr.js lang/it.js lang/ja.js lang/nl.js lang/en.js lang/en-US.js lang/en-SG.js tests/unit/lang/availableNearPlaceholder.spec.ts`
4. `git diff --cached --stat origin/stage` — expect exactly these 16 files. Stop if any other file appears.
5. `yarn jest components/brompton/molecules/StoreFinderForm components/brompton/molecules/StoreFinderCF pages/StoreFinder tests/unit/lang tests/unit/composables/useStoreFinder`
6. Commit, push `feature/BS-1461-stage`, open the PR below into `stage`.

### Copy-ready stage PR

````markdown
Title: [BS-1461] - Add missing translations to VSF language file for find a store - Stage
Base:  stage   Head: feature/BS-1461-stage

## Summary (BS-1461)
- **Jira Ticket**: [https://brompton.atlassian.net/browse/BS-1461](https://brompton.atlassian.net/browse/BS-1461)
- **Parent Epic**: [https://brompton.atlassian.net/browse/BS-1443](https://brompton.atlassian.net/browse/BS-1443)
- **What Changed**:
  - Promotes BS-1461 from `dev` to `stage` for UAT. QA (Udana Rathnayaka) passed it on DEV on 2026-12-14 (FR, DE, IT, JP, NL and ES shops) and asked for the UAT merge.
  - Carries both BS-1461 PRs from `dev`: #1810 (first build) and #1843 (Store Type defect fix and the reviewed finder phrases). The 16 files are taken as they were at `8381a9f8`, the #1843 merge on `dev`, so the BS-1461 code on `stage` is now identical to `dev`.
  - Find a Store (`StoreFinderForm.vue`) shows the Bike Type and Store Type dropdown labels through `$t(...)`, and the booking form (`StoreFinderContactFormField.vue`) does the same for its select options. The option values stay English, so filtering and the booking payload do not change.
  - The result line (`pages/StoreFinder/StoreFinder.vue`, map view and grid view) passes the searched address into `available near` as `{location}`, so each language file decides where the address goes (Japanese puts it first: `{location} 周辺の店舗`).
  - Language files: the store-type keys and corrected phrases from David Tidy's workbook (Jira, 2026-12-01) in `de`, `es`, `fr`, `it`, `ja` and `nl`, and `available near {location}` in `en`, `en-US` and `en-SG`.
  - Already on `stage`: #1810's language values arrived with "Merging to stage" #1847 (`e3aec5e0`). Its template and test changes did not, so they ship here.
- **AC deviations**: Unchanged from `dev`. Labels with no line in the translation sheet stay English (Map, Grid, Store Details, the country list, the Bloomreach article under the map, the marketing tick box).

## System Invariants & Shared Callers Verified
- [x] Only the 16 BS-1461 files differ from `stage` (`git diff --stat origin/stage origin/feature/BS-1461-stage`: 16 files, +252 / -33), and each matches `dev` at `8381a9f8`.
- [x] Dropdown values stay English, so `useStoreFinder` filtering by store type and bike type, and the test-ride booking request, receive the same values as before.
- [x] The language files and the `StoreFinder.vue` template ship together. If the `{location}` values went out without the template change, every shop would show a literal `{location}`.
- [x] Multi-market behaviour: the six translated shops take the new wording, and the English shops change only from "available near" + address to the same text through the placeholder.
- [x] Zero raw or hashed customer PII added to GTM `dataLayer`.

## Merge Danger
- **Door**: `Two-way`. Reverting this PR restores the English dropdown labels and the old result line. No CMS, config, env, data, or external-system change ships with it.
- **Blast radius**: `/find-a-store` and the test-ride booking form on all 11 storefronts (copy only). The Randem store data is read, not changed.

## Verifier Loop Results (Unit Tests & Linters)
- [x] `yarn jest` on `StoreFinderForm`, `StoreFinderCF`, `pages/StoreFinder`, `tests/unit/lang` and `tests/unit/composables/useStoreFinder` on `feature/BS-1461-stage`: 11 suites, 119/119 tests pass.
- [x] New on `stage`: `pages/StoreFinder/StoreFinder.spec.ts` (result line in map and grid view) and `tests/unit/lang/availableNearPlaceholder.spec.ts` (all nine language files keep `{location}`).
- [ ] Lint: not run on `feature/BS-1461-stage` (it passed on `dev` for #1843; the files are identical).
- [x] Browser check: QA passed the same code on DEV on 2026-12-14. It was not re-smoked locally on `stage`.
````
