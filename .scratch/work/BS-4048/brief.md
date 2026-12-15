<!--
Dashboard parser contract: do not rename or renumber these headings or reorder these fences:
- `## 1.` (everything above it is the preamble), `## 2.`, `## 3.`, `## 4.`, and an optional `## 5.` for trailing sections
- `### 2.1`, `### 2.2`, `### 2.3` inside section 2
- `N. **Q:` question lines and the `- **Your Answer**:` prefix inside `### 2.3`
- The section 3 matrix: a header row, a separator row, then rows of at least 7 `|` cells with `GREEN` or `RED` in the Status cell. A third header starting `Design` (the prototype column) makes rows 8 cells; Status stays last
- `### Bucket A`, `### Bucket B`, `### Bucket C`, in this order, inside section 4, each holding `- ` bullets (a lone `- None` bullet counts as zero)
- An optional `## 5. DevOps Handoff` (table + one paragraph) when a planned file is DevOps-owned or shared; it renders with the trailing sections and its prose is humanized
-->
# `BS-4048`: [Security] - [brompton-vsf] Upgrade picomatch 2.3.1 to 2.3.2 (P1) (Colleague Refinement Brief)

> **🎯 Model Fit**: `Tier Standard` | **Operating Mode**: `Scout (Read-Only Product Code & Jira; developer grill before the brief)`
> **Status**: `READY_FOR_TECH_SPEC` (`3` GREEN / `0` RED Requirements)
> **Jira**: [`BS-4048`](https://brompton.atlassian.net/browse/BS-4048) (Task, label `Sec`, Priority `Must`, status `30. Ready for Dev`, estimate 1 SP, sprint "Website dev sprint 45") | **Parent Epic**: none
> **Verified Codebase**: `brompton-vsf` `origin/dev` @ `f3c56780` (`2026-12-15`); local `HEAD` `4c12813e`. Every repository citation below was read with `git show origin/dev:<path>`. The scan ran against `81ca1423` (`runs/20261108T162432Z`), so every lock line was re-read at `f3c56780`. Advisory data was queried from osv.dev and registry.npmjs.org on `2026-12-15`.
> **Design Source**: `None linked` (security task, no epic, no prototype)
> **Severity / Priority**: Severity `LOW` / Priority `Must` as Jira records it (grill D4)
> **Grill**: D1 to D4 settled and S1, S2 settled from the docs in [`grill-log.md`](grill-log.md); nothing routed to Product.

---

## 1. Plain-English Colleague Walkthrough

### 1.1 What the Ticket Asks For (Customer & Business Goal)

The company security scan (`sec-baseline`, run `20261108T162432Z`) found one vulnerable helper library in `brompton-vsf`, the Nuxt 2 storefront built on Alokai (Vue Storefront), the headless framework behind the customer-facing Brompton website. The library is `picomatch`. It checks whether a file name matches a pattern such as `src/**/*.vue`, and tools like the file watcher, the build and Jest use it. Nothing in the website imports it directly; eight packages pull it in. The ticket accepts the work when a re-scan lists finding `SB-c7eb042d879d` as fixed (AC1), the build and unit tests still pass (AC2), and a smoke test shows no change in behaviour (AC3).

Customers should see no change. The aim is a clean scan without breaking the build, the tests or the developer tooling.

### 1.2 How the Website Works Today (Codebase Reality)

`yarn.lock` holds one `picomatch` entry, version 2.3.1 (`:11383`). Six packages ask for it, and every range they use (`^2.0.4`, `^2.2.1`, `^2.2.2`, `^2.2.3`, `^2.3.1`) already allows 2.3.2. `package.json:94-114` has no `picomatch` line in `resolutions`. Following the lockfile rule in `.wiki/invariants/runtime-versions.md` Invariant 4, deleting the entry and running `yarn install` moves it with no pin.

osv.dev lists two advisories against 2.3.1. GHSA-c2c7-rcm5-vvqj (CVE-2026-33671), which the ticket names, lets a crafted pattern make matching take a very long time. GHSA-3v7f-55p6-f55p (CVE-2026-33672), which the ticket does not name, makes some character-class patterns match the wrong files. Both are fixed in 2.3.2, osv.dev lists nothing against 2.3.2, and 2.3.2 is the last 2.x release. The ticket's own target therefore closes both.

Both advisories need someone to control the pattern, and no customer request can reach one here. The scan labels the library "App runtime" because `@nuxtjs/composition-api` and `@vue-storefront/nuxt` sit in `dependencies`, but every route to `picomatch` ends in tooling. `@rollup/pluginutils` (`:2903`) is a build plugin. `anymatch` (`:4263`) and `readdirp` (`:12687`) come from `chokidar`, which watches files during `yarn dev` and the build. `jest-util` 27 and 29 (`:9414`, `:9426`) are test-only. `micromatch` (`:10324`) serves Jest, `fast-glob` and `ts-loader`. A search of `components`, `composables`, `pages`, `middleware`, `plugins`, `nuxt.config.js` and `integrations/src` finds no import of `picomatch`, `micromatch` or `anymatch`. This is a reading of the code, not a live trace, and it is why the severity is LOW (grill D4).

The API layer keeps a second, separate lockfile, `integrations/package-lock.json`, which holds its own dev-only `picomatch` 2.3.1 (`:2907`). The scan finding this ticket must clear names only `yarn.lock`. That copy goes to the follow-up ticket BS-4042 V4 already plans for that lockfile (grill D1), so a re-scan will keep listing it until then.

```mermaid
flowchart LR
    A["chokidar (yarn dev, build watch)"] --> C["anymatch, readdirp"]
    B["Jest, fast-glob, ts-loader"] --> D["jest-util, micromatch"]
    E["@nuxtjs/composition-api build plugin"] --> F["@rollup/pluginutils"]
    C --> P["picomatch 2.3.1 to 2.3.2 (yarn.lock refresh, no pin)"]
    D --> P
    F --> P
```

#### Key Existing Code Snippets

```text
# brompton-vsf/yarn.lock:11383-11386 @ f3c56780 (the one entry that changes)
picomatch@^2.0.4, picomatch@^2.2.1, picomatch@^2.2.2, picomatch@^2.2.3, picomatch@^2.3.1:
  version "2.3.1"
  resolved "https://registry.yarnpkg.com/picomatch/-/picomatch-2.3.1.tgz#3ba3833733646d9d3e4995946c1365a67fb07a42"
  integrity sha512-JU3teHTNjmE2VCGFzuY8EXzCDVwEqB2a8fsIvwaStHhAWJEeVd1o1QD80CU6+ZdEXXSLbSsuLwJjkCBWqRQUVA==
```

```text
# Requesters in brompton-vsf/yarn.lock @ f3c56780
@rollup/pluginutils@^4.1.1        # :2903  picomatch "^2.2.2"   (build plugin)
anymatch@^3.0.0, ^3.0.3, ~3.1.2   # :4263  picomatch "^2.0.4"   (chokidar file watching)
jest-util@^27.0.0, ^27.5.1        # :9414  picomatch "^2.2.3"   (tests)
jest-util@^29.0.0, ^29.7.0        # :9426  picomatch "^2.2.3"   (tests)
micromatch@4.0.8, ^3.1.10, ...    # :10324 picomatch "^2.3.1"   (Jest, fast-glob, ts-loader)
readdirp@~3.6.0                   # :12687 picomatch "^2.2.1"   (chokidar file watching)
```

---

## 2. How to Defend This in Refinement

### 2.1 Your 30-Second Pitch to the Team
- **Point 1 (What already exists)**: One `picomatch` entry in `yarn.lock`, reached only through build, file-watching and test tools. The ticket's target, 2.3.2, also closes a second advisory the ticket does not name.
- **Point 2 (What we are changing surgically)**: One file changes. The `picomatch` block in `yarn.lock` is deleted and `yarn install` rewrites it at 2.3.2. No `package.json` line and no application code.
- **Point 3 (What is blocked or needs PO confirmation)**: Nothing is blocked and nothing goes to Product. AC3's smoke is read as a dev-watcher check (V1), and Product gets an FYI note. The API layer's copy waits for the BS-4042 follow-up ticket.

### 2.2 Why This Design Is the Simplest Surgical Path (Ponytail Ladder)
- **What we reuse**: Yarn's own refresh, because every parent range already allows 2.3.2 (Invariant 4). The gates follow BS-4042 and BS-4044, and the smoke is aimed at the file watcher, the one place this library runs outside build and tests (grill D2).
- **Alternative we rejected & why**: A `resolutions` pin would add a permanent override when nothing needs forcing. Fixing `integrations/package-lock.json` here would pull a second package manager into a one-file PR while the BS-4042 follow-up fixes that same file anyway (grill D1). A 4.x upgrade would change the major version under six packages.
- **System invariants protected**: `BS-4037#C1`, `BS-4038#C1`, `BS-4040#C1`, `BS-4042#C1`, `BS-4043#C1` and `BS-4044#C1` stay intact. No `resolutions` entry changes.

### 2.3 Likely Questions in Refinement & Your Ready Answers
1. **Q: *"The scan says App runtime. Is the live site exposed?"***
   - **Your Answer**: *"No customer request reaches it. Every path to picomatch ends in the build, the dev file watcher or Jest, and no app code passes it a pattern. The scan labels it runtime only because two of its parents sit in `dependencies`."*
2. **Q: *"Why does the PR close two advisories when the ticket names one?"***
   - **Your Answer**: *"osv.dev lists both against 2.3.1, and both are fixed in 2.3.2, the version the ticket already asks for. The second one, CVE-2026-33672, just wasn't in the ticket text."*
3. **Q: *"Why no smoke of storefront pages?"***
   - **Your Answer**: *"No page uses this library. The smoke starts `yarn dev`, saves a component to check the watcher still rebuilds, and loads the home page once. That's the V1 note to Product."*
4. **Q: *"The re-scan still lists picomatch. Did it fail?"***
   - **Your Answer**: *"That will be the API layer's own lockfile. This ticket's finding covers only `yarn.lock`, and that copy goes to the BS-4042 follow-up for the same file."*

---

## 3. Requirements Feasibility & Blast-Radius Matrix

> **Epistemic Separation Rule**:
> - **Requested Behavior (Literal AC)**: Exact Story Description wording (created 2026-11-17 09:09; last Jira update 2026-12-08 11:40, status moves only).
> - **Current Codebase Reality**: Verified behavior at `f3c56780`.
> - **Working Fallback / Colleague Recommendation**: The settled grill decision.

| # | Requested Behavior (Literal AC) | Current Codebase Reality | Technical Feasibility | Blast Radius & Shared Callers | Working Fallback / Recommendation | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **AC1** | "`sec-baseline scan --only npm-audit,osv,trivy,yarn-audit --target brompton-vsf` lists SB-c7eb042d879d as fixed." | `picomatch` 2.3.1 in one entry (`yarn.lock:11383` @ `f3c56780`). osv.dev lists GHSA-c2c7-rcm5-vvqj and GHSA-3v7f-55p6-f55p against 2.3.1 and nothing against 2.3.2. | Feasible. Every parent range allows 2.3.2, so a refresh with no pin works. | `yarn.lock` is shared with BS-4040, BS-4042, BS-4043 (open PRs), BS-4044 and BS-4055. No app code. `integrations/package-lock.json:2907` holds a separate copy that this finding does not cover. | Settled from the docs (S1, S2). Decided by developer in grill, 2026-12-15 (D1): only `yarn.lock` changes; the API-layer copy goes to the BS-4042 V4 follow-up. | `GREEN` |
| **AC2** | "The brompton-vsf build and unit tests pass." | `build`, `test` and `lint` scripts in `package.json` @ `f3c56780`. `picomatch` runs inside the build (`@rollup/pluginutils`, `ts-loader`, `fast-glob`) and inside Jest (`jest-util`, `micromatch`). | Feasible. 2.3.1 to 2.3.2 is a patch release with no API change. | Build and Jest both load the library, so they exercise it directly. | Decided by developer in grill, 2026-12-15 (D2): six gates, including a Jest pass count equal to an untouched `dev` baseline. | `GREEN` |
| **AC3** | "A smoke test of the affected pages or endpoints shows no change in behaviour." | No page or endpoint uses `picomatch`. `chokidar` brings `anymatch` (`:4263`) and `readdirp` (`:12687`) for `yarn dev` file watching. | Feasible, as a dev-watcher check. | Developer tooling only. | Decided by developer in grill, 2026-12-15 (D2): start `yarn dev`, save a component, confirm the rebuild, load the home page once (V1). | `GREEN` |

---

## 4. 3-Bucket Scenario Triage Summary

### Bucket A: Straightforward & Settled
- **Scope is one fix unit**: The Story Description is the only requirement source and names one finding, `SB-c7eb042d879d`, in `yarn.lock` (scan unit `dep:picomatch`). With no epic and no prototype, nothing else can override it. The ticket's comment of 2026-11-17 lists the same advisory twice, once under each of its two IDs.
- **Target version (S1)**: 2.3.2 is the last 2.x release and osv.dev lists nothing against it, so the ticket's version already matches the sibling convention of the newest version that clears every advisory (BS-4043, BS-4044 V1). No deviation.
- **Refresh, no pin (S2)**: All requesters use caret 2.x ranges (`yarn.lock:2903,4263,9414,9426,10324,12687` @ `f3c56780`) and `resolutions` holds no `picomatch` line. Invariant 4 in `.wiki/invariants/runtime-versions.md` says to delete the entry and reinstall.
- **Second advisory closes too**: GHSA-3v7f-55p6-f55p (CVE-2026-33672) is listed against 2.3.1 and fixed in 2.3.2. The PR names it so the re-scan diff is explained.
- **Grill Decision D1**: Only `yarn.lock` changes. The `integrations/package-lock.json` copy joins the BS-4042 V4 follow-up ticket, and a re-scan that still lists it is expected. Decided by developer in grill, 2026-12-15.
- **Grill Decision D2**: Six gates before the PR: a worktree on `feature/BS-4048-*`, a lock diff limited to the `picomatch` block, `yarn build` with no new warnings, Jest matching a `dev` baseline, `yarn lint` clean, and a re-scan showing `SB-c7eb042d879d` fixed. The AC3 smoke is the dev-watcher check (V1). Decided by developer in grill, 2026-12-15.
- **Grill Decision D3**: The branch is cut from `dev` now, with no forced merge order. BS-4048 consumes the C1 rows of BS-4037, BS-4038, BS-4040, BS-4042, BS-4043 and BS-4044 and provides `BS-4048#C1` to BS-4040, BS-4042, BS-4043, BS-4044 and BS-4055. Decided by developer in grill, 2026-12-15.
- **Grill Decision D4**: Severity LOW, Priority "Must" as recorded, estimate stays 1 SP. Decided by developer in grill, 2026-12-15.

### Bucket B: Technical Feasibility Mismatches (Escalated in `po-questions.md`)
- None

### Bucket C: True Business / Customer Contradictions (Escalated in `po-questions.md`)
- None

---

## 5. DevOps Handoff

| Repo | Path | Level | Rule | What DevOps needs to know |
| :--- | :--- | :--- | :--- | :--- |
| `brompton-vsf` | `yarn.lock` | shared | `yarn.lock` | `picomatch` moves from 2.3.1 to 2.3.2 from `registry.yarnpkg.com`, the host the lockfile already uses. No package is added or removed. |

The ownership map marks `yarn.lock` as shared (the map itself is still provisional), so DevOps is told when the PR opens and does not need to approve first. No Dockerfile, workflow or environment variable changes.
