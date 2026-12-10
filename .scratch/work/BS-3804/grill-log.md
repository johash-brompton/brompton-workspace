# BS-3804 — Grill Log

> **Ticket**: [BS-3804](https://brompton.atlassian.net/browse/BS-3804) (contact details, terms, opt-in and validation on `/find-a-store/test-ride`) | **Epic**: BS-3798
> **Started**: 2026-11-18, inside `/sync-ticket BS-3804` | **Jira check**: 2026-11-18, not stale; prototype v1.8 unchanged
> **Trigger**: BS-3801 contract `C1` changed on 18 Nov 2026 (BS-3801 grill decision D5). The row now renders Send Request in its normal enabled style with no click handler, and hands the greyed-out look "until the contact fields and terms are filled" to this story, together with its AC2 errors.
> **Design source**: prototype v1.8, `.scratch/work/BS-3798/design-inventory-v1.8.md` lines 130-133 and 266. The button is drawn with a disabled look until first name, last name, a valid email, a valid phone and terms are filled, and pressing it still highlights each field and scrolls.

## Open decisions

_None._

## Settled decisions

- **D1 (Send Request look while the form is incomplete)**: The acceptance criteria were read live from Jira on 18 Nov 2026. Neither BS-3804 nor BS-3801 says how the button looks. BS-3804's "Submit with missing information" scenario says only that tapping Send Request highlights each problem field, scrolls to the first, and sends nothing, so the button has to accept a tap while the form is incomplete. BS-3801's Jira Technical Analysis field (not its criteria) still says "Send Request stays inactive until name, email, phone, and terms are valid".
  - Asked: "Keep Send Request in its normal style, greyed only while sending?" Answer: "Yes, normal style."
  - Confirmed reading: `#test-ride-submit` keeps BS-3801's normal enabled style whatever the form state. This story adds its click handler and a `disabled` binding that is true only while the request is in flight (the section's loading flag). No greyed-out look and no `disabled` attribute while fields are missing or the terms are unticked. The v1.8 disabled look is not built. The criteria win and the prototype is indicative. No PO question.
  - Follow-up for BS-3801 (developer's call, not a PO question): the "stays inactive" line in BS-3801's Jira Technical Analysis field no longer matches C1 or this decision.
  - Decided by developer in grill, 2026-11-18.

- **D2 (Phone dialling-code default, was P1)**: David Tidy struck "(with country code, default from storefront)" on 18 Nov 2026 (changelog `1204124`). Asked: drop the fixed 11-country map? Answer: drop it. The phone is a plain required field, with no `diallingCodes.ts` and no prefix tests. Decided by developer in grill, 2026-12-10.

- **D3 (Terms link versus the shipped modal, was P2; closes Q1)**: David Tidy amended AC3 on 2 Dec 2026 (comment `476528`, AC edits 2 Dec 11:23 and 3 Dec 05:03 UTC): the terms link opens the T&Cs page, and the config-sheet wording is struck. Asitha Navaratne's build, merged to dev on 3 Dec (PR 1837, comments `476558`, `476679`), opens a Bloomreach RTE modal. QA read it as passing on DEV on 7 Dec (comment `477078`). Asked: confirm David's answer as Q1's decision, and how to record the modal. Answers: confirmed, and the criteria win with the modal recorded as an interim. Q1 is closed and removed from `po-questions.md`. No new code was read in this sync, so the modal's behaviour rests on the Jira comments only. Decided by developer in grill, 2026-12-10.

## Routed to Product

_None._
