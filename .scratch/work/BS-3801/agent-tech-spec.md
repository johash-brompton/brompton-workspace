# BS-3801 — 9-Point AI-Agent Technical Spec (`agent-tech-spec.md`)

> **🎯 Model Fit**: Tier Standard | **Operating Mode**: Scout (Read-Only Product Code)
> **Audience**: AI agents (`/implement-ticket`, `/senior-review`) and developers who need exact file paths, line ranges, interfaces, and Red-Green verifier steps.
> **Not for Jira paste**: Human-facing Three-Amigos copy lives in `jira-tech-analysis.md` (Tier M).
> **Specification Basis**: Final Agreed Requirements (3 GREEN / 0 RED, A3 withdrawn 21 Oct 2026, phone scope confirmed 27 Oct 2026, developer grill against prototype v1.8 on 18 Nov 2026, no open product questions)

Verified Codebase: `brompton-vsf` `origin/dev` @ `5c262cf7` (`5c262cf7014e83bc78c56558c7c3f101b4c30656`, fetched 11 Nov 2026). Local `HEAD` is `ba97db51` on `dev`, so every read used `git show origin/dev:<path>`. First verified on `0a068e28` (14 Oct 2026). Of the 22 commits since then, none touches `nuxt.config.js`, `VueStorefrontConfigBR.ts`, `stores/bloomreachVsfConfig.ts`, `useBloomreachVsfConfig/index.ts`, `PageHero.vue`, `layouts/default.vue`, or `pages/_.vue`. The junction-pinning removal (`5c262cf7`) moved the `useStoreFinder` lines cited below, and BS-3813 added a test-ride click push to `StoreFinderDetails.vue`. Bloomreach, Randem Retail, and Google were not called live.

The 18 Nov revision applies the developer grill (`grill-log.md`, nine decisions, none routed to Product). Prototype v1.8 is indicative and the criteria win where the two differ. The page sets a browser tab title, the model and store headings take v1.8's wording as BS-3812 fallbacks, and Send Request keeps its normal look while BS-3804 owns the greyed-out state. The live content pages at this address in eight markets are replaced. `brompton-vsf` `origin/dev` moved to `61bc4263`; no commit since `5c262cf7` touches `nuxt.config.js`, `pages/`, `VueStorefrontConfigBR.ts`, the PageHero organism, or `useBloomreachVsfConfig`.

The 11 Nov revision replaces the separate `testRidePageConfig` group with the single `testRideConfig` group that BS-3812 creates. This page reads its copy through BS-3812's reader (`BS-3812#C3`). The heading and the intro moved under the banner, because PageHero prints `headingText` as plain text. The hero image became one `ImageBR` field read by the existing image helpers.

---

## 1. Executive Summary
- **Ticket**: `BS-3801` — Request page: `/find-a-store/test-ride` layout and intro Mobile
- **Target Repository**: `brompton-vsf`
- **Verified Against**: `origin/dev` @ commit `5c262cf7`
- **Dev Total SPs**: `3.0` · **Complexity Tier**: `M`
- **Specification Basis**: Final Agreed Requirements
- **One-sentence outcome**: On a phone, a customer opens `/find-a-store/test-ride` and sees the standard hero banner picture, the heading and intro, then one column of Model(s), Closest store, contact details, and Send Request, with nothing after that button except the layout footer.

`brompton-cornerstone` and `brompton-integrations` stay untouched. This shell does not submit a request, email a dealer, or take an enquiry number. Model choices are BS-3802, store search and the map are BS-3803, contact fields are BS-3804, the empty-search message is BS-3799 and BS-3803, the wide layout is BS-3901, and the copy catalogue with its UK English defaults is BS-3812.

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
   - Evidence: `components/brompton/molecules/StoreFinderDetails/StoreFinderDetails.vue:143-148`
