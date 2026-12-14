---
name: technical-analysis
description: Generates Technical Analysis artifacts in Scout Mode after a one-question-at-a-time developer grill on approach choices, cross-story contracts, and new prototype mismatches—(1) a Jira Technical Analysis in the house format recent Website stories use, (2) a full 9-Point AI-Agent Spec, and (3) an adaptive interactive Implementation Blueprint derived from that spec—plus calibrated 0.5-increment Dev Total SPs. Use when the user invokes /tech-spec, /technical-analysis, asks to write the Jira Technical Analysis field for a story, or asks for an implementation blueprint for the Technical Analysis meeting.
---

# `/technical-analysis` — Technical Analysis (Jira + AI Agent + Implementation Blueprint) & Dev Total SPs

Produces three artifacts under `.scratch/work/<TICKET-ID>/`:
1. **`jira-tech-analysis.md`** — Copy for the Jira **Technical Analysis** field (`customfield_11167`). The fenced block follows the engineering manager's house format: one section per external system or repository file, starting at the first section, with "Currently ... so ..." pairs, modal change bullets, inline line numbers, and one keep-as-is bullet per file. A one-file change stays one file section. Story-point arithmetic stays below the fence.
2. **`agent-tech-spec.md`** — Full **9-Point AI-Agent Spec** for `/implement-ticket` and `/senior-review` (exact files, line ranges, `ssrRef` keys, locking tests, Red-Green cases). This file is canonical.
3. **`implementation-plan.json`** — The adaptive interactive blueprint for the Technical Analysis meeting. It is a story-specific projection of `agent-tech-spec.md` and `manifest.json`, never a second investigation or a fixed node template.

Also calculates **Dev Total SPs** (`0.5` increments) using Brompton's rule (**`1 SP` ≈ 4 hours** tracked coding, unit tests, story testing, and PR) and writes `devStoryPoints` into `manifest.json`.

## 1. Model Fit & Frontier Escalation Banner
Always output this banner first:
- **Single-Repo Story**: `🎯 Model Fit: Tier Standard | Operating Mode: Scout (Read-Only Product Code; developer grill before the spec)`
- **Multi-Repo or High Blast-Radius Story**: `🎯 Model Fit: Tier Deep | Operating Mode: Scout (Read-Only Product Code; developer grill before the spec)`
- **Frontier Escalation Check**: If the spec spans 2+ repositories or alters checkout/payment state machines, display:
  `⚠️ FRONTIER MODEL ESCALATION RECOMMENDED: Cross-repo or checkout state machine spec. Use the largest available model.`

## 2. Pre-Flight Verification Checklist

