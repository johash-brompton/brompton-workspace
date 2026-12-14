# Proposals from the orchestration and token-budget discussion

Waiting for the developer's approval. Nothing here has been written to `.wiki/`. Each item names the question it came from in `notes.md`.

## Glossary entries (format of `.wiki/domain/GLOSSARY.md`)

- **Contractor** (the orchestrator): the main chat acting as the single front door for any work request. It decides where a request goes and how deep, answers questions itself, does small in-scope edits itself, hands the rest to helpers, and comes back to the developer for gated work and change orders. _Avoid_: "orchestrator agent" as a separate program, "supervisor", "dispatcher". (Q1, Q2, Q3)
- **Go-ahead**: the developer's reply to a short plan for gated work (what will run, in what order, on which model, what it will write). One go-ahead covers the stages named in the plan and nothing outside it. Ungated read-only work needs none. _Avoid_: "approval" for this (approval is also used for DevOps sign-off and PR review). (Q4)
- **Change order**: a stop in the middle of a job that comes back to the developer: two guard denials on one target, a test assertion failing twice, a stale ticket, a second handoff, or a fourth helper. _Avoid_: "escalation" (used elsewhere for the model escalation banner). (Q4, Q8, Q10, Q11)
- **Capability map**: one small file saying which helper holds which tools, read only when a helper hands work on. _Avoid_: "tool registry". (Q11)

## ADR drafts (admission test in `.scratch/work/_templates/adr.template.md`)

### Draft: Always-on routing, capped at about 1.5 KB, instead of a router command

- **Decision**: the contractor is a short routing rule in `AGENTS.md` (about 1.5 KB, roughly 400 tokens, my proposed cap) that adds the three depths (answer directly, one specialist, next stage of a named ticket) on top of the skill descriptions already loaded each session. No `/go` command. The Q5 trimming must remove more text than the rule adds.
- **Beat**: a thin `/go` router skill (cheaper at start, but you type a command), and a crew runner in the Agent Office (parallel sessions, Claude Code only, about 15x chat tokens per Anthropic).
- **Gates**: hard to reverse, mildly (it shapes every session's behaviour); surprising, yes (a reader would trim it as bloat); a real trade-off, yes (every message carries it). Passes.
- **From**: Q3. Measured evidence: always-on files 53,713 bytes; skills list about 9,900 tokens in one session.

### Draft: Helpers hand work on only through the contractor

- **Decision**: a helper that lacks a tool stops and returns "needs: <capability>, suggested: <helper>"; the main chat launches the right helper. Helpers do not launch helpers. One handoff per job; a second is a change order. A capability map file loads only on a handoff.
- **Beat**: helpers launching each other (the Agent target allowlist does not work inside a subagent definition, a nested helper could start a gated skill without a go-ahead, and the sources name lost context and call loops as failure modes).
- **Gates**: hard to reverse, yes once skills and agent files are written around it; surprising, yes (a helper that could nest is told not to); a real trade-off, yes (one extra round trip). Passes.
- **From**: Q11.
