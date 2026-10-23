# BS-3801 — Product Owner Questions (`po-questions.md`)

> **Dashboard Copy Block**: Copy **only** the fenced block below into Jira or Slack for the Product Owner. It contains zero internal variable names or file paths and includes only genuine Bucket B (Feasibility) and Bucket C (Contradiction) questions that could not be self-resolved via Rungs 1–6 of the Ponytail Ladder.

---

## Copy-Ready Block for Jira / Product Owner

````markdown
## Questions for Product (BS-3801)

No product decision is open on BS-3801. Development is waiting on the desktop designs and the second ticket for the desktop and mobile split that was agreed on 21 October.
````

---

## Internal Engineering Evidence & Fallback Notes (Do Not Copy into Jira)

### Why Bucket A Items Were Filtered Out (Not Asked Above)

- **Prototype ends at Send Request (answered 21 Oct 2026)**: Asitha Navaratne raised it on 13 Oct 06:34 (edited 07:15). David Tidy deleted "Existing content retained [A3]" from the acceptance criteria at 09:53 on 21 Oct, and Asitha commented at 10:21: "The page will end after the 'Send Request' button, i.e. nothing after it". The page mounts no Bloomreach content area under the form. This reverses the earlier reading that kept hire, subscription, and FAQ.
- **Desktop and mobile as two tickets (answered 21 Oct 2026)**: Asitha, 21 Oct 10:21: "This ticket will be split into two. The designs for desktop will be provided". That is a delivery decision by the tech lead, not a Product question. As of 23 Oct no second ticket exists under BS-3798 and no desktop design is attached. Working recommendation (provisional): BS-3801 keeps the route, the `testRidePageConfig` group, the shell, and the mobile layout, and the new ticket takes the desktop layout.
- **Empty form versus filled fields**: BS-3802, BS-3803, and BS-3804 own the controls. This story renders the three sections in order and a map region. Send Request does not email anyone here.
- **Hide navigation, search, and chat**: Deleted by David at 14:14 on 9 Oct. BS-3808 keeps the new Test ride bar off this URL. There is no chat component in `brompton-vsf` to hide. Header and search come from `layouts/default.vue`.
- **Store page and Find a Store entry points**: The same 14:14 edit replaced "land on `/find-a-store/test-ride`" with "continue with the existing UI". `StoreFinderDetails.vue:142-146` already opens the overlay on the same page. Do not retarget it.
- **Hero image key missing from BS-3812**: BS-3801 says the image comes from the VSF config. Add the image key with the heading and intro. `VueStorefrontConfigBR` (`types/bloomreach/VueStorefrontConfigBR.ts:125-135` on `dev` @ `0a068e28`) has no test-ride section yet. The shared loader does not fall back to UK English. Apply that fallback only to these new keys.
- **Lower content (no longer needed)**: Registering the route stops `pages/_.vue` rendering this path, and the new page mounts no `br-component` under the form. Whatever Bloomreach has published at `/find-a-store/test-ride` stops showing, which matches the 21 Oct edit. The pre-coding check of that Bloomreach document is dropped.

### Technical Mapping for Each Open Question

- No open question. Build the new page and route inside the existing `NUXT_ENV_STORE_FINDER_ENABLED` check. Do not edit `StoreFinder.vue`, `StoreFinderDetails.vue`, or `useStoreFinder`. Do not call `useStoreFinder()` from the new page, because `sf_results` is shared with Find a Store (`useStoreFinder/index.ts:25`). Do not reuse `StoreFinderMap` unchanged: its popup click goes to `/find-a-store/stores/:id` unless the route name is `store-finder-details` (`StoreFinderMap.vue:52-55` and `:117-120`), and the map element id is `store-finder-map`.
