<!--
Dashboard parser contract: do not rename or renumber these headings or reorder these fences:
- `## 1.` (everything above it is the preamble), `## 2.`, `## 3.`, `## 4.`, and an optional `## 5.` for trailing sections
- `### 2.1`, `### 2.2`, `### 2.3` inside section 2
- `N. **Q:` question lines and the `- **Your Answer**:` prefix inside `### 2.3`
- The section 3 matrix: a header row, a separator row, then rows of at least 7 `|` cells with `GREEN` or `RED` in the Status cell. A third header starting `Design` (the prototype column) makes rows 8 cells; Status stays last
- `### Bucket A`, `### Bucket B`, `### Bucket C`, in this order, inside section 4, each holding `- ` bullets (a lone `- None` bullet counts as zero)
- An optional `## 5. DevOps Handoff` (table + one paragraph) when a planned file is DevOps-owned or shared; it renders with the trailing sections and its prose is humanized
-->
# `BS-4037`: [Security] - [brompton-vsf] Upgrade pbkdf2, cipher-base, elliptic, sha.js under crypto-browserify (P0) (Colleague Refinement Brief)

> **🎯 Model Fit**: `Tier Standard` | **Operating Mode**: `Scout (Read-Only Product Code & Jira; developer grill before the brief)`
> **Status**: `READY_FOR_TECH_SPEC` (`2` GREEN / `0` RED Requirements)
> **Jira**: [`BS-4037`](https://brompton.atlassian.net/browse/BS-4037) (Task, label `Sec`, Priority `Must`, status `00. Parking Lot`) | **Parent Epic**: none
> **Verified Codebase**: `brompton-vsf` `origin/dev` @ `0a1b0d17` (`2026-12-01`); local `HEAD` `ac7eeea9` on `feature/BS-3901-test-ride-desktop-layout`. `package.json` and `yarn.lock` are byte-identical between `d2a7a8fb` (the wiki's verified commit) and `0a1b0d17`.
> **Design Source**: `None linked` (security task, no epic, no prototype)
> **Severity / Priority**: Severity `HIGH` (raised from `MEDIUM` on 2026-12-01: gate 4 found the code in the client bundle, as grill D5 provided) / Priority `Must` as Jira records it (grill D5)
> **Grill**: D1 to D9 settled in [`grill-log.md`](grill-log.md); nothing routed to Product.

---

## 1. Plain-English Colleague Walkthrough

### 1.1 What the Ticket Asks For (Customer & Business Goal)

The company security scan (`sec-baseline`, run `20261108T162432Z`) found old versions of four small cryptography libraries in `brompton-vsf`, the Nuxt 2 storefront that serves the Brompton website on Alokai (the Vue Storefront platform that hosts our Nuxt app). The scanner ranks all four as P0 because the public advisories behind them are serious in general: one elliptic flaw can leak a private key when it signs malformed input, and the pbkdf2, cipher-base and sha.js flaws let crafted input produce wrong or predictable hashes. The ticket asks for one lockfile change that moves all four to fixed versions, then one build and one unit-test run, so the next scan lists those findings as fixed. Customers see nothing change. The goal is a clean scan and less vulnerable code in the dependency tree.

### 1.2 How the Website Works Today (Codebase Reality)

None of the four libraries is a direct dependency, and no app code imports them. They come in through webpack 4, the bundler Nuxt 2 uses. webpack 4 ships `node-libs-browser`, a set of browser stand-ins for Node's built-in modules, and its stand-in for Node `crypto` is `crypto-browserify`. That package pulls in `pbkdf2`, `cipher-base`, `sha.js`, `create-hash` and `browserify-sign`, and `browserify-sign` pulls in `elliptic`. Each has exactly one copy in `yarn.lock` today.

Three of the four can move with a plain lockfile refresh, because the version ranges their parents ask for already allow the fixed releases (`pbkdf2@^3.0.3`, `cipher-base@^1.0.0`, `sha.js@^2.4.0`). `elliptic` cannot: a Yarn `resolutions` entry in `package.json` pins it to exactly 6.5.7, so any refresh puts 6.5.7 back until that pin changes.

webpack only bundles `crypto-browserify` into browser JavaScript when client code requires Node `crypto`. A read-only sweep at `0a1b0d17` found nothing that does: `nuxt.config.js` sets no crypto alias or `node` option, no package in `dependencies` requires `crypto`, and the only `crypto` imports in our own code sit in server middleware. So today these libraries most likely run only inside the build. That is unproven until a real build is searched, which is gate 4 below.

> [!contradicted] Gate 4 disproved the build-time-only reading. On the untouched `origin/dev` `0a1b0d17` build, the client chunks `.nuxt/dist/client/911ef95.js` (legacy, 1,839,623 bytes) and `be20fc9.modern.js` hold the whole crypto-browserify stack, including `pbkdf2Sync` and elliptic 6.5.7's inlined `package.json`. So a client module still requires Node `crypto`, even though the static sweep did not find which one. After the change, the same chunks hold elliptic 6.6.1. Severity is raised to HIGH as grill D5 provided. `/implement-ticket`, 2026-12-01 (2026-12-01)

```mermaid
flowchart LR
    A["nuxt ^2.17.3 and @vue-storefront/nuxt ~2.8.0"] --> B["webpack 4.47.0"]
    B --> C["node-libs-browser 2.2.1"]
    C --> D["crypto-browserify 3.12.0"]
    D --> E["pbkdf2 3.1.2 to 3.1.7"]
    D --> F["create-hash / create-hmac"]
    F --> G["cipher-base 1.0.4 to 1.0.7"]
    F --> H["sha.js 2.4.11 to 2.4.12"]
    D --> I["browserify-sign 4.2.2"]
    I --> J["elliptic 6.5.7 to 6.6.1 (held by resolutions pin)"]
    D -. "only if client code requires crypto (none found)" .-> K["Browser bundle"]
```

#### Key Existing Code Snippets

```json
// brompton-vsf/package.json:94-114 @ 0a1b0d17 (resolutions block; the pin at line 110 holds elliptic)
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
# brompton-vsf/yarn.lock @ 0a1b0d17 (headers show the ranges that already allow the fixed versions)
5214  cipher-base@^1.0.0, cipher-base@^1.0.1, cipher-base@^1.0.3:   version "1.0.4"
6534  elliptic@6.5.7, elliptic@^6.5.3, elliptic@^6.5.4:              version "6.5.7"
11224 pbkdf2@^3.0.3:                                                  version "3.1.2"
13098 sha.js@^2.4.0, sha.js@^2.4.8:                                   version "2.4.11"
5805  crypto-browserify@^3.11.0:                                      version "3.12.0"
```

```javascript
// brompton-vsf/nuxt.config.js:305-308 @ 0a1b0d17 (no crypto alias or node option, so webpack 4 defaults apply)
  build: {
    extend(config) {
      config.resolve.alias['~'] = __dirname;
    },
```

The build script is `nuxt build --modern=client` (`package.json:14`), which writes a legacy and a modern client bundle, so gate 4 searches both.

---

## 2. How to Defend This in Refinement

### 2.1 Your 30-Second Pitch to the Team
- **Point 1 (What already exists)**: The four libraries come only through webpack 4's browser stand-in for Node `crypto`. Our client code never asks for that stand-in, so they almost certainly run only at build time.
- **Point 2 (What we are changing surgically)**: We change one line in `package.json`, moving the elliptic pin from 6.5.7 to 6.6.1, and refresh the lockfile so pbkdf2, cipher-base and sha.js resolve to the newest versions their ranges allow. No app code changes.
- **Point 3 (What is blocked or needs PO confirmation)**: Nothing is blocked. One low elliptic advisory (CVE-2025-14505) has no fix anywhere yet, so it stays in the scan as known residual risk.

### 2.2 Why This Design Is the Simplest Surgical Path (Ponytail Ladder)
- **What we reuse**: The existing `resolutions` block already controls elliptic, and Yarn's normal range resolution covers the other three, so the change needs no new override.
- **Alternative we rejected & why**: Pinning the exact versions the ticket names (pbkdf2 3.1.3, cipher-base 1.0.5). pbkdf2 3.1.3 pins `create-hash ~1.1.3` and `ripemd160 =2.0.1`, so the lockfile would gain second, older copies of create-hash, ripemd160 and hash-base. From 3.1.4 on, pbkdf2 reuses the copies already there. Upgrading Nuxt or webpack to drop `node-libs-browser` altogether was also rejected as far too big for a security patch.
- **System invariants protected**: No app code, Nuxt config or CI workflow changes. The lockfile keeps its single registry host for these packages (`registry.yarnpkg.com`). The work happens in an isolated worktree and must pass six gates before a PR exists (grill D7).

### 2.3 Likely Questions in Refinement & Your Ready Answers
1. **Q: *"Why not just delete the elliptic lock entry and let Yarn refresh it?"***
   - **Your Answer**: *"Because `package.json:110` pins elliptic to exactly 6.5.7, a refresh writes 6.5.7 straight back. The pin itself has to move to 6.6.1, and it has to move again when elliptic ships its next fix."*
2. **Q: *"The PR shows pbkdf2 3.1.7 but the ticket says 3.1.3. Why?"***
   - **Your Answer**: *"3.1.3 drags in older duplicate copies of create-hash and ripemd160; 3.1.7 reuses the copies we have. Both fix the CVEs, and I decided this in refinement (grill D2). It is listed as a deviation so nobody is surprised."*
3. **Q: *"Could this break the live site?"***
   - **Your Answer**: *"Not likely, because the code looks build-time only. We still prove it: a fresh worktree, a lock diff limited to the crypto subtree, the build on Node 22, the full Jest run against a baseline, a search of the built client bundle, a local smoke of six pages on UK and DE, and a re-scan. A UAT deploy follows the PR."*
4. **Q: *"Will the scan be completely clean afterwards?"***
   - **Your Answer**: *"For this unit, yes, apart from one thing. CVE-2025-14505 is a low elliptic advisory with no fixed release anywhere, so it stays listed as a P3 finding. We record it as residual risk and move the pin when a fix exists."*

---

## 3. Requirements Feasibility & Blast-Radius Matrix

> **Epistemic Separation Rule**:
> - **Requested Behavior (Literal AC)**: Exact Story Description wording, saved 2026-11-17 07:49 UTC.
> - **Current Codebase Reality**: Verified behavior at `brompton-vsf` `origin/dev` `0a1b0d17`.
> - **Working Fallback / Colleague Recommendation**: Engineering approach settled in the developer grill.
> - No prototype is linked, so the Design column is left out.

| # | Requested Behavior (Literal AC) | Current Codebase Reality | Technical Feasibility | Blast Radius & Shared Callers | Working Fallback / Recommendation | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **AC1** | "`sec-baseline scan --target brompton-vsf` lists every finding of dep:pbkdf2, dep:cipher-base, dep:elliptic, dep:sha.js as fixed." | `yarn.lock:11224` pbkdf2 3.1.2, `:5214` cipher-base 1.0.4, `:13098` sha.js 2.4.11, `:6534` elliptic 6.5.7 held by `package.json:110`. The `dep:elliptic` unit holds only GHSA-vjh7-7g9h-fjfh (`SB-9a0d417fb16a`). | Feasible. The ranges allow pbkdf2 3.1.7, cipher-base 1.0.7, sha.js 2.4.12; the pin moves to 6.6.1. CVE-2025-14505 (`SB-3883f9461941`, P3) has no fixed release and stays listed. | Lockfile only: also moves ripemd160 2.0.2 to 2.0.3 and hash-base 3.1.0 to 3.1.2, and adds `to-buffer`, `typed-array-buffer` 1.0.3 and `isarray`. No app file. | Latest in range and the pin to 6.6.1 (grill D1, D2), refreshed by deleting the seven old entries before `yarn install` (grill D8). CVE-2025-14505 recorded as residual risk (grill D3). Deviations V1, V2. Proven by gate 6. Decided by developer in grill, 2026-11-25 and 2026-12-01. | `GREEN` |
| **AC2** | "The brompton-vsf build and unit tests pass." | Build is `nuxt build --modern=client` (`package.json:14`), tests are `jest` (`:22`); Node 22 since `36a39ac5`. Nothing has been built or run on this change yet. | Feasible, unproven. Risk: the new `to-buffer` chain under Node 22, and stricter input checks in the hardened releases. | Every page's bundle is rebuilt, but the code looks build-time only (no client `crypto` import found). | Six gates in an isolated worktree before the PR: lock diff, build, Jest against a baseline, bundle search, runtime smoke on UK and DE, re-scan (grill D7). Decided by developer in grill, 2026-12-01. | `GREEN` |

---

## 4. 3-Bucket Scenario Triage Summary

### Bucket A: Straightforward & Settled
- **Only elliptic needs an override**: The Story Description's proposed fix says to "pin the rest with a package-manager override", but at `0a1b0d17` the lock ranges for pbkdf2 (`yarn.lock:11224`), cipher-base (`:5214`) and sha.js (`:13098`) already allow the fixed versions. Only elliptic is held, by `package.json:110`.
- **Where the packages come from**: All four arrive through `nuxt` and `@vue-storefront/nuxt`, then webpack 4.47.0 (`yarn.lock:14910`), `node-libs-browser` 2.2.1 (`:10647`) and `crypto-browserify` 3.12.0 (`:5805`). The scan index `.scratch/work/_security/brompton-vsf.json` marks every unit `runsIn: build`.
- **Registry host unchanged**: Every crypto package resolves from `registry.yarnpkg.com`, the host the lockfile already uses for 1,957 entries, so the DevOps `registry-host` content rule makes this a tell, not a handoff.
- **No sibling overlap**: SEC-1 to SEC-4, SEC-CVE-2026-111497, BS-4055 and BS-4081 touch other packages or repositories. The only shared surface is the `yarn.lock` file itself, which can conflict at merge time.
- **Grill Decision D1 (elliptic pin)**: Change `"elliptic": "6.5.7"` to `"6.6.1"` in `resolutions`, and note in the PR that the pin must move with the next elliptic fix. Decided by developer in grill, 2026-11-25 (`grill-log.md` D1).
- **Grill Decision D2 (versions)**: The newest versions the ranges allow (pbkdf2 3.1.7, cipher-base 1.0.7, sha.js 2.4.12), not the ticket's 3.1.3 and 1.0.5, to avoid duplicate older copies. Recorded as deviation V1. Decided by developer in grill, 2026-12-01 (`grill-log.md` D2).
- **Grill Decision D3 (elliptic residual)**: CVE-2025-14505 has no fixed version, so it is recorded as residual risk and AC1 is read as the `dep:elliptic` P0 unit. Jira is not edited. Recorded as deviation V2. Decided by developer in grill, 2026-12-01 (`grill-log.md` D3).
- **Grill Decision D4 (bundle search)**: Search the built client bundle before and after the change, as gate 4. The static evidence says the code is not bundled. Decided by developer in grill, 2026-12-01 (`grill-log.md` D4).
- **Grill Decision D5 (Severity and Priority)**: Severity MEDIUM, raised to HIGH if gate 4 finds the code bundled. Priority stays Jira's "Must". Decided by developer in grill, 2026-12-01 (`grill-log.md` D5).
- **Grill Decision D6 (estimate)**: 2 SP stays, because the six gates take most of the time. Decided by developer in grill, 2026-12-01 (`grill-log.md` D6).
- **Grill Decision D8 (refresh method)**: Delete the lock entries for elliptic, pbkdf2, cipher-base, sha.js, ripemd160, hash-base and typed-array-buffer, then run `yarn install`, so each package keeps one entry at its newest in-range version. Yarn 1 would otherwise keep the old entries and add second copies of ripemd160, hash-base and typed-array-buffer. typed-array-buffer also moves from 1.0.2 to 1.0.3 for es-abstract. Decided by developer in grill, 2026-12-01 (`grill-log.md` D8).
- **Grill Decision D9 (lockfile contract)**: The agent spec writes contract C1, which tells BS-4055 (its planned jsPDF dependency edits the same lockfile) to keep these fixed versions when it merges. Decided by developer in grill, 2026-12-01 (`grill-log.md` D9).
- **Grill Decision D7 (sandbox and gates)**: The work happens in a separate `git worktree` with its own install, and six gates must pass before the PR: lock diff limited to the crypto subtree, build on Node 22, Jest against an untouched baseline, search of `.nuxt/dist/client` for `elliptic`, `pbkdf2` and `browserify-sign`, runtime smoke of home, a product page, cart, checkout start, store finder and the test ride form on UK and DE, and a `sec-baseline` re-scan. A UAT deploy follows the PR. Decided by developer in grill, 2026-12-01 (`grill-log.md` D7).
- **Sibling contract BS-4042#C1 (2026-12-07)**: BS-4042 now lists this story as a consumer of its C1, which keeps brace-expansion and minimatch at their patched versions in the same `yarn.lock`. This story edits only the crypto subtree, so no requirement here changes. Whichever of the two merges second reruns `yarn install` and checks both sets of versions.
- **Sibling contracts BS-4043#C1 and BS-4044#C1 (2026-12-08)**: BS-4043 (svgo, launch-editor, shell-quote) and BS-4044 (compression, tmp) now list this story as a consumer of their C1 rows in the same `yarn.lock`. This story edits only the crypto subtree, so no requirement here changes. Whichever merges second reruns `yarn install` and checks both sets of versions.
- **Jira sync (2026-12-10)**: Kamil Stepien set Story Points and Dev Total SPs to 1 on 2026-12-08, against the 2 SP this workspace estimated (D6). The ticket moved to 50. PR Issued/Code Review on 2026-12-10, and Johash Perera commented that PR #1835 merged and deployed to Dev, with critical advisory findings down from 11 to 6. No acceptance criterion, description or technical analysis text changed. The 2 SP in `manifest.json` stays as the local estimate; the Jira value is the planning figure. Merge is not yet recorded in `shippedTo`: run `/stow-knowledge BS-4037` for that.
- **Jira comments 2026-12-01**: The developer's comments only announce PR #1835 against `dev`. They change no requirement, question or contract.

### Bucket B: Technical Feasibility Mismatches (Escalated in `po-questions.md`)
- None

### Bucket C: True Business / Customer Contradictions (Escalated in `po-questions.md`)
- None

---

## 5. DevOps Handoff

| Repo | Path | Level | Rule | What DevOps needs to know |
| :--- | :--- | :--- | :--- | :--- |
| `brompton-vsf` | `yarn.lock` | shared | `yarn.lock` | Version bumps in the crypto-browserify subtree plus three new small packages, all from `registry.yarnpkg.com`, the host the lockfile already uses. |

The ownership map is still provisional, and `yarn.lock` is a shared path under the `registry-host` content rule. This change keeps every package on the same registry host, so DevOps only needs to be told; nothing waits on their approval. The developer tells DevOps when the PR opens and records `askedOn` in the manifest. `package.json` matched no rule.
