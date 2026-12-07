# `BS-1461` — Product Owner Questions (`po-questions.md`)

> **Dashboard Copy Block**: Copy **only** the fenced block below into Jira or Slack for the Product Owner. It contains zero internal variable names or file paths and includes only genuine Bucket B (Feasibility) and Bucket C (Contradiction) questions that could not be self-resolved via Rungs 1–6 of the Ponytail Ladder.

---

## Copy-Ready Block for Jira / Product Owner

````markdown
No product decision is open on BS-1461.
````

---

## Internal Engineering Evidence & Fallback Notes (Do Not Copy into Jira)

### Delta of 4 December 2026 (`/sync-ticket`, developer grill 4 to 7 December 2026)

- **Jira**: three comments since `473444`. Kamil Stepien (`474886`, 23 November 2026) assigned the ticket to David Tidy for a cross-check, which changes no requirement. Johash Perera (`476297`, 1 December 2026) posted old question 1 and the second message. David Tidy (`476307`, 1 December 2026) attached `Store Finder Translations.xlsx` (attachment `1019889`, saved as `jira-attachments/Store-Finder-Translations-2026-12-01.xlsx`). Acceptance criteria, story notes and the epic are unchanged, and the status is still `35. Defect`. The cell-by-cell comparison is `sync-2026-12-04-delta.md`.
- **Old question 1 (store-type wording)**: answered by workbook rows 2 to 8. The developer confirmed the main column as the answer in the grill (`grill-log.md` G1). David's floated alternatives (Junction alone, the shorter Japanese Electric label, Spanish "Tienda oficial") are not used.
- **Old question 2 (scope and BS-1544)**: dropped. David supplied the dropdown wording on this defect, which is the scope signal the question asked for (ladder rung 1). Closing BS-1544 is Jira housekeeping and blocks nothing.
- **Old question 3 (Bike Hire Dock, Workshop and servicing, Test rides)**: never posted. The developer applied its default in the grill (G2): the three labels stay English. Product is told in `decisions-fyi.md` (V2), not asked.
- **Second message (nine live cells)**: answered. Workbook rows 9 to 14 cover those cells and give wording for the same phrases in every language. The developer put all of rows 9 to 14 into this defect fix (G3), took David's literal "Apply" wording (G4), and chose a `{location}` placeholder for the result line (G5).

### Delta of 12 November 2026 (QA defect `473444` and Teams thread, superseded 4 December 2026)

- **Jira**: status is `35. Defect`. Udana Rathnayaka's comment `473444` fails AC on the Store Type dropdown. The acceptance criteria and story notes show a changed content hash in Jira, but the text read on 12 November 2026 is identical to what this folder already records.
- **Teams (screenshot, not Jira)**: David Tidy asked Johash Perera and Udana Rathnayaka whether the translations needing review are those under "Store types pick list" (ignore the yellow). Udana confirmed. David replied "ok, on it now". No wording has been received.
- **Old question 1 (Reading A or B) is replaced.** Reading A (translate here) is now the working direction, so what remains is the reviewed wording, a written Jira confirmation, and the BS-1544 outcome. The old default (stay English) is kept as the no-answer default because QA already failed it.
- **Old question 2 is widened**: Brompton Bike Hire Dock now matters for the defect, because it is a dropdown option when `storeBikeHireDockStoreTypeEnabled` is on (`qa-store-type-diagnosis.md` section 3).
- **Second message (nine live cells)**: Developer decision of 12 November 2026. These are not on the dropdown, so the defect fix does not wait for them. The evidence is `translation-sheet-verification-independent.md` section 4. Cited sources are Duden (`sobald`, `anfragen`, Bindestrich), RAE DLE and DPD (`manejar`, `todo`, `cerca`), Treccani (`tutto`, vicinanze), and the Flemish Taaladvies (compound spelling). The Spanish `manejar` and Italian `vicinanze` points rely on dictionary pages, not on a native speaker, so say so if challenged. Dutch `Namiddag`, `Electric Only` and Italian `Rivendiri Electric` are in the first message because they are store-type cells.
- **Evidence limit, stated loudly**: the Microsoft online terminology search was not reachable. The six-word glossary check covers Apply, Confirm, Time, Retailer, Service and Availability only. About two dozen further cells are judgement, not cited, and need a native speaker.

### Implementation shape of 12 November 2026 (superseded; the current shape is `agent-tech-spec.md` section 4)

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
