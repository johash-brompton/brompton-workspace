# BS-3799 — Product Owner Questions (`po-questions.md`)

> **Dashboard Copy Block**: Copy **only** the fenced block below into Jira or Slack for the Product Owner. It contains zero internal variable names or file paths and includes only genuine Bucket B (Feasibility) and Bucket C (Contradiction) questions that could not be self-resolved via Rungs 1–6 of the Ponytail Ladder.

---

## Copy-Ready Block for Jira / Product Owner

````markdown
No product decision is open on BS-3799, and we are building the new 300-mile message as written. Could you strike through the "Market with no participating stores" scenario, and assumption A4 on BS-3798, so the ticket no longer asks us to hide the test ride entry points for a whole market?
````

---

## Internal Engineering Evidence & Fallback Notes (Do Not Copy into Jira)

### Jira sync — 23 Oct 2026

- **Delta**: David Tidy edited Story Acceptance Criteria at 2026-10-22 16:22 BST (changelog entry `1187555`). Scenario 1 now names the Randem Retail store API. Scenario 3 (blank email, exclude and log) is struck through. Scenario 4 (whole-market hide) is unchanged and not struck. Scenario 5 is new: an empty 300-mile search for the submitted location shows "No stores offer test rides within 300 miles of your entered location, please try an alternative location or contact your local Brompton dealer for assistance". Comment count is still 6. Epic BS-3798 unchanged since 2026-10-13.
- **Why scenario 4 is a housekeeping ask, not a question**: David's 21 Oct 09:48 comment already chose visible entry points plus a local message, and scenario 5 writes that message down. Scenario 4 left in place reads like an oversight. Fallback if David does not reply: build scenario 5 only and add no market-wide hide predicate on BS-3808, BS-3810, or BS-3811.

### Superseded — 600-mile expanded search (22 Oct 2026 engineering capture)

- `.scratch/work/BS-3799-3803-expanded-empty-state-requirements.md` was last saved 2026-10-22 13:17 IST (08:47 BST). David's AC edit at 16:22 BST is newer and asks for the 300-mile message only, with no wider search, no loading line, and no "outside your search radius" line.
- Per the newer-edit-wins rule this is Bucket A. If Product did agree the 600-mile journey verbally, ask David to add it as a scenario. Until then, do not build the second Randem call.
- The previous copy block in this file described the wider search and does not appear as a Jira comment (comment count unchanged at 6). If it went to Slack, follow up there with the scenario 5 decision.

### Why Bucket A Items Were Filtered Out (Not Asked Above)

- **Salesforce shop API**: Scenario 1 now says Randem Retail (22 Oct edit). Asitha Navaratne said the same at 13 Oct 2026 06:16 and 21 Oct 2026 10:17. `SalesforceAPI` exposes only `getArticle` (`brompton-vsf` `integrations/src/salesforce/index.ts:6-9` on `dev` @ `0a068e28`).
- **Participating rule**: Reuse `checkTestRidesAvailableAtStore` (`helpers/index.ts:116-119`): `Test_Ride__c` and `Show_Email_on_COM__c` both `'true'`, case-insensitive. This matches Asitha's 13 Oct Technical Analysis text.
- **Blank email**: Scenario 3 is struck. No email check and no `Logger.error` exclusion log. Story note keeps a populated email as a Salesforce data dependency. BS-3805 handles a send to a shop with no address.
- **Message copy**: The scenario 5 sentence becomes the UK English default for the BS-3812 config line (BS-3812 currently defaults `notAvailableMessage` to "Test rides are not available in this market."). Each market overrides in Bloomreach. No Find a Store link is required by scenario 5.
- **Store type**: Customer label from `Level__c` via `getStoreAccreditationLevel`. Numeric `storeType` stays on the record.
- **Dealer-locator flag and unknown accreditation**: Those gates belong to `getFilteredStores` for Find a Store. The form list does not use them.
- **Cache**: Asitha, 13 Oct 2026 06:16, confirmed the existing `ssrRef` page-session memory and ruled out a new time-to-live cache.
- **Bloomreach send**: David removed "Email sent from Bloomreach?" from the story notes at 14:11 on 9 Oct 2026. The send is BS-3805.

### AC4 — Answered 21 Oct 2026, written as scenario 5 on 22 Oct 2026

- **David Tidy**, comment on BS-3799 at 2026-10-21 09:48: keep entry points visible; when no participating shops match the search, show a message and invite the customer to try again with different parameters.
- **Engineering mapping**: BS-3808, BS-3810, BS-3811 get no market-empty hide predicate. BS-3803 shows the scenario 5 message when `getParticipatingTestRideStores` returns `[]` for the submitted location. This story does not change `getFilteredStores`, `checkTestRidesAvailableAtStore`, `helpers.spec.ts:236-267`, or `StoreFinderDetails.spec.ts`, and the form page does not call `useStoreFinder.search`.
