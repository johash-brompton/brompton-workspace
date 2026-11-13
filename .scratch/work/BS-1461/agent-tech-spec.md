# `BS-1461` — 9-Point AI-Agent Technical Spec (`agent-tech-spec.md`)

> **Audience**: AI agents (`/implement-ticket`, `/senior-review`) and developers who need exact file paths, line ranges, interfaces, and Red-Green verifier steps.
> **Not for Jira paste**: Human-facing Three-Amigos copy lives in `jira-tech-analysis.md` (Tier M after the 12 November 2026 defect).
> **Model Fit**: Tier Standard. Single repository, no checkout or payment state machine.

---

## 1. Executive Summary
- **Ticket**: `BS-1461` — Add missing translations to VSF language file for find a store
- **Target Repository**: `brompton-vsf`
- **Verified Against**: `origin/dev` @ `5c262cf7` (13 November 2026, after `git fetch --all --prune`; local `HEAD` `ba97db51` is behind, so files were read with `git show origin/dev:<path>`). The key table and the bike-type and booking edits were first written at `0a068e28` and merged to `dev` in `524ef2c5` on 4 November 2026.
- **Dev Total SPs**: `2.0` · **Complexity Tier**: `M`
- **Specification Basis**: Working Fallback approved by the developer on 26 October 2026, amended on 12 November 2026. The first scope updated the phrases in the translation sheet and left the store-type dropdown to `BS-1544`. QA failed that scope on 12 November 2026 (comment `473444`, Jira status `35. Defect`), so the store-type dropdown now belongs to this story. Its wording waits for David Tidy's review of the Store types pick list (`po-questions.md` question 1).
- **One-sentence outcome**: The six non-English shops show the sheet's finder labels, the bike-type names, "Not Sure", and (once David's wording arrives) the store-type names are translated on screen, and search, the feature flags, analytics, and the dealer email keep the English values they already store.

---

## 2. System Invariants & Cross-System Contracts

1. **Vue i18n fallback**: Vue i18n is the lookup that turns a phrase key into the sentence for the current shop. A missing key falls back to UK English (`en-GB`), and if that file also lacks the key the customer sees the key text.
   - Evidence: `brompton-vsf` @ `0a068e28`, unchanged at `5c262cf7` — `i18n.config.ts:41-45` (Belgium `en-BE` loads `en.js`) and `i18n.config.ts:63` (`fallbackLocale: 'en-GB'`).
2. **Result line stays two lookups**: The bold count and the nearby phrase are separate, then the address is appended. Sindujan Krishnamoorthy asked for that split on 7 July 2026 because the two parts are styled differently.
   - Evidence: `pages/StoreFinder/StoreFinder.vue:29-30` and `:54-55`.
3. **Search identity**: The store-type option value is the English `name`. Submit finds the filter object by that name, the Channel Metafield flags (per-shop settings stored in BigCommerce) hide Test Rides and Bike Hire Dock by matching that name against the enum value, the GTM `filter_click` and `store_search.store_type` events send it, and the `sf_selectedStoreType` `ssrRef` compares it. Only the visible option text may be translated. The bike-type option value is the attribute id (`C_Line_Dealer__c` or `*`), and `getFilteredStores` matches that id, not the visible words.
   - Evidence @ `5c262cf7`: `StoreFinderForm.vue:53-59` (store-type option), `:118-126` (flag filter), `:141` (submit lookup), `:309-310` (GTM watch). `composables/useStoreFinder/types/index.ts:28,36`. `composables/useGTM/events/index.ts:397`. `composables/useStoreFinder/index.ts:14,28`. `composables/useStoreFinder/assets/index.ts:222-256` (store types) and `:314-356` (bike types). `composables/useStoreFinder/helpers/index.ts:75-84` and `:109-111`.
4. **Booking identity**: The booking bike list submits the English label (`C Line` or `Not Sure`) to the dealer email and to `book_a_test_ride_form.bike_type`. That contract belongs to parked `BS-2503` and stays English in this story.
   - Evidence: `StoreFinderBTRF.vue:45-52`, `:158-162`, `:204`, `:249`.
