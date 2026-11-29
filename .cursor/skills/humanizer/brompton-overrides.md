# Brompton overrides for Humanizer

Read this file together with `SKILL.md` in this folder before rewriting any Brompton workflow text. Humanizer removes signs of AI writing. These overrides say where that rewrite is allowed, and where a Brompton rule wins. The scope table below is the only list of humanized outputs; every other file points here.

Humanizer runs in **embedded mode** inside a skill. Rewrite each scoped section as soon as you draft it, then continue the skill. Do not print the draft, the critique, or a pattern list. The artifact stays clean. The chat reply gets one footer line per file you rewrote: `Humanizer: <file> sections <list>, <n> tells removed (§ids)`, for example `Humanizer: brief.md sections 1.1, 2.1, 4, 3 tells removed (§1, §8, §19)`. Write `0 tells removed` when nothing changed, so a skipped pass is visible.

## Precedence

When a Humanizer pattern and a Brompton rule disagree, keep the Brompton rule and rewrite around it.

1. **Dashboard structure is fixed.** `dashboard/server.mjs` and `dashboard/ticket-artifacts.mjs` split artifacts on heading numbers and fence order. Each template opens with an HTML comment naming its load-bearing headings. Do not rename, renumber, remove, or reorder:
   - `brief.md` sections `## 1.` through `## 4.`, subsections `### 2.1`, `### 2.2`, `### 2.3`, and `### Bucket A`, `### Bucket B`, `### Bucket C` (Humanizer §20 and §24 do not apply to them).
   - The four-backtick `markdown` fences. In `po-questions.md` the first fence is the Product Owner block. In `pr-and-qa-handover.md` the first fence is the pull request and the second is the QA handover, and the three `##` titles stay byte-exact.
   - The Jira Technical Analysis house format: each `###` section named for an external system or a repository-relative path, and the optional opening sentence and `---` divider when the template allows one.
2. **Template labels stay bold.** Inside the Jira Technical Analysis fence, bold on symbols and components (**LoginModal**) and italic on routes and composables (*sign-in*) are house format, not §19 decoration. Humanizer §19 does not strip `**Option A (...)**`, `**Option B (...)**`, `**Why we need a decision**`, `**Recommended fallback if we need to proceed before a decision**`, `**Open choice**`, `**Assumption**`, `**Dev Total SPs**`, `**Q:**`, `**Your Answer**`, `**Point 1**`, `**Point 2**`, `**Point 3**`, `**What we reuse**`, `**Alternative we rejected & why**`, `**System invariants protected**`, or `**Local browser smoke (dev machine)**`. Do not add any new bold.
3. **Sizing strings keep their dash.** Humanizer §8 does not apply to `BS-XXXX (Y.Y SP — scope)` strings (technical-analysis gate 6 and `manifest.json`), the Model Fit banner, inline code, fenced code, paths, ticket IDs, SHAs, line citations, or Mermaid. Every other em or en dash in scoped prose goes.
4. **Epistemic separation.** Do not merge a sentence of Jira text with code reality, a Working Fallback, or a probable cause. Keep hedges that carry a real limit: "Probable", a Confidence level, "provisional", and a Fail Loud caveat.
5. **No new facts.** A ticket ID, story-point value, timestamp, person name, file path, line number, or SHA must already be in the draft. If a sentence needs a detail you do not have, write a simpler sentence.
6. **A zero-question PO fence is one or two sentences.** When `openPoQuestionsCount` is 0, the fence says no product decision is open, plus any non-Product dependency such as Legal copy or an Engage template edit. It never restates the acceptance criteria (Humanizer §26).
7. **Cross-ticket repetition is an editorial failure.** Compare sibling Jira analyses before finishing. Fixed headings and contractual wording may repeat. A copied explanation, disclaimer, glossary sentence, QA cadence, or sizing formula must be removed or replaced with evidence specific to this story. Do not rotate boilerplate through synonyms.
8. **Jira change bullets keep the house voice.** Bullets in the Jira Technical Analysis fence say what can be, should be, or will have to be done, and a current-state bullet starts with "Currently" and carries its change. Humanizer §7, §9, §11, and technical-analysis gates 2 and 3 do not rewrite them into actor sentences, and repeated "Currently" or "The ... can be" openers are not a tell. Never split a "Currently ..., so ..." pair, and never rename a thing to vary the wording.

## What each skill rewrites

Rewrite prose only. Leave code blocks, inline code, commands, paths, YAML, JSON keys, tables of numbers, link targets, and Mermaid unchanged.

