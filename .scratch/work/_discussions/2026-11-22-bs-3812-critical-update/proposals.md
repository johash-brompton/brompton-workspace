# Proposals (awaiting developer approval)

## ADR draft: Test ride copy follows the house config pattern (from Q3, Q9)

**Decision:** The Bloomreach field group `VueStorefrontTestRideFormConfig` (delivered as `testRideFormConfig`) is the contract for test ride copy. Each ticket that builds a test ride screen wires the fields it shows: the interface, store field, `load()` line and mock, with an inline `||` fallback in the component, as BS-498, BS-1134, BS-1367 and BS-1519 did.
**Alternative rejected:** BS-3812's 38-key `testRideConfig` catalogue behind a shared `useTestRideCopy()` reader that logs blank fields. It would have meant reshaping finished CMS work and adding an abstraction the team has never used.
**Trade-off:** blank fields fall back silently, and copy without a field can't be edited per market until Asitha adds one.

## Glossary proposal: Test Ride Form Config

**Test Ride Form Config**: the Bloomreach field group (`VueStorefrontTestRideFormConfig`, delivered as `testRideFormConfig`) inside each market's `vue-storefront/config` document that holds the editable test ride copy. Its "Inline Card" fields hold the request page's heading and intro, not the article card.
_Avoid_: `testRideConfig` (the abandoned BS-3812 catalogue name).