5. **Date token**: Morning and Afternoon are English keys internally. The picker emits the translated word, and submit treats the last whitespace-separated word as the time. "As soon as possible" is compared as the whole translated string before that split.
   - Evidence: `StoreFinderDateTimePicker.vue:161`, `:302-313`, `:337-341`. `StoreFinderBTRF.vue:190-197`.
6. **Bloomreach is a separate store**: Bloomreach is the content system that stores page articles separately from these dictionaries. The article under the map and the marketing tick box do not read the language files.
   - Evidence: `StoreFinder.vue:85` (`find-a-store-page-container`). `StoreFinderBTRF.vue:68-80` and `StoreFinderCF.vue:50-63` (`marketingSignUpCheckboxLabel` via `v-html`).
7. **No new customer data in analytics**: This story adds no `dataLayer` field. `store_search` keeps the English store-type name and the bike attribute id. The booking event already sends hashed email and phone. Do not add a new field, and do not let a translated label become `bike_type`.

---

## 3. Implementation Approach (Ponytail Minimalism Ladder)

| Rung | Finding |
| :--- | :--- |
| 1. History & Sibling Check | Acceptance criteria of 1 September 2026 name six shops. `BS-1544` (store accreditation labels) was parked on 9 September 2026 with no acceptance criteria. QA comment `473444` (12 November 2026) failed this story on the store-type list, and David Tidy is reviewing the sheet's Store types pick list. Sindujan's 7 July 2026 comment keeps the bold count separate from "available near" and records that "Try Brompton" was not found on the page. |
| 2. Wiki → Graph → Code | `.wiki/domain/find-a-store.md` already cites the dropdowns, the Belgium locale, and the fallback. Live read on `0a068e28` confirmed the dictionary gaps and the sheet at the Google link in the current Jira Technical Analysis field. |
| 3. Existing Composable / Service | Reuse `$t` / `$tc`. Do not add a translation helper. |
| 4. Platform Native | Vue i18n message files and `$tc` plural interpolation. A value of `{n}` with no pipe is used for every count. |
| 5. Installed Package | `@nuxtjs/i18n` is already installed. No new dependency. |
| 6. Minimal Extension | Pass the visible bike-type name, the visible store-type name, and the booking option through `$t`. Keep `:value` as the English id or the English option string. The bike-type option at `StoreFinderForm.vue:66-72` is the pattern the store-type option copies. |
| 7. New Logic (only if needed) | None. No new function. |

**Chosen approach**: The sheet is the wording source, and the templates already call most of these keys, so the six dictionaries take the sheet cells that match an existing key or a key this story adds for a label the template already prints. Three template spots call `$t` for text that was printed raw: the bike-type option and the booking option (merged in `524ef2c5`), and the store-type option (the 12 November 2026 defect fix). Filter values and the submitted bike name stay English, so `getFilteredStores`, the Channel Metafield flags, GTM, and the dealer email keep their current contracts. The store-type keys wait for David Tidy's reviewed wording; nothing from sheet rows 11 to 17 is copied before then.

---

## 4. Exact Files to Modify & Create

### Modify

