<!--
Written by /sync-ticket on 2026-12-03 from the template in .scratch/work/_templates/decisions-fyi.template.md.
Contract: the first four-backtick `markdown` fence is the copy-ready Jira comment, in plain English, with no file paths, variable names, or dev notes. Everything below the fence is internal.
This is a "tell", not a question: telling Product is required, a reply is not. Silence does NOT clear the gate. Only a Jira comment from Product, pasted by the developer into productConfirmation.ref, or the developer's own riskAcceptedBy, does.
Delete the file when every deviation is confirmed or risk-accepted.
-->
# `BS-3812`: Decisions for Product to Know About (`decisions-fyi.md`)

> **Copy block**: Copy **only** the fenced block below into Jira. It tells Product where the build will differ from the acceptance criteria as written. It asks for nothing except a reply if we got it wrong.

---

## Copy-Ready Block for Jira

````markdown
## Where we are building something different from the acceptance criteria (BS-3812)

David's translations sheet v1.9 (attached 2 Dec) says where each piece of test ride text lives. We are following it, which differs from the acceptance criteria wording in two places. They are listed here so nobody finds them for the first time in QA.

1. **Copy from config: "its copy comes from that storefront's config"**. The store, contact and confirmation headings, the field labels, the terms sentence and the Send Request button come from the website's translation files, in all seven languages, rather than the Bloomreach config. Content editors cannot change these words without a release. We chose this because the sheet marks every one of those rows "Language file/hardcode".
2. **Editable elements: "CTA labels (default "Test ride a Brompton"), bar copy"**. The call-to-action labels and the bar text will be set up in the Bloomreach Engage pop-up (weblayer), not in the website config. We chose this because the sheet marks those rows "Bloomreach CRM weblayer". The sheet has no wording for them yet, so we need that wording before those screens can be tested.

One small fix to the sheet: in rows 31 and 32 the Phone and Email values are swapped in every language. We will use each one for the right field.

If that's wrong, please reply here by 10 Dec 2026; otherwise we build as described.
````

---

## Internal Notes (Do Not Copy into Jira)

### Where each item comes from
- **V1**: manifest.json `acDeviations` V1. Decided by the developer on 2026-12-03 (`grill-log.md` G1 and G2): sheet v1.9 rows 22 to 35, 37 to 41 are `$t` keys in BS-3801, BS-3803, BS-3804, and BS-3807. BS-3803 already carries its own rows 23 to 27 as its deviation V1.
- **V2**: manifest.json `acDeviations` V2. Decided by the developer on 2026-12-03 (`grill-log.md` G3): sheet v1.9 rows 2 to 4 go to a Bloomreach Engage weblayer. Contract C2 names BS-3808 and BS-3811.
- The "missing key is logged" clause of acceptance criterion 3 was settled in sparring on 22 Nov 2026 (Q9) and stays a developer decision to raise, as `po-questions.md` records.

### After Product replies
- Silence is not confirmation. Paste the Jira comment id or link of Product's reply into `acDeviations[].productConfirmation.ref` with the name and date, or set `riskAcceptedBy` yourself (developer only) if the ticket must move on without a reply.
