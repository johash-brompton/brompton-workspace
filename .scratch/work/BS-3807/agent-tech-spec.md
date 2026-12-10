# `BS-3807` — 9-Point AI-Agent Technical Spec (`agent-tech-spec.md`)

> **Audience**: AI agents (`/implement-ticket`, `/senior-review`) and developers who need exact file paths, line ranges, interfaces, and Red-Green verifier steps.
> **Not for Jira paste**: Human-facing Three-Amigos copy lives in `jira-tech-analysis.md` (Tier S).
> **Model Fit**: Tier Standard | Operating Mode: Scout (Read-Only Product Code)
> **Verified against**: `brompton-vsf` branch `dev` @ `0a068e28`. The files cited below have no diff against that commit on the local checkout `feature/BS-1461-find-a-store-translations` @ `b2a1d1b6`. The Jira edit of 9 Dec 2026 shrank the story, and this rewrite follows it. The unattended sync did not re-read the code, because every cited line was read for the earlier version and the sync added no new code claim.

---

## 1. Executive Summary
- **Ticket**: `BS-3807` — Request sent: confirmation panel
- **Target Repository**: `brompton-vsf`
- **Verified Against**: branch `dev` @ commit `0a068e28`
- **Dev Total SPs**: `1.0` · **Complexity Tier**: `S`
- **Specification Basis**: Final Agreed Requirements for the acceptance criteria. Three developer decisions are pending in `grill-log.md` (P2 to P4): the config field, the modal component, and the prototype differences.
- **One-sentence outcome**: After the shop email succeeds, a confirmation modal slides up on the test ride page with text from the VSF config, and its top-right X closes it and brings the customer back to the top of that page.

David Tidy rewrote the acceptance criteria at 05:17 UTC on 9 Dec 2026 and said in his comment of 8 Dec 2026 (11:28 UTC, "as discussed in Standup") that the design is the attached image, that the modal has no link to the store name, that its copy comes from the VSF config, and that desktop and mobile share one design and one behaviour. The criteria no longer ask for the shop name, the address, the models, the availability sentence, the What to expect list, or the Call, Email, and Directions buttons. They no longer ask the customer to return to the page they came from, and the sheet no longer has an 80% height cap. The later-visit scenario stays out (struck 22 Oct 2026, comment 470168).

`brompton-cornerstone` and `brompton-integrations` stay untouched. BS-3805 owns the shop send, BS-3806 the acknowledgement, BS-3812 the `testRideFormConfig` field list and its contract row C6, BS-3801 the page shell and the loader wiring, and BS-3813 the analytics event.

---

## 2. System Invariants & Cross-System Contracts

1. **The confirmation flag is in-memory UI state, not server state.** `useUiState` keeps a module-level `reactive` object. A full page load builds that object again, so the modal starts closed. It is not an `ssrRef` and must not become one.
   - Evidence: `brompton-vsf` @ `0a068e28` — `composables/useUiState/index.ts:4-21` and `:97-99`.
2. **The store-page panel keeps today's close path.** A successful send in that panel still clears the fields and hides the panel. This story does not open the modal from that panel and does not reuse `isBookTestRideFormOpen`, because leaving the shop details panel calls `hideBookTestRideForm` (`StoreFinderDetails.vue:152-155`) and would dismiss a shared flag. BS-3801 keeps that screen on the existing UI.
   - Evidence: `components/brompton/molecules/StoreFinderBTRF/StoreFinderBTRF.vue:171-184` and `:231-255`.
3. **The modal opens only after the shop email succeeds.** BS-3805 makes the shop send return `is_valid: true` or `false`. On `0a068e28` the error ref stays empty when the method returns `is_valid: false` (`StoreFinderBTRF.vue:212-231`), so the modal must not key on that ref.
4. **A Storefront UI bottom modal hides its top-right cross below 1024px.** `SfBottomModal` shows the cross only from the desktop mixin and shows a bottom Cancel button below it. The criteria want the X at the top right on every width, so the modal renders the cross at all widths and leaves the mobile close slot empty. This file was read for the close control. Where the container sits on a wide screen was not read, so the QA smoke plan checks that the modal looks the same at both widths.
   - Evidence: `node_modules/@storefront-ui/shared/styles/components/molecules/SfBottomModal.scss:53-69` in `@storefront-ui/shared@0.13.5` (`yarn.lock:3034`). The mixin `for-desktop` starts at 1024px (`_breakpoints.scss:9-18`).
