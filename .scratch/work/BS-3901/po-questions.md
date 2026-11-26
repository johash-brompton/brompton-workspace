# BS-3901 — Product Owner Questions (`po-questions.md`)

> **Dashboard Copy Block**: Copy **only** the fenced block below into Jira or Slack for the Product Owner. It contains zero internal variable names or file paths and includes only genuine Bucket B (Feasibility) and Bucket C (Contradiction) questions that could not be self-resolved via Rungs 1–6 of the Ponytail Ladder.

---

## Copy-Ready Block for Jira / Product Owner

````markdown
No product decision is open on BS-3901. The layout lands once BS-3801 is merged.
````

---

## Internal Engineering Evidence & Fallback Notes (Do Not Copy into Jira)

### Why Bucket A Items Were Filtered Out (Not Asked Above)

- **Side-by-side from 1024px**: David Tidy, 27 Oct 2026 09:09, changed this story from "closest store/Map" inside the stacked list to "closest store/Map aligned beside each other and not stacked". BS-3801, saved at 09:21, still stacks that pair. Prototype 1.8 and `StoreFinder.scss:11-18` (`@include for-desktop`, `$desktop-min` 1024px) use the same switch. 768px is unused.
- **Cards left, map right, equal columns**: Prototype 1.8 comment at the 1024px block: store cards in the left half with the map beside them. `.bk-cardcell { order: -1 }` puts the cards first. `.screen .bk` at the later 1024px block sets `--c1` and `--c2` equal, and that selector beats the 236px column. Find a Store's 25rem / 30rem sidebar (`StoreFinder.scss:27-37`) stays on Find a Store. Asitha, 13 Oct, follow Find a Store unless separate designs are provided. Asitha, 21 Oct 10:21, desktop designs will be provided. David linked `online-booking-1.8.html#future/testride` on this story at 09:07, and on the epic Feature Descriptions at 09:19 with 1.4 marked DO NOT USE.
- **Message box, intro sentence, reschedule, remembered request** (the summary column is now the heads-up below): Not written into the 09:09 criteria. Prototype 1.8 `renderNudge()` draws "Your test ride request" in `#bkrider > .bk-nudge`, and the form includes an optional message. The intro on that screen is "Take a spin, see the fold, and get all your questions answered." The criteria still quote "Submit this form and the store will contact you to schedule an appointment." and say the words come from the VSF config. BS-3804 does not list a message field. Feature Descriptions out-of-scope, 9 Oct 16:34, still drops remembered requests, cancel, and reschedule. Do not build those pieces here.
- **One hero**: BS-3801 AC at 09:21 adds "(standard Bloomreach Hero banner)". This story's AC was not given that phrase. `PageHero.vue:12-25` already shows `desktop-only` and `smartphone-only` images. The prototype checkbox `#tNoHero` had an unconfirmed default: an earlier read found it unchecked, and it was checked when loaded on 5 Nov. Heading and intro stay on the config document. `VueStorefrontConfigBR.ts:125-135` has no `testRidePageConfig`. The loader does not fall back to UK English.
- **Page ends after Send Request**: Inherited from BS-3801. David deleted A3 at 09:53 on 21 Oct. Asitha at 10:21: nothing after the button. This clone never had the hire, subscription, and FAQ scenario. No `br-component` under the form.
- **Entry points and chrome**: The "continue with the existing UI" line is the 9 Oct 14:14 edit, copied into the clone. `StoreFinderDetails.vue:142-146` opens the overlay. Do not retarget it. The hide-navigation line was deleted in that same edit and is absent here. BS-3808 keeps the new Test ride bar off this URL. `StoreFinderBTRF` mounts only at `StoreFinder.vue:80`.
- **Route and shared list**: BS-3801 registers the route inside `NUXT_ENV_STORE_FINDER_ENABLED`. This story adds the min-width 1024px row on that page. Do not call `useStoreFinder()`. `sf_results` is `composables/useStoreFinder/index.ts:25`. Do not reuse `StoreFinderMap` unchanged. Pin behaviour is BS-3803.
- **BS-3801 contracts**: BS-3801 was re-specified on 22 Nov 2026 to read `testRideFormConfig`. This story consumes BS-3801#C1 (page shell) and #C3 (`heroImage` in both banner slots); see `agent-tech-spec.md` section 4.

### Technical Mapping for Each Open Question

- **Summary box heads-up (Bucket C, D4), answered 2026-11-19**: The developer relayed the PO's answer in the grill: "PO just confirmed that we don't need to build the test ride detail box." No Jira comment carries it. Applied by `/sync-ticket BS-3901` on 2026-11-22, so the fence is closed and `openPoQuestionsCount` is 0. Earlier evidence, kept for the record: Prototype 1.8 `renderNudge()` draws `#bkrider > .bk-nudge` from 1024px, listing the chosen bikes ("No preference" or the labels), the chosen store, and one sentence (`design-inventory-v1.8.md:177`). No BS-3901 criterion names it. Fallback (D1): not built. Building it later means a new component reading BS-3802's formatted model string and BS-3803's `selectedStore` (BS-3803#C3), new BS-3812 copy keys, and a two-column row around `#test-ride-contact`, about 1 SP after BS-3803 merges. D3 keeps `#test-ride-contact` free of width caps and wrappers so that story only adds the row. The "No preference" vs "Any model" wording clash would be that story's question.
- Layout: add the desktop row to the page BS-3801 creates. From 1024px: a centred form up to 1400px, hero full width, model section stacked, then a two-column row (cards left, map right, equal width), then contact details and the submit button stacked at the form width. Below 1024px, do not override BS-3801. Do not edit `StoreFinder.vue`, `StoreFinderDetails.vue`, `StoreFinderMap.vue`, or `useStoreFinder`.
