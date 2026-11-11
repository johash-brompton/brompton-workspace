# BS-3901 — 9-Point AI-Agent Technical Spec (`agent-tech-spec.md`)

> **🎯 Model Fit**: Tier Standard | **Operating Mode**: Scout (Read-Only Product Code)
> **Audience**: AI agents (`/implement-ticket`, `/senior-review`) and developers who need exact file paths, line ranges, interfaces, and Red-Green verifier steps.
> **Not for Jira paste**: Human-facing Three-Amigos copy lives in `jira-tech-analysis.md` (Tier S).
> **Specification Basis**: Final Agreed Requirements (3 GREEN / 0 RED, no open product questions)

Verified against `brompton-vsf` `origin/dev` @ `5c262cf7` (fetched 2026-11-12; local `HEAD` `0a068e28`, read with `git show origin/dev:<path>`). The first pass on 2026-10-27 read `feature/BS-1461-find-a-store-translations` @ `b2a1d1b6`, whose finder layout matched `dev` @ `0a068e28`. Between `0a068e28` and `5c262cf7`, `git diff --quiet` is clean for both PageHero files, `StoreFinder.vue`, `StoreFinder.scss`, `StoreFinderMap.vue`, `RenderContent.vue`, Bloomreach config and types, `layouts/default.vue`, `nuxt.config.js`, `storefronts.config.ts`, `i18n.config.ts`, `_layout.scss`, and `types/storefront/index.ts`. `useStoreFinder/index.ts` and `StoreFinderDetails.vue` moved, and their citations below are re-read at `5c262cf7`.

The prototype `https://bitmassive.github.io/mockups/online-booking-1.8.html#future/testride` was read on 27 Oct 2026. Prototype measurements below are that file. Code measurements are the commit above.

---

## 1. Executive Summary
- **Ticket**: `BS-3901` — Request page: `/find-a-store/test-ride` layout and intro Desktop
- **Target Repository**: `brompton-vsf`
- **Verified Against**: `origin/dev` @ `5c262cf7` (first pass `b2a1d1b6`, layout files unchanged since)
- **Dev Total SPs**: `1.5` · **Complexity Tier**: `S`
- **Specification Basis**: Final Agreed Requirements
- **One-sentence outcome**: From 1024 pixels, the test-ride request page shows the hero at full width and a centred form no wider than 1400 pixels, with shop cards on the left of the map in two equal columns, while the model section, contact details, and Send Request stay stacked.

`brompton-cornerstone` and `brompton-integrations` stay untouched. This story does not create the route, does not submit the form, and does not draw shop cards or a live map. BS-3801 creates `pages/TestRide/TestRide.vue`. BS-3802 fills the model section. BS-3803 fills the cards and the map. BS-3804 fills contact details.

David Tidy's acceptance criteria saved at 09:09 UTC on 27 Oct 2026 are the requirements. The closest store and the map are aligned beside each other and are not stacked. The hero image, heading, and intro come from the market settings. The page has no sticky bar and no booking tray. A test-ride action on a store page or on Find a Store keeps today's screen. The Technical Analysis field links the 1.8 prototype. The "Your test ride request" summary on that prototype is not in the criteria.

---

## 2. System Invariants & Cross-System Contracts

1. **Find a Store's shared list stays on Find a Store**: `useStoreFinder` writes the filtered list to `ssrRef` key `sf_results`. `ssrRef` is the Nuxt 2 value carried from the server render into the browser. The only production caller is `StoreFinder.vue`. This page must not call `useStoreFinder()`.
   - Evidence: `brompton-vsf` @ `5c262cf7` — `composables/useStoreFinder/index.ts:13-19` and `:56-69`; `pages/StoreFinder/StoreFinder.vue:134`
2. **Randem Retail stays the dealer directory, and this page does not search it**: Store lists come from `GET /distance/nearby` with `radius: 300` and `measure: 'mi'`. Salesforce in this repository only logs in and reads knowledge articles. This layout does not read or write a shop.
   - Evidence: `brompton-vsf` @ `5c262cf7` — `composables/useStoreFinder/index.ts:37-42`; `.wiki/invariants/cross-system-contracts.md`
3. **The Find a Store map click stays on Find a Store**: A popup click calls `router.push` to `/find-a-store/stores/${locationId}` when the route name is not `store-finder-details`. This page must not mount `StoreFinderMap`.
   - Evidence: `brompton-vsf` @ `5c262cf7` — `components/brompton/molecules/StoreFinderMap/StoreFinderMap.vue:52-55` and `:117-120`
