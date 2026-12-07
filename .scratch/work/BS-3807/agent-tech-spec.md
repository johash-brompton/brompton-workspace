# `BS-3807` — 9-Point AI-Agent Technical Spec (`agent-tech-spec.md`)

> **Audience**: AI agents (`/implement-ticket`, `/senior-review`) and developers who need exact file paths, line ranges, interfaces, and Red-Green verifier steps.
> **Not for Jira paste**: Human-facing Three-Amigos copy lives in `jira-tech-analysis.md` (Tier M).
> **Model Fit**: Tier Standard | Operating Mode: Scout (Read-Only Product Code)
> **Verified against**: `brompton-vsf` branch `dev` @ `0a068e28`. The files cited below have no diff against that commit on the local checkout `feature/BS-1461-find-a-store-translations` @ `b2a1d1b6`.

---

## 1. Executive Summary
- **Ticket**: `BS-3807` — Request sent: confirmation panel
- **Target Repository**: `brompton-vsf`
- **Verified Against**: branch `dev` @ commit `0a068e28`
- **Dev Total SPs**: `3.0` · **Complexity Tier**: `M`
- **Specification Basis**: Final Agreed Requirements
- **One-sentence outcome**: After the shop email succeeds, the customer is back on the Brompton page they came from, or stays on the form page when that visit had no earlier Brompton page, and a confirmation sheet is open for this tab only.

`brompton-cornerstone` and `brompton-integrations` stay untouched. This story does not send the shop email and does not send the customer acknowledgement. BS-3805 owns the shop send. BS-3806 owns the acknowledgement. BS-3812 owns the `testRideFormConfig` field list and its contract row C6. BS-3801 wires the group into the loader. BS-3801 owns the request page shell. BS-3802 owns the model string, including the exact label `Any model`.

David Tidy's acceptance criteria, with the desktop Email store lines added at 16:57 UK on 9 October 2026, are the build. He struck the whole later-visit scenario at 16:28 UK on 22 October 2026. Comment 470168, one minute later, says the team will not store which customers have requested a test ride. Feature Descriptions, saved again at 09:19 UTC on 27 October 2026, still leave a request repository and a remembered "Test ride requested" state out of this phase.

---

## 2. System Invariants & Cross-System Contracts

1. **The shop record is Randem Retail, and Salesforce is not a store list.** The sheet reads the shop name, street, city, zip code, country, phone, email, and coordinates from the shop the form already loaded. It does not call Salesforce, and it does not call Randem Retail again.
   - Evidence: `brompton-vsf` @ `0a068e28` — `composables/useRandem/types/index.ts:46-68`. `mapUrl` at line 66 is unread. Do not read it.
2. **The confirmation flag is in-memory UI state, not server state.** `useUiState` keeps a module-level `reactive` object. A full page load builds that object again, so the sheet starts closed. It is not an `ssrRef`, and it must not become one. Writing the return path during server render would put one visitor's previous page on the shared server object, so the page records that path only when `process.client` is true.
   - Evidence: `composables/useUiState/index.ts:4-21` and `:97-99`.
3. **The store-page panel keeps today's close path.** A successful send in that panel still clears the fields and hides the panel. This story does not open the confirmation sheet from that panel, and it does not reuse `isBookTestRideFormOpen`. Leaving the shop details panel calls `hideBookTestRideForm`, so a shared flag would dismiss the sheet when that panel unmounts. BS-3801 already keeps that screen on the existing UI.
   - Evidence: `components/brompton/molecules/StoreFinderBTRF/StoreFinderBTRF.vue:171-184` and `:231-255`. `components/brompton/molecules/StoreFinderDetails/StoreFinderDetails.vue:152-155`.
4. **Call store matches the store card's phone link.** The card renders the phone link only when `phone` is set, and the href is `tel:` with spaces removed. `BrLink` treats a href that does not start with `/` or `#` as an external anchor.
   - Evidence: `components/brompton/molecules/StoreFinderDetails/StoreFinderDetails.vue:27-36`. `components/brompton/atoms/BrLink/BrLink.vue:43`.
5. **Directions match the store card when coordinates exist.** The href is the Google Maps directions URL with `destination` set to `latitude,longitude`, passed through `encodeURI`.
   - Evidence: `StoreFinderDetails.vue:132-134`, locked by `StoreFinderDetails.spec.ts:103-112`.
6. **A click event carries a click name only.** `buildCtaClickEvent` sets `event` to `cta_click` and `click_name` to the lower-cased name. This sheet must not copy `book_a_test_ride_form`, which sends a hashed phone, a hashed email, and the raw shop email.
   - Evidence: `composables/useGTM/events/index.ts:304-309`. `StoreFinderBTRF.vue:242-253`.
