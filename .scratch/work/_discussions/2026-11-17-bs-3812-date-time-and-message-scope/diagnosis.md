# Diagnosis: why the workflow missed prototype v1.8

Written 2026-11-17 during the sparring discussion on BS-3812. Scout Mode: nothing outside this folder was changed. Every claim below is labelled **Verified** (I re-ran the check today and the command or file is named) or **Inference** (my reading of the verified facts; argue with it).

## 1. What happened, in one paragraph

David Tidy wrote the BS-3804 acceptance criteria at 16:53 on 9 Oct 2026, while the prototype was v1.4. On 27 Oct at 09:19 UTC he marked v1.4 "DO NOT USE" and pointed the epic at v1.8. Between those two versions the contact form changed: v1.8 **added an optional Message field** and **removed the phone country-code picker**. Nobody edited the acceptance criteria to match. Our refinements of BS-3804 and BS-3812 ran on 4–5 Nov. They had the v1.8 link in their inputs, but they built the field list from the 9 Oct acceptance criteria and never opened the prototype. Sync could not catch it later, because nothing in Jira changed after our baseline.

## 2. Evidence

| # | Fact | Status | How it was checked |
|---|---|---|---|
| E1 | v1.4 contact form: first name, last name, email, phone **with a country-code button**, terms tick, marketing tick. **No message.** | Verified | `curl` of `online-booking-1.4.html`: `bkphwrap` holds `<button class="bk-cc" data-action="pickcc">`; zero matches for "Message" and "optional". |
| E2 | v1.8 contact form: same fields, **plus `Message (optional)`** (`id="bkmsg"`, `name="message"`, placeholder "Anything the store should know?"), and the phone is a **plain input with no country-code button**. | Verified | `curl` of `online-booking-1.8.html` (ids `bkmsg` present, `bkphwrap` absent), and your screenshot, which shows a plain Phone box. |
| E3 | Neither prototype has a date or time field. v1.4's own note says: "this is a request, not a booking. There is no date or time". | Verified | Same two files. Dropping Preferred Date and Time was **correct**. |
| E4 | BS-3804's live acceptance criteria were saved 16:53, 9 Oct, and require a phone that "starts with the storefront code". | Verified | `BS-3804/brief.md:16`. That matches v1.4 (E1), not v1.8 (E2). |
| E5 | The epic's Feature Descriptions contained "New prototype - …online-booking-1.8.html#future/testride" when BS-3812 was refined. | Verified | `BS-3812/jira-mcp-payload.json:31`. The link was in the refinement's own input. |
| E6 | BS-3804 and BS-3812 briefs mention the prototype **0 times**. BS-3810, 3811 and 3813 also 0. | Verified | `grep -c prototype` per brief, table in section 5. |
| E7 | BS-3801's brief says the prototype "was not opened live while writing this brief". BS-3802 recorded the v1.8 link change and then ruled "the child scenarios … are the customer behaviour" (`BS-3802/brief.md:202`). | Verified | Files cited. |
| E8 | The only refinement that actually opened v1.8 was BS-3901 ("I opened the 1.8 file in a browser and read its stylesheet", `BS-3901/brief.md:160`), and only to answer its own layout question. | Verified | grep for "opened … 1.8" across briefs. |
| E9 | The workflow's rules rank the prototype **below** Jira text: "Treat prototype screens as visual reference only; explicit ticket exclusions override prototype leftovers" (`.cursor/agents/ba-refinement-analyst.md:29`), and "Newer story edits … override stale screens in the epic's HTML prototype" (`.cursor/rules/02-ba-triage-discipline.mdc:12`). | Verified | Files cited. |
| E10 | Those rules were in the workspace's **initial commit on 21 Oct**, six days **before** v1.8 existed. They have not been revisited since. | Verified | `git log -S "HTML prototype"` returns only `5f991ad` (2026-10-21). |
| E11 | No skill (`refine-story`, `technical-analysis`, `grill-ticket`, `sync-ticket`) has a step that opens the prototype. `refine-story/SKILL.md:41` mentions prototypes only as "leftovers" to dismiss. No template has a design or prototype section. | Verified | `grep -i "prototype\|mockup\|figma"` over `.cursor/skills`, `.cursor/agents`, `.cursor/rules`, `_templates`. |
| E12 | Sync hashes only Jira text: summary, description, AC, story notes, epic Feature Descriptions, plus comments (`dashboard/jira-sync.mjs:241-247`). It has no baseline for any linked file. | Verified | File cited. |
| E13 | BS-3812's "no message" came from its sibling: "BS-3804 does not collect a message" (`BS-3812/brief.md:182`). | Verified | File cited. |

## 3. Why we missed it (root causes, strongest first)

**R1. The workflow treats the prototype as something to dismiss, not as a source of requirements (E9, E10, E11).** Every refinement rule tells the agent how to *override* the prototype. None tells it to *read* it. The rule was written on 21 Oct for v1.4, when the prototype really did hold leftovers (cancel sheet, period picker). On 27 Oct Product promoted v1.8 as the current design, which made the prototype more authoritative, but the rule still said "visual reference only".

