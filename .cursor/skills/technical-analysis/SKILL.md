---
name: technical-analysis
description: Generates dual Technical Analysis artifacts in Scout Mode—(1) a size-adaptive Tier S/M/L Jira Technical Analysis for Three Amigos (PO/QA/Dev) and (2) a full 9-Point AI-Agent Spec—plus calibrated 0.5-increment Dev Total SPs. Use when the user invokes /tech-spec, /technical-analysis, or asks to write the Jira Technical Analysis field for a story.
---

# `/tech-spec` — Dual Technical Analysis (Proportional Jira + AI Agent) & Dev Total SPs

Produces two artifacts under `.scratch/work/<TICKET-ID>/`:
1. **`jira-tech-analysis.md`** — Size-adaptive **Tier S / M / L** copy for the Jira **Technical Analysis** field (`customfield_11167`). Readable by PO, Delivery Lead, QA, and Dev (Three Amigos). Depth scales with complexity—never paste line-number dumps for small stories.
2. **`agent-tech-spec.md`** — Full **9-Point AI-Agent Spec** for `/implement-ticket` and `/senior-review` (exact files, line ranges, `ssrRef` keys, locking tests, Red-Green cases).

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
- [ ] Step 6: Write `jira-tech-analysis.md` using the **matching tier** from `_templates/jira-tech-analysis.template.md`
- [ ] Step 7: Write `agent-tech-spec.md` from `_templates/agent-tech-spec.template.md` (always full 9 points)
- [ ] Step 8: Update `manifest.json` (`devStoryPoints`, `artifacts.jiraTechAnalysis`, `artifacts.agentTechSpec`, both as full paths such as `.scratch/work/<TICKET-ID>/agent-tech-spec.md`). Move `workflowStage` from `READY_FOR_TECH_SPEC` to `READY_TO_IMPLEMENT` when `openPoQuestionsCount` is 0 (`/implement-ticket` still asks about any `RED` row). Leave `BLOCKED_ON_PO` as it is when a question is open. The dashboard then offers `/implement-ticket` on the fallback once `devStoryPoints` exists. Each `referenceTickets` entry is `BS-XXXX (Y.Y SP — what that story was)`, never a bare id.
- [ ] Step 9: Run Section 6 on both artifacts. Rewrite every failing sentence before finishing. Do not stop while a gate fails.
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

## 4. Dual Output Rules

### 4A. `jira-tech-analysis.md` (Human / Three Amigos — proportional)
Follow `_templates/jira-tech-analysis.template.md`. Put **only the matching tier** inside the fenced Jira copy block. Use the template headings as written. Do not add `(Step-by-Step)` or `(Current → Proposed)`.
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
9. Verifier Loop, Locking Tests & QA Smoke Plan  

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
  "jiraTechAnalysis": "jira-tech-analysis.md",
  "agentTechSpec": "agent-tech-spec.md"
}
```

---

## 5. Epistemic Separation
Never mix in one paragraph: (1) Jira AC text, (2) verified code evidence with path:line @ SHA, (3) Working Fallback / recommendation. Keep Jira copy free of internal-only file walls; put surgical detail in `agent-tech-spec.md`.

## 6. Natural-Prose & Clarity Verification Checklist (Mandatory Self-Check Loop)

Run gates 1–8 on the fenced Jira block and on every prose sentence in `agent-tech-spec.md`. Gate 9 runs on the Jira fence only. If a gate fails, rewrite that sentence and run the list again. Stop only when gates 1–8 and the Humanizer self-check both pass.

1. **Named in customer language first.** The first mention of a UI area is what the customer sees (the "Find your closest store" section of the test-ride request page). An internal slug such as `closest-store section` is not that name.
2. **Every sentence has a subject, a verb, and an outcome.** `Allow, deny, and timeout.` and `None: no new environment variable` fail. QA bullets are full sentences. An imperative sentence such as "Open the page on the UK shop and confirm the hero appears." passes. Three or more bullets in a row that start with the same words (for example "The tester") fail.
3. **Cause, then mechanism, then what the customer sees.** `A refusal that falls back to New York` fails. Say who acts, what the page searches, and which shops stay hidden.
4. **Headings are colleague headings.** `(Step-by-Step)` and `(Current → Proposed)` fail. Use the headings in the template.
5. **Markets read as behaviour, not as a roster.** Shared behaviour in a sentence, then the differences (usual city, language, missing content). `Same path on Belgium, France, …` fails.
6. **Sizing comparisons carry size and scope.** `BS-3429 (5.5 SP — Store Finder Google Maps and marker slice)` passes. `BS-3429` alone fails, in the Jira rationale and in `manifest.json`.
7. **QA can act on every bullet.** Each bullet is one action and the result to expect. Allow, decline, and timeout are separate sentences when those paths exist.
8. **A cold read works.** A product owner, a tester, or a developer understands the fenced block without opening `agent-tech-spec.md` or guessing a missing verb.
9. **Humanizer pass on the Jira fence, then gates 1–8 again.** Read `.cursor/skills/humanizer/SKILL.md` and `.cursor/skills/humanizer/brompton-overrides.md`. Rewrite narrative sentences inside the fenced Jira block only, in embedded mode. Also rewrite the prose under `## How to Defend This in Refinement` at the end of `agent-tech-spec.md`. Leave the tier headings, the metadata bullets, the SP table below the fence, and the rest of `agent-tech-spec.md` unchanged. Sizing strings stay `BS-XXXX (Y.Y SP — scope)`. Then rerun gates 1–8. A failing gate wins: rewrite that sentence and repeat until the Humanizer self-check and gates 1–8 both pass.
