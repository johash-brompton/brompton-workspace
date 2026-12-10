# `BS-4038` — Jira Technical Analysis (`jira-tech-analysis.md`)

> **Audience**: The developer who pastes this into Jira, plus Product, QA, and Delivery who read that field.
> **Dashboard Copy Block**: Copy the fenced block below into the Jira **Technical Analysis** field (`customfield_11167`). The dashboard **Copy for Jira** button copies this block as rich text.
> **Complexity Tier**: `M` — still recorded for sizing (`0.5–1.5` = S, `2.0–3.5` = M, `4.0+` or cross-repo = L). The tier does not change the Jira headings.
> **Names**: body-parser pin, path-to-regexp pin, lock entry, API middleware, scan. The fence uses only these names.
> **AI Agent Detail**: The full 9-point implementation spec lives in `agent-tech-spec.md`. Do not paste that file into Jira.

---

## Copy-Ready Block for Jira `Technical Analysis` Field

````markdown
### package.json
- These changes land once BS-4037 is merged, because both stories edit the **resolutions** block and yarn.lock
  - The branch should be cut from dev after that merge, and the line numbers below are the ones dev will have then
  - BS-4040 edits the same two files with no forced order, so whichever story merges second should rerun `yarn install`, place its pin last and keep the other story's pins and lock versions
- Currently the **resolutions** block holds the body-parser pin at `1.20.3` in line 111, so it should be changed to `"body-parser": "1.20.9"`
  - express 4.18.2 asks for body-parser `1.20.1` by exact version, so the pin has to stay and only its value moves
- A path-to-regexp pin `"path-to-regexp": "0.1.13"` should be added as the last **resolutions** entry, after micromatch in line 113
  - express 4.18.2 asks for path-to-regexp `0.1.7` by exact version, so a lock refresh alone cannot move it
- The elliptic pin, every other **resolutions** entry, the scripts and the dependencies will have to be maintained as-is

### yarn.lock
- Currently the lock entries for body-parser (line 4720), path-to-regexp (line 11318) and proxy-addr (line 12353) hold the versions the scan flags, so they should be deleted
- `yarn install` should then be run on Node 22, so each of the three gets one lock entry
  - body-parser `1.20.9`, path-to-regexp `0.1.13`, proxy-addr `2.0.8`
  - New lock entries for qs `6.16.x`, raw-body `2.5.3`, http-errors `2.0.1`, statuses `2.0.2` and side-channel `1.1.x` can be accepted beside the older ones, because express keeps asking for its own exact versions
- yarn.lock is a shared path, so DevOps can be told about this change when the pull request opens, without waiting for their approval
  - The API middleware image is built from this lockfile (`api.Dockerfile`), so the message should say that image changes
  - Every changed and new lock entry resolves from `registry.yarnpkg.com`, the host the lockfile already uses
- Every other lock entry will have to be maintained as-is, including express `4.18.2` and the crypto versions from BS-4037
  - A diff that moves any other package stops the work
- **Assumption**: express 4.18.2 runs correctly with path-to-regexp 0.1.13 and body-parser 1.20.9, because both stay on the release lines express already uses. No upstream release ships that exact pairing, so the tests below decide it. A failure stops the work and moves the fix to the express 4.22.3 refresh follow-up.

### integrations\test
- The 22 supertest suites can be rerun with `yarn coverage` in the *integrations* folder, and they should pass with the same count as a baseline run on untouched dev
  - Each suite starts the real express server through **createServer** (for example line 37 of resetPassword.integration.test.ts)
- The root Jest suite can be rerun with `yarn test`, and it should pass with the same count as a baseline run
- The scan can be rerun with `sec-baseline scan --target brompton-vsf`, and it should list every finding in the dep:proxy-addr, dep:path-to-regexp and dep:body-parser fix units as fixed
- A manual check is needed, because no automated test starts **middleware.js** with its CORS patch
  - After `yarn build`, `node middleware.js` with UAT settings should answer `GET /healthz`, a JSON `POST /bigcommerce/config`, a three-segment route, and a CORS request from an allowed and a refused origin
  - Login, cart, checkout start and store finder should load on UK and DE with no new browser console or server errors
````

---

## Dev Total SPs Calculation & Benchmark Breakdown (Do Not Paste into Jira)

> Brompton rule: **`1.0 SP` ≈ 4 hours** of tracked coding, unit tests, story testing, and PR creation. Sprint capacity is approximately **9 SP** per developer per 2-week sprint.

| Factor | Value (SP) | Evidence |
| :--- | :--- | :--- |
| Base Scope (`baseScopeSp`) | `1.0` | Two files change: two `resolutions` lines in `package.json` and three deleted lock entries plus body-parser's new helpers in `yarn.lock`. The edit is small, and the developer aligned the size to the 1 SP Jira records, so the seven gates from grill D4 sit inside this one point. |
| UI / Styling / SDK (`uiAndSdkSp`) | `0.0` | No component, style or browser SDK changes. |
| CMS / External (`cmsAndExternalSp`) | `0.0` | No Bloomreach, BigCommerce or Randem Retail change. The scan is a local tool. |
| SSR / Blast Radius (`ssrAndBlastRadiusSp`) | `0.0` | The packages still run in the API middleware on every route match and JSON POST for all 11 storefronts, and `middleware.js:13` patches an express 4 internal, so the live middleware check stays a gate. Its cost sits in the base point after the alignment to Jira. |
| **Total → Tier** | **`1.0` → `S`** | |

- **Why this size**: The developer first kept 2.5 SP in grill D7 and on 2026-12-10 aligned the estimate to the 1 SP Jira records. Option B shrinks the code change to two `package.json` lines and a lockfile refresh, and most of the time goes on the gates: a worktree baseline and an after run of the build, root Jest and the 22 integrations supertest suites, a running API middleware check with UAT settings, the UK and DE storefront check, the re-scan, and reading the lock diff. The refinement manifest recorded the SSR factor as `1.0`, which the rubric does not allow (`0.0` or `0.5`), so this analysis moves that half point into base scope and leaves the total unchanged.
- **Sizing comparisons**: `BS-4037 (2.0 SP — crypto-browserify lockfile upgrade with six sandbox gates)` is the same shape one size down: one pin, seven lock entries, and gates that never start the API middleware. `BS-1189 (1.0 SP — adding high fetch priority to the checkout logo)` is a one-attribute change whose cost was mostly verification on a live journey.
- **AI Agent Spec**: `.scratch/work/BS-4038/agent-tech-spec.md`
