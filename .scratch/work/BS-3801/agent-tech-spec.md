# BS-3801 — 9-Point AI-Agent Technical Spec (`agent-tech-spec.md`)

> **🎯 Model Fit**: Tier Standard | **Operating Mode**: Scout (Read-Only Product Code)
> **Audience**: AI agents (`/implement-ticket`, `/senior-review`) and developers who need exact file paths, line ranges, interfaces, and Red-Green verifier steps.
> **Not for Jira paste**: Human-facing Three-Amigos copy lives in `jira-tech-analysis.md` (Tier M).
> **Specification Basis**: Final Agreed Requirements (3 GREEN / 0 RED, A3 withdrawn 21 Oct 2026, phone scope confirmed 27 Oct 2026, developer grill against prototype v1.8 on 18 Nov 2026, no open product questions). Delivery and copy source: the developer's decisions of 22 Nov 2026 in `.scratch/work/_discussions/2026-11-22-bs-3812-critical-update/notes.md` (Q3, Q4, Q6, Q9), recorded as the `BS-3812#C3` contract row.

Verified Codebase: `brompton-vsf` `origin/dev` @ `d2a7a8fb` (fetched 22 Nov 2026). The local branch `feature/BS-3801-test-ride-page-shell` sits at `61bc4263` with the first pass uncommitted in the working tree (`nuxt.config.js` modified, `pages/TestRide/` untracked). `git diff 61bc4263 origin/dev` touches only `StoreFinderDetails.vue`, `.scss`, and `.spec.ts` (BS-1400 address rows, `d06bc739`). None of those is a file this story edits; the diff moved the store-page test-ride click handler to `:165-170`. The wiring files below were read with `git show origin/dev:<path>` at `d2a7a8fb`, and the first-pass files from the working tree. The Bloomreach delivery API was read once for `en-us-msf_dev` on 22 Nov 2026 (`.scratch/work/_discussions/2026-11-22-bs-3812-critical-update/research/2026-11-22-delivery-api-test-ride-config.md`). Randem Retail and Google were not called live.

The 22 Nov 2026 revision follows BS-3812's rewrite. Asitha Navaratne built the Bloomreach field group `VueStorefrontTestRideFormConfig`, which the delivery API returns as `document.testRideFormConfig`, and closed BS-3812 as content-system work with no website code. The `testRideConfig` catalogue and the `useTestRideCopy()` reader this spec used to wait for never existed and never will. Under the house pattern (Q9) this story's wiring step adds the group to the config type, the Pinia store, the loader, and the test mock, and the page writes its own fallback sentence for each field. BS-3801 no longer depends on BS-3812 code, so the wiring step runs now on the same branch and the PR does not wait in draft.

The 23 Nov 2026 revision applies the developer's answers to the senior review of 23 Nov (`review-findings.md`), settled in `.scratch/work/_discussions/2026-11-23-bs-3801-bs-3901-review-findings/notes.md` (Q1, Q2, Q3 part 1, Q5) and not asked again here. The two tickets split: BS-3801 ships one column alone, and BS-3901's hunks leave the working tree before the developer commits it (a byte-identical copy of the three `pages/TestRide/` files is at `.scratch/work/BS-3901/snapshot-2026-11-23/`). The page root loses its margin so the banner runs edge to edge, the page gutter becomes padding on the heading, intro, and sections, and the review fix pass adds one stylesheet test, splits P1, widens W5, and makes `whatToExpectItems` optional. On 23 Nov `origin/dev` was still `d2a7a8fb` and the branch `61bc4263`; the TestRide files were read from the working tree.

