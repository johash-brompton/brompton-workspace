# BS-3803 PO Questions

````markdown
Hi Sarah, we need one decision from you on the test-ride store finder before we can finish this story.

**Q:** Should the store finder hide shops that don't offer test rides, or show them greyed out?

**Option A (hide them)**: Customers only see the shops where they can book a test ride, so the list and map are shorter and easier to scan.

**Option B (grey them out)**: Customers still see every shop nearby, with the ones that don't offer test rides marked as unavailable. They can tell a shop exists even if they can't book a ride there.

**Why we need a decision**: The acceptance criteria say "show available stores" but don't say what should happen to the other stores. Either choice changes what customers see, so we'd rather not guess.

**Recommended fallback if we need to proceed before a decision**: Option A. It's the simplest change and easy to reverse later.

**Your Answer**:
````

## Internal Engineering Evidence

- `getFilteredStores` — `composables/useStoreFinder/helpers/index.ts:59-119` @ `c95612fb` — returns all stores in radius.
- No test-ride flag exists on the store payload today; availability comes from `checkTestRidesAvailableAtStore`.
