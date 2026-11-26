# BS-3901 — 9-Point AI-Agent Technical Spec (`agent-tech-spec.md`)

> **🎯 Model Fit**: Tier Standard | **Operating Mode**: Scout (Read-Only Product Code; developer grill before the spec)
> **Audience**: AI agents (`/implement-ticket`, `/senior-review`) and developers who need exact file paths, line ranges, interfaces, and Red-Green verifier steps.
> **Not for Jira paste**: The Jira field copy lives in `jira-tech-analysis.md` (one section per file, with "Currently ..., so ..." pairs and modal change bullets).
> **Specification Basis**: Final Agreed Requirements (3 GREEN / 0 RED, no open PO question). The senior-review decisions of 23 Nov 2026 (`.scratch/work/_discussions/2026-11-23-bs-3801-bs-3901-review-findings/notes.md` Q1 to Q4 and Q6, and `review-findings.md` B2) are applied here, plus grill D7 (Send Request width) asked in this run.

Verified against `brompton-vsf` `origin/dev` @ `5ab9b7b6` (fetched 2026-11-25) and BS-3801's base commit `be19b298` on `feature/BS-3801-test-ride-page-shell` (merged into `feature/BS-3901-test-ride-desktop-layout` @ `12b0d47e` at `1d4a19bb`). `7bb3969e` is BS-3801's first commit ("feat(BS-3801): add /find-a-store/test-ride page and wire the testRideFormConfig Bloomreach group") and `be19b298` adds the brand text styles and Send Request hover and press rules (25 Nov 2026). Every line number below is a line of `pages/TestRide/` at `be19b298` (`TestRide.vue` is unchanged since `7bb3969e`). BS-3901's earlier hunks are kept at `.scratch/work/BS-3901/snapshot-2026-11-23/`.

Prototype v1.8 (`online-booking-1.8.html`, content hash `5b1cc6954a9d8be1`) is indicative. Its desktop layout is `.scratch/work/BS-3798/design-inventory-v1.8.md` section 1.9 and section 3 rows 268-270.

---

## 1. Executive Summary
- **Ticket**: `BS-3901` — Request page: `/find-a-store/test-ride` layout and intro Desktop
- **Target Repository**: `brompton-vsf`
- **Verified Against**: branch `dev` @ commit `5ab9b7b6`; BS-3801 base `be19b298`, merged into `feature/BS-3901-test-ride-desktop-layout` (`12b0d47e`) at `1d4a19bb`
- **Dev Total SPs**: `1.5` · **Complexity Tier**: `S`
- **Specification Basis**: Final Agreed Requirements
- **One-sentence outcome**: From 1024 pixels the test-ride request page keeps the hero at full width, centres the heading, intro, model section, and store row in a band whose content is at most 1400 pixels wide, puts the shop cards on the left of the map in two equal columns, and centres the contact section and Send Request in a 45rem column.

`brompton-cornerstone` and `brompton-integrations` stay untouched. This story does not create the route, the page, the Bloomreach settings group, the hero binding, or the page gutter: those are BS-3801 (`7bb3969e`). It does not draw shop cards or a live map (BS-3803), the model picker (BS-3802), or the contact fields (BS-3804).

David Tidy's acceptance criteria saved at 09:09 UTC on 27 Oct 2026 are the requirement: the closest store and the map sit beside each other and are not stacked, the model section, contact details and the submit button keep the stacked order, and the page has no sticky bar and no booking tray. The criteria are silent on widths, so the prototype (indicative) gives the equal columns, the 1400 pixel content cap, and the full-width hero. The developer kept the 1400 pixel cap on 23 Nov 2026 (review Q3 part 2) because 1.8 is the desktop design Product linked (Asitha 21 Oct, David 27 Oct). Product said on 19 Nov 2026, through the developer, that the prototype's "Your test ride request" summary box is not wanted (grill D4).

---

## 2. System Invariants & Cross-System Contracts

1. **Find a Store's shared list stays on Find a Store**: `useStoreFinder` writes the filtered list to the `ssrRef` key `sf_results`, the Nuxt 2 value carried from the server render into the browser. Its only page caller is `StoreFinder.vue`. This page must not call `useStoreFinder()`; BS-3801's import test already refuses it.
   - Evidence: `brompton-vsf` @ `d2a7a8fb` — `composables/useStoreFinder/index.ts:18`; `pages/StoreFinder/StoreFinder.vue:134`