7. **The bottom sheet's own close control is desktop-only until this story overrides it.** Storefront UI's `SfBottomModal` hides the top-right cross below the desktop mixin and shows a bottom Cancel button instead. The acceptance criteria pin the close control at the top right on every width, so this sheet shows the cross at all widths and renders an empty mobile-close slot.
   - Evidence: `node_modules/@storefront-ui/shared/styles/components/molecules/SfBottomModal.scss:53-69` in `@storefront-ui/shared@0.13.5` (`yarn.lock:3034`). The mixin `for-desktop` starts at 1024px (`node_modules/@storefront-ui/shared/styles/helpers/_breakpoints.scss:9-18`). Global classes `smartphone-only` and `desktop-only` come from `generate-breakpoint-classes` in `_breakpoints-classes.scss`, imported with the Storefront UI styles from `assets/styles/_main.scss:1`.
8. **Only two sentences have a Bloomreach field, and each needs an inline fallback.** BS-3812's contract row C6 (22 Nov 2026) gives this sheet `testRideFormConfig.confirmBodyHeading` and `whatToExpectItems`. The group can be `undefined` on a market, and the loader stores `null` then. No `useTestRideCopy` reader exists or will exist. BS-3812 C6 as changed on 3 Dec 2026 makes the confirmation heading ("Request sent"), the body ("{store_name} will contact you shortly to arrange an appointment."), and the store and bike summary lines `$t` keys in this story, with the translations sheet v1.9 rows 38 to 41 values (developer decision in the BS-3812 grill, G1 to G3, 3 Dec 2026; manifest `acDeviations` V1). The availability message and the call, email, and directions labels have no sheet row and stay code text in the sheet. This story does not change the loader.
   - Evidence: `composables/useBloomreachVsfConfig/index.ts:40-69`.

---

## 3. Implementation Approach (Ponytail Minimalism Ladder)

| Rung | Finding |
| :--- | :--- |
| 1. History & Sibling Check | The 16:57 criteria still say the customer returns to the page they came from. The 22 October strike and comment 470168 remove the later visit. BS-3805 opens this sheet only when `is_valid` is true. BS-3812 supplies the sentences and does not replace `[store]`. BS-3802's formatted string is `Any model` or the chosen labels joined with a comma and a space. |
| 2. Wiki → Graph → Code | `.wiki/domain/book-a-test-ride.md` section 3.7 already cites the missing confirmation, the phone link, the directions link, and `SfBottomModal` on the country picker. Those line numbers still match `0a068e28`. |
| 3. Existing Composable / Service | Reuse `useUiState` for the flag, `BrLink` for the three actions, `buildCtaClickEvent` for the clicks, and `useBloomreachVsfConfig()`'s `testRideFormConfig` (wired by BS-3801) for the What to expect heading and list, with inline code fallbacks. |
| 4. Platform Native | `beforeRouteEnter` can see the previous route. `router.push` of that in-app path stays on the site. `process.client` keeps the write off the server. |
| 5. Installed Package | `SfBottomModal` from `@storefront-ui/vue` is the sheet. `smartphone-only` and `desktop-only` are the 1024px switch. Do not use `useMediaQuery`, because `isMobileView` stays false until `onMounted` (`composables/useMedia/index.ts:6-27`) and a phone would paint Email store first. |
| 6. Minimal Extension | Add fields and three functions on the existing UI state. Add `links.ts` for the availability check, the three hrefs, the shop-name substitution, and the `80vh` token. |
| 7. New Logic | New sheet component, mounted from the default layout beside the cart-details modal. One emit on the contact section, and one listener on the request page. |

**Chosen approach**: The shop email has to succeed before the customer sees the sheet. The form page remembers the previous in-app route in the browser only. On success the page stores the shop summary, opens the flag, and `router.push`es that route when it has one. The sheet is mounted on the normal layout, so the flag is still set when the next page paints. A direct visit has no named previous route, so the page does not navigate and the sheet opens on the form. Close clears the summary. A reload builds the UI state again, so the sheet is gone. The store-page panel is not on this path.

```mermaid
flowchart LR
    A["Valid send on the request page"] --> B["Shop email is_valid"]
    B --> C["Remembered Brompton page"]
    B --> D["No earlier Brompton page"]
    C --> E["router.push that page"]
    D --> F["Stay on the form page"]
    E --> G["Confirmation sheet"]
    F --> G
    G --> H["Close clears this tab"]
```

---

## 4. Exact Files to Modify & Create

