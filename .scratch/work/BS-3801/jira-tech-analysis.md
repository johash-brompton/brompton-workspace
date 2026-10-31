# `BS-3801` — Jira Technical Analysis (`jira-tech-analysis.md`)

> **Audience**: The developer who pastes this into Jira, plus Product, QA, and Delivery who read that field.
> **Dashboard Copy Block**: Copy the fenced block below into the Jira **Technical Analysis** field (`customfield_11167`). The dashboard **Copy for Jira** button copies this block as rich text.
> **Complexity Tier**: M — `3.0` Dev Total SPs. The tier does not change the Jira headings.
> **Names**: `testRidePageConfig` group, hero (**PageHero**), phone image (**mobileImage**), Closest store, map box (`#test-ride-map`), Send Request button (`#test-ride-submit`), loader (*useBloomreachVsfConfig*).
> **AI Agent Detail**: The full 9-point implementation spec lives in `agent-tech-spec.md`. Do not paste that file into Jira.

---

## Copy-Ready Block for Jira `Technical Analysis` Field

````markdown
### Bloomreach
- These changes land once BS-3812 is merged.
- An optional `testRidePageConfig` group will have to be added to each market's Vue Storefront config document
  - heroImage (String of JSON, the bike registration `backgroundImage` shape) and heroImageAltText (String)
  - heading (Rich text) and intro (Rich text)
  - modelSectionHeading, closestStoreSectionHeading, and contactSectionHeading (String)
- `sendRequestLabel` should be left out of this group, because BS-3812 owns that key

### types\bloomreach\VueStorefrontConfigBR.ts
- An optional **testRidePageConfig** should be added to **VueStorefrontConfigBR** between lines 125 and 135, and **VueStorefrontTestRidePageConfigBR** should be exported
- The existing required sections will have to be maintained as-is

### stores\bloomreachVsfConfig.ts
- **testRidePageConfig** should be added to **BloomreachVsfConfigStoreState** between lines 14 and 24, typed as `VueStorefrontTestRidePageConfigBR | null`
- That field should be set to `null` beside the other sections between lines 27 and 36
- The getters will have to be maintained as-is

### composables\useBloomreachVsfConfig\index.ts
- **testRidePageConfig** should be added to the **storeToRefs** list between lines 24 and 34
- In **load()**, `testRidePageConfig.value = document.testRidePageConfig ?? null` should be set next to the copies between lines 53 and 69
- The private **sanitizeHtmlValue**, the checkbox sanitizing, the 502 and 503 warning, and the loader's lack of a UK English fallback will have to be maintained as-is

### nuxt.config.js
- A `test-ride-request` route with path `/find-a-store/test-ride` and component `pages/TestRide/TestRide.vue` should be pushed as a sibling of `store-finder`
  - It goes inside the finder flag between lines 238 and 250, before **sortRoutes** in line 253
- No `pages/find-a-store/test-ride.vue` should be created, so the URL stays behind the finder flag
- The catch-all route, the finder routes, the HTTP cache **matchRoute**, and the `env` keys will have to be maintained as-is

### pages\TestRide\TestRide.vue
- A new page can be created here with **defineComponent** and **setup()** from `@nuxtjs/composition-api`, following the bike registration page
- **PageHero** should be mounted with the parsed **heroImage** `cdn_url` (from the first item of an array) as **mobileImage**, `desktopImage=""`, and no call-to-action props
  - When **heroImage** is missing or does not parse, **mobileImage** should be `""` and `testRidePageConfig.heroImage` logged
  - A missing **heroImageAltText** gives an empty alt and no log
- The heading, the intro, and the three section headings should be sanitized before `v-html` with a copy of the allow-list `b`, `i`, `em`, `strong`, and `a` with `href` and `target`
- Sections `test-ride-model`, `test-ride-closest-store`, and `test-ride-contact` should be added, with an empty map box `test-ride-map` inside Closest store
- `#test-ride-submit` should be added after the contact section as `type="button"` and the last child of the page root
- A missing heading should show `Try a Brompton`, and a missing intro should show `Submit this form and the store will contact you to schedule an appointment.`
  - Missing section headings show `Model(s)`, `Closest store`, and `Contact details`
  - **Logger.error** should record each missing key once, with no customer data
