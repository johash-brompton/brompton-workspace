# BS-3813 — Jira Technical Analysis (15 Oct) vs. our analysis

> Scout, read-only. Jira read on 5 Nov 2026 (status `30. Ready for Dev`, issue updated 4 Nov 17:23 UTC). Our side: `agent-tech-spec.md` (`brompton-vsf` `origin/dev` @ `524ef2c5`).

## 1. What the Jira Technical Analysis says (Jira ticket text)
1. Intro: the existing **StoreFinderBTRF** component can be reused, or a separate form can be created on the new Test Rides page.
2. `components\brompton\molecules\StoreFinderBTRF\StoreFinderBTRF.vue`: currently `dataLayerPush` is called in lines 242-253. "This can be changed to conditionally accommodate any new fields within the new test ride page."
3. `pages\TestRide\TestRide.vue`: `dataLayerPush` "can be added to this page", with the legacy object pasted: `event: 'book_a_test_ride_form'`, `click_name`, `dealer_name`, `hashed_phone_no`, `hashed_em`, `dealer_email`, `bike_type`, `preferred_date`, `preferred_time`, `marketing_optin`.
4. Nothing else. Dev Total SPs is 1.

## 2. What ours says (Codebase Reality + our design)
Four new events built beside `buildCtaClickEvent`. The submission event is `test_ride_request_submitted` with `store_id`, `models`, and `storefront`. It is pushed from `TestRide.vue` right after the Request sent sheet opens. `StoreFinderBTRF.vue` is not edited. Dev Total SPs is 2.0.

## 3. Conflicts

| # | Topic | Jira Technical Analysis | Ours | Which is right, and why |
| :--- | :--- | :--- | :--- | :--- |
| 1 | **Personal data in the submission event** | Pushes hashed email, hashed phone, and the shop email on the new page. | None of these. | **Real conflict with the acceptance criteria.** AC4 (9 Oct 11:45) says the event carries the shop id, the models, and the storefront, and no personal data. A hash is still personal data, and `01-brompton-architecture.mdc` §2.7 bans copying this pattern. The analysis was written after the AC (15 Oct), but it pastes the live overlay object rather than designing for AC4. Ours follows the AC. Bucket A in the brief. |
| 2 | **Event name** | Reuses `book_a_test_ride_form`. | New name `test_ride_request_submitted`. | **Real conflict.** The container already triggers on `book_a_test_ride_form` (overlay on the shop page). Pushing it from the new page mixes two flows in one report, and the new page's payload would differ from the overlay's. The AC does not name the event, so a new name is safe. |
| 3 | **Edit `StoreFinderBTRF.vue`?** | Yes, change lines 242-253 "conditionally". | No, leave it byte for byte. | **Real conflict.** BS-3801 keeps the overlay on the shop page, and no spec asserts that push, so any edit there is unprotected. BS-3807's spec also keeps the `StoreFinderBTRF.vue` submit path as-is, because BS-3804 builds a separate contact component. The "reuse BTRF" half of the Jira intro was not what the siblings built. |
| 4 | **When it fires** | The legacy push runs when the email call did not throw, including `is_valid: false` (`StoreFinderBTRF.vue:231-255`). | After the Request sent sheet opens, which happens only on `is_valid: true`. | **Real conflict.** AC4 says "when a request is sent successfully and the confirmation is on screen". The Jira sample would also count failed sends. |
| 5 | **Fields beyond the AC** | `bike_type`, `preferred_date`, `preferred_time`, `marketing_optin`. | Omitted. | **Conflict, settled by the epic.** Feature Descriptions put date and time selection out of this phase. `bike_type` is replaced by `models`. |
| 6 | **Scope** | Covers the submission event only. | Also covers AC1 (CTA click with source, page type, storefront), AC2 (bar impression), and AC3 (minimise and restore). | **Gap in the Jira analysis, not a disagreement.** Three of the four acceptance criteria have no technical note. This is why the 1 SP does not hold. |
| 7 | **Northbeam email capture** | Not mentioned. The legacy push sits next to `fireEmailCaptureEvent` when the marketing box is ticked. | We add no Northbeam capture. | **Not a conflict but worth confirming.** If the new form should still capture a ticked marketing box for Northbeam, that belongs to BS-3804 (the form), not this story. We have not asked anyone. |
| 8 | **Size** | 1 SP. | 2.0 SP. | Follows from #6 and from six call sites in sibling-created files. |

## 4. Does the Jira analysis make the ticket "ready"?
Only for the one event it describes, and that part contradicts the acceptance criteria (rows 1, 2, 4). The "Ready for Dev" status reflects a note that targets a different payload and misses three of the four scenarios. It also predates the confirmation sheet design in BS-3807.

## 5. Suggested handling (our recommendation, not agreed)
- Tell the developer and the author of the Jira analysis, Asitha Navaratne, that rows 1 to 4 are resolved in favour of the acceptance criteria, with the evidence in the brief's Bucket A.
- Ask whether row 7 needs a decision from BS-3804's owner.
- Move the 1 SP to 2.0 in refinement, or split the story so the shop-panel click and builders can ship first.
- **Do not** edit Jira. A comment can be copied from `po-questions.md` if you want one.
