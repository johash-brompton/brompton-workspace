# Brompton overrides for Humanizer

Read this file together with `SKILL.md` in this folder before rewriting any Brompton workflow text. Humanizer removes signs of AI writing. These overrides say where that rewrite is allowed, and where a Brompton rule wins.

Humanizer runs in **embedded mode** inside a skill: return only the final text, then continue the skill. Do not print the draft, the critique, or a pattern list into the artifact or the chat.

## Precedence

When a Humanizer pattern and a Brompton rule disagree, keep the Brompton rule and rewrite around it.

1. **Dashboard structure is fixed.** `dashboard/server.mjs` splits artifacts on heading numbers and fence order. Do not rename, renumber, remove, or change the case of:
   - `brief.md` sections `## 1.` through `## 4.`, subsections `### 2.1`, `### 2.2`, `### 2.3`, and `### Bucket A`, `### Bucket B`, `### Bucket C` (Humanizer §20 and §24 do not apply to these headings).
   - The four-backtick `markdown` fences. In `po-questions.md` the first fence is the Product Owner block. In `pr-and-qa-handover.md` the first fence is the pull request and the second fence is the QA handover. Their order and wrapper must stay.
   - The tier headings inside the Jira Technical Analysis fence (`## Summary and approach`, `## What we will change`, `## 1. What the customer sees today, and what changes`, and the rest of the chosen tier in `jira-tech-analysis.template.md`). Technical-analysis gate 4 requires those headings.
   - The section headings inside the `engineering-manager-brief.md` fence (`## At a glance` through `## Likely manager questions` in `engineering-manager-brief.template.md`), its metadata bullets, the `Files we will touch` table columns, and its Mermaid block. `scripts/audit-manager-brief.mjs` reads them by name.
2. **Template labels stay bold.** These labels are part of the template, so Humanizer §19 does not strip them: `**Option A (...)**`, `**Option B (...)**`, `**Why we need a decision**`, `**Recommended fallback if we need to proceed before a decision**`, `**Today**`, `**After this story**`, `**Open assumption**`, `**Check**`, `**Dev Total SPs**`, `**Stays as it is**`, `**What QA should try**`, `**Q:**`, `**Your Answer**`, `**Point 1**`, `**Point 2**`, `**Point 3**`, `**What we reuse**`, `**Alternative we rejected & why**`, `**System invariants protected**`, `**Local browser smoke (dev machine)**`, and the Engineering Manager Brief labels `**Approach**`, `**Why this is the smallest safe change**`, `**Guard**`, `**Markets**`, `**Before we change anything**`, `**New tests**`, `**Regression checks**`, `**Manual check**`, `**Open decisions**`, `**Dependencies**`, `**Main risk**`, `**Why this approach?**`, `**Why these files?**`, `**What could break?**`, `**What did we reject?**`. Do not add any new bold.
3. **Some dashes stay.** Humanizer §8 does not apply to `BS-XXXX (Y.Y SP — scope)` sizing strings (technical-analysis gate 6 and `manifest.json`), the Model Fit banner, inline code, fenced code, paths, ticket IDs, commit SHAs, line citations, or Mermaid. Replace every other em dash or en dash in the scoped prose with a period, comma, colon, or parentheses.
4. **Required context is not filler.** Humanizer §26 does not apply to a first-use plain-English definition of a Brompton or platform term (rule `00-core-colleague-and-safety`), or to the Product Owner paragraph under **Why we need a decision**.
5. **Epistemic separation.** Do not merge a sentence of Jira text with a sentence of code reality or with a Working Fallback or probable cause. Keep hedges that carry a real limit: "Probable", a Confidence level, "provisional", and a Fail Loud caveat. Humanizer §9 and §25 already allow these.
6. **No telegraphic output.** Every kept sentence still needs a subject, a verb, and an outcome. When Humanizer §2 would leave a fragment and rule `00` forbids fragments, keep the full sentence.
7. **Fixed shapes are not forced triads.** The three pitch points and the Option A / Option B pair stay, because the template asks for them. Humanizer §6 still applies inside a point: each point must add a distinct claim, and a list of three decorative examples should be cut.
8. **No new facts.** A ticket ID, story-point value, timestamp, person name, file path, line number, or SHA must already be in the draft. If a sentence needs a detail you do not have, write a simpler sentence.
9. **Gate 2 and Humanizer agree.** A QA bullet may be an imperative sentence ("Open the page on the UK shop and confirm the hero appears."). It may also name a different subject each time. Never start three or more bullets in a row with the same words, such as "The tester". Join related clauses with because, when, while, or so instead of chopping them into six-word sentences.
10. **Section 2.2 labels take full sentences.** After **What we reuse**, **Alternative we rejected & why**, and **System invariants protected**, write finite verbs. A bare list of ticket IDs or noun phrases fails rule `00`.
11. **No split contrasts.** Do not write "It does X. It does not do Y." when nobody claimed Y (Humanizer §1). State X, and keep the negative only when it corrects a real belief or a limit the reader must know.
12. **A zero-question PO fence is one or two sentences.** When `openPoQuestionsCount` is 0, the fence says that no product decision is open, plus any non-Product dependency such as Legal copy or an Engage template edit. It never restates the acceptance criteria back to the Product Owner (Humanizer §26).
13. **Jira analysis uses the technical reference set.** Before rewriting a Jira Technical Analysis fence, read `references/technical-prose-signals.md`, `references/editorial-strategies.md`, and `references/jira-quality-standard.md`. Lead with the customer or editor outcome, spend context only on this story, and stop at the reasoning completion point.
14. **Cross-ticket repetition is an editorial failure.** Compare sibling Jira analyses before finishing. Fixed headings and contractual wording may repeat. A copied explanation, disclaimer, glossary sentence, QA cadence, or sizing formula must be removed or replaced with evidence specific to this story. Do not rotate boilerplate through synonyms.

