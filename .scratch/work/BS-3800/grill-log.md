# BS-3800 — Grill Log

## Pending (no developer present)

### P1 — Junction label withdrawn: remove it if PR 1821 already shipped it? (Jira sync, 22 Nov 2026)

- **Trigger**: David Tidy crossed out the "Junction stores still identifiable" scenario on 19 Nov 2026 ("the store name is Brompton Junction and that is identity enough"). The acceptance criteria are the requirement, so the docs now build no label.
- **Open decision (developer owns it)**: Jira shows Dev PR 1821 (10 Nov) merged to dev (11 Nov) and the story in "60. QA Test". If that PR rendered a "Brompton Junction Store" line on the Find a Store result row, someone must decide whether to remove it in a follow-up, or leave it. This sync did not open the code.
- **Recommended answer**: Check `StoreFinderResults.vue` and its spec on `origin/dev`. If the label shipped, remove it in a small follow-up, because the criteria no longer ask for it and QA tests the criteria. If it did not ship, nothing to do.
- **Also pending**: Dev Total SPs is still 2.0 with `uiAndSdkSp` 0.5, which was for the label. Recommended: re-size to 1.5 if the label never shipped and keep 2.0 if it must be removed.
- **Settled by nobody**: both stay open until the developer answers.