5. **The copy comes from the VSF config and falls back inline.** Bloomreach CMS holds the per-market `testRideFormConfig` group that BS-3812 delivers and BS-3801 loads. The group can be `undefined` on a market, and the loader stores `null` then, so the modal reads it with optional chaining and shows a code sentence when the field is missing. Which field holds the copy is pending (`grill-log.md` P2). The working name is `confirmationModalContent`, from Asitha Navaratne's Jira Technical Analysis. BS-3812 C6 does not list that field today, and C6 still says this story reads `confirmBodyHeading` and `whatToExpectItems` and builds the heading and body from `$t` keys (manifest `acDeviations` V1). The modal does not use the shop name.
   - Evidence: `composables/useBloomreachVsfConfig/index.ts:40-69`.
6. **Scroll position, not a route change.** The modal opens on the test ride page and stays there. Close hides it and scrolls the window to the top of the page. No `router.push` runs, so the `customer` dataLayer push in `layouts/default.vue:108-118` does not fire again.

---

## 3. Implementation Approach (Ponytail Minimalism Ladder)

| Rung | Finding |
| :--- | :--- |
| 1. History & Sibling Check | The 9 Dec criteria and David's 8 Dec comment replace the 9 Oct criteria. BS-3805 reports `is_valid`. BS-3812 C6 lists the fields this story used to read. BS-3813's spec names `presentTestRideConfirmation` as the call it follows in the `request-sent` handler, so that name stays. |
| 2. Wiki → Graph → Code | `.wiki/domain/book-a-test-ride.md` section 3.7 cites the missing confirmation and `SfBottomModal` on the country picker. Those lines still match `0a068e28`. |
| 3. Existing Composable / Service | Reuse `useUiState` for the flag and `useBloomreachVsfConfig()`'s `testRideFormConfig` for the copy. |
| 4. Platform Native | `window.scrollTo` returns the page to the top. |
| 5. Installed Package | `SfBottomModal` from `@storefront-ui/vue`, already used by the country picker, is the modal. Asitha's Technical Analysis proposes a new reusable `BottomModal` atom on `SfModal` (`grill-log.md` P3). |
| 6. Minimal Extension | One flag and two functions on the existing UI state. |
| 7. New Logic | One small modal component, mounted on the test ride page. One emit on the contact section and one listener on the page. |

**Chosen approach**: The contact section emits `request-sent` only on `is_valid: true`. The page calls `presentTestRideConfirmation()`, which sets the flag. The modal, mounted inside the page, opens. The X calls `hideTestRideConfirmation()` and scrolls to the top. A reload rebuilds the UI state, so the modal is gone. The page hosts the modal, so `layouts/default.vue` and its modals stay unedited.

```mermaid
flowchart LR
    A["Valid send on the test ride page"] --> B["Shop email is_valid"]
    B --> C["presentTestRideConfirmation"]
    C --> D["Modal slides up, copy from VSF config"]
    D --> E["X closes the modal"]
    E --> F["Page scrolls to the top"]
```

---

## 4. Exact Files to Modify & Create

