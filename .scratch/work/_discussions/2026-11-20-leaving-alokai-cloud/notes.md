---
title: Leaving Alokai Cloud (what to bring to Brompton today, then the wider path)
status: open
created: 2026-11-20
lastTouched: 2026-11-20
sessions: []
openQuestions: 6
---

## Idea

Brompton pays Alokai Cloud £32,000 a year (term ends 31 March 2027) and the team wants to host the storefront itself on Azure. The solution architect wrote the handoff in `.scratch/work/alokai-handoff-2026-11-16/` and meets Brompton today (Fri 20 Nov 2026) about it. The developer is continuing from his work, still in the discussion phase. The solution architect has asked: do we have contractual or legal questions to put to Brompton at that meeting? This discussion settles which questions go to Brompton today, and then the wider path (clean-room approach, spike code, Option B sizing) as time allows.

Who holds the contract: Brompton is the Alokai customer and holds the agreement. Clause 2.2 also binds a "Contractor", so the delivery team (agency side) is bound too. The delivery team has seen only clause 2.2(a)-(d).

## Open questions

| Q | Title | Depends on | Settled by |
|---|---|---|---|
| Q3 | Which risk-framed questions go to Brompton today (short list) | Q2 | Developer |
| Q4 | Do we disclose the January 2026 package reading and October 2026 black-box run to Brompton today | Q3 | Developer |
| Q5 | Who is asked for what by when (owner and date per question) | Q3 | Developer |
| Q6 | Clean-room: who writes the remaining 26 methods | Q4 | Developer |
| Q7 | Spike code: commit to a branch, keep uncommitted, or delete | Q6 | Developer |
| Q8 | Option B sizing spike and the security housekeeping owners | Q5 | Developer |

## Settled

**Q1 — Confirm the idea.** Developer's answer: "We are still in the discussion phase. The solution architect has a meeting with Brompton today regarding this. The provided documents were by him, so I'm continuing from there. He is asking whether we have contractual or legal questions that we need to present to Brompton at the meeting today." Confirmed reading: the immediate goal is a short list of contractual and legal questions for today's Brompton meeting; no decision between options is expected today. (2026-11-20)

**Q2 — Why we cannot ask for the agreement directly.** Developer's answer: "Because when we asked about it, the CTO of Brompton only sent the attached screenshot." Confirmed reading: the delivery team has already asked once; Brompton's CTO answered with only the clause 2.2 screenshot, so a repeat request for the whole agreement would be a second ask the CTO has already answered. Why the CTO sent only that page (does not have it, will not share it, or thought it enough) is not known. (2026-11-20)

**Constraint from the developer (during Q2):** "We can't directly ask them for the complete agreement. We need to ask them questions that will make them decide to give us the agreement." Reason not yet stated (see Q2). Consequence: the Q2 short list must be framed as questions about Brompton's own risk and money, whose honest answer needs the contract, and not as a document request. (2026-11-20)

**Direction stated by the developer (during Q2):** "Since the agreement is expiring in March 2027, the shortest path for now would be self hosting. A rewrite of the whole storefront can be a later decision." Recorded as the working direction. It is only valid if the unseen contract lets Brompton keep the theme-derived code after termination (handoff Option A), which is still unanswered. (2026-11-20)

## Facts found

- `brompton-vsf/LICENSE` @ `61bc4263` (the extract of the Alokai Cloud terms already in the repo; it is a different document from the clause 2.2 screenshot, whose numbering differs):
  - 8.1 (lines 79): minimum 36-month initial term, then automatic 12-month renewals unless a party gives 3 months' notice before the end of the term; "unless agreed otherwise in an Order Form". For a term ending 31 Mar 2027 that points to a notice deadline of about 31 Dec 2026. Not confirmed: the Order Form may differ.
  - 8.4 (line 85): termination notice must be in writing; email does not count.
  - 2.1.2 (line 9): right to use Cloud "during the term"; no right to object code or source code of the Software.
  - 2.1.3 (line 11): own purposes only; third-party use or transfer excluded unless an Order Form says otherwise.
  - 2.2 here (line 15): open-source SDKs are governed by their own licences, which take precedence.
  - 8.5 (line 87): on termination the customer may demand return or destruction of work results held by Alokai.
  - 10.1 (line 105): assignment needs Alokai's written consent. 10.4 (line 111): Polish law, Warsaw courts.
  - 9 (lines 90-100): confidentiality covers information exchanged under the agreement.

- Handoff brief: `.scratch/work/alokai-handoff-2026-11-16/01-arb/ARB-brief.md` (ARB = Architecture Review Board, assumed; the handoff does not spell it out).
- 29 contract questions, each tagged internal legal, procurement or ask Alokai: `01-arb/alokai-contract-questions.md`. Time-critical: term end date and notice period (questions 4 and 5), rights after termination (question 15).
- Clause 2.2(a)-(d) and screenshot: `context/alokai-agreement-clause-2.2.md`; the text cuts off after (d).
- Handoff numbers come from `brompton-vsf` as of 28 Oct 2026 (uncommitted tree); not re-verified here.

## Next question

Q2
