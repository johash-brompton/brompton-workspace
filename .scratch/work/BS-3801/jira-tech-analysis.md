# `BS-3801` — Jira Technical Analysis (`jira-tech-analysis.md`)

> **Audience**: The developer who pastes this into Jira, plus Product, QA, and Delivery who read that field.
> **Dashboard Copy Block**: Copy the fenced block below into the Jira **Technical Analysis** field (`customfield_11167`). The dashboard **Copy for Jira** button copies this block as rich text.
> **Complexity Tier**: M — `3.0` Dev Total SPs. The tier does not change the Jira headings.
> **Names**: `testRideConfig` group, picture (`heroImage`), banner (**PageHero**), copy reader (*useTestRideCopy*), Closest store, map box (`#test-ride-map`), Send Request button (`#test-ride-submit`).
> **AI Agent Detail**: The full 9-point implementation spec lives in `agent-tech-spec.md`. Do not paste that file into Jira.

---

## Copy-Ready Block for Jira `Technical Analysis` Field

````markdown
### Bloomreach
- The `testRideConfig` group is created by BS-3812, so these changes land once that story is merged.
- An optional `heroImage` (Image, with its alt text) will have to be added to that group in each market's Vue Storefront config document
- The heading, intro, section headings, and Send Request label will have to be filled in the BS-3812 keys `formHeading`, `formIntro`, `modelSectionHeading`, `storeSectionHeading`, `contactSectionHeading`, and `sendRequestLabel`

### types\bloomreach\VueStorefrontConfigBR.ts
- An optional `heroImage?: ImageBR` should be added to **VueStorefrontTestRideConfigBR**, using the **ImageBR** import in line 4
- The BS-3812 copy keys and the nine required sections of **VueStorefrontConfigBR** will have to be maintained as-is

### composables\useBloomreachVsfConfig\index.ts
- In **load()**, `heroImage` should be copied as received onto the stored `testRideConfig`, after the assignment BS-3812 adds after line 69
  - **sanitizeHtmlValue** should be skipped for this field, because it turns `&` in an image URL into `&amp;`
- **sanitizeHtmlValue**, the BS-3812 copy loop, and the 502 and 503 warning will have to be maintained as-is

### nuxt.config.js
- A `test-ride-request` route with path `/find-a-store/test-ride` and component `pages/TestRide/TestRide.vue` should be pushed as a sibling of `store-finder`, inside the finder flag between lines 238 and 251
- No `pages/find-a-store/test-ride.vue` should be created, so the URL stays behind the finder flag
- The catch-all route, the finder routes, the HTTP cache **matchRoute**, and **sortRoutes** in line 253 will have to be maintained as-is

### pages\TestRide\TestRide.vue
- A new page can be created with **defineComponent** and **setup()**, following the bike registration page
- **PageHero** should be mounted with `heroImage` read by **getImageUrlFromBR** and **getImageAltFromBR** as **mobileImage** and **mobileImageAlt**, `desktopImage=""`, and no heading, text, or call-to-action props
  - An empty picture URL should log `testRideConfig.heroImage` with **Logger.error**, and an empty alt renders `alt=""` with no log
- `h1.test-ride__heading` and `.test-ride__intro` should be added under **PageHero**, filled through `v-html` from *useTestRideCopy* `formHeading` and `formIntro`
- Sections `test-ride-model`, `test-ride-closest-store`, and `test-ride-contact` should follow, each headed by its *useTestRideCopy* key, with an empty `#test-ride-map` inside Closest store
- `#test-ride-submit` should be added as `type="button"`, labelled by `sendRequestLabel`, as the last child of the page root, in its normal enabled style with no action. BS-3804 adds the click, its errors, and a disabled state only while a request is being sent
- The browser tab title should be set from *useTestRideCopy* `formHeading` with **useMeta**, as `pages/KlarnaFAQs.vue` does, so it reads "Try a Brompton | Brompton UK"
- **Assumption**: The heading and intro sit under the picture, because **PageHero** prints its heading as plain text in lines 33 to 35
- Missing copy shows the BS-3812 defaults: "Which model(s) do you want to try?", "Select your closest store", and "Your contact details". Editors can publish other words per market
- The content pages published today at this address in UK, US, DE, FR, NL, IT, ES, and JP will stop showing once the route ships. Content editors should be told before release
- *useStoreFinder*, **StoreFinderMap**, **StoreFinderBTRF**, and `sf_results` will have to be maintained as-is, with no import, no `<br-component>`, and no `dataLayer` push on this page