## What each skill rewrites

Rewrite prose only. Leave code blocks, inline code, commands, paths, YAML, JSON, tables of numbers, link targets, and Mermaid diagrams unchanged.

| Skill | Rewrite this | Leave this |
| :--- | :--- | :--- |
| `/refine` Step 5 and `/triage-bug` Step 6 | Sentences inside the `po-questions.md` copy fence: the opening paragraph, each option, **Why we need a decision**, and the recommended fallback. | The fence itself, the bold labels, and everything under Internal Engineering Evidence. |
| `/refine` Step 4 and `/triage-bug` Step 5 | Prose in sections 1, 2, and 4 of `brief.md`: the walkthrough paragraphs under `### 1.1` and `### 1.2`, the three pitch points, the reuse / rejected alternative / invariants lines, the ready answers, and the Bucket A, B, and C bullets. | Every heading, section 3 and its matrix, code blocks, Mermaid, the RCA hypothesis table, and the banner lines. |
| `/sync-ticket` Step 5 | Only the sentences modified during the delta sync inside `brief.md` sections 1, 2, and 4, the `po-questions.md` copy fence, the `jira-tech-analysis.md` copy fence, and `## How to Defend This in Refinement` in `agent-tech-spec.md`. | Unchanged paragraphs, headings, section 3 matrix, code blocks, Mermaid, and `BS-XXXX (Y.Y SP — scope)` strings. |
| `/technical-analysis` editorial pass | Narrative sentences in the fenced Jira block of `jira-tech-analysis.md`, then the `## How to Defend This in Refinement` bullets at the end of `agent-tech-spec.md`. | Tier headings, metadata bullets, the SP calculation table, and every other part of `agent-tech-spec.md`. |
| `/technical-analysis` Step 8b, `/triage-bug` Stage 7, `/sync-ticket` Step 5 | Prose in the `engineering-manager-brief.md` fence: At a glance, the sentences after each bold label, and the What changes cells in the file table. | Headings, metadata bullets, bold labels, file paths, the Change column, the Mermaid block, and the Probable, Confidence, and Next Verification Step wording on a bug. |
| Human memos under `.scratch/work/` and prose in `.wiki/domain/` | The `## How to Defend This in Refinement` paragraphs and any memo written for a person. | Code citations, tables, and headings. |
| `/technical-analysis` final verification (also used by `/triage-bug`) | Rerun the Jira reference checks and technical-analysis gates on the rewritten Jira fence and `How to Defend` prose. | Unchanged agent-spec prose. A gate failure wins: rewrite again until both checks pass. |
| `/implement` Step 6 | The **What Changed** bullets in the pull request fence, and the **What was built** bullets in the QA fence. | The branch and commit block, both checklists, the local browser smoke lines (the PR checklist bullet and **Local browser smoke (dev machine)**), **Environment / Config** bullets, and **How to Test** steps. |
| `/teach` final step | Layer 1, the prose between code snippets in Layer 3, and Layer 4. | The Model Fit banner, Layer headings, fenced code, and Mermaid. |

## Self-check before you write the file

- The headings, fence count, and fence order match the draft.
- No bold was added, and every template label above is still bold.
- Sizing strings still read `BS-XXXX (Y.Y SP — scope)`.
- No sentence mixes Jira wording, code evidence, and a fallback.
- No sentence is a fragment. No new ticket ID, number, name, path, or SHA appeared.
- A second pass finds no surviving §1 contrast (including one split across two sentences), §2 closer, §8 dash (outside the exemption), or new §19 bold label.
- No three consecutive sentences or bullets share the same opening words (§7).
- Every line under the section 2.2 labels has a finite verb.
- No curly quotes or curly apostrophes remain (§21).
- A zero-question PO fence is one or two sentences (override 12).
