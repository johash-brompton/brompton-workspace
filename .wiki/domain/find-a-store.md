---
category: domain
repos:
  - brompton-vsf
verifiedCommit:
  - brompton-vsf@9d3af1fe
verifiedOn: 2026-12-10
status: current
tickets:
  - "[[BS-1400]]"
  - "[[BS-1461]]"
  - "[[BS-1516]]"
  - "[[BS-3799]]"
  - "[[BS-3800]]"
  - "[[BS-3801]]"
  - "[[BS-3803]]"
systems:
  - "[[BigCommerce]]"
  - "[[Bloomreach CMS]]"
  - "[[Bloomreach Engage]]"
  - "[[Randem Retail]]"
decisions:
  - "[[ADR-001-nearest-store-order]]"
  - "[[ADR-002-find-a-store-sheet-phrases]]"
---
# Find a Store (store locator)

- **Repository**: `brompton-vsf`
- **Branch**: `dev`
- **Last Verified Commit**: `9d3af1fe` (full `9d3af1fe98d315e59bf79e08601e1139adcc557f`, `origin/dev`), re-read on `2026-12-10` (`/wiki-lint` re-extraction). Every `brompton-vsf` citation below is at that commit unless it names another SHA. Files that `git diff 0a068e28 origin/dev` shows unchanged (`StoreFinderResults`, `StoreFinderMap`, `StoreFinderViewControl`, `StoreFinderCF` and its date picker, `StoreFinder.scss`, `StoreFinderBTRF.scss`, `useLogger`, `useCustomSSRRef`, `i18n.config.ts`, `layouts/default.vue`, `pages/_.vue`, `types/storefront`, `assets/index.ts` and `types/index.ts` under `useStoreFinder`) keep their older line numbers, and the diff is what confirms them.
- **Last Updated**: `2026-12-10`. Merged since `0a068e28`: PR #1821 junction pinning removed (`5c262cf7`), BS-3803 test ride closest-store page (`519fcb49`), BS-3805 request email (`b006e7fe`), BS-3802 model selector (`e672b68d`), BS-1400 store-page address rows (`d06bc739`, `3460ed3c`, `52e00de4`), BS-1461 store-type and phrase translations (`aee327e4`, `bc8b4a9e`), and a BS-3803 postcode fix (`4c12813e`). See [ADR-001](../decisions/ADR-001-nearest-store-order.md) and [ADR-002](../decisions/ADR-002-find-a-store-sheet-phrases.md).
- **Scope**: The current store locator. Test-ride and contact forms are described only where they are mounted on this page.
- **Live calls**: Randem Retail, Salesforce, Bloomreach, Google Maps, and BigCommerce were **not** called while writing this page. Request shapes below are what the website code sends.

This page is **codebase reality**. It does not record Jira acceptance criteria.

---

## 1. Plain-English Overview & Business Purpose

Find a Store lets a visitor search for Brompton dealers around a point on the map, then open one dealer’s details. The page lives in `brompton-vsf`, the customer-facing website. That site is built with **Alokai / Vue Storefront** (the headless storefront framework, still packaged as Vue Storefront 2) on Nuxt 2, which renders the first HTML on the Node server and then continues in the browser.

The dealer list does not come from the website’s own database. It comes from **Randem Retail**, the dealer and inventory HTTP API. Each dealer record can carry Salesforce field names inside an `attributes` array, but this page never talks to Salesforce to get or update that list. **Salesforce** here is only a knowledge-article client elsewhere in the same repo.

The map, address autocomplete, and “use my location” button use the Google Maps JavaScript API in the browser. Extra marketing blocks under the search results are a **Bloomreach CMS** container (the content system that stores page components). The test-ride and contact overlays, which open on top of the map after the visitor picks a store, read one marketing-checkbox label from the Bloomreach document `vue-storefront/config`. **Bloomreach Engage** (the customer-profile system, still called Exponea in the contact-form code) is used only if the visitor opts into marketing on those overlays. Checkout itself stays in **BigCommerce Stencil** (the separate theme that takes payment) and is not part of this page.

Market-specific switches, such as whether the Test Rides row appears in the store-type dropdown, are **Channel Metafields**: custom fields BigCommerce stores on a sales channel. The website flattens them onto the Pinia config store and the finder reads them by key. On `0a068e28` a metafield also decided how far a Brompton Junction store jumped to the top of an “All Stores” list. PR #1821 (`5c262cf7`, “Removed junction pinning”) deleted that jump, so every filter now lists the nearest shop first. Product's agreement is [ADR-001](../decisions/ADR-001-nearest-store-order.md). The shop-name tie-break exists as `compareStoresByDistanceThenName` (`composables/useStoreFinder/helpers/nearestStoreOrder.ts:7-20` @ `9d3af1fe`) and is used only by the test ride request page (`composables/useTestRideLocation/index.ts:81-82`). `getFilteredStores` still sorts by distance alone (`composables/useStoreFinder/helpers/index.ts:91`), so Find a Store has no tie-break yet. The Junction label was withdrawn by Product.

Three routes exist, and only when the environment variable `NUXT_ENV_STORE_FINDER_ENABLED` is the string `'true'`: `/find-a-store`, `/find-a-store/stores/:id`, and `/find-a-store/test-ride`. The first two render `pages/StoreFinder/StoreFinder.vue`. The third is a sibling entry named `test-ride-request` that renders its own `pages/TestRide/TestRide.vue` (`nuxt.config.js:238-256` @ `9d3af1fe`, test ride entry at `:251-255`), so it is registered inside the same flag block and disappears with the finder. The route reached `dev` through BS-3801; the page is described in [book-a-test-ride.md](book-a-test-ride.md). The store-page Book a Test Ride button still opens the `StoreFinderBTRF` overlay on the details view and is not a link to the new route.

An unregistered path is not redirected to `/find-a-store`. This used to include `/find-a-store/test-ride`, which is now a registered route. `router.middleware` is only `trailing-slash`, which 301s a trailing slash or a mixed-case path to its lowercase form (`middleware/trailing-slash.ts:3-7`). After `sortRoutes`, such a path matches the catch-all `/*` named `all` (`nuxt.config.js:231-235` and `:258`). That renders `pages/_.vue`, which mounts Bloomreach container `dynamic-page-container` when the page model has a document and otherwise sets HTTP 404 (`pages/_.vue:1-2` and `:37-40`). i18n strategy is `no_prefix` (`i18n.config.ts:4`), so the path is not locale-prefixed. Whether a Bloomreach document exists at an unregistered path is not in this repository. A live check on 2026-11-18, before the route merged, (public GET of `https://<market>.brompton.com/find-a-store/test-ride`, BS-3801 grill) found a published content page in UK (`Test ride a Brompton Bike | Brompton UK`), US, DE, FR, NL, IT, ES, and JP. The US page shows "Take a test ride", an "Ideal if you:" list, and a FIND A STORE button. BS-3801's route replaces these pages once deployed, which the developer decided needs no PO question.

---

## 2. End-to-End Call Graph & Data Flow

On the first server render, `useStoreFinder` runs a search for the active storefront’s default city. **`useAsync`** is the Nuxt helper that runs that function on the server and reuses the finished result in the browser so the same search is not fired again on hydration. **`ssrRef`** is the reactive value that Nuxt serialises into the HTML and restores in the browser. The raw Randem array is kept under `sf_findNearestStoresResponse`. The filtered list the page actually shows is kept under `sf_results` and returned to the page as `results`.

A later search from the form runs in the browser. If the formatted address, store-type name, and bike type are unchanged, the code skips Randem and only sends an analytics event. If only the store type or bike type changed, it reuses the cached nearby array and runs `getFilteredStores` again. A new address calls Randem.

Opening `/find-a-store/stores/:id` stays on the same Vue page. The page first looks for that id inside the current filtered list. If it is missing, it calls Randem `GET /location/{id}`. If that returns nothing, the server status becomes 404 and the error layout is shown.

