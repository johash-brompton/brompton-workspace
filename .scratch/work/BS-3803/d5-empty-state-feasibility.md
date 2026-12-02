# BS-3803 D5: Building the prototype's "no store within 300 miles" state

> **Written**: 2 Dec 2026, during `/sync-ticket BS-3803` (grill item D5). **Verified Codebase**: `brompton-vsf` `origin/dev` @ `d685695f` (fetched 2 Dec 2026). **Jira**: read live on 2 Dec 2026 through the read-only Atlassian connection. Every row is labelled **LIVE** (Jira read today), **CODE** (file read at `d685695f`) or **DOC** (workspace spec only, not a requirement).

## 1. What is being weighed

Prototype v1.8 section 1.7 (`.scratch/work/BS-3798/design-inventory-v1.8.md:152-162`) shows five pieces when a postcode search finds no participating shop within 300 miles. The developer saw them in the prototype on 2 Dec 2026 by searching `AB10 1AA`. The prototype only knows central London postcodes and the far-away demo areas AB, IV, KW, ZE and HS.

| Piece | What the prototype shows |
| :--- | :--- |
| (a) Message | "There are no stores offering test rides within 300 miles of your location. Find your nearest authorized dealer here or contact us for assistance." The words "nearest authorized dealer here" link to `/find-a-store`, and "contact us" opens chat. |
| (b) Empty card | A dashed card reading "No test ride stores nearby" with the line "Search a different postcode to see stores you can visit." |
| (c) Map | On desktop (1024px and wider) the map is greyed, faded, cannot be moved, and is zoomed out two levels. On phones the map is hidden. |
| (d) Send Request | It keeps a disabled look, and pressing it moves focus to the postcode box. |
| (e) Desktop summary | "None selected" with "No stores nearby. Try another postcode." |

## 2. What the requirements say (LIVE)

Only one ticket has a requirement for this case, and it asks for a sentence alone. BS-3799 scenario "No participating stores within 300 miles" was added by David Tidy on 22 Oct 2026 at 16:22 (changelog 1187555) and is still live: "a message is shown stating “No stores offer test rides within 300 miles of your entered location, please try an alternative location or contact your local Brompton dealer for assistance”". It contains no link. On 18 Nov 2026 at 06:39, Johash Perera's comment 474216 on BS-3799 says this scenario is delivered by BS-3803. Udana Rathnayaka (comment 474295, 18 Nov) and Kamil Stepien (comment 475383, 25 Nov) are holding the QA for that scenario until BS-3803 ships.

**No criterion was removed from BS-3803.** BS-3803's acceptance criteria were edited only on 9 Oct 2026, when the zoom scenario was added, and on 4 Nov 2026 at 09:43, when the GeoIP prompt wording was removed. All 31 changelog entries were read. The deletion on 3 Nov 2026 at 09:44 was BS-3799's scenario A4 (the whole-market hide), struck through by David Tidy after Kamil Stepien's comment 471658. An earlier session message said otherwise, and that was wrong.

**There is one hint that the prototype is David's intended design.** David Tidy's comment 469791 on BS-3799 (21 Oct 2026, 09:48 BST) says: "We should amend the UI to present a message to the customer to state no test ride stores available and to try again with different parameters. I will update UI and AC". He added the AC the next day. Prototype v1.8, which holds the card and the greyed map, was linked on the epic on 27 Oct 2026. That timing suggests the card is his "update UI", but no ticket says so.

Pieces (b), (c), (d) and (e) are not stated in any live ticket: BS-3798, BS-3799, BS-3801, BS-3803, BS-3804, BS-3805, BS-3812 and BS-3901 were all read. The prototype is their only source, and the epic labels it "New prototype" without making it a requirement.

## 3. Blockers and constraints, piece by piece