### pages\TestRide\TestRide.scss
- This new file should use one column at every width, with a sized empty box for `#test-ride-map`
- **PageHero.scss** will have to be maintained as-is

### tests\unit\composables\useBloomreachVsfConfig\load.spec.ts
- A test can be added that checks a `heroImage` whose URL contains `&h=2` is stored unchanged
- A test can be added that checks a document without `testRideConfig` still stores `null`

### pages\TestRide\TestRide.spec.ts
- This new spec should mock *useLogger*, because Jest sets the real logger to `none`
- A test can be added that checks a filled config renders the picture on `.page-hero__mobile-img` only, and the heading and intro under the banner
- A test can be added that checks the page root order ends with Closest store holding `#test-ride-map`, contact details, and `#test-ride-submit`, with no `br-component`
- A test can be added that checks a `null` config shows `Try a Brompton` and `Send Request`, shows no picture, and logs `testRideConfig.heroImage` once
- A test can be added that checks an empty alt with a valid picture renders `alt=""` with no log
- A test can be added that checks the page does not import *useStoreFinder*, **StoreFinderMap**, **StoreFinderBTRF**, or **sendBookTestRideEmail**
````

---

## Dev Total SPs Calculation & Benchmark Breakdown (Do Not Paste into Jira)

> Brompton rule: **`1.0 SP` ≈ 1 developer day ≈ 4 hours** of tracked coding, unit tests, story testing, and PR creation.

| Factor | Value (SP) | Evidence |
| :--- | :--- | :--- |
| Base Scope (`baseScopeSp`) | `2.5` | New page, stylesheet, and spec, plus a sibling route, one type field, and one loader line. This is the new-page-shell band. |
| UI / Styling / SDK (`uiAndSdkSp`) | `0.0` | One stacked column, the existing banner's phone picture, and an empty map box. The Maps work belongs to BS-3803 and the side-by-side layout to BS-3901. |
| CMS / External (`cmsAndExternalSp`) | `0.5` | A new Bloomreach image field that must bypass the shared sanitizer, and six copy keys read from BS-3812's group with their missing-key behaviour asserted on the page. |
| SSR / Blast Radius (`ssrAndBlastRadiusSp`) | `0.0` | The page never calls `useStoreFinder()`, so `sf_results` stays on Find a Store. |
| **Total → Tier** | **`3.0` → `M`** | |

- **Why this size**: One new routed page that reads a settings group it does not own. Moving the copy to BS-3812's reader on 11 Nov removed the page-level fallbacks and sanitizing, and added the unsanitized image copy, so the total stays 3.0.
- **Sizing comparisons**:
  - `BS-3662 (2.5 SP — Convert Login from popup to dedicated page: a new page, a new route above the catch-all, and a header change)`. Same page-and-route shape. BS-3801 adds the Bloomreach image field and the copy wiring, so it is half a point higher.
  - `BS-3679 (2.5 SP — Convert Account Creation from popup to dedicated page: the same page-and-route shape as BS-3662)`.
- **Siblings this shell serves (not shipped)**: BS-3802 fills Model(s), BS-3803 fills Closest store and the map, BS-3804 fills contact details, and BS-3901 adds the wide layout. Each relies on `BS-3801#C1`.
- **AI Agent Spec**: `.scratch/work/BS-3801/agent-tech-spec.md`
