# `BS-1461` — Product Owner Questions (`po-questions.md`)

> **Dashboard Copy Block**: Copy **only** the fenced block below into Jira or Slack for the Product Owner. It contains zero internal variable names or file paths and includes only genuine Bucket B (Feasibility) and Bucket C (Contradiction) questions that could not be self-resolved via Rungs 1–6 of the Ponytail Ladder.

---

## Copy-Ready Block for Jira / Product Owner

````markdown
@David Tidy thank you for reviewing the Store types pick list on Teams. QA failed this story because the Store Type dropdown is still in English on the six shops, so we will translate it here. Three things to settle:

1. Please post the reviewed wording for the pick list (All Stores, Test Rides, Junction, Service Only, Electric Bike Retailers, Gold Retailer, Retailer) in all six languages. We will not add any of it until we have your final cells. An independent check against dictionaries found a few cells worth a second look: Dutch "Namiddag" under All Stores (it means late afternoon), Dutch "Electric Only", Italian "Rivendiri Electric", the German "E-Bike Händler" and "Gold Händler" (hyphens missing), and the blank Japanese cell for Electric Bike Retailers.
   - If we hear nothing, the dropdown stays in English.

2. Please confirm in Jira that the dropdown is now part of this story, and whether BS-1544 (Translate store accreditation levels, parked since 9 September 2026) can be closed.

3. "Brompton Bike Hire Dock" is a dropdown option where bike hire is switched on, and it is not in the sheet. "Workshop and servicing" and "Test rides" on the store details are not in the sheet either. Please send the wording for the six languages, or confirm they can stay in English.
   - If we hear nothing, they stay in English.
````

Second, separate message (post only if you want it raised; it does not block the fix above):

````markdown
@David Tidy a separate point from the dropdown. An independent check of the sheet against dictionaries found nine cells that are already on the shops and read as errors. Do you want them corrected?
   - German: "Sobald wie möglich" should be "So bald wie möglich"; "Anfragen" on the confirm button means "to ask", not "to confirm"; "Alle Bike Typen" mixes English and German.
   - Spanish: "Prueba de manejo" and "Agenda una prueba de manejo" use the Latin American word, Spain says "conducción"; "Todos modelos de bicicletas" is missing "los"; "Tiendas disponibles cerca" is missing "de" before the city.
   - Italian: "Tutti modelli di bici" is missing "i"; "Negozi disponibili nelle vicinanze" is missing "di" before the city.
   - Dutch: "Product beschikbaarheid" should be one word, "Productbeschikbaarheid".
   - If we hear nothing, we leave them as the sheet has them.
````

---

## Internal Engineering Evidence & Fallback Notes (Do Not Copy into Jira)

### Delta of 12 November 2026 (QA defect `473444` and Teams thread)

- **Jira**: status is `35. Defect`. Udana Rathnayaka's comment `473444` fails AC on the Store Type dropdown. The acceptance criteria and story notes show a changed content hash in Jira, but the text read on 12 November 2026 is identical to what this folder already records.
- **Teams (screenshot, not Jira)**: David Tidy asked Johash Perera and Udana Rathnayaka whether the translations needing review are those under "Store types pick list" (ignore the yellow). Udana confirmed. David replied "ok, on it now". No wording has been received.
- **Old question 1 (Reading A or B) is replaced.** Reading A (translate here) is now the working direction, so what remains is the reviewed wording, a written Jira confirmation, and the BS-1544 outcome. The old default (stay English) is kept as the no-answer default because QA already failed it.
- **Old question 2 is widened**: Brompton Bike Hire Dock now matters for the defect, because it is a dropdown option when `storeBikeHireDockStoreTypeEnabled` is on (`qa-store-type-diagnosis.md` section 3).
- **Second message (nine live cells)**: Developer decision of 12 November 2026. These are not on the dropdown, so the defect fix does not wait for them. The evidence is `translation-sheet-verification-independent.md` section 4. Cited sources are Duden (`sobald`, `anfragen`, Bindestrich), RAE DLE and DPD (`manejar`, `todo`, `cerca`), Treccani (`tutto`, vicinanze), and the Flemish Taaladvies (compound spelling). The Spanish `manejar` and Italian `vicinanze` points rely on dictionary pages, not on a native speaker, so say so if challenged. Dutch `Namiddag`, `Electric Only` and Italian `Rivendiri Electric` are in the first message because they are store-type cells.
- **Evidence limit, stated loudly**: the Microsoft online terminology search was not reachable. The six-word glossary check covers Apply, Confirm, Time, Retailer, Service and Availability only. About two dozen further cells are judgement, not cited, and need a native speaker.

