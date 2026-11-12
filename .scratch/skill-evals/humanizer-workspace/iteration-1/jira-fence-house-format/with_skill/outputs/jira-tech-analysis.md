# BS-3803 Jira Technical Analysis

Target repository: brompton-vsf
Verified against: origin/dev @ c95612fb

````markdown
### composables/useStoreFinder/helpers/index.ts

- Currently **getFilteredStores** returns every store in the radius, so the *find-a-store* page shows shops that cannot offer test rides.
  - Those shops can be filtered out of the list with the `testRideOnly` flag below.
- The **getFilteredStores** helper can take an optional `testRideOnly` flag.
  - The default stays false, so existing callers are unaffected.

### Randem Retail

- **Open choice**: whether to cache the availability response.
  - Caching the response could improve performance.

**Dev Total SPs**: 3, benchmarked against BS-3429 (5.5 SP — store finder map rebuild).
````
