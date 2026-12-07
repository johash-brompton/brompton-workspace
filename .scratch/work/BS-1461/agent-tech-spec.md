# `BS-1461` — 9-Point AI-Agent Technical Spec (`agent-tech-spec.md`)

> **Audience**: AI agents (`/implement-ticket`, `/senior-review`) and developers who need exact file paths, line ranges, interfaces, and Red-Green verifier steps.
> **Not for Jira paste**: Human-facing Three-Amigos copy lives in `jira-tech-analysis.md` (Tier M after the 12 November 2026 defect).
> **Model Fit**: Tier Standard. Single repository, no checkout or payment state machine.

---

## 1. Executive Summary
- **Ticket**: `BS-1461` — Add missing translations to VSF language file for find a store
- **Target Repository**: `brompton-vsf`
- **Verified Against**: `origin/dev` @ `5c262cf7` (13 November 2026, after `git fetch --all --prune`; local `HEAD` `ba97db51` is behind, so files were read with `git show origin/dev:<path>`). The key table and the bike-type and booking edits were first written at `0a068e28` and merged to `dev` in `524ef2c5` on 4 November 2026.
- **Re-verified for the 4 December 2026 sync**: `origin/dev` @ `bb8aa8d9` (7 December 2026). The six foreign files and the three English files each gained lines from sibling stories after `5c262cf7`, below the keys this spec cites. The cited lines were re-read and still hold.
- **Dev Total SPs**: `2.5` · **Complexity Tier**: `M`
- **Specification Basis**: Working Fallback approved by the developer on 26 October 2026, amended on 12 November 2026 and on 4 to 7 December 2026. The first scope updated the phrases in the translation sheet and left the store-type dropdown to `BS-1544`. QA failed that scope on 12 November 2026 (comment `473444`, Jira status `35. Defect`), so the store-type dropdown now belongs to this story. David Tidy supplied the reviewed wording on 1 December 2026 (comment `476307`, `Store Finder Translations.xlsx`). The developer's grill decisions G1 to G5 (`grill-log.md`) set how it is applied.
- **One-sentence outcome**: The six non-English shops show the store-type names, the corrected finder phrases from David's workbook, the bike-type names, and "Not Sure" in their own language, and the result line places the address where each language needs it. Search, the feature flags, analytics, and the dealer email keep the English values they already store.

---

## 2. System Invariants & Cross-System Contracts

1. **Vue i18n fallback**: Vue i18n is the lookup that turns a phrase key into the sentence for the current shop. A missing key falls back to UK English (`en-GB`), and if that file also lacks the key the customer sees the key text.
   - Evidence: `brompton-vsf` @ `0a068e28`, unchanged at `5c262cf7` — `i18n.config.ts:41-45` (Belgium `en-BE` loads `en.js`) and `i18n.config.ts:63` (`fallbackLocale: 'en-GB'`).
2. **Result line keeps the bold count separate; the address moves into the phrase**: The bold count stays its own `<b>` element, as Sindujan Krishnamoorthy asked on 7 July 2026 because the two parts are styled differently. Since grill decision G5 (7 December 2026), the nearby phrase takes the address as a `{location}` placeholder instead of having it appended. Japanese needs the place before the words (`{location} 周辺の店舗`, workbook note H13). Every language file that holds `available near` must contain `{location}`: Vue i18n leaves a named placeholder out when the message lacks it, so a file without it drops the address with no error.
   - Evidence @ `bb8aa8d9`: `pages/StoreFinder/StoreFinder.vue:29-30` and `:54-55` today; `available near` is in all nine `lang/*.js` files (`en.js:411`, `en-US.js:410`, `en-SG.js:410`, `de.js:438`, `fr.js:437`, `es.js:437`, `it.js:437`, `nl.js:437`, `ja.js:408`).
3. **Search identity**: The store-type option value is the English `name`. Submit finds the filter object by that name, the Channel Metafield flags (per-shop settings stored in BigCommerce) hide Test Rides and Bike Hire Dock by matching that name against the enum value, the GTM `filter_click` and `store_search.store_type` events send it, and the `sf_selectedStoreType` `ssrRef` compares it. Only the visible option text may be translated. The bike-type option value is the attribute id (`C_Line_Dealer__c` or `*`), and `getFilteredStores` matches that id, not the visible words.
   - Evidence @ `5c262cf7`: `StoreFinderForm.vue:53-59` (store-type option), `:118-126` (flag filter), `:141` (submit lookup), `:309-310` (GTM watch). `composables/useStoreFinder/types/index.ts:28,36`. `composables/useGTM/events/index.ts:397`. `composables/useStoreFinder/index.ts:14,28`. `composables/useStoreFinder/assets/index.ts:222-256` (store types) and `:314-356` (bike types). `composables/useStoreFinder/helpers/index.ts:75-84` and `:109-111`.
4. **Booking identity**: The booking bike list submits the English label (`C Line` or `Not Sure`) to the dealer email and to `book_a_test_ride_form.bike_type`. That contract belongs to parked `BS-2503` and stays English in this story.
   - Evidence: `StoreFinderBTRF.vue:45-52`, `:158-162`, `:204`, `:249`.
