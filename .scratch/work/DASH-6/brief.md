<!--
Dashboard parser contract: do not rename or renumber these headings or reorder these fences:
- `## 1.` (everything above it is the preamble), `## 2.`, `## 3.`, `## 4.`, and an optional `## 5.` for trailing sections
- `### 2.1`, `### 2.2`, `### 2.3` inside section 2
- `N. **Q:` question lines and the `- **Your Answer**:` prefix inside `### 2.3`
- The section 3 matrix: a header row, a separator row, then rows of at least 7 `|` cells with `GREEN` or `RED` in the Status cell
- `### Bucket A`, `### Bucket B`, `### Bucket C`, in this order, inside section 4, each holding `- ` bullets (a lone `- None` bullet counts as zero)
-->
# `DASH-6`: Dashboard V2 (Colleague Brief)

> **🎯 Model Fit**: `Tier Standard` | **Operating Mode**: `Workspace build (dashboard-v2/, root package.json script only)`
> **Status**: `READY_TO_IMPLEMENT` (`9` GREEN / `0` RED Requirements)
> **Jira**: none, local workspace ticket | **Parent Epic**: none
> **Verified Codebase**: `brompton-workspace` @ `73637960102aa15728bb9e0628f13cccd5e18a8f` (`2026-11-29`)
> **Plan**: [`plan.md`](plan.md) splits the work into swarm lanes. **Source**: [the sparring notes](../_discussions/2026-11-29-dashboard-react/notes.md), approved the same day. **Look**: [the confirmed mockup](mockup/dashboard-v2.html), approved by the developer on 2026-11-30. It replaces the four [inspirations](../_discussions/2026-11-29-dashboard-react/inspirations/) as the design to build.

---

## 1. Plain-English Colleague Walkthrough

### 1.1 What the Ticket Asks For (Customer & Business Goal)

Build Dashboard V2 as a new React app in `dashboard-v2/`, written from scratch, covering the whole current dashboard. The developer approved the discussion's proposals on 2026-11-29 and asked for one local ticket so a swarm of subagents can implement it at once. The current Node server stays. The current browser stays on `npm run dashboard` until the home screen and the tickets view are fit to replace it.

The look is the static mockup in `mockup/dashboard-v2.html`, which the developer confirmed on 2026-11-30 after trying three directions. It is styled like a macOS application: a translucent sidebar with labelled sections, a quiet toolbar, system blue as the accent, system status colours, segmented controls, and a light and a dark theme that follow the system setting. The tickets list is broken down by epic, then wave, then ticket. The four reference images started the discussion and are no longer the target. Ticket actions stay the ones the server already supports.

The developer also asked for Liquid Glass in the real dashboard. It is one appearance setting from 0 to 100. At 0 the panels are solid, which is the confirmed look. As the value rises, the cards, the panes, the sidebar and the toolbar turn translucent and blur what is behind them, and a colour wash fades in behind the window. The mockup has a slider that shows every level.

### 1.2 How the Website Works Today (Codebase Reality)

This ticket changes the local engineering dashboard, not the Brompton website.

The browser has no build step. `dashboard/public/index.html:552-567` loads the tickets and knowledge-base app, the to-do page, Galaxy, PRs, Security, the Office, and the chat panels. `dashboard/server.mjs:1722-1744` is the HTTP server those pages call, including the live event stream at `GET /api/events`. Chat uses `/api/chats`. Todos use `/api/todos`.

The heavy browser files are `app.js` (5306 lines), `robot-companion.js` (2810), `galaxy-view.js` (1835), `chat-panels.js` (1758), and the Office Three.js modules. Galaxy, the Office, and Brommie are rewritten with React Three Fiber. They are not wrapped.

```mermaid
flowchart LR
    V2["dashboard-v2 React app"] --> API["dashboard/server.mjs /api"]
    API --> Files[".scratch/work and .wiki"]
    Old["Current browser on npm run dashboard"] --> API
```

---

## 2. How to Defend This in Refinement

### 2.1 Your 30-Second Pitch to the Team

- **Point 1 (What already exists)**: One Node server already serves tickets, wiki, todos, PRs, security, galaxy, office, robots, and chat.
- **Point 2 (What we are changing surgically)**: A new React app replaces the browser. The server, its routes, and the current pages stay until the switch.
- **Point 3 (What is blocked or needs confirmation)**: Nothing. The discussion settled the scope, the stack, the switch, and the 3D rewrite.

### 2.2 Why This Design Is the Simplest Surgical Path (Ponytail Ladder)

- **What we reuse**: the current server and every `/api` route (rung 3). The existing `dashboard/` and `todos/` tests stay the gate (rung 1).
- **Alternative we rejected & why**: Rewriting the server would not change the interface. Embedding the current Three.js scenes would keep a seam the developer does not want. A component kit such as MUI would fight the confirmed look. shadcn/ui won because its components are copied into the app and can be themed.
- **System invariants protected**: Jira stays read-only. Product repositories stay untouched. The loopback token check on mutating `/api` calls stays. The security page does not start a scan. PRs stay links only.

### 2.3 Likely Questions in Refinement & Your Ready Answers

1. **Q: *"Why does the swarm build every view if the switch waits for home and tickets?"***
   - **Your Answer**: *"The switch is when I stop opening the old page. The build is one ticket so the views can be written together. `npm run dashboard` moves only when home and tickets are ready."*
2. **Q: *"Why React Three Fiber instead of the scenes we have?"***
   - **Your Answer**: *"Galaxy, the Office, and Brommie are rewritten from scratch on React Three Fiber. The old modules stay on the current page until that rewrite is in V2."*
