<!--
Dashboard parser contract: do not rename or renumber these headings or reorder these fences:
- `## 1.` (everything above it is the preamble), `## 2.`, `## 3.`, `## 4.`, and an optional `## 5.` for trailing sections
- `### 2.1`, `### 2.2`, `### 2.3` inside section 2
- `N. **Q:` question lines and the `- **Your Answer**:` prefix inside `### 2.3`
- The section 3 matrix: a header row, a separator row, then rows of at least 7 `|` cells with `GREEN` or `RED` in the Status cell. A third header starting `Design` (the prototype column) makes rows 8 cells; Status stays last
- `### Bucket A`, `### Bucket B`, `### Bucket C`, in this order, inside section 4, each holding `- ` bullets (a lone `- None` bullet counts as zero)
- An optional `## 5. DevOps Handoff` (table + one paragraph) when a planned file is DevOps-owned or shared; it renders with the trailing sections and its prose is humanized
-->
# `BS-4038`: [Security] - [brompton-vsf] Upgrade proxy-addr, path-to-regexp, body-parser under express (P0) (Colleague Refinement Brief)

> **🎯 Model Fit**: `Tier Standard` | **Operating Mode**: `Scout (Read-Only Product Code & Jira; developer grill before the brief)`
> **Status**: `READY_FOR_TECH_SPEC` (`2` GREEN / `0` RED Requirements)
> **Jira**: [`BS-4038`](https://brompton.atlassian.net/browse/BS-4038) (Task, label `Sec`, Priority `Must`, status `00. Parking Lot`) | **Parent Epic**: none
> **Verified Codebase**: `brompton-vsf` `origin/dev` @ `0a1b0d17` (`2026-12-01`); local `HEAD` `ac7eeea9` on `feature/BS-3901-test-ride-desktop-layout`. The scan ran at `81ca1423`; `git log 81ca1423..origin/dev -- yarn.lock package.json` is empty, so the scanned lockfile is the one cited here.
> **Design Source**: `None linked` (security task, no epic, no prototype)
> **Severity / Priority**: Severity `HIGH` (production middleware server, reach of each advisory unverified; grill D7) / Priority `Must` as Jira records it (grill D7)
> **Depends on**: BS-4037 merging to `dev` first (grill D5); BS-4040 edits the same files with no forced order (`BS-4040#C1`)
> **Grill**: D1 to D8 settled in [`grill-log.md`](grill-log.md); nothing routed to Product.

---

## 1. Plain-English Colleague Walkthrough

### 1.1 What the Ticket Asks For (Customer & Business Goal)

The company security scan (`sec-baseline`, run `20261108T162432Z`) flagged three small helper libraries in `brompton-vsf`, the Nuxt 2 storefront that runs the Brompton website on Alokai (the Vue Storefront platform that hosts our Nuxt app and its API middleware). proxy-addr 2.0.7 carries one P0 advisory, path-to-regexp 0.1.7 carries three P1 advisories, and body-parser 1.20.3 carries one P1 advisory. The ticket asks for one change that moves all three to fixed versions (2.0.8, 0.1.13 and 1.20.9), followed by one build and one test run, so the next scan shows those five findings as fixed. Customers should see no difference. What changes is that the server which handles their cart, login and checkout calls stops running code with published flaws.

### 1.2 How the Website Works Today (Codebase Reality)

All three libraries belong to express, the Node web-server library. Nothing in our `package.json` asks for express directly. It arrives through `@vue-storefront/middleware` (a runtime dependency), through `@vue-storefront/cache` and `@vue-storefront/core`, and through the Lighthouse CI tool `@lhci/cli`, which is a dev dependency. Every route ends at one copy, express 4.18.2.

This is the main difference from BS-4037. Those crypto libraries came in through the bundler. These three run in the live API container: `api.Dockerfile` starts `node middleware.js`, and that file builds an express server through `createServer` from `@vue-storefront/middleware`. Inside that server, path-to-regexp matches every incoming URL against `/:integrationName/:extensionName?/:functionName`, and body-parser reads the JSON body of every POST. proxy-addr only does work when express's `trust proxy` setting is on. We never turn it on, so the P0 path is probably unreachable. That is inferred from an empty `git grep` and has not been tested.

express 4.18.2 asks for `path-to-regexp` 0.1.7 and `body-parser` 1.20.1 by exact version, and a `resolutions` pin (Yarn's force-this-version switch) in `package.json` overrides the body-parser request to 1.20.3. So a lockfile refresh can move proxy-addr, whose range `~2.0.7` already allows 2.0.8, and nothing else. The other two need a pin. This matches the ticket's own proposed fix (grill D1), and keeps express at 4.18.2.

`middleware.js` also reaches into express's internal router (`app._router.stack`) to swap in our CORS settings. That internal exists only in express 4, so any future express upgrade has to stay on 4.x.

```mermaid
flowchart LR
    A["Browser: cart, login, checkout calls"] --> B["API container: node middleware.js"]
    B --> C["@vue-storefront/middleware 4.2.0 createServer"]
    C --> D["express 4.18.2 (unchanged)"]
    D --> E["path-to-regexp 0.1.7 to 0.1.13 (new pin): route match on every request"]
    D --> F["body-parser 1.20.3 to 1.20.9 (pin moved): JSON body on every POST"]
    D --> G["proxy-addr 2.0.7 to 2.0.8 (refresh): only with trust proxy, which is unset"]
    B --> H["app._router.stack CORS patch (express 4 internal)"]
```

#### Key Existing Code Snippets

```json
// brompton-vsf/package.json:94-114 @ 0a1b0d17 (resolutions; line 111 holds body-parser, line 110 is BS-4037's elliptic pin)
"resolutions": {
    ...
    "braces": "3.0.3",
    "elliptic": "6.5.7",
    "body-parser": "1.20.3",
    "axios": "0.28.0",
    "micromatch": "4.0.8"
  },
```

```text
# brompton-vsf/yarn.lock @ 0a1b0d17
4720   body-parser@1.20.1, body-parser@1.20.3:     version "1.20.3"
6968   express@^4.17.1, express@^4.18.1:            version "4.18.2"
6975       body-parser "1.20.1"          (exact; only lock requester of body-parser)
6992       path-to-regexp "0.1.7"        (exact)
6993       proxy-addr "~2.0.7"           (range already allows 2.0.8)
11209  path-to-regexp@0.1.7:                        version "0.1.7"   (single copy)
12243  proxy-addr@~2.0.7:                           version "2.0.7"
```

```javascript
// brompton-vsf/middleware.js:9-20 @ 0a1b0d17 (express 4 internal used for CORS)
(async () => {
  const app = await createServer({ integrations });
  const origin = process.env.MIDDLEWARE_ALLOWED_ORIGINS.split(',');

  const corsMiddleware = app._router.stack.find(
    (middleware) => middleware.name === CORS_MIDDLEWARE_NAME
  );

  corsMiddleware.handle = cors({
    origin,
    credentials: true,
  });
```

The root Jest suite (`jest.config.js:21-25`, run by `.github/workflows/jest.yml`) covers components, pages and `tests/unit`, and never loads express. The tests that do are the supertest suites in `integrations/test/*`, which call `createServer` and send real requests; `.github/workflows/middleware-tests.yml:26-38` runs them with `yarn coverage` inside `integrations/`. That is why gate 4 below exists.

---

## 2. How to Defend This in Refinement

### 2.1 Your 30-Second Pitch to the Team
- **Point 1 (What already exists)**: The three libraries sit under express 4.18.2 in our API middleware, which handles every cart, login and checkout call. Express pins two of them by exact version, so only proxy-addr can move with a plain refresh.
- **Point 2 (What we are changing surgically)**: Two lines in `package.json` `resolutions` (body-parser 1.20.3 to 1.20.9, plus a new path-to-regexp 0.1.13 pin) and a lockfile refresh that also takes proxy-addr to 2.0.8. Express and its other helpers stay where they are.
- **Point 3 (What is blocked or needs PO confirmation)**: Nothing for Product. BS-4037 has to merge first because it edits the line next to ours and the same lockfile.

### 2.2 Why This Design Is the Simplest Surgical Path (Ponytail Ladder)
- **What we reuse**: The existing `resolutions` block already controls body-parser, and Yarn's own range resolution moves proxy-addr. The new path-to-regexp pin is the override the ticket itself proposed.
- **Alternative we rejected & why**: Refreshing express to 4.22.3. That release asks for the fixed versions by itself and would also close the express and qs findings, but it moves about eleven packages in live server code, including encodeurl 1.0.2 to 2.0.0 (a major release) and send and cookie across 0.x versions that may break callers. The ticket's criteria do not need it, so it becomes a follow-up ticket with its own gates (grill D1, D3).
- **System invariants protected**: Express stays on 4.x, so the CORS patch at `middleware.js:13` keeps working. No app code, Nuxt config, Dockerfile or CI workflow changes. The lockfile keeps `registry.yarnpkg.com` as its only host for these packages.

### 2.3 Likely Questions in Refinement & Your Ready Answers
1. **Q: *"Why not just upgrade express? Pins are a maintenance burden."***
   - **Your Answer**: *"Express 4.22.3 would drag eleven packages through our production API, one of them a major release. The ticket asks for three patch-level moves, so we pin those and raise the express refresh as its own ticket, where we can test it on purpose."*
2. **Q: *"Is express 4.18.2 safe with a newer path-to-regexp and body-parser it never asked for?"***
   - **Your Answer**: *"Both stay inside the same version lines express already uses (0.1.x and 1.20.x), so the calls express makes don't change shape. Nobody upstream tested that exact pairing, which is why gate 4 runs the integrations suite and gate 5 starts the real middleware and calls it."*
3. **Q: *"Our unit tests never touch express. How does AC2 prove anything?"***
   - **Your Answer**: *"Right, root Jest doesn't load it. We run root Jest against a baseline, and we also run the integrations supertest suite, which drives the real express server. Then we call `/healthz`, a JSON POST, both route forms and a CORS check on a running middleware."*
4. **Q: *"Will the scan be clean afterwards?"***
   - **Your Answer**: *"All five findings in the three units close, and so does a P3 body-parser one. Two express findings and four qs findings on express's own qs copy stay open. They aren't in this ticket, and the express refresh follow-up closes them."*

---

## 3. Requirements Feasibility & Blast-Radius Matrix

> **Epistemic Separation Rule**:
> - **Requested Behavior (Literal AC)**: Exact Story Description wording (Jira `customfield_11161`, issue created 2026-11-17 07:50 UTC, last updated 2026-11-23 10:37 UTC).
> - **Current Codebase Reality**: Verified behavior at `brompton-vsf` `origin/dev` `0a1b0d17`.
> - **Working Fallback / Colleague Recommendation**: Engineering approach settled in the developer grill.
> - No prototype is linked, so the Design column is left out.

| # | Requested Behavior (Literal AC) | Current Codebase Reality | Technical Feasibility | Blast Radius & Shared Callers | Working Fallback / Recommendation | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **AC1** | "`sec-baseline scan --target brompton-vsf` lists every finding of dep:proxy-addr, dep:path-to-regexp, dep:body-parser as fixed." | `yarn.lock:12243` proxy-addr 2.0.7 (`~2.0.7`); `:11209` path-to-regexp 0.1.7, asked exactly by express 4.18.2 (`:6992`); `:4720` body-parser 1.20.3, held by `package.json:111`. Units: dep:proxy-addr P0 (`SB-099eea0c3605`), dep:path-to-regexp P1 (`SB-542926b017af`, `SB-f81c0078159a`, `SB-a2045cb0bbc8`), dep:body-parser P1 (`SB-67e5f1a83b98`). | Feasible. Refresh proxy-addr to 2.0.8; add `resolutions` `"path-to-regexp": "0.1.13"`; move `package.json:111` to `"body-parser": "1.20.9"`. All five findings close, plus `SB-5f5061998f17` (P3). | `package.json` `resolutions` and `yarn.lock` only. body-parser 1.20.9 brings its own newer qs, raw-body, http-errors, statuses and side-channel entries. express and its other helpers do not move. | Option B, delete the three old lock entries before `yarn install` (grill D1, D2). express and qs findings stay as residual risk with a follow-up ticket (grill D3). Decided by developer in grill, 2026-12-01. | `GREEN` |
| **AC2** | "The brompton-vsf build and unit tests pass." | Build `nuxt build --modern=client` on Node 22 (`package.json:5-7`, commit `36a39ac5`). Root Jest (`jest.config.js:21-25`) does not load express; `integrations/test/*` supertest suites do (`middleware-tests.yml:26-38`). Nothing has been run on this change yet. | Feasible, unproven. Risk: express 4.18.2 has not been tested upstream with path-to-regexp 0.1.13 and body-parser 1.20.9. | Live API middleware: every route match and every JSON POST. CORS patch at `middleware.js:13` depends on express 4 internals. | Seven gates in an isolated worktree before the PR: lock diff, build, root Jest baseline, integrations `yarn coverage` baseline, live `node middleware.js` smoke, UK and DE storefront smoke, re-scan (grill D4). Decided by developer in grill, 2026-12-01. | `GREEN` |

---

## 4. 3-Bucket Scenario Triage Summary

### Bucket A: Straightforward & Settled
- **What the ticket covers matches the scan**: The Jira comment of 2026-11-17 07:51 UTC lists ten IDs, which are the CVE and GHSA pairs of the five findings in the three units (`brompton-vsf/.sec-baseline/runs/20261108T162432Z/report.json`).
- **Where express comes from**: `@vue-storefront/middleware` 4.2.0 (`yarn.lock:3663`, runtime dependency at `package.json:70`), `@vue-storefront/core` through `@vue-storefront/cache` (`:3648`, `package.json:68`), and `@lhci/cli` (`:2340`, dev dependency at `package.json:120`). All resolve to the one express 4.18.2 entry at `yarn.lock:6968`.
- **Only express asks for body-parser**: `yarn.lock:6975` is the only requester at `0a1b0d17`, so the pin at `package.json:111` controls every copy.
- **Express must stay on 4.x**: `middleware.js:13` reads `app._router.stack`, which only express 4 has.
- **Which tests reach express**: root Jest does not (`jest.config.js:21-25`); the `integrations/test/*` supertest suites do (`.github/workflows/middleware-tests.yml:26-38`). Gates 4 and 5 cover the gap.
- **Unused plugin left alone**: `plugins/body-parser.js:1-5` requires body-parser and express, but `nuxt.config.js:61-63` registers only `server-middleware/bot-blocker.js` and nothing else references it. Surgical-change rule, so it is a follow-up cleanup (`grill-log.md` D8).
- **Registry host unchanged**: the three packages and body-parser's new helpers resolve from `registry.yarnpkg.com`, the host the lockfile already uses, so the DevOps `registry-host` rule means DevOps is told, not asked.
- **Grill Decision D1 (approach)**: Keep express 4.18.2, refresh proxy-addr to 2.0.8, pin path-to-regexp 0.1.13. This is the ticket's proposed fix, so no scope deviation. Decided by developer in grill, 2026-12-01 (`grill-log.md` D1).
- **Grill Decision D2 (body-parser pin)**: Move `package.json:111` to 1.20.9. Removing the pin would hand body-parser back to express's vulnerable 1.20.1. Decided by developer in grill, 2026-12-01 (`grill-log.md` D2).
- **Grill Decision D3 (residual findings)**: express `SB-c9f12ad3666d` (P2) and `SB-24e774e2fd18` (P3), and the four qs P2 findings on express's 6.11.0 copy, stay open as known residual risk. A follow-up ticket covers the express 4.22.3 refresh. Decided by developer in grill, 2026-12-01 (`grill-log.md` D3).
- **Grill Decision D4 (sandbox and gates)**: A separate `git worktree` from `origin/dev`, no commits, and seven gates before the PR, with the live middleware smoke run against UAT config and never a mutating call to production. UAT deploy follows the PR. Decided by developer in grill, 2026-12-01 (`grill-log.md` D4).
- **Grill Decision D5 (merge order)**: BS-4037 merges first, and the worktree is cut from the updated `origin/dev`. The developer starts implementation only once BS-4037 is on `dev`. Decided by developer in grill, 2026-12-01 (`grill-log.md` D5).
- **Grill Decision D6 (contracts)**: BS-4038 is now a consumer of BS-4037 C1, and gate 1 checks elliptic 6.6.1, pbkdf2 3.1.7, cipher-base 1.0.7 and sha.js 2.4.12 are unchanged. `/technical-analysis` writes BS-4038's own C1 with BS-4055 as consumer. Decided by developer in grill, 2026-12-01 (`grill-log.md` D6).
- **Sibling contract BS-4040#C1 (synced 2026-12-02)**: BS-4040 now lists this story as a consumer of its C1, which keeps `resolutions.sharp` at 0.35.6 or later, node-forge at 1.4.4 or later, and the two `@img/*` linux-x64 lock entries. The two stories have no forced order. If BS-4040 reaches `dev` first, the path-to-regexp pin goes after the sharp pin instead of micromatch, and gate 1 also checks those versions and entries. Neither change touches AC1, and the estimate stays at 2.5 SP. The Jira update of 2026-12-02 07:46 UTC only set the assignee and changes no requirement.
- **Sibling contract BS-4042#C1 (synced 2026-12-08)**: BS-4042 now lists this story as a consumer of its C1, which keeps brace-expansion at 1.1.21 or later in 1.x and 2.1.7 or later in 2.x, minimatch at 3.1.4, 5.1.8 and 9.0.7 or later in their lines, and the `postcss-url/minimatch` and `editorconfig/minimatch` pins in `package.json` `resolutions`. BS-4042 already names this story's C1 as one it consumes, so the two have no forced order: whichever merges second reruns `yarn install` and checks both sets of versions. This story's own scope and gates are unchanged, and no tech spec row was edited.
- **Sibling contracts BS-4043#C1 and BS-4044#C1 (synced 2026-12-10)**: BS-4043 now lists this story as a consumer of its C1, which keeps svgo at 2.8.4 or later in 2.x and 3.3.5 or later in 3.x, launch-editor and launch-editor-middleware at 2.14.2 or later, and shell-quote at 1.11.0 or later. BS-4044 does the same for its C1, which keeps compression at 1.8.2 or later, tmp at 0.2.7 or later with one lock entry, and `"tmp": "0.2.7"` in `resolutions`. Both already name this story's C1 as one they consume, and this story's C1 Consumers cell already lists them, so none of the three has a forced order: whichever merges second reruns `yarn install` and checks both sets of versions. This story's scope and gates are unchanged, and no tech spec row was edited beyond the Consumers cell.
- **Jira update of 2026-12-08 (synced 2026-12-10)**: Kamil Stepien moved the story from Dev Refinement to 30. Ready for Dev, put it in Website dev sprint 45, set the developer to Johash Perera, and set Story Points and Dev Total SPs to 1. No hashed field (summary, story notes, acceptance criteria) changed, and the Technical Analysis field in Jira still holds the text written on 2026-12-01, so no requirement moved. The developer aligned the local estimate to 1 SP on 2026-12-10 (tier S, base scope 1.0, SSR factor 0), replacing the 2.5 SP of grill D7. The gates are unchanged.
- **Grill Decision D7 (Severity, Priority, estimate)**: Severity HIGH, with two unverified inferences named (proxy-addr's P0 path probably unreachable without `trust proxy`; our routes avoid the two-parameters-in-one-segment shape the backtracking advisories need). Priority "Must" as Jira records it. 2.5 SP stayed then, and was aligned to 1 SP on 2026-12-10 (see the Jira update note above). Decided by developer in grill, 2026-12-01 (`grill-log.md` D7).

### Bucket B: Technical Feasibility Mismatches (Escalated in `po-questions.md`)
- None

### Bucket C: True Business / Customer Contradictions (Escalated in `po-questions.md`)
- None

---

## 5. DevOps Handoff

| Repo | Path | Level | Rule | What DevOps needs to know |
| :--- | :--- | :--- | :--- | :--- |
| `brompton-vsf` | `yarn.lock` | shared | `yarn.lock` | Patch-level bumps of proxy-addr, path-to-regexp and body-parser, plus body-parser's own newer helpers, all from `registry.yarnpkg.com`. These packages run in the API container (`api.Dockerfile`). |

The ownership map is still provisional, and `yarn.lock` is a shared path under the `registry-host` content rule. Every package stays on the registry host the lockfile already uses, so DevOps is told when the PR opens and nothing waits on their approval. Because this lockfile feeds the API container, the note to DevOps should say the middleware image changes too. The developer records `askedOn` in the manifest. `package.json` matched no rule.

## 6. Follow-ups (not in this ticket)

- Refresh express to 4.22.3 inside its existing ranges, closing the express and qs findings left open here (grill D3). Needs its own gates, because encodeurl, send and cookie cross breaking version lines.
- Delete the unused `plugins/body-parser.js`, which relies on body-parser and express only through hoisting (grill D8).
- `.wiki/architecture/brompton-vsf.md:42` still says Node `>=16`; `package.json:5-7` says `>=22`. Fix in the next `/wiki-lint`.