5. **Date token**: Morning and Afternoon are English keys internally. The picker emits the translated word, and submit treats the last whitespace-separated word as the time. "As soon as possible" is compared as the whole translated string before that split.
   - Evidence: `StoreFinderDateTimePicker.vue:161`, `:302-313`, `:337-341`. `StoreFinderBTRF.vue:190-197`.
   - "As soon as possible" is also data. When the customer picks it, the translated sentence itself becomes the preferred date and the preferred time in the dealer email, from the Find a Store overlay and from the Book a Test Ride page. G3 changes that sentence on the German, Italian and Japanese shops, so dealers there receive the new wording. Every comparison reads the same `i18n.t` value within one page render, so nothing parses the old wording. The test-ride email story `BS-3805` needs only a non-empty string (contract C1 below).
   - Evidence @ `bb8aa8d9`: `StoreFinderBTRF.vue:238-240`, `pages/TestRide/TestRide.vue:519-531`.
6. **Bloomreach is a separate store**: Bloomreach is the content system that stores page articles separately from these dictionaries. The article under the map and the marketing tick box do not read the language files.
   - Evidence: `StoreFinder.vue:85` (`find-a-store-page-container`). `StoreFinderBTRF.vue:68-80` and `StoreFinderCF.vue:50-63` (`marketingSignUpCheckboxLabel` via `v-html`).
7. **No new customer data in analytics**: This story adds no `dataLayer` field. `store_search` keeps the English store-type name and the bike attribute id. The booking event already sends hashed email and phone. Do not add a new field, and do not let a translated label become `bike_type`.

---

## 3. Implementation Approach (Ponytail Minimalism Ladder)

| Rung | Finding |
| :--- | :--- |
| 1. History & Sibling Check | Acceptance criteria of 1 September 2026 name six shops. `BS-1544` (store accreditation labels) was parked on 9 September 2026 with no acceptance criteria. QA comment `473444` (12 November 2026) failed this story on the store-type list. David Tidy's workbook of 1 December 2026 (comment `476307`) supplies the store-type names and six corrected finder phrases. Sindujan's 7 July 2026 comment keeps the bold count separate from "available near" and records that "Try Brompton" was not found on the page. |
| 2. Wiki → Graph → Code | `.wiki/domain/find-a-store.md` already cites the dropdowns, the Belgium locale, and the fallback. Live read on `0a068e28` confirmed the dictionary gaps and the sheet at the Google link in the current Jira Technical Analysis field. |
| 3. Existing Composable / Service | Reuse `$t` / `$tc`. Do not add a translation helper. |
| 4. Platform Native | Vue i18n message files and `$tc` plural interpolation. A value of `{n}` with no pipe is used for every count. |
| 5. Installed Package | `@nuxtjs/i18n` is already installed. No new dependency. |
| 6. Minimal Extension | Pass the visible bike-type name, the visible store-type name, and the booking option through `$t`. Keep `:value` as the English id or the English option string. The bike-type option at `StoreFinderForm.vue:66-72` is the pattern the store-type option copies. |
| 7. New Logic (only if needed) | None. No new function. |

**Chosen approach**: The sheet is the wording source, and the templates already call most of these keys, so the six dictionaries take the sheet cells that match an existing key or a key this story adds for a label the template already prints. Three template spots call `$t` for text that was printed raw: the bike-type option and the booking option (merged in `524ef2c5`), and the store-type option (the 12 November 2026 defect fix). Filter values and the submitted bike name stay English, so `getFilteredStores`, the Channel Metafield flags, GTM, and the dealer email keep their current contracts. The defect fix of 4 to 7 December 2026 adds the seven store-type keys from David Tidy's workbook, overwrites six existing keys with his corrected wording, and passes the address into `available near` as `{location}`, which changes two template lines. That is rung 4: Vue i18n named interpolation, with no new helper.

---

## 4. Exact Files to Modify & Create

### Modify

