# `BS-4038` — 9-Point AI-Agent Technical Spec (`agent-tech-spec.md`)

> **Audience**: AI agents (`/implement-ticket`, `/senior-review`) and developers who need exact file paths, line ranges, interfaces, and Red-Green verifier steps.
> **Not for Jira paste**: The Jira field copy lives in `jira-tech-analysis.md`.
> **Model Fit**: Tier Standard (single repository, two files, no checkout or payment code changed; the API middleware carries checkout traffic, so gates 4 and 5 are mandatory).

---

## 1. Executive Summary
- **Ticket**: `BS-4038` — [Security] - [brompton-vsf] Upgrade proxy-addr, path-to-regexp, body-parser under express (P0)
- **Target Repository**: `brompton-vsf`
- **Verified Against**: branch `dev` @ commit `0a1b0d17` (fetched 2026-12-01; local `HEAD` `ac7eeea9` is the unrelated `feature/BS-3901-test-ride-desktop-layout`, so every citation was read with `git show origin/dev:<path>`). Post-merge line numbers for `yarn.lock` come from BS-4037's branch `feature/BS-4037-crypto-browserify-upgrade` @ `7e1a70d2` (PR #1835, open), which this story builds on.
- **Dev Total SPs**: `1` · **Complexity Tier**: `S`
- **Specification Basis**: Final Agreed Requirements (the two acceptance criteria in the Story Description, with decisions D1 to D8 settled by the developer in the grill on 2026-12-01)
- **One-sentence outcome**: The API middleware installs body-parser 1.20.9, path-to-regexp 0.1.13 and proxy-addr 2.0.8 under the unchanged express 4.18.2, so the next scan reports the three fix units as fixed and no API call, page or market behaves differently.

**Symptom → probable cause → fix target.** The company scan (`sec-baseline` run `20261108T162432Z`) reports proxy-addr 2.0.7 (one P0), path-to-regexp 0.1.7 (three P1) and body-parser 1.20.3 (one P1) in `brompton-vsf`. All three are dependencies of express 4.18.2, which our API middleware runs through `@vue-storefront/middleware` 4.2.0. express asks for path-to-regexp and body-parser by exact version, and a `resolutions` pin overrides body-parser to 1.20.3, so only proxy-addr can move with a plain refresh. The fix target is the body-parser pin, a new path-to-regexp pin, and three lock entries.

### AC deviations
None. The build follows every acceptance criterion as written. The express and qs findings that stay open (grill D3) belong to no fix unit AC1 names.

---

## 2. System Invariants & Cross-System Contracts

1. **express asks for two of the three packages by exact version.** A lock refresh cannot move path-to-regexp or body-parser; only a Yarn 1 `resolutions` entry can. proxy-addr is asked as `~2.0.7`, which already allows 2.0.8.
   - Evidence: `brompton-vsf` @ `0a1b0d17` — `yarn.lock:6968-6969` (express 4.18.2), `:6975` (`body-parser "1.20.1"`), `:6992` (`path-to-regexp "0.1.7"`), `:6993` (`proxy-addr "~2.0.7"`)
2. **Each package has exactly one requester and one lock entry.** express is the only requester of all three, and there is no second major of path-to-regexp in the lock, so a flat `resolutions` key forces nothing onto another package today.
   - Evidence: `brompton-vsf` @ `0a1b0d17` — `yarn.lock:4720-4721` (`body-parser@1.20.1, body-parser@1.20.3`), `:11209-11210` (`path-to-regexp@0.1.7`, the only header), `:12243-12244` (`proxy-addr@~2.0.7`)
3. **express must stay on 4.x.** `middleware.js` finds the CORS layer in `app._router.stack`, which only express 4 has. A missing layer throws a `TypeError` at startup.
   - Evidence: `brompton-vsf` @ `0a1b0d17` — `middleware.js:13-20`
