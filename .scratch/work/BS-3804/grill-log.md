# BS-3804 — Grill Log

> **Ticket**: [BS-3804](https://brompton.atlassian.net/browse/BS-3804) (contact details, terms, opt-in and validation on `/find-a-store/test-ride`) | **Epic**: BS-3798
> **Started**: 2026-11-18, inside `/sync-ticket BS-3804` | **Jira check**: 2026-11-18, not stale; prototype v1.8 unchanged
> **Trigger**: BS-3801 contract `C1` changed on 18 Nov 2026 (BS-3801 grill decision D5). The row now renders Send Request in its normal enabled style with no click handler, and hands the greyed-out look "until the contact fields and terms are filled" to this story, together with its AC2 errors.
> **Design source**: prototype v1.8, `.scratch/work/BS-3798/design-inventory-v1.8.md` lines 130-133 and 266. The button is drawn with a disabled look until first name, last name, a valid email, a valid phone and terms are filled, and pressing it still highlights each field and scrolls.

## Open decisions

| ID | Decision | Depends on | Owner |
| :--- | :--- | :--- | :--- |
| P1 | Phone dialling-code default | AC edit 18 Nov 2026 | Developer |

## Pending (no developer present)

- **P1 (Phone dialling-code default, raised by unattended sync 2026-11-19)**: David Tidy struck "(with country code, default from storefront)" from the Required fields scenario on 18 Nov 2026 11:35 UTC (changelog `1204124`). The acceptance criteria are the requirement, so the documents now drop `diallingCodes.ts`, its tests, and the storefront prefix wording. The prototype may still draw a code; it is indicative.
  - Question for the developer: drop the fixed 11-country map, or keep it as a convenience?
  - Recommended answer: drop it. The criteria no longer ask for it, it costs a file and a test, and a wrong prefix is worse than an empty box.
  - Not a PO question. Nothing is settled until the developer answers.

- **P2 (Shipped terms modal versus the edited AC3, raised by unattended sync 2026-12-07)**: David Tidy amended AC3 on 2 Dec 2026 (comment `476528`, AC edits 2 Dec 11:23 and 3 Dec 05:03 UTC) so the terms link "just opens the T&Cs page". Asitha Navaratne built a `TestRideTermsModal` (`SfModal`) that renders sanitised Bloomreach RTE `testRideFormConfig.termsAndConditionsModalContent`, and merged it to dev (PR 1837, `brompton-vsf` `7c9c5783`; comment `476558`, `476679`).
  - Question for the developer: does the story want a modal from the config RTE, or a link to an existing T&Cs page? Confirm or reject the proposed answer to Q1 at `/sync-ticket BS-3804`.
  - Recommended answer: the criteria win, so the link opens the T&Cs page; if the page is not ready, keep the modal as an interim and say so in the QA notes.
  - Not a PO question. Nothing is settled until the developer answers; the brief keeps the acceptance criteria as the requirement.

## Settled decisions

- **D1 (Send Request look while the form is incomplete)**: The acceptance criteria were read live from Jira on 18 Nov 2026. Neither BS-3804 nor BS-3801 says how the button looks. BS-3804's "Submit with missing information" scenario says only that tapping Send Request highlights each problem field, scrolls to the first, and sends nothing, so the button has to accept a tap while the form is incomplete. BS-3801's Jira Technical Analysis field (not its criteria) still says "Send Request stays inactive until name, email, phone, and terms are valid".
  - Asked: "Keep Send Request in its normal style, greyed only while sending?" Answer: "Yes, normal style."
  - Confirmed reading: `#test-ride-submit` keeps BS-3801's normal enabled style whatever the form state. This story adds its click handler and a `disabled` binding that is true only while the request is in flight (the section's loading flag). No greyed-out look and no `disabled` attribute while fields are missing or the terms are unticked. The v1.8 disabled look is not built. The criteria win and the prototype is indicative. No PO question.
  - Follow-up for BS-3801 (developer's call, not a PO question): the "stays inactive" line in BS-3801's Jira Technical Analysis field no longer matches C1 or this decision.
  - Decided by developer in grill, 2026-11-18.

## Routed to Product

_None._
