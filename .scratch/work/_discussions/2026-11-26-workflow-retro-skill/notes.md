---
title: A /retro-style reviewer skill for the workflow
status: open
created: 2026-11-26
lastTouched: 2026-11-26
sessions: [dd060b5e-faff-4692-9840-00625db2dab2]
openQuestions: 0
---

## Idea

_Draft restatement, waiting for the developer's yes._

Add a skill modelled on Matt Pocock's `/retro` (aihero.dev/skills-retro) that looks back over one agent session (the current one, or a previous one's transcript) and proposes fixes to the workflow environment, not the product code: a pointer where the agent hunted for a file, a script or hook check where a tool could have caught a mistake, a reviewer standard where only judgement could, a deletion where a steering line changes nothing, and wider read access where the agent lacked information. Every candidate must trace to a specific moment in the session, comes ranked most severe first, and changes nothing until the developer picks it, after which `/evolve-workflow` applies it.

_Revision proposed 2026-11-26 after the developer asked "Is scoping to one session enough?"_: one session is where the evidence comes from, but it does not decide on its own whether something becomes a rule. Every candidate still has to point to a moment in that session. Before a candidate becomes a new rule or check, or a deletion, the skill looks for the same friction in recent sessions and in a running friction log. A candidate seen once goes into the log, and it is proposed only once it shows up again. A broken safety rule, or a check that exists but isn't connected, is proposed after one sighting.

### Concrete sketch (draft, 2026-11-26, after "I'm still not satisfied on what we are going to do")

1. The developer types `/retro` (current session) or `/retro <session-id | ticket-id>` at the end of a hard run.
2. A read-only script turns that session's `.jsonl` into a short timeline: tool calls, targets, failures, guard denials, retries, and the time spent between them. The agent reads that timeline, not the raw log.
3. The agent compares the timeline with what the skill being run asked for (its checklist), the guards, and the wiki, and finds moments of friction: a long hunt, a guard false positive, a failed test loop, a skipped gate, a rule that changed nothing.
4. It writes `.scratch/work/_retro/<date>-<slug>.md` with candidates, most severe first. Each candidate has a category, the moment (a timeline line), the proposed fix, the target file, whether it is mechanical (a check) or judgement (`/senior-review` standard), and a first-time or repeat flag from the friction log.
5. The developer picks candidates. `/evolve-workflow <candidate>` applies them under its existing gate and sync matrix. `/retro` edits nothing itself.

Worked example from real friction: `guard-shell.mjs` blocked heredoc commit messages that only quoted "git commit, push" (memory, hit again 2026-11-08). Under `/retro` this becomes an Automated checks candidate. The moment is the denied Bash call, the fix is a `guard-shell.test.mjs` case plus a parser fix, it is mechanical, and it is a repeat.

## Open questions

| Q | Title | Depends on | Settled by |
|---|---|---|---|
| Q1 | New `/retro` skill, or extend `/evolve-workflow` Mode A to read sessions? | — | Developer |
| Q2 | Which sessions it reads: Claude Code only, or Cursor too (no tool results)? | Q1 | Developer |
| Q3 | Timeline extractor: new script, or the first slice of the Run Ledger? | Q1 | Developer |
| Q4 | Where judgement-call standards live (a `/senior-review` standards file vs AGENTS.md) | Q1 | Developer |
| Q5 | Recurrence gate: friction log location and the "seen twice" rule | Q1 | Developer |
| Q6 | Handoff to `/evolve-workflow`: what a picked candidate looks like | Q1 | Developer |

## Settled

_None yet._

## Facts found

- **What `/retro` is** (aihero.dev/skills-retro, fetched 2026-11-26, updated 2026-10-05; the page has no SKILL.md and links no source repo): looks back over one session (current, or an old session's log) and proposes environment fixes, most severe first. Seven categories: slow navigation → pointer in a file the agent already reads; tool-catchable mistake → automated check; reviewer missed a judgement call → rule in `CODING_STANDARDS.md` for the reviewer; large AGENTS.md/CLAUDE.md → move steering out; expensive tool call → streamline the tool; no-op steering lines → delete; unreachable information → widen access. Rules: each candidate traces to a specific moment; standards belong to the reviewer, not the implementer; mechanical violations get a deterministic check, only judgement becomes prose; connect a disconnected check before building a new one; no guardrails at all is its own finding. Proposes only, edits nothing, no dry run. Known weakness: invents generic advice when it forgets the session; discard untraceable candidates. Run by hand at the end of a hard session; running after every session mostly yields unneeded rules.
- **The actual SKILL.md** (`mattpocock/skills` `main`, `skills/engineering/retro/SKILL.md`, fetched 2026-11-26; folder holds only that file and `agents/openai.yaml`): frontmatter `disable-model-invocation: true` (user-invoked only). Four steps: (1) load `writing-for-agents`; (2) read the primary sources for the named session, searching local session logs, defaulting to the current session, with no log paths or tools given; (3) look for candidates in seven categories (Navigation, Automated checks, Coding standards, Global AGENTS.md, Tool economy, No-ops, Information access), each with a "use when" trigger; (4) present candidates ordered by severity. Specifics beyond the page: for Automated checks, first read the repo's own check command (package.json scripts, CI workflow) because an unwired or silently broken check is the finding; for Coding standards, classify first, so mechanical violations get the cheapest deterministic check (custom lint rule, pre-commit, CI) and only judgement calls go to `CODING_STANDARDS.md`. Reference section: the reviewer, not the implementer, enforces standards because the implementer carries the most context pressure; AGENTS.md/CLAUDE.md is for navigation pointers only; `CODING_STANDARDS.md` is read during review and gets pointers to docs once it passes 1,000 lines; look for existing docs before writing new ones. No output template and no apply step: it stops at the list.
- **Our nearest equivalent**: `/evolve-workflow` Mode A "Retrospective Friction Audit" reads ticket artefacts (`brief.md`, `po-questions.md`, `jira-tech-analysis.md`, `manifest.json`), `.wiki/LOG.md` and `cross-system-contracts.md`, and looks for triage leaks, invariant promotions, template gaps and Humanizer drift — `.cursor/skills/evolve-workflow/SKILL.md:20-26 @ ee7d7ea`. It reads results, not the session trajectory (what the agent actually did).
- **Prior proposal**: `.scratch/work/_workflow/agent-trajectory-and-rule-watch-proposal.md` (5 Nov 2026) plans a Run Ledger (structured per-run trajectory, no prompts or contents) and Rule Watch (reports rule bends). Not built: no `scripts/*ledger*` and no `.scratch/ledger/` at `ee7d7ea`. Developer memory: trajectory evidence and rule-bend detection were the chosen next focus.
- **Prior adoption note**: `.scratch/work/_workflow/aihero-skills-adoption-proposal.md:58` maps `retro` to `/evolve-workflow` Mode A plus Rule Watch, and line 143 says not to install the `mattpocock-skills` plugin (Claude Code only, name collisions, writes into AGENTS.md).
- **Transcript sources**: 298 Claude Code session `.jsonl` files under `~/.claude/projects/C--Users-johash-perera-Brompton-Workspace/`; Cursor transcripts under `~/.cursor/projects/.../agent-transcripts/` lack tool results (trajectory proposal).

## Next question

Confirm the restatement under `## Idea`.
