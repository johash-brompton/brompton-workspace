<!--
Dashboard parser contract: do not rename or renumber these headings or reorder these fences:
- `## 1.` (everything above it is the preamble), `## 2.`, `## 3.`, `## 4.`, and an optional `## 5.` for trailing sections
- `### 2.1`, `### 2.2`, `### 2.3` inside section 2
- `N. **Q:` question lines and the `- **Your Answer**:` prefix inside `### 2.3`
- The section 3 matrix: a header row, a separator row, then rows of at least 7 `|` cells with `GREEN` or `RED` in the Status cell
- `### Bucket A`, `### Bucket B`, `### Bucket C`, in this order, inside section 4, each holding `- ` bullets (a lone `- None` bullet counts as zero)
-->
# `DASH-5`: Agent Office as the daily tool (Colleague Brief)

> **🎯 Model Fit**: `Tier Standard` | **Operating Mode**: `Workspace build (dashboard/, scripts/hooks/, IDE chats on workflow/ branches)`
> **Status**: `READY_TO_IMPLEMENT` (`10` GREEN / `1` RED Requirements; the RED row is the choice of browser server for the ship profile, settled in Phase 5)
> **Jira**: none, local workspace ticket | **Parent Epic**: none
> **Verified Codebase**: `brompton-workspace` branch `main` @ `3929ccd` (`2026-11-24`, equal to `origin/main`)
> **Plan**: [`plan.md`](plan.md) holds the phases, the checklists, the decisions and the session log. **Source**: the sparring discussion [`notes.md`](../_discussions/2026-11-24-agent-office-daily-driver/notes.md) (17 questions settled on 2026-11-24). **Related**: `DASH-1` (Office view), `DASH-2` (chat panels), `DASH-3` (task profiles), `DASH-4` (plan limits). DASH-5 takes over the unbuilt phases listed in section 5.

---

## 1. Plain-English Colleague Walkthrough

### 1.1 What the Ticket Asks For (Customer & Business Goal)
The developer built the Agent Office so they could stop using Claude Desktop, but they still go back to it. Their words on 2026-11-24: "I had to go back to Claude because of permission levels … in Claude desktop auto mode, it does not ask permission for every write. It asks permissions more awarely." They also named missing and badly configured profiles that leave agents "blind", Brommies that do not show the work, subagent panels that do not appear smoothly, agents that do not hand work to subagents when they should, and an Office page that "lags and does not render properly most of the time" until a refresh. The goal grew during the discussion: the Office should be better than Desktop and more immersive, so an agent can open its own panel with a diagram when the developer asks for an explanation, and helper panels appear while subagents work. It should also "look cool when i open and use this in my office".

The bar is set by Q2 and Q8 of the discussion. Nine skills must run from Office panels: `/refine-story`, `/technical-analysis`, `/implement-ticket`, `/senior-review`, `/stow-knowledge`, `/bearings`, `/daily-update`, `/sparring` and `/ship-workspace`. The Office passes when the developer works five working days in a row without opening a Claude Desktop chat in this workspace, runs one whole ticket from `/refine-story` to `/stow-knowledge` in it, and sees on average ten or fewer approval prompts a day.

### 1.2 How the Website Works Today (Codebase Reality)
This ticket changes the local engineering dashboard and its hooks, not the Brompton website.

