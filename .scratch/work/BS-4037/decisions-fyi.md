<!--
Written by /refine-story (Step 4) and kept current by /technical-analysis and /implement-ticket.
Contract: the first four-backtick `markdown` fence is the copy-ready Jira comment, in plain English, with no file paths, variable names, or dev notes (the same rule as po-questions.md). Everything below the fence is internal.
This is a "tell", not a question: telling Product is required, a reply is not. But silence does NOT clear the gate. Only a Jira comment from Product, pasted by the developer into productConfirmation.ref, or the developer's own riskAcceptedBy, does. An agent never infers a confirmation from silence. One line per manifest.json acDeviations item that has no Product confirmation yet.
Jira is read-only for agents, so the developer posts the fence, then records the reply in manifest.json (productConfirmation.ref is the Jira comment id or link the developer points to, never inferred or invented by an agent).
Delete the file when every deviation is confirmed or risk-accepted.
-->
# `BS-4037`: Decisions for Product to Know About (`decisions-fyi.md`)

> **Copy block**: Copy **only** the fenced block below into Jira as a comment. It records two places where the build differs from the ticket text and that the developer has accepted them. It asks Product for nothing.

---

## Copy-Ready Block for Jira

````markdown
## Accepted differences from the ticket text (BS-4037)

Two points in this upgrade differ from what the ticket spells out. Both were settled during refinement and I have accepted them as the developer owning this security fix. They are written down here so nobody finds them for the first time in QA or in a later scan.

1. **Problem: "pbkdf2 3.1.2 → 3.1.3" and "cipher-base 1.0.4 → 1.0.5"**. The build installs newer patch releases, pbkdf2 3.1.7 and cipher-base 1.0.7. They fix the same advisories and one later pbkdf2 advisory, and the older 3.1.3 release would have brought back duplicate, older copies of two other cryptography libraries.
2. **AC1: "lists every finding of dep:pbkdf2, dep:cipher-base, dep:elliptic, dep:sha.js as fixed"**. Every high-priority finding in those four groups is fixed. One separate low-rated elliptic advisory, CVE-2025-14505, still appears in the scan because nobody has released a fix for it yet. It is accepted as a known risk, and we will move to the fixed elliptic version as soon as one exists.
````

---

## Internal Notes (Do Not Copy into Jira)

### Where each item comes from
- **V1**: manifest.json `acDeviations` V1. Decided by the developer on `2026-12-01` (`grill-log.md` D2).
- **V2**: manifest.json `acDeviations` V2. Decided by the developer on `2026-12-01` (`grill-log.md` D3).

### Status
- Both items are risk-accepted by the developer (Johash Perera, 2026-12-01) in `manifest.json` `acDeviations[].riskAcceptedBy`, so the AC-deviation gate is satisfied without a Product reply. This is a security task and was never routed to Product (`grill-log.md` "Routed to Product: None").
- The file is kept, against the template default of deleting it, because the developer wants the Jira note posted. Delete it after the comment is on Jira.
