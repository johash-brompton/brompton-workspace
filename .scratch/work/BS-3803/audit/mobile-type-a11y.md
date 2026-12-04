# BS-3803 mobile audit: typography, colour, icon, accessibility

Date 2026-12-03. URL http://localhost:3000/find-a-store/test-ride, section "Select your closest store" (`#test-ride-closest-store`).
Widths 320x640, 375x812, 414x896, 768x1024 (touch, DPR 2; focus zooms DPR 3). States: no-store (New York default) and with-shops (2 London shops via the `distance/nearby` lat/lng rewrite). Method: headless Playwright + Edge, `getComputedStyle` reads, own WCAG contrast maths, Tab-key `:focus-visible` checks, a WCAG 1.4.12 text-spacing override test at 320, zoomed screenshots. Product repo untouched. Scripts and PNGs: `C:/Users/JOHASH~1.PER/AppData/Local/Temp/claude/21220ee531de47c9/49230a83-79f0-48ef-8acb-7e71d608d804/scratchpad/mobile-audit-type/` (`result.json` holds all raw values).
Earlier-audit items re-checked and now fixed: area link Bilo-Medium (no faux bold), 14px small tier, empty-state background and heading colour, Search button face and radius, placeholder colour, error red.

## Findings

### MT1 (MEDIUM, CONFIRMED) Postcode input has no accessible name
- Measured: `input.labels.length` 0, no `aria-label`, no `aria-labelledby`; only `placeholder="Postcode"`. A screen reader says "edit text" once the placeholder is gone, and voice-control users have no name to say.
- Cause: `pages/TestRide/TestRide.vue:50-57` (input) has no label; the form at :46 has no `aria-label` either.
- Smallest fix: add `:aria-label="$t('Postcode')"` to the input (string already exists, no new translation). Optionally `autocomplete="postal-code"`, but Google Places binds to this input and sets it `off` today, so leave it.
- Screenshot: `postcode-320.png`.

### MT2 (MEDIUM, CONFIRMED) Postcode input border is 1.36:1 against white
- Measured: border `rgb(221,221,221)` on white = 1.36:1 (WCAG 1.4.11 asks 3:1 for the edge of a control that has no other cue). The adjacent black Search button is fine, the input edge is not. Focus draws a 1px solid #060606 outline (`f-input.png`), which is crisp but thin beside the 2px card ring.
- Cause: `pages/TestRide/TestRide.scss:141` `border: 1px solid var(--c-grey-3)`. Pass 2 M3 raised this and it is still open; the placeholder half of M3 is fixed (5.92:1).
- Smallest fix: `border-color: var(--c-grey-5)` (about 3.7:1 per the earlier audit; verify the token value) and optionally `outline-width: 2px` on `:focus`.
- Screenshot: `postcode-320.png`, `f-input.png`.

### MT3 (MEDIUM, SUSPECTED) A new search result is not announced to screen readers
- Measured: no `aria-live`/`role=status` anywhere in the section. Only the error `<p role="alert">` (TestRide.vue:64-66) is live. When a postcode search succeeds, the area sentence, the cards or the empty card change silently; a no-store result replaces the card list with a plain `<div>` (TestRideStoreList.vue:3-18) that nothing announces. Not tested with a real screen reader (SUSPECTED). Also `role=alert` present at first render (New York no-store sentence) is often not announced on load.
- Smallest fix: wrap the area sentence in `aria-live="polite"` (a `<p>` that already updates), or add `role="status"` to `.test-ride-store-list__empty`. No visual change.

### MT4 (LOW, CONFIRMED) Area link target is 115x20 and its focus ring hugs the underline
- Measured: `.test-ride__area-button` 115x20 CSS px at every width (padding 0, `TestRide.scss:118-127`), under the 24px AA target size (WCAG 2.5.8). It sits inside a sentence, which is the inline exemption, so LOW. Focus ring is the browser `auto` 1px rgb(16,16,16) with offset 0px: it touches the underline and glyphs (`f-area.png`).
- Smallest fix: `&:focus-visible { outline-offset: 2px; }` on `__area-button`; for the target, `padding: 2px 0` (grows the line box 4px, ask the layout auditor).

