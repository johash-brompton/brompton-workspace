---
name: evolve-workflow
description: On-demand Layer 3 meta-improvement skill for the Brompton Agentic Engineering Workflow. Runs retrospective friction audits across completed tickets (.scratch/work/ and .wiki/LOG.md), scaffolds new skills/subagents/templates using the Layer 3 Synchronization Matrix, and enforces the 75-line anti-bloat cap on always-on .cursor/rules/*.mdc files. Use when the user invokes /evolve, /evolve-workflow, or asks to optimize, upgrade, or add features to the workflow itself.
---

# `/evolve-workflow` — Layer 3 Self-Evolution & Anti-Bloat Skill

Maintains and evolves **Layer 3 (The Workflow Engine itself)**—`AGENTS.md`, `.cursor/rules/`, `.cursor/skills/`, `.cursor/agents/`, `.scratch/work/_templates/`, `README.md`, and `USAGE_GUIDE.md`—through an explicit, human-gated loop that prevents prompt bloat and orphan references.

## 1. Model Fit Banner
Always output this banner first:
- `🎯 Model Fit: Tier Standard | Operating Mode: Meta-Evolution (Human Approval Gate Required Before Layer 3 Edits)`

---

## 2. Three Operating Modes

Determine which mode applies from the user's prompt:

1. **Mode A — Retrospective Friction Audit (`/evolve-workflow retro`)**:
   - Inspects `.scratch/work/*/` (`brief.md`, `po-questions.md`, `jira-tech-analysis.md`, `manifest.json`), recent entries in `.wiki/LOG.md`, and `.wiki/invariants/cross-system-contracts.md`.
   - Identifies:
     - **Triage Leaks**: Questions in `po-questions.md` that could have been auto-resolved in Bucket A with a sharper rule in `.cursor/rules/02-ba-triage-discipline.mdc`.
     - **Invariant Promotions**: Recurring cross-system traps in `.wiki/invariants/` that deserve a 1-line summary in `.cursor/rules/01-brompton-architecture.mdc`.
     - **Template / Skill Gaps**: Repeated manual edits or missing sections in `.scratch/work/_templates/`.
     - **Humanizer Drift & Tell Audit**: Run `npm run prose:audit` (`scripts/audit-prose-tells.mjs --all`, which covers `.scratch/work/BS-*/` and `.scratch/work/SEC-*/`), then scan the same folders by hand for tells the script does not catch: split-sentence contrasts, three bullets with the same opening, verbless lines under the section 2.2 labels, curly quotes, host-specific model names in banners, and zero-question PO fences longer than two sentences.
2. **Mode B — Feature & Optimization Scaffolder (`/evolve-workflow <request>`)**:
   - Designs and applies a requested improvement, new slash skill, subagent enhancement, or dashboard schema update across all coupled Layer 3 files using the **Layer 3 Synchronization Matrix** below.
3. **Mode C — Rule Budget & Sync Linter (`/evolve-workflow lint-rules`)**:
   - Audits line counts across `.cursor/rules/*.mdc` against the **75-line hard cap** per file and verifies all skills, subagents, and templates are registered in `AGENTS.md`, `README.md`, and `USAGE_GUIDE.md`.

---

## 3. Execution Checklist & Human Approval Gate

Track this checklist with the todo tool; do not print it in the reply:
```markdown
- [ ] Step 1: Read `AGENTS.md`, `.cursor/rules/*.mdc`, and relevant skills/templates/tickets for the requested evolution
- [ ] Step 2: Run the Anti-Bloat & Safety Invariant Check (<= 75 lines per `.cursor/rules/*.mdc` file; zero weakening of Jira/Git guardrails)
- [ ] Step 3: Map all affected Layer 3 files using the Layer 3 Synchronization Matrix
- [ ] Step 4: Checkpoint — Present proposed Layer 3 changes (Why, Files Touched, Line Budget Impact) and confirm with user (unless user already authorized direct execution)
- [ ] Step 5: Apply surgical Layer 3 edits and append an `evolve` audit entry to `.wiki/LOG.md`
```

---

## 4. The Layer 3 Synchronization Matrix (No Orphan Upgrades)

Whenever you add or modify a workflow capability, verify every applicable row in this matrix so the distro never drifts out of sync:

| Change Type | Files That Must Be Updated Together |
| :--- | :--- |
| **New or Renamed Skill (`.cursor/skills/<name>/SKILL.md`)** | 1. `.cursor/skills/<name>/SKILL.md` (with Model Fit Banner + Checklist)<br>2. `AGENTS.md` (§1.1 Operating Modes & §6 Tier Routing)<br>3. `.cursor/rules/00-core-colleague-and-safety.mdc` (§4 Model Fit Banner)<br>4. `README.md` (Workflow Slash Skills list)<br>5. `USAGE_GUIDE.md` (Step-by-step guide & Section 4 Model Cheat Sheet) |
| **New or Updated Subagent (`.cursor/agents/<name>.md`)** | 1. `.cursor/agents/<name>.md`<br>2. Parent skill(s) in `.cursor/skills/*/SKILL.md` that delegate to it<br>3. `AGENTS.md` & `README.md` subagent catalog |
| **Any edit under `.cursor/skills/` or `.cursor/agents/` (Dual-Host Parity)** | 1. The canonical file under `.cursor/`<br>2. Run `.\scripts\setup-workspace.ps1` so `.claude/skills/` and `.claude/agents/` mirror it byte for byte (never hand-edit `.claude/skills` or `.claude/agents`)<br>3. `CLAUDE.md` must still import `AGENTS.md` and every `.cursor/rules/*.mdc` file<br>4. Banners name a tier (`Tier Fast`, `Tier Standard`, `Tier Deep`), never a host tool or specific model |
| **Hook or MCP change** | 1. `scripts/hooks/guard-shell.mjs`, `workflow-git.mjs`, and `gh-policy.mjs` (one guard, both payload schemas) with `guard-shell.test.mjs`, `scripts/hooks/hooks.json`, `.claude/settings.json`, and the guard self-tests in `scripts/verify-workspace.mjs`<br>2. `scripts/mcp.template.json` (the generated `.cursor/mcp.json` and `.mcp.json` stay git-ignored) |
| **Promoted Cross-System Invariant** | 1. Detailed citation + code proof in `.wiki/invariants/cross-system-contracts.md`<br>2. Concise 1-bullet summary in `.cursor/rules/01-brompton-architecture.mdc` (§2) |
| **Dashboard Artifact / Template Change** | 1. `.scratch/work/_templates/*.template.md` (including `advisory-brief.template.md` for `SECURITY` tickets) and/or `manifest.schema.json`<br>2. Generating skill (`refine-story`, `triage-bug` including advisory mode, `technical-analysis`, `implement-ticket`)<br>3. The template's parser-contract comment, `dashboard/server.mjs` heading parsers, and `scripts/audit-prose-tells.mjs` section scope<br>4. `.cursor/skills/humanizer/brompton-overrides.md` scope table when humanized prose moves<br>5. `USAGE_GUIDE.md` artifact description |
| **Prose edit to `README.md` or `USAGE_GUIDE.md`** | 1. The edited guide, prose only<br>2. File-mode pass from `.cursor/skills/humanizer/SKILL.md` with `.cursor/skills/humanizer/brompton-overrides.md` (code blocks, commands, link targets, and the model table stay)<br>3. If the set of humanized outputs changes, update `brompton-overrides.md` and the generating skill together |

---

## 5. Anti-Bloat & Safety Guardrails (Mandatory)

1. **75-Line Hard Ceiling on `.cursor/rules/*.mdc`**:
   - Always-applied rules in `.cursor/rules/` are injected into every turn. To keep the agent sharp on any model tier and prevent context dilution, no `.mdc` file in `.cursor/rules/` may exceed **75 lines**.
   - **Compression-Before-Addition**: If adding a new rule pushes an `.mdc` file over 75 lines, move detailed examples into `.wiki/` or the relevant `.cursor/skills/*/SKILL.md` file and compress existing bullets first.
2. **Immutable Safety Core**:
   - `/evolve-workflow` must **never** weaken the 100% Read-Only Jira guardrail, the Human-Controlled Product-Repo Git guardrail (`no commit/push/merge/rebase/PR` in `brompton-vsf`, `brompton-cornerstone`, `brompton-integrations`), the workspace rules (no commit on or push to `main`, no force-push, no `--admin` merge, `--ff-only` sync after a squash merge), the deny-by-default `gh` policy, or `scripts/hooks/guard-shell.mjs`, `workflow-git.mjs`, and `gh-policy.mjs`.
   - Ship the evolution through Git: on a `workflow/<slug>` branch, stage the changed workflow paths by name, commit, push, open a PR with `gh pr create`, and merge it with `gh pr merge --squash --delete-branch` once `npm test` passes, then return to `main` with `git pull --ff-only` (`AGENTS.md` §5). Leave unrelated working-tree edits unstaged.
3. **Audit Trail in `.wiki/LOG.md`**:
   - Every completed Layer 3 evolution must append an entry to `.wiki/LOG.md`:
     ```markdown
     ## [YYYY-MM-DD] evolve | <Short Summary of Layer 3 Upgrade>
     - **Mode**: `retro` | `feature` | `lint-rules`
     - **Layer 3 Files Updated**: ...
     - **Rule Line Budgets**: `00-core` (XX/75), `01-arch` (XX/75), `02-triage` (XX/75)
     ```