| File | Change | Preserve |
| :--- | :--- | :--- |
| `lang/de.js`, `lang/fr.js`, `lang/es.js`, `lang/it.js`, `lang/nl.js`, `lang/ja.js` | Apply the key table below. Use the code key spelling, not the sheet's lowercase label. Trim trailing whitespace and line breaks from Spanish cells. Do not write a key when the sheet cell is blank. | `en.js`, `en-US.js`, `en-SG.js`. Morning, Afternoon, First Name, Last Name, Message. Do not clear a Japanese key. |
| `components/brompton/molecules/StoreFinderForm/StoreFinderForm.vue` (`:66-72`, merged) | Visible bike-type text is `{{ $t(bikeType.name) }}`. `:value` stays `bikeType.value`. `:key` stays `bikeType.name`. | Submit at `:137-143` stays an English filter object plus the bike attribute id. |
| `components/brompton/molecules/StoreFinderForm/StoreFinderForm.vue` (`:58`, defect fix) | Visible store-type text becomes `{{ $t(storeType.name) }}` (snippet below). | `:value="storeType.name"` and `:key="storeType.name"` at `:55-56`, `filteredStoreTypes` at `:118-127`, the submit lookup at `:141`, the default `ref(storeFinderDefaultStoreType.name)` at `:129`, and the GTM watch at `:309-310`. |
| `lang/de.js`, `lang/fr.js`, `lang/es.js`, `lang/it.js`, `lang/nl.js`, `lang/ja.js` (defect fix) | Add the eight store-type keys next to `"Store Type"` (`de.js:453`, `fr.js:452`, `es.js:452`, `it.js:452`, `nl.js:452`, `ja.js:453`), using David Tidy's reviewed values only. Skip a key whose reviewed cell is blank or still the English words. | `en.js`, `en-US.js`, `en-SG.js`. Every key in the key table below. |
| `components/brompton/molecules/StoreFinderForm/StoreFinderForm.spec.ts` (`:152-192`, defect fix) | The case "translates the bike-type label and keeps the English store-type row and bike value" flips: line `:190` expects `Translated Test Rides`, and `:191` still expects the value `Test Rides`. Rename the case to say both labels translate and both values stay English. | The flag cases at `:89-148` use the global pass-through `$t` from `jest.setup.js:21-22` and need no edit. |
| `components/brompton/molecules/StoreFinderCF/StoreFinderContactFormField.vue` (`:39`) | `<option v-for="option in options" :key="option" :value="option">{{ $t(option) }}</option>`. | The contact form (`StoreFinderCF.vue:27-48`) never passes `inputType="dropdown"`. The label stays `$t(label)`. The input event still emits `$event.target.value`. |

### Create (if any)

| File | Purpose |
| :--- | :--- |
| None after review | `tests/unit/lang/findAStoreCopy.spec.ts` was created in commit `b2a1d1b6` and removed in `89ac964b` (4 November 2026), at Sindujan Krishnamoorthy's request on PR #1810. It is absent from `dev` after merge `524ef2c5`. No unit test reads the language files now. |

### Key table (sheet → code key)

`LEAVE` means the file already matches the sheet. Do not touch that key. `ADD` means the key is absent today, including from `en.js`, so the customer currently sees the key text. `SHEET` marks the 14 cells that commit `ea69891a` moved off the sheet after Kamil Stepien's first review. Kamil then requested changes on 29 October 2026, and `498125ac` put them back to the sheet value shown. That is what merged to `dev` in `524ef2c5` on 4 November 2026 (re-read from `origin/dev` `lang/*.js` on 10 November 2026).

