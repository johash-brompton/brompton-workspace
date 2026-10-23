# BS-3803 — Product Owner Questions (`po-questions.md`)

> **Dashboard Copy Block**: Copy **only** the fenced block below into Jira or Slack for the Product Owner. It contains zero internal variable names or file paths and includes only genuine Bucket B (Feasibility) and Bucket C (Contradiction) questions that could not be self-resolved via Rungs 1–6 of the Ponytail Ladder.

---

## Copy-Ready Block for Jira / Product Owner

````markdown
## Questions for Product (BS-3803)

Expanded-radius empty state is fully specified in `.scratch/work/BS-3799-3803-expanded-empty-state-requirements.md`. No open PO questions on this story.

Location permission (15 Oct 2026) remains settled: the form presents the browser location prompt on open.
````

---

## Internal Engineering Evidence & Fallback Notes (Do Not Copy into Jira)

### Expanded empty state (22 Oct 2026)

See `.scratch/work/BS-3799-3803-expanded-empty-state-requirements.md` and the copy-ready block on BS-3799 `po-questions.md`. This story owns UI wiring, loading state, map/cards reuse, and selection on `/find-a-store/test-ride`.

### Product decision recorded (15 Oct 2026)

- **Decision**: Ask the customer for permission. Present the browser location prompt when the location section opens.
- **What this replaces**: The acceptance-criterion line that says the page opens with no permission prompt, and epic question 5 (start from the market's usual city, or wait for a typed place, and do not ask for permission).
- **Allow**: Reverse-geocode the coordinates with the Google Geocoder already used after Find a Store's location button (`StoreFinderForm.vue:241-244`). Label `[area]` with `formatted_address`. Search Randem from that point through a page-local nearby call, not `useStoreFinder()`. Apply the BS-3799 participating filter and the BS-3800 order, show four cards, pre-select the first, and `fitBounds` those pins.
- **Refuse, unsupported browser, timeout, or a country outside the storefront's service countries**: Show the matching sentence Find a Store already uses (`StoreFinderForm.vue:223-288`), then search `storeFinderDefaultLocations` for the active storefront (`composables/useStoreFinder/assets/index.ts:4-180`). The usual city is the place we can still name. The customer can type a place afterwards. All 11 storefronts keep their own city: Brussels, Paris, Berlin, London (Global and United Kingdom), Milan, Tokyo, Amsterdam, Singapore, Valencia, New York.
- **Find a Store stays a button**: This page presents the prompt on open. `/find-a-store` still presents it only after "Use my current location".
- **Call options**: Reuse `enableHighAccuracy: false`, `timeout: 10000`, `maximumAge: 30000` (`StoreFinderForm.vue:233-237`). Do not add a second location service.
- **Tests**: Page-local tests for allow, deny, unsupported, and a later postcode search. Leave `useStoreFinder.spec.ts`, `StoreFinderMap.spec.ts`, `StoreFinderResults.spec.ts`, and `StoreFinderForm.spec.ts` green. Failed lookups must not write `sf_selectedLocation` or `sf_results`.

### Why Bucket A Items Were Filtered Out (Not Asked Above)

- **Distance order, alphabetical tie-break, Junction label, and whether Find a store changes**: Owned by BS-3800. This story's note says so. Epic question 1 is that conflict. Do not ask it again here.
- **Which shops participate, and a market with none**: Owned by BS-3799. An empty result is "none near this place" inside the 300-mile search. Epic question 4 covers hiding the entry points. This form shows that story's not-available state.
- **Choosing a model**: Owned by BS-3802 and epic question 2. This page renders the list it is given.
- **Page heading, intro, and lower page content**: Owned by BS-3801.
- **The words in `[area]`**: The formatted address after a successful allow or Search. The usual city name only when the prompt does not yield a place. The sentence stays "Showing locations near [area]". BS-3812 stores it.
- **Postcode box versus address autocomplete**: The criteria say to use the current lookup. That lookup is Google Places, which already accepts a postcode. On Search, use a chosen suggestion or geocode the typed string in the market's country. A miss keeps the previous shops (AC3) and does not call `useStoreFinder.search()`, because that method nulls `sf_results` (`composables/useStoreFinder/index.ts:29-31`).
- **Four cards versus Asitha's "closest shop" comment**: Comment at 13 Oct 2026 06:41 places the map and the cards on this ticket. The acceptance criteria at 14:20 on 9 Oct still say four cards and Load more. The Technical Analysis appearance note was overwritten to "TBD" at 06:40 the same morning as the comment.
- **Card fields**: Name, street and city (`getStoreAddress`), and Randem's `distanceText`. No Junction label on this card.
- **Scroll wheel and zoom**: Cooperative gestures and `fitBounds` on the pins currently loaded, on this page's map only. `StoreFinderMap.vue:59-67` and `StoreFinderMap.spec.ts` stay as they are for `/find-a-store`.
- **Pan and zoom do not search**: The criteria never say they do. The live map does not search on drag.
- **Pre-select on first load**: BS-3800 AC1, plus this story's AC2 after Search. The first load is the successful location result, or the usual city when that result is missing.
