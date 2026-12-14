---
category: decision
repos:
  - workspace
verifiedCommit: []
verifiedOn: 2026-12-14
status: current
tickets:
  - "[[DASH-8]]"
aliases:
  - ADR-004
---
# ADR-004 — Helpers hand work on only through the main chat

- **Status**: Developer decision, 2026-12-11 (discussion Q11), written into `AGENTS.md` §1.4 on 2026-12-14 on workspace branch `workflow/routing-rule` @ `3409dce`. A workflow decision, not a Product confirmation.
- **Ticket**: DASH-8 (`.scratch/work/DASH-8/plan.md`).

## Context

Step 1 of the token budget plan (#122) gave each helper in `.cursor/agents/` a `tools:` allowlist, so a helper can now meet a job that needs a tool it lacks. The discussion `.scratch/work/_discussions/2026-12-11-agent-orchestration-and-token-budget/notes.md` Q11 asked how such work moves on without a helper improvising or failing.

## Decision

1. A helper that lacks a tool stops and returns one line: `needs: <capability>, suggested: <helper>`.
2. The main chat, which holds the routing rule, launches the suggested helper with that context. Helpers never launch helpers.
3. One handoff per job. A second handoff is a change order that returns to the developer.
4. The capability map is each helper's `tools:` frontmatter line; no separate map file (developer approval, 2026-12-14).

## Considered Options

- **Helpers launch each other**: rejected. The typed `Agent(...)` target allowlist only works for an agent run as the main thread, not inside a subagent definition (Claude Code subagent docs, read 2026-12-11), so a nested helper could start a gated skill without the go-ahead. The orchestration sources also name lost context at handoffs and call loops as failure modes.

## Consequences

- One extra round trip per handoff.
- Not verified: whether helpers load `AGENTS.md`. If they do not, the `needs:` line has to be added to each agent file in a later `/evolve-workflow` step.
