<!--
Dashboard parser contract: do not rename or renumber these headings or reorder these fences:
- `## 1.` (everything above it is the preamble), `## 2.`, `## 3.`, `## 4.`, and an optional `## 5.` for trailing sections
- `### 2.1`, `### 2.2`, `### 2.3` inside section 2
- `N. **Q:` question lines and the `- **Your Answer**:` prefix inside `### 2.3`
- The section 3 matrix: a header row, a separator row, then rows of at least 7 `|` cells with `GREEN` or `RED` in the Status cell. A third header starting `Design` (the prototype column) makes rows 8 cells; Status stays last
- `### Bucket A`, `### Bucket B`, `### Bucket C`, in this order, inside section 4, each holding `- ` bullets (a lone `- None` bullet counts as zero)
- An optional `## 5. DevOps Handoff` (table + one paragraph) when a planned file is DevOps-owned or shared; it renders with the trailing sections and its prose is humanized
-->
# `BS-4044`: [Security] - [brompton-vsf] Upgrade compression, tmp under @lhci/cli (P1) (Colleague Refinement Brief)

> **🎯 Model Fit**: `Tier Standard` | **Operating Mode**: `Scout (Read-Only Product Code & Jira; developer grill before the brief)`
> **Status**: `READY_FOR_TECH_SPEC` (`2` GREEN / `0` RED Requirements)
> **Jira**: [`BS-4044`](https://brompton.atlassian.net/browse/BS-4044) (Task, label `Sec`, Priority `Must`, status `00. Parking Lot`, estimate 2 SP) | **Parent Epic**: none
> **Verified Codebase**: `brompton-vsf` `origin/dev` @ `4ba14bd7` (`2026-12-08`); local `HEAD` `4c12813e` on a feature branch. Every repository citation below was read with `git show origin/dev:<path>`, except the three lines marked "local install", which were read in `brompton-vsf/node_modules`. The scan ran against `81ca1423` (`runs/20261108T162432Z`), so every lock line was re-read at `4ba14bd7`. Advisory data was queried from osv.dev on `2026-12-08`.
> **Design Source**: `None linked` (security task, no epic, no prototype)
> **Severity / Priority**: Severity `MEDIUM` / Priority `Must` as Jira records it (grill D4)
> **Grill**: D1 to D4 settled in [`grill-log.md`](grill-log.md); nothing routed to Product.
> **Recon note**: this is a two-file lockfile change, so the lock, advisory and caller evidence was read directly in the main chat, not through the `codebase-navigator` and `ba-refinement-analyst` subagents (`AGENTS.md` §2 rule 8). Whether a proxy sits in front of `nuxt start` in production was not traced (see 1.2).

---

## 1. Plain-English Colleague Walkthrough

### 1.1 What the Ticket Asks For (Customer & Business Goal)

The company security scan (`sec-baseline`, run `20261108T162432Z`) found two vulnerable helper libraries in `brompton-vsf`, the Nuxt 2 storefront built on Alokai (Vue Storefront), the headless framework behind the customer-facing Brompton website. `compression` shrinks each page before the server sends it to the browser. `tmp` creates temporary files. Both arrive through other tools: `@lhci/cli` (Lighthouse CI, a page-speed check that runs in the build pipeline) and `nuxt` itself. The ticket accepts the work when a re-scan lists every `compression` and `tmp` finding as fixed (AC1) and the build and unit tests still pass (AC2).

Nothing a customer sees is meant to change. The goal is a clean scan without breaking the build, the tests or the live site.

### 1.2 How the Website Works Today (Codebase Reality)

`compression` has one entry in `yarn.lock`, version 1.7.4 (`:5439`). Three tools ask for it with the range `^1.7.4`: `@lhci/cli` (`:2347`), nuxt's command line (`:2462`) and `@nuxt/server` (`:2606`). That range already allows 1.8.2, so deleting the entry and running `yarn install` moves it with no pin. osv.dev lists one advisory against 1.7.4, GHSA-vc2v-76pw-4v95 (CVE-2026-87776): a client that closes a response early leaves memory behind, which can slowly exhaust the server. It is fixed in 1.8.2, and osv.dev lists nothing against 1.8.2. This library is not only a build tool. `@nuxt/server` loads it as middleware for every response when the site runs with `nuxt start` (`node_modules/@nuxt/server/dist/server.js:461`, local install), and `nuxt.config.js` sets no `render.compressor` or `compress` option to turn it off. Whether Alokai or a proxy in front of `nuxt start` absorbs the early close was not traced, so the brief calls the severity MEDIUM and claims no more.

`tmp` is different. The ticket names one copy, 0.0.33, but the lock holds two. `tmp@^0.0.33` (`:13995`) is requested by `external-editor` (`:7019`), which comes from nuxt's setup prompts. `tmp@^0.1.0` (`:14002`) is requested by `@lhci/cli` (`:2356`). osv.dev lists GHSA-ph9p-34f9-6g65 (CVE-2026-44705) and GHSA-52f5-9888-hmc6 (CVE-2025-54798) against both. The ticket's target, 0.2.6, is itself listed under a newer advisory, GHSA-7c78-jf6q-g5cm (CVE-2026-49982), fixed only in 0.2.7. osv.dev lists nothing against 0.2.7. Neither parent range can reach a 0.2.x release, so a refresh cannot fix it and a Yarn `resolutions` pin is the only way. The block at `package.json:94-114` already holds global pins (`braces`, `elliptic`, `micromatch`), so a `"tmp": "0.2.7"` line follows the existing style and collapses both copies into one entry.

Moving to 0.2.7 does not change how the tools call `tmp`. Between 0.2.6 and 0.2.7 only the input checks in `lib/tmp.js` changed: `prefix`, `postfix` and `template` must be strings. `@lhci/cli` calls `tmp.fileSync({postfix: '.html'})` (`node_modules/@lhci/cli/src/open/open.js:47`, local install) and `external-editor` calls `tmp.tmpNameSync(this.fileOptions)` with options `{}`, because `inquirer` passes none (`node_modules/inquirer/lib/prompts/editor.js:72`, local install). Both call shapes ran clean against 0.2.7 on Node 22.23.4. The 0.0.33 and 0.1.0 packages were not run for comparison.

`compression` 1.8.2 also changes how pages are compressed, beyond the leak fix. It adds Brotli, a second compression format, and prefers it: a browser that sends `Accept-Encoding: gzip, deflate, br` gets `Content-Encoding: br` from 1.8.2, where 1.7.4 sent `gzip` (`compression/index.js:38-46` in the packed 1.8.2). A client that offers only `gzip` still gets `gzip`. The blast-radius audit measured both versions on Node 22 and found no other change in threshold, `Vary` or HEAD handling. This is a side effect of the security fix, not a ticket requirement, so it is checked by a second request in gate 7 (grill D2, amended). The same refresh adds `negotiator` 0.6.5 and `on-headers` 1.1.0 entries, removes `bytes@3.0.0` and rewrites four lock header lines. The `on-headers` 1.0.2 entry stays because `@nuxt/server` still asks for `^1.0.2`, so the re-scan keeps listing that finding, which belongs to another fix unit.

```mermaid
flowchart LR
    A["@lhci/cli, nuxt CLI, @nuxt/server"] --> B["compression 1.7.4 to 1.8.2 (refresh, no pin)"]
    C["@lhci/cli asks tmp ^0.1.0"] --> E["tmp 0.2.7 (one pin)"]
    D["external-editor asks tmp ^0.0.33"] --> E
    B --> F["nuxt start: gzip or Brotli on every page"]
```

#### Key Existing Code Snippets

```json
// brompton-vsf/package.json:94-114 @ 4ba14bd7 (resolutions block; the new "tmp" pin goes beside the global pins)
"resolutions": {
    ...
    "webpack-bundle-analyzer/ws": "7.5.10",
    "braces": "3.0.3",
    "elliptic": "6.5.7",
    "body-parser": "1.20.3",
    "axios": "0.28.0",
    "micromatch": "4.0.8"
},
```

```text
# brompton-vsf/yarn.lock @ 4ba14bd7
compression@^1.7.4:               # :5439  version "1.7.4", requested as "^1.7.4" at :2347, :2462, :2606
tmp@^0.0.33:                      # :13995 version "0.0.33", requested by external-editor (:7019)
tmp@^0.1.0:                       # :14002 version "0.1.0", requested by @lhci/cli (:2356)
```

---

## 2. How to Defend This in Refinement

### 2.1 Your 30-Second Pitch to the Team
- **Point 1 (What already exists)**: The scan flags `compression` and `tmp`, both reached through `@lhci/cli` and `nuxt`. `compression` also runs on every production response. The lock holds two copies of `tmp`, not the one the ticket names, and the ticket's own `tmp` target is already one advisory short.
- **Point 2 (What we are changing surgically)**: Two files change. `yarn.lock` loses its `compression` and two `tmp` entries so `yarn install` rewrites them (`compression` 1.8.2, `tmp` 0.2.7), and `package.json` gains one `"tmp": "0.2.7"` line in `resolutions`. No application code changes.
- **Point 3 (What is blocked or needs PO confirmation)**: Nothing is blocked and nothing goes to Product. One point differs from the ticket text (V1, `tmp`) and the developer accepted that; Product gets an FYI note. The branch is cut after BS-4037 merges.

### 2.2 Why This Design Is the Simplest Surgical Path (Ponytail Ladder)
- **What we reuse**: Yarn's own refresh moves `compression`, because the parents already allow 1.8.2. `tmp` uses the existing global pin style in `resolutions`. The method and gates follow BS-4042, with one runtime gate added because `compression` serves live pages (grill D2).
- **Alternative we rejected & why**: Doing exactly what the ticket says for `tmp` (0.0.33 to 0.2.6, one copy) would leave `tmp@^0.1.0` and the 0.2.6 advisory open and fail AC1 (grill D1). Two scoped pins, one per parent, give the same result with two lines to maintain instead of one.
- **System invariants protected**: `BS-4037#C1`, `BS-4038#C1`, `BS-4040#C1`, `BS-4042#C1` and `BS-4043#C1` stay intact with one lock entry each. The global pins already in the block are untouched.

### 2.3 Likely Questions in Refinement & Your Ready Answers
1. **Q: *"Why two copies of tmp when the ticket names one?"***
   - **Your Answer**: *"The scan prints the oldest version per library. The lock keeps one copy per requested range, and osv.dev lists the same advisories against 0.0.33 and 0.1.0. Fixing one would fail the re-scan in AC1."*
2. **Q: *"Why 0.2.7 and not the ticket's 0.2.6?"***
   - **Your Answer**: *"A newer advisory, CVE-2026-49982, is fixed only in 0.2.7. A re-scan on 0.2.6 would list it. 0.2.7 only tightens string checks on three options and our two callers pass strings, so nothing we use changes."*
3. **Q: *"Why a pin for tmp but a plain refresh for compression?"***
   - **Your Answer**: *"Every tool that asks for compression uses `^1.7.4`, which already allows 1.8.2. The two tools that ask for tmp ask for `^0.0.33` and `^0.1.0`, which can never reach 0.2.x."*
4. **Q: *"Does compression really run in production?"***
   - **Your Answer**: *"Yes under `nuxt start`: `@nuxt/server` adds it as middleware and the config does not switch it off. I did not trace whether a proxy sits in front, so I call the severity MEDIUM. Gate 7 starts the site and checks a page still comes back gzip-compressed."*
5. **Q: *"Will customers notice anything?"***
   - **Your Answer**: *"Almost nothing. Pages still arrive compressed, but a browser that offers Brotli now gets Brotli instead of gzip, which is smaller and shows only in the network panel. The gates (build, Jest, lint, re-scan, and a gzip and a Brotli request) are the proof."*

---

## 3. Requirements Feasibility & Blast-Radius Matrix

> **Epistemic Separation Rule**:
> - **Requested Behavior (Literal AC)**: Exact Story Description wording (edits: created 2026-11-17, summary renamed 2026-11-17 08:57; Product field changed 2026-11-23 10:37).
> - **Current Codebase Reality**: Verified behavior at `4ba14bd7`.
> - **Working Fallback / Colleague Recommendation**: The settled grill decision.

| # | Requested Behavior (Literal AC) | Current Codebase Reality | Technical Feasibility | Blast Radius & Shared Callers | Working Fallback / Recommendation | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **AC1** | "`sec-baseline scan --target brompton-vsf` lists every finding of dep:compression, dep:tmp as fixed." | `compression` 1.7.4 (`yarn.lock:5439`); `tmp` 0.0.33 (`:13995`) and 0.1.0 (`:14002`) @ `4ba14bd7`. osv.dev lists GHSA-vc2v-76pw-4v95 against `compression` 1.7.4, and GHSA-ph9p-34f9-6g65 plus GHSA-52f5-9888-hmc6 against both `tmp` copies. | Feasible. `compression` 1.8.2 and `tmp` 0.2.7 show no advisory on osv.dev. `tmp` needs a `resolutions` pin because neither parent range can reach 0.2.x. | `yarn.lock` and `resolutions` are shared with BS-4037, BS-4038, BS-4040, BS-4042 and BS-4043 (contracts consumed). No app code. Owners: `@lhci/cli` (CI), `nuxt` and `@nuxt/server` (runtime), `external-editor` (setup prompts). | Decided by developer in grill, 2026-12-08 (D1): refresh `compression`, pin `"tmp": "0.2.7"` globally (V1). | `GREEN` |
| **AC2** | "The brompton-vsf build and unit tests pass." | `build` is `nuxt build --modern=client`, `test` is `jest`, `lint` is `eslint . --ext .ts,.vue --max-warnings 0` (`package.json:14,18,22` @ `4ba14bd7`). | Feasible. A lockfile change cannot be caught by a unit test, so the seven gates give the evidence. | `compression` runs on every production response under `nuxt start`; `tmp` runs only in CI and setup tooling. | Decided by developer in grill, 2026-12-08 (D2): seven gates, including a local `nuxt start` check with a gzip request and a Brotli request. | `GREEN` |

---

## 4. 3-Bucket Scenario Triage Summary

### Bucket A: Straightforward & Settled
- **Scope is the two fix units**: The Story Description is the only edit and names only dep:compression and dep:tmp. With no epic and no prototype, nothing else can override it. The four findings in the ticket's comment are two advisories, each listed as a CVE and a GHSA alias (`compression` GHSA-vc2v-76pw-4v95 and CVE-2026-87776, `tmp` GHSA-ph9p-34f9-6g65 and CVE-2026-44705).
- **`compression` needs no pin**: All three requesters use `^1.7.4` (`yarn.lock:2347,2462,2606` @ `4ba14bd7`), which already allows 1.8.2. This matches the ticket's Proposed fix ("refresh the entries whose parent ranges already allow the fixed version").
- **`tmp` needs a pin**: The requesters use `^0.0.33` (`yarn.lock:7019`) and `^0.1.0` (`:2356`). This matches the ticket's Proposed fix ("pin the rest with a package-manager override").
- **Node is compatible**: `tmp` 0.2.7 declares `node >=14.14` and no dependencies, and `compression` 1.8.2 needs nothing newer than `package.json:5-7` declares (`>=22`).
- **Grill Decision D1**: The ticket names one `tmp` copy and targets 0.2.6. The build fixes both copies at 0.2.7 with one global pin, which closes advisories the ticket text leaves open (V1). Decided by developer in grill, 2026-12-08.
- **Grill Decision D2**: Seven gates before the PR: a separate worktree on `feature/BS-4044-*`, a lock diff limited to `compression`, `tmp` and their small dependencies plus one `package.json` pin, `yarn build`, a Jest baseline, `yarn lint` clean, a `sec-baseline` re-scan, and a local `nuxt start` check that a page still comes back gzip-compressed. After the blast-radius audit the developer added a second request with `Accept-Encoding: gzip, deflate, br` to that check and widened the lock diff allowance to the `negotiator` 0.6.5 and `on-headers` 1.1.0 entries, the `bytes@3.0.0` removal and four header rewrites. Decided by developer in grill, 2026-12-08.
- **Grill Decision D3**: The branch is cut from `dev` after BS-4037 merges. BS-4044 consumes `BS-4037#C1`, `BS-4038#C1`, `BS-4040#C1`, `BS-4042#C1` and `BS-4043#C1` and provides its own C1 to those five. Decided by developer in grill, 2026-12-08.
- **Sibling contract note, 2026-12-14**: BS-4042 reworded its `C1` row and now lists BS-4044 among its consumers. The row still names only `brace-expansion`, `minimatch` and their two scoped pins, so it touches neither `compression` nor `tmp` and no requirement here moves.
- **Grill Decision D4**: Severity MEDIUM, Priority "Must" as recorded, estimate stays 2 SP. Decided by developer in grill, 2026-12-08.

### Bucket B: Technical Feasibility Mismatches (Escalated in `po-questions.md`)
- None

### Bucket C: True Business / Customer Contradictions (Escalated in `po-questions.md`)
- None

---

## 5. DevOps Handoff

| Repo | Path | Level | Rule | What DevOps needs to know |
| :--- | :--- | :--- | :--- | :--- |
| `brompton-vsf` | `yarn.lock` | shared | `yarn.lock` | `compression` moves to 1.8.2 and `tmp` to 0.2.7, both from `registry.yarnpkg.com`, the host the lockfile already uses. No package is added and one `tmp` entry replaces two. |

`yarn.lock` is shared under the provisional ownership map, so DevOps is told when the PR opens and does not need to approve it first. The `package.json` change matched no rule. No Dockerfile, workflow or environment variable changes.
