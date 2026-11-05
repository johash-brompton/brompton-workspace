# Claude Code Compatibility Diagnosis

> Model Fit Banner: Tier Standard (workflow audit, single repo, read-only).
> Verified Codebase: `brompton-workspace` @ `3832841` (local `main`, working tree has unrelated ticket edits). Date: 2026-11-05.
> Method: read every Claude-facing config surface, diffed the `.cursor/` → `.claude/` mirrors, grepped skills/agents/rules for Cursor-only tool names, and fed Claude-shaped `PreToolUse` payloads through each hook script (harness kept outside the repo).

## Summary

The day-to-day workflow already runs in Claude Code. `CLAUDE.md` imports `AGENTS.md` and the three rules, all 13 skills appear as slash commands, all 5 subagents launch through Claude's subagent tool, the mirrors match `.cursor/` byte-for-byte, Graphify MCP connects, and the shell guard returns Claude's `hookSpecificOutput` schema correctly. The guard blocked a product-repo mutation, a commit on workspace `main` reached through a Git Bash `cd /c/...` prefix, and a scout-mode redirect into `brompton-vsf`. (It also blocked this audit's first test command, because the test text contained the words it guards against.)

The gaps all come from one cause. The workspace calls itself host-blind, but only the shell guard was built for two hosts. The scope guard, the MCP guard, telemetry, Jira access, and the dashboard bot all assume Cursor's event names, tool names, output schema, or CLI. In Cursor, four safety layers protect you. In Claude Code only one of them runs, and nothing tells you the other three are missing.

## Findings, ranked

### P0: safety parity (the guardrails AGENTS.md §5 promises)

**1. Only 1 of 4 hooks is wired for Claude.** `.claude/settings.json` registers only `guard-shell.mjs` on `Bash|PowerShell`. `.cursor/hooks.json` also runs `guard-scope.mjs` (write scope, `.wiki/raw` immutability), `guard-mcp.mjs` (Jira/GitHub MCP writes), and `agent-telemetry.mjs`. In Claude, nothing hook-based stops a write to `.wiki/raw/`. Once Atlassian is connected, nothing hook-based stops a Jira write either. Only the prose rule in `AGENTS.md` stands in the way.

**2. `guard-scope.mjs` and `guard-mcp.mjs` reply only in Cursor's schema.** They print `{"permission":"deny",...}`. Claude Code ignores that shape and lets the call through. Wiring them in without changing the output would look protected while blocking nothing. Test results with Claude payloads:

| Payload | Script output | Claude would… |
|---|---|---|
| `Write` to `.wiki/raw/x.md` | `{"permission":"deny"}` | allow |
| `mcp__atlassian__editJiraIssue` | `{"permission":"deny"}` | allow |
| `Edit` of `brompton-vsf/a.ts`, scout mode | `{"permission":"allow"}` | allow (see 3) |

**3. `guard-scope.mjs` does not recognise Claude's edit tool.** `WRITE_TOOLS` (`scripts/hooks/guard-scope.mjs:20`) holds Cursor's `Write, StrReplace, EditNotebook, Delete, ApplyPatch`. Claude edits files with `Edit` and `NotebookEdit` (older builds also have `MultiEdit`), so even a correctly shaped reply would wave Claude edits through in scout mode.

**4. The hook command fails open if the working directory moves.** The command is `node scripts/hooks/guard-shell.mjs`, a relative path. Run from another folder it exits 1 with "module not found" (tested). Claude treats any exit code other than 2 as a non-blocking error, so the guarded command still runs. `USAGE_GUIDE.md:67` asks people to start Claude from the workspace root. Use `"$CLAUDE_PROJECT_DIR"` instead and the instruction is no longer needed.

### P1: Jira and dashboard features that are Cursor-only today

**5. Claude Code has no Atlassian MCP.** Cursor's lives in the user-level `~/.cursor/mcp.json` (`https://mcp.atlassian.com/v2/mcp`). Claude has none at project or user level. This chat has no Jira tools. `/refine-story`, `/triage-bug`, `/sync-ticket`, and `/technical-analysis` cannot read the ticket, its comments, or its changelog, so the Rung 1 history check has to run on whatever text you paste in.

**6. Jira drift checks and dashboard bot runs need the Cursor CLI.** `dashboard/jira-sync.mjs` (resolves `cursor-agent`/`agent.cmd`) and `dashboard/agent-runner.mjs:198-212` (`agent -p --output-format stream-json --trust --approve-mcps --force …`) both spawn it. From Claude, `/bearings` Step 1b and `/refine-story` Step 7 (`jira-sync.mjs ack`) work only while Cursor's CLI is installed and signed in. That is acceptable as long as it is documented, and today it is not.

**7. Telemetry does not understand Claude event names.** `dashboard/session-model.mjs:94,376,505,554,640,683` match on camelCase Cursor events (`preToolUse`, `beforeSubmitPrompt`, `stop`, `subagentStart`). Claude sends `PreToolUse`, `UserPromptSubmit`, `Stop`, `SubagentStop`, `SessionStart`, `SessionEnd`. A Claude chat would never create a robot, even with the hook wired. (`session_id` already falls back correctly at `agent-telemetry.mjs`, so only the names need translating.)

### P2: wording in skills and docs

**8. `ReadLints` is a Cursor tool.** It appears in `AGENTS.md:62` and `implement-ticket/SKILL.md:46,56`. Claude has no tool by that name, so the Red-phase step "ReadLints before Jest" gets skipped quietly or invented. Name a host-neutral check instead: "run the editor diagnostics tool if your tool has one (ReadLints in Cursor); otherwise run `yarn eslint <spec>` and `yarn tsc --noEmit` (or `vue-tsc`) on the spec before Jest".

**9. Slash aliases do not exist in Claude.** Skill descriptions advertise `/implement`, `/refine`, `/tech-spec`, `/review`, `/stow`, `/teach`, `/extract`, `/evolve`, `/bug-triage`, `/sync-jira`, `/refresh-story`. Claude registers only the folder name (`/implement-ticket`, …). If you type an alias, Claude reports an unknown command instead of running the skill. `/review` and `/init` also collide with Claude built-ins. Either document the full names only, or add one-line alias skills that point at the canonical one.

**10. Subagent frontmatter.** `readonly: true` is a Cursor key that Claude ignores. The read-only agents are still protected by `disallowedTools: Write, Edit, MultiEdit, NotebookEdit`, which Claude honours, but they keep `Bash`. Claude's guard-shell scout patterns (P0 fix) cover that hole only when `BROMPTON_RUN_MODE` is set. This is low risk, and worth one sentence in the guide.

**11. `implement-ticket` can be auto-invoked.** Its description ends "…or authorizes coding for a ticket", so Claude's model may invoke Ship Mode on its own from a loose phrase. Add `disable-model-invocation: true` to `implement-ticket` (and `evolve-workflow`) so only an explicit slash command enters Ship Mode. That matches the AGENTS.md §1.1 gate. Cursor ignores the key.

**12. The docs overstate parity.** `README.md:20`, `USAGE_GUIDE.md:54`, `HANDOVER.md:18`, `AGENTS.md` §5 ("Claude Code runs the same shell guard") and `setup-workspace.mjs:9` describe the shell guard as the full Claude story. After the fixes, add a short "Host capability matrix" to `USAGE_GUIDE.md` §4 that shows which features need Cursor's CLI.

### P3: quality of life

- **Permission prompts.** `.claude/settings.local.json` allows nothing, so every `git fetch`, `git show origin/dev:…`, and `node scripts/audit-*.mjs` asks for approval. A tracked allowlist of read-only commands in `.claude/settings.json` (the Repo Freshness Gate commands plus the audit scripts) would cut most prompts. The built-in `/fewer-permission-prompts` skill can propose one from transcripts.
- **Claude auto-memory vs `.wiki/`.** Claude keeps its own memory folder. Add one line to `00-core-colleague-and-safety.mdc`: codebase facts go to `.wiki/` with citations, and personal memory holds only user preferences. Otherwise knowledge splits between the two places.
- **Context cost.** Every Claude session loads `AGENTS.md` (25 KB) plus three always-on rules. Cursor's rules carry the same weight. Nothing to change, but keep the 75-line `.mdc` cap.

## Recommended fix set (one `/evolve-workflow` PR)

1. **`scripts/hooks/hook-output.mjs` (new, small):** move `wantsClaudeDecision` + the two output shapes out of `guard-shell.mjs` and reuse them in `guard-scope.mjs` and `guard-mcp.mjs`. For Claude, `ask`/`deny` become `hookSpecificOutput.permissionDecision`.
2. **`guard-scope.mjs`:** add `Edit`, `MultiEdit`, `NotebookEdit` to `WRITE_TOOLS`, read `CLAUDE_PROJECT_DIR` next to `CURSOR_PROJECT_DIR`.
3. **`mcp-policy.mjs`:** derive the server from Claude's `mcp__<server>__<tool>` prefix before stripping it, so `mcp__atlassian__*` and `mcp__claude_ai_Atlassian__*` get the strict read allowlist instead of name heuristics.
4. **`.claude/settings.json`:** absolute, fail-closed wiring:

```json
{
  "hooks": {
    "PreToolUse": [
      { "matcher": "Bash|PowerShell", "hooks": [{ "type": "command", "command": "node \"$CLAUDE_PROJECT_DIR/scripts/hooks/guard-shell.mjs\"" }] },
      { "matcher": "Write|Edit|MultiEdit|NotebookEdit", "hooks": [{ "type": "command", "command": "node \"$CLAUDE_PROJECT_DIR/scripts/hooks/guard-scope.mjs\"" }] },
      { "matcher": "mcp__.*", "hooks": [{ "type": "command", "command": "node \"$CLAUDE_PROJECT_DIR/scripts/hooks/guard-mcp.mjs\"" }] }
    ]
  }
}
```

   Then add telemetry on `SessionStart`, `UserPromptSubmit`, `PreToolUse`, `PostToolUse`, `SubagentStop`, `Stop`, `SessionEnd`, once item 6 lands. Add `permissions.deny` entries for the Atlassian write tools as a second layer that does not depend on hooks.
5. **Atlassian for Claude:** add `atlassian` (HTTP, `https://mcp.atlassian.com/v2/mcp`) to `scripts/mcp.template.json`, so `setup-workspace.mjs` writes it to `.mcp.json`, and list it in `enabledMcpjsonServers`. Alternatively, connect the claude.ai Atlassian connector. The guard in step 3 covers both names.
6. **Telemetry:** in `summariseHookPayload`, map Claude event names to the camelCase ones (`UserPromptSubmit→beforeSubmitPrompt`, `PreToolUse→preToolUse`, `SubagentStop→subagentStop`, …), and for Claude events have `hookDecision` print `{}`.
7. **Skills:** fix `ReadLints` wording (finding 8), add `disable-model-invocation: true` to `implement-ticket` and `evolve-workflow`, and drop or alias the short slash names.
8. **Tests:** add Claude-payload cases to `guard-shell.test.mjs`, `mcp-policy.test.mjs`, and a new `guard-scope` test (the harness used here is a ready template). Run `npm test`.
9. **Docs:** update the host capability matrix and the setup text listed in finding 12.
10. **Optional, larger:** add a `BROMPTON_AGENT_CLI=claude` path to `agent-runner.mjs`/`jira-sync.mjs` using `claude -p --output-format stream-json --verbose --permission-mode …`, so the dashboard bot and Jira drift checks work without Cursor. Its stream format differs, so this is a separate ticket.

## What already works (no change needed)

- `CLAUDE.md` `@` imports of `AGENTS.md` and all three `.mdc` rules.
- All 13 skills and 5 subagents mirrored and identical (`diff -rq` clean). Post-merge/post-checkout git hooks keep them synced.
- The "Delegate to the `<name>` subagent" steps map onto Claude's subagent tool directly.
- `guard-shell.mjs`: Claude schema, `PowerShell` and `Bash` tools, workspace-vs-product git detection (including Git Bash `/c/...` paths), `gh` policy, Jira REST/CLI write blocks, scout patterns.
- Graphify MCP via `.mcp.json` + `enabledMcpjsonServers`.
- Browser smoke in `/implement-ticket`: the Claude desktop app's built-in browser tools satisfy Step 5b. Plain CLI sessions record SKIPPED as the skill already says.
- The tier banner, the todo-list instruction, and the `.cursor/skills/humanizer/...` path references all work in Claude as written.
