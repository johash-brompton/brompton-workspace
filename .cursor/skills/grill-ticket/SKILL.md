---
name: grill-ticket
description: Interviews the developer about a Jira story's open decisions in Scout Mode, one question at a time with a recommended answer, before or alongside /refine-story. Its sections 3-6 and 9 are also the developer grill step inside /refine-story and /technical-analysis. Looks up facts itself, asks only for decisions, refuses to record a vague answer until the developer confirms a concrete reading, routes Product-only decisions to po-questions.md, and drafts glossary entries and provisional ADRs for the developer to confirm. Use when the user invokes /grill-ticket or /grill, or asks to be grilled or interviewed about a ticket.
---

# `/grill-ticket` — One-Question-at-a-Time Ticket Interview

Walks the developer through the decisions a ticket raises, one question per turn, until no open decision is left and the developer confirms shared understanding. Adapted from the `grilling` and `domain-modeling` skills in `mattpocock/skills` (see `.scratch/work/_workflow/aihero-skills-adoption-proposal.md`). Scout Mode: product repositories and Jira are read-only, and writes go only to `.scratch/work/<TICKET-ID>/` and `.wiki/`.

This file is the one interview engine in the workspace. `/refine-story` and `/technical-analysis` run sections 3-6 and 9 as their developer grill step instead of keeping their own copy.

## 1. Model Fit Banner
Output this banner first: `🎯 Model Fit: Tier Standard | Operating Mode: Scout (Interview; writes only to .scratch/work/ and .wiki/)`. For an Epic, use Tier Deep.

## 2. Execution Checklist

Track this checklist with the todo tool; do not print it in the reply:
```markdown
- [ ] Step 0 (Gates): Run the Jira drift gate and the sibling contract check exactly as `/refine-story` Step 0 does, and the Repo Freshness Gate (`AGENTS.md` §2 rule 5). A stale ticket routes to `/sync-ticket` before any question
- [ ] Step 1: Read the Jira ticket, parent Epic, edit history, and comments (read-only), `.wiki/INDEX.md`, `.wiki/domain/GLOSSARY.md`, and any existing `brief.md`, `po-questions.md`, and `grill-log.md` in `.scratch/work/<TICKET-ID>/`. When the epic links a prototype, read its design inventory (`/refine-story` Step 1b; run that step first if none exists for the current version): the acceptance criteria are the requirement and the prototype is indicative, so every difference in the inventory's section 3 becomes a developer decision under section 3a. Re-read the code under any `> [!unverified]` or `> [!contradicted]` callout in `.wiki/` before relying on that claim. Ticket ids and system names in page properties are Obsidian wikilinks (`"[[BS-3800]]"`, `"[[Randem Retail]]"`), and the generated notes `.wiki/tickets/<TICKET-ID>.md` and `.wiki/systems/<Name>.md` only summarise the manifest and `systems.json`, so open those before citing them.
- [ ] Step 2: Delegate recon to the `codebase-navigator` subagent and the candidate list to the `ba-refinement-analyst` subagent (`AGENTS.md` §2 rule 8). Everything the ladder settles (rungs 1-6) is Bucket A and is never asked
- [ ] Step 3: Build the decision tree in `grill-log.md` (section 3): every open decision, what it depends on, and who owns it (Developer or Product)
- [ ] Step 4: Ask one question per turn (section 4), verify the answer (section 5), record it, and recompute what can be asked next
- [ ] Step 5: Offer glossary entries and provisional ADRs as they come up (section 6). Write each only after the developer confirms its wording
- [ ] Step 6: When no open decision is left, show the closing summary and get the developer's confirmation of shared understanding
- [ ] Step 7: Hand off (section 7)
```

## 3. The Decision Tree (`grill-log.md`)

Keep the state in `.scratch/work/<TICKET-ID>/grill-log.md` so a session can stop and resume. Create the folder if it does not exist. The file has four parts, in this order, plus a fifth from section 3b when a headless run left decisions pending:

1. A header: ticket ID, date, and the `Verified Codebase` SHAs from Step 0.
2. **Open decisions**: one row per decision with an ID (`D1`, `D2`, …), a one-line title, `Depends on` (decision IDs or `—`), and `Owner` (`Developer` or `Product`).
3. **Settled decisions**: per ID, the question as asked, the developer's answer in their own words, the confirmed reading (section 5), where it was recorded, the date, and which run asked it (`/grill-ticket`, `/refine-story` or `/technical-analysis`). A decision settled from the docs instead of the developer cites the page or file.
4. **Routed to Product**: per ID, the Bucket (B or C), the developer's recommended fallback, and the reason Product must decide.