```mermaid
flowchart TD
  subgraph routes [Routes registered only if NUXT_ENV_STORE_FINDER_ENABLED is true]
    Finder["/find-a-store"]
    Details["/find-a-store/stores/:id"]
  end

  Finder --> Page["StoreFinder.vue"]
  Details --> Page
  Page --> Form["StoreFinderForm"]
  Page --> Results["StoreFinderResults prop results"]
  Page --> Map["StoreFinderMap prop storeFinderResults"]
  Page --> DetailPanel["StoreFinderDetails"]
  Page --> CMS["br-component find-a-store-page-container"]
  DetailPanel --> BTRF["StoreFinderBTRF overlay"]
  DetailPanel --> CF["StoreFinderCF overlay"]

  Page --> USF["useStoreFinder"]
  USF --> Async["useAsync key sf_useAsync"]
  Async --> Search["search()"]
  Form -->|"emit search"| Search
  Search --> Nearby["useRandem.findNearestStores GET /distance/nearby"]
  Nearby --> Raw["ssrRef sf_findNearestStoresResponse"]
  Raw --> Filter["getFilteredStores"]
  Filter --> Shown["ssrRef sf_results returned as results"]
  Shown --> Results
  Shown --> Map

  Details --> Hook["useCustomSSRRef finder-ssr-ref or details-ssr-ref"]
  Hook --> Local{"id in sf_results?"}
  Local -->|yes| DetailPanel
  Local -->|no| ById["GET /location/:id"]
  ById --> DetailPanel
  ById -->|empty| NotFound["404 error layout"]

  DetailPanel -->|"Book a Test Ride"| BTRF
  BTRF --> BookEmail["sendBookTestRideEmail then sendTestRideEvent"]
  DetailPanel -->|"Contact Store"| CF
  CF --> ContactEmail["sendStoreContactEmail"]
```

The locator ends at the filtered list, the map, and the details panel. Booking begins when “Book a Test Ride” sets `isBookTestRideFormOpen` and `StoreFinderBTRF` submits. Contact begins the same way with `StoreFinderCF`. Neither overlay is a route.

---

## 3. Key Modules, Composables & State Keys

Citations are `brompton-vsf` @ `9d3af1fe` on `origin/dev`.

### Routes and page

`nuxt.config.js` pushes the routes only inside `if (process.env.NUXT_ENV_STORE_FINDER_ENABLED === 'true')`. The parent path is `/find-a-store` (`name: 'store-finder'`). The child path is the absolute path `/find-a-store/stores/:id` (`name: 'store-finder-details'`). Both components are `pages/StoreFinder/StoreFinder.vue` (`nuxt.config.js:239-250`). A third push registers `/find-a-store/test-ride` (`name: 'test-ride-request'`) with `pages/TestRide/TestRide.vue` (`nuxt.config.js:251-255`). A grep of `nuxt.config.js` finds no other `find-a-store` path.

`StoreFinder.vue` chooses finder vs details from `route.name === 'store-finder-details'` (`pages/StoreFinder/StoreFinder.vue:139-141`). The finder state mounts the form, the view toggle, the list or grid, and the Bloomreach container `find-a-store-page-container` (`StoreFinder.vue:13-85`). The map column stays mounted for the map view and for details, and it always includes `StoreFinderCF` and `StoreFinderBTRF` (`StoreFinder.vue:65-81`). Those overlays render nothing until UI state says they are open and the selected store has an `emailAddress`.

`findSelectedStoreHook` (`pages/StoreFinder/StoreFinderUtils.ts:18-53`) returns `{ selectedStore: null, show404: false }` on the finder. On details it prefers a match in `storeFinderResults`, otherwise `findStoreByLocationId`. A miss sets `res.statusCode = 404` when a server response object exists. The page stores that result with `useCustomSSRRef`, whose `useAsync` key is `` `${pageState}-ssr-ref` ``, so `finder-ssr-ref` or `details-ssr-ref` (`composables/useCustomSSRRef/index.ts:13-19`, called from `StoreFinder.vue:143-147`).

Google Maps is created in `onBeforeMount`, so it does not run during the Node render. The loader uses `NUXT_ENV_STORE_FINDER_API_KEY`, version `weekly`, and the language prefix of the active locale (`StoreFinder.vue:161-168`).

### `useStoreFinder` state

| Key | Kind | What it holds |
| :--- | :--- | :--- |
| `sf_selectedLocation` | `ssrRef` | Last searched place, including lat/lng |
| `sf_selectedStoreType` | `ssrRef` | Store-type filter object |
| `sf_selectedBikeType` | `ssrRef` | Bike-line attribute name, or null |
| `sf_findNearestStoresResponse` | `ssrRef` | Unfiltered Randem nearby array |
| `sf_results` | `ssrRef` | Filtered list. Returned to callers as `results` |
| `sf_showNoResultsFoundError` | `ssrRef` | True when `results` is null or empty |
| `sf_useAsync` | `useAsync` key | Initial default-city search. Analytics suppressed |

Defined at `composables/useStoreFinder/index.ts:13-19` and `56-69` @ `9d3af1fe`. The returned `results` ref is the `sf_results` ref (`index.ts:72-81`). `StoreFinder.vue` reads that ref and passes it down. `StoreFinderResults` does not call `useStoreFinder`; it receives a `results` prop (`StoreFinderResults.vue:34-42`). `StoreFinderMap` receives `storeFinderResults`, not the composable ref (`StoreFinderMap.vue:24-27`).

The nearby call, only when the address changed (`index.ts:36-43` @ `9d3af1fe`):

```ts
findNearestStores({
  measure: 'mi',
  radius: 300,
  latitude: params.locationDetails.geometry.location.lat,
  longitude: params.locationDetails.geometry.location.lng
});
```

`getFilteredStores` then writes `sf_results` (`index.ts:45` @ `9d3af1fe`). The initial `useAsync` search passes `fireStoreSearchEvent = false`, so the first server search does not push Google Tag Manager (`index.ts:56-66`). The test ride request page does not write these keys: `useTestRideLocation` keeps its own refs and calls `findNearestStores` itself (`composables/useTestRideLocation/index.ts:11-14` and `:64-70`).

`useStoreFinder` does not call `useLogger`. Randem failures are logged by `useRandem` with `Logger.error`. `useLogger` sets production (`NODE_ENV` `production` or `prod`) to level `'error'`, which drops `info` and `warn` (`composables/useLogger/index.ts:21-23`, `56-63`, `81-84`). An error during the `useAsync` search is written to the Node server console. An error during a later form search is written to the visitor’s browser console.

### Filter rules (`getFilteredStores`)

`composables/useStoreFinder/helpers/index.ts:61-98` @ `9d3af1fe`.

The function returns `null` when the nearby array is missing or empty. A store is dropped when `Level__c` is missing or is not one of the known accreditation strings (`getStoreAccreditationLevel`, `helpers/index.ts:24-31`). A store is also dropped when `Show_on_Dealer_Locater__c` lowercases to `'false'` (`helpers/index.ts:53-55` and `72-74` @ `9d3af1fe`). A missing dealer-locator attribute does not hide the store. The comparison is case-insensitive, so `'FALSE'` is hidden. The unit test locks that (`tests/unit/composables/useStoreFinder/helpers.spec.ts:200-236`).

The numeric `storeType` field on the Randem record (`useRandem/types/index.ts:55`) is never read by the finder. Customer labels come from `Level__c`:

| `Level__c` value | Marker alt text in `storeAccreditations` |
| :--- | :--- |
| `Junction` | Brompton Junction Store |
| `Brompton Bike Hire Dock` | Brompton Bike Hire Dock |
| `Service Only` | Service Only |
| `Electric Bike Retailers` | Electric Bike Retailers |
| `Electric Only` | Electric Only |
| `Gold` | Gold Retailer |
| `Silver`, `Bronze`, `Approved` | Retailer |

