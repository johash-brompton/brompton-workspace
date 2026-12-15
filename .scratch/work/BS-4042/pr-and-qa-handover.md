<!--
Dashboard parser contract: do not rename or renumber these headings or reorder these fences:
- `## 1.` (the branch and commit heading), followed by its three-backtick `text` fence
- `## 2.` (the pull request description heading), whose four-backtick `markdown` fence is the first in the file
- `## 3.` (the Jira QA handover heading), whose four-backtick `markdown` fence is the second in the file
- The dashboard finds these headings by their title text, so keep the three titles below byte-exact; this comment paraphrases them on purpose
-->
# `BS-4042`: Pull Request & QA Handover (`pr-and-qa-handover.md`)

> **Human-Controlled Git Rule**: Agents never run `git commit`, `git push`, or `gh pr create`. Use the copy-ready blocks below when you create your PR and hand the ticket over to QA.

---

## 1. Suggested Branch & Commit Message

```text
Branch: feature/BS-4042-minimatch-brace-expansion-upgrade
Commit: fix(BS-4042): upgrade brace-expansion and minimatch under eslint, glob and the Nuxt build
```

---

## 2. Copy-Ready Pull Request Description

````markdown
## Summary (BS-4042)
- **Jira Ticket**: [https://brompton.atlassian.net/browse/BS-4042](https://brompton.atlassian.net/browse/BS-4042)
- **Parent Epic**: None (standalone security ticket)
- **What Changed**:
  - `yarn.lock`: the two brace-expansion entries and five minimatch entries were deleted and regenerated. brace-expansion is now 1.1.22 and 2.1.8, and minimatch is 3.1.5, 5.1.9 and 9.0.9, each the newest release inside the range its parent already asks for. Nothing else in the lock moved.
  - `package.json` `resolutions`: two new pins, `"**/postcss-url/minimatch": "3.1.5"` and `"**/editorconfig/minimatch": "9.0.9"`. `postcss-url` asks for `~3.0.4` and `editorconfig` for exactly `9.0.1`, so a lock refresh alone cannot move them. Both parents are nested (`@nuxt/webpack` and `js-beautify` bring them in), and Yarn 1 ignores a bare `parent/child` pin for a nested parent, so the pins need the `**/` prefix. Without it the old 3.0.8 and 9.0.1 copies stayed in the lock.
  - No application code changed. Neither library is imported by the app; they run inside lint, Jest and the Nuxt build.
- **AC deviations**: V1, V2, V3 and V4, listed with their Product status in the QA comment below. V3 (two minimatch 9.x advisories fixed only in minimatch 11) waits for the developer's risk acceptance, and V4 (11 findings on `integrations/package-lock.json`) becomes its own ticket.

## System Invariants & Shared Callers Verified
- [x] Untouched callers: no source file changed. ESLint lints the same file set as an install with the old minimatch (998 files; the two extra files against the comparison checkout are the `TestRideConfirmationModal` files added to `dev` in between).
- [x] Multi-market behavior: all 11 storefronts share one `yarn install` and one `yarn build`, and none of these packages runs on a request path, so no market behaves differently.
- [x] Zero raw or hashed customer PII added to GTM `dataLayer`: no analytics code changed.

## Merge Danger
- **Door**: `Two-way`. Reverting `package.json` and `yarn.lock` restores the old versions. Nothing outside the repository changes.
- **Blast radius**: Ten lock parents take the new minimatch (`eslint`, `@eslint/eslintrc`, `@humanwhocodes/config-array`, `fork-ts-checker-webpack-plugin`, `test-exclude`, `glob` 7, 8 and 10, `editorconfig`, `postcss-url`), all of them lint, test or build tooling. A regression would show up as a failed lint, Jest or build run for every storefront at once, not as a customer-facing change. DevOps should be told about the `yarn.lock` change when this PR opens (shared path, every package from `registry.yarnpkg.com`).

## Verifier Loop Results (Unit Tests & Linters)
- [x] Baseline locking tests passed: root Jest 192 of 192 suites, 1794 of 1794 tests on untouched `dev` `f3c56780`, and the same 192 and 1794 after the change.
- [x] New unit tests added & passing: none added. A lockfile change cannot fail a spec. The checks are the lock diff, the build, lint and the `sec-baseline` re-scan.
- [x] Linter & TypeScript checks passed: `yarn lint` clean before and after; `yarn build` passes with the same 27 warning lines as the baseline.
- [ ] Local browser smoke (Step 5b): `SKIPPED` (the grill settled on no runtime smoke, D3, because none of these packages sits on a request or image path; the build is the check for `postcss-url`)
````

---

## 3. Copy-Ready Jira `@QA` Handover Comment

````markdown
### Ready for QA: BS-4042

**Where this build differs from the acceptance criteria (please test against this):**
- V1: AC1 (Problem section) says "`brace-expansion` 1.1.11 → 1.1.20 (P1, 5 findings)". Built: both brace-expansion copies refreshed to 1.1.22 and 2.1.8, because an advisory published later is fixed only from 1.1.21. Agreed by Johash Perera (developer) in the grill | NOT CONFIRMED BY PRODUCT.
- V2: AC1 (Problem section) says "`minimatch` 3.0.8 → 3.1.4 (P1, 3 findings)". Built: all five minimatch copies fixed, to 3.1.5, 5.1.9 and 9.0.9. Agreed by Johash Perera (developer) in the grill | NOT CONFIRMED BY PRODUCT.
- V3: AC1 says "`sec-baseline scan --target brompton-vsf` lists every finding of dep:brace-expansion, dep:minimatch as fixed." Built: two medium advisories on minimatch 9.0.9 (CVE-2026-118764, CVE-2026-140006) stay open, because only minimatch 11 fixes them. Agreed by Johash Perera (developer) in the grill | NOT CONFIRMED BY PRODUCT.
- V4: AC1 says "`sec-baseline scan --target brompton-vsf` lists every finding of dep:brace-expansion, dep:minimatch as fixed." Built: the scan now also reads `integrations/package-lock.json` and lists 11 findings there (brace-expansion 1.1.11, minimatch 3.1.2). That lockfile is out of scope and gets its own ticket. Agreed by Johash Perera (developer) in the grill | NOT CONFIRMED BY PRODUCT.

**What was built:**
- The site now builds with brace-expansion 1.1.22 and 2.1.8 and minimatch 3.1.5, 5.1.9 and 9.0.9. Lint, the unit tests and the Nuxt build use these libraries; the site code doesn't. Customers should see no difference.
- In `yarn.lock`, the re-scan shows every brace-expansion and minimatch finding fixed except the two minimatch 9.x advisories in V3. The 11 findings in V4 come from the separate `integrations/package-lock.json`.

**Environment / Config / Bloomreach Dependencies:**
- No Bloomreach, CMS or environment variable change.
- DevOps is told about the `yarn.lock` change when the PR opens (shared path, no registry host change).

**Local browser smoke (dev machine):**
- `SKIPPED`. No URL or locale key. Seen: nothing on screen; the grill settled on no runtime smoke (D3), because none of these packages runs on a request or image path. `yarn build` passing with the same warnings is the check for `postcss-url`, the one copy that took a minor-version jump.

**How to Test (Step-by-Step Smoke Check):** on UAT after the deploy.
1. **Happy Path**: on UK, open the home page and a product page. Both should load with the same styles, fonts and background images as before (`postcss-url` rewrites the `url()` references in the stylesheets).
2. **Edge Case / Empty State**: with the browser console open on those two pages, there should be no new 404 for a font or image that a stylesheet references.
3. **Regression Check (Untouched Flows)**: checkout start on UK still reaches the payment step. `/find-a-store` and individual shop pages (`/find-a-store/stores/:id`) behave as before.
4. **Multi-Market / Cloudflare Note**: every market is built from the same install and build, so UK is a sample of all 11.
5. **Build and tests (AC2)**: the PR's Jest and ESLint workflows pass, and the UAT deploy builds.
6. **Security scan (AC1)**: run `sec-baseline scan --target brompton-vsf` on the merged branch. In `yarn.lock`, only CVE-2026-118764 and CVE-2026-140006 on minimatch 9.0.9 should remain (V3). Findings on `integrations/package-lock.json` are expected (V4).

**Already checked by the developer (old versions against new, untouched `dev` `f3c56780` as the baseline):**
- Lock diff: only brace-expansion and minimatch entries changed, all from `registry.yarnpkg.com`. The `minimatch@~3.0.4` and `minimatch@9.0.1` ranges now resolve to 3.1.5 and 9.0.9, and the installed tree holds only 3.1.5, 5.1.9 and 9.0.9.
- `yarn build` passes with the same 27 warning lines, Jest passes 192 of 192 suites and 1794 of 1794 tests, and `yarn lint` is clean on the same file set, before and after.
- `sec-baseline` run `20261214T104745Z`: every brace-expansion and minimatch finding in the November scan is fixed. The two 9.x advisories (V3) and the 11 `integrations/package-lock.json` findings (V4) remain. The scan lists 36 findings the November scan did not, and only one of them, CVE-2026-140006 (V3), is on a package this change touches. The rest are on other packages, among them a `glob` 10.3.10 advisory that needs a newer `glob` and is outside this ticket. Dependency-Check and SonarQube could not run (no Docker), as in earlier runs.
````

---

## Notes (not for the PR or Jira)

- **Windows install**: `yarn install` exits 1 on untouched `dev` too, because `deasync` cannot spawn `node-gyp.cmd` on Node 22 (`.wiki/invariants/runtime-versions.md`). As in BS-4037 and BS-4040, the lock was written with `yarn install --ignore-scripts` (version resolution is unchanged) and `vue-demi`'s postinstall run by hand. CI runs on Ubuntu and is not affected.
- **Spec correction (Step 6b)**: `agent-tech-spec.md` section 4 and contract `BS-4042#C1` named the pins `postcss-url/minimatch` and `editorconfig/minimatch`. That form left the capped copies untouched, so both now read `**/postcss-url/minimatch` and `**/editorconfig/minimatch`. `jira-tech-analysis.md` and `implementation-plan.json` were corrected to match. The existing `webpack-bundle-analyzer/ws` pin has the same bare form and is probably a no-op too (`ws` 7.5.10 already satisfies its parent's `^7.3.1`, so nothing shows it either way). That is outside this ticket.
- **Contract consumers flagged** by `node scripts/check-contracts.mjs check BS-4042`: Next: /sync-ticket BS-4037, /sync-ticket BS-4038, /sync-ticket BS-4040, /sync-ticket BS-4043, /sync-ticket BS-4044. BS-4055 has no ticket folder yet.
- **Before posting `decisions-fyi.md`**: set V3 `riskAcceptedBy` (point 3 says the risk is accepted), and raise the `integrations/package-lock.json` ticket that point 4 promises.
- **Merge order**: BS-4040 is not on `dev` yet. Whichever of BS-4040 and BS-4042 merges second reruns `yarn install` and checks both contracts' versions.
- **Worktree**: `brompton-vsf-bs4042` on `feature/BS-4042-minimatch-brace-expansion-upgrade`, nothing staged or committed. Its `.sec-baseline/` folder ignores itself in git, and `.env` was copied from the main clone (git-ignored).
