# `BS-4048` — 9-Point AI-Agent Technical Spec (`agent-tech-spec.md`)

> **Audience**: AI agents (`/implement-ticket`, `/senior-review`) and developers who need exact file paths, line ranges, interfaces, and Red-Green verifier steps.
> **Not for Jira paste**: The Jira field copy lives in `jira-tech-analysis.md`.
> **Model Fit**: Tier Standard (single repository, one file, no checkout or payment code).

---

## 1. Executive Summary
- **Ticket**: `BS-4048` — [Security] - [brompton-vsf] Upgrade picomatch 2.3.1 to 2.3.2 (P1)
- **Target Repository**: `brompton-vsf`
- **Verified Against**: branch `dev` @ commit `f3c56780` (fetched 2026-12-15; `origin/dev` has not moved since the brief, and local `HEAD` `4c12813e` is an unrelated branch, so every citation was read with `git show origin/dev:<path>`). BS-4038, BS-4040, BS-4042, BS-4043 and BS-4044 are not on `dev` yet, so the lock line numbers below shift after they merge and must be re-read on the rebased base.
- **Dev Total SPs**: `1.0` · **Complexity Tier**: `S`
- **Specification Basis**: Final Agreed Requirements (the three acceptance criteria in the Story Description, with deviation V1 decided by the developer in the grill)
- **One-sentence outcome**: The build, the dev file watcher and Jest load `picomatch` 2.3.2 instead of 2.3.1, so the next scan lists finding `SB-c7eb042d879d` as fixed, and customers see no change because no page or endpoint uses the library.

**Symptom → probable cause → fix target.** The company scan (`sec-baseline` run `20261108T162432Z`) reports `picomatch` 2.3.1 in `yarn.lock` with GHSA-c2c7-rcm5-vvqj (CVE-2026-33671, a crafted pattern makes matching very slow). osv.dev also lists GHSA-3v7f-55p6-f55p (CVE-2026-33672, some character-class patterns match the wrong files) against 2.3.1. Both are fixed in 2.3.2, the last 2.x release. The version is old only because nobody refreshed the lockfile: all six requesters ask for caret 2.x ranges that already allow 2.3.2. The fix target is one deleted lock entry that `yarn install` rewrites.

### AC deviations
- `V1`: AC3 says "A smoke test of the affected pages or endpoints shows no change in behaviour." No page or endpoint uses `picomatch`, so this spec's smoke starts `yarn dev`, saves a component to confirm the `chokidar` file watcher still rebuilds, and loads the home page once, instead of a walk-through of storefront pages. Decided by the developer in the grill (`grill-log.md` D2); not confirmed by Product, recorded on Jira through `decisions-fyi.md` item 1.

---

## 2. System Invariants & Cross-System Contracts

1. **Yarn 1 resolves a deleted lock entry to the newest version inside the requested range.** The lockfile is Yarn classic v1, the repo has no `.yarnrc` and no `packageManager` field, and `resolutions` holds no `picomatch` line. Deleting the one `picomatch` entry and running `yarn install` therefore rewrites it at 2.3.2 with no pin (`.wiki/invariants/runtime-versions.md` Invariant 4).
   - Evidence: `brompton-vsf` @ `f3c56780` — `yarn.lock:11383-11386`, `package.json:94-115`
2. **Every requester already allows 2.3.2, and all five ranges share one entry.** The entry header lists `^2.0.4`, `^2.2.1`, `^2.2.2`, `^2.2.3` and `^2.3.1`. After the refresh the header must still carry those five ranges on one entry at 2.3.2. A second `picomatch` entry means Yarn kept an old copy.
   - Evidence: `brompton-vsf` @ `f3c56780` — requesters `yarn.lock:2903` (`@rollup/pluginutils` 4.2.1), `:4263` (`anymatch` 3.1.3), `:9414` (`jest-util` 27.5.1), `:9426` (`jest-util` 29.7.0), `:10324` (`micromatch` 4.0.8), `:12687` (`readdirp` 3.6.0)
3. **The `micromatch` pin stays valid.** `resolutions` pins `"micromatch": "4.0.8"` (`package.json:113`), and that version asks for `picomatch "^2.3.1"`, which 2.3.2 satisfies. The pin is untouched.
   - Evidence: `brompton-vsf` @ `f3c56780` — `package.json:113`, `yarn.lock:10318-10324`
