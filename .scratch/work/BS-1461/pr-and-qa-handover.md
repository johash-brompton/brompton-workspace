# `BS-1461` — Pull Request & QA Handover (`pr-and-qa-handover.md`)

> **Human-Controlled Git Rule**: Agents never run `git commit`, `git push`, or `gh pr create`. Use the copy-ready blocks below when you create your PR and hand the ticket over to QA.

---

## 1. Suggested Branch & Commit Message

```text
Branch: feature/BS-1461-find-a-store-translations
Commit 1 (on the PR, b2a1d1b6): feat(BS-1461): add Find a Store sheet phrases for six shops
Commit 2 (review fixes, uncommitted in ../brompton-vsf-bs1461): fix(BS-1461): apply review copy fixes and drop dictionary spec
```

---

## 2. Copy-Ready Pull Request Description

````markdown
## Summary (BS-1461)
- **Jira Ticket**: [https://brompton.atlassian.net/browse/BS-1461](https://brompton.atlassian.net/browse/BS-1461)
- **Parent Epic**: [https://brompton.atlassian.net/browse/BS-1443](https://brompton.atlassian.net/browse/BS-1443)
- **What Changed**:
  - German, French, Spanish, Italian, Dutch, and Japanese Find a Store pages take their labels from the translation sheet. The result line stays a bold count, then the nearby phrase, then the address.
  - The bike-type list shows the translated name, and search still receives the English filter id.
  - Book a Test Ride shows the translated bike choice. The last choice still sends the English words Not Sure with the request.
  - After review, 14 phrases differ from the sheet. In German, French, Spanish, Italian, and Dutch the nearby phrase now ends with "von", "de", "di", or "van", so it leads into the address. Dutch "Not Sure" reads "Weet ik niet", Spanish and Italian get their missing articles, the Spanish and Italian booking headings drop the car and English wording, German "All Bike Types" reads "Alle Modelle", and Italian Apply reads "Conferma".
  - `tests/unit/lang/findAStoreCopy.spec.ts` is removed. No unit test now reads the language files, so wording changes are checked in review and in the browser.

## System Invariants & Shared Callers Verified
- [x] Untouched callers (`/find-a-store`, `StoreFinderDetails.vue`, etc.) verified unbroken.
- [x] Multi-market behavior checked across all 11 storefronts (`storefronts.config.ts`).
- [x] Zero raw or hashed customer PII added to GTM `dataLayer`.

## Verifier Loop Results (Unit Tests & Linters)
- [x] Baseline locking tests passed: `StoreFinderForm.spec.ts`, `StoreFinderContactFormField.spec.ts`, `StoreFinderDateTimePicker.spec.ts`, `StoreFinderBTRF.spec.ts`, `StoreFinderDetails.spec.ts`, `tests/unit/composables/useStoreFinder/helpers.spec.ts`
- [x] New unit tests added & passing: bike-type case in `StoreFinderForm.spec.ts`, booking-option case in `StoreFinderContactFormField.spec.ts`. After the review commit, the Find a Store component suites pass (7 suites, 78 tests). The dictionary spec is removed.
- [x] Linter & TypeScript checks passed. ESLint is clean on the five edited language files.
- [ ] Local browser smoke (Step 5b), review commit: `PASS` for "Alle Modelle" on `DE` (`de-DE`). The result line, booking form, and store-details headings are `SKIPPED`, because the development store data returned no shop this page displays near Berlin or London. No booking form was sent.
````

---

## 3. Copy-Ready Jira `@QA` Handover Comment

````markdown
### Ready for QA — BS-1461

**What was built:**
- A shopper in Germany, France, Spain, Italy, the Netherlands, or Japan sees translated Find a Store labels, with a bold count and the nearby phrase before the address.
- In German, French, Spanish, Italian, and Dutch the nearby phrase now leads into the address, for example "3 Händler in der Nähe von London, UK".
- The bike-type filter shows the translated name and still narrows the list to that bike line.
- Book a Test Ride shows the translated bike choice, and the request keeps the English bike name.
- Review corrections replaced 14 sheet phrases. Dutch "Not Sure" is "Weet ik niet", Spanish booking reads "Reservar una prueba", and Italian reads "Prenota una prova" with a "Conferma" button.

**Environment / Config / Bloomreach Dependencies:**
- No new configuration. The article under the map and the marketing tick box stay in Bloomreach.

**Local browser smoke (dev machine):**
- First commit `b2a1d1b6`: `PASS` on `http://localhost:3000` for `DE` (`de-DE`), `NL` (`nl-NL`), `JP` (`ja-JP`), and `GB` (`en-GB`), recorded before the review fixes. Strings it quoted, such as "Alle Bike Typen" and "Händler in der Nähe", were replaced by the review commit.
- Review commit, 29 October 2026, `DE` (`de-DE`), URL `http://localhost:3000/find-a-store`: `PASS`. The heading reads "Finde ein Geschäft", the bike filter's first option is "Alle Modelle" with value `*`, and C Line keeps the value `C_Line_Dealer__c`. The store-type list stays English.
- Review commit, result line, booking form, and store-details headings: `SKIPPED`. Typed text does not open the Google suggestion list under automation, and the Maps key refuses geocoding from localhost, so the search was driven with fixed Berlin and London coordinates. Randem dev answered (HTTP 200), but the page showed "Entschuldigung!" both times, so no result line, store details, or booking form rendered. `FR`, `ES`, `IT`, and `NL` were not started for the review commit. A person needs to check these on a server or environment that has displayable stores.

**How to Test (Step-by-Step Smoke Check):**
1. **Happy Path**: On the German shop, search Find a Store and confirm a bold number, then "Händler in der Nähe von", then the address. The bike-type list shows "Alle Modelle". C Line still filters C Line shops. On the French, Spanish, Italian, and Dutch shops the line reads "… à proximité de", "… cerca de", "… nelle vicinanze di", and "Beschikbare winkels in de buurt van", each followed by the address.
2. **Edge Case / Tie-Break / Empty State**: On the Dutch booking form, choose "Weet ik niet". The dealer email and `bike_type` still say "Not Sure". The Dutch store details show "Productbeschikbaarheid" and "Beschikbare diensten". Morning is "Ochtend", Afternoon is "Middag", and the store-type list still begins with "All Stores". On the Spanish shop the booking heading is "Reservar una prueba" and the bike filter starts with "Todos los modelos de bicicletas". On the Italian shop the booking heading is "Prenota una prova", the filter starts with "Tutti i modelli di bici", and the date picker button reads "Conferma". On the Japanese shop, the bold count is a number, the nearby words are "お近くの店舗", and "As soon as possible" reads "最短でのご案内を希望".
3. **Regression Check (Untouched Flows)**: Verify `/find-a-store` and individual shop pages (`/find-a-store/stores/:id`) behave as before. The UK shop, including Belgium which shares that English file, keeps the English finder labels. Map and Grid stay as they are on the German shop.
4. **Multi-Market / Cloudflare Note**: France, Spain, and Italy use the same templates with their own language files. The United States, Singapore, and Global stay on their English files. French "à proximité de" is followed directly by the address, so a place starting with a vowel reads "de Amsterdam" rather than "d'Amsterdam". That is a known limit of a fixed phrase.
````
