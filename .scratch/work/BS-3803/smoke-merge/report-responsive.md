# BS-3803 merge smoke: responsive layout (2026-12-03)

The responsive sub-agent (Sonnet, medium effort) ran this on `http://localhost:3000/find-a-store/test-ride` in the browser pane, which runs at device pixel ratio 1.5. It tested 375x812, 1022x900, 768x1024 and 1024x800 and reloaded after each resize. It could not write files, so the lead session saved its report here as it was returned.

New York has no participating shop, so each width first showed the no-store state. The London `placeSuggestion` workaround followed by a real Search click then gave the state with stores. Typing, Enter, Search and Send Request used real input. `javascript_tool` was used only to measure.

**Summary:** 41 checks, 39 PASS, 1 FAIL (the site header at 1024px, not this branch), 1 SKIPPED (ENV).

## FAIL

- **P1 at 1024px.** The page is 1100px wide against a 1009px viewport, so it scrolls sideways. The cause is the site header: `.header__icons` ends at x=1100. `/find-a-store` is also 1100px wide, so the problem predates this branch. The interactions run saw the same overflow, caused by a broken flag image and the basket icon.

## SKIPPED (ENV)

- **P6b at 375px.** The terms pop-up opens and closes, but its body is blank. Its text comes from Bloomreach, which has none on dev.

## Per check

| check | 375 | 1022 | 768 | 1024 |
|---|---|---|---|---|
| P1 no sideways scroll | PASS | PASS | PASS | FAIL (site header) |
| P2 layout | PASS | PASS | PASS | PASS |
| P3 postcode box | PASS | PASS | PASS | PASS |
| P4 contact form | PASS | PASS | PASS | PASS |
| P5 map gestures | PASS | PASS | PASS | PASS |
| P6 terms pop-up | PASS (body ENV) | n/a | n/a | n/a |
| P7 spacing | PASS | PASS | PASS | PASS |
| P8 accessible name | PASS | PASS | PASS | PASS |

- **P2 layout.**
  - At 375px the no-store state shows no map. With stores, the map is a full-width square 16px above the cards.
  - At 768px and 1022px the no-store state shows no map. With stores, the map is a 600px square above the cards.
  - At 1024px the cards are on the left (x32, 456 wide) and the map on the right (x520, 456 wide). In the no-store state the map is greyed out.
- **P3 postcode box.** The input and Search sit on one row and the input text is 16px. Both Enter and Search ran the search; typed text gave not-found, the known Geocoding limit. No field had aria-invalid afterwards.
- **P4 contact form.** It is one column at 375px, 768px and 1022px. At 1024px the name, email and phone fields sit in two columns, and message, terms and marketing run full width (720px). An empty Send Request flagged first name, last name, email, phone and terms at every width, then scrolled to first name and focused it.
- **P5 map gestures.** This was judged from the code (`TestRideStoreMap.vue:20,173`) and the map's computed `touch-action`, because the pane cannot send a one-finger touch drag. Below 1024px it is `pan-x pan-y` (`auto` at 375px with touch emulation), which is cooperative. At 1024px it is `none`, which is greedy.
- **P6 terms pop-up at 375px.** It opens as a full-screen sheet (375x812, no sideways overflow, page scroll locked) and closes with the X. The X is the standard SfModal button at 14x14px, which is a small touch target. This is an observation, not a defect of this change.
- **P7 spacing.** Nothing overlaps and no gap is doubled. The message-to-cards and map-to-cards gaps are 16px each.
- **P8 accessible name.** The input reads as `textbox "Postcode"` inside `role="search"`.

## Notes

- From 768px to 1022px the page keeps the phone layout, because the desktop breakpoint is 1024px. That is why the map is a wide 600px square there.
- Not run: `uk.localhost` (the map errors there), Load more stores (only two shops), geolocation.