4. **No customer request reaches `picomatch`.** No file under `components`, `composables`, `pages`, `middleware`, `plugins`, `integrations/src` or `nuxt.config.js` imports `picomatch`, `micromatch` or `anymatch`. The only server middleware is `server-middleware/bot-blocker.js`, which requires only `config/robots-config`. `@rollup/pluginutils` runs inside the `@nuxtjs/composition-api` build module, `anymatch` and `readdirp` run inside `chokidar` during `yarn dev` and the build, and `jest-util` and `micromatch` run inside Jest, `fast-glob` and `ts-loader`. Nuxt's own SSR runtime was not traced to the end, which is why Severity is LOW as a reading of the code (grill D4).
   - Evidence: `brompton-vsf` @ `f3c56780` — `git grep` over those paths (no matches), `nuxt.config.js:61-63`, `:95`, `package.json:61`
5. **Jest exercises the new version on every run.** `jest.config.js` matches test files and ignore patterns through globs (`testMatch` at `:21-25`, `modulePathIgnorePatterns` at `:30`, `transformIgnorePatterns` at `:31-33`), which `jest-util` and `micromatch` resolve with `picomatch`. A broken `picomatch` makes Jest find no tests or fail at startup, so gate 4's pass count catches it. No spec asserts glob behaviour itself.
   - Evidence: `brompton-vsf` @ `f3c56780` — `jest.config.js:14-33`, `package.json:22`
6. **Nothing in CI freezes the lockfile.** Every workflow and both Dockerfiles install with `yarn install --update-checksums`, so CI cannot prove the committed lock (as BS-4042 recorded). The local gates in Section 9 are the only proof.
   - Evidence: `.scratch/work/BS-4042/agent-tech-spec.md` invariant 5; not re-read here
7. **Node 22 and the private registry.** `engines` asks for `>=22`, and `.npmrc:1` sends the `@vsf-enterprise` scope to `registrynpm.storefrontcloud.io`, so `yarn install` needs that registry's credentials before it rewrites any lock entry. The `picomatch` tarball itself stays on `registry.yarnpkg.com` (`yarn.lock:11385`).
   - Evidence: `brompton-vsf` @ `f3c56780` — `package.json:5-7`, `.npmrc:1`, `yarn.lock:11385`
8. **Sibling contracts stay.** BS-4037, BS-4038, BS-4040, BS-4042, BS-4043 and BS-4044 each move other lock entries and `resolutions` lines. None of their C1 rows names `picomatch`, `anymatch`, `readdirp`, `chokidar`, `jest-util`, `micromatch` or `@rollup/pluginutils`, and each already lists BS-4048 as a consumer.
   - Evidence: `.scratch/work/BS-4037/agent-tech-spec.md:133`, `BS-4038/…:160`, `BS-4040/…:154`, `BS-4042/…:136`, `BS-4043/…:167`, `BS-4044/…:133`

---

## 3. Implementation Approach (Ponytail Minimalism Ladder)

| Rung | Finding |
| :--- | :--- |
| 1. History & Sibling Check | BS-4037 to BS-4044 refresh other entries in the same lockfile with the same gate pattern; none touches `picomatch` (grill D3). No ADR covers dependency refreshes. |
| 2. Wiki → Graph → Code | `.wiki/invariants/runtime-versions.md` Invariant 4 sets the refresh rule. Graphify does not see `yarn.lock` or `resolutions`, so both were read directly at `f3c56780`. |
| 3. Existing Composable / Service | Not applicable. No application code changes. |
| 4. Platform Native | Yarn 1 re-resolves a deleted lock entry inside its range. |
| 5. Installed Package | Every parent range already allows 2.3.2. No new package is added. |
| 6. Minimal Extension | None needed. No `resolutions` pin, because nothing needs forcing. |
| 7. New Logic (only if needed) | None. |

**Chosen approach**: `picomatch` is old only because the lockfile was never refreshed, so deleting its one entry lets `yarn install` pick 2.3.2 inside the ranges all six requesters already declare (grill-log S2). That closes both advisories without a `resolutions` line, which would otherwise stay as a permanent override nobody needs. The API layer's separate copy in `integrations/package-lock.json` stays for the BS-4042 V4 follow-up ticket (grill D1). Because the library runs only in the build, the dev file watcher and Jest, the gates exercise exactly those three, and the AC3 smoke checks the watcher (grill D2, V1).

The work happens in a separate worktree so the developer's other checkouts stay untouched (grill D2). No merge order is forced (grill D3):

```bash
# from the brompton-vsf clone; the agent creates the branch and commits nothing
git fetch --all --prune
git worktree add ../brompton-vsf-bs4048 -b feature/BS-4048-picomatch-upgrade origin/dev
cd ../brompton-vsf-bs4048
yarn install --ignore-scripts           # baseline install on untouched origin/dev (Node 22)
yarn build && yarn test && yarn lint    # baseline: record warnings, the Jest pass count and the lint result
```

