# `BS-4044` — 9-Point AI-Agent Technical Spec (`agent-tech-spec.md`)

> **Audience**: AI agents (`/implement-ticket`, `/senior-review`) and developers who need exact file paths, line ranges, interfaces, and Red-Green verifier steps.
> **Not for Jira paste**: The Jira field copy lives in `jira-tech-analysis.md`.
> **Model Fit**: Tier Standard (single repository, two files, no checkout or payment code).

---

## 1. Executive Summary
- **Ticket**: `BS-4044` — [Security] - [brompton-vsf] Upgrade compression, tmp under @lhci/cli (P1)
- **Target Repository**: `brompton-vsf`
- **Verified Against**: branch `dev` @ commit `4ba14bd7` (fetched 2026-12-08; local `HEAD` `4c12813e` is the unrelated `feature/BS-3803-card-address-postcode`, so every citation was read with `git show origin/dev:<path>`). BS-4037, BS-4038, BS-4040, BS-4042 and BS-4043 are not on `dev` yet, so every lock line below moves after they merge and must be re-read on the rebased base.
- **Dev Total SPs**: `2.0` · **Complexity Tier**: `M`
- **Specification Basis**: Final Agreed Requirements (the two acceptance criteria in the Story Description, with deviation V1 decided by the developer in the grill)
- **One-sentence outcome**: The build installs `compression` 1.8.2 and one `tmp` 0.2.7, so the next scan reports the `compression` and `tmp` fix units as fixed, and every storefront page still reaches the browser compressed: gzip for a client that offers only gzip, and Brotli for a client that offers it, which is new in 1.8.2.

**Symptom → probable cause → fix target.** The company scan (`sec-baseline` run `20261108T162432Z`) reports one P1 finding against `compression` 1.7.4 (GHSA-vc2v-76pw-4v95, a memory leak when a client closes a response early) and two against `tmp` 0.0.33 (GHSA-ph9p-34f9-6g65, path traversal through `prefix` and `postfix`, P1, and GHSA-52f5-9888-hmc6, a symbolic-link write, P3), all with `yarn.lock` as the path. `compression` is old only because nobody refreshed it: its three requesters ask for `^1.7.4`, which allows 1.8.2. `tmp` is held back by its parents, because `external-editor` asks for `^0.0.33` and `@lhci/cli` for `^0.1.0`, and neither range can reach a 0.2.x release. The fix target is one deleted `compression` lock entry, two deleted `tmp` lock entries and one `resolutions` line.

### AC deviations
- `V1`: The Story Description's Problem section says "`tmp` 0.0.33 → 0.2.6 (P1, 1 finding)". This spec moves both `tmp` copies in `yarn.lock` (0.0.33 requested by `external-editor`, 0.1.0 requested by `@lhci/cli`) to 0.2.7 through one global `resolutions` pin, `"tmp": "0.2.7"`, which leaves one lock entry. 0.2.6 leaves GHSA-7c78-jf6q-g5cm (CVE-2026-49982) open (fixed from 0.2.7), and the 0.1.0 copy is outside the ticket text. Decided by the developer in the grill (`grill-log.md` D1); not confirmed by Product, recorded on Jira through `decisions-fyi.md` item 1.

---

## 2. System Invariants & Cross-System Contracts

1. **Yarn 1 resolves a deleted lock entry to the newest version inside the requested range.** The lock header is `# yarn lockfile v1` and the repo has no `packageManager` field, so deleting `compression@^1.7.4` and running `yarn install` refreshes it with no override. All three requesters ask for `^1.7.4`, which allows 1.8.2.
   - Evidence: `brompton-vsf` @ `4ba14bd7` — `yarn.lock:2`, `:5439-5450`, requesters at `:2347`, `:2462`, `:2606`
