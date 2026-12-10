# `BS-4044` — Jira Technical Analysis (`jira-tech-analysis.md`)

> **Audience**: The developer who pastes this into Jira, plus Product, QA, and Delivery who read that field.
> **Dashboard Copy Block**: Copy the fenced block below into the Jira **Technical Analysis** field (`customfield_11167`). The dashboard **Copy for Jira** button copies this block as rich text.
> **Complexity Tier**: `M` — still recorded for sizing (`0.5–1.5` = S, `2.0–3.5` = M, `4.0+` or cross-repo = L). The tier does not change the Jira headings.
> **Names**: tmp pin, lockfile, lock entry, scan, worktree, gzip check, Brotli check. The fence uses only these names.
> **AI Agent Detail**: The full 9-point implementation spec lives in `agent-tech-spec.md`. Do not paste that file into Jira.

---

## Copy-Ready Block for Jira `Technical Analysis` Field

````markdown
### package.json
- The branch for this change will have to be cut from `dev` after BS-4037 is merged, because that story rewrites lines in the same **resolutions** block and lockfile
- Currently the **resolutions** block already pins packages by bare name, such as `"braces": "3.0.3"` in line 109, so the tmp pin `"tmp": "0.2.7"` can be added directly below `"babel-plugin-polyfill-regenerator"` in line 106
  - Currently external-editor asks for tmp `^0.0.33` and @lhci/cli asks for `^0.1.0`, so no lock refresh can reach a fixed version and one pin has to cover both
  - The new line should not be added after `"micromatch": "4.0.8"` in line 113 or under `"webpack-bundle-analyzer/ws"` in line 108, because BS-4038, BS-4040 and BS-4042 add lines there
- The existing pins from `@glidejs/glide` down to `micromatch`, the `engines` block and the scripts will have to be maintained as-is

### yarn.lock
- Currently the lock entries for compression (line 5439) and tmp (lines 13995 and 14002) hold the versions the scan flags, so all three should be deleted
- `yarn install` should then be run on Node 22, so compression gets one entry at `1.8.2` and tmp gets one entry at `0.2.7` for both old ranges
  - The tmp entry should no longer appear twice afterwards, because two entries mean the tmp pin did not apply
  - A new `negotiator` entry (0.6.5) and a new `on-headers` entry can appear, and `bytes@3.0.0` and `os-tmpdir` can disappear
  - Four neighbouring lock entries can each lose one range from their header line, and the agent spec lists which
- tmp `0.2.7` can be installed instead of `0.2.6` from the ticket text, because 0.2.6 still carries CVE-2026-49982
- DevOps shares ownership of yarn.lock, so they will have to be told when the pull request opens, and every new tarball still resolves from `registry.yarnpkg.com`
- `on-headers@^1.0.2` at 1.0.2 (line 10885) and every other lock entry will have to be maintained as-is, so a diff that moves any package outside compression, tmp and their small dependencies should be rejected
- **Assumption**: the scan may still list the `on-headers` 1.0.2 finding after this change, because @nuxt/server keeps requesting that range, and that finding belongs to another fix unit

### tests\unit
- No spec loads compression or tmp, so no unit test will be added
- A worktree cut from `dev` can run `yarn build`, `yarn test` and `yarn lint` on Node 22 before and after the edit, and each result should match the baseline
- The scan can be rerun with `sec-baseline scan --target brompton-vsf`, and it should list every finding in the dep:compression and dep:tmp fix units as fixed
- A manual check is needed, because Jest never starts the server that runs compression
  - After `yarn build`, the `start` script in line 21 of package.json can be run in the worktree
  - The home page should come back with `Content-Encoding: gzip` when requested with `Accept-Encoding: gzip`, and the body should decompress to HTML
  - The Brotli check can repeat the request with `Accept-Encoding: gzip, deflate, br`, because `compression` 1.8.2 adds Brotli
    - The baseline should answer `Content-Encoding: gzip`, and the change `Content-Encoding: br` with a body a Brotli decoder turns into HTML
````

---

## Dev Total SPs Calculation & Benchmark Breakdown (Do Not Paste into Jira)

> Brompton rule: **`1.0 SP` ≈ 4 hours** of tracked coding, unit tests, story testing, and PR creation. Sprint capacity is approximately **9 SP** per developer per 2-week sprint.

| Factor | Value (SP) | Evidence |
| :--- | :--- | :--- |
| Base Scope (`baseScopeSp`) | `1.5` | Two files change: three deleted lock entries that `yarn install` rewrites and one `resolutions` line. No unit test can fail on a lockfile change, so the seven gates (worktree baseline of build, Jest and lint, lock diff review, re-scan, gzip check) cost more than the edit. |
| UI / Styling / SDK (`uiAndSdkSp`) | `0.0` | No component, style or browser SDK changes. |
| CMS / External (`cmsAndExternalSp`) | `0.0` | No Bloomreach, BigCommerce or Randem Retail change. The scan is a local tool. |
| SSR / Blast Radius (`ssrAndBlastRadiusSp`) | `0.5` | `compression` runs on every page response in all eleven storefronts, and one tmp pin changes two callers in CI and setup tooling. The lock diff review and the gzip check cover that shared surface. |
| **Total → Tier** | **`2.0` → `M`** | |

- **Why this size**: The edit takes minutes. The ticket's 2 SP estimate holds because most of the time goes on the gates in an isolated worktree: a baseline and an after run of build, Jest and lint, reading the lock diff, the re-scan, the local `nuxt start` check, and a rebase after BS-4037 merges. Nothing in the analysis argues for more or less.
- **Sizing comparisons**: `BS-4042 (2.0 SP — brace-expansion and minimatch lockfile and pin upgrade with sandbox gates)` is the same two files and the same gate list, with seven lock entries and two pins instead of three entries and one pin, and no runtime check. `BS-4040 (1.5 SP — node-forge and sharp lockfile change with an image smoke)` is the 1.5-point band for a lockfile change with one runtime smoke, the same shape as the gzip check here.
- **AI Agent Spec**: `.scratch/work/BS-4044/agent-tech-spec.md`
