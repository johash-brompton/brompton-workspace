# BS-3803 Jira Technical Analysis

Target repository: brompton-vsf
Verified against: origin/dev @ c95612fb

````markdown
This story adds a test-ride filter to the store finder, so customers can see which shops offer test rides.

---

### composables/useStoreFinder/helpers/index.ts

- Currently **getFilteredStores** returns every store in the radius, so the *find-a-store* page shows shops that cannot offer test rides.
  - With the filter on, the page lists only the shops where a customer can book a test ride.
- The **getFilteredStores** helper can take an optional `testRideOnly` flag.
  - The default stays false, so existing callers keep their current behaviour.

### Randem Retail

- **Open choice**: whether to cache the availability response.
  - Caching could make the store finder faster.

**Dev Total SPs**: 3 — benchmarked against BS-3429 (5.5 SP — store finder map rebuild).
````