### Modify
| File | Change | Preserve |
| :--- | :--- | :--- |
| `composables/useUiState/index.ts` | Add `isTestRideConfirmationOpen` on the `reactive` object at `:4-21`. Add `presentTestRideConfirmation` and `hideTestRideConfirmation`, and return them beside `:155-157`. | `showBookTestRideForm` and `hideBookTestRideForm` at `:97-99` stay byte-for-byte. Every existing returned function stays. |
| `composables/useUiState/types/index.ts` | Add the two methods and the flag to `UseUiStateInterface`. | Existing members through `:177` stay. |
| `pages/TestRide/TestRide.vue` | BS-3801 creates this file. Mount the modal. Listen for `request-sent` and call `presentTestRideConfirmation()`. | The hero, the three sections, and the rule that this page does not run Find a Store search stay as BS-3801 specified. |
| `components/brompton/molecules/TestRideRequestContact/TestRideRequestContact.vue` | BS-3804 creates this file. Inside the existing `if (emailResponse?.is_valid)` branch, after `sendTestRideEvent`, `emit('request-sent')`. | Validation, terms, phone rules, and the `sendTestRideEvent` arguments stay as BS-3804 specified. If that story used another filename, put the emit on that file. |

### Create
| File | Purpose | Follows |
| :--- | :--- | :--- |
| `components/brompton/organisms/TestRideConfirmation/TestRideConfirmation.vue` | The modal. Reads `useUiState` and `testRideFormConfig`. Renders `SfBottomModal`. | `components/brompton/organisms/CountrySelector/CountrySelector.vue` |

### Key contracts
- `presentTestRideConfirmation()` takes no argument and sets `isTestRideConfirmationOpen` to true. `hideTestRideConfirmation()` sets it false and writes no storage.
- The modal root class is `test-ride-confirmation`. The close control is the SfBottomModal cross at every width, and the mobile close slot is empty.
- The copy is read through the `testRideFormConfig` ref with optional chaining. The working field is `confirmationModalContent` (P2). If the group lands as HTML, the loader has already cleaned it with the `sanitize-html` package defaults (BS-3801 grill D15), and the modal binds it with `v-html`. The code fallback is plain text, "Request sent. The store will be in touch soon.", with no store name.
- Close calls `hideTestRideConfirmation()` and then `window.scrollTo({ top: 0 })` on the client only. The close pushes no analytics event.

Verified Storefront UI close rules. The cross is hidden below 1024px, and Cancel is hidden from 1024px. This modal overrides that for its own root class only.

```scss
&__close {
  --button-display: none;
  position: absolute;
  top: var(--spacer-xs);
  right: var(--spacer-xs);
  @include for-desktop {
    --button-display: flex;
  }
}
&__cancel {
  --button-display: flex;
  --button-background: var(--_c-light-primary);
  --button-color: var(--c-text-muted);
  @include for-desktop {
    --button-display: none;
  }
}
```

Proposed UI-state functions. `state` is the existing `reactive` object.

```typescript
export function presentTestRideConfirmation(): void {
  state.isTestRideConfirmationOpen = true;
}

export function hideTestRideConfirmation(): void {
  state.isTestRideConfirmationOpen = false;
}
```

Proposed emit. Keep the existing `sendTestRideEvent` call and its arguments, and add the emit on the next line, inside this branch.

```typescript
if (emailResponse?.is_valid) {
  await sendTestRideEvent(eventPayload);
  emit('request-sent');
}
```

Proposed modal. The cross stays at every width because the mobile close slot is empty and the class overrides the desktop-only rule.

```html
<SfBottomModal
  class="test-ride-confirmation"
  :is-open="isTestRideConfirmationOpen"
  @click:close="onClose"
>
  <template #close-mobile></template>
  <div v-if="copyHtml" v-html="copyHtml" />
  <p v-else>{{ fallbackCopy }}</p>
</SfBottomModal>
```

```scss
.test-ride-confirmation {
  .sf-bottom-modal__close {
    --button-display: flex;
  }
}
```

---

