# Draft: tool allowlists for the seven helper agents (Q7 part 1)

Status: **DRAFT for developer approval. No agent file has been changed.** The edit happens later through `/evolve-workflow` (sync matrix: `.cursor/agents/<name>.md`, the skills that delegate to it, the catalog in `AGENTS.md` and `README.md`, then `scripts/setup-workspace.ps1` to refresh the `.claude/agents/` mirror).

Evidence: 391 Claude Code sessions under `~/.claude/projects/C--Users-johash-perera-Brompton-Workspace`, helper transcripts in `<session>/subagents/agent-*.jsonl`, `tool_use` names counted per `agentType` with a throwaway script (no prompt or output text read). Run counts: blast-radius-auditor 30, spec-reviewer 17, codebase-navigator 22, ba-refinement-analyst 20, wiki-cartographer 4, sparring-researcher 12, **colleague-teacher 0**. `Bash:<word>` is the first word of the command, so `Bash:cd` hides the real command after `cd x &&`; treat Bash counts as approximate.

## The table

Legend: **WRITE** = can change files. Bash can always write too (the hooks `guard-shell.mjs` and `guard-scope.mjs` are the real limit there).

| Agent | Current `tools` line | Proposed allowlist | Observed in past runs (count) | Removed, and why |
|---|---|---|---|---|
| `ba-refinement-analyst` | none (inherits everything); `disallowedTools: Write, Edit, MultiEdit, NotebookEdit` | `Read, Grep, Glob, Bash, ToolSearch, mcp__atlassian__getJiraIssue, mcp__atlassian__searchJiraIssuesUsingJql, mcp__atlassian__listJiraIssueComments, mcp__atlassian__executeRead, mcp__atlassian__discover`; keep the `disallowedTools` line | Read 46, Grep 43, Bash ~125 (cd 32, export 16, git 12, grep 10, node 7, ...), getJiraIssue 17, executeRead 8, searchJiraIssuesUsingJql 3, listJiraIssueComments 2, ToolSearch 2 | All other MCP servers (browser, Chrome, artifacts, docs, data, meetings): never used, no instruction asks for them. `executeWrite` and `executeDestructive`: Jira is read-only (AGENTS.md §5); `guard-mcp.mjs` also denies them, so this is a second lock. WebFetch, WebSearch, NotebookEdit: unused. `discover` has 0 uses here (1 in general-purpose); kept only so `executeRead` can find operation names. |
| `blast-radius-auditor` | `Read, Grep, Glob, Bash`; `disallowedTools: Write, Edit, MultiEdit, NotebookEdit` | **No change** | Bash ~330 (git 130, grep 45, sed 43, npx 15, gh 6, curl 2), Read 19, Grep 15 | Nothing to remove. Already minimal. |
| `spec-reviewer` | `Read, Grep, Glob, Bash`; same `disallowedTools` | **No change** | Bash ~180 (git 58, grep 41, npx 17, ls 15), Read 34, Grep 6 | Nothing to remove. Already minimal. |
| `codebase-navigator` | none (All tools); `readonly: false` | `Read, Grep, Glob, Bash, ToolSearch, Edit, Write, mcp__graphify__*` | Bash ~280 (cd 94, git 64, export 27, sed 16, grep 14, node 6), Grep 8, Read 7, **Edit 12, Write 2**; graphify MCP **0** | Atlassian and every other MCP server: no instruction asks for Jira here and none was called. WebFetch, WebSearch, NotebookEdit, MultiEdit: unused. ToolSearch is added only so the deferred graphify tools can load (see risks). |
| `colleague-teacher` | none (All tools); `readonly: false` | `Read, Grep, Glob, Bash, ToolSearch, Edit, Write, mcp__graphify__*` (**same as navigator; no evidence either way**) | **No past runs at all.** No skill delegates to it (grep over `.cursor/skills/*/SKILL.md` finds no delegation) | Same removals as navigator, decided from instructions only: it reads code, reads the humanizer skill files, and may file notes back to `.wiki/` and `.scratch/work/`. Open question 1 below. |
| `sparring-researcher` | `Read, Grep, Glob, Bash, WebFetch, WebSearch, Write` | **No change** | WebFetch 74, Write 18, Bash ~18 (sed 6, curl 4, mkdir 4, python 2), WebSearch 2; Read, Grep, Glob 0 | Nothing to remove. Read, Grep and Glob were never used but are cheap and the instructions say it reads the repositories. |
| `wiki-cartographer` | none (All tools); `readonly: false` | `Read, Grep, Glob, Bash, ToolSearch, Edit, Write, mcp__graphify__*` | Bash ~190 (cd 99, export 24, sed 22, P 13, cat 11), **Edit 34**, Read 13, Write 0 (python in Bash wrote files instead); graphify MCP 0 | Atlassian, browser and all other MCP servers: unused, not in instructions. WebFetch, WebSearch, NotebookEdit: unused. Write is kept for new wiki pages even though no run used it. |