2. **The store-page test-ride button stays on its overlay**: the click opens the overlay on that store page and pushes `cta_click`, then `test_ride_cta_click`. It does not change the route.
   - Evidence: `brompton-vsf` @ `d2a7a8fb` — `components/brompton/molecules/StoreFinderDetails/StoreFinderDetails.vue:76` and `:165-170`
3. **Find a Store's booking tray stays in its map column**: `StoreFinderBTRF` is mounted only inside Find a Store. This page mounts no tray and no sticky bar.
   - Evidence: `brompton-vsf` @ `d2a7a8fb` — `pages/StoreFinder/StoreFinder.vue:80`
4. **Find a Store keeps its own column width**: from `for-desktop` the finder is a row whose list is 25rem, then 30rem from 1200 pixels. `$desktop-min` is 1024 pixels. This story does not edit `StoreFinder.scss` and does not copy its widths.
   - Evidence: `brompton-vsf` @ `d2a7a8fb` — `pages/StoreFinder/StoreFinder.scss:11-37`; `node_modules/@storefront-ui/shared/styles/helpers/_breakpoints.scss:4` and `:16`
5. **The banner swaps its two pictures at 1024 pixels by itself**: PageHero renders `.page-hero__desktop-img.desktop-only` when `desktopImage` is set and `.page-hero__mobile-img.smartphone-only` when `mobileImage` is set. Both images load lazily unless `imageHighFetchPriority` is true, which sets `fetchpriority="high"` and drops `loading="lazy"`. BS-3801 fills both slots from one picture and mounts the banner only when that picture has a URL (`BS-3801#C3`).
   - Evidence: `brompton-vsf` @ `7bb3969e` — `components/brompton/organisms/PageHero/PageHero.vue:12-28`; `pages/TestRide/TestRide.vue:3-9`
6. **The page root carries no margin and the gutter is padding**: BS-3801 gives the root no margin so PageHero runs edge to edge, and pads the heading, intro, and sections with `--brom-page-gutter` (16px), switching to `--brom-page-gutter-lg` (32px) inside `@include for-desktop`. BS-3801 also sets the brand text styles (`&__heading`, `&__intro`, `&__section-heading`) and styles Send Request in Brompton Blue (`#002FA7`, held once in `--test-ride-submit-blue`) with white uppercase Bilo Medium text, keeping blue on hover with the shared light grey shadow and flat blue on press with no underline or ripple, centred by `align-self: center` at the window width less two gutters. Every element is `box-sizing: border-box`, so a `max-width` on a padded element includes its padding.
   - Evidence: `brompton-vsf` @ `be19b298` — `pages/TestRide/TestRide.scss:1-15`, `:17-37`, and `:45-72`; `pages/TestRide/TestRide.spec.ts:198-251`; `assets/styles/_global-styles.scss:1-3` (imported by `assets/styles/_main.scss:4` from `layouts/default.vue:244`); `BS-3801#C1`

---

## 3. Implementation Approach (Ponytail Minimalism Ladder)

| Rung | Finding |
| :--- | :--- |
| 1. History & Sibling Check | David Tidy, 27 Oct 2026 09:09 UTC, put the closest store and the map beside each other. `BS-3801#C1` (as changed on 25 Nov 2026) fixes the page root order, the empty `#test-ride-map` inside `#test-ride-closest-store`, the margin-free root, the gutter padding, the brand text styles, and Send Request's `#002FA7` base, hover, and press rules (`be19b298`). `BS-3801#C3` fills both banner slots from `testRideFormConfig.heroImage` (grill D2). Grill D1 and Product (D4) drop the summary box. Review Q1 to Q4 and Q6 (23 Nov 2026) settle the split, the full-bleed hero, the gutter, the 1400 pixel cap, and the tests. |
| 2. Wiki → Graph → Code | `.wiki/domain/find-a-store.md` and `.wiki/domain/page-surfaces.md` record the 1024 pixel row on Find a Store and the banner's two picture slots. Re-read at `7bb3969e`: `pages/TestRide/` is BS-3801's commit, and the Find a Store files are unchanged from `d2a7a8fb`. |
| 3. Existing Composable / Service | None needed. The page is layout only; BS-3801 owns every read. |
| 4. Platform Native | `@include for-desktop` is `min-width: 1024px`, the same switch Find a Store and PageHero use. No JavaScript breakpoint. PageHero's existing `imageHighFetchPriority` prop gives the eager banner load. |
| 5. Installed Package | No new package. `sass` and `postcss` are not in `package.json`, so the stylesheet tests read the SCSS as text (review Q4). |
| 6. Minimal Extension | Classes on the page BS-3801 created, one wrapper `div` around `#test-ride-map`, one empty card cell, one prop on PageHero, and rules in the page's own stylesheet. |
| 7. New Logic (only if needed) | None. |

