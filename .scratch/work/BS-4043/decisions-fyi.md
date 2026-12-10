<!--
Written by /refine-story (Step 4) and kept current by /technical-analysis and /implement-ticket.
Contract: the first four-backtick `markdown` fence is the copy-ready Jira comment, in plain English, with no file paths, variable names, or dev notes (the same rule as po-questions.md). Everything below the fence is internal.
This is a "tell", not a question: telling Product is required, a reply is not. Silence does NOT clear the gate; only a Jira comment from Product pasted by the developer into productConfirmation.ref, or the developer's own riskAcceptedBy, does.
Delete the file when every deviation is confirmed or risk-accepted.
-->
# `BS-4043`: Decisions for Product to Know About (`decisions-fyi.md`)

> **Copy block**: Copy **only** the fenced block below into Jira as a comment. It records four places where the build differs from the ticket text and one estimate change, and that the developer has accepted them. It asks Product for nothing.

---

## Copy-Ready Block for Jira

````markdown
## Accepted differences from the ticket text (BS-4043)

Four points in this upgrade differ from what the ticket spells out. All were settled during refinement and technical analysis and I have accepted them as the developer owning this security fix. They are written down here so nobody finds them for the first time in QA or in a later scan.

1. **Problem: "`svgo` 2.8.0 → 2.8.4"**. The project holds two copies of this library, not one, and the build upgrades both to the newest releases that fit (2.8.4 and 3.3.5). The same security advisories apply to both, so fixing only one would fail the re-scan.
2. **Acceptance criteria: "The brompton-vsf build and unit tests pass."** The build and tests are not enough on their own for this change, because neither starts the site or the developer tools that load the upgraded libraries. Before the pull request I will also start the production build and the developer setup, compare the generated stylesheets before and after, and check key storefront pages in a browser. The original per-fix text for `launch-editor` asked for a smoke test like this, and the combined ticket dropped it.
3. **Problem: "2 packages"**. The fixed `launch-editor` needs a newer `shell-quote`, so that library is upgraded too (1.8.1 to 1.12.0). This also closes the separate, higher-priority scan findings for `shell-quote`, which have no ticket of their own.
4. **Problem: "svgo, launch-editor"**. The small wrapper library that loads launch-editor (`launch-editor-middleware`) is upgraded too, so the lock itself refuses an older, vulnerable launch-editor if someone resolves a merge conflict the wrong way.

The estimate also rises from 1.5 to 2.5 story points to cover the extra checks. I have not edited the ticket's estimate field, so please change it if you agree.
````

---

## Internal Notes (Do Not Copy into Jira)

### Where each item comes from
- **V1**: manifest.json `acDeviations` V1. Decided by the developer on `2026-12-08` (`grill-log.md` D1).
- **V2**: manifest.json `acDeviations` V2. Decided by the developer on `2026-12-08` (`grill-log.md` D2).
- **V3**: manifest.json `acDeviations` V3. Decided by the developer on `2026-12-08` (`grill-log.md` D3).
- **V4**: manifest.json `acDeviations` V4. Decided by the developer on `2026-12-08` (`grill-log.md` D6).
- **Estimate**: `grill-log.md` D5. Not an acceptance criterion, so it has no `acDeviations` row.

### Status
- No item is Product-confirmed or risk-accepted yet. This is a security task and was never routed to Product (`grill-log.md` "Routed to Product: None"). The developer records `riskAcceptedBy` once they accept all three, or points `productConfirmation.ref` at a Jira comment.