## 5. Technical Blockers & Story Dependencies
| Item | Status | Impact |
| :--- | :--- | :--- |
| Open product questions | None | The criteria, David's 8 Dec comment, and the 22 Oct strike agree. Developer-owned decisions are in `grill-log.md` P2 to P4. |
| Config field for the copy | Pending developer (P2) | BS-3812 C6 does not list `confirmationModalContent`. Until the developer decides, build against the working name with the inline fallback, and do not edit BS-3812's contract row from this story. |
| BS-3801 `testRideFormConfig` wiring | Depends on | The group is not in the loader on `0a068e28`. BS-3801 adds the interface, store field, `storeToRefs` entry, and `load()` line. The tests set the ref directly. |
| BS-3805 success signal | Depends on | Open the modal only when the shop send returns `is_valid: true` (invariant 3). |
| BS-3801 page and BS-3804 contact section | Depends on | `pages/TestRide/TestRide.vue` and the contact component are not on `0a068e28`. The modal component and the UI-state functions can be unit-tested before those files exist. |
| BS-3813 analytics event | Depends on this story's handler | BS-3813 pushes its event directly after `presentTestRideConfirmation` in the `request-sent` handler, so that name and the handler stay. |
| Later-visit storage | Resolved, out of scope | Do not add `localStorage`, a cookie, a server session, or a request table. |

---

## 6. Blast Radius & 11 Storefronts
- **Shared callers**: `useUiState()` is imported widely. This change adds one flag and two functions and does not change `showBookTestRideForm`, `hideBookTestRideForm`, `showStoreContactForm`, or `toggleCountrySelectorModal`. `layouts/default.vue` is not edited.
- **Locking tests**: `StoreFinderDetails.spec.ts` and `StoreFinderBTRF.spec.ts` are not edited. There is no `useUiState` spec on this commit.
- **11 storefronts**: Belgium, France, Germany, Global, Italy, Japan, Netherlands, Singapore, Spain, United Kingdom, and United States (`types/storefront/index.ts`). The modal behaves the same on every shop. Each shop reads its own settings document, and a shop that omits the group or leaves the field blank shows the English code sentence. A market-specific sentence needs the Bloomreach field filled, so the French shop shows English until an editor fills it.
- **Stacking**: The sticky header uses `z-index: 3` (`Header.scss:2-7`) and the country picker uses `z-index: 2`. The modal sets `z-index: 4` on its own root class so the X stays above the header.
- **Env mapping trap**: No new `process.env` read and no new `nuxt.config.js` `env` entry.

---

## 7. CMS / Env / Config Dependencies
| Dependency | Owner action | Fallback if missing |
| :--- | :--- | :--- |
| Confirmation copy field in `testRideFormConfig` (working name `confirmationModalContent`) | The developer decides the field (P2). BS-3812 would add it to its field catalogue and BS-3801 would load it. Editors then fill it per shop. | The modal shows the English code sentence, with no log line. |
| Bloomreach Engage | No change. BS-3805 and BS-3806 own the sends. | The modal does not open when the shop send returns `is_valid: false`. |

---

## 8. Security / PII / GDPR
- **PII touched?** None. The modal holds no customer name, email, phone, or shop detail, and writes nothing to storage.
- **XSS**: If the copy field is HTML, `v-html` is safe only because the loader sanitizes it (BS-3801 D15). Never bind an unsanitized value. The code fallback is plain text.
- **GTM / analytics**: No new event. BS-3813 owns the submission event, and close pushes none.
- **Cookies / consent**: No new cookie and no new consent call.
- **Secrets**: None.

---

## 9. Verifier Loop, Locking Tests & QA Smoke Plan

### Red-Green Verifier Loop (`/implement-ticket`)
1. **Baseline Green**: From `brompton-vsf`, run `yarn test components/brompton/molecules/StoreFinderDetails/StoreFinderDetails.spec.ts components/brompton/molecules/StoreFinderBTRF/StoreFinderBTRF.spec.ts`. Both must pass before the new specs exist.
2. **Red**: Add the specs below. Run ReadLints on each, then `yarn test` on that file. Each new assertion must fail before its implementation line exists.
3. **Green**: Add the UI-state functions, the modal, and, once the page and contact component exist, the listener and the emit.
4. **Regression**: Re-run the two baseline specs.

Module-level `reactive` state survives between tests in one file, so each test calls `hideTestRideConfirmation()` first.

### Unit test cases to add or update

