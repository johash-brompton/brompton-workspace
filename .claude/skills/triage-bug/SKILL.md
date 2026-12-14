---
name: triage-bug
description: Analyzes a Jira Bug ticket in Scout Mode—classifies failure source, scores Severity vs. Priority separately, traces Symptom to Probable Root Cause Analysis (RCA), applies Bug 3-Bucket Triage, and produces a surgical Fix Plan. Use when the user invokes /triage-bug, /bug-triage, or asks to triage, analyze, or root-cause a Jira bug.
---

# `/triage-bug` — Bug Triage, Probable RCA & Surgical Fix Plan Skill

Executes Brompton's **Bug Triage & Root Cause Analysis** workflow in **Scout Mode** (100% read-only on product repos and Jira). Turns a Jira Bug into a structured breakdown (classification, Severity vs. Priority, Probable RCA, Disposition) plus a copy-ready Fix Plan—without treating unverified hypotheses as confirmed fact.

Aliases: `/triage-bug BS-XXXX` | `/bug-triage BS-XXXX` | `/triage-bug SEC-<advisory-id> --advisory`

**Advisory mode** (`--advisory`, or any `ticketType: "SECURITY"` work such as a CVE or vendor security alert): the folder is `.scratch/work/SEC-<advisory-id>/`, the brief comes from `_templates/advisory-brief.template.md` instead of `bug-brief.template.md`, and Stage 5 traces the exposure path and fills the runtime and dependency inventory from `codebase-navigator` step 2.5 at `origin/dev`. Skip the Jira read and the Jira baseline (Steps 1 and 8) when no Jira ticket exists; read the advisory URL instead. When the folder holds `sec-baseline-findings.json` (opened by `/security-scan`), that file is the intake: read each `findingIds` entry from `<repo>/.sec-baseline/<runDir>/report.json` and its advisories, keep the manifest `/security-scan` wrote, and make the scanner's `scan --only <scanner>` re-run the verification step. Every other stage, gate, and audit still applies.

## 1. Model Fit & Frontier Escalation Banner
Always output this banner first:
- **Single-Repo Bug**: `🎯 Model Fit: Tier Standard | Operating Mode: Scout (Read-Only Product Code & Jira)`
- **Multi-Repo / Deep Regression**: `🎯 Model Fit: Tier Deep | Operating Mode: Scout (Read-Only Product Code & Jira)`
- **Frontier Escalation Check**: If the bug spans 2+ repositories, involves Nuxt 2 `ssrRef` hydration, or touches `brompton-cornerstone` checkout/payment (Adyen, CycleScheme, JobRad), display:
  `⚠️ FRONTIER MODEL ESCALATION RECOMMENDED: Complex hydration, cross-repo, or checkout/payment bug. Use the largest available model.`

## 2. Bug Triage Execution Checklist

