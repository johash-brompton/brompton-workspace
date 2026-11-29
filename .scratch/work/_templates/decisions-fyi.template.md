<!--
Written by /refine-story (Step 4) and kept current by /technical-analysis and /implement-ticket.
Contract: the first four-backtick `markdown` fence is the copy-ready Jira comment, in plain English, with no file paths, variable names, or dev notes (the same rule as po-questions.md). Everything below the fence is internal.
This is a "tell", not a question: telling Product is required, a reply is not. But silence does NOT clear the gate. Only a Jira comment from Product, pasted by the developer into productConfirmation.ref, or the developer's own riskAcceptedBy, does. An agent never infers a confirmation from silence. One line per manifest.json acDeviations item that has no Product confirmation yet.
Jira is read-only for agents, so the developer posts the fence, then records the reply in manifest.json (productConfirmation.ref is the Jira comment id or link the developer points to, never inferred or invented by an agent).
Delete the file when every deviation is confirmed or risk-accepted.
-->
# `<TICKET-ID>`: Decisions for Product to Know About (`decisions-fyi.md`)

> **Copy block**: Copy **only** the fenced block below into Jira. It tells Product where the build will differ from the acceptance criteria as written. It asks for nothing except a reply if we got it wrong.

---

## Copy-Ready Block for Jira

````markdown
## Where we are building something different from the acceptance criteria (<TICKET-ID>)

While refining <TICKET-ID> we settled a few points the acceptance criteria do not spell out, or spell out differently. They are listed here so nobody finds them for the first time in QA.

1. **<AC label>: "<the line as written>"**. We are building <what the customer sees instead>. We chose this because <one plain-English reason>.
2. ...

If that's wrong, please reply here by <date>; otherwise we build as described.
````

---

## Internal Notes (Do Not Copy into Jira)

### Where each item comes from
- **V1**: manifest.json `acDeviations` V1. Decided by `<who>` on `<date>` (`<grill-log.md decision, ladder rung 6 default, code convention, or default applied because Product did not reply>`).

### After Product replies
- Silence is not confirmation. Paste the Jira comment id or link of Product's reply into `acDeviations[].productConfirmation.ref` with the name and date, or set `riskAcceptedBy` yourself (developer only) if the ticket must move on without a reply.