5. **Config is per market, loaded once by the layout**: `load()` copies named sections of `vue-storefront/config` for the current channel. HTTP 502 or 503 calls `Logger.warn`, which production drops. Every other failure calls `Logger.error`. Under Jest the log level is `none`.
   - Evidence: `composables/useBloomreachVsfConfig/index.ts:53-77`; `layouts/default.vue:98` and `:121-126`; `composables/useLogger/index.ts:13-27`
6. **The sanitizer rewrites `&`**: `sanitizeHtmlValue` (`useBloomreachVsfConfig/index.ts:10-19`) uses `sanitize-html` 2.11.0, which escapes `&` to `&amp;` in text. An image URL with a query string must not pass through it.
   - Evidence: `package.json:86`; `node_modules/sanitize-html/index.js:615-624` (working tree, the one non-`origin/dev` read)
7. **PageHero prints its heading as text**: `headingText` renders with `{{ }}` and `marketingText` with `v-html`. Both image props are required strings, and each image renders only when its string is non-empty.
   - Evidence: `components/brompton/organisms/PageHero/PageHero.vue:12-29`, `:33-36`, `:110-125`

---

## 3. Implementation Approach (Ponytail Minimalism Ladder)

| Rung | Finding |
| :--- | :--- |
| 1. History & Sibling Check | The 27 Oct 2026 09:21 UTC acceptance criteria are the build. BS-3901 (cloned 27 Oct 09:02 UTC) owns the wide layout. BS-3812 creates the `testRideConfig` group, its loader, and `useTestRideCopy().text(key)`; this story consumes that as `BS-3812#C3`. BS-3802, BS-3803, and BS-3804 fill the sections. BS-3808 keeps the new Test ride bar off this URL. |
| 2. Wiki → Graph → Code | `.wiki/domain/find-a-store.md` records the missing route and the catch-all. Re-read on `origin/dev` @ `5c262cf7` by the codebase navigator and the blast-radius auditor; no claim was taken from `.wiki/` unread. |
| 3. Existing Composable / Service | The layout's existing `load()`, BS-3812's reader for every sentence, the PageHero organism for the picture, and `helpers/getImageUrlFromBR.ts:9-32` for the image URL and alt text. Do not call `useStoreFinder()`, `useRandem`, or `StoreFinderMap`. Do not mount the CMS wrapper `components/cms/page/PageHero.vue`, which reads a Bloomreach page component. |
| 4. Platform Native | One sibling `routes.push` inside the existing `NUXT_ENV_STORE_FINDER_ENABLED === 'true'` block, before `sortRoutes`. |
| 5. Installed Package | None added. Google Maps stays out of this story. |
| 6. Minimal Extension | One optional `heroImage?: ImageBR` on BS-3812's `VueStorefrontTestRideConfigBR`, and a raw copy of it in `load()` after BS-3812's sanitized assignment. |
| 7. New Logic (only if needed) | New page `pages/TestRide/TestRide.vue`, its stylesheet, and its spec. |

**Chosen approach**: Registering a sibling route at `/find-a-store/test-ride`, only while Find a Store is switched on, replaces the catch-all for that path. The page asks BS-3812's reader for six sentences, so a blank market key shows the UK English default and the reader writes the error log. It takes the hero picture from `testRideConfig.heroImage` with the existing image helpers and passes it to PageHero as the phone image only. The heading and intro render under the banner as sanitized HTML from the reader. Three empty sections and a Send Request button follow in one column, and the page ends there with no Bloomreach container.

---

## 4. Exact Files to Modify & Create

