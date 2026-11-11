# BS-1461 — Review fix plan (PR #1810)

> **⚠️ SUPERSEDED (10 November 2026)**: This plan was applied in commit `ea69891a`, then fully reverted in `498125ac` after Kamil Stepien requested changes on 29 October 2026 ("The copy has to match `Test ride simple translations.xlsx`"). None of the 14 proposed values below reached `dev`. The merged copy (`524ef2c5`, 4 November 2026) is the sheet wording, recorded in `agent-tech-spec.md` section 4 as `SHEET` cells. Only the spec removal in section 3 survived, re-done in `89ac964b`. Kept as a record of what was tried. Do not use it for testing.

> **🎯 Model Fit**: Tier Standard | **Operating Mode**: Scout (plan only, no product file edited)
> **Pull request**: [brompton-vsf#1810](https://github.com/Brompton-Bicycle/brompton-vsf/pull/1810), branch `feature/BS-1461-find-a-store-translations` @ `b2a1d1b6`
> **Verified Codebase**: `brompton-vsf` `origin/dev` @ `724f0182`, fetched 29 October 2026. The PR branch is one commit on top of it.
> **Decision (29 October 2026, developer)**: apply Kamil's copy fixes and remove `tests/unit/lang/findAStoreCopy.spec.ts`, as Sindujan asked. This overrides the translation sheet for the strings listed below. It is a developer and reviewer decision, not a Product confirmation.

---

## 1. Ticket text, reviewer requests, and what the code does

**Ticket text.** The acceptance criteria say a customer on the German, French, Italian, Japanese, Dutch, or Spanish Find a Store page sees the copy entirely in that language. The Technical Analysis field says to update the language files from the translation sheet.

**Reviewer requests.** On 28 October 2026 Kamil Stepien kept the dropdown wiring and asked for copy fixes in Dutch, Spanish, Italian, and German. He also pointed out that the German, French, and Spanish nearby phrases sit directly against the address with no linking word. Sindujan Krishnamoorthy asked to delete `findAStoreCopy.spec.ts`, because it compares the language files with hardcoded strings and has to be edited each time the copy changes.

**Codebase Reality.** Each string below is read by a single Find a Store template, so a change affects only that page and the booking form opened from it:

- `available near` is the second half of the result line in `pages/StoreFinder/StoreFinder.vue:30` and `:55`. The template prints the phrase, a space, and then Google's formatted address, so any linking word has to be the last word of the phrase.
- `Book a Test Ride` is the booking-form heading (`StoreFinderBTRF.vue:12`) and the store-details button (`StoreFinderDetails.vue:68` and `:71`). A search of the Vue, TS, and JS files finds no other caller.
- `All Bike Types` is the first option of the bike-type filter (`composables/useStoreFinder/assets/index.ts:316`). The template translates only the visible name. The submitted value stays `*`.
- `Apply` is the date-picker button (`StoreFinderDateTimePicker.vue:116`). Its unit test mounts English and expects `Apply`, so an Italian change does not affect it.
- `Not Sure` is the last option of the booking bike list. After this PR the option shows `$t(option)` and submits the English `Not Sure`, so the dealer email still receives English.
- `Product availability:` and `Services available:` are the two store-details headings (`StoreFinderDetails.vue:40` and `:54`).

```mermaid
flowchart LR
  A["lang/de, fr, es, it, nl .js"] --> B["Vue i18n lookup for the shop locale"]
  B --> C["Result line: bold number + nearby phrase + address"]
  B --> D["Filter option: All Bike Types (value stays *)"]
  B --> E["Booking form: heading, Not Sure (value stays English), Apply"]
  B --> F["Store details: two headings, Book a Test Ride button"]
```

---

## 2. Copy changes (Working Fallback until a native speaker checks them)

Only the value changes in each row. The key stays the same, so the templates and the submitted values do not move. Line numbers are on the PR branch at `b2a1d1b6`.

### 2.1 Requested by Kamil

| File:line | Key | Now (sheet) | Proposed | Why |
| :--- | :--- | :--- | :--- | :--- |
| `lang/nl.js:468` | `Not Sure` | Onzeker | Weet ik niet | "Onzeker" means insecure. "Weet ik niet" means "I don't know", which is the choice the customer is making. |
| `lang/nl.js:469` | `Product availability:` | Product beschikbaarheid | Productbeschikbaarheid | Dutch writes this as one compound word. |
| `lang/nl.js:470` | `Services available:` | Diensten beschikbaar | Beschikbare diensten | Adjective before the noun, the same shape as the other five shops. |
| `lang/es.js:475` | `Book a Test Ride` | Agenda una prueba de manejo | Reservar una prueba | "Prueba de manejo" is Latin American wording for a car test drive. The Spain shop loads `es.js`. This is the pre-PR wording in sentence case. |
| `lang/es.js:488` | `All Bike Types` | Todos modelos de bicicletas | Todos los modelos de bicicletas | Adds the missing article. |
| `lang/es.js:437` | `available near` | Tiendas disponibles cerca | Tiendas disponibles cerca de | The address follows, so the phrase needs "de". |
| `lang/it.js:454` | `Book a Test Ride` | Prenota un test ride | Prenota una prova | Removes the English words. This is the pre-PR wording in sentence case. |
| `lang/it.js:467` | `All Bike Types` | Tutti modelli di bici | Tutti i modelli di bici | Adds the missing article. |
| `lang/it.js:461` | `Apply` | Confermare | Conferma | The imperative form Kamil asked for, which is usual for a button. |
| `lang/de.js:514` | `All Bike Types` | Alle Bike Typen | Alle Modelle | Fully German. It matches the French "Tous les modèles" and the Japanese "すべてのモデル". |
| `lang/de.js:438` | `available near` | Händler in der Nähe | Händler in der Nähe von | The address follows, so the phrase needs "von". |
| `lang/fr.js:437` | `available near` | Magasins à proximité | Magasins à proximité de | The address follows, so the phrase needs "de". See Open choice 1. |

### 2.2 The same gap in the two shops Kamil did not name

Kamil's point about the address applies to Italian and Dutch as well, so the plan fixes them in the same change unless you say otherwise (Open choice 2).

| File:line | Key | Now (sheet) | Proposed | Why |
| :--- | :--- | :--- | :--- | :--- |
| `lang/it.js:437` | `available near` | Negozi disponibili nelle vicinanze | Negozi disponibili nelle vicinanze di | The address follows, so the phrase needs "di". |
| `lang/nl.js:437` | `available near` | Nabije beschikbare winkels | Beschikbare winkels in de buurt van | Today the address is just appended after a noun phrase. "In de buurt van" links it. |

### 2.3 Left as they are

- **Japanese.** Kamil listed nothing for `ja.js`. "お近くの店舗" followed by the address is not natural Japanese order, but fixing it means changing the template so the address comes first. That is out of scope for this round.
- **English shops.** `en.js`, `en-US.js`, and `en-SG.js` still read "3 Stores available near London, UK". The United Kingdom, Belgium, the United States, Singapore, and Global do not change.
- **Store-type dropdown.** Kamil agreed it stays English until the label and the submitted value are split, which is the parked story BS-1544.
- **German `Bike Type` = "Bike Modell".** Kamil did not raise it. It stays as the sheet wrote it.

---

## 3. Removing `tests/unit/lang/findAStoreCopy.spec.ts`

Delete the whole file. Nothing imports it, and no Jest config names it. It is the only file under `tests/unit/lang/`, so the folder goes too.

**What stops being checked (Fail Loud).** After the deletion, no unit test reads the six language files. The component tests supply their own `$t` stub (for example `Translated Not Sure` and the Dutch `Ochtend` in the date-picker spec). They prove the dropdowns show whatever the lookup returns and still submit English. They do not prove what the lookup returns. If `available near` went missing from `de.js`, or `Store count` went back to `{n} Store | {n} Stores`, Jest would stay green. The copy is then checked only by review and by the browser check in section 4. Section 4 of `review-comment-verification.md` records the earlier case for keeping the file. This plan follows the reviewer's call.

**Red-green loop.** Section 2 changes data, not behaviour, so the Red-Green loop in `AGENTS.md` cannot produce a failing test for it once the dictionary spec is gone. Verification is the green baseline plus a rendered check of each shop. This is a known gap, and it is stated here so the handover does not claim test coverage that does not exist.

---

## 4. Build and verification steps for `/implement-ticket`

1. **Working tree.** The local `brompton-vsf` checkout is on `spike/node-22.23.4-vsf` with 13 uncommitted changes. Do not switch branches over them. Use a separate worktree for `feature/BS-1461-find-a-store-translations` (`git worktree add ../brompton-vsf-bs1461 feature/BS-1461-find-a-store-translations`), or stash or commit the spike work yourself first.
2. **Green baseline** on `b2a1d1b6`: run the `StoreFinderForm`, `StoreFinderContactFormField`, `StoreFinderDateTimePicker`, `StoreFinderBTRF`, and `StoreFinderDetails` specs.
3. Apply the 14 value edits in section 2. Change only the value text on each line and keep the file's double-quote style.
4. Delete `tests/unit/lang/findAStoreCopy.spec.ts`.
5. Re-run the five specs from step 2 and lint the five language files. Every spec should still pass unchanged, because none of them imports these language files.
6. **Browser check** on the local storefront, one search per shop (Germany, France, Spain, Italy, the Netherlands). Confirm that the result line reads as one sentence with the address, for example "3 Händler in der Nähe von London, UK". Confirm the filter's first option, the booking heading and `Not Sure` option, the Italian `Conferma` button, and the Dutch store-details headings. Submit one Dutch booking with "Weet ik niet" and confirm the request still carries `Not Sure`.
7. The commit stays yours. Use a follow-up commit on the same branch, for example `fix(BS-1461): apply review copy fixes and drop dictionary spec`.

**Dev Total SPs.** These are value edits in five files and one deletion, which fits inside the 1.5 SP already on the ticket. No change is needed in Jira.

---

## 5. Workspace documents to update after the build

- `agent-tech-spec.md`: 4 mentions of `findAStoreCopy.spec.ts`, plus the key table for the 14 changed values.
- `implementation-plan.json`: 3 references to the spec, then run `node scripts/audit-implementation-blueprint.mjs BS-1461`.
- `pr-and-qa-handover.md`: 1 test reference, plus a QA line for the new phrases.
- `review-comment-verification.md`: sections 4 and 5 move from "reply stance" to "fixed in follow-up commit".
- `brief.md`: one Bucket A line recording the 29 October sheet override.

---

## 6. Open choices (defaults apply if you do not reply)

1. **French address join.** "Magasins à proximité de" is correct before a consonant ("de Paris") but wrong before a vowel ("de Amsterdam" should be "d'Amsterdam"). The lookup cannot elide based on the address. **Default:** accept "de", because most results start with a city or street name that begins with a consonant, and the line is still readable. The alternative is "Magasins à proximité :" with a colon, which avoids the problem but reads as a label.
2. **Italian and Dutch nearby phrases.** **Default:** include the two rows in section 2.2, so all five European shops read the same way. The alternative is to apply Kamil's list only and leave those two phrases as the sheet wrote them.
3. **Native-speaker check.** **Default:** ask a Brompton colleague in each market, or the person who owns the translation sheet, to confirm the 14 values on the PR before merge. These replace sheet wording, so the PR should say who checked them.

---

## 7. Copy-ready PR replies

Reply to Sindujan on `tests/unit/lang/findAStoreCopy.spec.ts`:

```text
Agreed, I'll remove it in a follow-up commit. One caveat for whoever reviews copy later: the component tests stub $t, so after this goes, nothing in Jest checks the actual values in lang/*.js. Copy changes will rely on review and a quick check in the browser.
```

Reply to Kamil's review:

```text
Thanks, I'm applying all of the copy fixes in a follow-up commit:
- nl: Not Sure → "Weet ik niet", headings → "Productbeschikbaarheid" / "Beschikbare diensten"
- es: Book a Test Ride → "Reservar una prueba", All Bike Types → "Todos los modelos de bicicletas"
- it: Book a Test Ride → "Prenota una prova", All Bike Types → "Tutti i modelli di bici", Apply → "Conferma"
- de: All Bike Types → "Alle Modelle"
- available near now ends with the linking word so the address reads on: de "… in der Nähe von", fr "… à proximité de", es "… cerca de". I've done the same for it ("… nelle vicinanze di") and nl ("Beschikbare winkels in de buurt van").
The wiring is unchanged. The spec file is being removed per Sindujan's comment, so no test update is needed for these.
```
