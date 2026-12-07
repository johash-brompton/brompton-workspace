# `BS-1461` — Add missing translations to VSF language file for find a store (Colleague Refinement Brief)

> **🎯 Model Fit**: `Tier Standard` | **Operating Mode**: `Scout (Read-Only Product Code & Jira)`
> **Status**: `READY_TO_IMPLEMENT` (`8` GREEN / `0` RED Requirements). Synced 4 to 7 December 2026: David Tidy's workbook of 1 December 2026 answered the store-type question, and the developer settled how to apply it in the grill (`grill-log.md` G1 to G5). Jira status is still `35. Defect`.
> **Spec basis (26 October 2026)**: The developer closed the open question. This story updates the phrases in the translation sheet. The acceptance criteria of 1 September 2026 still say the copy is entirely in the local language. The defense note is question 2 in section 2.3, and the leftover list is in `agent-tech-spec.md` section 5.
> **Jira**: [`BS-1461`](https://brompton.atlassian.net/browse/BS-1461) | **Parent Epic**: [`BS-1443`](https://brompton.atlassian.net/browse/BS-1443)
> **Verified Codebase**: `brompton-vsf` `origin/dev` @ `bb8aa8d9` (`2026-12-07`, after `git fetch --all --prune`). Sections 1.2 to 3 were first written at `0a068e28`. The store-type facts of 12 November 2026 were read at `5c262cf7` (see `qa-store-type-diagnosis.md`), and section 1.1b was read at `bb8aa8d9`.

---

## 1. Plain-English Colleague Walkthrough (Zero Manual File-Hunting)

### 1.1 What the Ticket Asks For (Customer & Business Goal)

BS-1461 is the translation story for Find a Store. The story description, written as the admin's request, says each country shop should show its fields in that shop's own language so the customer can read the page. David Tidy added the acceptance criteria on 1 September 2026. A customer on the German, French, Italian, Japanese, Dutch, or Spanish shop should see the copy entirely in that language. The United Kingdom, the United States, Singapore, Belgium, and Global are not in those criteria.

The parent feature, BS-1443 Find a Store Improvements, describes the dealer search and the test-ride journey. Its feature description does not contain a translation list. The words for this story sit in the translation sheet linked from the ticket's technical notes. Those notes, updated by Sindujan Krishnamoorthy on 7 July 2026, say to update the website language files from that sheet. On the same day he wrote that he could not find "Try Brompton" anywhere on the page, and that the result line is two separately styled pieces, a bold store count and the words "available near", so those two pieces should stay separate. Udana Rathnayaka and Asitha Navaratne both asked for acceptance criteria before the 1 September wording was added. Nobody replied on the "Try Brompton" thread after that.

A sibling story, BS-1544 Translate store accreditation levels, lists the store-type choices (All stores, Test rides, Junction, bike-hire docks, Service only, Electric dealers, Gold, Retailer). Kamil Stepien moved BS-1544 to the parking lot on 9 September 2026. It has no acceptance criteria.

### 1.1a What Changed on 12 November 2026 (QA Defect and Teams Thread)

The pull request merged to `dev` on 11 November 2026 and Kamil Stepien marked it ready for QA. On 12 November 2026 Udana Rathnayaka failed the first acceptance criterion in comment `473444`: the Store Type dropdown still shows the English names on all six shops, and Jira moved the story to `35. Defect`. The cause is the one the 26 October 2026 scope decision left in place. The dropdown prints the stored English name with no dictionary lookup, and the six dictionaries have no keys for the eight names (`qa-store-type-diagnosis.md`).

The same afternoon David Tidy asked on Teams whether the translations needing review are the ones under "Store types pick list" in the sheet, and said to ignore the yellow cells. Udana Rathnayaka confirmed, and David said he is on it now. This is chat evidence, not a Jira comment. It tells us Product now treats the store-type list as part of this story, which removes the 26 October 2026 reason for leaving it to the parked story BS-1544. It does not give us the reviewed wording yet.

`translation-sheet-verification-independent.md` (12 November 2026, independent dictionaries and Microsoft's glossary only) checked every sheet cell. Its findings that matter here: the store-type rows 11 to 17 hold the weakest cells, for example Dutch All Stores `Namiddag` (afternoon), Dutch Electric Bike Retailers `Electric Only`, Italian `Rivendiri Electric`, German `E-Bike Händler` and `Gold Händler` (hyphens missing) and the Japanese blank. Fourteen cells are cited wrong in total. Nine of those are already live in the merged dictionaries and sit outside the store-type list (de 6, 7, 18; es 5, 18, 28; it 18, 28; nl 29). The developer decided on 12 November 2026 that those nine go to Product as a separate question and do not block this defect fix.

### 1.1b What Changed on 4 December 2026 (David Tidy's Workbook)

On 1 December 2026 the developer posted the store-type question and the nine doubtful live cells to Jira. David Tidy replied the same morning (comment `476307`) with `Store Finder Translations.xlsx`, saved here as `jira-attachments/Store-Finder-Translations-2026-12-01.xlsx`. Rows 2 to 8 give the seven Store Type names in all six languages and fix every cell the independent check flagged. Rows 9 to 14 give new wording for six finder phrases that are already live, in every language. Brompton Bike Hire Dock is not in the file. The acceptance criteria, the story notes and the epic did not change.

The developer decided how to use it in the grill (`grill-log.md`). The Store Type names go in as David wrote them, and Bike Hire Dock stays English. All six corrected phrases go into this fix, including David's literal wording for the date picker's Apply button. The result line needed one code change. David wrote it as one sentence with a slot for the place, and in Japanese the place comes first ("Tokyo-area stores"). The page always printed the address last, so the nearby phrase now takes the address as a `{location}` placeholder, and each language file puts it where its grammar needs it. The bold count stays separate, and the English shops read the same as before.

### 1.2 How the Website Works Today (Codebase Reality)

The customer website (`brompton-vsf`, the Vue Storefront shop) keeps one dictionary file per language. Vue i18n is the lookup that turns a phrase key into the sentence for the current shop. The Belgium shop is configured as English: locale `en-BE` loads `en.js`, the same file as the UK shop. The United States and Singapore have their own English files. Global uses UK English. When a phrase is missing, the lookup falls back to UK English (`fallbackLocale: 'en-GB'`). The customer then sees the English sentence. If UK English has no entry either, the page shows the key itself.

The heading, the search labels, the empty-state sentence, the booking-form labels, and the result count already go through that lookup. The result count is a bold plural, then the phrase "available near", then the address. German, French, Spanish, Italian, and Dutch still store the English plural `{n} Store | {n} Stores`, and they have no "available near" entry, so that half of the line falls back to English. Japanese does have an entry, and it currently says the words for stock nearby. Japanese "Store count" is the words for "store count" and does not include the number, so the bold part does not show "131".

The store-type list and the bike-type list print the English name stored with the filter. They do not ask the dictionary. The booking form's bike list does the same for names such as "C Line" and for "Not Sure". That option text is also the value the form submits, so the dealer email and the analytics event store the English bike name. Morning and Afternoon already match the sheet in all six language files. The date picker treats the last word of the chosen value as the time, and each of those sheet words is a single word.

"Try Brompton" does not appear in the page templates. The only match in this repository is the name of the dealer email campaign, `Try Brompton Test Ride Dealer Email`, which the customer does not see. The article under the map is a Bloomreach content block (Bloomreach is the content system that stores page articles separately from these dictionaries). This refinement did not open that article. The marketing tick box on the booking form is also a Bloomreach field for that shop, and a missing tick-box label does not fall back to the UK sentence inside that loader.

```mermaid
flowchart LR
  A["Shop locale"] --> B["Vue i18n dictionary"]
  B --> C["Headings, search, booking labels, result count"]
  A --> D["English filter names"]
  D --> E["Store-type and bike-type dropdowns"]
  A --> F["Bloomreach content block"]
  F --> G["Article under the map"]
```

#### Key Existing Code Snippets

The result line is two lookups. The address is appended after them.

```28:30:brompton-vsf/pages/StoreFinder/StoreFinder.vue
                <b>{{ $tc('Store count', storeFinderResults.length, { n: storeFinderResults.length }) }}</b>
                <span>{{ $t('available near') }} {{ selectedLocation.formatted_address }}</span>
```

The dropdowns print the stored English name. The bike-type value sent to search is the filter id, not the visible name.

```52:59:brompton-vsf/components/brompton/molecules/StoreFinderForm/StoreFinderForm.vue
      <select v-model="storeTypeSelected" id="store-finder-store-type" :disabled="geolocating">
        <option
          v-for="storeType in filteredStoreTypes"
          :key="storeType.name"
          :value="storeType.name"
        >
          {{ storeType.name }}
        </option>
```

```65:72:brompton-vsf/components/brompton/molecules/StoreFinderForm/StoreFinderForm.vue
      <select v-model="bikeTypeSelected" id="store-finder-bike-type" :disabled="geolocating">
        <option
          v-for="bikeType in storeFinderBikeTypes"
          :key="bikeType.name"
          :value="bikeType.value"
        >
          {{ bikeType.name }}
        </option>
```

The booking bike list uses the option text as both the label and the submitted value.

```39:39:brompton-vsf/components/brompton/molecules/StoreFinderCF/StoreFinderContactFormField.vue
            <option v-for="option in options" :key="option">{{ option }}</option>
```

Belgium loads the English dictionary, and a missing phrase falls back to UK English.

```41:45:brompton-vsf/i18n.config.ts
    { // Belgium
      code: 'en-BE',
      file: 'en.js',
      iso: 'en-BE'
    },
```

```63:63:brompton-vsf/i18n.config.ts
    fallbackLocale: 'en-GB',
```

---

## 2. How to Defend This in Refinement (Your 3-Minute Mental Model)

### 2.1 Your 30-Second Pitch to the Team

- **Point 1 (What already exists)**: The six shops already have dictionary files, and a large part of the booking form is already translated. Morning and Afternoon already match the sheet in every file, which is the pair the date-picker unit test locks with the Dutch words Ochtend and Middag.
- **Point 2 (What we are changing surgically)**: The fallback updates the six dictionary files where the sheet and the existing phrase keys disagree, keeps the result count as a bold number plus the sheet's nearby phrase, and shows the bike-type names and "Not Sure" through the same lookup while the stored filter value and the submitted bike name stay English.
- **Point 3 (Scope we can defend later)**: On 26 October 2026 the developer closed the open question. The acceptance criteria say the copy is entirely in the local language. This story updates the phrases the sheet already lists. QA failed that scope on 12 November 2026, so the store-type list moved onto this story, and David Tidy supplied its wording on 1 December 2026, along with corrected wording for six live phrases. The code keeps the English name as the option value and translates only the visible text. Map, Grid, Store Details, Bike Hire Dock, the two service names, and the article under the map stay as they are, and `decisions-fyi.md` tells Product so. Question 2 below is the note to read if someone later asks why the page is not fully in the local language.

### 2.2 Why This Design Is the Simplest Surgical Path (Ponytail Ladder)

- **What we reuse**: We keep the existing phrase keys, including the bold "Store count" that stays separate from "available near", and we keep the filter ids that search already compares. The address moves into "available near" through Vue i18n's own named placeholder, with no new helper.
- **Alternative we rejected & why**: Merging the count and the nearby phrase into one sentence would throw away the bold count Sindujan asked to preserve on 7 July 2026. Keeping the address at the end of the line would leave Japanese on its old wording, because David's Japanese sentence needs the place first.
- **System invariants protected**: Search still filters on the English store-type name and the bike-type id. The dealer email and the analytics bike-type field keep the English option value, so this story does not take over BS-2503, the parked dealer-email translation. UK, US, Singapore, Belgium, and Global stay on their English files. No customer email, phone, or name is added to a new analytics event.

### 2.3 Likely Questions in Refinement & Your Ready Answers

1. **Q: *"Why is the result line still two phrases when the sheet has one sentence, Stores available near?"***
   - **Your Answer**: The bold count is still its own piece, as Sindujan asked on 7 July 2026, because it is styled differently. Since 7 December 2026 the second piece carries the address inside the sentence, because David Tidy's Japanese wording puts the place before the words. A German customer sees a bold number and then "Geschäfte in der Nähe von" and the address. A Japanese customer sees the number, then the address, then "周辺の店舗".
2. **Q: *"The acceptance criteria say the copy is entirely in the local language. Why are some labels still in English?"***
   - **Your Answer**: On 26 October 2026 the developer closed that question and told us to update the phrases in the translation sheet. The acceptance criteria of 1 September 2026 still say the copy is entirely in the local language. The sheet does not cover every label, and it leaves some labels in English. The store-type list was left to BS-1544, which was parked on 9 September 2026; QA failed that on 12 November 2026 and it now moves onto this story. Map, Grid, Store Details, the two service names, and the Bloomreach article under the map stay as they are. The full leftover list, including the Dutch All Stores cell that says the Dutch word for afternoon, is in `agent-tech-spec.md` section 5. This answer is the record if someone raises the concern later. It is a developer scope decision, not a Product confirmation.

---

## 3. Requirements Feasibility & Blast-Radius Matrix

> **Epistemic Separation Rule**:
> - **Requested Behavior (Literal AC)**: Exact story wording.
> - **Current Codebase Reality**: Verified behavior at `0a068e28`.
> - **Working Fallback / Colleague Recommendation**: Approved scope from 26 October 2026. The phrases in the translation sheet. The first column still quotes the acceptance criteria, so a later review can see the difference.

| # | Requested Behavior (Literal AC) | Current Codebase Reality | Technical Feasibility | Blast Radius & Shared Callers | Working Fallback / Recommendation | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **AC1** | Given a customer on Find a Store in Germany, when they view the copy, the copy is entirely in German. | Many booking labels are already German and several differ from the sheet (for example "Book a Test Ride" is "Probefahrt Buchen", while the sheet says "Probefahrt buchen"). The result count is still the English plural, and "available near" is missing, so it falls back to English. Store-type and bike-type names are printed in English with no dictionary lookup. "Grid View", "Map View", and "Store Details" are still the English words. The details headings use the keys `Product availability:` and `Services available:`, which are missing, so the English key is what the customer sees. Service items "Test rides" and "Workshop and servicing" are English labels in code. The article under the map is a Bloomreach block and was not opened. | Dictionary rows that match an existing key can be updated. The bike-type name can be passed through the lookup without changing the search id. The store-type list, the missing sheet lines, and the Bloomreach article cannot be made German from the sheet alone. | `lang/de.js`. Display-only `$t` on the bike-type option in `StoreFinderForm.vue` and on booking options in `StoreFinderContactFormField.vue`. Filter values stay English. The date-picker spec locks Morning and Afternoon, which already match the sheet, so those keys stay. | Apply the German column to the keys the page already looks up, using the code's key spelling (`Preferred Date and Time`, `Book a Test Ride`, `Product availability:`, `Services available:`). Bold count becomes `{n}`. "available near" becomes "Händler in der Nähe". Show bike-type names and "Not Sure" through the lookup, and keep the submitted value English. Leave the store-type list, Map, Grid, Store Details, service item names, and the Bloomreach article unchanged. | `GREEN` |
| **AC2** | Given a customer on Find a Store in France, when they view the copy, the copy is entirely in French. | The same split as Germany. "Apply" is "Appliquer" and the sheet says "Confirmer". "Time" is "Heure" and the sheet says "Horaire". "Book a Test Ride" is "Réserver un Essai" and the sheet says "Réserver un essai". Morning and Afternoon already match. | Same ceiling as AC1. The French store-type column is filled, but that list is the parked story. | `lang/fr.js` and the same two display lookups. Shared component `StoreFinderContactFormField.vue` is also used by the contact form, which does not pass a dropdown, so a translated option label does not change the contact form. | Same fallback. Nearby phrase: "Magasins à proximité". | `GREEN` |
| **AC3** | Given a customer on Find a Store in Italy, when they view the copy, the copy is entirely in Italian. | "Bike Type" is "Tipo di bici" and the sheet says "Modello di bici". "Apply" is "Inscriviti" and the sheet says "Confermare". "Book a Test Ride" is "Prenota una Prova" and the sheet says "Prenota un test ride". The result count is still English. | Same ceiling as AC1. | `lang/it.js` and the same display lookups. | Same fallback. Nearby phrase: "Negozi disponibili nelle vicinanze". | `GREEN` |
| **AC4** | Given a customer on Find a Store in Japan, when they view the copy, the copy is entirely in Japanese. | "available near" is "近くの在庫あり" (stock nearby). "Store count" is "店舗数" and does not include the number. "As soon as possible" is "できるだけ早く" and the sheet says "最短でのご案内を希望". "Bike Type" is "ラインナップ" and the sheet says "モデル選択". Map, Grid, and Store Details are already Japanese. The sheet leaves "Try Brompton" in English and leaves several bike-model cells blank. | Same ceiling as AC1. Blank bike-model cells can keep showing the English product name through the missing-key fallback. "Try Brompton" has nowhere to land on the page. | `lang/ja.js` and the same display lookups. Do not clear a key when the sheet cell is blank. | Same fallback. Nearby phrase: "お近くの店舗". Bold count becomes `{n}` so the number is visible. Leave the swapped First Name and Last Name keys alone. They are not in the sheet. | `GREEN` |
| **AC5** | Given a customer on Find a Store in the Netherlands, when they view the copy, the copy is entirely in Dutch. | "Bike Type" is "Type fiets" and the sheet says "Fietstype". "Apply" is "Toepassen" and the sheet says "Bevestig". "Book a Test Ride" is "Proefrit Boeken" and the sheet says "Boek een testrit". Morning is already "Ochtend" and Afternoon is already "Middag", which the date-picker spec locks. The sheet's All Stores cell is "Namiddag", the Dutch word for afternoon. | Same ceiling as AC1. Pasting the store-type column would show the wrong word for All Stores. | `lang/nl.js` and the same display lookups. `StoreFinderDateTimePicker.spec.ts` expects Ochtend and Middag from a mock, and the files already match, so those two keys are not edited. | Same fallback. Nearby phrase: "Nabije beschikbare winkels". Do not paste "Namiddag". | `GREEN` |
| **AC1 to AC6 (Store Type dropdown, QA defect `473444`)** | Expected by QA: the Store Type options appear in that shop's language on all six shops. | Verified at `bb8aa8d9`: `StoreFinderForm.vue:58` prints `{{ storeType.name }}` with no `$t()`, and the six dictionaries hold no keys for the eight names. The English name is also the option value, the search key, the feature-flag match, the GTM `store_type` value, and the `sf_selectedStoreType` state key (`qa-store-type-diagnosis.md` section 3). | Feasible with a display-only lookup: `$t(storeType.name)` for the text, `:value` stays English. David Tidy's workbook of 1 December 2026 supplies seven of the eight names. | `StoreFinderForm.vue`, six dictionaries, `StoreFinderForm.spec.ts` (the Test Rides option assertion flips to the translated text while `:value` stays `Test Rides`). Search, the two Channel Metafield flags, GTM, and the SSR state must not change. UK, US, Singapore, Belgium, and Global fall back to English. | Add the seven keys from the workbook's main column (grill G1). Bike Hire Dock stays English (grill G2, `decisions-fyi.md` V2). | `GREEN` |
| **AC1 to AC6 (David Tidy's workbook rows 9 to 14, result line)** | The copy is entirely in each shop's language. | Verified at `bb8aa8d9`: the live values of `As soon as possible`, `Apply`, `All Bike Types`, `Product availability:` and `available near` differ from the workbook on most shops. `StoreFinder.vue:30` and `:55` append the address after `available near`. `As soon as possible` is also the date and time text in the dealer email (`StoreFinderBTRF.vue:238-240`, `TestRide.vue:519`). No `Test Ride` key exists. | Feasible: overwrite the values, add `{location}` to `available near` in all nine files, and pass the address as `{ location }` in two template lines. | Nine language files, `StoreFinder.vue`, and one new placeholder spec. English shops keep the same words but now depend on the placeholder. German, Italian and Japanese dealers receive the new `As soon as possible` wording (contract C1, `BS-3805`). | Apply rows 9 to 14 in full (grill G3), literal Apply wording (G4), `{location}` placeholder (G5). Workbook row 12 has no target. | `GREEN` |
| **AC6** | Given a customer on Find a Store in Spain, when they view the copy, the copy is entirely in Spanish. | "Apply" is "Aplicar" and the sheet says "Confirmar". "Book a Test Ride" is "Reservar una Prueba" and the sheet says "Agenda una prueba de manejo". "Preferred Date and Time" is "Fecha y hora" and the sheet says "Fecha y horario preferidos". The result count is still English. | Same ceiling as AC1. | `lang/es.js` and the same display lookups. | Same fallback. Nearby phrase: "Tiendas disponibles cerca". | `GREEN` |

---

## 4. 3-Bucket Scenario Triage Summary

### Bucket A — Straightforward & Settled (Silently Resolved — Do Not Ask PO)

- **Settled Item 1**: The United Kingdom, the United States, Singapore, Belgium, and Global stay in English. The acceptance criteria added on 1 September 2026 name six shops and stop there. Belgium locale `en-BE` loads `en.js` (`i18n.config.ts:41-45`). Global uses UK English (`storefronts.config.ts:178-184`, `i18nLocaleCode: StorefrontLocale.GB`). The sheet's English USA column repeats the English column where it is filled, and its blank cells are not a separate American wording. `en.js`, `en-US.js`, and `en-SG.js` stay as they are.
- **Settled Item 2**: "Try Brompton" is not a label on the page. Sindujan asked where it renders on 7 July 2026, and the acceptance criteria added later do not mention it. The only repository match is the dealer email campaign name at `integrations/src/testRide/testRideService.ts:73`. We do not add a dictionary key for it. The Japanese sheet cell is still the English words, which confirms there is no Japanese page string to place.
- **Settled Item 3**: The result count stays two phrases. Sindujan's 7 July 2026 comment asks for that, because the number is bold and the nearby words are not. The sheet's one sentence is the wording for the second phrase. The bold part becomes `{n}` so the number still shows, including on the Japanese shop, where today's "店舗数" hides the number.
- **Settled Item 4**: Morning and Afternoon already match the sheet in all six files, including Dutch Ochtend and Middag. The date picker takes the last word as the time, and these sheet values are single words. `StoreFinderDateTimePicker.spec.ts` locks that Dutch pair. Those keys stay as they are.
- **Settled Item 5**: Bike model names stay the English product names where the sheet kept "A Line", "C Line", and the electric line names. A blank Japanese cell does not become an empty label. A missing key falls back to the key text, so the customer still sees "A Line".
- **Settled Item 6**: Two Japanese defects are outside this sheet. "First Name" is "姓" and "Last Name" is "名" (`lang/ja.js:83-84`), which swaps family name and given name. The "Message" label is the long validation sentence (`lang/ja.js:447`). Neither row is in the sheet, so this story leaves them for a separate defect.
- **Settled Item 7**: The marketing tick box is a Bloomreach field per shop, loaded by `useBloomreachVsfConfig`. The country dropdown is a fixed English list in `storeFinderCountries`, and "Use my current location" has no dictionary entry. None of those strings are in the sheet.
- **Settled Item 8**: On 26 October 2026 the developer closed the open question. This story updates the phrases named in the translation sheet. The acceptance criteria of 1 September 2026 still say the copy is entirely in the local language. Question 2 in section 2.3 is the note to use if someone later asks why those extra labels were left. The leftover list is in `agent-tech-spec.md` section 5. The store-type list is no longer part of that leftover list after the 12 November 2026 defect (Settled Item 10).
- **Settled Item 9**: The merged copy follows the sheet. Kamil Stepien's first review on PR #1810 (28 October 2026) suggested 14 wording changes, and commit `ea69891a` applied them, for example German All Bike Types "Alle Modelle". On 29 October 2026 Kamil requested changes: the copy has to match `Test ride simple translations.xlsx`. Commit `498125ac` reverted all 14, and Kamil approved on 4 November 2026. The PR merged to `dev` as `524ef2c5`. Sindujan Krishnamoorthy's request stands: `findAStoreCopy.spec.ts` was removed in `89ac964b`. The `agent-tech-spec.md` key table marks the 14 restored cells `SHEET`. `review-fix-plan.md` is a superseded record of the reverted change.

- **Settled Item 10 (superseded 12 November 2026, closed 4 December 2026)**: On 4 November 2026 Kamil Stepien (comment `471942`) reported that David Tidy believes every translation in the sheet is correct. On 12 November 2026 David reopened the Store types pick list on Teams. His workbook of 1 December 2026 (comment `476307`) is the reviewed result and replaces those sheet cells.
- **Settled Item 11 (superseded 4 December 2026)**: On 12 November 2026 the developer scoped the defect fix to the dropdown and sent the nine doubtful live cells to Product separately. David's workbook answered those cells, and the developer put all of workbook rows 9 to 14 into this fix (Settled Item 13).
- **Settled Item 12**: The Store Type names come from the main column of David's workbook, rows 2 to 8. His floated alternatives are not used: Junction alone, the shorter Japanese Electric label, and Spanish "Tienda oficial". Developer, grill G1, 4 December 2026.
- **Settled Item 13**: Workbook rows 9 to 14 go into this fix in all six languages. Row 12 ("Test Ride") has no key or caller in the code, and Store Type row 3 covers "Test Rides". Developer, grill G3, 4 December 2026.
- **Settled Item 14**: The date picker button keeps David's literal "Apply" wording (German "Anwenden"). The button sets the chosen slot and does not submit, so "Apply" fits. Developer, grill G4, 7 December 2026.
- **Settled Item 15**: The result line passes the address into `available near` as `{location}`, with the bold count still separate. Developer, grill G5, 7 December 2026, after the blast radius and the QA impact were explained.
- **Settled Item 16**: Brompton Bike Hire Dock, Workshop and servicing, and Test rides stay English. Old question 3 was never posted, and Product is told through `decisions-fyi.md` V2. Developer, grill G2, 4 December 2026.
- **Settled Item 17**: Old question 2 (scope and BS-1544) is dropped. David supplied the dropdown wording on this defect, which is the scope signal the question wanted. Closing BS-1544 is Jira housekeeping.

### Bucket B — Technical Feasibility Mismatches (Escalated in `po-questions.md`)

- None since 4 December 2026. The three labels missing from the sheet are Settled Item 16.

### Bucket C — True Business / Customer Contradictions (Escalated in `po-questions.md`)

- None since 4 December 2026. David Tidy's workbook answered the store-type wording question (Settled Item 12), and its rows 9 to 14 answered the nine live cells (Settled Item 13).
- The former question 3 (14 reviewed phrases) stays closed; sheet wording shipped in `524ef2c5`.
