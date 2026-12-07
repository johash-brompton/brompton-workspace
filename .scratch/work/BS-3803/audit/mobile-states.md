# BS-3803 mobile states and transitions audit

Date 2026-12-03. URL http://localhost:3000/find-a-store/test-ride. Widths 375x812 and 320x640, touch, deviceScaleFactor 2, headless Edge via Playwright (scripts `run.mjs`, `pin.mjs`). Screenshots in `C:/Users/JOHASH~1.PER/AppData/Local/Temp/claude/21220ee531de47c9/49230a83-79f0-48ef-8acb-7e71d608d804/scratchpad/mobile-audit-states/` (prefix `375-`, `320-`).

Method: New York load = no-store. London = `**/distance/nearby**` rewritten to 51.5117 / -0.1240. A typed search was driven by stubbing `google.maps.Geocoder.prototype.geocode` in the page (the dev key has no Geocoding API): "London" and "New York" succeed, anything else is not-found. Route toggled London/NY between searches. Swipes sent with CDP `Input.dispatchTouchEvent`, 10 moves of 15px. Product repo untouched. No page errors logged.

## Findings

### MS1 - MEDIUM - CONFIRMED - one-finger drag on the map traps vertical page scroll
- Did: with the 2-shop London view, scrolled so the map sat mid-screen, swiped 150px upward starting on the map centre, on its left edge and near its bottom edge. Control: same swipe starting below the map.
- Saw: scrollY stayed 424 (375 wide) and 476 (320 wide) on all three map swipes (map panned instead). The control swipe scrolled the page (424 to 597, 476 to 611). The phone map is full-bleed (negative gutter margins) and a square, so it is 375px of 812 (46%) and 320px of 640 (50%) of the viewport with no side lane to put a finger on. A visitor scrolling down the form with a thumb stops dead whenever the thumb lands on the map, and must swipe off it to carry on.
- Cause: `components/brompton/molecules/TestRideStoreMap/TestRideStoreMap.vue` `gestureHandling: 'greedy'` in the Map options and in `render()` for the with-shops state; square map in `pages/TestRide/TestRide.scss:189-194`.
- Smallest fix: use `gestureHandling: 'cooperative'` below 1024px (page scrolls on one finger, map pans on two) and keep `'greedy'` from 1024px. Mouse wheel stays off either way. If one-finger drag is kept, accept the trap knowingly. Shot: `375-6c-after-map-swipe.png`.

### MS2 - LOW - CONFIRMED - a successful search from the no-store state buries the cards
- Did: no-store at 375, open the postcode box, search London.
- Saw: the box closes (-51px), the red sentence goes (-60px) and the 375px square map appears above the cards. The cards end up about 390px below the search line, partly or wholly below the fold (`375-4-shops-after-nostore.png`: only the map and the top of card 1 show; at 320x640 no card shows). Selected index 0 is pre-selected but off-screen. No scroll follows. The map itself appears at once at full size, framed on both pins, no flash or wrong size (frame 0 at 200ms: map 0px; every later frame 375px with 2 cards).
- Cause: `pages/TestRide/TestRide.vue` `submitPlace` closes the box and does nothing else; map order above cards (`TestRide.scss:70-78`).
- Smallest fix: none required by the spec. If wanted, after a search that returns shops call `scrollIntoView({ block: 'nearest' })` on the first card (reuse `selectAndReveal`'s line). Otherwise accept.

### MS3 - LOW - SUSPECTED - pin tap on a lower card may scroll the page off the map
- `selectAndReveal` (`TestRide.vue`, `scrollIntoView({ block: 'nearest' })`) scrolls the tapped pin's card into view. With 4 shops the map (375px) plus card 4 cannot share an 812px screen, so tapping the map pin for card 3 or 4 would scroll the page down to the card and take the pin out of view. Could not drive: Randem dev has 2 shops, and with 2 shops the card was already visible (no scroll on pin tap: scrollY 314 before and after, `afterTouchCG` selection moved correctly). Fix if confirmed: skip the reveal when the select came from a pin (`@select` from the map passes no reveal flag), or only reveal on desktop.

### MS4 - LOW - SUSPECTED - on-screen keyboard may cover the not-found line at 320x640
- Tapping the area link opens the box and focuses the input (`document.activeElement` is `test-ride-place`, confirmed at both widths; the input is 16px so no zoom). No page jump from the open itself (scrollY unchanged apart from my own centring). Headless has no keyboard. Geometry: at 320x640 the box sits about 310-360px from the top and its error line about 370-420px, which a roughly 260px keyboard (viewport left about 380px) would clip. Fix if seen on a device: `scroll-margin-bottom` on `.test-ride__store-message`, or nothing.

### MS5 - INFO - sticky header sits over the top of the map
- A pin framed near the map's top (padding 56px) is under the sticky header when the map's top edge is at the header line. A tap there hit the header's search (first run: Covent Garden pin at y=97 opened the search overlay). Normal scrolling clears it, and pin taps worked once the map sat clear (`pin.mjs`).

## Checked and fine
- Initial NY load: no map (display none), dashed card, red sentence, area link, no horizontal scroll at either width (`375-1-ny-nostore.png`).
- Box open: input focused with Postcode placeholder, Search button, error text tight under it (`375-2-box-open.png`).
- Not-found after no-store: card and hidden map stay, one message line only (`375-3`).
- Not-found with shops: shops, map and selection stay, box stays open (`375-9`).
- No-store to shops and back to no-store and shops again: map reappears at 375px (320px at 320 wide), framed on both pins, pins drawn, zoom buttons present. No hscroll.
- Card tap: card 2 gets `aria-pressed=true` and the check/outline style, card 1 clears; page did not move (card already visible). Selected pin scales up and greys (`375-5-card-selected.png`).
- Pin tap (touch and mouse): selects the matching card; marker is 33x51px.
- Swipe starting off the map scrolls normally.

## Could not drive
- Load more (Randem dev has 2 shops), a 3-or-4-shop map, real Places autocomplete suggestion, real geocoding, device geolocation allow/deny, on-screen keyboard, iOS Safari touch behaviour (Edge emulation only).

## Out of lens
- The no-store sentence shows in red error colour on first load although the visitor did nothing wrong (colour was decided in D5b; just noting how it reads on a phone).