After the baseline, the change itself:

```bash
# delete the picomatch entry (header line plus its indented block); re-read its lines on the rebased base:
#    picomatch, ranges ^2.0.4 ^2.2.1 ^2.2.2 ^2.2.3 ^2.3.1   (:11383-11386)
yarn install --ignore-scripts
git diff --stat                         # only yarn.lock
git diff yarn.lock                      # only the picomatch block: version, resolved, integrity
```

---

## 4. Exact Files to Modify & Create

### Modify
| File | Change | Preserve |
| :--- | :--- | :--- |
| `` `yarn.lock` `` | Delete the `picomatch` entry at `:11383-11386`, then let `yarn install --ignore-scripts` rewrite it as one entry at 2.3.2 whose header still lists `picomatch@^2.0.4, picomatch@^2.2.1, picomatch@^2.2.2, picomatch@^2.2.3, picomatch@^2.3.1`. Only the `version`, `resolved` and `integrity` lines change. | Every other lock entry, including the `picocolors` entry directly above (BS-4043 changes it), `micromatch@4.0.8` (`:10318`), the six requester entries, the crypto versions from `BS-4037#C1`, the express versions from `BS-4038#C1`, the `sharp` and `node-forge` versions from `BS-4040#C1`, the `brace-expansion` and `minimatch` versions from `BS-4042#C1`, the `svgo`, `launch-editor` and `shell-quote` versions from `BS-4043#C1`, the `compression` and `tmp` versions from `BS-4044#C1`, and the `registrynpm.storefrontcloud.io` entries. |

Current lock entry at `origin/dev` (`yarn.lock:11383-11386`):

```text
picomatch@^2.0.4, picomatch@^2.2.1, picomatch@^2.2.2, picomatch@^2.2.3, picomatch@^2.3.1:
  version "2.3.1"
  resolved "https://registry.yarnpkg.com/picomatch/-/picomatch-2.3.1.tgz#3ba3833733646d9d3e4995946c1365a67fb07a42"
  integrity sha512-JU3teHTNjmE2VCGFzuY8EXzCDVwEqB2a8fsIvwaStHhAWJEeVd1o1QD80CU6+ZdEXXSLbSsuLwJjkCBWqRQUVA==
```

### Leave these files unchanged
`package.json`, `nuxt.config.js`, `jest.config.js`, `.npmrc`, `.vuestorefrontcloud/docker/Dockerfile`, `.vuestorefrontcloud/docker/api.Dockerfile`, every file under `.github/workflows/`, `integrations/package.json`, `integrations/package-lock.json` and all application source.

### Key contracts (interfaces, `ssrRef` keys, env mappings)
- `picomatch` requesters — `yarn.lock:2903`, `:4263`, `:9414`, `:9426`, `:10324`, `:12687`
- `resolutions` `"micromatch": "4.0.8"` — `package.json:113` (asks `picomatch ^2.3.1` at `yarn.lock:10324`)

### Cross-story contracts

| ID | Provides | Consumers | Contract |
| :--- | :--- | :--- | :--- |
| C1 | The patched `picomatch` version in `brompton-vsf/yarn.lock` | BS-4040, BS-4042, BS-4043, BS-4044, BS-4055 | After BS-4048 merges, every later change to `brompton-vsf/yarn.lock` or `package.json` keeps `picomatch` at 2.3.2 or later in the 2.x range as one lock entry, with no `picomatch` line in `resolutions`. A branch that settles a lock conflict by taking its own side brings back the P1 finding `SB-c7eb042d879d` in the dep:picomatch fix unit. Whoever merges second reruns `yarn install` and checks that version. |

Consumes `BS-4037#C1`, `BS-4038#C1`, `BS-4040#C1`, `BS-4042#C1`, `BS-4043#C1` and `BS-4044#C1`: the versions and pins those rows name stay as the sibling contracts set them.

---

