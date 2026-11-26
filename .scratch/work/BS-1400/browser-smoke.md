# `BS-1400`: In-depth browser smoke of the state-row fix (2026-11-23)

> **Verified codebase:** `brompton-vsf-bs1400` worktree on `feature/BS-1400-state-row`, HEAD `d2a7a8fb` = `origin/dev` `d2a7a8fb` (fetched 2026-11-23), with the uncommitted fix in `StoreFinderDetails.vue:147-149` and its spec. Nothing was committed, pushed or edited in any product repository.
>
> **Plan and pass rule:** `.scratch/work/_discussions/2026-11-23-bs-1400-in-depth-browser-smoke/notes.md` (Q1-Q8).

## Verdict

**PASS on 10 of 11 channels. Global could not load locally (see below).** Across the 10 channels that load, the sweep opened all 53 shops, and each one's rendered rows equal the rows the D1-D4 rule gives from its Randem record, in the server HTML and after hydration. Randem Retail is the dealer platform that supplies Find a Store's shops, and its V3 Dev dashboard is where QA reads the same records. Picked shops covered every shape the rule cares about, and all 21 of them show the same five values in the dashboard as in the page's record. Every oddity found is a data value that the rule renders as written, and each one is listed under "Expected data oddities" in `pr-and-qa-handover.md`.

> [!warning] Global: could not load (fail loud)
> `http://global.localhost:3000/` and `/find-a-store` both return HTTP 500 during server render ("AxiosError: Request failed with status code 404"). The Global channel needs `GLOBAL_CHANNEL_ID` and `GLOBAL_BR_CHANNEL` (`storefronts.config.ts:186-193`), and neither the worktree `.env` nor the main `brompton-vsf/.env` defines any `GLOBAL_*` value. Deploys read them from GitHub repository variables (`.github/workflows/deploy-vue-storefront-cloud.yml:229,232`), which this run cannot read. Global uses the `GB` locale (`storefronts.config.ts:188`), so it takes the same code branch as UK, which passed. To close the gap, open a Global shop on deployed dev after the merge, or add the two values to the worktree `.env` and re-run.

## How the run worked

- **Server:** `.claude/launch.json` `vsf-bs1400-channels`, now mapping all 11 channel hosts (`*.localhost:3000`, with `global.localhost:3000` for Global). The worktree `.env` points Randem at `dev-api.randemretail.online`.
- **Sweep (rule parts 2-4), at 1440px:** on each channel's `/find-a-store`, the script read every shop the page loaded (`sf_findNearestStoresResponse`, the 300-mile search around the channel's default location, before the default type filter). For each shop it fetched the server HTML of `/find-a-store/stores/<id>` and read the address rows. It then opened the same URL in a 1440px iframe, waited for hydration, and read the rows again along with the record the page had loaded (`details-ssr-ref.selectedStore`, which server render fills from Randem `GET /location/{id}`). Expected rows were computed from that record using the written rule, not by calling `addressRows`. In every shop, the record the page loaded equals the record from the nearby search.
- **Dashboard (rule part 1):** this used the Claude in Chrome extension, in its own tab in the developer's Edge, which was already signed in. The values came from BigCommerce store `wdpwt5ktxk` ("Brompton Bicycle Limited EU Sandbox 2", the `BIGCOMMERCE_STORE_ID` in the worktree `.env`) > Apps > "Randem Retail V3 - Dev". For each shop the run searched Locations, opened the location view and read the fields. It never edited, saved or exported anything, left each view through the Locations menu, and closed the tab at the end.
- **Console (part 4):** during the run the only console errors were from the local image optimiser (`sharp-win32-x64.node` missing in the worktree, so `/_ipx/...` returns 500), 404s for `getCartFrequencyMetafield` and a few marker icons, and the Google Maps load failure on localhost. None of them came from Vue or hydration. Searching the console for `Vue warn`, `hydrat` and `mismatch` found nothing. **Limit:** the tab console buffer dropped older messages during the iframe sweeps, so the console clause was checked on the buffered messages and on the full page loads of the regression and 375px passes, not on every sweep page. On every page, the server/hydration equality was checked on the DOM itself.

