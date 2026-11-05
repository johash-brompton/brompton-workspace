# Brompton Agentic Engineering Workspace

A human-in-the-loop workspace for the Brompton Bicycle e-commerce platform (`brompton-vsf`, `brompton-cornerstone`, `brompton-integrations`). The working rules come from Andrej Karpathy's 5-pillar playbook, the Firstmate pattern (Scout mode for reading, Ship mode for coding), and the Ponytail 7-rung resolution ladder.

Start with [`USAGE_GUIDE.md`](USAGE_GUIDE.md). It covers setup, the daily ticket workflow, the slash commands, and which model to use. If you are picking up work already in progress, read [`HANDOVER.md`](HANDOVER.md) for the one-time machine setup and the current ticket snapshot.

The workflow works the same in Cursor and in Claude Code, and it never learns which one you opened. Clone the repository, put `brompton-vsf`, `brompton-cornerstone`, and `brompton-integrations` inside the folder or next to it, then run `npm run setup` (or `.\scripts\setup-workspace.ps1`) once. After that, open the folder in either tool. You can use both on the same day, one agent per task. Git ignores the three product repositories, `.env`, and the generated code graphs. It tracks `.wiki/`, the refined `BS-XXXX` ticket folders under `.scratch/work/`, and the ticket templates. To pull workflow, `.wiki/`, and ticket updates from teammates without losing local uncommitted ticket edits, run `npm run update` (or `.\update-workspace.ps1`) on `main`. It only fast-forwards, and it stops with instructions if your local `main` has commits that `origin/main` does not.

Launch the local engineering dashboard (`http://127.0.0.1:4321`):
```bash
npm run dashboard
```
On Windows you can also run `.\start-dashboard.ps1` or double-click `start-dashboard.cmd` in Explorer. The server uses built-in Node.js modules. Run `yarn` once so it can serve the pinned Three.js package used by the robot.

---

## Key architecture

- **Master contract**: [`AGENTS.md`](AGENTS.md). It defines the Senior Brompton Engineering Colleague persona, Karpathy's 8 rules (4 core and 4 multi-step safeguards), the 3-layer wiki schema, host-blind model tiers, the frontier-model escalation check, and the Jira and Git read-only limits.
- **Dual-host adapters**: [`CLAUDE.md`](CLAUDE.md) imports `AGENTS.md` and the three rules for Claude Code. `.claude/skills/` and `.claude/agents/` are mirrors of the canonical `.cursor/` copies, written by [`scripts/setup-workspace.mjs`](scripts/setup-workspace.mjs) (and its PowerShell wrapper [`scripts/setup-workspace.ps1`](scripts/setup-workspace.ps1)). The four hook scripts under [`scripts/hooks/`](scripts/hooks/) (shell guard, write scope, MCP write guard, telemetry) run in both tools and answer each tool's hook format. Model banners name a tier (Fast, Standard, Deep) instead of a tool.
- **Always-On Rules (`.cursor/rules/`, imported by `CLAUDE.md`)**:
  - [`00-core-colleague-and-safety.mdc`](.cursor/rules/00-core-colleague-and-safety.mdc): plain-English prose (every sentence names an action and a result), ticket text kept apart from code evidence and from recommendations, Karpathy's 8 rules, and the safety limits.
  - [`01-brompton-architecture.mdc`](.cursor/rules/01-brompton-architecture.mdc): how `brompton-vsf`, `brompton-cornerstone`, and `brompton-integrations` divide the work, plus the 11 storefronts and 7 cross-system limits.
  - [`02-ba-triage-discipline.mdc`](.cursor/rules/02-ba-triage-discipline.mdc): the 3-bucket question sort (`Bucket A: Auto-Resolved`, `Bucket B: Feasibility Mismatch`, `Bucket C: Business Contradiction`) and bug triage (`/triage-bug` scores severity apart from priority, and keeps a reported symptom apart from a confirmed cause).