| Code key | de | fr | es | it | nl | ja |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `Store count` | `{n}` | `{n}` | `{n}` | `{n}` | `{n}` | `{n}` |
| `available near` | SHEET `Händler in der Nähe` | SHEET `Magasins à proximité` | SHEET `Tiendas disponibles cerca` | SHEET `Negozi disponibili nelle vicinanze` | SHEET `Nabije beschikbare winkels` | UPDATE `お近くの店舗` (today `近くの在庫あり` at `ja.js` around `:408`) |
| `Bike Type` | LEAVE `Bike Modell` | LEAVE `Type de vélo` | LEAVE `Tipo de bicicleta` | UPDATE `Modello di bici` | UPDATE `Fietstype` | UPDATE `モデル選択` |
| `Preferred Date and Time` | UPDATE `Bevorzugtes Datum & Zeit` | UPDATE `Date et horaire souhaités` | UPDATE `Fecha y horario preferidos` | UPDATE `Data e orario desiderati` | UPDATE `Voorkeursdatum en -tijd` | LEAVE `希望日時` |
| `Book a Test Ride` | UPDATE `Probefahrt buchen` | UPDATE `Réserver un essai` | SHEET `Agenda una prueba de manejo` | SHEET `Prenota un test ride` | UPDATE `Boek een testrit` | LEAVE `試乗を予約する` |
| `As soon as possible` | LEAVE `Sobald wie möglich` | LEAVE `Dès que possible` | LEAVE `Lo antes posible` | LEAVE `Appena possibile` | LEAVE `Zo snel mogelijk` | UPDATE `最短でのご案内を希望` |
| `Apply` | LEAVE `Anfragen` | UPDATE `Confirmer` | UPDATE `Confirmar` | SHEET `Confermare` | UPDATE `Bevestig` | LEAVE `申し込む` |
| `Time` | LEAVE `Zeit` | UPDATE `Horaire` | LEAVE `Hora` | UPDATE `Orario` | LEAVE `Tijd` | LEAVE `時間` |
| `Morning` | LEAVE | LEAVE | LEAVE | LEAVE | LEAVE `Ochtend` | LEAVE |
| `Afternoon` | LEAVE | LEAVE `Après-midi` | LEAVE | LEAVE | LEAVE `Middag` | LEAVE |
| `All Bike Types` | SHEET `Alle Bike Typen` | ADD `Tous les modèles` | SHEET `Todos modelos de bicicletas` | SHEET `Tutti modelli di bici` | ADD `Alle fietstypes` | ADD `すべてのモデル` |
| `Not Sure` | ADD `Nicht sicher` | ADD `Je ne sais pas` | ADD `No estoy seguro` | ADD `Non sono sicuro` | SHEET `Onzeker` | ADD `未定` |
| `Product availability:` | ADD `Produktverfügbarkeit` | ADD `Disponibilité des produits` | ADD `Disponibilidad del producto` | ADD `Disponibilità del prodotto` | SHEET `Product beschikbaarheid` | ADD `取扱モデル` |
| `Services available:` | ADD `Verfügbare Dienstleistungen` | ADD `Services disponibles` | ADD `Servicios disponibles` | ADD `Servizi disponibili` | SHEET `Diensten beschikbaar` | ADD `サービス内容` |

### Store-type option (defect fix, proposed)

```vue
<option
  v-for="storeType in filteredStoreTypes"
  :key="storeType.name"
  :value="storeType.name"
>
  {{ $t(storeType.name) }}
</option>
```

The eight code keys are the `name` strings at `composables/useStoreFinder/assets/index.ts:224-252`: `All Stores`, `Test Rides`, `Brompton Junction Store`, `Brompton Bike Hire Dock`, `Service Only`, `Electric Bike Retailers`, `Gold Retailer`, `Retailer`. No `lang/*.js` file has any of them today, and no literal `$t('<name>')` call exists elsewhere in the repo. The values are not in this spec on purpose: David Tidy is reviewing the Store types pick list (Teams, 12 November 2026), and Brompton Bike Hire Dock is not in the sheet. A key that is not added falls back to the English name.

The colon is part of the code key for the two headings (`StoreFinderDetails.vue:40` and `:54`). The sheet sentences do not include a colon. Store the sheet sentence as the value.

Do not add keys for `A Line`, `C Line`, `P Line`, `T Line`, `G Line`, or the electric line names. The sheet keeps those English names, and the Japanese cells for A Line and the electric lines are blank. `$t('C Line')` then falls back to the key text, so the customer still sees "C Line". `storeFinderBikeTypes` names are those strings (`assets/index.ts:314-355`). The booking list uses the same English labels from `ATTRIBUTE_META_CONFIG` (`types/index.ts:39-49`) plus the literal `Not Sure` (`StoreFinderBTRF.vue:158-162`).

`As soon as possible` on the Japanese shop changes the string stored as preferred date and preferred time, because submit copies `i18n.t('As soon as possible')` when that choice is selected (`StoreFinderBTRF.vue:190-192`). The Japanese sheet cell has no spaces, and the equality check runs before the last-word split, so the date parser still treats it as one choice. Morning and Afternoon stay single tokens. French `Après-midi` is one token. Do not edit those keys.

### Key contracts (interfaces, `ssrRef` keys, env mappings)

