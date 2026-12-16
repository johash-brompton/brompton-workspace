<!--
Written by /refine-story (Step 4) and kept current by /technical-analysis and /implement-ticket.
Contract: the first four-backtick `markdown` fence is the copy-ready Jira comment, in plain English, with no file paths, variable names, or dev notes (the same rule as po-questions.md). Everything below the fence is internal.
This is a "tell", not a question: telling Product is required, a reply is not. Silence does NOT clear the gate; only a Jira comment from Product pasted by the developer into productConfirmation.ref, or the developer's own riskAcceptedBy, does.
Delete the file when every deviation is confirmed or risk-accepted.
-->
# `BS-4048`: Decisions for Product to Know About (`decisions-fyi.md`)

> **Copy block**: Copy **only** the fenced block below into Jira as a comment. It records two places where the checks differ from the ticket text and that the developer has accepted them. It asks Product for nothing.

---

## Copy-Ready Block for Jira

````markdown
## Accepted difference from the ticket text (BS-4048)

Two points in this upgrade are checked differently from how the ticket words them. I settled the first during refinement and the second after the security re-scan, and I have accepted both as the developer owning this security fix.

1. **"A smoke test of the affected pages or endpoints shows no change in behaviour."** No page or endpoint uses this library. It only runs in the build, the tests and the tool that rebuilds the site while a developer edits it. So the smoke test starts the site in development mode, saves a change to check it still rebuilds, and loads the home page once, instead of walking through storefront pages.
2. **"`sec-baseline scan --only npm-audit,osv,trivy,yarn-audit --target brompton-vsf` lists SB-c7eb042d879d as fixed."** The website's own copy of the library is fixed, and the scan no longer reports it there. The scan still shows the same finding number, though, because the API layer keeps a second, development-only copy in its own lockfile, and the scan gives both copies one number. That second copy is already planned for a follow-up ticket, so the finding closes when that ticket lands.
````

---

## Internal Notes (Do Not Copy into Jira)

### Where each item comes from
- **V1**: manifest.json `acDeviations` V1. Decided by the developer on `2026-12-15` (`grill-log.md` D2).
- **V2**: manifest.json `acDeviations` V2. Decided by the developer on `2026-12-16` after re-scan run `20261216T075002Z` (`grill-log.md` D5).

### Status
- V1 and V2 were risk-accepted by the developer in the `/implement-ticket` chat on 2026-12-16 (`riskAcceptedBy` in `manifest.json`). Product has not confirmed them; a Jira reply can still be recorded in `productConfirmation.ref`.
- The version (2.3.2) and lockfile (`yarn.lock`) match the ticket text, so they have no deviation row. V2 covers only the scan wording: the finding ID is shared by both lockfiles.
