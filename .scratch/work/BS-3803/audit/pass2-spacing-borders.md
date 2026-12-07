# BS-3803 pass 2: spacing, borders, sizing, responsive (read-only)

Read: TestRide.vue/.scss, TestRideStoreList .vue/.scss, TestRideStoreMap.scss, TestRideModelSelector.scss, SfUI `_breakpoints.scss`, SfButton.scss, `_layout.scss`, prototype v1.8 (fetched). Not run live. L1-L5 / S1-S5 not repeated.

Facts: `for-mobile` = `max-width: 1023px`, `for-desktop` = `min-width: 1024px` (node_modules/@storefront-ui/shared/styles/helpers/_breakpoints.scss:11-20). `.sf-button`: padding 16px 24px, line-height 1.2, border 0, radius 0 (SfButton.scss) => about 51.2px tall. Global `*` box-sizing border-box (assets/styles/_global-styles.scss:2).

## Findings (by severity)

### 1. MEDIUM, CONFIRMED: selected card layout shift (border 1px -> 2px)
- Build: TestRideStoreList.scss `&--selected { border: 2px solid var(--c-black) }` (card base border is 1px). Same pattern in the model baseline TestRideModelSelector.scss `&--selected`.
- Prototype: `.bk-card.sel` changes only border-color (line 426), border stays 1px, so no shift. Line 1340 also reserves tick room on every card.
- Effect: border-box, so content moves 1px right and down on select, the card grows 2px (deselected card shrinks 2px), badge (absolute from padding box) lands 1px inward. Side effect: map height is measured only on stores/empty change (List.vue measureFourCards watch). If the measure runs before the nearest card is auto-selected, the four-card stack ends 2px lower than the map (map bottom no longer flush with card 4). The +2px is CONFIRMED; the timing is SUSPECTED.
- Fix: keep `border: 1px solid var(--c-black)` on selected and add `box-shadow: inset 0 0 0 1px var(--c-black)` (inset so a scroll container cannot clip it). Optional same one-liner in the model selector (earlier-story file).

### 2. MEDIUM, CONFIRMED (rule) / SUSPECTED (px): scroll mode clips the focus outline and a scrollbar narrows the cards
- Build: `__cards--scroll` has max-height + `overflow-y:auto` (List.scss). `overflow-y:auto` makes overflow-x auto as well, so the default button focus ring (drawn outside the border box) is clipped at the left, right, top of card 1 and bottom of the last card; the cards have no inset.
- A classic scrollbar (Windows about 15-17px) appears only when Load more adds the class: every card narrows at once and text can rewrap. Prototype avoids it with `scrollbar-width:thin` (line 1135).
- Fix: in `__cards--scroll` add `scrollbar-width: thin; padding-right: var(--brom-spacer-2xs);` and `.test-ride-store-list__card:focus-visible { outline-offset: calc(-1 * var(--brom-spacer-3xs)); }`. The 2px select border is not clipped (it is inside the box), and with finding 1 applied it stays 1px plus an inset shadow anyway.

### 3. MEDIUM, CONFIRMED: map collapses to a strip with 1-3 stores
- Build: List.vue measureFourCards uses `cards[min(4,len)-1]`, so one card gives a map about one card tall (~105px: 32 padding + ~24 name + 4 gap + two small text lines + gaps). `#test-ride-map { min-height: 0 }` (TestRideStoreMap.scss) removes the 400px floor on purpose.
- Prototype does the same (line 2509, `Math.min(3,len-1)`), so it is faithful, but a ~105px map with pins and zoom controls is hard to use.
- Fix: in TestRideStoreMap.scss desktop rule use `min-height: var(--brom-spacer-5xl)` (200px) instead of `min-height: 0`. The row stretches, the card column just stays shorter. Ask the developer whether strict prototype parity is wanted.

### 4. MEDIUM, CONFIRMED: the 1023.x px gap drops half the layout
- `for-mobile` (<=1023px) and `for-desktop` (>=1024px) leave 1023px < w < 1024px unmatched (fractional CSS px at DPR 1.5). List.vue `DESKTOP_QUERY` is `(min-width: 1024px)` too, so JS agrees and measures nothing.
- Missing in the gap, all inside the closest-store section: `__store-cards` `margin-top: var(--brom-spacer-sm)` (mobile-only) so cards touch the map; `&__map` `aspect-ratio:1/1` and full-bleed negative margin, leaving the base 400px min-height, inset map; `__store-row--empty #test-ride-map { display:none }`, so the empty-state map shows; page `max-width:600px` centering (earlier-story shell). Gutter falls back to 16px (fine); order falls back to mobile (fine); scroll max-height missing (list not capped, but also not measured).
- Fix (mobile-first, no new tokens): make the mobile rules the base rules and keep only `for-desktop` overrides (`margin-top:0`, map `display:block`, reset aspect-ratio and negative margin). Leave the page shell alone (earlier story) and mention it in the handover.

