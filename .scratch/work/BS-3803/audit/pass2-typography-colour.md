# BS-3803 pass 2: typography and colour (read-only review)

Files: working tree of brompton-vsf (branch feature/BS-3803-test-ride-store-selection). Prototype v1.8 sizes x ~1.7 = screen px (body 10.5 is about 18, small 9 about 15, head 13 about 22).

Global facts (CONFIRMED):
- body = Bilo-Regular 16px, colour --c-text #000 (assets/styles/_global-styles.scss:11-16). No global `button`, `input` or `p` rule, and no global `outline:none`, so browser focus rings survive.
- h2 = Bilo-Regular; the page overrides size to --h3 (22px mobile / 24px desktop) with line-height 33px / 55px.
- Bilo-Regular and Bilo-Medium @font-face have no font-weight descriptor (_typography.scss:1-13), so any weight >= 600 is browser-synthesised bold (faux bold).
- `.sf-button` (SfButton.scss): bg --c-primary #060606, uppercase, weight 600, 16px, line-height 1.2, family Bilo-Regular, radius 0, padding 16px 24px, hover = radial-gradient fill, active = underline.
- Contrast: --c-grey-6 #646464 on white 5.92, on #F8F7F7 5.53 (AA pass). Error --c-danger-alt #A10202 on white 8.32 (pass). --c-grey-7 on white 10.05. Input/card border --c-grey-3 #DDD on white 1.36 (fails 3:1 non-text). Page band has no background (white).

## Findings (ordered by severity)

### H1. "nearest authorized dealer here" (BrLink) is black and not underlined inside red text; "contact us" is red and underlined (CONFIRMED)
- Build: TestRide.vue (message i18n block, BrLink to /find-a-store); TestRide.scss:101-112 (`__contact-us` underline, colour inherit). BrLink has no styles; global `a` is `text-decoration:none; color:var(--c-link)` #000 (_global-styles.scss:60-66) and hover turns it --c-grey-6.
- Prototype: `.bk-pcerr a{color:inherit;text-decoration:underline}` and `.bk-inlink` the same (ob18 lines 1331-1332): both links inherit red and are underlined.
- Effective: link black vs red text is about 2.5:1 between them (under 3:1) with no underline, so the link is told apart by colour alone (WCAG 1.4.1). The two links in one sentence look different.
- Fix: in TestRide.scss add `&__store-message ::v-deep a { color: inherit; text-decoration: underline; text-underline-offset: 2px; &:hover { color: inherit; } }` (v-deep because BrLink renders the `<a>`).

### H2. Search button has no own style: default `.sf-button` look (CONFIRMED; no `place-search` rule exists in any scss)
- Build: TestRide.vue `<button type="submit" class="sf-button test-ride__place-search">`.
- Prototype: `.bk-pc .btn` black, bold, sentence case "Search", 28px design (about 48px) tall, radius 6px, body tier size.
- Effective: uppercase "SEARCH", 16px, faux-bold Bilo-Regular (600), radius 0, about 51px tall, black. Beside it the input has radius 4px, and the page Submit (TestRide.scss:182-195) uses Bilo-Medium weight 400 uppercase. So the two buttons on one page use different bold treatments, and the square corners differ from the input and cards (4px).
- Fix: add `&__place-search { --button-font-family: var(--font-family--bilo-medium); --button-font-weight: var(--font-weight--normal); --button-border-radius: 4px; flex: 0 0 auto; }` (same custom-property pattern as ProductDelivery.scss:50). Keep uppercase to match the page Submit, or add `--button-text-transform: none` for the prototype look; record the choice as an acDeviation.

