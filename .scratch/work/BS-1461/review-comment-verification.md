# BS-1461 — Review comment verification

> **🎯 Model Fit**: Tier Standard | **Operating Mode**: Scout
> **Pull request**: [brompton-vsf#1810](https://github.com/Brompton-Bicycle/brompton-vsf/pull/1810), branch `feature/BS-1461-find-a-store-translations` @ `b2a1d1b6` (`b2a1d1b604e6119973a0c876af2dc6c983583105`)
> **Verified Codebase**: `brompton-vsf` `origin/dev` @ `724f0182` (`724f01820f0c21bedb9158ce753da36927e2abad`), fetched 28 October 2026. The PR is one commit, `b2a1d1b6`, on top of that `dev`.
> **Scope of this note**: five review threads. No product file was edited.

The sheet column below is the key table already recorded in `agent-tech-spec.md` for this story. Where a reviewer dislikes a phrase, the branch still matches that table.

---

## 1. Asitha — is `:value="option"` needed?

**Verdict: keep the attribute.** It is what makes the booking list show a translation and still send the English bike name.

On `dev`, the booking dropdown prints the option and has no separate value:

```39:39:brompton-vsf/components/brompton/molecules/StoreFinderCF/StoreFinderContactFormField.vue
            <option v-for="option in options" :key="option">{{ option }}</option>
```

The PR changes that line to `:value="option"` and `{{ $t(option) }}`. In HTML, an `<option>` with no `value` attribute submits its text. After `$t`, that text is the translation, so a German shop would send `Nicht sicher`. With `:value="option"`, the text can be `Nicht sicher` and the select still submits `Not Sure`.

The booking form builds that list from the English bike labels plus the literal `Not Sure` (`StoreFinderBTRF.vue:158-162` on `dev`). Submit sends `testRideForm.bikeType` straight through (`StoreFinderBTRF.vue:199-204`). The new case in `StoreFinderContactFormField.spec.ts` mounts one option, expects the visible text `Translated Not Sure`, expects the value `Not Sure`, and expects the input event to emit `Not Sure`.

`:key="option"` only keeps the Vue node stable. It does not set the submitted value.

**Reply stance:** yes, the attribute is needed. Removing it would put the translated label in the dealer request.

---

## 2. Asitha — are Apply and Time defined for the other languages?

**Verdict: yes. No language file is missing either key.** The question is worth answering on the PR. It does not call for another edit.

Both keys are read in one place, the store-finder date picker (`StoreFinderDateTimePicker.vue:71` and `:116` on `dev`). A search of the Vue, JS, and TS files finds no other `$t('Apply')` or `$t('Time')`. Changing the French pair stays on that picker.

Every locale file already had both keys before this PR. The branch rewrites only the cells the sheet marked for update:

| Locale file | Apply after this PR | Time after this PR | Touched in the PR |
| :--- | :--- | :--- | :--- |
| `de.js` | Anfragen | Zeit | no |
| `fr.js` | Confirmer | Horaire | both |
| `es.js` | Confirmar | Hora | Apply only |
| `it.js` | Confermare | Orario | both |
| `nl.js` | Bevestig | Tijd | Apply only |
| `ja.js` | 申し込む | 時間 | no |
| `en.js`, `en-US.js`, `en-SG.js` | Apply | Time | no |

`findAStoreCopy.spec.ts` locks the six shop rows, including the German and Japanese values this commit left alone. Belgium loads `en.js` (`i18n.config.ts:41-45`). A missing key would fall back to `en-GB` (`i18n.config.ts:63`), which already has both English words.

**Reply stance:** checked. All nine files define both keys. German, Japanese, and the three English files already matched the sheet, so this commit leaves them.

---

## 3. Asitha — is `available near` needed for the other channels?

**Verdict: the shared result line uses it on every shop. The other channels already have it, or this PR adds it.** No further channel needs a new key.

The key in code is `available near`, with a space. Map view and grid view both render it, then the formatted address:

```28:30:brompton-vsf/pages/StoreFinder/StoreFinder.vue
              <p v-if="selectedLocation && storeFinderResults && storeFinderResults.length" class="store-finder__sidebar-stats">
                <b>{{ $tc('Store count', storeFinderResults.length, { n: storeFinderResults.length }) }}</b>
                <span>{{ $t('available near') }} {{ selectedLocation.formatted_address }}</span>
```

The same span is at `StoreFinder.vue:53-55`. On `dev`, `en.js`, `en-US.js`, and `en-SG.js` already store the English phrase. `ja.js` already had the key, with the stock wording `近くの在庫あり`. German, French, Spanish, Italian, and Dutch had no entry, so those shops fell back to the English words. This commit adds the five European phrases and replaces the Japanese value with `お近くの店舗`.

There is no tenth language file. United Kingdom and Belgium share `en.js`. United States and Singapore keep their own English files. Those three files are outside this diff, and they already contain the key.

**Reply stance:** the phrase is on the shared finder page. English shops already had it. This PR fills Germany, France, Spain, Italy, the Netherlands, and Japan.

---

## 4. Sindujan — remove `tests/unit/lang/findAStoreCopy.spec.ts`

**Verdict: the maintenance cost is real. The reason for deleting the file does not hold.** Keep the spec. If a copy comment is accepted later, update the expected string in this file in the same change.

### Plain version

The language files are the menus. The dropdown is a window that is supposed to read the menu. Under the counter, the form still keeps the English words, because that is what the shop email receives.

The page tests never open the menus. They hold up a handmade sign, such as `Translated Not Sure` or `Ochtend`, and check that the window shows the sign and the paper under the counter is still English. You could throw the German menu away and those tests would still pass.

`findAStoreCopy.spec.ts` is the test that opens the six menus and checks the sheet sentences are still there. Changing a sentence on purpose means changing that answer key in the same commit. Without the answer key, a wrong sentence can ship while every page test stays green.

Sindujan’s comment has three claims. The first and third describe the file accurately. The second, that component tests already cover these translations, does not.

### What the dictionary spec does

`tests/unit/lang/findAStoreCopy.spec.ts` imports `de.js`, `fr.js`, `es.js`, `it.js`, `nl.js`, and `ja.js`. For each locale it walks about sixteen keys and expects `messages[key]` to equal the sheet sentence, and to be a non-empty string. It never mounts a page. A copy change fails this file until the expected sentence is updated. That is the maintenance he is pointing at.

### What the component tests actually cover

The tests that mention a translated word invent that word inside the test. They do not read the language files this story edits.

The date picker has the case people usually mean by a component-level translation test, `displays localized time option when i18n.t returns translated string` (`StoreFinderDateTimePicker.spec.ts:102-128` on `dev`). The test defines its own function:

```ts
const localizedT = (key: string) => (key === 'Morning' ? 'Ochtend' : key === 'Afternoon' ? 'Middag' : key);
```

It passes that function in as `$t`. The assertion is that the time buttons show `Ochtend` and `Middag`. If `nl.js` later said something else for `Morning`, this case would stay green, because `nl.js` is not imported. The case proves the template prints whatever `$t` returns. The Dutch words live in the test, not in the dictionary.

The booking-form spec does the same kind of check one step further from the files. `splits when time is localized` (`StoreFinderBTRF.spec.ts:171-175` on `dev`) feeds the string `15 jan 2024 Ochtend` into a copy of the splitter and expects the last word back. It never opens `nl.js`.

`StoreFinderForm.spec.ts` does import `en.js`, and only `en.js`, to build the `useContext` i18n mock (`StoreFinderForm.spec.ts:5-19` on `dev`). The new case on this branch then replaces the template lookup:

```ts
$t: (key: string) => {
  if (key === 'C Line') return 'Translated C Line';
  if (key === 'Test Rides') return 'Translated Test Rides';
  return key;
}
```

It expects the C Line option text to be `Translated C Line`, the option value to stay `C_Line_Dealer__c`, and the store-type row to stay `Test Rides`. Those strings are stubs. `de.js` can say anything for `All Bike Types` and this case still passes.

`StoreFinderContactFormField.spec.ts` on this branch stubs `$t` so `Not Sure` becomes `Translated Not Sure`, then expects the visible text to be that stub and the emitted value to be `Not Sure`. An empty `de.js`, or `Not Sure` mapped to the wrong German sentence, still passes.

### What stays green if the spec is removed

Deleting `findAStoreCopy.spec.ts` leaves these failures invisible to Jest:

- `available near` missing again in `de.js`, so the German result line falls back to the English words.
- `Store count` put back to `{n} Store | {n} Stores`, so the bold text is `25 Stores` on the German shop.
- `ja.js` put back to `近くの在庫あり`, the stock wording, or `Store count` put back to `店舗数`, which hides the number.
- `Not Sure` in `nl.js` changed to any other string, including a blank.

The component cases above stay green for every one of those, because each of them supplies its own `$t`.

### What the spec does not claim

The dictionary file does not render `StoreFinder.vue`. It does not prove the page calls `$t('available near')`. The template tests are the ones that prove the dropdown calls `$t` and keeps the English value. The two layers answer two questions. The component tests answer “if the dictionary returns a translation, does the control show it and still submit English?” The language spec answers “does the dictionary return the sheet sentence?”

### The maintenance point

Kamil’s review says a copy correction has to update this spec. That is the same coupling Sindujan wants removed. The update is the expected string in `finderCopy`, next to the language-file edit. The tech spec added this file because no language-file spec existed to extend. An intentional phrase change then shows up in the test diff, which is the review of the copy.

**Reply stance:** the component tests lock the wiring with a lookup they define themselves. `Ochtend` in the date-picker spec is written in that spec, and `nl.js` is not loaded. This file is the one that reads the six language modules and checks the sheet sentences. I will keep it. If we accept a phrase change, I will update the expected string in the same commit.

---

## 5. Kamil — wiring is fine, a few phrases should change

### 5.1 Wiring claims

**Verdict: the wiring description matches the branch.** Leave the templates as they are.

The contact-form option uses `:value="option"` and `{{ $t(option) }}`, so `Not Sure` can read `Nicht sicher` in `de.js` while the select value stays `Not Sure`. The bike-type filter already had `:value="bikeType.value"` (`StoreFinderForm.vue:66-71` on `dev`). The PR only wraps the visible name in `$t`. `All Bike Types` submits `*`. `C Line` submits `C_Line_Dealer__c` (`composables/useStoreFinder/assets/index.ts:314-355`). The booking labels for those models come from `ATTRIBUTE_META_CONFIG` (`composables/useStoreFinder/types/index.ts:40-49`) and have no dictionary entries, so the lookup falls back to `C Line`, `Electric G Line`, and the other English product names. Only `All Bike Types` changes in that list.

`Apply` and `Time` are the date-picker label and button. They are not part of the submitted date string. Morning and Afternoon are separate keys, and this commit does not change them.

`Store count` becomes `{n}` in `de.js`, `fr.js`, `es.js`, `it.js`, `nl.js`, and `ja.js`. The bold element is that lookup (`StoreFinder.vue:29` and `:54`). With no plural pipe, the bold text is the number. The noun sits in `available near`. `en.js`, `en-US.js`, and `en-SG.js` still say `{n} Store | {n} Stores`, so those shops still read as a count word plus `available near`.

The store-type dropdown still prints `storeType.name` with no `$t`, and the value is the same name (`StoreFinderForm.vue:52-59`). Submit finds the filter by that English name (`StoreFinderForm.vue:141`). The new form spec asserts that `Test Rides` stays English even when the stub would translate it. `All Stores`, `Brompton Junction Store`, `Service Only`, and the other store-type names are sentences, and they stay English until the label and the value are split. That split is the parked story BS-1544, recorded in the refinement brief.

### 5.2 Copy claims

**Verdict: each quoted string is in the branch, and each one matches the sheet table.** These are sheet-quality notes. They are not mistranscriptions. Changing them means leaving the sheet the story was scoped to.

| Review note | String in the branch | Sheet table | What holds up |
| :--- | :--- | :--- | :--- |
| Dutch `Not Sure` is `Onzeker` | `nl.js` | ADD `Onzeker` | The word means uncertain or insecure. Standing alone on a bike choice, it does not say “I don’t know”. `Weet ik niet` is the clearer label. |
| Dutch headings `Diensten beschikbaar` and `Product beschikbaarheid` | `nl.js` | ADD both | They are the headings in `StoreFinderDetails.vue:40` and `:54`. The other five shops use an adjective-plus-noun heading. The Dutch pair uses English word order, and `Product beschikbaarheid` is split where Dutch would usually make one compound. |
| Spanish `Book a Test Ride` is `Agenda una prueba de manejo` | `es.js` | UPDATE to that sentence | `prueba de manejo` is car test-drive wording, and it is the Latin American form. The Spain shop loads `es.js` (`i18n.config.ts:31-35`). The previous value was `Reservar una Prueba`. |
| Spanish `All Bike Types` is `Todos modelos de bicicletas` | `es.js` | ADD that sentence | The article is missing. The usual phrase is `Todos los modelos`. |
| Italian `All Bike Types` is `Tutti modelli di bici` | `it.js` | ADD that sentence | The article is missing. The usual phrase is `Tutti i modelli`. |
| Italian `Book a Test Ride` still says `test ride` | `it.js` `Prenota un test ride` | UPDATE to that sentence | The English words are in the sheet cell. |
| Italian `Apply` is the infinitive `Confermare` | `it.js` | UPDATE `Confermare` | The button is `StoreFinderDateTimePicker.vue:116`. `Conferma` is the imperative. Italian interfaces use both. This one is a style preference, and the sheet already chose the infinitive. |
| German `All Bike Types` is `Alle Bike Typen` | `de.js` | ADD that sentence | `Bike` stays English inside the German label. |
| German, French, and Spanish nearby phrases sit against the address with no preposition | `Händler in der Nähe`, `Magasins à proximité`, `Tiendas disponibles cerca` | ADD those phrases | The template prints the phrase, a space, then `formatted_address`. A London result reads `3` + `Händler in der Nähe` + `London, UK`. German wants `von` before the place. French wants `de`. Spanish wants `de` (`cerca de`). |

The same join is weak in the two shops Kamil did not name. Italian `Negozi disponibili nelle vicinanze` needs `di` before the place. Dutch `Nabije beschikbare winkels` is a noun phrase, so the address is appended rather than joined. A dictionary change can carry the preposition, because the address is already rendered after the phrase. The template can stay.

The local smoke note treated `Händler in der Nähe` then `London, UK` as the expected German line. That note matches the sheet and the template. It does not close the preposition gap.

**Reply stance:** the dropdown wiring stays. The phrases Kamil listed are the sheet sentences this story was told to apply. I can correct the articles, the Dutch `Not Sure`, the Dutch headings, the Spanish test-drive wording, and the prepositions in the language files, and update `findAStoreCopy.spec.ts` with them. That is a sheet override, so I want an explicit yes before editing. Italian `Confermare` can stay, because the sheet chose that form and both Italian button styles exist.

---

## 6. What to change, once you say so

No edit follows from Asitha’s three threads. Answer them on the PR with the stances above.

Keep Sindujan’s spec.

Kamil’s wiring section needs no code change. His copy section is valid as language feedback and matches the sheet. The preposition gap is the one that a shopper hits in the rendered sentence on every non-English shop, including Italian and Dutch.

---

## 7. Live PR status (read 29 October 2026)

Read with the GitHub CLI. The head is still `b2a1d1b6`, the PR is open and mergeable, and no reviewer has approved or requested changes. No reviewer comment was added after Kamil's review at 13:55 UTC on 28 October.

Johash replied to all three of Asitha's threads on 28 October between 20:05 and 20:17 UTC, using the stances in sections 1 to 3. Asitha has not answered, and none of the four inline threads is resolved.

Two items still have no reply. Sindujan's request to delete `findAStoreCopy.spec.ts` (section 4) is unanswered. Kamil's copy list (section 5.2) is a review body, not an inline thread, and it is also unanswered. The copy fixes still wait for an explicit yes, because they depart from the sheet.

**Outcome, re-read from the PR on 10 November 2026:** the copy changes did not ship. Kamil Stepien requested changes on 29 October 2026 at 14:47 UTC: the copy has to match `Test ride simple translations.xlsx`. Commit `498125ac` reverted the 14 phrases to the sheet wording, so the section 5.2 sheet stance is what merged. Sindujan's spec removal did ship (`89ac964b`), so the section 4 keep-the-spec stance was overruled. Kamil approved on 4 November 2026, and the PR merged to `dev` as `524ef2c5`. Asitha's three threads were answered as in sections 1 to 3.

**Update, 29 October 2026 (later reverted):** the developer said yes to both. The worktree `../brompton-vsf-bs1461` on `feature/BS-1461-find-a-store-translations` now has the 14 phrase changes from `review-fix-plan.md` section 2, and `findAStoreCopy.spec.ts` is deleted. Both changes are uncommitted. This reverses the keep-the-spec stance in section 4 and the sheet stance in section 5.2. The replies to Sindujan and Kamil, ready to paste, are in `review-fix-plan.md` section 7.
