# `BS-3807` — Request sent: confirmation panel (Colleague Refinement Brief)

> **🎯 Model Fit**: `Tier Standard` | **Operating Mode**: `Scout (Read-Only Product Code & Jira)`
> **Status**: `BLOCKED_ON_PO` (`3` GREEN / `0` RED Requirements; developer decisions pending in `grill-log.md` P2 to P5)
> **Jira**: [`BS-3807`](https://brompton.atlassian.net/browse/BS-3807) | **Parent Epic**: [`BS-3798`](https://brompton.atlassian.net/browse/BS-3798)
> **Verified Codebase**: `brompton-vsf` branch `dev` @ `0a068e28` (`2026-10-14`)
> **Design Source**: The image `Test Ride confirmation modal.jpg` attached by David Tidy on 8 Dec 2026, not opened by the sync run (P4). Epic prototype v1.8 shows a richer sheet and is indicative only.

---

## 1. Plain-English Colleague Walkthrough (Zero Manual File-Hunting)

### 1.1 What the Ticket Asks For (Customer & Business Goal)

A customer who has just sent a test ride request should see a confirmation, so they know the request has gone. David Tidy rewrote the acceptance criteria at 05:17 UTC on 9 Dec 2026, after his comment of 8 Dec 2026 (11:28 UTC): "AC and design added to ticket. I've kept it super simple with no linking to the store name, just content controlled via the VSF config and the expected behaviour when opening and clicking the X to close. Same design and function for both Desktop and Mobile." Kamil Stepien's comment a little earlier that day, "Asi to add TR", asks Asitha Navaratne for the Technical Analysis.

The first scenario says that after the customer taps Send Request with a valid form, a confirmation modal slides up from the bottom of the page and confirms that the store will be in touch soon. An "X" at the top right closes the modal and returns the user to the top of the test ride page. The second scenario says an editor can change the copy through the VSF config file. VSF means Vue Storefront, also called Alokai, the website framework. Its config is held in Bloomreach CMS, the content system, one document per regional shop.

That replaces the 9 Oct 2026 criteria. They asked for a sheet that shows the shop name and address, the chosen models, an availability sentence, a What to expect list, and Call store, Email store, and Directions buttons. They also asked for a return to the page the customer came from and an 80% height cap. None of that is in the new criteria, so the spec drops it. The earlier strike of the later-visit scenario (22 Oct 2026, comment 470168, no stored request) still stands. The shop email is [`BS-3805`](https://brompton.atlassian.net/browse/BS-3805), the acknowledgement email is [`BS-3806`](https://brompton.atlassian.net/browse/BS-3806), the page is [`BS-3801`](https://brompton.atlassian.net/browse/BS-3801), and the analytics event is [`BS-3813`](https://brompton.atlassian.net/browse/BS-3813).

The Jira Technical Analysis field now holds Asitha's note: a new reusable `BottomModal` atom on `SfModal`, with the content coming from a new Bloomreach RTE field `confirmationModalContent`. That is a proposal from the Jira field, not a criterion. Two of its points differ from the plan this brief had, so they sit in `grill-log.md` as P2 (the field) and P3 (the component), each with a recommended answer.

### 1.2 How the Website Works Today (Codebase Reality)

Booking today happens in an overlay on the shop page, `StoreFinderBTRF.vue`, after the customer opens a shop from Find a Store. Randem Retail is the dealer directory that search uses. There is no route at `/find-a-store/test-ride` yet, because `nuxt.config.js:238-250` registers `/find-a-store` and `/find-a-store/stores/:id` only. When the overlay's email call does not set an error, the overlay pushes an analytics event and closes itself. It does not open a confirmation. The strings "Request sent" and "Test ride requested" do not appear in the repository.

Storefront UI, the component kit this site uses, supplies `SfBottomModal`, and the Country selector is the one place that uses it. Its stylesheet hides the top-right cross below 1024px and shows a Cancel button there instead, so the new modal has to show the cross at every width. Where the container sits on a wide screen was not read.

The open state of the current overlay lives in `useUiState` on a module-level reactive object. A full page load starts it closed, and a client-side move to another page keeps it. This flag is not an `ssrRef`, the Nuxt mechanism that copies server-render state into the browser.

```mermaid
flowchart LR
    A["Valid send on the test ride page"] --> B["Shop email succeeds"]
    B --> C["Modal slides up, text from VSF config"]
    C --> D["X closes it"]
    D --> E["Page scrolls to the top"]
```

#### Key Existing Code Snippets

A successful submit closes the overlay. There is no confirmation and no navigation.

```typescript
// brompton-vsf/components/brompton/molecules/StoreFinderBTRF/StoreFinderBTRF.vue:231-255 on dev @ 0a068e28
if (!randemError.value.sendBookTestRideEmail) {
  // ... hashes phone and email, pushes book_a_test_ride_form ...
  closeHandler();
}
```

The flag that survives a client-side page change and dies on a full load:

```typescript
// brompton-vsf/composables/useUiState/index.ts:4-21 and :97-99
const state = reactive({
  // ...
  isBookTestRideFormOpen: false,
});
const showBookTestRideForm = () => state.isBookTestRideFormOpen = true;
const hideBookTestRideForm = () => state.isBookTestRideFormOpen = false;
```

---

## 2. How to Defend This in Refinement (Your 3-Minute Mental Model)

### 2.1 Your 30-Second Pitch to the Team
- **Point 1 (What already exists)**: The Country selector already uses `SfBottomModal`, and `useUiState` already holds in-memory open flags.
- **Point 2 (What we are changing surgically)**: After the shop email succeeds, one small modal opens on the test ride page with text from the VSF config. Its X closes it and scrolls the page to the top. The earlier plan for the shop name, address, models, and three buttons is dropped, because the 9 Dec criteria no longer ask for them.
- **Point 3 (What is blocked or needs a decision)**: Nothing waits on Product. The developer owns three choices, each with a recommendation: the config field (P2), the modal component (P3), and the design image against the criteria (P4).

### 2.2 Why This Design Is the Simplest Surgical Path (Ponytail Ladder)
- **What we reuse**: `SfBottomModal`, the `useUiState` flag pattern, and the `testRideFormConfig` group from [`BS-3812`](https://brompton.atlassian.net/browse/BS-3812), wired by [`BS-3801`](https://brompton.atlassian.net/browse/BS-3801).
- **Alternative we rejected & why**: Keeping the sheet after a refresh would need a saved request, which David cut on 22 Oct 2026. A new `BottomModal` atom is Asitha's suggestion and waits on the developer (P3).
- **System invariants protected**: The shop-card overlay still closes on its own. The modal opens only after a valid shop send. It holds no customer or shop data and pushes no analytics event, because [`BS-3813`](https://brompton.atlassian.net/browse/BS-3813) owns that.

### 2.3 Likely Questions in Refinement & Your Ready Answers
1. **Q: *"Where does the customer land when they close it?"***
   - **Your Answer**: On the same test ride page, scrolled to the top. The 9 Dec criteria replaced "returns to the page they came from".
2. **Q: *"Why does the modal no longer show the store or the buttons?"***
   - **Your Answer**: David's comment says he kept it simple with no link to the store name, and the criteria list only the confirmation, the X, and the config copy. If the attached image shows more, that is P4, and the criteria win by default.
3. **Q: *"Who edits the text?"***
   - **Your Answer**: An editor, per shop, in the VSF config in Bloomreach CMS. Which field holds it is P2. Until it is filled, the modal shows an English sentence.

---

## 3. Requirements Feasibility & Blast-Radius Matrix

> **Epistemic Separation Rule**:
> - **Requested Behavior (Literal AC)**: Exact story wording.
> - **Current Codebase Reality**: Verified behavior at `0a068e28`.
> - **Working Fallback / Colleague Recommendation**: Provisional engineering approach until Product confirms.

| # | Requested Behavior (Literal AC) | Current Codebase Reality | Technical Feasibility | Blast Radius & Shared Callers | Working Fallback / Recommendation | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **AC1** | **Confirmation after submit.** Given I tap Send Request with a valid form, when the request is sent, I see a confirmation modal slide up from the bottom of the page confirming that the store will be in touch soon, and an "X" in the top right closes the modal and returns the user to the top of the test ride page. | `submitHandler` closes the overlay when `sendBookTestRideEmail` has no error (`StoreFinderBTRF.vue:231-255`). There is no confirmation and no `/find-a-store/test-ride` route (`nuxt.config.js:238-250`). `SfBottomModal` hides its cross below 1024px (`SfBottomModal.scss:53-69`). | Feasible after the shop email succeeds. The flag can live on the module-level UI state (`useUiState/index.ts:4-21`). | New modal component mounted on the test ride page. `StoreFinderBTRF.vue` and its spec stay as they are. | Open the modal only after [`BS-3805`](https://brompton.atlassian.net/browse/BS-3805) reports `is_valid: true`. Show the cross at every width. Close hides the modal and scrolls to the top. | `GREEN` |
| **AC2** | **Editable copy.** Given I have a confirmation modal on the test ride page, when I want to edit the copy, I can do this via the VSF config file. | `useBloomreachVsfConfig` loads per-shop groups (`useBloomreachVsfConfig/index.ts:40-69`). `testRideFormConfig` is not in the loader on `0a068e28`. BS-3812 C6 lists two other fields for this story. | Feasible once BS-3801 wires the group and the field exists. | One field in a per-shop group. 11 markets read their own document, and a blank field falls back to English. | Read the working field `confirmationModalContent` with optional chaining and an inline English fallback. The field choice is the developer's (P2). | `GREEN` |
| **AC3 (from comment)** | David Tidy, 8 Dec 2026: no linking to the store name, same design and function on desktop and mobile. | The old plan used the shop name and a 1024px swap. | Feasible: one modal, no shop data, no breakpoint logic. | The modal needs no shop record. | The modal holds no shop or customer data. Check it at 1022px and 1280px. | `GREEN` |
| ~~**AC4**~~ | **Withdrawn.** David struck "Close and carry on" on 22 Oct 2026 (comment 470168): the team will not store which customers requested a test ride. | Nothing stores a requested flag. | Not built. | None. | Close writes nothing. | `WITHDRAWN` |

---

## 4. 3-Bucket Scenario Triage Summary

### Bucket A — Straightforward & Settled (Silently Resolved — Do Not Ask PO)
- **9 Dec 2026 criteria rewrite**: David Tidy rewrote the criteria at 05:17 UTC on 9 Dec 2026, and his comment of 8 Dec 2026 (11:28 UTC) says the design is attached, the copy is VSF config, and desktop and mobile match. The brief, the specs, and the plan follow the new criteria. The shop name and address, models, availability sentence, What to expect list, Call, Email, and Directions buttons, the previous-page return, and the 80% height cap leave the build. The earlier decision that the sheet lives in this tab only stays.
- **Dev Total SPs**: Jira shows 1 Dev SP and 0.5 QA SP. The estimate drops from 3.0 (M) to 1.0 (S), because the build is a flag, one modal, and a config read.
- **Sibling contract C6 from BS-3812**: C6 still lists this story as the consumer of `confirmBodyHeading` and `whatToExpectItems` and says the heading and body are `$t` keys here (manifest `acDeviations` V1). The new criteria do not use the What to expect list or a store-name body. Whether the copy is a new field or the `$t` keys is the developer's choice (P2), so BS-3812's row is not edited here and the `consumes` entry stays. [`BS-3813`](https://brompton.atlassian.net/browse/BS-3813) follows `presentTestRideConfirmation` in the `request-sent` handler, so that name stays.
- **Kamil Stepien's comment, 8 Dec 2026**: "Asi to add TR" asks for the Technical Analysis. It changes no requirement.
- **Asitha Navaratne's Technical Analysis in Jira**: It proposes a `BottomModal` atom and a `confirmationModalContent` RTE field. It is developer input, recorded as P2 and P3, not as a criterion.
- **Design image**: The attachment was not opened by the unattended run (P4). The developer should open it and note anything beyond the criteria.
- **Close and carry on is withdrawn**: Struck on 22 Oct 2026, with comment 470168 and David's comment of 4 Nov 2026 (471981, "won't be needed"). Close writes nothing.
- **The shop-card overlay stays**: [`BS-3801`](https://brompton.atlassian.net/browse/BS-3801) says a test-ride action on a shop page or Find a Store continues with the existing UI.
- **Failed send and analytics**: A failed shop send does not open the modal ([`BS-3805`](https://brompton.atlassian.net/browse/BS-3805)). [`BS-3813`](https://brompton.atlassian.net/browse/BS-3813) owns analytics, and the modal pushes no event.
- **UAT failure and RTE reply, 15 to 16 Dec 2026**: David Tidy failed UAT (comments 479614 and 479616): the modal works, but its styling and fonts differ from the attached image, it appears as a pop up and does not slide up, and it shows two close buttons. Asitha Navaratne replied (comment 479649) that fonts come from the Bloomreach RTE field. No criterion changed: the Jira changelog shows no acceptance-criteria or notes edit after 8 Dec 2026, so the flagged AC and notes changes carry no new wording. The build defects sit in `grill-log.md` P5 as a pending developer decision with the criteria as the requirement. No Product question is open.
- **Prototype v1.8 not yet read for this story**: The prototype check still shows "not read". The prototype is indicative, so it changes no requirement until the developer decides in the grill.

### Bucket B — Technical Feasibility Mismatches (Escalated in `po-questions.md`)
- None. The modal needs no store API, no saved request, and no write-back.

### Bucket C — True Business / Customer Contradictions (Escalated in `po-questions.md`)
- None. The criteria, David's comment, and the 22 Oct strike agree.
