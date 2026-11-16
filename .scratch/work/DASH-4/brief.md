<!--
Dashboard parser contract: do not rename or renumber these headings or reorder these fences:
- `## 1.` (everything above it is the preamble), `## 2.`, `## 3.`, `## 4.`, and an optional `## 5.` for trailing sections
- `### 2.1`, `### 2.2`, `### 2.3` inside section 2
- `N. **Q:` question lines and the `- **Your Answer**:` prefix inside `### 2.3`
- The section 3 matrix: a header row, a separator row, then rows of at least 7 `|` cells with `GREEN` or `RED` in the Status cell
- `### Bucket A`, `### Bucket B`, `### Bucket C`, in this order, inside section 4, each holding `- ` bullets (a lone `- None` bullet counts as zero)
-->
# `DASH-4`: Plan limits in the Agent Office tray (Colleague Brief)

> **🎯 Model Fit**: `Tier Standard` | **Operating Mode**: `Workspace build (dashboard/, IDE chats on workflow/ branches)`
> **Status**: `READY_TO_IMPLEMENT` (`2` GREEN / `2` RED Requirements; the RED rows wait on the Phase 1 spike)
> **Jira**: none, local workspace ticket | **Parent Epic**: none
> **Verified Codebase**: `brompton-workspace` branch `main` @ `a373874` (`2026-11-16`); SDK `@anthropic-ai/claude-agent-sdk` `0.3.323` (`dashboard/chat-engine/`)
> **Plan**: [`plan.md`](plan.md). **Related**: `DASH-2` (the chat panels and their tray), `DASH-3` (independent).

---

## 1. Plain-English Colleague Walkthrough

### 1.1 What the Ticket Asks For (Customer & Business Goal)
On 2026-11-16 the developer asked for an option in the bottom tray of the Agent Office chat panels that shows the Claude plan's 5-hour limit and weekly limit. They said the view Claude has today "does not update it sometimes on time". So the tray must show how fresh each reading is and refresh it often.

### 1.2 How the Website Works Today (Codebase Reality)
This ticket changes the local engineering dashboard, not the Brompton website.

- **The dashboard reads no plan limits today.** No file in `dashboard/` mentions `rate_limit`, `five_hour` or `seven_day` (searched at `a373874`).
- **The SDK pushes a limit event.** `SDKRateLimitEvent` (`type: 'rate_limit_event'`) is sent "when rate limit info changes", with `status` (`allowed`, `allowed_warning`, `rejected`), `rateLimitType` (`five_hour`, `seven_day`, per-model weekly, overage), `utilization` and `resetsAt` (`sdk.d.ts:6080-6100` in 0.3.323). It arrives only while a chat is talking to the API, and each event names one window.
- **The SDK can also be asked.** `Query.usage_EXPERIMENTAL_MAY_CHANGE_DO_NOT_RELY_ON_THIS_API_YET({ skipBehaviors: true })` returns `rate_limits.five_hour` and `rate_limits.seven_day`, each with `utilization` (0 to 100) and `resets_at`, plus the per-model weekly rows and extra-usage spend, read from the claude.ai usage endpoint (`sdk.d.ts:3205-3223`, `:4519-4612`). The type notes that `skipBehaviors` exists for "callers that need only the plan rate limits, such as a usage meter". It's experimental: the name and shape may change in any release. The version is pinned, so it can't change under us without a deliberate upgrade.
- **The chat service already reads a similar value after each reply.** Phase 8 of DASH-2 added `contextUsage()` on the engine and a context reading after each reply (`dashboard/chat-service.mjs`), so the same pattern fits.

```mermaid
flowchart LR
    E["rate_limit_event<br/>(pushed during any chat)"] --> M["limits store<br/>chat-service.mjs"]
    U["usage read (skipBehaviors)<br/>on a timer + on demand"] --> M
    M -- "SSE: limits" --> T["Tray meter<br/>5h ▮▮▯ 42% · resets 14:10<br/>Week ▮▯▯ 18% · resets Thu"]
    T -- "click" --> D["Popup: per-model weekly,<br/>extra usage, 'as of' time, Refresh"]
```

#### Key Existing Code Snippets

