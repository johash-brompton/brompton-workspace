---
name: technical-analysis
description: Generates Technical Analysis artifacts in Scout Mode—(1) a size-adaptive Tier S/M/L Jira Technical Analysis for Three Amigos (PO/QA/Dev), (2) a full 9-Point AI-Agent Spec, and (3) a presentation-ready Engineering Manager Brief derived from that spec—plus calibrated 0.5-increment Dev Total SPs. Use when the user invokes /tech-spec, /technical-analysis, asks to write the Jira Technical Analysis field for a story, or asks for a manager brief for the Technical Analysis meeting.
---

# `/tech-spec` — Technical Analysis (Jira + AI Agent + Engineering Manager Brief) & Dev Total SPs

Produces three artifacts under `.scratch/work/<TICKET-ID>/`:
1. **`jira-tech-analysis.md`** — Size-adaptive **Tier S / M / L** copy for the Jira **Technical Analysis** field (`customfield_11167`). Readable by PO, Delivery Lead, QA, and Dev (Three Amigos). Depth scales with complexity—never paste line-number dumps for small stories.
2. **`agent-tech-spec.md`** — Full **9-Point AI-Agent Spec** for `/implement-ticket` and `/senior-review` (exact files, line ranges, `ssrRef` keys, locking tests, Red-Green cases). This file is canonical.
3. **`engineering-manager-brief.md`** — One-page brief for the engineering manager in the Technical Analysis meeting: how we build it, a solution flow diagram, the files we touch, how we contain the change, and how we prove nothing else breaks. It is a projection of `agent-tech-spec.md` and `manifest.json`, never a second investigation.

Also calculates **Dev Total SPs** (`0.5` increments) using Brompton's rule (**`1 SP` ≈ 4 hours** tracked coding, unit tests, story testing, and PR) and writes `devStoryPoints` into `manifest.json`.

## 1. Model Fit & Frontier Escalation Banner
Always output this banner first:
- **Single-Repo Story**: `🎯 Model Fit: Tier Standard | Operating Mode: Scout (Read-Only Product Code)`
- **Multi-Repo or High Blast-Radius Story**: `🎯 Model Fit: Tier Deep | Operating Mode: Scout (Read-Only Product Code)`
- **Frontier Escalation Check**: If the spec spans 2+ repositories or alters checkout/payment state machines, display:
  `⚠️ FRONTIER MODEL ESCALATION RECOMMENDED: Cross-repo or checkout state machine spec. Use the largest available model.`

## 2. Pre-Flight Verification Checklist