Marker alts are `composables/useStoreFinder/assets/index.ts:183-220`. `Electric Only` has a marker but no row in the store-type dropdown (`assets/index.ts:222-255`).

Dropdown filters (`assets/index.ts:222-255`):

- **All Stores** (`types: '*'`): keep every store that survived the hide rules.
- **Test Rides**: keep stores whose `Test_Ride__c` lowercases to `'true'`. This does not match `Level__c === 'Test Rides'` (`helpers/index.ts:76-78` @ `9d3af1fe`; was `:75-77` @ `0a068e28`). Its result is sorted like every other filter.
- **Electric Bike Retailers**: keep stores whose `Electric_Bike_Dealer__c` lowercases to `'true'` (`helpers/index.ts:80-82` @ `9d3af1fe`).
- **Brompton Junction Store**, **Gold Retailer**, **Retailer** (Silver, Bronze, or Approved), **Service Only**, **Brompton Bike Hire Dock**: keep matching `Level__c` values (`helpers/index.ts:84-86`).

On `9d3af1fe` one `.sort` runs after every filter and orders by numeric `distance` alone (`helpers/index.ts:91`). There is no name tie-break. `Array.prototype.sort` is stable, so shops at the same distance keep Randem's order. The Test Rides list is sorted too. The only production caller of `getFilteredStores` is `useStoreFinder` (`composables/useStoreFinder/index.ts:45`), so the test ride request page does not run through it. The unit specs also call it directly.

### Agreed order for BS-3800 (partly on `9d3af1fe`)

On `9d3af1fe`, `helpers.spec.ts:237-249` locks All Stores in distance order, with Junction shops at 30 and 35 behind retailers at 5, 10, and 12. The two `storeJunctionPriorityRadius` tests in `useStoreFinder.spec.ts` were deleted. On `0a068e28` those tests locked the Junction pin.

Dave confirmed on 22 Oct 2026 that Find a Store lists the nearest shop first, then shop name when the numeric distances are equal, on every filter. PR #1821 (`5c262cf7`) removed the channel metafield read and the `40233` fallback, and sorts by distance only. The shop-name tie-break is not in that commit. Product withdrew the result-row Junction label on 19 Nov 2026, so neither the row nor the request-form card shows one. BS-3803 built the shared compare (`BS-3803#C4`, decided by the developer on 3 Dec 2026) as `compareStoresByDistanceThenName`: numeric `distance`, then `storeName` with `localeCompare` in the given locale (default `en-GB`), a shop with no name last (`nearestStoreOrder.ts:7-20`, locked by `tests/unit/composables/useStoreFinder/nearestStoreOrder.spec.ts:12-52`). The request form sorts its own participating list with it and pre-selects the first listed shop (`useTestRideLocation/index.ts:81-89`). It does not call `getFilteredStores`. A BS-3800 follow-up is still to wire the compare into `getFilteredStores` (`helpers/index.ts:91`), which today is the only place where Find a Store and the request page disagree on tie order. The details heading and the map popup stay name and address. Who counts as participating is BS-3799. The place the form searches from is BS-3803. The full rule is [ADR-001](../decisions/ADR-001-nearest-store-order.md).

If the bike type is not `'*'`, the surviving stores must also have **that one** line attribute. The check is `hasAttribute(..., bikeType, 'true')`, so the stored value is lowercased before compare (`helpers/index.ts:53-55` and `:93-95` @ `9d3af1fe`). It does not accept a list of lines. Those attributes are dealer flags (`types/index.ts:14-23` and `39-53`): `A_Line_Dealer__c`, `C_Line_Dealer__c`, `P_Line_Dealer__c`, `G_Line_Dealer__c`, `T_Line_Dealer__c`, `Electric_C_Line__c`, `Electric_P_Line__c`, `Electric_T_Line__c`, and `Electric_G_Line_Dealer__c` (the electric G flag is the only one with a `_Dealer` suffix). There is no Electric A Line flag and no Renewed flag. The finder dropdown order is All Bike Types (`*`), A, C, P, T, G, Electric C, Electric P, Electric T, Electric G (`assets/index.ts:314-356`). The default is the first entry, All Bike Types (`storeFinderDefaultBikeType = storeFinderBikeTypes[0]`, bound at `StoreFinderForm.vue:130`). `getFilteredStores` does not call a stock or demo-bike endpoint. The details panel labels the same flags “Product availability” (`StoreFinderDetails.vue:46-58`). `getAvailableBikeLines` and `getAvailableElectricLines` keep attributes whose meta type is `bike` or `electric` and whose value lowercases to `'true'`, in attribute-array order (`helpers/index.ts:146-164` @ `9d3af1fe`, called at `StoreFinderDetails.vue:136-137`). That label is copy. The data is still the boolean dealer attribute.

**Shared-caller trap: bike-type names and the participation check.** Two helpers in this file serve the test ride request page as well. `filterStoresBySelectedModels` maps a Bloomreach model label to a bike-type attribute by lowercasing the `name` of each entry in `storeFinderBikeTypes` (`helpers/index.ts:110-136`, with `assets/index.ts:314-356`), and keeps only shops that have every selected attribute. Renaming an entry in `storeFinderBikeTypes`, which the finder dropdown shows through `$t(bikeType.name)`, would silently stop that label matching on the request page. `getParticipatingTestRideStores` keeps a shop when `checkTestRidesAvailableAtStore` is true (`helpers/index.ts:100-108`). That is the same test that decides whether the store page shows Book a Test Ride (`StoreFinderDetails.vue:135`), so a change to it moves both the button and which shops the request page lists (`tests/unit/composables/useStoreFinder/helpers/getParticipatingTestRideStores.spec.ts`).

Changing only the filter does not call Randem again. `useStoreFinder.spec.ts:174-193` @ `9d3af1fe` locks that (the no-call assertions are at `:186-192`).

### UI props and events

- **StoreFinderForm** (`StoreFinderForm.vue:95-144`). Prop `googleMapsLoader`. Emits `search` with location text, Google place geometry, the store-type filter, and the bike type. Places autocomplete is restricted to the selected country (`componentRestrictions.country`, `StoreFinderForm.vue:165-175`). “Use my current location” geocodes the browser position and submits only when the country is in the hardcoded `storeFinderCountries` list (`assets/index.ts:258-312`). The Test Rides and Bike Hire Dock dropdown rows are hidden when channel flags `storeTestRideStoreTypeEnabled` and `storeBikeHireDockStoreTypeEnabled` are falsy. An undefined flag leaves the row visible (`StoreFinderForm.vue:118-127`). The form spec sets those flags as booleans. Store-type and bike-type option text is now `$t(name)`, while each option value stays the English name or attribute id (`StoreFinderForm.vue:53-59` and `:66-72`, locked by `StoreFinderForm.spec.ts:152-195`).
- **StoreFinderViewControl**. No props. Map vs grid is `useUiState` state `storeFinderActiveView`, default `'map'` (`composables/useUiState/index.ts:14`, `101-102`). The control pushes a `cta_click` event (`StoreFinderViewControl.vue:44-53`).
- **StoreFinderResults**. Props `view` (`'list'` or `'grid'`) and `results`. Each row links to `/find-a-store/stores/{locationId}`. The card renders `locationInformation.storeName`, Randem’s `distanceText` unchanged, and `getStoreAddress` (street and city). It does not render an accreditation label (`StoreFinderResults.vue:4-16`). The name field on the Randem record is `RandemLocationInformation.storeName` (`composables/useRandem/types/index.ts:53`). `FindNearestStoresResponseItem` has no top-level `storeName`.
  - *Other callers of `getStoreAddress` (re-read `2026-12-10` on `origin/dev` @ `9d3af1fe`).* The test ride request page now uses `getStoreAddressWithPostcode`, defined next to `getStoreAddress` (`composables/useStoreFinder/helpers/index.ts:15-17`: street and city, a space, then `zipCode`). Both the request summary and the store card call it (`components/brompton/molecules/TestRideSummary/TestRideSummary.vue:54`, `TestRideStoreList.vue:38`), so the card and the summary show the same address. That settles the QA defect of 4 Dec 2026 (BS-3803 grill D17, merged as `4c12813e`). `getStoreAddress` itself, and therefore Find a Store's list and map popup, stays street and city. The helper is locked by `helpers.spec.ts:28-47`.
