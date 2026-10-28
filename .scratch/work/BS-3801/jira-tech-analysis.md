# `BS-3801` — Jira Technical Analysis (`jira-tech-analysis.md`)

> **Audience**: The developer who pastes this into Jira, plus Product, QA, and Delivery who read that field.
> **Dashboard Copy Block**: Copy the fenced block below into the Jira **Technical Analysis** field (`customfield_11167`). The dashboard **Copy for Jira** button copies this block as rich text.
> **Complexity Tier**: M — `3.0` Dev Total SPs. The tier does not change the Jira headings.
> **AI Agent Detail**: The full 9-point implementation spec lives in `agent-tech-spec.md`. Do not paste that file into Jira.

---

## Copy-Ready Block for Jira `Technical Analysis` Field

````markdown
Ship `/find-a-store/test-ride` as a one-column phone page: a hero, three empty sections, and a Send Request button. The wide image stays an empty string. BS-3901 owns the desktop layout that puts the map beside the list.

---

### Bloomreach
- Each market already has a Vue Storefront config document. Add an optional `testRidePageConfig` group for this page.
- BS-3812 owns the form-field group, including `sendRequestLabel`. This page group leaves that key out and shows the words Send Request as a constant until the key exists.
  - heroImage (String of JSON, same shape as bike registration `backgroundImage`)
  - heroImageAltText (String)
  - heading (Rich text)
  - intro (Rich text)
  - modelSectionHeading (String)
  - closestStoreSectionHeading (String)
  - contactSectionHeading (String)

### `types/bloomreach/VueStorefrontConfigBR.ts`
- `VueStorefrontConfigBR` at lines 125-135 keeps its existing sections required.
- Add optional `testRidePageConfig?` and export `VueStorefrontTestRidePageConfigBR`.

### `stores/bloomreachVsfConfig.ts`
- Add `testRidePageConfig: VueStorefrontTestRidePageConfigBR | null` on `BloomreachVsfConfigStoreState` at lines 14-24.
- Initialise that field to `null` beside the other sections at lines 27-36.

### `composables/useBloomreachVsfConfig/index.ts`
- Add `testRidePageConfig` to the `storeToRefs` list at lines 24-34.
- In `load()`, set `testRidePageConfig.value = document.testRidePageConfig ?? null` next to the copies at lines 53-69.
- The loader supplies no UK English fallback. The page does, and it logs the missing key.

### `nuxt.config.js`
- The finder flag is lines 238-250. Before `sortRoutes` at line 253, push a sibling of `store-finder` named `test-ride-request`, with path `/find-a-store/test-ride` and component `pages/TestRide/TestRide.vue`.
- The catch-all at lines 232-235 stays. This route block adds no `env` key.

### `pages/TestRide/TestRide.vue`
- Create this file. The `pages/TestRide/` folder is absent from the repository today.
- Mount `PageHero`. `desktopImage` and `mobileImage` are both required at `components/brompton/organisms/PageHero/PageHero.vue` lines 110-116. Pass the phone image as `mobileImage` and pass `desktopImage=""`.
- Read heading and intro from `testRidePageConfig`, then sanitize them with the allow-list at `composables/useBloomreachVsfConfig/index.ts` lines 10-18 before `v-html`. Sanitize the three section headings the same way.
- Section ids are `test-ride-model`, `test-ride-closest-store`, and `test-ride-contact`. The empty map box inside Closest store uses id `test-ride-map`.
- Place button `test-ride-submit` (`type="button"`) after the contact section. Its label is the constant `Send Request`.
- A missing heading shows `Try a Brompton`. A missing intro shows `Submit this form and the store will contact you to schedule an appointment.` Missing section headings show `Model(s)`, `Closest store`, and `Contact details`. `Logger.error` records each missing key and no customer data.
- The page never calls `useStoreFinder()`, so `sf_results` at `composables/useStoreFinder/index.ts` line 25 stays on Find a Store.

### `pages/TestRide/TestRide.scss`
- Keep one column at every width, and give the map region a sized empty box inside Closest store. The side-by-side map belongs to BS-3901.
- `PageHero` height stays in `components/brompton/organisms/PageHero/PageHero.scss` lines 6-37 (`min-height: 80vh`, and `500px` from `for-desktop`).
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
