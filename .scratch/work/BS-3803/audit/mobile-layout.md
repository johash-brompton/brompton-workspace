# BS-3803 mobile layout audit (layout, spacing, sizing, overflow)

Date 2026-12-03. Page http://localhost:3000/find-a-store/test-ride, section "Select your closest store". Read-only; no product file touched.
Widths 320x640, 360x780, 375x812, 414x896 (DPR 2, mobile), 768x1024 (DPR 1), 1023 and 1022 (DPR 1.5). Method: headless Playwright + Edge, two states per width (NO-STORE = default New York; WITH-SHOPS = nearby request rewritten to London, 2 shops), each also with the postcode box opened and "ZZ99 9ZZ" submitted (error line). Load more not exercised (only 2 shops). Screenshots and `res.json` (all measurements), `audit.mjs`, `long.mjs` are in `...scratchpad/mobile-audit-layout/` (`ny-<w>-closed|open-error.png`, `uk-<w>-...png`, `long-320.png`).

## Findings (by severity)

### ML1 MEDIUM, CONFIRMED: the area link is the only way to open the postcode box and is 19.6px tall
- Measured at every phone width: the `New York, NY, USA` button is 115 x 19.6px (UK state the same). A thumb target should be about 44px; the button has `padding: 0` and is a one-line inline link.
- Cause: `pages/TestRide/TestRide.scss:118-128` (`&__area-button`, `padding: 0`, `font: inherit`).
- Smallest fix: keep the look, grow the hit area: `&__area-button { padding: 0.75rem 0; margin: -0.75rem 0; }` (about 44px tall; negative margin keeps the sentence spacing). Screenshot: `ny-320-closed.png`, `uk-320-closed.png`.

### ML2 LOW, CONFIRMED (stress test): a long unbroken word in a shop name or address overflows the card at 320px
- With the name set to a 38-letter word and the address to a 50-letter hyphenated word, the text runs past the card's right border at 320px and the page widens (`scrollWidth` 337 > 320, horizontal scroll). At 375px it still fits. Normal multi-word names wrap cleanly (a 69-character name wrapped to 3 lines at 320px without touching the tick, see ML3).
- Cause: `TestRideStoreList.scss:77-81` (`__name`) and `:83-87` (`__address`, `__distance`) have no `overflow-wrap`; the card is a flex column of spans, so the minimum width follows the longest word. Real shop names have spaces, so this is a safety net rather than a seen defect.
- Smallest fix: `&__name, &__address { overflow-wrap: anywhere; }`. Screenshot: `long-320.png`.

### ML3 INFO, CONFIRMED: tick badge and shop name do not collide at 320px
- Badge x 271-295 (9px from the card edge, 8px from the top); name text stops at x=255 because of `padding-right: 2rem`, so 16px clear. A 3-line name at 320px, a 2-line name and 1-line names all stayed clear in `uk-320-closed.png` and `long-320.png`. Do not shrink `TestRideStoreList.scss:77-79` (`__name` padding-right).

### ML4 LOW, CONFIRMED: at 768px the "phone" map is a 600x600 square and pushes the first card below the first screen
- 768x1024: section is 600px wide (`max-width: 600px` centred, `TestRide.scss:5-9`), map is 600x600 at y 443-1043, first card starts at y 1060, so no card is visible without scrolling on a 1024px-tall tablet. At 1022/1023 identical (map 600x600 with 211px side margins; the map is full-bleed to the 600px column, not to the viewport edge). The rule is `aspect-ratio: 1 / 1` at `TestRide.scss:189-194`; prototype v1.8 is a square on the phone frame only.
- Smallest fix if wanted: for widths 600-1023 add `aspect-ratio: 4 / 3` on `&__map`. Screenshot: `uk-768-closed.png`, `uk-1023-closed.png`.

### ML5 INFO: no-store empty card sits 16px under the 4-line sentence at 320px and is 136px tall (min 120px)
- At 320px the sentence wraps to 4 lines (78.4px), the card is 136px (body wraps to 2 lines), at 414px 121px (1 line). Icon is centred (icon centre x=160.0 in a card whose centre is x=160). Padding 16px all round, no overflow. Fine, noted only because the card height changes with width as designed (`TestRideStoreList.scss:102-110`, `min-height: 7.5rem`).

## Checked and fine
- Horizontal overflow: `scrollWidth == innerWidth` at 320, 360, 375, 414, 768, 1022, 1023 in both states and with the postcode box open. The wide `DIV`s reported at right = 480/540/563/621/984/1112 are Google Maps tiles clipped inside `#test-ride-map`. The known header icons overflow does not occur on phone widths.
- Side gutter: section padding 16px each side at every width; area line, postcode row, error line, cards all start at x=16 (x=100 at 768, inside the 600px column) and end 16px short of the right edge.
- Full-bleed map: x=0 and width = viewport at 320-414 (320x320, 360x360, 375x375, 414x414), perfectly square.
- Map-to-card gap: 16px at every phone width (map bottom 815.6, cards 831.6 at 320). Area sentence to map 16px.
- Cards: 16px padding, 8px between cards, 288-382px wide, 88px tall (104px when the name takes two lines, 150px with a 3-line name and 3-line address); distance line sits 4px under the address.
- Postcode row at 320px: input 173.2 x 51.2, Search 106.8 x 51.2, 8px gap, row ends at x=304 (right gutter intact). Search is 51.2px tall, so it passes the 44px target.
- Error line: 8px under the row, left aligned, wraps to 2 lines at 320 only, 16px above the empty card or map.
- Tap targets measured: cards 88-150px tall and full card width; Search 107 x 51; input 51 tall; area link 115 x 19.6 (ML1); Load more not rendered (only 2 shops; by CSS `padding: 8px 0` plus a 14-16px line it should be about 32-35px tall, SUSPECTED short of 44px).
- No-store state: map `display: none` on all phone widths including 768, 1022, 1023 (the same phone layout at 1022 and 1023, no gap).
- Opening the postcode box swaps the sentence for the box; the section shrinks 16px (299 vs 315 at 320 NO-STORE); no overlap or jump of the cards.

## Out of lens (one line each)
- The header shows a broken image next to the logo at 320px (`uk-320-closed.png`, top right): header, pre-existing, not this ticket.
- In the WITH-SHOPS run the sentence still says "Showing locations near New York" while shops are in London: an artefact of rewriting the request, not a defect.