- `sf_results`, `sf_findNearestStoresResponse`, `sf_selectedStoreType`, `sf_selectedBikeType` — `composables/useStoreFinder/index.ts:20-26`. Do not read or write them in this story.
- `storeFinderBikeTypes[].value` — attribute id or `*`. `storeFinderBikeTypes[].name` — English display key.
- `testRideForm.bikeType` — English option string after `:value="option"`.
- No `NUXT_ENV_*` change. `nuxt.config.js` has no `env` block to update.

---

## 5. Technical Blockers & Story Dependencies

| Item | Status | Impact |
| :--- | :--- | :--- |
| Question 1 in `po-questions.md` (sheet labels vs the whole page) | Closed by the developer on 26 October 2026. Build the phrases in the sheet. The 22 October note had the same fallback while the question stayed open. | Does not block this story. This is not a Product confirmation. |
| Kamil Stepien comment `470355` (26 October 2026, 07:42 UTC) | Delivery note. Johash is checking the work and plans to raise the pull request the same day. Acceptance criteria and the Technical Analysis field are unchanged. The field still points at the translation sheet. | Does not change this spec. |
| QA defect `473444` (Udana Rathnayaka, 12 November 2026) | Store Type dropdown still English on all six shops; Jira status `35. Defect`. | Moves the store-type option onto this story (section 4, defect fix rows). |
| `po-questions.md` question 1: David Tidy's reviewed store-type wording | **RED.** David said on Teams on 12 November 2026 that he is reviewing the Store types pick list. No values yet. | Blocks the eight store-type keys. The template line and the test flip can be written, but nothing ships from sheet rows 11 to 17 until he answers. If nobody replies, the dropdown stays English. |
| `po-questions.md` question 2: `BS-1544` Translate store accreditation levels | Parked 9 September 2026, no acceptance criteria. Product to confirm in Jira that the list now belongs here and whether `BS-1544` closes. | Does not block code. |
| `po-questions.md` question 3: nine live cells outside the pick list | Developer decision of 12 November 2026: ask Product separately (`translation-sheet-verification-independent.md`). | Does not block the defect fix. Default: leave them as the sheet has them. |
| `BS-2503` dealer-email translation | Parked. | `:value="option"` keeps the English bike name in the email and in `bike_type`. |
| Bloomreach article `find-a-store-page-container` | Not read in refinement. | A dictionary edit cannot change it. |
| Former question 3 of 4 November 2026 (14 reviewed cells) | Closed: Kamil's change request restored the sheet wording, merged in `524ef2c5`. | The key table in section 4 matches `dev`. |

### Future reference if a concern is raised later

On 26 October 2026 the developer closed the open question so development can start. The acceptance criteria say the copy is entirely in the local language. This story updates the phrases the sheet already lists, plus the store-type dropdown since the 12 November 2026 QA defect. The sheet does not cover the whole page. If Product, QA, or a reviewer later says the page is still partly in English, compare their example with this list before changing the spec. This list is the record of that decision.

Left in place on purpose:

- The map marker alt text (`assets/index.ts:186-218`, set on the DOM at `helpers/index.ts:42` with no `$t`). It repeats the accreditation names in English for screen readers.
- Map, Grid, and Store Details. The sheet has no line. Five of the language files still have the English words. Japanese already has グリッドビュー, マップビュー, and 店舗情報.
- Service row text `Test rides` and `Workshop and servicing` (`types/index.ts:51-52`, rendered raw at `StoreFinderDetails.vue:56-58`).
- Bike model names left in English on the sheet, and blank Japanese model cells.
- The article under the map, and the marketing tick box, both in Bloomreach.
- The country list (`storeFinderCountries`, printed with no `$t` at `StoreFinderForm.vue:6-12`).
- The missing key `Use my current location` (button `aria-label` only). The image `alt` is the hardcoded English word Location.
- The hardcoded sentence `* indicates a required field` (`StoreFinderBTRF.vue:21`) and the close button `aria-label` `Book test ride close form` (`StoreFinderBTRF.vue:15`).
- The fallback option text `No options available` (`StoreFinderContactFormField.vue:38`).
- "Try Brompton". It is not a label on the page. The only repository match is the Engage campaign name `Try Brompton Test Ride Dealer Email`. The Japanese sheet cell is still the English words.
- Japanese `First Name` = 姓 and `Last Name` = 名 (`lang/ja.js` around `:83-84`). The account screens use the same keys (`ProfileUpdateForm.vue`, `ShippingAddressForm.vue`). The sheet does not include them.
- Japanese `Message` is the 1000-character warning, not a field label (`lang/ja.js` around `:447`). The sheet does not include it.

