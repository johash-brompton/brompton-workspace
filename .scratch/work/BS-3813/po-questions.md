# BS-3813 — Product Owner Questions (`po-questions.md`)

> **Dashboard Copy Block**: Copy **only** the fenced block below into Jira or Slack for the Product Owner. It contains zero internal variable names or file paths and includes only genuine Bucket B (Feasibility) and Bucket C (Contradiction) questions that could not be self-resolved via Rungs 1–6 of the Ponytail Ladder.

---

## Copy-Ready Block for Jira / Product Owner

````markdown
## Questions for Product (BS-3813)

No product decision is open on BS-3813. Someone still has to map the four new event names in the Google Tag Manager container, which sits outside the website repository.
````

---

## Internal Engineering Evidence & Fallback Notes (Do Not Copy into Jira)

### Why Bucket A Items Were Filtered Out (Not Asked Above)

- **Hashed email, hashed phone, and shop email**: Story Acceptance Criteria, David Tidy, 9 Oct 2026 11:45, say the submission event has no personal data. Technical Analysis, Asitha Navaratne, 15 Oct 2026 06:54, pastes `book_a_test_ride_form` with `hashed_phone_no`, `hashed_em`, and `dealer_email`. That object is the live overlay at `StoreFinderBTRF.vue:242-253` on `dev` @ `0a068e28`. Hashed email and hashed phone are still personal data. The new event omits them. The overlay keeps its current event because BS-3801 at 14:14 on 9 Oct keeps that UI.
- **Preferred date and time**: Feature Descriptions out of scope, and the sample's `preferred_date` and `preferred_time`. They stay on the old overlay event only.
- **Event names**: The story names the fields, not the event names. Recommended names: `test_ride_cta_click`, `test_ride_bar_impression`, `test_ride_bar_action`, `test_ride_request_submitted`. `buildCtaClickEvent` (`composables/useGTM/events/index.ts:304-309`) stays click name plus optional component title.
- **Impression timing**: Once per page view, the first time the full bar is visible. This does not reopen the BS-3808 versus BS-3810 bar-timing question. A page that opens minimised impresses when the visitor restores the full bar. The article card and the PDP block do not impress.
- **Page types**: `home`, `article`, `product`, `store_finder`, and `test_ride_form` on a direct-visit confirmation. BS-3808 at 16:58–16:59 on 9 Oct replaced category pages with articles, so there is no PLP page type. That child edit overrides the epic line that still says Home and PLPs.
- **Store id**: `locationId` (`composables/useRandem/types/index.ts:47`, links at `StoreFinderResults.vue:3-6`). `storeExternalId` is the neighbouring field and is not the report key. `models` is the list the confirmation shows, including Any model (BS-3802, BS-3807).
- **Old overlay success gate**: The overlay pushes when `sendBookTestRideEmail` did not throw, including `is_valid: false` (`StoreFinderBTRF.vue:231-255`). The new event waits for the Request sent panel, which BS-3807 opens after the shop email succeeds. A failed send does not open that panel (BS-3805).
- **Container**: Tags are not in the repo. `@nuxtjs/gtm` is enabled only when `NODE_ENV === 'production'` (`nuxt.config.js:277-280`). This story ends at `dataLayer`.

### Technical Mapping for Each Open Question

- No open question. Add four builders beside `buildCtaClickEvent`. Call `test_ride_cta_click` from the bar (BS-3808), the article card (BS-3810), the PDP link and block (BS-3811), and `bookTestRideClickHandler` in `StoreFinderDetails.vue` beside the existing `cta_click`. Call `test_ride_bar_impression` and `test_ride_bar_action` from the bar (BS-3808, BS-3809). Call `test_ride_request_submitted` when the BS-3807 panel opens. `storefront` is `$bigcommerce.config.storefrontConfig.name`. Keep the impressed flag on the bar in the browser, not in `ssrRef`. Do not edit `StoreFinderBTRF.vue` lines 242-253, `buildCtaClickEvent`, or the `store_search` push in `useStoreFinder/index.ts`. Add a unit test for each builder. No current spec asserts `book_a_test_ride_form`.
