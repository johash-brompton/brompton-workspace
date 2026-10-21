# BS-3801 — Product Owner Questions (`po-questions.md`)

> **Dashboard Copy Block**: Copy **only** the fenced block below into Jira or Slack for the Product Owner. It contains zero internal variable names or file paths and includes only genuine Bucket B (Feasibility) and Bucket C (Contradiction) questions that could not be self-resolved via Rungs 1–6 of the Ponytail Ladder.

---

## Copy-Ready Block for Jira / Product Owner

````markdown
## Questions for Product (BS-3801)

No product decision is open on BS-3801. Content editors still need to keep the hire, subscription, and frequently asked questions blocks published for the area under the form.
````

---

## Internal Engineering Evidence & Fallback Notes (Do Not Copy into Jira)

### Why Bucket A Items Were Filtered Out (Not Asked Above)

- **Prototype ends at Send Request**: Asitha Navaratne, BS-3801 comment, 13 Oct 2026 06:34 (edited 07:15). David Tidy's acceptance criteria at 9 Oct 2026 14:14 still contain "Existing content retained [A3]" and that scenario is not struck. Feature Descriptions at 16:34 the same day removed A3 from the assumptions list and did not add a ban to Out of scope. A2 and A7 were withdrawn on BS-3805 as well as on the feature. A3 was not. The unstruck scenario wins over the prototype. Johash's epic comment at 13 Oct 07:16 says a note was added to the story. BS-3801 Story Description has no notes section and was last edited at 11:41 on 9 Oct. The criterion is the evidence.
- **Desktop and mobile as two tickets**: Asitha, same comment. One page, following the current Find a Store layout, which is already responsive. No separate designs are attached.
- **Empty form versus filled fields**: BS-3802, BS-3803, and BS-3804 own the controls. This story renders the three sections in order and a map region. Send Request does not email anyone here.
- **Hide navigation, search, and chat**: Deleted by David at 14:14 on 9 Oct. BS-3808 keeps the new Test ride bar off this URL. There is no chat component in `brompton-vsf` to hide. Header and search come from `layouts/default.vue`.
- **Store page and Find a Store entry points**: The same 14:14 edit replaced "land on `/find-a-store/test-ride`" with "continue with the existing UI". `StoreFinderDetails.vue:142-146` already opens the overlay on the same page. Do not retarget it.
- **Hero image key missing from BS-3812**: BS-3801 says the image comes from the VSF config. Add the image key with the heading and intro. `VueStorefrontConfigBR` (`types/bloomreach/VueStorefrontConfigBR.ts:125-135` on `dev` @ `0a068e28`) has no test-ride section yet. The shared loader does not fall back to UK English. Apply that fallback only to these new keys.
- **Where the lower content lives**: Not in Vue. Find a Store mounts `find-a-store-page-container` (`StoreFinder.vue:85`). FAQ is the CMS block `vuestorefront:FAQ` (`RenderContent.vue:53`). "Brompton Bike Hire Dock" is a store-type filter (`useStoreFinder/assets/index.ts:235-238`). Registering the route stops `pages/_.vue` rendering this path, so the new page must mount the container. The Bloomreach document was not fetched. Read it before implementation. If the three blocks are not published, the area stays empty until content editors publish them. That is not a product choice.

### Technical Mapping for Each Open Question

- No open question. Build the new page and route inside the existing `NUXT_ENV_STORE_FINDER_ENABLED` check. Do not edit `StoreFinder.vue`, `StoreFinderDetails.vue`, or `useStoreFinder`. Do not call `useStoreFinder()` from the new page, because `sf_results` is shared with Find a Store (`useStoreFinder/index.ts:25`). Do not reuse `StoreFinderMap` unchanged: its popup click goes to `/find-a-store/stores/:id` unless the route name is `store-finder-details` (`StoreFinderMap.vue:52-55` and `:117-120`), and the map element id is `store-finder-map`.