- **Specialized Subagents (`.cursor/agents/`, mirrored to `.claude/agents/`)**: skill steps that say "Delegate to the `<name>` subagent" launch these in both tools (`AGENTS.md` §2 rule 8).
  - [`wiki-cartographer.md`](.cursor/agents/wiki-cartographer.md), [`codebase-navigator.md`](.cursor/agents/codebase-navigator.md), [`ba-refinement-analyst.md`](.cursor/agents/ba-refinement-analyst.md), [`blast-radius-auditor.md`](.cursor/agents/blast-radius-auditor.md), [`colleague-teacher.md`](.cursor/agents/colleague-teacher.md).
  - The navigator, the blast-radius auditor, and the cartographer query the local Graphify code graph (`.scratch/graphify/`, refreshed by [`scripts/graphify-sync.mjs`](scripts/graphify-sync.mjs)) before a wide file scan. Graphify does not replace `.wiki/`. The navigator can also trace a bug symptom along the call chain to a probable cause.
- **Workflow slash skills (`.cursor/skills/`)**:
  - `/extract-architecture` | `/refine-story` | `/triage-bug` | `/technical-analysis` | `/teach-me` | `/implement-ticket` | `/senior-review` | `/stow-knowledge` | `/wiki-lint` | `/bearings` | `/sync-ticket` | `/evolve-workflow`
  - The outputs rewritten by the writing pass in `.cursor/skills/humanizer/` are listed only in the scope table of [`brompton-overrides.md`](.cursor/skills/humanizer/brompton-overrides.md).
- **Karpathy 3-Layer Compounding LLM Wiki (`.wiki/`)**:
  - Day-1 pages: [`INDEX.md`](.wiki/INDEX.md), [`LOG.md`](.wiki/LOG.md), the onboarding baseline ([`onboarding-e-commerce-summary.md`](.wiki/raw/onboarding-e-commerce-summary.md)), repository maps ([`brompton-vsf.md`](.wiki/architecture/brompton-vsf.md), [`brompton-cornerstone.md`](.wiki/architecture/brompton-cornerstone.md), [`brompton-integrations.md`](.wiki/architecture/brompton-integrations.md)), and [`cross-system-contracts.md`](.wiki/invariants/cross-system-contracts.md).
- **Dashboard-Ready Ticket Workspace (`.scratch/work/`)**:
  - Refined `BS-XXXX` ticket folders and templates in [`.scratch/work/_templates/`](.scratch/work/_templates/) are tracked in Git so teammates share refined briefs, Product Owner questions, and technical specs on `git pull`.
  - Technical analysis uses [`jira-tech-analysis.template.md`](.scratch/work/_templates/jira-tech-analysis.template.md) for the Jira field, in the engineering manager's format: one section per system or file, "Currently ..., so ..." pairs, modal change bullets with inline line numbers, and one keep-as-is bullet per file. `scripts/audit-jira-prose.mjs` rejects bullets that describe code without a change, scattered "stays" bullets, conditional instructions, and an unstated `dependsOn` ticket. The full 9-point [`agent-tech-spec.template.md`](.scratch/work/_templates/agent-tech-spec.template.md) is for implementation, and [`implementation-plan.schema.json`](.scratch/work/_templates/implementation-plan.schema.json) is the adaptive meeting map. [`manifest.schema.json`](.scratch/work/_templates/manifest.schema.json) records `devStoryPoints` and `artifacts.implementationPlan`.
  - The agent designs each blueprint from the finished agent spec instead of filling a fixed graph template. [`scripts/audit-implementation-blueprint.mjs`](scripts/audit-implementation-blueprint.mjs) (`npm run brief:audit`) rejects generic labels and catches missing files, tests, external systems, estimates, commits, or open decisions.
- **Local engineering dashboard (`dashboard/` + `npm run dashboard`)**:
  - A Node.js workbench at `http://127.0.0.1:4321`. The static page loads the diagram and robot from local packages rather than a CDN. The tech-spec tab opens an adaptive Implementation Blueprint with the finished runtime path, attached numbered build steps, role presets, readiness states, searchable evidence, and a collapsible detail drawer. Presentation mode keeps the same drawer and interactions while screen sharing. Jira Technical Analysis stays a separate view. Copy for Jira pastes that house-format block as rich text. The AI Agent Spec stays a separate view. The dashboard also keeps its Epic maps, lifecycle controls, Jira drift alerts, wiki explorer, and optional robot companion.

