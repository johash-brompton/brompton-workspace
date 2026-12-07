# BS-1461 — Grill Log

> **Ticket**: [BS-1461](https://brompton.atlassian.net/browse/BS-1461) (Find a Store translations, QA defect `473444`) | **Epic**: BS-1443
> **Started**: 2026-12-04, by developer `/sync-ticket` | **Verified Codebase**: `brompton-vsf` `origin/dev` @ `bb8aa8d9` (re-read 2026-12-07)
> **Source**: David Tidy's `Store Finder Translations.xlsx` (comment `476307`, 1 December 2026), compared cell by cell in `sync-2026-12-04-delta.md`.

## Open decisions

None.

## Pending (no developer present)

None.

## Settled decisions

- **G1 (Store Type wording, workbook rows 2 to 8)**: The workbook's main column is the answer to old PO question 1, written to the eight existing English `name` keys (`composables/useStoreFinder/assets/index.ts:224-252`). David's floated alternatives are not used: "Brompton Junction" alone, the shorter Japanese "Brompton Electric 取扱店", and Spanish "Tienda oficial" or "Punto de venta". Decided by developer in grill, 2026-12-04 ("Accept main column").
- **G2 (Brompton Bike Hire Dock, Workshop and servicing, Test rides)**: The workbook has no row for them. They stay English and fall back. Old question 3 is dropped, and Product is told through `decisions-fyi.md` V2. Decided by developer in grill, 2026-12-04 ("Stay English, no ask").
- **G3 (Workbook rows 9 to 14)**: All six phrases go into this defect fix in all six languages, not just the nine cells raised on 1 December 2026: `As soon as possible`, `Apply`, `All Bike Types`, `Product availability:`, `available near`, and the `Test Ride` row. The `Test Ride` row has no target, because no `Test Ride` key or `$t('Test Ride')` call exists at `bb8aa8d9`. Store Type row 3 covers "Test Rides". Decided by developer in grill, 2026-12-04 ("Yes, all in this fix").
- **G4 (`Apply` on the date-time picker, `StoreFinderDateTimePicker.vue:116`)**: David's literal "Apply" wording wins over the "Confirm" reading the live text and the 1 December comment used. The button sets the chosen slot on the form and does not submit. Decided by developer in grill, 2026-12-07 ("David's 'Apply'").
- **G5 (Result line, `pages/StoreFinder/StoreFinder.vue:30` and `:55`)**: The `available near` lookup takes the address as a `{location}` placeholder, and every one of the nine language files places it. The English files read `available near {location}`, so the English shops look the same as before. The bold `Store count` stays a separate element, as Sindujan Krishnamoorthy asked on 7 July 2026. This is the only layout in which David's Japanese sentence `{location} 周辺の店舗` reads correctly (workbook note H13, "Note Japanese - {location} is first"). Decided by developer, 2026-12-07 ("go with the placeholder approach"), after the blast radius and QA impact were explained.
- **G6 (Review blocker B2, `{ location }` argument in `StoreFinder.vue:30` and `:55`)**: A new colocated page spec, `pages/StoreFinder/StoreFinder.spec.ts`, mounts `StoreFinder.vue` with the composables stubbed, `selectedLocation.formatted_address = 'Berlin, Deutschland'`, one result and an interpolating `$t` mock. It asserts that `.store-finder__sidebar-stats span` and `.store-finder__grid-view-stats span` each contain the address, and each assertion fails when its own line's `{ location: … }` argument is removed. The QA smoke is not the only guard, and the handover's "survivor by the developer's choice" line is withdrawn. Decided by developer in sparring, 2026-12-07 ("Yes, add the test"; `.scratch/work/_discussions/2026-12-07-bs-1461-review-findings/notes.md` Q1).
- **G7 (Review blocker B1, `tests/unit/lang/availableNearPlaceholder.spec.ts`)**: The file stays where commit `61c051dd` put it. `tests/unit/composables`, `helpers`, `plugins` and `stores` each mirror a root folder of the same name, and root `lang/` exists, so `tests/unit/lang/` follows that layout. Only the spec's `Follows` cell changes. This replaces an earlier answer in the same discussion that moved the check into the page spec. Decided by developer in sparring, 2026-12-07 ("Keep tests/unit/lang"; notes.md Q2 reopened), confirmed in `/technical-analysis` the same day.

## Routed to Product

None.
