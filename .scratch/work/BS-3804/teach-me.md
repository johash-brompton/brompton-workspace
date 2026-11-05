# BS-3804 Teach-Me: Contact details, T&Cs, opt-in and validation (with the BS-3803 → 3804 → 3805 chain)

> 🎯 Model Fit: Tier Standard | Operating Mode: Scout (Read-Only Product Code)

Verified Codebase: `brompton-vsf` `origin/dev` @ `81ca1423`, local `HEAD` @ `81ca1423` (fetched 5 Nov 2026). The brief and spec were verified at `724f0182` and `0a068e28`. No commit since either SHA touches `integrations/src/testRide/`, and the snippets below were re-read with `git show origin/dev:<path>`.

Read this note second. BS-3803's note (`.scratch/work/BS-3803/teach-me.md`) covers the shop picker, and BS-3805's note covers the shop email.

---

## Layer 0: How the three stories fit together

All three stories build one page, `/find-a-store/test-ride`, under epic BS-3798. Vue Storefront (also called Alokai) is the headless shop front that renders that page; it runs on Nuxt 2, which renders the first HTML on the server and then hands over to the browser. Randem Retail is the dealer directory the page searches for shops. Bloomreach Engage is the system that sends campaign emails and holds each customer's profile.

The customer works top to bottom. BS-3803 finds where they are and lets them pick one participating shop. BS-3804 collects their name, email, phone, and the two ticks, then presses Send. BS-3805 is the server side of that Send: the email the shop receives. The page talks to the shop through one shared server method, `sendBookTestRideEmail`, which the existing store-page booking overlay (`StoreFinderBTRF.vue`) already uses. Keeping that overlay working is the thread that runs through both BS-3804 and BS-3805.

```mermaid
sequenceDiagram
    participant C as Customer
    participant L as useTestRideLocation (BS-3803)
    participant F as TestRideRequestContact (BS-3804)
    participant U as useRandem (existing)
    participant M as testRideService.ts (middleware)
    participant E as Bloomreach Engage

    C->>L: allow location / type postcode, pick a shop
    L-->>F: selectedStore (contract C3: name + emailAddress, or null)
    C->>F: fill name, email, phone, tick T&Cs, press Send
    F->>F: validate all, mark errors, scroll to first, stop if invalid
    F->>U: sendBookTestRideEmail(... testRideDate '', testRideTime '')
    U->>M: POST
    M->>M: Joi check (BS-3804 relaxes date/time) and enquiry number
    M->>E: Dealer Email campaign (+ submitted_at from BS-3805)
    E-->>M: ok / rejected
    M-->>F: is_valid
    F->>U: sendTestRideEvent (only when is_valid)
    U->>M: POST
    M->>E: profile update (+ bike_type from BS-3804), enquiry event, consent
```

| Story | SP | What it delivers | What it hands on |
| :--- | :--- | :--- | :--- |
| BS-3803 | 5.0 (L) | Location, map, four shop cards, selection | `selectedStore` (C3) to BS-3804 and BS-3805 |
| BS-3804 | 4.0 (L) | Contact section, ticks, terms panel, client validation, two middleware tweaks | Calls the shared send with an empty slot |
| BS-3805 | 2.0 (M) | Dealer email: check first, `submitted_at`, real failure result, event check relaxed | The email the shop reads |

All three have 0 open PO questions and every requirement is GREEN. Jira was last checked this afternoon and is not stale.

---

## Layer 1: The 60-Second Big Picture (BS-3804)

Under the shop picker the customer sees "Your contact details": first name, last name, email, and a phone field that already starts with their storefront's dialling code (+44 on the UK and Global sites, +49 on Germany, +1 on the US, and so on). Below that sit a required terms tick, whose link opens a panel of legal text, and an optional marketing tick. When they press Send Request with a gap, a bad value, or the terms unticked, every problem is highlighted, the page scrolls to the first one, and nothing is sent. The browser can autofill all four fields.

On a valid send the shop gets its email (BS-3805), and Bloomreach Engage updates the customer profile with the bikes they chose as one comma-separated `bike_type` value, plus marketing consent when they ticked the box. Legal still owns the terms wording. Until it is published in config, the panel opens empty and the tick still works.

---

## Layer 2: What we have today vs. what changes

