<!--
Written by /sync-ticket on 2 Dec 2026 (grill D2a, D5, D5a).
Contract: the first four-backtick `markdown` fence is the copy-ready Jira comment, in plain English, with no file paths, variable names, or dev notes (the same rule as po-questions.md). Everything below the fence is internal.
This is a "tell", not a question: telling Product is required, a reply is not. But silence does NOT clear the gate. Only a Jira comment from Product, pasted by the developer into productConfirmation.ref, or the developer's own riskAcceptedBy, does. An agent never infers a confirmation from silence. One line per manifest.json acDeviations item that has no Product confirmation yet.
Jira is read-only for agents, so the developer posts the fence, then records the reply in manifest.json (productConfirmation.ref is the Jira comment id or link the developer points to, never inferred or invented by an agent).
Delete the file when every deviation is confirmed or risk-accepted.
-->
# `BS-3803`: Decisions for Product to Know About (`decisions-fyi.md`)

> **Copy block**: Copy **only** the fenced block below into Jira. It tells Product where the build will differ from the acceptance criteria as written. It asks for nothing except a reply if we got it wrong.

---

## Copy-Ready Block for Jira

````markdown
## Where BS-3803 is built differently from the acceptance criteria

Hi David, two things will look different from the ticket text, so nobody meets them for the first time in QA.

1. **No test ride store within 300 miles.** We are building the screen from prototype v1.8 (section 1.7), not only the BS-3799 sentence:
   - The message uses the prototype's wording: "There are no stores offering test rides within 300 miles of your location. Find your nearest authorized dealer here or contact us for assistance."
   - The BS-3799 AC sentence ("No stores offer test rides within 300 miles of your entered location, please try an alternative location or contact your local Brompton dealer for assistance") is not used. QA testing that scenario on BS-3803 will see the prototype wording.
   - "nearest authorized dealer here" opens Find a Store, and "contact us" opens the customer service chat. If the chat hasn't loaded, that link is hidden.
   - The "No test ride stores nearby" card shows under the message. On desktop the map is greyed out and zoomed out; on mobile there is no map.
   - The card text and the new sentence aren't in the translation sheet yet, so they show in English on every site. Could you add rows for them?
   - The greyed-out Send Request button and the "None selected" desktop summary from the prototype are not part of BS-3803.
2. **Postcode not found.** The AC says the error comes from the VSF config. Translation sheet v1.9 marks that row "Language file/hardcode", so the message lives in the site's language files with your v1.9 translations: "We couldn't find that location. Please try another".

If that's wrong, please reply here by 2026-12-09; otherwise we build as described.
````

---

## Internal Notes (Do Not Copy into Jira)

- **V1 (AC3 copy source)**: grill D2a. The source is "Form translations v1.9.xlsx" row 25 on BS-3812 (David Tidy, 2 Dec 2026 10:14) and his reply comment 476638 at 14:39.
- **V2 (300-mile screen and wording)**: grill D5 and D5a. Evidence is in `d5-empty-state-feasibility.md`. The BS-3799 AC was added by David Tidy on 22 Oct 2026 at 16:22 (changelog 1187555). QA hold: Udana Rathnayaka comment 474295 (18 Nov 2026) and Kamil Stepien comment 475383 (25 Nov 2026), both on BS-3799. This also edits BS-3799 contract C2 ("No Find a Store link").
- Reminder: dashboard to-do for 3 Dec 2026, "Tell David: BS-3803 no-store screen follows the prototype".