3. **Q: *"What proves the first cut did not break the dashboard?"***
   - **Your Answer**: *"The existing dashboard and todos tests still pass. V2 adds no React test gate in this ticket."*

---

## 3. Requirements Feasibility & Blast-Radius Matrix

> **Epistemic Separation Rule**:
> - **Requested Behavior (Literal AC)**: Settled answers from the 2026-11-29 discussion, plus the developer's request the same day for one ticket and a swarm.
> - **Current Codebase Reality**: Verified at `brompton-workspace` @ `73637960102aa15728bb9e0628f13cccd5e18a8f`.
> - **Working Fallback / Colleague Recommendation**: The settled reading. Nothing in this table is provisional.

| # | Requested Behavior (Literal AC) | Current Codebase Reality | Technical Feasibility | Blast Radius & Shared Callers | Working Fallback / Recommendation | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **R1** | V2 replaces only the browser and calls the current server. | `dashboard/server.mjs:1722-1744` serves `/api/events`, `/api/overview`, and the other `/api` routes. | Feasible | Server files stay. The new app is a client. | Do not rewrite `dashboard/server.mjs`. | `GREEN` |
| **R2** | The React app lives in `dashboard-v2/` in this workspace. | There is no `dashboard-v2/` folder. The current UI is unbundled ES modules. | Feasible | A new folder, plus one root npm script. | `dashboard-v2/` beside `dashboard/`. | `GREEN` |
| **R3** | The whole proposal is this ticket. Home summarises the ticket workspace. Tickets keep list, filters, and detail. The other views are in the same build. `npm run dashboard` switches when home and tickets are ready. | The view switcher lists tickets, knowledge base, to do, PRs, security, galaxy, and office (`index.html:38-63`). | Feasible | New view folders. The current `dashboard/public` pages stay until the switch. | Lanes in `plan.md`. One lane owns the shell. | `GREEN` |
| **R4** | The layout and styling follow the confirmed mockup (developer, 2026-11-30). Every current ticket action stays. The design adds no maps, chat, or new boards. | Ticket actions live in `dashboard/public/app.js`. The mockup is `mockup/dashboard-v2.html`. | Feasible | `dashboard-v2/src/tickets/` and the shared theme. | Port the actions. Theme shadcn to the mockup's tokens. | `GREEN` |
| **R5** | Vite, React, TypeScript, and shadcn/ui. Components are copied in and themed. The default shadcn look is not the target. | The workspace dashboard has no React app. Root `package.json` has no React dependency. | Feasible | `dashboard-v2/package.json` and the copied components. | shadcn on Tailwind inside `dashboard-v2/` only. | `GREEN` |
| **R6** | `npm run dashboard` keeps the current dashboard. `npm run dashboard:v2` runs the server and Vite, with `/api` proxied. | `package.json` script `dashboard` runs `node dashboard/server.mjs`. | Feasible | One new script in the root `package.json`. | Add `dashboard:v2`. Leave `dashboard` as it is. | `GREEN` |
| **R7** | Existing `dashboard/` and `todos/` tests still pass. No React test suite is a gate. | Those tests cover the server and a few HTML strings from the current pages. | Feasible | No change to those tests unless a server file changes, and none should. | Run the existing suite. Do not block on Vitest. | `GREEN` |
| **R8** | Galaxy, the Office, and Brommie are rewritten from scratch with React Three Fiber. Chat is a React port of the current chat API. | Those scenes are imperative Three.js in `dashboard/public/`. Chat is `office/chat-panels.js`. | Feasible | New folders only. The old modules stay for the current page. | Do not import the old scene modules into V2. | `GREEN` |
| **R9** | V2 has a Liquid Glass appearance setting from 0 to 100 that the developer can change in the app. It is remembered in the browser. At 0 the panels are solid. | The current dashboard has a dark and light toggle and no glass setting. The mockup drives the effect from one CSS variable, `--glass`. | Feasible | The shell's theme tokens. Every view must take its panel backgrounds from those tokens, or the setting skips that view. | Lane A owns the setting and the tokens. Default 0 until the developer picks another value. | `GREEN` |

---

## 4. 3-Bucket Scenario Triage Summary

### Bucket A: Straightforward & Settled

- **Server**: `dashboard/server.mjs` and its `/api` routes stay (Q1).
- **Place**: `dashboard-v2/` in this workspace (Q5).
- **Scope**: one ticket for every view, built by a swarm. The npm switch waits for home and tickets (Q2, Q7, developer 2026-11-29).
- **Look**: the confirmed mockup, `mockup/dashboard-v2.html` (developer, 2026-11-30). It replaces the four references. Ticket actions stay (Q3).
- **Liquid Glass**: one appearance setting from 0 to 100 in the real dashboard, remembered in the browser, default 0 (developer, 2026-11-30).
- **Stack**: Vite, React, TypeScript, shadcn/ui themed to the mockup (Q6).
- **3D**: Galaxy, the Office, and Brommie are React Three Fiber rewrites (Q4).
- **Tests**: the current dashboard and todos tests still pass. No React test gate (Q8).

### Bucket B: Technical Feasibility Mismatches (Escalated in `po-questions.md`)

- None.

### Bucket C: True Business / Customer Contradictions (Escalated in `po-questions.md`)

- None.

---

## 5. Swarm

Build the lanes in [`plan.md`](plan.md) together. Lane A owns the shell, the theme, the API client, the router, and the `dashboard:v2` script. Lanes B to K each own one folder and do not edit `package.json` or another lane's folder.