A decision is askable when everything in its `Depends on` column is settled or routed. Ask the askable decision that blocks the most others first; on a tie, ask the one that turns a requirement `RED`.

**Who owns a decision.** The developer can settle implementation scope, technical approach, test strategy, which existing pattern to follow, and every mismatch between the acceptance criteria and the prototype (section 3a). A question about what the customer sees, which markets get it, or which of two conflicting requirements wins is owned by Product. Still ask the developer about it, because their answer becomes the Recommended Fallback, but record it under **Routed to Product**, never as settled. A developer's answer is never written down as a Product confirmation (`AGENTS.md` §1.2, Strict Epistemic Separation).

### 3a. Acceptance criteria vs. prototype

The acceptance criteria, Feature Descriptions and Jira comments (newest edit wins) are the requirement, and QA tests against them. The PO's prototype gives the team an idea of the design; it is not a finished design (`.cursor/rules/02-ba-triage-discipline.mdc`). So:

- Each row of the design inventory's section 3 ("Differences to discuss with the developer") that this story owns is one decision with `Owner` `Developer`. The recommended answer is "the criteria win" unless the criteria are silent, in which case it is "follow the prototype (indicative)".
- Never settle a mismatch silently, and never route one to Product on your own. It goes under **Routed to Product** only when the developer says Product must decide, with the developer's answer as the fallback.
- **Bloomreach copy is one item.** Headings, intro sentences, button labels and help lines on a page whose copy comes from Bloomreach (the VSF config document or the CMS, set by editors per market) are editor content, not code requirements. Ask about them as one grouped decision ("these wording differences are editor content; the code keeps a UK English fallback of <list>"), never one question per string.
- An element only the prototype shows, with no criterion behind it, is asked as "build it as indicative, or leave it out?", recommended answer by what the criteria imply.

### 3b. Pending decisions (headless runs)

A run with nobody to answer (dashboard auto-sync, a dashboard bot run, any `BROMPTON_RUN_MODE=scout` run started without a chat) cannot grill. It still builds the tree, writes each open decision with its recommended answer to a fifth part of `grill-log.md`, **Pending (no developer present)**, and settles none of them. It writes no requirement from a pending decision: the brief row stays on the criteria with "Pending developer grill" in its fallback cell. The next interactive run asks the pending decisions first.

## 4. One Question per Turn

Each turn holds exactly one question, in plain markdown so it works in any tool, and stays under about 12 lines:

```markdown
**Q<n> (D<id>) — <short title>**  ·  <k> open after this

<One to three sentences: what the ticket says, what the code does today (`path:lines @ SHA`), and why a decision is needed.>

➡️ **Recommended**: <the answer you would pick, and the reason in one clause>

Reply **yes** to accept, give your own answer, or say **don't know**.
```

- Word the question so that **yes** accepts the recommendation.
- Facts are your job. If a question needs something the code, Jira, or `.wiki/` can answer, delegate the lookup to `codebase-navigator` and ask a different askable question meanwhile. Never ask the developer to look something up.
- **Check against the docs before asking.** Test each candidate question against `.wiki/domain/GLOSSARY.md`, `.wiki/decisions/` (ADRs), the relevant `.wiki/domain/` and `.wiki/invariants/` pages, the epic's sibling grill logs, and the code at the SHA in the header (ladder rungs 1-6). If one of them answers it, record the answer as settled with that citation, re-read at its source first (`AGENTS.md` §2 rule 5 wiki trust gate), and do not ask. When the developer's answer contradicts a glossary entry or an ADR, say so in the next turn.
- Do not stack questions, add a second question as a footnote, or ask "anything else?" before the tree is empty.
- During this skill, each turn is one question in this shape instead of the status report in `AGENTS.md` §1.3.

## 5. Verify Before You Record (No Vague Answers)

Record an answer only when it is concrete enough that someone could check a diff or a test against it. An answer is vague when it:

- hedges (`probably`, `I think`, `should be fine`, `maybe`, `I guess`),
- defers without a rule (`whatever's easiest`, `up to you`, `same as usual`, `like before`, `as normal`),
- leaves out the case it covers (which page, which markets, what happens on empty, error, or timeout), or
- names a thing with a word the glossary lists under `_Avoid_`, or with two words for one thing.