4. **The code runs on every API request.** `@vue-storefront/middleware` 4.2.0 parses every body with `express.json()` (body-parser) and matches every call against `/:integrationName/:extensionName?/:functionName` (path-to-regexp). It also serves `GET /healthz`.
   - Evidence: `brompton-vsf` local `node_modules/@vue-storefront/middleware/lib/index.cjs.js:342`, `:367-371` (version 4.2.0, matching `yarn.lock:3663-3664` @ `0a1b0d17`); `.vuestorefrontcloud/docker/api.Dockerfile:138` (`ENTRYPOINT ["node", "middleware.js"]`)
5. **Nothing sets `trust proxy`.** proxy-addr only does work when express trusts a proxy, so the P0 path is probably unreachable today. This is inferred from an empty `git grep`, not tested.
   - Evidence: `brompton-vsf` @ `0a1b0d17` — `git grep -nE "trust proxy|trustProxy"` (no hits outside `yarn.lock`)
6. **Root Jest never loads express; the integrations suites do.** `jest.config.js:21-25` matches only components, pages and `tests/unit`. The 22 `integrations/test/*.integration.test.ts` suites call `createServer` and send real requests through supertest, and CI runs them with `yarn coverage`.
   - Evidence: `brompton-vsf` @ `0a1b0d17` — `jest.config.js:21-25`, `integrations/test/resetPassword.integration.test.ts:26-37`, `integrations/package.json:14`, `:24`, `.github/workflows/middleware-tests.yml:36-38`
7. **Nothing freezes the lockfile in CI or Docker.** Both install with `--update-checksums` and no `--frozen-lockfile`, so the committed lock has to be right on its own.
   - Evidence: `brompton-vsf` @ `0a1b0d17` — `.vuestorefrontcloud/docker/api.Dockerfile:134`, `.github/workflows/middleware-tests.yml:26-27`
8. **The storefront container does not run express.** The Nuxt server uses connect and serve-static; `nuxt.config.js:61-63` registers only `server-middleware/bot-blocker.js`. `plugins/body-parser.js` requires body-parser and express but nothing registers it (grill D8).
   - Evidence: `brompton-vsf` @ `0a1b0d17` — `nuxt.config.js:61-63`, `plugins/body-parser.js:1-5`

---

## 3. Implementation Approach (Ponytail Minimalism Ladder)

