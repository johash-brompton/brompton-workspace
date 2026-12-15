# `BS-4037` — 9-Point AI-Agent Technical Spec (`agent-tech-spec.md`)

> **Audience**: AI agents (`/implement-ticket`, `/senior-review`) and developers who need exact file paths, line ranges, interfaces, and Red-Green verifier steps.
> **Not for Jira paste**: The Jira field copy lives in `jira-tech-analysis.md`.
> **Model Fit**: Tier Standard (single repository, two files, no checkout or payment code).

---

## 1. Executive Summary
- **Ticket**: `BS-4037` — [Security] - [brompton-vsf] Upgrade pbkdf2, cipher-base, elliptic, sha.js under crypto-browserify (P0)
- **Target Repository**: `brompton-vsf`
- **Verified Against**: branch `dev` @ commit `0a1b0d17` (fetched 2026-12-01; local `HEAD` `ac7eeea9` is the unrelated `feature/BS-3901-test-ride-desktop-layout`, so every citation was read with `git show origin/dev:<path>`)
- **Dev Total SPs**: `2.0` · **Complexity Tier**: `M`
- **Specification Basis**: Final Agreed Requirements (the two acceptance criteria in the Story Description, with deviations V1 and V2 decided by the developer in the grill)
- **One-sentence outcome**: The storefront build installs patched elliptic, pbkdf2, cipher-base and sha.js, so the next scan reports the four P0 fix units as fixed, and no page, journey or market behaves differently.

**Symptom → probable cause → fix target.** The company scan (`sec-baseline` run `20261108T162432Z`) reports old versions of four cryptography libraries in `brompton-vsf`. They arrive through webpack 4, the bundler inside Nuxt 2. webpack 4 ships `node-libs-browser`, a set of browser stand-ins for Node's built-in modules, and its stand-in for Node `crypto` is `crypto-browserify`. Three of the four are old only because nothing has refreshed their lock entries. elliptic is old because a Yarn `resolutions` pin holds it at 6.5.7. The fix target is that pin plus seven lock entries.

### AC deviations
- `V1`: The Story Description's Problem section says "`pbkdf2` 3.1.2 → 3.1.3 (P0, 2 findings)" and "`cipher-base` 1.0.4 → 1.0.5 (P0, 1 finding)". This spec installs pbkdf2 3.1.7 and cipher-base 1.0.7, the newest versions their ranges allow, which fix the same advisories without adding older second copies of create-hash and ripemd160. Risk accepted by the developer on 2026-12-01 (`manifest.json` `riskAcceptedBy`); security task, not routed to Product. Recorded on Jira through `decisions-fyi.md` item 1.
- `V2`: AC1 says "`sec-baseline scan --target brompton-vsf` lists every finding of dep:pbkdf2, dep:cipher-base, dep:elliptic, dep:sha.js as fixed." This spec clears every finding in the four P0 fix units. The separate P3 elliptic finding CVE-2025-14505 (`SB-3883f9461941`) stays listed because no fixed release exists, and it is recorded as residual risk. Risk accepted by the developer on 2026-12-01 (`manifest.json` `riskAcceptedBy`); security task, not routed to Product. Recorded on Jira through `decisions-fyi.md` item 2.

---

## 2. System Invariants & Cross-System Contracts

1. **A Yarn resolution freezes elliptic against any refresh.** The project uses Yarn 1 classic, so `resolutions` is the override mechanism, and the lock header carries the pin as its own key. Deleting the elliptic lock entry without changing the pin writes 6.5.7 straight back.
   - Evidence: `brompton-vsf` @ `0a1b0d17` — `package.json:94-114` (pin at `:110`), `yarn.lock:2` (`# yarn lockfile v1`), `yarn.lock:6534-6535`
2. **Yarn 1 reuses an existing lock entry and adds a second one for a range it cannot satisfy.** pbkdf2 3.1.7 asks for `ripemd160 ^2.0.3` and the patched releases bring to-buffer, which asks for `typed-array-buffer ^1.0.3`. The lock holds ripemd160 2.0.2 and typed-array-buffer 1.0.2, so a refresh that keeps those entries adds older copies beside the new ones. Grill D8 deletes them first.
   - Evidence: `brompton-vsf` @ `0a1b0d17` — `yarn.lock:12760-12761`, `:7812-7813`, `:14208-14209`; npm registry read 2026-12-01 (`.wiki/invariants/runtime-versions.md` Invariant 4)