- **StoreFinderMap**. Props `googleMapsLoader`, `mapLocation`, `storeFinderResults`. Map id is `NUXT_ENV_STORE_FINDER_MAP_ID` (`StoreFinderMap.vue:57-67`). The marker popup shows `storeName` and the same street-and-city address. It does not show distance or an accreditation label (`StoreFinderMap.vue:102-114`). A click navigates to `/find-a-store/stores/{locationId}` unless the route is already the details page (`StoreFinderMap.vue:52-55`, `117-120`). The pin image `alt` is the accreditation string from `storeAccreditations` (Junction alt is `Brompton Junction Store`). That alt is on the pin, not in the popup.
- **StoreFinderDetails**. Prop `selectedStore`. The heading is `storeName` (`StoreFinderDetails.vue:5`). The address is one block of rows, one per comma-separated part, built by `addressRows` (`StoreFinderDetails.vue:11-18` and `:140-155`): on the `ja-JP` locale the order is postcode, city plus prefecture, street, country, and elsewhere it is street, city, postcode, state, country, with a state that repeats the city dropped (BS-1400). The details page does not render an accreditation label and does not render distance. “Book a Test Ride” renders only when `checkTestRidesAvailableAtStore` is true: `Test_Ride__c` and `Show_Email_on_COM__c` both lowercase to `'true'` (`helpers/index.ts:100-103`, `StoreFinderDetails.vue:71-79` and `135`). The spec locks the uppercase `'TRUE'` case (`StoreFinderDetails.spec.ts:246-262`). “Contact Store” renders when `emailAddress` is set and `Show_Email_on_COM__c` is not `'false'` (`StoreFinderDetails.vue:81-89` and `133`). “Get Directions” opens `https://www.google.com/maps/dir/?api=1&destination={lat},{lng}` (`StoreFinderDetails.vue:157-159` @ `9d3af1fe`). The buttons call `showBookTestRideForm` or `showStoreContactForm`. They do not change the route. The Book a Test Ride click now pushes two events, `cta_click` with `book test ride` and then `test_ride_cta_click` with source `store_finder` and the storefront name (`StoreFinderDetails.vue:167-172`, builder at `composables/useGTM/events/index.ts:312-322`, locked by `StoreFinderDetails.spec.ts:264-283`).
  - *Address detail (re-read `2026-12-10` on `origin/dev` @ `9d3af1fe`, BS-1400 shipped).* The old single `<span>` of four fields joined by literal commas (`{{ street }}, {{ city }}, {{ zipCode }}, {{ country }}`, line `StoreFinderDetails.vue:9-12` @ `4b030475`) is gone. `addressRows` (`StoreFinderDetails.vue:140-155`) reads `street`, `city`, `state`, `zipCode`, and `country` from the Randem record. On `i18n.locale === 'ja-JP'` it returns `[zipCode, city + ', ' + state (empty parts dropped), street, country]`. On every other locale it drops `state` when it equals the city (trimmed, case-insensitive), splits each field on commas, trims and drops empty parts, and puts a trailing comma on every row but the last. The template renders one block-level row per entry (`StoreFinderDetails.vue:12-17`, `StoreFinderDetails.scss:40-42`). A visitor on the Japan store page therefore sees the postcode first and the prefecture after the city, and a visitor elsewhere sees the state after the postcode. Locked by `StoreFinderDetails.spec.ts:47-153`. `state` is typed on `RandemLocationInformation` (`composables/useRandem/types/index.ts:50-72`, `state` at `:58`). The record still comes straight from the browser axios call `GET /location/{id}` or from the nearby result, with no mapper (`composables/useRandem/index.ts:87`, `:102`). The finder card and the map popup still use `getStoreAddress` (street and city, `helpers/index.ts:5-13`). BS-1516's `OrderSummaryAddressField.vue` (`52cd2a72`) remains the only other per-locale address layout in vsf; it was not re-read in this pass. Repo mocks use placeholder strings (`tests/__mocks__/randem/nearest-stores.mock.ts:15-19`); no real or Japanese Randem address sample is in the repo.
- **StoreFinderBTRF** and **StoreFinderCF**. Prop `selectedStore`. They are the booking and contact boundary. See section 4.

---

## 4. External API & Cross-System Invariants

### Randem Retail nearby search

`useRandem.findNearestStores` is `axios.get('/distance/nearby', { params, ...randemApiConfig })` (`composables/useRandem/index.ts:82-95`, call at `:87`). Axios puts `params` on the query string. There is **no JSON body**.

The store finder always passes this object (`useStoreFinder/index.ts:37-42` @ `9d3af1fe`, locked by `useStoreFinder.spec.ts:77-82`; the test ride page sends the identical object, `useTestRideLocation/index.ts:65-70`):

| Query field | Value |
| :--- | :--- |
| `measure` | `'mi'` (the type allows only `'km'` or `'mi'`, `useRandem/types/index.ts:74-79`) |
| `radius` | `300` |
| `latitude` | searched point, or the storefront default city on first load |
| `longitude` | same |

Headers and base URL (`useRandem/index.ts:9-17`):

- `baseURL`: `process.env.NUXT_ENV_RANDEM_RETAIL_API_URL`
- header `x-randem-application-id`: `process.env.NUXT_ENV_RANDEM_RETAIL_API_KEY`
- timeout: `NUXT_ENV_RANDEM_RETAIL_API_TIMEOUT`, or `10000` ms

This was **not** called live. The code does not send a country, a market, or a store-type filter to Randem. `getFilteredStores` does not read `locationInformation.country`. An empty list means the filtered set inside that 300-mile circle was empty. It does not mean the whole country has no dealers. The displayed distance string is Randem’s `distanceText`. The website does not convert it. The UK end-to-end scenario expects labels such as `9.28 km` (`e2e/spec/storeFinder/storeFinder.spec.ts:16-21`) while the request asks for `mi`. Both facts are in the repo. Which string a live Randem environment returns was not captured.

`findStoreByLocationId` is `GET /location/{locationId}` (`useRandem/index.ts:97-111`). It is the direct-link fallback, not the search.

What this API path cannot do from the website: it cannot list every store in a country in one call, and it cannot update a Salesforce flag. Stock helpers on `useRandem` (`getStocksBySku`, `getStocksByProductId`) are not used by the locator.

### Where booking starts

`StoreFinderBTRF` is visible only when the book-test-ride flag is open and the store has `emailAddress` (`StoreFinderBTRF.vue:3` and `:178`). The overlay now has a required details-consent checkbox whose label comes from the Bloomreach field `testRideDetailsConsentLabel` (`StoreFinderBTRF.vue:84-100`, `useBloomreachVsfConfig/index.ts:67`). If the box is unticked on submit, the form shows an error, calls `sendTestRideConsentDeclinedEvent` once per email address, and stops before any booking request (`StoreFinderBTRF.vue:216-233`, `useRandem/index.ts:158-170`, locked by `StoreFinderBTRF.spec.ts:227-263`). That event path is Bloomreach Engage through the `$testRide` server API. With consent, submit calls `sendBookTestRideEmail` (`$testRide`, not `GET /distance/nearby`) and, when `is_valid`, `sendTestRideEvent` (`StoreFinderBTRF.vue:235-277`, `useRandem/index.ts:128-143` and `:172-197`). The same submit pushes GTM event `book_a_test_ride_form` with `hashed_phone_no`, `hashed_em`, and `dealer_email` (`StoreFinderBTRF.vue:290-301`). Locator events do not. `store_search` carries country, location text, store type, and bike type (`composables/useGTM/events/index.ts:390-400`). `filter_click` and `cta_click` carry click names (`events/index.ts:375-380` and `304-310`).

