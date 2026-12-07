# `BS-3801` — Jira Technical Analysis (`jira-tech-analysis.md`)

> **Audience**: The developer who pastes this into Jira, plus Product, QA, and Delivery who read that field.
> **Dashboard Copy Block**: Copy the fenced block below into the Jira **Technical Analysis** field (`customfield_11167`). The dashboard **Copy for Jira** button copies this block as rich text.
> **Complexity Tier**: M — `3.5` Dev Total SPs. The tier does not change the Jira headings.
> **Names**: config group (`testRideFormConfig`), group type (**VueStorefrontTestRideFormConfigBR**), picture (`heroImage`), banner (**PageHero**), copy object (**copy**), Closest store, map box (`#test-ride-map`), Send Request button (`#test-ride-submit`).
> **AI Agent Detail**: The full 9-point implementation spec lives in `agent-tech-spec.md`. Do not paste that file into Jira.

---

## Copy-Ready Block for Jira `Technical Analysis` Field

````markdown
### Bloomreach
- Currently the `testRideFormConfig` config group from BS-3812 is filled only on the US test channel (`en-us-msf_dev`), so editors will have to fill it on each other channel in the Vue Storefront config document
- The picture `heroImage` (Image, with its alt text) will have to be added to the config group under exactly this name, as agreed with Asitha on 22 Nov 2026
  - `storeHeading`, `contactHeading`, and `sendRequestLabel` will not be added: the translation sheet v1.9 marks them "Language file/hardcode", so they are language-file keys (BS-3812, 3 Dec 2026)
  - The picture in AC1 can be tested only on a channel where an editor has filled `heroImage`
- The content pages published today at this address in UK, US, DE, FR, NL, IT, ES, and JP will stop showing once the route ships, so their content editors should be told before the release that carries it

### types\bloomreach\VueStorefrontConfigBR.ts
- **VueStorefrontTestRideFormConfigBR** should be added with the 13 delivered fields: `inlineCardHeading`, `inlineCardBody`, `heading`, `intro`, `box1Heading`, `box1Intro`, `box2Heading`, `box2MultiSelectItem` (string[]), `box3Heading`, `box3MultiSelectItem` (string[]), `crmSignup`, `confirmBodyHeading`, and `whatToExpectItems` (**RichTextEditorBR**)
  - `heroImage` (**ImageBR**, alt text in `imageAlt`) should be added as optional
- An optional `testRideFormConfig` should be added to **VueStorefrontConfigBR** after line 134
- The nine required sections of **VueStorefrontConfigBR** will have to be maintained as-is

### stores\bloomreachVsfConfig.ts
- `testRideFormConfig` should be added to the state interface after line 23 and set to `null` in `state()` after line 36
- The getters will have to be maintained as-is

### composables\useBloomreachVsfConfig\index.ts
- `testRideFormConfig` should be added to the **storeToRefs** list after line 33
- In **load()**, after line 69, the config group should be stored as received, or `null` when the document has no `testRideFormConfig`, because channels are filled one at a time and **load()** runs on every page
  - `whatToExpectItems.value` should be sanitized with its own `sanitizeHtml` call that passes no options, so the package defaults keep the list, paragraph and link tags the Bloomreach rich text editor writes and strip `<script>`, and BS-3807 receives its three items as a safe list, as decided on 26 Nov 2026 at SindujanK's request
  - `whatToExpectItems` itself should not be guarded, because it is always filled where the group exists, as decided on 25 Nov 2026
  - The picture should be left unsanitized, because **sanitizeHtmlValue** turns `&` in an image URL into `&amp;`
- **sanitizeHtmlValue** with its other callers, the nine existing assignments, the single request, and the 502 and 503 warning will have to be maintained as-is

### lang\*.js (en, en-US, en-SG, de, fr, nl, es, it, ja)
- Currently the store heading, contact heading, and Send Request label are read from the config group, so after BS-3812's 3 Dec 2026 decision they should be added as the keys "Select your closest store", "Your contact details", and "Send Request", with the sheet v1.9 row 22, 28, and 37 translations
- Every existing key will have to be maintained as-is, and a key that already exists unchanged should be reused

### nuxt.config.js
- A `test-ride-request` route with path `/find-a-store/test-ride` and component `pages/TestRide/TestRide.vue` should be pushed as a sibling of `store-finder`, inside the finder flag between lines 238 and 251
- No `pages/find-a-store/test-ride.vue` should be created, so the URL stays behind the finder flag
- The catch-all route, the finder routes, the HTTP cache **matchRoute**, and **sortRoutes** in line 253 will have to be maintained as-is

