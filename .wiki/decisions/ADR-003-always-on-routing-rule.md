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
  - ADR-003
---
# ADR-003 — Route every request with a short always-on rule, not a router command

- **Status**: Developer decision, 2026-12-11 (discussion Q3), applied 2026-12-14 on workspace branch `workflow/routing-rule` @ `3409dce`. A workflow decision, not a Product confirmation.
- **Ticket**: DASH-8 (`.scratch/work/DASH-8/plan.md`), step 4 of the token budget plan.

## Context

The developer started every skill and helper by hand, and sometimes hit the weekly usage limit before the reset. The discussion `.scratch/work/_discussions/2026-12-11-agent-orchestration-and-token-budget/notes.md` settled a single front door, the Contractor, that decides where a request goes and how deep. Everything in `AGENTS.md` is read into every session (53,713 bytes always-on with the rules, measured `wc -c` @ `c3985dc`), so any routing text placed there is paid for on every message.

## Decision

1. The routing rule lives in `AGENTS.md` §1.4, capped at about 1.5 KB (1,560 bytes as written, about 400 tokens, estimated at 4 bytes per token).
2. It uses the skill and helper descriptions already loaded each session as its catalog and adds only the three depths (answer directly, one specialist, next stage of a named ticket), the gated list, the change-order list and the handoff line.
3. There is no `/go` command and no router skill.
4. The rule is paid for by the §5 trim (−7,088 bytes, #125), so `AGENTS.md` stays smaller than before step 3 (38,275 → 32,747 bytes).

## Considered Options

- **A thin `/go` router skill** (recommended by the agent): cheaper at session start, but the developer has to type a command. The developer chose always-on routing.
- **A crew runner in the Agent Office**: parallel sessions, one host only, and multi-agent systems use about 15x chat tokens (Anthropic, multi-agent research system page). Kept possible for later.

## Consequences

- Every message carries the rule; if it grows past the cap, detail moves into a skill that loads only when needed.
- The rule never loosens a gate: `/implement-ticket` still needs the developer's explicit invoke (§1.1), and the §5 guards and stale-ticket stop are unchanged.
- Keep it only if the ledger (`node scripts/token-ledger.mjs report`) shows no rise in review findings or acceptance-criteria deviations (Q9).