> [!note] Two things to know about the dashboard
> 1. **Wrong store first.** The app on the Sandbox store (`wmpait84a1`, the one in the earlier screenshot) shows a different Randem tenant. There, Covent Garden is `c74b720f-…` with street `Covent Garden`, state `Greater London` and store type Pop up. The local server's data lives on `wdpwt5ktxk`, so QA should open the app from "Brompton Bicycle Limited EU Sandbox 2".
> 2. **No separate street field.** The location view shows `Address` as `<street>, <city>, <country>`; for example `01 - EU non FR` reads `Greenford UB6 0FZ, , Greenford, United Kingdom` for street `Greenford UB6 0FZ, `. The street below is that Address with the trailing `, <city>, <country>` removed. City, State, Country and Zip Code are separate fields and were read directly.

## Sweep counts

| Channel | Locale | Shops loaded | Shown by default filter | Sweep pass | Picked |
| :--- | :--- | ---: | ---: | ---: | ---: |
| US | `en-US` | 2 | 0 | 2/2 | 2 |
| SG | `en-SG` | 1 | 0 | 1/1 | 1 |
| UK | `en-GB` | 29 | 25 | 29/29 | 4 |
| FR | `fr-FR` | 4 | 1 | 4/4 | 4 |
| DE | `de-DE` | 1 | 0 | 1/1 | 1 |
| ES | `es-ES` | 10 | 0 | 10/10 | 3 |
| IT | `it-IT` | 1 | 0 | 1/1 | 1 |
| BE | `en-BE` | 1 | 0 | 1/1 | 1 |
| NL | `nl-NL` | 1 | 0 | 1/1 | 1 |
| Global | `en-GB` | could not load | — | — | 0 |
| JP | `ja-JP` | 3 | 2 | 3/3 | 3 |
| **Total** | | **53** | | **53/53** | **21** |

Shape coverage in the picked shops: state different from city (UK, US, SG, FR, ES, IT, NL), state equal to city (UK Mortimer Street, DE Hamburg, ES DemoStore, BE Bruxelles), empty state (ES Kliqxe Ramzan 1; no other channel has one in dev), comma inside a field (UK, US, SG, FR, ES, IT, BE, NL, JP). The anchors Covent Garden, Mortimer Street, Hamburg and Toy Factory Tokyo all exist and were picked.

In the tables below, **API** is the record the page loaded (Randem `GET /location/{id}`), **Dash** is the V3 Dev dashboard, and the five values are listed in the order street | city | zipCode | state | country. Rows are separated by ` / `.

## US