### Modify
| File | Change | Preserve |
| :--- | :--- | :--- |
| `nuxt.config.js` | Inside the flag block at `238-251`, push the `test-ride-request` route below as a sibling of `store-finder`, before `sortRoutes(routes)` at `253`. | Catch-all `/*` at `231-235`. The `store-finder` and `store-finder-details` routes at `239-250`. HTTP cache `matchRoute` at `125-132`. No `process.env` read added. |
| `types/bloomreach/VueStorefrontConfigBR.ts` | On `VueStorefrontTestRideConfigBR` (created by BS-3812), add optional `heroImage?: ImageBR`. `ImageBR` is already imported at line `4` from `./MediaBR`. | `VueStorefrontConfigBR` at `125-135` keeps its nine required sections. BS-3812's catalogue keys stay as BS-3812 wrote them. |
| `composables/useBloomreachVsfConfig/index.ts` | After the `testRideConfig` assignment that BS-3812 adds after line `69`, copy `document.testRideConfig.heroImage` onto the stored group unchanged when it is an object. | `sanitizeHtmlValue` at `10-19`. The assignments at `53-69`. BS-3812's catalogue loop. The 502/503 warn at `71-73`. |
| `tests/unit/composables/useBloomreachVsfConfig/load.spec.ts` | Add the two cases in section 9. | `should save API response to bloomreachVsfConfig store` and `should set up error if API request fails`, plus BS-3812's cases. |

```javascript
routes.push({
  name: 'test-ride-request',
  path: '/find-a-store/test-ride',
  component: resolve(__dirname, 'pages/TestRide/TestRide.vue')
});
```

```typescript
const heroImage = document.testRideConfig?.heroImage;
if (testRideConfig.value && heroImage && typeof heroImage === 'object') {
  testRideConfig.value = { ...testRideConfig.value, heroImage };
}
```

### Create (if any)
| File | Purpose | Follows |
| :--- | :--- | :--- |
| `pages/TestRide/TestRide.vue` | `defineComponent` and `setup()` from `@nuxtjs/composition-api`. Reads `testRideConfig` from `useBloomreachVsfConfigStore` with `storeToRefs`, and `text` from `useTestRideCopy()`. Mounts the PageHero organism with `mobileImage` from `getImageUrlFromBR(heroImage)`, `mobileImageAlt` from `getImageAltFromBR(heroImage)`, `desktopImage=""`, and no `headingText`, `marketingText`, or call-to-action props. Under it: `<h1 class="test-ride__heading" v-html>` with `text('formHeading')` and `<div class="test-ride__intro" v-html>` with `text('formIntro')`. Then sections `#test-ride-model`, `#test-ride-closest-store` containing an empty `#test-ride-map`, and `#test-ride-contact`, each headed by `text('modelSectionHeading')`, `text('storeSectionHeading')`, and `text('contactSectionHeading')`. Last child of the page root: `<button id="test-ride-submit" type="button">` with `text('sendRequestLabel')`, in its normal enabled style with no click handler. When the image URL is `''`, call `Logger.error('testRideConfig.heroImage')`. No `<br-component>`. Browser tab title: `head: {}` on the component and `useMeta(() => ({ title: text('formHeading').replace(/<[^>]*>/g, '') }))` in `setup()`, so the layout's `titleTemplate` (`layouts/default.vue:216`) gives "Try a Brompton \| Brompton UK". No meta description. | `pages/BikeRegistration/BikeRegistration.vue` (`defineComponent` `:199`, `setup()` `:215`, `storeToRefs` `:218`); `useMeta` with `head: {}` as in `pages/KlarnaFAQs.vue:20,31` |
| `pages/TestRide/TestRide.scss` | One column at every width. `#test-ride-map` is a sized empty box inside Closest store. No side-by-side rule; that is BS-3901. | `pages/BikeRegistration/BikeRegistration.scss` |
| `pages/TestRide/TestRide.spec.ts` | Section 9 cases. | `pages/Register/Register.spec.ts` (page spec with a testing Pinia store) |

Do not create `pages/find-a-store/test-ride.vue`. Nuxt builds file routes before `extendRoutes` (`nuxt.config.js:150`), so a file there would publish the URL with the flag off. The `pages/TestRide/` folder still gets Nuxt's automatic `/TestRide/TestRide` route, as `pages/StoreFinder/` does today; closing that is out of scope.