4. **The store-page test-ride button stays on the overlay**: The click opens the overlay on that page and pushes `cta_click`, then `test_ride_cta_click` (added by BS-3813). It does not change the route.
   - Evidence: `brompton-vsf` @ `5c262cf7` — `components/brompton/molecules/StoreFinderDetails/StoreFinderDetails.vue:143-148`
5. **The wide and phone pictures swap at 1024 pixels inside the existing banner**: `desktopImage` renders `.page-hero__desktop-img.desktop-only` only when the string is non-empty. `mobileImage` renders `.page-hero__mobile-img.smartphone-only`. Storefront UI hides `.smartphone-only` from 1024 pixels and hides `.desktop-only` below that. This story does not edit that component.
   - Evidence: `brompton-vsf` @ `5c262cf7` — `components/brompton/organisms/PageHero/PageHero.vue:12-25`; `node_modules/@storefront-ui/shared/styles/helpers/_breakpoints.scss:16-29`
6. **Find a Store's column width stays on Find a Store**: From `for-desktop` the finder is a row whose list is 25rem, then 30rem from 1200 pixels. `$desktop-min` is 1024 pixels. This story does not edit `StoreFinder.scss`.
   - Evidence: `brompton-vsf` @ `5c262cf7` — `pages/StoreFinder/StoreFinder.scss:11-38`; `_breakpoints.scss:4` and `:16-18`
7. **Bloomreach settings have no UK English fallback in the loader**: A missing key stays missing. The phone story owns the fallback sentences on the page. This story adds no key.
   - Evidence: `brompton-vsf` @ `5c262cf7` — `composables/useBloomreachVsfConfig/index.ts:35-76`; `types/bloomreach/VueStorefrontConfigBR.ts:125-135` has no test-ride section on this commit

---

## 3. Implementation Approach (Ponytail Minimalism Ladder)

| Rung | Finding |
| :--- | :--- |
| 1. History & Sibling Check | David Tidy, 27 Oct 2026 09:09 UTC, put the closest store and the map beside each other. BS-3801, saved 09:21 UTC, still stacks them and names the hero a standard Bloomreach hero banner. Asitha Navaratne, 21 Oct 10:21, said desktop designs would follow. David linked prototype 1.8 on this story at 09:07 UTC. The summary column, the optional message, and the reschedule line are not in the 09:09 criteria. |
| 2. Wiki → Graph → Code | `.wiki/domain/find-a-store.md` and `.wiki/domain/page-surfaces.md` already record the missing route, the 1024 pixel row on Find a Store, and the hero's two image slots. Re-read on `b2a1d1b6`. `pages/TestRide/` is not on disk. |
| 3. Existing Composable / Service | Reuse the PageHero organism BS-3801 mounts. Pass the same parsed picture into `desktopImage` and `mobileImage`. Do not mount `components/cms/page/PageHero.vue`. Do not call `useStoreFinder` or `StoreFinderMap`. |
| 4. Platform Native | `@include for-desktop` is `min-width: 1024px`. `.desktop-only` and `.smartphone-only` already hide the unused picture. No JavaScript breakpoint. |
| 5. Installed Package | No new package. The map SDK stays with BS-3803. |
| 6. Minimal Extension | Classes on the page BS-3801 creates, plus one `order: -1` inside `for-desktop` so the cards move to the left while the phone column keeps the map above the cards. |
| 7. New Logic (only if needed) | No new module. Stop if `pages/TestRide/TestRide.vue` is absent. |

**Chosen approach**: BS-3801 contract C3 passes `testRideConfig.heroImage` only into `mobileImage` and `mobileImageAlt` with `desktopImage=""`, so from 1024 pixels the phone picture is hidden and the wide window has no hero picture. The criteria name one hero image. Pass that same URL from `getImageUrlFromBR` into `desktopImage` and the same alt text from `getImageAltFromBR` into `desktopImageAlt`. The banner then shows the wide picture from 1024 pixels and the phone picture below it. Wrap the model section, the Closest store section, the contact section, and Send Request in the class `test-ride__band`, and leave the banner outside that class. From 1024 pixels the band is `max-width: 1400px` and centred. Inside Closest store, a row holds `#test-ride-map` and then `#test-ride-store-cards`. The row is a column by default, so the map stays above the cards. From 1024 pixels the row is horizontal, both children share the width equally, and `order: -1` on the cards places them on the left. The prototype's request summary stays out, so contact details use the full band.