| Shop ID | URL | API | Dash | Rendered rows | Verdict | Data note |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `10ce10ef-9d85-47dc-b467-81872751be48` (02 - Ecom Stock) | `http://us.localhost:3000/find-a-store/stores/10ce10ef-9d85-47dc-b467-81872751be48` | `675, Lowell Street` \| Lexington \| 02420 \| Massachusetts \| United States | same | `675,` / `Lowell Street,` / `Lexington,` / `02420,` / `Massachusetts,` / `United States` | PASS | Stock location, not a shop |
| `e890ee70-b73f-4fe7-b584-9d11dcec23d5` (Danny's Cycles NY, LLC) | `http://us.localhost:3000/find-a-store/stores/e890ee70-b73f-4fe7-b584-9d11dcec23d5` | `101, Secor Lane` \| Pelham Manor \| 10803 \| New York \| United States | same | `101,` / `Secor Lane,` / `Pelham Manor,` / `10803,` / `New York,` / `United States` | PASS | — |

No state-equals-city or empty-state shape exists in US dev data. Neither shop passes the default type filter, so the results list shows none.

## SG

| Shop ID | URL | API | Dash | Rendered rows | Verdict | Data note |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `78be016c-f839-4754-ad18-34a33a38c609` (DSV - OK1) | `http://sg.localhost:3000/find-a-store/stores/78be016c-f839-4754-ad18-34a33a38c609` | `107, North Bridge Road` \| Singapore \| 179105 \| N/A \| Singapore | same | `107,` / `North Bridge Road,` / `Singapore,` / `179105,` / `N/A,` / `Singapore` | PASS | State holds the text `N/A`, so an `N/A,` row shows. This is a warehouse record |

## UK

All 29 shops pass the sweep. The states `Fulham`, `Putney`, `East Twickenham`, `Kent`, `Middlesex`, `Sussex` and `Warwickshire` are districts or counties, and each one shows as the state row exactly as stored.

| Shop ID | URL | API | Dash | Rendered rows | Verdict | Data note |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `0ebaf12b-f777-4d0d-8075-bbd2d7ec7a31` (Brompton Junction Covent Garden) | `http://uk.localhost:3000/find-a-store/stores/0ebaf12b-f777-4d0d-8075-bbd2d7ec7a31` | `69, Long Acre` \| London \| WC2E 9JS \| England \| United Kingdom | same | `69,` / `Long Acre,` / `London,` / `WC2E 9JS,` / `England,` / `United Kingdom` | PASS | Dev differs from live (`Greater London`, street `69 Long Acre, Covent Garden`) |
| `14bf3144-8590-4fcd-b2a1-ab6be37ca7d7` ([TEST] Brompton Junction Store 1, Mortimer Street) | `http://uk.localhost:3000/find-a-store/stores/14bf3144-8590-4fcd-b2a1-ab6be37ca7d7` | `62 Mortimer street, Fitzrovia` \| London \| W1W 7RR \| London \| United Kingdom | same | `62 Mortimer street,` / `Fitzrovia,` / `London,` / `W1W 7RR,` / `United Kingdom` | PASS | State equals city, so it is left out (D4) |
| `d0c56df3-5ac7-4e01-9c08-38f9bf328af0` ([TEST] Brompton Gold Retailer 1) | `http://uk.localhost:3000/find-a-store/stores/d0c56df3-5ac7-4e01-9c08-38f9bf328af0` | `59 Lombard Road, London` \| London \| SW11 3RX \| London \| United Kingdom | same | `59 Lombard Road,` / `London,` / `London,` / `SW11 3RX,` / `United Kingdom` | PASS | Street already holds the city, so `London` shows twice. The state is still dropped by D4 |
| `1fa34ee7-3a87-4895-8c77-4952b61bd86f` (01 - EU non FR) | `http://uk.localhost:3000/find-a-store/stores/1fa34ee7-3a87-4895-8c77-4952b61bd86f` | `Greenford UB6 0FZ, ` \| Greenford \| UB6 0FZ \| England \| United Kingdom | same | `Greenford UB6 0FZ,` / `Greenford,` / `UB6 0FZ,` / `England,` / `United Kingdom` | PASS | Street holds city and postcode with a trailing comma, so the postcode shows twice. Stock location |

No UK dev shop has an empty state.

## FR

| Shop ID | URL | API | Dash | Rendered rows | Verdict | Data note |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `ca07a11c-50c2-46e5-8d8a-09132661ef44` (EN SELLE MARCEL Paris Tour Eiffel) | `http://fr.localhost:3000/find-a-store/stores/ca07a11c-50c2-46e5-8d8a-09132661ef44` | `65, Avenue de Suffren` \| Paris \| 75007 \| Île-de-France \| France | same | `65,` / `Avenue de Suffren,` / `Paris,` / `75007,` / `Île-de-France,` / `France` | PASS | — |
| `7953b20f-3744-4c1e-90eb-8bf17fa5cb8e` (Nicolas's French shop) | `http://fr.localhost:3000/find-a-store/stores/7953b20f-3744-4c1e-90eb-8bf17fa5cb8e` | `6, Rue Ernest Fabrègue` \| Lyon \| 69009 \| Auvergne-Rhône-Alpes \| France | same | `6,` / `Rue Ernest Fabrègue,` / `Lyon,` / `69009,` / `Auvergne-Rhône-Alpes,` / `France` | PASS | — |
| `a11b9873-97df-4827-b437-61640baa5c96` (01 - EU French stock) | `http://fr.localhost:3000/find-a-store/stores/a11b9873-97df-4827-b437-61640baa5c96` | `UB6, ` \| London \| UB6 \| England \| France | same | `UB6,` / `London,` / `UB6,` / `England,` / `France` | PASS | A UK address with country France, and the postcode in the street shows twice. Warehouse record |
| `f2ea1302-956d-4c0d-8d4b-bcdcca87e6a9` (France Junction Paris) | `http://fr.localhost:3000/find-a-store/stores/f2ea1302-956d-4c0d-8d4b-bcdcca87e6a9` | `Rue Jacques de Boissieu, Rue Jacques de Boissieu` \| Lyon \| 69006 \| Auvergne-Rhône-Alpes \| France | same | `Rue Jacques de Boissieu,` / `Rue Jacques de Boissieu,` / `Lyon,` / `69006,` / `Auvergne-Rhône-Alpes,` / `France` | PASS | The street is stored twice. The name says Paris but the city is Lyon |

## DE

| Shop ID | URL | API | Dash | Rendered rows | Verdict | Data note |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `3261b75e-7c49-47e9-a8ca-b82cc61db80c` (Tadenberg Bikes, Hamburg) | `http://de.localhost:3000/find-a-store/stores/3261b75e-7c49-47e9-a8ca-b82cc61db80c` | `55, Mörkenstraße` \| Hamburg \| 22767 \| Hamburg \| Germany | same | `55,` / `Mörkenstraße,` / `Hamburg,` / `22767,` / `Germany` | PASS | State equals city, so it is left out (D4) |

## ES

All 10 shops pass the sweep. Five of them (`5c519584`, `8d6473a3`, `9a4ed913`, `b511681c`, `d6abcbab`) have an empty state and render four rows, with no blank row and no `, ,`. Three of them (`58c8251c`, `89d7585e`, `044dd9c5`) hold state `Madrid` with city `Madrid`, and the state is left out.

| Shop ID | URL | API | Dash | Rendered rows | Verdict | Data note |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `3222113f-0923-4c86-98de-e7d7163a5a69` (Almacenes Calmera S.L.) | `http://es.localhost:3000/find-a-store/stores/3222113f-0923-4c86-98de-e7d7163a5a69` | `89, Calle de Atocha` \| Madrid \| 28012 \| Comunidad de Madrid \| Spain | same | `89,` / `Calle de Atocha,` / `Madrid,` / `28012,` / `Comunidad de Madrid,` / `Spain` | PASS | — |
| `58c8251c-03f7-427e-a732-495a001fcba2` (DemoStore) | `http://es.localhost:3000/find-a-store/stores/58c8251c-03f7-427e-a732-495a001fcba2` | `coolstreet` \| Madrid \| 28009 \| Madrid \| Spain | same | `coolstreet,` / `Madrid,` / `28009,` / `Spain` | PASS | Test record. State equals city |
| `5c519584-ac9c-43a1-8581-7b08403c6c25` (Kliqxe Ramzan 1) | `http://es.localhost:3000/find-a-store/stores/5c519584-ac9c-43a1-8581-7b08403c6c25` | `windy street` \| Madrid \| 28012 \| *(empty)* \| Spain | same (State blank) | `windy street,` / `Madrid,` / `28012,` / `Spain` | PASS | Test record. Empty state |

## IT

| Shop ID | URL | API | Dash | Rendered rows | Verdict | Data note |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `ef99e58b-a412-4cb5-92e9-b5cca6a0d93f` (Collalti Bici) | `http://it.localhost:3000/find-a-store/stores/ef99e58b-a412-4cb5-92e9-b5cca6a0d93f` | `82, Via del Pellegrino` \| Roma \| 00186 \| Lazio \| Italy | same | `82,` / `Via del Pellegrino,` / `Roma,` / `00186,` / `Lazio,` / `Italy` | PASS | — |

## BE

| Shop ID | URL | API | Dash | Rendered rows | Verdict | Data note |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `dded24ea-6dc5-44f9-b40a-6c1b04ad9188` (Velofixer Beurs) | `http://be.localhost:3000/find-a-store/stores/dded24ea-6dc5-44f9-b40a-6c1b04ad9188` | `157, Boulevard Anspach` \| Bruxelles \| 1000 \| Bruxelles \| Belgium | same | `157,` / `Boulevard Anspach,` / `Bruxelles,` / `1000,` / `Belgium` | PASS | State equals city, so it is left out (D4) |

## NL

| Shop ID | URL | API | Dash | Rendered rows | Verdict | Data note |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `a5c486e0-22d2-4ba8-a351-309761fc1171` (Trompton) | `http://nl.localhost:3000/find-a-store/stores/a5c486e0-22d2-4ba8-a351-309761fc1171` | `139, Overtoom` \| Amsterdam \| 1054 HG \| Noord-Holland \| Netherlands | same | `139,` / `Overtoom,` / `Amsterdam,` / `1054 HG,` / `Noord-Holland,` / `Netherlands` | PASS | — |

## Global

Could not load. See the warning at the top. No shops were checked and no dashboard values were read.

## JP

The Japan branch is unchanged by this fix. It does not split or trim, so a trailing `, ` stored in the Randem street shows as stored.

| Shop ID | URL | API | Dash | Rendered rows | Verdict | Data note |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `5b03c0e5-5a01-4a8e-a22a-1afaf56338e8` (Toy Factory Tokyo) | `http://jp.localhost:3000/find-a-store/stores/5b03c0e5-5a01-4a8e-a22a-1afaf56338e8` | `3-chōme-4-1 Tsuruma, ` \| Machida \| 194-8589 \| Tōkyō \| Japan | same | `194-8589` / `Tōkyō, Machida` / `3-chōme-4-1 Tsuruma, ` / `Japan` | PASS | Trailing `, ` in the street |
| `77853d69-9743-48da-8ac9-e729b34b2a22` (Fun Ride Cyclo Yamaguchi) | `http://jp.localhost:3000/find-a-store/stores/77853d69-9743-48da-8ac9-e729b34b2a22` | `Japan, ` \| Sendai \| 980-0804 \| Miyagi \| Japan | same | `980-0804` / `Miyagi, Sendai` / `Japan, ` / `Japan` | PASS | The street holds `Japan, `, so Japan shows twice. The name says Yamaguchi but the city is Sendai |
| `6beb64cd-2b30-44ad-986a-1a52adc7f6ce` (1 - JP Ecom stock) | `http://jp.localhost:3000/find-a-store/stores/6beb64cd-2b30-44ad-986a-1a52adc7f6ce` | `Kagurominami, ` \| Inzai \| 270-1369 \| Chiba \| Japan | same | `270-1369` / `Chiba, Inzai` / `Kagurominami, ` / `Japan` | PASS | Stock location. Trailing `, ` in the street |

## No-regression checks

- **Jest (full suite, worktree):** 183/183 suites and 1544/1544 tests pass in 96 s. Jest also printed "A worker process has failed to exit gracefully", a teardown warning that did not fail the run.
- **ESLint** on `StoreFinderDetails.vue` and `StoreFinderDetails.spec.ts` with `--max-warnings 0`: 0 errors, 0 warnings.
- **Shop page controls at 1440px.** Book a Test Ride and Contact Store were opened only, never submitted. After the clicks the page loaded only `icon-cross.js` and `icon-check.js` and sent no other request.
  - **UK, Covent Garden:** phone `tel:+442078365700`, Get Directions `https://www.google.com/maps/dir/?api=1&destination=51.51419,-0.12247505`, Book a Test Ride (opens `store-finder-test-ride-form`), Contact Store (opens `store-finder-contact-form`), bike lines `A Line | C Line | P Line`, electric lines, and services `Test rides` all render.
  - **DE, Hamburg:** phone `tel:+494023969442`, Get Directions and Contact Store (opens the contact form) render. There is no Book a Test Ride and no product or service lists, because this dev record has no Randem attributes (`attributes` is empty), so those `v-if` blocks stay hidden. DE has no other shop to compare with.
  - **JP, Toy Factory Tokyo:** phone `tel:+81428505548`, Get Directions, Book a Test Ride (opens the form), Contact Store (opens the form), and services `Test rides` all render.
  - **Website link:** none of these three shops has a website attribute in dev, so the website row was not exercised.
- **Page-load POSTs not triggered by the run:** each page load sends the app's own `POST localhost:8181/bigcommerce/getCart`, `/subscription/getCartFrequencyMetafield` (404) and `/bigcommerce/inventoryCheck` to the local middleware. These are cart and stock reads the storefront makes on every page, not form submissions.
- **Result cards (`getStoreAddress`, unchanged).** UK: all 25 cards equal `street, city` (for example `69, Long Acre, London`), with no state. JP: both cards equal `street, city` (`3-chōme-4-1 Tsuruma, , Machida`, where the `, ,` comes from the stored trailing comma). DE: the default filter shows no cards.
- **Map pin popup: SKIPPED.** Google Maps does not load on localhost ("This page didn't load Google Maps correctly"). `StoreFinderMap.vue:109` still calls the unchanged `getStoreAddress`.
- **375px, one shop per loadable channel** (UK Covent Garden, US Danny's, SG DSV, FR EN SELLE MARCEL, DE Hamburg, ES Almacenes Calmera, IT Collalti, BE Velofixer, NL Trompton, JP Toy Factory Tokyo): in every case the rows stack (each row sits below the one before), `document.scrollWidth` is 375, and nothing inside `.store-details` extends past the viewport. On UK there are six 16px rows in 14px text.

## Dev confirmation

Run 2026-11-25 on deployed dev. "Deploy to VSF Cloud" run 45554171134 on `dev` succeeded at 05:31 UTC for `91b8ceff` (PR #1829, which includes #1828). Read-only: pages opened and one map pin clicked, no form submitted. Server HTML was read with `fetch()` and compared with the hydrated page.

| Shop | Dev URL | Seen (server HTML equals hydrated page) | Result |
|---|---|---|---|
| UK Covent Garden | `https://uk-dev.brompton.com/find-a-store/stores/0ebaf12b-f777-4d0d-8075-bbd2d7ec7a31` | `69,` / `Long Acre,` / `London,` / `WC2E 9JS,` / `England,` / `United Kingdom` | PASS |
| UK Mortimer Street (state London, city London) | `https://uk-dev.brompton.com/find-a-store/stores/14bf3144-8590-4fcd-b2a1-ab6be37ca7d7` | `62 Mortimer street,` / `Fitzrovia,` / `London,` / `W1W 7RR,` / `United Kingdom`, London once | PASS |
| DE Hamburg | `https://de-dev.brompton.com/find-a-store/stores/3261b75e-7c49-47e9-a8ca-b82cc61db80c` | `55,` / `Mörkenstraße,` / `Hamburg,` / `22767,` / `Germany` | PASS |
| JP Toy Factory Tokyo | `https://jp-dev.brompton.com/find-a-store/stores/5b03c0e5-5a01-4a8e-a22a-1afaf56338e8` | `194-8589` / `Tōkyō, Machida` / `3-chōme-4-1 Tsuruma,` / `Japan` | PASS |
| ES Kliqxe Ramzan 1 (empty state) | `https://es-dev.brompton.com/find-a-store/stores/5c519584-ac9c-43a1-8581-7b08403c6c25` | `windy street,` / `Madrid,` / `28012,` / `Spain`, no blank row | PASS |
| Global Covent Garden | `https://global-dev.brompton.com/find-a-store/stores/0ebaf12b-f777-4d0d-8075-bbd2d7ec7a31` | Server HTML shows the same six rows as UK, state `England` included. This closes the Global gap from the local run. | PASS |

- **Regression, `uk-dev` `/find-a-store`:** the 25 result cards still read `street, city` (`69, Long Acre, London`). Google Maps loads on dev. Clicking one pin opened a popup reading `[TEST] Brompton Service Only 3` / `Unit 4 Ivybridge Centre, Twickenham Road, Isleworth`, street and city on one line. PASS, which closes the map popup SKIPPED from the local run.
- **Covent Garden controls:** phone, product lines, `Test rides`, Book a Test Ride, Contact Store and Get Directions all render. The forms were not opened on dev, and no GTM events were re-checked here.
- **375px, UK Covent Garden:** `scrollWidth` 375, the address block ends at 359px, and the six rows stack with the pin beside them. PASS.
- **Not related to this change:** on `uk-dev` at a 1024px viewport the page reports `scrollWidth` 1100, so a horizontal scrollbar shows. The wide elements are outside `.store-details` (the same on `/find-a-store`, which this ticket does not touch), so it is not recorded as a BS-1400 defect.
- **Not done:** US, SG, FR, IT, BE and NL on dev, and the Website row (no picked shop has a website attribute on dev apart from Mortimer Street's link, which renders).