| Rung | Finding |
| :--- | :--- |
| 1. History & Sibling Check | BS-4037 (PR #1835, open) moves the elliptic pin on the line above and rewrites the same lockfile; this story consumes its contract `BS-4037#C1` and lands after it (grill D5, D6). BS-4040 edits the same two files with no forced order (BS-4040 grill D6), so this story consumes `BS-4040#C1` too. BS-4055 plans a jsPDF dependency in the same lockfile, so this story provides C1. |
| 2. Wiki → Graph → Code | No wiki page maps the express subtree. Graphify does not see `yarn.lock` or `resolutions`, so both were read directly at `0a1b0d17` by `codebase-navigator` and `blast-radius-auditor`. |
| 3. Existing Composable / Service | Not applicable. No application code changes. |
| 4. Platform Native | Yarn 1 resolves a deleted lock entry to the newest version its range allows, which moves proxy-addr to 2.0.8 with no override. |
| 5. Installed Package | The existing `resolutions` block already controls body-parser; its value moves. |
| 6. Minimal Extension | One new flat `resolutions` key, `"path-to-regexp": "0.1.13"`, as the ticket's own proposed fix suggests (grill D1). |
| 7. New Logic (only if needed) | None. |

**Chosen approach**: express 4.18.2 stays, because refreshing it to 4.22.3 would move about eleven packages in the live API server, one of them across a major release (grill D1). The body-parser pin moves from 1.20.3 to 1.20.9, since removing it would hand body-parser back to express's vulnerable exact request (grill D2). A new path-to-regexp pin replaces express's exact 0.1.7 request with 0.1.13, and deleting the proxy-addr lock entry lets Yarn pick 2.0.8 inside `~2.0.7`. body-parser 1.20.9 asks for newer qs, raw-body and http-errors ranges than the copies express uses, so those arrive as second lock entries inside body-parser's own subtree. Customers should see nothing: the same routes match and the same bodies parse, and gates 4 and 5 prove that on the real server.

The work happens in a separate worktree cut from `dev` after BS-4037 merges (grill D4, D5):

```bash
# from the brompton-vsf clone, once BS-4037 is on dev; the agent creates the branch and commits nothing
git fetch --all --prune
git worktree add ../brompton-vsf-bs4038 -b feature/BS-4038-express-subtree-upgrade origin/dev
cd ../brompton-vsf-bs4038
yarn install && yarn build && yarn test                # baseline: build warnings, root Jest count
(cd integrations && yarn install && yarn coverage)     # baseline: integrations suite count

# the change
# 1. package.json:111  "body-parser": "1.20.3"  ->  "body-parser": "1.20.9"
# 2. package.json: add "path-to-regexp": "0.1.13" as the last entry, after "micromatch" (:113) or after "sharp" if BS-4040 is on dev, with a comma after the entry before it
# 3. delete these three yarn.lock entries (header line plus its indented block):
#    body-parser (keys 1.20.1, 1.20.3)   (dev after BS-4037 :4720)
#    path-to-regexp (key 0.1.7)          (:11318)
#    proxy-addr (key ~2.0.7)             (:12353)
yarn install
git diff --stat
git diff yarn.lock
```

---

## 4. Exact Files to Modify & Create

### Modify
| File | Change | Preserve |
| :--- | :--- | :--- |
| `` `package.json` `` | In `resolutions` (`:94-114`), change `"body-parser": "1.20.3"` at `:111` to `"body-parser": "1.20.9"`, and add `"path-to-regexp": "0.1.13"` as the last entry, after `"micromatch": "4.0.8"` (`:113`), or after the sharp pin when BS-4040 is already on `dev`. | `resolutions.elliptic` at `:110` (BS-4037#C1), `resolutions.sharp` when BS-4040 is on the base (BS-4040#C1), every other `resolutions` entry, `engines` (`:5-7`), the `build` (`:14`) and `test` (`:22`) scripts, `dependencies` (including `@vue-storefront/middleware` at `:70`) and `devDependencies`. |
| `` `yarn.lock` `` | Delete the body-parser, path-to-regexp and proxy-addr entries (`:4720`, `:11209`, `:12243` @ `0a1b0d17`; `:4720`, `:11318`, `:12353` on BS-4037's branch), then let `yarn install` rewrite them as body-parser 1.20.9 (key `body-parser@1.20.1, body-parser@1.20.9`), path-to-regexp 0.1.13 and proxy-addr 2.0.8. Accept new entries for qs `~6.16.0`, raw-body `~2.5.3`, http-errors `~2.0.1`, statuses `~2.0.2`, side-channel `^1.1.1` and their own helpers. | express 4.18.2 (`:6968`), qs 6.11.0 (`:12373`), qs 6.13.0 (`:12380`), raw-body 2.5.2 (`:12457`), http-errors 2.0.0 (`:7997`), statuses 2.0.1 (`:13415`), send 0.18.0 (`:12983`), the crypto versions from BS-4037#C1, sharp 0.35.6 or later, node-forge 1.4.4 or later and the `@img/sharp-linux-x64` and `@img/sharp-libvips-linux-x64` entries when BS-4040 is on the base (BS-4040#C1), and every other lock entry. |

Current pins at `origin/dev` (`package.json:94-114`, trimmed):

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

Current lock entries at `origin/dev` `0a1b0d17` (header keys shown as `name (keys)` instead of `name@range`; express's own requests indented):

```text
4720   body-parser (keys 1.20.1, 1.20.3):          version "1.20.3"
6968   express (keys ^4.17.1, ^4.18.1):             version "4.18.2"
6975       body-parser "1.20.1"          (exact; only lock requester of body-parser)
6992       path-to-regexp "0.1.7"        (exact)
6993       proxy-addr "~2.0.7"           (range already allows 2.0.8)
11209  path-to-regexp (key 0.1.7):                  version "0.1.7"   (single copy)
12243  proxy-addr (key ~2.0.7):                     version "2.0.7"
```

The API middleware entry point that runs this code:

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

The routes and body parser that `createServer` registers:

```javascript
// node_modules/@vue-storefront/middleware/lib/index.cjs.js:342, 367-371 (version 4.2.0)
app.use(express__default["default"].json(options.bodyParser));
app.post("/:integrationName/:extensionName?/:functionName", prepareApiFunction(integrations), prepareErrorHandler(integrations), prepareArguments, callApiFunction);
app.get("/:integrationName/:extensionName?/:functionName", prepareApiFunction(integrations), prepareErrorHandler(integrations), prepareArguments, callApiFunction);
app.get("/healthz", (_req, res) => {
    res.end("ok");
});
```

### Leave these files unchanged
`middleware.js`, `middleware.config.js`, `nuxt.config.js`, `jest.config.js`, `plugins/body-parser.js`, `.npmrc`, `.vuestorefrontcloud/docker/Dockerfile`, `.vuestorefrontcloud/docker/api.Dockerfile`, every file under `.github/workflows/`, `integrations/package.json`, and all application source.

### Key contracts (interfaces, `ssrRef` keys, env mappings)
- `resolutions["body-parser"]` — `package.json:111`
- `resolutions["path-to-regexp"]` — new, after the last `resolutions` entry (`package.json:113`, or the sharp pin when BS-4040 is on `dev`)
- `MIDDLEWARE_ALLOWED_ORIGINS` (comma-separated CORS origins, not a `NUXT_ENV_*` variable) — `middleware.js:11`, `.vuestorefrontcloud/docker/api.Dockerfile:36`, `:96`
- Consumes `BS-4037#C1` (crypto versions and the elliptic pin in the same two files).
- Consumes `BS-4040#C1` (sharp and node-forge versions, the sharp pin and the two `@img/*` linux-x64 entries in the same two files).

### Cross-story contracts

| ID | Provides | Consumers | Contract |
| :--- | :--- | :--- | :--- |
| C1 | The patched express dependencies in `brompton-vsf/yarn.lock` and the body-parser and path-to-regexp pins in `brompton-vsf/package.json` `resolutions` | BS-4055, BS-4040, BS-4042, BS-4043, BS-4044, BS-4048 | After BS-4038 merges, every later change to `brompton-vsf/yarn.lock` or `package.json` keeps `resolutions["body-parser"]` at 1.20.9 or later and `resolutions["path-to-regexp"]` at 0.1.13 or later (0.1.x line), and resolves proxy-addr at 2.0.8 or later, each with one lock entry. A branch that settles a lock conflict by taking its own side brings back the P0 and P1 findings in the dep:proxy-addr, dep:path-to-regexp and dep:body-parser fix units. Whoever merges second reruns `yarn install` and checks those three versions. |

---

## 5. Technical Blockers & Story Dependencies
| Item | Status | Impact |
| :--- | :--- | :--- |
| BS-4037 merged to `dev` (`BS-4037#C1`) | Open: PR #1835 at `7e1a70d2`, not merged | Blocks the start of implementation (grill D5). The worktree is cut from `dev` after the merge, and gate 1 confirms elliptic 6.6.1, pbkdf2 3.1.7, cipher-base 1.0.7 and sha.js 2.4.12 are unchanged. |
| DevOps told about the `yarn.lock` change | Due when the PR opens | `yarn.lock` is a shared path under the provisional ownership map. Every package stays on `registry.yarnpkg.com`, so DevOps is told, not asked (Section 7). |
| express 4.18.2 with path-to-regexp 0.1.13 and body-parser 1.20.9 | Unproven until gates 4 and 5 | No upstream release ships this pairing. A failure stops the work before a PR exists (Fail Loud), and the express 4.22.3 refresh follow-up takes over. |
| BS-4040 (`BS-4040#C1`) | Spec written, no branch yet | No forced order (BS-4040 grill D6). Whichever story merges second reruns `yarn install` and checks the other's versions; the path-to-regexp pin goes after whichever entry is last. If BS-4038 merges second, gate 1 confirms the two `@img/*` linux-x64 entries survive a `yarn install` run on Windows, which BS-4040 has not yet proven. |
| BS-4055 jsPDF dependency in the same lockfile | Not started in code | Possible text conflict in `yarn.lock`. Contract C1 tells BS-4055 what to keep. |
| Residual express and qs findings | Accepted by the developer (grill D3) | express `SB-c9f12ad3666d` (P2), `SB-24e774e2fd18` (P3) and four qs P2 findings on express's qs 6.11.0 stay listed. A follow-up ticket covers the express 4.22.3 refresh. |

---

## 6. Blast Radius & 11 Storefronts
- **Shared callers**: express is reached through `@vue-storefront/middleware` 4.2.0 (`yarn.lock:3663`, runtime dependency at `package.json:70`), `@vue-storefront/core` (`:3648`) and `@lhci/cli` (`:2340`, dev only). All resolve to the one express 4.18.2 entry. Only the API middleware container runs express at runtime; `integrations/src` imports `Request` from express as a type only (`integrations/src/adyen/adyenService.ts:2`, `integrations/src/verification/verificationService.ts:17`).
- **Locking tests**: the 22 `integrations/test/*.integration.test.ts` supertest suites (run by `yarn coverage`, `integrations/package.json:14`) drive the real express server through `createServer`, so they exercise body parsing and route matching. Root Jest (`package.json:22`, `jest.config.js:21-25`) proves only that the toolchain still loads. No test runs `middleware.js` itself, so the CORS patch at `:13-20` is covered only by gate 5.
- **11 storefronts**: Belgium, France, Germany, Global, Italy, Japan, Netherlands, Singapore, Spain, United Kingdom, and United States (`types/storefront/index.ts`).
  - Every market calls the same API middleware image built from one `yarn install` (`api.Dockerfile:134`), and `middleware.js` has no market branching, so a regression would reach all markets at once and no market behaves differently. Allowed CORS origins come from one comma-separated `MIDDLEWARE_ALLOWED_ORIGINS` value per deployed instance. The storefront check samples UK and DE: UK as the default English storefront and DE as a second language and BigCommerce channel on the same middleware.
- **Env mapping trap**: none. No `NUXT_ENV_*` variable is read or added.

---

## 7. CMS / Env / Config Dependencies
| Dependency | Owner action | Fallback if missing |
| :--- | :--- | :--- |
| DevOps told about `yarn.lock` (shared path, `registry-host` content rule) | The developer tells DevOps when the PR opens, says the API middleware image changes, and records `askedOn` in `manifest.json` `devops`. | Nothing waits on approval, because no package changes registry host. If DevOps objects, the PR waits for their reply. |
| UAT settings for the gate 5 middleware run (`MIDDLEWARE_ALLOWED_ORIGINS` and the integration credentials read by `middleware.config.js`) | The developer supplies a local `.env` with UAT values. | Without them only `/healthz` and the CORS checks can run; say so loudly and run the rest on the UAT deploy. Never point the run at production. |
| `registry.yarnpkg.com` serving body-parser 1.20.9, path-to-regexp 0.1.13, proxy-addr 2.0.8 and body-parser's new helpers | None; the public registry serves them (npm registry read 2026-12-01). | If `yarn install` cannot fetch one, stop and report it. |

---

## 8. Security / PII / GDPR
- **Advisory claims**: dep:proxy-addr holds one P0 (`SB-099eea0c3605`), dep:path-to-regexp holds three P1 backtracking findings (`SB-542926b017af`, `SB-f81c0078159a`, `SB-a2045cb0bbc8`), and dep:body-parser holds one P1 (`SB-67e5f1a83b98`). The body-parser move also closes `SB-5f5061998f17` (P3, fixed in 1.20.6). Source: `brompton-vsf/.sec-baseline/runs/20261108T162432Z/report.json`.
- **Exposure at `0a1b0d17`**: body-parser and path-to-regexp run on every API call to the internet-facing middleware (Section 2, invariant 4). The path-to-regexp backtracking advisories mostly need two parameters in one path segment, which our one route shape does not use, and the proxy-addr P0 needs `trust proxy`, which nothing sets. Both are unverified inferences, so Severity stays HIGH (grill D7).
- **PII touched?** No handling changes. body-parser parses login, registration, password reset, cart and checkout bodies that carry email, name and password, so a parser regression would surface on those journeys; gates 4 to 6 cover them.
- **Analytics**: Not applicable; no analytics event changes.
- **Cookies / consent**: Not applicable.
- **Secrets**: None added or moved. Gate 5 reads UAT credentials from a local `.env` that is never committed.

---

## 9. Verifier Loop, Locking Tests & QA Smoke Plan

### Red-Green Verifier Loop (`/implement-ticket`)
A dependency refresh has no behaviour to write a failing unit test against, so the scan plays Red and Green, and the seven gates from grill D4 replace the mutant check. Every gate runs in the worktree from Section 3, and any failure stops the work before a PR exists.
1. **Baseline Green**: On `dev` after BS-4037 merges, in the worktree, run `yarn install`, `yarn build`, `yarn test`, and `yarn coverage` in `integrations/`. Record build warnings and both pass counts.
2. **Red**: Confirm the scan run `20261108T162432Z` lists the three fix units (or rerun `sec-baseline scan --target brompton-vsf` on the baseline).
3. **Green**: Make the Section 4 change, then run gates 1 to 7 below in order.
4. **Regression**: Gates 3 and 4 compare with the baseline.

**The seven gates (grill D4):**
1. **Lock diff**: `git diff --stat` shows only `package.json` and `yarn.lock`. The `yarn.lock` diff changes only body-parser, path-to-regexp and proxy-addr, and adds only body-parser's own subtree (qs, raw-body, http-errors, statuses, side-channel and their helpers). elliptic 6.6.1, pbkdf2 3.1.7, cipher-base 1.0.7 and sha.js 2.4.12 are unchanged (`BS-4037#C1`). When BS-4040 is on the base, sharp 0.35.6 or later and node-forge 1.4.4 or later keep one lock entry each, and the `@img/sharp-linux-x64` and `@img/sharp-libvips-linux-x64` entries are still present (`BS-4040#C1`). Any other moved package, or a host other than `registry.yarnpkg.com`, stops the work.
2. **Build**: `yarn build` passes on Node 22 with no warning the baseline did not have.
3. **Root Jest**: `yarn test` passes with the baseline count.
4. **Integrations suite**: `cd integrations && yarn coverage` passes with the baseline count.
5. **Running API middleware**: start `node middleware.js` with UAT settings and run the checks below.
6. **Storefront check**: login, cart, checkout start and store finder load on UK and DE against the local middleware with no new browser console or server-log errors.
7. **Re-scan**: `sec-baseline scan --target brompton-vsf` on the worktree lists every finding in dep:proxy-addr, dep:path-to-regexp and dep:body-parser as fixed.

```bash
# gate 5: in the worktree after yarn build, with UAT values in .env (never production)
MIDDLEWARE_ALLOWED_ORIGINS=http://localhost:3000 node middleware.js &
curl -s localhost:8181/healthz                                               # expect: ok
curl -s -X POST localhost:8181/bigcommerce/config -H 'Content-Type: application/json' -d '[]'   # expect: config JSON, as in configuration.integration.test.ts:41-43
curl -s -o /dev/null -w '%{http_code}\n' -X POST localhost:8181/bigcommerce/unknown/config -H 'Content-Type: application/json' -d '[]'   # expect: a handled error status, same as baseline
curl -si -X OPTIONS localhost:8181/bigcommerce/config -H 'Origin: http://localhost:3000' -H 'Access-Control-Request-Method: POST' | grep -i access-control-allow-origin   # expect: http://localhost:3000
curl -si -X OPTIONS localhost:8181/bigcommerce/config -H 'Origin: https://example.org' -H 'Access-Control-Request-Method: POST' | grep -i access-control-allow-origin || echo "refused"   # expect: refused
```

Each command runs once on the baseline and once after the change, and the outputs must match.

### Unit test cases to add or update

No unit test is added. A lockfile change cannot make a spec fail, so the checks below take the place of the test table.

| Spec file | Scenario and exact input | Oracle | Target mutant killed |
| :--- | :--- | :--- | :--- |
| `` `sec-baseline scan --target brompton-vsf` `` | Scan of the worktree after the change | Every finding in the dep:proxy-addr, dep:path-to-regexp and dep:body-parser fix units is fixed (AC1) | Leaving `package.json:111` at 1.20.3 keeps `SB-67e5f1a83b98` open; skipping the new pin keeps the three path-to-regexp findings |
| `` `yarn.lock` `` diff review | `git diff yarn.lock` after `yarn install` | One lock entry each for body-parser 1.20.9, path-to-regexp 0.1.13 and proxy-addr 2.0.8; BS-4037#C1 and BS-4040#C1 versions unchanged | Skipping the deletion of the proxy-addr entry leaves 2.0.7 and the P0 open |
| `` `integrations/test/*.integration.test.ts` `` | `yarn coverage` in `integrations/` on Node 22 | Same pass count as the baseline (AC2) | An incompatibility between express 4.18.2 and path-to-regexp 0.1.13 or body-parser 1.20.9 fails route matching or body parsing in the supertest calls |
| `` `middleware.js` `` (gate 5) | The five `curl` calls above | `ok`, config JSON, the baseline error status, the allowed origin echoed, the refused origin absent | A change in express's router stack breaks the `app._router.stack` lookup at `middleware.js:13` and the server does not start |

### QA smoke (human)
- [ ] AC1 (`source: ac`): "`sec-baseline scan --target brompton-vsf` lists every finding of dep:proxy-addr, dep:path-to-regexp, dep:body-parser as fixed." Run the scan on the merged branch; every finding in those three fix units is listed as fixed.
- [ ] AC2 (`source: ac`): "The brompton-vsf build and unit tests pass." The PR's Jest and middleware-tests workflows pass, and the UAT deploy builds both images.
- [ ] Happy path (`source: spec`): on UAT, login, add to cart, checkout start and store finder work on UK and DE.
- [ ] Negative / edge (`source: spec`): a wrong password on UAT login still returns the usual error message, so error bodies still parse.
- [ ] Untouched regression (`source: spec`): checkout start on UK still reaches the payment step.

### Postman (if API/payload changes)
- Not applicable. No endpoint or payload changes.

---

## How to Defend This in Refinement
- **Why this approach**: express asks for path-to-regexp and body-parser by exact version, so two `resolutions` lines are the only way to move them without moving express. proxy-addr moves on its own when its lock entry is refreshed.
- **Alternatives rejected**: Refreshing express to 4.22.3 would close the express and qs findings too, but it moves about eleven packages in the live API server, including encodeurl across a major release, so it becomes its own ticket with its own gates. Removing the body-parser pin would hand body-parser back to the vulnerable 1.20.1 express asks for.
- **Invariants protected**:
  - express stays on 4.x, so the CORS patch in `middleware.js` keeps working (§2.3).
  - Each patched package keeps one lock entry and one requester (§2.2).
  - The running API middleware is checked, not only the build, because root Jest never loads express (§2.6).
  - The committed lock is reviewed by hand, because CI does not freeze it (§2.7).