**Chosen approach**: add the class `test-ride__band` to the three sections, and leave the banner and Send Request without it. The heading and intro join the band through the stylesheet instead of a class (Decided by developer, 2026-11-22 (D6, "Stylesheet selector")): the band rule's selector list is `&__heading, &__intro, &__band`. A class on the heading or intro would turn BS-3801's first page test red, because it builds its expected list from each child's full `className` (`pages/TestRide/TestRide.spec.ts:50`). From 1024 pixels the band is `width: 100%`, `max-width: calc(1400px + 2 * var(--brom-page-gutter-lg))`, and centred with automatic side margins. The `calc` keeps the content at 1400 pixels with BS-3801's 32 pixel gutter padding outside it (review Q3, decided by developer, 23 Nov 2026), because `border-box` would otherwise count the padding inside the cap. The `width: 100%` matters: the page root is a flex column, and a flex item with automatic cross-axis margins shrinks to its content unless it has a width. Below 1400 pixels plus two gutters the band fills the window and the gutter padding still insets the content. The band rules go after `&__heading` in the file, so their automatic side margins win over the heading's `margin` shorthand at `TestRide.scss:18`.

Inside `#test-ride-closest-store`, below its `h2`, wrap `#test-ride-map` in `.test-ride__store-row` and add `#test-ride-store-cards.test-ride__store-cards` after it. Below 1024 pixels the row is a plain block, so the map sits above the empty card cell. From 1024 pixels the row is a flex row with equal `flex: 1 1 0` children, `min-width: 0`, a `2rem` gap, and `order: -1` on the card cell, so the cards sit on the left. The row takes the flex default `align-items: stretch` without writing it (review N2). The map element keeps BS-3801's class and id, so BS-3803 still binds its map to `#test-ride-map`.

**Contact and Send Request width (D5, D7)**: Product dropped the summary box, so from 1024 pixels `#test-ride-contact` also carries `test-ride__band--narrow`, whose `max-width` is `calc(45rem + 2 * var(--brom-page-gutter-lg))`, so its fields have 45rem of content (Decided by developer in grill, 2026-11-22 (D5)). Send Request carries neither band class (Decided by developer in grill, 2026-11-23 (D7, "Own rule, no band")): BS-3801's `&__submit` desktop block gains `max-width: 45rem`, so the button stays centred by `align-self: center` and lines up with the 45rem contact content. If it kept the band classes, the band's `width: 100%` would replace BS-3801's inset width and the button would run 64 pixels wider than the contact fields.

**Banner load (review N8, Decided by developer, 2026-11-23 (Q6))**: pass `image-high-fetch-priority` to PageHero in `TestRide.vue`. From 1024 pixels the banner is the full-width image above the fold, so it should load eagerly with high priority rather than lazily.

---

## 4. Exact Files to Modify & Create

All three files were created by BS-3801 in `7bb3969e` and styled in `be19b298` (`BS-3801#C1`). `feature/BS-3901-test-ride-desktop-layout` carries BS-3901's commit `12b0d47e` and merges `be19b298` at `1d4a19bb`.