| Spec file | Scenario and exact input | Oracle | Target mutant killed |
| :--- | :--- | :--- | :--- |
| `tests/unit/composables/useUiState/confirmation.spec.ts` | Call `presentTestRideConfirmation()` | `isTestRideConfirmationOpen` is true | The function not setting the flag. |
| `tests/unit/composables/useUiState/confirmation.spec.ts` | Present, then `hideTestRideConfirmation()` | `isTestRideConfirmationOpen` is false | Close leaving the flag set. |
| `components/brompton/organisms/TestRideConfirmation/TestRideConfirmation.spec.ts` | Open the flag. Set `testRideFormConfig` to `null`. | The fallback sentence is visible and contains no store name. | Reading a missing group without optional chaining, which throws. |
| `components/brompton/organisms/TestRideConfirmation/TestRideConfirmation.spec.ts` | Open the flag. Set the config field to `<p>Thanks, we will be in touch.</p>` | The rendered text is `Thanks, we will be in touch.` | Ignoring the config and always showing the code sentence. |
| `components/brompton/organisms/TestRideConfirmation/TestRideConfirmation.spec.ts` | Mount while the flag is open | The text `Cancel` is absent and `.sf-bottom-modal__close` exists. | Restoring the bottom Cancel slot. |
| `components/brompton/organisms/TestRideConfirmation/TestRideConfirmation.spec.ts` | Click `.sf-bottom-modal__close` with `window.scrollTo` mocked | The flag is false and `scrollTo` was called with `{ top: 0 }`. | Close not hiding the modal, or not scrolling to the top. |
| `pages/TestRide/TestRide.spec.ts` | Emit `request-sent` from the contact stub | The confirmation flag is true and `router.push` is not called. | Navigating away from the test ride page. |
| `components/brompton/molecules/TestRideRequestContact/TestRideRequestContact.spec.ts` | Resolve the shop-email method with `{ is_valid: true }` | The component emits `request-sent`. | Emitting outside the `is_valid` branch. |
| `components/brompton/molecules/TestRideRequestContact/TestRideRequestContact.spec.ts` | Resolve the shop-email method with `{ is_valid: false }` | The component does not emit `request-sent`. | Opening the modal after a failed shop send. |
| `components/brompton/molecules/StoreFinderDetails/StoreFinderDetails.spec.ts` | The existing suite | The suite stays green. | An edit to the store card. This file is not modified. |
| `components/brompton/molecules/StoreFinderBTRF/StoreFinderBTRF.spec.ts` | The existing suite | The suite stays green. | An edit to `closeHandler` or `submitHandler`. This file is not modified. |

### QA smoke (human)
- [ ] Send a valid request and confirm a modal slides up on the test ride page with the configured text and an X at the top right.
- [ ] Scroll down the page, close the modal with the X, and confirm the page is back at the top.
- [ ] Repeat at 1022 pixels and at 1280 pixels and confirm the modal looks and behaves the same, with the X at the top right both times.
- [ ] Refresh with the modal open and confirm it is gone.
- [ ] Fail the shop email and confirm the form remains with the typed details and no modal opens.
- [ ] Edit the copy in the VSF config for one shop and confirm the modal shows the new text. On a shop with a blank field, confirm the English sentence.
- [ ] On a store page, finish Book a Test Ride. The panel closes on that store page and this modal does not appear.

### Postman (if API/payload changes)
- No request body changes. Do not update a Postman collection. Do not send a live shop email while checking the modal.

---

## How to Defend This in Refinement
- **Why this approach**: The criteria now ask only for a modal with configurable text and an X that returns the customer to the top of the test ride page. One flag, one small component, and a scroll cover that.
- **Alternatives rejected**: A saved request was struck on 22 Oct 2026. Sending the customer back to the page they came from, from the 9 Oct criteria, left with the 9 Dec edit. A new `BottomModal` atom is Asitha's suggestion and waits on the developer (P3).
- **Invariants protected**: The modal opens only after a valid shop send. It holds no customer or shop data. A missing config shows an inline sentence. The store-page panel is not edited.