3. **No application code imports these packages.** The only `crypto` imports are Node's built-in module in server middleware and one test. The libraries are reached only through webpack 4 → `node-libs-browser` → `crypto-browserify`.
   - Evidence: `brompton-vsf` @ `0a1b0d17` — `integrations/src/auth/utils.ts:1`, `integrations/src/service/northbeamService.ts:3`, `tests/unit/helpers/sha256-browser.spec.ts:2`; `yarn.lock:5805`, `:10647`
4. **One registry host for these packages.** Every affected lock entry resolves from `registry.yarnpkg.com`. Only the two `@vsf-enterprise` packages use `registrynpm.storefrontcloud.io`, through `.npmrc:1`.
   - Evidence: `brompton-vsf` @ `0a1b0d17` — `yarn.lock:3618`, `:3636`, `.npmrc:1`
5. **Nothing in CI freezes the lockfile.** The Docker images and every workflow install without `--frozen-lockfile`, so a lock gap is filled silently at build time. The committed lock has to be correct on its own.
   - Evidence: `brompton-vsf` @ `0a1b0d17` — `.vuestorefrontcloud/docker/Dockerfile:168`, `api.Dockerfile:134`, `.github/workflows/jest.yml:26`, `eslint.yml:27`, `middleware-tests.yml:27`
6. **Node 22 everywhere.** `engines` asks for `>=22`, both Dockerfiles start `FROM node:22`, and every workflow sets `node-version` 22.
   - Evidence: `brompton-vsf` @ `0a1b0d17` — `package.json:5-7`, `.vuestorefrontcloud/docker/Dockerfile:1`, `.github/workflows/jest.yml:15`

---

## 3. Implementation Approach (Ponytail Minimalism Ladder)

| Rung | Finding |
| :--- | :--- |
| 1. History & Sibling Check | The elliptic pin was added in `f8aeb9b9` (BSD-48/BC-383, 23 Sep 2024). No ADR covers dependency refreshes. BS-4055 plans a jsPDF dependency in the same lockfile, so this story provides contract C1. |
| 2. Wiki → Graph → Code | `.wiki/invariants/runtime-versions.md` Invariant 4 maps the chain. Its line citations were re-read at `0a1b0d17` by `codebase-navigator`; one Dockerfile path was corrected in the wiki. Graphify does not see `yarn.lock` or `resolutions`, so both were read directly. |
| 3. Existing Composable / Service | Not applicable. No application code changes. |
| 4. Platform Native | Yarn 1 resolves a deleted lock entry to the newest version inside the requested range, so deleting entries and running `yarn install` refreshes them without new overrides. |
| 5. Installed Package | The existing `resolutions` block already controls elliptic. The parents' ranges (`pbkdf2@^3.0.3`, `cipher-base@^1.0.0`, `sha.js@^2.4.0`) already allow the fixed versions. |
| 6. Minimal Extension | Change one `resolutions` value. No new `resolutions` entry. |
| 7. New Logic (only if needed) | None. |

**Chosen approach**: The pin at `package.json:110` is the only thing holding elliptic at 6.5.7, so it moves to 6.6.1 (grill D1). The other three packages are old only because their lock entries were written when those versions were current. Deleting the seven entries named in grill D8 lets Yarn pick one new version for each, inside the ranges the parents already declare, so the build installs the patched releases and the lockfile gains only to-buffer and isarray. No page imports these libraries directly, and static evidence says webpack does not put them in the client bundle, so customers should see no change. Gate 4 proves the bundle claim on a real build.

The work happens in a separate worktree so the developer's other checkouts stay untouched (grill D7):

```bash
# from the brompton-vsf clone; the agent creates the branch and commits nothing
git fetch --all --prune
git worktree add ../brompton-vsf-bs4037 -b feature/BS-4037-crypto-browserify-upgrade origin/dev
cd ../brompton-vsf-bs4037
yarn install            # baseline install on untouched origin/dev
yarn build && yarn test # baseline: record warnings and the Jest pass count
```

After the baseline, the change itself:

```bash
# 1. package.json:110  "elliptic": "6.5.7"  ->  "elliptic": "6.6.1"
# 2. delete these seven yarn.lock entries (header line plus its indented block):
#    elliptic (pin key 6.5.7), elliptic@^6.5.3, elliptic@^6.5.4   (:6534)
#    pbkdf2@^3.0.3                                       (:11224)
#    cipher-base@^1.0.0, cipher-base@^1.0.1, cipher-base@^1.0.3 (:5214)
#    sha.js@^2.4.0, sha.js@^2.4.8                        (:13098)
#    ripemd160@^2.0.0, ripemd160@^2.0.1                  (:12760)
#    hash-base@^3.0.0                                    (:7812)
#    typed-array-buffer@^1.0.1                           (:14208)
yarn install
git diff --stat
git diff yarn.lock
```

---

## 4. Exact Files to Modify & Create

### Modify
| File | Change | Preserve |
| :--- | :--- | :--- |
| `` `package.json` `` | In `resolutions` (`:94-114`), change `"elliptic": "6.5.7"` at `:110` to `"elliptic": "6.6.1"`. | Every other `resolutions` entry (`braces`, `body-parser`, `axios`, `micromatch` and the rest), `engines` (`:5-7`), the `build` script (`:14`), the `test` script (`:22`), `dependencies` and `devDependencies`. |
| `` `yarn.lock` `` | Delete the entries at `:6534`, `:11224`, `:5214`, `:13098`, `:12760`, `:7812` and `:14208`, then let `yarn install` rewrite them as elliptic 6.6.1, pbkdf2 3.1.7, cipher-base 1.0.7, sha.js 2.4.12, ripemd160 2.0.3, hash-base 3.1.2 and typed-array-buffer 1.0.3, each as one entry. Accept new entries for to-buffer and isarray. | Every other lock entry, including create-hash 1.2.0 (`:5732`), create-hmac 1.1.7 (`:5743`), browserify-sign 4.2.2 (`:4833`), crypto-browserify 3.12.0 (`:5805`), es-abstract 1.22.4 (`:6647`), and the two `registrynpm.storefrontcloud.io` entries (`:3618`, `:3636`). |

Current pin at `origin/dev` (`package.json:94-114`, trimmed):

```json
"resolutions": {
    ...
    "braces": "3.0.3",
    "elliptic": "6.5.7",
    "body-parser": "1.20.3",
    "axios": "0.28.0",
    "micromatch": "4.0.8"
  },
```

