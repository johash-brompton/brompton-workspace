<!--
Written by /refine-story (Step 4) and kept current by /technical-analysis and /implement-ticket.
Contract: the first four-backtick `markdown` fence is the copy-ready Jira comment, in plain English, with no file paths, variable names, or dev notes (the same rule as po-questions.md). Everything below the fence is internal.
This is a "tell", not a question: telling Product is required, a reply is not. Silence does NOT clear the gate; only a Jira comment from Product pasted by the developer into productConfirmation.ref, or the developer's own riskAcceptedBy, does.
Delete the file when every deviation is confirmed or risk-accepted.
-->
# `BS-4044`: Decisions for Product to Know About (`decisions-fyi.md`)

> **Copy block**: Copy **only** the fenced block below into Jira as a comment. It records one place where the build differs from the ticket text and that the developer has accepted it. It asks Product for nothing.

---

## Copy-Ready Block for Jira

````markdown
## Accepted difference from the ticket text (BS-4044)

One point in this upgrade differs from what the ticket spells out. It was settled during refinement and I have accepted it as the developer owning this security fix. It is written down here so nobody finds it for the first time in QA or in a later scan.

1. **Problem: "tmp 0.0.33 → 0.2.6 (P1, 1 finding)"**. The project holds two copies of this library, not one, and the same two security advisories apply to both. A third advisory, published after the ticket was written, applies to 0.2.6 and is fixed only from 0.2.7. The build therefore moves both copies to 0.2.7, so the re-scan lists nothing for this library.
````

---

## Internal Notes (Do Not Copy into Jira)

### Where each item comes from
- **V1**: manifest.json `acDeviations` V1. Decided by the developer on `2026-12-08` (`grill-log.md` D1).

### Status
- V1 is not Product-confirmed or risk-accepted yet. This is a security task and was never routed to Product (`grill-log.md` "Routed to Product: None"). The developer records `riskAcceptedBy` once they accept it, or points `productConfirmation.ref` at a Jira comment.
- `compression` 1.7.4 → 1.8.2 matches the ticket text, so it has no deviation row.
