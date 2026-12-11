# Proposals (waiting for the developer's approval)

Nothing below has been applied. Apply through `/stow-knowledge` or a normal edit.

## Glossary: Token ledger

**Token ledger**: the read-only layer that reads Claude Code session files (and each session's helper files) and records tokens, model, skill, job and guard denials in one rebuildable SQLite file, shown in the Dashboard V2 "Usage" view. It records numbers and labels only, never prompt text.
_Avoid_: "Run Ledger" for this (the November proposal of that name recorded tool-call trajectories, with no token counts), "Langfuse" (it is Langfuse-shaped, not Langfuse).

## ADR draft: The usage store is a rebuildable cache of the session files

- **Decision.** The SQLite usage database is never the source of truth. The Claude Code session files and their `subagents/` folders are. The database can be deleted and rebuilt from them at any time, and it keeps only numbers, labels and a pointer to the source file.
- **Alternative it beat.** Self-hosted Langfuse (six containers and a loader), which would give a ready UI but needs servers and copies data in; plain files, which cannot sum tokens across 391 sessions quickly.
- **Why it passes the gates.** Hard to reverse once dashboards and later readers depend on it; surprising without context (a store you are told to throw away); a real trade-off (no Langfuse UI, viewer built here).
- **Source.** Q5, Q6, Q8 of `2026-12-11-observability-layer-for-the-workflow`.
