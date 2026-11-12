# BS-3803 PO Questions

````markdown
Hi Sarah, we need one product decision from you on the test-ride store finder.

**Q:** Should the store finder hide shops that don't offer test rides, or show them greyed out?

**Option A (hide them)**: Customers see only the shops that offer test rides.

**Option B (grey them out)**: Customers still see every shop, and the greyed-out ones tell them which shops don't offer test rides.

**Why we need a decision**: The acceptance criteria say "show available stores" but don't say what happens to the other stores.

**Recommended fallback if we need to proceed before a decision**: Option A, because it's the simplest change and can be reversed easily.

**Your Answer**:
````

## Internal Engineering Evidence

- `getFilteredStores` — `composables/useStoreFinder/helpers/index.ts:59-119` @ `c95612fb` — returns all stores in radius.
- No test-ride flag exists on the store payload today; availability comes from `checkTestRidesAvailableAtStore`.