### Modify
| File | Change | Preserve |
| :--- | :--- | :--- |
| `pages/TestRide/TestRide.vue` | Pass `image-high-fetch-priority` to PageHero at lines `3-9` (review N8). Add `test-ride__band` to `section#test-ride-model` (line `12`), `section#test-ride-closest-store` (line `15`), and `section#test-ride-contact` (line `19`), and `test-ride__band--narrow` to `#test-ride-contact` (D5). The heading and intro get no new class (D6). Send Request (lines `22-28`) gets no new class (D7). Inside `#test-ride-closest-store`, below its `h2`, wrap `#test-ride-map` (line `17`) in `div.test-ride__store-row` and add `div#test-ride-store-cards.test-ride__store-cards` after it. | `BS-3801#C1` as written: PageHero first, its `v-if` and four image props, the order of the page root, each section's `h2`, `#test-ride-submit` with `type="button"` and class `sf-button test-ride__submit` as the last child. The `copy`, `heroImageUrl`, and `heroImageAlt` computeds and the `useMeta` call. `#test-ride-map`'s id and `test-ride__map` class. |
| `pages/TestRide/TestRide.scss` | Add `max-width: 45rem` inside `&__submit`'s existing `@include for-desktop` block (lines `69-71`, D7). After the `&__heading` rule, add the `&__heading, &__intro, &__band` band rule, `&__band--narrow`, `&__store-row`, `&__store-row > *`, and `&__store-cards`, each inside `@include for-desktop`. | BS-3801's margin-free `.test-ride` root (lines `1-3`), the gutter padding rule (lines `5-15`), brand text styles on `&__heading`, `&__intro`, `&__section`, and `&__section-heading` (lines `17-37`), `&__map` (`width`, `min-height`, background), and `&__submit`'s `--test-ride-submit-blue`, `align-self`, `width`, `margin-bottom`, base colour, `&:hover`, and `&:active` rules (lines `45-67`). No `height: 300px`, `25rem`, or `30rem`. |
| `pages/TestRide/TestRide.spec.ts` | Add a `describe('desktop layout (BS-3901)')` block with T1 to T5 and S1 to S5 (section 9) after the last test, reusing `mountTestRide` and `createTestRideFormConfigMock()`. | BS-3801's 18 tests at lines `46-251`, including the root-margin, brand text style, and Send Request base, hover, and press stylesheet tests. |

```vue
<!-- pages/TestRide/TestRide.vue: what this story adds; everything else is BS-3801#C1 -->
<PageHero
  v-if="heroImageUrl"
  :mobile-image="heroImageUrl"
  :desktop-image="heroImageUrl"
  :mobile-image-alt="heroImageAlt"
  :desktop-image-alt="heroImageAlt"
  image-high-fetch-priority
/>
<h1 class="test-ride__heading">…</h1>   <!-- unchanged: joins the band by selector (D6) -->
<div class="test-ride__intro">…</div>   <!-- unchanged: joins the band by selector (D6) -->
<section id="test-ride-model" class="test-ride__section test-ride__band">…</section>
<section id="test-ride-closest-store" class="test-ride__section test-ride__band">
  <h2 class="test-ride__section-heading">…</h2>
  <div class="test-ride__store-row">
    <div id="test-ride-map" class="test-ride__map" />
    <div id="test-ride-store-cards" class="test-ride__store-cards" />
  </div>
</section>
<section id="test-ride-contact" class="test-ride__section test-ride__band test-ride__band--narrow">…</section>
<button id="test-ride-submit" type="button" class="sf-button test-ride__submit">…</button>   <!-- unchanged (D7) -->
```

```scss
// pages/TestRide/TestRide.scss, inside .test-ride { … }, after &__heading
  &__heading,
  &__intro,
  &__band {
    @include for-desktop {
      width: 100%;
      max-width: calc(1400px + 2 * var(--brom-page-gutter-lg));
      margin-left: auto;
      margin-right: auto;
    }
  }

  &__band--narrow {
    @include for-desktop {
      max-width: calc(45rem + 2 * var(--brom-page-gutter-lg));
    }
  }

  &__store-row {
    @include for-desktop {
      display: flex;
      flex-direction: row;
      gap: var(--brom-spacer-lg);
    }
  }

  &__store-row > * {
    @include for-desktop {
      flex: 1 1 0;
      min-width: 0;
    }
  }

  &__store-cards {
    @include for-desktop {
      order: -1;
    }
  }

// BS-3801's &__submit, desktop block (lines 69-71) gains one line (D7)
    @include for-desktop {
      width: calc(100% - 2 * var(--brom-page-gutter-lg));
      max-width: 45rem;
    }
```

`--brom-spacer-lg` is `2rem` and `--brom-page-gutter-lg` is 32px (`assets/styles/variables/_layout.scss:8,17`). `flex: 1 1 0` sets a zero basis, which overrides `&__map`'s `width: 100%`, so the two cells stay equal at every width from 1024 pixels.

### Create (if any)
| File | Purpose | Follows |
| :--- | :--- | :--- |
| None | The page, its stylesheet, and its spec are created by BS-3801. | Not applicable |

