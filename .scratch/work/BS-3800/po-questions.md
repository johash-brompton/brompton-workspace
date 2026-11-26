# BS-3800 — Product Owner Questions (`po-questions.md`)

> **Dashboard Copy Block**: No open Product Owner questions. The fenced sentence says the decision is closed.

---

## Copy-Ready Block for Jira / Product Owner

````markdown
No product decision is open on BS-3800.
````

---

## Internal Engineering Evidence & Fallback Notes (Do Not Copy into Jira)

### Resolution (was Question 1 — Find a Store order)

- **Product answer**: Dave — nearest shops first instead of Junction shops; more convenient when Junction stores are far away; equal distance → alphabetical by store name.
- **Corroborated in Jira (4 Nov 2026)**: David Tidy on BS-3798 — the Junction pinning has been requested to be removed. Asitha Navaratne said the same on BS-3800 on 21 Oct 2026.
- **Maps to**: Option A in the prior either/or. Overrides the 9 Oct story note that said not to change Find a Store behaviour.
- **Implementation**: In `getFilteredStores`, replace Junction-first All Stores sort and the separate Junction-filter distance sort with one `compareStoresByDistanceThenName` pass for every filter. Update `helpers.spec.ts:216-227` and `useStoreFinder.spec.ts:257-289`. Pass storefront locale from `useStoreFinder`.
- **Still Bucket A (never asked)**: Pin location, form pre-select (David Tidy confirmed it on 19 Nov 2026), GeoIP/postcode owned by BS-3803, participating list owned by BS-3799.
- **Label withdrawn (22 Nov 2026 sync)**: David Tidy crossed out the Junction label scenario on 19 Nov 2026. No label is built, so there is no wording question.

### Why Bucket A Items Were Filtered Out (Not Asked Above)

- **Where the pin lives**: All Stores branch of `getFilteredStores` in `brompton-vsf/composables/useStoreFinder/helpers/index.ts:90-103`. Removed when implementing Dave's answer.
- **Form nearest-first and pre-select**: AC1. BS-3803 owns the place. Product confirmed browser permission prompt on 15 Oct 2026.
- **Label**: Withdrawn by Product on 19 Nov 2026. Nothing to build.
- **Tie-break**: AC4 — distance then `storeName` via locale on form and Find a Store.
