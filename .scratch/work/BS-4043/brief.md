<!--
Dashboard parser contract: do not rename or renumber these headings or reorder these fences:
- `## 1.` (everything above it is the preamble), `## 2.`, `## 3.`, `## 4.`, and an optional `## 5.` for trailing sections
- `### 2.1`, `### 2.2`, `### 2.3` inside section 2
- `N. **Q:` question lines and the `- **Your Answer**:` prefix inside `### 2.3`
- The section 3 matrix: a header row, a separator row, then rows of at least 7 `|` cells with `GREEN` or `RED` in the Status cell. A third header starting `Design` (the prototype column) makes rows 8 cells; Status stays last
- `### Bucket A`, `### Bucket B`, `### Bucket C`, in this order, inside section 4, each holding `- ` bullets (a lone `- None` bullet counts as zero)
- An optional `## 5. DevOps Handoff` (table + one paragraph) when a planned file is DevOps-owned or shared; it renders with the trailing sections and its prose is humanized
-->
# `BS-4043`: [Security] - [brompton-vsf] Upgrade svgo, launch-editor under nuxt (P1) (Colleague Refinement Brief)

> **🎯 Model Fit**: `Tier Standard` | **Operating Mode**: `Scout (Read-Only Product Code & Jira; developer grill before the brief)`
> **Status**: `READY_FOR_TECH_SPEC` (`2` GREEN / `0` RED Requirements)
> **Jira**: [`BS-4043`](https://brompton.atlassian.net/browse/BS-4043) (Task, label `Sec`, Priority `Must`, status `00. Parking Lot`, estimate 1.5 SP in the ticket, 2.5 SP after the grill) | **Parent Epic**: none
> **Verified Codebase**: `brompton-vsf` `origin/dev` @ `4ba14bd7` (`2026-12-07`); local `HEAD` `4c12813e` on `feature/BS-3803-card-address-postcode`. Every repository citation below was read with `git show origin/dev:<path>`, except the nuxt server file, which was read from the local `node_modules` copy. The scan ran against `81ca1423` (`runs/20261108T162432Z`), so every lock line was re-read at `4ba14bd7`. Advisory data was queried from osv.dev and the npm registry on `2026-12-08`.
> **Design Source**: `None linked` (security task, no epic, no prototype)
> **Severity / Priority**: Severity `MEDIUM` / Priority `Must` as Jira records it (grill D5)
> **Grill**: D1 to D5 settled in [`grill-log.md`](grill-log.md); nothing routed to Product.
> **Recon note**: this is a one-file lockfile change, so the lock, advisory and registry evidence was read directly in the main chat, not through the `codebase-navigator` and `ba-refinement-analyst` subagents (`AGENTS.md` §2 rule 8), and `.wiki/` was not consulted. The runtime exposure of the two libraries was not traced end to end (see 1.2).

---

## 1. Plain-English Colleague Walkthrough

### 1.1 What the Ticket Asks For (Customer & Business Goal)

The company security scan (`sec-baseline`, run `20261108T162432Z`) found two vulnerable helper libraries in `brompton-vsf`, the Nuxt 2 storefront built on Alokai (Vue Storefront), the headless framework behind the customer-facing Brompton website. `svgo` shrinks SVG image files while the site is being built. `launch-editor` is the Nuxt helper that opens a source file in the developer's editor from the dev error overlay. Both arrive through `nuxt`, so one lockfile change can close all of the findings. The ticket accepts the work when a re-scan lists every `svgo` and `launch-editor` finding as fixed (AC1) and the build and unit tests still pass (AC2).

Nothing a customer sees is meant to change. The goal is a clean scan without breaking the build, the dev tooling or the storefront.

### 1.2 How the Website Works Today (Codebase Reality)

The ticket names one version per library: `svgo` 2.8.0 and `launch-editor` 2.6.1. `yarn.lock` holds more than that. It keeps two copies of `svgo`: 2.8.0 (`:13762`, reached through `cssnano-preset-default@^5.2.14` and `postcss-svgo@^5.1.0`, `:12020`) and 3.2.0 (`:13775`, reached through `cssnano-preset-default@^6.0.3` and `postcss-svgo@^6.0.2`, `:12028`). osv.dev lists the same four advisories against both copies, so fixing only the 2.8.0 copy would leave the other one flagged on the next scan. The newest versions inside each range are safe against everything osv.dev lists: `svgo` 2.8.4 and 3.3.5. Both ranges (`^2.7.0` and `^3.2.0`) already allow them, so a lock refresh moves both without a pin. The new `svgo` releases depend on `sax` `^1.5.0` instead of `@trysound/sax` 0.2.0 (`yarn.lock:3067`), so the refresh adds a `sax` entry to the lock.

`launch-editor` has one lock entry, 2.6.1 (`:9696`), reached through `launch-editor-middleware` (`:9689`) from `@nuxt/server@2.17.3` (`:2598`, dependency line `:2613`). The range `^2.6.1` already allows 2.14.2, the newest 2.x, which clears all five advisories osv.dev lists (the ticket's comment names four). The catch is that 2.14.2 declares `shell-quote` `^1.10.0`, and `yarn.lock` holds a single shared `shell-quote` entry at 1.8.1 (`:13151`, read by `launch-editor` at `:9702` and by `concurrently` at `:5476`). The refresh therefore moves `shell-quote` to its newest 1.x, 1.12.0. 1.10.0 would not be enough, because it has CVE-2026-102422 (fixed in 1.11.0). This also closes the scan's separate P0 `shell-quote` fix unit, which has no Jira ticket (grill D3).

Where each library runs matters for risk. `svgo` runs only inside `cssnano` during `nuxt build`. `@nuxt/server` requires `launch-editor-middleware` when the server file loads (`node_modules/@nuxt/server/dist/server.js:11`), but mounts the `/__open-in-editor` route only inside its dev branch (`:496-501`), so `nuxt start` does not serve it. The scan marks `launch-editor` as `runtime` because it sits in the dependency chain, not because a request path was traced. This refinement did not trace whether customer input can reach either library, so the brief calls the severity MEDIUM and claims no more. `yarn dev` runs `nuxt` and `middleware.js` through `concurrently`, which is why the moved `shell-quote` needs a dev boot check.

```mermaid
flowchart LR
    A["nuxt 2.17.3"] --> B["@nuxt/webpack: cssnano-preset-default 5.2.14 and 6.0.3"]
    B --> C["postcss-svgo 5.1.0 and 6.0.2"]
    C --> D["svgo 2.8.0 to 2.8.4, 3.2.0 to 3.3.5 (refresh)"]
    A --> E["@nuxt/server 2.17.3: launch-editor-middleware 2.6.1"]
    E --> F["launch-editor 2.6.1 to 2.14.2 (refresh)"]
    F --> G["shell-quote 1.8.1 to 1.12.0 (forced, shared)"]
    H["concurrently 7.6.0 (yarn dev)"] --> G
```

#### Key Existing Code Snippets

```text
# brompton-vsf/yarn.lock @ 4ba14bd7
svgo@^2.7.0:                       # :13762  version "2.8.0"  (from postcss-svgo@^5.1.0, :12020)
svgo@^3.2.0:                       # :13775  version "3.2.0"  (from postcss-svgo@^6.0.2, :12028)
launch-editor@^2.6.1:              # :9696   version "2.6.1", dependencies: picocolors, shell-quote "^1.8.1"
shell-quote@^1.7.3, shell-quote@^1.8.1:   # :13151  version "1.8.1" (read by concurrently :5476 and launch-editor :9702)
```

```js
// brompton-vsf/node_modules/@nuxt/server/dist/server.js (local copy)
const launchMiddleware = require('launch-editor-middleware');          // :11, runs at server load, also in production
...
if (this.options.debug) {                                              // :495, inside the dev branch
  this.useMiddleware({ path: "__open-in-editor", handler: launchMiddleware(this.options.editor) });
}
```

---

## 2. How to Defend This in Refinement

### 2.1 Your 30-Second Pitch to the Team
- **Point 1 (What already exists)**: The scan flags `svgo` and `launch-editor`, both pulled in by Nuxt. The lock holds two copies of `svgo`, not the one the ticket names, and the fixed `launch-editor` needs a newer `shell-quote`, so three libraries move, not two.
- **Point 2 (What we are changing surgically)**: One file changes. `yarn.lock` loses its `svgo`, `launch-editor` and `shell-quote` entries so `yarn install` rewrites them at the newest safe versions. No pin, no `package.json` change and no application code.
- **Point 3 (What is blocked or needs PO confirmation)**: Nothing is blocked and nothing goes to Product. Three points differ from the ticket text (V1 to V3) and the developer accepted them; Product gets an FYI note. The branch is cut after BS-4037 merges, and a four-part smoke test runs before the PR.

### 2.2 Why This Design Is the Simplest Surgical Path (Ponytail Ladder)
- **What we reuse**: Yarn's own refresh, which re-resolves a deleted lock entry to the newest version its parent range allows. Every parent range here already allows the fixed version, so there is nothing to pin. The method and gates follow BS-4037, BS-4040 and BS-4042 (grill D4).
- **Alternative we rejected & why**: Doing exactly what the ticket says (fix `svgo` 2.8.0 only) would leave `svgo` 3.2.0 flagged and fail AC1 (grill D1). Holding `launch-editor` back so `shell-quote` stays 1.8.1 would run `launch-editor` on a version it does not declare and keep the P0 `shell-quote` findings open (grill D3). A global `shell-quote` pin adds a `package.json` line for no gain, because the refresh already lands on 1.12.0.
- **System invariants protected**: `BS-4037#C1`, `BS-4038#C1`, `BS-4040#C1`, `BS-4042#C1` and `BS-4048#C1` (the crypto, express, `sharp`, `node-forge`, `brace-expansion`, `minimatch` and `picomatch` versions and pins) stay intact with one lock entry each. The `resolutions` block is unchanged.

### 2.3 Likely Questions in Refinement & Your Ready Answers
1. **Q: *"Why two svgo copies when the ticket names one?"***
   - **Your Answer**: *"The scan reports one line per library with the oldest version. The lock keeps one copy per version range, and osv.dev lists the same advisories against 3.2.0. Fixing one would fail the re-scan in AC1."*
2. **Q: *"Why does shell-quote move? It is not in the ticket."***
   - **Your Answer**: *"launch-editor 2.14.2 declares shell-quote 1.10 or newer, and the lock shares one shell-quote entry with concurrently. The refresh lands on 1.12.0, which has no advisories on osv.dev. It also closes the scan's separate P0 shell-quote unit."*
3. **Q: *"Is this a runtime risk for customers?"***
   - **Your Answer**: *"svgo runs only during the build. launch-editor's route is mounted only in the Nuxt dev server. The server file does load the module in production, so the smoke test starts the production build and checks the home and a product page. I have not traced customer input to either library, so I call it MEDIUM."*
4. **Q: *"Why 2.5 SP when the ticket says 1.5?"***
   - **Your Answer**: *"The ticket's own per-unit scan text asked for a smoke test on launch-editor, and the merged ticket dropped it. I restored it as four checks: production boot, dev boot, a CSS before and after diff, and storefront pages in a browser."*
5. **Q: *"Will customers notice anything?"***
   - **Your Answer**: *"No change is intended. The CSS diff would show any change svgo makes to inline SVG, and the browser check covers icons and images. The gates (build, Jest, lint, re-scan, smoke) are the proof."*

---

## 3. Requirements Feasibility & Blast-Radius Matrix

> **Epistemic Separation Rule**:
> - **Requested Behavior (Literal AC)**: Exact Story Description wording (only edit: created 2026-11-17, Product field changed 2026-11-23 10:37; one comment, 2026-11-17, listing finding IDs).
> - **Current Codebase Reality**: Verified behavior at `4ba14bd7`.
> - **Working Fallback / Colleague Recommendation**: The settled grill decision.

| # | Requested Behavior (Literal AC) | Current Codebase Reality | Technical Feasibility | Blast Radius & Shared Callers | Working Fallback / Recommendation | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **AC1** | "`sec-baseline scan --target brompton-vsf` lists every finding of dep:svgo, dep:launch-editor as fixed." | `svgo` 2.8.0 and 3.2.0 (`yarn.lock:13762,13775` @ `4ba14bd7`); `launch-editor` 2.6.1 (`:9696`) with `shell-quote` 1.8.1 (`:13151`). osv.dev lists four `svgo` advisories against both copies and five against `launch-editor` (the ticket's comment names six and four IDs). | Feasible for all of them. Newest in-range versions (`svgo` 2.8.4 and 3.3.5, `launch-editor` 2.14.2, `shell-quote` 1.12.0) clear everything osv.dev lists, with no pin. | `yarn.lock` is shared with BS-4037, BS-4038, BS-4040 and BS-4042 (contracts consumed) and BS-4044, BS-4048 and BS-4049 (other open lock edits). No app code. Owners: `nuxt`, `@nuxt/webpack` (cssnano), `@nuxt/server`, `concurrently`. | Decided by developer in grill, 2026-12-08 (D1, D3): refresh both `svgo` copies, `launch-editor` and the forced `shell-quote` (V1, V3). | `GREEN` |
| **AC2** | "The brompton-vsf build and unit tests pass." | `build` is `nuxt build --modern=client`, `test` is `jest`, `lint` is `eslint . --ext .ts,.vue --max-warnings 0`, `dev` runs `nuxt` and `middleware.js` through `concurrently` (`package.json` @ `4ba14bd7`). | Feasible. A lockfile change cannot be caught by a unit test, so the gates give the evidence. | `cssnano` (build) and `@nuxt/server` (production start and dev server) are where the new versions load. No storefront page, image or checkout path calls either library directly. | Decided by developer in grill, 2026-12-08 (D2): build, Jest baseline, lint, re-scan, plus production boot, dev boot, CSS before and after diff and storefront pages in a browser (V2). | `GREEN` |

---

## 4. 3-Bucket Scenario Triage Summary

### Bucket A: Straightforward & Settled
- **Scope is the two fix units**: The Story Description is the only edit and names only dep:svgo and dep:launch-editor. With no epic and no prototype, nothing else can override it.
- **Every copy moves without a pin**: The parent ranges (`svgo ^2.7.0` and `^3.2.0`, `launch-editor ^2.6.1`, `yarn.lock:12020,12028,9694` @ `4ba14bd7`) already allow the newest versions. This matches the ticket's Proposed fix ("refresh the entries whose parent ranges already allow the fixed version"). No entry needs the "pin the rest" branch.
- **Node is compatible**: `svgo` 2.8.4 (`>=10.13`), 3.3.5 (`>=14`), and `launch-editor` and `shell-quote` (no or `>= 0.4` engine limit, npm registry 2026-12-08) need nothing newer than `package.json:5-7` declares (`>=22`).
- **Grill Decision D1**: The ticket names `svgo` 2.8.0 only. The build fixes both copies, 2.8.4 and 3.3.5, and the lock gains a `sax` entry (V1). Decided by developer in grill, 2026-12-08.
- **Grill Decision D2**: Beyond the build and Jest, the gates are `yarn lint`, a `sec-baseline` re-scan, a production boot, a dev boot, a CSS before and after diff and storefront pages in a browser. This restores the smoke test the ticket's per-unit scan text asked for (V2). Decided by developer in grill, 2026-12-08.
- **Grill Decision D3**: `shell-quote` moves 1.8.1 to 1.12.0 as a forced side effect of `launch-editor` 2.14.2. It is allowed in the lock diff and covered by the dev-boot check, and it closes the scan's P0 `shell-quote` unit (V3). Decided by developer in grill, 2026-12-08.
- **Grill Decision D4**: The branch is cut from `dev` after BS-4037 merges. BS-4043 consumes `BS-4037#C1`, `BS-4038#C1`, `BS-4040#C1` and `BS-4042#C1` and provides its own C1 (written by `/technical-analysis`). Decided by developer in grill, 2026-12-08.
- **Grill Decision D5**: Severity MEDIUM, Priority "Must" as recorded, estimate 2.5 SP instead of the ticket's 1.5 SP. Decided by developer in grill, 2026-12-08.
- **Sibling contract added (2026-12-15)**: BS-4048 now lists this story as a consumer of `BS-4048#C1` (the patched `picomatch` version). Its entry sits directly below this story's `picocolors` entry, so a textual lock conflict is likely and is settled by rerunning `yarn install` on the rebased branch. No acceptance criterion changes.

### Bucket B: Technical Feasibility Mismatches (Escalated in `po-questions.md`)
- None

### Bucket C: True Business / Customer Contradictions (Escalated in `po-questions.md`)
- None

---

## 5. DevOps Handoff

| Repo | Path | Level | Rule | What DevOps needs to know |
| :--- | :--- | :--- | :--- | :--- |
| `brompton-vsf` | `yarn.lock` | shared | `yarn.lock` | `svgo` moves to 2.8.4 and 3.3.5, `launch-editor` to 2.14.2 and `shell-quote` to about 1.12.0, all from `registry.yarnpkg.com`, the host the lockfile already uses. One new package, `sax`, appears; `@trysound/sax` is replaced. |

`yarn.lock` is shared under the provisional ownership map, so DevOps is told when the PR opens and does not need to approve it first. `package.json` is not touched. No Dockerfile, workflow or environment variable changes.
