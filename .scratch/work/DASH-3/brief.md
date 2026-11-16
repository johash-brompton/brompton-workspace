<!--
Dashboard parser contract: do not rename or renumber these headings or reorder these fences:
- `## 1.` (everything above it is the preamble), `## 2.`, `## 3.`, `## 4.`, and an optional `## 5.` for trailing sections
- `### 2.1`, `### 2.2`, `### 2.3` inside section 2
- `N. **Q:` question lines and the `- **Your Answer**:` prefix inside `### 2.3`
- The section 3 matrix: a header row, a separator row, then rows of at least 7 `|` cells with `GREEN` or `RED` in the Status cell
- `### Bucket A`, `### Bucket B`, `### Bucket C`, in this order, inside section 4, each holding `- ` bullets (a lone `- None` bullet counts as zero)
-->
# `DASH-3`: Task profiles in the Agent Office (Colleague Brief)

> **🎯 Model Fit**: `Tier Standard` | **Operating Mode**: `Workspace build (dashboard/, IDE chats on workflow/ branches)`
> **Status**: `READY_TO_IMPLEMENT` (`8` GREEN / `0` RED Requirements; D1 to D5 and G1 to G7 decided 2026-11-16; Phase 1 done)
> **Jira**: none, local workspace ticket | **Parent Epic**: none
> **Verified Codebase**: `brompton-workspace` branch `main` @ `a373874` (`2026-11-16`)
> **Plan**: [`plan.md`](plan.md) holds the phases, decisions, risks and the session log. **Related**: `DASH-2` (the chat panels this builds on; its decision E11 is replaced here).

---

## 1. Plain-English Colleague Walkthrough

### 1.1 What the Ticket Asks For (Customer & Business Goal)
The developer asked on 2026-11-16 why every file edit in an Agent Office chat panel needs its own approval, when Claude Desktop chats "knew where to touch and where not to touch". They want the dashboard to use the Claude Agent SDK's configuration to start a chat as a pre-defined agent for a task, so that a command can be given with confidence and the agent works inside a known boundary without asking about each file.

### 1.2 How the Website Works Today (Codebase Reality)
This ticket changes the local engineering dashboard, not the Brompton website.

- **Every panel chat is an "ide" chat.** `chatEnv()` strips `BROMPTON_RUN_MODE` and `BROMPTON_TICKET` from the chat's environment (`dashboard/chat-service.mjs:144`), so the hooks always see mode `ide`.
- **In `ide` mode the scope guard allows almost every write.** `assessWorkspaceWrite()` allows any path in `ide`, including paths outside the workspace such as sibling product repositories (`scripts/hooks/write-scope.mjs:23-33`). Only `.wiki/raw/` and the DevOps-owned paths (`devops-scope.mjs`) are blocked. In an `ide` chat, the "do not touch product code" rule rests on the agent following `AGENTS.md`, not on a hook.
- **The narrower modes already exist and are tested.** `scout` writes only under `.wiki/` and `.scratch/work/`, `config` adds the workflow files, and `ship` is an authorised `/implement-ticket` run (`write-scope.mjs:34-46`). `guard-shell.mjs:105` also blocks shell writes in `scout` and `config`. The dashboard bot runner sets these modes; panel chats never do.
- **Why every file asks.** Profiles may not pre-approve a tool or use `acceptEdits` (`chat-service.mjs:56-59`, `:123-125`), and "Allow for this chat" drops the SDK's mode-change suggestion, which is the only one the SDK offers for Write and Edit (`chat-service.mjs:49-53`; test `chat-service.test.mjs:680-681`). This is decision E11 in `DASH-2/plan.md:138`.
- **The callback is generic.** `makeCanUseTool()` parks every request until a person answers (`chat-service.mjs:464-500`). It does not know which task the chat is for.

```mermaid
flowchart LR
    P["New chat: pick a task profile<br/>(e.g. /refine-story BS-1234)"] --> S["chat-service.mjs<br/>buildEngineOptions + chatEnv"]
    S -- "BROMPTON_RUN_MODE, BROMPTON_TICKET" --> H["Hooks (hard boundary)<br/>guard-scope, guard-shell, guard-mcp"]
    H -- "allowed" --> C["canUseTool (soft boundary)<br/>inside profile roots: allow<br/>outside: ask"]
    H -- "denied" --> X["Tool card shows the guard's reason"]
    C -- "ask" --> B["Brommie bubble / panel card"]
```

#### Key Existing Code Snippets

```javascript
// brompton-workspace dashboard/chat-service.mjs:144 @ a373874
const STRIPPED_ENV = /^(CLAUDECODE|CLAUDE_CODE_(?!GIT_BASH_PATH$).*|CLAUDE_AGENT_SDK_.*|BROMPTON_RUN_MODE|BROMPTON_TICKET)$/i;
```

