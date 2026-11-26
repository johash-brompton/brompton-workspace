---
title: Prototype v1.8 browser smoke of /find-a-store/test-ride
created: 2026-11-25
rules: notes.md Q2 to Q6
---

## Pass A: BS-3801

**Run on 2026-11-25, read-only.** `brompton-vsf` on `feature/BS-3801-test-ride-page-shell` @ `d43cbe18` (as expected; `origin/dev` @ `5ab9b7b6`; only `.nvmrc` untracked). The branch changes 9 files against `origin/dev`, all under `pages/TestRide/`, the Bloomreach config store, its composable, types, mock and `nuxt.config.js`, and none in the site header or footer.

**Setup.** The `vsf-channels` dev server served Tab 1 at `http://us.localhost:3000/find-a-store/test-ride` (US channel `en-us-msf_dev`). Because `heroImage` is not in Bloomreach yet, the run set `testRideFormConfig.heroImage` in the `bloomreachVsfConfig` Pinia store to `{ desktop: '<origin>/forest-landscape.jpg' }`, which makes `PageHero` render the site's `static/forest-landscape.jpg`. A relative `/forest-landscape.jpg` does not work locally: the image goes through `/_ipx/_/forest-landscape.jpg`, which returned HTTP 500, so the banner showed a broken image until the absolute URL was used. Tab 2 was prototype v1.8 at `#future/testride` with "Remove the form page's top image" unticked (D3).

**How the prototype was measured.** Under the browser pane's phone emulation the prototype's own `fit()` reads an inflated `window.innerWidth` (700px at a 375px window), so the run pinned `innerWidth` to the target width in that tab only and re-ran `fit()` through a `resize` event; the prototype then rendered at exactly the window width with no overflow. Its zoom is min(390, width) / 230: 1.391 at 320px, 1.630 at 375px and 1.696 from 390px up. Values below are `getBoundingClientRect` and computed styles. The comparison value is the design px x1.7, as Q3 says, with the prototype's own rendered value beside it where its zoom is not 1.7.

**Colour scheme caveat.** The pane started in dark colour scheme, and the built page has a transparent page background, so it drew on a black canvas. Screenshots from 1023px on were taken with both tabs forced to light. At 320px the light canvas still looks pale grey in the pane screenshot, but the computed backgrounds of the page, heading and intro are all transparent, so a normal browser shows white.

### Findings

| ID | Width | Element | Built value | Prototype value (design px → x1.7; rendered) | Kind | Needs decision | Status (26 Nov 2026) |
|---|---|---|---|---|---|---|---|
| A1 | all (320 to 1023) | Banner height | `PageHero` is 80% of the window height, whatever the width: 512px at 320x640, 650px at 375x812, 675px at 390x844, 720px at 600x900, 819px at 768x1024, 720px at 1023x900 | 16:10 of the column width: 230 x 143.75 design → 391 x 244 at x1.7; rendered 200px (320), 234px (375), 244px (390), 375px at 600, 768 and 1023 | drift | yes (D3) | fixed (grill A1: 16:10 below 1024px; 200px at 320, 235px at 375, 244px at 390, 375px at 600/768/1022) |
| A2 | 768, 1023 | Content column (heading, intro, sections, map box, Send Request) | Full window: text starts 16px in and runs 721px wide at 768px, 976px wide at 1023px; Send Request 721px and 976px wide | Centred column up to 600px: text 552px wide starting at x=100 (768) and x=228 (1023); Send Request 552px wide | drift | no | fixed (centred 600px column below 1024px; text 568px, Send Request 568px at 768 and 1022) |
| A3 | 768, 1023 | Banner width | Edge to edge: 753px at 768px, 1008px at 1023px (window less the scrollbar) | Inside the centred 600px column: 600 x 375px at x=76 (768) and x=204 (1023) | drift | yes (see note) | fixed (grill A3: banner inside the column; 600x375 at x=76 (768) and x=203 (1022); edge to edge up to 600px) |
| A4 | all (320 to 1023) | Map box (`.test-ride__map`) | Inside the store section's 16px gutter, fixed 400px tall: 288x400 (320), 343x400 (375), 358x400 (390), 568x400 (600), 721x400 (768), 976x400 (1023); aspect 0.72 to 2.44 | Its own full-column row outside the section padding, square: 230 x 230 design → 391 x 391 at x1.7; rendered 320x320, 375x375, 390x390, then 600x600 at 600, 768 and 1023 | drift | no | fixed (square at the column width with no side gutter: 320x320, 375x375, 390x390, 600x600) |
| A5 | 320, 375 | Whole page below 390px | Fixed sizes at every width: title 32px, section headings 22px, Send Request 51px tall, gutter 16px | The prototype shrinks the whole page below 390px: title 23.7px, section headings 18.1px, Send Request 44.5px, gutter 19.5px at 320px; title 27.7px, headings 21.2px at 375px | drift | yes (D12, D14) | left (decided) (grill A5: D12 and D14 keep fixed sizes) |