```mermaid
flowchart LR
    subgraph today [Today: store-page overlay StoreFinderBTRF]
        A1["Form: name, optional phone, email, 1 bike, date+time, message, marketing"] -->|"Send disabled while invalid"| A2["useRandem.sendBookTestRideEmail"]
    end
    subgraph new [New: TestRideRequestContact on /find-a-store/test-ride]
        B1["Form: name, required phone with dialling code, email, T&Cs, marketing"] -->|"Send always pressable; validate, scroll to first error"| A2
    end
    A2 --> M["testRideService.ts: Joi, enquiry id, Engage email"]
    M -->|"is_valid"| P["sendTestRideEvent: profile, event, consent"]
```

The overlay stays exactly as it is. BS-3801 says a test ride started from a shop page keeps the existing UI.

---

## Layer 3: Guided Code Walkthrough

### Codebase Reality

The overlay is the only booking form today. It collects a date and a time, and its Send button is disabled whenever vee-validate (the form-checking library) reports the form invalid, so it never needs to scroll to an error. It builds the slot strings and then sends:

```199:229:components/brompton/molecules/StoreFinderBTRF/StoreFinderBTRF.vue
      const emailResponse = await sendBookTestRideEmail({
        email: testRideForm.value.emailAddress,
        firstName: testRideForm.value.firstName, 
        lastName: testRideForm.value.lastName, 
        phoneNumber: testRideForm.value.phoneNumber, 
        bikeType: testRideForm.value.bikeType,
        customerMessage: testRideForm.value.message, 
        storeName: props.selectedStore.storeName, 
        storeEmail: props.selectedStore.emailAddress, 
        testRideDate,
        testRideTime
      });

      if (emailResponse?.is_valid) {
        await sendTestRideEvent({
          enquiryId: emailResponse?.data?.enquiryId,
          ...
          testRideDate,
          testRideTime,
          bikeType: testRideForm.value.bikeType,
          customerMessage: testRideForm.value.message,
          marketingOptin: testRideForm.value.signUp
        });
      }
```

The new page has no date picker, because the epic's Feature Descriptions dropped appointment selection. The server check, Joi, still insists on both:

```247:258:integrations/src/testRide/testRideService.ts
  private validateBookTestRideEmailParams(params: any): boolean {
    const schema = Joi.object({
      storeName: Joi.string().required(),
      storeEmail: Joi.string().email().required(),
      firstName: Joi.string().required(),
      lastName: Joi.string().required(),
      phoneNumber: Joi.string().regex(/^\+?\d*$/).allow('').optional(),
      email: Joi.string().email().required(),
      customerMessage: Joi.string().max(1000).allow('').optional(),
      bikeType: Joi.string().required(),
      testRideDate: Joi.string().required(),
      testRideTime: Joi.string().required()
```

And the profile update writes name, phone, and country, but not the bikes. `bike_type` exists only on the enquiry event further down (line 149):

```124:129:integrations/src/testRide/testRideService.ts
            properties: {
              email: params.email,
              first_name: params.firstName,
              last_name: params.lastName,
              phone: params.phone,
              country: params.country
```

Consent already works the way AC4 wants. `useRandem.sendTestRideEvent` prefers the storefront's `storeCountryName` channel metafield (a per-storefront setting in BigCommerce) and falls back to the shop's country, and the middleware sends three consent categories when marketing is ticked and only `critical_updates` when it is not.

The scroll helper we need is already there and already subtracts the sticky header:

```31:38:helpers/ui-helpers.ts
export const getElementScrollPosition = (element: HTMLElement) => {
  if (!element) return 0;

  let top = element.getBoundingClientRect().top + document.documentElement.scrollTop;
  const header = document.querySelector('header');
  if (header) top -= header.getBoundingClientRect().height;

  return top;
```

### Recommendation (provisional until implemented): the plan

**New component, not an edited overlay.** `TestRideRequestContact.vue` mounts in BS-3801's `#test-ride-contact` slot. It reads labels and errors from BS-3812's `useTestRideCopy`, reuses `marketingSignUpCheckboxLabel` for the marketing tick, and opens an `SfModal` (the dialog the site already uses) with `termsSheetBody` when the terms link is clicked. The inputs carry `given-name`, `family-name`, `email`, and `tel` for autofill.