```markdown
- [ ] Step 0 (Pre-Flight Jira Drift Gate): Read `manifest.json` `jiraSync.stale`. If true, or if `node dashboard/jira-sync.mjs check <TICKET-ID>` finds changes, STOP and show the alert. Ask the user to run `/sync-ticket <TICKET-ID>` first so the spec is never written against stale requirements. Continue only if the user explicitly says to proceed anyway. Run `node scripts/check-contracts.mjs check <TICKET-ID>` in the same step: a sibling change it reports (a contract this story consumes changed, was removed, or newly names this story) stops the step the same way. `prototypeSync.stale` (the epic links a prototype this story has not read, or the file changed) does not stop the step: name it in one line, run `/refine-story` Step 1b for the version the epic links now, and carry the changed screens into the Step 4a grill.
- [ ] Step 0b (Repo Freshness Gate): Follow `AGENTS.md` §2 rule 5: `git fetch --all --prune` in each repo you cite, compare `HEAD` with `origin/dev` (or `origin/development`), record both SHAs in the `Verified Codebase` header, and re-read any `.wiki/` citation whose `Verified Commit` is behind.
- [ ] Step 1: Read `.scratch/work/<TICKET-ID>/brief.md` (if present) and `.wiki/INDEX.md` + `.wiki/invariants/cross-system-contracts.md`. Re-read the code under any `> [!unverified]` or `> [!contradicted]` callout in `.wiki/` before relying on that claim. Ticket ids and system names in page properties are Obsidian wikilinks (`"[[BS-3800]]"`, `"[[Randem Retail]]"`), and the generated notes `.wiki/tickets/<TICKET-ID>.md` and `.wiki/systems/<Name>.md` only summarise the manifest and `systems.json`, so open those before citing them. Read the design inventory the brief's `Design Source` line names. The field list comes from the AC and the brief's grill decisions; the prototype is indicative and fills only what the AC leaves silent, labelled `from the prototype (indicative)`. Read `grill-log.md` so a settled decision is never asked again. A brief with no `Design Source` line on an epic that links a prototype predates the design pass: run Step 1b now and take its differences into the Step 4a grill.
- [ ] Step 2: Delegate to the `codebase-navigator` subagent (`AGENTS.md` §2 rule 8) to verify exact file paths, signatures, exports, and line numbers (Graphify `query_graph` before broad Grep/Read)
- [ ] Step 3: Delegate to the `blast-radius-auditor` subagent (`AGENTS.md` §2 rule 8) for the blast-radius audit (`graphify affected --depth 2`, plus Grep for Vue templates / Stencil HTML)
- [ ] Step 4: Check RED blockers — label Final Agreed Requirements vs Explicit Working Fallback. Merge-alone check: when an acceptance criterion depends on an unshipped sibling (for example store cards another story fills), state what the page shows if this story merges first, and record it as an **Assumption** or **Open choice** in the fence.
- [ ] Step 4a (Developer grill): Before Steps 6 and 7 write anything, run the developer grill from `.cursor/skills/grill-ticket/SKILL.md` sections 3-6 and 9 on (1) each approach choice the recon left open (which existing pattern, composable or helper to extend, caller isolation, test strategy), (2) each `### Cross-story contracts` row this story will provide or consume, and (3) each acceptance-criteria-vs-prototype difference added to the design inventory since the brief's `Design Source` (Bloomreach copy as one grouped item). Check each candidate against `.wiki/` (GLOSSARY, `decisions/`, domain and invariant pages), the brief's Bucket A and `grill-log.md`, and the code first; ask only what they leave open. One question per turn with a recommended answer. The spec records each answer as `Decided by developer in grill, <date>`, and a choice the developer leaves open stays an **Open choice**. Headless or bot run: write the questions to `grill-log.md` as pending (section 3b there), keep each as an **Open choice** with your recommendation as the **Assumption**, and say so in the report
- [ ] Step 4b (DevOps ownership): Run `node scripts/devops-ownership.mjs check <repo> <path>...` on every file the spec changes, and apply the content rules (`.wiki/invariants/devops-ownership.md`). Each match goes into the `### DevOps handoff` block of the Jira fence, the brief's DevOps Handoff section, and the manifest `devops` block (keep any `askedOn`, `approvedBy`, `approvedOn` already recorded; never set them yourself). When `devops.handoff` is true and `approvedBy` is empty, write `devops-handoff.md` from `_templates/devops-handoff.template.md`, set `artifacts.devopsHandoff`, skip Steps 7, 8b and 10, and say loudly that DevOps owns this fix. Once DevOps has approved you making the change, write the spec as normal
- [ ] Step 5: Calculate Dev Total SPs (4-factor rubric) and assign Complexity Tier S / M / L
- [ ] Step 6: Draft `jira-tech-analysis.md` from `_templates/jira-tech-analysis.template.md`. Fill the **Names** line first, then put only the house-format block in the Jira fence. Delete every system or file section this story does not change.
- [ ] Step 7: Draft `agent-tech-spec.md` from `_templates/agent-tech-spec.template.md` (always full 9 points). Fill its `### AC deviations` block from `manifest.json` `acDeviations` (or `None.`), and write the QA smoke list with one item per acceptance-criteria line first, each quoted verbatim (`source: ac`), then the spec-derived items. A difference this spec introduces becomes a new `acDeviations` row and a line in `decisions-fyi.md`, never a silent choice
- [ ] Step 8: Run the ordered editorial pipeline in Section 6. The structural edit happens before sentence-level Humanizer changes.
- [ ] Step 8b: When `implementation-plan.json` does not exist, author it from `_templates/implementation-plan.schema.json` and Section 4D. When it already exists, follow Section 4D and regenerate only the affected nodes, edges, steps, and evidence. Project every fenced code block from `agent-tech-spec.md` into an evidence snippet before the audit. Run `node scripts/audit-implementation-blueprint.mjs <TICKET-ID>` and resolve every error. Leaving `snippets` empty does not resolve `SNIPPET_MISSING` while a code fence remains, and deleting a snippet does not resolve `SNIPPET_PROVENANCE` while its fence remains.
- [ ] Step 9: Run `node scripts/audit-jira-prose.mjs <TICKET-ID>`. Resolve every error (including `STATE_WITHOUT_CHANGE`, `KEEP_SPRAWL`, `CONDITIONAL_INSTRUCTION`, and `MISSING_DEPENDENCY`), each high-confidence repetition warning, and each `UNMARKED_STATE` or `MISSING_LINE_REF` warning that a cold reader would trip on, then update `manifest.json` (`devStoryPoints`, `artifacts.jiraTechAnalysis`, `artifacts.agentTechSpec`, `artifacts.implementationPlan`). Write `devStoryPoints` before the blueprint audit runs, because the audit compares the plan with it. Move `workflowStage` from `READY_FOR_TECH_SPEC` to `READY_TO_IMPLEMENT` when `openPoQuestionsCount` is 0 and `node scripts/audit-pending-grill.mjs <TICKET-ID> --stage=READY_TO_IMPLEMENT` passes (`/implement-ticket` still asks about any `RED` row). When that audit fails, a headless run left grill items pending in `grill-log.md`: set `BLOCKED_ON_PO` and name the pending items in the reply. Leave `BLOCKED_ON_PO` as it is when a question is open. When Jira shows the ticket archived, closed as Won't Do, or resolved without delivery, and the spec's decision is to change nothing, set `CLOSED` with `closed` per `.wiki/invariants/workflow-guardrails.md` (Jira Drift Alerts) instead. Each `referenceTickets` entry is `BS-XXXX (Y.Y SP — what that story was)`, never a bare id.
- [ ] Step 10 (Contracts): Run `node scripts/check-contracts.mjs ack <TICKET-ID>` when this story consumes a contract, then `node scripts/check-contracts.mjs check <TICKET-ID>`. Resolve every error. List each consumer it flags in the chat reply as `Next: /sync-ticket BS-XXXX`.
```

---

## 3. Calibrated Dev Total SPs Rubric (`0.5` Increments)

```text
Dev Total SPs = baseScopeSp + uiAndSdkSp + cmsAndExternalSp + ssrAndBlastRadiusSp
```

| Factor | Allowed values | Guidance |
| :--- | :--- | :--- |
| **Base Scope** (`baseScopeSp`) | `0.5`, `1.0`, `1.5`, `2.0`, `2.5`, `3.5` | `0.5` = 1-line/attribute; `1.0` = 1–2 files + unit test; `2.0` = 2–4 files moderate logic; `2.5` = new page shell / 3–5 files; `3.5` = vertical slice 5+ files |
| **UI / SDK** (`uiAndSdkSp`) | `0.0`, `0.5`, `1.0` | `0.5` = SCSS/modal/observer; `1.0` = Maps/Places/complex multi-state UI |
| **CMS / External** (`cmsAndExternalSp`) | `0.0`, `0.5`, `1.0` | `0.5` = few Bloomreach/metafield/Randem wirings; `1.0` = large CMS schema or new API token orchestration |
| **SSR / Blast Radius** (`ssrAndBlastRadiusSp`) | `0.0`, `0.5` | `0.5` = `useAsync`/`ssrRef`, `checkout.js`, or shared helpers needing caller isolation |

**Historical anchors** (Website stories): `BS-1189`/`BS-3217` (0.5), `BS-3430`/`BS-3813` (1.0), `BS-1461` (1.5), `BS-3431`/`BS-3664` (2.0), `BS-3662`/`BS-3801` (2.5-class), `BS-3429`/`BS-3803` (3.5+ base / deep slice).

### Automatic Tier Selection
- **`0.5`–`1.5` SP** (single-repo, non-checkout) → **`TIER_S`** Concise Change Card
- **`2.0`–`3.5` SP** → **`TIER_M`** Standard Three-Amigos Spec
- **`4.0+` SP** OR spans 2+ repos OR checkout/payment → **`TIER_L`** Deep Feature Breakdown (flag split consideration if `>= 5.0`)

---

## 4. Output Rules

### 4A. `jira-tech-analysis.md` (Jira house format)
Follow `_templates/jira-tech-analysis.template.md`; its example is the engineering manager's sample and is the target shape. The fenced block is a list of changes a developer can make from verified evidence in `agent-tech-spec.md`. Current state, rationale, and the preserve list stay in the agent spec, except where a bullet below needs them.

- Start at the first `###` section. No opening paragraph and no divider, unless the finding is that no change is needed or the analysis reports current behaviour; then one sentence and `---`.
- One `###` section per external system or repository-relative file this story actually changes. `### Bloomreach` and `### pages\Product\Product.vue` match the house format. `### Files`, `### Notes`, and the old tier headings do not. External systems first, then source files, config, new pages, styles, and tests.
- Every top-level bullet names a change in the house modal voice: "can be called", "should be moved", "will have to be registered". A current-state sentence starts with "Currently" and carries its change in the same bullet (", so ...") or in a sub-bullet.
- Put the line number inline where the next edit needs it ("in line 149", "between lines 99 and 234"). Never cite a line of code this story does not change.
- When `manifest.dependsOn` names the ticket that creates a file, the first bullet of the first section says so: "This file is created by BS-XXXX, so these changes land once that story is merged." Later bullets name the element or symbol. A sibling that fills a slot later gets one clause on the bullet that adds the slot. Never write "If X is already there" or "Until BS-XXXX fills it"; check the code or ask.
- One bullet per file lists everything to leave alone ("... will have to be maintained as-is"). No other "stays", "leave", "does not", or "keep out" bullets.
- Sub-bullets only for the change paired with a "Currently" bullet, an edge case, or an exact value; at most three. Test files get one bullet per test case. A manual browser check is the last bullet of the test section, only when automated tests cannot verify it.
- Use the **Names** line above the fence: one name per thing, never alternated (not hero, banner, and picture for one element).
- Symbols and components in bold, routes and composables in italic, backticks only for exact code values. A content-schema section may list field names and types as short bullets.
- Rationale is at most one clause, and only when it justifies a removal. Keep the Red-Green test matrix, the full blast-radius write-up, and the factor arithmetic in `agent-tech-spec.md` and the calculation table below the fence.
- Define a platform only when its role changes this story's decision or the edit. Define it once, outside the fence or in the opening sentence.
- Do not copy explanatory sentences from sibling analyses. The section order may stay the same.
- Mark an unresolved choice with **Open choice** and a stated assumption with **Assumption**. Name who confirms an open choice, and what the implementation should assume if nobody replies. Do not present two implementations as if both were agreed.
- Delete every unused section and every angle-bracket placeholder.