**What each finding means.**

A1: the banner is the existing `PageHero` organism, which sizes itself to 80% of the window height, so on a phone it fills most of the first screen and pushes "Try a Brompton" below the fold (the heading sits at y=824 on a 375x812 window, against y=354 in the prototype). The prototype sizes the picture from the width at 16:10, so the heading is visible without scrolling. Fixing it means capping the banner height on this page only, which changes D3's reading of "the existing `PageHero` organism", so it is asked first.

A2 and A3: below 1024px the prototype keeps the phone layout in a centred column no wider than 600px, and the banner sits inside that column. The built page stretches everything to the window, so at 768 and 1023px the text lines run 721 to 976px wide and the map box becomes a wide strip. From 320 to 600px the two agree, because the window is narrower than the column. A2 is not covered by D1 to D14 or the acceptance criteria. A3 is listed as needing a decision because the 23 Nov senior review (Q2, `grill-log.md` "Senior review decisions") made the banner run edge to edge; that is not one of D1 to D14, but fixing A3 would reverse it.

A4: the prototype draws the map as a square that runs the full column width with no side gutter, in a row of its own after the "Showing locations near" line. The built box sits inside the section gutter at a fixed 400px height, so it is 32px narrower than the prototype on phones and its shape changes with the width (taller than wide at 320px, more than twice as wide as tall at 1023px). BS-3803 fills the box later; the size and placement are BS-3801's. Pass B re-checks this row at 1023px, because BS-3901 puts the map above an empty card cell below 1024px.

A5: the prototype scales the whole page down on windows narrower than 390px; its own script comment calls this drawing the site "at real phone scale, or smaller on windows narrower than a phone". The built page uses fixed brand sizes (D12) and spacer tokens (D14), so nothing shrinks. This is probably a presentation feature of the prototype rather than a design rule, but copying it would change D12 and D14, so it is the developer's call.

**Order, alignment and overflow (no finding).** At every width both pages show banner, title, intro, the model section, the store section with its heading and map box, the contact section and Send Request in the same order, with headings left aligned and one column. The built page has no horizontal scroll from 320 to 768px.

**Out of scope, seen in passing.** At 1023px the built page scrolls sideways (document 2085px wide in a 1008px window). The cause is the site header: `.header__search` runs from x=952 to x=1928 and `.header__icons` to x=2086. `/find-a-store` on the same server shows the same overflow, and BS-3801's diff does not touch the header, so this is a site-header issue outside this pass (D1 keeps the header; Q5 puts it out of scope). It is worth one check on `origin/dev` at 1023px before anyone files it.

### Near the threshold, not counted

- Side gutter: built 16px against 14 design → 23.8px at x1.7, a difference of 7.8px, just inside the "about 8px" rule of Q3. The 23 Nov review fix pass set 16px.
- Send Request height: built 51.2px against 32 design → 54.4px at x1.7 (54.3px rendered at 390px), 3px apart.

### Screenshot pairs