Leave these files unchanged: `pages/StoreFinder/StoreFinder.vue`, `StoreFinderDetails.vue`, `StoreFinderMap.vue`, `StoreFinderBTRF.vue`, `composables/useStoreFinder/index.ts`, `composables/useTestRideCopy/index.ts`, `stores/bloomreachVsfConfig.ts`, `components/brompton/organisms/PageHero/PageHero.vue`, `helpers/getImageUrlFromBR.ts`, `pages/_.vue`, `layouts/default.vue`, `Header.vue`, `pages/Product/Product.vue`, and `lang/*.js`.

### Key contracts (interfaces, `ssrRef` keys, env mappings)
- Copy — consumed as `BS-3812#C3`. Do not restate defaults on this page, do not log catalogue keys here, and do not sanitize the reader's output again.
- `heroImage` — `ImageBR` (`cdnImage`, `imageAlt`), the shape `headerMerchandisingConfig.backgroundImage` already uses in this document. `getImageUrlFromBR` accepts a URL, a JSON array string, or `attributes.cdn_url` in `cdnImage`, so either Bloomreach image widget works.
- `sf_results` — `composables/useStoreFinder/index.ts:18`. This page does not write it.
- `NUXT_ENV_STORE_FINDER_ENABLED` — read only at `nuxt.config.js:238` while routes are built. The page does not read it.
- `getTestRidePageType` (`composables/useGTM/helpers/index.ts:169-175`, BS-3813) returns `'other'` for route name `test-ride-request`; today the path resolves through the catch-all. No event on this page reads it.

### Cross-story contracts

| ID | Provides | Consumers | Contract |
| :--- | :--- | :--- | :--- |
| C1 | Page shell of `pages/TestRide/TestRide.vue` | BS-3802, BS-3803, BS-3804, BS-3901 | Order inside the page root: PageHero (picture only), `h1.test-ride__heading`, `div.test-ride__intro`, `section#test-ride-model`, `section#test-ride-closest-store` containing an empty `#test-ride-map`, `section#test-ride-contact`, and `button#test-ride-submit` with `type="button"` as the last child. The button renders in its normal enabled style with no click handler. BS-3804 adds the click handler, its AC2 errors, and a `disabled` state only while a request is in flight. The button has no greyed-out look while the form is incomplete (BS-3804 grill D1, 18 Nov 2026). Each section starts with its heading from BS-3812's reader, and the model section has no help line under it; BS-3802 adds "Select all that interest you." with its picker. No "already requested" or rescheduling notice. The heading and intro are not passed into PageHero. The page mounts no `<br-component>`, imports nothing from `useStoreFinder`, and pushes no `dataLayer` event. |
| C2 | Route `{ name: 'test-ride-request', path: '/find-a-store/test-ride' }` in `nuxt.config.js` | BS-3803, BS-3808, BS-3810, BS-3811 | Registered as a sibling of `store-finder` inside `NUXT_ENV_STORE_FINDER_ENABLED === 'true'`, so the path is served only when Find a Store is on. With the flag off, the path falls through to the catch-all. |
| C3 | `testRideConfig.heroImage` (`ImageBR`, optional) | BS-3901 | Stored unsanitized by `load()`. The page reads it with `getImageUrlFromBR` and `getImageAltFromBR` and passes them to PageHero `mobileImage` and `mobileImageAlt`, with `desktopImage=""`. An empty URL renders no picture and calls `Logger.error('testRideConfig.heroImage')`. An empty alt renders `alt=""` with no log. |

---

