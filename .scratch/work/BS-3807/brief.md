# `BS-3807` — Request sent: confirmation panel (Colleague Refinement Brief)

> **🎯 Model Fit**: `Tier Standard` | **Operating Mode**: `Scout (Read-Only Product Code & Jira)`
> **Status**: `READY_FOR_TECH_SPEC` (`3` GREEN / `0` RED Requirements, close-and-carry-on withdrawn 22 Oct 2026)
> **Jira**: [`BS-3807`](https://brompton.atlassian.net/browse/BS-3807) | **Parent Epic**: [`BS-3798`](https://brompton.atlassian.net/browse/BS-3798)
> **Verified Codebase**: `brompton-vsf` branch `dev` @ `0a068e28` (`2026-10-14`)

---

## 1. Plain-English Colleague Walkthrough (Zero Manual File-Hunting)

### 1.1 What the Ticket Asks For (Customer & Business Goal)

A customer who has just sent a test ride request should see a confirmation, with a way to reach the shop, so they know the request has gone and what happens next. This story owns that on-screen sheet. The email to the shop is [`BS-3805`](https://brompton.atlassian.net/browse/BS-3805). The acknowledgement email to the customer is [`BS-3806`](https://brompton.atlassian.net/browse/BS-3806). Two sentences on the sheet, the What to expect heading and list, come from the storefront config group that [`BS-3812`](https://brompton.atlassian.net/browse/BS-3812) delivered. The rest are code text. Bloomreach CMS is the content system that holds that config. Alokai, also called Vue Storefront, is the website framework.

David Tidy saved the acceptance criteria at 11:43 UK time on 9 Oct 2026, and at 16:57 the same day he added two lines: on a desktop the Call store button becomes Email store, and the customer's email app opens. At 16:28 UK time on 22 Oct 2026 he struck through the whole Close and carry on scenario. One minute later, in comment 470168, he told Asitha Navaratne that the team will not store which customers have requested a test ride, so that criterion leaves this story for a later iteration. The confirmation, the availability sentence, and the Call, Email, and Directions actions stay as they were.

After a valid Send Request, and once the request has been sent, the customer returns to the page they came from. A confirmation panel is open. It covers up to 80% of the screen, the body scrolls, and the close button stays pinned at the top right. The panel shows "Request sent!", that this shop will contact them shortly, the shop name and address, the model or models they chose, and the What to expect list. When they selected specific models, it also says "Availability may vary. Please call to confirm for specific models." On a phone, Call store is the primary button and dials the shop. Directions opens Google Maps with the shop's address. On a desktop, Call store is replaced by Email store. The 22 Oct strike removes the later-visit lines from that screen. The criteria stop at the sheet, the availability sentence, and the actions.

The parent feature's Feature Descriptions were saved again at 09:19 UTC on 27 Oct 2026. That save marks prototype 1.4 DO NOT USE and points at prototype 1.8, `https://bitmassive.github.io/mockups/online-booking-1.8.html#future/testride`. A repository of requests, a remembered "Test ride requested" or "View request" state, the cancel sheet, the reschedule notice, and the period picker stay out of this phase. Assumptions A2, A3, and A7 stay off that list, as they have since 16:34 on 9 Oct 2026. The epic Story Description is the older snapshot. It still lists A2, A3, and A7, and it still names prototype 1.4. Feature Descriptions is the field Product edits, so those three assumptions stay dropped and prototype 1.4 stays marked do not use.

Prototype 1.8 still draws a Sent label and can reopen the confirmation from a request id in the address. The confirmation sheet in that file still shows "Request sent!", the line that the shop will contact the customer, the availability sentence, and Email store on a desktop when the shop has an email.

[`BS-3801`](https://brompton.atlassian.net/browse/BS-3801) makes the new form a page at `/find-a-store/test-ride`, and it says a test-ride action on a shop page or on Find a Store continues with the existing screen. [`BS-3802`](https://brompton.atlassian.net/browse/BS-3802) treats "Any model" as the default, and named lines as a separate choice. [`BS-3806`](https://brompton.atlassian.net/browse/BS-3806) lists the What to expect lines as: the store will contact you, bring photo ID and a card, and some stores require a security hold. That email also prints the shop phone. This sheet's criteria list the shop name and address.

Asitha Navaratne wrote in Technical Analysis at 05:35 on 13 Oct 2026 that the first criterion needs to name which page the panel opens on. At 06:51 he cleared that field back to "TBD". At 06:55 he commented that test rides are not stored anywhere, so a confirmation cannot be kept the way a prototype order modal would be. He offered storing the rides, which would need a compliance check, or keeping a confirmation on the server that disappears on refresh. He added that a confirmation popup immediately after the request is straightforward to build. David Tidy, Kamil Stepien, and Nicolas Duhem are on that comment. David answered on 22 Oct 2026 in comment 470168, described above. The popup Asitha called straightforward is the confirmation sheet this story still builds. On 21 Oct at 10:27, comment 469807, Asitha wrote that David would refine the ticket further. That note names no change to the criteria. On 27 Oct at 09:28 UTC David moved the story onto the sprint Ready for Sprint Planning. The Jira status stays Dev Refinement. The criteria stay as they were after the 22 Oct strike.

### 1.2 How the Website Works Today (Codebase Reality)

Booking today happens in an overlay on the shop page, `StoreFinderBTRF.vue`, after the customer opens a shop from Find a Store. Randem Retail is the dealer directory that search uses. There is no route at `/find-a-store/test-ride`. `nuxt.config.js:238-250` registers `/find-a-store` and `/find-a-store/stores/:id` only, and only when store finder is switched on.

When the overlay's email call does not set an error, the overlay pushes an analytics event that includes a hashed phone, a hashed email, and the raw shop email, then closes itself. It does not navigate, and it does not open a confirmation. The strings "Request sent" and "Test ride requested" do not appear in the repository.

The shop card already dials the shop and already opens Google Maps. The phone link is shown only when the shop record has a phone. Directions use the shop's latitude and longitude, and a unit test locks that link. The shop email is never a `mailto` link. Contact Store opens an in-page form. Storefront UI, the component kit this site uses, supplies `SfBottomModal`. The country picker is the one place that uses it, and the header mounts that picker on the default layout, so the picker is present on every normal page.

The open and closed state of the current overlay lives in `useUiState` on a module-level reactive object. A full page load starts with the overlay closed. A client-side move to another page keeps that object. `ssrRef` is the Nuxt mechanism that copies server-render state into the browser. This flag is not an `ssrRef`.

Desktop layout on the current overlay switches with the `for-desktop` mixin. `nuxt.config.js:284-289` loads the Storefront UI helpers. The locked package is `@storefront-ui/shared@0.13.5` (`yarn.lock:3034`). That package's desktop mixin starts at 1024px. The overlay already changes its layout inside the mixin (`StoreFinderBTRF.scss:18-29`).

```mermaid
flowchart LR
    subgraph today [Shop card today]
        A["Book a Test Ride overlay"] --> B["Email to the shop"]
        B --> C["Overlay closes on the shop page"]
    end
    subgraph next [New form after this story]
        D["Valid form on the test-ride page"] --> E["Shop email succeeds"]
        E --> F["Previous Brompton page, or the form page"]
        F --> G["Confirmation sheet for this tab only"]
    end
```

#### Key Existing Code Snippets

A successful submit closes the overlay. There is no confirmation and no navigation.

```typescript
// brompton-vsf/components/brompton/molecules/StoreFinderBTRF/StoreFinderBTRF.vue:231-255 on dev @ 0a068e28
if (!randemError.value.sendBookTestRideEmail) {
  // ... hashes phone and email, pushes book_a_test_ride_form ...
  closeHandler();
}

// closeHandler at StoreFinderBTRF.vue:171-184 clears the fields and calls hideBookTestRideForm()
```

The shop card already dials and already opens Maps. The address line on that card is street, city, zip code, and country.

```typescript
// brompton-vsf/components/brompton/molecules/StoreFinderDetails/StoreFinderDetails.vue:9-11, :27-36, :132-134
// address: selectedStore.street, city, zipCode, country
// phone, only when selectedStore.phone is set:
`tel:${selectedStore.phone.replaceAll(' ', '')}`
// directions, locked by StoreFinderDetails.spec.ts:103-112:
encodeURI(`https://www.google.com/maps/dir/?api=1&destination=${store.latitude},${store.longitude}`)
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
- **Point 1 (What already exists)**: The shop card already dials the shop and opens Google Maps at the shop's coordinates. A successful booking on that card closes the form and leaves the customer on the shop page.
- **Point 2 (What we are changing surgically)**: After the new form's email to the shop succeeds, one confirmation sheet opens. If this visit came from another Brompton page, the customer returns there and the sheet opens on that page. If they opened the form directly, the sheet opens on the form page. Below the desktop breakpoint the main button calls the shop. From the desktop breakpoint, that same button opens their email app addressed to the shop. Directions stays on both.
- **Point 3 (What is blocked or needs PO confirmation)**: Nothing is waiting on Product. The close button dismisses the sheet and writes nothing. David cut the later-visit scenario on 22 Oct 2026, and a remembered "Test ride requested" state stays out of this phase.

### 2.2 Why This Design Is the Simplest Surgical Path (Ponytail Ladder)
- **What we reuse**: This story reuses the shop card's phone link and directions link, the in-memory flag pattern in `useUiState`, and the two `testRideFormConfig` fields from [`BS-3812`](https://brompton.atlassian.net/browse/BS-3812), wired by [`BS-3801`](https://brompton.atlassian.net/browse/BS-3801). `SfBottomModal`, already used by the country picker, is the sheet.
- **Alternative we rejected & why**: Keeping the sheet after a refresh would need a saved request. Feature Descriptions, saved again at 09:19 UTC on 27 Oct 2026, leave a request repository and a remembered "Test ride requested" state out of this phase. David struck the later-visit scenario at 16:28 UK on 22 Oct 2026 because the team will not store who requested a ride. The sheet lives in the current tab only, and the close button clears it.
- **System invariants protected**: The shop-card overlay still closes on its own. [`BS-3801`](https://brompton.atlassian.net/browse/BS-3801) already requires that screen to keep the existing UI. Button clicks on the new sheet can reuse the existing click event that carries a click name only. [`BS-3813`](https://brompton.atlassian.net/browse/BS-3813) owns any new submission event. That event carries no email and no phone. Salesforce stays out of this path. Each of the 11 markets reads its sentences from that market's Bloomreach config, and a missing sentence falls back to UK English.

### 2.3 Likely Questions in Refinement & Your Ready Answers
1. **Q: *"Which page does the sheet open on?"***
   - **Your Answer**: The acceptance criterion still says the customer returns to the page they came from. David left that sentence in place at 16:57 on 9 Oct 2026. When the previous page is on brompton.com, we go back and open the sheet there. When they opened the form link directly, or arrived from outside the site, the sheet opens on the form page, because a back step would leave brompton.com. Asitha wrote "which page?" into Technical Analysis at 05:35 on 13 Oct 2026 and cleared that field to TBD at 06:51 the same morning.
2. **Q: *"Will a returning customer see that they already requested a ride?"***
   - **Your Answer**: This story no longer tests a later visit. David struck that scenario at 16:28 UK on 22 Oct 2026, and at 16:29 he wrote that the team will not store which customers have requested a test ride. The out-of-scope list, saved again at 09:19 UTC on 27 Oct 2026, still drops remembered requests. The close button dismisses the sheet for this visit.
3. **Q: *"On a laptop the sentence says please call, and the button says Email store. Which one wins?"***
   - **Your Answer**: Both stay. The availability sentence was in the criteria at 11:43, and the 16:57 edit added the desktop email button and left that sentence in place. The sentence is code text, because Bloomreach has no field for it ([`BS-3812`](https://brompton.atlassian.net/browse/BS-3812) C6). The phone number is printed in the acknowledgement email ([`BS-3806`](https://brompton.atlassian.net/browse/BS-3806)). This sheet shows the shop name and address. On a wide screen the main button opens the customer's email app.

---

## 3. Requirements Feasibility & Blast-Radius Matrix

> **Epistemic Separation Rule**:
> - **Requested Behavior (Literal AC)**: Exact story wording.
> - **Current Codebase Reality**: Verified behavior at `0a068e28`.
> - **Working Fallback / Colleague Recommendation**: Provisional engineering approach until Product confirms.

| # | Requested Behavior (Literal AC) | Current Codebase Reality | Technical Feasibility | Blast Radius & Shared Callers | Working Fallback / Recommendation | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **AC1** | **Confirmation after submit.** Given a valid Send Request, when the request is sent, the customer returns to the page they came from with a confirmation panel open (up to 80% of the screen, scrollable, close button pinned top right). It shows "Request sent!", that [store] will contact them shortly, the store name and address, their model(s), and the What to expect list. | `submitHandler` closes the overlay when `sendBookTestRideEmail` has no error (`StoreFinderBTRF.vue:231-255`). `closeHandler` hides the form (`:171-184`). There is no navigation and no confirmation panel. `/find-a-store/test-ride` is not a route (`nuxt.config.js:238-250`). The shop card prints street, city, zip code, and country (`StoreFinderDetails.vue:9-11`). | Feasible after the shop email succeeds. The sheet can live on the module-level UI state, which survives a client-side return and dies on a full load (`useUiState/index.ts:4-21`). | New sheet, mounted from `layouts/default.vue` beside the existing modals (`:8-13`), so it is still on screen after the return. `StoreFinderBTRF.vue` and its spec stay as they are. [`BS-3801`](https://brompton.atlassian.net/browse/BS-3801) keeps the shop-card overlay on its current close path. | Open the sheet only after [`BS-3805`](https://brompton.atlassian.net/browse/BS-3805) reports a successful shop send. `router.push` back to the in-site page recorded when the form opened. If that record is empty, or the previous page is outside brompton.com, open the sheet on the form page. Cap the sheet at 80% of the viewport, scroll the body, and keep the close control fixed at the top right. Address line matches the shop card. What to expect is the `whatToExpectItems` list from [`BS-3812`](https://brompton.atlassian.net/browse/BS-3812) C6, with the three lines from [`BS-3806`](https://brompton.atlassian.net/browse/BS-3806) as the code fallback. | `GREEN` |
| **AC2** | **Model availability message.** Given specific models were selected, when the confirmation shows, it says "Availability may vary. Please call to confirm for specific models." | The overlay sends one bike label, including the string `Not Sure` (`StoreFinderBTRF.vue:158-162` and `:204`). It never renders this sentence. | Feasible as a conditional line. [`BS-3802`](https://brompton.atlassian.net/browse/BS-3802) already separates "Any model" from named lines. | The sheet template only. The open stock-filter question on BS-3802 does not change this sentence. | Show the line when the submitted choice is one or more named models. Hide it when the choice is "Any model". Render the sentence from config on phone and on desktop. | `GREEN` |
| **AC3** | **Actions.** On mobile, Call store is primary and dials the shop. Directions opens Google Maps with the shop's address. On desktop, Call store becomes Email store and the customer's email app opens. | Phone is `tel:` with spaces removed, and only when `phone` is set (`StoreFinderDetails.vue:27-36`). `BrLink` renders that as an external anchor (`BrLink.vue:15-22` and `:43`). Directions are `https://www.google.com/maps/dir/?api=1&destination={latitude},{longitude}` (`StoreFinderDetails.vue:132-134`), locked by `StoreFinderDetails.spec.ts:103-112`. `mapUrl` on the location type is unread (`useRandem/types/index.ts:66`). No `mailto` to the shop exists. Contact Store opens an in-page form (`StoreFinderDetails.vue:74-82`). | Feasible with the same phone and map links. The shop email is already on the record used to send [`BS-3805`](https://brompton.atlassian.net/browse/BS-3805), so the desktop button has an address to open. The desktop switch is the existing `for-desktop` mixin, 1024px in `@storefront-ui/shared@0.13.5`. | New buttons on the sheet. The shop card's phone, directions, and Contact Store button stay. `StoreFinderDetails.spec.ts` stays green. | Call store uses the same `tel:` link, and it is hidden when the phone is empty. Directions reuse the coordinate link. If a record has no coordinates, the same URL uses the street address. Email store is `mailto:` to the shop address only, with no message body, so the customer's details are not copied into their mail app. Below 1024px the primary button is Call store. From 1024px it is Email store. Directions stay on both. | `GREEN` |
| ~~**AC4**~~ | **Withdrawn.** At 16:28 UK on 22 Oct 2026 David Tidy struck the whole "Close and carry on" scenario: after close, further browsing and a later visit show the standard "Test ride a Brompton" CTAs, and no "Test ride requested" state. Comment 470168, 16:29 the same day: the team will not store which customers have requested a test ride, so this criterion was cut and left for a later iteration. | Nothing in the repository stores a requested flag. `isBookTestRideFormOpen` starts false on a fresh load (`useUiState/index.ts:20`). | The confirmation scenario still has a close button. Pressing it clears the in-memory sheet. A later-visit check is not an acceptance criterion of this story. | Callers of `showBookTestRideForm` and `hideBookTestRideForm` stay `StoreFinderDetails.vue:138-154` and `StoreFinderBTRF.vue:183`. | The close button dismisses the sheet and writes nothing. Do not store the rides, and do not keep the sheet on the server. Feature Descriptions, re-saved 09:19 UTC on 27 Oct 2026, still leave a repository and a remembered "Test ride requested" state out of this phase. | `WITHDRAWN` |

---

## 4. 3-Bucket Scenario Triage Summary

### Bucket A — Straightforward & Settled (Silently Resolved — Do Not Ask PO)
- **Sibling contract C6 changed again (BS-3812 grill G1 to G3, 3 Dec 2026)**: the confirmation heading ("Request sent"), the body ("{store_name} will contact you shortly to arrange an appointment.") and the store and bike summary lines are now `$t` keys in this story with the translations sheet v1.9 rows 38 to 41 values, instead of code text. The availability message and the call, email, and directions labels stay code text. The developer decided this in the BS-3812 grill. It differs from the acceptance criteria wording ("Request sent!", "will contact me shortly") and is recorded in manifest `acDeviations` V1. The helper shape is pending in `grill-log.md` P1. No Product question.
- **Sibling contract C6 from BS-3812 (22 Nov 2026)**: [`BS-3812`](https://brompton.atlassian.net/browse/BS-3812) now lists this story as the consumer of `testRideFormConfig.confirmBodyHeading` and `whatToExpectItems`. The heading is plain text with the code fallback `What to expect`. The list is one sanitized HTML string with a code fallback of three lines. On 26 Nov 2026 BS-3801 grill D15 (reviewer request, superseding D10) changed the loader to the `sanitize-html` package defaults with no explicit tag list: `ul`, `li` and links stay, `<script>` is stripped, and `<p>`, headings, `div`, `span` and tables now also arrive. No acceptance criterion changed. Flag for the developer: the sheet binds this string with `v-html`, so an editor can now put a paragraph or heading in it; whether the sheet should style or limit that is not decided here. This story does not call a `useTestRideCopy` reader. The sheet waits on [`BS-3801`](https://brompton.atlassian.net/browse/BS-3801) for the loader wiring. No acceptance criterion changed, so no question goes to Product.
- **Where the sheet opens**: The 16:57 acceptance criterion still says the customer returns to the page they came from. [`BS-3801`](https://brompton.atlassian.net/browse/BS-3801) makes the form its own page, so the return is a client-side trip to the previous Brompton page. A direct visit, or a visit from outside the site, has no Brompton page to return to, so the sheet opens on the form page. Asitha's "which page?" note was cleared to TBD at 06:51 on 13 Oct 2026.
- **Close and carry on is withdrawn**: David Tidy struck that whole scenario at 16:28 UK on 22 Oct 2026. At 16:29, comment 470168, he told Asitha Navaratne the team will not store which customers have requested a test ride, so the criterion leaves this story for a later iteration. Asitha's 06:55 comment, which offered storing the rides or keeping a server confirmation that dies on refresh, is answered by that comment. The confirmation scenario still has the close button. Pressing it clears the in-memory sheet and writes nothing. A later visit is not an acceptance criterion here.
- **Prototype 1.8 keeps a remembered return**: The prototype linked on 27 Oct still shows a Sent label and can reopen the confirmation from a request id in the address. Feature Descriptions on that same save leave that return out of this phase. The sheet copy in the file matches the three scenarios that are still in the story.
- **Weblayer comment of 4 Nov changes no criterion**: On 4 Nov 2026 at 08:39 UTC David Tidy replied to Asitha Navaratne, comment 471981, that this "has been tested and confirmed as possible using a weblayer and Bloomreach CRM, so won't be needed". The reply hangs under the 21 Oct note that David would refine the ticket, and it names no change to a scenario. It agrees with the 22 Oct strike: a remembered request is not built in this story. The acceptance criteria are unchanged, and the Epic Feature Descriptions edit that day only changed colour labels after the 27 Oct save. The sheet stays an in-memory confirmation.
- **The sprint move is a board change**: The 27 Oct move onto Ready for Sprint Planning changes the board. The criteria stay as David left them on 22 Oct.
- **Desktop Email store is in scope**: David added those two lines at 16:57 on 9 Oct 2026. Prototype 1.8 sets the same desktop switch when the shop has an email. The older call-only button on prototype 1.4 does not override that edit.
- **The shop-card overlay stays**: [`BS-3801`](https://brompton.atlassian.net/browse/BS-3801) says a test-ride action on a shop page or Find a Store continues with the existing UI. `closeHandler` in `StoreFinderBTRF.vue:171-184` and `:255` still only hides that overlay.
- **"Please call" together with Email store**: The availability sentence is from 11:43. The 16:57 edit added Email store and left the sentence in place. The sheet still lists name and address. The phone number is printed by [`BS-3806`](https://brompton.atlassian.net/browse/BS-3806), in the acknowledgement email. Call store is hidden when the shop has no phone, matching `StoreFinderDetails.vue:27-36`.
- **Directions mean this shop**: The live link opens Google Maps at the shop's coordinates (`StoreFinderDetails.vue:132-134`, locked by `StoreFinderDetails.spec.ts:103-112`). A record with no coordinates uses the street address in that same URL.
- **Copy, models, analytics, and the failed send**: "Specific models" means the customer did not leave the choice as "Any model" ([`BS-3802`](https://brompton.atlassian.net/browse/BS-3802)). Only the What to expect heading and list are [`BS-3812`](https://brompton.atlassian.net/browse/BS-3812) config (C6), each with a code fallback. The heading, body, availability line, and button labels are code text. [`BS-3813`](https://brompton.atlassian.net/browse/BS-3813) owns analytics. The new sheet does not push hashed email or phone. The old `book_a_test_ride_form` event stays on the overlay. A failed shop send does not open this sheet ([`BS-3805`](https://brompton.atlassian.net/browse/BS-3805)).

### Bucket B — Technical Feasibility Mismatches (Escalated in `po-questions.md`)
- None. The sheet needs no new store API, no saved request, and no write-back. Name, address, phone, email, and coordinates are already on the shop record used to send the shop email. The three remaining scenarios use that record. Prototype 1.8 is a screen reference for the sheet.

### Bucket C — True Business / Customer Contradictions (Escalated in `po-questions.md`)
- None. The previous-page sheet and the form-page sheet are one journey plus the direct-visit case. The call sentence and the desktop email button are both in the latest criteria, and they ship together. The strike, comment 470168, and the 27 Oct out-of-scope list agree that this story shows the sheet and leaves a remembered request for a later iteration.