Prototype evidence for the numbers, read 27 Oct 2026 from `online-booking-1.8.html`: the 1024 pixel comment says the hero runs the full width and the form is centred up to 1400 pixels, with the cards in the left half. `.screen .bk` sets the two columns equal, and that selector beats a later `.bk` rule that sets the second column to 236 pixels. The markup places the map cell before the card cell. `.bk-cardcell { order: -1 }` sits in the 1024 pixel block, and the comment above that block says the cards stay under the map below 1024 pixels. The four-card map height in that file belongs to BS-3803. This stylesheet does not set it.

---

## 4. Exact Files to Modify & Create

### Modify
| File | Change | Preserve |
| :--- | :--- | :--- |
| `pages/TestRide/TestRide.vue` | Only after BS-3801 has created this file. BS-3801 C3 already reads `testRideConfig.heroImage` with `getImageUrlFromBR` and `getImageAltFromBR`. Pass the same URL to `desktopImage` as well as `mobileImage`, and the same alt to `desktopImageAlt` as well as `mobileImageAlt`. Per BS-3801 C1 the page root order is PageHero, `h1.test-ride__heading`, `div.test-ride__intro`, then the sections, and the heading and intro are not passed into PageHero. Add `test-ride__band` to `h1.test-ride__heading`, `div.test-ride__intro`, `#test-ride-model`, `#test-ride-closest-store`, `#test-ride-contact`, and `#test-ride-submit`. Do not add that class to the banner. Inside `#test-ride-closest-store`, keep the section heading where BS-3801 put it, then add `.test-ride__store-row` containing `#test-ride-map` and then `#test-ride-store-cards`. If BS-3803 has already mounted `TestRideStoreList` in the section, move that component into `#test-ride-store-cards` and leave its props. Keep `#test-ride-submit` as the last child of the page root. Pass no banner link props. | Route, config group, UK English sentences, sanitising, missing-key logs, and the button type `button`. Do not create the file in this story. |
| `pages/TestRide/TestRide.scss` | Add the band, the row, and the desktop `order` rule below. Do not set `height: 300px`. Do not copy `25rem` or `30rem` from Find a Store. Do not edit `PageHero.scss`. | BS-3801's one-column rules below 1024 pixels. The row's default direction is `column`. |
| `pages/TestRide/TestRide.spec.ts` | Update the populated-config case that expects no `.page-hero__desktop-img`. Add the cases in section 9. | UK English fallback, sanitising, and the import refusal BS-3801 added. |

### Create (if any)
| File | Purpose |
| :--- | :--- |
| None | The page, the stylesheet, and the spec are created by BS-3801. |

Leave these files unchanged: `pages/StoreFinder/StoreFinder.vue`, `pages/StoreFinder/StoreFinder.scss`, `StoreFinderDetails.vue`, `StoreFinderMap.vue`, `StoreFinderBTRF.vue`, `composables/useStoreFinder/**`, `components/brompton/organisms/PageHero/PageHero.vue`, `components/brompton/organisms/PageHero/PageHero.scss`, `components/cms/page/PageHero.vue`, `nuxt.config.js`, `types/bloomreach/VueStorefrontConfigBR.ts`, `layouts/default.vue`, and `lang/*.json`.

### Key contracts (interfaces, `ssrRef` keys, env mappings)
- One picture — `testRideConfig.heroImage` (`ImageBR`, optional), stored unsanitized by BS-3801's `load()` (BS-3801#C3). The page already reads it with `getImageUrlFromBR` and `getImageAltFromBR`. That URL goes to both `desktopImage` and `mobileImage`, and that alt to both alt props. When the URL is empty, no picture renders and BS-3801's existing `Logger.error('testRideConfig.heroImage')` fires once. An empty alt renders `alt=""` with no log. Do not add `heroImageDesktop` and do not log a second key.
- Banner contract — an empty string fails `v-if`, so no wide image renders. The classes that swap at 1024 pixels are already on the organism:

```vue
      <nuxt-img
        v-if="desktopImage"
        :src="desktopImage"
        :alt="desktopImageAlt"
        class="page-hero__desktop-img desktop-only"
        :fetchpriority="imageHighFetchPriority ? 'high' : null"
        :loading="!imageHighFetchPriority ? 'lazy' : null"
      />
```