### Modify
| File | Change | Preserve |
| :--- | :--- | :--- |
| `composables/useUiState/index.ts` | Add `isTestRideConfirmationOpen`, `testRideConfirmation`, and `testRideConfirmationReturnPath` on the `reactive` object at `:4-21`. Add `rememberTestRideConfirmationReturn`, `presentTestRideConfirmation`, and `hideTestRideConfirmation`, and return them beside `:155-157`. | `showBookTestRideForm` and `hideBookTestRideForm` at `:97-99` stay byte-for-byte. Every existing returned function stays. |
| `composables/useUiState/types/index.ts` | Add the payload type and the three methods on `UseUiStateInterface`. | Existing members through `:177` stay. |
| `layouts/default.vue` | Import the sheet and mount it next to `ViewCartDetailsModal` at `:11`. Register it in `components` at `:74-81`. | The other modals, the `customer` dataLayer push at `:108-118` and `:175-189`, and `useAsync` at `:121-126` stay. |
| `pages/TestRide/TestRide.vue` | BS-3801 creates this file. Add `beforeRouteEnter` that records the previous route only when `process.client` is true. Listen for `request-sent`, build the payload from the shop and the model string already on the page, call `presentTestRideConfirmation`, and `router.push` only when that call returns a path. | The hero, the three sections, and the rule that this page does not run Find a Store search stay as BS-3801 specified. |
| `components/brompton/molecules/TestRideRequestContact/TestRideRequestContact.vue` | BS-3804 creates this file. Inside the existing `if (emailResponse?.is_valid)` branch, after `sendTestRideEvent`, `emit('request-sent')`. Do not emit when `is_valid` is false. Do not emit from `StoreFinderBTRF.vue`. | Validation, terms, phone rules, and the `sendTestRideEvent` arguments stay as BS-3804 specified. If that story used another filename, put the emit on that file and do not create a second contact component. |

### Create
| File | Purpose |
| :--- | :--- |
| `components/brompton/organisms/TestRideConfirmation/links.ts` | Pure helpers: availability check, phone href, email href, directions href, shop-name substitution, and the `80vh` token. |
| `components/brompton/organisms/TestRideConfirmation/TestRideConfirmation.vue` | The sheet. Reads `useUiState` and `testRideFormConfig`. Renders `SfBottomModal`. |

### Key contracts
- `TestRideConfirmationPayload` holds `storeName`, `street`, `city`, `zipCode`, `country`, `phone`, `emailAddress`, `latitude`, `longitude`, and `models`. It has no customer name, customer email, or customer phone.
- `rememberTestRideConfirmationReturn` stores `from.fullPath` only when `from.name` is set and `from.path` is not the form path. Otherwise it stores `null`.
- `presentTestRideConfirmation` sets the payload, opens the flag, returns the stored path, and then clears the stored path so a second call does not navigate again.
- `hideTestRideConfirmation` sets the flag false and the payload `null`. It writes no storage.
- Fields read from Bloomreach, through the `testRideFormConfig` ref with optional chaining: `confirmBodyHeading` (fallback `What to expect`) and `whatToExpectItems`, one sanitized HTML list that `load()` has already cleaned with the `sanitize-html` package defaults (BS-3801 grill D15, 26 Nov 2026, no explicit tag list). The defaults keep `ul`, `li`, `p`, headings, `div`, `span`, tables and `a` with `href` and `target`, and strip `<script>`, `<img>` and event attributes, so the markup can contain `<p>` or a heading as well as a list; the sheet's list styles must not assume a bare `ul` (fallback: a code list of the three lines, the shop will contact you, photo ID and credit card, and the security hold). The sheet binds the sanitized string with `v-html` for this list only and never binds an unsanitized value.
- Code text with no sheet row: `availabilityMessage`, `callStoreLabel`, `emailStoreLabel`, and `directionsLabel`. `confirmationHeading`, `confirmationBody`, and the store and bike summary lines are `$t` keys with the sheet v1.9 rows 38 to 41 values (BS-3812 C6, 3 Dec 2026).
- `confirmationBody` was a code constant with a `[store]` marker. C6 now gives a `$t` key whose sheet value uses `{store_name}`. The `confirmationBody` helper, its test row, and the plan node still show the earlier marker shape until the developer settles `grill-log.md` P1.
- Address text is `` `${street}, ${city}, ${zipCode}, ${country}` ``, the same concatenation as `StoreFinderDetails.vue:11`.
- `showAvailabilityMessage` is true only when the trimmed model string is non-empty and is not exactly `Any model`. That literal must stay equal to BS-3802's `ANY_MODEL_LABEL`.
- Sheet root class `test-ride-confirmation`. Scrolling region class `test-ride-confirmation__body`. Call link class includes `smartphone-only`. Email link class includes `desktop-only`. Directions has neither of those classes.
- Click names passed to `buildCtaClickEvent`: `call store`, `email store`, `directions`. No `componentTitle`. Close does not push an event.
- `CONFIRMATION_MAX_HEIGHT` is the string `80vh`, bound on the sheet as the CSS variable `--confirmation-max-height`.