2. **Both `tmp` parents cap their range below the fix, so only `resolutions` can move them.** `external-editor` asks for `^0.0.33` and `@lhci/cli` for `^0.1.0`. A bare `"tmp": "0.2.7"` entry rewrites both requests, as the existing bare `braces`, `elliptic` and `micromatch` entries do. After `yarn install`, the `tmp@^0.0.33` and `tmp@^0.1.0` headers must share one entry at 0.2.7 (the lock writes merged headers such as `braces@3.0.3, braces@^2.3.2, braces@^3.0.3, braces@~3.0.2` at `yarn.lock:4777`); two separate `tmp` entries mean the pin did not apply.
   - Evidence: `brompton-vsf` @ `4ba14bd7` — `yarn.lock:13995-14006`, `:7019`, `:2356`, `:4777`, `package.json:94-114`
3. **`compression` runs on every production page response.** `@nuxt/server` adds it as middleware (`this.useMiddleware(compression(compressor))`, `node_modules/@nuxt/server/dist/server.js:461`) and `@nuxt/cli` adds `compression({ threshold: 0 })` (`node_modules/@nuxt/cli/dist/cli-start.js:46`) under `nuxt start`. `nuxt.config.js` has no `render.compressor` or `compress` setting, so the middleware is on. Both lines were read in the local install (`@nuxt/server` 2.17.3), not at `origin/dev`. This is why gate 7 exists. It also changes what a browser receives: `compression` 1.8.2 adds Brotli and prefers it (`compression/index.js:38-46` in the packed 1.8.2), so a request with `Accept-Encoding: gzip, deflate, br` gets `Content-Encoding: br` where 1.7.4 sent `gzip`, and a request that offers only `gzip` still gets `gzip`. The blast-radius audit measured both versions on Node 22 and found no other change in threshold, `Vary` or HEAD handling. Whether Alokai or a proxy in front of `nuxt start` absorbs an early client close was not traced.
   - Evidence: `brompton-vsf` local install, `nuxt.config.js` @ `4ba14bd7` (grep for `compress` returns nothing; `serverMiddleware` at `:61`)
4. **The two `tmp` callers pass options 0.2.7 still accepts.** Between 0.2.6 and 0.2.7 only the string-type checks on `prefix`, `postfix` and `template` in `lib/tmp.js` changed. `@lhci/cli` calls `tmp.fileSync({postfix: '.html'})` (`node_modules/@lhci/cli/src/open/open.js:47`) and `external-editor` calls `tmp_1.tmpNameSync(this.fileOptions)` (`node_modules/external-editor/main/index.js:131`) with options `{}`, because the `inquirer` editor prompt passes none (`node_modules/inquirer/lib/prompts/editor.js:72`). The grill ran both shapes against 0.2.7 on Node 22.23.4 (`grill-log.md` D1); the 0.0.33 and 0.1.0 packages were not run for comparison. No application file imports `tmp`.
   - Evidence: `brompton-vsf` local install (`tmp` 0.1.0 installed); npm registry read 2026-12-08 (`tmp@0.2.7`: no dependencies, `engines.node >=14.14`)
5. **`compression` 1.8.2 changes its own dependencies, so a few small lock entries move with it.** It asks for `bytes 3.1.2`, `debug 2.6.9`, `destroy 1.2.0`, `negotiator ~0.6.4`, `on-headers ~1.1.0`, `safe-buffer 5.2.1`, `compressible ~2.0.18` and `vary ~1.1.2`, where 1.7.4 asked for `accepts ~1.3.5`, `bytes 3.0.0`, `on-headers ~1.0.2` and `safe-buffer 5.1.2`. The lock already holds `bytes@3.1.2` (`:4931`), `destroy@1.2.0` (`:6290`) and `safe-buffer@5.2.1` (`:12821`), so those reuse an entry, and `negotiator@0.6.3` (`:10515`, held by `accepts`) is not enough, so a new `negotiator` entry is expected. Its range `~0.6.4` resolves to 0.6.5, the newest 0.6.x, published 2026-12-07 according to the blast-radius audit; that audit found the 0.6.4 to 0.6.5 change is only in `lib/mediaType.js`, which `compression` does not call. The refresh also removes `bytes@3.0.0` (`:4926`, requested only by `compression`) and rewrites four header lines: `accepts@~1.3.5, accepts@~1.3.8` loses `~1.3.5` (`:4020`), `compressible@~2.0.16` becomes `~2.0.18` (`:5432`), `safe-buffer@5.1.2, ~5.1.0, ~5.1.1` loses `5.1.2` (`:12816`) and `on-headers@^1.0.2, ~1.0.2` loses `~1.0.2` (`:10885`). These are derived from the lock and the packed manifests, not from a Yarn run, so gate 2 confirms them. Yarn also drops what only `compression` or `tmp` 0.0.33 used (`os-tmpdir@~1.0.2` at `:10969` is used only by `tmp@^0.0.33`, `:14000`). Gate 2 allows exactly these entries and header rewrites.
   - Evidence: `brompton-vsf` @ `4ba14bd7` — `yarn.lock:5444-5450`, `:4931`, `:6290`, `:10515`, `:10969`, `:12821`; npm registry read 2026-12-08 (`compression@1.8.2` dependencies)