- **Assumption**: The button label is the constant `Send Request` and is not logged, because this group leaves out `sendRequestLabel`. Once the BS-3812 key is on the branch, the button can read `sendRequestLabel` instead.
- *useStoreFinder*, **StoreFinderMap**, **StoreFinderBTRF**, and `sf_results` on Find a Store will have to be maintained as-is, with no import and no `<br-component>` on this page

### pages\TestRide\TestRide.scss
- This new file should use one column at every width, with a sized empty box for the map region inside Closest store
- **PageHero.scss** will have to be maintained as-is

### tests\unit\composables\useBloomreachVsfConfig\load.spec.ts
- A test can be added that checks a document with `testRidePageConfig` stores that object
- A test can be added that checks a document without it stores `null`, not `undefined`

### pages\TestRide\TestRide.spec.ts
- This new spec should mock *useLogger*, because Jest sets the real logger to `none`
- A test can be added that checks a populated config renders the parsed `cdn_url` on `.page-hero__mobile-img`, no `.page-hero__desktop-img`, and the heading, intro, and section headings in order
  - `#test-ride-map` sits inside Closest store, `#test-ride-submit` reads `Send Request` as the last child, and no `br-component` renders
- A test can be added that checks the module does not import *useStoreFinder*, **StoreFinderMap**, **StoreFinderBTRF**, **StoreFinder.vue**, or **sendBookTestRideEmail**
- A test can be added that checks a null config renders the UK English sentences and no phone image, and logs each missing key except the button label
- A test can be added that checks a missing **heroImageAltText** gives an empty alt with no log
- A test can be added that checks a `script` tag in the heading is dropped and an allowed link remains
````

---

## Dev Total SPs Calculation & Benchmark Breakdown (Do Not Paste into Jira)

> Brompton rule: **`1.0 SP` ≈ 1 developer day ≈ 4 hours** of tracked coding, unit tests, story testing, and PR creation.

| Factor | Value (SP) | Evidence |
| :--- | :--- | :--- |
| Base Scope (`baseScopeSp`) | `2.5` | New page shell, sibling route, settings type, store, and loader, plus two spec files. This is the new-page-shell band. |
| UI / Styling / SDK (`uiAndSdkSp`) | `0.0` | One stacked column, the existing hero banner's phone image, and an empty map box. The Maps work belongs to BS-3803 (3.5+ base — closest-store map slice). The wide picture and the side-by-side map belong to BS-3901. |
| CMS / External (`cmsAndExternalSp`) | `0.5` | One new optional Bloomreach group with UK English fallbacks for every field. The pre-coding check of the `/find-a-store/test-ride` content page was dropped when A3 was withdrawn on 21 Oct, which did not move the score below the 0.5 step. |
| SSR / Blast Radius (`ssrAndBlastRadiusSp`) | `0.0` | The page never calls `useStoreFinder()`, so the shared `sf_results` value stays on Find a Store. |
| **Total → Tier** | **`3.0` → `M`** | |

- **Why this size**: The story is one new routed page with a small settings group. That sits just above a plain page conversion. The extra half point is the Bloomreach group, because the page reads a group that does not exist yet and has to handle every missing field. Reusing the existing hero banner does not add a factor.
- **Sizing comparisons**:
  - `BS-3662 (2.5 SP — Convert Login from popup to dedicated page: a new page, a new route above the catch-all, and a header change)`. Same page-and-route shape. BS-3801 adds the optional settings group, so it is half a point higher.
  - `BS-3679 (2.5 SP — Convert Account Creation from popup to dedicated page: the same page-and-route shape as BS-3662)`.
- **Desktop and mobile split (created 27 Oct 2026)**: David Tidy renamed this story to the phone layout at 09:01 UTC and cloned [BS-3901](https://brompton.atlassian.net/browse/BS-3901) for the wide layout at 09:02 UTC. The 3.0 was already the page shell plus the settings group. The wide picture and the side-by-side map were not a separate factor, so the total stays 3.0. BS-3901 gets its own estimate.
- **Siblings this page shell serves (sizing context, and these stories have not shipped)**: BS-3802 fills the model section, BS-3803 fills Closest store and the map, and BS-3804 fills contact details.
- **AI Agent Spec**: `.scratch/work/BS-3801/agent-tech-spec.md`