## 5. Technical Blockers & Story Dependencies
| Item | Status | Impact |
| :--- | :--- | :--- |
| Open product questions | Resolved | None. The 27 Oct 2026 09:21 UTC acceptance criteria are the build. |
| BS-3812 copy group and reader | Blocks implement | `BS-3812#C3`. `testRideConfig`, `VueStorefrontTestRideConfigBR`, and `useTestRideCopy` are absent on `origin/dev` @ `5c262cf7` and on every branch. Start this branch from a `dev` that contains BS-3812. |
| Section heading words | Decided by developer in grill, 18 Nov 2026 | The criteria give the section order but no heading text, so the prototype is the guide. BS-3812's fallbacks become "Which model(s) do you want to try?", "Select your closest store", and "Your contact details" (`BS-3812#C3`, edited 18 Nov). Editors can publish other wording per market. The page does not restate them. |
| Hero image widget | **Assumption** | Bloomreach was not opened. The field is `ImageBR`, as `headerMerchandisingConfig.backgroundImage` is, and `getImageUrlFromBR` also reads a JSON-string or URL `cdnImage`. Confirm the widget with the content editor who publishes the group. |
| Heading position | **Assumption** | The criteria list hero image, heading, intro, then the form. PageHero would print a rich-text heading as raw text, so the heading and intro sit directly under the picture. |
| Bloomreach page at `/find-a-store/test-ride` | Decided by developer in grill, 18 Nov 2026 | Live content pages answer at this address today in UK, US, DE, FR, NL, IT, ES, and JP (public GET on 18 Nov). The new route replaces them and carries nothing over. The developer decided no PO question is needed. Tell content editors before release. |
| BS-3802, BS-3803, BS-3804, BS-3901 | Later stories fill the shell | They rely on C1. BS-3803 binds its map to the existing `#test-ride-map`. |
| BS-3799 empty-search message | Does not block | This story's given is a market with participating stores. BS-3803 shows that message. |
| BS-3808 Test ride bar | Does not block | That bar is absent on this URL by BS-3808's own rule. |

---

## 6. Blast Radius & 11 Storefronts
- **Shared callers**: `useBloomreachVsfConfig()` is called only from `layouts/default.vue:98`. Twenty-two production files read other fields of `useBloomreachVsfConfigStore` by `storeToRefs`; none reads `testRideConfig`, so one optional field leaves them as they are. `VueStorefrontConfigBR` is used by `tests/__mocks__/bloomreachVsfConfig.mock.ts`, which stays assignable because the field is optional. The PageHero organism's only importer is `components/cms/page/PageHero.vue:34`; this page is the second, and the organism does not change. `getImageUrlFromBR` already serves `helpers/formatPlpMerchandisingCard.ts`. `useStoreFinder()` is called only from `StoreFinder.vue:134`.
- **Locking tests**: Section 9.
- **11 storefronts**: Belgium, France, Germany, Global, Italy, Japan, Netherlands, Singapore, Spain, United Kingdom, and United States (`types/storefront/index.ts:1-13`). Every host serves the same unprefixed path, because the `nuxt-i18n` strategy is `no_prefix` (`i18n.config.ts:4`) and `middleware/trailing-slash.ts:3-9` lowercases it. Each channel loads its own document, so a market that has not filled the group shows BS-3812's UK English sentences and no picture until editors publish it. Global has commerce switched off (`storefronts.config.ts:178-193`), so its header keeps the search box hidden (`Header.vue:22-23`) while the page itself renders the same.
- **Env mapping trap**: `NUXT_ENV_STORE_FINDER_ENABLED` is read at route-build time (`nuxt.config.js:238`) and set as a Dockerfile `ARG` before `yarn build`, so changing it at runtime does not add the route. This story adds no `process.env` read; the DevOps content rule `new-env-var` does not apply.

---

## 7. CMS / Env / Config Dependencies
| Dependency | Owner action | Fallback if missing |
| :--- | :--- | :--- |
| `vue-storefront/config` group `testRideConfig`, copy keys | BS-3812 and editors | BS-3812's reader returns the UK English default and logs `testRideConfig.<key>` once per JavaScript context. |
| `testRideConfig.heroImage` | Editors add one image per channel, with alt text in `imageAlt`. | No picture. The page logs `testRideConfig.heroImage`. |
| Wide picture | BS-3901 | From 1024px the banner shows no picture. |
| Page document `/find-a-store/test-ride` | Editors know it stops showing (published today in eight markets) | Not used by the new page. |
| `NUXT_ENV_STORE_FINDER_ENABLED` | Already `true` where Find a Store is on | The route is absent and the catch-all serves the path. |

---