6. **A second `on-headers` entry will exist after the refresh, and the old one stays flagged.** `compression` 1.8.2 asks for `on-headers ~1.1.0`, the fixed version of GHSA-76c9-3jph-rj3q. The `on-headers@^1.0.2` request from `@nuxt/server` (`:2614`) keeps resolving to 1.0.2 in the existing entry (`:10885`), because that entry is not deleted. The scan lists that entry as a LOW P3 finding in its own fix unit. It is outside this ticket, so gate 6 checks only `compression` and `tmp`, and a remaining `on-headers` 1.0.2 finding is not a failure of this story.
   - Evidence: `brompton-vsf` @ `4ba14bd7` — `yarn.lock:10885`, `:2614`; scan report `20261108T162432Z` (`report.json`, `on-headers` 1.0.2, `GHSA-76c9-3jph-rj3q`)
7. **Nothing in CI freezes the lockfile.** Every workflow and both Dockerfiles install with `yarn install --update-checksums` (as BS-4042 recorded), so a lock gap is filled silently at build time and CI cannot prove the committed lock. The local gates in Section 9 are the only proof.
   - Evidence: `.scratch/work/BS-4042/agent-tech-spec.md` invariant 5 (`.github/workflows/eslint.yml:27`, `jest.yml:26`, `.vuestorefrontcloud/docker/Dockerfile:168`); not re-read here
8. **Node 22 everywhere.** `engines` asks for `>=22`; `compression` 1.8.2 asks for node `>= 0.8.0` and `tmp` 0.2.7 for `>=14.14`.
   - Evidence: `brompton-vsf` @ `4ba14bd7` — `package.json:5-7`; npm registry read 2026-12-08
9. **One registry host.** Every new tarball resolves from `registry.yarnpkg.com`, the host the lock already uses (`yarn.lock:5441`, `:13997`); only the `@vsf-enterprise` scope uses `registrynpm.storefrontcloud.io`.
   - Evidence: `brompton-vsf` @ `4ba14bd7` — `yarn.lock:5441`, `:13997`
10. **Sibling contracts stay.** BS-4037, BS-4038, BS-4040, BS-4042, BS-4043 and BS-4048 each move other lock entries and `resolutions` lines. This story consumes `BS-4037#C1`, `BS-4038#C1`, `BS-4040#C1`, `BS-4042#C1`, `BS-4043#C1` and `BS-4048#C1`, and none of their rows names `compression` or `tmp`.
    - Evidence: `.scratch/work/BS-4037/agent-tech-spec.md:133`, `BS-4038/…:160`, `BS-4040/…:153`, `BS-4042/…:136`, `BS-4043/…:150`, `BS-4048/…:109`

---

## 3. Implementation Approach (Ponytail Minimalism Ladder)

