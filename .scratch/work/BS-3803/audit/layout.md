# BS-3803 layout audit: build vs prototype v1.8 (read-only)

Prototype file: online-booking-1.8.html (line numbers below are in that fetched file). Build: brompton-vsf, branch feature/BS-3803-test-ride-store-selection, uncommitted. Base origin/dev d685695f. Screenshots 04 (desktop) and 08 (phone) viewed.

## Prototype structure (reference)
- Section `#bkloc` (L2528-2531) holds, in order: h2, `p.bk-near#bknear` ("Showing locations near [button]"), `div.bk-pc#bkpc hidden` (input #bkpcin + Search), `p.bk-pcerr#bkpcerr hidden`.
- Then a SIBLING `div.bk-locwrap` (L2532-2533), outside the section: DOM order `.bk-mapcell` first, `.bk-cardcell` second.
- Postcode box is hidden until the area name is tapped (L3248 `editpc`: hides bknear and bkpcerr, shows bkpc, clears the input, focuses it). A good search hides bkpc and shows bknear again (pcGo, L2713).
- Phone: locwrap is a plain block, so map ABOVE cards. `.bk-map{width:100%;aspect-ratio:1/1}` (L414); `.bk-cards{padding:10px 14px 2px}` (L424) gives a 10px gap below the map.
- Desktop (>=1024px, L1360-1405 plus override L1199): `.bk>.bk-sec>*{max-width:var(--c1)}` (L1366) so the area line, postcode box and error span ONLY the left (cards) column. `.bk-locwrap{display:grid;grid-template-columns:var(--c1) var(--c2);gap:var(--cgap);align-items:stretch;margin-top:4px}` (L1401), columns made equal by L1199 (`--c2:var(--c1)`), `--cgap = 2*gap` (28px*2). `.bk-cardcell{order:-1}` (L1402). `.bk-mapcell{position:relative;align-self:start;height:var(--maph,300px)}` (L1404), `--maph` measured by JS setMapHeight (L2508-2514) = top of card 1 to bottom of card 4.
- Load more: `.bk-more{display:block;margin:4px auto 0;...underline}` (L598), centred. After Load more, desktop only: `.bk-cards.scroll{height:var(--cardsh);overflow-y:auto;...}` (L1135-1136) keeps the 4-card height and scrolls (JS L2655-2657, L3255).
- No stores (v1.8): `.bk-locwrap.nostores .bk-map{filter:grayscale(1);opacity:.4;pointer-events:none}` (L1327), zoom controls hidden (L1328), `@media (max-width:1023px){.bk-locwrap.nostores .bk-mapcell{display:none}}` (L1329), `.bk-empty{...min-height:120px;border:1px dashed #BDBDBD;...}` (L1334), desktop `.bk-empty{min-height:var(--maph,200px)}` (L1338). Error text goes under the search, left aligned (L1330).

## Build structure
- pages/TestRide/TestRide.vue L23-106: section `#test-ride-closest-store` (class `test-ride__band`, full 1400px band) holds h2, area sentence (L25-41), `<form v-if="placeBoxOpen">` (L42-54), geolocation and error messages (L55-83), then `.test-ride__store-row` (L84-95) containing `#test-ride-map` first then `#test-ride-store-cards` (DOM order matches the prototype). TestRideStoreMap (L96) renders no DOM, it binds to `#test-ride-map`.
- Row rules inherited from BS-3901 (TestRide.scss on origin/dev): desktop `display:flex; gap:var(--brom-spacer-lg)` with children `flex:1 1 0` (equal columns), `__store-cards{order:-1}`; phone `__map{margin:0 -gutter; aspect-ratio:1/1}`. BS-3801 shell: `__band` max-width 1400px plus gutters on desktop. These match the prototype's equal columns and order.

## Findings

### F1 HIGH, CONFIRMED: desktop postcode box and messages span the full width, above the map
- Prototype: L1366 `.bk>.bk-sec>*{max-width:var(--c1)}`; the controls live in the left column width only, the map starts on the row below at the cards' top edge.
- Build: TestRide.vue L42-83 sit directly in the full-width band; `.test-ride__place{display:flex}` (new block in TestRide.scss) has no max width, so the input stretches across the whole 1400px (screenshot 04: input and Search button run over the map's column; the map starts below).
- This is the developer's complaint ("postcode search sits on top of the map").
- Fix: wrap the area sentence, form and the message paragraphs in a `.test-ride__store-controls` div and add `@include for-desktop { max-width: calc(50% - var(--brom-spacer-lg) / 2); }` (the width of one store-row column). Phone stays full width.

### F2 MED, CONFIRMED: postcode box open state differs (sentence stays, box never closes, field prefilled)
- Prototype: `editpc` hides the sentence (L3248) and shows an empty focused box; a good search hides the box and shows the sentence again (L2713); the error line is hidden on open.
- Build: TestRide.vue L36 only sets `placeBoxOpen = true`; nothing sets it back to false. The sentence stays visible (v-if on areaLabel only); screenshot 04 shows sentence AND box together, input prefilled "London, UK". The box is correctly hidden until tapped (matches the prototype).
- Fix: sentence `v-if="areaLabel && !placeBoxOpen"`; in `submitPlace` set `placeBoxOpen = false` when the search succeeds (keep open on locationNotFound); optionally clear `placeText` on open. Prefill is low severity.

### F3 MED, CONFIRMED: desktop map height is a fixed 300px, not the four-card height
- Prototype: `.bk-mapcell{height:var(--maph,300px)}` L1404; `--maph` measured from card 1 top to card 4 bottom (L2508-2514). 300px is only the fallback.
- Build: components/brompton/molecules/TestRideStoreMap/TestRideStoreMap.scss L2-6 `#test-ride-map{@include for-desktop{height:300px}}`. Map bottom and the fourth card bottom will not line up.
- Fix: measure the first and fourth `#test-ride-store-card-*` rects after render (and on resize), set a CSS variable on the row, use `height: var(--test-ride-map-height, 300px)` and `align-self:flex-start` on desktop.

### F4 MED, CONFIRMED: no fixed-height scrolling list after Load more
- Prototype: L1135-1136 (desktop) `.bk-cards.scroll{height:var(--cardsh);overflow-y:auto}`, `--cardsh` stored on first Load more (L3255, L2655-2657).
- Build: TestRideStoreList.vue `showMore` only raises visibleCount; TestRideStoreList.scss has no overflow or height rule (grep for overflow, cardsH, maph in the build components returns nothing). The list grows past the map.
- Fix: on first Load more at >=1024px store the list `offsetHeight`, bind it as height with `overflow-y:auto` inside `@include for-desktop`; reset when stores change; scroll the first new card into view (L3257).

### F5 LOW, CONFIRMED: Load more is left-aligned
- Prototype L598 `.bk-more{display:block;margin:4px auto 0}` (centred). Build TestRideStoreList.scss `&__load-more{align-self:flex-start}`.
- Fix: `align-self:center`.

### F6 LOW, CONFIRMED: phone map touches the first card
- Prototype: `.bk-cards{padding:10px 14px 2px}` (L424) leaves 10px between map and first card; desktop zeroes it (L1403).
- Build: row is a block on phone with no gap; screenshot 08 shows the selected card flush against the map bottom.
- Fix: TestRide.scss `@include for-mobile { &__store-cards { padding-top: var(--brom-spacer-xs); } }`.

### F7 LOW, CONFIRMED: no-store desktop state differs slightly
- Prototype: grey map is also `pointer-events:none` with zoom controls hidden (L1327-1328); empty box `min-height:var(--maph,200px)` (L1338), so it matches the map height.
- Build: TestRide.scss `&__store-row--empty #test-ride-map` sets only grayscale and opacity; TestRideStoreList.scss `&__empty` uses `min-height:300px` on desktop. Phone behaviour matches (map display:none below 1024px, prototype L1329).
- Fix: add `pointer-events:none` and hide the Google map controls; tie the empty min-height to the same measured height as F3.

### Verified as matching (no action)
- DOM order inside the row: map first, cards second; `order:-1` puts cards left on desktop (BS-3901 row rules).
- Phone order: map above cards; full-bleed square map.
- Desktop columns equal width with a large gap (prototype L1199 equal columns; gap token not pixel-identical).
- Postcode box hidden until the area name is tapped.
- Phone no-store: no map, message in the card area. Error text sits under the search as plain left-aligned text.

## Not checked
- Live rendering at 1022px/1024px was not run; findings come from source and the 8 screenshots.
- Pixel gap parity (prototype 56px vs `--brom-spacer-lg`) not measured.