| File | Change | Preserve |
| :--- | :--- | :--- |
| `lang/de.js`, `lang/fr.js`, `lang/es.js`, `lang/it.js`, `lang/nl.js`, `lang/ja.js` | Apply the key table below. Use the code key spelling, not the sheet's lowercase label. Trim trailing whitespace and line breaks from Spanish cells. Do not write a key when the sheet cell is blank. | `en.js`, `en-US.js`, `en-SG.js`. Morning, Afternoon, First Name, Last Name, Message. Do not clear a Japanese key. |
| `components/brompton/molecules/StoreFinderForm/StoreFinderForm.vue` (`:66-72`, merged) | Visible bike-type text is `{{ $t(bikeType.name) }}`. `:value` stays `bikeType.value`. `:key` stays `bikeType.name`. | Submit at `:137-143` stays an English filter object plus the bike attribute id. |
| `components/brompton/molecules/StoreFinderForm/StoreFinderForm.vue` (`:58`, defect fix) | Visible store-type text becomes `{{ $t(storeType.name) }}` (snippet below). | `:value="storeType.name"` and `:key="storeType.name"` at `:55-56`, `filteredStoreTypes` at `:118-127`, the submit lookup at `:141`, the default `ref(storeFinderDefaultStoreType.name)` at `:129`, and the GTM watch at `:309-310`. |
| `lang/de.js`, `lang/fr.js`, `lang/es.js`, `lang/it.js`, `lang/nl.js`, `lang/ja.js` (defect fix) | Add the seven store-type keys from the defect-fix table below next to `"Store Type"` (`de.js:453`, `fr.js:452`, `es.js:452`, `it.js:452`, `nl.js:452`, `ja.js:453` @ `bb8aa8d9`). Overwrite the six phrase keys in that table with David Tidy's workbook values (grill G3). `available near` takes the `{location}` placeholder. Do not add `Brompton Bike Hire Dock` (G2) or a `Test Ride` key (no caller). | Every other key in the merged key table. Morning, Afternoon, First Name, Last Name, Message. |
| `lang/en.js` (`:411`), `lang/en-US.js` (`:410`), `lang/en-SG.js` (`:410`) (defect fix) | `"available near": "available near {location}"`, so the English shops keep today's wording after the template change. | Every other key in the three English files. No store-type keys: English falls back to the `name`. |
| `pages/StoreFinder/StoreFinder.vue` (`:30` list view, `:55` grid view, defect fix) | `<span>{{ $t('available near', { location: selectedLocation.formatted_address }) }}</span>` (snippet below). | The bold `$tc('Store count', …)` at `:29` and `:54`, the `v-if` guards at `:28` and `:53`, and the `store-finder__sidebar-stats` and `store-finder__grid-view-stats` classes. |
| `components/brompton/molecules/StoreFinderForm/StoreFinderForm.spec.ts` (`:152-192`, defect fix) | The case "translates the bike-type label and keeps the English store-type row and bike value" flips: line `:190` expects `Translated Test Rides`, and `:191` still expects the value `Test Rides`. Rename the case to say both labels translate and both values stay English. | The flag cases at `:89-148` use the global pass-through `$t` from `jest.setup.js:21-22` and need no edit. |
| `components/brompton/molecules/StoreFinderCF/StoreFinderContactFormField.vue` (`:39`) | `<option v-for="option in options" :key="option" :value="option">{{ $t(option) }}</option>`. | The contact form (`StoreFinderCF.vue:27-48`) never passes `inputType="dropdown"`. The label stays `$t(label)`. The input event still emits `$event.target.value`. |

### Create (if any)

| File | Purpose | Follows |
| :--- | :--- | :--- |
| None after review | `tests/unit/lang/findAStoreCopy.spec.ts` was created in commit `b2a1d1b6` and removed in `89ac964b` (4 November 2026), at Sindujan Krishnamoorthy's request on PR #1810. It is absent from `dev` after merge `524ef2c5`. No unit test reads the language files now. | Not applicable |
| `tests/unit/lang/availableNearPlaceholder.spec.ts` (defect fix, in `61c051dd`) | One assertion per language file: the `available near` value in each of the nine `lang/*.js` files contains `{location}`. It locks only the placeholder that grill G5 makes load-bearing, not the wording, which answers Sindujan Krishnamoorthy's PR #1810 objection to a spec that locked the whole key table. The folder stays (grill G7, Decided by developer in grill, 2026-12-07). | `tests/unit/helpers/` mirrors root `helpers/`, and likewise `tests/unit/composables/`, `plugins/` and `stores/`. This file opens `tests/unit/lang/` on purpose to mirror root `lang/`. |
| `pages/StoreFinder/StoreFinder.spec.ts` (review fix B2) | Mounts the page and checks that both result lines show the searched address, so dropping the `{ location }` argument from `StoreFinder.vue:30` or `:55` fails a test (grill G6, Decided by developer in grill, 2026-12-07). It checks no wording. | `pages/TestRide/TestRide.spec.ts`, a colocated page spec that mounts the page with `@vue/test-utils` and stubs its composables with `jest.mock('~/composables/…')`. `pages/StoreFinder/StoreFinderUtils.spec.ts` already sits in this folder. |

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

### Defect-fix key table (David Tidy's workbook of 1 December 2026)

Source: `jira-attachments/Store-Finder-Translations-2026-12-01.xlsx`, sheet `Translations`, rows 2 to 13 (comment `476307`). `ADD` is a new key. `NEW` overwrites the merged value, which the merged key table above shows. `SAME` already equals the workbook. Copy each value exactly, including the German hyphens and the space in `{location} 周辺の店舗`. The workbook's `Product availability` cells have no colon. The code key keeps its colon, and the value gets none, like the merged values.