### pages\TestRide\TestRide.vue
- A new page can be created with **defineComponent** and **setup()**, following the bike registration page
- `testRideFormConfig` should be read from the config store with **storeToRefs**, and a **copy** object should give each sentence from the config group, or its code sentence when the field is blank:
  - heading from `inlineCardHeading`, else "Try a Brompton"
  - intro from `inlineCardBody`, else "Submit this form and the store will contact you to schedule an appointment."
  - model section heading from `heading`, else "Which model(s) do you want to try?"
  - Closest store heading from the language key "Select your closest store"
  - contact heading from the language key "Your contact details"
  - Send Request button label from the language key "Send Request"
- Each sentence should be rendered as text, not `v-html`, because these fields skip the sanitizer
- `h1.test-ride__heading` and `.test-ride__intro` should be followed by sections `test-ride-model`, `test-ride-closest-store`, and `test-ride-contact`, each with its heading, and an empty `#test-ride-map` inside Closest store
- `#test-ride-submit` should be added as `type="button"`, as the last child of the page root, in its normal enabled style with no action. BS-3804 adds the click, its errors, and a disabled state only while a request is being sent
- **PageHero** should be mounted first only when `heroImage` gives a URL, with the picture read by **getImageUrlFromBR** and **getImageAltFromBR** passed as **mobileImage**, **mobileImageAlt**, **desktopImage**, and **desktopImageAlt**, and no heading, text, or call-to-action props
  - An empty picture mounts no **PageHero** and writes no log, because **PageHero** keeps an 80vh height with no picture
- The browser tab title should be set from the heading with **useMeta**, as `pages/KlarnaFAQs.vue` does, so it reads "Try a Brompton | Brompton UK"
- **Assumption**: The heading and intro sit under the picture, because **PageHero** prints its heading as plain text
- *useStoreFinder*, **StoreFinderMap**, **StoreFinderBTRF**, and `sf_results` will have to be maintained as-is, with no import, no `<br-component>`, no `dataLayer` push, and no log on this page

### pages\TestRide\TestRide.scss
- This new file should use one column at every width, with a sized empty box for `#test-ride-map`
- The page root should carry no margin, so **PageHero** runs the full window width like the banners on content pages
- The heading, intro, and sections should carry the page gutter as side padding, `--brom-page-gutter` (16px) on phones and `--brom-page-gutter-lg` (32px) from 1024px, as `pages/OrderConfirmation/OrderConfirmation.scss` does
  - The Send Request button should be centred at the window width less two gutters, because padding on the button would widen the button itself
- The heading rule in lines 17 to 19 should take `--font-family--brompton-slab` at `--font-weight--normal`, as the Brompton brand toolkit asks (decided on 25 Nov 2026)
  - Its margin shorthand should become `--brom-spacer-base` above and `--brom-spacer-xs` below
- The intro rule in lines 21 to 23 should take `--font-size--lg` (18px)
- The intro and section margins in lines 22 and 26 should drop from `--brom-spacer-lg` to `--brom-spacer-base`
- The section heading rule in lines 29 to 31 should take `--h3-font-size`, `--h3-line-height`, and `--font-weight--normal`
  - That gives 22px on phones and 24px from 1024px, and its margin drops to `--brom-spacer-sm`
- The Send Request rule in lines 39 to 47 should take background `#002fa7` (Brompton Blue) and `--c-white` text in uppercase `--font-family--bilo-medium` at `--font-weight--normal`
  - An `&:hover` rule should repeat both colours, so the button stays blue on hover, where the shared light shadow may show
  - An `&:active` rule should set the `background` shorthand to the blue and `--button-text-decoration: none`, so a press stays flat blue with no dark corners, underline, or ripple
  - Currently no token holds `#002FA7`, so the colour is held once in a custom property on this page's button and the shared **sf-button** styles stay as they are
- The page root rule, the rule order, the single margin shorthand on the heading, and **PageHero.scss** will have to be maintained as-is

### tests\__mocks__\bloomreachVsfConfig.mock.ts
- A separate **createTestRideFormConfigMock()** should be exported after line 252, with the US test channel values, the four agreed fields, and a picture URL containing `&h=2`
- **createBloomreachVsfConfigMock()** will have to be maintained as-is