| # | Piece | Verdict | Where it comes from | What it means |
| :--- | :--- | :--- | :--- | :--- |
| 1 | (a) "contact us" opens chat | **CONSTRAINT** (was listed as a blocker; corrected the same day) | CODE: `brompton-vsf` has no chat code (searched for Salesforce, LiveAgent, `todaychat`, Zendesk and others; no hits). LIVE SITE, read in the browser on 2 Dec 2026 on `https://www.brompton.com/` and `/find-a-store`: the chat is **Salesforce Messaging for In-App and Web**. A Google Tag Manager custom HTML tag in container `GTM-K3LGPKX` loads `https://bromptonbikesdealers.my.site.com/ESWWebsiteMessaging1751180584033/assets/js/bootstrap.min.js`, calls `embeddedservice_bootstrap.init("00D8d000001EcDQ", "Website_Messaging", …)`, sets the language from a GTM variable, and sends `SiteURL` and `BrowserLanguage` as hidden pre-chat fields. `window.embeddedservice_bootstrap.utilAPI.launchChat` is a function on both pages. The pre-chat form asks for first name, last name and email (the developer's screenshot). The prototype's "Customer service" sheet is labelled "Placeholder for the existing chat tool", so it stands in for this Salesforce chat. | Feasible: "contact us" calls `window.embeddedservice_bootstrap?.utilAPI?.launchChat()`. The code must guard it, because the script comes from GTM and can be missing (blocked by a browser extension, not yet loaded, or not fired on a storefront). The fallback when it is missing (hide the link or show plain text) has to be chosen. Not verified: the GTM trigger on `/find-a-store/test-ride` and on the 10 other storefronts, and whether Cookiebot consent holds the tag back. |
| 2 | (a) Message wording | **CONSTRAINT** | LIVE: the BS-3799 AC wording ("contact your local Brompton dealer") differs from the prototype's ("Find your nearest authorized dealer here or contact us"). DOC: inventory 3 row `design-inventory-v1.8.md:276`. | Product has to pick one sentence. The AC wording wins unless David changes it. |
| 3 | (a) Find a Store link | **CONSTRAINT** (contract, not code) | DOC: BS-3799 contract C2 says "No Find a Store link" (`.scratch/work/BS-3799/agent-tech-spec.md`, cross-story row C2). LIVE: the live scenario has no link, and the only Find a Store link was in the struck A4. CODE: the link itself is safe. `/find-a-store` and `/find-a-store/test-ride` sit behind the same `NUXT_ENV_STORE_FINDER_ENABLED` gate (`nuxt.config.js:238-255`), so the link cannot point at a missing page. | It is feasible, but it changes BS-3799's contract row, and BS-3799 owns that row. |
| 4 | (a) Translation of the sentence | **CONSTRAINT** | LIVE: the BS-3812 AC lists the "availability message" and "not available in this market" copy, but does not name the 300-mile sentence or a key. The v1.9 sheet (BS-3812, 2 Dec 2026 10:14) has no row for it. DOC: BS-3799 C2 names BS-3812's `notAvailableMessage`, which BS-3812's live AC does not confirm. | This applies to both the simple and the prototype version. Where the sentence lives and how it is translated is still open. |
| 5 | (b) Empty card text | **CONSTRAINT** | LIVE: no ticket asks for the card. Sheet v1.9 has no row for "No test ride stores nearby" or "Search a different postcode…". CODE: no matching `lang/*.js` key. The nearest existing key is Find a Store's "There are no Brompton brand or retail stores in this location yet. Please search again using a different location." (`lang/en.js:443`, present in all nine language files), which is Find a Store wording. | The card would show English on every storefront until the sheet gets rows. "Postcode" is also the UK word, and the United States uses "zip". |
| 6 | (b) Card styling | Feasible | CODE: no reusable empty-card component exists. Find a Store's empty block (`StoreFinder.vue:23-26`, styled in `StoreFinder.scss:48`) is scoped to that page. | It needs new scoped styles. This is small work. |
| 7 | (c) Grey map | Feasible, with risk | CODE: a CSS `filter: grayscale(1)` plus `opacity` on `#test-ride-map` greys both the map and the HTML markers. There is a look precedent at `TestRideModelSelector.scss:44`. "Cannot be moved" also needs `gestureHandling: 'none'` and hidden zoom buttons in the empty state only. DOC: the BS-3803 spec sets `gestureHandling: 'greedy'` and `zoomControl: true` (`agent-tech-spec.md:81`). | The map component needs an empty-state mode. Not verified: whether the Google `mapId` style is vector or raster. That does not block a CSS filter either way. |
| 8 | (c) Zoom out two levels | Feasible | CODE: Find a Store uses `minZoom: 4`, `maxZoom: 16` and fallback zoom 12 (`StoreFinderMap.vue:46-48`, `:64-66`). There is no existing helper. | With no shops there are no bounds, so the map centres on the searched point at zoom 12 minus 2, which is 10. The current spec uses 12 (`agent-tech-spec.md:115`). |
| 9 | (c) Hide the map under 1024px | Feasible, with risk | CODE: the shared breakpoints are `for-mobile` (max-width 1023px) and `for-desktop` (min-width 1024px) from `@storefront-ui/shared` `_breakpoints.scss`. `pages/TestRide/TestRide.scss:95-105` (BS-3901's layout) gives the map a square shape and negative margins under 1024px. | A layout change on BS-3901's row, so contract BS-3901 C1 has to be checked. A Google Map started inside a hidden box draws at zero size and needs a refit when it is shown again; that is known Maps behaviour and was not tested here. |
| 10 | (d) Send Request disabled look | **CONFLICT** with a settled decision | DOC: BS-3804 D1 (developer grill, 18 Nov 2026, `.scratch/work/BS-3804/agent-tech-spec.md:71`) says the button stays enabled and is disabled only while a request is in flight, and that the prototype's greyed look is not built. Its test expects no `disabled` attribute on an empty form (`:138`). BS-3804 and BS-3805 already send nothing when `selectedStore` is null (`BS-3804 :86`, `BS-3805 :194`). LIVE: no ticket asks for a disabled button. CODE: today the button is a plain enabled button with no handler (`pages/TestRide/TestRide.vue:33-39`). | Building (d) reverses a decision BS-3804 already made, and it belongs to BS-3804, not this story. |
| 11 | (e) Desktop summary "None selected" | **Not this story's**, and possibly dropped | LIVE: BS-3901's AC has no summary box. DOC: the BS-3901 spec says "Product dropped the summary box" (`.scratch/work/BS-3901/agent-tech-spec.md:61`). The Jira check could not find that statement and suspects it comes from the "Test Ride desktop.jpg" image on BS-3812, which was not viewed. No summary exists in code. | Nothing to build on BS-3803. |

## 4. Feasibility in one view

| Piece | Can it be built? | Blocked by |
| :--- | :--- | :--- |
| (a) sentence | Yes. It is required either way. | The wording and where it lives are open (rows 2 and 4). |
| (a) Find a Store link | Yes, technically | BS-3799 C2 contract change (row 3). |
| (a) "contact us" chat | Yes, with a guard | The Salesforce chat comes from GTM. The code calls `launchChat()` when it exists and needs a fallback when it does not (row 1). |
| (b) card | Yes | No translations (row 5). |
| (c) grey map and hiding it on phones | Yes, with an empty-state mode on the map | BS-3901 layout row and spec changes (rows 7-9). |
| (d) disabled Send | Not on this story | BS-3804 D1 (row 10). |
| (e) summary | Not on this story | Not in any requirement (row 11). |

Building (a) to (c) on BS-3803 is technically feasible. Nothing hard blocks it. It needs one cross-story contract change (BS-3799 C2), new copy for the sentence and the card that has no translations yet, and a guarded call to the Salesforce chat that GTM loads. (d) and (e) belong to other stories.

## 5. Facts found along the way that change other parts of this sync

- **`pages/TestRide/` is now on `origin/dev`** (`TestRide.vue`, `.scss` and `.spec.ts`; commits `54241cd7` for BS-3801 and BS-3901, and `d685695f` "Added model selector (#1836)"). The route is `nuxt.config.js:251-255`. The BS-3803 spec header still says the page is not on `origin/dev` and cites `81ca1423`, so the Verified Codebase line and the cited lines need a refresh.
- The live BS-3803 Technical Analysis field (Johash Perera, 5 Nov 2026) still says the sentences come from `useTestRideCopy`, which contradicts BS-3812 C1 and today's D1. The Jira fence in `jira-tech-analysis.md` needs updating with D1, D2a and D3b.

## 6. Not verified

- Whether the GTM chat tag fires on `/find-a-store/test-ride` (the page is not live yet) and on the storefronts other than the UK, and whether consent holds it back.
- Whether the Google `mapId` is vector or raster.
- The "Test Ride desktop.jpg" image on BS-3812.
- BS-3812 and BS-3901 changelogs, and BS-3799 changelog entries 40 to 47 (the AC edits through 3 Nov sit on earlier pages).
