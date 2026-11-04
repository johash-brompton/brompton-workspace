# BS-3801 — 9-Point AI-Agent Technical Spec (`agent-tech-spec.md`)

> **🎯 Model Fit**: Tier Standard | **Operating Mode**: Scout (Read-Only Product Code)
> **Audience**: AI agents (`/implement-ticket`, `/senior-review`) and developers who need exact file paths, line ranges, interfaces, and Red-Green verifier steps.
> **Not for Jira paste**: Human-facing Three-Amigos copy lives in `jira-tech-analysis.md` (Tier M).
> **Specification Basis**: Final Agreed Requirements (3 GREEN / 0 RED, A3 withdrawn 21 Oct 2026, phone scope confirmed 27 Oct 2026, no open product questions)

Verified against `brompton-vsf` branch `dev` @ `0a068e28` (`0a068e281f008dd6860dc5165d2b8417fcaded02`). Synced on 27 Oct 2026 against David Tidy's title and acceptance-criteria edits (27 Oct 09:01 to 09:21 UTC), the clone link to BS-3901, and the parent feature's prototype edit (27 Oct 09:19 UTC). On 23 Oct 2026 `/technical-analysis` re-checked `dev` (still `0a068e28`, no newer commits) and re-read the edit targets in `nuxt.config.js`, `VueStorefrontConfigBR.ts`, `stores/bloomreachVsfConfig.ts`, and `useBloomreachVsfConfig/index.ts`. The 27 Oct sync re-read `PageHero.vue`, `RenderContent.vue:40`, and the Storefront UI breakpoint helper. Every cited range still matches. A 4 Nov 2026 sync (David Tidy's comment linking BS-3901, the 28 Oct Feature Descriptions edit, and his 4 Nov replies on the parent feature) changed no requirement, estimate, or file row here. Junction pinning removal belongs to BS-3800 and BS-3803, because this page sorts no store list.

---

## 1. Executive Summary
- **Ticket**: `BS-3801` — Request page: `/find-a-store/test-ride` layout and intro Mobile
- **Target Repository**: `brompton-vsf`
- **Verified Against**: branch `dev` @ commit `0a068e28` (`0a068e281f008dd6860dc5165d2b8417fcaded02`)
- **Dev Total SPs**: `3.0` · **Complexity Tier**: `M`
- **Specification Basis**: Final Agreed Requirements
- **One-sentence outcome**: On a phone, a customer in a market that has participating stores opens `/find-a-store/test-ride` and sees the standard hero banner, then one column of model, Closest store, contact details, and Send Request, and nothing after that button except the layout footer.

`brompton-cornerstone` and `brompton-integrations` stay untouched. This shell does not submit a request, does not email a dealer, and does not take an enquiry number. Model choices, store search, contact fields, the empty-market message, and the rest of the test-ride copy catalogue belong to BS-3802, BS-3803, BS-3804, BS-3799, and BS-3812.

The acceptance criteria David Tidy saved at 09:21 UTC on 27 Oct 2026 are the requirements. That edit names the hero image as a standard Bloomreach hero banner and stacks the form as model(s), closest store and map, contact details, and a submit button. The 21 Oct 09:53 edit had already deleted the hire, subscription, and FAQ scenario (A3). The 14:14 edit on 9 Oct had already removed the line that hid navigation, search, and chat, and kept store-page and Find a Store test-ride actions on today's screen. Asitha Navaratne's 21 Oct 10:21 comment says the page ends after Send Request. David renamed this story to the phone layout at 09:01 UTC the same morning as the criteria edit, and Jira recorded BS-3901 as the clone for the wide layout at 09:02 UTC. BS-3901 puts the closest store and the map beside each other. This spec builds the route, the config group, the shell, and the stacked phone layout.

---

## 2. System Invariants & Cross-System Contracts

1. **Randem is the dealer directory, and this page does not call it**: Store lists come from `useRandem.findNearestStores` (`GET /distance/nearby`). Salesforce in this repository only logs in and reads knowledge articles. This page must not read or write a store.
   - Evidence: `brompton-vsf` @ `0a068e28` — `composables/useStoreFinder/index.ts:44-48`; `.wiki/invariants/cross-system-contracts.md`
2. **A 300-mile circle is not a country-wide answer**: The finder search always sends `radius: 300` and `measure: 'mi'`. An empty circle is not "this country has no test-ride store". This page does not search. That sentence belongs to BS-3799.
   - Evidence: `brompton-vsf` @ `0a068e28` — `composables/useStoreFinder/index.ts:44-48` and `:63-76`
3. **Shared finder state stays on Find a Store**: `useStoreFinder` keeps the raw nearby response in `ssrRef` key `sf_findNearestStoresResponse` and the filtered list in `sf_results`. `ssrRef` is the Nuxt 2 value carried from the server render into the browser. A second caller writes those same keys. The only production caller today is `StoreFinder.vue`.
   - Evidence: `brompton-vsf` @ `0a068e28` — `composables/useStoreFinder/index.ts:20-26` and `:63-76`; `pages/StoreFinder/StoreFinder.vue:127-134`
4. **Find a Store has no nested page slot**: `pageState` is details only when `route.name === 'store-finder-details'`. Every other name stays on the finder. No page file contains `<router-view>`.
   - Evidence: `brompton-vsf` @ `0a068e28` — `pages/StoreFinder/StoreFinder.vue:139-141`
5. **The store-page test-ride button stays on the overlay**: The click handler opens the overlay, closes the contact panel, and pushes a `cta_click`. It does not change the route. The button shows when `Test_Ride__c` and `Show_Email_on_COM__c` are both true.
   - Evidence: `brompton-vsf` @ `0a068e28` — `components/brompton/molecules/StoreFinderDetails/StoreFinderDetails.vue:142-146`; `composables/useStoreFinder/helpers/index.ts:49-51` and `:116-119`
6. **Config is per market, and the shared loader has no UK English fallback**: `load()` copies named sections from document `vue-storefront/config`. A missing key stays missing. HTTP 502 or 503 calls `Logger.warn`. Every other failure calls `Logger.error`. Production log level is `error`, so a `warn` is dropped in production.
   - Evidence: `brompton-vsf` @ `0a068e28` — `composables/useBloomreachVsfConfig/index.ts:35-76`; `composables/useLogger/index.ts:13-23`
7. **Accreditation labels stay on `Level__c`**: This shell renders no store card. Later store cards in BS-3803 still derive the customer label from `Level__c`, and the numeric `storeType` stays unused.
   - Evidence: `brompton-vsf` @ `0a068e28` — `composables/useStoreFinder/helpers/index.ts:20-26`

---

## 3. Implementation Approach (Ponytail Minimalism Ladder)

| Rung | Finding |
| :--- | :--- |
| 1. History & Sibling Check | David Tidy's 27 Oct 2026 09:21 UTC acceptance criteria are the build. The hero is a standard Bloomreach hero banner, and the form is stacked: model(s), closest store and map, contact details, submit button. A3 was deleted on 21 Oct. Asitha's 21 Oct 10:21 comment ends the page at Send Request. BS-3901, created 27 Oct 09:02 UTC, owns the wide layout where the store and the map sit side by side. BS-3802, BS-3803, and BS-3804 fill the controls. BS-3808 keeps the new Test ride bar off this URL. BS-3799 owns the empty-market message. BS-3812 catalogues the remaining copy keys, including `sendRequestLabel`. |
| 2. Wiki → Graph → Code | `.wiki/domain/find-a-store.md` already records the missing route, the missing `<router-view>`, and `dynamic-page-container` on the catch-all. Re-read on `dev` @ `0a068e28` by [codebase navigator](b6814ea3-a250-4fb3-b94a-3a42462e12f4) and [blast-radius auditor](ad3b97c5-893e-4a50-98dc-bf61643bc0bc). No cited wiki line was stale. |
| 3. Existing Composable / Service | Reuse the layout's existing `load()` of `vue-storefront/config`. Reuse the PageHero organism (`components/brompton/organisms/PageHero/PageHero.vue`) for the banner. Pass the config image into its phone slot. Do not call `useStoreFinder()`, `useRandem`, or `StoreFinderMap`. Do not mount the CMS wrapper `components/cms/page/PageHero.vue`, because that wrapper reads a Bloomreach page component rather than the config group. |
| 4. Platform Native | One sibling `routes.push` inside the existing `NUXT_ENV_STORE_FINDER_ENABLED === 'true'` block, before `sortRoutes`. Nuxt 2 already filled `routes` from `pages/` before `extendRoutes` runs. |
| 5. Installed Package | `sanitize-html` is already used by the config loader. Google Maps stays out of this story. |
| 6. Minimal Extension | Optional `testRidePageConfig` on the config type, a `| null` store field, one `storeToRefs` entry, and one `?? null` assignment in `load()`. |
| 7. New Logic (only if needed) | New page `pages/TestRide/TestRide.vue` plus its spec. UK English fallback and the missing-key error log live on that page. |

**Chosen approach**: The address is not a Vue page today, so the catch-all is what a customer sees. Registering a sibling route at `/find-a-store/test-ride`, only while Find a Store is switched on, replaces that catch-all for this path. The new page reads an optional settings group the layout already loads. It draws the existing PageHero organism with the phone image, the heading, and the intro from that group, then three empty sections and a Send Request button in one column, and it ends there with no Bloomreach container under the form. The wide image stays empty for BS-3901. The page never writes `sf_results`, so a later visit to Find a Store still shows the finder's own search.

---

## 4. Exact Files to Modify & Create

### Modify
| File | Change | Preserve |
| :--- | :--- | :--- |
| `nuxt.config.js` | Inside `extendRoutes`, before `sortRoutes` at `253`. Inside the existing flag at `238-250`, push `{ name: 'test-ride-request', path: '/find-a-store/test-ride', component: pages/TestRide/TestRide.vue }` as a sibling of `store-finder`, not as a child. Leave Nuxt's automatic route for the `pages/TestRide/` folder in place: `extendRoutes` (`150-254`) never filters file routes, and `pages/StoreFinder/`, `pages/Login/`, and `pages/BikeRegistration/` keep theirs. | Catch-all `/*` at `232-235`. Finder routes at `238-250`. HTTP cache `matchRoute` at `125-132`. No new `env` key. |
| `types/bloomreach/VueStorefrontConfigBR.ts` | Add optional `testRidePageConfig?` on `VueStorefrontConfigBR` (`125-135`) and interface `VueStorefrontTestRidePageConfigBR`. | Existing required sections stay required. `types/bloomreach/index.ts:12` already re-exports this file. |
| `stores/bloomreachVsfConfig.ts` | Add `testRidePageConfig: VueStorefrontTestRidePageConfigBR \| null` to the state interface (`14-24`) and initialise it to `null` (`27-36`). | Getters at `38-49`. No other page reads this field. |
| `composables/useBloomreachVsfConfig/index.ts` | Add `testRidePageConfig` to the `storeToRefs` list (`24-34`). In `load()`, assign `testRidePageConfig.value = document.testRidePageConfig ?? null` beside the existing copies (`53-69`). | No UK fallback in this function. Checkbox sanitizing at `63-66` stays. 502/503 warn at `70-76` stays. |
| `tests/unit/composables/useBloomreachVsfConfig/load.spec.ts` | Assert the new section is stored when the document includes it, and stays `null` when the document omits it. | Existing section assertions stay. The mock remains assignable because the field is optional. |

### Create (if any)
| File | Purpose |
| :--- | :--- |
| `pages/TestRide/TestRide.vue` | Standard hero banner, three empty sections, map region `#test-ride-map` inside Closest store, and a Send Request button after the contact section. No `<br-component>` in the template. Reads `testRidePageConfig` with `storeToRefs`. Mounts `components/brompton/organisms/PageHero/PageHero.vue` with the phone image, heading, and intro. Leaves `desktopImage` as an empty string. Passes no banner call-to-action props. Follows the bike-registration shape: `defineComponent`, `setup()` from `@nuxtjs/composition-api`. |
| `pages/TestRide/TestRide.scss` | One column at every width. The map region is a sized empty box inside the Closest store section. Do not place the map beside the list. That side-by-side layout is BS-3901. Do not restyle PageHero. Its own stylesheet already sets the banner height (`PageHero.scss:6-37`). |
| `pages/TestRide/TestRide.spec.ts` | Red-green cases in section 9. |

Do not create `pages/find-a-store/test-ride.vue`. A file at that path would publish `/find-a-store/test-ride` from Nuxt's file routes even when the flag is not the string `true` (`nuxt.config.js:150` runs after `pages/` is scanned). The `pages/TestRide/` folder also gets an automatic `/TestRide/TestRide` route regardless of the flag, the same way `pages/StoreFinder/` gets one today. That side address is existing site-wide behaviour, and closing it is out of scope for this story.

Leave these files unchanged: `pages/StoreFinder/StoreFinder.vue`, `StoreFinderDetails.vue`, `StoreFinderMap.vue`, `StoreFinderBTRF.vue`, `composables/useStoreFinder/**`, `pages/_.vue`, `layouts/default.vue`, `Header.vue`, `pages/Product/Product.vue`, and `lang/*.json`.

### Key contracts (interfaces, `ssrRef` keys, env mappings)
- `testRidePageConfig` — optional on `VueStorefrontConfigBR`. Fields: `heroImage` (string of JSON, same shape as `bikeRegistrationPageConfig.backgroundImage` at `VueStorefrontConfigBR.ts:42-44`), `heroImageAltText` (string), `heading` and `intro` (`RichTextEditorBR`, read `.value` as bike registration does at `BikeRegistration.vue:260-265`), `modelSectionHeading`, `closestStoreSectionHeading`, `contactSectionHeading` (plain strings). Do not add `sendRequestLabel`. BS-3812 owns that key. This page shows the same UK English words, `Send Request`, as a constant until that key exists on the branch.
- Hero URL — `helpers/parseJson.ts` default export. When the result is an array, use the first item's `cdn_url` as PageHero `mobileImage` (`PageHero.vue:21-25`). Pass `desktopImage=""`. PageHero requires both props (`:110-116`). An empty desktop string fails the `v-if`, so no wide image renders. When the URL is missing or the string does not parse, pass an empty `mobileImage` and log `testRidePageConfig.heroImage`. The phone image uses class `smartphone-only`, which Storefront UI hides from 1024px (`node_modules/@storefront-ui/shared/styles/helpers/_breakpoints.scss:1-29`, applied by `_breakpoints-classes.scss`). The wide image uses `desktop-only` and is hidden below 1024px.
- Banner copy — pass the sanitized heading as `headingText` and the sanitized intro as `marketingText` (`PageHero.vue:33-36`). Do not pass `primaryCtaText` or `primaryCtaLink`. The organism pushes a click event only from `linkClickHandler` (`:216-221`), so those omitted props mean this page adds no banner click.
- Visible UK English when a field is missing: heading `Try a Brompton`; intro `Submit this form and the store will contact you to schedule an appointment.`; sections `Model(s)`, `Closest store`, `Contact details`. The button text is the constant `Send Request` and is not logged when config is missing. Log each missing key once with `Logger.error`, including the key name and no customer data. A missing `heroImageAltText` uses an empty alt and is not an error log.
- HTML — sanitize heading, intro, and section headings with the allow-list at `useBloomreachVsfConfig/index.ts:10-18` (`b`, `i`, `em`, `strong`, `a` with `href` and `target`) before `v-html`. Copy that allow-list into the page. Do not change the private `sanitizeHtmlValue` helper.
- Section ids — `test-ride-model`, `test-ride-closest-store`, `test-ride-contact`. Map element id `test-ride-map`, which is a different id from `store-finder-map` (`StoreFinderMap.vue:2`). Button id `test-ride-submit`, `type="button"`, placed after the contact section. The button is the last child of the page root.
- `sf_results` — `composables/useStoreFinder/index.ts:25`. This page does not write it.
- `NUXT_ENV_STORE_FINDER_ENABLED` — read only at `nuxt.config.js:238` while the route table is built. The page does not read it.

---

## 5. Technical Blockers & Story Dependencies
| Item | Status | Impact |
| :--- | :--- | :--- |
| Open product questions | Resolved | None. The 27 Oct 2026 09:21 UTC acceptance criteria are the build. |
| Desktop and mobile split | Resolved, BS-3901 | David created BS-3901 at 09:02 UTC on 27 Oct 2026. Its criteria put the closest store and the map beside each other and say they are not stacked. No design file is attached to either story. This ticket passes an empty `desktopImage` and keeps one column. BS-3901 fills the wide image and the side-by-side layout. |
| Bloomreach page at `/find-a-store/test-ride` | Resolved, no longer needed | A3 is withdrawn, so the page mounts no container. Anything published at that path stops showing once the route ships. Tell content editors before release. The Vue page is HTTP 200. |
| `pages/_.vue` 404 | Resolved by the new route | Registering the route stops the catch-all. `pages/_.vue:37-40` will no longer set HTTP 404 for this path. Do not copy that 404 onto the new page. |
| Layout page model | Resolved, leave it | `layouts/default.vue:3` renders `<br-page>` only when `content` is set. `onSSR` still calls Bloomreach `initialize` for the current path (`101-106`, `128-133`). A successful page model shows the new shell. A null model hides the header and the page together, which is how every route already behaves. |
| BS-3812 copy catalogue | Does not block this page | This story creates `testRidePageConfig` and the hero image, heading, intro, and three section headings. BS-3812 adds the remaining keys on this same object, including `sendRequestLabel` with the default `Send Request`. It should not create a second section. If that story has already added the interface on the branch, extend it and read `sendRequestLabel` instead of the constant. |
| BS-3802, BS-3803, BS-3804 | Later stories fill the sections | They fill `#test-ride-model`, Closest store (replacing `#test-ride-map` with their own map element id), and `#test-ride-contact`. `StoreFinderMap.vue:52-55` and `:117-120` send a popup click to `/find-a-store/stores/:id` when the route name is not `store-finder-details`. BS-3803 must not reuse that click. |
| BS-3799 empty-market message | Does not block | This story's given is a market that has participating stores. An empty section on this page is not that message. |
| BS-3808 Test ride bar | Already specified elsewhere | That bar is absent on this URL. This page does not mount it. |
| BS-3810 and BS-3811 entry links | Do not block | Those stories add the article card and the bike-page link. This story does not add those links. |

---

## 6. Blast Radius & 11 Storefronts
- **Shared callers**: `useBloomreachVsfConfig()` is called from `layouts/default.vue:98` only. Twenty-three pages and components read other fields on `useBloomreachVsfConfigStore`, including the product page, checkout login, the header, bike registration, and the test-ride overlay's checkbox label. None of them read `testRidePageConfig`. One extra `?? null` assignment leaves those fields as they are. `useStoreFinder()` is called from `StoreFinder.vue:134` only. `StoreFinderMap`, `StoreFinderBTRF`, and `StoreFinderCF` are rendered only from `StoreFinder.vue:65-80`. `find-a-store-page-container` is mounted only at `StoreFinder.vue:85`, and only in finder state. `ProductStickyBar` is mounted from `pages/Product/Product.vue:5`.
- **Locking tests**: See section 9. They assert today's finder, overlay, map, and config load. This story adds assertions beside the config-load cases and does not rewrite the finder cases.
- **11 storefronts**: Belgium, France, Germany, Global, Italy, Japan, Netherlands, Singapore, Spain, United Kingdom, and United States (`types/storefront/index.ts:1-13`).
  - The path is `/find-a-store/test-ride` on every storefront host. `nuxt-i18n` strategy is `no_prefix` (`i18n.config.ts:4`), and the trailing-slash middleware lowercases the path (`middleware/trailing-slash.ts:3-7`). Each channel loads its own `vue-storefront/config`. A missing key shows the UK English sentences on the page, including on a market such as France, until that channel's document is filled. Those sentences are not `$t` keys, so `lang/*.json` stays unchanged. Global has commerce switched off (`storefronts.config.ts:178-192`), so the header still renders and the search box stays hidden (`Header.vue:22-23`). The other shops show the search box. This page does not run the finder's default-city search.
- **Env mapping trap**: `NUXT_ENV_STORE_FINDER_ENABLED` is read at route-build time (`nuxt.config.js:238`). `nuxt.config.js` has no `env: {}` block (`publicRuntimeConfig` starts at `291`). Docker sets the variable before `yarn build`, so a runtime change does not add the route. This story adds no `process.env` read on the page. Do not touch `DEFAULT_JUNCTION_PRIORITY_RADIUS` (`composables/useStoreFinder/helpers/index.ts:57`), which is a separate mapping trap.

---

## 7. CMS / Env / Config Dependencies
| Dependency | Owner action | Fallback if missing |
| :--- | :--- | :--- |
| `vue-storefront/config` group `testRidePageConfig` | Editors add the optional group on each channel. `heroImage` is a JSON string with `cdn_url` for the phone banner. `heading` and `intro` are rich text and are passed into the banner. The three section headings are plain strings. Publish UK English on the United Kingdom channel so the error log is reserved for channels that have not been filled. | The page shows the UK English sentences in section 4 and draws no banner image. |
| `heroImageAltText` | Editors add alt text with the phone image. | The phone image renders with an empty alt. That absence is not an error log. |
| Wide banner image | BS-3901. This story passes an empty desktop image. | From 1024px the banner shows the heading and intro with no picture. |
| Page document `/find-a-store/test-ride` | None. The page mounts no container. Editors should know that anything published at this path stops showing. | Not applicable. |
| `NUXT_ENV_STORE_FINDER_ENABLED` | Already set to the string `true` in environments where Find a Store is on. No new variable. | The route is absent and the catch-all handles the path. |
| `lang/*.json` | No new keys. | Not used for this shell. |

---

## 8. Security / PII / GDPR
- **PII touched?** No — the shell collects no name, email, or phone, and it does not render a dealer email address.
- **GTM / analytics**: The page pushes no `dataLayer` event. PageHero's `linkClickHandler` pushes `cta_click` only when a banner link is clicked (`PageHero.vue:216-221`). This page passes no banner link, so that handler does not run. The page must not copy `book_a_test_ride_form`, which sends `hashed_em`, `hashed_phone_no`, and `dealer_email` (`StoreFinderBTRF.vue:232-253`). The layout already pushes a `customer` event, including a signed-in shopper's email and name, on every route except order confirmation (`layouts/default.vue:108-118` and `:175-189`). Leave that push unchanged. `@nuxtjs/gtm` already sends `page_view` when page tracking is on (`nuxt.config.js:277-282`).
- **Cookies / consent**: No new cookie. CMS heading and intro HTML is sanitized before `v-html`.
- **Secrets**: No new credential and no new public endpoint. The page does not call `sendBookTestRideEmail` or `sendTestRideEvent`.

---

## 9. Verifier Loop, Locking Tests & QA Smoke Plan

### Red-Green Verifier Loop (`/implement-ticket`)
1. **Baseline Green**: Run the locking specs in the table below before editing shared callers. The expected result is that they pass on `dev` @ `0a068e28`.
2. **Red**: Add `pages/TestRide/TestRide.spec.ts` and the two `load.spec.ts` cases. Confirm the new page spec fails because the page does not exist, and the load cases fail because the store field does not exist.
3. **Green**: Add the route, the optional config group, and the page until the new specs and the linter pass.
4. **Regression**: Re-run the locking specs. Finder search, the overlay, and the map spec stay green because those files are untouched.

### Unit test cases to add or update
| Spec file | Case | Expected |
| :--- | :--- | :--- |
| `pages/TestRide/TestRide.spec.ts` | Mount with `testRidePageConfig` populated | The phone image `src` is the parsed `cdn_url` on `.page-hero__mobile-img`. No `.page-hero__desktop-img` is rendered. Heading and intro render inside the banner. The three section headings render in order under it. `#test-ride-map` is inside the Closest store section. `#test-ride-submit` reads `Send Request`, its type is `button`, and it is the last child of the page root. No `br-component` is rendered. |
| `pages/TestRide/TestRide.spec.ts` | Module imports | The page module does not import `useStoreFinder`, `StoreFinderMap`, `StoreFinderBTRF`, `StoreFinder.vue`, or `sendBookTestRideEmail`. |
| `pages/TestRide/TestRide.spec.ts` | `testRidePageConfig: null` | UK English sentences render inside the banner. No phone image. `Logger.error` is called for `heroImage`, `heading`, `intro`, and the three section headings. `Send Request` still renders and that label is not logged. Mock `useLogger`. Jest sets the real logger to `none` (`composables/useLogger/index.ts:15`), so an unmocked logger would hide the assertion. |
| `pages/TestRide/TestRide.spec.ts` | Missing `heroImageAltText` with a valid image | The image renders with an empty alt. That key is not logged. |
| `pages/TestRide/TestRide.spec.ts` | Heading HTML contains a `script` tag and an allowed link | The `script` tag is dropped. The allowed link can remain. |
| `tests/unit/composables/useBloomreachVsfConfig/load.spec.ts` | Document includes `testRidePageConfig` | The store field equals that object. |
| `tests/unit/composables/useBloomreachVsfConfig/load.spec.ts` | Document omits `testRidePageConfig` | The store field is `null`, not `undefined`. |

### Locking tests (must stay green)
| Spec file | What it asserts today |
| :--- | :--- |
| `components/brompton/molecules/StoreFinderDetails/StoreFinderDetails.spec.ts` | Book a Test Ride button when both attributes are `TRUE`, and its absence when either attribute is missing. |
| `components/brompton/molecules/StoreFinderBTRF/StoreFinderBTRF.spec.ts` | Overlay visibility, close actions, and the date split. |
| `components/brompton/molecules/StoreFinderMap/StoreFinderMap.spec.ts` | Element `#store-finder-map` and the map constructor. |
| `tests/unit/composables/useStoreFinder/helpers.spec.ts` | Dealer-locator filter, Test Rides filter, and `Level__c` accreditation. |
| `tests/unit/composables/useStoreFinder/useStoreFinder.spec.ts` | `measure: 'mi'`, `radius: 300`, and the cached nearby response. |
| `pages/StoreFinder/StoreFinderUtils.spec.ts` | Details hook uses current results, then `GET /location/{id}`. |
| `tests/unit/composables/useBloomreachVsfConfig/load.spec.ts` | Existing sections still save. The new assertions sit beside them. |

### QA smoke (human)
- [ ] Happy path: With the store-finder flag on, open `/find-a-store/test-ride` on the UK shop at a width below 1024px. The hero banner, heading, intro, and three empty sections appear in order, Send Request is last, and the header is present.
- [ ] Page ends after the button: Scroll past Send Request. Only the site footer follows, and no hire, subscription, or FAQ content appears. Pressing the button does not navigate and does not email a store.
- [ ] Wide window: At 1024px or wider the form is still one column and the banner has no wide picture.
- [ ] Missing settings: On France, while that channel's group is empty, the UK English sentences show and the banner image is absent.
- [ ] Chrome that must be absent: The booking overlay and the product sticky bar are absent. Search is present, and on Global the search box stays hidden.
- [ ] Untouched regression: On `/find-a-store/stores/:id`, Book a Test Ride still opens the overlay on that page. `/find-a-store` still shows search, results, and the map.
- [ ] Flag off: `/find-a-store/test-ride` is not this Vue shell.
- [ ] Cache: The HTTP cache table does not name this path. If a 404 for `/find-a-store/test-ride` was cached at the edge, purge that URL after the first deploy and load it once with a cache bypass.

### Postman (if API/payload changes)
- No Postman change. This story adds no request. Do not fire a request at a production Bloomreach or Randem URL from this work.

---

## How to Defend This in Refinement
- **Why this approach**: The 27 Oct acceptance criteria ask for one phone page at `/find-a-store/test-ride` with the standard hero banner, an intro from the market settings, and the form stacked through Send Request. A sibling route delivers that page and leaves Find a Store's search on its current screen. BS-3901, created the same morning, takes the wide picture and the side-by-side store and map.
- **Alternatives rejected**: Pointing the URL at `StoreFinder.vue` would show today's search, because any route name other than `store-finder-details` is the finder. Calling `useStoreFinder()` would overwrite `sf_results`. Reusing `StoreFinderMap` unchanged would send a pin click to a store page. Mounting the Bloomreach page container to obtain a hero would also show whatever else is published at that path, which the 21 Oct withdrawal of the lower-content scenario removed. A plain image tag would leave the standard banner unused.
- **Invariants protected**: Randem stays the dealer directory. The 300-mile search stays a BS-3799 question. `sf_results` stays the Find a Store list. Header and search stay, because the 14:14 edit removed the hide-navigation line. The new page does not copy the overlay's hashed email and phone event. The banner is mounted without its links, so it adds no click event.