```typescript
// @anthropic-ai/claude-agent-sdk 0.3.323 sdk.d.ts:6093-6097
export declare type SDKRateLimitInfo = {
    status: 'allowed' | 'allowed_warning' | 'rejected';
    resetsAt?: number;
    rateLimitType?: 'five_hour' | 'seven_day' | 'seven_day_opus' | 'seven_day_sonnet' | 'seven_day_overage_included' | 'overage';
    utilization?: number;
```

---

## 2. How to Defend This in Refinement

### 2.1 Your 30-Second Pitch to the Team
- **Point 1 (What already exists)**: The SDK pushes a limit event during chats and can return both windows on request; the tray and the SSE stream exist.
- **Point 2 (What we are changing surgically)**: A small limits store in the chat service fed by both sources, one SSE event, and a meter with a popup in the tray.
- **Point 3 (What is blocked or needs confirmation)**: Whether the usage read works with no chat open and without sending a prompt (Phase 1).

### 2.2 Why This Design Is the Simplest Surgical Path (Ponytail Ladder)
- **What we reuse**: the SDK's own event and usage read (rung 4), the chat engine adapter and SSE stream, and the DASH-2 ring and popup styling.
- **Alternative we rejected & why**: First, calling the claude.ai usage endpoint directly. It would mean handling the login token ourselves, which the SDK already does. Second, only the pushed event. It goes quiet when no chat is running, and it names one window per event.
- **System invariants protected**: No token is read or stored by the dashboard. A usage read sends no prompt and costs no tokens. The route sits behind the same loopback, origin and token checks.

### 2.3 Likely Questions in Refinement & Your Ready Answers
1. **Q: *"Why would this be fresher than Claude's own view?"***
   - **Your Answer**: *"It takes every limit event from every chat as it arrives, rereads both windows on a timer and on demand, and shows the time of the last reading, so you can always tell how fresh it is."*
2. **Q: *"What if the experimental call changes?"***
   - **Your Answer**: *"The SDK version is pinned. If an upgrade drops the call, the meter falls back to the pushed events and says so."*

---

## 3. Requirements Feasibility & Blast-Radius Matrix

> **Epistemic Separation Rule**:
> - **Requested Behavior (Literal AC)**: The developer's own words from the 2026-11-16 chat.
> - **Current Codebase Reality**: Verified at `brompton-workspace` `main` @ `a373874` and the installed SDK 0.3.323 typings.
> - **Working Fallback / Colleague Recommendation**: Provisional until Phase 1 and the mockup.

| # | Requested Behavior (Literal AC) | Current Codebase Reality | Technical Feasibility | Blast Radius & Shared Callers | Working Fallback / Recommendation | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **AC1** | "an option in the bottom chat panel … to view the 5-hour limit" | Nothing reads limits (`dashboard/` search); usage read returns `five_hour` (`sdk.d.ts:4545`). | Feasible | Tray in `chat-panels.js`; new SSE event. | Meter in the tray, popup on click. | `GREEN` |
| **AC2** | "… and weekly limit" | Usage read returns `seven_day` and per-model weekly rows (`sdk.d.ts:4555-4600`). | Feasible | Same. | Week bar in the tray; per-model rows in the popup. | `GREEN` |
| **AC3** | "does not update it sometimes on time" | `rate_limit_event` arrives only during a chat (`sdk.d.ts:6078-6086`). | Feasible with a timed read; unverified with no chat open | `chat-engine.mjs` gains a usage read. | Read on dashboard start, every 60 s while a chat is live, every 5 min when idle, on each event, and on Refresh; show "as of". | `RED` |
| **AC4** | Works with no chat open | The usage read is a method on a live query. | Unverified: needs a query without a prompt | Engine adapter. | Phase 1 spike; fallback is "last known" plus the age, and a refresh the next time a chat starts. | `RED` |

---

## 4. 3-Bucket Scenario Triage Summary

### Bucket A: Straightforward & Settled
- **Data source**: the SDK's pushed event plus its usage read; no direct call to claude.ai and no token handling.
- **Placement**: the tray, beside the live-chat count, with a popup for detail.

### Bucket B: Technical Feasibility Mismatches (Escalated in `po-questions.md`)
- **Experimental API**: the usage read may change on an SDK upgrade; pinned version and a fallback to events.
- **Idle reading**: whether a query can answer a usage read with no prompt sent is unverified until Phase 1.

### Bucket C: True Business / Customer Contradictions (Escalated in `po-questions.md`)
- None.
