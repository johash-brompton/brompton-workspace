# Proposals (awaiting developer approval)

Glossary terms and ADR drafts from this discussion. Nothing here is applied to `.wiki/` until the developer approves it.

## P1: Wiki exception to architecture invariant 6 (from Q5, BS-3801 N4)
- **Kind**: wiki exception note (not an ADR: it is easy to reverse).
- **Where**: the architecture invariants page that holds invariant 6 (logging on market fallback), applied by `/stow-knowledge BS-3801`.
- **Text**: The test-ride page (`pages/TestRide/TestRide.vue:51-60`, BS-3801) falls back to English copy for a market without `testRideFormConfig` without logging, by the developer's recorded choice (BS-3801 spec Q9; review N4, 2026-11-23). Cite the file at the merged SHA.
