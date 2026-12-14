<!--
Dashboard parser contract: do not rename or renumber these headings or reorder these fences:
- `## 1.` (everything above it is the preamble), `## 2.`, `## 3.`, `## 4.`, and an optional `## 5.` for trailing sections
- `### 2.1`, `### 2.2`, `### 2.3` inside section 2
- `N. **Q:` question lines and the `- **Your Answer**:` prefix inside `### 2.3`
- The section 3 matrix: a header row, a separator row, then rows of at least 7 `|` cells with `GREEN` or `RED` in the Status cell. A third header starting `Design` (the prototype column) makes rows 8 cells; Status stays last
- `### Bucket A`, `### Bucket B`, `### Bucket C`, in this order, inside section 4, each holding `- ` bullets (a lone `- None` bullet counts as zero)
- An optional `## 5. DevOps Handoff` (table + one paragraph) when a planned file is DevOps-owned or shared; it renders with the trailing sections and its prose is humanized
-->
# `BS-4042`: [Security] - [brompton-vsf] Upgrade brace-expansion, minimatch under eslint (P1) (Colleague Refinement Brief)

> **🎯 Model Fit**: `Tier Standard` | **Operating Mode**: `Scout (Read-Only Product Code & Jira; developer grill before the brief)`
> **Status**: `READY_FOR_TECH_SPEC` (`2` GREEN / `0` RED Requirements)
> **Jira**: [`BS-4042`](https://brompton.atlassian.net/browse/BS-4042) (Task, label `Sec`, Priority `Must`, status `00. Parking Lot`, estimate 2 SP) | **Parent Epic**: none
> **Verified Codebase**: `brompton-vsf` `origin/dev` @ `8d9d049a` (`2026-12-07`); local `HEAD` `4c12813e` on a feature branch. Every repository citation below was read with `git show origin/dev:<path>`. The scan ran against `81ca1423` (`runs/20261108T162432Z`), so every lock line was re-read at `8d9d049a`. Advisory data was queried from osv.dev on `2026-12-07`.
> **Design Source**: `None linked` (security task, no epic, no prototype)
> **Severity / Priority**: Severity `MEDIUM` / Priority `Must` as Jira records it (grill D5)
> **Grill**: D1 to D5 settled in [`grill-log.md`](grill-log.md); nothing routed to Product.
> **Recon note**: this is a two-file lockfile change, so the lock and advisory evidence was read directly in the main chat, not through the `codebase-navigator` and `ba-refinement-analyst` subagents (`AGENTS.md` §2 rule 8). The runtime exposure of these two libraries was not traced (see 1.2).

---

## 1. Plain-English Colleague Walkthrough

### 1.1 What the Ticket Asks For (Customer & Business Goal)

The company security scan (`sec-baseline`, run `20261108T162432Z`) found two vulnerable helper libraries in `brompton-vsf`, the Nuxt 2 storefront built on Alokai (Vue Storefront), the headless framework behind the customer-facing Brompton website. `brace-expansion` expands patterns such as `{a,b}`. `minimatch` matches file-name patterns such as `*.js`. Both reach the project through other tools (eslint, nuxt, storefront-ui, vue-jest and others), so one lockfile change can close all of the findings. The ticket accepts the work when a re-scan lists every `brace-expansion` and `minimatch` finding as fixed (AC1) and the build and unit tests still pass (AC2).

Nothing a customer sees is meant to change. The goal is a clean scan without breaking the build, the tests or linting.

### 1.2 How the Website Works Today (Codebase Reality)

The scan names one version per library: `brace-expansion` 1.1.11 and `minimatch` 3.0.8. The lockfile holds more. `yarn.lock` keeps two copies of `brace-expansion` (1.1.11 at `:4762`, 2.0.1 at `:4770`) and five copies of `minimatch` (9.0.1 at `:10266`, 3.1.2 at `:10273`, 5.1.6 at `:10280`, 9.0.3 at `:10287`, 3.0.8 at `:10294`), because different tools ask for different version ranges. osv.dev lists the same advisories against every one of those seven copies, so fixing only the two named copies would leave the other five flagged on the next scan.

The ticket's target for `brace-expansion` is also out of date. 1.1.20 fixes the five advisories the ticket lists, but CVE-2026-102277 was published later and is fixed only from 1.1.21 (2.x: 2.1.7). The newest versions inside each range are safe against everything listed: `brace-expansion` 1.1.22 and 2.1.8, `minimatch` 3.1.5, 5.1.9 and 9.0.9.

Most copies can move by deleting their lock entry and running `yarn install`, because the parent range already allows the newest version (`minimatch` asks for `^1.1.7` and `^2.0.1` ranges of `brace-expansion`, and tools like `eslint` ask for `^3.1.2`). Two copies cannot. `postcss-url` asks for `minimatch ~3.0.4` (`yarn.lock:12051`, entry at `:12044`), which can never reach 3.1.x, and `editorconfig` asks for exactly `9.0.1` (`yarn.lock:6521`, entry at `:6514`). Each needs a scoped Yarn `resolutions` entry. The block at `package.json:94-114` already holds one scoped entry, `"webpack-bundle-analyzer/ws": "7.5.10"` (`:108`), so the new lines follow an existing style.

The scan marks some owners `runtime` (`@storefront-ui/vue`, `@vue-storefront/nuxt`, `@nuxtjs/style-resources`), but that describes the dependency chain, not a traced request path. This refinement did not trace whether customer-supplied text can reach either library, and the advisories are slow-pattern-matching problems, so the brief calls the severity MEDIUM and does not claim more. Two further `minimatch` advisories, CVE-2026-140006 and CVE-2026-118764, apply to 9.x and are fixed only in `minimatch` 11, a major jump that this ticket does not force (grill D2).

```mermaid
flowchart LR
    A["eslint, nuxt, storefront-ui, vue-jest, babel-jest, mochawesome-merge"] --> B["glob / minimatch 3.1.2, 5.1.6, 9.0.3 (refresh)"]
    C["postcss-url ~3.0.4"] --> D["minimatch 3.0.8 (scoped pin 3.1.5)"]
    E["editorconfig exact 9.0.1"] --> F["minimatch 9.0.1 (scoped pin 9.0.9)"]
    B --> G["brace-expansion 1.1.11 to 1.1.22, 2.0.1 to 2.1.8 (refresh)"]
    D --> G
    F --> G
```

#### Key Existing Code Snippets

```json
// brompton-vsf/package.json:94-114 @ 8d9d049a (resolutions block; the new scoped pins go beside "webpack-bundle-analyzer/ws")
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
# brompton-vsf/yarn.lock @ 8d9d049a
postcss-url@^10.1.3:              # :12044
  minimatch "~3.0.4"              # :12051, cannot reach 3.1.x, needs a scoped pin
editorconfig@^1.0.4:              # :6514
  minimatch "9.0.1"               # :6521, exact version, needs a scoped pin
minimatch@~3.0.4:                 # :10294  version "3.0.8"
minimatch@^3.0.4, minimatch@^3.0.5, minimatch@^3.1.1, minimatch@^3.1.2:   # :10273  version "3.1.2"
brace-expansion@^1.1.7:           # :4762   version "1.1.11"
brace-expansion@^2.0.1:           # :4770   version "2.0.1"
```

---

## 2. How to Defend This in Refinement

### 2.1 Your 30-Second Pitch to the Team
- **Point 1 (What already exists)**: The scan flags `brace-expansion` and `minimatch`, both pulled in by build, lint and test tools. The lock holds seven vulnerable copies between them, not the two the ticket names, and 1.1.20 for `brace-expansion` is already one advisory short.
- **Point 2 (What we are changing surgically)**: Two files change. `yarn.lock` loses its `brace-expansion` and `minimatch` entries so `yarn install` rewrites them at the newest safe versions, and `package.json` gains two scoped `resolutions` lines (`postcss-url/minimatch`, `editorconfig/minimatch`). No application code changes.
- **Point 3 (What is blocked or needs PO confirmation)**: Nothing is blocked and nothing goes to Product. Two versions differ from the ticket text (V1, V2) and the developer accepted that; Product gets an FYI note. The branch is cut after BS-4037 merges.

### 2.2 Why This Design Is the Simplest Surgical Path (Ponytail Ladder)
- **What we reuse**: Yarn's own refresh, which re-resolves a deleted entry to the newest version its range allows, moves five of the seven copies with no pin. The two stubborn copies use the existing scoped `resolutions` style (`package.json:108`). The lock method and gates follow BS-4037 and BS-4040 (grill D3).
- **Alternative we rejected & why**: A single global `"minimatch": "3.1.5"` pin would force every parent onto 3.x, and `glob@10` and `editorconfig` expect the 9.x API, so it risks breaking build and test tooling. Forcing `minimatch` 11 to clear the two 9.x advisories is a two-major jump under `glob@10` and `editorconfig`, which the developer declined (grill D2). Doing exactly what the ticket says would leave five copies and one advisory open and fail AC1 (grill D1).
- **System invariants protected**: `BS-4037#C1`, `BS-4038#C1` and `BS-4040#C1` (elliptic, pbkdf2, cipher-base and sha.js; body-parser, path-to-regexp and proxy-addr; sharp and node-forge) stay intact with one lock entry each. The `micromatch` and `braces` pins in the same block are untouched.

### 2.3 Likely Questions in Refinement & Your Ready Answers
1. **Q: *"Why seven copies when the ticket names two?"***
   - **Your Answer**: *"The scan reports one line per library with the oldest version. The lock keeps one copy per version range, and osv.dev lists the same advisories against all seven. Fixing two would fail the re-scan in AC1."*
2. **Q: *"Why not just pin minimatch globally?"***
   - **Your Answer**: *"Because the lock holds minimatch 3.x, 5.x and 9.x on purpose. `glob@10` and `editorconfig` use the 9.x API. A global 3.1.5 pin would force every parent onto the old API. Two scoped pins fix the only two copies a refresh cannot reach."*
3. **Q: *"Why 1.1.22 and not the ticket's 1.1.20?"***
   - **Your Answer**: *"CVE-2026-102277 was published after the ticket was written and is fixed only from 1.1.21. A re-scan on 1.1.20 would list it. 1.1.22 is the newest in the 1.x range and clears all eight advisories osv.dev shows."*
4. **Q: *"Does this clear everything osv.dev shows?"***
   - **Your Answer**: *"Everything except two minimatch 9.x advisories (CVE-2026-140006, CVE-2026-118764) that only minimatch 11 fixes. If the re-scan still lists them, I record V3 and accept the risk in writing, as BS-4037 did for elliptic."*
5. **Q: *"Will customers notice anything?"***
   - **Your Answer**: *"No. These libraries match file patterns in build, lint and test tooling. The storefront pages, images and checkout do not change. The gates (build, Jest, lint, re-scan) are the proof."*

---

## 3. Requirements Feasibility & Blast-Radius Matrix

> **Epistemic Separation Rule**:
> - **Requested Behavior (Literal AC)**: Exact Story Description wording (only edit: created 2026-11-17, summary renamed 2026-11-17 08:54; Product field changed 2026-11-23 10:37).
> - **Current Codebase Reality**: Verified behavior at `8d9d049a`.
> - **Working Fallback / Colleague Recommendation**: The settled grill decision.

| # | Requested Behavior (Literal AC) | Current Codebase Reality | Technical Feasibility | Blast Radius & Shared Callers | Working Fallback / Recommendation | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **AC1** | "`sec-baseline scan --target brompton-vsf` lists every finding of dep:brace-expansion, dep:minimatch as fixed." | `brace-expansion` 1.1.11 and 2.0.1; `minimatch` 3.0.8, 3.1.2, 5.1.6, 9.0.1, 9.0.3 (`yarn.lock:4762,4770,10266-10294` @ `8d9d049a`). osv.dev lists the 12 advisory IDs in the ticket's comment against every copy, plus CVE-2026-33750, CVE-2025-5889 and CVE-2026-102277 for `brace-expansion` and CVE-2026-26996 and CVE-2026-27903 for `minimatch`. | Feasible for all of them except two 9.x `minimatch` advisories that only `minimatch` 11 fixes. Newest in-range versions (1.1.22, 2.1.8, 3.1.5, 5.1.9, 9.0.9) clear the rest. osv.dev lists nothing else against them. | `yarn.lock` and `resolutions` are shared with BS-4037, BS-4038 and BS-4040 (contracts consumed) and BS-4055. No app code. Owners: eslint, nuxt, `@storefront-ui/vue`, `@vue-storefront/nuxt`, vue-jest, babel-jest, mochawesome-merge, `@nuxtjs/style-resources`. | Decided by developer in grill, 2026-12-07 (D1, D2): refresh five copies and add `postcss-url/minimatch` and `editorconfig/minimatch` pins (V1, V2). If the re-scan still lists the two 9.x advisories, add a narrow V3 with the developer's written risk acceptance. | `GREEN` |
| **AC2** | "The brompton-vsf build and unit tests pass." | `build` is `nuxt build --modern=client`, `test` is `jest`, `lint` is `eslint . --ext .ts,.vue --max-warnings 0` (`package.json:14,18,22`). CI runs `eslint.yml` and `jest.yml`. | Feasible. A lockfile change cannot be caught by a unit test, so the six gates give the evidence. | `eslint`, `babel-jest` and `vue-jest` are the tools whose `minimatch` moves. No storefront page, image or checkout path loads either library directly. | Decided by developer in grill, 2026-12-07 (D3): six gates, including `yarn lint` clean. | `GREEN` |

---

## 4. 3-Bucket Scenario Triage Summary

### Bucket A: Straightforward & Settled
- **Scope is the two fix units**: The Story Description is the only edit and names only dep:brace-expansion and dep:minimatch. With no epic and no prototype, nothing else can override it.
- **Most copies move without a pin**: The parent ranges (`brace-expansion ^1.1.7` and `^2.0.1`, and the `minimatch` ranges for `eslint`, `glob` and others at `yarn.lock:7631-7654`, `:6807` @ `8d9d049a`) already allow the newest versions. This matches the ticket's Proposed fix ("refresh the entries whose parent ranges already allow the fixed version").
- **Two copies need a pin**: `postcss-url` (`~3.0.4`, `yarn.lock:12051`) and `editorconfig` (exact `9.0.1`, `yarn.lock:6521`) cannot reach a fix by refresh. This matches the second branch of the Proposed fix ("pin the rest with a package-manager override").
- **Node is compatible**: `minimatch` 3.1.5 (`node:*`), 5.1.9 (`>=10`) and 9.0.9 (`>=16`) and both `brace-expansion` versions need nothing newer than `package.json:5-7` declares (`>=22`).
- **Grill Decision D1**: The ticket names two lock entries and targets 1.1.20 and 3.1.4. The build fixes all seven entries at the newest in-range versions: `brace-expansion` 1.1.22 and 2.1.8, `minimatch` 3.1.5, 5.1.9 and 9.0.9. This closes advisories the ticket text leaves open (V1 `brace-expansion`, V2 `minimatch`). Decided by developer in grill, 2026-12-07.
- **Grill Decision D2**: No force to `minimatch` 11. If the re-scan still lists CVE-2026-140006 and CVE-2026-118764, `/implement-ticket` adds a narrow V3 that waits for the developer's `riskAcceptedBy`. Decided by developer in grill, 2026-12-07.
- **Grill Decision D3**: Six gates before the PR: a separate worktree on `feature/BS-4042-*`, a lock diff limited to `brace-expansion`, `minimatch`, `balanced-match` and `concat-map` plus two `package.json` pins, `yarn build`, a Jest baseline, `yarn lint` clean, and a re-scan. No runtime smoke. Decided by developer in grill, 2026-12-07.
- **Grill Decision D4**: The branch is cut from `dev` after BS-4037 merges. BS-4042 consumes `BS-4037#C1`, `BS-4038#C1` and `BS-4040#C1` and provides its own C1 to BS-4037, BS-4038, BS-4040 and BS-4055. Decided by developer in grill, 2026-12-07.
- **Grill Decision D5**: Severity MEDIUM, Priority "Must" as recorded, estimate stays 2 SP. Decided by developer in grill, 2026-12-07.
- **Sync 2026-12-10 (Jira and siblings)**: Jira's only edits since the last sync are planning moves on 2026-12-08 by Kamil Stepien (status to "30. Ready for Dev", Sprint 45, Story Points and Dev Total SPs set to 1) and the developer pasting this story's Technical Analysis into Jira. No acceptance criterion or description changed. Jira's 1 SP differs from the 2 SP in D5; this sync leaves D5 as decided. BS-4043 and BS-4044 now name BS-4042 as a consumer of their C1 rows (svgo, launch-editor, shell-quote, compression, tmp). Neither touches `brace-expansion` or `minimatch`, so no requirement here moves.

### Bucket B: Technical Feasibility Mismatches (Escalated in `po-questions.md`)
- None

### Bucket C: True Business / Customer Contradictions (Escalated in `po-questions.md`)
- None

---

## 5. DevOps Handoff

| Repo | Path | Level | Rule | What DevOps needs to know |
| :--- | :--- | :--- | :--- | :--- |
| `brompton-vsf` | `yarn.lock` | shared | `yarn.lock` | `brace-expansion` moves to 1.1.22 and 2.1.8 and `minimatch` to 3.1.5, 5.1.9 and 9.0.9, all from `registry.yarnpkg.com`, the host the lockfile already uses. No package is added; `balanced-match` and `concat-map` stay. |

`yarn.lock` is shared under the provisional ownership map, so DevOps is told when the PR opens and does not need to approve it first. The `package.json` change matched no rule. No Dockerfile, workflow or environment variable changes.
