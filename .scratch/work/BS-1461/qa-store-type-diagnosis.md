# BS-1461 — QA finding: store-type dropdown still in English (Diagnosis)

> **Model Fit**: `Tier Standard` | **Mode**: Scout (read-only product code and Jira)
> **Verified Codebase**: `brompton-vsf` `origin/dev` @ `5c262cf7` (2026-11-11, after `git fetch --all --prune`). Local `HEAD` `ba97db51` on `dev` is behind, so every citation below was read with `git show origin/dev:<path>`.
> **Jira read**: BS-1461 (status `60. QA Test`, last comment Kamil Stepien "Ready for QA", 11 Nov 2026) and BS-1544 (status `00. Parking Lot` since 9 Sep 2026, no comments, no acceptance criteria).
> **Not read**: the translation sheet `Test ride simple translations.xlsx` itself (external Google Sheets read not authorised). Its store-type column is known only from earlier notes in this folder.

## 1. Short answer

We did not miss it by accident. We left it out on purpose, and the reason we gave has since gone away.

The QA is right that the translation sheet has a store-type column. On 26 October 2026 the developer (you) decided that BS-1461 would leave the store-type dropdown in English and leave it to BS-1544 (Translate store accreditation levels), which Kamil Stepien had moved to the parking lot on 9 September 2026. That decision is recorded in `brief.md` section 2.3 question 2, `agent-tech-spec.md` section 5, and `po-questions.md` question 1. `pr-and-qa-handover.md` lines 90 and 122 also tell QA to expect "All Stores" and "Test Rides" in English on every shop.

The decision rested on two reasons. The first was that several sheet cells looked wrong, for example the Dutch "All Stores" cell holds "Namiddag", the Dutch word for afternoon. That reason went away on 4 November 2026, when Kamil reported (comment `471942`) that David Tidy believes every translation in the sheet is correct and told us to implement "as per the spreadsheet". The second reason, that BS-1544 is parked with no acceptance criteria, still holds. Product never answered `po-questions.md` question 1, so we went with the default (stay English). That is a developer scope decision, not a Product confirmation.

So the QA finding is a fair scope challenge. The acceptance criteria say a German, French, Italian, Japanese, Dutch, or Spanish customer sees the copy "entirely" in their language, the sheet that David confirmed has the words, and the screenshot shows a German shop with a translated heading ("Geschäftstyp") over an English list. The page reads as half-done to anyone who has not read our scope note.

## 2. Jira ticket text (what was asked)

- **BS-1461 acceptance criteria (David Tidy, 1 Sep 2026)**: on each of the six shops, the Find a Store copy is entirely in that language.
- **BS-1461 technical notes (Sindujan Krishnamoorthy, 7 Jul 2026)**: update the website language files from the translation sheet.
- **BS-1461 comment `471942` (Kamil Stepien, 4 Nov 2026)**: David confirmed the sheet is correct; implement as per the spreadsheet.
- **BS-1544 Technical Analysis field**: "Pick list values to translate: All stores, Test rides, Junction, BBH Docks, Service only, Electric dealers, Gold, Retailer." Parked, unassigned, no acceptance criteria, no comments.

## 3. Codebase reality (what the shop does today)

The store-type list is a fixed English array in the store finder's assets file. Each entry has a display name and the Salesforce accreditation levels it matches.

```222:254:brompton-vsf/composables/useStoreFinder/assets/index.ts  (origin/dev @ 5c262cf7)
export const storeFinderStoreTypes: StoreTypeFilter[] = [
  { name: 'All Stores', ... },
  { name: 'Test Rides', types: [StoreAccreditationLevel.TEST_RIDES] },
  { name: 'Brompton Junction Store', types: [StoreAccreditationLevel.JUNCTION] },
  { name: 'Brompton Bike Hire Dock', types: [StoreAccreditationLevel.BIKE_HIRE_DOCK] },
  { name: 'Service Only', types: [StoreAccreditationLevel.SERVICE_ONLY] },
  { name: 'Electric Bike Retailers', types: [StoreAccreditationLevel.ELECTRIC_BIKE_RETAILERS] },
  { name: 'Gold Retailer', types: [StoreAccreditationLevel.GOLD] },
  { name: 'Retailer', types: [SILVER, BRONZE, APPROVED] }
];
```

