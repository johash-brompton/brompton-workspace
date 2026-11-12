## How to Defend This in Refinement

This is a store-finder change for the test-ride journey. It reuses `useStoreFinder` instead of adding a new composable, because that logic is already proven in use, which lowers the risk and gets the change out sooner. The filter lives in `composables/useStoreFinder/helpers/index.ts`, so shared callers such as `/find-a-store` keep their current behaviour and the existing tests still apply.

We rejected calling Randem Retail directly from the page. That would duplicate the availability check, give the page a second source of truth, and make caching harder. The endpoint's 300-mile radius limit stays a hard constraint either way, because no filtering on our side can get around it.