### M1. Faux-bold on the area link and the empty-state heading (CONFIRMED)
- Area button: TestRide.scss:114-116 `font: inherit` (Bilo-Regular) plus `font-weight: var(--font-weight--bold)` = synthesised bold. Empty heading: TestRideStoreList.scss:109-112 Bilo-Medium plus weight 700 = double-synthesised. Store name (TestRideStoreList.scss:66-70) and model card heading use Bilo-Medium plus weight 400 (the site's real "bold"). Three emphasis styles on one page.
- Prototype: link 700; empty `b` 600 black; card name `b` bold.
- Fix: area button -> `font-family: var(--font-family--bilo-medium); font-weight: var(--font-weight--normal);`. Empty heading -> the same two lines, plus `color: var(--c-black)` (prototype heading is black; it now inherits grey-7).

### M2. Area sentence, messages and Load more are 16px; prototype uses the small tier (CONFIRMED)
- `.test-ride__area` and `__store-message` set no font-size (TestRide.scss:67-70, 79-83) so they are 16px. Prototype `.bk-near`, `.bk-pcerr`, `.bk-link`, `.bk-more` use --fs-small (about 15px). The page's own `__section-intro` is --font-size--sm (14px), so the area sentence is larger than the model-section intro and equal to card names. Load more (TestRideStoreList.scss:78-88, `font: inherit`) is 16px beside 14px addresses.
- Fix: `&__area, &__store-message { font-size: var(--font-size--sm); }` and `&__load-more { font-size: var(--font-size--sm); }`.

### M3. Postcode input border and placeholder (CONFIRMED values)
- TestRide.scss:130-136: border `var(--c-grey-3, #d8d8d8)` = #DDD, 1.36:1 on white (fails WCAG 1.4.11 3:1 for a control edge; prototype #d0d0d0 is also weak). Placeholder is the browser default (about #757575, 4.61:1, marginal pass). `font: inherit` gives 16px, so iOS does not zoom (OK). Text colour is the browser default, not --c-text.
- Fix: `border: 1px solid var(--c-grey-5)` (#858585, about 3.7:1), `color: var(--c-text)`, `&::placeholder { color: var(--c-grey-6); }` (5.92:1).

### M4. Selected card goes from 1px to 2px border (CONFIRMED)
- TestRideStoreList.scss:29 vs 38-41: content shifts 1px on select. Same pattern in TestRideModelSelector.scss:20 vs 29-31, so consistent but still a jitter. Prototype swaps only the border colour.
- Fix (both components, optional): keep `border: 1px solid` and on selected use `border-color: var(--c-black); box-shadow: 0 0 0 1px var(--c-black);`.

### M5. Empty-state card differs from prototype (CONFIRMED)
- TestRideStoreList.scss:90-116: bg white, text grey-7, heading inherits grey-7, 16px/14px, no icon. Prototype `.bk-empty`: bg #F5F5F5, text #4A4A4A, `b` black, 18px pin icon above the heading. Contrast fine (grey-7 10.05:1).
- Fix: `background-color: var(--c-grey-1);` and heading `color: var(--c-black)`. Icon is a content choice; note only.

### L1. Token fallbacks that disagree with the real token (CONFIRMED; harmless, tokens are always defined)
- TestRide.scss:133 `var(--c-grey-3, #d8d8d8)` (real #DDDDDD). Baseline file TestRideModelSelector.scss:20 same; :30 `var(--c-grey-1, #f5f5f5)` (real #F8F7F7); :85, :99 `var(--c-grey-6, #5f5f5f)` (real #646464). Fix: drop the fallbacks.

### L2. Brompton Blue #002fa7 hard-coded three times (CONFIRMED)
- TestRide.scss:174, TestRideStoreList.scss:3, TestRideModelSelector.scss:2. Matches prototype `--cta:#002FA7`; no site token matches (--c-bike-blue #10238D and --c-blue-primary #152270 differ). Contrast with white 10.69:1. Fix: define once on `.test-ride` and read in both molecules, or record as known. Not a user-facing defect.

### L3. Store name is always black; model card heading is grey-6 until selected (CONFIRMED)
- TestRideStoreList.scss:32 card colour black; model heading TestRideModelSelector.scss:82-95 grey-6 then black. Address/distance grey-6 14px matches model description. Prototype name is black always, so the store list matches the prototype. Line-height is `normal` (about 1.2) vs prototype 1.4 on address; optional `&__address, &__distance { line-height: 1.4; }`.

### L4. Section heading line-height 33px mobile / 55px desktop on a 22/24px heading (CONFIRMED, inherited baseline)
- TestRide.scss:149-153 uses --h3-line-height (_typography.scss:46, 64). Same class as the model heading, so consistent, but it pushes the area sentence about 15px lower on desktop. Optional `line-height: 1.3` on `__section-heading`; it also moves the earlier story's section, so ask first.

### L5. Focus and hover (rules CONFIRMED, visual result SUSPECTED: Tab through it live)
- Nothing sets `outline`, so browser focus-visible rings show on the area button, contact-us, cards, Load more, input and Search. No on-brand ring. Prototype adds `.bk-inlink:focus-visible{outline:2px solid currentColor;outline-offset:2px}`.
- No hover change on area button, contact-us, cards or Load more (prototype has none either). Search has the SfButton hover.
- Fix: `&__area-button, &__contact-us { &:focus-visible { outline: 2px solid currentColor; outline-offset: 2px; } }`, and `outline: 2px solid var(--c-black); outline-offset: 2px` on `.test-ride-store-list__card:focus-visible` and `__load-more:focus-visible`.

### L6. Tap target of inline buttons (SUSPECTED, check on a phone)
- Area and contact-us buttons have `padding:0`, about 16-19px tall inline. Inline text links are exempt under WCAG 2.5.8, so low. Load more has 8px vertical padding (about 35px).

## Checked and fine
- `font: inherit` on input, cards, Load more pulls Bilo-Regular from body; no global button font reset exists, so the browser default 13.33px does not apply. Input is 16px (no iOS zoom).
- Section h2: Bilo-Regular, weight 400, #000, 22/24px = prototype head (13 x 1.7 = 22) and v1.8 weight 400.
- Card name 16px Bilo-Medium; address/distance 14px grey-6 (5.92:1; 5.53:1 on the selected bg). Prototype name is about 18px, small about 15px: build is one step smaller, acceptable as indicative (optional: name to --font-size--lg).
- Error red #A10202 8.32:1 (better than prototype #c0392b at 5.44).
