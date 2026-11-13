<!--
Dashboard parser contract: do not rename or renumber these headings or reorder these fences:
- `## 1.` (everything above it is the preamble), `## 2.`, `## 3.`, `## 4.`, and an optional `## 5.` for trailing sections
- `### 2.1`, `### 2.2`, `### 2.3` inside section 2
- `N. **Q:` question lines and the `- **Your Answer**:` prefix inside `### 2.3`
- The section 3 matrix: a header row, a separator row, then rows of at least 7 `|` cells with `GREEN` or `RED` in the Status cell
- `### Bucket A`, `### Bucket B`, `### Bucket C`, in this order, inside section 4, each holding `- ` bullets (a lone `- None` bullet counts as zero)
-->
# `DASH-2`: Chat panels in the Agent Office (Colleague Brief)

> **🎯 Model Fit**: `Tier Standard` | **Operating Mode**: `Workspace build (dashboard/, IDE chats on workflow/ branches)`
> **Status**: `READY_TO_IMPLEMENT` (`5` GREEN / `3` RED Requirements; the RED rows are unverified until the Phase 1 spike)
> **Jira**: none, local workspace ticket | **Parent Epic**: none
> **Verified Codebase**: `brompton-workspace` branch `main` @ `5e80330` (`2026-11-13`)
> **Plan**: [`plan.md`](plan.md) holds the phases, decisions, risks and the session log. **Related**: `DASH-1` (the Office itself, redesign v2 in its Phases 8 to 13).

---

## 1. Plain-English Colleague Walkthrough

### 1.1 What the Ticket Asks For (Customer & Business Goal)
The developer wants to work with agents directly from the Agent Office, without opening Claude Desktop. Chat panels open over the Office. Each one is a full Claude Code conversation: streaming replies, tool calls shown as cards with diffs, permission approvals, questions from the agent, slash commands and skills, and a list of past sessions to resume. A new chat is the default. The developer can open any number of panels and close them. A closed panel hides the chat and the agent keeps working; Stop is a separate action. Focusing a panel highlights its Brommie and that Brommie's helpers in the Office, and clicking a Brommie focuses its panel. When an agent needs approval, its Brommie shows a bubble with the action and Allow or Deny.

### 1.2 How the Website Works Today (Codebase Reality)
This ticket changes the local engineering dashboard, not the Brompton website. Part of what it needs exists already.

- **Bot runs.** `POST /api/runs` starts a named skill from an allowlist, and `/message`, `/stop` and `/park` follow it (`dashboard/server.mjs:1724-1790`). Runs resume with `--resume <chatId>` (`dashboard/agent-runner.mjs:212`) and write a transcript. A run that asks a question is stopped and parked until answered.
- **The limit today.** A bot run is a headless CLI run with no permission prompts, so it cannot behave like an interactive chat. It only starts allowlisted skills, so a free-form chat has no profile.
- **Request checks.** `dashboard/request-guard.mjs` requires a loopback host, a loopback origin, a JSON content type and a token on every mutating call. It does not cover a WebSocket upgrade; a new transport must add its own origin and token check.
- **Hooks.** The four guard and telemetry hooks in `.claude/settings.json` fire for any Claude Code session in this workspace, so a panel chat under the same settings is guarded exactly like a Desktop chat, and `agent-telemetry` already drives the Brommie.
- **The Office.** Phase 6 of `DASH-1` already shows each live session as a Brommie with helpers, hover cards and click-to-follow.

```mermaid
flowchart LR
    P["Chat panels<br/>(browser)"] <--> C["Chat service<br/>dashboard/chat-service.mjs"]
    C <--> A["Claude Agent SDK<br/>(spike decides)"]
    A --> H["Hooks: guards + telemetry"]
    H --> S["session-model.mjs"]
    S --> O["Office: Brommie + helpers"]
    O -- "focus / click" --> P
    C -- "approval request" --> B["Brommie bubble"]
```

#### Key Existing Code Snippets

```javascript
// brompton-workspace dashboard/agent-runner.mjs:211-212 @ 5e80330 (excerpt)
if (session.model) args.push('--model', session.model);
if (session.chatId) args.push('--resume', session.chatId);
```

---

## 2. How to Defend This in Refinement

### 2.1 Your 30-Second Pitch to the Team
- **Point 1 (What already exists)**: A run API with resume and transcripts, request checks, the four hooks, and a live Office that shows each session as a Brommie.
- **Point 2 (What we are changing surgically)**: One chat service, one panel module and a small hook-up to the Office. We start with a spike of the Claude Agent SDK so no UI is built on an unchecked assumption.
- **Point 3 (What is blocked or needs confirmation)**: The permission callback, session listing and skill discovery are unverified until the spike. If the SDK fails, we extend the existing run API with a permission-prompt tool.

### 2.2 Why This Design Is the Simplest Surgical Path (Ponytail Ladder)
- **What we reuse**: the guards and telemetry hooks, the request checks, the session model and the Office's Brommie cast, the dashboard tokens and the robot menu's reply styling.
- **Alternative we rejected & why**: First, an embedded terminal. It gives exact parity cheaply but the developer asked for a polished chat UI with approval bubbles, which a terminal can't give. Second, extending the headless run API alone. It has no interactive permissions and would mean re-building the same features by hand.
- **System invariants protected**: Jira stays read-only. Product repositories stay human-controlled: the guards still deny commits, pushes and DevOps paths in every panel chat. A panel never forwards page text to a shell. Telemetry stays structural; the panel's own transcript is local to the browser and the SDK's session store.

