# BS-3803 styles audit (read-only)

Prototype v1.8 fetched from bitmassive.github.io (3390 lines). "P:n" = line n of that HTML. Build files, relative to brompton-vsf (uncommitted):
- `L:n` = components/brompton/molecules/TestRideStoreList/TestRideStoreList.scss
- `M:n` = components/brompton/molecules/TestRideStoreMap/TestRideStoreMap.scss
- `T:n` = pages/TestRide/TestRide.scss (markup: pages/TestRide/TestRide.vue)

Scale note: P:1213 says the v1.8 type scale is in design px, "shown about 1.7x". So prototype 9px is about 15px, 10.5px about 18px, 13px about 22px, and a 28px input about 48px. Screenshots are 1280px-wide captures shrunk to 800px (x0.625), which is why text looks small. The build's real sizes (16px body, 14px small) are close to the prototype, so "text sizes small on desktop" is mostly screenshot scale, not a bug.

## Findings (ordered by severity)

### F1 HIGH, CONFIRMED: desktop postcode row and messages span both columns
- Prototype: P:1368 `.bk>.bk-sec>*{max-width:var(--c1)}` at 1024px and up. The area line, postcode row, error line and message are limited to one column, the width of the card column. P:1401 `.bk-locwrap` grid is `var(--c1) var(--c2)` and P:1199 sets `--c2:var(--c1)`, so two equal columns.
- Build: `T:214-227` `.test-ride__place` is a plain flex row, and `.test-ride__area` / `.test-ride__store-message` (`T:198-201`) have no max-width, so they fill the whole band (up to 1400px). Screenshots 02, 04, 06 show the input running under the map as well. This is the "input looks very wide" report.
- Fix: at `for-desktop`, give `&__area, &__place, &__store-message` `max-width: calc((100% - var(--brom-spacer-lg)) / 2)`. `--brom-spacer-lg` is the same 2rem gap `T:169` puts between the columns.

### F2 HIGH, CONFIRMED: `height: 300px` on the map is dead code, the map is really 400px
- Build: `M:103-107` sets `#test-ride-map{height:300px}` on desktop, but the existing base rule `T:250-253` `.test-ride__map{min-height:calc(var(--brom-spacer-5xl) + var(--brom-spacer-5xl))}` is 200px + 200px = 400px, and `min-height` beats `height`. Screenshots 04/06: map is 254px x 1.6, about 406px.
- Prototype: P:1404 `.bk-mapcell{height:var(--maph,300px)}`, set by JS (P:2512) to span the first to the fourth card, so the map follows the card height.
- Effect: the map is 400px whatever the cards do. With cards about 88px each it matches four cards by luck. With fewer cards or different font sizes it will not.
- Fix: in the BS-3803 block, at `for-desktop` set `.test-ride__map` `min-height: 0` and choose the rule (let the stretched flex row set the height, or an explicit min-height). `T:250` is BS-3801 code on `origin/dev`, so override rather than edit it. If four-card height stays with BS-3901 (grill-log "Not this story's"), still remove or fix the dead `300px` rule so the spec value and the real value agree.

