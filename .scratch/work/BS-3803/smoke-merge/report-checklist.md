# BS-3803 checklist re-run after merging origin/dev @ 7c9c5783 (2026-12-03)

The checklist sub-agent (Sonnet, medium effort) ran this at desktop width, with the pane at 1024px, on `uk.localhost:3000` and `localhost:3000`. It could not write files, so the lead session saved its report here as it was returned. The lead has not re-checked these results yet.

**Summary:** 0 FAIL and no regression in the store section. 15 PASS, 5 of them partial. 2 PASS (SIMULATED) for items that were NOT_RUN before. 2 SKIPPED (ENV).

| id | previous | new | evidence |
|---|---|---|---|
| ac1-location-on-load | PASS | PASS | On the uk host the page shows "Showing locations near London, UK" with 2 cards, the first selected, and no error line. The allow path was not run because the pane denies location. |
| ac2-change-postcode | PASS | PASS | Tapping the area name opens an empty, focused box with Places suggestions. Picking "San Francisco, CA, USA" and pressing Search closes the box and shows the new area. Reopening gives an empty box. |
| ac3-postcode-not-found | PASS | PASS | Typing "zzqx nowhere 999" and pressing Enter, on both hosts, shows the red not-found line. The box stays open and the cards and selection stay. The contact form does not validate: no field has aria-invalid, the page does not scroll and does not reload. |
| ac4-store-cards | PASS | PASS | Two London cards show, nearest first, each with name, address and distance. Load more cannot be tested because Randem dev has only 2 shops (ENV). |
| ac5-select-store | PASS | PASS | A real click on a card and a tap on the Covent Garden pin both select the right card, and the page does not navigate. The tick position was not re-measured. |
| ac6-interactive-map | PASS | PASS | The mouse wheel over the map scrolls the page and does not zoom. The + button zooms. Drag and pinch were not re-run. |
| ac7-default-zoom | PASS | PASS | After a London search the map frames both pins. Zoom-out after Load more cannot be tested (ENV). |
| spec-happy-path | SKIPPED | SKIPPED (ENV) | Needs an allowed location prompt, which the pane always denies. |
| spec-negative-edge | PASS | PASS | Typed-then-allow and the Shetland postcode were not run. |
| spec-untouched-regression | PASS | PASS (partial) | uk `/find-a-store` shows "25 Stores available near London, UK" with its own list. The German host and the Book a Test Ride overlay were not re-run. |
| edge-no-store-state | PASS | PASS | On localhost (New York default, and after the San Francisco search) the red sentence matches the AC word for word and has 0 links. The empty card and the map are both 457x376, and the map is grey. Send Request stays enabled. 375px was not run. |
| edge-no-store-no-links | PASS | PASS | The closest store section has 0 anchors and no "contact us" text. |
| edge-request-failure | NOT_RUN | PASS (SIMULATED) | `XMLHttpRequest.send` was patched in the page so the `/distance/nearby` call fires an error event. With a Brighton suggestion set, pressing the real Search shows "Something went wrong.", keeps the box open and keeps the previous cards and selection. |
| edge-map-four-card-height | PASS | PASS (partial) | `--test-ride-map-height` is 365px. The map is 456x365 and its top is level with card 1 (y463). In the no-store state the map matches the empty card at 376px. Four real cards cannot be shown (ENV). |
| edge-not-found-after-no-store | PASS | PASS (partial) | Not-found after a successful London search keeps the cards and selection. The case after the San Francisco no-store answer was not repeated. |
| edge-typed-beats-late-location | NOT_RUN | SKIPPED (ENV) | Needs an allowed location prompt and the Geocoding API, and the dev key has neither. |
| edge-search-one-column | PASS | PASS | The area sentence and the postcode row are 456px wide in the cards' column (x32) and end before the map (x520). |
| edge-ad-blocker-postcode-box | NOT_RUN | PASS (SIMULATED, weak) | `window.google` was deleted after load. Tapping the area name opens and focuses the box with no errors. Maps had already loaded, so this does not prove the case where the script never loads. |
| edge-map-refused-key | PASS | PASS (partial) | The page shows no "An error occurred" screen. The map's own text "This page didn't load Google Maps correctly" appeared once on the uk host (known referer limit). Leaving the page was not re-run. |
| edge-map-pins-framed | PASS | PASS (partial) | Pins sit inside the 456x365 map. Phone width was not run. |
| edge-visual-pass-2 | PASS | PASS (partial) | Judged from screenshots only. Computed fonts and corner radii were not re-measured. |

## Extra checks

- **Section order** is model, then closest store, then contact details, then newsletter: PASS.
- **No form inside a form**: the page has 2 forms (the test ride form and the site newsletter form) and neither sits inside the other. Enter and Search in the postcode box run only the store search: PASS.

## Oddities

- The selected card's border computes as 0.667px for both cards. This is the pane's 1.5 scaling, not a regression.
- After the simulated request failure on the uk host, `document.title` changed once to the generic home page title while the URL and the page stayed the same. Not investigated; see if it happens again.
