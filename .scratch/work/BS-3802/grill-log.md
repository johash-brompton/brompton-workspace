# BS-3802 — Grill Log

> **Ticket**: [BS-3802](https://brompton.atlassian.net/browse/BS-3802) (choose model(s) of interest on `/find-a-store/test-ride`) | **Epic**: BS-3798
> **Started**: 2026-11-18, inside `/sync-ticket BS-3802` | **Jira check**: 2026-11-18, not stale; prototype unchanged; one sibling change (`BS-3801#C1`)
> **Design source**: prototype v1.8 (`https://bitmassive.github.io/mockups/online-booking-1.8.html`), epic inventory `.scratch/work/BS-3798/design-inventory-v1.8.md:113`

Why this grill exists: BS-3801's developer grill (D4, 18 Nov 2026) took the v1.8 help line "Select all that interest you." off the page shell and gave it to this story's model picker, and BS-3801's contract C1 now says so. A search of Jira on 18 Nov 2026 (`text ~ "interest you"` across project BS, and "select all" across BS-3798 and its children) found the sentence in no ticket, comment, or criteria field. The same search for "Any model" did find BS-3802's acceptance criteria, so the search reaches that field. The line comes only from the prototype, which is indicative.

## Open decisions

| ID | Decision | Depends on | Owner |
| :--- | :--- | :--- | :--- |
| D2 | Where the help line renders: inside `TestRideModelField`, above its button (applied as the recommended default), or in the `TestRide.vue` template next to the mount | — | Developer |
| D3 | Link the help line to the field button with `aria-describedby` (applied as the recommended default) | D2 | Developer |

## Pending (no developer present)

- **D4 (does the picker read BS-3812's `testRideFormConfig` model fields?)**: Raised by the unattended sync of 26 Nov 2026. `BS-3812#C4` now names this story as consumer of `intro`, `box1Heading`, `box1Intro`, `box2Heading`, `box2MultiSelectItem`, `box3Heading`, and `box3MultiSelectItem`, which exist in Bloomreach, and leaves the choice to this story (BS-3812 developer decision Q5, 22 Nov 2026). Reading the lists would let an editor or a translation change a label that must keep matching the English Randem line names. **Recommended answer**: keep the fixed English constants in `modelInterest.ts` and read no C4 field, as the spec does today. The `intro` field already holds "Select all that interest you", so D1's check with the team and PO can also decide whether to drop that line or read `intro`. Nothing is settled and the build stays as specified. Developer owner. Related to D1.

- **D5 (does the picker show the three attached pictures?)**: Raised by the unattended sync of 2 Dec 2026. On 1 Dec 2026 David Tidy attached `Standard 1.jpg`, `Electric 1.jpg` and `No Pref 1.jpg` to BS-3802 after Asitha Navaratne asked for "the images used in the model select component". David says they are full size and the developer must choose the optimised size. No acceptance criterion mentions images, and the spec builds a text-only picker. **Recommended answer**: keep the acceptance criteria as the requirement and build the text picker first. If the team wants the pictures, treat them as a from-the-prototype (indicative) addition: serve them as resized static assets in the repo, one per group and one for Any model, with empty `alt` text because the label sits beside each. Nothing is settled and the build stays as specified. Developer owner. Related to D1.

- **D6 (label "No Preference" in QA's comment versus "Any model" in the criteria)**: Raised by the unattended sync of 8 Dec 2026. Udana Rathnayaka's QA comment of 7 Dec 2026 09:29 UTC (comment 477031, "Tested in DEV. Please merge to UAT.") describes the default and reset state as "No Preference (as per the prototype)". The live acceptance criteria, unchanged since 27 Oct 2026, still say "Any model" in the Default selection and Back to Any model scenarios. This is a difference between the criteria and the prototype wording, so it is a developer decision, not a PO question. **Recommended answer**: keep "Any model" because the criteria are the requirement, and tell QA that the label differs from the prototype. If the team prefers "No Preference", change the one constant in `modelInterest.ts` and the test rows, and BS-3804 and BS-3805 (which send the words Any model) would need the same change. Nothing is settled and the spec stays as written. Developer owner. Related to D1.

## Settled decisions

- **D1 (build the v1.8 help line)**: Asked: "Should BS-3802 build the help line at all?", with "build it as fixed English" recommended. Answer: "Build it but keep a note. I need to check in with the team and PO." Confirmed reading: BS-3802 renders "Select all that interest you." with the model picker, from the prototype (indicative). The text is a fixed English constant in `modelInterest.ts` beside "Any model" and the nine line names, so it shows in English on every market, as the rest of the control does. No Bloomreach key and no change to `BS-3812#C3`. Dev Total stays 2.5. 2026-11-18.
  - **Check-in note (developer, pending)**: The developer is checking the line with the team and the PO. The criteria describe a model *dropdown* ("Given I open the model dropdown"), while the help line comes from v1.8's list of tick boxes, so the PO may prefer to drop it. If the answer is "drop it", remove the constant, the template line, and the test row, and edit `BS-3801#C1` to stop naming it. Not a PO question in `po-questions.md` until the developer routes it.

## Routed to Product

_None. The developer will raise D1 with the team and PO personally._