`StoreFinderCF` submits `sendStoreContactEmail` through `$storeContact` (`StoreFinderCF.vue:128-135`; `useRandem/index.ts:113-117`). That is the contact boundary, not the locator search.

### Salesforce

The class in `integrations/src/salesforce/salesforceService.ts` is `SalesforceAPI`. `login` posts to the Salesforce OAuth token URL (`salesforceService.ts:61-79`). `getArticle` reads one Knowledge Article (`salesforceService.ts:81-128`). `integrations/src/salesforce/index.ts:5-8` exposes only `getArticle`. There is no store-list read and no store write. A missing email or a bad `Show_on_Dealer_Locater__c` value can be logged. This website cannot patch the Salesforce record.

### Bloomreach

The finder chrome (“Find a Store”, “Search”, the empty-state sentence) uses Vue i18n `$t` / `$tc`, not the Bloomreach config document. Since BS-1461 merged, the store-type and bike-type dropdowns print `$t(storeType.name)` and `$t(bikeType.name)`, and each option keeps its English `name` (store type) or attribute id (bike type) as `:value` (`StoreFinderForm.vue:53-59` and `:66-72`, locked by `StoreFinderForm.spec.ts:152-192`). The booking option shows `$t(option)` and sets `:value="option"`, so the dealer email stays English (`StoreFinderContactFormField.vue:39`, locked by `StoreFinderContactFormField.spec.ts:68`). Those option strings, including `Not Sure`, are built at `StoreFinderBTRF.vue:179-183`. The rule is [ADR-002](../decisions/ADR-002-find-a-store-sheet-phrases.md). `i18n.config.ts` maps Belgium `en-BE` to `en.js` (`:41-45`) and sets `fallbackLocale` to `en-GB` (`:63`). A missing key shows the UK English message when that key exists, and the key string when it does not. `Product availability:` and `Services available:` are the keys at `StoreFinderDetails.vue:47` and `:61`. They are now defined in `de.js:533-534`, `fr.js:507-508`, `es.js:507-508`, `it.js:486-487`, `nl.js:486-487`, and `ja.js:530-531`, and are still absent from `en.js`, `en-US.js`, and `en-SG.js`, where the key text already is the English sentence. `Brompton Bike Hire Dock` has no key in any language file, so its dropdown row stays English. The CMS block is the component name `find-a-store-page-container` (`StoreFinder.vue:85`), rendered only in the finder state. The UK end-to-end test looks for the strings “Brompton Junction” and “Grey Variation” in that CMS area (`storeFinder.spec.ts:43`).

A dictionary edit does not change three other surfaces. The marketing checkbox is `marketingSignUpCheckboxLabel` from the Bloomreach document, written with `v-html` and no `$t` (`StoreFinderBTRF.vue:68-82`, `StoreFinderCF.vue:50-63`). The new details-consent checkbox label `testRideDetailsConsentLabel` is written the same way (`StoreFinderBTRF.vue:84-100`). The country menu prints `country.name` from the hardcoded `storeFinderCountries` list (`StoreFinderForm.vue:4-13`, `assets/index.ts:258-312`). The store-type `<option>` value is the English `name`, and submit looks the filter up by `name` (`StoreFinderForm.vue:53-59` and `:141`). `Level__c` is compared to the `StoreAccreditationLevel` enum inside the filter object (`helpers/index.ts:24-30` and `:84-86`), not to the dropdown sentence. `Brompton Junction Store` maps to `Junction`, `Gold Retailer` maps to `Gold`, and `Retailer` maps to Silver, Bronze, and Approved. `Test Rides` filters `Test_Ride__c`, and `Electric Bike Retailers` filters `Electric_Bike_Dealer__c` (`helpers/index.ts:76-82`). The bike-type `<option>` value is `bikeType.value` (the attribute name, or `*`), and the visible words are `$t(bikeType.name)` (`StoreFinderForm.vue:66-72`). Search passes that value into `getFilteredStores` (`useStoreFinder/index.ts:45` and `:63`, `helpers/index.ts:93-95`).

Booking and contact labels go through `$t(label)` (`StoreFinderContactFormField.vue:8`). The name labels are the capital-N keys `First Name` and `Last Name` (`StoreFinderBTRF.vue:28-29`, `StoreFinderCF.vue:27-28`). The contact form does not pass a dropdown or an `options` prop (`StoreFinderCF.vue:27-48`). Only the test-ride form passes `:options="bikeOptions"` (`StoreFinderBTRF.vue:45-52`). `Grid View` and `Map View` use `$t` (`StoreFinderViewControl.vue:6`, `:15`, `:21`, `:30`). `Store Details` uses `$t` on both overlays (`StoreFinderBTRF.vue:9`, `StoreFinderCF.vue:8`). In `de.js`, `fr.js`, `es.js`, `it.js`, and `nl.js` those three values are still the English words (`de.js:435-436` and `:442`; the other four at `:434-435` and `:441`). `ja.js` translates them (`ja.js:441-442` and `:449`). `Use my current location` is only the location button’s `aria-label` (`StoreFinderForm.vue:35`) and is absent from `en.js` and from those six files, so the accessible name stays the key. Service row text is the English `ATTRIBUTE_META_CONFIG` label with no `$t` (`StoreFinderDetails.vue:63-66`, `Test rides` and `Workshop and servicing` at `types/index.ts:51-52`). Bike line names on that panel are the same kind of label (`StoreFinderDetails.vue:51` and `:55`). `All Bike Types` and `Not Sure` are now keys in the six translated files (`de.js:531-532`, `fr.js:505-506`, `es.js:505-506`, `it.js:484-485`, `nl.js:484-485`, `ja.js:528-529`) and are not keys in the three English files. `A Line` and `C Line` are still not keys anywhere, so `$t('C Line')` falls back to the key text.

The date picker stores a formatted date, a space, then `$t` of `Morning` or `Afternoon` (`StoreFinderDateTimePicker.vue:311-313`). When that string comes back, it splits on a single space and treats the last token as the time (`StoreFinderDateTimePicker.vue:337-341`). Submit splits on any whitespace and does the same (`StoreFinderBTRF.vue:242-244`). `As soon as possible` is matched as a whole string before that split, and the translated sentence is copied into both preferred date and preferred time (`StoreFinderBTRF.vue:238-240`). In `ja.js` that sentence is now `できるだけ早く` (`ja.js:521`), and in `de.js` it is `So bald wie möglich` (`de.js:524`). GTM `bike_type` is the submitted label (`StoreFinderBTRF.vue:297`). In `ja.js`, `First Name` is `姓` and `Last Name` is `名` (`ja.js:83-84`), while the lowercase keys `First name` and `Last name` are the other way around (`ja.js:28-29`). The form uses the capital-N keys. `Store count` is now `{n}` with no plural pipe in `de.js:437`, `fr.js:436`, `es.js:436`, `it.js:436`, `nl.js:436`, and `ja.js:443`; the three English files keep `{n} Store | {n} Stores` (`en.js:447`, `en-US.js:444`, `en-SG.js:444`). `available near` now carries a `{location}` placeholder in all nine files (`en.js:412`, `en-US.js:410`, `en-SG.js:410`, `de.js:438`, `fr.js:437`, `es.js:437`, `it.js:437`, `nl.js:437`, `ja.js:408`), because `StoreFinder.vue` passes the searched address as `{ location }` (`StoreFinder.vue:28-31` and `:53-56`). `tests/unit/lang/availableNearPlaceholder.spec.ts:16-29` fails if a file drops the placeholder, and `pages/StoreFinder/StoreFinder.spec.ts:69-80` locks the rendered line in both views. `ja.js:447` still sets `Message` to the 1000-character warning sentence. Dutch `Morning` and `Afternoon` stay `Ochtend` and `Middag` (`nl.js:480-481`).