Store-type cells that David Tidy is re-reviewing (Teams, 12 November 2026). Wait for his values; do not paste the current sheet cells:

- Dutch All Stores is `Namiddag`, the Dutch word for afternoon.
- Dutch Electric Bike Retailers is `Electric Only`, which is a different accreditation value and is not a dropdown row.
- Italian Electric Bike Retailers is `Rivendiri Electric`.
- German `E-Bike Händler` and `Gold Händler` are missing hyphens (`translation-sheet-verification-independent.md`).
- German, Italian, Dutch, and Japanese Service Only cells are still the English words, and the Japanese Electric Bike Retailers cell is blank.
- Brompton Bike Hire Dock is in the dropdown (`assets/index.ts:236`) and absent from the sheet.
- Several English USA store-type cells are blank. Do not let a blank USA cell wipe `en-US.js`.

---

## 6. Blast Radius & 11 Storefronts

- **Shared callers**: `pages/StoreFinder/StoreFinder.vue` is the only parent of `StoreFinderForm`. `StoreFinderBTRF.vue` is the only dropdown parent of `StoreFinderContactFormField`. `StoreFinderCF.vue` uses that field for text inputs and a message box. `StoreFinderDetails.vue`, `StoreFinderMap`, and `StoreFinderResults` render the filtered list and do not format these labels. `First Name` and `Last Name` are also `$t` keys on the account screens, which is why this story does not edit them.
- **Locking tests**: See the table in section 9. This story should not require edits to `helpers.spec.ts`, `useStoreFinder.spec.ts`, `StoreFinderDetails.spec.ts`, `StoreFinderDateTimePicker.spec.ts`, or `StoreFinderBTRF.spec.ts`.
- **11 storefronts**: All eleven shops render the same Find a Store templates. Germany, France, Spain, Italy, the Netherlands, and Japan load `de.js`, `fr.js`, `es.js`, `it.js`, `nl.js`, and `ja.js`. The United Kingdom loads `en.js` as `en-GB`. Belgium loads that same `en.js` as `en-BE`. Global is `en-GB`, so it loads `en.js` too. The United States loads `en-US.js`. Singapore loads `en-SG.js`. This story does not edit the three English files. Localhost defaults to the US locale unless `LOCALHOST_ISO_CODE` is set (`storefronts.config.ts:214-216`).
- **Env mapping trap**: None for this story. The existing `DEFAULT_JUNCTION_PRIORITY_RADIUS` fallback stays where it is.

`StoreFinderForm.spec.ts` asserts the store-type option text `Test Rides` and `Brompton Bike Hire Dock` via `.text()` in the flag cases (`:89-148`). Those mounts use the global pass-through `$t` from `jest.setup.js:21-22`, so they stay green after the defect fix. The case at `:152-192` passes its own `$t` mock that translates `Test Rides`, and it is the one test that must flip (section 4).

The store-type keys reach only the six non-English shops. The United Kingdom, Global, and Belgium (`en.js`), the United States (`en-US.js`), and Singapore (`en-SG.js`) have no store-type keys, so Vue i18n falls back to `en-GB` and then returns the key, which is the English name (`i18n.config.ts:63`). A dynamic `$t(var)` elsewhere (`pages/Category/Category.vue:37,62`, `FacetsSidebar.vue:22`, `FiltersPanel.vue:10`, `ProductTechSpecs.vue:71`, `Product.vue:127`) would also translate if its data ever equals one of the eight strings; `Retailer` is the only generic one. No such data was seen, and a translated `Retailer` there would still be correct wording.