Leave these files unchanged: `pages/StoreFinder/StoreFinder.vue`, `pages/StoreFinder/StoreFinder.scss`, `StoreFinderDetails.vue`, `StoreFinderMap.vue`, `StoreFinderBTRF.vue`, `composables/useStoreFinder/index.ts`, `components/brompton/organisms/PageHero/PageHero.vue`, `components/brompton/organisms/PageHero/PageHero.scss`, `components/cms/page/PageHero.vue`, `nuxt.config.js`, `types/bloomreach/VueStorefrontConfigBR.ts`, `stores/bloomreachVsfConfig.ts`, `composables/useBloomreachVsfConfig/index.ts`, and `layouts/default.vue`.

### Key contracts (interfaces, `ssrRef` keys, env mappings)
- Page shell: consumed as `BS-3801#C1`, including the margin-free root, the gutter padding, the brand text styles, and Send Request's `#002FA7` base, hover, and press rules (`be19b298`). This story adds classes, one wrapper, and one PageHero prop; it moves no element and adds no read.
- Below-1024px rules (`BS-3801#C1` as changed on 26 Nov 2026, `54241cd7` on `origin/feature/BS-3801-test-ride-page-shell`; this branch does not yet contain `d43cbe18` or `54241cd7`): all of them sit inside `for-mobile` (`max-width: 1023px`, storefront-ui `_breakpoints.scss:11-15`), while every rule this story adds sits inside `for-desktop` (`min-width: 1024px`, `:16-20`). The two media queries cannot match together, so they never meet at 1023 or 1024 pixels. The root's `width: 100%; max-width: 600px; margin: 0 auto`, the `::v-deep .page-hero` 16:10 box, and the map's `width: auto`, negative gutter margin, `min-height: 0` and `aspect-ratio: 1 / 1` stop at 1023 pixels. From 1024 pixels the root has no width cap and no margin, so this story's `__band` 1400 pixel cap, the store row, the 45rem contact column, and Send Request's `max-width: 45rem` are unchanged, and the map keeps `width: 100%` and its 400 pixel minimum height as a flex cell. Below 1024 pixels this story adds no rule, the store row is a plain block, and the map's negative margin sits inside the row's wrapper, which is a block child of the section padding, so the map still reaches the column edges. Checked by reading both stylesheets with `git show` on 25 Nov 2026 (`1d4a19bb` and `54241cd7`); no clash and no change to this story's spec. Merge note: BS-3801's change touches the first lines of `.test-ride`, a new block after the root, and `&__map`, and this story edits after `&__heading` and in `&__submit`, so the hunks are separate; both specs append cases to `TestRide.spec.ts`, which is the likely textual conflict when #1831 merges.
- Hero picture: consumed as `BS-3801#C3`. The banner stays outside the band so it runs the full window width.
- `sf_results` (`composables/useStoreFinder/index.ts:18`): not written by this page.
- `NUXT_ENV_STORE_FINDER_ENABLED`: no new read. The route stays `BS-3801#C2`.

### Cross-story contracts

| ID | Provides | Consumers | Contract |
| :--- | :--- | :--- | :--- |
| C1 | `.test-ride__store-row` containing `#test-ride-map` and then `#test-ride-store-cards`, inside `#test-ride-closest-store` in `pages/TestRide/TestRide.vue` | BS-3803 | The section heading stays outside the row. The map cell comes first in the markup. Below 1024 pixels the cards sit under the map. From 1024 pixels the two cells share the width equally and `order: -1` puts the cards on the left. The card cell is empty until BS-3803 mounts `TestRideStoreList` in it. This story sets no map height and no zoom. Note for BS-3803 (review N4, 23 Nov 2026): from 1024 pixels the DOM order (map, then cards) differs from the screen order (cards, then map), so keyboard and screen-reader order differ from what is seen (WCAG 1.3.2 and 2.4.3); BS-3803 settles that when it fills the card cell, and this story changes no DOM order. |
| C2 | Width of `#test-ride-contact` and `#test-ride-submit` from 1024 pixels in `pages/TestRide/TestRide.vue` | BS-3804 | `#test-ride-contact` carries `test-ride__band test-ride__band--narrow`: 45rem of content, BS-3801's 32 pixel gutter padding outside it, centred (D5). Send Request carries no band class and is capped at `max-width: 45rem` by its own `&__submit` rule, so it lines up with the contact content (Decided by developer in grill, 2026-11-23 (D7)). `TestRideRequestContact` lays out its own field rows inside that width (BS-3901 grill D3) and sets no width of its own. Below 1024 pixels both are full width less BS-3801's gutter. |