| Rung | Finding |
| :--- | :--- |
| 1. History & Sibling Check | BS-4037 (done locally, not on `dev`), BS-4038, BS-4040, BS-4042 and BS-4043 edit the same two files; this story lands after BS-4037 merges (grill D3) and consumes all five contracts. No ADR covers dependency refreshes. |
| 2. Wiki → Graph → Code | `.wiki/` has no page on `compression` or `tmp`. Graphify does not see `yarn.lock` or `resolutions`, so both were read directly at `4ba14bd7`, and the `@nuxt/server` middleware line was read in the local install. |
| 3. Existing Composable / Service | Not applicable. No application code changes. |
| 4. Platform Native | Yarn 1 re-resolves a deleted lock entry inside its range, and `resolutions` accepts a bare package name (precedent: `braces`, `elliptic`, `micromatch` at `package.json:109-113`). |
| 5. Installed Package | The parent ranges for `compression` (`^1.7.4`) already allow the fixed version. No new package is added. |
| 6. Minimal Extension | One new `resolutions` line, for the only package a refresh cannot reach. |
| 7. New Logic (only if needed) | None. |

**Chosen approach**: `compression` is old only because nobody refreshed it, so deleting its one lock entry lets `yarn install` pick 1.8.2 inside the range all three requesters already declare (grill D1). Neither `tmp` parent can reach a fixed version, so one global `"tmp": "0.2.7"` line rewrites both requests and Yarn writes one `tmp` entry for both headers (grill D1). 0.2.7 rather than the ticket's 0.2.6 closes GHSA-7c78-jf6q-g5cm, and its only change from 0.2.6 is a string-type check on options both callers already satisfy. `tmp` runs in CI and setup tooling only, but `compression` serves every page under `nuxt start`, so the work ends with a local run that proves a page still comes back gzip-compressed (grill D2).

The work happens in a separate worktree so the developer's other checkouts stay untouched (grill D2). Cut it after BS-4037 merges (grill D3):

```bash
# from the brompton-vsf clone; the agent creates the branch and commits nothing
git fetch --all --prune
git worktree add ../brompton-vsf-bs4044 -b feature/BS-4044-compression-tmp-upgrade origin/dev
cd ../brompton-vsf-bs4044
yarn install            # baseline install on untouched origin/dev
yarn build && yarn test # baseline: record warnings and the Jest pass count
```

After the baseline, the change itself:

```bash
# 1. package.json: add "tmp": "0.2.7" directly under "babel-plugin-polyfill-regenerator"
# 2. delete these three yarn.lock entries (header line plus its indented block), re-read their lines on the rebased base:
#    compression, range ^1.7.4        (:5439-5450)
#    tmp, range ^0.0.33               (:13995-14000)
#    tmp, range ^0.1.0                (:14002-14007)
yarn install
git diff --stat
git diff yarn.lock
```

---

## 4. Exact Files to Modify & Create

### Modify
| File | Change | Preserve |
| :--- | :--- | :--- |
| `` `package.json` `` | In `resolutions` (`:94-114`), add `"tmp": "0.2.7",` directly under `"babel-plugin-polyfill-regenerator": "^0.5.3"` (`:106`). Do not append after `"micromatch": "4.0.8"` (`:113`), the last entry, where BS-4038 and BS-4040 also append, and not under `"webpack-bundle-analyzer/ws"` (`:108`), where BS-4042 inserts; a neighbouring hunk would conflict. | Every existing `resolutions` entry (`braces`, `elliptic`, `body-parser`, `axios`, `micromatch` and the rest), `engines` (`:5-7`), the `build` (`:14`), `lint` (`:18`), `start` (`:21`) and `test` (`:22`) scripts, `dependencies` and `devDependencies`. |
| `` `yarn.lock` `` | Delete the three entries listed in Section 3, then let `yarn install` rewrite them as `compression` 1.8.2 and one `tmp` 0.2.7 entry whose header carries `tmp@0.2.7, tmp@^0.0.33, tmp@^0.1.0`. Expect `negotiator` 0.6.5 and `on-headers` 1.1.0 entries to be added, `bytes@3.0.0` and `os-tmpdir` to disappear, and four header lines (`accepts`, `compressible`, `safe-buffer`, `on-headers`) to lose a key (Section 2, invariants 5 and 6). | `on-headers@^1.0.2` at 1.0.2 (`:10885`, still requested by `@nuxt/server`), `accepts` and `negotiator@0.6.3`, `rimraf@^2.6.3` (still requested at `:4952`), the crypto versions from `BS-4037#C1`, the `body-parser` and `path-to-regexp` versions from `BS-4038#C1`, and the `registrynpm.storefrontcloud.io` entries. |

