# `BS-3803` — Size-Adaptive Jira Technical Analysis (`jira-tech-analysis.md`)

> **Audience**: Product Owner, Delivery Lead, QA, Developers, and optionally HoSE (Three Amigos).
> **Dashboard Copy Block**: Copy the fenced block below into the Jira **Technical Analysis** field (`customfield_11167`).
> **Complexity Tier**: **L** — `5.0` Dev Total SPs (single repository, Maps and Places slice).
> **AI Agent Detail**: The full 9-Point implementation spec lives in `agent-tech-spec.md` (not pasted into Jira).

---

## Copy-Ready Block for Jira `Technical Analysis` Field

````markdown
# Technical Analysis — BS-3803: Request form: location, map and store selection

- **Target Repository**: `brompton-vsf`
- **Verified Against**: `dev` @ `0a068e28`
- **Complexity Tier**: L — Deep Feature Breakdown
- **Dev Total SPs**: `5.0 SP` (~5.0 tracked developer days; `1 SP` ≈ 4 hours coding, unit tests, story testing, and PR)
- **Specification Basis**: All seven acceptance criteria are agreed. On 15 Oct 2026 Product confirmed that the Closest store section (the heading customers see is "Closest store") asks for location permission and presents the browser prompt. That confirmation replaces the older acceptance-criterion line that forbade a prompt.

---

## 1. What the customer sees today, and what changes

- **Today**: Find a Store (`/find-a-store`) is where a customer looks up a place, sees shop pins, and opens a shop. The page asks for location permission only after the customer taps "Use my current location". It lists every matching shop. Tapping a card or a pin opens the shop page. The first search uses one fixed city per market: London on the United Kingdom and Global shops, New York on the United States shop. The website has no way to turn the internet connection into a neighbourhood, and there is no test-ride request page yet.
- **After this story**: The request page at `/find-a-store/test-ride` comes from BS-3801, the page shell. This story fills the Closest store section on that page. When the section opens, the browser asks for location permission. If the customer allows it, the sentence reads "Showing locations near [area]", four participating shops appear (name, address, and distance, nearest first), and the map frames those shops. Load more reveals the next four and zooms out so the new shops fit as well. Tapping the area name lets the customer type a postcode and press Search. A place we cannot resolve shows an error and leaves the previous shops on screen. Tapping a card or a pin selects that shop and keeps the customer on this page. The customer can drag the map, pinch, double-tap, and use the + and − buttons. The scroll wheel scrolls the page past the map.
- **Open assumption**: There is no open assumption. The written criteria and the 15 Oct 2026 Product confirmation agree.

## 2. How the journey runs

1. The customer opens the Closest store section. The browser shows its location permission prompt. The first HTML for this section contains no shops. After the customer answers the prompt, the shops for that answer appear. The usual city is used only when the prompt does not yield a place.
2. If the customer allows location, the page turns those coordinates into an address with the same Google lookup Find a Store already uses, then asks Randem Retail (the dealer directory) for shops inside a 300-mile circle of that point. The list keeps participating test-ride shops. BS-3799 decides which shops participate. The nearest shop is already selected. The map frames those four pins.
3. If the customer declines permission, the browser has no location, the call times out, or the detected country is outside the countries this site already serves, the page shows the sentence Find a Store already uses for that failure, then searches that market's usual city so the section still has shops. The customer can still type a place.
4. Tapping the area name reveals a place field. Search uses a chosen suggestion when the customer picked one, and otherwise looks up the typed postcode in the current country. The list resets to four shops and the nearest one is selected. A lookup that returns nothing keeps the previous place, the previous shops, and the previous map view, and shows the sentence that we could not find that place.
5. A real place with no participating shop replaces the cards with the not-available message that BS-3799 owns, including the link back to Find a Store. Dragging or zooming the map leaves the shop list where it is.

## 3. Content, admin, and external systems

- Bloomreach (the content system) stores three optional sentences on the test-ride page group that BS-3801 introduces, in the document `vue-storefront/config`: "Showing locations near {area}", the message for a place we cannot resolve, and "Load more stores". When a market has not filled a sentence, the page shows the UK English wording. The shared content loader stays as it is.
- The page reuses the existing Google Maps key and map id, the existing Randem nearby search, and the location-error sentences already translated for Find a Store.
- Salesforce, checkout, and the integrations services stay as they are. This story adds no environment variable.

## 4. Where the work lands

- **`brompton-vsf` / Closest store section**: We fill the Closest store section that BS-3801 creates on the request page (`pages/TestRide/TestRide.vue`, map region `test-ride-map`). That file is not on `dev` yet. The web address stays the one BS-3801 registers. The search on this page is separate from Find a Store's search.
- **`brompton-vsf` / location logic**: A helper that lives only on this page asks for permission, looks up the place, calls the nearby search, keeps participating shops, orders them nearest first and then A to Z, and selects the first shop. That list is separate from the list Find a Store stores.
- **`brompton-vsf` / shop cards and map**: New cards show four shops at a time, with Load more. A new map, with its own pins, selects a shop and stays on this page. Find a Store's map and cards stay as they are.

## 5. Limits, markets, and stories we depend on

