# BS-3800 — Grill Log

## Decided

### P1 — Junction label withdrawn: remove it if PR 1821 already shipped it? (raised in the Jira sync of 22 Nov 2026)

- **Trigger**: David Tidy crossed out the "Junction stores still identifiable" scenario on 19 Nov 2026 ("the store name is Brompton Junction and that is identity enough").
- **Evidence (3 Dec 2026)**: PR 1821 (`5c262cf7`, merged to `dev` on 11 Nov) changed only `composables/useStoreFinder/helpers/index.ts`, `composables/useStoreFinder/index.ts`, their two specs, and two deploy files. `StoreFinderResults.vue` on `origin/dev` @ `d685695f` has no Junction text. No label shipped, so there is nothing to remove.
- **Sizing answer**: Decided by developer in grill, 2026-12-03: Dev Total SPs 1.5 (the 0.5 UI line for the label is dropped). BS-3803 keeps 5.5 after taking the compare.

### D1 — Who builds the distance-then-name compare? (Jira sync, 3 Dec 2026)

- **Trigger**: PR 1821 sorts Find a Store by distance alone (`helpers/index.ts:87` @ `d685695f`), so AC4 (equal distances A to Z) is not met, and `compareStoresByDistanceThenName`, which BS-3803 consumed as `BS-3800#C1`, was never written.
- **Checked first**: Whether Randem already returns equal-distance shops in name order. A live read of the London Find a Store search on 3 Dec 2026 found six equal-distance pairs, and four were out of A to Z order (for example "JE James Barnsley" before "J E James Cycles Barnsley", visible on the page). Randem's order cannot stand in for AC4.
- **Answer**: Decided by developer in grill, 2026-12-03: BS-3803 builds the compare in `composables/useStoreFinder/helpers/nearestStoreOrder.ts` and provides it as `BS-3803#C4`. BS-3800's remaining work is a follow-up that wires it into `getFilteredStores` with the storefront locale, after BS-3803 merges.
