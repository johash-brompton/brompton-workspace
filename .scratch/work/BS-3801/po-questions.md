# BS-3801 — Product Owner Questions (`po-questions.md`)

> **Dashboard Copy Block**: Copy **only** the fenced block below into Jira or Slack for the Product Owner. It contains zero internal variable names or file paths and includes only genuine Bucket B (Feasibility) and Bucket C (Contradiction) questions that could not be self-resolved via Rungs 1–6 of the Ponytail Ladder.

---

## Copy-Ready Block for Jira / Product Owner

````markdown
No product decision is open on BS-3801. The wide-screen layout is BS-3901.
````

---

## Internal Engineering Evidence & Fallback Notes (Do Not Copy into Jira)

### Why Bucket A Items Were Filtered Out (Not Asked Above)

- **4 Nov 2026 sync (no question needed)**: David Tidy's 08:36 UTC comment links BS-3901, the desktop clone, which adds no rule for this phone page. His 08:46 UTC reply on the parent feature says the Junction pinning on Find a Store "has been requested to be removed". That matches the epic scope and Dave's 22 Oct answer already recorded for BS-3800. This story builds an empty Closest store section and sorts nothing.

- **Prototype ends at Send Request (answered 21 Oct 2026, still current)**: Asitha Navaratne raised it on 13 Oct 06:34 (edited 07:15). David Tidy deleted "Existing content retained [A3]" from the acceptance criteria at 09:53 on 21 Oct, and Asitha commented at 10:21: "The page will end after the 'Send Request' button, i.e. nothing after it". The 27 Oct criteria list the submit button as the last item in the stacked form. The page mounts no Bloomreach content area under the form.
- **Phone and wide layouts (created 27 Oct 2026)**: Asitha, 21 Oct 10:21: "This ticket will be split into two. The designs for desktop will be provided". David renamed BS-3801 to the phone layout at 09:01 UTC on 27 Oct and cloned BS-3901 at 09:02 UTC. BS-3901 says the closest store and the map are aligned beside each other and are not stacked. No design file is attached. This story keeps the route, the `testRideFormConfig` wiring, the shell, the picture on the existing PageHero organism (phone and wide slots, BS-3901 grill D2), and the stacked column. BS-3901 owns the side-by-side layout.
- **Standard hero banner (27 Oct 09:21 UTC)**: David added "(standard Bloomreach Hero banner)" to the hero image and left the heading and intro on the VSF config. The picture is `testRideFormConfig.heroImage` (`ImageBR`, alt text in `imageAlt`), read with `getImageUrlFromBR` and passed to `PageHero` `mobileImage` and `desktopImage` (`PageHero.vue:13-29`). PageHero is mounted only when the picture has a URL. The heading and intro render under the banner from `inlineCardHeading` and `inlineCardBody`, not as PageHero `headingText` and `marketingText`, because PageHero prints its heading as plain text. Do not mount `components/cms/page/PageHero.vue` or a `br-component`, because that path reads a page document and would bring back whatever else is published at the address.
- **Prototype v1.8 (feature edit 27 Oct 09:19 UTC)**: v1.4 is marked DO NOT USE. v1.8 starts the form page with `noHero: true` and uses the intro "Take a spin, see the fold, and get all your questions answered." The acceptance criteria saved at 09:21 still require the banner and still quote the older intro. The developer decided in the 18 Nov 2026 grill that prototype wording is editor content: the intro fallback stays the quoted criteria, and the model and store headings take v1.8's wording as code fallbacks.
- **Empty form versus filled fields**: BS-3802, BS-3803, and BS-3804 own the controls. This story renders the three sections in stacked order, a map region, and a `type="button"` with id `test-ride-submit`, labelled by the `$t` key "Send Request". The button does not email anyone.
- **Hide navigation, search, and chat**: Deleted by David at 14:14 on 9 Oct. BS-3808 keeps the new Test ride bar off this URL. There is no chat component in `brompton-vsf` to hide. Header and search come from `layouts/default.vue`.
- **Store page and Find a Store entry points**: The same 14:14 edit replaced "land on `/find-a-store/test-ride`" with "continue with the existing UI". `StoreFinderDetails.vue:142-146` already opens the overlay on the same page. Do not retarget it.
- **BS-3812 delivered in Bloomreach only (sibling sync, 22 Nov 2026)**: Asitha's `testRideFormConfig` group is the contract (`BS-3812#C3`). It has 13 fields; `heroImage` was agreed with him on 22 Nov and is not in Bloomreach yet. `storeHeading`, `contactHeading`, and `sendRequestLabel` became `$t` keys on 3 Dec 2026 (BS-3812 grill G1). The developer settled every choice in the 22 Nov discussion, so no PO question. The picture part of AC1 passes QA only once Asitha adds `heroImage` and an editor fills it; that is a content dependency, not a product decision.
- **Lower content (no longer needed)**: Registering the route stops `pages/_.vue` rendering this path, and the new page mounts no `br-component` under the form. Whatever Bloomreach has published at `/find-a-store/test-ride` stops showing, which matches the 21 Oct edit. On 18 Nov 2026 such a page answered in UK, US, DE, FR, NL, IT, ES, and JP. The developer decided in the grill that the new page replaces them with no PO question. Tell the content editors before release.

- **Prototype v1.8 differences (developer grill, 18 Nov 2026)**: the prototype is a guide, not a finished design, so each difference went to the developer and none to Product. See `grill-log.md` D1-D9.

### Technical Mapping for Each Open Question

- No open question. Build the new page and route inside the existing `NUXT_ENV_STORE_FINDER_ENABLED` check. Wire `testRideFormConfig` by the house pattern, and mount `components/brompton/organisms/PageHero/PageHero.vue` with the picture in both slots, only when it has a URL, and no banner links. Do not edit `StoreFinder.vue`, `StoreFinderDetails.vue`, or `useStoreFinder`. Do not call `useStoreFinder()` from the new page, because `sf_results` is shared with Find a Store (`useStoreFinder/index.ts:25`). Do not reuse `StoreFinderMap` unchanged: its popup click goes to `/find-a-store/stores/:id` unless the route name is `store-finder-details` (`StoreFinderMap.vue:52-55` and `:117-120`), and the map element id is `store-finder-map`. Do not build the side-by-side map. That layout is BS-3901.
