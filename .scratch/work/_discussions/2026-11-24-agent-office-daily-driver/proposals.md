# Proposals waiting for the developer's approval

Nothing here is applied. `/stow-knowledge` or a normal edit applies an approved proposal.

## ADR draft: Panel chats trust the hooks exactly as Desktop chats do (from Q11, 2026-11-24)

- **Decision**: a dashboard panel chat gets the same explicit hook `allow` from guard-shell that a Claude Desktop chat gets, plus allow rules for Atlassian reads, Graphify, workspace subagents and the Skill tool. The hooks are the only hard boundary; a task profile no longer adds a soft "ask" for shell.
- **Replaces**: DASH-3 D9 (panel chats receive `{}` so the panel or the auto classifier decides each guard-passed shell call).
- **Alternative rejected**: a wider profile matcher that understands `cd … &&`, `git -C` and pipes. Tighter, but every unlisted command a skill uses would still ask, which is the click fatigue that sends the developer back to Desktop.
- **Why it passes the ADR gates**: surprising without context (a profile looks like a boundary but no longer asks for shell), a real trade-off (fewer prompts against one less soft check), and it reverses an earlier recorded decision.