Current lock entries at `origin/dev` (header lines and versions; the elliptic header's first key is the `resolutions` pin, written here as `elliptic (pin key 6.5.7)`):

```text
5214  cipher-base@^1.0.0, cipher-base@^1.0.1, cipher-base@^1.0.3:   version "1.0.4"
6534  elliptic (pin key 6.5.7), elliptic@^6.5.3, elliptic@^6.5.4:   version "6.5.7"
7812  hash-base@^3.0.0:                                               version "3.1.0"
11224 pbkdf2@^3.0.3:                                                  version "3.1.2"
12760 ripemd160@^2.0.0, ripemd160@^2.0.1:                             version "2.0.2"
13098 sha.js@^2.4.0, sha.js@^2.4.8:                                   version "2.4.11"
14208 typed-array-buffer@^1.0.1:                                      version "1.0.2"
```

**Implementation note (`/implement-ticket`, 2026-12-01).** The refresh landed every target version above with one lock entry each. isarray was not added, because the existing `isarray@^2.0.5` entry (`yarn.lock:8547`) already satisfies to-buffer. The diff is wider than this table, though. typed-array-buffer 1.0.3 asks for `call-bound` and `is-typed-array ^1.1.14`, and those pull newer copies of small `ljharb` helper packages. So the lock also gains six new packages (call-bind-apply-helpers 1.0.2, call-bound 1.0.4, dunder-proto 1.0.1, es-object-atoms 1.1.2, get-proto 1.0.1, math-intrinsics 1.1.0). It also gains a second, newer entry beside an unchanged older one for ten more: call-bind 1.0.9, es-define-property 1.0.1, for-each 0.3.5, get-intrinsic 1.3.0, gopd 1.2.0, has-symbols 1.1.0, hasown 2.0.4, is-typed-array 1.1.15, set-function-length 1.2.2 and which-typed-array 1.1.24. Every one of them traces back to to-buffer → typed-array-buffer 1.0.3, and every one resolves from `registry.yarnpkg.com`. No package that was already in the lock changed version. Gate 1 asked for these to be reported before continuing: they are listed in `pr-and-qa-handover.md`. Accepted by the developer (Johash Perera) on 2026-12-01, with the ten second copies kept rather than deduplicated, so existing users stay on their current versions (`grill-log.md` D10).

### Leave these files unchanged
`nuxt.config.js`, `jest.config.js`, `.npmrc`, `.vuestorefrontcloud/docker/Dockerfile`, `.vuestorefrontcloud/docker/api.Dockerfile`, every file under `.github/workflows/`, `integrations/package-lock.json`, and all application source.

### Key contracts (interfaces, `ssrRef` keys, env mappings)
- `resolutions.elliptic` — `package.json:110`
- `node-libs-browser@^2.2.1` → `crypto-browserify@^3.11.0` — `yarn.lock:10647`, `:5805`
- `crypto-browserify` → `pbkdf2 ^3.0.3`, `browserify-sign ^4.0.0` — `yarn.lock:5817`; `browserify-sign` → `elliptic ^6.5.4` — `:4842`

### Cross-story contracts

| ID | Provides | Consumers | Contract |
| :--- | :--- | :--- | :--- |
| C1 | The patched crypto-browserify versions in `brompton-vsf/yarn.lock` and the elliptic pin in `brompton-vsf/package.json` `resolutions` | BS-4055, BS-4038, BS-4040, BS-4042, BS-4043, BS-4044, BS-4048 | After BS-4037 merges, every later change to `brompton-vsf/yarn.lock` or `package.json` keeps `resolutions.elliptic` at 6.6.1 or later and resolves pbkdf2 at 3.1.7 or later, cipher-base at 1.0.7 or later and sha.js at 2.4.12 or later, each with one lock entry. A branch that settles a lock conflict by taking its own side brings back the P0 findings in the dep:pbkdf2, dep:cipher-base, dep:sha.js and dep:elliptic fix units. Whoever merges second reruns `yarn install` and checks those four versions. |

---

## 5. Technical Blockers & Story Dependencies
| Item | Status | Impact |
| :--- | :--- | :--- |
| Sign-off on V1 and V2 | Risk accepted by the developer on 2026-12-01 (`riskAcceptedBy`); not routed to Product | The Jira note in `decisions-fyi.md` records the acceptance and asks for no reply. |
| DevOps told about the `yarn.lock` change | Due when the PR opens | `yarn.lock` is a shared path under the provisional ownership map. Every package stays on `registry.yarnpkg.com`, so DevOps is told, not asked (Section 7). |
| BS-4055 jsPDF dependency in the same lockfile | Not started in code | Possible text conflict in `yarn.lock`. Contract C1 tells BS-4055 what to keep. |
| CVE-2025-14505 in elliptic has no fixed release | Known, accepted by the developer (grill D3) | Stays listed as a P3 finding after the change (V2). The elliptic pin moves when elliptic ships a fix. |
| to-buffer chain on Node 22 | Unproven until gates 2 and 3 | If the build or Jest fails, stop and diagnose before any further edit (Fail Loud). |

---

## 6. Blast Radius & 11 Storefronts
- **Shared callers**: none in application code. In the lockfile, elliptic is used by browserify-sign (`yarn.lock:4842`) and create-ecdh (`:5730`). pbkdf2 is used by crypto-browserify (`:5817`) and parse-asn1 (`:11087`). cipher-base is used by browserify-aes, browserify-cipher, create-hash and create-hmac. sha.js and ripemd160 are used by create-hash, create-hmac and pbkdf2. hash-base is used by md5.js and ripemd160. typed-array-buffer's only current user, es-abstract (`:6687`), sits outside the crypto chain and moves from 1.0.2 to 1.0.3 with it.
- **Locking tests**: the full Jest suite (`package.json:22`, `jest.config.js`). No spec targets these packages and `jest.config.js:2-6` maps no crypto module, so the suite proves the toolchain still loads, not that the libraries behave the same. The build and the bundle search carry the rest.
- **11 storefronts**: Belgium, France, Germany, Global, Italy, Japan, Netherlands, Singapore, Spain, United Kingdom, and United States (`types/storefront/index.ts`).
  - All eleven markets share one `yarn install` and one `yarn build` (`.vuestorefrontcloud/docker/Dockerfile:168`), so a regression in the crypto chain would reach every market at once and no market behaves differently. The smoke test samples UK and DE: UK as the default English storefront and DE as a second language and channel on the same bundle.
- **Env mapping trap**: none. No `NUXT_ENV_*` variable is read or added.

---

## 7. CMS / Env / Config Dependencies
| Dependency | Owner action | Fallback if missing |
| :--- | :--- | :--- |
| DevOps told about `yarn.lock` (shared path, `registry-host` content rule) | The developer tells DevOps when the PR opens and records `askedOn` in `manifest.json` `devops`. | Nothing waits on approval, because no package changes registry host. If DevOps objects, the PR waits for their reply. |
| `registry.yarnpkg.com` serving elliptic 6.6.1, pbkdf2 3.1.7, cipher-base 1.0.7, sha.js 2.4.12, ripemd160 2.0.3, hash-base 3.1.2, typed-array-buffer 1.0.3, to-buffer | None; the public registry serves them (npm registry read 2026-12-01). | If `yarn install` cannot fetch one, stop and report it. |

---

## 8. Security / PII / GDPR
- **Advisory claims**: The dep:elliptic P0 unit holds GHSA-vjh7-7g9h-fjfh (`SB-9a0d417fb16a`, fixed in 6.6.1), where a malformed signing input can leak a private key. CVE-2024-48948 (`SB-471150f320c2`, P3, fixed in 6.6.0) also closes with the pin. pbkdf2, cipher-base and sha.js carry advisories where crafted input produces wrong or predictable hashes. CVE-2025-14505 (`SB-3883f9461941`, P3, key handling) has no fix in any elliptic release; 6.6.1 (2024-11-13) is the latest. Source: `brompton-vsf/.sec-baseline/runs/20261108T162432Z/raw/trivy/trivy.json` and `report.json`.
- **Exposure at `0a1b0d17`**: no application code calls these libraries (Section 2, invariant 3). `nuxt.config.js:305-308` sets no crypto alias and no webpack `node` option, no package in `dependencies` requires `crypto`, and the client plugins under `integrations/dist/*/nuxt/plugin.js` require only `@vue-storefront/core`. So the code most likely runs only inside webpack at build time. Gate 4 proves or disproves this; if it finds the libraries in the client bundle, Severity moves from MEDIUM to HIGH (grill D5).
  > [!contradicted] Gate 4 found the libraries in the client bundle on the untouched baseline build (`.nuxt/dist/client/911ef95.js` and `be20fc9.modern.js` inline crypto-browserify, pbkdf2 and elliptic 6.5.7's `package.json`). After the change the same chunks carry elliptic 6.6.1. Severity is now HIGH. Cause: value imports of `COOKIE_KEY_CART_ID` (`composables/useCart/index.ts`) and `CartIncludeEnum` (`composables/useCart/helpers/index.ts`) bundle `@vsf-enterprise/bigcommerce-api`, whose `lib/index.es.js:1` imports `jsonwebtoken` → jws → jwa → Node `crypto`. The JWT code reads `req.cookies` and is most likely never called in the browser. `/implement-ticket` (2026-12-01)
- **PII touched?** No.
- **Analytics**: Not applicable; no analytics event changes.
- **Cookies / consent**: Not applicable.
- **Secrets**: None added or moved.

---

## 9. Verifier Loop, Locking Tests & QA Smoke Plan

### Red-Green Verifier Loop (`/implement-ticket`)
A dependency refresh has no behaviour to write a failing unit test against, so the scan plays Red and Green, and the six gates from grill D7 replace the mutant check. Every gate runs in the worktree from Section 3, and any failure stops the work before a PR exists.
1. **Baseline Green**: On untouched `origin/dev` in the worktree, run `yarn install`, `yarn build` and `yarn test`. Record build warnings, the Jest pass count, and the gate 4 search result.
2. **Red**: Confirm the existing scan run `20261108T162432Z` lists the four P0 fix units (or rerun `sec-baseline scan --target brompton-vsf` on the baseline).
3. **Green**: Make the Section 4 change, then run gates 1 to 6 below in order.
4. **Regression**: Gates 3 and 5 compare with the baseline.

**The six gates (grill D7):**
1. **Lock diff**: `git diff --stat` shows only `package.json` and `yarn.lock`. The `yarn.lock` diff changes only elliptic, pbkdf2, cipher-base, sha.js, ripemd160, hash-base and typed-array-buffer, and adds only to-buffer and isarray (plus any dependency of to-buffer that the diff names, which must also be reported before continuing). Any other moved package stops the work.
2. **Build**: `yarn build` passes on Node 22 with no warning the baseline did not have.
3. **Jest**: `yarn test` passes with the same pass count as the baseline.
4. **Client bundle search**: run the search below before and after. The expected result is no match in either run.
5. **Runtime smoke**: start the built app locally; home, a product page, cart, checkout start, store finder and the test ride form load on UK and DE with no new browser console or server-log errors.
6. **Re-scan**: `sec-baseline scan --target brompton-vsf` on the worktree lists every finding in dep:pbkdf2, dep:cipher-base, dep:sha.js and dep:elliptic as fixed, and CVE-2025-14505 as the only remaining elliptic finding.

```bash
# gate 4: run after each yarn build (legacy and modern client bundles)
grep -rlE "elliptic|pbkdf2|browserify-sign" .nuxt/dist/client/ || echo "no match"
```

### Unit test cases to add or update

No unit test is added. A lockfile change cannot make a spec fail, so the checks below take the place of the test table.

| Spec file | Scenario and exact input | Oracle | Target mutant killed |
| :--- | :--- | :--- | :--- |
| `` `sec-baseline scan --target brompton-vsf` `` | Scan of the worktree after the change | Every finding in the dep:pbkdf2, dep:cipher-base, dep:sha.js and dep:elliptic fix units is fixed; only CVE-2025-14505 remains for elliptic (AC1, V2) | Leaving `package.json:110` at 6.5.7 writes elliptic 6.5.7 back and keeps `SB-9a0d417fb16a` open |
| `` `yarn.lock` `` diff review | `git diff yarn.lock` after `yarn install` | One lock entry each for ripemd160, hash-base and typed-array-buffer (grill D8) | Skipping the deletion of `:12760`, `:7812` or `:14208` leaves a second, older entry beside the new one |
| `` `yarn build` and `yarn test` `` | Run on Node 22 after the change | Build passes with no new warnings; Jest pass count equals the baseline (AC2) | A to-buffer or typed-array-buffer incompatibility on Node 22 fails the build or a spec |

### QA smoke (human)
- [ ] AC1 (`source: ac`): "`sec-baseline scan --target brompton-vsf` lists every finding of dep:pbkdf2, dep:cipher-base, dep:elliptic, dep:sha.js as fixed." Run the scan on the merged branch; every finding in those four fix units is listed as fixed, and CVE-2025-14505 is the only elliptic finding left (V2).
- [ ] AC2 (`source: ac`): "The brompton-vsf build and unit tests pass." The PR's Jest workflow passes, and the UAT deploy builds.
- [ ] Happy path (`source: spec`): on UAT, home, a product page, cart, checkout start, store finder and the test ride form load on UK and DE.
- [ ] Negative / edge (`source: spec`): the browser console on those pages shows no new module-load or `Buffer` errors.
- [ ] Untouched regression (`source: spec`): checkout start on UK still reaches the payment step.

### Postman (if API/payload changes)
- Not applicable. No endpoint or payload changes.

---

## How to Defend This in Refinement
- **Why this approach**: One pin holds elliptic back, and the other three libraries are only old because their lock entries were never refreshed. Moving the pin and deleting seven lock entries lets Yarn pick the patched releases inside ranges the parents already allow, so no application code and no new override is involved.
- **Alternatives rejected**: The exact versions the ticket names (pbkdf2 3.1.3, cipher-base 1.0.5) would pull in older second copies of create-hash and ripemd160. `yarn upgrade` on packages we do not depend on directly is unreliable in Yarn 1 and can move more than intended. Upgrading Nuxt or webpack to drop `node-libs-browser` is far too large for a security patch.
- **Invariants protected**:
  - The elliptic pin stays the one place that controls elliptic (§2.1).
  - Each package keeps one lock entry (§2.2).
  - No application code changes (§2.3).
  - Every package stays on `registry.yarnpkg.com` (§2.4).
  - The committed lock is reviewed by hand because CI does not freeze it (§2.5).