| Code key (workbook row) | de | fr | es | it | nl | ja |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `All Stores` (2) | ADD `Alle Geschäfte` | ADD `Tous les magasins` | ADD `Todas las tiendas` | ADD `Tutti i negozi` | ADD `Alle winkels` | ADD `すべての店舗` |
| `Test Rides` (3) | ADD `Probefahrten` | ADD `Essais` | ADD `Pruebas` | ADD `Prove su strada` | ADD `Proefritten` | ADD `試乗` |
| `Brompton Junction Store` (4) | ADD `Brompton Junction Geschäft` | ADD `Magasin Brompton Junction` | ADD `Tienda Brompton Junction` | ADD `Negozio Brompton Junction` | ADD `Brompton Junction-winkel` | ADD `Brompton Junction 店` |
| `Service Only` (5) | ADD `Nur Werkstatt` | ADD `Atelier uniquement` | ADD `Solo taller` | ADD `Solo assistenza` | ADD `Alleen werkplaats` | ADD `メンテナンスのみ` |
| `Electric Bike Retailers` (6) | ADD `E-Bike-Händler` | ADD `Revendeurs vélos électriques` | ADD `Distribuidores de bicis eléctricas` | ADD `Rivenditori bici elettriche` | ADD `E-bikedealers` | ADD `電動アシスト自転車取扱店` |
| `Gold Retailer` (7) | ADD `Gold-Händler` | ADD `Revendeur Gold` | ADD `Distribuidor Gold` | ADD `Rivenditore Gold` | ADD `Gold-dealer` | ADD `ゴールド取扱店` |
| `Retailer` (8) | ADD `Händler` | ADD `Revendeur` | ADD `Distribuidor` | ADD `Rivenditore` | ADD `Dealer` | ADD `取扱店` |
| `As soon as possible` (9) | NEW `So bald wie möglich` | SAME `Dès que possible` | SAME `Lo antes posible` | NEW `Il prima possibile` | SAME `Zo snel mogelijk` | NEW `できるだけ早く` |
| `Apply` (10) | NEW `Anwenden` | NEW `Appliquer` | NEW `Aplicar` | NEW `Applica` | NEW `Toepassen` | NEW `適用` |
| `All Bike Types` (11) | NEW `Alle Fahrradtypen` | NEW `Tous les types de vélos` | NEW `Todos los tipos de bici` | NEW `Tutti i tipi di bici` | NEW `Alle fietstypen` | NEW `すべての車種` |
| `available near` (13) | NEW `Geschäfte in der Nähe von {location}` | NEW `Magasins disponibles près de {location}` | NEW `Tiendas disponibles cerca de {location}` | NEW `Negozi disponibili vicino a {location}` | NEW `Beschikbare winkels in de buurt van {location}` | NEW `{location} 周辺の店舗` |
| `Product availability:` (14) | SAME `Produktverfügbarkeit` | SAME `Disponibilité des produits` | NEW `Disponibilidad de productos` | NEW `Disponibilità dei prodotti` | NEW `Productbeschikbaarheid` | NEW `在庫状況` |

Workbook row 12 (`Test Ride`) has no target. At `bb8aa8d9` there is no `Test Ride` key in any `lang/*.js` file and no `$t('Test Ride')` call. Store Type row 3 covers "Test Rides", and `Book a Test Ride` is a different key that the workbook does not change.

### Result line (defect fix, proposed)

```vue
<p v-if="selectedLocation && storeFinderResults && storeFinderResults.length" class="store-finder__sidebar-stats">
  <b>{{ $tc('Store count', storeFinderResults.length, { n: storeFinderResults.length }) }}</b>
  <span>{{ $t('available near', { location: selectedLocation.formatted_address }) }}</span>
</p>
```

The grid-view copy at `StoreFinder.vue:53-56` takes the same `<span>` change. The bold count still renders first, so a Japanese search for Tokyo reads `131 東京周辺の店舗` and a German one reads `131 Geschäfte in der Nähe von Berlin`. `formatted_address` is Google's full address, so a long postal address now sits inside the sentence. That is grammatical in all six languages and is a QA check for wrapping, not a code change.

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

The eight code keys are the `name` strings at `composables/useStoreFinder/assets/index.ts:224-252`: `All Stores`, `Test Rides`, `Brompton Junction Store`, `Brompton Bike Hire Dock`, `Service Only`, `Electric Bike Retailers`, `Gold Retailer`, `Retailer`. No `lang/*.js` file has any of them at `bb8aa8d9`, and no literal `$t('<name>')` call exists elsewhere in the repo. The values for seven of them are in the defect-fix key table above. Brompton Bike Hire Dock is not in David's workbook and gets no key (grill G2), so it falls back to the English name.

The colon is part of the code key for the two headings (`StoreFinderDetails.vue:40` and `:54`). The sheet sentences do not include a colon. Store the sheet sentence as the value.

Do not add keys for `A Line`, `C Line`, `P Line`, `T Line`, `G Line`, or the electric line names. The sheet keeps those English names, and the Japanese cells for A Line and the electric lines are blank. `$t('C Line')` then falls back to the key text, so the customer still sees "C Line". `storeFinderBikeTypes` names are those strings (`assets/index.ts:314-355`). The booking list uses the same English labels from `ATTRIBUTE_META_CONFIG` (`types/index.ts:39-49`) plus the literal `Not Sure` (`StoreFinderBTRF.vue:158-162`).