---

## 7. CMS / Env / Config Dependencies

| Dependency | Owner action | Fallback if missing |
| :--- | :--- | :--- |
| Translation sheet `1IXFv6a4EZ2QvtHNvPtR9n2MFSVPPtunEzC4o2unh0Vo`, gid 0 | Already the wording source. Implement from the key table in section 4, which was copied from that sheet on 22 October 2026. | Do not invent a sentence. If the sheet has moved, stop and re-read it. |
| Bloomreach `find-a-store-page-container` | No edit in this story. | The article stays whatever that shop's content document already shows. |
| Bloomreach `marketingSignUpCheckboxLabel` | No edit in this story. | A missing tick-box label does not fall back to the UK sentence inside that loader. |
| `NUXT_ENV_*` | No new variable. | Not applicable. |

---

## 8. Security / PII / GDPR

- **PII touched?** No new field. The booking form already sends name, email, and phone to the dealer email.
- **GTM / analytics**: No new `dataLayer` event. `bike_type` on `book_a_test_ride_form` stays the English option string when the option has `:value="option"`. If `:value` is omitted, Vue submits the translated text, including a translated "Not Sure", to the dealer email, to Engage, and to analytics. That is the failure the explicit value prevents. `store_search` and `filter_click` keep the English store-type name and the bike attribute id, because the store-type `:value` stays English (`StoreFinderForm.vue:309-310`, `useGTM/events/index.ts:397`). Do not copy the legacy hashed email or phone pattern into any new event.
- **Cookies / consent**: No Cookiebot change.
- **Secrets**: No credentials in client bundles.

---

## 9. Verifier Loop, Locking Tests & QA Smoke Plan

### Red-Green Verifier Loop (`/implement-ticket`)

1. **Baseline Green**: Run `StoreFinderForm.spec.ts`, `StoreFinderContactFormField.spec.ts`, `StoreFinderDateTimePicker.spec.ts`, `StoreFinderBTRF.spec.ts`, `StoreFinderDetails.spec.ts`, and `tests/unit/composables/useStoreFinder/helpers.spec.ts`.
2. **Red**: Add the dictionary spec and the two component cases below. Confirm they fail because `available near` is missing, `Store count` is still the English plural, the bike option text is the raw English name, and the booking option has no separate English value. The branch `feature/BS-1461-find-a-store-translations` already has these edits uncommitted on `0a068e28`. To see Red, revert `{n}`, the `available near` entry, `$t(bikeType.name)`, and `:value="option"`, run the new tests, then restore those lines. Do not treat the dirty tree as the baseline.
3. **Green**: Apply the key table and the two template edits until those tests and the linters pass. If the working tree already matches the key table, this step is a confirmation, not a second rewrite.
4. **Regression**: Re-run the baseline files. `StoreFinderDateTimePicker.spec.ts` mocks Ochtend and Middag and must stay green without an edit to `nl.js` Morning or Afternoon.
5. **Defect fix (store type)**: Baseline Green on `origin/dev`, then flip `StoreFinderForm.spec.ts:190` to expect `Translated Test Rides` and confirm it fails (**Red**) against `{{ storeType.name }}`. Change `StoreFinderForm.vue:58` to `{{ $t(storeType.name) }}` (**Green**). Revert that one line to see the case fail again, then restore it. Add the store-type keys only after David Tidy's values arrive; the keys have no unit test, so review and the QA smoke check them.

> `brompton-vsf` unit tests are Jest `.spec.ts` files. Use the command matrix in `/implement-ticket`.

### Unit test cases to add or update