`useBloomreachVsfConfig` loads document `vue-storefront/config` for the current channel’s `brChannel` (`composables/useBloomreachVsfConfig/index.ts:36-49`). The overlays read `marketingSignUpCheckboxLabel` and `testRideDetailsConsentLabel` from that document’s form config (`:65-67`). The loader does not substitute UK English when a key is missing. On HTTP 502 or 503 it logs a warning and keeps the in-memory defaults. Other failures call `Logger.error` (`useBloomreachVsfConfig/index.ts:83-90`).

### BigCommerce channel metafields

`ConfigurationService.getConfig` loads channel metafields from BigCommerce `GET /channels/{channelId}/metafields` and stores each one as `camelCase(namespace) + pascalCase(key)`, JSON-parsed when the value is JSON (`integrations/src/service/configurationService.ts:19-48` and `72-81`, `metafieldService.ts:5-8`). `useConfiguration` copies `response.config` onto the Pinia config store (`composables/useConfiguration/index.ts:18-28`). `getMetaFieldByKey` returns `state.data[prop]` (`stores/configStore.ts:32-34`).

The finder reads:

- `storeTestRideStoreTypeEnabled` and `storeBikeHireDockStoreTypeEnabled` for two dropdown rows

The raw BigCommerce namespace and key strings that flatten to those names are not hardcoded in the finder. This extract did not call BigCommerce.

### Google Maps

Browser-only. Places autocomplete, Geocoder, a map with Advanced Markers, and an external directions URL. Not called live.

There is no GeoIP neighbourhood lookup in `brompton-vsf`, `brompton-cornerstone`, or `brompton-integrations`. The only `geoip_*` fields in those repos are BigCommerce order fields `geoip_country` and `geoip_country_iso2` on order mocks and order-sync tests. “Use my current location” is the browser Geolocation API (`navigator.geolocation` in `StoreFinderForm.vue`), then Google’s Geocoder. It is not an IP lookup.

### Map camera, gestures, and list paging

Added during BS-3803 recon on the same commit.

The map constructor passes `mapId`, `disableDefaultUI: true`, `zoomControl: true` at `LEFT_BOTTOM`, `minZoom: 4`, `maxZoom: 16`, and `backgroundColor: '#F2F1F0'` (`StoreFinderMap.vue:59-67`). It does not pass `gestureHandling`, `scrollwheel`, `disableDoubleClickZoom`, or `draggable`. `StoreFinderMap.spec.ts:72-81` checks the keys that are present with `objectContaining`. It does not lock the omitted keys.

`updateMapLocation` calls `fitBounds` on the searched place’s `geometry.viewport`. If that viewport is missing it calls `setValues({ center, zoom: 12 })` (`StoreFinderMap.vue:44-49`). First paint uses the storefront default city, which includes a viewport (`initializeMap` at `:83`, viewports in `assets/index.ts:13-178`). The details route passes only a lat/lng, so that view uses zoom `12` (`StoreFinder.vue:68-72`). Watching `storeFinderResults` only runs `addMapMarkers` (`StoreFinderMap.vue:240`). Markers are recreated. The camera is not fitted to the pins and `setZoom` is not called.

A marker click runs `togglePopup` (`StoreFinderMap.vue:190-193`). `router.push('/find-a-store/stores/' + locationId)` runs from a click on the popup, and only when the route name is not `store-finder-details` (`:52-55` and `:117-120`). The end-to-end helper clicks the marker, then `.store-popup .store-popup__heading` (`e2e/helpers/page-objects/storeFinder.ts:83-88` and `storeFinder.spec.ts:53-55`). `StoreFinderResults` has no selected class and does not call `scrollIntoView`. Each row is a link to the details path and the `v-for` is the full filtered array (`StoreFinderResults.vue:2-17`). There is no four-card slice and no “Load more” control under `pages/StoreFinder/` or `StoreFinderResults.vue`.

The count line is `$tc('Store count')`, then `$t('available near', { location: selectedLocation.formatted_address })`, so the address is a placeholder inside one sentence (`StoreFinder.vue:28-31`). The string “Showing locations near” is not in this page; it belongs to `pages/TestRide/TestRide.vue:33`.

Typing in the location field sets `locationDetails` to null before Search (`StoreFinderForm.vue:199-202`). A Places result with no geometry does the same (`StoreFinderForm.vue:179-181`). `submitHandler` still emits that payload (`StoreFinderForm.vue:137-143`). Search with no geometry sets `results` to null and `showNoResultsFoundError` to true, and writes that location onto `selectedLocation` (`useStoreFinder/index.ts:22-25` and `:48-51`, locked by `useStoreFinder.spec.ts:89-103`). The map watch returns without moving the camera when geometry is missing (`StoreFinderMap.vue:225-226`). `addMapMarkers` still clears the pins. The sentences shown are the i18n keys `Sorry!` and `There are no Brompton brand or retail stores in this location yet. Please search again using a different location.` (`StoreFinder.vue:23-25`). The end-to-end invalid search fills `argegre` and clicks Search without choosing a Places suggestion (`storeFinder.ts:43-45`).

The location button calls `navigator.geolocation.getCurrentPosition` with `enableHighAccuracy: false`, `timeout: 10000`, and `maximumAge: 30000`, then `google.maps.Geocoder().geocode({ location: { lat, lng } })` (`StoreFinderForm.vue:222-244`). `GEO_ERROR_CODES` defines only `PERMISSION_DENIED: 1` (`StoreFinderForm.vue:91-93`). Deny shows “Location access denied. Please enable location permissions.” A missing `navigator.geolocation` shows “Geolocation is not supported by your browser.” A country whose ISO code is not in `storeFinderCountries` shows “Your country is not in our service area.” with the Geocoder long name. Timeout (`code` 3), position unavailable (`code` 2), a missing country component, and any other failure show “Something went wrong.” (`StoreFinderForm.vue:223-292`). The spec locks those strings (`StoreFinderForm.spec.ts:266-276`, `:283-291`, `:358-398`, `:404-422`, `:426-456`, `:484-497`). It does not assert the three geolocation option values, and it does not pass timeout code `3`.

---

## 5. Multi-Market & Environment Rules

### Eleven storefronts and default cities

`types/storefront/index.ts:1-13` names Belgium, France, Germany, Global, Italy, Japan, Netherlands, Singapore, Spain, United Kingdom, and United States. The first search uses `storeFinderDefaultLocations[storefrontConfig.name]` (`useStoreFinder/index.ts:56-69`, coordinates in `assets/index.ts:4-181`).

| Storefront | Default place | Latitude | Longitude |
| :--- | :--- | :--- | :--- |
| Belgium | Brussels, Belgium | 50.8477029 | 4.3572001 |
| France | Paris, France | 48.8575475 | 2.3513765 |
| Germany | Berlin, Deutschland | 52.5200066 | 13.404954 |
| Global | London, UK | 51.5072178 | -0.1275862 |
| Italy | Milano MI, Italia | 45.468503 | 9.1824027 |
| Japan | 日本、東京都 | 35.6764225 | 139.650027 |
| Netherlands | Amsterdam, Nederland | 52.3675734 | 4.9041389 |
| Singapore | Singapore | 1.352083 | 103.819836 |
| Spain | Valencia, España | 39.4738338 | -0.3756348 |
| United Kingdom | London, UK | 51.5072178 | -0.1275862 |
| United States | New York, NY, USA | 40.7127753 | -74.0059728 |

Global reuses London’s coordinates. Spain’s default is Valencia, not Madrid. The country dropdown list in `storeFinderCountries` is wider than these 11 markets (`assets/index.ts:258-312`). That list only constrains Google autocomplete and geolocation. It is not sent to Randem.

Copy falls back through Vue i18n message files for the active locale. It does not fall back through a UK Bloomreach document inside the finder.

### Route flag

`NUXT_ENV_STORE_FINDER_ENABLED` must be the string `'true'` or Nuxt does not register any of the three routes (`nuxt.config.js:238-256`). Any other value, including unset, leaves `/find-a-store` and `/find-a-store/test-ride` unregistered.