The 25 Nov 2026 revision adds the brand text styles. The developer decided that day to follow the Brompton brand toolkit (grill D11 to D14): the title "Try a Brompton" in Brompton Slab at normal weight, the section headings in Bilo at normal weight on the h3 size, the intro in Bilo at 18px, tighter gaps from the existing spacer scale, and Send Request in Brompton Blue (`#002FA7`) with white Bilo Medium text that does not change on hover. The work is page-local: one stylesheet and two stylesheet tests. The built branch `origin/feature/BS-3801-test-ride-page-shell` is at `7bb3969e` (draft PR #1830), and `origin/dev` is `91b8ceff`. `git diff --stat origin/dev 7bb3969e -- assets/styles` is empty, so the tokens below read the same on both. The TestRide files were read with `git show 7bb3969e:<path>` and the tokens with `git show 91b8ceff:<path>`.

The 26 Nov 2026 prototype smoke fix pass makes the page below 1024px follow prototype v1.8's centred 600px column, 16:10 banner and square map (`smoke-findings.md` Pass A, grill "Prototype smoke decisions"). It is stylesheet-only, page-local, and inactive from 1024px. The branch is at `d43cbe18` and `origin/dev` at `5ab9b7b6`.

The 25 Nov 2026 review fix pass for Asitha Navaratne's comment on PR #1831 removes the inner `whatToExpectItems &&` guard in `load()`, its test L4, and the optional mark on the type, and keeps the outer guard for channels without the group (`.scratch/work/_discussions/2026-11-25-bs-3901-asitha-review-comment/notes.md`, Q2 and Q3). The branch is at `be19b298` and `origin/dev` at `5ab9b7b6`.

The first pass (18 Nov 2026, already on the branch) built the route and the page with six page-local sentences and no picture. The 18 Nov grill (`grill-log.md`, nine decisions, none routed to Product) still holds: prototype v1.8 is indicative and the criteria win, the page sets a tab title, Send Request keeps its normal look, and the route replaces the live content pages at this address in eight markets.

---

## 1. Executive Summary
- **Ticket**: `BS-3801` — Request page: `/find-a-store/test-ride` layout and intro Mobile
- **Target Repository**: `brompton-vsf`
- **Verified Against**: `origin/dev` @ commit `d2a7a8fb` for the route and wiring; `origin/dev` @ `91b8ceff` and the branch @ `7bb3969e` for the 25 Nov brand text styles
- **Dev Total SPs**: `3.5` · **Complexity Tier**: `M`
- **Specification Basis**: Final Agreed Requirements
- **Delivery**: One PR against `dev`. The first pass is on the branch; the wiring step follows on the same branch before the developer opens the PR. Nothing waits on another story.
- **One-sentence outcome**: On a phone, a customer opens `/find-a-store/test-ride` and sees the standard hero banner picture running the full window width once an editor fills it, the heading and intro, then one column of Model(s), Closest store, contact details, and Send Request, with nothing after that button except the layout footer.

`brompton-cornerstone` and `brompton-integrations` stay untouched. This shell does not submit a request, email a dealer, or take an enquiry number. Model choices are BS-3802, store search and the map are BS-3803, contact fields are BS-3804, the empty-search message is BS-3799 and BS-3803, the wide layout is BS-3901, and the Bloomreach field group is BS-3812 (delivered in the content system on 20 Nov 2026).

The acceptance criteria David Tidy saved at 09:21 UTC on 27 Oct 2026 are the requirements. They name the hero image as a standard Bloomreach hero banner, take the heading and intro from the VSF config, and stack the form as model(s), closest store and map, contact details, and a submit button. The 21 Oct edit deleted the hire, subscription, and FAQ scenario (A3), and Asitha Navaratne's 21 Oct 10:21 comment ends the page after Send Request.

---

## 2. System Invariants & Cross-System Contracts

1. **Randem is the dealer directory, and this page does not call it**: Store lists come from `useRandem.findNearestStores` with a 300-mile radius. This shell reads and writes no store.
   - Evidence: `brompton-vsf` @ `5c262cf7` — `composables/useStoreFinder/index.ts:37-45`
2. **Shared finder state stays on Find a Store**: `useStoreFinder` keeps its results in `ssrRef` keys, including `sf_results`. `ssrRef` is the Nuxt 2 value carried from the server render into the browser. A second caller would write those same keys. The only production caller is `StoreFinder.vue`.
   - Evidence: `composables/useStoreFinder/index.ts:13-19` (`sf_results` at `:18`); `pages/StoreFinder/StoreFinder.vue:127-134`
3. **Find a Store has no nested page slot**: `pageState` is details only when `route.name === 'store-finder-details'`, so a child route of `store-finder` would render the finder.
   - Evidence: `pages/StoreFinder/StoreFinder.vue:139-141`
4. **The store-page test-ride button stays on the overlay**: The click handler opens the overlay, closes the contact panel, and pushes two click events, the second one added by BS-3813. It does not change the route.
   - Evidence: `brompton-vsf` @ `d2a7a8fb` — `components/brompton/molecules/StoreFinderDetails/StoreFinderDetails.vue:165-170`
5. **Config is per market, loaded once by the layout**: `load()` copies named sections of `vue-storefront/config` for the current channel. HTTP 502 or 503 calls `Logger.warn`, which production drops. Every other failure calls `Logger.error`. Under Jest the log level is `none`.
   - Evidence: `brompton-vsf` @ `d2a7a8fb` — `composables/useBloomreachVsfConfig/index.ts:40-81`; `layouts/default.vue:98` and `:121-126`; `composables/useLogger/index.ts:13-27`
6. **The sanitizer rewrites `&` and drops list tags**: `sanitizeHtmlValue` (`useBloomreachVsfConfig/index.ts:10-19`) uses `sanitize-html` 2.11.0 with the allow-list `b`, `i`, `em`, `strong`, and `a`. It escapes `&` to `&amp;` in text, so an image URL with a query string must not pass through it. It also discards `ul` and `li` and keeps their text, so a rich-text list comes out as plain lines (run locally on 22 Nov 2026 against the delivered `whatToExpectItems` value). For that reason the `whatToExpectItems` line in `load()` uses its own `sanitizeHtml` call with no options, so the sanitize-html 2.11.0 defaults keep `p`, `ul`, `li` and `a` (`href`, `target`) and still strip `<script>` (grill D15, 26 Nov 2026, which replaced D10's explicit list), and `sanitizeHtmlValue` stays unchanged.
   - Evidence: `package.json:86`; `node_modules/sanitize-html/index.js:615-624` (working tree, the one non-`origin/dev` read)
7. **PageHero prints its heading as text and is tall when empty**: `headingText` renders with `{{ }}` and `marketingText` with `v-html`. Both image props are required strings, and each image renders only when its string is non-empty. `.page-hero` has `min-height: 80vh` on phones and `500px` from the desktop breakpoint, so a mounted banner with no picture is an empty block.
   - Evidence: `brompton-vsf` @ `d2a7a8fb` — `components/brompton/organisms/PageHero/PageHero.vue:12-29`, `:33-36`, `:110-125`; `components/brompton/organisms/PageHero/PageHero.scss:9` and `:32-36`
8. **The test ride group can be missing**: On the test CMS on 22 Nov 2026 the delivery API returned `testRideFormConfig` only on `en-us-msf_dev`; the other nine test channels omit the property. The house pattern assigns `document.<group>` straight through, so without a guard the store would hold `undefined`.
   - Evidence: `.scratch/work/_discussions/2026-11-22-bs-3812-critical-update/research/2026-11-22-delivery-api-test-ride-config.md`; `BS-3812#C3`
9. **Each brand font file has one weight, and headings are bold by default**: The site loads `Bilo-Regular`, `Bilo-Medium`, and `Brompton Slab Regular` as separate families, each declared without a `font-weight`, so any weight above normal on them is a bold the browser fakes. The global `h1` to `h3` rules set the family, size, and line height but no weight, so the browser's default bold applies to every heading today. The storefront-ui button style that the page's `sf-button` class reaches defaults to weight 600 and `--c-light-variant` text, not white. No token holds Brompton Blue `#002FA7`; the nearest blue tokens are different colours.
   - Evidence: `brompton-vsf` @ `91b8ceff` — `assets/styles/variables/_typography.scss:1-21` (font faces), `:26-35` (family and weight tokens), `:43` (`--font-size--lg` 18px), `:50-52` and `:68-71` (`--h1-font-size` 32px then 40px, `--h3-font-size` 22px then 24px from 1024px); `assets/styles/_global-styles.scss:62-81`; `assets/styles/variables/_colors.scss:12,16-17,34`; `node_modules/@storefront-ui/shared/styles/components/atoms/SfButton.scss:2-27,60-62` (0.13.6, working tree)

---

## 3. Implementation Approach (Ponytail Minimalism Ladder)

| Rung | Finding |
| :--- | :--- |
| 1. History & Sibling Check | The 27 Oct 2026 09:21 UTC acceptance criteria are the build. BS-3812 delivered the `testRideFormConfig` field group in Bloomreach and wrote no code (`BS-3812#C3`, 22 Nov 2026). Every earlier config group (BS-498, BS-1134, BS-1367, BS-1519) was wired in the PR of the feature that shows it. BS-3901 owns the wide layout. BS-3802, BS-3803, and BS-3804 fill the sections. BS-3808 keeps the new Test ride bar off this URL. |
| 2. Wiki → Graph → Code | `.wiki/domain/find-a-store.md` records the missing route and the catch-all. The config type, store, loader, and mock were re-read at `d2a7a8fb` on 22 Nov 2026; no claim was taken from `.wiki/` unread. |
| 3. Existing Composable / Service | The layout's existing `load()` and `useBloomreachVsfConfigStore`, the PageHero organism for the picture, and `helpers/getImageUrlFromBR.ts:9-32` for the image URL and alt text. Do not call `useStoreFinder()`, `useRandem`, or `StoreFinderMap`. Do not mount the CMS wrapper `components/cms/page/PageHero.vue`, which reads a Bloomreach page component. |
| 4. Platform Native | One sibling `routes.push` inside the existing `NUXT_ENV_STORE_FINDER_ENABLED === 'true'` block, before `sortRoutes`. |
| 5. Installed Package | `sanitize-html` 2.11.0, already imported by the loader, called with its defaults for `whatToExpectItems` only (grill D15). None added. Google Maps stays out of this story. |
| 6. Minimal Extension | The house pattern: one interface, one optional property on `VueStorefrontConfigBR`, one store field, one `storeToRefs` entry, one guarded `load()` assignment, and one mock factory. The page reads each field with an inline `||` fallback, as `CheckoutLogin.vue:699-700` does for its group. |
| 7. New Logic (only if needed) | New page `pages/TestRide/TestRide.vue`, its stylesheet, and its spec. No shared reader and no blank-field log (Q9). |

**Chosen approach, first pass** (decided by developer, 18 Nov 2026, built): Register the sibling route and create the page with a page-local `text(key)` over six constants. The page mounts no PageHero, reads no store, and logs nothing. It renders the heading, the intro, three empty sections, and Send Request in one column.

**Chosen approach, wiring step** (decided by developer, 22 Nov 2026, Q9): Add `testRideFormConfig` to the config type, the Pinia store, the loader, and the mock by the house pattern. The loader stores `null` when a channel's document has no group, copies the group otherwise, and sanitizes `whatToExpectItems.value` with its own `sanitizeHtml` call, so the list tags survive (decided by developer, 22 Nov 2026, grill D10: "Keep list tags"; since 26 Nov 2026 the call uses the sanitize-html defaults, grill D15). The page drops its constant and `text()` and reads three fields from the store (`inlineCardHeading`, `inlineCardBody`, `heading`) with a fallback sentence each, takes the store heading, contact heading, and Send Request label from `$t` keys (`BS-3812#C3`, grill G1, 3 Dec 2026), and binds all six as text. It mounts PageHero first only when `heroImage` gives a URL, passing the same picture and alt to the phone and wide slots (BS-3901 grill D2). The page reads none of the box, intro, CRM, or confirmation fields; BS-3802, BS-3804, and BS-3807 own those.

---

## 4. Exact Files to Modify & Create

### Modify — first pass (built)
| File | Change | Preserve |
| :--- | :--- | :--- |
| `nuxt.config.js` | Inside the flag block at `238-251`, push the `test-ride-request` route below as a sibling of `store-finder`, before `sortRoutes(routes)` at `253`. | Catch-all `/*` at `231-235`. The `store-finder` and `store-finder-details` routes at `239-250`. HTTP cache `matchRoute` at `125-132`. No `process.env` read added. |

```javascript
routes.push({
  name: 'test-ride-request',
  path: '/find-a-store/test-ride',
  component: resolve(__dirname, 'pages/TestRide/TestRide.vue')
});
```

### Create — first pass (built)
| File | Purpose | Follows |
| :--- | :--- | :--- |
| `pages/TestRide/TestRide.vue` | `defineComponent` and `setup()` from `@nuxtjs/composition-api`. Page root children in order: `h1.test-ride__heading`, `div.test-ride__intro`, sections `#test-ride-model`, `#test-ride-closest-store` containing an empty `#test-ride-map`, and `#test-ride-contact`, each headed by an `h2`, then `<button id="test-ride-submit" type="button">` in its normal enabled style with no click handler. No `<br-component>`, no store search, no `dataLayer` push. Browser tab title: `head: {}` and `useMeta(() => ({ title: ... }))`, so the layout's `titleTemplate` (`layouts/default.vue:216`) gives "Try a Brompton \| Brompton UK". No meta description. | `pages/BikeRegistration/BikeRegistration.vue` (`defineComponent` `:199`, `setup()` `:215`); `useMeta` with `head: {}` as in `pages/KlarnaFAQs.vue:20,31` |
| `pages/TestRide/TestRide.scss` | One column at every width. `#test-ride-map` is a sized empty box inside Closest store. No side-by-side rule; that is BS-3901. The review fix pass (below) takes the margin off the page root. | `pages/BikeRegistration/BikeRegistration.scss` |
| `pages/TestRide/TestRide.spec.ts` | P1 to P4 in section 9, updated by the wiring step. | `pages/Register/Register.spec.ts` (page spec) |

### Wiring step — `testRideFormConfig` (same branch, now)
The group shape is the delivery API response on `en-us-msf_dev` (`BS-3812#C3` and BS-3812's field table). The agreed `heroImage` is not in Bloomreach yet; Asitha adds it under exactly that name, and no code change follows when it appears. The store heading, contact heading, and Send Request label are not Bloomreach fields any more: BS-3812 grill G1 (3 Dec 2026) moved them to `$t` keys, so the `lang/*.js` row below replaces the three optional type properties and their `testRideFormConfig` reads. PR 1830 already merged the Bloomreach version, so this is a follow-up change on a new branch.

| File | Change | Preserve |
| :--- | :--- | :--- |
| `types/bloomreach/VueStorefrontConfigBR.ts` | Add `VueStorefrontTestRideFormConfigBR` (code below). `ImageBR` is already imported at line `4` from `./MediaBR` and `RichTextEditorBR` at line `1`. Add `testRideFormConfig?: VueStorefrontTestRideFormConfigBR;` as the last property of `VueStorefrontConfigBR` (`125-135`). | The nine required sections of `VueStorefrontConfigBR` stay required, so `tests/__mocks__/bloomreachVsfConfig.mock.ts` stays assignable. `ImageBR` (`MediaBR.ts:1-7`) stays as it is. |
| `stores/bloomreachVsfConfig.ts` | Import `VueStorefrontTestRideFormConfigBR` in the list at `2-12`. Add `testRideFormConfig: VueStorefrontTestRideFormConfigBR \| null;` to `BloomreachVsfConfigStoreState` (`14-24`) and `testRideFormConfig: null` to `state()` (`27-37`). | Getters at `38-50`. |
| `composables/useBloomreachVsfConfig/index.ts` | Add `testRideFormConfig` to the `storeToRefs` list at `24-34`. After `headerConfig.value = document.headerConfig;` at line `69`, add the guarded assignment below, whose one `sanitizeHtml` call uses the package defaults, which keep `ul` and `li`, for `whatToExpectItems` only (grill D15). | `sanitizeHtmlValue` at `10-19`, byte-identical, and every caller of it. The assignments at `53-69`. The single `axios.get` at `45-48`. The 502/503 warn at `71-76`. |
| `tests/__mocks__/bloomreachVsfConfig.mock.ts` | Export a separate `createTestRideFormConfigMock(): VueStorefrontTestRideFormConfigBR` with the `en-us-msf_dev` values, the agreed `heroImage` filled, and `heroImage.cdnImage` `https://cdn.example/hero.jpg?w=1&h=2` with `imageAlt` `Folding bike`. | `createBloomreachVsfConfigMock()` (`:3`) keeps its nine sections, so the existing `load.spec.ts` strict-equal assertions and the other specs that use it are unchanged. |
| `tests/unit/composables/useBloomreachVsfConfig/load.spec.ts` | Add L1 to L3 (section 9; L4 was removed on 25 Nov 2026). | `should save API response to bloomreachVsfConfig store` and `should set up error if API request fails`. |
| `pages/TestRide/TestRide.vue` | Delete `TEST_RIDE_PAGE_COPY`, `TestRidePageCopyKey`, and `text`. Read `testRideFormConfig` from `useBloomreachVsfConfigStore` with `storeToRefs` (as `BikeRegistration.vue:218`). Add the `copy`, `heroImageUrl`, and `heroImageAlt` computeds below and set the `useMeta` title from `copy.value.heading`. In the template, replace each `v-html="text(...)"` with `{{ copy.<field> }}` text for the three Bloomreach fields and `{{ $t('...') }}` for the store heading, contact heading, and Send Request label, because the fields are plain strings that skip the sanitizer. Mount PageHero (`~/components/brompton/organisms/PageHero`) as the first child of the page root with `v-if="heroImageUrl"`, `:mobile-image` and `:desktop-image` bound to `heroImageUrl`, `:mobile-image-alt` and `:desktop-image-alt` bound to `heroImageAlt`, and no `headingText`, `marketingText`, or call-to-action props. | The first pass's order of heading, intro, sections, and Send Request. No `Logger` call, no `useTestRideCopy`, and no read of `intro`, `box*`, `crmSignup`, `confirmBodyHeading`, or `whatToExpectItems`. |
| `lang/en.js`, `lang/en-US.js`, `lang/en-SG.js`, `lang/de.js`, `lang/fr.js`, `lang/nl.js`, `lang/es.js`, `lang/it.js`, `lang/ja.js` | Follow-up after `BS-3812#C3` moved three headings to `$t` keys (grill G1, 3 Dec 2026). Add `Select your closest store` (sheet v1.9 row 22), `Your contact details` (row 28), and `Send Request` (row 37), with the sheet's translations. `TestRide.vue` calls `$t('Select your closest store')`, `$t('Your contact details')`, and `$t('Send Request')` in place of the three `testRideFormConfig` reads. The English sentence is the key, as BS-3803 does. Check each key against the existing language files first and reuse any that already exist unchanged. | Every existing key and value. |
| `pages/TestRide/TestRide.spec.ts` | Mount with `createTestingPinia` and an `initialState` for `bloomreachVsfConfig`. Update P1 to P4 and add W1 to W5 (section 9). | P4's forbidden-import check. |

```typescript
// types/bloomreach/VueStorefrontConfigBR.ts
export interface VueStorefrontTestRideFormConfigBR {
  inlineCardHeading: string;
  inlineCardBody: string;
  heading: string;
  intro: string;
  box1Heading: string;
  box1Intro: string;
  box2Heading: string;
  box2MultiSelectItem: string[];
  box3Heading: string;
  box3MultiSelectItem: string[];
  crmSignup: string;
  confirmBodyHeading: string;
  whatToExpectItems: RichTextEditorBR;
  // Agreed with Asitha on 22 Nov 2026; not in Bloomreach yet.
  // storeHeading, contactHeading, and sendRequestLabel are `$t` keys now (BS-3812 grill G1, 3 Dec 2026).
  heroImage?: ImageBR;
}
```

```typescript
// composables/useBloomreachVsfConfig/index.ts, after line 69
testRideFormConfig.value = !document.testRideFormConfig ? null : {
  ...document.testRideFormConfig,
  whatToExpectItems: {
    ...document.testRideFormConfig.whatToExpectItems,
    value: sanitizeHtml(document.testRideFormConfig.whatToExpectItems.value)
  }
};
```

The spread copies `heroImage` unchanged, which keeps `&` in its URL (invariant 6). The `whatToExpectItems` call passes no options, so the sanitize-html 2.11.0 defaults apply: they keep `p`, `ul`, `li` and `a` with `href` and `target`, and strip `<script>`, event attributes and `<img>`, so BS-3807 receives the three items as a safe list from whatever the Bloomreach rich text editor produces (grill D15, superseding D10's explicit list; `BS-3812#C3` and `#C6`). `sanitize-html` returns an empty string for a missing value, as `sanitizeHtmlValue` does. The outer `!document.testRideFormConfig ? null :` guard stays, because channels without the group are normal and `load()` runs on every page. There is no inner guard on `whatToExpectItems`: wherever the group exists the field is filled, and an empty rich-text value arrives as `""`, which sanitizes safely (decided by developer, 25 Nov 2026, discussion `2026-11-25-bs-3901-asitha-review-comment` Q2).

```typescript
// pages/TestRide/TestRide.vue, setup()
const { testRideFormConfig } = storeToRefs(useBloomreachVsfConfigStore());

const copy = computed(() => ({
  heading: testRideFormConfig.value?.inlineCardHeading || 'Try a Brompton',
  intro: testRideFormConfig.value?.inlineCardBody || 'Submit this form and the store will contact you to schedule an appointment.',
  modelHeading: testRideFormConfig.value?.heading || 'Which model(s) do you want to try?'
}));
// Template: {{ $t('Select your closest store') }}, {{ $t('Your contact details') }}, {{ $t('Send Request') }}
const heroImageUrl = computed(() => getImageUrlFromBR(testRideFormConfig.value?.heroImage));
const heroImageAlt = computed(() => getImageAltFromBR(testRideFormConfig.value?.heroImage));

useMeta(() => ({ title: copy.value.heading }));
```

Import `getImageUrlFromBR` and `getImageAltFromBR` as `components/cms/page/DuoHeroBanner.vue:12` does. The intro fallback is the criteria's sentence (grill D4); the `en-us-msf_dev` value of `inlineCardBody` is the prototype's "Take a spin, see the fold, and get all your questions answered.", which is editor content.

### Review fix pass — 23 Nov 2026 (same branch, before the commit)
The developer settled every review decision on 23 Nov 2026 (discussion notes Q1, Q2, Q3 part 1, Q5). The first step takes BS-3901's work out of the tree; the rows after it are BS-3801's own fixes.

| File | Change | Preserve |
| :--- | :--- | :--- |
| `pages/TestRide/TestRide.vue`, `TestRide.scss`, `TestRide.spec.ts` | Remove BS-3901's hunks before the developer commits (Q1, decided by developer, 23 Nov 2026): the `test-ride__band` and `test-ride__band--narrow` classes, the `div.test-ride__store-row` wrapper, `#test-ride-store-cards`, every `@include for-desktop` rule except the gutter below, and the `describe('desktop layout (BS-3901)')` block. `#test-ride-map` goes back to being a direct child of Closest store after its `h2`. Copy kept at `.scratch/work/BS-3901/snapshot-2026-11-23/`. | Every BS-3801 line of the snapshot. |
| `pages/TestRide/TestRide.scss` | Delete the root `margin` (Q2, decided by developer, 23 Nov 2026), so PageHero, the root's first child, runs the full window width as CMS heroes do (`components/cms/page/RenderContent.vue:68-72`). Put the page gutter on the heading, intro, and sections as side padding: `--brom-page-gutter` (16px) on phones and `--brom-page-gutter-lg` (32px) inside `@include for-desktop` (Q3 part 1, decided by developer, 23 Nov 2026), the house pattern in `pages/OrderConfirmation/OrderConfirmation.scss:36-63`. The top space moves to the heading's top margin and the bottom space to the button's bottom margin. Code below. | `&__section-heading` and `&__map` as they are. No `max-width` and no side-by-side rule (BS-3901). |
| `pages/TestRide/TestRide.spec.ts` | Split P1 into P1 (order and text) and P1b (no banner, no `img`, no `br-component`; review N6, N3). Widen W5 to all six copy fields (review N2). Add S1 (section 9). | P2 to P4 and W1 to W4. |
| `types/bloomreach/VueStorefrontConfigBR.ts` | Keep `whatToExpectItems` required in **VueStorefrontTestRideFormConfigBR** at line `138`. The 23 Nov pass made it optional (review N5); the 25 Nov review fix pass below reverses that, with the loader guard and the L4 test (discussion `2026-11-25-bs-3901-asitha-review-comment` Q2). | Every other field. |

### Review fix pass — 25 Nov 2026 (Asitha's comment on PR #1831)
Asitha Navaratne asked on PR #1831 whether the `testRideFormConfig` checks are needed, since the other config groups have none. The developer settled it on 25 Nov 2026 (`.scratch/work/_discussions/2026-11-25-bs-3901-asitha-review-comment/notes.md`, Q2 and Q3), and it is not asked again here. The outer guard stays permanently: only `en-us-msf_dev` has the group on the test CMS today, editors fill production channel by channel, and `load()` runs on every page from `layouts/default.vue`, so a channel without the group must store `null` instead of throwing. The inner `whatToExpectItems &&` guard goes, because that field is the "What to expect" list on BS-3807's confirmation panel and is always filled where the group exists. **Accepted risk**: if an editor publishes the group without the field, `load()` throws on that channel, logs one error per page render, and the page shows the same English fallbacks as a channel with no group.

| File | Change | Preserve |
| :--- | :--- | :--- |
| `composables/useBloomreachVsfConfig/index.ts` | In the `testRideFormConfig.value =` assignment (`71-82` at `be19b298`), replace `document.testRideFormConfig.whatToExpectItems && {` with `{`, as in the snippet above. | The outer `!document.testRideFormConfig ? null :` guard, the spread, and the `sanitizeHtml` call (D15 later removes its options). |
| `types/bloomreach/VueStorefrontConfigBR.ts` | `whatToExpectItems?: RichTextEditorBR;` becomes `whatToExpectItems: RichTextEditorBR;` (line `138`). | Every other field, including the four agreed optional ones. |
| `tests/unit/composables/useBloomreachVsfConfig/load.spec.ts` | Delete the test `should load a test ride form config group that has no whatToExpectItems` (`102-113` at `be19b298`, L4). | L1 to L3 and the two original tests. |

**Assumption** (Send Request gutter): Padding on a `<button>` would widen the button itself to the window edge, and C1 keeps the button a direct child of the page root, so the button takes the gutter as a centred width of the window less two gutters. The visible result matches the padding on the other children. Confirm in the fix pass's browser check; if the developer prefers another way, only `&__submit` changes.

```scss
// pages/TestRide/TestRide.scss, review fix pass
.test-ride {
  display: flex;
  flex-direction: column;

  &__heading,
  &__intro,
  &__section {
    padding-left: var(--brom-page-gutter);
    padding-right: var(--brom-page-gutter);

    @include for-desktop {
      padding-left: var(--brom-page-gutter-lg);
      padding-right: var(--brom-page-gutter-lg);
    }
  }

  &__heading {
    margin: var(--brom-spacer-lg) 0 var(--brom-spacer-sm);
  }

  &__intro {
    margin-bottom: var(--brom-spacer-lg);
  }

  &__section {
    margin-bottom: var(--brom-spacer-lg);
  }

  &__section-heading {
    margin: 0 0 var(--brom-spacer-base);
  }

  &__map {
    width: 100%;
    min-height: calc(var(--brom-spacer-5xl) + var(--brom-spacer-5xl));
    background-color: var(--c-grey-1);
  }

  &__submit {
    align-self: center;
    width: calc(100% - 2 * var(--brom-page-gutter));
    margin-bottom: var(--brom-spacer-lg);

    @include for-desktop {
      width: calc(100% - 2 * var(--brom-page-gutter-lg));
    }
  }
}
```

Review items handled outside the code: `.nvmrc` stays out of the BS-3801 commit (N1); the missing fallback log is a wiki exception proposal for `/stow-knowledge` (N4, `proposals.md` P1); `image-high-fetch-priority` moves to BS-3901 (N8); the stylesheet-text tests leave with the split (N7).

### Brand text styles — 25 Nov 2026 (same branch, a new commit on top of `7bb3969e`)
The review fix pass and the wiring step are committed at `7bb3969e`. This pass changes only the stylesheet and its spec. The source is the Brompton brand toolkit (`https://brompton.framer.website/how-we-look/typography` and `/colour`): headlines in Brompton Slab at regular weight, short titles and body in Bilo, Brompton Blue `#002FA7` as the core colour, and white text on it. Where prototype v1.8 differs (Arial intro and an Arial bold button), the toolkit wins (decided by developer in grill, 25 Nov 2026, D11 and D12).

| File | Change | Preserve |
| :--- | :--- | :--- |
| `pages/TestRide/TestRide.scss` | In `&__heading` (`17-19` @ `7bb3969e`): margin shorthand `var(--brom-spacer-base) 0 var(--brom-spacer-xs)`, `font-family: var(--font-family--brompton-slab)`, `font-weight: var(--font-weight--normal)`. The global `h1` rule already gives `--h1-font-size` and its line height. In `&__intro` (`21-23`): margin `--brom-spacer-base`, `font-size: var(--font-size--lg)` (18px); the body already sets Bilo. In `&__section` (`25-27`): margin `--brom-spacer-base`. In `&__section-heading` (`29-31`): margin `0 0 var(--brom-spacer-sm)`, `font-size: var(--h3-font-size)`, `line-height: var(--h3-line-height)`, `font-weight: var(--font-weight--normal)`. In `&__submit` (`39-47`): `background-color: #002fa7`, `color: var(--c-white)`, `font-family: var(--font-family--bilo-medium)`, `font-weight: var(--font-weight--normal)`, `text-transform: uppercase`, and an `&:hover` rule that repeats the background and text colour (gaps D14, hover D13, font D11 with the house button override of `assets/styles/_error-layout.scss:66`). Review fix pass of 25 Nov (B1, discussion Q2 and Q3 N5): `#002FA7` is set once as the custom property `--test-ride-submit-blue` on `&__submit` and read by the base, hover and press rules, and a new `&:active` rule keeps the pressed button flat Brompton Blue with white text and no underline. Code below. | The root rule at `1-3` (S1 reads it up to the first `&`). The gutter padding at `5-15`, `&__map` at `33-37`, and `&__submit`'s `align-self`, `width`, `margin-bottom`, and desktop width. Rule order stays as it is and `&__heading` keeps one margin shorthand, because BS-3901's band rule must come after it. No new token, and no change to `_global-styles.scss`, `_typography.scss`, `_colors.scss`, or the shared button styles. |
| `pages/TestRide/TestRide.spec.ts` | Add S2 and S3 (section 9), next to S1 at `182-189`, reading the stylesheet the same way. | Every existing test. `TestRide.vue` stays unchanged: its classes already carry each rule. |

```scss
// pages/TestRide/TestRide.scss, brand text styles (rules not shown stay as they are)
  &__heading {
    margin: var(--brom-spacer-base) 0 var(--brom-spacer-xs);
    font-family: var(--font-family--brompton-slab);
    font-weight: var(--font-weight--normal);
  }

  &__intro {
    margin-bottom: var(--brom-spacer-base);
    font-size: var(--font-size--lg);
  }

  &__section {
    margin-bottom: var(--brom-spacer-base);
  }

  &__section-heading {
    margin: 0 0 var(--brom-spacer-sm);
    font-size: var(--h3-font-size);
    line-height: var(--h3-line-height);
    font-weight: var(--font-weight--normal);
  }

  &__submit {
    --test-ride-submit-blue: #002fa7;

    align-self: center;
    width: calc(100% - 2 * var(--brom-page-gutter));
    margin-bottom: var(--brom-spacer-lg);
    background-color: var(--test-ride-submit-blue);
    color: var(--c-white);
    font-family: var(--font-family--bilo-medium);
    font-weight: var(--font-weight--normal);
    text-transform: uppercase;

    &:hover {
      background-color: var(--test-ride-submit-blue);
      color: var(--c-white);
    }

    &:active {
      --button-text-decoration: none;

      background: var(--test-ride-submit-blue);
      color: var(--c-white);
    }

    @include for-desktop {
      width: calc(100% - 2 * var(--brom-page-gutter-lg));
    }
  }
```

The colour is a literal on this page's own class, because no token holds `#002FA7` and the decision keeps the shared `sf-button` unchanged (D11). The repository has no stylelint configuration, and ESLint does not read `.scss`, so the literal breaks no lint rule. The styles are scoped (`TestRide.vue:70-72` @ `7bb3969e`), and `.test-ride__submit[data-v]` (0,2,0) outranks `.sf-button`, so the explicit background and colour win whether or not the storefront-ui button stylesheet is loaded on this page. White on `#002FA7` has a contrast ratio of 10.3:1, which passes WCAG AA and AAA.

**Review fix pass, 25 Nov 2026 (B1, decided by developer, discussion `2026-11-25-bs-3801-bs-3901-status` Q2 and Q3)**: The re-review found that the `sf-button` class still draws its own hover and press looks under the page's colours (`node_modules/@storefront-ui/shared/styles/components/atoms/SfButton.scss:60-70`). On hover it raises `--button-box-shadow-opacity` to 0.25, a light grey drop shadow, and the developer accepts that shadow. On press (`:active`) it underlines the label, shrinks its radial gradient to `transparent 40%` at `background-size: 100%`, so near-black `--c-primary-variant` corners close in around a blue centre, and on release the `background 0.8s` transition plays that gradient back out as a ripple for about 0.8s. Prototype v1.8 and every production button show none of that. The press rule above uses the `background` shorthand, which sets the image to none and the size back to `auto`, so the pressed button is flat Brompton Blue, and with no gradient on the pressed state there is nothing for the transition to animate on release. `--button-text-decoration: none` removes the underline in the house custom-property style (`assets/styles/_error-layout.scss:65-69`). `.test-ride__submit[data-v]:active` (0,3,0) outranks `.sf-button:active` (0,2,0). The page leaves `-webkit-tap-highlight-color` alone, so phones show their own tap highlight as on every other site button. `#002FA7` is defined once as `--test-ride-submit-blue` on the button's own rule and read by the base, hover and press rules (review N5); it stays page-local, as D11 decided, and is not added to `_colors.scss`.

Do not create `pages/find-a-store/test-ride.vue`. Nuxt builds file routes before `extendRoutes` (`nuxt.config.js:150`), so a file there would publish the URL with the flag off. The `pages/TestRide/` folder still gets Nuxt's automatic `/TestRide/TestRide` route, as `pages/StoreFinder/` does today; closing that is out of scope.

Leave these files unchanged: `pages/StoreFinder/StoreFinder.vue`, `StoreFinderDetails.vue`, `StoreFinderMap.vue`, `StoreFinderBTRF.vue`, `composables/useStoreFinder/index.ts`, `composables/index.ts`, `components/brompton/organisms/PageHero/PageHero.vue`, `helpers/getImageUrlFromBR.ts`, `types/bloomreach/MediaBR.ts`, `pages/_.vue`, `layouts/default.vue`, `Header.vue`, `pages/Product/Product.vue`, and `lang/*.js`. Do not create `composables/useTestRideCopy/`.

### Prototype smoke fix pass — 26 Nov 2026 (same branch, on top of `d43cbe18`)
Pass A of the prototype v1.8 smoke (`.scratch/work/_discussions/2026-11-25-bs-3801-bs-3901-prototype-smoke/smoke-findings.md`, 25 Nov 2026) found five drifts below 1024px. Discussion Q6 says every finding is fixed before #1830 leaves draft, and a finding that changes D1 to D14 is asked first. The developer settled A1, A3 and A5 on 26 Nov 2026 (`grill-log.md`, "Prototype smoke decisions"); A2 and A4 needed no decision. Every rule below sits inside `@include for-mobile` (below 1024px, storefront-ui `_breakpoints.scss:11-15`), so nothing changes from 1024px, which is BS-3901's range. Read at `brompton-vsf` `d43cbe18` (`origin/dev` `5ab9b7b6`).

| Finding | File | Change | Preserve |
| :--- | :--- | :--- | :--- |
| A2 centred column, A3 banner inside it (decided by developer, 26 Nov 2026) | `pages/TestRide/TestRide.scss` | First block inside `.test-ride {`, before any `&` rule: `@include for-mobile { width: 100%; max-width: 600px; margin: 0 auto; }`. `width: 100%` is needed because the root's parent in `layouts/default.vue` is a flex column, where `margin: auto` alone shrinks the root to its content (503px at 768px in the browser check). The whole page, banner included, becomes a centred column of at most 600px, prototype v1.8's `COL=600` (`fit()`, `--col`). On windows up to 600px the column is the window, so the banner still runs edge to edge there. | The root's base declarations (`display: flex`, `flex-direction: column`) and no margin outside the block, so from 1024px the banner still runs the full window width (23 Nov Q2, S1). The gutter padding, Send Request's `calc(100% - 2 * gutter)` width (568px in a 600px column; v1.8 draws 552px with its 24px gutter, which the smoke counted inside the threshold). |
| A1 banner height (decided by developer, 26 Nov 2026, revises D3) | `pages/TestRide/TestRide.scss` | New nested rule `::v-deep .page-hero { @include for-mobile { min-height: 0; aspect-ratio: 16 / 10; } }` inside `.test-ride`, after the root's mobile block (`::v-deep` is the repository's only deep form, 115 uses). PageHero's root element carries only its own `data-v` attribute (checked in the browser, 26 Nov 2026), so a plain scoped `.page-hero` never matches; the compiled `.test-ride[data-v] .page-hero` (0,3,0) outranks PageHero's own `.page-hero[data-v]` `min-height: 80vh` (0,2,0, `PageHero.scss:9`) whatever the stylesheet order. The phone image is `position: absolute` with `height: 100%` and `object-fit: cover` (`PageHero.scss:13-30`), so it fills the 16:10 box. | `PageHero.vue`, `PageHero.scss` and every other PageHero page. `TestRide.vue` stays unchanged. |
| A4 map box | `pages/TestRide/TestRide.scss` | In `&__map`, after its three declarations: `@include for-mobile { width: auto; margin: 0 calc(-1 * var(--brom-page-gutter)); min-height: 0; aspect-ratio: 1 / 1; }`. The map cancels the section's 16px side padding and becomes a square the width of the column: 320x320 at 320px, 600x600 at 768px. | The map stays inside Closest store after its `h2` (C1, P1d). From 1024px it keeps `width: 100%` and the 400px minimum height (BS-3901). |
| A5 shrink below 390px (decided by developer, 26 Nov 2026) | none | Left as it is: D12 and D14 keep fixed sizes at every width. | Everything. |
| — | `pages/TestRide/TestRide.spec.ts` | S1 reads the root's declarations up to its first nested `@include` or `&` (it was up to the first `&`). Add S4, S5 and S6 (section 9). | Every other test. |

```scss
// pages/TestRide/TestRide.scss, prototype smoke fix pass (rules not shown stay as they are)
.test-ride {
  display: flex;
  flex-direction: column;

  @include for-mobile {
    width: 100%;
    max-width: 600px;
    margin: 0 auto;
  }

  ::v-deep .page-hero {
    @include for-mobile {
      min-height: 0;
      aspect-ratio: 16 / 10;
    }
  }

  // &__heading ... &__section-heading unchanged

  &__map {
    width: 100%;
    min-height: calc(var(--brom-spacer-5xl) + var(--brom-spacer-5xl));
    background-color: var(--c-grey-1);

    @include for-mobile {
      width: auto;
      margin: 0 calc(-1 * var(--brom-page-gutter));
      min-height: 0;
      aspect-ratio: 1 / 1;
    }
  }
```

`600px` is a literal because no token holds the prototype's column width; it stays page-local, as `#002FA7` does. `aspect-ratio` is already used in `components/brompton/organisms/DuoHeroBanner/DuoHeroBanner.scss:16` and `Checkerboard.scss:72`.

### Sanitizer defaults fix pass — 26 Nov 2026 (grill D15, same branch, on top of `aa6f7a5c`)
Reviewer SindujanK asked to remove `allowedTags` and `allowedAttributes` from the `whatToExpectItems` call, because Product fills the field with the Bloomreach rich text editor. The developer settled it on 26 Nov 2026 in `.scratch/work/_discussions/2026-11-26-bs-3801-remove-allow-list/notes.md` (Q1-Q3), recorded as grill D15, which supersedes D10's explicit list. The call stays and passes no options, so the sanitize-html 2.11.0 defaults apply. L3 gains a `<p>`, which the defaults keep and D10's list strips, so a returned allow-list fails a test. Accepted trade-off: L3 now locks the package defaults, so a sanitize-html upgrade that narrows them fails L3 and needs a look. Read at `brompton-vsf` `origin/feature/BS-3801-test-ride-page-shell` @ `aa6f7a5c` (`origin/dev` @ `5ab9b7b6`, fetched 26 Nov 2026).

| File | Change | Preserve |
| :--- | :--- | :--- |
| `composables/useBloomreachVsfConfig/index.ts` | In the `testRideFormConfig.value =` assignment (`72-83` at `aa6f7a5c`), delete the second argument of `sanitizeHtml(document.testRideFormConfig.whatToExpectItems.value, { ... })` (lines `76-81`), leaving the one-argument call in the snippet above. | `sanitizeHtmlValue` at `10-19`, byte-identical, and every caller of it; the outer `!document.testRideFormConfig ? null :` guard; both spreads. |
| `tests/unit/composables/useBloomreachVsfConfig/load.spec.ts` | L3 (`88-99` at `aa6f7a5c`): add `<p>Please bring:</p>` after the `<script>` in the input and at the start of the expected value, and rename the test, as in the L3 row below. | L1, L2 and the two original tests. |

### Key contracts (interfaces, `ssrRef` keys, env mappings)
- Copy and picture — consumed as `BS-3812#C3`: `inlineCardHeading`, `inlineCardBody`, `heading`, and the agreed `heroImage`, each with its inline fallback on this page (none for the picture). The store heading, contact heading, and Send Request label are `$t` keys, not Bloomreach fields (`BS-3812#C3`, grill G1, 3 Dec 2026). No blank-field log.
- `testRideFormConfig` — optional on `VueStorefrontConfigBR`. After `load()`, Pinia holds `null` or the group. Later stories reuse this interface and write their own fallbacks.
- `heroImage` — `ImageBR` (`cdnImage`, `contentType`, `displayName`, `imageAlt`, `name`), the shape `headerMerchandisingConfig.backgroundImage` already uses in this document. `getImageUrlFromBR` accepts a URL, a JSON array string, or `attributes.cdn_url` in `cdnImage`, so either Bloomreach image widget works. Alt text is `imageAlt`, read by `getImageAltFromBR` (`helpers/getImageUrlFromBR.ts:32`).
- `sf_results` — `composables/useStoreFinder/index.ts:18`. This page does not write it.
- `NUXT_ENV_STORE_FINDER_ENABLED` — read only at `nuxt.config.js:238` while routes are built. The page does not read it.
- `getTestRidePageType` (`composables/useGTM/helpers/index.ts:169-175`, BS-3813) returns `'other'` for route name `test-ride-request`; today the path resolves through the catch-all. No event on this page reads it.

### Cross-story contracts

| ID | Provides | Consumers | Contract |
| :--- | :--- | :--- | :--- |
| C1 | Page shell of `pages/TestRide/TestRide.vue` | BS-3802, BS-3803, BS-3804, BS-3901 | Order inside the page root: PageHero (picture only, mounted only when `testRideFormConfig.heroImage` gives a URL), `h1.test-ride__heading`, `div.test-ride__intro`, `section#test-ride-model`, `section#test-ride-closest-store` containing an empty `#test-ride-map`, `section#test-ride-contact`, and `button#test-ride-submit` with `type="button"` as the last child. The button renders enabled with no click handler, in Brompton Blue `#002FA7` (held once in the page-local custom property `--test-ride-submit-blue` on `.test-ride__submit`) with white uppercase Bilo Medium text at normal weight. On hover the background stays `#002FA7` and the text white, and the shared `sf-button` light grey drop shadow is allowed. On press (`:active`) the button stays flat `#002FA7` with white text: no near-black `--c-primary-variant` corners, no underline, and no ripple on release. The browser's own tap highlight is left alone (BS-3801 grill D11 and D13 as revised by discussion `2026-11-25-bs-3801-bs-3901-status` Q2, 25 Nov 2026). BS-3804 adds the click handler, its AC2 errors, and a `disabled` state only while a request is in flight, and BS-3804 styles that disabled state (`&:disabled`) on `.test-ride__submit`, because the blue background would otherwise look the same disabled. BS-3804's `&:disabled` rule sits alongside the `&:active` press rule, after it in the same `&__submit` block: the press rule sets the `background` shorthand, so a disabled rule that sets only `background-color` would lose its image and size to it while pressed, and a disabled button that still looks pressed would read as active; BS-3804 reads `--test-ride-submit-blue` rather than repeating the hex. The button has no greyed-out look while the form is incomplete (BS-3804 grill D1, 18 Nov 2026). The heading is Brompton Slab at normal weight, the intro Bilo at 18px, and each section `h2` Bilo at normal weight on the h3 size (22px, 24px from 1024px) (BS-3801 grill D12, 25 Nov 2026). Each section starts with an `h2` read from `testRideFormConfig` with an inline fallback (`BS-3812#C3`), rendered as text, and the model section has no help line under it; BS-3802 adds "Select all that interest you." with its picker. No "already requested" or rescheduling notice. The heading and intro are not passed into PageHero. The page mounts no `<br-component>`, imports nothing from `useStoreFinder`, and pushes no `dataLayer` event. The page root carries no margin, so PageHero runs the full window width; the heading, intro, and sections carry the page gutter as side padding (16px, 32px from 1024px), and Send Request is inset by the same gutter (23 Nov 2026). Below 1024px the page root, banner included, is a centred column at most 600px wide (`max-width: 600px; margin: 0 auto` in its `for-mobile` block), PageHero takes a 16:10 height from its width instead of 80vh, and `#test-ride-map` is a square the column's width that cancels the section's side padding; from 1024px none of these rules apply (BS-3801 grill, prototype smoke A1 to A4, 26 Nov 2026). |
| C2 | Route `{ name: 'test-ride-request', path: '/find-a-store/test-ride' }` in `nuxt.config.js` | BS-3803, BS-3808, BS-3810, BS-3811 | Registered as a sibling of `store-finder` inside `NUXT_ENV_STORE_FINDER_ENABLED === 'true'`, so the path is served only when Find a Store is on. With the flag off, the path falls through to the catch-all. |
| C3 | `testRideFormConfig.heroImage` (`ImageBR`, optional, agreed with Asitha 22 Nov 2026 and not in Bloomreach yet) | BS-3901 | Stored unsanitized by `load()` as part of the group; in the same line only `whatToExpectItems.value` is sanitized, with the sanitize-html defaults, which keep its `ul` and `li` (grill D15). The page reads it with `getImageUrlFromBR` and `getImageAltFromBR` and passes the same URL and alt to PageHero `mobileImage` and `mobileImageAlt` and to `desktopImage` and `desktopImageAlt`, so one picture fills the phone slot below 1024px and the wide slot from 1024px (BS-3901 grill D2, 19 Nov 2026). An empty URL mounts no PageHero and writes no log. An empty alt renders `alt=""`. |

---

## 5. Technical Blockers & Story Dependencies
| Item | Status | Impact |
| :--- | :--- | :--- |
| Open product questions | Resolved | None. The 27 Oct 2026 09:21 UTC acceptance criteria are the build. |
| BS-3812 field group | Delivered in Bloomreach, no code dependency (decided by developer, 22 Nov 2026) | `BS-3812#C3`. Asitha's group is the contract and this story wires it by the house pattern. Nothing waits on another PR. |
| Agreed field `heroImage` | Pending in Bloomreach (Asitha) | The page shows no picture until it exists and editors fill it. `storeHeading`, `contactHeading`, and `sendRequestLabel` were dropped as fields on 3 Dec 2026 and are `$t` keys. The picture-from-VSF-config part of AC1 passes QA only once Asitha adds `heroImage` and an editor fills it. Not a RED row: the code is complete either way. |
| "Inline Card" field intent | Developer confirms with Asitha (Q4) | `inlineCardHeading` and `inlineCardBody` match the prototype's form page heading and intro word for word. If Asitha meant the BS-3810 article card instead, only the page's `heading` and `intro` bindings move. |
| `whatToExpectItems` list tags | Decided by developer, 22 Nov 2026 (grill D10, "Keep list tags"); revised 26 Nov 2026 (grill D15, requested by SindujanK) | `sanitizeHtmlValue` drops `ul` and `li` (invariant 6), so the `load()` line sanitizes this one field with its own `sanitizeHtml` call. D15 removed that call's `allowedTags` and `allowedAttributes`, because Product fills the field with the Bloomreach rich text editor, so the sanitize-html defaults apply; they keep `ul` and `li` and strip `<script>`, and BS-3807 still receives a safe list. BS-3801 does not render the field. `BS-3812#C3` and `#C6` say the same. |
| BS-3901's hunks in the working tree | Decided by developer, 23 Nov 2026 (discussion Q1, split) | The three `pages/TestRide/` files hold both tickets' changes. BS-3901's hunks leave the tree before the developer commits BS-3801 (Section 4, review fix pass); BS-3901 then branches from that commit and restores its work from `.scratch/work/BS-3901/snapshot-2026-11-23/` in its own PR. |
| Draft PR | No longer needed | The draft existed only to wait for BS-3812 code. The developer opens one PR after the wiring step; agents never run `gh pr create` in a product repository. |
| Section heading words | Decided by developer in grill, 18 Nov 2026 | The criteria give the section order but no heading text, so the prototype is the guide. The fallbacks are "Which model(s) do you want to try?", "Select your closest store", and "Your contact details". Editors can publish other wording per market. |
| Hero image widget | **Assumption** | The field is `ImageBR`, as `headerMerchandisingConfig.backgroundImage` is, and `getImageUrlFromBR` also reads a JSON-string or URL `cdnImage`. Confirm the widget with Asitha when he adds the field. |
| Heading position | **Assumption** | The criteria list hero image, heading, intro, then the form. PageHero would print markup in a heading as raw text, so the heading and intro sit directly under the picture. |
| Bloomreach page at `/find-a-store/test-ride` | Decided by developer in grill, 18 Nov 2026 | Live content pages answer at this address today in UK, US, DE, FR, NL, IT, ES, and JP (public GET on 18 Nov). The new route replaces them and carries nothing over. Before the release that carries the route, the developer tells the content editors in those eight markets that their live page at `/find-a-store/test-ride` gets replaced. |
| Brand text styles and Send Request colour | Decided by developer in grill, 25 Nov 2026 (D11 to D14) | The brand toolkit, not prototype v1.8, sets the fonts and the button colour. Not raised with Product; the toolkit is the defence at QA or PO review. The page-local stylesheet carries every rule (Section 4, brand text styles). |
| BS-3901 stylesheet on top of this one | Rebuild, not a patch | BS-3901 adds `max-width` inside `&__submit`'s desktop block and a band rule after `&__heading` (`.scratch/work/BS-3901/agent-tech-spec.md:57,75`). This pass moves those line numbers and adds declarations to `&__submit`, so BS-3901 restores its work onto the new commit by hand rather than applying `snapshot-2026-11-23/` as a patch. BS-3901's D8 is its own follow-up. |
| BS-3802, BS-3803, BS-3804, BS-3901 | Later stories fill the shell | They rely on C1. BS-3803 binds its map to the existing `#test-ride-map`. |
| BS-3799 empty-search message | Does not block | This story's given is a market with participating stores. BS-3803 shows that message. |
| BS-3808 Test ride bar | Does not block | That bar is absent on this URL by BS-3808's own rule. |

---

## 6. Blast Radius & 11 Storefronts
- **Shared callers**: `useBloomreachVsfConfig()` is called only from `layouts/default.vue:98`. Twenty-two production files read other fields of `useBloomreachVsfConfigStore` by `storeToRefs`; none reads `testRideFormConfig`, so one new store field leaves them as they are. `VueStorefrontConfigBR` is used by `tests/__mocks__/bloomreachVsfConfig.mock.ts`, which stays assignable because the new property is optional. The new `load()` line runs after the nine existing assignments, so a fault in it cannot undo them; a channel with no group stores `null`. A group published without `whatToExpectItems` throws in that line and takes the error path (accepted risk, 25 Nov 2026 review fix pass), but the nine earlier sections are already stored by then. The PageHero organism's only importer is `components/cms/page/PageHero.vue:34`; this page is the second, and the organism does not change. `getImageUrlFromBR` already serves `DuoHeroBanner.vue` and `ThumbnailNavigationDropdown.vue`. `useStoreFinder()` is called only from `StoreFinder.vue:134`.
- **Locking tests**: Section 9.
- **11 storefronts**: Belgium, France, Germany, Global, Italy, Japan, Netherlands, Singapore, Spain, United Kingdom, and United States (`types/storefront/index.ts:1-13`). Every host serves the same unprefixed path, because the `nuxt-i18n` strategy is `no_prefix` (`i18n.config.ts:4`) and `middleware/trailing-slash.ts:3-9` lowercases it. Each channel loads its own document. On the test CMS only `en-us-msf_dev` has the group today, so every other market shows the code sentences and no picture until editors publish it. Global has commerce switched off (`storefronts.config.ts:178-193`), so its header keeps the search box hidden (`Header.vue:22-23`) while the page itself renders the same. No storefront swaps fonts (`storefronts.config.ts:195-215` for Japan sets only the locale). On the Japanese shop the kana and kanji in the heading and button fall back to the browser's generic serif, as on every heading of that shop today; only Latin letters show in Brompton Slab or Bilo, and `text-transform: uppercase` leaves Japanese text as it is.
- **Env mapping trap**: `NUXT_ENV_STORE_FINDER_ENABLED` is read at route-build time (`nuxt.config.js:238`) and set as a Dockerfile `ARG` before `yarn build`, so changing it at runtime does not add the route. This story adds no `process.env` read; the DevOps content rule `new-env-var` does not apply.

---

## 7. CMS / Env / Config Dependencies
| Dependency | Owner action | Fallback if missing |
| :--- | :--- | :--- |
| `vue-storefront/config` group `testRideFormConfig` (`inlineCardHeading`, `inlineCardBody`, `heading`) | Delivered on the test CMS by Asitha; editors fill and publish it per channel | The page's inline sentences: "Try a Brompton", the criteria intro, and "Which model(s) do you want to try?". |
| `storeHeading`, `contactHeading`, `sendRequestLabel` | No field. `$t` keys in `lang/*.js` (sheet v1.9 rows 22, 28, 37) | "Select your closest store", "Your contact details", "Send Request" per language. |
| `testRideFormConfig.heroImage` | Asitha adds the image field; editors add one picture per channel, with alt text in `imageAlt` | No banner. No log. |
| Page document `/find-a-store/test-ride` | Editors know it stops showing (published today in eight markets) | Not used by the new page. |
| `NUXT_ENV_STORE_FINDER_ENABLED` | Already `true` where Find a Store is on | The route is absent and the catch-all serves the path. |

---

## 8. Security / PII / GDPR
- **PII touched?** No. The shell collects no name, email, or phone, and logs nothing.
- **HTML**: The six copy fields are plain strings from Bloomreach that skip the sanitizer, so the page binds them as text with `{{ }}` and never with `v-html` (W5 asserts it). `whatToExpectItems`, the one rich-text field, is sanitized in `load()` with the sanitize-html 2.11.0 defaults (grill D15): `<script>`, `<img>`, `<iframe>`, `style` and event attributes are still removed, and `a` keeps only `href`, `name` and `target`. The defaults also keep layout tags such as `p`, headings and tables, which is safe for rendered HTML. `heroImage` skips the sanitizer on purpose (invariant 6). PageHero binds it with `:src` and `:alt` (`PageHero.vue:13-29`), and Vue escapes attribute values.
- **GTM / analytics**: The page pushes no `dataLayer` event. PageHero pushes `cta_click` only from `linkClickHandler`, bound to call-to-action links this page does not pass. Do not copy the overlay's `book_a_test_ride_form` push, which carries `hashed_em` and `hashed_phone_no` (`StoreFinderBTRF.vue:242-253`). The layout's `customer` push (`layouts/default.vue:108-119`) stays unchanged.
- **Secrets**: No new credential, endpoint, or cookie.

---

## 9. Verifier Loop, Locking Tests & QA Smoke Plan

### Red-Green Verifier Loop — first pass (done)
P1 to P4 were written, failed, and pass on the branch. `pr-and-qa-handover.md` records 12 of 12 mutants killed and the local smoke.

### Red-Green Verifier Loop — wiring step
1. **Baseline Green**: On the branch, run P1 to P4 as they are and every locking spec below.
2. **Red**: Add L1 to L3 to `load.spec.ts`, rewrite P1 to P4 to mount with a Pinia `testRideFormConfig` of `null`, and add W1 to W5. L1 to L3 fail because the store has no `testRideFormConfig`; W1 to W5 fail because the page reads its constants and mounts no PageHero.
3. **Green**: Add the interface, the store field, the `storeToRefs` entry, the `load()` assignment, the mock factory, and the page changes until every L, P, and W row and the linter pass.
4. **Mutation**: For each L and W row, revert or flip the named line and confirm that test fails, then restore it.
5. **Regression**: Re-run the locking specs, then the developer opens the PR.

### Red-Green Verifier Loop — review fix pass (23 Nov 2026)
1. **Split first**: Confirm `.scratch/work/BS-3901/snapshot-2026-11-23/` holds the three files, then remove BS-3901's hunks (Section 4). P1 to P4 and W1 to W5 as they stand must still pass on the one-column tree.
2. **Red**: Split P1 into P1 and P1b with P1b looking for `br-component`, widen W5 to six fields, and add S1. S1 fails because the root rule still holds `margin`. P1b and the widened W5 pass on the current code, so prove each one by its mutant in step 4 instead.
3. **Green**: Apply the stylesheet in Section 4 and make `whatToExpectItems` optional (reversed by the 25 Nov review fix pass for Asitha's comment), until every row and the linter pass.
4. **Mutation**: S1 must fail when the root `margin` line is restored. P1b must fail when a `<br-component />` is added to the template and when PageHero's `v-if` is removed. W5 must fail when any one of the six bindings is switched to `v-html`. **Exempt from unit mutation, covered by QA smoke "Full-width banner" and "Page gutter"**: the gutter padding lines, the heading's top margin, and the Send Request width and bottom margin. Rule-scoped tests for them were judged not worth their cost (discussion Q4).
5. **Regression**: Run the locking specs, then a browser check at 375px and 1280px before the developer commits. `.nvmrc` stays out of the commit.

### Red-Green Verifier Loop — brand text styles (25 Nov 2026)
1. **Baseline Green**: On the branch at `7bb3969e`, run `TestRide.spec.ts` (eleven tests, S1 the stylesheet one at `182-189`) and the locking specs.
2. **Red**: Add S2 and S3. Both fail, because `TestRide.scss` at `7bb3969e` sets no font, weight, size, colour, or text transform.
3. **Green**: Apply the Section 4 stylesheet until S1 to S3 and the linter pass.
4. **Mutation**: S2 must fail when the heading's `font-family` or `font-weight` line, the intro's `font-size` line, or the section heading's `font-size`, `line-height`, or `font-weight` line is removed. S3 must fail when the submit's `background-color`, `color`, `font-family`, `font-weight`, or `text-transform` line is removed, and when either line of its `&:hover` rule is removed. **Exempt from unit mutation, covered by QA smoke "Brand text styles"**: the four margin changes (D14), as with the gutter lines (discussion Q4 of 23 Nov).
5. **Regression**: Re-run the locking specs, then check in a browser at 375px and 1280px that the fonts load (Brompton Slab on the heading, Bilo Medium on the button) and that the button stays blue on hover. Jest cannot compute styles, so the browser check is the only proof of the rendered font and colour.

### Red-Green Verifier Loop — review fix pass (25 Nov 2026)
1. **Baseline Green**: On the branch at `7bb3969e` plus the uncommitted brand pass, run `TestRide.spec.ts` (thirteen tests) and the locking specs.
2. **Spec first**: S3 and P1 as rewritten above (discussion Q2, Q3).
3. **Red**: Split S3 into three `it`s (base, hover, press) on the new declarations, and P1 into P1, P1c, P1d, and P1e. The S3 base and hover tests fail because the stylesheet still holds the literal hex, and the press test fails because there is no `&:active` rule. P1c to P1e pass on the current code, so prove each by its mutant in step 5.
4. **Green**: Apply the Section 4 stylesheet (custom property, hover and press rules) and the N1 comment in `types/bloomreach/VueStorefrontConfigBR.ts:139` (`// Agreed with Asitha on 22 Nov 2026; not in Bloomreach yet.`, as in the interface block above), until every test and the linter pass.
5. **Mutation**: S3 must fail when the custom property line, any `var(--test-ride-submit-blue)` read, or any line of the press rule is removed, and when `tap-highlight-color` is added to the press rule. P1c must fail when a fallback sentence changes, P1d when the map leaves Closest store, P1e when `type="button"` goes.
6. **Regression**: Re-run the locking specs, then check on `us.localhost:3000` (`vsf-channels`) with the browser pane in light colour scheme: at rest no shadow, on hover blue with white text and the light shadow, pressed flat blue with white text, no underline, no ripple.

### Red-Green Verifier Loop — review fix pass for Asitha's comment (25 Nov 2026)
1. **Baseline Green**: On the branch at `be19b298`, run `load.spec.ts` (L1 to L4 and the two original tests) and `TestRide.spec.ts`.
2. **Spec first**: The snippet, the type row, and the L table above drop the inner guard and L4 (discussion Q2).
3. **Remove, no Red**: This pass deletes a guard and the test that pinned it, so no new test can fail first. Delete L4, remove `whatToExpectItems &&` from the assignment, and drop the `?` on the type.
4. **Green**: `load.spec.ts` (L1 to L3 and the two original tests), `TestRide.spec.ts`, and the linter pass. A type error in the mock or the page would show the required field breaking a reader; none reads it.
5. **Mutation**: None. The pass adds no logic line; L2 still kills the outer guard and L3 the sanitize call. (After D15, L3 also kills a returned allow-list; see the D15 loop below.)
6. **Regression**: Re-run the locking specs. No browser check, because nothing on the page changes.

### Red-Green Verifier Loop — prototype smoke fix pass (26 Nov 2026)
1. **Baseline Green**: On the branch at `d43cbe18`, run `TestRide.spec.ts` and the locking specs.
2. **Spec first**: Section 4 "Prototype smoke fix pass", S1 as revised, S4 to S6 below.
3. **Red**: Narrow S1's slice and add S4, S5 and S6, one `it` each. S4 to S6 fail because the stylesheet has no column, banner or map rule. S1 passes on the current code; prove it with the mutant in step 5.
4. **Green**: Apply the Section 4 stylesheet until every test and the linter pass.
5. **Mutation**: S1 must fail when `margin: 0 auto` moves out of the `for-mobile` block into the root's base declarations. S4 must fail when `width: 100%`, `max-width: 600px` or `margin: 0 auto` is removed. S5 must fail when `min-height: 0` or `aspect-ratio: 16 / 10` is removed, and when the rule leaves its `for-mobile` block or loses `::v-deep`. S6 must fail when `width: auto`, the negative gutter margin, `min-height: 0` or `aspect-ratio: 1 / 1` is removed, and when the block leaves `for-mobile`.
6. **Regression and browser**: Re-run the locking specs. On `vsf-channels` at `http://us.localhost:3000/find-a-store/test-ride` with the local `heroImage` set in the `bloomreachVsfConfig` store as in Pass A, check every width of Pass A (320, 375, 390, 600, 768, 1023) and 1024px against QA smoke "Prototype column, banner and map". The browser pane runs at device pixel ratio 1.5, so a "1023px" window is about 1023.3px wide and matches neither storefront-ui's `max-width: 1023px` nor `min-width: 1024px`; that row is checked at 1022px, and a real 1023px window matches `for-mobile`.

### Red-Green Verifier Loop — sanitizer defaults fix pass (D15, 26 Nov 2026)
1. **Baseline Green**: On the branch at `aa6f7a5c`, run `load.spec.ts` (L1 to L3 and the two original tests).
2. **Spec first**: Section 4 "Sanitizer defaults fix pass" and the L3 row below.
3. **Red**: Change L3's input and expected value. It fails on the current code, because D10's list strips `<p>` and stores `Please bring:<ul>...`.
4. **Green**: Delete the options object from the `whatToExpectItems` call. `load.spec.ts`, `TestRide.spec.ts` and the linter pass.
5. **Mutation**: L3 must fail when the D10 options object is restored (the `<p>` goes), and when the `sanitizeHtml` call is replaced by the raw value (the `<script>` stays).
6. **Regression**: Re-run the locking specs. No browser check, because BS-3801 does not render `whatToExpectItems`.

### Unit test cases — stylesheet (`pages/TestRide/TestRide.spec.ts`)
Each test reads `TestRide.scss` with `readFileSync` as S1 does and takes one rule as the text from `<selector> {` to its first `}`. S3 takes `&__submit` from `&__submit {` to `&:hover {`, its `&:hover` rule from `&:hover {` to the first `}`, and its `&:active` rule from `&:active {` to the first `}`.

| ID | Input | Oracle | Line it must kill |
| :--- | :--- | :--- | :--- |
| S2 | The `&__heading {`, `&__intro {`, and `&__section-heading {` rules | The heading rule contains `font-family: var(--font-family--brompton-slab)` and `font-weight: var(--font-weight--normal)`; the intro rule contains `font-size: var(--font-size--lg)`; the section heading rule contains `font-size: var(--h3-font-size)`, `line-height: var(--h3-line-height)`, and `font-weight: var(--font-weight--normal)` (D12) | Each of those six declarations |
| S3 | The `&__submit {` rule up to `&:hover {`, its `&:hover {` rule, and its `&:active {` rule | The submit rule contains `--test-ride-submit-blue: #002fa7`, `background-color: var(--test-ride-submit-blue)`, `color: var(--c-white)`, `font-family: var(--font-family--bilo-medium)`, `font-weight: var(--font-weight--normal)`, and `text-transform: uppercase` (D11, review N5); the hover rule contains `background-color: var(--test-ride-submit-blue)` and `color: var(--c-white)` (D13); the press rule contains `background: var(--test-ride-submit-blue)`, `color: var(--c-white)`, and `--button-text-decoration: none`, and no `tap-highlight-color` (discussion Q2). The base, hover, and press slices are three `it`s | Each of those eleven declarations; an added `tap-highlight-color` in the press rule |
| S4 | The root's first `@include for-mobile {` block after `.test-ride {`, up to its first `}` | It contains `width: 100%`, `max-width: 600px` and `margin: 0 auto` (prototype smoke A2, A3) | Each of those three declarations |
| S5 | The `::v-deep .page-hero {` rule up to its first `}` | It contains `@include for-mobile {`, `min-height: 0` and `aspect-ratio: 16 / 10`, and the two declarations come after the `@include` (A1, D3 as revised) | Each declaration; the rule moved out of `for-mobile`; `::v-deep` removed |
| S6 | The `&__map {` rule up to its first `}`, taking the text after its `@include for-mobile {` | The mobile block contains `width: auto`, `margin: 0 calc(-1 * var(--brom-page-gutter))`, `min-height: 0` and `aspect-ratio: 1 / 1` (A4) | Each of those four declarations; the block removed |

### Unit test cases — loader (`tests/unit/composables/useBloomreachVsfConfig/load.spec.ts`)
The response is `createBloomreachVsfConfigMock()` plus, where named, `testRideFormConfig` from `createTestRideFormConfigMock()`.

| ID | Input | Oracle | Line it must kill |
| :--- | :--- | :--- | :--- |
| L1 | Document with the mock group | The stored `testRideFormConfig.inlineCardHeading`, `box2MultiSelectItem`, and `heroImage` equal the input, and `heroImage.cdnImage` still contains `&h=2` | The `testRideFormConfig.value =` assignment |
| L2 | Document with no `testRideFormConfig` | `testRideFormConfig` is `null` (not `undefined`) and `error.value.load` is `null` | The `!document.testRideFormConfig ? null` guard |
| L3 | Mock group whose `whatToExpectItems.value` is `<script>alert(1)</script><p>Please bring:</p><ul><li>Photo ID</li><li><a href="/legal/test-ride-terms" target="_blank">terms</a></li></ul>` (D15) | The stored value is `<p>Please bring:</p><ul><li>Photo ID</li><li><a href="/legal/test-ride-terms" target="_blank">terms</a></li></ul>`: `<p>` kept, `<ul><li>` kept, `<script>` stripped, `<a href target>` kept. The test is renamed `should keep paragraph and list tags and an allowed link in whatToExpectItems and strip a script` | The `sanitizeHtml` call on `whatToExpectItems.value` (without it the `<script>` survives); an options object that puts back D10's list (it strips `<p>`, checked locally against 2.11.0 on 26 Nov 2026) |

### Unit test cases — page (`pages/TestRide/TestRide.spec.ts`)
Mount with `createTestingPinia({ initialState: { bloomreachVsfConfig: { testRideFormConfig } } })` and `useMeta` mocked.

| ID | Input | Oracle | Line it must kill |
| :--- | :--- | :--- | :--- |
| P1 | `testRideFormConfig: null` | Children of the page root, in order: `h1.test-ride__heading`, `div.test-ride__intro`, `#test-ride-model`, `#test-ride-closest-store`, `#test-ride-contact`, `#test-ride-submit`. Review N6 (25 Nov 2026) split the first P1 into P1, P1c, P1d, and P1e, one behaviour per `it` | The section order |
| P1c | `testRideFormConfig: null` | `h1.test-ride__heading` reads `Try a Brompton`, `.test-ride__intro` reads `Submit this form and the store will contact you to schedule an appointment.`, and `#test-ride-submit` reads `Send Request` | The heading, intro, and button fallbacks |
| P1d | `testRideFormConfig: null` | `#test-ride-map` is inside `#test-ride-closest-store` | The map's place in Closest store |
| P1e | `testRideFormConfig: null` | `#test-ride-submit` has `type="button"` | The button `type` |
| P1b | `testRideFormConfig: null` | No PageHero component, no `img`, and no `br-component` element anywhere in the page (the Jest setup stubs only `NuxtImg`, so a mounted `<br-component>` renders as `br-component`, not `br-component-stub`) | The PageHero `v-if`; an added `<br-component>` |
| P2 | `testRideFormConfig: null` | The three section headings read `Which model(s) do you want to try?`, `Select your closest store`, and `Your contact details` | Each section heading fallback |
| P3 | `testRideFormConfig: null` | `useMeta` was called once, and its title function returns `Try a Brompton` | The `useMeta` call |
| P4 | Read the page module source | It does not contain `useStoreFinder`, `StoreFinderMap`, `StoreFinderBTRF`, `StoreFinder.vue`, `sendBookTestRideEmail`, `useTestRideCopy`, or `useLogger` | An added finder import, shared reader, or log |
| W1 | All six copy fields filled with distinct market text | The heading, intro, three section headings, and Send Request show that text | Each `testRideFormConfig.value?.<field>` read |
| W2 | `heroImage.cdnImage` `https://cdn.example/hero.jpg?w=1&h=2`, `imageAlt` `Folding bike` | `.page-hero` is the first child of the page root; `.page-hero__mobile-img.smartphone-only` and `.page-hero__desktop-img.desktop-only` both have that `src` and alt `Folding bike`; `.page-hero__title` is absent | The `mobileImage`, `desktopImage`, and both alt bindings |
| W3 | The 13 delivered fields as on `en-us-msf_dev`, no `heroImage` | Heading `Try a Brompton`, intro `Take a spin, see the fold, and get all your questions answered.`, model heading `Which model(s) do you want to try?`; store, contact, and button headings show the `$t` translations; no `.page-hero` | The `$t` calls for the three headings |
| W4 | `inlineCardHeading` `Probefahrt` | The `useMeta` title function returns `Probefahrt` | The title bound to `copy.value.heading` |
| W5 | `inlineCardHeading`, `inlineCardBody`, and `heading` each `<img src=x onerror=alert(1)>Try` | `.test-ride__heading`, `.test-ride__intro`, and the model section `h2` each contain no `img` element, and each one's text contains `<img` | A `v-html` binding on any of the three |
| S1 | Read `TestRide.scss` and take the root rule's base declarations: the text from `.test-ride {` up to its first nested `@include` or `&` (revised 26 Nov 2026, prototype smoke A3) | The slice contains `display: flex` (so it is the right rule) and no `margin` declaration, so from 1024px, and on windows up to 600px, the banner runs the full window width (discussion Q2 of 23 Nov, qualified by A3) | A `margin` line in the root's base declarations |

### Locking tests (must stay green)
| Spec file | What it asserts today |
| :--- | :--- |
| `tests/unit/composables/useBloomreachVsfConfig/load.spec.ts` | Existing sections save; a failed request sets the error. |
| `components/brompton/organisms/PageHero/PageHero.spec.ts` | The organism's images, text, and links. |
| `components/brompton/molecules/StoreFinderDetails/StoreFinderDetails.spec.ts` | Book a Test Ride button, the BS-3813 click events, and the BS-1400 address rows. |
| `components/brompton/molecules/StoreFinderBTRF/StoreFinderBTRF.spec.ts` | Overlay visibility and close actions. |
| `components/brompton/molecules/StoreFinderMap/StoreFinderMap.spec.ts` | `#store-finder-map` and the map constructor. |
| `tests/unit/composables/useStoreFinder/helpers.spec.ts`, `useStoreFinder.spec.ts` | Finder filters and the 300-mile search. |
| `tests/unit/composables/useGTM/helpers.spec.ts` | `getTestRidePageType` mapping. |
| `components/brompton/organisms/RegistrationForm/RegistrationForm.spec.ts`, `pages/Register/Register.spec.ts` | Other readers of the config store. |

### QA smoke (human)
QA tests AC1 after the wiring step. The picture rows pass only once Asitha adds `heroImage` and an editor fills it on the channel under test; until then they are expected to show no banner.

- [ ] Happy path: With the store-finder flag on, open `/find-a-store/test-ride` on a channel whose group is filled (the US test channel `en-us-msf_dev` today) below 1024px. The heading, intro, and model heading show the Bloomreach text, the store and contact headings and Send Request show the code sentences until their fields exist, and the three empty sections and Send Request appear in that order, with the header above.
- [ ] Picture (pending in Bloomreach): Once `heroImage` exists and is filled, the banner picture shows above the heading below 1024px and at 1024px or wider, with the editor's alt text.
- [ ] Page end: After Send Request only the site footer follows. The button looks enabled, and pressing it does nothing.
- [ ] Tab title: The browser tab reads "Try a Brompton | Brompton UK".
- [ ] Old page gone: On the US shop the old "Take a test ride" content page (paragraphs, "Ideal if you:" list, FIND A STORE button) no longer shows at this address.
- [ ] Wide window: At 1024px or wider the form is still one column.
- [ ] Full-width banner: With a picture in the group (a filled channel, or a local store value while `heroImage` is pending), at 375px and at 1280px the banner's left edge is at x=0 and its width equals the window width.
- [ ] Prototype column, banner and map (26 Nov 2026, prototype smoke A1 to A4): with a picture in the group, at 320, 375, 390 and 600px the banner runs the window width and is 16:10 (200px tall at 320px, 234px at 375px), and "Try a Brompton" is visible without scrolling on a 375x812 window. At 768 and 1023px the page is a centred column 600px wide: the banner is 600x375, the heading, intro and section headings start 16px inside the column and run 568px wide, and Send Request is 568px wide and centred (v1.8 draws 552px, the 16px against 24px gutter that the smoke counted as within the threshold). The map box is a square the column's width (320x320 at 320px, 600x600 at 768px) with no side gutter. At 1024px the banner and map look as before this pass. No horizontal scroll from 320 to 768px.
- [ ] Page gutter: At 375px the heading, intro, section headings, and Send Request start 16px from the window edge; at 1280px they start 32px from it. No horizontal scroll at either width.
- [ ] Brand text styles: At 375px "Try a Brompton" shows in Brompton Slab, not bold, at 32px (40px at 1280px). The intro shows in Bilo at 18px, and the three section headings in Bilo, not bold, at 22px (24px at 1280px). The gaps are 24px above the heading, 8px under it, 24px under the intro and each section, and 16px under each section heading.
- [ ] Send Request colour: The button is Brompton Blue (`#002FA7`) with white uppercase Bilo Medium text that is not bold, at 375px and 1280px. With the pointer on it the colour stays the same and a light grey shadow may show under it. While it is pressed and after release it stays flat Brompton Blue with white text: no dark corners, no underline, and no ripple. On a phone the browser's own tap highlight may flash, as on other site buttons.
- [ ] Missing settings: On a channel without the group (UK on the test CMS today), the code sentences show and there is no banner.
- [ ] Absent pieces: No booking overlay and no product sticky bar. On Global the search box stays hidden.
- [ ] Regression: On `/find-a-store/stores/:id`, Book a Test Ride still opens the overlay there.
- [ ] Flag off: `/find-a-store/test-ride` is not this page.
- [ ] Cache: If the edge cached a 404 for this URL, purge it after the first deploy.

### Handover (`pr-and-qa-handover.md`, written by `/implement-ticket`)
- One PR, opened by the developer after the wiring step. Agents never run `gh pr create` in a product repository.
- The picture part of AC1 passes QA only once Asitha adds `heroImage` and an editor fills it; the handover says so.
- Before the release that carries the route, the developer tells the content editors in UK, US, DE, FR, NL, IT, ES, and JP that their live page at `/find-a-store/test-ride` gets replaced.

### Postman (if API/payload changes)
- No Postman change. This story adds no request; the config document request already exists.

---

## How to Defend This in Refinement
- **Why this story wires the config group**: Asitha built the Bloomreach fields and closed BS-3812 with no code, which is how every earlier config group shipped: the story that first shows a group adds its type, store field, loader line, and mock. This page is the first screen that shows the test ride fields, so it adds them once, and later stories reuse the interface and write their own fallback sentences.
- **Why this approach**: The criteria ask for one phone page with the standard hero banner, a heading and intro from the market settings, and the form stacked through Send Request. A sibling route delivers it without touching Find a Store. Each sentence has a code fallback next to its field, so a market that has not filled the group still reads correctly and nothing is logged.
- **Why the gutter sits on the children, not the page**: A margin on the page root also pushed the banner in by 16px, while every CMS hero on the site runs edge to edge. Moving the gutter onto the heading, intro, and sections as padding, as Order Confirmation does, lets the banner span the window and keeps the text inset. BS-3901 then caps the content width inside that gutter without touching the banner.
- **Why a 600px column and a 16:10 banner below 1024px**: PageHero's 80vh height filled a phone's first screen, so "Try a Brompton" sat below the fold, and at tablet widths the text ran up to 976px wide. Prototype v1.8 keeps the phone layout in a centred 600px column with a 16:10 picture and a square map. The overrides sit in this page's stylesheet inside `for-mobile`, so the shared PageHero and every other page keep 80vh, and the 1024px-and-up layout stays BS-3901's. The prototype's sub-390px zoom was not copied: it is how the prototype fits its drawing to a small window, and the brand sizes (D12) stay fixed.
- **Why the fonts and the blue button**: QA compares the page with prototype v1.8, which draws a blue Send Request and lighter headings than the site's default bold. The Brompton brand toolkit settles both. It names `#002FA7` as Brompton Blue, says text on it is white, and sets headlines in Brompton Slab at regular weight and titles and body in Bilo. The site loads one file per weight, so the bold the browser adds to headings today is a fake bold the toolkit does not allow. The colour sits on this page's button only, because no other CTA on the site is blue and a change to the shared button would restyle every one of them. Where the toolkit and the prototype disagree (the prototype's Arial), the toolkit wins.
- **Why the two tickets split**: The working tree held BS-3901's wide layout too, which made BS-3801's QA row "still one column at 1024px" fail on correct BS-3901 work. Splitting lets each ticket be tested and tracked against its own spec.
- **Alternatives rejected**: A shared copy reader with a blank-field log was dropped on 22 Nov, because no other config group has one and the team's pattern keeps fallbacks in the component. Mounting PageHero with an empty picture would leave an 80vh blank block. Binding the copy with `v-html` would render unsanitized markup from the CMS. Passing the heading into PageHero would print markup as text. Pointing the URL at `StoreFinder.vue` would show today's search. Calling `useStoreFinder()` would overwrite `sf_results`. Sanitizing the image would turn `&` in its URL into `&amp;`.
- **Invariants protected**: Randem stays the dealer directory. `sf_results` stays the Find a Store list. The nine existing config sections keep their assignments. The header and search stay. The page adds no analytics event and copies no hashed contact data.