Current pin block at `origin/dev` (`package.json:94-114`, trimmed):

```json
"resolutions": {
    ...
    "babel-plugin-polyfill-regenerator": "^0.5.3",
    "webpack-dev-middleware": "^5.3.4",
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
5439  compression, range ^1.7.4:    version "1.7.4"
13995 tmp, range ^0.0.33:           version "0.0.33"
14002 tmp, range ^0.1.0:            version "0.1.0"
```

### Leave these files unchanged
`nuxt.config.js`, `jest.config.js`, `.npmrc`, `.vuestorefrontcloud/docker/Dockerfile`, `.vuestorefrontcloud/docker/api.Dockerfile`, every file under `.github/workflows/`, `integrations/package.json`, `integrations/package-lock.json` and all application source.

### Key contracts (interfaces, `ssrRef` keys, env mappings)
- `resolutions` bare-name pins are the existing precedent — `package.json:109-113`
- `external-editor` → `tmp ^0.0.33` — `yarn.lock:7019`; `@lhci/cli` → `tmp ^0.1.0` — `yarn.lock:2356`
- `@lhci/cli`, nuxt's command line and `@nuxt/server` → `compression ^1.7.4` — `yarn.lock:2347`, `:2462`, `:2606`

### Cross-story contracts

| ID | Provides | Consumers | Contract |
| :--- | :--- | :--- | :--- |
| C1 | The patched `compression` and `tmp` versions in `brompton-vsf/yarn.lock`, and the `tmp` pin in `brompton-vsf/package.json` `resolutions` | BS-4037, BS-4038, BS-4040, BS-4042, BS-4043, BS-4048 | After BS-4044 merges, every later change to `brompton-vsf/yarn.lock` or `package.json` keeps `compression` at 1.8.2 or later, keeps `tmp` at 0.2.7 or later with one lock entry, and keeps `"tmp": "0.2.7"` in `resolutions`. A branch that settles a lock conflict by taking its own side brings back the P1 findings in the dep:compression and dep:tmp fix units. Whoever merges second reruns `yarn install` and checks those versions. |

Consumes `BS-4037#C1`, `BS-4038#C1`, `BS-4040#C1`, `BS-4042#C1`, `BS-4043#C1` and `BS-4048#C1`: the crypto versions and the `elliptic` pin, the `body-parser`, `path-to-regexp` and `proxy-addr` versions, the `sharp` and `node-forge` versions, the `brace-expansion` and `minimatch` versions with their two scoped pins, the `svgo`, `launch-editor` and `shell-quote` versions, and the `picomatch` version all stay as the sibling contracts set them.

---

## 5. Technical Blockers & Story Dependencies
| Item | Status | Impact |
| :--- | :--- | :--- |
| BS-4037 on `dev` | Not merged (`dependsOn`) | The worktree is cut from `dev` after it merges (grill D3). Lines in Sections 3 and 4 shift, so re-read them first. |
| BS-4038, BS-4040, BS-4042, BS-4043, BS-4048 | Not merged, no forced order | None of them touches `compression` or `tmp`. Whoever merges second reruns `yarn install` and checks the other's versions through their contracts. |
| Sign-off on V1 | Accepted by the developer; not routed to Product | The Jira note in `decisions-fyi.md` records the difference and asks for no reply. |
| DevOps told about the `yarn.lock` change | Due when the PR opens | `yarn.lock` is a shared path under the provisional ownership map and every package stays on `registry.yarnpkg.com`, so DevOps is told, not asked (Section 7). |
| Proxy in front of `nuxt start` in production | Not traced | Decides how exposed 1.7.4 really is, so Severity stays MEDIUM (grill D4). It does not change the fix or the gates. |
| `on-headers` 1.0.2 finding (LOW, P3) | Out of scope | It stays in the scan after this story, because the `^1.0.2` request from `@nuxt/server` keeps its entry. A later ticket or a refresh of that one entry closes it (Section 2, invariant 6). |
| Gate 7 needs a built site | Local | `nuxt start` needs the `yarn build` output, and the build's `prebuild` step builds `integrations` (`package.json:13`). Gate 7 runs after gate 3 in the same worktree. |