```javascript
// brompton-workspace scripts/hooks/write-scope.mjs:33-38 @ a373874
if (runMode === 'ship' || runMode === 'ide') return { allowed: true, reason: '' };
const scoutOk = rel.startsWith('.wiki/') || rel.startsWith('.scratch/work/');
if (runMode === 'scout') {
  return scoutOk
    ? { allowed: true, reason: '' }
    : { allowed: false, reason: 'A scout run can only write under .wiki/ and .scratch/work/.' };
}
```

---

## 2. How to Defend This in Refinement

### 2.1 Your 30-Second Pitch to the Team
- **Point 1 (What already exists)**: Run modes (`scout`, `config`, `ship`) that the hooks enforce, a ticket variable the DevOps guard reads, and a chat service that already accepts a profile.
- **Point 2 (What we are changing surgically)**: A profile per skill. It sets the run mode and ticket on the chat, so the existing hooks become the hard boundary, and the approval callback lets through writes that sit inside the profile's folders without asking. Everything else still asks.
- **Point 3 (What is blocked or needs confirmation)**: Nothing is blocked. Every decision (D1 to D8, G1 to G7) was made on 2026-11-16, and the SDK docs check is done (`sdk-notes.md`). One point the docs leave open is checked live at the start of Phase 2: whether `guard-shell`'s explicit `allow` lets a shell command skip the panel's approval callback.

### 2.2 Why This Design Is the Simplest Surgical Path (Ponytail Ladder)
- **What we reuse**: the run modes and their tests (rung 3), the SDK's `canUseTool`, `allowedTools`, `disallowedTools`, `agents` and `env` options (rung 4), and DASH-2's profile validator and picker.
- **Alternative we rejected & why**: First, turning on `acceptEdits` for a chat. It removes the prompts but keeps the `ide` mode, so nothing stops a write to a product repository. Second, a separate copy of the path rules inside the callback. It would drift from the hooks; setting the run mode lets the hooks we already trust do the hard check.
- **System invariants protected**: The hooks still run on every call and can only become stricter. `bypassPermissions` and `auto` stay refused. A profile is chosen by id from a fixed list on the server, so a browser cannot send engine options. Jira stays read-only, and product-repo git stays human-controlled.

### 2.3 Likely Questions in Refinement & Your Ready Answers
1. **Q: *"Isn't auto-approving writes less safe than asking every time?"***
   - **Your Answer**: *"Today a panel chat runs in `ide` mode, where the hooks allow writes to product repositories and only the agent's instructions hold it back. A Scout profile runs in `scout` mode, where the hook refuses anything outside `.wiki/` and `.scratch/work/`. The developer stops reviewing note edits and gets a hard wall around product code. That's safer than today, not less safe."*
2. **Q: *"What stops a profile from being used to widen access?"***
   - **Your Answer**: *"Profiles live in server code with tests. The API takes a profile id, never options. A test proves no profile can set `bypassPermissions`, drop the settings sources, or run in `ide` mode with auto-approval."*
3. **Q: *"What about shell commands?"***
   - **Your Answer**: *"`guard-shell` already blocks shell writes in `scout` and `config`. Read-only commands on a short list can pass without asking; anything else still asks. D4 set that list: git status, diff, log, show and fetch, `npm test`, and the check scripts."*

---

## 3. Requirements Feasibility & Blast-Radius Matrix

> **Epistemic Separation Rule**:
> - **Requested Behavior (Literal AC)**: The developer's own words from the 2026-11-16 chat.
> - **Current Codebase Reality**: Verified at `brompton-workspace` `main` @ `a373874`.
> - **Working Fallback / Colleague Recommendation**: Confirmed by the developer's D1 to D5 answers on 2026-11-16.

