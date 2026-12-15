# `BS-4043` — 9-Point AI-Agent Technical Spec (`agent-tech-spec.md`)

> **Audience**: AI agents (`/implement-ticket`, `/senior-review`) and developers who need exact file paths, line ranges, interfaces, and Red-Green verifier steps.
> **Not for Jira paste**: The Jira field copy lives in `jira-tech-analysis.md`.
> **Model Fit**: Tier Standard (single repository, one file, no checkout or payment code; svgo runs only in the build and launch-editor only in the Nuxt dev server, so the smoke gates in section 9 carry the proof).

---

## 1. Executive Summary
- **Ticket**: `BS-4043` — [Security] - [brompton-vsf] Upgrade svgo, launch-editor under nuxt (P1)
- **Target Repository**: `brompton-vsf`
- **Verified Against**: branch `dev` @ commit `4ba14bd7` (fetched 2026-12-08; local `HEAD` `4c12813e` is the unrelated `feature/BS-3803-card-address-postcode`, so every citation was read with `git show origin/dev:<path>`). `node_modules` reads come from the local install. Registry and osv.dev facts were read on 2026-12-08. Lock line numbers are at `4ba14bd7` and move once BS-4037 (PR #1835, still open) merges, so re-cite them on the rebased base.
- **Dev Total SPs**: `2.5` · **Complexity Tier**: `M`
- **Specification Basis**: Final Agreed Requirements (the two acceptance criteria, with decisions D1 to D6 settled by the developer in the grill on 2026-12-08)
- **One-sentence outcome**: `yarn.lock` resolves svgo 2.8.4 and 3.3.5, launch-editor and its middleware wrapper 2.14.2, and shell-quote 1.12.0, so the next scan lists the dep:svgo and dep:launch-editor units (and the separate P0 dep:shell-quote unit) as fixed while the build, the production start, the dev server and the storefront pages behave as before.

**Symptom → probable cause → fix target.** The company scan (`sec-baseline` run `20261108T162432Z`) reports svgo and launch-editor in `brompton-vsf`. Both arrive through `nuxt`: svgo through `@nuxt/webpack` → `cssnano-preset-default` → `postcss-svgo`, launch-editor through `@nuxt/server` → `launch-editor-middleware`. Every parent range already allows the fixed version, so deleting the lock entries lets `yarn install` re-resolve them. No pin and no `package.json` change are needed.

### AC deviations
- `V1`: The Problem section says "`svgo` 2.8.0 → 2.8.4 (P1, 3 findings)". This spec refreshes both svgo copies, 2.8.4 and 3.3.5, and the lock gains a `sax` entry. Decided by the developer in grill D1; not confirmed by Product.
- `V2`: AC2 says "The brompton-vsf build and unit tests pass." This spec adds lint, a re-scan, a frozen-lockfile install and four smoke checks. Decided by the developer in grill D2; not confirmed by Product.
- `V3`: The Problem section says "reports vulnerable versions of 2 packages that all reach the project through `nuxt`". This spec also moves shell-quote 1.8.1 to 1.12.0. Decided by the developer in grill D3; not confirmed by Product.
- `V4`: The ticket names svgo and launch-editor only. This spec also refreshes `launch-editor-middleware` (2.6.1 to 2.14.2) so the lock itself enforces the launch-editor floor. Decided by the developer in grill D6 on 2026-12-08; not confirmed by Product. Recorded on Jira through `decisions-fyi.md` item 4.

---

## 2. System Invariants & Cross-System Contracts

1. **Every parent range already allows the fixed version.** `postcss-svgo@^5.1.0` asks for `svgo ^2.7.0` and `postcss-svgo@^6.0.2` for `svgo ^3.2.0`; `launch-editor-middleware@^2.6.1` asks for `launch-editor ^2.6.1`. Deleting the lock entry re-resolves each to the newest version in range.
   - Evidence: `brompton-vsf` @ `4ba14bd7` — `yarn.lock:12020`, `:12028`, `:9694`, `:13762`, `:13775`, `:9696`
2. **shell-quote is one shared lock entry.** `concurrently` (`:5476`) and `launch-editor` (`:9702`) share `shell-quote@^1.7.3, shell-quote@^1.8.1` at 1.8.1 (`:13151`). launch-editor 2.14.2 asks for `^1.10.0`, so the entry has to be deleted too, or Yarn adds a second one and 1.8.1 stays.
   - Evidence: `brompton-vsf` @ `4ba14bd7` — `yarn.lock:13151`, `:5476`, `:9702`; npm registry `launch-editor@2.14.2` dependencies
3. **svgo runs only in the build, in both copies.** `extractCSS` is set, so the optimize-css-assets step with cssnano 5 runs svgo 2, and the PostCSS cssnano 6 step runs svgo 3. `postcss-svgo` calls only `svgo.optimize`. No repository file imports svgo, cssnano, shell-quote or launch-editor.
   - Evidence: `brompton-vsf` @ `4ba14bd7` — `nuxt.config.js:305-312`; `git grep` outside `yarn.lock` finds nothing (Opus review, `grill-log.md` D6)
4. **launch-editor is loaded in production but its route is dev only.** `@nuxt/server` requires `launch-editor-middleware` at module load (`node_modules/@nuxt/server/dist/server.js:11`) and mounts `/__open-in-editor` only when `options.debug` is true (`:495-501`). `nuxt.config.js:285` sets `debug: process.env.NODE_ENV !== 'production'`, so `nuxt start` with `NODE_ENV` unset also mounts the route.
   - Evidence: `brompton-vsf` @ `4ba14bd7` — `nuxt.config.js:285`; local `node_modules/@nuxt/server/dist/server.js:11,495-501`
5. **Nothing freezes the lockfile.** CI and the storefront Docker image run `yarn install --update-checksums` with no `--frozen-lockfile`, so an inconsistent lock would be re-resolved quietly at deploy time. The branch has to prove its lock is consistent before the PR.
   - Evidence: `brompton-vsf` @ `4ba14bd7` — `.github/workflows/jest.yml:26`, `.vuestorefrontcloud/docker/Dockerfile:168` (read by the Opus review; the same facts were recorded for BS-4040)
6. **Node is new enough, and no target runs an install script.** svgo needs Node 10.13 or 14, launch-editor and shell-quote need no more than 0.4, against `engines.node >=22`. None of the four target packages declares an install, preinstall or postinstall script.
   - Evidence: `brompton-vsf` @ `4ba14bd7` — `package.json:5-7`; npm registry, 2026-12-08
7. **The lock diff has a known shape.** Expected new or replaced entries: `svgo` (two), `sax@^1.5.0` at 1.6.1 (replaces `@trysound/sax@0.2.0` at `:3067`, whose only requesters are the two svgo entries), `launch-editor` and `launch-editor-middleware` 2.14.2, `shell-quote` 1.12.0, and a second `picocolors@^1.1.1` at 1.1.1 next to the existing `picocolors@^1.0.0` at 1.0.0 (`:11245`), because launch-editor 2.14.2 asks for `^1.1.1`. Any other moved package halts the work.
   - Evidence: npm registry dependency lists of `svgo@2.8.4`, `svgo@3.3.5`, `launch-editor@2.14.2`, `launch-editor-middleware@2.14.2`; `brompton-vsf` @ `4ba14bd7` — `yarn.lock:3067`, `:11245`

---

## 3. Implementation Approach (Ponytail Minimalism Ladder)

| Rung | Finding |
| :--- | :--- |
| 1. History & Sibling Check | BS-4037 (PR #1835, open), BS-4038, BS-4040, BS-4042 and BS-4048 edit the same lockfile. This story consumes `BS-4037#C1`, `BS-4038#C1`, `BS-4040#C1`, `BS-4042#C1` and `BS-4048#C1`, lands after BS-4037 (grill D4) and provides `BS-4043#C1`. None of their specs touches svgo, sax, launch-editor, shell-quote or picocolors, so expect textual conflicts only. |
| 2. Wiki → Graph → Code | Graphify does not see `yarn.lock` or `package.json`, so the lock, `nuxt.config.js` and the nuxt server file were read directly at `4ba14bd7`. The recon was done in the main chat and the Opus review below; no codebase-navigator run was needed for a one-file lock change. |
| 3. Existing Composable / Service | Not applicable. No application code changes. |
| 4. Platform Native | Yarn 1 resolves a deleted lock entry to the newest version its range allows, so no override is needed. |
| 5. Installed Package | Not applicable. No dependency is added to `package.json`. |
| 6. Minimal Extension | None. A `resolutions` pin was rejected: every range already allows the fixed version (grill D3). |
| 7. New Logic (only if needed) | None. |

**Chosen approach**: Delete five lock entries (the two svgo entries, `launch-editor`, `launch-editor-middleware` and the shared `shell-quote` entry) and let `yarn install` write the newest in-range versions. svgo then runs the same `optimize` call from `postcss-svgo`, with the `sax` swap and the `removeScripts` hardening as the only code changes between 2.8.0 and 2.8.4 (3.2.0 and 3.3.5 likewise). launch-editor keeps the `launchEditor(file, specifiedEditor, onErrorCallback)` signature the middleware calls and now reports a missing file through the callback. Customers see no change, because svgo runs during the build and the dev route is not served under `NODE_ENV=production`.

The work happens in a separate worktree cut from `dev` after BS-4037 merges (grill D4):

```bash
# from the brompton-vsf clone, once BS-4037 is on dev; the agent creates the branch and commits nothing
git fetch --all --prune
git worktree add ../brompton-vsf-bs4043 -b feature/BS-4043-svgo-launch-editor-upgrade origin/dev
cd ../brompton-vsf-bs4043
yarn install && yarn build && yarn test && yarn lint     # baseline: build warnings, Jest count, lint
cp -r .nuxt/dist/client/ ../bs4043-css-before            # keep the emitted client files for the CSS diff

# the change: delete these five yarn.lock entries (header line plus its indented block)
#   svgo@^2.7.0                              (:13762 @ 4ba14bd7)
#   svgo@^3.2.0                              (:13775)
#   launch-editor@^2.6.1                     (:9696)
#   launch-editor-middleware@^2.6.1          (:9689)
#   shell-quote@^1.7.3, shell-quote@^1.8.1   (:13151)
yarn install
git diff --stat
git diff yarn.lock                                        # gate 2: only the names in section 2 point 7
yarn install --frozen-lockfile                            # gate: the lock is consistent
```

**Windows install note (from BS-4037's handover).** If `yarn install` cannot save the lock on Windows because `deasync` fails to build, rerun it with `--ignore-scripts`, which does not change version resolution, then run `vue-demi`'s postinstall by hand. Say so in the handover if it was needed.

### Colleague Recommendation — Opus review (separate from Codebase Reality)

The developer asked for an Opus subagent to review this plan on 2026-12-08, before the approach and the SP calibration were final. It read `origin/dev` @ `4ba14bd7`, the npm registry, osv.dev and the svgo release notes, and installed nothing. These are its points, and what this spec did with each. Its words are advice, not requirements.

| # | Opus point | Decision | Why |
| :--- | :--- | :--- | :--- |
| 1 | The lock gains a second `picocolors@^1.1.1` entry (1.1.1) beside `picocolors@^1.0.0` at 1.0.0 (`:11245`), so a diff allowlist of five names would fail. | **Adopted**: both picocolors entries are expected, and the old one stays. | Deleting `:11245` as well would move every other picocolors requester and widen the diff. I confirmed `launch-editor@2.14.2` asks for `^1.1.1` and the lock holds only 1.0.0. |
| 2 | `sax ^1.5.0` resolves to 1.6.1, not 1.5.0, and `@trysound/sax` disappears. | **Adopted** in section 2 point 7. | It matches the registry dependency lists I read. |
| 3 | Each parent range resolves as claimed, and `shell-quote` needs its entry deleted or Yarn keeps 1.8.1 beside a second entry. | **Adopted**; the shell-quote entry is on the delete list. | Matches `yarn.lock:5476`, `:9702`, `:13151`. |
| 4, 5 | No install scripts, no engine problems, and osv.dev shows no advisories against any target. | **Adopted** as a gate: the re-scan decides, and the osv result is not copied into the spec as proof. | osv.dev data changes, so the scan is the proof, not a reading from today. |
| 6 | Both svgo copies run in production builds because `extractCSS` is set, so keep the CSS diff gate. | **Adopted**; gate 7c stays. | It is the only check that would show a change to emitted CSS. |
| 7 | `yarn dev` never calls `shell-quote.quote`, so a plain dev boot does not exercise the moved library. | **Adopted**: the dev-boot gate calls `/__open-in-editor?file=nuxt.config.js` with `LAUNCH_EDITOR` set, then once with a file that does not exist. | Without that, the forced shell-quote move (V3) has no test at all. **Corrected 2026-12-15**: the call does not reach shell-quote either (launch-editor parses only when Nuxt's `editor` option is set, and `nuxt.config.js` does not set it), so shell-quote 1.12.0 is checked by a direct call to `parse`, `quote` and `guessEditor`, as recorded in `pr-and-qa-handover.md`. |
| 8 | CI and Docker use `--update-checksums`, not `--frozen-lockfile`, so an inconsistent lock is fixed silently at deploy time. | **Adopted** as a gate: `yarn install --frozen-lockfile` on the branch. | Cheap, and it is the only proof the committed lock stands on its own. |
| 9 | The Windows `deasync` install failure from BS-4037 may recur. | **Adopted** as the note above. | |
| 10 | No repository file imports svgo, shell-quote, launch-editor or cssnano. | **Adopted** as section 2 point 3. | |
| 11 | BS-4038, BS-4040 and BS-4042 touch none of these packages, so expect textual conflicts only. BS-4044 and BS-4048 now have folders and each moves other lock entries (BS-4044 `compression` and `tmp`; BS-4048 one `picomatch` entry, which sits directly below this story's `picocolors` entry, so a textual lock conflict is likely there and is settled by rerunning `yarn install`, per `BS-4048#C1`). BS-4049 has no workspace folder to check. | **Adopted in part**: the merge-order row in section 5. BS-4049 still gets a "check lock scope before merge" row, not a verdict. | I could not read it either. **Updated 2026-12-15**: BS-4044 and BS-4048 specs were read for their lock scope. |
| 12 | Also delete `launch-editor-middleware` so the lock enforces the BS-4043#C1 floor. | **Adopted** after the developer said "yes, refresh it too" in grill D6. It is the `V4` row. | A reviewer-held floor can be undone silently by a lock conflict; the middleware 2.14.2 requires `launch-editor ^2.14.2`. |
| SP | 2.0 SP, not 2.5: no pin, no `package.json`, nothing on a live request path, comparable to BS-4040 (1.5) and BS-4042 (2.0). | **Not adopted; flagged loudly** in the SP table below. | The developer settled 2.5 in grill D5. This spec's factor arithmetic reaches 2.5 only by counting the CSS diff and browser pass as UI work, so the evidence points to 2.0 to 2.5. |

---

## 4. Exact Files to Modify & Create

### Modify
| File | Change | Preserve |
| :--- | :--- | :--- |
| `` `yarn.lock` `` | Delete the five entries listed above, then let `yarn install` write: `svgo` 2.8.4 (key `^2.7.0`) and 3.3.5 (key `^3.2.0`), `launch-editor` 2.14.2, `launch-editor-middleware` 2.14.2, `shell-quote` 1.12.0 as one entry carrying two keys (`^1.10.0`, `^1.7.3`; nothing asks for `^1.8.1` once launch-editor 2.6.1 is gone), `sax@^1.5.0` at 1.6.1, and `picocolors@^1.1.1` at 1.1.1. Accept the removal of `@trysound/sax@0.2.0` (`:3067`), whose only requesters are the two svgo entries (`:13767`, `:13780`). | `picocolors@^1.0.0` at 1.0.0 (`:11245`), `picocolors@^0.2.1`, `postcss-svgo@5.1.0` (`:12015`) and `postcss-svgo@6.0.2`, `cssnano-preset-default`, `@nuxt/server@2.17.3` (`:2598`), `concurrently@7.6.0` (`:5470`), `saxes@5.0.1` (`:12895`, an unrelated package), and every version set by `BS-4037#C1`, `BS-4038#C1`, `BS-4040#C1` and `BS-4042#C1`. |

Current lock entries at `origin/dev` `4ba14bd7` (header keys, versions and the lines that request them):

```text
2613   @nuxt/server 2.17.3:        launch-editor-middleware "^2.6.1"
5476   concurrently 7.6.0:         shell-quote "^1.7.3"
9689   launch-editor-middleware (key ^2.6.1):  version "2.6.1"   -> launch-editor "^2.6.1"   (:9694)
9696   launch-editor (key ^2.6.1):             version "2.6.1"   -> picocolors "^1.0.0", shell-quote "^1.8.1"
11245  picocolors (key ^1.0.0):                version "1.0.0"
12020  postcss-svgo 5.1.0:         svgo "^2.7.0"
12028  postcss-svgo 6.0.2:         svgo "^3.2.0"
13151  shell-quote (keys ^1.7.3, ^1.8.1):      version "1.8.1"
13762  svgo (key ^2.7.0):                      version "2.8.0"   -> "@trysound/sax" "0.2.0"
13775  svgo (key ^3.2.0):                      version "3.2.0"   -> "@trysound/sax" "0.2.0"
```

Re-cited on the built branch, `feature/BS-4043-svgo-launch-editor-upgrade` @ `a10b9952` (base `origin/dev` `f3c56780`), as section 5 asks. The line numbers above are at `4ba14bd7`.

```text
2598   @nuxt/server 2.17.3 (header)
5489   concurrently (key ^7.6.0):              shell-quote "^1.7.3"
9799   launch-editor-middleware (key ^2.6.1):  version "2.14.2"  -> launch-editor "^2.14.2"
9806   launch-editor (key ^2.14.2):            version "2.14.2"  -> picocolors "^1.1.1", shell-quote "^1.10.0"
11373  picocolors (key ^1.0.0):                version "1.0.0"
11378  picocolors (key ^1.1.1):                version "1.1.1"
12147  postcss-svgo (key ^5.1.0)
12155  postcss-svgo (key ^6.0.2)
13029  sax (key ^1.5.0):                       version "1.6.1"
13303  shell-quote (keys ^1.10.0, ^1.7.3):     version "1.12.0"
13949  svgo (key ^2.7.0):                      version "2.8.4"   -> sax "^1.5.0"
13962  svgo (key ^3.2.0):                      version "3.3.5"   -> sax "^1.5.0"
```

Where the dev route is mounted, the only place launch-editor is reached:

```javascript
// brompton-vsf/node_modules/@nuxt/server/dist/server.js (local copy)
const launchMiddleware = require('launch-editor-middleware');          // :11, runs at server load, also in production
...
if (this.options.debug) {                                              // :495, inside the dev branch
  this.useMiddleware({ path: "__open-in-editor", handler: launchMiddleware(this.options.editor) });
}
```

### Leave these files unchanged
`package.json` (no pin, no `resolutions` change), `nuxt.config.js`, `middleware.js`, `jest.setup.js`, `.npmrc`, `.vuestorefrontcloud/docker/Dockerfile`, every file under `.github/workflows/`, and all application source.

### Key contracts (interfaces, `ssrRef` keys, env mappings)
- `/__open-in-editor?file=<path>` — the dev route `@nuxt/server` mounts when `debug` is true; the dev-boot gate calls it.
- `LAUNCH_EDITOR` — the environment variable launch-editor reads to choose the editor command, set only for the gate.
- Consumes `BS-4037#C1` (crypto versions and the elliptic pin), `BS-4038#C1` (express helper versions and the body-parser and path-to-regexp pins), `BS-4040#C1` (sharp and node-forge versions and the `@img/sharp-*` entries), `BS-4042#C1` (brace-expansion and minimatch versions and scoped pins) and `BS-4048#C1` (the patched picomatch version) in the same lockfile.

### Cross-story contracts

| ID | Provides | Consumers | Contract |
| :--- | :--- | :--- | :--- |
| C1 | The patched svgo, launch-editor, launch-editor-middleware and shell-quote versions in `brompton-vsf/yarn.lock` | BS-4037, BS-4038, BS-4040, BS-4042, BS-4044, BS-4048 | After BS-4043 merges, every later change to `brompton-vsf/yarn.lock` or `package.json` keeps svgo at 2.8.4 or later in the 2.x range and 3.3.5 or later in the 3.x range, keeps launch-editor and launch-editor-middleware at 2.14.2 or later, and keeps shell-quote at 1.11.0 or later, each with one lock entry per range. A branch that settles a lock conflict by taking its own side brings back the findings in the dep:svgo, dep:launch-editor and dep:shell-quote fix units. Whoever merges second reruns `yarn install` and checks those versions. |

---

## 5. Technical Blockers & Story Dependencies
| Item | Status | Impact |
| :--- | :--- | :--- |
| BS-4037 (PR #1835) not yet on `origin/dev` | Open (`dependsOn`) | The branch is cut after it merges, so line numbers shift. Re-cite the lock lines on the rebased base before editing. |
| BS-4038, BS-4040, BS-4042 lock edits | Open, not merged | None of them touches these packages. Whoever merges second reruns `yarn install` and checks the other's versions through `BS-4038#C1`, `BS-4040#C1`, `BS-4042#C1`. |
| BS-4044, BS-4048 lock edits | Read 2026-12-15 | BS-4044 moves `compression` and `tmp` and consumes `BS-4043#C1`. BS-4048 moves only the `picomatch` entry (`BS-4048#C1`); its entry sits directly below this story's `picocolors` entry, so a textual lock conflict is likely, settled by rerunning `yarn install` on the rebased branch, never by hand-merging lock text. |
| BS-4049 lock edits | Not read | It has no workspace folder. Check its lock scope before merging. |
| DevOps | Shared path `yarn.lock` | Told when the PR opens, no approval needed (`manifest.devops`). |
| Product | None | Nothing is open. Product gets the `decisions-fyi.md` note. |

---

## 6. Blast Radius & 11 Storefronts
- **Shared callers**: none in application code. The only consumers are build and server tooling: `cssnano` through `@nuxt/webpack` (both svgo copies, in `nuxt build`), `@nuxt/server` (launch-editor-middleware, loaded at server start) and `concurrently` (shell-quote, in `yarn dev`).
- **Locking tests**: no spec exercises these libraries, so the Jest suite can only prove nothing else moved. The baseline count is taken on untouched `dev` first.
- **11 storefronts**: Belgium, France, Germany, Global, Italy, Japan, Netherlands, Singapore, Spain, United Kingdom, and United States (`types/storefront/index.ts`). All markets share one build and one storefront image, so a broken build or server start would hit every market at once; a changed stylesheet would show in all markets. The CSS diff and the browser pass sample the UK home and product pages and one non-UK market.
- **Env mapping trap**: none. `LAUNCH_EDITOR` is set on the command line for the gate only and is not added to `nuxt.config.js` or any `.env`.

---

## 7. CMS / Env / Config Dependencies
| Dependency | Owner action | Fallback if missing |
| :--- | :--- | :--- |
| `.env` block for local storefront pages | The developer, once, per the Local Maps smoke limits note (the dev key has no Geocoding API, so maps are not part of the pass) | Skip pages that need the map; the checks cover home, product list, product page and cart |
| `sec-baseline` installed and matching its latest release | The developer (`/security-scan` hard gate) | None; the re-scan is mandatory |

---

## 8. Security / PII / GDPR
- **PII touched?** No. No customer data reaches svgo (build input is repository SVG), launch-editor (dev route) or shell-quote.
- **Analytics**: no tracking event change.
- **Cookies / consent**: not applicable.
- **Secrets**: no credential enters the client bundle. `LAUNCH_EDITOR` is a local environment variable for the gate only. Untraced: whether any customer input could reach either library, so severity stays MEDIUM (grill D5) and no more is claimed.

---

## 9. Verifier Loop, Locking Tests & QA Smoke Plan

### Red-Green Verifier Loop (`/implement-ticket`)
A lockfile change cannot be Red in a unit test, so the gates give the evidence, in this order:

1. **Baseline Green (untouched dev, worktree)**: `yarn install`, `yarn build`, `yarn test`, `yarn lint`. Record the warning list, the Jest count and keep the build output for the CSS diff.
2. **Red (re-scan before the change)**: `sec-baseline scan --target brompton-vsf` lists the dep:svgo, dep:launch-editor and dep:shell-quote findings.
3. **Green (the change)**: delete the five entries, `yarn install`, then check the lock diff.
4. **Regression**: rerun gates 3 to 7 on the branch.

### Gates (the verifier for this ticket)

| Gate | Command or check | Oracle | What it catches |
| :--- | :--- | :--- | :--- |
| 1. Worktree | `feature/BS-4043-*` cut from `origin/dev` after BS-4037 merges | `git status` clean | Working on the wrong base |
| 2. Lock diff | `git diff yarn.lock` | Only svgo (two), `sax`, `@trysound/sax` (removed), `launch-editor`, `launch-editor-middleware`, `shell-quote` and the second `picocolors` entry move. Any other moved package halts the work. `package.json` shows no change. | A silent move of a sibling contract's package |
| 3. Frozen lock | `yarn install --frozen-lockfile` | Exits 0 | A lock that CI would quietly rewrite |
| 4. Build | `yarn build` | Passes with the same warning list as the baseline | svgo 2.8.4 or 3.3.5 breaking `nuxt build` |
| 5. Jest and lint | `yarn test`, `yarn lint` | Jest count equals the baseline, lint exits 0 | Collateral change |
| 6. Re-scan | `sec-baseline scan --target brompton-vsf` | Every dep:svgo and dep:launch-editor finding, and the dep:shell-quote unit, is fixed | AC1 |
| 7a. Production boot | `yarn start` (`nuxt start`) with `NODE_ENV=production` | Starts with no module-load error; home and one product page return 200 | `launch-editor-middleware` failing at `server.js:11` |
| 7b. Dev boot | `yarn dev`; with `LAUNCH_EDITOR` set, call `/__open-in-editor?file=nuxt.config.js`, then a path that does not exist | `nuxt` and `middleware.js` both start under `concurrently`; the first call answers without a crash; the missing file answers without a crash (launch-editor 2.14.2 returns quietly, so the middleware sends an empty 200) | A module-load or route failure in launch-editor 2.14.2. It does not reach shell-quote: launch-editor calls `shellQuote.parse` only when Nuxt's `editor` option is set, and `nuxt.config.js` does not set it. The shell-quote move is checked by calling `parse`, `quote` and launch-editor's `guessEditor('code --wait')` directly on the branch |
| 7c. CSS diff | Compare the baseline and branch client CSS under `.nuxt/dist/client/` | No differences, or each difference explained | svgo changing inline SVG in emitted CSS |
| 7d. Browser pass | Home, product list, product page and cart, on UK and one other market | Icons and images render, no console error | Visible regressions |

> Test file naming and commands for this repository: `.spec.ts`, `yarn test`. No spec file is added or changed.

### Unit test cases to add or update

None. No spec file changes, because no application line changes and no test can fail on a lockfile edit. The oracle for each gate above comes from the acceptance criteria (AC1, AC2) and the grill decisions (D2, D3), not from the new versions' behaviour.

### QA smoke (human)
- [ ] AC1 (`source: ac`): "`sec-baseline scan --target brompton-vsf` lists every finding of dep:svgo, dep:launch-editor as fixed." Run the re-scan on the branch; the svgo and launch-editor units, and the shell-quote unit, show fixed.
- [ ] AC2 (`source: ac`): "The brompton-vsf build and unit tests pass." `yarn build` and `yarn test` pass with the baseline's warnings and Jest count.
- [ ] Production boot (`source: spec`): start the built output with `NODE_ENV=production`; home and a product page return 200.
- [ ] Dev boot (`source: spec`): `yarn dev`; `/__open-in-editor?file=nuxt.config.js` with `LAUNCH_EDITOR` set answers; a missing file answers without a crash (an empty 200 on launch-editor 2.14.2). Then check shell-quote 1.12.0 directly: `parse`, `quote` and `guessEditor('code --wait')` return the expected values.
- [ ] CSS diff (`source: spec`): baseline and branch client CSS are identical, or each difference is explained.
- [ ] Storefront pages (`source: spec`): home, list, product page and cart render icons and images on UK and one other market.
- [ ] Untouched regression (`source: spec`): after the merge of any sibling lock story, `yarn install` leaves every `C1` version intact.

### Postman (if API/payload changes)
Not applicable. No endpoint or payload changes.

---

## How to Defend This in Refinement
- **Why this approach**: Every parent range already allows the fixed versions, so deleting five lock entries is the smallest change that closes the scan units, with no pin and no `package.json` edit.
- **Alternatives rejected**: Fixing only svgo 2.8.0 (fails AC1 on the 3.2.0 copy, D1); holding launch-editor back to keep shell-quote 1.8.1 (runs launch-editor on a version it does not declare and leaves the P0 shell-quote unit open, D3); a global shell-quote pin (it adds a `package.json` line, and the refresh already lands on 1.12.0); leaving `launch-editor-middleware` alone (the floor would rest on review, D6).
- **Invariants protected**: `BS-4037#C1`, `BS-4038#C1`, `BS-4040#C1`, `BS-4042#C1` and `BS-4048#C1` versions and pins (section 2 points 1 to 7, gate 2), one lock entry per range, and no change to production customers.