Below the fence: Dev Total SPs Calculation table (factors, rationale, reference tickets). **Do not** paste that table into Jira. Complexity tier still selects how deep the agent spec goes. It does not select a second Jira outline.

### 4B. `agent-tech-spec.md` (AI Agent — always full 9 points)
Follow `_templates/agent-tech-spec.template.md` regardless of tier:
1. Executive Summary  
2. System Invariants & Cross-System Contracts  
3. Implementation Approach (Ponytail Ladder)  
4. Exact Files to Modify & Create (paths + line ranges)  
5. Technical Blockers & Story Dependencies  
6. Blast Radius & 11 Storefronts  
7. CMS / Env / Config Dependencies  
8. Security / PII / GDPR  
9. Verifier Loop, Locking Tests & QA Smoke Plan. Each unit-test row names the exact input, the oracle from the acceptance criteria or the approved fallback, and the one changed line that test must kill. The oracle does not come from the implementation the model is about to write.

**Section 4 placement.** Before writing a Create row, list the target folder and its siblings, and follow `.cursor/rules/01-brompton-architecture.mdc` §3. A new pure helper in a composable goes into that composable's `helpers/index.ts` as a Modify row. Every Create row fills the `Follows` column with an existing file that has the same layout. In the "leave unchanged" list, name functions, exports, and `ssrRef` keys. A file goes on that list only when nothing in it may change, because listing `helpers/index.ts` as a whole forces a new loose file (BS-3799).