`As soon as possible` changes the string stored as preferred date and preferred time, because submit copies `i18n.t('As soon as possible')` when that choice is selected (`StoreFinderBTRF.vue:238-240` @ `bb8aa8d9`, and `pages/TestRide/TestRide.vue:519`). The defect fix changes it on the German, Italian and Japanese shops. The equality check runs before the last-word split, so the date parser still treats the whole sentence as one choice, including German `So bald wie möglich`, which has spaces. Morning and Afternoon stay single tokens. French `Après-midi` is one token. Do not edit those keys.

### Key contracts (interfaces, `ssrRef` keys, env mappings)

- `sf_results`, `sf_findNearestStoresResponse`, `sf_selectedStoreType`, `sf_selectedBikeType` — `composables/useStoreFinder/index.ts:20-26`. Do not read or write them in this story.
- `storeFinderBikeTypes[].value` — attribute id or `*`. `storeFinderBikeTypes[].name` — English display key.
- `testRideForm.bikeType` — English option string after `:value="option"`.
- No `NUXT_ENV_*` change. `nuxt.config.js` has no `env` block to update.

### Cross-story contracts

| ID | Provides | Consumers | Contract |
| :--- | :--- | :--- | :--- |
| C1 | `As soon as possible` value in `lang/de.js`, `fr.js`, `es.js`, `it.js`, `nl.js`, `ja.js`, `en.js`, `en-US.js`, `en-SG.js` | BS-3805 | A non-empty, single sentence per shop, which the date picker emits and submit copies unchanged into the email's preferred date and preferred time. Since the 4 December 2026 sync the German value is `So bald wie möglich`, the Italian `Il prima possibile` and the Japanese `できるだけ早く`. Other shops are unchanged. Consumers compare it only with `i18n.t('As soon as possible')` in the same render and never parse the words. |
| C2 | `available near` in all nine `lang/*.js` files, called from `pages/StoreFinder/StoreFinder.vue:30,55` | None | Since the 4 December 2026 sync the value contains `{location}`, and the caller passes `{ location: selectedLocation.formatted_address }`. A story that adds a language file, or calls this key, must keep the placeholder, or that shop drops the address from the result line. |

---

## 5. Technical Blockers & Story Dependencies

| Item | Status | Impact |
| :--- | :--- | :--- |
| Question 1 in `po-questions.md` (sheet labels vs the whole page) | Closed by the developer on 26 October 2026. Build the phrases in the sheet. The 22 October note had the same fallback while the question stayed open. | Does not block this story. This is not a Product confirmation. |
| Kamil Stepien comment `470355` (26 October 2026, 07:42 UTC) | Delivery note. Johash is checking the work and plans to raise the pull request the same day. Acceptance criteria and the Technical Analysis field are unchanged. The field still points at the translation sheet. | Does not change this spec. |
| QA defect `473444` (Udana Rathnayaka, 12 November 2026) | Store Type dropdown still English on all six shops; Jira status `35. Defect`. | Moves the store-type option onto this story (section 4, defect fix rows). |
| `po-questions.md` question 1: David Tidy's reviewed store-type wording | **GREEN** since 4 December 2026. David attached `Store Finder Translations.xlsx` on 1 December 2026 (comment `476307`), and the developer accepted its main column (grill G1). | Unblocks the seven store-type keys in the defect-fix key table. |
| Former question 2: `BS-1544` Translate store accreditation levels | Dropped on 4 December 2026. David supplied the dropdown wording on this defect, which settles the scope. `BS-1544` is still parked and can be closed in Jira. | Does not block code. |
| Former second message: nine live cells outside the pick list | Answered on 1 December 2026 by workbook rows 9 to 14, which the developer put into this fix (grill G3). | Six phrase keys change (defect-fix key table). |
| Former question 3: Brompton Bike Hire Dock, Workshop and servicing, Test rides | Never posted. The developer applied its default on 4 December 2026 (grill G2), and Product is told in `decisions-fyi.md` V2. | Those three stay English. |
| `BS-2503` dealer-email translation | Parked. | `:value="option"` keeps the English bike name in the email and in `bike_type`. |
| Bloomreach article `find-a-store-page-container` | Not read in refinement. | A dictionary edit cannot change it. |
| Former question 3 of 4 November 2026 (14 reviewed cells) | Closed: Kamil's change request restored the sheet wording, merged in `524ef2c5`. | The key table in section 4 matches `dev`. |

### Future reference if a concern is raised later

On 26 October 2026 the developer closed the open question so development can start. The acceptance criteria say the copy is entirely in the local language. This story updates the phrases the sheet already lists, plus the store-type dropdown since the 12 November 2026 QA defect, and David Tidy's corrected phrases since 4 December 2026. The sheet does not cover the whole page. If Product, QA, or a reviewer later says the page is still partly in English, compare their example with this list before changing the spec. This list is the record of that decision.

Left in place on purpose:

- The map marker alt text (`assets/index.ts:186-218`, set on the DOM at `helpers/index.ts:42` with no `$t`). It repeats the accreditation names in English for screen readers.
- Map, Grid, and Store Details. The sheet has no line. Five of the language files still have the English words. Japanese already has グリッドビュー, マップビュー, and 店舗情報.
- Service row text `Test rides` and `Workshop and servicing` (`types/index.ts:51-52`, rendered raw at `StoreFinderDetails.vue:56-58`), and the `Brompton Bike Hire Dock` option (`assets/index.ts:236`). David's workbook of 1 December 2026 has no row for any of them (grill G2, `decisions-fyi.md` V2).
- Bike model names left in English on the sheet, and blank Japanese model cells.
- The article under the map, and the marketing tick box, both in Bloomreach.
- The country list (`storeFinderCountries`, printed with no `$t` at `StoreFinderForm.vue:6-12`).
- The missing key `Use my current location` (button `aria-label` only). The image `alt` is the hardcoded English word Location.
- The hardcoded sentence `* indicates a required field` (`StoreFinderBTRF.vue:21`) and the close button `aria-label` `Book test ride close form` (`StoreFinderBTRF.vue:15`).
- The fallback option text `No options available` (`StoreFinderContactFormField.vue:38`).
- "Try Brompton". It is not a label on the page. The only repository match is the Engage campaign name `Try Brompton Test Ride Dealer Email`. The Japanese sheet cell is still the English words.
- Japanese `First Name` = 姓 and `Last Name` = 名 (`lang/ja.js` around `:83-84`). The account screens use the same keys (`ProfileUpdateForm.vue`, `ShippingAddressForm.vue`). The sheet does not include them.
- Japanese `Message` is the 1000-character warning, not a field label (`lang/ja.js` around `:447`). The sheet does not include it.

**V2 pushback note (7 December 2026, developer decision: keep V2 and move on).** If QA or Product raises Brompton Bike Hire Dock, Workshop and servicing, or Test rides as a defect, these are the facts on record:

- Neither wording source has them. David Tidy's workbook (comment `476307`) has 14 rows and none of the three. The Google translation sheet `1IXFv6a4EZ2QvtHNvPtR9n2MFSVPPtunEzC4o2unh0Vo` was re-read on 7 December 2026: its "Store Types pick list" (rows 13 to 19) has no Bike Hire Dock, and its only services row is the heading "Services available label" (row 32), which this story already translates.
- Where QA sees them: the fourth Store Type option on `/find-a-store`, only on shops with `storeBikeHireDockStoreTypeEnabled` on; and the ticked rows under "Services available:" on `/find-a-store/stores/:id`, only for shops that offer those services. The rows print raw at `StoreFinderDetails.vue:65` from `types/index.ts:51-52`, so translating them needs a `$t()` there as well as keys.
- They are not left out by a brand-name rule like the model names under "Product availability:"; they are ordinary words. Question 3 of `po-questions.md`, which asked for them, was never posted (`sync-2026-12-04-delta.md:15`), so the plain reason is that no wording was supplied.
- If the defect comes back: "Test rides" can reuse David's row 3 ("Test Rides") values with the developer's sign-off, because it means the same thing. "Workshop and servicing" and "Brompton Bike Hire Dock" need David's wording; do not compose them from "Service Only", which he deliberately translated as "workshop only".

The store-type cells the independent check flagged on 12 November 2026 (Dutch `Namiddag` and `Electric Only`, Italian `Rivendiri Electric`, the German hyphens, the blank Japanese cell) are all corrected in David's workbook of 1 December 2026. The defect-fix key table in section 4 is the wording to use. Several English USA store-type cells in the old sheet are blank; the English files get no store-type keys, so that cannot wipe `en-US.js`.

---

## 6. Blast Radius & 11 Storefronts

- **Shared callers**: `pages/StoreFinder/StoreFinder.vue` is the only parent of `StoreFinderForm`. `StoreFinderBTRF.vue` is the only dropdown parent of `StoreFinderContactFormField`. `StoreFinderCF.vue` uses that field for text inputs and a message box. `StoreFinderDetails.vue`, `StoreFinderMap`, and `StoreFinderResults` render the filtered list and do not format these labels. `First Name` and `Last Name` are also `$t` keys on the account screens, which is why this story does not edit them.
- **Locking tests**: See the table in section 9. This story should not require edits to `helpers.spec.ts`, `useStoreFinder.spec.ts`, `StoreFinderDetails.spec.ts`, `StoreFinderDateTimePicker.spec.ts`, or `StoreFinderBTRF.spec.ts`.
- **11 storefronts**: All eleven shops render the same Find a Store templates. Germany, France, Spain, Italy, the Netherlands, and Japan load `de.js`, `fr.js`, `es.js`, `it.js`, `nl.js`, and `ja.js`. The United Kingdom loads `en.js` as `en-GB`. Belgium loads that same `en.js` as `en-BE`. Global is `en-GB`, so it loads `en.js` too. The United States loads `en-US.js`. Singapore loads `en-SG.js`. The defect fix edits one key in each English file, `available near`, to add `{location}`. The English shops show the same words as before, but they now depend on the placeholder too, so QA looks at them once. Localhost defaults to the US locale unless `LOCALHOST_ISO_CODE` is set (`storefronts.config.ts:214-216`).
- **Dealer email text**: `As soon as possible` is sent as the preferred date and time from the Find a Store overlay and the Book a Test Ride page (`StoreFinderBTRF.vue:238-240`, `TestRide.vue:519`). German, Italian and Japanese dealers receive the new wording after this fix. No code parses it (section 2 invariant 5, contract C1).
- **Sibling stories in the same files**: `BS-3801`, `BS-3802` and `BS-3803` add new keys to the same nine `lang/*.js` files and change none of this story's keys. Expect merge conflicts in those files, not contract conflicts.
- **Env mapping trap**: None for this story. The existing `DEFAULT_JUNCTION_PRIORITY_RADIUS` fallback stays where it is.