---

## 6. Blast Radius & 11 Storefronts
- **Shared callers**: `compression` has three parents: `@lhci/cli` (`:2347`), nuxt's command line (`:2462`) and `@nuxt/server` (`:2606`). The last two serve every page under `nuxt start`. `tmp` has two parents: `external-editor` (`:7019`, reached through `inquirer` in nuxt's setup prompts) and `@lhci/cli` (`:2356`). No application code imports either package.
- **Locking tests**: the full Jest suite (`package.json:22`, `jest.config.js`). No spec loads `compression` or `tmp` (unit tests never start the Nuxt server or the Lighthouse CI), so Jest cannot catch this change. `yarn build` proves the toolchain installs, and gate 7 is the only check that exercises `compression`.
- **11 storefronts**: Belgium, France, Germany, Global, Italy, Japan, Netherlands, Singapore, Spain, United Kingdom, and United States (`types/storefront/index.ts`).
  - All eleven markets share one `yarn install` and one `nuxt start` process, so a compression fault would reach every market at once and no market behaves differently. Gate 7 requests one page (the home page on the default storefront), because the middleware sits ahead of routing and does not know the market.
- **Env mapping trap**: none. No `NUXT_ENV_*` variable is read or added.

---

## 7. CMS / Env / Config Dependencies
| Dependency | Owner action | Fallback if missing |
| :--- | :--- | :--- |
| DevOps told about `yarn.lock` (shared path, `registry-host` content rule) | The developer tells DevOps when the PR opens and records `askedOn` in `manifest.json` `devops`. | Nothing waits on approval, because no package changes registry host. If DevOps objects, the PR waits for their reply. |
| `registry.yarnpkg.com` serving `compression` 1.8.2 and `tmp` 0.2.7 | None; the public registry serves them (npm registry read 2026-12-08). | If `yarn install` cannot fetch one, stop and report it. |

---

## 8. Security / PII / GDPR
- **Advisory claims**: The scan lists GHSA-vc2v-76pw-4v95 (CVE-2026-87776, HIGH, P1) against `compression` 1.7.4, fixed in 1.8.2, and against `tmp` 0.0.33 GHSA-ph9p-34f9-6g65 (CVE-2026-44705, HIGH, P1, fixed in 0.2.6) and GHSA-52f5-9888-hmc6 (CVE-2025-54798, LOW, P3, fixed in 0.2.4). Source: `brompton-vsf/.sec-baseline/runs/20261108T162432Z/report.json`. osv.dev (read 2026-12-08, per the grill) lists the same two `tmp` advisories against the 0.1.0 copy, lists GHSA-7c78-jf6q-g5cm (CVE-2026-49982, fixed from 0.2.7) against 0.2.6, and lists nothing against `compression` 1.8.2 or `tmp` 0.2.7.
- **Exposure at `4ba14bd7`**: `compression` is the production-facing one. A client that drops the connection mid-response leaves memory behind in the Node process, which can slowly exhaust it. Whether Alokai or a proxy in front of `nuxt start` absorbs that was not traced, so Severity stays MEDIUM (grill D4). `tmp` runs only in CI (`@lhci/cli`) and in setup prompts (`external-editor`), and neither passes a caller-controlled `prefix` or `postfix` (invariant 4), so the exposure there is small.
- **PII touched?** No.
- **Analytics**: Not applicable; no analytics event changes.
- **Cookies / consent**: Not applicable.
- **Secrets**: None added or moved.