---

## 5. Technical Blockers & Story Dependencies
| Item | Status | Impact |
| :--- | :--- | :--- |
| Open product questions | Resolved | Product dropped the summary box on 19 Nov 2026 (D4, relayed by the developer). |
| Review decisions (23 Nov 2026) | Resolved | Q1 split, Q2 full-bleed hero and Q3 gutter landed in BS-3801's `7bb3969e`; Q3 cap, Q4 tests, Q6 nits, and B2 are this spec. D7 settled Send Request's width. |
| `pages/TestRide/` base | Delivered in `7bb3969e` and `be19b298` (`BS-3801#C1`, `#C3`) | BS-3801 is pushed on `feature/BS-3801-test-ride-page-shell` (PR #1830) and merged into `feature/BS-3901-test-ride-desktop-layout` (`12b0d47e`) at `1d4a19bb`. PR #1831 targets `feature/BS-3801-test-ride-page-shell` (Q5) and retargets to `dev` once PR #1830 merges. |
| Hero picture in Bloomreach | Asitha adds `heroImage` (BS-3801 section 5) | Until the field exists and an editor fills it, BS-3801 mounts no banner, so QA sees no hero at any width. This story's layout is unaffected. |
| BS-3803 cards and map | Later fill (`BS-3901#C1`) | **Assumption**: if this story merges first, the card cell is empty from 1024 pixels and the grey map box takes the right half of the row. |
| BS-3802 and BS-3804 | Later fill | They fill `#test-ride-model` and `#test-ride-contact`, which keep their band classes and stay outside the row. |
| BS-3808 Test ride bar | Already kept off this address | Nothing to mount or hide here. |

---

## 6. Blast Radius & 11 Storefronts
- **Shared callers**: none. Every edit is in `pages/TestRide/`, which only the `test-ride-request` route renders (`BS-3801#C2`). The styles are scoped to the page component. PageHero's file is untouched; this page only passes an existing prop. Find a Store and the store page are untouched.
- **Locking tests**: see section 9. BS-3801's page tests stay green because this story moves no element, changes no text, and adds no margin to the root.
- **11 storefronts**: Belgium, France, Germany, Global, Italy, Japan, Netherlands, Singapore, Spain, United Kingdom, and United States (`types/storefront/index.ts:1-13`). The layout is the same CSS on every host, on the unprefixed path (`i18n.config.ts:4`, `strategy: 'no_prefix'`). Markets differ only in what BS-3801 reads: a market whose editor has not filled `heroImage` has no banner, so the heading is the first thing under the header at every width.
- **Env mapping trap**: no new `NUXT_ENV_*` key.

---

## 7. CMS / Env / Config Dependencies
| Dependency | Owner action | Fallback if missing |
| :--- | :--- | :--- |
| `testRideFormConfig.heroImage` (`BS-3801#C3`) | Asitha adds the field; editors fill it per market. | No banner at any width; the band starts at the heading. |
| Heading, intro, section headings, Send Request label | BS-3801 reads them with inline fallbacks. | BS-3801's code fallbacks. This story adds no copy. |
| `NUXT_ENV_STORE_FINDER_ENABLED` | Owned by BS-3801. | The route is absent and this layout is not served. |

---

## 8. Security / PII / GDPR
- **PII touched?** No. The layout collects no name, email, or phone and renders no dealer email.
- **GTM / analytics**: no `dataLayer` push. BS-3801's banner has no link props, so PageHero's `cta_click` cannot fire here.
- **Cookies / consent**: no new cookie.
- **Secrets**: no new credential or endpoint.

---

## 9. Verifier Loop, Locking Tests & QA Smoke Plan

### Red-Green Verifier Loop (`/implement-ticket`)
1. **Baseline Green**: on `feature/BS-3901-test-ride-desktop-layout` at `7bb3969e`, run `pages/TestRide/TestRide.spec.ts` and the locking specs below.
2. **Red**: add T1 to T5 and S1 to S5. Each fails on BS-3801's markup and stylesheet, which have no band, row, card cell, priority prop, or desktop row rules.
3. **Green**: add the classes, the row, the prop, and the SCSS until the spec and the linter pass.
4. **Mutation check**: revert each added class, the prop, and each contract declaration (`display: flex`, `min-width: 0`, `order: -1`) in turn; the test named in the table must fail. These have no Jest oracle and are covered by the manual checklist rows at 1024 and 1280 pixels instead (review Q4, decided by developer, 23 Nov 2026): the band's `width: 100%`, both `max-width` caps on the band and the narrow column, the automatic side margins, `&__submit`'s `max-width: 45rem`, `flex-direction: row`, `gap`, and `flex: 1 1 0`. Jest applies no layout or media query, and no `sass` or `postcss` dependency is added to compile the stylesheet.
5. **Regression**: re-run the locking specs.

Stylesheet tests S1 to S3 scope each declaration to its own rule and its `for-desktop` block (review Q4). A proposed helper for the `describe` block:

```ts
const desktopDeclarationsOf = (selector: string) => {
  const scss = readFileSync(resolve(__dirname, 'TestRide.scss'), 'utf8');
  const ruleStart = scss.indexOf(`${selector} {`);
  const desktopStart = scss.indexOf('@include for-desktop {', ruleStart);

  expect(ruleStart).toBeGreaterThan(-1);
  expect(scss.slice(ruleStart, desktopStart)).not.toContain('}');
  return scss.slice(desktopStart, scss.indexOf('}', desktopStart));
};
```

The `not.toContain('}')` line fails if the rule has no `for-desktop` block of its own, so a declaration moved out of the block, or into another selector's block, turns the test red.

### Unit test cases to add or update

| ID | Spec file | Scenario and exact input | Oracle | Target mutant killed |
| :--- | :--- | :--- | :--- | :--- |
| T1 | `pages/TestRide/TestRide.spec.ts` | Mount with `testRideFormConfig: null` | `#test-ride-closest-store` contains its `h2`, then `.test-ride__store-row`; the row has exactly two children, `#test-ride-map` then `#test-ride-store-cards`, and `row.children[1].classList.contains('test-ride__store-cards')` is `true` (review B2) | Row wrapper removed, card cell removed, cards placed before the map, another section moved into the row, or `test-ride__store-cards` removed from the card cell |
| T2 | `pages/TestRide/TestRide.spec.ts` | Mount with `testRideFormConfig: null` | `#test-ride-model`, `#test-ride-closest-store`, and `#test-ride-contact` each have class `test-ride__band`; `#test-ride-submit` does not (D7). The heading and intro join the band by selector, and S5 checks them (D6) | `test-ride__band` removed from any one of the three sections, or added to Send Request |
| T3 | `pages/TestRide/TestRide.spec.ts` | Mount with `createTestRideFormConfigMock()` (`heroImage.cdnImage` `https://cdn.example/hero.jpg?w=1&h=2`, `imageAlt` `Folding bike`) | PageHero's root, the first child of the page root (BS-3801's banner test), has no `test-ride__band` class (review N1, N5) | Banner given the band class, so the hero stops at the band width |
| T4 | `pages/TestRide/TestRide.spec.ts` | Mount with `testRideFormConfig: null` | `#test-ride-contact` has `test-ride__band--narrow`; `#test-ride-model`, `#test-ride-closest-store`, and `#test-ride-submit` do not (D5, D7) | Narrow modifier removed from contact, or added to the model section, the store section, or Send Request |
| T5 | `pages/TestRide/TestRide.spec.ts` | Mount with `createTestRideFormConfigMock()` | `.page-hero__desktop-img` and `.page-hero__mobile-img` each have `fetchpriority="high"` and no `loading` attribute (review N8) | `image-high-fetch-priority` removed from PageHero in `TestRide.vue` |
| S1 | `pages/TestRide/TestRide.spec.ts` | `desktopDeclarationsOf('&__store-row')` | Contains `display: flex` | `display: flex` deleted from `&__store-row`, or moved out of its `for-desktop` block, so the map and the card cell stack at every width |
| S2 | `pages/TestRide/TestRide.spec.ts` | `desktopDeclarationsOf('&__store-row > *')` | Contains `min-width: 0` | `min-width: 0` deleted, so BS-3803's content can push the columns off equal widths |
| S3 | `pages/TestRide/TestRide.spec.ts` | `desktopDeclarationsOf('&__store-cards')` | Contains `order: -1` | `order: -1` deleted or moved into `&__map`, so the cards sit right of the map |
| S4 | `pages/TestRide/TestRide.spec.ts` | Read the stylesheet as text | Contains none of `25rem`, `30rem`, or `height: 300px` | Find a Store's list width or BS-3803's map height copied in |
| S5 | `pages/TestRide/TestRide.spec.ts` | Read the stylesheet as text; take the selector list of the rule that holds `max-width: calc(1400px` | The list contains `&__heading`, `&__intro`, and `&__band` (D6) | `&__heading` or `&__intro` removed from the band rule, so the heading and intro run wider than the band |

### Locking tests (must stay green)
| Spec file | What it asserts today |
| :--- | :--- |
| `pages/TestRide/TestRide.spec.ts` (BS-3801, lines `46-251`) | Page root order with Send Request last, section headings and fallbacks, the tab title, the forbidden imports, the banner filled from `heroImage`, markup rendered as text, the margin-free root, the brand text styles, and Send Request's `#002FA7` base, hover, and press rules |
| `components/brompton/molecules/StoreFinderDetails/StoreFinderDetails.spec.ts` | Book a Test Ride button and its `cta_click` then `test_ride_cta_click` pushes |
| `components/brompton/molecules/StoreFinderBTRF/StoreFinderBTRF.spec.ts` | Overlay visibility and close actions |
| `components/brompton/molecules/StoreFinderMap/StoreFinderMap.spec.ts` | `#store-finder-map` and the map constructor |
| `components/brompton/organisms/PageHero/PageHero.spec.ts` | Heading, marketing text, and `desktop-only` controls |
| `tests/unit/composables/useStoreFinder/useStoreFinder.spec.ts` | `measure: 'mi'`, `radius: 300`, and the cached nearby response |

### QA smoke (human)
- [ ] Happy path: with Find a Store switched on, open `/find-a-store/test-ride` on the UK shop at 1280 pixels. The heading, intro, model section, and store row run the window width with a 32 pixel gutter each side, with the empty card cell on the left and the grey map box on the right at equal widths. Contact details sit in a centred column 45rem wide, and Send Request below them is the same width and lines up with them. Send Request is last and sends nothing.
- [ ] Wide window: at 1600 pixels the content of the heading, intro, model section, and store row is 1400 pixels wide and centred.
- [ ] Breakpoint: at 1023 pixels the page is one column with a 16 pixel gutter and the map box is above the card cell; at 1024 pixels the row appears Once the BS-3801 column change is merged in, at 1023 pixels the page is also a centred column at most 600 pixels wide with a square map, and at 1024 pixels the column cap, the square map and the 16:10 banner are gone.
- [ ] Hero: once an editor has filled `heroImage` on a test channel, the banner's left edge is at x=0 and its width equals the window width at 1024 and 1280 pixels, and the browser's network panel shows the wide image requested with high priority. Without it there is no hero, which is BS-3801's behaviour.
- [ ] Untouched regression: `/find-a-store` keeps its 25rem list from 1024 pixels and 30rem from 1200 pixels, Book a Test Ride on a store page still opens the overlay, and the request page has no sticky bar and no booking tray.

### Postman (if API/payload changes)
- No API or payload change.

---

## How to Defend This in Refinement
- **Why this approach**: BS-3801 already builds the page, the copy, the hero, and the page gutter. This story only decides how those blocks sit on a wide window, using the 1024 pixel switch Find a Store already uses, so it is classes, one prop, and one stylesheet.
- **Alternatives rejected**: copying Find a Store's 25rem list would leave a narrow card column beside a wide map, and the prototype David linked shows two equal columns. Putting the hero inside the band would stop the picture short of the window edge. A plain `max-width: 1400px` on a padded element would shrink the content to 1336 pixels, because every element is `border-box`. Giving Send Request the band classes would let the band's width override BS-3801's inset, and the button would overhang the contact fields. Compiling the SCSS in Jest would add a dependency for three checks, so only the contract declarations are locked and the widths are checked by hand.
- **Invariants protected**: Find a Store keeps its search, its list width, and its map. The store-page booking overlay stays on the store page. The shared store list is never written from this page, the page pushes no analytics event, and the root keeps no margin so the hero stays full-bleed.