- **Why panels ask more than Desktop.** When guard-shell passes a command, a Desktop chat gets an explicit hook `allow`, which skips every prompt. A panel chat (`BROMPTON_CHAT_PANEL=1`) gets an empty answer instead, so the same command goes on to the auto-mode classifier, which can still ask (`scripts/hooks/guard-shell.mjs:183-189`, DASH-3 D9). Auto mode is already the default for panel chats (`dashboard/chat-service.mjs:75`), so the prompts the developer sees come from this step, not from Ask mode.
- **Why the profile allow list barely helps.** A task profile skips the prompt only for a write inside its folders or a shell command that exactly matches one of seven read-only commands, and any command containing `&`, `|`, `;`, `$` or brackets is refused by `SHELL_META` (`dashboard/chat-service.mjs:95-96`, `:370-390`). In 397 shell calls from past panel chats, 4 matched; 305 started with `cd "…" &&`.
- **Why agents go blind.** The existing profiles block steps their own skills require. `refine-story`, `triage-bug`, `technical-analysis` and `teach-me` need `git fetch --all --prune` in each product repository and `node scripts/audit-*.mjs`, and Atlassian, Graphify, subagent launches and web fetches have no allow rule, so the classifier decides each one. Thirteen skills have no profile at all, among them `/implement-ticket`, `/senior-review`, `/sparring`, `/bearings` and `/daily-update` (profiles at `dashboard/chat-service.mjs:186-216`).
- **Why the Office needs a refresh.** A failed start is never retried, because `booting` is set once and never cleared (`dashboard/public/office/office-view.js:856-857`). Nothing in `dashboard/public/` handles `webglcontextlost`, each robot pod runs a second WebGL renderer over the Office, and `stop()` (`office-view.js:811`) is never called, so GPU memory is never freed.
- **Subagents.** Each subagent is a tab on its lead's panel; its own panel opens by itself only on its first approval ask (DASH-3 Phase 5, D11). No profile passes `agents` or says when to delegate, and six of the seven workspace subagents use `model: inherit` (`.cursor/agents/*.md:4`).
- **What the SDK offers.** The Claude Agent SDK lets the chat service host its own tools in-process (`createSdkMcpServer`, `sdk.d.ts:651` at 0.3.323), which is how an agent can open a knowledge panel. It also lets a profile override a subagent's `model` and `effort` per chat (`AGENT_KEYS`, `dashboard/chat-service.mjs:113`).

```javascript
// scripts/hooks/guard-shell.mjs:183-189 @ 3929ccd — the one line that makes panels ask more than Desktop
function writeGuardDecision(decision, userMessage = '', agentMessage = '') {
  let out;
  if (usesToolInputSchema && decision === 'allow' && process.env.BROMPTON_CHAT_PANEL === '1') {
    out = {};            // panel chat: the classifier or the developer decides next
  } else if (usesToolInputSchema) {
    out = { hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: decision, /* … */ } };
  }
```

```javascript
// dashboard/public/office/office-view.js:854-858 @ 3929ccd — a failed boot is never retried
function sync() {
  if (tabActive) shell();
  if (tabActive && threeD && !booting) {
    booting = boot().then(/* … */).catch(showError).finally(sync);   // booting is never reset
```

```mermaid
flowchart LR
    T["Tool call in a panel chat"] --> H{"Hooks<br/>guard-shell, guard-scope,<br/>guard-mcp, devops-scope"}
    H -- "deny" --> X["Blocked (unchanged)"]
    H -- "ask" --> D["Developer (unchanged)"]
    H -- "allow (today: {} in panels)" --> C["Auto classifier<br/>may ask"]
    H -- "allow (DASH-5: explicit, as Desktop)" --> R["Runs"]
    C --> D
    R --> P["Panel + Brommie caption<br/>helper panels open, show_panel"]
```

---

## 2. How to Defend This in Refinement

### 2.1 Your 30-Second Pitch to the Team
- **Point 1 (What already exists)**: The Office has SDK chat panels, approvals, history, task profiles, auto mode, subagent tabs and a 3D office with live Brommies. The hooks already hold every hard boundary.
- **Point 2 (What we are changing surgically)**: Panel chats trust the hooks exactly as Desktop chats do, every daily skill gets a profile that can reach what it needs, the Office starts reliably and stays smooth, and the panels and Brommies show the work as it happens.
- **Point 3 (What is blocked or needs confirmation)**: Which local browser server the ship profile uses (Phase 5), the pose set at the v2 mockup, and whether the classifier stops asking about Atlassian and Graphify once allow rules exist.

### 2.2 Why This Design Is the Simplest Surgical Path (Ponytail Ladder)
- **What we reuse**: the existing hook guards as the only wall (rung 3), the SDK's permission modes, in-process tools and per-subagent overrides (rung 4), the DASH-3 profile engine, the DASH-3 Phase 5 helper tabs, and the DASH-1 v2 plan for the Office look (rung 1).
- **Alternative we rejected & why**: A smarter shell matcher that understands `cd … &&` and pipes would still ask about every command nobody listed, which is the click fatigue that sends the developer back to Desktop. Three separate tickets would run in parallel but clash on `chat-service.mjs` and the Office files. Sandboxed HTML in knowledge panels would allow interactive widgets, but adds a place where agent-written script runs inside the dashboard.
- **System invariants protected**: Every hook deny and hook ask stays as it is: scout and config write limits, no git commit, push or merge in product repositories, no Jira writes, the DevOps owned and shared paths, and AWS read-only. `bypassPermissions` and `acceptEdits` stay refused. The ship profile gets Auto only together with its own hook wall. The shared agent files keep `model: inherit`, so Desktop and Cursor do not change.

