# `BS-3807` — Product Owner Questions (`po-questions.md`)

> **Dashboard Copy Block**: Copy **only** the fenced block below into Jira or Slack for the Product Owner. It contains zero internal variable names or file paths and includes only genuine Bucket B (Feasibility) and Bucket C (Contradiction) questions that could not be self-resolved via Rungs 1–6 of the Ponytail Ladder.

---

## Copy-Ready Block for Jira / Product Owner

````markdown
No product decision is open on BS-3807. The What to expect heading and list on the confirmation sheet come from the market copy that BS-3812 catalogues, and the other sentences are code text.
````

---

## Internal Engineering Evidence & Fallback Notes (Do Not Copy into Jira)

### Why Bucket A Items Were Filtered Out (Not Asked Above)

- **Which page**: Acceptance criterion unchanged at 16:57 on 9 Oct 2026. [`BS-3801`](https://brompton.atlassian.net/browse/BS-3801) is a real page at `/find-a-store/test-ride`, so "return" is an in-site `router.push` to the route recorded when the form opened. Empty history, or an external referrer, keeps the sheet on the form page. Asitha set Technical Analysis to "which page?" at 05:35 on 13 Oct 2026 and cleared it to TBD at 06:51.
- **Remembered "Test ride requested" state**: David Tidy struck Close and carry on at 16:28 UK on 22 Oct 2026. Comment 470168 at 16:29 says the team will not store which customers have requested a test ride, and that criterion is for a later iteration. Feature Descriptions, re-saved 09:19 UTC on 27 Oct 2026, still leave a repository and a remembered "Test ride requested" or "View request" state out of this phase. Prototype 1.8 still draws a Sent label and a request id in the address. That screen stays a leftover. Use a flag on the module-level `reactive` object in `useUiState` (`composables/useUiState/index.ts:4-21`). A full load starts closed. The close button clears the flag. Write nothing to `localStorage`, a cookie, or a server session.
- **Desktop Email store**: Added by David Tidy at 16:57 on 9 Oct 2026. `mailto:` to `emailAddress` only. No subject and no body, so customer details are not placed in the mail app. The shop address exists because [`BS-3805`](https://brompton.atlassian.net/browse/BS-3805) has already sent to it.
- **Shop-card overlay**: [`BS-3801`](https://brompton.atlassian.net/browse/BS-3801). Do not edit `StoreFinderBTRF.vue` close behaviour (`:171-184` and `:255`) or `StoreFinderDetails.vue` Book a Test Ride (`:64-71`, `:142-146`).
- **"Please call" on desktop**: Sentence present at 11:43. The 16:57 edit did not change it. Phone number stays off this sheet. [`BS-3806`](https://brompton.atlassian.net/browse/BS-3806) prints it in the acknowledgement. Hide Call store when `phone` is empty, matching `StoreFinderDetails.vue:27-36`.
- **Directions**: Reuse `https://www.google.com/maps/dir/?api=1&destination={latitude},{longitude}` (`StoreFinderDetails.vue:132-134`, `StoreFinderDetails.spec.ts:103-112`). If coordinates are missing, put the street address in `destination`. Do not read `mapUrl` (`useRandem/types/index.ts:66`). Address text on the sheet matches `StoreFinderDetails.vue:9-11` (street, city, zip code, country).
- **Copy and models**: [`BS-3812`](https://brompton.atlassian.net/browse/BS-3812) owns the `confirmBodyHeading` and `whatToExpectItems` fields (C6), with code fallbacks when a market omits them. The confirmation heading, body, availability message, and the three button labels are code text. [`BS-3802`](https://brompton.atlassian.net/browse/BS-3802) "Any model" hides the availability line. Named lines show it. The BS-3802 stock-filter question does not change this sheet.
- **Failed send and analytics**: Do not open the sheet unless the shop send succeeded ([`BS-3805`](https://brompton.atlassian.net/browse/BS-3805)). [`BS-3813`](https://brompton.atlassian.net/browse/BS-3813) owns the submission event. Sheet buttons may push the existing `cta_click` shape (`composables/useGTM/events/index.ts:304-309`) with a click name only. Do not copy `book_a_test_ride_form` hashed email, hashed phone, or raw `dealer_email` (`StoreFinderBTRF.vue:242-253`).
- **Breakpoint**: `@include for-desktop` from helpers loaded at `nuxt.config.js:284-289`. Package `@storefront-ui/shared@0.13.5` (`yarn.lock:3034`) sets that mixin at 1024px. The current overlay already switches there (`StoreFinderBTRF.scss:18-29`).

### Technical Mapping for Each Open Question

- **No open question.** Implementation when `/tech-spec` or `/implement` runs:
  - **Sheet host**: Mount one component from `layouts/default.vue` next to `ViewCartDetailsModal` (`layouts/default.vue:8-13`), driven by a new `useUiState` flag. `SfBottomModal` (`CountrySelector.vue:16-51`, imported from `@storefront-ui/vue`) is the sheet. Cap height at 80vh, scroll the body, pin the close control in the sheet header.
  - **Return trip**: The form page records the in-app `from` route. On success, `router.push` that route and set the flag. With no in-app `from`, set the flag and stay on `/find-a-store/test-ride`. Do not call `history.back()` when that would leave the site.
  - **Payload on the flag**: Shop name, the address parts, phone, email, coordinates, and the submitted model string. Cleared on close. Gone on refresh because the `reactive` object is rebuilt.
  - **Tests**: New sheet spec for named models vs "Any model", Call vs Email at the desktop mixin, hidden Call when phone is empty, and `mailto` with no body. The later-visit check left the story on 22 Oct 2026, so the spec does not include it. `StoreFinderBTRF.spec.ts` and `StoreFinderDetails.spec.ts` stay green.
  - **Out of this story**: Shop email ([`BS-3805`](https://brompton.atlassian.net/browse/BS-3805)), customer acknowledgement ([`BS-3806`](https://brompton.atlassian.net/browse/BS-3806), parallel, not a code dependency), config catalogue ([`BS-3812`](https://brompton.atlassian.net/browse/BS-3812)), and the submission analytics event ([`BS-3813`](https://brompton.atlassian.net/browse/BS-3813)).