**Section 4 cross-story contracts.** When another story will call, render, or configure something this story provides, write one row per contract in `### Cross-story contracts` (template §4) and name every consumer. That row is the only written copy of the contract. When this story consumes a sibling's contract, cite it as `BS-XXXX#C1` in Sections 4 and 5, do not restate the rule, and add `{ "contract": "BS-XXXX#C1" }` to `manifest.consumes`. When the sibling has no row yet for what this story needs, add the row to the sibling's spec table (a `.scratch/work/` edit) rather than describing the need only here, so the sibling is flagged. BS-3799 wrote its follow-ups for BS-3803 and BS-3812 as rows in its own blocker table, and neither sibling heard about them.

### 4C. `manifest.json` updates

`referenceTickets` is a sizing comparison, not a list of neighbours. Each string must match `BS-XXXX (Y.Y SP — short scope)`. Prefer a finished story of similar shape. Name an unshipped sibling only to say which page or helper this story fills, and never as the only comparison.
```json
"devStoryPoints": {
  "total": 3.0,
  "tier": "M",
  "baseScopeSp": 2.5,
  "uiAndSdkSp": 0.0,
  "cmsAndExternalSp": 0.5,
  "ssrAndBlastRadiusSp": 0.0,
  "rationale": "...",
  "referenceTickets": [
    "BS-3429 (5.5 SP — Store Finder Google Maps and marker slice)"
  ]
},
"artifacts": {
  "jiraTechAnalysis": ".scratch/work/<TICKET-ID>/jira-tech-analysis.md",
  "agentTechSpec": ".scratch/work/<TICKET-ID>/agent-tech-spec.md",
  "implementationPlan": ".scratch/work/<TICKET-ID>/implementation-plan.json"
}
```