---

## 9. Verifier Loop, Locking Tests & QA Smoke Plan

### Red-Green Verifier Loop (`/implement-ticket`)
A dependency refresh has no behaviour to write a failing unit test against, so the scan plays Red and Green, and the seven gates from grill D2 replace the mutant check (the first gate, the separate worktree, is the setup in Section 3). Every gate runs in that worktree, and any failure stops the work before a PR exists.
1. **Baseline Green**: On untouched `origin/dev` in the worktree, run `yarn install`, `yarn build`, `yarn test` and `yarn lint`. Record build warnings, the Jest pass count and the lint result.
2. **Red**: Confirm the existing scan run `20261108T162432Z` lists the `compression` and `tmp` findings (or rerun `sec-baseline scan --target brompton-vsf` on the baseline).
3. **Green**: Make the Section 4 change, then run gates 2 to 7 below in order.
4. **Regression**: Gates 3 to 5 compare with the baseline.

**The gates (grill D2, plus the merge-order check from D3):**
1. **Worktree**: the work runs in the separate worktree on `feature/BS-4044-compression-tmp-upgrade` cut from `origin/dev` after BS-4037 merges, with its own `yarn install`; the agent commits nothing.
2. **Lock diff**: `git diff --stat` shows only `package.json` and `yarn.lock`. The `yarn.lock` diff changes only `compression`, `tmp` and their small dependencies (`negotiator`, `on-headers`, `bytes`, `safe-buffer`, `destroy`, `compressible`, `os-tmpdir`, `accepts`, `rimraf`). It adds new `negotiator` 0.6.5 and `on-headers` 1.1.0 entries, removes `bytes@3.0.0` and `os-tmpdir`, and rewrites the header keys of `accepts`, `compressible`, `safe-buffer` and `on-headers`; a changed line outside that list stops the work. `package.json` gains only `"tmp": "0.2.7"` in `resolutions`. The `tmp@^0.0.33` and `tmp@^0.1.0` headers share one entry at 0.2.7. Any other moved package stops the work.
3. **Build**: `yarn build` passes on Node 22 with no warning the baseline did not have.
4. **Jest**: `yarn test` passes with the same pass count as the baseline.
5. **Lint**: `yarn lint` runs clean and still lints the same files as the baseline.
6. **Scan**: `sec-baseline scan --target brompton-vsf` on the worktree shows `dep:compression` and `dep:tmp` as fixed. A remaining `on-headers` 1.0.2 finding is not a failure (Section 2, invariant 6).
7. **Runtime smoke**: start the built site with `yarn start` (`nuxt start --modern=client`), request the home page with `curl -sS -D - -o body.bin -H "Accept-Encoding: gzip" http://localhost:3000/`, and confirm the headers carry `Content-Encoding: gzip` and that `gzip -dc body.bin` yields HTML starting with `<!doctype html` (case-insensitive). Run the same request on the baseline build first, so a page that was never compressed there is noticed before the change. Then repeat the request with `-H "Accept-Encoding: gzip, deflate, br"` on the baseline and on the change: the baseline is expected to answer `Content-Encoding: gzip` and the change `Content-Encoding: br`, with a body that a Brotli decoder turns into the same HTML. That difference is expected (Section 2, invariant 3); any other answer stops the work. Record both answers on the handover, so a CDN or proxy that rewrites the header is noticed.

After BS-4037, BS-4038, BS-4040, BS-4042, BS-4043 or BS-4048 merges, rebase, rerun `yarn install` and check the contract versions in Section 4.

### Unit test cases to add or update

No unit test is added. A lockfile change cannot make a spec fail, and no spec loads `compression` or `tmp`, so the checks below take the place of the test table.