*Defence:* The agents followed the rule faithfully. BS-3802 saw the v1.8 link and still decided "the child scenarios are the customer behaviour" (E7). That is the rule working as written. The defect is the rule, not one sloppy run.

**R2. Our own "newest edit wins" logic left the prototype off the timeline (E4, E5, E9).** The workflow settles conflicts by edit time: Feature Descriptions at 16:34 beats the story description, a 14:14 edit beats the original. By that same logic the 27 Oct prototype beats the 9 Oct acceptance criteria. But the rule only compares *Jira field edits*, so the newest artefact of all never entered the comparison.

*Defence:* This is the sharpest argument, because it uses the workflow's own principle. On our own terms, v1.8 should have won.

**R3. Refinement is per story, but the prototype is per epic (E6, E8).** Each child refinement asks "what does my story need?" and opens the prototype only if its own question requires it (BS-3901 did, for layout). No step reads v1.8 once for the whole epic and hands each story its slice. The two stories that own the contact form's fields and copy, BS-3804 and BS-3812, never opened it.

**R4. Sibling evidence is trusted without re-checking its source (E13).** BS-3812 took "no message" from BS-3804. Rung 1 of the ladder (History & Sibling Check) is designed to reuse sibling answers. When the first story is wrong, the error spreads with an extra citation that makes it look stronger.

**R5. Sync can only see Jira text (E12).** The link was already there when we set the baseline, so there was no change to report. A prototype edited in place at the same URL would never be reported either. Sync was never the right net for this. It is the place where a second net could go, though (section 6).

## 4. Why we hit questions other developers don't

**Inference, offered with its evidence; I cannot see how other developers work.**

- **We start from Jira text; a developer usually starts from the design.** A developer typically clicks through the prototype, sees a Message box, builds it, and asks David in stand-up if something looks off. Our workflow reads field histories and changelogs to the minute: 5 to 44 timestamp citations per brief in this epic (section 5). That surfaces every disagreement between Jira fields, which a design-first reader never notices, because the latest design has already settled it.
- **Our evidence rules make text-to-text contradictions visible and design-to-text ones invisible (R1, R2).** So we raise questions Product considers answered ("look at v1.8"), and we miss the ones that matter, like this one.
- **Strict epistemic separation is right, but its hierarchy is wrong for this epic.** Separating Jira text, code reality and recommendations is a strength. It needs a fourth column, **Design (prototype v1.8)**, with equal standing to the acceptance criteria. Where the two disagree, that is a Bucket C contradiction for David, not a leftover.

## 5. Measurements (epic BS-3798 children, briefs as of today)

| Story | Timestamp cites | "prototype" mentions | Opened v1.8? |
|---|---|---|---|
| BS-3799 | 44 | 5 | Cites the link; not verified as opened |
| BS-3801 | 20 | 12 | Says not opened (brief:9); later PO notes quote v1.8 |
| BS-3802 | 11 | 4 | Noted link, deferred to AC |
| BS-3804 (form fields) | 16 | **0** | **No** |
| BS-3806 | 16 | 27 | Cites the link; not verified as opened |
| BS-3810 / 3811 / 3813 | 13 / 17 / 9 | 0 | No |
| BS-3812 (copy keys) | 18 | **0** | **No** |
| BS-3901 | 14 | 20 | **Yes**, layout only |

## 6. Impact on the tickets right now

1. **Message (optional)**: missing from BS-3804's fields, from BS-3812's copy keys (label and placeholder), and presumably from the BS-3805 dealer email. That last part is unchecked.
2. **Phone country code**: BS-3804 AC (9 Oct) requires it, and v1.8 removed the picker. This is a real contradiction for David, not ours to decide.
3. **Unknown**: other v1.8 changes I have not compared field by field, such as the model chips (`bkchips`, v1.7 note "Any model … or Select specific models") and the right-hand request panel (`bknudge`). A full v1.4 → v1.8 comparison against every child story is needed before anyone trusts the epic's specs.

## 7. Proposed workflow fixes (not applied; for `/evolve-workflow`)

1. **Rewrite the rule** in `02-ba-triage-discipline.mdc:12` and `ba-refinement-analyst.md:29`: the prototype version the epic names as current is a requirement source equal to the acceptance criteria. Only screens that a Jira edit *explicitly* excludes are leftovers. Where design and AC disagree, raise a Bucket C question.
2. **Add a design pass to `/refine-story`**: open the linked prototype in the browser, write `design-inventory.md` per screen (fields, labels, optional or required, copy), record the prototype version and a file hash, and compare it row by row with the AC. Do it once per epic per prototype version and share the result across children.
3. **Put the prototype on the timeline**: record the date the link changed, so "newest wins" compares it against the AC dates.
4. **Give sync an external baseline**: store the prototype file's hash in each manifest. A changed hash, or a new version link, flags every child story in the bell, the same way sibling contract alerts do today.
5. **Re-verify sibling claims at their source** before they reach a requirement row (Rung 1 reuse with a source check).