### MT5 (LOW, CONFIRMED) Empty-state text wraps tight with a one-word last line
- Measured: `__empty-body` 14px, line-height `normal`, two lines = 30px (about 15px per line, 1.07) at 320 and 375, and it breaks as "...to see stores you / can visit." (`empty-375.png`). The heading is 16px `normal`. Address and distance lines are also `normal` (15px for 14px text). Card name wraps to 2 lines at 320 (32px) fine.
- Cause: `TestRideStoreList.scss:75-79` (address/distance), `:130-139` (empty heading/body). Pass 2 L3 noted the same. No text-spacing failure: with 1.5 line-height, 0.12em letter and 0.16em word spacing injected at 320 nothing clipped or scrolled (`spacing-320.png`).
- Smallest fix: `line-height: 1.4` on `__address, __distance, __empty-body`; `text-wrap: balance` on `__empty-body` (ignored harmlessly by old browsers).

### MT6 (INFO, CONFIRMED) Empty card edge is faint, defined by a dashed line
- Measured: dashed border `rgb(166,166,166)` 2.43:1 against white, card fill #F8F7F7 only 1.07:1 against white. The card is a static message, not a control, so 1.4.11 does not apply. The dashes (`TestRideStoreList.scss:109`) match the prototype. No action; listed so nobody flags it as a failure.

### MT7 (INFO, CONFIRMED) Distance text format comes from the API
- Cards read ".3 km" and "76.56 km" (`shops-375-selected-zoom.png`): no leading zero, mixed decimals. `distanceText` is a string from Randem (`composables/useRandem/types/index.ts:85`); the component prints it as is. Not a styling issue; a product decision if anyone wants "0.3 km".

### MT8 (INFO, SUSPECTED) Focus versus selection on the selected card
- Selected card: black border + inset 1px ring + 24px tick, and the focus ring is `auto` offset -2px in near-black (`TestRideStoreList.scss:36-39`, measured outline `auto 1px rgb(16,16,16) off -2px`). On an unselected card the focus ring reads as a 2px black border (`f-card2.png`) and the blue tick is the only selected cue, which is good. On the selected card, focus and selection are the same colour; I did not capture a distinct focused-selected image. Low risk because the tick and `aria-pressed` carry selection.

## Checked and fine
- Heading: Bilo-Regular 22px / 33px weight 400 #000 at all four widths. Area sentence 14px Bilo-Regular, link Bilo-Medium weight 400 (real face, no faux bold), underlined, black on white 21:1.
- No-store sentence: 14px / 19.6px, rgb(161,2,2) on white 8.32:1; wraps to 4 lines at 320 (78px), 3 at 375/414, 2 at 768; no clipping. `role=alert` present.
- Empty card: heading Bilo-Medium 16px #060606 on #F8F7F7 18.95:1; body 14px #424242 9.4:1. Empty icon `/icons/map-marker.svg` 17x24 natural = rendered size (no scaling), `alt=""` + `aria-hidden`, centre offset 0.00 px from the card centre at all four widths (left edge lands on .5 px at DPR 2, which is exactly a device pixel; crisp in `empty-375.png`).
- Store cards: name Bilo-Medium 16px #060606, address/distance 14px #646464 on #F8F7F7 5.53:1 (white 5.92:1); selected card unchanged contrast. Tick badge 24px #002FA7 vs card 10:1, white tick on blue legible and centred (`shops-375-selected-zoom.png`).
- Cards are real `<button aria-pressed>` with name + address + distance as the accessible name; heights 88px (104px at 320 when the name wraps), above 44px.
- Postcode form: input 16px (no iOS zoom), text #060606, placeholder #646464 5.92:1. Search button genuine Bilo-Medium 400 uppercase (font loaded, `document.fonts` status loaded; it matches the page Submit), 2px radius, 107x51, #F8F7F7 on #060606 18.95:1. Error line 14px red, under the field.
- Focus is visible on area link, cards, input and Search (`:focus-visible` true, no `outline:none` in the section).
- WCAG 1.4.12 text-spacing override: no overflow, no horizontal scroll at 320.
- No horizontal scroll at any width; no differences in type values between 320, 375, 414 and 768 (the same 22/14/16 scale at every phone width).

## Out of lens
- Tabbing through the page at 375 passed through the Google map's own controls (zoom, Keyboard shortcuts, Terms: about 10 stops) between the area link and the first card, and a later Tab opened the site header search overlay (`focus-9.png`). Layout/interaction auditors may want it.
- The area label stays "New York, NY, USA" in my shops runs because only the shop request was rewritten, not the label; expected.
