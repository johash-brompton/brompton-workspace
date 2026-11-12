## How to Defend This in Refinement

We reuse `useStoreFinder` instead of writing a new composable, because its store logic is already in use and covered by tests. The new filter goes in `composables/useStoreFinder/helpers/index.ts`, and `/find-a-store` keeps its current behaviour.

We considered having the page call Randem Retail directly and rejected it. Randem Retail is the dealer and inventory API that supplies the shop list for Find a Store and the test ride overlay. Calling it from the page would run the availability check a second time, give us two sources of truth for which shops are available, and make caching harder.

The endpoint only searches a 300-mile radius. That limit stays in place whatever we do, and no filtering on our side can work around it.

If someone asks why this design is safe: the shared callers keep working and the existing tests stay as they are.