```markdown
- [ ] Step 0 (Pre-Flight Jira Drift Gate): Read `manifest.json` `jiraSync.stale`. If true, or if `node dashboard/jira-sync.mjs check --slot-aware <TICKET-ID>` finds changes, STOP and show the alert. Ask the user to run `/sync-ticket <TICKET-ID>` first so the spec is never written against stale requirements. Continue only if the user explicitly says to proceed anyway.
- [ ] Step 1: Read `.scratch/work/<TICKET-ID>/brief.md` (if present) and `.wiki/INDEX.md` + `.wiki/invariants/cross-system-contracts.md`
- [ ] Step 2: Run `codebase-navigator` (Graphify `query_graph` before broad Grep/Read) to verify exact file paths, signatures, exports, and line numbers
- [ ] Step 3: Run `blast-radius-auditor` (`graphify affected --depth 2`, plus Grep for Vue templates / Stencil HTML)
- [ ] Step 4: Check RED blockers — label Final Agreed Requirements vs Explicit Working Fallback
- [ ] Step 5: Calculate Dev Total SPs (4-factor rubric) and assign Complexity Tier S / M / L
- [ ] Step 6: Draft `jira-tech-analysis.md` using the **matching tier** from `_templates/jira-tech-analysis.template.md`
- [ ] Step 7: Draft `agent-tech-spec.md` from `_templates/agent-tech-spec.template.md` (always full 9 points)
- [ ] Step 8: Run the ordered editorial pipeline in Section 6. The structural edit happens before sentence-level Humanizer changes.
- [ ] Step 8b: Derive `engineering-manager-brief.md` from the finished `agent-tech-spec.md` with `_templates/engineering-manager-brief.template.md` and the source map in Section 4D. Run the Section 6 Phase C Humanizer pass on its scoped prose, then run `node scripts/audit-manager-brief.mjs <TICKET-ID>` and resolve every error.
- [ ] Step 9: Run `node scripts/audit-jira-prose.mjs <TICKET-ID>`. Resolve every error and each high-confidence repetition warning, then update `manifest.json` (`devStoryPoints`, `artifacts.jiraTechAnalysis`, `artifacts.agentTechSpec`, `artifacts.engineeringManagerBrief`). Write `devStoryPoints` before the brief audit runs, because the audit compares the brief with it. Move `workflowStage` from `READY_FOR_TECH_SPEC` to `READY_TO_IMPLEMENT` when `openPoQuestionsCount` is 0 (`/implement-ticket` still asks about any `RED` row). Leave `BLOCKED_ON_PO` as it is when a question is open. Each `referenceTickets` entry is `BS-XXXX (Y.Y SP — what that story was)`, never a bare id.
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

### 4A. `jira-tech-analysis.md` (Human / Three Amigos — proportional)
Follow `_templates/jira-tech-analysis.template.md`. Put **only the matching tier** inside the fenced Jira copy block. Use the template headings as written. Do not add `(Step-by-Step)` or `(Current → Proposed)`.
- Keep source paths, component names, state keys, line numbers, and configuration namespaces out of the fence. Name the customer-facing area and outcome instead.
- Define a platform only when its role changes this story's decision, boundary, or QA result. Define it once.
- Do not copy explanatory sentences from sibling analyses. Shared contractual wording and the fixed template structure may remain identical.
- **Tier S**: Summary and approach · What we will change · How we will check it, and the estimate
- **Tier M**: What the customer sees today, and what changes · Content, admin, and external systems · Where the work lands · What stays as it is, and what QA should try · Estimated effort
- **Tier L**: The Tier M story, plus How the journey runs · Limits, markets, and stories we depend on · Whether to split

Below the fence: Dev Total SPs Calculation table (factors, rationale, reference tickets). **Do not** paste that table into Jira.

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
  "engineeringManagerBrief": ".scratch/work/<TICKET-ID>/engineering-manager-brief.md"
}
```

### 4D. `engineering-manager-brief.md` (Engineering Manager — derived, one page)
Follow `_templates/engineering-manager-brief.template.md`. Write it only after `agent-tech-spec.md` is complete and has passed its gates. Do not run Graphify, Grep, or a subagent for it. Every fact comes from these sources:

| Brief section | Source |
| :--- | :--- |
| Metadata bullets | `manifest.json` `ticketId`, `targetRepositories`, `verifiedCommit`, `devStoryPoints.total`, `devStoryPoints.tier`; Specification Basis from agent spec section 1 |
| At a glance | Agent spec section 1, One-sentence outcome |
| How we will build it | Agent spec section 3, Chosen approach |
| Solution flow | Agent spec sections 3 and 4, as a three-to-six node Mermaid flowchart |
| Files we will touch | Every path in the agent spec section 4 Modify and Create tables, with no line numbers |
| How we contain the change | Agent spec sections 2 and 6 |
| How we prove it is safe | Agent spec section 9 (baseline, new tests, locking tests, QA smoke) |
| Dependencies, risks, and open decisions | Agent spec sections 5 and 7, `openPoQuestionsCount`, and `requirementsSummary.red` |
| Likely manager questions | Agent spec `How to Defend This in Refinement` |

- The brief may name repository paths, because the manager asks which files change. Line numbers, state keys, and test mutants stay in the agent spec.
- When the agent spec changes, regenerate the affected brief sections from it. Never edit the brief to say something the agent spec does not.
- Tier S may drop `Dependencies, risks, and open decisions` only when nothing is open. Tier M and L keep every section.
- `node scripts/audit-manager-brief.mjs <TICKET-ID>` must report zero errors. It checks metadata against the manifest, the file list against agent spec section 4, the headings, the diagram, open decisions, placeholders, line numbers, and customer data. An `OLDER_THAN_SPEC` warning means the agent spec changed later; regenerate the brief or confirm the change did not touch a source section.