| Skill and step | Rewrite this | Leave this |
| :--- | :--- | :--- |
| `/refine-story` Step 4, `/triage-bug` Step 5 | `brief.md` prose in sections 1, 2, and 4: the `### 1.1` and `### 1.2` walkthrough, the three pitch points, the section 2.2 lines, the ready answers, and the Bucket bullets. | Every heading, section 3 and its matrix, the bug RCA hypothesis table, code blocks, Mermaid, and the banner lines. |
| `/refine-story` Step 5, `/triage-bug` Step 6 | Sentences inside the `po-questions.md` copy fence: the opening paragraph, each option, **Why we need a decision**, and the fallback. | The fence, the bold labels, and everything under Internal Engineering Evidence. |
| `/technical-analysis` Step 8 (Section 6 Phase C), `/triage-bug` Step 6 (Stage 7 fix plan) | Sub-bullets and any opening sentence in the `jira-tech-analysis.md` fence (change bullets keep the house voice, override 8), the `## How to Defend This in Refinement` prose in `agent-tech-spec.md`, and user-facing titles, outcomes, narratives, decision summaries, and test scenarios in `implementation-plan.json`. | House-format headings, paths, symbols, line numbers, **Open choice**, **Assumption**, metadata above the fence, the SP table, other agent-spec prose, plan IDs, statuses, snippets, contracts, source references, and a bug's Probable, Confidence, and Next Verification Step wording. |
| `/security-scan` Step 3b | `agent.fix` and the sentences in `agent.jira.description` for P0 units and batches in `.scratch/work/_security/<repo>.json`. | The `##` headings, advisory and finding IDs, package names and versions, file paths, acceptance commands, the **Estimate** line's SP figure, and `summary` and `labels`. |
| `/grill-ticket` Step 7 (when `brief.md` already exists) | Only sentences changed by the applied decisions, in the same scopes as `/sync-ticket`. | `grill-log.md` (the developer's answers stay as given), unchanged paragraphs, headings, and the section 3 matrix. |
| `/sync-ticket` Step 5 | Only sentences changed by the delta in the scopes above (`brief.md` sections 1, 2, and 4, both copy fences, `How to Defend`, and plan prose). | Unchanged paragraphs, headings, the section 3 matrix, code, and sizing strings. |
| `/refine-story` Step 3b, `/triage-bug` Step 4b, `/technical-analysis` Step 4b | The paragraph under the brief's DevOps Handoff section (`## 5.`, or `## 6.` in the advisory brief) and the sentences inside the `devops-handoff.md` copy fence. | The DevOps Handoff table, paths, globs, levels, finding IDs, commands, and the `### DevOps handoff` bullets in the Jira fence (house voice). |
| `/refine-story` Step 4, `/technical-analysis` Step 7 | Sentences inside the `decisions-fyi.md` copy fence: the opening paragraph, each decision's explanation, and the closing reply line. | The fence, the bold quoted AC labels, the numbering, and the deviation IDs. |
| `/implement-ticket` Step 6 | **What Changed** bullets in the pull request fence and **What was built** bullets in the QA fence. | The branch and commit block, both checklists, the local browser smoke lines, **Environment / Config** bullets, and **How to Test** steps. |
| `/teach-me` Steps 3 and 5 | Layer 1, the prose between code snippets in Layer 3, and Layer 4. | The Model Fit banner, Layer headings, fenced code, and Mermaid. |
| `/evolve-workflow` prose edit to `README.md` or `USAGE_GUIDE.md` | The edited prose (file mode). | Code blocks, commands, link targets, and the model table. |
| Human memos under `.scratch/work/` and prose in `.wiki/domain/` | `## How to Defend This in Refinement` paragraphs and any memo written for a person. | Code citations, tables, and headings. |

After the rewrite, `/technical-analysis` reruns gates 1 to 10, the Phase D deletion pass, and `scripts/audit-jira-prose.mjs`; a gate failure wins, so rewrite again until both pass.

## Self-check before you write the file

- Headings, fence count, and fence order match the draft and the template's parser comment.
- No bold was added, and every template label above is still bold.
- In the Jira fence, every "Currently" bullet still has its paired change, each thing keeps the name on the **Names** line, and each file has at most one keep-as-is bullet.
- Sizing strings still read `BS-XXXX (Y.Y SP — scope)`.
- No sentence mixes Jira wording, code evidence, and a fallback, and no new ID, number, name, path, or SHA appeared.
- No §8 dash survives outside the exemptions, and no curly quotes remain (§21).
- A zero-question PO fence is one or two sentences.
- The chat reply carries the `Humanizer:` footer line for this file.
