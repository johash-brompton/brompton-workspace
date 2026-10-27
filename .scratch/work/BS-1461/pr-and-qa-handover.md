# `BS-1461` — Pull Request & QA Handover (`pr-and-qa-handover.md`)

> **Human-Controlled Git Rule**: Agents never run `git commit`, `git push`, or `gh pr create`. Use the copy-ready blocks below when you create your PR and hand the ticket over to QA.

---

## 1. Suggested Branch & Commit Message

```text
Branch: feature/BS-1461-find-a-store-translations
Commit: feat(BS-1461): add Find a Store sheet phrases for six shops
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

## System Invariants & Shared Callers Verified
- [x] Untouched callers (`/find-a-store`, `StoreFinderDetails.vue`, etc.) verified unbroken.
- [x] Multi-market behavior checked across all 11 storefronts (`storefronts.config.ts`).
- [x] Zero raw or hashed customer PII added to GTM `dataLayer`.

## Verifier Loop Results (Unit Tests & Linters)
- [x] Baseline locking tests passed: `StoreFinderForm.spec.ts`, `StoreFinderContactFormField.spec.ts`, `StoreFinderDateTimePicker.spec.ts`, `StoreFinderBTRF.spec.ts`, `StoreFinderDetails.spec.ts`, `tests/unit/composables/useStoreFinder/helpers.spec.ts`
- [x] New unit tests added & passing: `tests/unit/lang/findAStoreCopy.spec.ts`, bike-type case in `StoreFinderForm.spec.ts`, booking-option case in `StoreFinderContactFormField.spec.ts` (7 suites, 94 tests)
- [x] Linter & TypeScript checks passed.
- [x] Local browser smoke (Step 5b): `PASS` on `http://localhost:3000` for `DE` (`de-DE`), `NL` (`nl-NL`), `JP` (`ja-JP`), and `GB` (`en-GB`). No booking form was sent.
````

---

## 3. Copy-Ready Jira `@QA` Handover Comment

````markdown
### Ready for QA — BS-1461

**What was built:**
- A shopper in Germany, France, Spain, Italy, the Netherlands, or Japan sees the sheet wording on Find a Store, with a bold count and the nearby phrase before the address.
- The bike-type filter shows the translated name and still narrows the list to that bike line.
- Book a Test Ride shows the translated bike choice, and the request keeps the English bike name.

**Environment / Config / Bloomreach Dependencies:**
- No new configuration. The article under the map and the marketing tick box stay in Bloomreach.

**Local browser smoke (dev machine):**
- `PASS`. URL `http://localhost:3000`. One language per server restart.
- `DE` loads `de-DE`. A London search showed a bold `25`, then "Händler in der Nähe", then "London, UK". The bike list showed "Alle Bike Typen". C Line kept the label "C Line" and the value `C_Line_Dealer__c`, and the list narrowed to one shop. On the Covent Garden booking form, "Nicht sicher" is the label and the option value stays `Not Sure`. Grid View and Map View stayed in English. The form was not sent.
- `NL` loads `nl-NL`. The store-type list begins with "All Stores". After a date is chosen, the time list is "Ochtend" and "Middag".
- `JP` loads `ja-JP`. A London search showed a bold `25`, then "お近くの店舗", then "London, UK". "A Line" stays "A Line". "As soon as possible" reads "最短でのご案内を希望".
- `GB` loads `en-GB`. The finder heading, "All Bike Types", "All Stores", Grid View, and Map View stay English. The German, Dutch, and Japanese nearby phrases are absent.

**How to Test (Step-by-Step Smoke Check):**
1. **Happy Path**: On the German shop, search Find a Store and confirm a bold number, then "Händler in der Nähe", then the address. The bike-type list shows "Alle Bike Typen". C Line still filters C Line shops.
2. **Edge Case / Tie-Break / Empty State**: On the German booking form, choose "Nicht sicher". The dealer email and `bike_type` still say "Not Sure". On the Dutch shop, Morning is "Ochtend", Afternoon is "Middag", and the store-type list still begins with "All Stores". On the Japanese shop, the bold count is a number, the nearby words are "お近くの店舗", and "As soon as possible" reads "最短でのご案内を希望".
3. **Regression Check (Untouched Flows)**: Verify `/find-a-store` and individual shop pages (`/find-a-store/stores/:id`) behave as before. The UK shop, including Belgium which shares that English file, keeps the English finder labels. Map and Grid stay as they are on the German shop.
4. **Multi-Market / Cloudflare Note**: France, Spain, and Italy use the same templates with their own language files. The United States, Singapore, and Global stay on their English files.
````