**Dialling code.** A small `diallingCodes.ts` maps the ISO country already stored on each storefront's default search centre (`storeFinderDefaultLocations`) to a code. Global's centre is `GB`, so Global starts at +44. The customer can change the code, and the code alone does not count as a phone.

**Submit.** Send stays pressable. On click the handler marks every invalid field and the unticked box, scrolls to the first, and sends nothing. It reads the shop from BS-3803's `selectedStore` and sends nothing when it is `null`; the shop email goes into the request but is never rendered, logged, or pushed to `dataLayer`. A valid send calls `sendBookTestRideEmail` with empty `testRideDate` and `testRideTime`, then `sendTestRideEvent` only when the result says `is_valid: true`, passing BS-3802's model string (for example `C Line, Electric C Line`) as `bikeType`.

**Two middleware lines.** Lines 257 and 258 become `Joi.string().allow('').optional()`. The overlay still sends a non-empty slot, so it passes the looser rule. `bike_type: params.bikeType` is added to the profile properties at lines 124 to 129.

**Open choice for the meeting.** `#test-ride-submit` belongs to BS-3801's page. Either the page calls the section's submit handler through a component ref, or the button moves inside the section. The spec builds the ref call if nobody decides.

### ⚠️ Gap found while preparing this note (Fail Loud)

The spec relaxes the date and time rule on the email check only. The event check has the same rule at lines 281 and 282:

```281:282:integrations/src/testRide/testRideService.ts
      testRideDate: Joi.string().required(),
      testRideTime: Joi.string().required(),
```

BS-3805 relaxes those two lines, but BS-3805 is ordered after BS-3804 (implementation order 7 then 8). If BS-3804 merges alone, every new-page request sends the shop email and then gets a 400 on the profile update. `useRandem.sendTestRideEvent` catches that into `error.value.sendTestRideEvent` without telling the customer, so the `bike_type` profile value (AC5) and the marketing consent (AC4) would never be written for the new page. Neither spec mentions this ordering. Raise it in the meeting and pick one: move the 281 to 282 change into BS-3804, or release BS-3804 and BS-3805 together. Moving it costs nothing, because it is the same two-line edit. If the team picks a change, run `/sync-ticket` or `/technical-analysis` afterwards so the specs and the `### Cross-story contracts` rows match.

Both stories also say they create `integrations/test/testRide/testRideService.spec.ts` as a new file. Whoever goes second adds to it.

---

## Layer 4: How to Defend This in Refinement

### What to say in the meeting

- The store-page overlay already sends a shop email and writes the profile and consent through `useRandem`. We reuse those two calls, the consent categories, the marketing label, `SfModal`, and the scroll helper. What is new is the form itself, because the acceptance criteria add a required phone with a dialling code, a terms tick with a panel, scroll-to-first-error, autofill, and a multi-bike profile value.
- The overlay is not touched. The only shared change is two Joi lines that accept an empty slot and one extra profile property. The overlay still sends a slot, so its path is unchanged; the only overlay difference is that its single bike label now also lands on the profile.
- Nothing waits on Product. Legal owns the terms text, and the panel opens empty until it is published.

### Invariants protected

- `StoreFinderBTRF.vue`, its date and time fields, its disabled Send button, and its `book_a_test_ride_form` analytics event stay as they are. BS-3813 owns the new page's analytics event.
- Consent categories and the storefront-first consent country are unchanged.
- The shop email address never appears on screen, in logs, or in `dataLayer`.
- Registration keeps its own terms label and its `autocomplete="off"`.

### Q&A prep

1. **"Asitha said reuse the current form. Why a new section?"** David confirmed on 4 Nov that reuse is good. We reuse the send methods, consent, and labels. The acceptance criteria add six things the overlay does not have, and BS-3801 keeps the overlay as it is, so the fields go in a new section.
2. **"Why is the phone required here when the overlay lets it be blank?"** The live scenario is titled Required fields and only calls the marketing tick optional. BS-3812's catalogued error is "Enter your phone number". The server rule stays optional, so the overlay keeps working.
3. **"What does the shop see in the date and time lines for these requests?"** Blank lines until the Engage template change in BS-3805, which prints the submission time and hides the slot lines when empty.
4. **"Can BS-3804 ship before BS-3805?"** Only if the event-check relaxation moves into BS-3804 (see the gap above). Otherwise the profile and consent writes fail quietly.
