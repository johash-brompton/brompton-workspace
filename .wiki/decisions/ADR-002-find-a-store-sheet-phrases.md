---
category: decision
repos:
  - brompton-vsf
verifiedCommit:
  - brompton-vsf@9d3af1fe
verifiedOn: 2026-12-10
status: current
tickets:
  - "[[BS-1443]]"
  - "[[BS-1461]]"
  - "[[BS-1544]]"
  - "[[BS-2503]]"
systems:
  - "[[Bloomreach Engage]]"
aliases:
  - ADR-002
---
# ADR-002 — Find a Store sheet phrases, with English filter and booking values

- **Status**: Accepted as developer scope on 26 Oct 2026. This is not a Product confirmation. The 1 Sep 2026 acceptance criteria still say the copy is entirely in the local language. Present in the `brompton-vsf` working tree on top of `dev` @ `0a068e28` (full `0a068e281f008dd6860dc5165d2b8417fcaded02`). Not committed. **Update `2026-11-10` (`/wiki-lint`)**: merged to `dev` by PR #1810 (`524ef2c5`). On `origin/dev` @ `dfd7c6d8` the `lang/`, `StoreFinderForm`, `StoreFinderCF` and `StoreFinderBTRF` files match the BS-1461 commit `b2a1d1b6` exactly (`StoreFinderForm.vue:66-71` still wraps the bike-type name in `$t` and keeps `:value="bikeType.value"`). The lock spec `tests/unit/lang/findAStoreCopy.spec.ts` was removed on the branch before merge (`89ac964b`, "remove findAStoreCopy dictionary spec") and does not exist on `dev`, so no unit test now locks these phrases. Product confirmation is still absent.
- **Implementation status (`2026-12-10` re-read)**: `brompton-vsf` `origin/dev` @ `9d3af1fe` (full `9d3af1fe98d315e59bf79e08601e1139adcc557f`) holds the sheet phrases and two later BS-1461 changes (`aee327e4`, merged by `bc8b4a9e`): the store-type dropdown is now translated, and `available near` takes the address as `{location}`. Decision 3 holds as written: the bike-type option shows `$t(bikeType.name)` with `:value="bikeType.value"` (`components/brompton/molecules/StoreFinderForm/StoreFinderForm.vue:66-72`) and the booking option shows `$t(option)` with `:value="option"` (`components/brompton/molecules/StoreFinderCF/StoreFinderContactFormField.vue:39`, locked by `StoreFinderContactFormField.spec.ts:68` and `StoreFinderForm.spec.ts:152-192`). No unit test locks the phrase values themselves; `tests/unit/lang/availableNearPlaceholder.spec.ts:16-29` locks only the `{location}` placeholder.
- **Ticket**: [BS-1461](https://brompton.atlassian.net/browse/BS-1461)
- **Parent**: [BS-1443](https://brompton.atlassian.net/browse/BS-1443)
- **Leaves parked**: [BS-1544](https://brompton.atlassian.net/browse/BS-1544) (store-type labels, parking lot 9 Sep 2026), [BS-2503](https://brompton.atlassian.net/browse/BS-2503) (dealer-email translation)

## Context

Vue i18n is the lookup that turns a phrase key into the sentence for the current shop. Belgium locale `en-BE` loads `en.js`, and a missing key falls back to `en-GB` (`i18n.config.ts:41-45` and `:63` on `0a068e28`). If UK English also lacks the key, the customer sees the key text.

On `0a068e28` the result line is two lookups, a bold `$tc('Store count')` and `$t('available near')`, then the address (`pages/StoreFinder/StoreFinder.vue:28-30` and `:54-55`). Sindujan Krishnamoorthy asked on 7 Jul 2026 to keep that split, because the count is bold and the nearby words are not. The same comment records that "Try Brompton" was not found on the page. The only repository match is the Bloomreach Engage campaign name `Try Brompton Test Ride Dealer Email` (`integrations/src/testRide/testRideService.ts:73`).

The store-type option value is the English `name`, and submit finds the filter object by that name. The bike-type option value is the attribute id (`C_Line_Dealer__c` or `*`). `getFilteredStores` matches that id. The booking list submits the English label (`C Line` or `Not Sure`) to the dealer email and to `book_a_test_ride_form.bike_type`.

The translation sheet covers Germany, France, Italy, Japan, the Netherlands, and Spain. It leaves some labels in English, and some cells are wrong or blank. The Dutch All Stores cell is `Namiddag`, the Dutch word for afternoon.

## Decision

1. This story updates the phrases the translation sheet already lists, on `lang/de.js`, `lang/fr.js`, `lang/es.js`, `lang/it.js`, `lang/nl.js`, and `lang/ja.js`. The code key spelling wins over a lowercase sheet label. A blank sheet cell is not written. `en.js`, `en-US.js`, and `en-SG.js` stay as they are. The United Kingdom, the United States, Singapore, Belgium, and Global stay on those English files.
2. `Store count` becomes `{n}` with no plural pipe. `available near` becomes the sheet's nearby phrase: DE `Händler in der Nähe`, FR `Magasins à proximité`, ES `Tiendas disponibles cerca`, IT `Negozi disponibili nelle vicinanze`, NL `Nabije beschikbare winkels`, JA `お近くの店舗`. The result line stays two lookups.

   > [!contradicted] Amended by the developer on 2026-12-07 (BS-1461 grill G5, `.scratch/work/BS-1461/grill-log.md`). The bold `Store count` stays separate, but `available near` will take the address as a `{location}` placeholder in all nine `lang/*.js` files, because David Tidy's Japanese sentence `{location} 周辺の店舗` needs the place first. Planned, not built: `origin/dev` @ `bb8aa8d9` still appends the address (`pages/StoreFinder/StoreFinder.vue:30`, `:55`). (2026-12-07)

   > [!contradicted] Built since: on `brompton-vsf` `origin/dev` @ `9d3af1fe` `StoreFinder.vue:30` and `:55` call `$t('available near', { location: selectedLocation.formatted_address })`, and all nine files carry `{location}` (`lang/en.js:412`, `en-US.js:410`, `en-SG.js:410`, `de.js:438`, `fr.js:437`, `es.js:437`, `it.js:437`, `nl.js:437`, `ja.js:408`). `Store count` is `{n}` in the six translated files (`de.js:437`, `fr.js:436`, `es.js:436`, `it.js:436`, `nl.js:436`, `ja.js:443`) and stays plural in the English files. The sheet nearby phrases quoted above are now sentences ending in the place, for example DE `Geschäfte in der Nähe von {location}` (`de.js:438`) (2026-12-10)
3. The bike-type option shows `$t(bikeType.name)` and keeps `:value` as `bikeType.value`. The booking option shows `$t(option)` and keeps `:value="option"`, so the dealer email and `bike_type` stay the English label. Omitting `:value` would submit the translated sentence.
4. The store-type dropdown stays `{{ storeType.name }}` with `:value="storeType.name"`. That list belongs to parked BS-1544. Do not paste the sheet's store-type column. Dutch All Stores `Namiddag`, Dutch Electric Bike Retailers `Electric Only`, and Italian `Rivendiri Electric` are bad cells.

   > [!contradicted] The store-type dropdown is no longer raw. On `brompton-vsf` `origin/dev` @ `9d3af1fe` it prints `{{ $t(storeType.name) }}` while `:value` stays `storeType.name` (`StoreFinderForm.vue:53-59`), and the seven store-type names are keys in the six translated files (`de.js:454-460`, `fr.js:453-459`, `es.js:453-459`, `it.js:453-459`, `nl.js:453-459`, `ja.js:454-460`), with Dutch All Stores `Alle winkels` (`nl.js:453`) and Dutch Electric Bike Retailers `E-bikedealers` (`nl.js:457`). `Brompton Bike Hire Dock` has no key, so it falls back to English. The English value is still what submit and the filter use (`StoreFinderForm.vue:141`). This is the BS-1544 area that decision 4 parked (2026-12-10)
5. Morning and Afternoon stay as they already match the sheet, including Dutch `Ochtend` and `Middag`. The date picker treats the last word of the chosen value as the time. Japanese `As soon as possible` becomes `最短でのご案内を希望`. Submit copies `i18n.t('As soon as possible')` into preferred date and preferred time before the last-word split, so that dictionary value is what the enquiry stores.

   > [!contradicted] `最短でのご案内を希望` is not in `brompton-vsf` `origin/dev` @ `9d3af1fe`. `lang/ja.js:521` now sets `As soon as possible` to `できるだけ早く`, so that is the string the enquiry stores for Japan (`StoreFinderBTRF.vue:238-240`). Dutch `Morning` and `Afternoon` still match decision 5 (`nl.js:480-481`) (2026-12-10)
6. Line names such as `C Line` are not added as keys. A missing key falls back to the key text, so a blank Japanese model cell still shows the English product name. Japanese `First Name` / `Last Name` (swapped at `ja.js:83-84`) and the `Message` warning sentence stay, because they are not in the sheet and the account screens share the name keys.
7. Map, Grid, Store Details, the service labels `Test rides` and `Workshop and servicing`, the Bloomreach article `find-a-store-page-container`, the marketing tick box, the country list, and the missing `Use my current location` key stay as they are. This story adds no `dataLayer` field.

## Consequences

- Citations on `brompton-vsf` `origin/dev` @ `9d3af1fe`: `StoreFinderForm.vue:66-72`, `StoreFinderContactFormField.vue:39`, `lang/de.js:437-438` and `:524`, `lang/ja.js:408`, `:443`, and `:521`. Earlier text cited the working tree at `0a068e28` and a lock spec `tests/unit/lang/findAStoreCopy.spec.ts`, which was removed before merge (`89ac964b`).
- A later request to translate the whole page starts from the leftover list in `.scratch/work/BS-1461/agent-tech-spec.md` section 5. It needs replacement copy before the store-type list is wrapped in `$t`.
- Changing Japanese `As soon as possible` changes the string stored on the enquiry, not only the label.

## Evidence

- Developer scope close: 26 Oct 2026, recorded in `.scratch/work/BS-1461/brief.md` section 2.3 and `po-questions.md`.
- Local smoke on `http://localhost:3000` passed for `DE`, `NL`, `JP`, and `GB` without sending a booking (`pr-and-qa-handover.md`).
- Code on `0a068e28` for the fallback, the result line, and the Engage campaign name, as cited in Context.
