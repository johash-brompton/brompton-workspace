<!--
Written by /refine-story (Step 4) and kept current by /technical-analysis and /implement-ticket.
Contract: the first four-backtick `markdown` fence is the copy-ready Jira comment, in plain English, with no file paths, variable names, or dev notes (the same rule as po-questions.md). Everything below the fence is internal.
This is a "tell", not a question: telling Product is required, a reply is not. Silence does NOT clear the gate; only a Jira comment from Product pasted by the developer into productConfirmation.ref, or the developer's own riskAcceptedBy, does.
Delete the file when every deviation is confirmed or risk-accepted.
-->
# `BS-4048`: Decisions for Product to Know About (`decisions-fyi.md`)

> **Copy block**: Copy **only** the fenced block below into Jira as a comment. It records one place where the checks differ from the ticket text and that the developer has accepted it. It asks Product for nothing.

---

## Copy-Ready Block for Jira

````markdown
## Accepted difference from the ticket text (BS-4048)

One point in this upgrade is checked differently from how the ticket words it. It was settled during refinement and I have accepted it as the developer owning this security fix.

1. **"A smoke test of the affected pages or endpoints shows no change in behaviour."** No page or endpoint uses this library. It only runs in the build, the tests and the tool that rebuilds the site while a developer edits it. So the smoke test starts the site in development mode, saves a change to check it still rebuilds, and loads the home page once, instead of walking through storefront pages.
````

---

## Internal Notes (Do Not Copy into Jira)

### Where each item comes from
- **V1**: manifest.json `acDeviations` V1. Decided by the developer on `2026-12-15` (`grill-log.md` D2).

### Status
- V1 is not Product-confirmed or risk-accepted yet. This is a security task and was never routed to Product (`grill-log.md` "Routed to Product: None"). The developer records `riskAcceptedBy` once they accept it, or points `productConfirmation.ref` at a Jira comment.
- The version (2.3.2) and lockfile (`yarn.lock`) match the ticket text, so they have no deviation row.
