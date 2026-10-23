# Expanded-radius empty state — confirmed requirements (22 Oct 2026)

> **SUPERSEDED (23 Oct 2026 `/sync-ticket BS-3799`)**: David Tidy edited BS-3799 acceptance criteria at 16:22 BST on 22 Oct 2026, after this note was saved (13:17 IST / 08:47 BST). The new scenario "No participating stores within 300 miles" shows one fixed message and runs no wider search. Do not build the 600-mile pass, the wider-search loading line, or the "outside your search radius" line unless Product adds them to Jira. BS-3803 and BS-3812 still cite this note and need `/sync-ticket`.

**Status**: Engineering capture from Johash Perera (chat). Supersedes the **local-empty-only** UX David Tidy confirmed on **21 Oct 2026** for BS-3799 AC4 / BS-3798 question 4, until Product records the change in Jira.

**Scope**: `/find-a-store/test-ride` only. Find a Store behaviour is unchanged.

**Stories**: [BS-3799](https://brompton.atlassian.net/browse/BS-3799) (search orchestration + participating filter), [BS-3803](https://brompton.atlassian.net/browse/BS-3803) (Closest store UI, map, selection), [BS-3812](https://brompton.atlassian.net/browse/BS-3812) (Bloomreach VSF config copy).

---

## User journey (authoritative)

1. Customer opens the test ride request page (`/find-a-store/test-ride`).
2. Customer **allows** location access. The site searches for **participating** shops within **300 miles** of that point.
3. The 300-mile participating list is **empty**.
4. **Behind the scenes**, the site immediately runs a **wider** nearby search (cap **600 miles**, same participating rules). While this runs, the customer sees a **config line** that a wider search is in progress **plus** the **usual loader** (**BS-3812** + **BS-3803**).
5. When the wider search **finishes with one or more** participating shops, the site shows **all of the following together**:
   - Primary empty-area message (config), e.g. **“No test ride shops available in your area.”**
   - Informational line (config) that the **listed shops come from the wider search** and are **outside the original (300-mile) search radius**.
   - The **shop cards and map** (same components as the normal path), populated from the wider search results, nearest-first (**BS-3800** sort). Shops may be **cross-border**. All shown shops are **selectable and bookable**.
   - **Invitation** to try a **different postcode or area** (config).
6. **Card count rules** (unchanged from 22 Oct chat): show up to **4** cards initially; **Load more** only when there are **more than four** participating shops; if there are **1–3** shops, show them all with **no** Load more.
7. When the wider search **finishes with zero** participating shops (including at the **600-mile** cap), the site shows **only**:
   - The **no shops in your area** message (same or aligned primary empty copy as step 5).
   - The **try a different postcode or area** invitation.
   - **No** shop cards, **no** “outside your search radius” results line (nothing to explain).

If the **300-mile** participating search is **not** empty, behaviour stays the existing **BS-3803** path (no wider search, no expanded messaging).

---

## Config keys (BS-3812 — names TBD in spec)

| Purpose | When shown |
|---------|------------|
| Wider search in progress | During step 4 (with loader) |
| No test ride shops in your area | Step 5 and step 7 |
| Wider results are outside your search radius | Step 5 only (when cards shown) |
| Try a different postcode or area | Step 5 and step 7 |
| Expanded section heading (if distinct from above) | Step 5 — align with design; may merge with “outside radius” line |

Optional: **Find a Store** link — not in the 22 Oct journey; add only if Product asks.

---

## Search rules (engineering)

| Pass | Radius | When |
|------|--------|------|
| Local | **300 mi** | Every resolved customer location |
| Expanded | **600 mi** max | Only when local **participating** list is empty |

- Participating filter unchanged: test ride flag, show-email flag, non-empty email; log exclusions without PII (**BS-3799**).
- Default implementation: one follow-up call at **600 mi** when 300-mile participating list is empty (no intermediate radii unless Product changes this).

---

## Story ownership

| Story | Responsibility |
|-------|----------------|
| **BS-3799** | 300-mile participating fetch; trigger 600-mile fetch when empty; return sorted list + `{ phase: 'local' \| 'expanded' \| 'none' }` for UI. |
| **BS-3803** | Loader + wider-search config line during expansion; stacked messages + cards + map on success; message + invitation only on total failure; Load more rules. |
| **BS-3812** | All customer-facing strings above. |

---

## Jira follow-up

- Update AC / UI notes on **BS-3799**, **BS-3803**, **BS-3812**; align epic **BS-3798** assumption A4.
- Re-estimate **BS-3799** and **BS-3803** for second Randem call, loading state, and extra config keys.
- Product comment on Jira still recommended to supersede David 21 Oct empty-state comment.
