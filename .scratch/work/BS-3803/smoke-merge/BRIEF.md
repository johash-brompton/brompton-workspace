# BS-3803 merge smoke — shared brief (2026-12-03)

## What changed and why you are smoking it

`brompton-vsf` branch `feature/BS-3803-test-ride-store-selection` has an **uncommitted merge of `origin/dev` @ 7c9c5783** ("Added contact form (#1837)"). Dev turned the whole `/find-a-store/test-ride` page into one `<form>` (vee-validate `ValidationObserver`: first name, last name, email, phone, optional message, terms checkbox + terms modal, marketing checkbox, Send Request = `type="submit"`, invalid fields get `aria-invalid="true"` and the page scrolls to the first one).

BS-3803 adds the "closest store" section (area sentence → tap → Postcode box with Places suggestions → Search; store cards + Google map; no-store and not-found messages). The merge resolution changed the Postcode box from its own `<form>` to `<div role="search" class="test-ride__place">`: the Search button is now `type="button"` with `@click="submitPlace"`, and the input has `@keydown.enter.prevent="submitPlace"`. A form inside a form would have made Search/Enter submit the contact form.

Code: `brompton-vsf/pages/TestRide/TestRide.vue`, `TestRide.scss`, components under `brompton-vsf/components/brompton/molecules/TestRideStoreList|TestRideStoreMap|TestRideTermsModal`. The original BS-3803 checklist is `.scratch/work/BS-3803/manual-test-checklist.json` (read it; do not edit it).

## Server

A dev server is already running on port 3000 (vsf-channels settings, UK channel). **Never start, stop or restart a server.** Pages:
- `http://uk.localhost:3000/find-a-store/test-ride` — UK channel (London default area). Map gets `RefererNotAllowedMapError` on this host; that is a known env limit.
- `http://localhost:3000/find-a-store/test-ride` — map draws here, but this host is the US shop (New York default, US autocomplete).

## Known environment limits (record as SKIPPED/ENV, not as bugs)

- The dev Maps key has **no Geocoding API**: a typed postcode with no picked suggestion always comes back not found. Picking a Places suggestion works. Workaround that works: in the page, set the TestRide component's `placeSuggestion` to a PlaceResult with `geometry.location = new google.maps.LatLng(51.5072, -0.1276)` and press the real Search button.
- Randem dev has only two participating shops near London (Covent Garden, Brighton) and none near New York, so "Load more stores" cannot be seen.
- The browser pane always denies geolocation.
- The pane runs at device pixel ratio 1.5: check the last phone width at **1022px**, not 1023px.

## Rules

- Read-only on product code. Do not edit any file under `brompton-vsf*`, `brompton-cornerstone`, `brompton-integrations`, and do not run git commands that change anything.
- Use the built-in browser (`mcp__Claude_Browser__*`). **Open your own tab with `tabs_create` and pass its `tabId` on every call**, because other agents share the pane. Do not close tabs you did not open. If you resize, use `resize_window` with your `tabId` and reset to `preset: "desktop"` when done.
- `javascript_tool` is for inspection only (reading DOM, computed styles, vm state, the placeSuggestion workaround above). Never use it to fake a result you are meant to observe.
- Do not submit anything to a real external service. Send Request has no request wired yet (TODO in code); pressing it only validates.
- Take a screenshot as proof for every FAIL and for key PASSes; describe what you saw in words in the report.
- Write **only** your report file named in your task. Each check: id, steps, expected, what you saw, status `PASS | FAIL | SKIPPED (reason) | BLOCKED (reason)`. For a FAIL, add the console errors and a probable cause with `file:line` if you can find it by reading the code.
- Final message back: a summary of at most 15 lines with counts and every FAIL.
