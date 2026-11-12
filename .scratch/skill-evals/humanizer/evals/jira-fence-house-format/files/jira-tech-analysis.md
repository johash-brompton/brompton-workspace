# BS-3803 Jira Technical Analysis

Target repository: brompton-vsf
Verified against: origin/dev @ c95612fb

````markdown
This story adds a test-ride filter to the store finder — a seamless enhancement that empowers customers to find the perfect store.

---

### composables/useStoreFinder/helpers/index.ts

- Currently **getFilteredStores** returns every store in the radius, so the *find-a-store* page shows shops that cannot offer test rides.
  - This is not just a filtering change, but a fundamental shift in how we surface availability — ensuring customers are never disappointed.
- The **getFilteredStores** helper can take an optional `testRideOnly` flag.
  - Importantly, the default stays false, so existing callers remain completely unaffected, robust, and fully backward-compatible.

### Randem Retail

- **Open choice**: whether to cache the availability response.
  - It's worth noting that caching could potentially improve performance significantly.

**Dev Total SPs**: 3 — benchmarked against BS-3429 (5.5 SP — store finder map rebuild).
````