## Write-capable tools, loudly

- **WRITE: `Edit` and `Write`** stay on `codebase-navigator`, `colleague-teacher`, `wiki-cartographer` (JIT file-back to `.wiki/` and `.scratch/work/`) and `Write` on `sparring-researcher` (its `research/` folder). Today these three already hold every write tool. The allowlist only drops `MultiEdit` and `NotebookEdit`.
- **WRITE: `Bash`** is on all seven. It is the one write path the allowlist cannot close; `guard-shell.mjs`, `guard-scope.mjs` and `gh-policy.mjs` remain the control.
- **Removed write access:** `ba-refinement-analyst` loses `mcp__atlassian__executeWrite` and `executeDestructive` (it can reach them today by inheritance).
- Nothing in this draft adds a write tool to any agent.

## What the Claude Code docs say (`code.claude.com/docs/en/sub-agents`, fetched today)

- `tools` is an allowlist; omitted means "inherits every tool available to subagents" (MCP included). `disallowedTools` removes from the inherited or listed set.
- MCP naming: `mcp__<server>__<tool>` for one tool, `mcp__<server>__*` for a whole server, `mcp__<server>` or `mcp__*` in `disallowedTools` to withhold. Our servers are `atlassian` and `graphify`, so `mcp__atlassian__getJiraIssue`, `mcp__graphify__*`.
- If no entry in `tools` resolves, the subagent fails to launch (loud, not silent). A misspelt top-level field is ignored without any error.
- Some tools are removed from every subagent regardless (AskUserQuestion, EnterPlanMode, ScheduleWakeup, Workflow, ...). Background subagents (the default) lose most other built-ins anyway.
- `SubagentHandback` is not in any of our allowlists today, yet `blast-radius-auditor` (29), `spec-reviewer` (17) and `sparring-researcher` (12) all called it. So a `tools:` line does not block the handback.
- Not checked here: Cursor. `tools` and `disallowedTools` are documented only on the Claude side. The files already carry `readonly:` and `model:`, which are the fields Cursor is known to read; **assume Cursor ignores `tools`** until someone confirms. In Cursor the table would then change nothing: safe, but unenforced.

## Risks: needed by instructions, never observed

1. **graphify MCP (navigator, cartographer, colleague-teacher).** Instructions say to use `query_graph`, but no helper ever called it. Either the CLI fallback was used, or deferred MCP tools could not be loaded. I added `ToolSearch` so they can load. Unknown: whether an explicit `mcp__graphify__*` entry makes them callable without it. Test with one spawn before rollout.
2. **`colleague-teacher` has no run history.** Its list is a guess from its instructions. Safest option: keep it at "All tools" until it has runs.
3. **`Write` on `wiki-cartographer`** was never used (Bash python wrote). Dropping it could break a new-page step; I kept it.
4. **`mcp__atlassian__discover`** is kept for the BA analyst only so `executeRead` can find names; it could be dropped.
5. **Other Atlassian reads** (Confluence etc.) were never used by helpers. If a skill later wants them in a helper, add them then.
6. **Bash command names** hide behind `cd ... &&`, so "never observed" is a floor, not proof. `gh` (6) and `curl` (2) did run in blast-radius-auditor, all through Bash.
7. **Saving is unmeasured.** MCP tools are already deferred, so an allowlist may trim little per spawn; the clear gain is removing reach (Jira write, browser, Chrome). The ledger (`scripts/token-ledger.mjs`) has to show any token change.

## Open questions for the developer

1. `colleague-teacher`: approve the guessed list, or keep it at "All tools" until it has runs?
2. Approve dropping `MultiEdit` and `NotebookEdit` from the three "All tools" agents? (Nobody used them.)
3. Approve the four agents that change (`ba-refinement-analyst`, `codebase-navigator`, `colleague-teacher`, `wiki-cartographer`; the other three stay) and then run it through `/evolve-workflow`?

## Decision

Approved by the developer on 2026-12-11, as drafted (colleague-teacher takes the proposed list; MultiEdit and NotebookEdit dropped). Next: apply through `/evolve-workflow`, then re-run `scripts/setup-workspace.ps1`, test one graphify spawn, measure with the ledger.
