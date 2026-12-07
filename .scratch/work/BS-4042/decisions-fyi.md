<!--
Written by /refine-story (Step 4) and kept current by /technical-analysis and /implement-ticket.
Contract: the first four-backtick `markdown` fence is the copy-ready Jira comment, in plain English, with no file paths, variable names, or dev notes (the same rule as po-questions.md). Everything below the fence is internal.
This is a "tell", not a question: telling Product is required, a reply is not. Silence does NOT clear the gate; only a Jira comment from Product pasted by the developer into productConfirmation.ref, or the developer's own riskAcceptedBy, does.
Delete the file when every deviation is confirmed or risk-accepted.
-->
# `BS-4042`: Decisions for Product to Know About (`decisions-fyi.md`)

> **Copy block**: Copy **only** the fenced block below into Jira as a comment. It records two places where the build differs from the ticket text and that the developer has accepted them. It asks Product for nothing.

---

## Copy-Ready Block for Jira

````markdown
## Accepted differences from the ticket text (BS-4042)

Two points in this upgrade differ from what the ticket spells out. Both were settled during refinement and I have accepted them as the developer owning this security fix. They are written down here so nobody finds them for the first time in QA or in a later scan.

1. **Problem: "brace-expansion 1.1.11 → 1.1.20"**. The project holds two copies of this library, not one, and the build upgrades both to the newest releases that fit (1.1.22 and 2.1.8). A security advisory published after the ticket was written is fixed only from 1.1.21, so stopping at 1.1.20 would fail the re-scan.
2. **Problem: "minimatch 3.0.8 → 3.1.4"**. The project holds five copies of this library, and the same advisories apply to all of them, so the build upgrades every copy to the newest release that fits (3.1.5, 5.1.9 and 9.0.9). Two further advisories on the 9.x copies are fixed only in a much newer major version. If the re-scan still lists them, I will record them as an accepted risk and say so here.
````

---

## Internal Notes (Do Not Copy into Jira)

### Where each item comes from
- **V1**: manifest.json `acDeviations` V1. Decided by the developer on `2026-12-07` (`grill-log.md` D1).
- **V2**: manifest.json `acDeviations` V2. Decided by the developer on `2026-12-07` (`grill-log.md` D1, D2).

### Status
- Neither item is Product-confirmed or risk-accepted yet. This is a security task and was never routed to Product (`grill-log.md` "Routed to Product: None"). The developer records `riskAcceptedBy` once they accept both, or points `productConfirmation.ref` at a Jira comment.
- A V3 (the two 9.x advisories fixed only in `minimatch` 11) is added by `/implement-ticket` only if the re-scan still lists them (`grill-log.md` D2).