| Spec file | Scenario and exact input | Oracle | Target mutant killed |
| :--- | :--- | :--- | :--- |
| `` `sec-baseline scan --target brompton-vsf` `` | Scan of the worktree after the change | Every dep:compression and dep:tmp finding is fixed (AC1, V1) | Leaving `"tmp": "0.2.7"` out keeps `tmp` 0.0.33 and 0.1.0 and their advisories open |
| `` `yarn.lock` `` diff review | `git diff yarn.lock` after `yarn install` | One `tmp` entry at 0.2.7 carries both headers and `compression` is 1.8.2 (AC1, V1) | Pinning `"tmp": "0.2.6"` leaves GHSA-7c78-jf6q-g5cm in the lock |
| `` `yarn build`, `yarn test` and `yarn lint` `` | Run on Node 22 after the change | Build passes with no new warnings; Jest pass count and lint result equal the baseline (AC2) | A `tmp` 0.2.7 incompatibility with a nuxt or `@lhci/cli` call fails the build |
| `` `curl` against `yarn start` `` | `GET /` with `Accept-Encoding: gzip` on the built worktree | Response header `Content-Encoding: gzip` and a body that `gzip -dc` turns into HTML (AC2, grill D2) | A `compression` 1.8.2 break in the Nuxt middleware sends the page uncompressed or fails the request |
| `` `curl` against `yarn start` (Brotli) `` | `GET /` with `Accept-Encoding: gzip, deflate, br` on the baseline and on the built worktree | The baseline answers `Content-Encoding: gzip`, the change answers `Content-Encoding: br`, and a Brotli decoder turns the body into HTML (AC2, blast-radius audit) | A browser that offers Brotli receives a body it cannot decode, or `br` is stripped by something in front of the server |

### QA smoke (human)
- [ ] AC1 (`source: ac`): "`sec-baseline scan --target brompton-vsf` lists every finding of dep:compression, dep:tmp as fixed." Run the scan on the merged branch; every finding in those two fix units is fixed, which closes the 0.1.0 copy and the 0.2.6 advisory that the ticket text leaves open (V1).
- [ ] AC2 (`source: ac`): "The brompton-vsf build and unit tests pass." The PR's Jest and ESLint workflows pass, and the UAT deploy builds.
- [ ] Happy path (`source: spec`): on UAT, a UK page requested with `Accept-Encoding: gzip` (browser network panel, response headers) carries `Content-Encoding: gzip`, if UAT serves it from `nuxt start`.
- [ ] Brotli (`source: spec`): on UAT, a UK page requested the way a browser does (`Accept-Encoding: gzip, deflate, br`) carries `Content-Encoding: br` or, if something in front of the server rewrites it, the same value the baseline carried, and the page renders normally.
- [ ] Negative / edge (`source: spec`): load a UK product page, cancel it mid-load, then reload; the page renders normally, because an early client close is the case GHSA-vc2v-76pw-4v95 concerns.
- [ ] Untouched regression (`source: spec`): checkout start on UK still reaches the payment step.

### Postman (if API/payload changes)
- Not applicable. No endpoint or payload changes.

---

## How to Defend This in Refinement
- **Why this approach**: `compression` is old only because nobody refreshed it, and `tmp` is capped by two parents that can never reach a fixed version. Deleting one entry and adding one global pin lets Yarn pick the patched releases, so no application code and no new package is involved.
- **Alternatives rejected**: Doing exactly what the ticket says for `tmp` (0.0.33 to 0.2.6, one copy) leaves `tmp@^0.1.0` and GHSA-7c78-jf6q-g5cm open and fails AC1 (D1). Two scoped pins, one per parent, give the same lock with two lines to maintain instead of one. Running only the build and unit tests would never touch `compression`, which serves every page (D2).
- **Invariants protected**:
  - `compression` and `tmp` each keep one lock entry (§2.1, §2.2).
  - The lock diff stays inside `compression`, `tmp` and their small dependencies (§2.5).
  - A page still comes back compressed, gzip for a gzip-only client and Brotli for one that offers it (§2.3, gate 7).
  - Every package stays on `registry.yarnpkg.com` (§2.9).
  - The sibling contracts and the `resolutions` pins they own stay intact (§2.10).