### 2.3 Likely Questions in Refinement & Your Ready Answers
1. **Q: *"Is this a remote-code-execution hole on localhost?"***
   - **Your Answer**: *"Any local page that could reach the chat service could drive an agent, so it gets the same loopback host, origin and token checks as the run API, plus an origin and token check on the upgrade if a WebSocket is used. Phase 2 adds tests for each, and Phase 7 reviews it."*
2. **Q: *"Why not just use Claude Desktop?"***
   - **Your Answer**: *"The Office shows what every agent is doing. Working in the same place means you see the Brommie, approve from it, and never switch windows."*
3. **Q: *"What if the SDK doesn't do what we need?"***
   - **Your Answer**: *"Phase 1 is a spike with a written go or no-go. The fallback is the existing run API with a permission-prompt tool, which costs more but is built on code we already run."*

---

## 3. Requirements Feasibility & Blast-Radius Matrix

> **Epistemic Separation Rule**:
> - **Requested Behavior (Literal AC)**: The developer's own words from the 2026-11-13 chat.
> - **Current Codebase Reality**: Verified at `brompton-workspace` `main` @ `5e80330`.
> - **Working Fallback / Colleague Recommendation**: Provisional until the spike and the developer's confirmation.

| # | Requested Behavior (Literal AC) | Current Codebase Reality | Technical Feasibility | Blast Radius & Shared Callers | Working Fallback / Recommendation | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **AC1** | "I should have the same experience as Claude Code in this overlay" and "I expect the full experience" | A headless run API exists (`server.mjs:1724`), with no interactive chat or permission prompts. | Feasible if the SDK supports the tiered features; unverified | New module only; the run API stays as is. | Tiers: must have, should have, later (`plan.md`); Phase 1 spike decides the engine. | `RED` |
| **AC2** | "approving through a bubble on Brommie would be nice" | The Office already shows a Brommie lamp and a hover card per session (`DASH-1` Phase 6). | Feasible once a permission callback exists | `office-agents.js`, `office-view.js`; no change to the robot module. | Bubble for plain edits and reads; shell and out-of-workspace actions open the panel. | `RED` |
| **AC3** | "the panel starts in a new chat but access to previous sessions just like in Claude" | Claude Code keeps sessions under `~/.claude/projects`; `agent-runner.mjs` resumes with `--resume`. | Feasible; listing and resuming through the SDK is unverified | Read-only use of the session store. | Filter to this workspace; resume by session id; same-session focus rule. | `RED` |
| **AC4** | "open any number of panels and close them" | No panel system exists. | Feasible | New dock module; Office layout gets a docked side. | Dock and tab beside the Office; soft limit on live panels. | `GREEN` |
| **AC5** | "focusing on a panel will highlight the specific Brommie and the sub Brommies" | Each session has a Brommie and helpers keyed to their parent (`office-agents.js` `castAgents`). | Feasible | `office-view.js` highlight; needs the SDK session id linked to the telemetry session id. | Highlight lead and helpers; click a Brommie to focus its panel. | `GREEN` |
| **AC6** | Closing a panel (agreed in chat) | None. | Feasible | New service state for hidden chats. | Closing hides; the chat keeps running; Stop is explicit; a hidden chat that needs approval still shows its bubble. | `GREEN` |
| **AC7** | Safety: the same guards as any chat | Hooks in `.claude/settings.json` apply to every Claude Code session in this workspace. | Feasible | None: guards are not changed. | Run the panel chat as an ordinary IDE chat (`BROMPTON_RUN_MODE` unset); never add a run mode that loosens a guard. | `GREEN` |
| **AC8** | Safety: local only, no remote driving | `request-guard.mjs` checks host, origin, content type and token on mutating calls; it does not cover a WebSocket upgrade. | Feasible | New transport needs its own checks and tests. | Prefer server-sent events plus POST, which the guard already covers; add upgrade checks only if a WebSocket is chosen. | `GREEN` |

---

## 4. 3-Bucket Scenario Triage Summary

### Bucket A: Straightforward & Settled
- **Multiple panels and closing**: any number of docked panels, close hides and Stop is separate, soft limit on live panels, same-session focus.
- **Scope**: the tier split (must have, should have, later) and a new chat by default with a history list.
- **Safety model**: an ordinary IDE chat under the existing hooks; no new run mode.

### Bucket B: Technical Feasibility Mismatches (Escalated in `po-questions.md`)
- **SDK capabilities (AC1 to AC3)**: the permission callback, session listing, resume and skill discovery are unverified on this machine. Phase 1 settles them with a written go or no-go.
- **Native dependencies and Windows quirks**: unknown until the spike. If the SDK needs one, the spike says so before anything else is built.

### Bucket C: True Business / Customer Contradictions (Escalated in `po-questions.md`)
- None. The open choices are design decisions for the developer, listed as E1 to E8 in `plan.md`.
