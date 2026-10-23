# `BS-1461` — Product Owner Questions (`po-questions.md`)

> **Dashboard Copy Block**: Copy **only** the fenced block below into Jira or Slack for the Product Owner. It contains zero internal variable names or file paths and includes only genuine Bucket B (Feasibility) and Bucket C (Contradiction) questions that could not be self-resolved via Rungs 1–6 of the Ponytail Ladder.

---

## Copy-Ready Block for Jira / Product Owner

````markdown
## Questions for Product (BS-1461)

I've reviewed BS-1461 against the Find a Store improvements feature, the translation sheet, and the page as it works today. One point still describes two different outcomes for the customer. Could you confirm which behaviour you want so we can build from one version?

### 1. How much of Find a Store must be in the local language in this story?

- **Option A (Sheet labels only)**: On the German, French, Italian, Japanese, Dutch, and Spanish shops, we update the finder labels the translation sheet already covers. That includes the booking form, the result count, the bike-type list, the "Not sure" choice, and the product and services headings. The store-type list stays in English for now, because that list is written up on a separate story that was moved to the parking lot on 9 September 2026. Map, Grid, and the words Store Details stay as they are, because the sheet has no line for them. Words the sheet left in English, such as Service Only on the German shop and the bike model names, stay in English. The two service names under the services heading stay in English, because the sheet does not give those exact lines. The article under the map stays whatever the content system already shows for that country.

- **Option B (The whole page)**: A customer on those six shops sees every label on Find a Store in the local language in this story, including the store-type list, Map, Grid, Store Details, and the service names. That needs new wording for every line the sheet missed or left in English, and a correction of the Dutch All Stores line, which currently says the Dutch word for afternoon. The article under the map would be edited in the content system, as its own change.

**Why we need a decision**: The acceptance criteria say the copy is entirely in the local language. The translation sheet does not cover every label on the page, and it keeps some labels in English on purpose. The store-type list is also the subject of a story that was parked on 9 September 2026. The article under the map is edited in the content system, so a dictionary change cannot rewrite it.

**Recommended fallback if we need to proceed before a decision**: Option A. We apply the sheet to the labels it covers, leave the store-type list on the parked story, and leave any label the sheet does not include in its current wording.
````

---

## Internal Engineering Evidence & Fallback Notes (Do Not Copy into Jira)

### Decision recorded for the technical analysis (22 October 2026)

The developer asked to proceed on Option A and to keep a note in case a concern is raised later. The copy-ready question above stays open. This is not a Product confirmation. `jira-tech-analysis.md` and `agent-tech-spec.md` build Option A. Section 5 of the agent spec lists the labels left in place, and the sheet cells that must not be pasted if someone later asks for the whole page. The Dutch All Stores cell `Namiddag` is the main one.

### Why Bucket A Items Were Filtered Out (Not Asked Above)

- **English shops**: Acceptance criteria of 1 September 2026 name Germany, France, Italy, Japan, the Netherlands, and Spain. `i18n.config.ts:41-45` maps Belgium `en-BE` to `en.js`. Global uses `en-GB`. The sheet's English USA column matches the English column where it is filled. Blank USA cells must not wipe `en-US.js`.
- **Try Brompton**: Sindujan Krishnamoorthy, 7 July 2026, could not find a render. Acceptance criteria added 1 September 2026 do not mention it. The only hit is `integrations/src/testRide/testRideService.ts:73`, the Engage campaign name `Try Brompton Test Ride Dealer Email`. The Japanese sheet cell is still English. Do not add the key.
- **Split result count**: Same comment asks to keep the bold count and "available near" separate. Fallback sets `Store count` to `{n}` and `available near` to the sheet phrase: DE `Händler in der Nähe`, FR `Magasins à proximité`, ES `Tiendas disponibles cerca`, IT `Negozi disponibili nelle vicinanze`, NL `Nabije beschikbare winkels`, JA `お近くの店舗`. This also replaces the Japanese value `近くの在庫あり` (stock nearby) and the Japanese count `店舗数`, which does not interpolate `{n}`.
- **Morning and Afternoon**: All six files already match the sheet, including NL `Ochtend` and `Middag`. `StoreFinderDateTimePicker.spec.ts` locks that pair. The picker uses the last whitespace-separated word as the time (`StoreFinderBTRF.vue:194-196`). These sheet values are single tokens. Do not edit the keys.
- **Product names**: Sheet keeps `A Line`, `C Line`, `P Line`, `T Line`, `G Line`, and the electric line names. Blank Japanese cells must not be written as empty strings. A missing key falls back to the key text via `fallbackLocale: 'en-GB'` (`i18n.config.ts:63`).
- **Out of sheet on the Japanese file**: `lang/ja.js:83-84` swaps First Name (`姓`) and Last Name (`名`). `lang/ja.js:447` uses the validation sentence as the Message label. Leave both.
- **Not in the sheet**: Bloomreach `marketingSignUpCheckboxLabel`, the English `storeFinderCountries` list, and the missing key `Use my current location`.

### Technical Mapping for Each Open Question

- **Question 1 Technical Impact**:
  - **If Option A is chosen**: Edit `lang/de.js`, `lang/fr.js`, `lang/es.js`, `lang/it.js`, `lang/nl.js`, and `lang/ja.js` for keys the templates already call. Use the code key spelling, not the sheet's lowercase variant: `Preferred Date and Time`, `Book a Test Ride`, `All Bike Types`, `Not Sure`, `Product availability:`, `Services available:`. Pass bike-type display through `$t(bikeType.name)` in `StoreFinderForm.vue` while `:value` stays `bikeType.value`. In `StoreFinderContactFormField.vue`, show `$t(option)` and set `:value="option"` so the dealer email and `book_a_test_ride_form.bike_type` stay English (`StoreFinderBTRF.vue:204` and `:249`). That keeps BS-2503 (parked dealer-email translation) untouched. Do not `$t` `storeType.name`. `StoreFinderForm.spec.ts` does not assert the option text. `StoreFinderDateTimePicker.spec.ts` mocks i18n and already expects the Dutch morning and afternoon words.
  - **If Option B (Fallback) is chosen**: Everything in Option A, plus `$t(storeType.name)` with `:value` still the English name so `getFilteredStores` keeps matching `Level__c`. Do not build that until Product sends replacement copy. Known bad sheet cells to reject as-is: NL All Stores = `Namiddag` (afternoon); NL Electric Bike Retailers = `Electric Only`, which is a different accreditation enum (`StoreAccreditationLevel.ELECTRIC_ONLY`) and is not a dropdown row; IT Electric Bike Retailers = `Rivendiri Electric`; several DE/IT/NL/JA cells left as `Service Only`; JA electric model cells blank; Brompton Bike Hire Dock is in the dropdown (`assets/index.ts:235-238`) and in BS-1544, and it is absent from this sheet. Service item labels `Test rides` and `Workshop and servicing` come from `ATTRIBUTE_META_CONFIG` (`types/index.ts:51-52`) and are not passed through `$t`. The Bloomreach block `find-a-store-page-container` (`StoreFinder.vue:85`) is a content edit, not a dictionary edit. This refinement did not read that document.