### Junction radius trap (removed)

On `0a068e28` All Stores pinned Junction shops within a radius taken from the `storeJunctionPriorityRadius` metafield, or else `process.env.DEFAULT_JUNCTION_PRIORITY_RADIUS || 40233`. The build never set that name, because deploy used the `NUXT_ENV_` name. PR #1821 (`5c262cf7`) deleted the radius, the metafield read, the constant, and the `NUXT_ENV_DEFAULT_JUNCTION_PRIORITY_RADIUS` build argument in `deploy-vue-storefront-cloud.yml` and the Dockerfile. No finder code reads a radius now. See [ADR-001](../decisions/ADR-001-nearest-store-order.md).

Map and Places keys are separate and are read as `NUXT_ENV_*` names directly: `NUXT_ENV_STORE_FINDER_API_KEY` and `NUXT_ENV_STORE_FINDER_MAP_ID`. Those names match the usual Nuxt `NUXT_ENV_` client exposure. The junction radius name does not.

---

## 6. Locking Unit & E2E Tests

| Spec | What it locks |
| :--- | :--- |
| `tests/unit/composables/useStoreFinder/useStoreFinder.spec.ts` | Default-city search calls `findNearestStores` with `measure: 'mi'`, `radius: 300`, and the default lat/lng. Invalid geometry and an undefined Randem response set `showNoResultsFoundError` and do not invent stores. Store-type changes reuse the cached nearby response. The Junction radius tests were removed in `5c262cf7`. |
| `tests/unit/composables/useStoreFinder/helpers.spec.ts` | Address and website helpers. Unknown or empty `Level__c` yields null and those stores are excluded. `Show_on_Dealer_Locater__c: 'FALSE'` is excluded and `'TRUE'` is kept. All Stores sorts by distance only (since `5c262cf7`, `:237-249`). `getStoreAddressWithPostcode` is locked at `:28-47`. Test Rides keeps `Test_Ride__c === 'true'`. Electric Bike Retailers keeps `Electric_Bike_Dealer__c === 'true'`. Multi-value accreditation filters, hidden stores that would otherwise match, and bike-line filtering are locked. Marker images follow accreditation. |
| `tests/unit/composables/useStoreFinder/nearestStoreOrder.spec.ts`, `tests/unit/composables/useStoreFinder/helpers/getParticipatingTestRideStores.spec.ts` | The compare orders by distance, then name in the given locale, a nameless shop last. The participation and model-filter helpers that the request page shares with Find a Store. Neither spec exercises `getFilteredStores`. |
| `tests/unit/lang/availableNearPlaceholder.spec.ts`, `pages/StoreFinder/StoreFinder.spec.ts` | Every language file keeps `{location}` in `available near`. The result line shows the searched address in the map sidebar and in grid view. |
| `pages/StoreFinder/StoreFinderUtils.spec.ts` | Details hook returns the store from the current results, calls `findStoreByLocationId` on a miss, returns empty when there is no id, and returns the finder default on the finder page. |
| `components/brompton/molecules/StoreFinderForm/StoreFinderForm.spec.ts` | Test Rides and Bike Hire Dock dropdown rows follow the two boolean channel flags, and stay visible when the flag is undefined. Translated store-type and bike-type labels with English values. Geolocation errors: unsupported, permission denied, country outside `storeFinderCountries`, empty geocode, missing country component, and a generic failure. A supported country fills the location and can submit. |
| `components/brompton/molecules/StoreFinderResults/StoreFinderResults.spec.ts` | No list when `results` is missing or empty. Renders one row per result. Drops rows with no `locationInformation`. |
| `components/brompton/molecules/StoreFinderMap/StoreFinderMap.spec.ts` | Renders `#store-finder-map`, constructs the Google Map on mount from the default storefront location, updates when `mapLocation` changes, and creates one Advanced Marker per result. |
| `components/brompton/molecules/StoreFinderDetails/StoreFinderDetails.spec.ts` | Address rows (comma split, state omitted when empty or equal to the city, Japanese order on `ja-JP`), website, and phone render only when present. Contact CTA needs an email and a contactable flag. Directions href is the Google destination URL. Book a Test Ride requires `Test_Ride__c` and `Show_Email_on_COM__c` (the positive case uses `'TRUE'`), and its click pushes `cta_click` then `test_ride_cta_click`. Bike lines, electric lines, and services render only when those attributes are true. |
| `components/brompton/molecules/StoreFinderViewControl/StoreFinderViewControl.spec.ts` | Map view is the default. Clicking a view button updates `storeFinderActiveView`. |
| `components/brompton/molecules/StoreFinderBTRF/StoreFinderBTRF.spec.ts` | Overlay visibility requires the open flag and a store email. Cancel, close, and back hide it. Date/time splitting, including “As soon as possible” and a Dutch example. Translated button labels. The details-consent checkbox: label from the Bloomreach store, error state, one declined-consent event, no booking when unticked. This locks the booking overlay, not the search. |
| `components/brompton/molecules/StoreFinderCF/StoreFinderCF.spec.ts` | Contact overlay visibility, close buttons, invalid-form submit lock, submit with and without marketing sign-up. |
| `components/brompton/molecules/StoreFinderCF/StoreFinderContactFormField.spec.ts` | Input versus textarea rendering. A select shows the translated option text and emits the English value. |
| `components/brompton/molecules/StoreFinderCF/StoreFinderDateTimePicker.spec.ts` | Calendar open/close, Morning/Afternoon labels, Apply emits a formatted value or “As soon as possible”. Used by the test-ride overlay. |
| `e2e/spec/storeFinder/storeFinder.spec.ts` | One Playwright test, `store finder @uk-only`. Opens `/find-a-store`, expects London’s default list to include two named test stores with kilometre `distanceText`, rejects a nonsense search with the Sorry copy, searches “lon” filtered to Electric Bike Retailers, checks map markers, grid view, CMS strings “Brompton Junction” and “Grey Variation”, and opens details from the grid and from a marker. It does not cover `/find-a-store/test-ride`, which is a separate route with its own specs. |

`tests/unit/composables/useRandem/useRandem.spec.ts` exists beside the composable. It is not a store-finder scenario file. The nearby query shape used by the locator is locked in `useStoreFinder.spec.ts`.

---

## How to Defend This in Refinement

The locator is a 300-mile point search because `search` has no country argument. It always sends `latitude`, `longitude`, `radius: 300`, and `measure: 'mi'` to `GET /distance/nearby`, and the filter step never looks at the store’s country. The first point is one city per storefront, London for the UK and for Global, New York for the US, Valencia for Spain. An empty list answers “nothing matched inside this circle after the dealer-locator and type filters.” It does not answer “this country has no stores.”

Customer-facing type labels come from `Level__c`. `getStoreAccreditationLevel` reads that attribute and ignores anything outside the known strings. Marker alts and the dropdown are built from those strings. The numeric `storeType` on the same Randem object is unused by this feature, so a ticket that sorts or labels by that number would be inventing a path the page does not have.

Salesforce cannot be written from the website because `SalesforceAPI` only logs in and reads a knowledge article. Store attributes arrive already copied onto the Randem record. The furthest the locator can go with a bad flag is to hide the store, or to log an error from the Randem call. It cannot push a correction back to Salesforce.

Since `5c262cf7` every filter sorts by distance alone (`helpers/index.ts:91`), so a Junction shop no longer jumps ahead of a closer shop. Dave confirmed on 22 Oct 2026 that the closest shop comes first, and that equal numeric distances follow `storeName` in the storefront locale. That agreement is [ADR-001](../decisions/ADR-001-nearest-store-order.md). The name tie-break is built for the request page only; Find a Store still does not apply it. The result row on this commit shows the shop name, Randem's `distanceText`, and street plus city. The map pin alt is already `Brompton Junction Store` (`assets/index.ts:186`). Randem's numeric `priority` (`useRandem/types/index.ts:69`) is on the location record and the finder does not read it.

