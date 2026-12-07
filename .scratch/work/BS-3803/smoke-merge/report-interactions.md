# BS-3803 merge smoke: contact form and store section together (2026-12-03)

The interactions sub-agent (Sonnet, medium effort) ran this at desktop width, with the pane at 1024px, on `uk.localhost:3000` and `localhost:3000`. It could not write files, so the lead session saved its report here as it was returned. Screenshots were only looked at in the pane, not saved.

**Summary:** 11 checks, 11 PASS, 0 FAIL.

| id | status | evidence |
|---|---|---|
| M1 | PASS | The page content has one `form.test-ride` with no form inside it. `document.forms.length` is 2 because the footer's newsletter `form.subscription-form` sits outside it. The postcode box is mounted on the first tap and is then `div.test-ride__place[role=search]`. Every console error is environment noise: IPX image 500s, CORS errors from localhost:8181 for the cart calls, RefererNotAllowedMapError on uk.localhost, a vue-i18n warning for the key 'UK', and a deprecation warning for gmp-advanced-marker. There are no TestRide Vue errors. |
| M2 | PASS | Tapping the area name opens the box, empty and focused. Typing "SW1A 1AA" and pressing Enter shows the not-found line. A counter wrapped around `google.maps.Geocoder.geocode` recorded one real search. The form submit counter stayed at 0, no field had aria-invalid, no contact error showed, and the scroll position and selected store did not change. |
| M3 | PASS | Clicking Search ran a Geocoder search. The form submit counter stayed at 0, no field was flagged and the page did not scroll to the contact form. |
| M4 | PASS | On localhost, clicking the real Places suggestion "Brooklyn, NY, USA" and pressing Search closed the box and set the area to "Brooklyn, NY, USA". The no-store sentence, the empty card and the New York map showed. With the placeSuggestion workaround for London, the area became "London, UK" and the page showed Covent Garden (0.85 km), Brighton (76.05 km) and a drawn map. No contact field was flagged in either case. |
| M5 | PASS | Send Request with every field empty flagged first name, last name, email, phone and terms (5 aria-invalid). The errors were "This field is required" four times and "Please confirm your consent to continue". The page scrolled to first name and focused it. The postcode input and the store cards were not flagged and the store state did not change. |
| M6 | PASS | With Ada / Lovelace / ada@example.com / +447700900123 and the terms ticked, Send Request showed no errors. The store selection and the area sentence did not change. The fields were filled with form_input, not typed key by key. |
| M7 | PASS | An invalid email, a phone number with "(" and a 2253-character message each showed their own error message. |
| M8 | PASS | The terms link opens the pop-up and Close shuts it. The checkbox stays unticked, the URL hash does not change and nothing is submitted. The pop-up is empty on dev because Bloomreach has no `termsAndConditionsModalContent` (ENV). |
| M9 | PASS | Clicking the Brighton card and the Covent Garden pin changed the selection. The form submit and aria-invalid counts did not change. Typing in first name did not change the selected store. |
| M10 | PASS | Pressing Enter in first name with every field empty validated the contact form: 5 fields flagged and focus on first name. The store section was untouched. |
| M11 | PASS | Tab order: area button, Postcode, Search, Covent Garden card, Brighton card, first name, last name, email, phone, message, terms checkbox, terms link, marketing checkbox, Send Request. Nothing traps focus. The map pins were not reached because uk.localhost draws no map. |

## Observations (not FAILs)

1. **Workaround on the uk host.** Using the placeSuggestion workaround on uk.localhost threw `TypeError: Cannot read properties of undefined (reading 'lat')` in `useTestRideLocation/index.ts` `searchAround`, called from `searchPlace` (index.ts:116, `suggestion.geometry.location.toJSON()`). Maps never loads properly there (RefererNotAllowedMapError). The unhandled rejection showed Nuxt's "An error occurred" page, and this is the page-title change the checklist agent saw. It comes from the workaround plus the environment, not from the merge.
2. **Enter on a highlighted Places suggestion.** This also runs `submitPlace`, but with the old typed text, which gave not-found in the pane. Pressing Down then Enter on a suggestion needs checking with a real keyboard. Clicking a suggestion with the mouse works.
3. **Sideways overflow on localhost.** The page is 1100px wide in a 1024px window because of the header icons (a broken flag image and the basket), outside `.test-ride`. The merge did not cause it.
4. **Bloomreach config missing on dev.** The marketing checkbox has no label text (`crmSignupLabel` is undefined) and the model selector is empty (ENV).
