# `BS-1461` — Product Owner Questions (`po-questions.md`)

> **Dashboard Copy Block**: Copy **only** the fenced block below into Jira or Slack for the Product Owner. It contains zero internal variable names or file paths and includes only genuine Bucket B (Feasibility) and Bucket C (Contradiction) questions that could not be self-resolved via Rungs 1–6 of the Ponytail Ladder.

---

## Copy-Ready Block for Jira / Product Owner

````markdown
@David Tidy thank you for confirming the translation sheet. Three small decisions remain before we finish BS-1461.

1. Store-type dropdown (All Stores, Test Rides, Junction, Service Only, Electric Bike Retailers, Gold Retailer, Retailer). The sheet has a column for these. BS-1544, which covers the same list, was parked on 9 September 2026.
   - Reading A: translate the dropdown on this story using the sheet cells you confirmed, including the Dutch "Namiddag" for All Stores.
   - Reading B: leave the dropdown in English here and translate it when BS-1544 restarts.
   - Customer effect: with A, German, French, Italian, Japanese, Dutch, and Spanish shoppers see the dropdown in their language. With B, they see it in English until BS-1544 is done.
   - If we hear nothing, we will go with B, because BS-1544 has no acceptance criteria.

2. Three labels that are on the page but not in the sheet: "Brompton Bike Hire Dock" (a store-type option), "Workshop and servicing", and "Test rides" (both on the store details). Please send the wording for the six languages, or confirm they can stay in English. If we hear nothing, they stay in English.

3. Wording for the "available near" line and 13 other phrases. In review on 28 October 2026, we changed these from the sheet so they read naturally. For example, the German line ends "Händler in der Nähe von" so it flows into the address, where the sheet says "Händler in der Nähe".
   - Reading A: use the sheet wording exactly as you confirmed it.
   - Reading B: keep the reviewed wording, which differs from the sheet in German, French, Spanish, Italian, and Dutch.
   - Customer effect: with A, the address follows the phrase with no linking word. With B, the line reads as a sentence, but the text no longer matches the sheet.
   - If we hear nothing, we will go with A, because you confirmed the sheet as correct.
````

---

## Internal Engineering Evidence & Fallback Notes (Do Not Copy into Jira)

### Jira delta of 4 November 2026 (`/sync-ticket`)

Kamil Stepien's comment `471184` (29 October 2026) asked David Tidy to confirm three labels that are in the code and not in the sheet (Brompton Bike Hire Dock, Workshop and servicing, Test rides) and four sheet cells that looked wrong (Dutch All Stores `Namiddag`, Italian Electric Bike Retailers `Rivendiri Electric`, Dutch Electric Bike Retailers `Electric Only`, Japanese Electric Bike Retailers blank). Kamil's comment `471942` (4 November 2026) reports that David believes every translation in the sheet is correct, and tells Johash Perera to implement the changes per the sheet. It does not answer the three code-only labels. It does not say whether the store-type column belongs to this story or to parked BS-1544. It does not mention the 14 phrases changed after the PR #1810 review.

- **Question 1 default (Reading B)**: The 26 October 2026 reason for skipping the store-type list was that the sheet cells looked wrong. David has now confirmed those cells, so that reason is gone. The other reason stays: BS-1544 has no acceptance criteria and is parked. This sync did not read the sheet (an external Google Sheets read was not authorised in this session), so no store-type wording is copied into the spec. If Product picks Reading A, re-read the sheet column first, and add `$t(storeType.name)` with the English `:value` kept so `getFilteredStores` still matches `Level__c`.
- **Question 2 default**: The three labels are not in the sheet, and David's confirmation covers sheet cells only. Do not invent wording.
- **Question 3 default (Reading A)**: This reverses the 29 October 2026 developer decision to accept the review on PR #1810. The newer, explicit Product instruction is to implement per the sheet, so the default restores the sheet wording on the 14 `REVIEW` cells in `agent-tech-spec.md` section 4. The developer may keep the reviewed wording instead. If so, record that David's confirmation covers the sheet and not the reviewed phrases.

### Decision recorded (26 October 2026): use this if a concern is raised later

The developer closed Question 1 on 26 October 2026. This story updates the phrases the translation sheet already lists, on the German, French, Italian, Japanese, Dutch, and Spanish shops. The acceptance criteria added on 1 September 2026 still say the copy is entirely in the local language. The sheet does not cover every label, and it leaves some labels in English. The store-type list belongs to BS-1544, which Kamil Stepien moved to the parking lot on 9 September 2026. This is a developer scope decision, not a Product confirmation.

