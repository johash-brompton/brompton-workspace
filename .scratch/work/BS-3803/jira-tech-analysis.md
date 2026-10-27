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
- **Dev Total SPs**: `5.0 SP`
- **Specification Basis**: All seven acceptance criteria are agreed. On 15 Oct 2026 Product confirmed that the Closest store section (the heading customers see is "Closest store") asks for location permission and presents the browser prompt. That confirmation replaces the older acceptance-criterion line that forbade a prompt.

---

## 1. What the customer sees today, and what changes

- **Today**: Find a Store lets customers search for a place, view shop pins, and open a shop. It asks for location permission only after the customer chooses "Use my current location", and its first search starts from one usual city per market. The website cannot infer a neighbourhood from the internet connection, and the test-ride request page has not landed yet.
- **After this story**: This story fills the Closest store section on the request page from BS-3801. The browser asks for location permission when the section opens. If the customer allows it, the page names the area, shows four participating shops in distance order, selects the nearest, and frames those pins on the map. Customers can load four more shops, search by postcode, select a card or pin without leaving the page, and use the normal map controls. A place that Google cannot resolve shows an error while the previous shops remain visible, and the mouse wheel continues to scroll the page.
- **Open assumption**: The written criteria and Product's 15 October 2026 confirmation both require the browser location prompt.

## 2. How the journey runs

1. The customer opens the Closest store section. The browser shows its location permission prompt. The first HTML for this section contains no shops. After the customer answers the prompt, the shops for that answer appear. The usual city is used only when the prompt does not yield a place.
2. If the customer allows location, the page turns those coordinates into an address with the same Google lookup Find a Store already uses, then asks Randem Retail (the dealer directory) for shops inside a 300-mile circle of that point. The list keeps participating test-ride shops. BS-3799 decides which shops participate. The nearest shop is already selected. The map frames those four pins.
3. If the customer declines permission or the browser cannot supply a usable location, the page shows the matching sentence already used by Find a Store. It then searches that market's usual city so the section still has shops, and the customer can type another place.
4. Tapping the area name reveals a place field. Search uses a chosen suggestion when the customer picked one, and otherwise looks up the typed postcode in the current country. The list resets to four shops and the nearest one is selected. A lookup that returns nothing keeps the previous place, the previous shops, and the previous map view, and shows the sentence that we could not find that place.
5. A real place with no participating shop replaces the cards with the not-available message that BS-3799 owns, including the link back to Find a Store. Dragging or zooming the map leaves the shop list where it is.

## 3. Content, admin, and external systems

- Bloomreach, the content system editors use for each market, stores the area sentence, the unresolved-place error, and the Load more label on the test-ride page group from BS-3801. A missing sentence falls back to the shipped UK English wording. The shared content loader stays as it is.
- The page reuses the existing Google Maps key and map id, the existing Randem nearby search, and the location-error sentences already translated for Find a Store.
- Salesforce, checkout, and the integrations services stay as they are. This story adds no environment variable.

## 4. Where the work lands

- **Closest store section**: The request page from BS-3801 gains this section without changing its web address. Its search remains separate from Find a Store.
- **Location and participating-shop search**: Page-specific logic asks for permission, resolves the place, requests nearby shops, keeps the participating shops, sorts by distance and then name, and selects the first result. Find a Store keeps its own list.
- **Shop cards and map**: The section shows four cards at a time and reveals more on request. Its map selects a shop without leaving the page, while the existing Find a Store map and cards keep their current behaviour.

## 5. Limits, markets, and stories we depend on

- **What the platform cannot do**: The nearby search answers which shops are within 300 miles of this point. An empty circle means no participating shop sits within 300 miles of the place we searched. Shops farther away in that country stay off the list until the customer types a place nearer to them. When a customer declines the location prompt, or the browser cannot provide a place, the page searches a 300-mile circle around that market's usual city. On the United States shop that city is New York, so a shop in California stays hidden until the customer types a place. On the Japan shop that city is Tokyo, so a shop in Hokkaido or Okinawa stays hidden in the same way. The circle can include a shop across a border. The website still cannot turn the internet connection into a neighbourhood.
- **The 11 regional shops**: Every regional shop runs this journey. Find a Store supplies the usual fallback city: London for the United Kingdom and Global, New York for the United States, and the existing configured city elsewhere. The translated location errors and editor-managed sentences also vary by market. Missing editor-managed sentences use the shipped UK English wording.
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

- **Dev Total SPs**: `5.0 SP`
- **Why this size**: The estimate covers a complete location and map slice, including permission and postcode branches, paged shop cards, Google Maps interaction, market wording, and regression tests that protect Find a Store.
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