### 5. LOW-MEDIUM, CONFIRMED: postcode input and Search button styling differ
- Heights equal: `.test-ride__place` is `display:flex` with default `align-items: stretch`, so the input (natural ~42px) stretches to the button's 51.2px. No fix needed.
- Radius: input `border-radius: 4px` beside `.sf-button` radius 0, a rounded input next to a square button. Cards and model cards are 4px, the Submit button is 0, so the page already mixes the two. Prototype `.btn` is rounded (6 design px), so it is no guide. Choose: `--button-border-radius: var(--brom-spacer-2xs)` on `.test-ride__place-search` (matches cards and input), or input radius 0 (matches site buttons). Recommend the first, flag to developer.
- Padding: input `var(--brom-spacer-xs)` (8px) all round; site input (RegistrationForm.scss `--input-padding: 16px 24px`) and the button have 24px side padding. Placeholder sits 8px from the edge, "SEARCH" 24px. Fix: `padding: var(--brom-spacer-xs) var(--brom-spacer-sm);` (height still driven by the button).
- Border `var(--c-grey-3)` equals the card border: consistent.

### 6. LOW, CONFIRMED: message spacing under the postcode form is loose
- `.test-ride__place` margin-bottom 16px, then `.test-ride__store-message` margin 0 0 16px. The error sits 16px under the field and 16px above the row. Prototype: 4px under the field (line 411), 8px after the message (413), so the error reads as part of the field. No doubling or collapse (sibling bottom margins only). Fix: `.test-ride__place + .test-ride__store-message { margin-top: calc(-1 * var(--brom-spacer-xs)); }` or accept.

### 7. LOW, CONFIRMED: badge geometry vs card padding
- Badge 1.5rem at top/right 8px sits inside 16px card padding (8px into the content box). Name has `padding-right: 2rem`, so clearance is 16+32=48px versus the 40px needed: 8px more than required. Address and distance have no right padding but start lower than the badge's bottom (32px), so no overlap. Same offsets as the model selector: consistent. Optional: name `padding-right: var(--brom-spacer-base)`.

### 8. LOW, CONFIRMED: card gap tokens
- Store cards gap `spacer-xs` (8px); model cards gap `spacer-sm` (16px). Prototype store cards gap is 6 design px (~10px). Padding 16px and radius 4px match the model cards. Keep.

## Checked, no issue
- Vertical rhythm: section-heading 16 / area 16 / form 16 / message 16 / store row, then section margin-bottom 24. The model section above uses heading 16, intro 16, then 24. All spacer tokens, bottom margins only, nothing doubles or collapses.
- Desktop symmetry: store-row flex gap `spacer-lg` 32 with both children `flex:1 1 0; min-width:0`, so columns are (W-32)/2. The controls' `max-width: calc((100% - var(--brom-spacer-lg))/2)` resolves against the section content box (padding is outside the percentage), the same W, so the controls edge lines up with the card column edge exactly.
- Top alignment: map `align-self:flex-start`, cards wrapper has no margin on desktop (mobile-only margin-top), so tops align. Map bottom = card 4 bottom (measure spans first.top to card 4 bottom including the 8px gaps). The Load more button sits below card 4, outside the map height, so the card column is about 40-48px longer than the map when more than 4 stores exist; in scroll mode the scroller bottom equals the map bottom and the button hangs below. Matches the prototype look; Load more placement differs (prototype puts it inside the scroller, line 1136), build's is arguably better.
- Fewer than 4 cards: the map shrinks to the card stack height (see finding 3); the heights match exactly in that case.
- Empty card: `min-height: var(--test-ride-map-height, 18.75rem)` desktop (7.5rem otherwise), padding 24px, dashed grey-4, radius 4px; the greyed map is the same height from the same variable, tops flush. Mobile: map hidden, card alone at 120px. Prototype padding 16, build 24: negligible.
- Mobile (<=1023px): map `width:auto; margin: 0 calc(-1 * gutter)` inside 16px section padding gives full-bleed up to the 600px page cap; `aspect-ratio:1/1`; no overflow source found (no fixed widths, no 100vw). Cards stay inset 16px with 16px above them; map full-bleed while cards inset is the BS-3801 baseline choice.
