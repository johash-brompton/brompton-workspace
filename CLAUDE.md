# Brompton Agentic Engineering Workspace

This file only imports the shared workflow contract so every agent tool reads the same rules. Do not add rules here. Edit `AGENTS.md` or the files under `.cursor/rules/` instead.

@AGENTS.md
@.cursor/rules/00-core-colleague-and-safety.mdc
@.cursor/rules/01-brompton-architecture.mdc
@.cursor/rules/02-ba-triage-discipline.mdc

Slash skills live in `.claude/skills/` and subagents in `.claude/agents/`. Both are mirrors of `.cursor/skills/` and `.cursor/agents/`, produced by `scripts/setup-workspace.ps1`.