## 5. Technical Blockers & Story Dependencies
| Item | Status | Impact |
| :--- | :--- | :--- |
| BS-4038, BS-4040, BS-4042, BS-4043, BS-4044 on `dev` | Not merged, no forced order (grill D3) | None of them touches `picomatch`. Whoever merges second reruns `yarn install --ignore-scripts` and checks the other's versions through their contracts. |
| Lock conflict with BS-4043 | Likely, textual only | BS-4043 changes the `picocolors` entry directly above `:11383`. Settle it by rerunning `yarn install` on the rebased base, never by hand-merging lock text. |
| `integrations/package-lock.json` copy (2.3.1, dev only, `:2907`) | Out of scope (grill D1) | It joins the BS-4042 V4 follow-up ticket. A re-scan that still lists that copy is expected and is not a BS-4048 failure. |
| Sign-off on V1 | Accepted by the developer; not routed to Product | The Jira note in `decisions-fyi.md` records the difference and asks for no reply. |
| DevOps told about the `yarn.lock` change | Due when the PR opens | `yarn.lock` is a shared path under the provisional ownership map and the tarball stays on `registry.yarnpkg.com`, so DevOps is told, not asked (Section 7). |
| Private registry credentials | Local | `yarn install` fails before rewriting the lock without access to `registrynpm.storefrontcloud.io` (Section 2, invariant 7). |

---

## 6. Blast Radius & 11 Storefronts
- **Shared callers**: six lock entries request `picomatch`: `@rollup/pluginutils` (build module of `@nuxtjs/composition-api`), `anymatch` and `readdirp` (both under `chokidar`, the dev and build file watcher), `jest-util` 27 and 29 (Jest), and `micromatch` 4.0.8 (Jest, `fast-glob`, `ts-loader`). No application code imports any of them.
- **Locking tests**: the full Jest suite (`package.json:22`, `jest.config.js:14-33`). Jest resolves its own `testMatch` and ignore globs through `picomatch`, so every run loads the new version, but no spec asserts glob behaviour. `yarn build` loads it through `@rollup/pluginutils` and `ts-loader`, and the dev watcher check covers `chokidar`.
- **11 storefronts**: Belgium, France, Germany, Global, Italy, Japan, Netherlands, Singapore, Spain, United Kingdom, and United States (`types/storefront/index.ts`).
  - All eleven markets share one `yarn install` and one build, and `picomatch` never runs while a customer request is served, so no market behaves differently. The smoke loads one page (the home page on the default storefront) only to show the dev server still serves after a rebuild.
- **Env mapping trap**: none. No `NUXT_ENV_*` variable is read or added.

---

## 7. CMS / Env / Config Dependencies
| Dependency | Owner action | Fallback if missing |
| :--- | :--- | :--- |
| DevOps told about `yarn.lock` (shared path, `registry-host` content rule) | The developer tells DevOps when the PR opens and records `askedOn` in `manifest.json` `devops`. | Nothing waits on approval, because no package changes registry host. If DevOps objects, the PR waits for their reply. |
| `registry.yarnpkg.com` serving `picomatch` 2.3.2 | None; the public registry serves it (registry.npmjs.org read 2026-12-15, per the brief). | If `yarn install` cannot fetch it, stop and report it. |

---

## 8. Security / PII / GDPR
- **Advisory claims**: The scan lists GHSA-c2c7-rcm5-vvqj (CVE-2026-33671, rated HIGH by GitHub, P1) against `picomatch` 2.3.1 in `yarn.lock`, finding `SB-c7eb042d879d`. osv.dev (read 2026-12-15, per the brief) also lists GHSA-3v7f-55p6-f55p (CVE-2026-33672) against 2.3.1, fixes both in 2.3.2, and lists nothing against 2.3.2.
- **Exposure at `f3c56780`**: Both advisories need an attacker to control the glob pattern. Every pattern here comes from project config (Jest, the build, the watcher), and no customer input reaches `picomatch` (Section 2, invariant 4), so Severity is LOW (grill D4).
- **PII touched?** No.
- **Analytics**: Not applicable; no analytics event changes.
- **Cookies / consent**: Not applicable.
- **Secrets**: None added or moved.

---

## 9. Verifier Loop, Locking Tests & QA Smoke Plan

### Red-Green Verifier Loop (`/implement-ticket`)
A dependency refresh has no behaviour to write a failing unit test against, so the scan plays Red and Green, and the six gates from grill D2 replace the mutant check (the first gate, the separate worktree, is the setup in Section 3). Every gate runs in that worktree, and any failure stops the work before a PR exists.
1. **Baseline Green**: On untouched `origin/dev` in the worktree, run `yarn install --ignore-scripts`, `yarn build`, `yarn test` and `yarn lint`. Record build warnings, the Jest pass count and the lint result.
2. **Red**: Confirm the existing scan run `20261108T162432Z` lists `SB-c7eb042d879d` (or rerun the AC1 scan on the baseline).
3. **Green**: Make the Section 4 change, then run gates 2 to 6 below in order, then the dev watcher check.
4. **Regression**: Gates 3 to 5 compare with the baseline.