If Product, QA, or a reviewer later says the page is still partly in English, this paragraph is the record of why. The labels left in place, and the sheet cells that must not be pasted, are listed in `agent-tech-spec.md` section 5. The Dutch All Stores cell `Namiddag` is the main bad cell. `jira-tech-analysis.md` and `agent-tech-spec.md` build this sheet scope. The earlier note of 22 October 2026 said the same fallback while the question stayed open. This note closes it.

### Why Bucket A Items Were Filtered Out (Not Asked Above)

- **English shops**: Acceptance criteria of 1 September 2026 name Germany, France, Italy, Japan, the Netherlands, and Spain. `i18n.config.ts:41-45` maps Belgium `en-BE` to `en.js`. Global uses `en-GB`. The sheet's English USA column matches the English column where it is filled. Blank USA cells must not wipe `en-US.js`.
- **Try Brompton**: Sindujan Krishnamoorthy, 7 July 2026, could not find a render. Acceptance criteria added 1 September 2026 do not mention it. The only hit is `integrations/src/testRide/testRideService.ts:73`, the Engage campaign name `Try Brompton Test Ride Dealer Email`. The Japanese sheet cell is still English. Do not add the key.
- **Split result count**: Same comment asks to keep the bold count and "available near" separate. Fallback sets `Store count` to `{n}` and `available near` to the sheet phrase: DE `Händler in der Nähe`, FR `Magasins à proximité`, ES `Tiendas disponibles cerca`, IT `Negozi disponibili nelle vicinanze`, NL `Nabije beschikbare winkels`, JA `お近くの店舗`. This also replaces the Japanese value `近くの在庫あり` (stock nearby) and the Japanese count `店舗数`, which does not interpolate `{n}`.
- **Morning and Afternoon**: All six files already match the sheet, including NL `Ochtend` and `Middag`. `StoreFinderDateTimePicker.spec.ts` locks that pair. The picker uses the last whitespace-separated word as the time (`StoreFinderBTRF.vue:194-196`). These sheet values are single tokens. Do not edit the keys.
- **Product names**: Sheet keeps `A Line`, `C Line`, `P Line`, `T Line`, `G Line`, and the electric line names. Blank Japanese cells must not be written as empty strings. A missing key falls back to the key text via `fallbackLocale: 'en-GB'` (`i18n.config.ts:63`).
- **Out of sheet on the Japanese file**: `lang/ja.js:83-84` swaps First Name (`姓`) and Last Name (`名`). `lang/ja.js:447` uses the validation sentence as the Message label. Leave both.
- **Not in the sheet**: Bloomreach `marketingSignUpCheckboxLabel`, the English `storeFinderCountries` list, and the missing key `Use my current location`.

### Technical Mapping for Each Open Question

- **Question 1 Technical Impact** (closed 26 October 2026; build the sheet scope):
  - **Approved scope (former Option A)**: Edit `lang/de.js`, `lang/fr.js`, `lang/es.js`, `lang/it.js`, `lang/nl.js`, and `lang/ja.js` for keys the templates already call. Use the code key spelling, not the sheet's lowercase variant: `Preferred Date and Time`, `Book a Test Ride`, `All Bike Types`, `Not Sure`, `Product availability:`, `Services available:`. Pass bike-type display through `$t(bikeType.name)` in `StoreFinderForm.vue` while `:value` stays `bikeType.value`. In `StoreFinderContactFormField.vue`, show `$t(option)` and set `:value="option"` so the dealer email and `book_a_test_ride_form.bike_type` stay English (`StoreFinderBTRF.vue:204` and `:249`). That keeps BS-2503 (parked dealer-email translation) untouched. Do not `$t` `storeType.name`. `StoreFinderForm.spec.ts` does not assert the option text. `StoreFinderDateTimePicker.spec.ts` mocks i18n and already expects the Dutch morning and afternoon words.
  - **If a later concern reopens the whole page (former Option B)**: Everything in Option A, plus `$t(storeType.name)` with `:value` still the English name so `getFilteredStores` keeps matching `Level__c`. Do not build that until Product sends replacement copy. Known bad sheet cells to reject as-is: NL All Stores = `Namiddag` (afternoon); NL Electric Bike Retailers = `Electric Only`, which is a different accreditation enum (`StoreAccreditationLevel.ELECTRIC_ONLY`) and is not a dropdown row; IT Electric Bike Retailers = `Rivendiri Electric`; several DE/IT/NL/JA cells left as `Service Only`; JA electric model cells blank; Brompton Bike Hire Dock is in the dropdown (`assets/index.ts:235-238`) and in BS-1544, and it is absent from this sheet. Service item labels `Test rides` and `Workshop and servicing` come from `ATTRIBUTE_META_CONFIG` (`types/index.ts:51-52`) and are not passed through `$t`. The Bloomreach block `find-a-store-page-container` (`StoreFinder.vue:85`) is a content edit, not a dictionary edit. This refinement did not read that document.
