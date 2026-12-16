<!--
Dashboard parser contract: do not rename or renumber these headings or reorder these fences:
- `## 1.` (the branch and commit heading), followed by its three-backtick `text` fence
- `## 2.` (the pull request description heading), whose four-backtick `markdown` fence is the first in the file
- `## 3.` (the Jira QA handover heading), whose four-backtick `markdown` fence is the second in the file
- The dashboard finds these headings by their title text, so keep the three titles below byte-exact; this comment paraphrases them on purpose
-->
# `BS-4048`: Pull Request & QA Handover (`pr-and-qa-handover.md`)

> **Human-Controlled Git Rule**: Agents never run `git commit`, `git push`, or `gh pr create`. Use the copy-ready blocks below when you create your PR and hand the ticket over to QA.

---

## 1. Suggested Branch & Commit Message

```text
Branch: feature/BS-4048-picomatch-upgrade
Commit: fix(BS-4048): upgrade picomatch to 2.3.2 in yarn.lock
```

---

## 2. Copy-Ready Pull Request Description

````markdown
## Summary (BS-4048)
- **Jira Ticket**: [https://brompton.atlassian.net/browse/BS-4048](https://brompton.atlassian.net/browse/BS-4048)
- **Parent Epic**: None (standalone security ticket)
- **What Changed**:
  - `yarn.lock`: the one `picomatch` entry was deleted and Yarn wrote it again at 2.3.2. Its header still carries the same five ranges, and only the `version`, `resolved` and `integrity` lines changed. The tarball still comes from `registry.yarnpkg.com`.
  - 2.3.2 closes CVE-2026-33671 (GHSA-c2c7-rcm5-vvqj, the advisory this ticket names) and CVE-2026-33672 (GHSA-3v7f-55p6-f55p), so the scan diff shows two advisories gone from `yarn.lock`.
  - `package.json` is unchanged and needs no pin, because every package that asks for `picomatch` already accepts 2.3.2. No application code changed: the library runs only in the build, the dev file watcher and Jest.
- **AC deviations**: V1 and V2, listed with their Product status in the QA comment below. Both are developer decisions that Product has not confirmed.

## System Invariants & Shared Callers Verified
- [x] Untouched callers: no source file changed. `anymatch`, `readdirp` and `micromatch` all load `picomatch` 2.3.2 after the install, and the `micromatch` 4.0.8 pin in `resolutions` is untouched.
- [x] Multi-market behavior: all 11 storefronts share one install and one build, and `picomatch` never runs while a customer request is served.
- [x] Zero raw or hashed customer PII added to GTM `dataLayer`: no analytics code changed.

## Merge Danger
- **Door**: `Two-way`. Reverting `yarn.lock` restores 2.3.1. Nothing outside the repository changes.
- **Blast radius**: build, dev and test tooling only: `@rollup/pluginutils` in the build, `anymatch` and `readdirp` under `chokidar` in `yarn dev` and the build, and `jest-util` and `micromatch` in Jest. A regression would show as a failed build, a dev server that stops rebuilding, or Jest finding fewer tests. DevOps should be told about the `yarn.lock` change when this PR opens (shared path, same registry host). Whoever merges a later lock change keeps `BS-4048#C1` (one `picomatch` entry at 2.3.2 or later in 2.x, no pin).

## Verifier Loop Results (Unit Tests & Linters)
- [x] Baseline locking tests passed: root Jest 192 of 192 suites, 1794 of 1794 tests on untouched `dev` `f3c56780`, and the same 192 and 1794 after the change.
- [x] New unit tests added & passing: none added. A lockfile change cannot fail a spec. The checks are the lock diff, the build, Jest, lint, the `sec-baseline` re-scan and the dev watcher check.
- [x] Linter & TypeScript checks passed: `yarn lint` clean before and after; `yarn build` passes with the same 26 warning lines as the baseline.
- [x] Local browser smoke (Step 5b): `PASS` on `GB` (`en-GB`): `yarn dev` rebuilt after a saved component change and `http://uk.localhost:3000/` rendered.
````

---

## 3. Copy-Ready Jira `@QA` Handover Comment

````markdown
### Ready for QA: BS-4048

**Where this build differs from the acceptance criteria (please test against this):**
- V1: AC3 says "A smoke test of the affected pages or endpoints shows no change in behaviour." Built: no page or endpoint uses picomatch, so the smoke started `yarn dev`, saved a component to confirm the file watcher still rebuilds, and loaded the home page once, instead of a walk-through of storefront pages. Agreed by Johash Perera (developer) in the grill | NOT CONFIRMED BY PRODUCT.
- V2: AC1 says "`sec-baseline scan --only npm-audit,osv,trivy,yarn-audit --target brompton-vsf` lists SB-c7eb042d879d as fixed." Built: the re-scan lists no picomatch finding on `yarn.lock`, but SB-c7eb042d879d stays listed against the development-only copy in `integrations/package-lock.json`, because the scan gives both copies one finding ID. It closes when the follow-up ticket fixes that lockfile. Agreed by Johash Perera (developer) after the re-scan | NOT CONFIRMED BY PRODUCT.

**What was built:**
- The site's build, its development file watcher and its unit tests now load picomatch 2.3.2 instead of 2.3.1. Customers see no difference, because the library only matches file names inside those tools.
- In the main lockfile, the re-scan no longer lists either picomatch advisory. The scan still lists the same finding ID for a separate, development-only copy of picomatch in the API layer's own lockfile, which this ticket leaves for a follow-up (V2).

**Environment / Config / Bloomreach Dependencies:**
- No Bloomreach, CMS or environment variable change.
- DevOps is told about the `yarn.lock` change when the PR opens (shared path, no registry host change).

**Local browser smoke (dev machine):**
- `PASS`. URL `http://uk.localhost:3000/`. Locale key `GB` (loads `en-GB`). Seen: after the first compile, a blank line saved in `Accordion.vue` made the watcher log "Updated components\brompton\atoms\Accordion\Accordion.vue" and recompile client and server with no issues. The edit was reverted, and the UK home page then rendered its header, hero and CMS blocks. The console showed Vue warnings from `ScrollingLayers` and lifecycle hooks and one 404 resource; none of that code reaches picomatch. The page was not loaded on an untouched dev server for a side-by-side comparison.

**How to Test (Step-by-Step Smoke Check):** on UAT after the deploy.
1. **Happy Path**: on UK, open the home page and one product page. Both render as before the deploy.
2. **Edge Case / Tie-Break / Empty State**: none. The change adds no state or branch a customer can reach.
3. **Regression Check (Untouched Flows)**: `/find-a-store` and individual shop pages (`/find-a-store/stores/:id`) behave as before.
4. **Multi-Market / Cloudflare Note**: every market uses the same build, so one UK check covers them all.
5. **Build and tests (AC2)**: the PR's Jest and ESLint workflows pass, and the UAT deploy builds.
6. **Dev watcher (AC3, V1)**: start `yarn dev`, save a whitespace change in any component, confirm the terminal shows a rebuild, revert it, and load the home page.
7. **Security scan (AC1)**: run `sec-baseline scan --only npm-audit,trivy,yarn-audit,live --target brompton-vsf` on the merged branch. No picomatch finding should point at `yarn.lock`. A picomatch finding on `integrations/package-lock.json`, including SB-c7eb042d879d, is expected (V2) and belongs to the follow-up ticket.

**Already checked by the developer (old version against new, untouched `dev` `f3c56780` as the baseline):**
- Lock diff: only the `version`, `resolved` and `integrity` lines of the one `picomatch` entry changed, from `registry.yarnpkg.com`.
- `yarn build` passes with the same 26 warning lines, Jest passes 192 of 192 suites and 1794 of 1794 tests, and `yarn lint` is clean, before and after.
- `sec-baseline` run `20261216T075002Z` (trivy, npm-audit, yarn-audit, live): no picomatch finding on `yarn.lock`. `SB-c7eb042d879d` and `SB-92ac49b6dacb` remain on `integrations/package-lock.json` (picomatch 2.3.1, development-only, P3 likely-noise).
````

---

## Notes (not for the PR or Jira)

- **AC1 recorded as V2** (2026-12-16): `sec-baseline` keys finding IDs by package and advisory, not by lockfile. In run `20261216T075002Z`, `SB-c7eb042d879d` is still listed, now with `path: integrations/package-lock.json`, P3, `likely-noise`. Grill D1 had assumed that copy would not keep the ID open. The developer chose to record this as `acDeviations` V2 (`grill-log.md` D5, `decisions-fyi.md` item 2) and keep the integrations copy in the BS-4042 V4 follow-up.
- **The AC1 command fails as written.** The installed `sec-baseline` has no `osv` scanner (`--only: unknown scanner(s) osv`). The OSV lookup runs inside the `live` check, so the re-scan used `--only npm-audit,trivy,yarn-audit,live`, and How to Test step 7 gives that command. The run has no earlier run in this worktree to compare against (`history` is null), so "fixed" was read from the finding's `path`, not from a scan diff.
- **Stage `IN_REVIEW`** (2026-12-16): Johash Perera accepted the risk for V1 and V2 in the `/implement-ticket` chat (`riskAcceptedBy` in `manifest.json`), and `audit-ac-deviations.mjs --stage=IN_REVIEW` passes. Product has not confirmed either, so the QA comment keeps "NOT CONFIRMED BY PRODUCT".
- **Windows install**: the lock was written with `yarn install --ignore-scripts`, as in BS-4037 to BS-4043. Each such install reset `vue-demi` to Vue 3 mode and removed `sharp`'s native build, which made 100 Jest suites fail and the build fail in `pages/Category/Category.vue` on untouched `dev`. Running `node node_modules/vue-demi/scripts/postinstall.js` and copying `sharp` 0.30.7's `build/` and `vendor/` from `brompton-vsf-bs4043` fixed both, before the baseline and again after the change install. CI runs on Ubuntu and is not affected.
- **Contract consumers**: the built change matches `BS-4048#C1` as written, so no row changed. See the chat reply for the `check-contracts` result.
- **Merge order**: BS-4037 and BS-4038 are on `dev`. BS-4040, BS-4042, BS-4043 and BS-4044 are not. BS-4043 changes the `picocolors` entry directly above `picomatch`, so a textual lock conflict is likely. Settle it by rerunning `yarn install --ignore-scripts` on the rebased branch, never by hand-merging lock text.
- **Worktree**: `brompton-vsf-bs4048` on `feature/BS-4048-picomatch-upgrade` from `origin/dev` `f3c56780`, uncommitted, with only `yarn.lock` modified. `.env` was copied from the main clone (git-ignored), and `.sec-baseline/` ignores itself in git. `.claude/launch.json` in the workspace gained a `vsf-bs4048-channels` preview entry.