- Page structure this story adds — heading stays outside the row. The card slot is empty until BS-3803 fills it.

```vue
<section id="test-ride-closest-store" class="test-ride__band">
  <!-- section heading stays here, outside the row -->
  <div class="test-ride__store-row">
    <div id="test-ride-map"></div>
    <div id="test-ride-store-cards" class="test-ride__store-cards"></div>
  </div>
</section>
```

- Wide row — `for-desktop` is min-width 1024 pixels. `--brom-spacer-lg` is `2rem` (`assets/styles/variables/_layout.scss:8`). Both row children use `flex: 1 1 0`, so a later 1200 pixel window does not grow one column the way Find a Store grows its list to 30rem.

```scss
.test-ride__band {
  @include for-desktop {
    max-width: 1400px;
    margin-left: auto;
    margin-right: auto;
  }
}

.test-ride__store-row {
  display: flex;
  flex-direction: column;

  @include for-desktop {
    flex-direction: row;
    align-items: stretch;
    gap: var(--brom-spacer-lg);
  }

  > * {
    @include for-desktop {
      flex: 1 1 0;
      min-width: 0;
    }
  }
}

.test-ride__store-cards {
  @include for-desktop {
    order: -1;
  }
}
```

- `sf_results` — `composables/useStoreFinder/index.ts:18`. This page does not write it.
- `#test-ride-submit` — remains `type="button"` and the last child of the page root. The banner is the first content child and has no `test-ride__band` class.
- `NUXT_ENV_STORE_FINDER_ENABLED` — still read only while BS-3801 builds the route. This story adds no `process.env` read.

### Cross-story contracts

| ID | Provides | Consumers | Contract |
| :--- | :--- | :--- | :--- |
| C1 | `.test-ride__store-row` containing `#test-ride-map` and then `#test-ride-store-cards`, inside `#test-ride-closest-store` in `pages/TestRide/TestRide.vue` | BS-3803 | The section heading stays outside the row. The map cell comes first in the markup. Below 1024 pixels the cards sit under the map. From 1024 pixels the two cells share the width equally and `order: -1` puts the cards on the left. The card cell is empty until BS-3803 mounts `TestRideStoreList` in it. This story sets no map height and no zoom. |

---

## 5. Technical Blockers & Story Dependencies
| Item | Status | Impact |
| :--- | :--- | :--- |
| Open product questions | Resolved | None. The 27 Oct 2026 09:09 UTC criteria and the 1.8 prototype row are the build. |
| `pages/TestRide/TestRide.vue` | Depends on BS-3801 | The file is absent on `origin/dev` @ `5c262cf7`, and no remote branch carries it. Stop if it is missing. Do not create the route or the settings group here. |
| BS-3803 cards and map | Later fill | That story mounts the list and its own map on `#test-ride-map`. It should render the list inside `#test-ride-store-cards` so this row can place it. The four-card height and the zoom stay in that story. Do not mount `StoreFinderMap`. |
| BS-3802 and BS-3804 | Later fill | They fill `#test-ride-model` and `#test-ride-contact`. Those sections keep `test-ride__band` and stay outside the row. |
| Request summary on the prototype | Out of this story | `#bkrider > .bk-nudge` is not in the criteria. Contact details stay full width of the band. |
| BS-3799 empty-market message | Does not block | This story's given is a market that has participating stores. |
| BS-3808 Test ride bar | Already kept off this address | Do not mount it. `StoreFinderBTRF` stays at `StoreFinder.vue:80`. `ProductStickyBar` stays on `pages/Product/Product.vue:5`. |

---

## 6. Blast Radius & 11 Storefronts
- **Shared callers**: `PageHero.vue` is mounted by `components/cms/page/PageHero.vue:3` and by every Bloomreach page that uses `vuestorefront:PageHero` (`components/cms/page/RenderContent.vue:40`). Editing the organism would change those heroes. This story only passes props from the test-ride page. `StoreFinder.scss` is scoped to `StoreFinder.vue:198-199`, which serves both `/find-a-store` and `/find-a-store/stores/:id`. `useStoreFinder()` is called from `StoreFinder.vue:134` only.
- **Locking tests**: See section 9. No current spec asserts the finder column width. `PageHero.spec.ts` mounts with a desktop image and does not assert that image's `src`. Leave it green by not editing the organism.
- **11 storefronts**: Belgium, France, Germany, Global, Italy, Japan, Netherlands, Singapore, Spain, United Kingdom, and United States (`types/storefront/index.ts:1-13`).
  - The row is the same CSS on every host. The path stays `/find-a-store/test-ride` with `nuxt-i18n` strategy `no_prefix` (`i18n.config.ts:4`). Each channel still supplies its own picture and sentences through the settings group BS-3801 adds. A missing picture draws no banner image on a wide window or a narrow one. Global keeps the search box hidden because `eCommDisabled` is true (`storefronts.config.ts:178-185`, `Header.vue:22-27`). This stylesheet does not change that.