`StoreFinderForm.spec.ts` asserts the store-type option text `Test Rides` and `Brompton Bike Hire Dock` via `.text()` in the flag cases (`:89-148`). Those mounts use the global pass-through `$t` from `jest.setup.js:21-22`, so they stay green after the defect fix. The case at `:152-192` passes its own `$t` mock that translates `Test Rides`, and it is the one test that must flip (section 4).

The store-type keys reach only the six non-English shops. The United Kingdom, Global, and Belgium (`en.js`), the United States (`en-US.js`), and Singapore (`en-SG.js`) have no store-type keys, so Vue i18n falls back to `en-GB` and then returns the key, which is the English name (`i18n.config.ts:63`). A dynamic `$t(var)` elsewhere (`pages/Category/Category.vue:37,62`, `FacetsSidebar.vue:22`, `FiltersPanel.vue:10`, `ProductTechSpecs.vue:71`, `Product.vue:127`) would also translate if its data ever equals one of the eight strings; `Retailer` is the only generic one. No such data was seen, and a translated `Retailer` there would still be correct wording.

---

## 7. CMS / Env / Config Dependencies

| Dependency | Owner action | Fallback if missing |
| :--- | :--- | :--- |
| Translation sheet `1IXFv6a4EZ2QvtHNvPtR9n2MFSVPPtunEzC4o2unh0Vo`, gid 0 | Wording source for the merged key table in section 4, copied on 22 October 2026. | Do not invent a sentence. If the sheet has moved, stop and re-read it. |
| David Tidy's `Store Finder Translations.xlsx` (Jira attachment `1019889`, 1 December 2026) | Wording source for the defect-fix key table in section 4. | Copy the cells exactly. If a cell looks wrong, ask the developer; do not edit it. |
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
5. **Defect fix (store type)**: Baseline Green on `origin/dev`, then flip `StoreFinderForm.spec.ts:190` to expect `Translated Test Rides` and confirm it fails (**Red**) against `{{ storeType.name }}`. Change `StoreFinderForm.vue:58` to `{{ $t(storeType.name) }}` (**Green**). Revert that one line to see the case fail again, then restore it. Add the seven store-type keys and the six phrase values from the defect-fix key table. Those values have no unit test, so review and the QA smoke check them.
6. **Defect fix (result line)**: Add `availableNearPlaceholder.spec.ts` and confirm it fails on all nine files (**Red**). Set the nine `available near` values from section 4 (**Green**). Remove `{location}` from one file to see its case fail, then restore it. Change `StoreFinder.vue:30` and `:55` to pass `{ location: selectedLocation.formatted_address }`.
7. **Review fix B2 (page spec)**: Commit `61c051dd` already holds the steps above. Add `pages/StoreFinder/StoreFinder.spec.ts` (grill G6). Because both lines already pass `{ location }`, see Red by removing the argument from `:30`, running the spec, restoring it, then doing the same for `:55`. Each removal must fail only its own assertion. The `selectedLocation` in the mock comes from the spec input, not from the page. Record `B1` and `B2` in the Fix Pass Log of `review-findings.md`. B1 needs no code change (grill G7).

> `brompton-vsf` unit tests are Jest `.spec.ts` files. Use the command matrix in `/implement-ticket`.

### Unit test cases to add or update

