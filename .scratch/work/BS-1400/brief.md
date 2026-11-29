<!--
Dashboard parser contract: do not rename or renumber these headings or reorder these fences:
- `## 1.` (everything above it is the preamble), `## 2.`, `## 3.`, `## 4.`, and an optional `## 5.` for trailing sections
- `### 2.1`, `### 2.2`, `### 2.3` inside section 2
- `N. **Q:` question lines and the `- **Your Answer**:` prefix inside `### 2.3`
- The section 3 matrix: a header row, a separator row, then rows of at least 7 `|` cells with `GREEN` or `RED` in the Status cell
- `### Bucket A`, `### Bucket B`, `### Bucket C`, in this order, inside section 4, each holding `- ` bullets (a lone `- None` bullet counts as zero)
- An optional `## 5. DevOps Handoff` (table + one paragraph) when a planned file is DevOps-owned or shared; it renders with the trailing sections and its prose is humanized
-->
# `BS-1400`: `Change Address format on Store Page` (Colleague Refinement Brief)

> **🎯 Model Fit**: `Tier Standard` | **Operating Mode**: `Scout (Read-Only Product Code & Jira)`
> **Status**: `READY_FOR_TECH_SPEC` (`8` GREEN / `0` RED Requirements)
> **Jira**: [`BS-1400`](https://brompton.atlassian.net/browse/BS-1400) | **Parent Epic**: [`BS-1443`](https://brompton.atlassian.net/browse/BS-1443)
> **Verified Codebase**: `brompton-vsf` branch `origin/dev` @ `7d296d1e` (`2026-11-26`, re-read for the Japan row at `StoreFinderDetails.vue:144`; the rest of this brief was read at `4b030475`, `2026-11-11`); local `HEAD` `ba97db51` is behind, so every file was read with `git show origin/dev:<path>`

---

## 1. Plain-English Colleague Walkthrough

### 1.1 What the Ticket Asks For (Customer & Business Goal)

When a customer picks a shop in Find a Store, the website opens that shop's own page at `/find-a-store/stores/<id>`. The page shows the shop name, its address, its phone number, and the Book a Test Ride and Contact Store buttons. Today the address is one long line that wraps wherever the panel runs out of width, so "United Kingdom" can end up on a line of its own and the postcode is hard to pick out.

The acceptance criteria David Tidy added on 2026-11-04 ask for the address to break onto a new row after each comma. On the Japan website it should follow the Japanese layout instead. David attached two screenshots of Brompton Junction Covent Garden the same morning. The "now" picture shows `69 Long Acre, Covent Garden, London, WC2E 9JS, United Kingdom` on one wrapped line. The "future" picture shows five rows, each ending in its comma except the last: `69 Long Acre,` / `Covent Garden,` / `London,` / `WC2E 9JS,` / `United Kingdom`. There is no Japan mock-up.

The shop data comes from Randem Retail, the dealer and inventory API that supplies the shop list for Find a Store and the test ride overlay. Randem gets its shop records from Salesforce. The story description says Randem gives the website a single joined-up address field. The code shows otherwise, as the next section explains.

The ticket has sat in Refinement Blocked since 2026-09-10. Asitha Navaratne had asked on 2026-08-13 where the change goes, what the new design looks like, and for acceptance criteria. David's edits on 2026-11-04 answer all three, so the ticket is now refinable. It is in Website dev sprint 43, which starts today.

### 1.2 How the Website Works Today (Codebase Reality)

The shop page is the route `store-finder-details` (`/find-a-store/stores/:id`), declared as a child of the finder page in `nuxt.config.js:243-249`. It reuses `pages/StoreFinder/StoreFinder.vue`, which renders the `StoreFinderDetails` panel at line 37 and passes it the chosen shop as the `selectedStore` prop. The shop record either comes from the finder results already in memory or, on a direct visit, from a browser call to Randem's `GET /location/{id}` (`composables/useRandem/index.ts:101`). Nothing reshapes the record on the way, so the panel receives exactly what Randem returns.

That record already carries the address as separate fields. `RandemLocationInformation` in `composables/useRandem/types/index.ts:46-68` has `street`, `city`, `state`, `zipCode`, and `country` as five strings (lines 52-56). It has no building-name field. The panel joins four of them with literal commas inside one `<span>` at `StoreFinderDetails.vue:11`, and it never prints `state`. There is no market or language check in the panel, so every storefront (each of the eleven market websites, Japan included) shows the same one-line format.

The "now" screenshot shows five comma-separated parts, but the template prints only four fields. The likeliest reading is that Salesforce stores `69 Long Acre, Covent Garden` in Randem's `street` field, comma included. This is an inference from the screenshot, because the repository holds no real Randem address, only placeholders such as `'Store 1 street'` in `tests/__mocks__/randem/nearest-stores.mock.ts:15-19`. It matters for the design, because splitting per field would give four rows while the mock-up has five.

Japan already has an agreed address layout on the website. BS-1516 (shipped in `52cd2a72` on 2026-01-14) added `OrderSummaryAddressField.vue` for the order confirmation page. It checks `i18n.locale === 'ja-JP'` in its template and, for Japan, prints postcode, then "prefecture, city", then street, then building, then country, one per row. Every other market gets street, then "postcode, city", then state, then country. It reads BigCommerce order objects (`streetName`, `buildingName`), not Randem shops, so the component cannot be reused as it is, but its ordering and its locale check are the precedent to follow.

Two other places show a shop address, and neither is in scope. The finder result cards (`StoreFinderResults.vue:16`) and the map pin popup (`StoreFinderMap.vue:109-114`) both call `getStoreAddress` in `composables/useStoreFinder/helpers/index.ts:5-13`, which returns only street and city and is locked by `tests/unit/composables/useStoreFinder/helpers.spec.ts`. The test ride enquiry sends `selectedStore.country` as data (`StoreFinderBTRF.vue:219,222`), and that value does not change when the display does.

```mermaid
flowchart LR
    A["Customer picks a shop\n/find-a-store/stores/:id"] --> B["StoreFinder.vue:37\nselectedStore prop"]
    B --> C["Randem record\nstreet, city, state, zipCode, country"]
    C --> D["StoreFinderDetails.vue:11\none span, four fields, commas"]
    C -.->|"unchanged by BS-1400"| E["getStoreAddress\ncards and map popup"]
    D -->|"BS-1400"| F["One row per comma part\n(ja-JP: postcode / city, prefecture / street / country)"]
```

#### Key Existing Code Snippets

```vue
<!-- brompton-vsf @ 4b030475: components/brompton/molecules/StoreFinderDetails/StoreFinderDetails.vue:9-12 -->
<div class="store-details__section-item" data-testid="store-details-address">
  <InlineSvg :src="require('~/static/icons/map-marker.svg')" />
  <span>{{ selectedStore.street }}, {{ selectedStore.city }}, {{ selectedStore.zipCode }}, {{ selectedStore.country }}</span>
</div>
```

```typescript
// brompton-vsf @ 4b030475: composables/useRandem/types/index.ts:46-56 (excerpt)
export interface RandemLocationInformation {
  locationId: string;
  storeExternalId: string;
  storeName: string;
  timezone: string;
  storeType: number;
  street: string;
  city: string;
  state: string;
  zipCode: string;
  country: string;
  // ...latitude, longitude, emailAddress, phone, attributes (no buildingName)
}
```

```vue
<!-- brompton-vsf @ 4b030475: components/brompton/molecules/OrderSummaryAddressField/OrderSummaryAddressField.vue:3, 9-17 (BS-1516 Japan layout) -->
<div class="order-summary-address-field" v-if="currentLocale === 'ja-JP'">
  <span>{{ orderInfo.shipping.zipCode }}</span><br />
  <span>{{ orderInfo.shipping.state }}, {{ orderInfo.shipping.city }}</span><br />
  <span>{{ orderInfo.shipping.streetName }}</span><br />
  <span>{{ orderInfo.shipping.buildingName }}</span><br />
  <span>{{ orderInfo.shipping.country }}</span>
```

The test that will need rewriting locks today's joined string:

```typescript
// brompton-vsf @ 4b030475: components/brompton/molecules/StoreFinderDetails/StoreFinderDetails.spec.ts:40-51
it('should render the store address element', () => {
  const storeMock = { street: 'street test', city: 'city test', zipCode: 'zipCode test', country: 'country test' };
  const wrapper = mount(StoreFinderDetails, { propsData: { selectedStore: storeMock }, stubs });
  expect(wrapper.find('[data-testid="store-details-address"]').text()).toBe(
    `${storeMock.street}, ${storeMock.city}, ${storeMock.zipCode}, ${storeMock.country}`
  );
});
```

---

## 2. How to Defend This in Refinement

### 2.1 Your 30-Second Pitch to the Team
- **Point 1 (What already exists)**: Randem already gives the website street, city, state, postcode, and country as separate fields. The shop page glues four of them together with commas on one line in `StoreFinderDetails.vue:11`. The story's "single concatenated field" premise does not hold for the website, so no Salesforce or Randem change is needed.
- **Point 2 (What we are changing surgically)**: Only that one address line changes. Outside Japan we split the address at every comma and give each part its own row with its trailing comma, which reproduces David's five-row mock-up exactly. After QA's report on 2026-11-20, the Randem `state` value is added as its own row after the postcode whenever the shop has one (`grill-log.md` D1-D3). On the Japan website the rows are postcode, then city and prefecture, then street, then country (city first since QA's request of 2026-11-26, `grill-log.md` D5, confirmed verbally by David Tidy; order confirmation keeps prefecture first).
- **Point 3 (What is blocked or needs PO confirmation)**: Nothing is blocked. David's 2026-11-04 edits answered Asitha's three questions, so the ticket can leave Refinement Blocked; someone needs to move the status in Jira. One engineering check is outstanding: open one UK and one Japanese shop page and read the real Randem record before building, to confirm what Salesforce puts in `street` and `state`.

### 2.2 Why This Design Is the Simplest Surgical Path (Ponytail Ladder)
- **What we reuse**: The Randem fields the panel already receives, the `i18n.locale === 'ja-JP'` check from BS-1516 (`OrderSummaryAddressField.vue:3`, `:80-82`); its field order is not copied for Japan, which shows city before prefecture on the shop page (D5), and the existing `data-testid="store-details-address"` hook so QA selectors keep working.
- **Alternative we rejected & why**: The old Technical Analysis proposed a shared market-ordering helper used by both this page and `OrderConfirmation.vue`. BS-1516 already shipped the order confirmation side, and it works on BigCommerce order objects with different field names, so a shared helper would join two unrelated data shapes for one caller. A computed list of rows inside `StoreFinderDetails` is enough. We also rejected one row per field, because the Covent Garden street holds a comma and per-field rows would give four lines where the mock-up shows five.
- **System invariants protected**: `getStoreAddress` and its spec stay untouched, so the finder cards and map popup keep their street-and-city text. The raw `selectedStore` record is not mutated, so the test ride enquiry still sends the same `country`. Outside Japan the only field added is `state`, shown after the postcode when Randem holds a value (`grill-log.md` D3).

### 2.3 Likely Questions in Refinement & Your Ready Answers
1. **Q: *"The story says Randem only gives us one concatenated address. Do we need Salesforce or Randem to change first?"***
   - **Your Answer**: *"No. `RandemLocationInformation` already has separate street, city, state, zipCode, and country fields (`composables/useRandem/types/index.ts:52-56`), and the panel reads four of them today at `StoreFinderDetails.vue:11`. The joining happens in our template, so the fix is ours alone."*
2. **Q: *"Why split at every comma instead of one row per field?"***
   - **Your Answer**: *"Because the mock-up has five rows from four fields. The Covent Garden street is stored as '69 Long Acre, Covent Garden', so only splitting at every comma gives the picture David attached. If a street holds no comma, both approaches give the same result."*
3. **Q: *"What triggers the Japanese layout: the Japan website, or a Japanese shop?"***
   - **Your Answer**: *"The Japan website, using the same `ja-JP` locale check BS-1516 uses on order confirmation. Someone on the UK site who opens a Tokyo shop sees the standard comma rows. That is a one-line condition, so it is cheap to change if Product prefers the shop's country."*
4. **Q: *"The Technical Analysis table includes state and building name. Are we showing them?"***
   - **Your Answer**: *"Yes for state, no for building name. In Japan state is the prefecture, shown after the city on this page (`grill-log.md` D5; BS-1516 order confirmation shows it first). Everywhere else it gets its own row after the postcode when Randem has a value, and is skipped when empty: Asitha confirmed that is what the table meant, and David asked for city and postcode on separate rows, city first (2026-11-20, `grill-log.md`). Randem has no building-name field, and the shop page has never shown one, so that row is dropped."*
5. **Q: *"Does this touch the store cards or the map pins?"***
   - **Your Answer**: *"No. Those use `getStoreAddress`, which returns street and city only and has its own locking spec. The acceptance criteria scope the change to the selected-store page."*

---

## 3. Requirements Feasibility & Blast-Radius Matrix

> **Epistemic Separation Rule**:
> - **Requested Behavior (Literal AC)**: Exact story wording.
> - **Current Codebase Reality**: Verified behavior at `4b030475`.
> - **Working Fallback / Colleague Recommendation**: Provisional engineering approach until Product confirms.

| # | Requested Behavior (Literal AC) | Current Codebase Reality | Technical Feasibility | Blast Radius & Shared Callers | Working Fallback / Recommendation | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **AC1** | "Given a customer who has selected a store from the store finder / When the selected store page loads" | Route `/find-a-store/stores/:id` (`nuxt.config.js:243-249`) renders `StoreFinderDetails` from `StoreFinder.vue:37` with `selectedStore` from finder results or `GET /location/{id}` (`useRandem/index.ts:101`). | Feasible. Change confined to `StoreFinderDetails.vue:9-12`. | `StoreFinderDetails` only. | Keep `data-testid="store-details-address"` on the wrapper. | `GREEN` |
| **AC2** | "the address fields are displayed on separate rows after each comma" | One `<span>` joins `street, city, zipCode, country` with literal commas (`StoreFinderDetails.vue:11`). Mock-up "future" shows 5 rows from 4 fields, so `street` holds a comma for Covent Garden (inferred from screenshot). | Feasible with a computed list of rows. | `StoreFinderDetails.spec.ts:40-51` locks the joined string and must be rewritten. | Split each field at `,`, trim, drop empty parts, render one row per part with a trailing comma on every row except the last. Fields, in order: `street`, `city`, `zipCode`, `state`, `country` (`state` added 2026-11-20, `grill-log.md` D3). | `GREEN` |
| **AC3** | "the format matches the JP specific layout when in Japan" | No locale branch on this panel. BS-1516 (`52cd2a72`) branches on `i18n.locale === 'ja-JP'` (`OrderSummaryAddressField.vue:3`, `:80-82`). No Japan mock-up on BS-1400. | Feasible. Trigger reuses the BS-1516 locale check. | None outside this panel. | Japan website (`ja-JP`) only. A Japanese shop opened from another storefront shows the standard rows. Stated as a default in `po-questions.md` internal notes. | `GREEN` |
| **AC3a** | Japanese layout order (Technical Analysis table: zip → state/city → street → buildingName → country) | Randem type has `state` but no `buildingName` (`useRandem/types/index.ts:46-68`). BS-1516 Japan order is zip / "state, city" / street / building / country. Shop page today (`StoreFinderDetails.vue:144` @ `7d296d1e`) returns `[state, city]`. | Feasible without building row. | None. | **Amended 2026-11-26 (D5)**: rows `zipCode` / `city, state` (skip empty part) / `street` (not split at commas) / `country`. | `GREEN` |
| **R5** | Technical Analysis: map individual fields incl. "state (county)" for every market | `state` is never shown today. Mock-up (2026-11-04) shows no county for the UK. | Feasible either way. | None. | **Settled 2026-11-20 (`grill-log.md` D1-D3)**: outside Japan the rows are `street`, `city`, `zipCode`, `state`, `country`, each split at its commas, with `state` skipped when empty. Replaces the refinement default "no state outside Japan", which was never confirmed: the one-shop mock-up was taken from a live page that has never shown state. | `GREEN` |
| **R6** | Technical Analysis: helper reused by `OrderConfirmation.vue`, arrangement configurable by market | BS-1516 already delivered the order confirmation layout on BigCommerce order objects. Only Japan differs (`useFromText/index.ts:7` `REVERSED_ORDER_LOCALES = ['ja-JP']` is the same pattern). | Not needed. | Leaving `OrderSummaryAddressField` untouched avoids touching checkout-adjacent code. | No shared helper; local computed rows in `StoreFinderDetails`. | `GREEN` |
| **R7** | Implicit: finder cards and map popup | `getStoreAddress` (`useStoreFinder/helpers/index.ts:5-13`) used by `StoreFinderResults.vue:16`, `StoreFinderMap.vue:109-114`; locked by `tests/unit/composables/useStoreFinder/helpers.spec.ts`. | Not in scope. | Untouched. | Do not change `getStoreAddress`. | `GREEN` |
| **R8** | Implicit: real Randem data and empty fields | No real Randem address in repo (`tests/__mocks__/randem/nearest-stores.mock.ts:15-19` placeholders). Live `GET /location/{id}` not called. Today an empty field prints `, ,`. | Feasible; design works whether or not `street` holds commas. | `StoreFinderBTRF.vue:219,222` sends raw `country`; unaffected. GTM gets no address. | **Next Verification Step**: read the Network response on one UK Junction and one Japanese shop page before coding, to confirm `street`, `state`, and script for Japan. Skip empty parts in both layouts. | `GREEN` |

---

## 4. 3-Bucket Scenario Triage Summary

### Bucket A: Straightforward & Settled
- **The "Refinement Blocked" status is out of date**: Asitha's comment of 2026-08-13 asked for the exact place, the new UI, and acceptance criteria. David added the acceptance criteria at 2026-11-04T10:40:45Z and the "now" and "future" screenshots at 10:44Z, which answer all three. A person needs to move the Jira status; the agent does not.
- **No Salesforce or Randem change is needed**: The story description (Luke Tinklin, 2025-08-11) says the address arrives as one joined field. `RandemLocationInformation` has separate fields (`composables/useRandem/types/index.ts:52-56`) and the template does the joining (`StoreFinderDetails.vue:11`).
- **Split at every comma, not per field**: The literal acceptance criteria and the five-row mock-up agree. Only splitting every comma reproduces `69 Long Acre,` and `Covent Garden,` on separate rows.
- **The Japan trigger is the Japan website**: BS-1516 (`52cd2a72`) set the precedent of checking `i18n.locale === 'ja-JP'` for address layout (`OrderSummaryAddressField.vue:80-82`). A Japanese shop opened from another storefront keeps the standard rows. This default is written up in the internal notes of `po-questions.md`, not asked.
- **The Japanese order follows BS-1516 without the building row, except city comes before prefecture (D5, 2026-11-26)**: postcode, then city and prefecture, then street, then country. Randem has no building-name field, and this page has never shown one.
- **State outside Japan (corrected 2026-11-22)**: Refinement first defaulted to "no state outside Japan" because the 2026-11-04 mock-up showed none. That default was the agent's, never confirmed, and the mock-up shows one shop copied from a live page that has never shown state. The Technical Analysis field asks for state: its first line is Luke Tinklin's (2025-08-11) and its order table Asitha Navaratne's (2026-08-13). Settled in `grill-log.md`: state is shown after the postcode when present (Asitha, 2026-11-20), with city and postcode on separate rows, city first (David Tidy, 2026-11-20).
- **No shared helper with order confirmation**: BS-1516 already delivered that side on BigCommerce order objects, whose fields (`streetName`, `buildingName`) differ from Randem's. A local computed list in `StoreFinderDetails` is the minimum change.
- **Cards and map pins are out of scope**: They use `getStoreAddress` (street and city only), and the acceptance criteria name only the selected store page.
- **The real Randem record is an engineering check, not a Product question**: No real address sample is in the repo. Reading one UK and one Japanese shop page's network response before coding confirms the inference about `street`. The design gives the mock-up result either way.

- **Jira moved the story to "35. Defect" on 2026-11-20 (Udana Rathnayaka, comment 474717)**: The comment says only "bug fix on address for non-jp channels" and gives no reproduction, shop, or expected text. The acceptance criteria and Technical Analysis table were re-saved at the same time, but the live text still reads the same as the criteria in section 3 (rows after each comma, JP layout in Japan), so no requirement row changes. Johash's PR #1828 merged to dev on 2026-11-19 (`d2a7a8f`). Ask QA what failed on a non-Japan storefront before changing code; if it is a gap in the splitting rule (AC2), that is a developer fix, not a PO question.
- **Jira comment 475712 (Udana Rathnayaka, QA, 2026-11-26)**: "Assigned to Johash to change the order of the address (city first then state) for Japan." Settled in `grill-log.md` D5 after a sparring discussion (`.scratch/work/_discussions/2026-11-26-bs-1400-japan-city-before-state/notes.md`): Japan website only, shop page only, row 2 becomes "city, prefecture" (`StoreFinderDetails.vue:144`, `[state, city]` to `[city, state]`). David Tidy (PO) confirmed it **verbally at the 2026-11-26 stand-up**, Japanese-script records included, so Blue Lug Kamiuma reads `世田谷区, 東京都`. **This confirmation has no Jira trace.** Order confirmation (BS-1516, `OrderSummaryAddressField.vue:11,25`) is out of scope and keeps prefecture first, so the two pages differ on purpose. No Product question is open. Needs `/implement-ticket BS-1400`.
  - **Answered 2026-11-20 (Teams)**: QA reported that the Randem `state` value (`England` on the dev Covent Garden record) is not shown. Resolved in `grill-log.md` D1-D3: add `state` after the postcode outside Japan. Needs `/implement-ticket BS-1400`.

### Bucket B: Technical Feasibility Mismatches (Escalated in `po-questions.md`)
- None

### Bucket C: True Business / Customer Contradictions (Escalated in `po-questions.md`)
- None