| # | Requested Behavior (Literal AC) | Current Codebase Reality | Technical Feasibility | Blast Radius & Shared Callers | Working Fallback / Recommendation | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **AC1** | "Why do I have to approve everything … I had to give permission per file" | Every write asks: no pre-approval, no `acceptEdits`, session allow drops mode suggestions (`chat-service.mjs:49-59`). | Feasible | `chat-service.mjs` callback and profile rules; DASH-2 tests that lock E11 change on purpose. | Writes inside a profile's folders are allowed without asking; outside still asks. | `GREEN` |
| **AC2** | "the agents knew where to touch and where not to touch" | Panel chats are always `ide` (`chat-service.mjs:144`), where guard-scope allows product writes (`write-scope.mjs:23-33`). | Feasible: the modes exist | `chatEnv()`; hooks unchanged. | Profile sets `BROMPTON_RUN_MODE` and `BROMPTON_TICKET`, so the hooks enforce the boundary. | `GREEN` |
| **AC3** | "leverage highly configured pre-defined agents for each task" | Two profiles (Default, Scout), neither tied to a skill (`chat-service.mjs:71-92`). | Feasible | Profile list, picker in `chat-panels.js`. | D1 decided: a scout family (`/refine-story`, `/triage-bug`, `/technical-analysis`, `/teach-me`, `/stow-knowledge`) writing all of `.wiki/` and `.scratch/work/` (D2: not narrowed to one ticket), `/evolve-workflow` as `config`, `/implement-ticket` as `ship`. | `GREEN` |
| **AC4** | Implement-ticket chats write product code only for their ticket | `ship` mode allows any path (`write-scope.mjs:33`); DevOps scope reads the ticket. | Feasible; scoping `ship` to a ticket's repos is new | `canUseTool` reads `manifest.json` `targetRepositories`. | D3 decided: `write-scope.mjs` limits `ship` to the ticket's target repos (hard boundary for panel and bot runs), and the panel allows those writes without asking on a `feature/<ticket>-*` branch. | `GREEN` |
| **AC5** | Shell commands under a profile | `guard-shell` blocks shell writes in `scout`/`config` (`guard-shell.mjs:105`). Checked live on 2026-11-16: for every command it passes, `guard-shell` answers an explicit `allow` (`guard-shell.mjs:183-199`), which skips the panel's callback, so a panel chat runs those commands without asking (`sdk-notes.md` §9). | Feasible | Callback only. | D4 decided: `git status`, `git diff`, `git log`, `git show`, `git fetch`, `npm test` and `node scripts/check-*.mjs` pass; everything else asks. | `GREEN` |
| **AC7** | "In the Agent Office, I cannot see the sub agents or what they are doing" (2026-11-16) | The server maps SDK `task_*` messages to a `subagent` event (`chat-service.mjs:271-283`) that no front-end code reads; progress summaries are off; Office helpers have no label (`office-view.js:304-395`). | Feasible: the data already reaches the browser | `chat-model.js`, `chat-panels.js`, `office-view.js`, `buildEngineOptions()`. | Phase 5: a crew strip in the panel, a live line on each Agent card, captioned helpers in the Office. D6 decided 2026-11-16: progress summaries on for every panel chat. | `GREEN` |
| **AC8** | "a single click option in agent office to open up a customized agent" built on grill-me, grill-with-docs and research; Sonnet 5.5 at medium effort; several discussions at once; continue another day (2026-11-16) | Panel chats already take a model and effort per chat and resume by session id (`chat-service.mjs:162-202`, `:513-558`). There is no discussion profile, no discussion store and no grill skill outside `/grill-ticket`. | Feasible: needs Phase 2's profile engine | New `sparring` profile, `/sparring` skill and `sparring-researcher` subagent (Layer 3, via `/evolve-workflow`), Office toolbar, new `_discussions/` reader. | Phase 6: G1 to G7, D7 (researcher on Sonnet 5.5 at medium) and D8 (a skill named `/sparring`) decided. `notes.md` is the source of truth, so a lost session reopens from it. | `GREEN` |
| **AC6** | Same guards as any chat | Hooks load from all three settings sources (`chat-service.mjs:170`). | Feasible | None: hooks only get stricter. | Keep `settingSources`, refuse `bypassPermissions`/`auto`, refuse auto-approval in `ide` mode. | `GREEN` |

---

## 4. 3-Bucket Scenario Triage Summary

### Bucket A: Straightforward & Settled
- **Hard boundary from existing hooks**: set the run mode and ticket on the chat instead of stripping them; no hook changes.
- **Safety floor**: no `bypassPermissions`, no `auto`, profiles chosen by id, settings sources fixed.
- **Replace E11**: DASH-2's "every write asks" rule is superseded for profiled chats; the Default profile keeps asking.

### Bucket B: Technical Feasibility Mismatches (Escalated in `po-questions.md`)
- **`ship` has no folder limit in the hook today**: D3 decided that `write-scope.mjs` learns `BROMPTON_TICKET` and limits `ship` to that ticket's repositories. It's a shared guard change, so the bot runner's existing `ship` runs must keep passing.
- **SDK check (done in Phase 1, `sdk-notes.md`)**: at the pinned 0.3.323, hooks run before the deny, ask and allow rules and before `canUseTool`, so a guard deny always wins. Still open, and checked live first in Phase 2: whether a hook's explicit `allow` (which `guard-shell` sends) skips `canUseTool`.

### Bucket C: True Business / Customer Contradictions (Escalated in `po-questions.md`)
- None. The design decisions D1 to D5 are recorded in `plan.md`.