When an answer is vague, do not record it. Restate it as one specific reading and ask the developer to confirm it with yes or no, for example: *"I read that as: the participating list is empty in Japan, so the form shows the no-shops message and selects nothing. Is that right?"* Repeat until the developer confirms a concrete reading. A plain **yes** to your recommendation counts as confirmed, because the recommendation was already concrete.

**Don't know** is a valid answer. Ask whether it should go to Product. On yes, record it under **Routed to Product** with your recommendation as the fallback. On no, keep the decision open, note what would settle it, and move to the next question.

Record each confirmed answer in `grill-log.md` before asking the next question.

## 6. Glossary Entries and Provisional ADRs (Developer Confirms First)

- **Glossary.** When the ticket or the developer uses a word that conflicts with `.wiki/domain/GLOSSARY.md`, say so in that turn. When a term settles, show the proposed entry in that page's format (what it is, plus `_Avoid_`), and write it only after the developer confirms the wording.
- **Provisional ADR.** When a settled decision passes the three-part admission test in `.scratch/work/_templates/adr.template.md` (hard to reverse, surprising without context, a real trade-off), show a short draft: title, the decision in one or two sentences, and the alternative it beat. Write `.wiki/decisions/ADR-NNN-<slug>.md` from the template only after the developer confirms. The Status line reads `PROVISIONAL (Pending PO confirmation on <TICKET-ID>)` when Product owns the decision, or `Developer scope, <date>. Not a Product confirmation.` when the developer does. Add a row to `.wiki/INDEX.md` Layer 2D. `/stow-knowledge` confirms or retires it after the ticket.
- Both offers count as one question turn each, in the section 4 shape. A vague confirmation of the wording follows section 5.

## 7. Closing and Hand-Off

1. When no open decision is left, post a summary of at most about 12 lines: how many decisions were settled, how many were routed to Product, the glossary entries and ADRs written, and the path to `grill-log.md`. Ask the developer to confirm that this matches their understanding. Do not hand off until they do.
2. **No `brief.md` yet**: the next command is `/refine-story <TICKET-ID>`, in the same conversation if possible. `/refine-story` reads `grill-log.md` and turns the settled and routed decisions into `brief.md` and `po-questions.md`.
3. **`brief.md` already exists**: apply the decisions surgically yourself, as `/sync-ticket` Step 4 does. A settled decision updates its matrix row in `brief.md` section 3 and its Bucket entry. A routed decision becomes a Bucket B or C question in `po-questions.md` with the developer's fallback. Update `openPoQuestionsCount` in `manifest.json` (Edit tool or `JSON.stringify`, never PowerShell), run the Humanizer pass on the changed sentences only, then run `node scripts/audit-po-questions.mjs <TICKET-ID>` and `node scripts/audit-prose-tells.mjs <TICKET-ID>`.
4. Append a `query-fileback` entry to `.wiki/LOG.md` when a glossary entry or ADR was written.

## 8. Negative Constraints
- Never route an acceptance-criteria-vs-prototype mismatch to Product unless the developer said Product must decide.
- Never settle a decision in a headless run; write it under **Pending**.
- Never write to Jira, and never edit a product repository.
- Never record a vague answer, and never record a Product-owned answer as settled.
- Never ask a question that rungs 1-6 of the ladder can answer.
- Never write a glossary entry or an ADR that the developer has not confirmed word for word.
- `grill-log.md` keeps the developer's answers as they gave them. The Humanizer does not rewrite it.

## 9. Embedded Use from `/refine-story` and `/technical-analysis`

Both skills call this engine at a fixed point, with the same rules and the same `grill-log.md`. Decision IDs continue from the existing log, so one ticket keeps one log across all three skills.

- **Inputs they pass**: the ticket's open-decision candidates from recon and the `ba-refinement-analyst` report, the design inventory rows for this story, and (from `/technical-analysis`) approach choices, the planned `### Cross-story contracts` rows, and any inventory row added since the brief's `Design Source`.
- **What runs**: sections 3 to 6 here, with section 3a for every mismatch and 3b in a headless run. Skip this skill's Steps 0-2 (the caller already ran its gates and recon) and section 7 (the caller writes the documents).
- **When the tree is empty**: post the section 7.1 summary, get the developer's confirmation, then return to the caller's next step. The caller records each answer as `Decided by developer in grill, <date>` and each routed one as its Bucket B or C question.
- **Nothing to ask**: when every candidate is settled by the docs or the ladder, say so in one line (`Grill: 0 questions, <n> settled from docs`) and continue.
