---
title: Why BS-3812 refinement left out Preferred Date and Time and Message
status: open
created: 2026-11-17
lastTouched: 2026-11-17
sessions: []
openQuestions: 5
---

## Idea

_Draft restatement, awaiting the developer's yes/no._

Asitha's field list for BS-3812 (Jira comment 468949, 15 Oct 2026, and the Technical Analysis field) includes Preferred Date and Time (label and error) and Message (label and error). Our refinement left all four keys out of the `testRideConfig` catalogue. This discussion checks whether that was right: how strong the evidence is for each field, whether the existing store-page overlay (which still shows both fields) should also read its copy from config under AC1/AC2, and what, if anything, should go to David Tidy, who owes the field list (comment 472017, 4 Nov).

## Open questions

| Q | Title | Depends on | Settled by |
|---|---|---|---|
| Q1 | BS-3804 AC1 omits Message but prototype v1.8 shows it as optional. Which one do we build from, and how is that confirmed? | — | Developer (then David Tidy) |
| Q2 | Does AC1 ("any test ride element") require the existing overlay's labels, including date and message, to move to config? | Q1 | Developer |
| Q3 | Should the two dropped fields be raised with David when he sends the field list? | Q1, Q2 | Developer |
| Q5 | v1.8 removed the phone country-code picker that BS-3804 AC require. Raise with David? | — | Developer (then David Tidy) |
| Q4 | Should refinement get a mandatory "open the linked prototype and diff its fields against the AC" step, and should sync check the prototype too? | — | Developer |

## Settled

_None yet._

## Facts found

- **Date and time: explicitly out of scope.** The epic BS-3798's Feature Descriptions, saved 16:34 on 9 Oct 2026, drop date and time selection for this phase. Cited in `BS-3812/brief.md:154`, `:182` and `BS-3804/brief.md:128`. (Not re-read from Jira in this discussion.)
- **Message: dropped by omission, not by an explicit line.** BS-3804 AC1 lists the contact section as First name, Last name, Email, Phone with country code, a required T&Cs tick, and an optional marketing tick (`BS-3804/brief.md:114`). No message field is named, and no Jira text found says "no message". `BS-3812/brief.md:182` says only "BS-3804 does not collect a message".
- **Prototype v1.8 shows an optional Message field (developer screenshot, 2026-11-17).** `https://bitmassive.github.io/mockups/online-booking-1.8.html#future/testride`, contact section: First Name, Last Name, Email, Phone, **"Message (optional)"** with placeholder "Anything the store should know?", the T&Cs tick, the marketing tick, then SEND REQUEST. The right column ("Your test ride request") shows the bike and store choice and "We'll send your details to the store. They'll reach out to arrange an appointment." There is **no date or time field**, which agrees with the epic.
- **Our refinement did not read v1.8 for the contact section.** The epic pointed at v1.8 on 27 Oct 09:19 UTC (v1.4 marked DO NOT USE; `BS-3801/brief.md:29`). BS-3801's brief used v1.8 for the hero and intro only. `BS-3804/*` and `BS-3812/*` never mention the prototype (grep, 2026-11-17). So "no message" in `BS-3812/brief.md:182` and `BS-3804/brief.md:128` was inferred from BS-3804 AC1's field list without checking the prototype. The developer's challenge is correct.
- **Developer, 2026-11-17: "v1.8 is the latest design."**
- **Why sync runs did not catch it.** The epic linked v1.8 on 27 Oct 09:19 UTC. BS-3812's and BS-3804's refinements were first written 4–5 Nov (workspace commits `#13`, `#15`), so the link was already there when the Jira baseline was set; every manifest's `parentEpicUpdated` is 4 Nov 08:48 UTC. `/sync-ticket` and `dashboard/jira-sync.mjs:241-247` only flag Jira text that changes after the baseline (summary, description, AC, story notes, epic Feature Descriptions hashes, comments). Nothing changed, so nothing was flagged. Sync also never opens a linked prototype, so a prototype edited in place at the same URL is invisible to it.
- **Root cause is in refinement, not sync.** `.cursor/skills/refine-story/SKILL.md` has no step to open the epic's linked prototype and compare it field by field with the acceptance criteria. Its only mention (line 41) treats prototypes as "leftovers" that epic out-of-scope rules override. Candidate for `/evolve-workflow`.
- **Full diagnosis (2026-11-17):** `diagnosis.md` in this folder. v1.4 had no Message and had a phone country-code picker; v1.8 adds Message (optional) and drops the picker (curl of both files). BS-3804 AC (9 Oct) match v1.4, so a second contradiction exists: BS-3804 requires a storefront dialling code that v1.8 no longer shows.
- **The overlay keeps both fields.** BS-3801 was edited at 14:14 on 9 Oct to say a test ride from a store page or Find a Store "continues with the existing UI" (`BS-3801/brief.md:140`, `:165`). That overlay, `StoreFinderBTRF.vue:28-82` (brompton-vsf `dev` @ `0a068e28`, per `BS-3804/brief.md:114`), collects date and time and an optional message, with labels from Vue i18n translation files.
- **Refinement chose to leave the overlay on i18n.** `BS-3812/brief.md:169` (AC1 row): "Leave `StoreFinderBTRF.vue` on Vue i18n. The new screens … call the reader." This is a Colleague Recommendation, not a Product decision.
- **AC1/AC2 wording (Jira, read 2026-11-17):** "When any test ride element renders, then its copy comes from that storefront's config", and editable keys include "field labels and errors".
- **Backend coupling:** Joi validation at `testRideService.ts:257-258` still requires date and time; BS-3804 relaxes it to allow empty strings, and BS-3805 writes the submission time into the dealer email (`BS-3804/po-questions.md:20`).

## Next question

Restatement not yet confirmed; the developer answered with the v1.8 screenshot instead. Ask Q1 (AC vs prototype for Message).