**The gates (grill D2):**
1. **Worktree**: the work runs in the separate worktree on `feature/BS-4048-picomatch-upgrade` cut from `origin/dev`, with its own install; the agent commits nothing.
2. **Lock diff**: `git diff --stat` shows only `yarn.lock`. The diff changes only the `version`, `resolved` and `integrity` lines of the `picomatch` entry, its header still lists the five ranges, and there is exactly one `picomatch` entry at 2.3.2. Any other changed line stops the work.
3. **Build**: `yarn build` passes on Node 22 with no warning the baseline did not have.
4. **Jest**: `yarn test` passes with the same pass count as the baseline.
5. **Lint**: `yarn lint` runs clean.
6. **Scan**: `sec-baseline scan --only npm-audit,osv,trivy,yarn-audit --target brompton-vsf` on the worktree lists `SB-c7eb042d879d` as fixed. A remaining finding for the `integrations/package-lock.json` copy is not a failure (Section 5).

**Dev watcher check (AC3, V1)**: start `yarn dev` in the worktree, wait for the first compile, save a whitespace-only edit to one `.vue` file under `components/`, confirm the terminal shows a rebuild, revert the edit, and load `http://localhost:3000/` once. The page renders as it did on the baseline.

After any sibling lockfile story merges, rebase, rerun `yarn install --ignore-scripts` and check the contract versions in Section 4.

### Unit test cases to add or update

No unit test is added. A lockfile change cannot make a spec fail, and no spec asserts glob behaviour, so the checks below take the place of the test table.

| Spec file | Scenario and exact input | Oracle | Target mutant killed |
| :--- | :--- | :--- | :--- |
| `` `sec-baseline scan --only npm-audit,osv,trivy,yarn-audit --target brompton-vsf` `` | Scan of the worktree after the change | `SB-c7eb042d879d` is listed as fixed (AC1) | Leaving the old lock entry in place keeps `picomatch` 2.3.1 and both advisories |
| `` `yarn.lock` `` diff review | `git diff yarn.lock` after `yarn install --ignore-scripts` | One `picomatch` entry at 2.3.2 carries all five ranges, and nothing else moves (AC1, grill D2) | A second, stale `picomatch` entry, or an unrelated package pulled along by the install |
| `` `yarn build`, `yarn test` and `yarn lint` `` | Run on Node 22 after the change | Build passes with no new warnings; Jest pass count equals the baseline; lint is clean (AC2) | A 2.3.2 incompatibility in `@rollup/pluginutils`, `ts-loader` or Jest's glob matching fails the build or drops tests |
| `` `yarn dev` `` watcher check | Whitespace edit saved in a component, then `GET /` | The dev server rebuilds and the home page renders (AC3, V1) | A 2.3.2 incompatibility in `anymatch` or `readdirp` stops `chokidar` from seeing the change |

### QA smoke (human)
- [ ] AC1 (`source: ac`): "`sec-baseline scan --only npm-audit,osv,trivy,yarn-audit --target brompton-vsf` lists SB-c7eb042d879d as fixed." Run the scan on the merged branch; the finding is fixed. A finding for the API layer's own lockfile may remain and belongs to the BS-4042 follow-up ticket.
- [ ] AC2 (`source: ac`): "The brompton-vsf build and unit tests pass." The PR's Jest and ESLint workflows pass, and the UAT deploy builds.
- [ ] AC3 (`source: ac`): "A smoke test of the affected pages or endpoints shows no change in behaviour." Read as the dev watcher check (V1): `yarn dev` rebuilds after a saved component change and the home page loads.
- [ ] Untouched regression (`source: spec`): on UAT, the UK home page and one product page render as before the deploy.

### Postman (if API/payload changes)
- Not applicable. No endpoint or payload changes.

---

## How to Defend This in Refinement
- **Why this approach**: `picomatch` is old only because the lockfile was never refreshed, and every package that asks for it already accepts 2.3.2. Deleting one lock entry and reinstalling picks up the fix with no new override and no application code.
- **Alternatives rejected**: A `resolutions` pin would add a permanent override when nothing needs forcing (S2). Fixing `integrations/package-lock.json` here would pull a second package manager into a one-file PR while the BS-4042 follow-up fixes that file anyway (D1). A 4.x upgrade would change the major version under six packages. Walking storefront pages for AC3 would test code that never loads the library (D2, V1).
- **Invariants protected**:
  - `picomatch` keeps one lock entry carrying all five ranges (§2.1, §2.2).
  - The `micromatch` 4.0.8 pin stays valid and untouched (§2.3).
  - The lock diff stays inside the `picomatch` block (gate 2).
  - The tarball stays on `registry.yarnpkg.com` (§2.7).
  - The sibling contracts and the pins they own stay intact (§2.8).