| Spec file | Scenario and exact input | Oracle | Target mutant killed |
| :--- | :--- | :--- | :--- |
| `StoreFinderForm.spec.ts` (`:152-192`, updated for the defect) | Mock `$t('C Line')` to `Translated C Line` and `$t('Test Rides')` to `Translated Test Rides`. Render the bike-type and store-type options. | The C Line option text is `Translated C Line` and its value is `C_Line_Dealer__c`. The Test Rides option text is `Translated Test Rides` and its value is `Test Rides` (QA defect `473444`: the dropdown shows the shop's language; section 2 invariant 3: the value stays English). | Replacing `{{ $t(bikeType.name) }}` with `{{ bikeType.name }}`, reverting `{{ $t(storeType.name) }}` to `{{ storeType.name }}`, or binding `:value` to the translated text fails this case. |
| `StoreFinderContactFormField.spec.ts` | Mount with `inputType="dropdown"`, `options: ['Not Sure']`, and `$t('Not Sure')` returning `Translated Not Sure`. Select that option. | The option text is `Translated Not Sure`. The value attribute is `Not Sure`. The input event emits `Not Sure`. The existing input and textarea cases still pass. | Removing `:value="option"` makes the value the translated sentence and fails this case. |

The dictionary spec that once locked the key table was removed after review on 29 October 2026. A wrong or missing value in the six language files no longer fails Jest, so the key table is checked by review and by the QA smoke below.

### QA smoke (human)

- [ ] Happy path: On the German shop, search Find a Store and confirm a bold number, then "Händler in der Nähe", then the address with no linking word (sheet wording). The bike-type list shows "Alle Bike Typen". C Line still filters C Line shops.
- [ ] Sheet phrases: On the French, Spanish, Italian, and Dutch shops the nearby phrase is the sheet value in the key table, followed by the address. Dutch "Not Sure" reads "Onzeker", Spanish booking reads "Agenda una prueba de manejo", Italian booking reads "Prenota un test ride", and the Italian date picker button reads "Confermare".
- [ ] Booking value: On the German booking form, choose "Nicht sicher" and submit a test request. The dealer email and `bike_type` still say "Not Sure".
- [ ] Dutch edge: Morning is "Ochtend" and Afternoon is "Middag".
- [ ] Store type (after David's wording is added): On each of the six shops the Store Type options read in that language, choosing Test Rides still returns test-ride shops, and on a shop with bike hire switched on "Brompton Bike Hire Dock" shows either David's wording or the English name. The UK shop still reads "All Stores".
- [ ] Japanese edge: The bold count is a number, the nearby words are "お近くの店舗", and "As soon as possible" reads "最短でのご案内を希望". A Line still reads "A Line".
- [ ] Untouched regression: The UK shop, including Belgium which shares that English file, keeps today's English finder labels. The contact-the-store form has no translated dropdown. Map and Grid stay as they are today on the German shop.

### Postman (if API/payload changes)

- No request payload changes. The booking email body still sends the English bike name. Do not add a Postman request.

---

## How to Defend This in Refinement

- **Why this approach**: The developer set the translation sheet as this story's wording on 26 October 2026, and Find a Store already looked most of those phrases up, so the first change was six language files plus two places that printed a name with no lookup. QA then read the acceptance criteria literally and failed the English store-type list. That list is the third place, and it takes the same one-line fix as the bike-type list. Section 5 is the list to show if a later review says the page is still partly in English.
- **Why the store-type keys wait**: David Tidy is re-reviewing the pick list, and the current cells include the Dutch word for afternoon under All Stores. Copying them now would ship wording he is about to change. The template line falls back to English for any key not yet added, so it is safe to merge on its own.
- **Alternatives rejected**: Combining the result into one sentence would drop the bold count the page styles on its own. Translating the store-type `name` itself would break the shop search, the Channel Metafield flags for Test Rides and Bike Hire Dock, the GTM `store_type` value, and the saved search state, which all match the English name. Leaving the list for the parked `BS-1544` leaves it with no owner and no acceptance criteria.
- **Invariants protected**: Shop search still matches the English store-type name and the bike-type attribute id. The dealer email and the booking analytics field keep the English bike name. The United Kingdom, the United States, Singapore, Belgium, and Global stay on their English files. This story adds no analytics field for a customer email, phone, or name.