### tests\unit\composables\useBloomreachVsfConfig\load.spec.ts
- A test can be added after line 47 that checks the config group is stored, with a picture URL containing `&h=2` unchanged
- A test can be added that checks a document without `testRideFormConfig` stores `null`
- A test can be added that checks `whatToExpectItems` keeps its `p`, `ul` and `li` tags and an allowed link, and loses a `<script>`

### pages\TestRide\TestRide.spec.ts
- The four first-pass tests in lines 25 to 68 should mount with a config store whose config group is `null`, so they check the code sentences
  - The import test should also forbid *useTestRideCopy* and *useLogger*
- A test can be added that checks a page with no picture renders no **PageHero**, no `img`, and no `br-component`
- A test can be added that checks a filled config group shows its text in the heading, intro, three section headings, and Send Request button
- A test can be added that checks a filled picture mounts **PageHero** first with the same URL and alt on the phone and wide images
- A test can be added that checks a config group without the four agreed fields shows the market heading, intro, and model heading, with the code sentences for the rest
- A test can be added that checks the tab title follows a market heading
- A test can be added that checks markup in each of the six sentences renders as text
- A test can be added that checks the page root rule in `TestRide.scss` has no margin
- A test can be added that checks the heading, intro, and section heading rules in `TestRide.scss` hold their brand font, size, and weight
- A test can be added that checks the Send Request rule and its hover rule in `TestRide.scss` hold `#002fa7` and white text in uppercase Bilo Medium
- A test can be added that checks the Send Request press rule in `TestRide.scss` keeps the blue and white text and removes the underline
- In a browser at 375px and 1280px, a filled picture should span the full window width while the text starts 16px and 32px from the edge
  - The heading should show in Brompton Slab and not bold, and Send Request should stay blue when hovered and when pressed
````

---

## Dev Total SPs Calculation & Benchmark Breakdown (Do Not Paste into Jira)

> Brompton rule: **`1.0 SP` ≈ 1 developer day ≈ 4 hours** of tracked coding, unit tests, story testing, and PR creation.

| Factor | Value (SP) | Evidence |
| :--- | :--- | :--- |
| Base Scope (`baseScopeSp`) | `2.5` | New page, stylesheet, and spec, plus a sibling route and the four-file config wiring with four loader tests. This is the new-page-shell band. |
| UI / Styling / SDK (`uiAndSdkSp`) | `0.5` | The brand text styles of 25 Nov 2026: five stylesheet rules restyled (Slab heading, Bilo sizes and weights, tighter gaps, a Brompton Blue button with a fixed hover), two stylesheet tests with their mutants, and a browser check of fonts and hover at two widths, about two hours. The column itself stays simple, the Maps work belongs to BS-3803, and the side-by-side layout to BS-3901. |
| CMS / External (`cmsAndExternalSp`) | `0.5` | The `testRideFormConfig` config group wired by the house pattern (type, store field, loader line with one sanitized field, mock), six fields read with their own fallbacks, and a picture that must bypass the shared sanitizer. |
| SSR / Blast Radius (`ssrAndBlastRadiusSp`) | `0.0` | The page never calls `useStoreFinder()`, so `sf_results` stays on Find a Store. |
| **Total → Tier** | **`3.5` → `M`** | |

- **Why this size**: One new routed page that reads a settings group from the market document. On 22 Nov 2026 BS-3812 turned out to be content-system work only, so this story now adds the group's type, store field, loader line, and mock. The shared reader, its logging, and the separate picture-copy step went away in the same change, so the total stayed 3.0. On 25 Nov 2026 the brand text styles added a styling pass with its own tests and browser check, which moves the styling factor to 0.5 and the total to 3.5.
- **Sizing comparisons**:
  - `BS-3662 (2.5 SP — Convert Login from popup to dedicated page: a new page, a new route above the catch-all, and a header change)`. Same page-and-route shape. BS-3801 adds the config group wiring and the picture, so it is half a point higher.
  - `BS-3679 (2.5 SP — Convert Account Creation from popup to dedicated page: the same page-and-route shape as BS-3662)`.
- **Siblings this shell serves (not shipped)**: BS-3802 fills Model(s), BS-3803 fills Closest store and the map, BS-3804 fills contact details, and BS-3901 adds the wide layout. Each relies on `BS-3801#C1`.
- **AI Agent Spec**: `.scratch/work/BS-3801/agent-tech-spec.md`