### 4D. Adaptive `implementation-plan.json`
Follow `_templates/implementation-plan.schema.json`. Write the plan only after `agent-tech-spec.md` is complete and has passed its gates. Do not investigate product code again. Every fact comes from the agent spec or manifest, and every snippet is an exact verified or proposed excerpt from the spec.

1. Draw the ticket's real runtime path from the customer's action through the page, application logic, external systems, and visible result. Use concrete titles such as `Test-ride page requests location`; never use `Entry`, `Change`, `Files`, `Where the customer starts`, or other reusable headings.
2. Add the smallest numbered build sequence that implements that path. Attach each step to the runtime nodes it changes. A step groups cohesive files and tests; it is not automatically one step per file.
3. Derive each display-only status from the approved spec: `blocked` for a hard unresolved blocker, `depends_on` for a named prerequisite, `complete` only for already-delivered work, and `ready` otherwise.
4. Assign role visibility deliberately. `overview` shows the complete runtime story. `product` emphasizes customer outcomes and decisions. `developer` includes files, contracts, and code. `qa` includes tests and expected results. `risks` includes blockers, dependencies, security, and blast radius.
5. Put exact paths, snippets, decisions, tests, market rules, security constraints, and source sections in evidence. Keep node titles and outcomes concise enough to understand on the canvas.
6. Copy each fenced code block in the agent spec into `evidence.snippets` as its complete fence body. Set `language` and `sourceSection` from that fence. Set `kind` to `proposed` when the fence is a new function, and `verified` when the fence quotes current code. A diagram fence such as `mermaid` is not a code snippet. Every code fence must appear in at least one snippet. A node that does not own that code keeps an empty `snippets` array.
7. When a plan already exists, regenerate only affected nodes, edges, steps, and evidence. Keep every snippet whose full `code` still equals a current fence, and replace a snippet from the new fence when that fence changes. Do not delete a snippet to make the audit pass, and do not rewrite the whole plan for a small specification delta. Author the plan from scratch only when `implementation-plan.json` is absent, then rerun the complete audit.

`node scripts/audit-implementation-blueprint.mjs <TICKET-ID>` must report zero errors. It checks metadata, concrete labels, runtime structure, step links, files, tests, external systems, open decisions, snippet provenance, code-fence coverage, and customer-data safety. `SNIPPET_MISSING` means a fenced code block has no exact snippet. `SNIPPET_PROVENANCE` means a snippet is not the complete current fence, or its language or source section does not match. Empty snippets stay valid only when the spec has no code fence. A `PLAN_OLDER_THAN_SPEC` warning means the source changed later and requires a deliberate regeneration check. A `COMPOSABLE_LAYOUT` warning means a Section 4 Create row puts a loose file at the root of a `composables/use<Name>/` folder. Move it into `helpers/index.ts` (or `types/index.ts`) as a Modify row, or keep it only when its `Follows` cell names an existing root-level sibling. A `PRESERVE_CONFLICT` error means a Modify or Create path also appears in "Leave these files unchanged". Take the file off that list and name the functions or exports to keep instead. A `FOLLOWS_MISSING` warning means a Create row has no `Follows` cell. Fill it with an existing sibling, or write why no sibling exists.

---

## 5. Epistemic Separation
Never mix in one bullet: (1) Jira acceptance text, (2) a verified file, symbol, or line, (3) an **Open choice** or **Assumption**. File bullets cite the verified location, and a "Currently" bullet states verified code, not ticket wording. The nine-point spec still holds the full verifier plan, and the story-point table stays below the fence.

## 6. Jira Editorial Pipeline & Clarity Verification (Mandatory)

Run these phases in order. Sentence polish must not preserve a repetitive or badly ordered draft.

