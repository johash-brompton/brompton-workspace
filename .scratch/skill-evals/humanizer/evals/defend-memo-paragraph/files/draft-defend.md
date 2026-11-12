## How to Defend This in Refinement

In today's fast-moving e-commerce landscape, this isn't just a store-finder tweak — it's a pivotal step toward a seamless, customer-centric test-ride journey. By reusing `useStoreFinder` rather than building a new composable, we leverage battle-tested logic, reduce risk, and accelerate delivery. The filter lives in `composables/useStoreFinder/helpers/index.ts`, so `/find-a-store` keeps its current behaviour.

Crucially, we rejected calling Randem Retail directly from the page. Why? Because it would duplicate the availability check, introduce a second source of truth, and complicate caching. The 300-mile radius limit of the endpoint remains a hard constraint — one that no amount of clever filtering can overcome.

**Key takeaway:** this approach protects shared callers, honours existing tests, and sets the stage for future enhancements. Ultimately, it's simple, safe, and scalable.
