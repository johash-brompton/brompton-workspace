# BS-3800 — Product Owner Questions (`po-questions.md`)

> **Dashboard Copy Block**: No open Product Owner questions. Dave confirmed nearest-first on Find a Store (22 Oct 2026). Optional Jira comment below records the decision for the ticket history.

---

## Copy-Ready Block for Jira / Product Owner (Optional confirmation note)

````markdown
## BS-3800 — Find a Store sort order (confirmed)

Thanks Dave — noted for the team:

- **Find a Store** lists the **nearest shop first** (Junction shops are **not** pinned above closer retailers).
- When two shops are the **same distance**, order is **alphabetical by shop name** (A–Z).
- The **test ride form** uses the same nearest-first, then name rule for participating shops.

We will implement against this and update the Technical Analysis estimate to include the shared Find a Store list change.
````

---

## Internal Engineering Evidence & Fallback Notes (Do Not Copy into Jira)

### Resolution (was Question 1 — Find a Store order)

- **Product answer**: Dave — nearest shops first instead of Junction shops; more convenient when Junction stores are far away; equal distance → alphabetical by store name.
- **Maps to**: Option A in the prior either/or. Overrides the 9 Oct story note that said not to change Find a Store behaviour.
- **Implementation**: In `getFilteredStores`, replace Junction-first All Stores sort and the separate Junction-filter distance sort with one `compareStoresByDistanceThenName` pass for every filter. Update `helpers.spec.ts:216-227` and `useStoreFinder.spec.ts:257-289`. Pass storefront locale from `useStoreFinder`.
- **Still Bucket A (never asked)**: Pin location, form pre-select, label phrase "Brompton Junction Store", GeoIP/postcode owned by BS-3803, participating list owned by BS-3799.

### Why Bucket A Items Were Filtered Out (Not Asked Above)

- **Where the pin lives**: All Stores branch of `getFilteredStores` in `brompton-vsf/composables/useStoreFinder/helpers/index.ts:90-103`. Removed when implementing Dave's answer.
- **Form nearest-first and pre-select**: AC1. BS-3803 owns the place. Product confirmed browser permission prompt on 15 Oct 2026.
- **Label**: Use "Brompton Junction Store" on finder row and form card (`assets/index.ts:186`).
- **Tie-break**: AC4 — distance then `storeName` via locale on form and Find a Store.