- **What the platform cannot do**: The nearby search answers which shops are within 300 miles of this point. An empty circle means no participating shop sits within 300 miles of the place we searched. Shops farther away in that country stay off the list until the customer types a place nearer to them. When a customer declines the location prompt, or the browser cannot provide a place, the page searches a 300-mile circle around that market's usual city. On the United States shop that city is New York, so a shop in California stays hidden until the customer types a place. On the Japan shop that city is Tokyo, so a shop in Hokkaido or Okinawa stays hidden in the same way. The circle can include a shop across a border. The website still cannot turn the internet connection into a neighbourhood.
- **The 11 regional shops**: Every regional shop runs this same journey. What changes by shop is the usual city Find a Store already uses when location is unavailable (London for the United Kingdom and Global, New York for the United States, and the city Find a Store already uses on the other shops), the language of the location-error sentences, and whether an editor has filled in the three new sentences. Until those sentences are filled, the page shows the UK English wording.
- **Stories that must land first**: BS-3801 must land the page, the route, and the content group before this story can fill the Closest store section. BS-3799 must land the participating-shop rule and the not-available message. This page orders its own list nearest-first. The open question on BS-3800, about whether Find a Store stops putting Brompton Junction shops first, can stay open while this page is built. The Brompton Junction label on the card belongs to BS-3800. Choosing a model belongs to BS-3802. Sending the request belongs to BS-3804.

## 6. What stays as it is, and what QA should try

- **Stays as it is**: Find a Store still asks for location only after the customer taps "Use my current location". Its map, its full list, and the click that opens the shop page stay as they are. A failed postcode on the request page leaves the Find a Store list on its own search. Cards on the Closest store section show the shop name, the address, and the distance. This section sends no analytics event and does not email a dealer.
- **What QA should try**:
  - On the UK shop, allow the location prompt and confirm the area sentence appears, four cards show, the nearest shop is already selected, and the map frames those pins.
  - Decline the prompt on the UK shop and confirm the permission sentence appears with shops around London.
  - Let the location call time out and confirm the existing "something went wrong" sentence appears with shops around that shop's usual city.
  - On the United States shop, a declined prompt leaves shops around New York on screen.
  - Type a postcode and press Search, and the list and the map move to that place with the nearest shop selected.
  - A search for a string Google cannot resolve keeps the previous shops and area on screen and shows the error.
  - A search for a real place with no participating shop replaces the cards with the not-available message.
  - Choosing Load more reveals the next shops, and the map zooms out to include them.
  - Tapping a pin selects that shop and keeps the customer on this page.
  - Dragging the map and using the + and − buttons moves the map while the shop list stays the same.
  - Scrolling the mouse wheel over the map scrolls the page past the map.
  - After a failed postcode on the request page, open Find a Store and confirm its list is still its own search.

## 7. Estimated effort

- **Dev Total SPs**: `5.0 SP` (~5.0 tracked developer days)
- **Why this size**: Base `3.5` covers the location logic, the cards, the map, the page wiring, and the tests. UI and browser SDKs `1.0` covers Google Maps, Places, and the location prompt. Content and external systems `0.5` covers three sentences on the content group BS-3801 already introduces. Server render and shared-page risk `0.0` because this page keeps its own list and leaves Find a Store's shared state alone. The finished comparison is `BS-3429 (5.5 SP — Store Finder Google Maps and marker slice)`.
- **Whether to split**: `5.0 SP` is about half of one developer's sprint (about 9 SP). Keep it as one slice once BS-3801 and BS-3799 have landed. If those stories are late, the map and the card list can ship as two pull requests against the same Closest store section. The permission prompt and the search stay in the same pull request, because the list needs a place before it can show shops.
````

---

## Dev Total SPs Calculation & Benchmark Breakdown (Do Not Paste into Jira)

| Factor | Value (SP) | Evidence |
| :--- | :--- | :--- |
| Base Scope (`baseScopeSp`) | `3.5` | Vertical slice: new location helper, card list, dedicated map, page-section wiring, and specs. The page file itself belongs to BS-3801. |
| UI / Styling / SDK (`uiAndSdkSp`) | `1.0` | Google Maps camera, Advanced Markers, Places autocomplete, Geocoder, and the browser location prompt. |
| CMS / External (`cmsAndExternalSp`) | `0.5` | Three optional strings on the test-ride page config. The Randem nearby search is reused, not a new API. |
| SSR / Blast Radius (`ssrAndBlastRadiusSp`) | `0.0` | Ordinary refs. No `useAsync` / `ssrRef`. Shared finder helpers and `sf_*` keys stay untouched, so the isolation cost is the new helper already counted in base scope. |
| **Total → Tier** | **`5.0` → `L`** | `4.0+` selects Tier L. Single repository, so no frontier-model escalation. |

- **Why this size**: This is a location and map slice across several new pieces. The Maps SDK is a full UI point. Keeping Find a Store's shared list alone avoids the server-render point, which is why the new code does not call the existing store-finder search.
- **Sizing comparisons**: `BS-3429 (5.5 SP — Store Finder Google Maps and marker slice)`. BS-3801 (3.0 SP — request-page shell) is the page this section fills. It is not a sizing comparison, because that shell has not shipped and it does not include a map.
- **AI Agent Spec**: `.scratch/work/BS-3803/agent-tech-spec.md`