---

## 5. Epistemic Separation
Never mix in one paragraph: (1) Jira AC text, (2) verified code evidence with path:line @ SHA, (3) Working Fallback / recommendation. Keep Jira copy free of internal-only file walls; put surgical detail in `agent-tech-spec.md`.

## 6. Jira Editorial Pipeline & Clarity Verification (Mandatory)

Run these phases in order. Sentence polish must not preserve a repetitive or badly ordered draft.

### Phase A — Structural edit
1. Read `.cursor/skills/humanizer/references/technical-prose-signals.md`, `editorial-strategies.md`, and `jira-quality-standard.md`.
2. Give each section one job. Lead with the customer or editor outcome, then keep only the mechanism, boundary, decision, or test needed to support it.
3. Stop at the reasoning completion point. Remove repeated introductions, second conclusions, catalog sentences, and context that belongs to the Epic or a sibling story.
4. Keep Jira requirements, verified code evidence, and recommendations in separate paragraphs.

### Phase B — Audience and sentence edit
Run gates 1–8 on the fenced Jira block and on every prose sentence in `agent-tech-spec.md`.

1. **Named in customer language first.** The first mention of a UI area is what the customer sees (the "Find your closest store" section of the test-ride request page). An internal slug such as `closest-store section` is not that name.
2. **Every sentence has a subject, a verb, and an outcome.** `Allow, deny, and timeout.` and `None: no new environment variable` fail. QA bullets are full sentences. An imperative sentence such as "Open the page on the UK shop and confirm the hero appears." passes. Three or more bullets in a row that start with the same words (for example "The tester") fail.
3. **Cause, then mechanism, then what the customer sees.** `A refusal that falls back to New York` fails. Say who acts, what the page searches, and which shops stay hidden.
4. **Headings are colleague headings.** `(Step-by-Step)` and `(Current → Proposed)` fail. Use the headings in the template.
5. **Markets read as behaviour, not as a roster.** Shared behaviour in a sentence, then the differences (usual city, language, missing content). `Same path on Belgium, France, …` fails.
6. **Sizing comparisons carry size and scope.** `BS-3429 (5.5 SP — Store Finder Google Maps and marker slice)` passes. `BS-3429` alone fails, in the Jira rationale and in `manifest.json`.
7. **QA can act on every bullet.** Each bullet is one action and the result to expect. Allow, decline, and timeout are separate sentences when those paths exist.
8. **A cold read works.** A product owner, a tester, or a developer understands the fenced block without opening `agent-tech-spec.md` or guessing a missing verb.

### Phase C — Humanizer and corpus check
1. Read `.cursor/skills/humanizer/SKILL.md` and `brompton-overrides.md`. In embedded mode, rewrite narrative sentences inside the Jira fence and the prose under `## How to Defend This in Refinement` in `agent-tech-spec.md`. Leave tier headings, metadata, the SP table, and all other agent-spec prose unchanged.
1b. Rewrite the prose sentences in the `engineering-manager-brief.md` fence the same way: At a glance, the approach lines, the What changes cells, and the bullets under containment, proof, risks, and manager questions. Leave its headings, metadata bullets, bold labels, file paths, and Mermaid unchanged. Gate 8 for this brief means an engineering manager can explain the change from the fence alone. The sibling comparison in step 2 does not apply to it; the manager audit replaces it.
2. Compare the Jira fence with sibling `jira-tech-analysis.md` files. Fixed headings and contractual wording may repeat. Remove or replace copied explanations, disclaimers, glossary sentences, QA cadence, and sizing prose with story-specific evidence. Do not rotate boilerplate through synonyms.
3. Rerun gates 1–8, then run `node scripts/audit-jira-prose.mjs <TICKET-ID>`. Resolve every error and every high-confidence repetition warning. Other warnings require a deliberate read, not mechanical vocabulary changes.
