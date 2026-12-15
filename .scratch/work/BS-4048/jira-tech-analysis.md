# `BS-4048` — Jira Technical Analysis (`jira-tech-analysis.md`)

> **Audience**: The developer who pastes this into Jira, plus Product, QA, and Delivery who read that field.
> **Dashboard Copy Block**: Copy the fenced block below into the Jira **Technical Analysis** field (`customfield_11167`). The dashboard **Copy for Jira** button copies this block as rich text.
> **Complexity Tier**: `S` — still recorded for sizing (`0.5–1.5` = S, `2.0–3.5` = M, `4.0+` or cross-repo = L). The tier does not change the Jira headings.
> **Names**: picomatch lock entry, lockfile, scan, worktree, dev watcher check. The fence uses only these names.
> **AI Agent Detail**: The full 9-point implementation spec lives in `agent-tech-spec.md`. Do not paste that file into Jira.

---

## Copy-Ready Block for Jira `Technical Analysis` Field

````markdown
### yarn.lock
- Currently the picomatch lock entry between lines 11383 and 11386 resolves `2.3.1`, so that entry should be deleted
  - Every package that requests picomatch asks for a caret 2.x range, so no **resolutions** pin is needed in package.json
- `yarn install --ignore-scripts` should then be run on Node 22, so Yarn writes one picomatch lock entry at `2.3.2` with the same five ranges in its header
  - The install needs access to the `@vsf-enterprise` registry named in .npmrc
- The pull request description should name CVE-2026-33672 beside the ticket's advisory, because `2.3.2` closes both and the scan diff will show two fixed advisories
- A lockfile conflict with BS-4043, which changes the picocolors entry directly above, should be settled by rerunning `yarn install` on the rebased branch
- DevOps shares ownership of yarn.lock, so they will have to be told when the pull request opens, and the new tarball still resolves from `registry.yarnpkg.com`
- Every other lock entry will have to be maintained as-is, so a diff that moves any package other than picomatch should be rejected
- **Assumption**: the scan will still list the picomatch copy in integrations\package-lock.json, because that lockfile belongs to the follow-up ticket already planned under BS-4042

### tests\unit
- A worktree cut from `dev` can run `yarn build`, `yarn test` and `yarn lint` before and after the change, and each result should match the baseline
  - Jest finds its spec files through picomatch, so the Jest pass count shows the new version works
- The scan can be rerun with `sec-baseline scan --only npm-audit,osv,trivy,yarn-audit --target brompton-vsf`, and it should list SB-c7eb042d879d as fixed
- Currently only the file watcher behind the `dev` script in line 16 of package.json loads picomatch outside the build and Jest, so a manual dev watcher check is needed
  - `yarn dev` can be started, a saved change to a component should trigger a rebuild, and the home page should then load
````

---

## Dev Total SPs Calculation & Benchmark Breakdown (Do Not Paste into Jira)

> Brompton rule: **`1.0 SP` ≈ 4 hours** of tracked coding, unit tests, story testing, and PR creation. Sprint capacity is approximately **9 SP** per developer per 2-week sprint.

| Factor | Value (SP) | Evidence |
| :--- | :--- | :--- |
| Base Scope (`baseScopeSp`) | `1.0` | One file changes: one deleted lock entry that `yarn install` rewrites. The edit takes minutes, and the six gates (worktree baseline of build, Jest and lint, lock diff review, re-scan) plus the dev watcher check take most of the time. |
| UI / Styling / SDK (`uiAndSdkSp`) | `0.0` | No component, style or browser SDK changes. |
| CMS / External (`cmsAndExternalSp`) | `0.0` | No Bloomreach, BigCommerce or Randem Retail change. The scan is a local tool. |
| SSR / Blast Radius (`ssrAndBlastRadiusSp`) | `0.0` | `picomatch` runs only in the build, the dev file watcher and Jest, never while a customer request is served, so there is no shared runtime surface to isolate. |
| **Total → Tier** | **`1.0` → `S`** | |

- **Why this size**: The ticket's 1 SP estimate holds. Compared with the sibling lockfile stories, this one has one entry, no `resolutions` pin and no runtime smoke on a served page, so it sits below the 1.5-point band; the baseline and after runs in a worktree, the re-scan and the watcher check still fill about half a day.
- **Sizing comparisons**: `BS-4040 (1.5 SP — node-forge and sharp lockfile change with a sharp pin and an image smoke)` is the nearest finished shape, with an extra pin and a runtime smoke that this story does not need. `BS-4042 (2.0 SP — brace-expansion and minimatch lockfile and scoped pin upgrade with sandbox gates)` runs the same gate list over seven lock entries and two pins.
- **AI Agent Spec**: `.scratch/work/BS-4048/agent-tech-spec.md`