- **Env mapping trap**: No new `NUXT_ENV_*` key. `nuxt.config.js` has no `env` block (`publicRuntimeConfig` starts at `291`).

---

## 7. CMS / Env / Config Dependencies
| Dependency | Owner action | Fallback if missing |
| :--- | :--- | :--- |
| `testRideConfig.heroImage` (`ImageBR`, BS-3801#C3) | Editors keep the one picture the phone story already asked for. This story shows it in the wide slot from 1024 pixels. | Both image props are empty. BS-3801's `Logger.error('testRideConfig.heroImage')` still fires once. No second log. |
| Alt text on that `ImageBR` | Editors keep the alt text beside that picture. | Both images use `alt=""`. That absence is not a new error log. |
| Heading and intro | Unchanged. Per BS-3801#C1 they render as `h1.test-ride__heading` and `div.test-ride__intro` below the banner, not inside it. This story only adds `test-ride__band` to them. | UK English sentences from BS-3801. |
| Page document at this path | None. Do not mount a Bloomreach page hero, because that wrapper reads a page component rather than the settings group. | Not applicable. |
| `NUXT_ENV_STORE_FINDER_ENABLED` | Owned by BS-3801. No new variable. | The route is absent and this layout is not served. |

---

## 8. Security / PII / GDPR
- **PII touched?** No. The layout collects no name, email, or phone, and it does not render a dealer email.
- **GTM / analytics**: This story pushes no `dataLayer` event. PageHero pushes `cta_click` only from `linkClickHandler` when a banner link is clicked (`PageHero.vue:216-221`). This page still passes no banner link. The layout's existing `customer` event stays as BS-3801 left it (`layouts/default.vue:108-118` and `:175-189`). Do not copy `book_a_test_ride_form`.
- **Cookies / consent**: No new cookie.
- **Secrets**: No new credential and no new public endpoint.

---

## 9. Verifier Loop, Locking Tests & QA Smoke Plan

### Red-Green Verifier Loop (`/implement-ticket`)
1. **Baseline Green**: Run the locking specs in the table below before editing. They pass on `5c262cf7`. `pages/TestRide/TestRide.spec.ts` does not exist until BS-3801 lands. If that file is missing, stop.
2. **Red**: Update `pages/TestRide/TestRide.spec.ts` with the cases below. The populated-config case fails while `desktopImage` is still `""`. The row case fails while `#test-ride-store-cards` is absent.
3. **Green**: Pass the picture into both image props and add the band, the row, and the stylesheet until the spec and the linter pass.
4. **Regression**: Re-run the locking specs. Finder, overlay, map, and PageHero stay green because those files are untouched.

Jest does not apply the Storefront UI media queries. Both images can be in the DOM together. The stylesheet source test locks the rules. A person still checks 1023 and 1024 pixels in a browser.

### Unit test cases to add or update

| Spec file | Scenario and exact input | Oracle | Target mutant killed |
| :--- | :--- | :--- | :--- |
| `pages/TestRide/TestRide.spec.ts` | Mount with `testRideConfig.heroImage` as an `ImageBR` whose URL is `https://cdn.example/wide-hero.jpg` and alt `Folding bike` | `.page-hero__desktop-img.desktop-only` and `.page-hero__mobile-img.smartphone-only` both have that `src` and that `alt`. `.page-hero` is not inside `.test-ride__band`, and `h1.test-ride__heading` and `div.test-ride__intro` carry it. | `desktopImage=""` left from BS-3801, or the banner given `test-ride__band`. |
| `pages/TestRide/TestRide.spec.ts` | Mount the page shell | `#test-ride-map` and `#test-ride-store-cards` are inside `.test-ride__store-row` inside `#test-ride-closest-store`. The map node precedes the cards node. `#test-ride-model`, `#test-ride-contact`, and `#test-ride-submit` are outside the row and carry `test-ride__band`. `#test-ride-submit` is the last child of the page root, with `type` `button`. | Cards placed before the map in the DOM, the row class removed, contact moved into the row, or the button wrapped so it is no longer the last child. |
| `pages/TestRide/TestRide.spec.ts` | Read `pages/TestRide/TestRide.scss` as text | The file contains `@include for-desktop`, `max-width: 1400px`, `flex-direction: row`, `flex: 1 1 0`, `order: -1`, and `gap: var(--brom-spacer-lg)`. It does not contain `25rem` or `height: 300px`. | The desktop row removed, the finder `25rem` column copied in, or the prototype's four-card `height: 300px` added. |
| `pages/TestRide/TestRide.spec.ts` | `testRideConfig` null | No `.page-hero__desktop-img` and no `.page-hero__mobile-img`. `Logger.error` is not called with a second picture key. Mock `useLogger`. | A new required desktop picture field that logs when the one `heroImage` is already missing. |
| `pages/TestRide/TestRide.spec.ts` | Module imports | The page module does not import `useStoreFinder`, `StoreFinderMap`, `StoreFinderBTRF`, `StoreFinder.vue`, or `sendBookTestRideEmail`. | A later edit that reuses the Find a Store map to paint the right-hand column. |

### Locking tests (must stay green)
| Spec file | What it asserts today |
| :--- | :--- |
| `components/brompton/molecules/StoreFinderDetails/StoreFinderDetails.spec.ts` | Book a Test Ride button when both attributes are `TRUE`, its absence when either attribute is missing, and the `cta_click` then `test_ride_cta_click` pushes from BS-3813. |
| `components/brompton/molecules/StoreFinderBTRF/StoreFinderBTRF.spec.ts` | Overlay visibility and close actions. |
| `components/brompton/molecules/StoreFinderMap/StoreFinderMap.spec.ts` | Element `#store-finder-map` and the map constructor. |
| `components/brompton/organisms/PageHero/PageHero.spec.ts` | Heading, marketing text, and `desktop-only` on the controls when the mobile button position is `bar`. |
| `tests/unit/composables/useStoreFinder/useStoreFinder.spec.ts` | `measure: 'mi'`, `radius: 300`, and the cached nearby response. |
| `tests/unit/composables/useStoreFinder/helpers.spec.ts` | Dealer-locator filter, `Level__c` accreditation, and plain distance order since #1821 removed Junction pinning. |

### QA smoke (human)
- [ ] Happy path: With Find a Store switched on, open `/find-a-store/test-ride` on the UK shop at 1024 pixels. The hero picture runs the width of the window, the form is centred and no wider than 1400 pixels, and the shop-card column and the map column are equal, with the cards on the left. Model, contact details, and Send Request stay stacked. Send Request is last and does not email a shop.
- [ ] Narrow window: At 1023 pixels the sections are one column, the map is above the shop cards, and the banner shows the phone picture.
- [ ] Missing picture: On France, while that channel's picture is empty, neither the wide slot nor the phone slot shows an image, and the heading still uses the UK English sentence from BS-3801.
- [ ] Untouched regression: On a store page, Book a Test Ride still opens the overlay. `/find-a-store` still uses its own list width, 25rem from 1024 pixels and 30rem from 1200 pixels. The request summary from the prototype is absent, and there is no sticky bar and no booking tray.

### Postman (if API/payload changes)
- No API or payload change. Do not add a Postman request.

---

## How to Defend This in Refinement
- **Why this approach**: The phone story already draws the banner and the column. From 1024 pixels this story shows that same hero picture in the wide slot and places the shop cards beside the map, because David wrote that pair into the criteria on 27 October and Find a Store already switches at that width.
- **Alternatives rejected**: Find a Store's 25rem list would leave a narrow column beside a wide map, and the prototype David linked uses two equal columns inside a form of 1400 pixels. The criteria name one picture, so the wide slot uses that file. Mounting the content-page banner would read a published page and could bring other blocks onto this address. The criteria name the store, the map, the heading, and the intro, so the request summary beside the contact details waits for its own scenario.
- **Invariants protected**: Find a Store keeps its search, its list width, and its map. The store-page booking panel stays on that page. The shared store list stays on Find a Store. Dealer email and any new analytics event stay off this page.
