# BS-3803 — Product Owner Questions (`po-questions.md`)

> **Dashboard Copy Block**: Copy **only** the fenced block below into Jira or Slack for the Product Owner. It contains zero internal variable names or file paths and includes only genuine Bucket B (Feasibility) and Bucket C (Contradiction) questions that could not be self-resolved via Rungs 1–6 of the Ponytail Ladder.

---

## Copy-Ready Block for Jira / Product Owner

````markdown
No product decision is open on BS-3803.
````

---

## Internal Engineering Evidence & Fallback Notes (Do Not Copy into Jira)

### D5: empty state within 300 miles (2 Dec 2026)

Full evidence is in `d5-empty-state-feasibility.md`. The developer decided on 2 Dec 2026 not to send a question to David and to build the prototype state where nothing blocks it (`grill-log.md` D5). Sources:

- **BS-3799 AC "No participating stores within 300 miles"**: added by David Tidy on 22 Oct 2026 at 16:22 (changelog 1187555) and still live.
- **David Tidy, BS-3799 comment 469791 (21 Oct 2026, 09:48 BST)**: "present a message … try again with different parameters. I will update UI and AC".
- **Prototype v1.8 link**: added to BS-3798 Feature Descriptions on 27 Oct 2026, 09:19 UTC. Inventory section 1.7 is at `.scratch/work/BS-3798/design-inventory-v1.8.md:152-162`.
- **Translation sheet**: "Form translations v1.9.xlsx" on BS-3812 (2 Dec 2026, 10:14) has no card rows.
- **Chat**: on the live site, Google Tag Manager `GTM-K3LGPKX` loads Salesforce Messaging for In-App and Web, and `embeddedservice_bootstrap.utilAPI.launchChat()` opens it.
- **Send Request**: owned by BS-3804 D1 (18 Nov 2026), which keeps the button enabled.
- **Summary**: BS-3901, not in any live AC.
- **Contract impact if built**: BS-3799 C2 says "No Find a Store link", so that row must be edited.

### Expanded empty state (22 Oct 2026)

The 22 Oct 2026 expanded-empty-state note (600-mile search) is superseded and no longer linked here. David Tidy edited the BS-3799 criteria on 22 Oct, and Kamil Stepien removed the 600-mile scenario (AC4) on 3 Nov 2026. The current rules are in `.scratch/work/BS-3799/agent-tech-spec.md`: the page searches 300 miles. BS-3799's helper returns the participating list only, and BS-3812 supplies the not-available copy. This story owns UI wiring, loading state, map and cards, and selection on `/find-a-store/test-ride`.

### Jira changes synced (4 Nov 2026)

- **AC1**: David Tidy removed the no-prompt wording from AC1 (comment 4 Nov 2026 09:44 UTC, after Asitha Navaratne's 28 Oct comment). That matches the 15 Oct decision below. AC1 still says "the current GeoIP function", which does not exist in the code, so the prompt stays.
- **Junction pinning**: David Tidy, 4 Nov 2026 (BS-3798 comment): pinning is removed. BS-3800 owns it. Nothing changes on this page.
- **Model filter**: David Tidy, 4 Nov 2026 (BS-3798 comment): choosing a model narrows the shops through the existing calls. BS-3802 owns it. This page keeps one participating array so that story can narrow it.
- **Epic Feature Descriptions (3 Nov 2026)**: Prototype 1.4 is marked do not use and 1.8 is added. Assumptions A2, A3, and A7 no longer appear in that field. None of this changes a requirement of this story.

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
- **Which shops participate, and a market with none**: Owned by BS-3799. An empty result is "none near this place" inside the 300-mile search. Epic question 4 covers hiding the entry points. This form shows the not-available sentence that BS-3812 stores.
- **Choosing a model**: Owned by BS-3802 and epic question 2. This page renders the list it is given.
- **Page heading, intro, and lower page content**: Owned by BS-3801.
- **The words in `[area]`**: The formatted address after a successful allow or Search. The usual city name only when the prompt does not yield a place. The sentence stays "Showing locations near [area]". BS-3812 stores it.
- **Postcode box versus address autocomplete**: The criteria say to use the current lookup. That lookup is Google Places, which already accepts a postcode. On Search, use a chosen suggestion or geocode the typed string in the market's country. A miss keeps the previous shops (AC3) and does not call `useStoreFinder.search()`, because that method nulls `sf_results` (`composables/useStoreFinder/index.ts:29-31`).
- **Four cards versus Asitha's "closest shop" comment**: Comment at 13 Oct 2026 06:41 places the map and the cards on this ticket. The acceptance criteria at 14:20 on 9 Oct still say four cards and Load more. The Technical Analysis appearance note was overwritten to "TBD" at 06:40 the same morning as the comment.
- **Card fields**: Name, street and city (`getStoreAddress`), and Randem's `distanceText`. No Junction label on this card.
- **Scroll wheel and zoom**: Cooperative gestures and `fitBounds` on the pins currently loaded, on this page's map only. `StoreFinderMap.vue:59-67` and `StoreFinderMap.spec.ts` stay as they are for `/find-a-store`.
- **Pan and zoom do not search**: The criteria never say they do. The live map does not search on drag.
- **Pre-select on first load**: BS-3800 AC1, plus this story's AC2 after Search. The first load is the successful location result, or the usual city when that result is missing.
