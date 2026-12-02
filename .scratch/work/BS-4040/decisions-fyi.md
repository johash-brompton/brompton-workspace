<!--
Written by /refine-story (Step 4) and kept current by /technical-analysis and /implement-ticket.
Contract: the first four-backtick `markdown` fence is the copy-ready Jira comment, in plain English, with no file paths, variable names, or dev notes (the same rule as po-questions.md). Everything below the fence is internal.
This is a "tell", not a question: telling Product is required, a reply is not. But silence does NOT clear the gate. Only a Jira comment from Product, pasted by the developer into productConfirmation.ref, or the developer's own riskAcceptedBy, does. An agent never infers a confirmation from silence. One line per manifest.json acDeviations item that has no Product confirmation yet.
Jira is read-only for agents, so the developer posts the fence, then records the reply in manifest.json (productConfirmation.ref is the Jira comment id or link the developer points to, never inferred or invented by an agent).
Delete the file when every deviation is confirmed or risk-accepted.
-->
# `BS-4040`: Decisions for Product to Know About (`decisions-fyi.md`)

> **Copy block**: Copy **only** the fenced block below into Jira. It tells Product where the build will differ from the acceptance criteria as written. It asks for nothing except a reply if we got it wrong.

---

## Copy-Ready Block for Jira

````markdown
## Where we are building something different from the acceptance criteria (BS-4040)

While refining BS-4040 we settled two version numbers that differ from the ticket text. They are listed here so nobody finds them for the first time in QA or in a later scan.

1. **Problem: "node-forge 1.3.1 → 1.4.1"**. We are installing node-forge 1.4.4 instead. Since the ticket was written, five more security advisories have been published that 1.4.1 does not fix and 1.4.4 does, so stopping at 1.4.1 would leave the scan failing.
2. **Problem: "sharp 0.30.7 → 0.35.5"**. We are installing sharp 0.35.6 instead. It is a bug-fix release on top of 0.35.5 that also fixes a problem reading some PNG images, and it clears the same four advisories.

If that's wrong, please reply here by 2026-12-09; otherwise we build as described.
````

---

## Internal Notes (Do Not Copy into Jira)

### Where each item comes from
- **V1**: manifest.json `acDeviations` V1. Decided by the developer (Johash Perera) on `2026-12-02` (`grill-log.md` D1; evidence `research-node-forge.md`).
- **V3**: manifest.json `acDeviations` V3. Decided by the developer (Johash Perera) on `2026-12-02` (`grill-log.md` D2; evidence `research-sharp.md`). V2 is reserved by grill D4 for a scanner finding with no fixed version, and is added by `/implement-ticket` only if the re-scan shows one.

### After Product replies
- Silence is not confirmation. Paste the Jira comment id or link of Product's reply into `acDeviations[].productConfirmation.ref` with the name and date, or set `riskAcceptedBy` yourself (developer only) if the ticket must move on without a reply.