### F3 HIGH, CONFIRMED: error and warning messages have no colour, so they are black
- Prototype: P:413 `.bk-pcerr{color:#c0392b;font-size:8.5px;...}` (size raised to `--fs-small` at P:1226, left-aligned at P:1330). The "no stores within 300 miles" message and the "couldn't find" error are both written into `#bkpcerr` (inventory 1.7), so both are red.
- Build: `T:198-201` `.test-ride__store-message` sets margin only. No colour anywhere, so the `role="alert"` error and the 300-mile message render in body black (screenshots 06, 07).
- Fix: `color: var(--c-danger-alt)` (#A10202, `_colors.scss:24`) on the alert paragraph and the 300-mile paragraph. Do not hard-code #c0392b.
- SUSPECTED: the geolocation line ("Location access denied...") has no prototype twin, because the prototype has no permission prompt (D0). The closest prototype class is also a `.bk-pcerr` location warning (P:1330 comment), so red is likely, but `--c-text-muted` is defensible. Ask the developer.

### F4 MEDIUM, CONFIRMED: mobile cards butt against the map (no gap)
- Prototype: P:424 `.bk-cards{padding:10px 14px 2px;display:grid;gap:6px}`, so about 17px above the first card on phone.
- Build: on mobile `.test-ride__store-row` is a plain block (flex is desktop only, `T:165-171`) and `#test-ride-store-cards` has no margin. Screenshot 08: map bottom y about 1503, card border y about 1505.
- Fix: `&__store-cards { margin-top: var(--brom-spacer-sm); @include for-desktop { margin-top: 0; } }`.

### F5 MEDIUM, CONFIRMED: area link is not bold
- Prototype: P:410 `.bk-link{font-weight:700;text-decoration:underline;text-underline-offset:2px;font-size:10px}`, forced to `--fs-small` by P:1223.
- Build: `T:203-212` `.test-ride__area-button` has `font: inherit`, so weight 400, and no `text-underline-offset`. Screenshot 02 shows a regular-weight underline.
- Fix: give the area button `font-family: var(--font-family--bilo-medium)` (the repo's medium-weight convention, as in `L:53`) and `text-underline-offset: 2px`. Split it from `__contact-us`: the prototype's inline "contact us" link is `font: inherit` (P:1332), so it stays regular.

### F6 MEDIUM, CONFIRMED: empty card is mostly unstyled and nearly invisible on the grey page
- Prototype: P:1335 `.bk-empty{display:flex;column;align-items:center;justify-content:center;gap:4px;min-height:120px;padding:16px;border:1px dashed #BDBDBD;border-radius:3px;background:#F5F5F5;color:#4A4A4A}`, an 18px icon (P:1336), heading weight 600 black at `--fs-body` (P:1337), text `--fs-small` line-height 1.4 (P:1338). Desktop `min-height:var(--maph)` (P:1338).
- Build: `L:77-100`. Dashed border is `--c-grey-3` (#DDDDDD, lighter than #BDBDBD), no background, no icon, no mobile min-height (padding only), desktop `min-height:300px`. The map is 400px (F2), so the card is 100px shorter than the greyed map (screenshot 06). The page background is grey, so a transparent card with a #DDD dashed border nearly vanishes (screenshots 06, 07).
- Fix: `background-color: var(--c-white)`, `border: 1px dashed var(--c-grey-4)` (#A6A6A6), `min-height: 7.5rem` on mobile, desktop height equal to the map (follow F2). The info icon is the one prototype element with no equivalent in the build; add it only if design wants it (needs an existing asset in `static/icons`).

### F7 LOW, CONFIRMED: Load more is left-aligned and black, prototype is centred and grey
- Prototype: P:598 `.bk-more{display:block;margin:4px auto 0;padding:6px 10px;color:#6B6B6B;text-decoration:underline;text-underline-offset:2px}` at `--fs-small`.
- Build: `L:66-75` `align-self:flex-start;color:var(--c-black);font:inherit`.
- Fix: `align-self: center; color: var(--c-grey-6); font-size: var(--font-size--sm); padding: var(--brom-spacer-xs) var(--brom-spacer-sm); text-underline-offset: 2px`.

### F8 LOW, CONFIRMED: card typography small drifts
- Address colour: P:428 `.bk-card span{color:#666}` covers address and distance. Build `L:57-64` greys only the distance (`--c-grey-6`), the address stays black. Fix: add `color: var(--c-grey-6)` to `&__address`.
- Name size: P:1221 `--fs-body` (about 18px) bold. Build `L:51-55` sets no size, so 16px inherited. Fix: `font-size: var(--font-size--lg)` if the prototype ratio is wanted; 16px is the site base, so this is a judgement call.
- Padding: P:425 `9px 11px` (about 15x19px) plus `padding-right:30px` (P:1340) reserved for the tick. Build `L:13` uses 1rem all round and `padding-right:2rem` on the name only. Visually fine.
- Gap and radius: prototype 6px (about 10px) and 3px; build 8px and 4px. Negligible.
- Address/distance 14px (`--font-size--sm`) matches the prototype's small size.

### F9 LOW, SUSPECTED: postcode input has no explicit height, focus style or placeholder colour
- Prototype: P:435 `.bk-in{height:28px (about 48px);border:1px solid #d0d0d0;border-radius:2.5px;padding:0 8px;font-size:10.5px;color:#333}`, placeholder #A8A8A8 (P:436), focus `border-color:black` with a 2px soft ring (P:437). `.bk-pc .btn{height:28px;padding:0 12px}` (P:412) so input and button are the same height.
- Build: `T:220-227` has `padding:var(--brom-spacer-xs)`, border `--c-grey-3`, radius 4px, `font: inherit`; no height, no `::placeholder`, no `:focus`. It looks right (about 51px) only because the flex row stretches it to the `sf-button` height; if the button token changes, the input follows. Browser default focus ring shows (StoreFinderForm uses `outline:1px solid var(--c-black)`).
- `.test-ride__place-search` has no rule (class `sf-button` only), so the button is SfButton default: black, square, uppercase. The prototype `.btn` has a 6px radius, but the site `sf-button` is the correct site token, so not a finding.
- Fix (optional): `min-height: 3rem`, `&:focus{outline:1px solid var(--c-black)}`, `&::placeholder{color:var(--c-grey-4)}`.

### F10 LOW, CONFIRMED: hard-coded values and misleading fallbacks
- `#002fa7` appears three times: `L:2`, `T:264` (`--test-ride-submit-blue`) and the existing `TestRideModelSelector.scss:2`. The site has no matching token (`--c-blue-primary` is #152270, a different blue). Keep, but one shared custom property would stop drift.
- `var(--c-grey-3, #d8d8d8)`, `var(--c-grey-6, #5f5f5f)`, `var(--c-grey-1, #f5f5f5)` (`L:14,63,83,99`) have fallbacks that do not match the real tokens (#DDDDDD, #646464, #F8F7F7). The tokens exist, so the fallbacks never run and only mislead; drop them.
- `300px` (`M:105`, `L:88`): px literal, and see F2.
- Tick geometry (`L:33-48`) is copied from the model selector by D6, so fine.

### F11 INFO, SUSPECTED: vertical spacing looser than prototype
- Prototype: `.bk-near` margin-bottom 10px, `.bk-pc` 4px, `.bk-pcerr` 8px (P:409-413); `#bkloc` padding-top 28px, 38px on desktop (P:1347-1350). Build `T:198-201,214-218` uses 16px under the area line, the postcode row and each message, so the three stacked lines on phone (screenshot 07) get tall. Use `--brom-spacer-xs` for message margins if tighter is wanted.

## Checked and OK
- Section heading, intro and section margins: BS-3801 code, unchanged here.
- Mobile map: `T:250-261` full-bleed and square, matches P:414.
- Two equal columns, cards left, map right: `T:165-184` matches P:1401-1402.
- No-store map: greyscale and 0.4 opacity from 1024px (`T:186-196`) matches P:1327; hidden on phone matches P:1329.
- Selected tick colour #002FA7 matches P:1341.
- `M` is unscoped (`TestRideStoreMap.vue:171`), so `#test-ride-map` and the pin class apply. Scoped `TestRide.vue` styles do reach the `<i18n>` paragraph and slot button (screenshots show the underline).

## Intentional (grill decisions, not findings)
- D6: selected card is a 2px `--c-black` border, `--c-grey-1` background and a 24px CSS tick (prototype: 1px border, #F5F5F5, 14-16px tick). The border goes 1px to 2px on select, same as the model selector.
- D4: Find a Store pin images, not the prototype's navy Junction pin.
- D3 / D3b: Google Places autocomplete on the input; Search via the shared `$t('Search')`; the site `sf-button` look.
- D2b-1: distance text as Randem gives it, no "away".
- D2b-2: no map aria-label.
- D5 / D5a: prototype wording for the 300-mile message, Find a Store link, chat link only when chat is loaded.
- Card name uses `--font-family--bilo-medium` rather than bold (site convention, same as the model selector).
- Desktop map height following four cards and the card-list scroll after Load more: "Not this story's" per grill-log (BS-3901 layout rows). F2 still stands: the `300px` the spec asked for has no effect.