### 2.3 Likely Questions in Refinement & Your Ready Answers
1. **Q: *"Doesn't removing the panel's own prompt make the Office less safe than before?"***
   - **Your Answer**: *"It makes it exactly as safe as Desktop, where I already work. The hooks decide everything that matters, and every hook deny and ask still reaches me. What goes away is a second prompt on commands the hooks already allowed."*
2. **Q: *"Why does `/implement-ticket` get Auto?"***
   - **Your Answer**: *"Only once its hook wall exists: writes limited to the ticket's repositories and feature branch, a refusal while DevOps sign-off is missing, and no commit or push. I review the whole diff at `/senior-review` and before I commit."*
3. **Q: *"How do we know it worked?"***
   - **Your Answer**: *"Five working days in a row with no Desktop chat in the workspace, one whole ticket run in the Office, and ten or fewer approval prompts a day on average, counted by the chat service."*

---

## 3. Requirements Feasibility & Blast-Radius Matrix

> **Epistemic Separation Rule**:
> - **Requested Behavior (Literal AC)**: The developer's own words or settled answers from the 2026-11-24 discussion.
> - **Current Codebase Reality**: Verified at `brompton-workspace` `main` @ `3929ccd` and the installed SDK 0.3.323 typings.
> - **Working Fallback / Colleague Recommendation**: The settled reading from the discussion; provisional where the row says so.

| # | Requested Behavior (Literal AC) | Current Codebase Reality | Technical Feasibility | Blast Radius & Shared Callers | Working Fallback / Recommendation | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **R1** | "it does not ask permission for every write. It asks permissions more awarely" (Q11) | Panels get `{}` where Desktop gets `allow` (`guard-shell.mjs:183-189`); no allow rule for MCP, Agent, Skill. | Feasible | `guard-shell.mjs` (every host runs it), `chat-service.mjs` profile options, their tests. IDE behaviour must not change. | Explicit allow for panels as in Desktop; allow rules for Atlassian reads, Graphify, workspace subagents and Skill; hook denies and asks unchanged. | `GREEN` |
| **R2** | "There are missing profiles. And the profiles are not configured properly" (Q2) | 8 profiles; no `/implement-ticket`, `/senior-review`, `/sparring`, `/bearings`, `/daily-update`, `/ship-workspace` (`chat-service.mjs:186-216`). | Feasible | Profile table and picker; hooks read `BROMPTON_RUN_MODE`. | One profile per Q2 skill, each with the run mode, write roots and access its SKILL.md needs. | `GREEN` |
| **R3** | "sub agents are not being used wherever necessary intelligently" and "should use sonnet 5.5 at medium effort" (Q13, Q16) | No profile passes `agents` or mentions `.claude/agents/`; agent files use `inherit`. | Feasible | Every profile's appended prompt; shared agent files untouched. | Delegation rule in every profile, each task profile names its skill's subagents; subagents on `claude-sonnet-5-5` at `medium` in Office chats only, except `/senior-review`'s `blast-radius-auditor` and `spec-reviewer`. | `GREEN` |
| **R4** | The exit test counts approval prompts (Q8) | No approval is persisted; events live in memory only. | Feasible | `.scratch/chat-session-usage.json` (git-ignored) gains a prompt count by tool and reason. | Count each prompt, hook asks separately; show the day's count in History. | `GREEN` |
| **R5** | "it lags and does not render properly most of the time. I have to do a refresh" (Q6, Q14) | Boot never retried (`office-view.js:856-857`); no context-loss handler; `stop()` never called; robot pods add WebGL renderers. | Feasible | `office-view.js`, `office-scene.js`, robot pod visibility on the Office tab only. | Retry, context-loss rebuild, disposal, pods hidden on the Office tab, 3D on by default. Test: 10 of 10 clean opens, p95 ≤ 16.7 ms with 2 chats, 2 helpers, 4 Brommies. | `GREEN` |
| **R6** | Chats keep their state (Q5) | A resumed chat shows only live turns after a reload; panel positions not saved; resumed helpers get no tabs; dashboard started by hand. | Feasible; reading SDK session files ties us to the pinned format | `chat-service.mjs` resume, `chat-panels.js`, `chat-model.js`. | Full history and helper tabs from disk, saved panel layout, opt-in start at Windows sign-in. Rewind on resumed chats out of scope. | `GREEN` |
| **R7** | "When sub agents are doing work sub agents panels should be shown" (Q12) | Helper panel opens by itself only on its first ask (D11), one at a time. | Feasible | `chat-dock.js`, `chat-panels.js`. | Auto-open on start, at most 2 at once, fold 5 s after finish unless pinned, live step in the header, tray switch. | `GREEN` |
| **R8** | "an agent should be able to open a new panel on its own to show a diagram" (Q15) | No Mermaid or diagram code in `dashboard/public/office/`; SDK supports in-process tools. | Feasible | New in-process tool in `chat-service.mjs`; new panel kind. | `show_panel` with markdown, Mermaid or code only; saved under `.scratch/office-panels/`; reopens from History. | `GREEN` |
| **R9** | `/implement-ticket` from the Office, with Desktop's useful features (Q3, Q4) | No ship profile (DASH-3 Phase 4 todo); Auto refused for ship (`chat-service.mjs:295`); no browser tool in `.mcp.json`; no Changes panel, editor links or notifications. | Feasible; the browser server is not chosen yet | `write-scope.mjs` ship limits, ship profile, a new MCP server pinned in the workspace, panel UI. | Ship profile in Auto behind the D3 hook wall; Changes panel; open-in-editor links; desktop notifications; a localhost-only browser tool on the ship profile. Until chosen, Step 5b records SKIPPED. | `RED` |
| **R10** | "the Brommies in the 3d office does not represent agent work properly" and "it should look cool" (Q17, Q7) | DASH-1 v2 Phases 8-13 not built; Brommies stand in their room. | Feasible after the mockup | Shared `robot-companion.js` (pods elsewhere change too), Office rooms and layout. | v2 mockup, palette, one entrance, poses per tool, helper handover, reacting rooms, a step caption per Brommie. | `GREEN` |
| **R11** | Plan limits in the tray (DASH-4, kept by Q7) | Not built; plan in `DASH-4/plan.md`. | Feasible; idle read unverified | Tray, chat service. | Run DASH-4's phases as DASH-5 Phase 7. | `GREEN` |