Track this checklist with the todo tool; do not print it in the reply:
```markdown
- [ ] Step 0 (Jira Drift Gate): If `.scratch/work/<TICKET-ID>/` already holds triage artifacts, check `manifest.json` `jiraSync.stale` (or run `node dashboard/jira-sync.mjs check <TICKET-ID>`). When Jira changed, show the alert and route to `/sync-ticket <TICKET-ID>` instead of rebuilding.
- [ ] Step 0b (Repo Freshness Gate): Follow `AGENTS.md` §2 rule 5: `git fetch --all --prune` in each repo you cite, compare `HEAD` with `origin/dev` (or `origin/development`), record both SHAs in the `Verified Codebase` header, and re-read any `.wiki/` citation whose `Verified Commit` is behind.
- [ ] Step 1: Read Jira Bug (summary, steps, expected/actual, environment, comments, attachments, linked issues) + read-only JQL duplicate search
- [ ] Step 2: Consult `.wiki/INDEX.md`, query Graphify, then delegate the Symptom→RCA trace to the `codebase-navigator` subagent (`AGENTS.md` §2 rule 8) + JIT file-back
- [ ] Step 3: Classify failure source/type; score Severity vs. Priority separately; build Probable RCA (Symptom, Evidence, Candidate Cause, Confidence, Alternatives, Next Verification Step)
- [ ] Step 4: Run Bug 3-Bucket Triage + recommend explicit Disposition
- [ ] Step 4b (DevOps ownership): Run `node scripts/devops-ownership.mjs check <repo> <path>...` on every file the Fix Plan changes, including the lockfile and workflow an advisory fix runs through. Each match becomes a row in the brief's DevOps Handoff section (`## 5.`, or `## 6.` in the advisory brief), the `### DevOps handoff` block in `jira-tech-analysis.md`, and the manifest `devops` block (`.wiki/invariants/devops-ownership.md`). Apply the content rules to the planned change. When every planned file is owned (`devops.handoff: true`), write `devops-handoff.md` from `_templates/devops-handoff.template.md` instead of `agent-tech-spec.md` and `implementation-plan.json`, and say loudly that DevOps does this fix. Never set `askedOn` or `approvedBy` yourself
- [ ] Step 5: Write `.scratch/work/<TICKET-ID>/brief.md` from `_templates/bug-brief.template.md`, then run the Humanizer pass on the prose of sections 1, 2, and 4 (not the RCA hypothesis table)
- [ ] Step 6: Write `po-questions.md` (@QA/@PO clarifications; Humanizer pass on the copy fence only) + fix plan (`jira-tech-analysis.md` house format + `agent-tech-spec.md` 9-Point + adaptive `implementation-plan.json`) + Dev Total SPs
- [ ] Step 7: Write/Update `manifest.json` with `ticketType: "BUG"`, `bugTriage`, `devStoryPoints`, `openPoQuestionsCount`, and the artifact paths, then run `node scripts/audit-po-questions.mjs <TICKET-ID>`, `node scripts/audit-prose-tells.mjs <TICKET-ID>`, and `node scripts/audit-implementation-blueprint.mjs <TICKET-ID>`. Resolve every error; read each tell warning before you finish
- [ ] Step 8: Baseline the Jira state with `node dashboard/jira-sync.mjs ack <TICKET-ID>` so later comments raise a notification. Resolve every Product Owner fence error before this baseline.
```

---

## 3. The 8-Stage Bug Triage & RCA Pipeline

### Stage 1 — Intake & Evidence Normalization
Extract and **preserve raw evidence** (do not replace stack traces/logs with summaries only):
- Summary, Steps to Reproduce, Expected vs. Actual, Environment/Storefront (11 markets), Device/Browser, Build/Commit, HTTP status, stack traces, screenshots/attachments.
- **PII/Secret Redaction**: Before writing artifacts, redact emails, phones, tokens, payment data from logs/payloads.

### Stage 2 — Validity, Noise & Duplicate Check
- Confirm: Is this a real defect? Reproducible? Already tracked?
- Search Jira (read-only JQL/MCP), `.scratch/work/*/`, and `.wiki/` for similar component + failure signature + status/error message.
- **Never** merge on generic words alone (`timeout`, `error`, `broken`). Prefer component + evidence + environment + resolution history.
- If duplicate: set `bugTriage.duplicateOf` and Disposition `Close with Rationale (Duplicate)`.

### Stage 3 — Failure Classification & Component Routing
Assign:
- **Failure Source**: `Application Defect` | `External API / Integration Failure` (Randem, Salesforce, BigCommerce, Bloomreach, Adyen, CycleScheme, JobRad) | `Environment / Config / Env-Var Trap` | `Runtime / Dependency version` (Node, package, or lockfile version; CVE advisories) | `Data / CMS Content Issue` | `Test / Flaky Automation` | `Duplicate / Working as Designed`
- **Defect Category**: `Functional` | `UI / Layout` | `SSR / Hydration` | `Performance` | `Security / PII / GDPR` | `Regression`
- Route to repo (`brompton-vsf` | `brompton-cornerstone` | `brompton-integrations`) via `.wiki/` + Graphify.

### Stage 4 — Severity vs. Priority (Keep Separate)
- **Severity** (technical impact): `CRITICAL` (checkout/payment outage, security/PII leak, crash, no workaround) | `HIGH` (major journey broken for a segment/market) | `MEDIUM` (degraded with workaround) | `LOW` (cosmetic/minor UX)
- **Priority** (business/release urgency): `P1` Immediate/hotfix/release blocker | `P2` Current/next sprint | `P3` Scheduled backlog | `P4` Deferred with rationale
- Never derive Priority automatically from Severity alone.

### Stage 5 — Symptom vs. Probable Root Cause Analysis (RCA)
Trace: Observed Symptom → Intermediate Signals (composable / `ssrRef` / middleware) → Candidate Root Cause (file:lines).
Structured RCA output (hypotheses, not confirmed truth until verified):
1. Observed Symptom
2. Supporting Evidence (code citations + logs)
3. Probable Root Cause Hypothesis
4. Confidence (`HIGH` / `MEDIUM` / `LOW`)
5. Alternative Hypotheses
6. Next Verification Step (what to run/check before `/implement-ticket`)
7. Ranked hypotheses: one row per hypothesis, the probable one included, with the observation that would prove it wrong, how to check it, and the cost of checking. Rank by cost, cheapest first, and make row 1 the Next Verification Step. A hypothesis with no observation that could disprove it is not ready: sharpen it or drop it. In Scout Mode the checks are reads, tests, and requests a person can run; tagged debug logging (`[DEBUG-<ticket>]`) belongs to `/implement-ticket`, and every tagged line is removed before the handover.

Delegate call-chain tracing to the `codebase-navigator` subagent (`AGENTS.md` §2 rule 8; Symptom-to-RCA protocol).

### Stage 6 — Bug 3-Bucket Triage & Disposition
Before any `@QA` / `@PO` question, climb the Ponytail ladder and place items in:
- **Bucket A — Confirmed & Reproducible in Code**: Clear root cause + expected behavior; no blockers. Document in `brief.md` only.
- **Bucket B — Missing Evidence / Env / Upstream**: Need QA repro logs, storefront/env detail, or vendor fix. Ask in `po-questions.md` + defensive fallback.
- **Bucket C — Spec vs. UX / Product Decision**: Reported "bug" conflicts with written intent or needs product choice. Crisp Option A vs. B in `po-questions.md`.

**Disposition** (pick one): `Immediate Fix` | `Schedule in Sprint` | `Await QA/PO Clarification` | `Close with Rationale (Duplicate / By Design)`

Delegate Bucket classification to the `ba-refinement-analyst` subagent (`AGENTS.md` §2 rule 8; Bug Triage & RCA Audit Protocol).

### Stage 7 — Surgical Fix Plan (Dual Output + Dev Total SPs)
Follow the same dual-output contract as `/technical-analysis` (see that skill for the SP rubric and tier rules), with bug-specific framing:

1. **Calculate Dev Total SPs** (`baseScopeSp` + `uiAndSdkSp` + `cmsAndExternalSp` + `ssrAndBlastRadiusSp`) and assign Tier `S` / `M` / `L`.
2. **`jira-tech-analysis.md`** — The same Jira house format as `/technical-analysis`: one opening sentence with the probable cause (a current-behaviour finding, so the template allows it), a divider, then the system or file sections to change. Every bullet in those sections follows `/technical-analysis` §4A: "Currently ..., so ..." pairs, modal change bullets, the line inline, and one keep-as-is bullet per file. Label an unconfirmed cause with **Assumption**. Do not write two causes as if both were confirmed.
3. **`agent-tech-spec.md`** — Full 9-Point AI-Agent Spec with bug framing. Run the ordered editorial pipeline in Section 6 of `/technical-analysis`, including the Jira reference set, sibling-story comparison, the Phase D deletion pass, and `node scripts/audit-jira-prose.mjs <TICKET-ID>`. Resolve every audit error and high-confidence repetition warning before the manifest is updated. The nine points are:
   - Executive Summary (symptom → probable cause → fix target repo)
   - System Invariants Protected
   - Implementation Approach (Ponytail Minimalism)
   - Exact Files to Modify
   - Blockers / Feasibility Ceilings / Dependencies
   - Blast Radius & 11 Storefronts
   - CMS / Env / Config Dependencies
   - Security / PII / GDPR
   - Verifier Loop: reproduce with failing test first (**Red**) → surgical fix (**Green**) → QA smoke
4. **`implementation-plan.json`** — Author the adaptive runtime flow and numbered fix sequence from the finished bug `agent-tech-spec.md` using `/technical-analysis` Section 4D. The evidence states the Probable cause, its Confidence, and the Next Verification Step until that step has passed. Write a confirmed cause only for a Bucket A bug. Run `node scripts/audit-implementation-blueprint.mjs <TICKET-ID>` and resolve every error.

### Stage 8 — Human Review Gate & Dashboard Sync
- Set `manifest.ticketType` = `"BUG"`, fill `bugTriage` and `devStoryPoints`, set `workflowStage` (`BLOCKED_ON_PO` if Bucket B/C open; `READY_FOR_TECH_SPEC` or `READY_TO_IMPLEMENT` if Bucket A and Fix Plan complete; `CLOSED` with `closed` per `.wiki/invariants/workflow-guardrails.md` (Jira Drift Alerts) when Jira shows the bug archived, closed as Won't Do, or resolved without a fix).
- High/Critical severity or Low RCA confidence → recommend human review before `/implement-ticket`.
- Do **not** mutate Jira; only write copy-ready blocks under `.scratch/work/<TICKET-ID>/`.

---

## 4. Mandatory Deliverables in `.scratch/work/<TICKET-ID>/`

1. **`brief.md`** — from `_templates/bug-brief.template.md`, or `_templates/advisory-brief.template.md` in advisory mode (sections 1–4; dashboard-compatible headings).
2. **`po-questions.md`** — fenced copy block for `@QA` repro requests and/or `@PO` behavior/priority decisions; internal notes below.
3. **`jira-tech-analysis.md`** — House-format Root Cause & Fix Plan for the Jira Technical Analysis field.
4. **`agent-tech-spec.md`** — Full 9-Point AI-Agent Spec for `/implement-ticket`.
5. **`implementation-plan.json`** — Adaptive interactive blueprint for the Technical Analysis meeting, derived from `agent-tech-spec.md`.
6. **`manifest.json`** — `ticketType: "BUG"` (`"SECURITY"` in advisory mode) + `bugTriage` + `devStoryPoints` + `artifacts.implementationPlan` matching `manifest.schema.json`.

## 5. Humanizer pass (embedded, scoped)

Read `.cursor/skills/humanizer/SKILL.md` and `.cursor/skills/humanizer/brompton-overrides.md` before Step 5. What to rewrite in Steps 5 and 6 is set by the scope table in `brompton-overrides.md`; the overrides win on conflict.

- Rewrite each scoped section in embedded mode as soon as you draft it (`brief.md` sections 1, 2, and 4 one at a time, then the `po-questions.md` fence), not in one pass at the end.
- The fix-plan prose in Step 6 goes through the `/technical-analysis` Section 6 pipeline once (Stage 7); its structural edit runs before the sentence rewrite.
- When no question is open, the fence is one or two plain sentences (the zero-question rule in the overrides). Save `openPoQuestionsCount`, then `node scripts/audit-po-questions.mjs <TICKET-ID>` checks that fence.
- The artifact stays clean. Add one chat line per file: `Humanizer: <file> sections <list>, <n> tells removed (§ids)`.

## 6. Epistemic Separation (Bugs)
Never mix in one paragraph:
1. **Observed Symptom** (literal Jira/QA report),
2. **Verified Code Evidence** (file:line @ commit SHA),
3. **Probable RCA Hypothesis / Fix Recommendation** (provisional until verification step passes).