## 8. Security / PII / GDPR
- **PII touched?** No. The shell collects no name, email, or phone, and the only log is the key name `testRideConfig.heroImage`.
- **HTML**: The heading and intro reach `v-html` only as the reader's output, which BS-3812's loader sanitized with the `b`, `i`, `em`, `strong`, and `a` allow-list, or as BS-3812's constants. `heroImage` skips the sanitizer on purpose (invariant 6). PageHero binds it with `:src` and `:alt` (`PageHero.vue:21-29`), and Vue escapes attribute values.
- **GTM / analytics**: The page pushes no `dataLayer` event. PageHero pushes `cta_click` only from `linkClickHandler` (`:216-222`), bound to call-to-action links this page does not pass. Do not copy the overlay's `book_a_test_ride_form` push, which carries `hashed_em` and `hashed_phone_no` (`StoreFinderBTRF.vue:242-253`). The layout's `customer` push (`layouts/default.vue:108-119`) stays unchanged.
- **Secrets**: No new credential, endpoint, or cookie.

---

## 9. Verifier Loop, Locking Tests & QA Smoke Plan

### Red-Green Verifier Loop (`/implement-ticket`)
1. **Baseline Green**: Confirm BS-3812 is on the branch, then run the locking specs below.
2. **Red**: Add the `load.spec.ts` cases and `pages/TestRide/TestRide.spec.ts`. The load case fails because `heroImage` is not copied, and the page spec fails because the page does not exist.
3. **Green**: Add the type field, the loader copy, the route, and the page until the specs and the linter pass.
4. **Mutation**: For each row below, revert the named line and confirm that test fails, then restore it.
5. **Regression**: Re-run the locking specs.

### Unit test cases to add or update
| Spec file | Input | Oracle | Line it must kill |
| :--- | :--- | :--- | :--- |
| `tests/unit/composables/useBloomreachVsfConfig/load.spec.ts` | Document `testRideConfig` with `heroImage.cdnImage` `https://cdn.example/hero.jpg?w=1&h=2` and `imageAlt` `Folding bike` | The stored `testRideConfig.heroImage` equals the input object, and the URL still contains `&h=2` (invariant 6) | The `heroImage` copy in `load()` |
| `tests/unit/composables/useBloomreachVsfConfig/load.spec.ts` | Document with no `testRideConfig` | `testRideConfig` stays `null`, and `axios.get` was called once | The `testRideConfig.value &&` guard |
| `pages/TestRide/TestRide.spec.ts` | `testRideConfig` with every copy key filled and `heroImage.cdnImage` `https://cdn.example/hero.jpg` | `.page-hero__mobile-img` has that `src` and alt `Folding bike`; no `.page-hero__desktop-img`; `.page-hero__title` absent; `h1.test-ride__heading` and `.test-ride__intro` show the filled sentences | `desktopImage=""` and the `mobileImage` binding |
| `pages/TestRide/TestRide.spec.ts` | Same config | Children of the page root, in order, match C1; `#test-ride-map` is inside `#test-ride-closest-store`; `#test-ride-submit` has `type="button"`, is the last child, and shows the filled `sendRequestLabel`; no `br-component` stub renders | The section order and the button position |
| `pages/TestRide/TestRide.spec.ts` | `testRideConfig: null`, `useLogger` mocked, `resetLoggedTestRideCopyKeys()` in `beforeEach` | The heading reads `Try a Brompton` and the button reads `Send Request` (BS-3812 catalogue); no picture; `Logger.error` called once with `testRideConfig.heroImage` and once with `testRideConfig.formHeading` | The page's `Logger.error` call, and no second page-level log of a catalogue key |
| `pages/TestRide/TestRide.spec.ts` | `heroImage` with a URL and empty `imageAlt` | The image has `alt=""`, and `Logger.error` is not called with `testRideConfig.heroImage` | The empty-URL condition on the log |
| `pages/TestRide/TestRide.spec.ts` | `formHeading` `Try a <em>Brompton</em>`, `useMeta` from `@nuxtjs/composition-api` mocked | `useMeta` was called and its title function returns `Try a Brompton` | The `useMeta` title and the tag strip |
| `pages/TestRide/TestRide.spec.ts` | Read the page module source | It does not import `useStoreFinder`, `StoreFinderMap`, `StoreFinderBTRF`, `StoreFinder.vue`, or `sendBookTestRideEmail` | An added finder import |

