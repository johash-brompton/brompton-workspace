# `BS-4042` — Jira Technical Analysis (`jira-tech-analysis.md`)

> **Audience**: The developer who pastes this into Jira, plus Product, QA, and Delivery who read that field.
> **Dashboard Copy Block**: Copy the fenced block below into the Jira **Technical Analysis** field (`customfield_11167`). The dashboard **Copy for Jira** button copies this block as rich text.
> **Complexity Tier**: `M` — still recorded for sizing (`0.5–1.5` = S, `2.0–3.5` = M, `4.0+` or cross-repo = L). The tier does not change the Jira headings.
> **Names**: scoped pins, lockfile, lock entry, scan, worktree. The fence uses only these names.
> **AI Agent Detail**: The full 9-point implementation spec lives in `agent-tech-spec.md`. Do not paste that file into Jira.

---

## Copy-Ready Block for Jira `Technical Analysis` Field

````markdown
### package.json
- These changes land once BS-4037 is merged, because that story edits the same **resolutions** block and the same lockfile
- Currently the **resolutions** block holds one scoped pin, `"webpack-bundle-analyzer/ws": "7.5.10"` in line 108, so `"**/editorconfig/minimatch": "9.0.9"` and `"**/postcss-url/minimatch": "3.1.5"` can be added directly below it (the `**/` prefix is needed because both parents are nested dependencies)
  - Currently postcss-url asks for minimatch `~3.0.4` and editorconfig asks for exactly `9.0.1`, so a lock refresh alone can never reach a fixed version for these two
  - The new lines should not be added after `"micromatch": "4.0.8"` in line 113, because BS-4038 and BS-4040 append there too
- Every other **resolutions** entry, the scripts and the dependencies will have to be maintained as-is

### yarn.lock
- Currently the lock entries for brace-expansion (lines 4762 and 4770) and minimatch (lines 10266, 10273, 10280, 10287 and 10294) hold the versions the scan flags, so all seven should be deleted
- `yarn install` should then be run on Node 22, so each package gets one entry per version range
  - brace-expansion `1.1.22` and `2.1.8`, minimatch `3.1.5`, `5.1.9` and `9.0.9`
  - The minimatch `~3.0.4` and exact `9.0.1` headers should be gone afterwards, because a header that survives means a pin did not apply
- The newer versions above can be installed instead of brace-expansion `1.1.20` and minimatch `3.1.4` from the ticket text, because CVE-2026-102277 is still open in `1.1.20` and the other minimatch copies carry the same advisories
- yarn.lock is shared with DevOps, so DevOps will have to be told when the pull request opens, with every changed entry resolved from `registry.yarnpkg.com`
- balanced-match, concat-map and every other lock entry will have to be maintained as-is, so a diff that moves any other package should be rejected
- **Assumption**: CVE-2026-140006 and CVE-2026-118764 on minimatch 9.x are fixed only in minimatch 11, so the scan may still list them after this change. If it does, the developer records them as accepted risk and minimatch 11 is not forced.

### tests\unit
- No unit test can fail on a lockfile change, so none will be added
- `yarn build`, `yarn test` and `yarn lint` can be run in a separate worktree on Node 22, before and after the change, and each should give the same result as the baseline
- The scan can be rerun with `sec-baseline scan --target brompton-vsf`, and it should list every finding in the dep:brace-expansion and dep:minimatch fix units as fixed
- A manual check is needed, because Jest does not run postcss-url
  - Home and a product page on UK should load with the same styles as before, with no missing font or image
````

---

## Dev Total SPs Calculation & Benchmark Breakdown (Do Not Paste into Jira)

> Brompton rule: **`1.0 SP` ≈ 4 hours** of tracked coding, unit tests, story testing, and PR creation. Sprint capacity is approximately **9 SP** per developer per 2-week sprint.

| Factor | Value (SP) | Evidence |
| :--- | :--- | :--- |
| Base Scope (`baseScopeSp`) | `1.5` | Two files change: seven deleted lock entries that `yarn install` rewrites and two `resolutions` lines. No unit test can fail on a lockfile change, so the gates (worktree baseline of build, Jest and lint, lock diff review, re-scan) take the place of the Red-Green loop and cost more than the edit. |
| UI / Styling / SDK (`uiAndSdkSp`) | `0.0` | No component, style or browser SDK changes. |
| CMS / External (`cmsAndExternalSp`) | `0.0` | No Bloomreach, BigCommerce or Randem Retail change. The scan is a local tool. |
| SSR / Blast Radius (`ssrAndBlastRadiusSp`) | `0.5` | Ten parents in eslint, glob, jest and the Nuxt build chain take the new versions, so lint, test and every storefront build run on them. The lock diff review and the three-command comparison cover that shared surface. |
| **Total → Tier** | **`2.0` → `M`** | |

- **Why this size**: The edit takes minutes. The ticket's 2 SP estimate holds because most of the time goes on the gates in an isolated worktree: a baseline and an after run of build, Jest and lint, reading the lock diff, the re-scan, and a rebase after BS-4037 merges.
- **Sizing comparisons**: `BS-4037 (2.0 SP — crypto-browserify lockfile upgrade with sandbox gates)` is the same two files and the same gate list, with one changed pin instead of two new scoped ones. `BS-4040 (1.5 SP — node-forge and sharp lockfile change with an image smoke)` is the 1.5-point band for a lockfile change with fewer gates.
- **AI Agent Spec**: `.scratch/work/BS-4042/agent-tech-spec.md`
