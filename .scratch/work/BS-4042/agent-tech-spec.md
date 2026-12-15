# `BS-4042` — 9-Point AI-Agent Technical Spec (`agent-tech-spec.md`)

> **Audience**: AI agents (`/implement-ticket`, `/senior-review`) and developers who need exact file paths, line ranges, interfaces, and Red-Green verifier steps.
> **Not for Jira paste**: The Jira field copy lives in `jira-tech-analysis.md`.
> **Model Fit**: Tier Standard (single repository, two files, no checkout or payment code).

---

## 1. Executive Summary
- **Ticket**: `BS-4042` — [Security] - [brompton-vsf] Upgrade brace-expansion, minimatch under eslint (P1)
- **Target Repository**: `brompton-vsf`
- **Verified Against**: branch `dev` @ commit `8d9d049a` (fetched 2026-12-07; local `HEAD` `4c12813e` is the unrelated `feature/BS-3803-card-address-postcode`, so every citation was read with `git show origin/dev:<path>`). BS-4037 (PR #1835, open) is not on `dev` yet, so every lock line below moves after it merges and must be re-read on the rebased base.
- **Dev Total SPs**: `2.0` · **Complexity Tier**: `M`
- **Specification Basis**: Final Agreed Requirements (the two acceptance criteria in the Story Description, with deviations V1 and V2 decided by the developer in the grill)
- **One-sentence outcome**: The build installs brace-expansion 1.1.22 and 2.1.8 and minimatch 3.1.5, 5.1.9 and 9.0.9, so the next scan reports the brace-expansion and minimatch fix units as fixed, and no page, journey or market behaves differently.

**Symptom → probable cause → fix target.** The company scan (`sec-baseline` run `20261108T162432Z`) reports 12 findings against `brace-expansion` 1.1.11 and `minimatch` 3.0.8 and 9.0.1, all with `yarn.lock` as the path. `minimatch` matches file-name patterns such as `*.js` and `brace-expansion` expands `{a,b}`; both reach the project through `glob`, `eslint`, `fork-ts-checker-webpack-plugin`, `test-exclude`, `postcss-url` and `editorconfig`, and no application file imports either. Most lock entries are old only because nobody refreshed them. Two are held back by their parent's range (`postcss-url` asks for `~3.0.4`, `editorconfig` for exactly `9.0.1`). The fix target is seven lock entries plus two scoped `resolutions` lines.

### AC deviations
- `V1`: The Story Description's Problem section says "`brace-expansion` 1.1.11 → 1.1.20 (P1, 5 findings)". This spec refreshes both copies to the newest versions their ranges allow, 1.1.22 and 2.1.8, with no `resolutions` pin. 1.1.20 leaves CVE-2026-102277 open (fixed from 1.1.21, and 2.1.7 in the 2.x range), and the 2.0.1 copy is outside the ticket text. Decided by the developer in the grill (`grill-log.md` D1); not confirmed by Product, recorded on Jira through `decisions-fyi.md` item 1.
- `V2`: The Story Description's Problem section says "`minimatch` 3.0.8 → 3.1.4 (P1, 3 findings)". This spec fixes all five `minimatch` copies: 3.1.5, 5.1.9 and 9.0.9 by lock refresh, and the two copies a refresh cannot reach through scoped `resolutions` pins. Two further 9.x advisories (CVE-2026-140006, CVE-2026-118764) are fixed only in `minimatch` 11 and are not forced. Decided by the developer in the grill (`grill-log.md` D1, D2); not confirmed by Product, recorded on Jira through `decisions-fyi.md` item 2.

---

## 2. System Invariants & Cross-System Contracts

1. **Yarn 1 resolves a deleted lock entry to the newest version inside the requested range.** The lock header is `# yarn lockfile v1` and the repo has no `packageManager` field, so deleting an entry and running `yarn install` refreshes it with no override. The five copies whose parents ask for `^1.1.7`, `^2.0.1`, `^3.x`, `^5.0.1` or `^9.0.1` move this way.
   - Evidence: `brompton-vsf` @ `8d9d049a` — `yarn.lock:2`, `:4762-4768`, `:4770-4775`, `:10266-10299`
2. **Two parents cap their range below the fixed version.** `postcss-url@^10.1.3` asks for `minimatch ~3.0.4`, which can never reach 3.1.x, and `editorconfig@^1.0.4` asks for exactly `9.0.1`. Only a scoped `resolutions` entry rewrites those ranges. After `yarn install` the `minimatch@~3.0.4` and `minimatch@9.0.1` lock headers must be gone; a header that survives means the pin did not apply.
   - Evidence: `brompton-vsf` @ `8d9d049a` — `yarn.lock:12044-12051`, `:6514-6521`, `package.json:108` (existing scoped entry `webpack-bundle-analyzer/ws`)
3. **The 9.x copies keep their API.** `glob@^10.3.3` and `editorconfig` use the 9.x `minimatch` API, so a global `"minimatch": "3.1.5"` pin would push them onto the old API. Only scoped pins and refreshes inside each major are allowed.
   - Evidence: `brompton-vsf` @ `8d9d049a` — `yarn.lock:7631-7638`, `:6514-6521`
4. **No application code imports either package.** A repo-wide grep of `origin/dev` for `minimatch` and `brace-expansion`, excluding the two lock files, returns nothing, and neither is in `dependencies` or `devDependencies`. The libraries run only inside lint, test and build tooling.
   - Evidence: `brompton-vsf` @ `8d9d049a` — `package.json:55-147`; grep of `jest.config.js`, `.eslintrc*`, `nuxt.config.js`, `integrations/src`
5. **Nothing in CI freezes the lockfile.** Every workflow and both Dockerfiles install with `yarn install --update-checksums`, so a lock gap is filled silently at build time and CI cannot prove the committed lock. The local gates in Section 9 are the only proof.
   - Evidence: `brompton-vsf` @ `8d9d049a` — `.github/workflows/eslint.yml:27`, `jest.yml:26`, `middleware-tests.yml:27`, `.vuestorefrontcloud/docker/Dockerfile:168`, `api.Dockerfile:134`
6. **Node 22 everywhere.** `engines` asks for `>=22`; `minimatch` 3.1.5 needs `node:*`, 9.0.9 needs `>=16`, and 5.1.9 needs `>=10`.
   - Evidence: `brompton-vsf` @ `8d9d049a` — `package.json:5-7`, `.vuestorefrontcloud/docker/Dockerfile:1`; npm registry read 2026-12-07
7. **One registry host.** Every new tarball resolves from `registry.yarnpkg.com`, the host the lock already uses; only the `@vsf-enterprise` scope uses `registrynpm.storefrontcloud.io` (`.npmrc:1`).
   - Evidence: `brompton-vsf` @ `8d9d049a` — `yarn.lock:6516`, `:12046`, `.npmrc:1`
8. **Sibling pins stay.** `resolutions` already carries `micromatch` (a different package from `minimatch`) and `braces`, and BS-4037, BS-4038 and BS-4040 add or move the `elliptic`, `body-parser`, `path-to-regexp` and `sharp` pins. This story consumes their contracts (`BS-4037#C1`, `BS-4038#C1`, `BS-4040#C1`) and `BS-4048#C1` for the `picomatch` lock entry.
   - Evidence: `brompton-vsf` @ `8d9d049a` — `package.json:109-113`; PR #1835 changes `package.json:107` and many lock hunks that do not touch the `brace-expansion` or `minimatch` blocks

---

## 3. Implementation Approach (Ponytail Minimalism Ladder)

| Rung | Finding |
| :--- | :--- |
| 1. History & Sibling Check | BS-4037 (PR #1835), BS-4038 and BS-4040 edit the same two files; this story lands after BS-4037 (grill D4) and consumes all three contracts. BS-4055 plans a jsPDF dependency in the same lockfile, so this story provides `BS-4042#C1`. No ADR covers dependency refreshes. |
| 2. Wiki → Graph → Code | `.wiki/` has no page on `minimatch` or `brace-expansion`. Graphify does not see `yarn.lock` or `resolutions`, so both were read directly, and the `codebase-navigator` and `blast-radius-auditor` subagents re-read every line cited here at `8d9d049a`. |
| 3. Existing Composable / Service | Not applicable. No application code changes. |
| 4. Platform Native | Yarn 1 re-resolves a deleted lock entry inside its range, and `resolutions` accepts the `parent/child` form (precedent: `package.json:108`). |
| 5. Installed Package | The parents' ranges (`^1.1.7`, `^2.0.1`, `^3.1.2`, `^5.0.1`, `^9.0.1`) already allow the fixed versions. |
| 6. Minimal Extension | Two new scoped `resolutions` lines, for the only two copies a refresh cannot reach. |
| 7. New Logic (only if needed) | None. |

**Chosen approach**: Seven lock entries are old only because nobody refreshed them, so deleting them lets `yarn install` pick brace-expansion 1.1.22 and 2.1.8 and minimatch 3.1.5, 5.1.9 and 9.0.9 inside the ranges the parents already declare (grill D1). The `postcss-url` and `editorconfig` copies cannot move that way, so two scoped pins rewrite their ranges (grill D1). `minimatch` 11 is not forced, because it is a two-major jump under `glob@10` and `editorconfig` (grill D2). The tools that use these libraries (`eslint`, `fork-ts-checker-webpack-plugin`, `jest` through `test-exclude`, `glob`) only run at lint, test and build time, so customers should see no change. Gates 3 to 5 prove that on a real build.

The work happens in a separate worktree so the developer's other checkouts stay untouched (grill D3). Cut it after BS-4037 merges (grill D4):

```bash
# from the brompton-vsf clone; the agent creates the branch and commits nothing
git fetch --all --prune
git worktree add ../brompton-vsf-bs4042 -b feature/BS-4042-minimatch-brace-expansion-upgrade origin/dev
cd ../brompton-vsf-bs4042
yarn install            # baseline install on untouched origin/dev
yarn build && yarn test # baseline: record warnings and the Jest pass count
```

After the baseline, the change itself:

```bash
# 1. package.json: add the two scoped pins directly under "webpack-bundle-analyzer/ws"
# 2. delete these seven yarn.lock entries (header line plus its indented block), re-read their lines on the rebased base:
#    brace-expansion, range ^1.1.7                              (:4762-4768)
#    brace-expansion, range ^2.0.1                              (:4770-4775)
#    minimatch, exact range 9.0.1                               (:10266-10271)
#    minimatch, ranges ^3.0.4, ^3.0.5, ^3.1.1, ^3.1.2           (:10273-10278)
#    minimatch, range ^5.0.1                                    (:10280-10285)
#    minimatch, range ^9.0.1                                    (:10287-10292)
#    minimatch, range ~3.0.4                                    (:10294-10299)
yarn install
git diff --stat
git diff yarn.lock
```

---

## 4. Exact Files to Modify & Create

### Modify
| File | Change | Preserve |
| :--- | :--- | :--- |
| `` `package.json` `` | In `resolutions` (`:94-114`), add `"**/editorconfig/minimatch": "9.0.9"` and `"**/postcss-url/minimatch": "3.1.5"` directly under `"webpack-bundle-analyzer/ws": "7.5.10"` (`:108`). Use the `**/` prefix: Yarn 1 applies a bare `parent/child` pin only when the parent is a top-level dependency, and both parents are nested (`@nuxt/webpack` → `postcss-url`, `js-beautify` → `editorconfig`), so the bare form left `minimatch@~3.0.4` and `minimatch@9.0.1` at 3.0.8 and 9.0.1 (found by `/implement-ticket` on 2026-12-14). Do not append after `"micromatch": "4.0.8"` (`:113`), the last entry, where BS-4038 and BS-4040 also append and a comma change would conflict. | Every existing `resolutions` entry (`braces`, `elliptic`, `body-parser`, `axios`, `micromatch` and the rest), `engines` (`:5-7`), the `build` (`:14`), `lint` (`:18`) and `test` (`:22`) scripts, `dependencies` and `devDependencies`. |
| `` `yarn.lock` `` | Delete the seven entries listed in Section 3, then let `yarn install` rewrite them as brace-expansion 1.1.22 and 2.1.8 and minimatch 3.1.5, 5.1.9 and 9.0.9. The `minimatch@~3.0.4` header merges into the `^3.x` group and `minimatch@9.0.1` into the `^9.0.1` group. `minimatch` 9.0.9 asks for `brace-expansion ^2.0.2`, so the 2.x header may gain that range. | `balanced-match` 1.0.2 (`:4649`) and `concat-map` 0.0.1 (`:5452`), which stay, every other lock entry, the crypto versions from `BS-4037#C1`, and the `registrynpm.storefrontcloud.io` entries (`:3618`, `:3636`). |

Current pin block at `origin/dev` (`package.json:94-114`, trimmed):

```json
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

Current lock entries at `origin/dev` (header lines and versions):

```text
4762  brace-expansion, range ^1.1.7:                                version "1.1.11"
4770  brace-expansion, range ^2.0.1:                                version "2.0.1"
10266 minimatch, exact range 9.0.1:                                version "9.0.1"
10273 minimatch, ranges ^3.0.4, ^3.0.5, ^3.1.1, ^3.1.2:            version "3.1.2"
10280 minimatch, range ^5.0.1:                                       version "5.1.6"
10287 minimatch, range ^9.0.1:                                       version "9.0.3"
10294 minimatch, range ~3.0.4:                                       version "3.0.8"
```

### Leave these files unchanged
`nuxt.config.js`, `jest.config.js`, `.nuxtignore`, `.npmrc`, `.vuestorefrontcloud/docker/Dockerfile`, `.vuestorefrontcloud/docker/api.Dockerfile`, every file under `.github/workflows/`, `integrations/package.json`, `integrations/package-lock.json` (grill D6) and all application source.

### Key contracts (interfaces, `ssrRef` keys, env mappings)
- `resolutions["webpack-bundle-analyzer/ws"]` is the existing scoped-pin precedent — `package.json:108`
- `postcss-url@^10.1.3` → `minimatch ~3.0.4` — `yarn.lock:12051`; `editorconfig@^1.0.4` → `minimatch 9.0.1` — `yarn.lock:6521`
- `glob@^10.3.3` → `minimatch ^9.0.1` — `yarn.lock:7638`; `glob@^8.1.0` → `^5.0.1` — `:7662`; `eslint@^8.56.0` → `^3.1.2` — `:6845`

### Cross-story contracts

| ID | Provides | Consumers | Contract |
| :--- | :--- | :--- | :--- |
| C1 | The patched brace-expansion and minimatch versions in `brompton-vsf/yarn.lock`, and the `**/postcss-url/minimatch` and `**/editorconfig/minimatch` pins in `brompton-vsf/package.json` `resolutions` | BS-4037, BS-4038, BS-4040, BS-4055, BS-4043, BS-4044, BS-4048 | After BS-4042 merges, every later change to `brompton-vsf/yarn.lock` or `package.json` keeps brace-expansion at 1.1.21 or later in the 1.x range and 2.1.7 or later in the 2.x range, keeps minimatch at 3.1.4 or later in 3.x, 5.1.8 or later in 5.x and 9.0.7 or later in 9.x, and keeps both scoped pins. A branch that settles a lock conflict by taking its own side brings back the P1 findings in the dep:brace-expansion and dep:minimatch fix units. Whoever merges second reruns `yarn install` and checks those versions. |

Consumes `BS-4037#C1`, `BS-4038#C1`, `BS-4040#C1`, `BS-4043#C1`, `BS-4044#C1` and `BS-4048#C1`: the crypto versions and the `elliptic` pin, the `body-parser`, `path-to-regexp` and `proxy-addr` versions, the `sharp` and `node-forge` versions plus the `@img/sharp-*` entries, the `svgo`, `launch-editor`, `launch-editor-middleware` and `shell-quote` versions, and the `compression` and `tmp` versions with the `tmp` pin, and the `picomatch` version (`BS-4048#C1`), all stay as the sibling contracts set them. BS-4043, BS-4044 and BS-4048 touch no `brace-expansion` or `minimatch` entry, so expect textual lock conflicts only.

---

## 5. Technical Blockers & Story Dependencies
| Item | Status | Impact |
| :--- | :--- | :--- |
| BS-4037 on `dev` | Open (PR #1835) | The worktree is cut from `dev` after it merges (grill D4). Lines in Sections 3 and 4 shift, so re-read them first. |
| BS-4038, BS-4040 and BS-4048 | Not merged, no forced order | Whichever merges second reruns `yarn install` and checks the other's versions (their contracts, `BS-4048#C1` included). |
| BS-4055 jsPDF dependency in the same lockfile | Not started in code | Possible text conflict in `yarn.lock`. Contract C1 tells BS-4055 what to keep. |
| Sign-off on V1 and V2 | Accepted by the developer; not routed to Product | The Jira note in `decisions-fyi.md` records the differences and asks for no reply. |
| DevOps told about the `yarn.lock` change | Due when the PR opens | `yarn.lock` is a shared path under the provisional ownership map and every package stays on `registry.yarnpkg.com`, so DevOps is told, not asked (Section 7). |
| CVE-2026-140006 and CVE-2026-118764 on `minimatch` 9.x | Known; fixed only in `minimatch` 11 | Not forced (grill D2). If gate 6 still lists them, `/implement-ticket` writes a narrow V3 and waits for the developer's `riskAcceptedBy`. |
| `integrations/package-lock.json` | Out of scope (grill D6) | It holds brace-expansion 1.1.11 (`:1248`) and minimatch 3.1.2 (`:2718`), but the scan reports no finding against it. A later scan that flags it becomes its own ticket. |
| `.nuxtignore` matcher and `editorconfig` user | Not verified | `.nuxtignore` holds only `pages/**`, and which matcher Nuxt 2.17.3 uses was not traced; `yarn build` is the only proof for both. |

---

## 6. Blast Radius & 11 Storefronts
- **Shared callers**: none in application code. In the lock, `minimatch` has ten parents: `@eslint/eslintrc` (`:1750`), `@humanwhocodes/config-array` (`:1856`), `eslint` (`:6845`), `fork-ts-checker-webpack-plugin` (`:7318`), `test-exclude` (`:13930`), `glob@7` (`:7650`), `glob@8` (`:7662`), `glob@10` (`:7638`), `editorconfig` (`:6521`) and `postcss-url` (`:12051`). `brace-expansion` has `minimatch` as its only parent, and `balanced-match` and `concat-map` are used only by `brace-expansion`. `vue-jest`, `babel-jest`, `nuxt` and `@nuxtjs/style-resources` are not direct parents; they reach `minimatch` through `glob` or `test-exclude`.
- **Locking tests**: the full Jest suite (`package.json:22`, `jest.config.js`). No spec asserts glob or `minimatch` behaviour (searched all `*.spec.ts` and `*.test.ts`), and `testMatch` is matched by `micromatch` (pinned at 4.0.8), so Jest cannot catch this change. `yarn lint` is the strong check for the `eslint` copies, and `yarn build` for `glob@10` and `fork-ts-checker-webpack-plugin`. `postcss-url` takes the only minor-version jump (3.0.8 to 3.1.5), and the build is its only exercise.
- **11 storefronts**: Belgium, France, Germany, Global, Italy, Japan, Netherlands, Singapore, Spain, United Kingdom, and United States (`types/storefront/index.ts`).
  - All eleven markets share one `yarn install` and one `yarn build` (`.vuestorefrontcloud/docker/Dockerfile:168`), so a regression in these tools would reach every market at once and no market behaves differently. No runtime smoke is run (grill D3), because none of these packages sits on a request or image path.
- **Env mapping trap**: none. No `NUXT_ENV_*` variable is read or added.

---

## 7. CMS / Env / Config Dependencies
| Dependency | Owner action | Fallback if missing |
| :--- | :--- | :--- |
| DevOps told about `yarn.lock` (shared path, `registry-host` content rule) | The developer tells DevOps when the PR opens and records `askedOn` in `manifest.json` `devops`. | Nothing waits on approval, because no package changes registry host. If DevOps objects, the PR waits for their reply. |
| `registry.yarnpkg.com` serving brace-expansion 1.1.22 and 2.1.8 and minimatch 3.1.5, 5.1.9 and 9.0.9 | None; the public registry serves them (npm registry read 2026-12-07). | If `yarn install` cannot fetch one, stop and report it. |

---

## 8. Security / PII / GDPR
- **Advisory claims**: The scan lists 12 findings for these libraries: eight against `brace-expansion` 1.1.11 (denial of service by crafted brace patterns, fixed in 1.1.13 up to 1.1.21), three against `minimatch` 3.0.8 (denial of service by glob patterns, fixed in 3.1.3 to 3.1.4) and one against `minimatch` 9.0.1 (CVE-2026-118764, fixed only in 11.0.1). osv.dev (read 2026-12-07) lists CVE-2026-102277 as a further `brace-expansion` finding fixed from 1.1.21 and 2.1.7. Source: `brompton-vsf/.sec-baseline/runs/20261108T162432Z/report.json`.
- **Exposure at `8d9d049a`**: no application code calls either library (Section 2, invariant 3), so the exposure is a slow pattern match inside lint, test or build tooling, not a customer request. The scan labels some owners `runtime`, which describes the dependency chain, not a traced request path. That was not traced, so Severity stays MEDIUM (grill D5).
- **PII touched?** No.
- **Analytics**: Not applicable; no analytics event changes.
- **Cookies / consent**: Not applicable.
- **Secrets**: None added or moved.

---

## 9. Verifier Loop, Locking Tests & QA Smoke Plan

### Red-Green Verifier Loop (`/implement-ticket`)
A dependency refresh has no behaviour to write a failing unit test against, so the scan plays Red and Green, and the gates from grill D3 replace the mutant check (D3's first gate, the separate worktree, is the setup in Section 3). Every gate runs in that worktree, and any failure stops the work before a PR exists.
1. **Baseline Green**: On untouched `origin/dev` in the worktree, run `yarn install`, `yarn build`, `yarn test` and `yarn lint`. Record build warnings, the Jest pass count and the lint result.
2. **Red**: Confirm the existing scan run `20261108T162432Z` lists the brace-expansion and minimatch findings (or rerun `sec-baseline scan --target brompton-vsf` on the baseline).
3. **Green**: Make the Section 4 change, then run gates 1 to 6 below in order.
4. **Regression**: Gates 3 to 5 compare with the baseline.

**The gates (grill D3, plus the merge-order check from D4):**
1. **Lock diff**: `git diff --stat` shows only `package.json` and `yarn.lock`. The `yarn.lock` diff changes only `brace-expansion`, `minimatch`, `balanced-match` and `concat-map`, and `package.json` gains only `postcss-url/minimatch` and `editorconfig/minimatch` in `resolutions`. The `minimatch@~3.0.4` and `minimatch@9.0.1` headers are gone. Any other moved package stops the work.
2. **Build**: `yarn build` passes on Node 22 with no warning the baseline did not have.
3. **Jest**: `yarn test` passes with the same pass count as the baseline.
4. **Lint**: `yarn lint` runs clean and still lints the same files as the baseline, because `eslint` and `@eslint/eslintrc` are the tools whose `minimatch` moves and lint is the only command gates 2 and 3 do not exercise.
5. **Scan**: `sec-baseline scan --target brompton-vsf` on the worktree lists every dep:brace-expansion and dep:minimatch finding as fixed. If CVE-2026-140006 and CVE-2026-118764 still show, `/implement-ticket` adds V3 (Section 5). A listed finding that has a fix inside a 3.x, 5.x, 9.x or brace-expansion range is not V3: the upgrade goes further.
6. **Merge order**: after BS-4037, BS-4038, BS-4040 or BS-4048 merges, rebase, rerun `yarn install` and check the contract versions in Section 4.

### Unit test cases to add or update

No unit test is added. A lockfile change cannot make a spec fail, so the checks below take the place of the test table.

| Spec file | Scenario and exact input | Oracle | Target mutant killed |
| :--- | :--- | :--- | :--- |
| `` `sec-baseline scan --target brompton-vsf` `` | Scan of the worktree after the change | Every dep:brace-expansion and dep:minimatch finding is fixed (AC1, V1, V2); only the two 9.x advisories may remain, under V3 | Leaving the `postcss-url/minimatch` pin out keeps `minimatch` 3.0.8 and its three advisories open |
| `` `yarn.lock` `` diff review | `git diff yarn.lock` after `yarn install` | The `minimatch@9.0.1` header is gone and the 9.x group resolves to 9.0.9 (AC1, V2) | Leaving the `editorconfig/minimatch` pin out keeps `minimatch@9.0.1` in the lock |
| `` `yarn build`, `yarn test` and `yarn lint` `` | Run on Node 22 after the change | Build passes with no new warnings; Jest pass count and lint result equal the baseline (AC2) | A `minimatch` 5.1.9 or 9.0.9 incompatibility with `glob@8` or `glob@10` fails the build or a spec |

### QA smoke (human)
- [ ] AC1 (`source: ac`): "`sec-baseline scan --target brompton-vsf` lists every finding of dep:brace-expansion, dep:minimatch as fixed." Run the scan on the merged branch; every finding in those two fix units is fixed, except the two 9.x advisories only `minimatch` 11 fixes if V3 records them (V1, V2).
- [ ] AC2 (`source: ac`): "The brompton-vsf build and unit tests pass." The PR's Jest and ESLint workflows pass, and the UAT deploy builds.
- [ ] Happy path (`source: spec`): on UAT, home and a product page on UK load with the same styles as before, because `postcss-url` runs inside the style build.
- [ ] Negative / edge (`source: spec`): the browser console on those pages shows no new asset 404 for a font or image referenced from a stylesheet.
- [ ] Untouched regression (`source: spec`): checkout start on UK still reaches the payment step.

### Postman (if API/payload changes)
- Not applicable. No endpoint or payload changes.

---

## How to Defend This in Refinement
- **Why this approach**: Seven lock entries are old only because nobody refreshed them, and two parents cap their range. Deleting the entries lets Yarn pick the patched releases inside ranges the parents already allow, and two scoped pins cover the copies a refresh cannot reach, so no application code and no global override is involved.
- **Alternatives rejected**: A global `"minimatch": "3.1.5"` pin would force `glob@10` and `editorconfig` onto the old API. Forcing `minimatch` 11 is a two-major jump the developer declined (D2). The ticket's literal versions leave five copies and one advisory open and fail AC1 (D1). Also refreshing `integrations/package-lock.json` widens the diff past what the scan reports (D6).
- **Invariants protected**:
  - Each package keeps one lock entry per major range (§2.1, §2.3).
  - The two capped parents get scoped pins only (§2.2).
  - No application code changes (§2.4).
  - The committed lock is reviewed by hand because CI does not freeze it (§2.5).
  - Every package stays on `registry.yarnpkg.com` (§2.7).
  - The sibling contracts and the `resolutions` pins they own stay intact (§2.8).