Verified directions href, copied from the store card:

```typescript
const getDirectionsLink = (store: RandemLocationInformation) => {
  return encodeURI(`https://www.google.com/maps/dir/?api=1&destination=${store.latitude},${store.longitude}`);
};
```

Verified phone href, copied from the store card. The `v-if` on that link is `selectedStore.phone`.

```html
:link="`tel:${selectedStore.phone.replaceAll(' ', '')}`"
```

Verified click event:

```typescript
export const buildCtaClickEvent = (clickName: string, componentTitle?: string) => {
  return {
    event: 'cta_click',
    click_name: clickName?.toLowerCase() || '',
    ...(componentTitle ? { component_title: componentTitle.toLowerCase() } : {})
  };
};
```

Verified Storefront UI close rules. The cross is hidden below 1024px, and Cancel is hidden from 1024px. This sheet overrides that for its own root class only.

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

Proposed helpers in `links.ts`:

```typescript
export const ANY_MODEL_LABEL = 'Any model';
export const CONFIRMATION_MAX_HEIGHT = '80vh';

export function showAvailabilityMessage(models: string): boolean {
  const value = models.trim();
  return value.length > 0 && value !== ANY_MODEL_LABEL;
}

export function testRidePhoneLink(phone: string): string | null {
  if (!phone || !phone.trim()) return null;
  return `tel:${phone.replaceAll(' ', '')}`;
}

export function testRideEmailLink(emailAddress: string): string | null {
  if (!emailAddress || !emailAddress.trim()) return null;
  return `mailto:${emailAddress}`;
}

export function testRideDirectionsUrl(shop: {
  latitude: number | null;
  longitude: number | null;
  street: string;
  city: string;
  zipCode: string;
  country: string;
}): string {
  const hasCoordinates = Number.isFinite(shop.latitude) && Number.isFinite(shop.longitude);
  const destination = hasCoordinates
    ? `${shop.latitude},${shop.longitude}`
    : `${shop.street}, ${shop.city}, ${shop.zipCode}, ${shop.country}`;
  return encodeURI(`https://www.google.com/maps/dir/?api=1&destination=${destination}`);
}

export function confirmationBody(template: string, storeName: string): string {
  return template.replace('[store]', storeName);
}
```

Proposed UI-state functions. `state` is the existing `reactive` object.

```typescript
export interface TestRideConfirmationPayload {
  storeName: string;
  street: string;
  city: string;
  zipCode: string;
  country: string;
  phone: string;
  emailAddress: string;
  latitude: number | null;
  longitude: number | null;
  models: string;
}

export function rememberTestRideConfirmationReturn(
  from: { name?: string | null; path: string; fullPath: string },
  formPath: string,
): void {
  const inApp = Boolean(from.name) && from.path !== formPath;
  state.testRideConfirmationReturnPath = inApp ? from.fullPath : null;
}

export function presentTestRideConfirmation(payload: TestRideConfirmationPayload): string | null {
  state.testRideConfirmation = payload;
  state.isTestRideConfirmationOpen = true;
  const returnPath = state.testRideConfirmationReturnPath;
  state.testRideConfirmationReturnPath = null;
  return returnPath;
}

export function hideTestRideConfirmation(): void {
  state.isTestRideConfirmationOpen = false;
  state.testRideConfirmation = null;
}
```

Proposed page guard and success handler:

```typescript
beforeRouteEnter(to, from, next) {
  if (process.client) {
    rememberTestRideConfirmationReturn(
      { name: from.name, path: from.path, fullPath: from.fullPath },
      to.path,
    );
  }
  next();
}

const onRequestSent = () => {
  const returnPath = presentTestRideConfirmation(confirmationPayload());
  if (returnPath) router.push(returnPath);
};
```

Proposed emit. Keep the existing `sendTestRideEvent` call and its arguments. Add the emit on the next line, still inside this branch.

```typescript
if (emailResponse?.is_valid) {
  await sendTestRideEvent(eventPayload);
  emit('request-sent');
}
```

Proposed sheet actions. `onCall`, `onEmail`, and `onDirections` each call `dataLayerPush(buildCtaClickEvent(...))` with the click name from the key contracts and with no second argument.

```html
<BrLink
  v-if="phoneLink"
  class="test-ride-confirmation__call smartphone-only"
  :link="phoneLink"
  @link-click="onCall"
>{{ callLabel }}</BrLink>
<BrLink
  v-if="emailLink"
  class="test-ride-confirmation__email desktop-only"
  :link="emailLink"
  @link-click="onEmail"
>{{ emailLabel }}</BrLink>
<BrLink
  class="test-ride-confirmation__directions"
  :link="directionsUrl"
  target="_blank"
  @link-click="onDirections"
