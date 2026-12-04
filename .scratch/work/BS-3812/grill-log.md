# BS-3812 — Grill Log

> **Ticket**: [BS-3812](https://brompton.atlassian.net/browse/BS-3812) (test ride copy in the VSF config) | **Epic**: BS-3798
> **Started**: 2026-11-19, by unattended `/sync-ticket` | **Verified Codebase**: `brompton-vsf` `origin/dev` @ `d2a7a8fb` (re-read 2026-11-22)

## Open decisions

None.

## Pending (no developer present)

None.

## Settled decisions

- **G1 (Store heading, contact heading, Send Request label; sheet v1.9 rows 22, 28, 37)**: `$t` keys in `brompton-vsf` `lang/*.js` with the sheet's seven-language values, not the Bloomreach fields `storeHeading`, `contactHeading`, and `sendRequestLabel` agreed on 22 Nov 2026 (sparring Q6), which were never created. The sheet's control column says "Language file/hardcode" and is newer than the 22 Nov agreement. `heroImage` stays a wanted Bloomreach field. Contract C3 changed, so BS-3801 is flagged. Decided by developer in grill, 2026-12-03 ("Follow the sheet for all three").
- **G2 (`crmSignup` meaning; sheet v1.9 rows 35, 36)**: `crmSignup` is the marketing opt-in sentence, "I'd like to receive news and offers from Brompton" (row 36, "VSF config"). The terms sentence is a BS-3804 `$t` key (row 35, "Language file/hardcode"). An editor replaces the terms sentence that `en-us-msf_dev` holds in `crmSignup`. Contract C5 changed, so BS-3804 is flagged. Decided by developer in grill, 2026-12-03.
- **G3 (Call-to-action labels and bar; sheet v1.9 rows 2 to 4)**: they live in a Bloomreach Engage weblayer ("Bloomreach CRM weblayer", process area "initial popup"), not in `testRideFormConfig` and not in the language files. The sheet gives no wording yet. Contract C2 changed and now names BS-3808 beside BS-3811. Decided by developer in grill, 2026-12-03.
- **Prototype v1.8 heads-up (3 Dec 2026)**: the developer declined the prototype ack in this sync; the heads-up stays in the bell. The epic inventory `.scratch/work/BS-3798/design-inventory-v1.8.md` (hash `5b1cc6954a9d8be1`, unchanged live) has no row owned by BS-3812.
- **P1 (Catalogue versus the v1.8 translations sheet, raised by unattended sync 2026-11-19)**: The question was which keys David Tidy's `Form translations v1.8.xlsx` (attachments `1018837`, then `1018936`, comments `474436` and `474535`) adds, renames, or moves to fixed code. Superseded on 2026-11-22. Asitha Navaratne built the Bloomreach field group `VueStorefrontTestRideFormConfig` after David's amendment and moved the ticket to `70. Dev Completed` on 20 Nov 2026. In sparring on 2026-11-22 the developer answered "yes" to Asitha's type being the contract (Q3) and "yes" to the house pattern where each consuming story wires its fields with an inline fallback (Q9). Record: `.scratch/work/_discussions/2026-11-22-bs-3812-critical-update/notes.md`. Applied by `/sync-ticket` on 2026-11-22.
- The Acceptance Criteria and Story Notes hash changes in the Jira reads (19 and 20 Nov) match no edit in the changelog since 9 Oct 2026, so they are treated as a rendering difference and the requirement text is unchanged. The live text was re-read on 22 Nov and equals the brief's quote.

## Routed to Product

None.
