# `BS-4037` — Jira Technical Analysis (`jira-tech-analysis.md`)

> **Audience**: The developer who pastes this into Jira, plus Product, QA, and Delivery who read that field.
> **Dashboard Copy Block**: Copy the fenced block below into the Jira **Technical Analysis** field (`customfield_11167`). The dashboard **Copy for Jira** button copies this block as rich text.
> **Complexity Tier**: `M` — still recorded for sizing (`0.5–1.5` = S, `2.0–3.5` = M, `4.0+` or cross-repo = L). The tier does not change the Jira headings.
> **Names**: elliptic pin, lockfile, lock entry, scan, client bundle. The fence uses only these names.
> **AI Agent Detail**: The full 9-point implementation spec lives in `agent-tech-spec.md`. Do not paste that file into Jira.

---

## Copy-Ready Block for Jira `Technical Analysis` Field

````markdown
### package.json
- Currently the **resolutions** block holds the elliptic pin at `6.5.7` in line 110, so it should be changed to `"elliptic": "6.6.1"`
  - The elliptic pin will have to move again when elliptic releases a fix for CVE-2025-14505
- The other **resolutions** entries, scripts and dependencies will have to be maintained as-is

### yarn.lock
- Currently the lock entries for elliptic (line 6534), pbkdf2 (line 11224), cipher-base (line 5214) and sha.js (line 13098) hold the versions the scan flags, so they should be deleted
  - ripemd160 (line 12760), hash-base (line 7812) and typed-array-buffer (line 14208) should be deleted too, so Yarn does not keep an older second copy
- `yarn install` should then be run on Node 22, so each package gets one lock entry
  - elliptic `6.6.1`, pbkdf2 `3.1.7`, cipher-base `1.0.7`, sha.js `2.4.12`, ripemd160 `2.0.3`, hash-base `3.1.2`, typed-array-buffer `1.0.3`
  - New lock entries for to-buffer and isarray can be accepted, because the patched releases depend on to-buffer
- yarn.lock is shared with DevOps, so DevOps will have to be told when the pull request opens
  - No approval is needed, because every changed and new lock entry stays on `registry.yarnpkg.com`
- Every other lock entry will have to be maintained as-is, and a diff that moves any other package stops the work
- **Assumption**: CVE-2025-14505 in elliptic has no fixed release, so the scan will still list it as a P3 finding after this change and it is recorded as residual risk. If elliptic ships a fix before this merges, the elliptic pin moves to that version instead.

### tests\unit
- The full Jest suite can be rerun with `yarn test`, and it should pass with the same count as a baseline run on untouched dev
- The scan can be rerun with `sec-baseline scan --target brompton-vsf`, and it should list every finding in the dep:pbkdf2, dep:cipher-base, dep:sha.js and dep:elliptic fix units as fixed
- A manual check is needed, because Jest does not build or serve the app
  - `yarn build` should pass on Node 22, and the client bundle in `.nuxt/dist/client` should be searched for elliptic, pbkdf2 and browserify-sign before and after the change
  - Home, a product page, cart, checkout start, store finder and the test ride form should load on UK and DE with no new browser console or server errors
````

---

## Dev Total SPs Calculation & Benchmark Breakdown (Do Not Paste into Jira)

> Brompton rule: **`1.0 SP` ≈ 4 hours** of tracked coding, unit tests, story testing, and PR creation. Sprint capacity is approximately **9 SP** per developer per 2-week sprint.

| Factor | Value (SP) | Evidence |
| :--- | :--- | :--- |
| Base Scope (`baseScopeSp`) | `1.5` | Two files change (`package.json:110` and seven `yarn.lock` entries). No unit test can fail on a lockfile change, so the six sandbox gates from grill D7 take the place of the Red-Green loop and cost more than the edit. |
| UI / Styling / SDK (`uiAndSdkSp`) | `0.0` | No component, style or browser SDK changes. |
| CMS / External (`cmsAndExternalSp`) | `0.0` | No Bloomreach, BigCommerce or Randem Retail change. The scan is a local tool. |
| SSR / Blast Radius (`ssrAndBlastRadiusSp`) | `0.5` | The packages sit inside webpack 4's build chain, so every page of all 11 storefronts is rebuilt. The bundle search and the UK and DE smoke test cover that shared surface. |
| **Total → Tier** | **`2.0` → `M`** | |

- **Why this size**: The edit takes minutes. The developer set the estimate at 2 SP in grill D6 because most of the time goes on the six gates in an isolated worktree: a baseline and an after run of the build and Jest, the client bundle search, a six-page smoke test on two markets, the re-scan, and reading the lock diff. Diagnosing a failure in the new to-buffer chain on Node 22 would also land in this time.
- **Sizing comparisons**: `BS-1189 (1.0 SP — adding high fetch priority to the checkout logo)`, a one-attribute change whose cost was mostly verification on a live journey. This story adds a build-wide verification pass on top of a similarly small edit. `BS-3431 (2.0 SP — logic for list page component display)` is the 2-point band for a two-file change with a full regression run.
- **AI Agent Spec**: `.scratch/work/BS-4037/agent-tech-spec.md`