The dropdown prints that English name directly. Vue i18n (the lookup that turns a phrase key into the current shop's sentence) is used for the label above it, `$t('Store Type')`, which is why the German shop shows "Geschäftstyp". It is not used for the options. The bike-type dropdown right below it was changed by BS-1461 to `$t(bikeType.name)`; the store-type one was deliberately left alone.

```51:59:brompton-vsf/components/brompton/molecules/StoreFinderForm/StoreFinderForm.vue  (origin/dev @ 5c262cf7)
      <label for="store-finder-store-type">{{ $t('Store Type') }}</label>
      <select v-model="storeTypeSelected" id="store-finder-store-type" :disabled="geolocating">
        <option v-for="storeType in filteredStoreTypes" :key="storeType.name" :value="storeType.name">
          {{ storeType.name }}
        </option>
      </select>
```

None of the six non-English dictionaries (`lang/de.js`, `fr.js`, `it.js`, `ja.js`, `nl.js`, `es.js`) contains an entry for any of the eight names. `git grep` on `origin/dev` finds only `"Store Type"` (the label).

The English name is not only display text. Four things key off it, which is why it cannot simply be replaced with the translated word:

| Consumer | Where | What it does with the English name |
| :--- | :--- | :--- |
| Search submit | `StoreFinderForm.vue:141` | Finds the filter object by `storeType.name === storeTypeSelected.value`. |
| Feature flags | `StoreFinderForm.vue:120-127` | Hides Test Rides and Bike Hire Dock using Channel Metafields (per-shop settings stored in BigCommerce) `storeTestRideStoreTypeEnabled` and `storeBikeHireDockStoreTypeEnabled`, by matching `type.name` against the `StoreAccreditationLevel` enum value. This works only because those two names equal their enum values (`types/index.ts:28,36`). |
| Analytics | `useGTM/events/index.ts:397` | `store_search.store_type` sends `storeType.name.toLowerCase()`. Translating the value would split the GTM reports by language. |
| SSR state | `useStoreFinder/index.ts:14,28` | `sf_selectedStoreType` (an `ssrRef`, state the server hands to the browser) compares `name` to decide whether a new search is needed. |

The map marker alt texts (`storeAccreditations[*].marker_image_alt`, `assets/index.ts:184-219`) are the same English accreditation names and are also not translated. Nobody has raised them, but a screen-reader user on the German shop hears them in English.

```mermaid
flowchart LR
  A["storeFinderStoreTypes (English names)"] --> B["Dropdown option text"]
  A --> C["option :value"]
  C --> D["Submit: find filter by name"]
  C --> E["GTM store_search.store_type"]
  C --> F["ssrRef sf_selectedStoreType"]
  A --> G["Feature-flag filter by enum value"]
  H["lang/de.js etc."] -. "no entries today" .-> B
```

## 4. Diagnosis

| Question | Finding |
| :--- | :--- |
| Is the QA observation correct? | Yes. On every non-English shop the eight store-type options show in English. |
| Is it a regression? | No. The list has always printed `storeType.name`. BS-1461 did not touch it. |
| Did BS-1461 overlook it? | No. It was an explicit scope cut on 26 Oct 2026, written into the brief, the spec, the PO questions, and the QA handover. |
| Is the scope cut still well-founded? | Only half. The "bad sheet cells" reason ended on 4 Nov 2026 when David confirmed the sheet. The "BS-1544 owns it" reason is procedural: BS-1544 is parked with no acceptance criteria and no owner, so in practice nobody owns it. |
| Does it break BS-1461's acceptance criteria? | Literally, yes: the copy is not "entirely" in the local language. We accepted that gap on purpose. QA is reading the acceptance criteria, not our scope note. |

## 5. Working fallback / recommendation (provisional)

**Recommendation: fold the store-type options into BS-1461 now, as a small follow-up commit on the same ticket, rather than failing QA or waiting for BS-1544.** It is about 0.5 SP: one template line, eight keys in six dictionaries, and one test change.

The safe shape keeps the English name as the value and translates only what the customer reads:

```vue
<option v-for="storeType in filteredStoreTypes" :key="storeType.name" :value="storeType.name">
  {{ $t(storeType.name) }}
</option>
```

Because `:value` stays English, search, the feature flags, GTM, and the `ssrRef` keep working unchanged. UK, US, Singapore, Belgium, and Global need no entries: a missing key falls back to UK English and then to the key itself, which is the English name.

Before doing it, three things need a decision or a check:

1. **Product sign-off on moving scope.** BS-1544 is a separate parked story. Ask Kamil or David in Jira (you post it; agents never write to Jira) whether the store types should land on BS-1461, and whether BS-1544 then closes. A copy-ready message is in section 6.
2. **Re-read the sheet's store-type column.** This session did not open it. The known odd cells were Dutch All Stores = "Namiddag", Dutch Electric Bike Retailers = "Electric Only", Italian Electric Bike Retailers = "Rivendiri Electric", several cells left as "Service Only", Japanese Electric Bike Retailers blank. David has confirmed the sheet, but "Namiddag" for "All Stores" is still worth one explicit line in the Jira message, because it will put "afternoon" at the top of the Dutch dropdown.
3. **Brompton Bike Hire Dock is not in the sheet.** It is in the dropdown when `storeBikeHireDockStoreTypeEnabled` is on. Without a key it stays English (fallback). Ask for the six translations or accept English.

Tests that must change: `StoreFinderForm.spec.ts` currently asserts the Test Rides option stays `Test Rides` even when `$t` is stubbed to translate. That assertion (added by BS-1461) locks the old decision and must be flipped to expect the translated text, while still asserting `:value` is `Test Rides`. The Bike Hire Dock flag cases (`:111-148`) check option text and must use a pass-through `$t` mock or check the value.

**Alternative if Product says "not on this ticket"**: QA passes BS-1461 against the agreed scope and raises the gap on BS-1544, which then needs acceptance criteria and someone to take it out of the parking lot.

## 6. Copy-ready Jira comment (for you to post on BS-1461)

> QA has flagged that the Store Type dropdown on Find a Store is still in English on the six local shops. That was a deliberate scope cut: the translation sheet has a store-type column, but the list belongs to BS-1544 (Translate store accreditation levels), which is in the parking lot, and some sheet cells looked wrong when we refined. Since David has now confirmed the sheet, we can add the store types to BS-1461 as a small follow-up (about half a point; search, filters, and analytics stay on the English values).
>
> @David Tidy @Kamil Stepien, please confirm:
> 1. Add the store-type translations on BS-1461, and close BS-1544?
> 2. The Dutch "All Stores" cell says "Namiddag" (afternoon). Is that intended, or should it be something like "Alle winkels"?
> 3. "Brompton Bike Hire Dock" is not in the sheet. Do you have the six translations, or should it stay in English?

## 7. How to defend this in refinement

- **Why it was left out**: BS-1544 was the story for this list, and the sheet looked unreliable at the time. Both are written down in the BS-1461 brief and spec.
- **Why change course now**: David confirmed the sheet on 4 Nov, so the main technical reason is gone, and BS-1544 has no owner or criteria, so leaving it there means the dropdown stays English indefinitely.
- **What is protected**: the option value, search matching against Salesforce accreditation levels, the two Channel Metafield flags, the GTM `store_type` value, and the English shops all stay exactly as they are. Only the visible label changes.