Mock `~/composables/useLogger`: Jest sets the real logger to `none` (`composables/useLogger/index.ts:15`).

### Locking tests (must stay green)
| Spec file | What it asserts today |
| :--- | :--- |
| `tests/unit/composables/useBloomreachVsfConfig/load.spec.ts` | Existing sections save; a failed request sets the error. |
| `tests/unit/composables/useTestRideCopy/read.spec.ts` (BS-3812) | Filled key, blank key, log-once. |
| `components/brompton/organisms/PageHero/PageHero.spec.ts` | The organism's images, text, and links. |
| `components/brompton/molecules/StoreFinderDetails/StoreFinderDetails.spec.ts` | Book a Test Ride button and the BS-3813 click events. |
| `components/brompton/molecules/StoreFinderBTRF/StoreFinderBTRF.spec.ts` | Overlay visibility and close actions. |
| `components/brompton/molecules/StoreFinderMap/StoreFinderMap.spec.ts` | `#store-finder-map` and the map constructor. |
| `tests/unit/composables/useStoreFinder/helpers.spec.ts`, `useStoreFinder.spec.ts` | Finder filters and the 300-mile search. |
| `tests/unit/composables/useGTM/helpers.spec.ts` | `getTestRidePageType` mapping. |
| `components/brompton/organisms/RegistrationForm/RegistrationForm.spec.ts`, `pages/Register/Register.spec.ts` | Other readers of the config store. |

### QA smoke (human)
- [ ] Happy path: With the store-finder flag on, open `/find-a-store/test-ride` on the UK shop below 1024px. The picture, heading, intro, the three empty sections, and Send Request appear in that order, with the header above.
- [ ] Page end: After Send Request only the site footer follows. The button looks enabled, and pressing it does nothing.
- [ ] Tab title: The browser tab reads "Try a Brompton | Brompton UK".
- [ ] Old page gone: On the US shop the old "Take a test ride" content page (paragraphs, "Ideal if you:" list, FIND A STORE button) no longer shows at this address.
- [ ] Wide window: At 1024px or wider the form is still one column and the banner has no picture.
- [ ] Missing settings: On France, while that channel's group is empty, the UK English sentences show and the picture is absent.
- [ ] Absent pieces: No booking overlay and no product sticky bar. On Global the search box stays hidden.
- [ ] Regression: On `/find-a-store/stores/:id`, Book a Test Ride still opens the overlay there.
- [ ] Flag off: `/find-a-store/test-ride` is not this page.
- [ ] Cache: If the edge cached a 404 for this URL, purge it after the first deploy.

### Postman (if API/payload changes)
- No Postman change. This story adds no request.

---

## How to Defend This in Refinement
- **Why this approach**: The criteria ask for one phone page with the standard hero banner, a heading and intro from the market settings, and the form stacked through Send Request. A sibling route delivers it without touching Find a Store. BS-3812 already owns every sentence on the page, so the page asks its reader and keeps one settings group. BS-3901 adds the wide picture and the side-by-side store and map.
- **Alternatives rejected**: A second `testRidePageConfig` group would split the heading from the other test-ride sentences and give editors two places to translate. Passing the heading into PageHero would print rich-text tags as text. Pointing the URL at `StoreFinder.vue` would show today's search. Calling `useStoreFinder()` would overwrite `sf_results`. Mounting the Bloomreach page container would show whatever is published at the path, which the A3 withdrawal removed. Sanitizing the image would turn `&` in its URL into `&amp;`.
- **Invariants protected**: Randem stays the dealer directory. `sf_results` stays the Find a Store list. The header and search stay. The page adds no analytics event and copies no hashed contact data.
