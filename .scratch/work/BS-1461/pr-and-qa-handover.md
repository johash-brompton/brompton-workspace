# `BS-1461` — Pull Request & QA Handover (`pr-and-qa-handover.md`)

> **Human-Controlled Git Rule**: Agents never run `git commit`, `git push`, or `gh pr create`. Use the copy-ready blocks below when you create your PR and hand the ticket over to QA.
>
> **Status (re-read from PR #1810 on 10 November 2026)**: merged to `dev` on 4 November 2026 as `524ef2c5`, after Kamil Stepien approved. The merged copy matches the translation sheet `Test ride simple translations.xlsx`. The review wording from commit `ea69891a` (for example German "Alle Modelle") was reverted in `498125ac` and never reached `dev`. `tests/unit/lang/findAStoreCopy.spec.ts` was removed again in `89ac964b` and is absent from `dev`.
>
> **Browser check (11 November 2026)**: the merged copy was checked on the dev shops and every check passed. The only check not run is the submitted Dutch booking and its dealer email. Section 4 has the results.

---

## 1. Branch & Commit History (PR #1810)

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

### Review timeline

1. 28 October: Asitha Navaratne asked about `:value="option"`, `Apply` / `Time`, and `available near`. All three were answered on the PR.
2. 28 October: Sindujan Krishnamoorthy asked to delete `findAStoreCopy.spec.ts`. The file is removed.
3. 28 October: Kamil Stepien's first review suggested copy fixes. They were applied in `ea69891a`.
4. 29 October: Kamil requested changes. The copy has to match the sheet, so the 14 phrases from `ea69891a` had to be put back. David Tidy confirmed the sheet as correct (Jira comment `471942`, 4 November).
5. 4 November: the 14 phrases were reverted and Kamil approved. The store-type dropdown stays English until the odd sheet cells are confirmed, and this does not block the story.

---

## 2. Copy-Ready Pull Request Description (as merged)

````markdown
## Summary (BS-1461)
- **Jira Ticket**: [https://brompton.atlassian.net/browse/BS-1461](https://brompton.atlassian.net/browse/BS-1461)
- **Parent Epic**: [https://brompton.atlassian.net/browse/BS-1443](https://brompton.atlassian.net/browse/BS-1443)
- **What Changed**:
  - German, French, Spanish, Italian, Dutch, and Japanese Find a Store pages take their labels from the translation sheet. The result line is a bold count, then the sheet's nearby phrase, then the address.
  - The bike-type list shows the translated name, and search still receives the English filter id.
  - Book a Test Ride shows the translated bike choice. The last choice still sends the English words Not Sure with the request.
  - The copy follows the sheet exactly, as Kamil's review of 29 October asked. The wording suggested in the earlier review was reverted.
  - `tests/unit/lang/findAStoreCopy.spec.ts` is removed. No unit test now reads the language files, so wording changes are checked in review and in the browser.

## System Invariants & Shared Callers Verified
- [x] Untouched callers (`/find-a-store`, `StoreFinderDetails.vue`, etc.) verified unbroken.
- [x] Multi-market behavior checked across all 11 storefronts (`storefronts.config.ts`).
- [x] Zero raw or hashed customer PII added to GTM `dataLayer`.

## Verifier Loop Results (Unit Tests & Linters)
- [x] Baseline locking tests passed: `StoreFinderForm.spec.ts`, `StoreFinderContactFormField.spec.ts`, `StoreFinderDateTimePicker.spec.ts`, `StoreFinderBTRF.spec.ts`, `StoreFinderDetails.spec.ts`, `tests/unit/composables/useStoreFinder/helpers.spec.ts`
- [x] New unit tests added & passing: bike-type case in `StoreFinderForm.spec.ts`, booking-option case in `StoreFinderContactFormField.spec.ts`. The dictionary spec is removed.
- [x] Linter & TypeScript checks passed.
- [ ] Browser check of the merged sheet copy: not recorded. The local smoke on `b2a1d1b6` used the same sheet wording, but the result line, booking form, and store details were never rendered locally, because the development store data returned no displayable shop.
````

---

## 3. Copy-Ready Jira `@QA` Handover Comment

````markdown
### Ready for QA — BS-1461 (merged to dev, 524ef2c5)

**What was built:**
- A shopper in Germany, France, Spain, Italy, the Netherlands, or Japan sees Find a Store labels from the translation sheet, with a bold count and the nearby phrase before the address.
- The copy matches the sheet exactly. The nearby phrase has no linking word, so the German line reads "3 Händler in der Nähe London, UK". That is the sheet wording, not a bug.
- The bike-type filter shows the translated name and still narrows the list to that bike line.
- Book a Test Ride shows the translated bike choice, and the request keeps the English bike name.

**Environment / Config / Bloomreach Dependencies:**
- No new configuration. The article under the map and the marketing tick box stay in Bloomreach.
- Dev shops: https://de-dev.brompton.com/find-a-store, and the same path on fr-dev, es-dev, it-dev, nl-dev, jp-dev, and uk-dev.

**Expected copy on dev:**

| Label | DE | FR | ES | IT | NL | JA |
|---|---|---|---|---|---|---|
| Nearby phrase | Händler in der Nähe | Magasins à proximité | Tiendas disponibles cerca | Negozi disponibili nelle vicinanze | Nabije beschikbare winkels | お近くの店舗 |
| All Bike Types | Alle Bike Typen | Tous les modèles | Todos modelos de bicicletas | Tutti modelli di bici | Alle fietstypes | すべてのモデル |
| Book a Test Ride | Probefahrt buchen | Réserver un essai | Agenda una prueba de manejo | Prenota un test ride | Boek een testrit | 試乗を予約する |
| Apply | Anfragen | Confirmer | Confirmar | Confermare | Bevestig | 申し込む |
| Not Sure | Nicht sicher | Je ne sais pas | No estoy seguro | Non sono sicuro | Onzeker | 未定 |

**How to Test (Step-by-Step Smoke Check):**
1. **Result line**: On each of the six shops, search a place that has stores. Confirm a bold number, then the nearby phrase from the table, then the address.
2. **Bike-type filter**: The first option matches the table. Choosing C Line still returns C Line shops.
3. **Booking form**: On the Dutch shop, choose "Onzeker" and submit a test request. The dealer email and `bike_type` still say "Not Sure". The Dutch store details show "Product beschikbaarheid" and "Diensten beschikbaar". Morning is "Ochtend" and Afternoon is "Middag". On the Italian shop the date picker button reads "Confermare". On the Japanese shop "As soon as possible" reads "最短でのご案内を希望".
4. **Regression**: The UK shop, and Belgium which shares that English file, keep the English finder labels. `/find-a-store/stores/:id` behaves as before. The store-type list stays English on every shop ("All Stores", "Test Rides"). Map and Grid stay as they are.
5. **If a search shows "Entschuldigung!"** with no results, try another location before raising a bug. The development store data has returned no displayable shop for some searches.
````

---

## 4. Browser Verification on Dev (11 November 2026)

The merged copy (`524ef2c5`) was checked on de-, fr-, es-, it-, nl-, jp-, uk- and be-dev in a browser. This closes the "Browser check of the merged sheet copy: not recorded" line in section 2, except for the booking submission described at the end of this section.

### How the search was run

Clicking the search button with the pre-filled city does nothing. The form searches only a place picked from the Google suggestion list. The dev store service returns an empty list for German searches, for example Hamburg (`dev-api.randemretail.online/public/api/distance/nearby?…latitude=53.5488…` returned `[]`), so each shop shows its empty-state message for a home-country search. Every search below therefore set **Country** to **United Kingdom**, typed **London**, picked the suggestion, and then searched. Each shop returned 25 shops.

### Results

| Check | DE | FR | ES | IT | NL | JA |
|---|---|---|---|---|---|---|
| Result line | **25** Händler in der Nähe London, Vereinigtes Königreich | **25** Magasins à proximité Londres, Royaume-Uni | **25** Tiendas disponibles cerca Londres, Reino Unido | **25** Negozi disponibili nelle vicinanze Londra, Regno Unito | **25** Nabije beschikbare winkels Londen, Verenigd Koninkrijk | **25** お近くの店舗 イギリス ロンドン |
| First bike-type option | Alle Bike Typen | Tous les modèles | Todos modelos de bicicletas | Tutti modelli di bici | Alle fietstypes | すべてのモデル |
| Book a Test Ride | Probefahrt buchen | Réserver un essai | Agenda una prueba de manejo | Prenota un test ride | Boek een testrit | 試乗を予約する |
| Date picker Apply | Anfragen | Confirmer | Confirmar | Confermare | Bevestig | 申し込む |
| Not Sure option (shown text, `value`) | Nicht sicher, `Not Sure` | Je ne sais pas, `Not Sure` | No estoy seguro, `Not Sure` | Non sono sicuro, `Not Sure` | Onzeker, `Not Sure` | 未定, `Not Sure` |

The count in each result line is a `<b>` element rendered at `font-weight: 700`. The Japanese address order ("イギリス ロンドン") comes from Google's place name, not from the language file.

- **Bike-type filter (NL)**: the store service returned 25 London shops. Only Brompton Junction Covent Garden has `C_Line_Dealer__c = "true"`. Choosing C Line shows "1 Nabije beschikbare winkels…" and lists only that shop. When C Line is chosen, search receives the id `C_Line_Dealer__c`, and the first option's id is `*`.
- **Dutch store details** (`/find-a-store/stores/0ebaf12b-f777-4d0d-8075-bbd2d7ec7a31`): the page shows "Product beschikbaarheid" and "Diensten beschikbaar". After a date is picked, the time list offers "Ochtend" and "Middag".
- **Japanese "As soon as possible"**: the tick box reads "最短でのご案内を希望".
- **Regression**:
  - The UK shop shows "**25 Stores** available near London, UK" with "All Bike Types" and "SEARCH".
  - The Belgian shop (`lang="en"`) shows "All Bike Types" and "SEARCH".
  - The store-type list stays English ("All Stores", "Test Rides", …) on every shop.
  - Grid View and Map View switch correctly.
  - The store details route loaded on all six shops.

### Not run

**Submitting a Dutch "Onzeker" booking and reading the dealer email.** The only London shops that take test rides have the dealer addresses of a personal Gmail account (Covent Garden) and a real Evans Cycles Brighton mailbox. Submitting would email a real person. The `<option>` value was confirmed as `Not Sure`, and the form submits that value. Confirming the email itself still needs someone with access to that inbox, or a dev store with a safe test address.

### Seen in passing, not part of BS-1461

The UK finder page's browser tab title is "| Brompton UK", with no "Find a Store". The other shops show "Find a Store | Brompton …".