All files are in `C:\Users\johash.perera\.claude\projects\C--Users-johash-perera-Brompton-Workspace\627ff79d-450f-4825-8c2d-cc73f1c3dea8\tool-results\` (this run was allowed to write only this file, so they were not copied here). Built first, prototype second.

| Width | View | Built | Prototype |
|---|---|---|---|
| 320 | Banner end, title, first sections | `mcp-Claude_Browser-blob-1795613619136-pxgvbc.jpg` | `mcp-Claude_Browser-blob-1795613619136-az9s1c.jpg` |
| 375 | Store section and map box | `mcp-Claude_Browser-blob-1795613619135-ryi8ay.jpg` | `mcp-Claude_Browser-blob-1795613619135-amdbg0.jpg` |
| 390 | Top of page (banner height) | `mcp-Claude_Browser-blob-1795613607082-eqmhzi.jpg` | `mcp-Claude_Browser-blob-1795613607082-2y1vk1.jpg` |
| 600 | Top of page | `mcp-Claude_Browser-blob-1795613607081-p7v1av.jpg` | `mcp-Claude_Browser-blob-1795613607082-e5bhao.jpg` |
| 768 | Top of page (column, banner) | `mcp-Claude_Browser-blob-1795613594990-8j95yc.jpg` | `mcp-Claude_Browser-blob-1795613594990-edu224.jpg` |
| 1023 | Top of page | `mcp-Claude_Browser-blob-1795613594989-3xw4na.jpg` | `mcp-Claude_Browser-blob-1795613569068-47ppfw.jpg` |
| 1023 | Map box and Send Request | `mcp-Claude_Browser-blob-1795613587485-rntizm.jpg` | `mcp-Claude_Browser-blob-1795613575501-ll1jei.jpg` |

### Decided, not findings

- **Gap above the title** (D14): built 24px; prototype 24 design (v1.8 white intro rule) → 40.8px.
- **Title to intro** (D14): built 8px; prototype 4 design → 6.8px.
- **Gap from the intro to the first section heading, and between sections** (D14): built an even 24px everywhere. The prototype grows the gap down the page: 14 + 18 design → 54px before the model heading, 4 + 28 → 54px before the store heading and 4 + 32 → 54px before the contact heading. D14 chose one 24px step, so this rhythm is decided.
- **Section heading to its content** (D14): built 16px; prototype 6 design → 10.2px.
- **Send Request to the end of the page** (D14, D2): built 32px, then the site's "Stay in the know" footer block and `sf-footer`; prototype 4 design → 6.8px, then a "© Brompton 2026" line.
- **Title** (D12): Brompton Slab 400, 32px; prototype 17 design → 28.9px.
- **Section headings** (D12): Bilo 400, 22px; prototype 13 design → 22.1px.
- **Intro** (D12): Bilo 18px; prototype 10 design → 17px.
- **Send Request colour and hover** (D11, D13): `rgb(0, 47, 167)` with white text on both pages.
- **Banner shown** (D3), **site header, search and "Spread the Cost" bar kept** (D1), **site footer kept** (D2). The banner starts directly under the header on both pages, with no gap.
- **Heading and intro background**: the grey `#F2F2F2` flagged in advance is the older `.bk-intro .txt` rule. v1.8 overrides it with `.screen .bk-intro .txt{background:#fff;padding-top:24px}` ("v1.8 intro: white behind the copy"), so with the banner shown the prototype's intro is white, as the built page is.

**Total: 5 findings (A1 to A5), all drift, none broken; 3 need a decision (A1, A3, A5).**

### Fix pass (26 Nov 2026, `/implement-ticket BS-3801`)

The developer settled A1 (16:10 below 1024px), A3 (banner inside the column) and A5 (leave fixed) in `BS-3801/grill-log.md` "Prototype smoke decisions". `brompton-vsf` `feature/BS-3801-test-ride-page-shell` @ `d43cbe18` plus an uncommitted change to `pages/TestRide/TestRide.scss` and `TestRide.spec.ts` only, every rule inside `@include for-mobile`. Re-checked on `vsf-channels` at `http://us.localhost:3000/find-a-store/test-ride` (US, `en-us-msf_dev`) with the same local `heroImage` (`<origin>/forest-landscape.jpg` in the `bloomreachVsfConfig` store), light colour scheme, at 320, 375, 390, 600, 768, 1022 and 1024/1280px.

- **A1, A2, A3, A4 fixed.** Values in the Status column are `getBoundingClientRect`. "Try a Brompton" now sits at y=409 on a 375x812 window (was 824). No horizontal scroll from 320 to 1022px. At 1024 and 1280px the banner (500px tall, full width), map (400px tall) and 32px gutter are as before.
- **A5 left (decided).**
- **1023px measured at 1022px.** The browser pane runs at device pixel ratio 1.5, so a "1023px" window is about 1023.3px wide and matches neither storefront-ui's `max-width: 1023px` nor `min-width: 1024px`. In that gap none of the site's phone or desktop rules apply, which is also why the header overflowed sideways at 1023px in Pass A: at 1022px the document is exactly the window width. A real 1023px browser window matches the phone rules. The header note under "Out of scope" is therefore likely an emulation artefact, not a site bug.