Randem does not break distance ties by name. On 3 Dec 2026 the live London search (`www.brompton.com/find-a-store`, read from `window.__NUXT__.ssrRefs`) returned 340 shops in ascending `distance`, which arrives in metres to two decimals even when the request says `measure: 'mi'`. Six pairs shared a distance, almost always two listings at one address, and four pairs were out of A to Z order. "JE James Barnsley" showed before "J E James Cycles Barnsley" on the page. One search on one day shows only that the order is not by name.

---

## 7. Request-page shell (layout, sticky UI, copy)

Added during BS-3801 recon on the same commit. This is still codebase reality.

The finder template is a sidebar plus a map column, then one CMS container underneath. The sidebar, when the route name is not `store-finder-details`, shows breadcrumbs, the i18n heading “Find a Store”, `StoreFinderForm`, and the list (`StoreFinder.vue:6-35`). The right column shows the map/grid toggle and, in map view, `StoreFinderMap`, `StoreFinderCF`, and `StoreFinderBTRF` (`StoreFinder.vue:40-81`). Below that split, only in the finder state, is `<br-component component="find-a-store-page-container" />` (`StoreFinder.vue:85`). There is no Vue section for hire, subscription, or FAQ under that page. “Brompton Bike Hire Dock” is a store-type dropdown value (`composables/useStoreFinder/assets/index.ts:235-238`). FAQ is the CMS block `vuestorefront:FAQ` mapped in `RenderContent.vue:53`. Subscription copy lives on the product and cart flows, not in `pages/StoreFinder/`.

Map view stacks until 1024px, then the list and the map share one row. `.store-finder` is `display: flex; flex-direction: column` (`pages/StoreFinder/StoreFinder.scss:11-13`). `@include for-desktop` switches that to `flex-direction: row`, sets the height to `calc(var(--layout-height) - var(--usp-banner-height, 0px))`, and sets `min-height: 40rem` (`StoreFinder.scss:15-18`). The mixin default is `$breakpoint`, and `$breakpoint` is `$desktop-min: 1024px` (`node_modules/@storefront-ui/shared/styles/helpers/_breakpoints.scss:4` and `:9-18`, package `@storefront-ui/shared@0.13.5` at `yarn.lock:3034`). `$tablet-min` is `768px` in that same file (`:2`). `StoreFinder.scss` never uses it, so 768px does not place the list beside the map. Inside `for-desktop` the sidebar is `width: 25rem; flex: 0 0 25rem` (`StoreFinder.scss:27-29`). A later query, `@media (min-width: $desktop-l-min)`, only widens that column to `30rem` (`StoreFinder.scss:35-38`). `$desktop-l-min` is `1200px` (`_breakpoints.scss:5`). The map pane is `height: 35rem` while stacked and `height: 100%` from 1024px (`StoreFinder.scss:188-196`). The shop list in that sidebar has class `desktop-only` (`StoreFinder.vue:33`). `layouts/default.vue:244` imports `assets/styles/_main.scss`, whose first line imports `@storefront-ui/vue/styles`, and that bundle emits `html { @include generate-breakpoint-classes(); }` (`node_modules/@storefront-ui/shared/styles/global/_breakpoints-classes.scss:2-4`). `.desktop-only` is `display: none !important` below 1024px (`_breakpoints.scss:27-30`). On a map view narrower than 1024px the visitor sees the search form, then the map underneath, and the shop list is hidden. Grid view hides the map and lays cards in two columns from 1024px and three columns from `$desktop-xl-min` (`1440px`, `_breakpoints.scss:6`) (`StoreFinder.scss:154-167`). No rule on this page pins only the first result beside the map.

`StoreFinderBTRF` is not a bottom tray. On small screens the open form is `position: fixed` from the header to the bottom of the viewport. On desktop it is `position: absolute` in the left portion of the map column (`StoreFinderBTRF.scss:3-29`). It renders only when `isBookTestRideFormOpen` is true and the selected store has `emailAddress` (`StoreFinderBTRF.vue:3` and `:178`). `ProductStickyBar` is mounted only from `pages/Product/Product.vue:5-34`. `StickyBanner` is a CMS block, `position: fixed; top: var(--header-height)` (`StickyBanner.scss:1-11`), and appears only when a Bloomreach container on the current page includes it.

`layouts/default.vue` wraps every page: `Header` (search is inside the header and hidden when `eCommDisabled` is true, `Header.vue:22-35`), Bloomreach `body-top-container`, `<Nuxt />`, then shared footer containers (`layouts/default.vue:3-17`). A new page component gets that chrome. It does not get `StoreFinderBTRF`, `ProductStickyBar`, or `find-a-store-page-container` unless the new page mounts them. The layout loads the Bloomreach page model for the current path (`layouts/default.vue:101-106` and `:128-133`). A container name that exists on the `/find-a-store` document is not automatically present on another path.

`<br-page>` and `<br-component>` are global components from `Vue.use(BrSdk)` in `plugins/bloomreach-vue-sdk.js` (`@bloomreach/vue-sdk`), loaded by `nuxt.config.js:76`. The layout mapping only names `menu`, `footer`, `meta`, `style-guide`, and unknown container items (`TYPE_CONTAINER_ITEM_UNDEFINED` → `BRXComponent`) (`layouts/default.vue:197-203`). A page that is not the catch-all mounts its own container by writing `<br-component>` in that page’s template, inside the layout’s `<br-page>`. `pages/Product/Product.vue:406` uses `product-page-container-1`. `pages/Category/Category.vue:4` uses `category-page-container`. Registering `/find-a-store/test-ride` as its own route (done at `nuxt.config.js:251-255`) stops `pages/_.vue` from rendering on that path, so `dynamic-page-container` on that path’s Bloomreach document is not shown unless `pages/TestRide/TestRide.vue` mounts a container itself. The layout still requests the page model for the current path.

No page file contains `<router-view>`. The details URL works only because the parent and the child both render `StoreFinder.vue`, and that component switches on `route.name === 'store-finder-details'` (`StoreFinder.vue:139-141`). A new child added beside `/find-a-store/stores/:id` would not mount its own component. Pointing `/find-a-store/test-ride` at `StoreFinder.vue` shows the existing finder, including the map-column overlays, whenever the route name is not `store-finder-details`. The test-ride page is therefore a sibling `routes.push` entry with its own component, registered before `sortRoutes` (`nuxt.config.js:258`), inside the same `NUXT_ENV_STORE_FINDER_ENABLED` check so it disappears with the finder (`nuxt.config.js:251-255`).

`VueStorefrontConfigBR` (`types/bloomreach/VueStorefrontConfigBR.ts:148-159`) has no find-a-store section, but it now has an optional `testRideFormConfig` (`:126-146` and `:158`) that the loader copies with sanitised rich text (`useBloomreachVsfConfig/index.ts:68-82`) for the test ride request page. The loader reads document `vue-storefront/config` (`useBloomreachVsfConfig/index.ts:36-49`). Images can be stored on other sections of that document: bike registration `backgroundImage` is parsed to a `cdn_url` (`BikeRegistration.vue:4-8` and `:260-263`), and the header merchandising card uses `ImageBR` via `getImageUrlFromBR` (`ThumbnailNavigationDropdown.vue:118`, `HeaderMerchandising.vue:8-14`). A CMS page hero is a different document: `PageHero.vue` takes `image_desktop` / `image_mobile` as `ImageBR` and reads `cdnImage` (`PageHero.vue:41-50` and `:181-182`). Finder headings use `$t`, not this config document.

`StoreFinderMap` always uses the element id `store-finder-map` and, unless the route name is `store-finder-details`, a marker popup calls `router.push('/find-a-store/stores/' + locationId)` (`StoreFinderMap.vue:52-60` and `:117-120`). `useStoreFinder` keeps `sf_results` in a shared `ssrRef`. A second page that calls that composable shares the finder list. Passing props into `StoreFinderMap` does not.
