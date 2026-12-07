# BS-3803 mobile visual pass: combined findings (2026-12-03)

Three read-only Sonnet audits ran on `http://localhost:3000/find-a-store/test-ride` in headless Microsoft Edge (Playwright from `brompton-vsf/node_modules`), at 320 to 1023px, after the D15 change (four-card map height and the empty-card icon). Detail is in `mobile-layout.md` (ML), `mobile-type-a11y.md` (MT) and `mobile-states.md` (MS). The lead re-read the code behind MT1, MS1 and ML1 on the working tree of `feature/BS-3803-test-ride-store-selection`.

## Recommended batch (small, local to this story)

| ID | Severity | Problem | Fix |
| --- | --- | --- | --- |
| MS1 | MEDIUM | On a phone the square full-bleed map takes about half the screen, and a vertical swipe that starts on it pans the map instead of scrolling the page (`gestureHandling: 'greedy'`, `TestRideStoreMap.vue:112,166`). This reverses the earlier "one-finger drag on" decision, so the developer must choose. | `'cooperative'` below 1024px (two fingers move the map, one finger scrolls the page), `'greedy'` from 1024px. |
| MT1 | MEDIUM | The postcode input has no accessible name, only a placeholder (`TestRide.vue:49-57`). | `:aria-label="$t('Postcode')"` (key already exists). |
| ML1 / MT4 | MEDIUM | The area link, the only way to open the postcode box, is a 115x20px tap target, and its focus ring touches the underline (`TestRide.scss:118-128`). | Vertical padding with a matching negative margin, and `outline-offset: 2px`. |
| MT2 | MEDIUM | The postcode input border `--c-grey-3` is 1.36:1 against white (`TestRide.scss:141`); WCAG 1.4.11 asks 3:1 for a field boundary. | `--c-grey-5`, after checking that the contact form inputs it copies are changed the same way or left as a known difference. |
| ML2 | LOW | A long unbroken word in a shop name or address overflows the card at 320px (`TestRideStoreList.scss:77-87`). | `overflow-wrap: anywhere` on name and address. |
| MT5 | LOW | 14px card lines use `line-height: normal`, and the empty-card body leaves a widow. | `line-height: 1.4` and `text-wrap: balance` on the empty body. |

## Note only (not recommended for this story)

- MT3 (SUSPECTED): no live region announces a successful search or the switch to the empty card. Only the error has `role="alert"`. A `role="status"` on the empty card is cheap; needs a screen-reader check.
- MS2: after a search from the no-store state on a phone, the cards land below the square map, off screen at 320x640. Scrolling to the first card would be new behaviour.
- MS3 (SUSPECTED): a pin tap with four shops may scroll the page away from the map. Not drivable with two Randem dev shops.
- ML4: from 768 to 1023px the map is a 600px square, so the first card is below the fold on a tablet.
- MS4, MS5, MT6-MT8, ML3, ML5: info only. The site header overlaps pins near the map's top edge, and the header shows a broken image at 320px. Both belong to the header, not this story.

## Checked and fine

No horizontal scroll from 320 to 1023px in any state. Side gutters are 16px. The map is square and full-bleed, with 16px to the first card. The postcode row fits at 320px. The type scale is the same at all widths and there is no faux bold. Text contrast passes (red 8.32:1, address 5.53:1). The map-marker icon is crisp and centred. States move between no-store and shops with the map resized and pins reframed.

## Could not drive

Load more and a three- or four-shop map (Randem dev has two London shops), real Places and Geocoding (dev key), device location, a real on-screen keyboard, iOS Safari, a real screen reader.
