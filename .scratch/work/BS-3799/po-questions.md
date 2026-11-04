# BS-3799 — Product Owner Questions (`po-questions.md`)

> **Dashboard Copy Block**: Copy **only** the fenced block below into Jira or Slack for the Product Owner. It contains zero internal variable names or file paths and includes only genuine Bucket B (Feasibility) and Bucket C (Contradiction) questions that could not be self-resolved via Rungs 1–6 of the Ponytail Ladder.

---

## Copy-Ready Block for Jira / Product Owner

````markdown
No product decision is open on BS-3799.
````

---

## Internal Engineering Evidence & Fallback Notes (Do Not Copy into Jira)

### Jira sync — 3 Nov 2026

- **Delta**: Johash Perera commented at 2026-10-30 08:24 UTC (comment `471227`) that Randem Retail has no market-wide lookup and proposed a per-market Bloomreach setting for scenario 4. Kamil Stepien replied at 2026-11-03 08:55 UTC (comment `471658`, David Tidy copied): "The decision here is to continue with the current approach and remove the AC4 from the list." David struck scenario 4 through at 09:44 UTC (changelog `1195263`). Scenarios 1, 2, and 5 are unchanged, and scenario 3 stays struck. Comment count is 8.
- **Field changes with no requirement effect**: David set Story Points to `3` at 2026-10-27 15:32 UTC and moved the story into Website dev sprint 41, then sprint 42 on 28 Oct. Kamil assigned it to Johash Perera at 08:55 UTC on 3 Nov and moved it to 30. Ready for Dev at 08:58 UTC. Dev Total SPs is still `1.5` and QA Total SPs is still `1`.
- **Parent epic**: BS-3798 changed colour only on 3 Nov. Feature Descriptions still carry assumption A4 from the 27 Oct edit.
- **Bucket**: A. The Product Owner's strike-through is newer than A4 and more specific, so the newer edit wins. Both readings of "current approach" give the customer the same site: entry points show in every market, and a location search with no participating shop shows the 300-mile message. The Bloomreach switch from comment `471227` existed only to make scenario 4 possible, so it is dropped. The Randem complete market list and `getMarketTestRideAvailability` leave this story. No product question opens.
- **Housekeeping, not a question**: David can remove A4 from the epic Feature Descriptions when he next edits it. Dev Total SPs in Jira should come down to `1.0`, which the developer enters by hand.

### Jira sync — 27 Oct 2026

- **Delta**: David Tidy renamed the story at 2026-10-27 09:22 UTC (changelog `1189221`) from "consume participating stores from Salesforce" to "consume participating stores from Randem Retail". At 09:28 UTC he moved the sprint from Ready for Dev Refinement to Ready for Sprint Planning (changelog `1189240`). At 09:51 UTC he set Dev Total SPs to `1.5` (changelog `1189300`). Udana Rathnayaka set QA Total SPs to `1` at 10:00 UTC (changelog `1189312`). Story Acceptance Criteria, story notes, and the comment list are unchanged. Comment count is still 6. Last comment is still Asitha Navaratne, `469800`, 21 Oct 2026 10:17.
- **Parent epic**: David Tidy edited BS-3798 Feature Descriptions at 2026-10-27 09:19 UTC (changelog `1189218`). Prototype 1.4 is marked do not use. Prototype 1.8 is `https://bitmassive.github.io/mockups/online-booking-1.8.html#future/testride`. Assumptions A1, A4, A5, and A6 were not edited. The decision line that says participating stores are flagged Test ride in the Salesforce data and API was not edited.
- **Bucket**: A. The title now matches scenario 1. The epic prototype swap does not change the shop list, the 300-mile message, or the market hide. Dev Total SPs `1.5` matches the spec already on this ticket. No product question opens.

### Jira sync — 23 Oct 2026

- **Delta**: David Tidy edited Story Acceptance Criteria at 2026-10-22 16:22 BST (changelog entry `1187555`). Scenario 1 now names the Randem Retail store API. Scenario 3 (blank email, exclude and log) is struck through. Scenario 4 (whole-market hide) is unchanged and not struck. Scenario 5 is new: an empty 300-mile search for the submitted location shows "No stores offer test rides within 300 miles of your entered location, please try an alternative location or contact your local Brompton dealer for assistance". Comment count is still 6. Epic BS-3798 unchanged since 2026-10-13.
- **Decision, 27 Oct 2026 (superseded on 3 Nov 2026)**: Engineering keeps scenario 4 and scenario 5 together. Scenario 5 stays the message after a successful 300-mile search. Scenario 4 hides the test ride bar, the article card, and the bike-page block and link only when a complete Randem market list contains no shop flagged Test ride. A failed, partial, or unpublished market response leaves those entry points visible. Global has no country, so that storefront stays visible. The supplier cost of the new Randem query is accepted. It is not a Product question.