### Implementation shape when the wording arrives (do not build before)

`$t(storeType.name)` for the option text, `:value="storeType.name"` unchanged. Add the eight names as keys to `lang/de.js`, `fr.js`, `it.js`, `ja.js`, `nl.js`, `es.js`. UK, US, Singapore, Belgium and Global need no keys. Flip the Test Rides option assertion in `StoreFinderForm.spec.ts`. Check the two Bike Hire Dock flag cases still pass. The map marker alt texts (`assets/index.ts:184-219`) stay English and are not in this fix. Estimated 0.5 SP (`qa-store-type-diagnosis.md` section 5).

### Jira delta of 4 November 2026 (`/sync-ticket`)

Kamil Stepien's comment `471184` (29 October 2026) asked David Tidy to confirm three labels that are in the code and not in the sheet (Brompton Bike Hire Dock, Workshop and servicing, Test rides) and four sheet cells that looked wrong. Comment `471942` (4 November 2026) reported that David believes every translation in the sheet is correct. It did not answer the three code-only labels, and on 12 November 2026 David reopened the pick list for review.

- **Former question 3 (closed, removed 10 November 2026)**: the 14 phrases moved off the sheet in commit `ea69891a` were reverted to the sheet wording in `498125ac` after Kamil's change request of 29 October 2026, merged to `dev` in `524ef2c5` on 4 November 2026. The cells are marked `SHEET` in `agent-tech-spec.md` section 4.

### Decision recorded (26 October 2026, partly superseded 12 November 2026)

The developer closed the original question on 26 October 2026: this story updates the phrases the translation sheet lists, and the store-type list stays with BS-1544. QA failed the store-type part on 12 November 2026, so that part moves onto this story. Everything else in that decision stands, including the leftover list in `agent-tech-spec.md` section 5 (Map, Grid, Store Details, the two service names, the Bloomreach article). It is a developer scope decision, not a Product confirmation, and the Teams thread is the only Product signal so far.

### Why Bucket A Items Were Filtered Out (Not Asked Above)

- **English shops**: Acceptance criteria of 1 September 2026 name Germany, France, Italy, Japan, the Netherlands, and Spain. `i18n.config.ts:41-45` maps Belgium `en-BE` to `en.js`. Global uses `en-GB`. Blank USA cells must not wipe `en-US.js`.
- **Try Brompton**: not rendered anywhere. The only hit is `integrations/src/testRide/testRideService.ts:73`. Do not add the key.
- **Split result count**: bold `{n}` plus the sheet's nearby phrase, as shipped.
- **Morning and Afternoon**: all six files already match the sheet. `StoreFinderDateTimePicker.spec.ts` locks the Dutch pair.
- **Product names and blank Japanese model cells**: a missing key falls back to the key text (`i18n.config.ts:63`).
- **Out of sheet on the Japanese file**: `lang/ja.js:83-84` swaps First Name and Last Name, `lang/ja.js:447` uses the validation sentence as the Message label. Leave both.
- **Not in the sheet**: Bloomreach `marketingSignUpCheckboxLabel`, the English `storeFinderCountries` list, and the missing key `Use my current location`.
