<!--
Written by /sync-ticket on 2 Dec 2026 (grill D2a, D5, D5a). Rewritten on 3 Dec 2026 for grill D5b (Asitha Navaratne: the AC sentence wins, note the conflict on BS-3803).
Contract: the first four-backtick `markdown` fence is the copy-ready Jira comment, in plain English, with no file paths, variable names, or dev notes (the same rule as po-questions.md). Everything below the fence is internal.
This is a "tell", not a question: telling Product is required, a reply is not. But silence does NOT clear the gate. Only a Jira comment from Product, pasted by the developer into productConfirmation.ref, or the developer's own riskAcceptedBy, does. An agent never infers a confirmation from silence. One line per manifest.json acDeviations item that has no Product confirmation yet.
Jira is read-only for agents, so the developer posts the fence, then records the reply in manifest.json (productConfirmation.ref is the Jira comment id or link the developer points to, never inferred or invented by an agent).
Delete the file when every deviation is confirmed or risk-accepted.
-->
# `BS-3803`: Decisions for Product to Know About (`decisions-fyi.md`)

> **Copy block**: Copy **only** the fenced block below into a comment on **BS-3803** (not BS-3799). It records the sentence conflict Asitha asked to note, and the three places where the build goes beyond or differs from the ticket text.

---

## Copy-Ready Block for Jira

````markdown
## BS-3803: the "no stores within 300 miles" sentence, and two other build notes

Hi David, a few things to note before QA picks this up.

1. **No test ride store within 300 miles: the two sentences disagreed.** The BS-3799 acceptance criterion and prototype v1.8 give different messages for this screen:
   - Acceptance criterion: "No stores offer test rides within 300 miles of your entered location, please try an alternative location or contact your local Brompton dealer for assistance"
   - Prototype v1.8: "There are no stores offering test rides within 300 miles of your location. Find your nearest authorized dealer here or contact us for assistance." (with a Find a Store link and a chat link)

   After talking it through with Asitha, we are going with the acceptance criterion, word for word and with no links.
2. **What we kept from the prototype on that screen.** The criteria don't cover the rest of the screen, so we follow the prototype: a "No test ride stores nearby" card shows under the message, and on desktop the map is greyed out and can't be moved. On mobile there is no map. The message and the card text aren't in the translation sheet yet, so they show in English on every site. Could you add rows for them?
3. **Postcode not found.** The AC says the error comes from the VSF config. Translation sheet v1.9 marks that row "Language file/hardcode", so the message lives in the site's language files with your v1.9 translations: "We couldn't find that location. Please try another".
4. **Moving the map on a phone.** The AC says dragging pans the map. On desktop it does. On a phone, a one-finger swipe that starts on the map now scrolls the page, and two fingers move the map (Google shows a "use two fingers" hint). Without this, a customer scrolling down the form got stuck panning the map. Pinch, double-tap and the + and − buttons still work on a phone.

If any of this is wrong, please reply here by 2026-12-09; otherwise we build as described.
````

---

## Internal Notes (Do Not Copy into Jira)

- **V1 (AC3 copy source)**: grill D2a. The source is "Form translations v1.9.xlsx" row 25 on BS-3812 (David Tidy, 2 Dec 2026 10:14) and his reply comment 476638 at 14:39.
- **V2 (empty card and grey map around the AC sentence)**: grill D5 and D5b. The sentence itself now matches the BS-3799 AC (David Tidy, 22 Oct 2026 16:22, changelog 1187555), so it is no longer a deviation. What stays beyond the AC is the empty card and the grey, locked map from prototype v1.8 section 1.7 (`d5-empty-state-feasibility.md`). Asitha Navaratne (tech lead) settled the sentence with the developer on 3 Dec 2026; he is not Product, so V2 stays unconfirmed until David replies. QA hold: Udana Rathnayaka comment 474295 (18 Nov 2026) and Kamil Stepien comment 475383 (25 Nov 2026), both on BS-3799. BS-3799 contract C2 is back to "No Find a Store link".
- **Map height (grill D15, replaces D14, internal, not a deviation)**: from 1024px the map is always four store cards tall, even with fewer than four shops, and the no-store empty card matches it and shows the site map-marker icon. No acceptance criterion covers the map height or the icon, so it stays out of the Jira comment.
- **V3 (AC6 on phones)**: grill D16 (3 Dec 2026, mobile audit MS1), kept by the developer on 4 Dec 2026 when answering senior review blocker B1. Below 1024px `gestureHandling` is `cooperative`; from 1024px it stays `greedy`. Not confirmed by Product; risk accepted by the developer in chat on 4 Dec 2026.
- Reminder: the 3 Dec 2026 dashboard to-do "Tell David: BS-3803 no-store screen follows the prototype" is superseded by this comment.