### Superseded — market-availability contract (27 Oct 2026)

Kamil's 3 Nov decision and David's strike-through of scenario 4 remove everything in this section. It stays here as history only.

- **What our code will do**: `getMarketTestRideAvailability` reads a complete market shop array with the same Test ride rule as `getParticipatingTestRideStores`. It returns `present`, `empty`, or `unknown`. BS-3808, BS-3810, BS-3811, and the test-ride page hide only on `empty`. The page receives that word, not the shop records, because those records carry dealer email and phone.
- **What Randem must supply**: A market query whose empty array means the market has no shops. `GET /distance/nearby` stays the 300-mile search. It is not called again to imitate a market list.
- **Cache**: Asitha's 13 Oct agreement still stands. No new time-to-live cache, HTTP cache, or browser storage. The server asks for the market list when it renders.
- **Rejected**: A Bloomreach on/off flag, because an editor would have to change it whenever the Test ride flag changes. A stack of 300-mile searches, because a shop in Edinburgh or Chicago can sit outside the default circle.

### Superseded — 600-mile expanded search (22 Oct 2026 engineering capture)

- `.scratch/work/BS-3799-3803-expanded-empty-state-requirements.md` was last saved 2026-10-22 13:17 IST (08:47 BST). David's AC edit at 16:22 BST is newer and asks for the 300-mile message only, with no wider search, no loading line, and no "outside your search radius" line.
- Per the newer-edit-wins rule this is Bucket A. If Product did agree the 600-mile journey verbally, ask David to add it as a scenario. Until then, do not build the second Randem call.
- The previous copy block in this file described the wider search and does not appear as a Jira comment (comment count unchanged at 6). If it went to Slack, follow up there with the scenario 5 decision.

### Why Bucket A Items Were Filtered Out (Not Asked Above)

- **Salesforce shop API**: Scenario 1 says Randem Retail (22 Oct edit), and David renamed the story to Randem Retail at 09:22 UTC on 27 Oct 2026. Asitha Navaratne said the same at 13 Oct 2026 06:16 and 21 Oct 2026 10:17. `SalesforceAPI` exposes only `getArticle` (`brompton-vsf` `integrations/src/salesforce/index.ts:6-9` on `dev` @ `0a068e28`). The epic decision line still says the Salesforce data and API and was not edited on 27 Oct.
- **Participating rule**: Reuse `checkTestRidesAvailableAtStore` (`helpers/index.ts:116-119`): `Test_Ride__c` and `Show_Email_on_COM__c` both `'true'`, case-insensitive. This matches Asitha's 13 Oct Technical Analysis text.
- **Blank email**: Scenario 3 is struck. No email check and no `Logger.error` exclusion log. Story note keeps a populated email as a Salesforce data dependency. BS-3805 handles a send to a shop with no address.
- **Message copy**: The scenario 5 sentence becomes the UK English default for the BS-3812 config line (BS-3812 currently defaults `notAvailableMessage` to "Test rides are not available in this market."). Each market overrides in Bloomreach. No Find a Store link is required by scenario 5.
- **Store type**: Customer label from `Level__c` via `getStoreAccreditationLevel`. Numeric `storeType` stays on the record.
- **Dealer-locator flag and unknown accreditation**: Those gates belong to `getFilteredStores` for Find a Store. The form list does not use them.
- **Cache**: Asitha, 13 Oct 2026 06:16, confirmed the existing `ssrRef` page-session memory and ruled out a new time-to-live cache.
- **Bloomreach send**: David removed "Email sent from Bloomreach?" from the story notes at 14:11 on 9 Oct 2026. The send is BS-3805.

### AC4 — Answered 21 Oct 2026, written as scenario 5 on 22 Oct 2026

- **David Tidy**, comment on BS-3799 at 2026-10-21 09:48: keep entry points visible; when no participating shops match the search, show a message and invite the customer to try again with different parameters.
- **Engineering mapping**: BS-3803 shows the scenario 5 message when `getParticipatingTestRideStores` returns `[]` after a successful nearby search. Since 3 Nov 2026, BS-3808, BS-3810, and BS-3811 show their entry points in every market. This story does not change `getFilteredStores`, `checkTestRidesAvailableAtStore`, `helpers.spec.ts:236-267`, or `StoreFinderDetails.spec.ts`, and the form page does not call `useStoreFinder.search`.