---

## 4. 3-Bucket Scenario Triage Summary

### Bucket A: Straightforward & Settled
- **Permissions**: Desktop parity for anything the hooks pass; the hooks stay the only wall (Q11).
- **Profiles and delegation**: one profile per daily skill, a delegation rule everywhere, Sonnet 5.5 at medium for Office subagents (Q2, Q13, Q16).
- **Office**: 3D on by default, reliable start, smooth with panels streaming (Q6, Q14).
- **Panels**: helper panels open by themselves; agents open knowledge panels with `show_panel` (Q12, Q15).
- **Scope**: DASH-1 Phase 11 (Jira and GitHub counters) is deferred until after the exit test (Q7). Langfuse is not part of this work (Q8).

### Bucket B: Technical Feasibility Mismatches (Escalated in `po-questions.md`)
- **Browser for the ship profile**: which local browser MCP server to pin, and the guard rule that keeps it on `localhost`, are chosen in Phase 5.
- **Classifier on MCP**: whether Atlassian and Graphify calls still prompt once allow rules exist is unverified until Phase 1's live check.
- **SDK session format**: restoring history and helper tabs from disk reads files whose shape can change on an SDK upgrade; the version stays pinned and a test fails loudly on a shape change.

### Bucket C: True Business / Customer Contradictions (Escalated in `po-questions.md`)
- None.

---

## 5. Phases Taken Over From Earlier Tickets

| From | Phase or decision | Where it lives now |
| :--- | :--- | :--- |
| DASH-3 | Phase 4 (ship profile), D13 d (Auto for ship) | DASH-5 Phase 5 |
| DASH-3 | Phase 6 (sparring profile; the skill and subagent already exist) | DASH-5 Phase 1 |
| DASH-3 | D9 (panel chats get `{}` from guard-shell) | Replaced by DASH-5 D1 |
| DASH-1 | Phase 7 performance items, D6 (robot pod over the Office) | DASH-5 Phase 2 |
| DASH-1 | Phases 8, 9, 10, 12, 13 | DASH-5 Phase 6 |
| DASH-1 | Phase 11 (Jira and GitHub counters) | Deferred until after the DASH-5 exit test |
| DASH-4 | Phases 1 to 4 | DASH-5 Phase 7 (DASH-4's plan stays the checklist) |
