# Proposal: What to take from AI Hero's skills (grill-me, grill-with-docs, and the rest)

> **Model Fit Banner**: Tier Standard (workflow research across 13 workspace skills and about 30 external skills). Scout only. Nothing is built yet. This is input for a future `/evolve-workflow` run.

- **Status**: Research and plan, 6 Nov 2026. No workflow file, hook, script, ticket artifact, or product repository was changed.
- **Verified against**: workspace `main` @ `2b3b562`. External source: `github.com/mattpocock/skills` `main` @ `4ae2317` (committed 31 Oct 2026, changelog 1.3.2), plus the aihero.dev pages for `/skills-grill-me` and `/skills-grill-with-docs`.
- **Trigger**: The developer asked whether the two grill skills fit this workspace, whether we already have something similar, and what else in the AI Hero catalogue could improve the workflow.
- **Method**: Three research subagents (Sonnet). One read the two grill pages and their source files. One catalogued every other skill in the repo. One inventoried our skills, agents, rules, templates and pending proposals. The aihero.dev page text came through a summarising fetcher, so treat it as paraphrase. Several external skills were only partly read and are marked *(partly read)* below.
- **Related**: `agent-trajectory-and-rule-watch-proposal.md` (its friction loop overlaps with AI Hero's `retro`), `precedent-first-placement-proposal.md` (its rule admission test overlaps with `writing-for-agents`), `claude-code-compatibility-diagnosis.md` (host parity).

---

## 1. The answer in one paragraph

We already have most of what AI Hero ships, in a stricter form: our `/implement-ticket` red-green loop with a mutation probe is more rigorous than their `tdd`, our shell and MCP guards go further than their `git-guardrails-claude-code`, and our Ponytail ladder already does what their grilling skill calls "facts are the agent's job". What we do not have is the **interview**. Every question this workflow raises is written to a file in one batch (`po-questions.md`, `brief.md` §2.3 rehearsed Q&A) and nobody walks the developer through the decisions one round at a time before the brief is written. The second gap is a **shared vocabulary**: Brompton terms are re-defined in every artifact (AGENTS.md:23 lists them) but never stored once, and our ADRs have no template or admission test. So the recommendation is to adopt the two ideas behind `grill-with-docs` (the frontier-round interview, and the glossary plus ADR discipline from `domain-modeling`) as our own Layer 3 changes, borrow four smaller ideas from other skills, and not install the plugin.

---

## 2. What the two skills actually are

Neither named skill holds any logic. Each is a one-line delegator that only the user can invoke (`disable-model-invocation: true`).

| Skill | What it loads | Writes files? | Needs a repo? |
| :--- | :--- | :--- | :--- |
| `/grill-me` | `grilling` | No. Stateless; the decisions live only in the conversation. | No. Works on non-code ideas too. |
| `/grill-with-docs` | `grilling` + `domain-modeling` | Yes. `GLOSSARY.md` (and `GLOSSARY-MAP.md` in multi-context repos) and `docs/adr/NNNN-slug.md`, created lazily. | Yes. It cross-checks claims against code. |

### 2.1 `grilling`, the interview engine

The agent models the topic as a design tree, where each decision branches into the decisions that depend on it. The **frontier** is every decision whose prerequisites are already settled. Each round asks the whole frontier at once, numbered, with the agent's **recommended answer** under each question, worded so that "yes" accepts the recommendation. After the user answers, the agent recomputes the frontier, so settled answers unlock the dependent questions for the next round. When a question needs an environment fact (what the code does, which tools exist), the agent sends a fresh-context subagent to look it up and keeps asking the rest of the frontier meanwhile. Facts are the agent's job; decisions stay with the user. The session ends when the frontier is empty and the user confirms shared understanding, and nothing is acted on before that.

The aihero page adds operating advice: start a fresh conversation, keep plan mode off (it pushes the agent to write a plan too early), push back on shallow questions, say "I don't know" when true, split large scopes, and hand the same conversation straight to the spec step rather than starting fresh. One-question-at-a-time is not the default; the page suggests a one-line CLAUDE.md addition for people who want it.

### 2.2 `domain-modeling`, the docs half

While grilling, the agent challenges the user's words against the glossary ("the glossary says cancellation means X, you seem to mean Y"), proposes one canonical term for fuzzy or overloaded words, invents edge-case scenarios that force precise boundaries, and checks claims against the code. Each term is written to `GLOSSARY.md` as soon as it resolves, never batched, in a fixed format: `**Term**:` with a one-to-two sentence definition of what the thing *is*, then an `_Avoid_:` list of aliases. The glossary holds no implementation detail.

ADRs are offered sparingly, only when a decision passes all three gates: **hard to reverse**, **surprising without context**, and **the result of a real trade-off**. The ADR format is short (title plus one to three sentences of context, decision and why) with optional Status, Considered Options and Consequences sections.

The aihero page is candid about limits: most sessions produce a sharper glossary and few or no ADRs, nothing links the answers to later specs or tests (so precise answers can soften downstream), and if `domain-modeling` fails to load the interview runs but nothing is written.

---

## 3. What we already have that is similar

| AI Hero idea | Our nearest equivalent | Gap |
| :--- | :--- | :--- |
| Grilling: interview until shared understanding | `po-questions.md` (rule 02 §3, `po-questions.template.md:16-29`) with Option A/B, "Why we need a decision" and a Recommended Fallback; `brief.md` §2.3 rehearsed Q&A | Ours is one-way and batched. The PO gets a paste-able block; the developer gets pre-written answers. Nothing elicits the developer's own decisions, and there is no round-by-round dependency walk. A grep for "interview", "grill", "one at a time" across Layer 3 found nothing. |
| "Facts are the agent's job, decisions are the user's" | Ponytail rungs 1-6 (AGENTS.md:99-104) and `ba-refinement-analyst.md:14` ("DO NOT turn every ambiguity into a PO question") | Equivalent, and ours is more explicit. No gap. |
| Recommended answer on every question | Recommended Fallback on Bucket B and C questions | Equivalent for PO questions. Missing for developer-facing decisions. |
| `domain-modeling` glossary | First-use definitions per artifact (AGENTS.md:23, `teach-me/SKILL.md:30`) | No stored glossary. `.wiki/domain/` holds feature slices, not vocabulary. Terms get re-explained per ticket, and `humanizer/brompton-overrides.md:20` already calls copied glossary sentences an editorial failure. |
| ADRs with a three-gate admission test | `.wiki/decisions/ADR-001`, `ADR-002`, written only by `/stow-knowledge` Step 5 | No ADR template in `_templates/`, no admission test, and they only appear after a ticket ends, not when the decision is made. |
| `to-spec` (PRD) | `brief.md` + `jira-tech-analysis.md` + `agent-tech-spec.md` | We are richer. PRDs come from Product, not us. No gap worth closing. |
| `to-tickets` (vertical slices with blocking edges) | `implementationOrder`, `dependsOn`, `epicRoadmap` in `refine-story`; SP split flag at ≥5.0 | We order tickets but never propose a split. BS-3813's Phase 1 split was drafted by hand. Jira stays read-only, so any split would be a copy-ready proposal only. |
| `tdd` | `/implement-ticket` Red-Green + 2x circuit breaker + mutation probe | Ours is stronger. Two ideas worth borrowing, see §5. |
| `diagnosing-bugs` | `/triage-bug` (Symptom ≠ Cause, Probable RCA with confidence and next verification step) | Ours stops at a hypothesis table. Theirs adds a feedback loop and ranked, falsifiable hypotheses tested one variable at a time. |
| `code-review` (two parallel fresh-context reviewers: Standards and Spec) | `/senior-review` (single pass, Tier Deep) | Partly read. The split into two independent reviewers is the interesting part. |
| `retro` | `/evolve-workflow` Mode A, plus the pending Rule Watch proposal | Same goal. Their rule of thumb (mechanical mistakes become checks, judgement goes to a standards file, AGENTS.md stays a set of pointers) matches our 75-line cap and the precedent proposal. |
| `writing-for-agents` | `evolve-workflow` Mode B sync matrix; the proposed rule admission test | We have no standalone skill-authoring guide. |
| `teach` | `/teach-me` + `colleague-teacher` | Ours is fit for purpose. No change. |
| `handoff` | `HANDOVER.md` (stale since 21 Oct) | Claude Code and Cursor each have their own handoff mechanics. Low value. |
| `to-questionnaire` | `po-questions.md` | Same idea (questions for someone not in the room). Ours already exists. |
| `git-guardrails-claude-code` | `guard-shell`, `guard-scope`, `guard-mcp`, `gh-policy` | Ours is far broader. No gap. |
| `improve-codebase-architecture` | None. Surgical-change doctrine (AGENTS.md:56-58) is deliberately opposite. | See §5.4. |
| `implement-spec` (parallel worktrees, merger subagent, commits) | None, by design | Commits in product repos are blocked. Do not adopt. |

---

## 4. Recommendation A: an interview mode for refinement (`/grill-ticket`)

### 4.1 What it would do

A new user-invoked Scout skill, run between reading the ticket and writing the brief, that walks the **developer** through the decisions the ticket raises. It reuses what `/refine-story` already gathers (the `codebase-navigator` recon and the `ba-refinement-analyst` 3-bucket triage) and turns the open items into a design tree.

1. **Load context.** Ticket, epic, sibling contracts, `.wiki/` pages, and the glossary from §4.3. Run the Jira drift gate and the Repo Freshness Gate exactly as `/refine-story` does.
2. **Climb rungs 1-6 silently** for every candidate question. Anything settled there is Bucket A and is never asked. This is our existing filter and it stays.
3. **Ask the frontier in rounds.** Each round lists only the decisions whose prerequisites are settled, numbered, each with a recommended answer and the evidence behind it (`path:lines @ SHA`), worded so "yes" accepts. If a question needs a code fact, a `codebase-navigator` subagent looks it up while the other questions are asked.
4. **Route each answer.** A decision the developer can make goes into `brief.md` as a settled requirement with "Decided by developer in grill, <date>". A decision only Product can make becomes a Bucket B or C entry in `po-questions.md`, keeping the current format and the Recommended Fallback. "I don't know" from the developer also routes to the PO with the fallback.
5. **Challenge vocabulary as you go** (the `domain-modeling` half): when the ticket or the developer uses a term that conflicts with the glossary, say so; when a term resolves, write it to the glossary immediately.
6. **Stop when the frontier is empty** and the developer confirms. Then hand off in the same conversation to the normal `/refine-story` artifact step, which writes `brief.md`, `po-questions.md` and `manifest.json` with every existing audit.

### 4.2 Why this fits rather than fights the workflow

The Ponytail ladder already says facts are the agent's job; grilling only adds a disciplined way to put the remaining decisions to the human. The 3-bucket triage stays the router. The output still lands in the same files, so the dashboard, `audit-po-questions.mjs` and `/technical-analysis` need no change. It also strengthens "How to Defend This in Refinement": the developer has actually made and argued the decisions rather than reading pre-written answers.

### 4.3 Conflicts to resolve before building

- **Chat length.** AGENTS.md §1.3 caps a chat turn at about 12 lines and puts reasoning in artifacts. A grill round with five questions and evidence will exceed that. The skill needs an explicit exemption written into §1.3 (grill rounds are the one chat output allowed to be long), or each round has to be capped at three or four questions.
- **Host-blindness.** AGENTS.md §6 forbids assuming a host. Claude Code has an `AskUserQuestion` tool; Cursor does not. The round format must therefore be plain markdown (AI Hero's `❓ Q1 … ➡️ recommendation` shape works in both), with the structured question tool as an optional nicety only.
- **Plan mode.** AI Hero advises keeping plan mode off. Our skills do not use it, so this only needs a line in `USAGE_GUIDE.md`.
- **Standalone or flag?** It could be `/refine-story --grill` instead of a new skill. A separate skill keeps `refine-story/SKILL.md` short and matches AI Hero's split between the user-invoked orchestrator and the reusable engine. See §8, decision 1.

### 4.4 A smaller variant: `/grill-me` for non-ticket work

The stateless version is useful as-is for `/evolve-workflow` proposals and for designs that are not yet a ticket (for example the four open proposals in this folder). It needs no files and no repo. It could be adopted as a near-verbatim copy of `grilling` with our host-blind round format.

---

## 5. Recommendation B: a shared glossary and a real ADR discipline

### 5.1 `.wiki/domain/GLOSSARY.md`

Create one glossary in the wiki using AI Hero's format: one canonical word per concept, a one-to-two sentence definition of what it is, and an `_Avoid_` alias list. Seed it from the term list at AGENTS.md:23 (Alokai/Vue Storefront, Randem Retail, Bloomreach CMS and Engage, BigCommerce Stencil, CycleScheme, JobRad, `useAsync`, `ssrRef`, Channel Metafields) and from the names already settled in the `jira-tech-analysis` "Names line" of past tickets. Every entry still cites `repo, path, lines, SHA` per AGENTS.md §4.6 where it describes code.

Two side effects matter. AGENTS.md:23 can shrink to "define terms on first use from `.wiki/domain/GLOSSARY.md`", which gives Layer 3 lines back. And the `_Avoid_` list gives `audit-prose-tells.mjs` something mechanical to check: an artifact that uses an avoided alias can be flagged. Brompton-specific aliases (for example the different words for a shop, a retailer, or a store location across tickets) should come from the first grill sessions rather than being guessed here.

A multi-context `GLOSSARY-MAP.md` is probably not worth it yet. The three repos share one customer vocabulary; revisit if the glossary grows past one page.

### 5.2 ADR template and the three-gate test

Add `.scratch/work/_templates/adr.template.md` matching the shape of `ADR-001` and `ADR-002` (Status with provenance, Ticket, Context, Decision, Consequences, optional Evidence), and add AI Hero's admission test to `/stow-knowledge` Step 5: write an ADR only when the decision is hard to reverse, surprising without context, and the result of a real trade-off. Let `/grill-ticket` *offer* an ADR at the moment such a decision is made, marked `PROVISIONAL` until `/stow-knowledge` confirms it, so the reasoning is captured while it is fresh instead of reconstructed after the ticket ends.

---

## 6. Recommendation C: four smaller borrowings

### 6.1 Feedback loop and falsifiable hypotheses in `/triage-bug` (from `diagnosing-bugs`)

Our Probable RCA table already separates symptom from cause. Add two things: for each hypothesis, a one-line falsification test (what observation would prove it wrong), and ranking by how cheaply it can be tested. In Scout mode we cannot instrument code, so the "Next Verification Step" column becomes that falsification test. The `[DEBUG-xxxx]` tagged-log idea belongs in `/implement-ticket` when a bug fix is being built, so the logs can be found and removed before handover.

### 6.2 Two independent reviewers in `/senior-review` (from `code-review`, partly read)

Run two fresh-context subagents in parallel: one checks the diff against the spec (`agent-tech-spec.md`, contracts, acceptance criteria), the other against standards (rules, precedent, the 11-storefront and PII checks via `blast-radius-auditor`). Reporting them side by side stops one concern crowding out the other. This costs more tokens, so it should be the Tier Deep path only.

### 6.3 "Merge Danger" in the PR handover (from `pr`)

Add a short section to `pr-and-qa-handover.template.md`: is this change a one-way door or a two-way door, and what is its blast radius. We already compute blast radius; this just surfaces it where the human reviewer looks.

### 6.4 Read-only architecture candidates (from `improve-codebase-architecture`, partly read)

Our doctrine is surgical change, and that should not move. But a read-only scan that writes improvement *candidates* to `.wiki/` (shallow modules, leaky seams, hard-to-test code, scoped by `git log` hot spots, each with a strength badge) would give the team a backlog to bring to refinement, without any agent touching product code. Graphify can supply the hot spots. Lowest priority of the six; only worth it once the trajectory and precedent proposals land.

### 6.5 Worth reading, not adopting

- `writing-for-agents`: read it before the next `/evolve-workflow` Mode B. Its "context pointers" idea (the wording of a pointer decides when the agent reaches for the material) is the same problem the precedent proposal's rule admission test solves.
- `to-tickets`: its tracer-bullet vertical slices with explicit blocking edges are a good shape for the copy-ready split proposals `/technical-analysis` could emit when the SP split flag fires.
- `wait-what`: a three-line corrective that asks the agent to re-explain its last message in simple language using glossary words. Cheap, but our humanizer pass already covers most of it.

---

## 7. What not to do

- **Do not install the `mattpocock-skills` plugin.** It is Claude Code only (Cursor would not see it, breaking AGENTS.md §6). Its `implement` and `implement-spec` commit to branches, which `guard-shell.mjs` blocks in product repos. Its `triage`, `to-spec` and `to-tickets` publish to an issue tracker, which conflicts with Jira being read-only. `setup-matt-pocock-skills` writes into AGENTS.md. And the names `triage`, `implement` and `code-review` would collide with ours and with Claude Code's built-in `/code-review`.
- **Do not copy files without checking the licence.** The research did not confirm the repo's licence. Our `humanizer` is MIT and carries its `LICENSE` file; any copied text should do the same.
- **Do not adopt the `.scratch/<feature>/issues/` or `docs/adr/` layouts.** Our `.scratch/work/<TICKET-ID>/` and `.wiki/decisions/` already serve those roles.

---

## 8. Decisions for you

1. **Standalone `/grill-ticket` or `/refine-story --grill`?** Recommended: standalone, user-invoked, handing off to `/refine-story` in the same conversation.
2. **Batched rounds or one question at a time?** Recommended: AI Hero's batched frontier rounds, capped at four questions per round, which keeps each turn readable and close to the chat-length rule.
3. **Where does the glossary live?** Recommended: `.wiki/domain/GLOSSARY.md`, single context.
4. **Should grill sessions draft ADRs, or only `/stow-knowledge`?** Recommended: grill offers a `PROVISIONAL` ADR, stow confirms it.
5. **Order against the four pending proposals.** Recommended: glossary and ADR template first (small, no new skill), then `/grill-ticket`, then the §6 borrowings. Rule Watch stays the top priority for agent-behaviour work, and none of this blocks it.

---

## 9. Phased plan (for `/evolve-workflow`)

| Phase | Change | Files touched | Size |
| :--- | :--- | :--- | :--- |
| 1 | Glossary seed and ADR template; three-gate test in stow Step 5; AGENTS.md:23 points at the glossary | `.wiki/domain/GLOSSARY.md`, `.wiki/INDEX.md`, `_templates/adr.template.md`, `stow-knowledge/SKILL.md`, `AGENTS.md` | Small |
| 2 | `/grill-ticket` skill; §1.3 exemption for grill rounds; `USAGE_GUIDE.md` stage entry | `.cursor/skills/grill-ticket/SKILL.md`, `AGENTS.md`, `USAGE_GUIDE.md`, mirror via `setup-workspace.ps1` | Medium |
| 3 | Pilot `/grill-ticket` on the next refined story and compare the PO question count and brief quality with a sibling refined the old way | `.scratch/work/<ID>/` only | Small |
| 4 | Falsifiable hypotheses in `/triage-bug`; Merge Danger in the PR handover; glossary alias check in `audit-prose-tells.mjs` | `triage-bug/SKILL.md`, `pr-and-qa-handover.template.md`, `scripts/audit-prose-tells.mjs` | Small |
| 5 | Two-reviewer `/senior-review` (Tier Deep path) | `senior-review/SKILL.md` | Medium |
| 6 | Optional read-only architecture-candidate scan | new skill or `/extract-architecture` mode | Medium |

## 10. How to Defend This in Refinement

If someone asks why we are not simply installing AI Hero's skills: they assume an agent that commits, opens PRs and writes to the issue tracker, and every one of those actions is blocked here on purpose. What they get right, and we lack, is the interview itself and a single place for the words we use. Taking those two ideas as our own Layer 3 changes keeps our guards, our host-blindness and our audits intact, and the pilot in Phase 3 gives a measurable test: fewer PO questions that turn out to be Bucket A, and fewer brief corrections after refinement.
