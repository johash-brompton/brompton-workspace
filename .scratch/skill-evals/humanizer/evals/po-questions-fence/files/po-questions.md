# BS-3803 PO Questions

````markdown
Hi Sarah — great question set below! As we embark on this exciting journey to elevate the test-ride experience, we've identified one key decision that will shape the path forward.

**Q:** Should the store finder hide shops that don't offer test rides, or show them greyed out?

**Option A (hide them)**: This option delivers a clean, streamlined, and focused experience — customers see only what matters.

**Option B (grey them out)**: This option not only preserves transparency but also empowers customers to make informed choices.

**Why we need a decision**: The acceptance criteria say “show available stores” but don’t specify what happens to the rest — a crucial gap that could impact the customer journey.

**Recommended fallback if we need to proceed before a decision**: Option A, because it's the simplest change and can be reversed easily.

**Your Answer**:
````

## Internal Engineering Evidence

- `getFilteredStores` — `composables/useStoreFinder/helpers/index.ts:59-119` @ `c95612fb` — returns all stores in radius.
- No test-ride flag exists on the store payload today; availability comes from `checkTestRidesAvailableAtStore`.