### Phase A — Structural edit
1. Read `.cursor/skills/humanizer/references/technical-prose-signals.md`, `editorial-strategies.md`, and `jira-quality-standard.md`.
2. Give each section one system or one file, and every top-level bullet one change. Move current-state and rationale sentences that carry no change back to `agent-tech-spec.md`. Merge every "stays", "leave", and "does not" line into the single keep-as-is bullet for that file.
3. Stop at the reasoning completion point. Remove repeated introductions, second conclusions, catalog sentences, and context that belongs to the Epic or a sibling story.
4. Keep Jira requirements, verified code evidence, and open choices in separate bullets.

### Phase B — Audience and sentence edit
Run gates 1–10 on the fenced Jira block. Run gates 2, 3, 5, and 6 on every prose sentence in `agent-tech-spec.md`. The agent spec keeps the nine-point headings from its own template.

1. **Section titles name the system or the file.** `### Bloomreach` and `### pages\Product\Product.vue` pass. `### Files` and `### Where the work lands` fail.
2. **No explanatory fragment hides who acts or what results.** Short sentences are allowed. `Allow, deny, and timeout.` and `None: no new environment variable` fail. A field-schema bullet such as `Primary CTA Label (String)` may stay a name and a type. In the Jira fence, the house modal voice ("can be removed") and repeated "Currently" or "The ... can be" openers on top-level change bullets pass; the same-opening rule applies to the agent spec and to sub-bullets.
3. **Cause, then mechanism, then the result.** `A refusal that falls back to New York` fails. Say who acts, what the page or service does, and which result the customer or the caller sees. In the Jira fence this gate applies to sub-bullets and to an optional opening sentence, not to top-level change bullets.
4. **Headings are system or path headings.** `(Step-by-Step)` and `(Current → Proposed)` fail. Use the headings in the template, then delete the ones this story does not need.
5. **Markets read as behaviour, not as a roster.** Shared behaviour in a sentence, then the differences (usual city, language, missing content). `Same path on Belgium, France, …` fails.
6. **Sizing comparisons carry size and scope.** `BS-3429 (5.5 SP — Store Finder Google Maps and marker slice)` passes. `BS-3429` alone fails, in the rationale below the fence and in `manifest.json`.
7. **Each file bullet can be implemented.** It names the change, and the symbol or line when that is how the next edit finds the spot. An **Open choice** names the two options and who confirms them.
8. **A cold read works.** A developer who has not seen the ticket discussion can see the files to change and what counts as done without opening `agent-tech-spec.md`. The agent spec still carries the test matrix.
9. **Current state is marked and paired.** Every current-state sentence starts with "Currently" and its change sits in the same bullet or a sub-bullet. Every top-level bullet names a change or is the single keep-as-is bullet. `The banner receives no link props.` and `This page does not write sf_results.` fail.
10. **One name per thing.** Every element uses the name on the **Names** line throughout the fence. `hero`, `banner`, and `picture` for one element fail.

### Phase C — Humanizer and corpus check
1. Read `.cursor/skills/humanizer/SKILL.md` and `brompton-overrides.md`; the overrides scope table sets what to rewrite. In embedded mode, rewrite each scoped section as soon as Phases A and B finish for it (each Jira `###` section, then `## How to Defend This in Refinement`), not in one pass at the end.
1b. Project or refresh snippets from the agent spec before this pass. Then rewrite the scoped `implementation-plan.json` prose node by node. Do not rewrite snippet `code`. A cold reader must understand the implementation from the interactive blueprint alone.
1c. The artifact stays clean. Add one chat line per file: `Humanizer: <file> sections <list>, <n> tells removed (§ids)`.
2. Compare the Jira fence with sibling `jira-tech-analysis.md` files. Fixed headings and contractual wording may repeat. Remove or replace copied explanations, disclaimers, glossary sentences, QA cadence, and sizing prose with story-specific evidence. Do not rotate boilerplate through synonyms.
3. Rerun gates 1–10.

### Phase D — Deletion-only pass
1. Re-read the fence against `_templates/jira-tech-analysis.template.md` and gates 1–10. Delete every sentence that breaks a rule. Do not add or reword anything else in this pass; if a deletion leaves a gap a developer needs, move the fact into the bullet's change clause in Phase B and rerun it.
2. Run `node scripts/audit-jira-prose.mjs <TICKET-ID>`. Resolve every error and every high-confidence repetition warning. Other warnings require a deliberate read, not mechanical vocabulary changes.