| Spec file | Scenario and exact input | Oracle | Target mutant killed |
| :--- | :--- | :--- | :--- |
| `StoreFinderForm.spec.ts` (`:152-192`, updated for the defect) | Mock `$t('C Line')` to `Translated C Line` and `$t('Test Rides')` to `Translated Test Rides`. Render the bike-type and store-type options. | The C Line option text is `Translated C Line` and its value is `C_Line_Dealer__c`. The Test Rides option text is `Translated Test Rides` and its value is `Test Rides` (QA defect `473444`: the dropdown shows the shop's language; section 2 invariant 3: the value stays English). | Replacing `{{ $t(bikeType.name) }}` with `{{ bikeType.name }}`, reverting `{{ $t(storeType.name) }}` to `{{ storeType.name }}`, or binding `:value` to the translated text fails this case. |
| `tests/unit/lang/availableNearPlaceholder.spec.ts` (new, defect fix) | Import each of the nine `lang/*.js` files and read its `available near` value. | Each value contains `{location}` (grill G5; section 2 invariant 2). | Deleting `{location}` from any one file fails that file's case. |
| `pages/StoreFinder/StoreFinder.spec.ts` (new, review fix B2) | Mount `StoreFinder.vue` in the finder page state with `useStoreFinder`, `useRandem`, `useUiState` and `useCustomSSRRef` stubbed (and `useContext` and `useRoute` from `@nuxtjs/composition-api`), once with `storeFinderActiveView` set to `map` for the sidebar line (`StoreFinder.vue:21`) and once set to `grid` for the grid line (`:44`), because the page never renders both at once, `selectedLocation.formatted_address = 'Berlin, Deutschland'`, one entry in `storeFinderResults`, and a `$t` mock that replaces `{location}` in `'near {location}'` with the passed value. | `.store-finder__sidebar-stats span` and `.store-finder__grid-view-stats span` each contain `Berlin, Deutschland` (grill G5: every shop's result line shows the searched address; grill G6). | Removing `{ location: selectedLocation.formatted_address }` from `:30` fails the sidebar assertion, and removing it from `:55` fails the grid assertion. |
| `StoreFinderContactFormField.spec.ts` | Mount with `inputType="dropdown"`, `options: ['Not Sure']`, and `$t('Not Sure')` returning `Translated Not Sure`. Select that option. | The option text is `Translated Not Sure`. The value attribute is `Not Sure`. The input event emits `Not Sure`. The existing input and textarea cases still pass. | Removing `:value="option"` makes the value the translated sentence and fails this case. |

The dictionary spec that once locked the key table was removed after review on 29 October 2026. A wrong or missing value in the six language files no longer fails Jest, so both key tables are checked by review and by the QA smoke below. The new placeholder spec locks only `{location}`, not any wording.

### QA smoke (human)

- [ ] Store type (QA defect `473444`): On each of the six shops the Store Type options read as in the defect-fix key table, for example German "Alle Geschäfte" and Dutch "Alle winkels". Choosing Test Rides still returns test-ride shops. On a shop with bike hire switched on, "Brompton Bike Hire Dock" stays English. The UK shop still reads "All Stores".
- [ ] Result line: Search a city on each of the six shops. German reads a bold number, then "Geschäfte in der Nähe von" and the address. Japanese reads a bold number, then the address, then "周辺の店舗". Check that a long address wraps cleanly in both the list and the grid view.
- [ ] Result line on the English shops: The UK, Belgium, Global, US and Singapore shops still read "131 Stores available near" and the address, with the address present.
- [ ] Corrected phrases: The date picker button reads "Anwenden" on the German shop and "Appliquer" on the French one. "All Bike Types" reads "Alle Fahrradtypen" on the German shop. The store details heading reads "Productbeschikbaarheid" on the Dutch shop. "As soon as possible" reads "So bald wie möglich" on the German shop and "できるだけ早く" on the Japanese one.
- [ ] Dealer email: On the German shop, book a test ride with "So bald wie möglich" and "Nicht sicher". The dealer email shows "So bald wie möglich" as the date and time and "Not Sure" as the bike.
- [ ] Merged scope still holds: Dutch "Not Sure" reads "Onzeker", Spanish booking reads "Agenda una prueba de manejo", and Dutch Morning and Afternoon read "Ochtend" and "Middag".
- [ ] Untouched regression: The contact-the-store form has no translated dropdown. Map and Grid stay as they are today on the German shop.

### Postman (if API/payload changes)

- No request payload changes. The booking email body still sends the English bike name. Do not add a Postman request.

---

## How to Defend This in Refinement

- **Why this approach**: The developer set the translation sheet as this story's wording on 26 October 2026, and Find a Store already looked most of those phrases up, so the first change was six language files plus two places that printed a name with no lookup. QA then read the acceptance criteria literally and failed the English store-type list. That list is the third place, and it takes the same one-line fix as the bike-type list. Section 5 is the list to show if a later review says the page is still partly in English.
- **Why we took David's whole file, not just the dropdown**: David answered on the defect ticket with one file that covers the dropdown and the phrases we flagged as wrong on 1 December 2026. Shipping all of it means QA re-tests one consistent set of wording on each shop, not two rounds.
- **Why the result line changed shape**: Japanese has to put the place before the words ("Tokyo-area stores"), and David's note on that row says so. The page always printed the place last, so the only way to use his sentence was to let each language file decide where the address goes. The bold count stays separate, which keeps Sindujan's request of 7 July 2026, and the English shops read exactly as before.
- **Alternatives rejected**: Keeping the old layout would have left Japanese on its current wording and needed another question to David. Translating the store-type `name` itself would break the shop search, the Channel Metafield flags for Test Rides and Bike Hire Dock, the GTM `store_type` value, and the saved search state, which all match the English name. Leaving the list for the parked `BS-1544` leaves it with no owner and no acceptance criteria.
- **Invariants protected**: Shop search still matches the English store-type name and the bike-type attribute id. The dealer email and the booking analytics field keep the English bike name. The United Kingdom, the United States, Singapore, Belgium, and Global keep their English wording; only the placeholder is added. This story adds no analytics field for a customer email, phone, or name.