>{{ directionsLabel }}</BrLink>
```

Proposed sheet chrome. Bind `--confirmation-max-height` to `CONFIRMATION_MAX_HEIGHT`. Leave the mobile close slot empty so Storefront UI does not render Cancel. The country picker adds `no-scroll` on `document.body` while it is open (`CountrySelector.vue:81-85`). This sheet adds that class while it is open, and removes it on close only when `isCountrySelectorModalOpen` is false.

```scss
.test-ride-confirmation {
  z-index: 4;

  .sf-bottom-modal__container {
    max-height: var(--confirmation-max-height, 80vh);
    overflow: hidden;
    display: flex;
    flex-direction: column;
  }

  .sf-bottom-modal__close {
    --button-display: flex;
    z-index: 1;
  }

  &__body {
    overflow-y: auto;
  }
}
```

```html
<SfBottomModal
  class="test-ride-confirmation"
  :is-open="isTestRideConfirmationOpen"
  :style="{ '--confirmation-max-height': CONFIRMATION_MAX_HEIGHT }"
  @click:close="hideTestRideConfirmation"
>
  <template #close-mobile></template>
  <div class="test-ride-confirmation__body">
  </div>
</SfBottomModal>
```

---

## 5. Technical Blockers & Story Dependencies
| Item | Status | Impact |
| :--- | :--- | :--- |
| Open product questions | Resolved | None. The 9 October criteria, the 22 October strike, comment 470168, and the 27 October feature text agree. The sheet is this visit only. |
| BS-3801 `testRideFormConfig` wiring (BS-3812 C6) | Depends on, not a product question | The group is not in the loader on `0a068e28`. BS-3801 adds the interface, store field, `storeToRefs` entry, and `load()` line. The sheet reads `testRideFormConfig?.confirmBodyHeading` and `testRideFormConfig?.whatToExpectItems` with inline fallbacks, and the tests set the ref directly. Do not invent a second settings group or a `useTestRideCopy` reader. |
| BS-3805 success signal | Depends on | Open the sheet only when the shop-email method returns `is_valid: true`. Do not use `!randemError.sendBookTestRideEmail`. On `0a068e28` that error ref stays empty when the method returns `is_valid: false` (`StoreFinderBTRF.vue:212-231`). BS-3805 makes the failure return `is_valid: false`. A failed send does not emit `request-sent`. |
| BS-3801 page and BS-3804 contact section | Depends on | `pages/TestRide/TestRide.vue` and the contact component are not on `0a068e28`. `nuxt.config.js:238-250` registers `/find-a-store` and `/find-a-store/stores/:id` only. The sheet component and the UI-state functions can be unit-tested before those files exist. The emit and the return hook land in this story once those files exist. |
| Engage template | Not this story | BS-3805 asks the Engage owner to print the submission time. This sheet does not wait on that template. |
| Later-visit storage | Resolved, out of scope | Do not add `localStorage`, a cookie, a server session, or a request table. |

---

## 6. Blast Radius & 11 Storefronts
- **Shared callers**: `useUiState()` is imported widely. This change adds fields and functions. It does not change the bodies of `showBookTestRideForm`, `hideBookTestRideForm`, `showStoreContactForm`, or `toggleCountrySelectorModal`. `layouts/default.vue` is the layout for ordinary pages. No page sets a different layout. `layouts/error.vue` is also drawn inside a page as an in-page 404 (`pages/StoreFinder/StoreFinder.vue:89` and `:107`), and that page is still inside the default layout, so the sheet remains available there. Nuxt's own error page uses `layouts/error.vue` as the layout and does not mount this sheet. The normal layout mounts its modals inside the Bloomreach page wrapper (`layouts/default.vue:3-14`), so the sheet is present whenever that wrapper is present. The sticky header uses `z-index: 3` (`components/brompton/organisms/Header/Header.scss:2-7`). The country picker uses `z-index: 2`. This sheet sets `z-index: 4` on its own root class so the close control stays above the header. A rule on `.sf-bottom-modal` without that class would change the country picker.
- **Locking tests**: `components/brompton/molecules/StoreFinderDetails/StoreFinderDetails.spec.ts` asserts the directions href at `:103-112` and the Book a Test Ride button. `components/brompton/molecules/StoreFinderBTRF/StoreFinderBTRF.spec.ts` covers the store-page panel. Neither file is edited. There is no `useUiState` spec on this commit, and there is no layout spec.
- **11 storefronts**: Belgium, France, Germany, Global, Italy, Japan, Netherlands, Singapore, Spain, United Kingdom, and United States (`types/storefront/index.ts`). The sheet, the 1024px button swap, and the in-tab return behave the same on every shop. Each shop reads its own settings document. A shop whose settings document omits `testRideFormConfig`, or leaves a field blank, shows the code heading and the code list, so nine of the ten test channels on 22 Nov 2026 show the fallback. The other sentences are code text on every shop. None of these sentences are `$t` keys, so `lang/*.js` stays unchanged. Global uses the same sheet. This story does not run the finder's default-city search.
- **Country-picker scroll lock**: The country picker removes `no-scroll` when it closes, and it does not know about this sheet. Closing the country picker while the sheet is open can unlock the page behind the sheet. Do not edit `CountrySelector.vue` to add a shared counter. The sheet's own watcher must not remove `no-scroll` while the country picker is open.
- **Env mapping trap**: No new `process.env` read and no new `nuxt.config.js` `env` entry. `useMediaQuery` is not used.

---

## 7. CMS / Env / Config Dependencies
| Dependency | Owner action | Fallback if missing |
| :--- | :--- | :--- |
| `testRideFormConfig.confirmBodyHeading` and `whatToExpectItems` | Editors fill these on each shop's settings document. BS-3812 delivered the fields, and BS-3801 wires the group. This story does not add the group. | The sheet shows `What to expect` and the code three-line list, with no log line. |
| Google Maps directions URL | No owner action. The href is built in the browser from the shop coordinates or the address line. | When either coordinate is not a finite number, `destination` is the address line. `0` is a finite coordinate and is sent. |
| Shop email and shop phone | Already on the Randem Retail shop record used for the send. | An empty phone omits Call store. An empty email omits Email store. A successful BS-3805 send has a shop email, so the desktop button has an address. |
| Bloomreach Engage | No change. BS-3805 and BS-3806 own the sends. | The sheet does not open when the shop send returns `is_valid: false`. |

---

## 8. Security / PII / GDPR
- **PII touched?** The payload holds the shop's phone and the shop's email so the buttons can dial and address a message. It does not hold the customer's name, email, or phone. The mailto href is `mailto:` plus the shop email and nothing else, so the customer's details are not copied into the mail app. The shop email is in that href because the button has to open the mail app. It is not printed as text on the sheet. The shop phone is not printed as text. The store card already exposes the phone as a `tel:` link when the shop has one. Render the title, the contact line, and the preparation lines as text. Do not use `v-html`, because the shop name is substituted into the contact line.
- **GTM / analytics**: Button clicks use Google Tag Manager through the existing `cta_click` event and a click name only. Do not add `dealer_email`, `hashed_em`, `hashed_phone_no`, or any customer field. The default layout already pushes a `customer` event, including a signed-in shopper's email and name, on route changes other than order confirmation (`layouts/default.vue:108-118` and `:175-189`). `router.push` back to the previous page will run that existing push. Leave it unchanged. Do not add a new event for the sheet opening. BS-3813 owns the submission event.
- **Cookies / consent**: No new cookie and no new consent call. Close does not write storage.
- **Secrets**: No API key and no credential in the client bundle. The Google Maps link is a public directions URL with no key.

---

## 9. Verifier Loop, Locking Tests & QA Smoke Plan

### Red-Green Verifier Loop (`/implement-ticket`)
1. **Baseline Green**: From `brompton-vsf`, run `yarn test components/brompton/molecules/StoreFinderDetails/StoreFinderDetails.spec.ts components/brompton/molecules/StoreFinderBTRF/StoreFinderBTRF.spec.ts`. Both must pass before the new specs exist.
2. **Red**: Add the specs below. Run ReadLints on each new spec, then `yarn test` on that file. Each new assertion must fail before the implementation line exists.
3. **Green**: Add `links.ts`, the UI-state functions, the sheet, the layout mount, and, once the page and contact component exist, the guard, the listener, and the emit.
4. **Regression**: Re-run the two baseline specs. Confirm `showBookTestRideForm` and the store-card directions line are unchanged.

Module-level `reactive` state survives between tests in one file. Each test calls `hideTestRideConfirmation()` first, then `rememberTestRideConfirmationReturn({ name: null, path: '/', fullPath: '/' }, '/find-a-store/test-ride')` so a previous test's path is gone.

### Unit test cases to add or update

| Spec file | Scenario and exact input | Oracle | Target mutant killed |
| :--- | :--- | :--- | :--- |
| `components/brompton/organisms/TestRideConfirmation/links.spec.ts` | `showAvailabilityMessage('C Line, Electric C Line')` | `true`. The acceptance criteria show the availability sentence when specific models were selected. | The comparison flipped to `=== ANY_MODEL_LABEL`, or the function returning false for every string. |
| `components/brompton/organisms/TestRideConfirmation/links.spec.ts` | `showAvailabilityMessage('Any model')` and `showAvailabilityMessage('  ')` and `showAvailabilityMessage('')` | `false` for each. Any model hides the sentence. A blank choice is not a specific model. | Deleting the `Any model` check, or treating a blank string as a specific model. |
| `components/brompton/organisms/TestRideConfirmation/links.spec.ts` | `testRidePhoneLink('020 7946 0958')` | `tel:02079460958` | Removing `replaceAll(' ', '')`, or stripping a different character. |
| `components/brompton/organisms/TestRideConfirmation/links.spec.ts` | `testRidePhoneLink('')` and `testRidePhoneLink('   ')` | `null` for each | Returning a `tel:` href for an empty phone. |
| `components/brompton/organisms/TestRideConfirmation/links.spec.ts` | `testRideEmailLink` with a non-empty shop email string | `mailto:` concatenated with that string, and the result contains no `?` | Appending a subject or a body. |
| `components/brompton/organisms/TestRideConfirmation/links.spec.ts` | `testRideEmailLink('')` and `testRideEmailLink('   ')` | `null` for each | Rendering an empty mailto. |
| `components/brompton/organisms/TestRideConfirmation/links.spec.ts` | `testRideDirectionsUrl` with latitude `51.5`, longitude `-0.12`, and any address fields | The result contains `destination=51.5,-0.12` | Using the address even when both coordinates are finite, or dropping `encodeURI`. |
| `components/brompton/organisms/TestRideConfirmation/links.spec.ts` | `testRideDirectionsUrl` with latitude `null`, longitude `null`, street `High`, city `London`, zipCode `E1`, country `UK` | The result contains `High, London, E1, UK` and does not contain `null` | Interpolating null coordinates into `destination`. |
| `components/brompton/organisms/TestRideConfirmation/links.spec.ts` | `confirmationBody('[store] will contact you shortly.', 'Covent Garden')` | `Covent Garden will contact you shortly.` | Leaving the `[store]` marker in the sentence. |
| `components/brompton/organisms/TestRideConfirmation/links.spec.ts` | `CONFIRMATION_MAX_HEIGHT` | The string `80vh` | Changing the token to `100vh`. |
| `tests/unit/composables/useUiState/confirmation.spec.ts` | `rememberTestRideConfirmationReturn({ name: null, path: '/', fullPath: '/' }, '/find-a-store/test-ride')`, then `presentTestRideConfirmation` with a payload whose `models` is `Any model` | The return value is `null`. `isTestRideConfirmationOpen` is true. | Navigating when the previous route has no name. |
| `tests/unit/composables/useUiState/confirmation.spec.ts` | `rememberTestRideConfirmationReturn({ name: 'store-finder', path: '/find-a-store', fullPath: '/find-a-store?view=map' }, '/find-a-store/test-ride')`, then `presentTestRideConfirmation` twice | The first return is `/find-a-store?view=map`. The second return is `null`. | Forgetting to clear `testRideConfirmationReturnPath` after the first present. |
| `tests/unit/composables/useUiState/confirmation.spec.ts` | `rememberTestRideConfirmationReturn({ name: 'test-ride-request', path: '/find-a-store/test-ride', fullPath: '/find-a-store/test-ride?model=C%20Line' }, '/find-a-store/test-ride')`, then present | The return value is `null` | Treating the form path itself as a page to return to. |
| `tests/unit/composables/useUiState/confirmation.spec.ts` | Present a payload, then `hideTestRideConfirmation()` | `isTestRideConfirmationOpen` is false and `testRideConfirmation` is `null` | Close leaving the shop email in memory. |
| `components/brompton/organisms/TestRideConfirmation/TestRideConfirmation.spec.ts` | Present a payload with `models` `C Line`, `storeName` `Covent Garden`, `phone` `020 7946 0958`, and a non-empty shop email. Leave `testRideFormConfig` as `null`, so the code text and fallbacks apply | The availability sentence is visible. The body text is `Covent Garden will contact you shortly.` The call anchor has class `smartphone-only` and href `tel:02079460958`. The email anchor has class `desktop-only`. Its href starts with `mailto:` and contains no `?`. | Hiding the availability sentence for a named model, skipping the shop-name replacement, or swapping the breakpoint classes. |
| `components/brompton/organisms/TestRideConfirmation/TestRideConfirmation.spec.ts` | The same mount with `models` `Any model` | The availability sentence is absent. The text `Any model` is present. | Always rendering the availability sentence. |
| `components/brompton/organisms/TestRideConfirmation/TestRideConfirmation.spec.ts` | Present a payload with `phone` `''` | No element with class `test-ride-confirmation__call` | Removing the `v-if` on the call link. |
| `components/brompton/organisms/TestRideConfirmation/TestRideConfirmation.spec.ts` | Mount while the flag is open | The root style contains `80vh`. The text `Cancel` is absent. `.sf-bottom-modal__close` exists. | Dropping the max-height binding, or restoring the bottom Cancel slot. |
| `components/brompton/organisms/TestRideConfirmation/TestRideConfirmation.spec.ts` | Click `.sf-bottom-modal__close` | `isTestRideConfirmationOpen` is false | The close handler not calling `hideTestRideConfirmation`. |
| `components/brompton/organisms/TestRideConfirmation/TestRideConfirmation.spec.ts` | Click the call link. Mock `dataLayerPush`. | The pushed object is `{ event: 'cta_click', click_name: 'call store' }` and has no `dealer_email`, `hashed_em`, or `hashed_phone_no` property | Copying the store-panel analytics payload. |
| `pages/TestRide/TestRide.spec.ts` | Set `process.client` false. Call `beforeRouteEnter` with `from.name` `store-finder`, `from.path` `/find-a-store`, `from.fullPath` `/find-a-store`. | `presentTestRideConfirmation` afterwards returns `null` | Removing the `process.client` guard, which would write the return path during server render. |
| `pages/TestRide/TestRide.spec.ts` | Set `process.client` true. Call `beforeRouteEnter` with that same `from`. Emit `request-sent` from the contact stub. | `router.push` is called with `/find-a-store`, and the confirmation flag is true | Deleting `router.push(returnPath)`. |
| `pages/TestRide/TestRide.spec.ts` | Set `process.client` true. Call `beforeRouteEnter` with `from.name` null. Emit `request-sent`. | `router.push` is not called. The confirmation flag is true. | Pushing a path on a direct visit. |
| `components/brompton/molecules/TestRideRequestContact/TestRideRequestContact.spec.ts` | Resolve the shop-email method with `{ is_valid: true }` | The component emits `request-sent` | Emitting outside the `is_valid` branch. |
| `components/brompton/molecules/TestRideRequestContact/TestRideRequestContact.spec.ts` | Resolve the shop-email method with `{ is_valid: false }` | The component does not emit `request-sent` | Opening the sheet after a failed shop send. |
| `components/brompton/molecules/StoreFinderDetails/StoreFinderDetails.spec.ts` | Existing directions case, latitude `1.1`, longitude `-1.1` | The href is `https://www.google.com/maps/dir/?api=1&destination=1.1,-1.1` | An edit to `getDirectionsLink`. This file is not modified. |
| `components/brompton/molecules/StoreFinderBTRF/StoreFinderBTRF.spec.ts` | The existing suite | The suite stays green. The panel still has no confirmation sheet. | An edit to `closeHandler` or `submitHandler`. This file is not modified. |

### QA smoke (human)
- [ ] From Find a Store, open the request page, send a valid request, and confirm the browser is back on Find a Store with the sheet open, the shop name and address visible, and the models listed.
- [ ] Paste the request address into a fresh tab, send, and confirm the sheet opens on the request page.
- [ ] Choose two named models and confirm the availability sentence is present. Leave the choice as Any model and confirm that sentence is absent.
- [ ] Below 1024 pixels, confirm Call store dials the shop and Directions opens Google Maps. At 1024 pixels and above, confirm Email store opens a blank message to the shop and Call store is not shown.
- [ ] Use a shop with no phone and confirm Call store is absent on a narrow window.
- [ ] Scroll the sheet and confirm the close control stays at the top right and the sheet stays within 80% of the screen height. Press close, refresh, and confirm the sheet is gone.
- [ ] Fail the shop email and confirm the form remains, with the typed details, and the sheet does not open.
- [ ] On the French shop, with the confirmation sentences blank, confirm the English wording from this story is what the sheet shows.
- [ ] On a store page, finish Book a Test Ride. The panel closes on that store page and this sheet does not appear.

### Postman (if API/payload changes)
- No request body changes. Do not update a Postman collection for this story. Do not send a live shop email while checking the sheet.

---

## How to Defend This in Refinement
- **Why this approach**: The criteria still say that after the request is sent the customer returns to the page they came from and the confirmation sheet is open. The sheet lives on the normal page layout and in this tab's memory, so the move back can happen without saving who requested a ride.
- **Alternatives rejected**: A saved request was struck on 22 October 2026, and the 27 October feature text leaves that memory out of this phase. A JavaScript media query stays on the wide layout until the page has mounted, so a phone would show Email store for a moment. The store-page panel keeps the close path BS-3801 already left in place.
- **Invariants protected**: The shop name, address, phone, and email come from the shop record the form already loaded. Sheet clicks carry a click name only. A missing or blank Bloomreach field falls back inline in the sheet, the `whatToExpectItems` HTML reaches the page only after the loader's sanitizer (package defaults, grill D15), and the settings loader is not given a fallback of its own. The store-page panel is not edited.
