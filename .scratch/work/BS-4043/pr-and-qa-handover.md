<!--
Dashboard parser contract: do not rename or renumber these headings or reorder these fences:
- `## 1.` (the branch and commit heading), followed by its three-backtick `text` fence
- `## 2.` (the pull request description heading), whose four-backtick `markdown` fence is the first in the file
- `## 3.` (the Jira QA handover heading), whose four-backtick `markdown` fence is the second in the file
- The dashboard finds these headings by their title text, so keep the three titles below byte-exact; this comment paraphrases them on purpose
-->
# `BS-4043`: Pull Request & QA Handover (`pr-and-qa-handover.md`)

> **Human-Controlled Git Rule**: Agents never run `git commit`, `git push`, or `gh pr create`. Use the copy-ready blocks below when you create your PR and hand the ticket over to QA.

---

## 1. Suggested Branch & Commit Message

```text
Branch: feature/BS-4043-svgo-launch-editor-upgrade
Commit: fix(BS-4043): upgrade svgo, launch-editor and shell-quote under nuxt
```

---

## 2. Copy-Ready Pull Request Description

````markdown
## Summary (BS-4043)
- **Jira Ticket**: [https://brompton.atlassian.net/browse/BS-4043](https://brompton.atlassian.net/browse/BS-4043)
- **Parent Epic**: None (standalone security ticket)
- **What Changed**:
  - `yarn.lock`: five entries were deleted and Yarn wrote them again at the newest version their parents allow. svgo goes from 2.8.0 to 2.8.4 and from 3.2.0 to 3.3.5, launch-editor and launch-editor-middleware go from 2.6.1 to 2.14.2, and shell-quote goes from 1.8.1 to 1.12.0.
  - The new svgo releases read SVG with `sax` 1.6.1 instead of `@trysound/sax` 0.2.0, so that entry is gone and `sax` is new. launch-editor 2.14.2 asks for `picocolors ^1.1.1`, so a second picocolors entry (1.1.1) sits next to the existing 1.0.0 one, which nothing else lost.
  - `package.json` is unchanged and no pin was needed. No application code changed: svgo runs only inside `nuxt build`, and launch-editor only serves the dev-server route `/__open-in-editor`.
- **AC deviations**: V1, V2, V3 and V4, listed with their Product status in the QA comment below. All four are developer decisions from the grill that Product has not confirmed yet.

## System Invariants & Shared Callers Verified
- [x] Untouched callers: no source file changed. The lock diff touches only the packages named above, and no file outside `yarn.lock` imports svgo, launch-editor or shell-quote.
- [x] Multi-market behavior: all 11 storefronts share one install and one build. The 52 client CSS files from `yarn build` are byte-identical before and after the change.
- [x] Zero raw or hashed customer PII added to GTM `dataLayer`: no analytics code changed.

## Merge Danger
- **Door**: `Two-way`. Reverting `yarn.lock` restores the old versions. Nothing outside the repository changes.
- **Blast radius**: build and server tooling only. Both svgo copies run inside `cssnano` during `nuxt build`, `@nuxt/server` loads launch-editor-middleware at every server start (production included) but mounts its route only when `debug` is on, and `concurrently` uses shell-quote in `yarn dev`. A regression would show as a failed build or server start for every storefront at once. DevOps should be told about the `yarn.lock` change when this PR opens (shared path, every package from `registry.yarnpkg.com`). Whoever merges a later lock change keeps the `BS-4043#C1` versions.

## Verifier Loop Results (Unit Tests & Linters)
- [x] Baseline locking tests passed: root Jest 192 of 192 suites, 1794 of 1794 tests on untouched `dev` `f3c56780`, and the same 192 and 1794 after the change.
- [x] New unit tests added & passing: none added. A lockfile change cannot fail a spec. The checks are the lock diff, `yarn install --frozen-lockfile`, the build, lint, the CSS diff, the boots and the `sec-baseline` re-scan.
- [x] Linter & TypeScript checks passed: `yarn lint` clean before and after; `yarn build` passes with the same 13 warning lines as the baseline.
- [ ] Local browser smoke (Step 5b): `PASS` on `GB` (`en-GB`): home, `/c/bikes`, `/p/259/c-line-explore` and the basket panel. Second market `DE` not passed: the server rendered `lang="de"` but the browser stayed on `en-GB`, a local setup problem unrelated to this change.
````

---

## 3. Copy-Ready Jira `@QA` Handover Comment

````markdown
### Ready for QA: BS-4043

**Where this build differs from the acceptance criteria (please test against this):**
- V1: The Problem section says "`svgo` 2.8.0 → 2.8.4 (P1, 3 findings)". Built: both svgo copies in `yarn.lock` are refreshed to the newest version their parents allow, 2.8.4 and 3.3.5, with no pin, and the lock gains a `sax` entry. Agreed by Johash Perera (developer) in the grill | NOT CONFIRMED BY PRODUCT.
- V2: AC2 says "The brompton-vsf build and unit tests pass." Built: besides build, Jest and lint, the work passed a re-scan, a frozen-lockfile install, a production boot, a dev boot, a CSS before and after diff, and storefront pages in a browser. Agreed by Johash Perera (developer) in the grill | NOT CONFIRMED BY PRODUCT.
- V3: The Problem section says "reports vulnerable versions of 2 packages that all reach the project through `nuxt`". Built: a third library, shell-quote, also moves from 1.8.1 to 1.12.0, because launch-editor 2.14.2 needs 1.10.0 or newer. This also closes the scan's separate shell-quote unit. Agreed by Johash Perera (developer) in the grill | NOT CONFIRMED BY PRODUCT.
- V4: The ticket names svgo and launch-editor only. Built: launch-editor-middleware, the wrapper that loads launch-editor, is refreshed to 2.14.2 too, so the lock itself refuses a launch-editor older than 2.14.2. Agreed by Johash Perera (developer) in the grill | NOT CONFIRMED BY PRODUCT.

**What was built:**
- The site now builds with svgo 2.8.4 and 3.3.5, and its server loads launch-editor 2.14.2 and shell-quote 1.12.0. Customers should see no difference: svgo only shrinks SVG inside the stylesheets during the build, and the stylesheets came out byte for byte the same.
- The re-scan shows all 11 svgo, launch-editor and shell-quote findings from the last scan as fixed, including the one critical shell-quote finding, and no new finding on any package this change moved.

**Environment / Config / Bloomreach Dependencies:**
- No Bloomreach, CMS or environment variable change.
- DevOps is told about the `yarn.lock` change when the PR opens (shared path, no registry host change).

**Local browser smoke (dev machine):**
- `PASS`. URL `http://localhost:3000/`, `/c/bikes`, `/p/259/c-line-explore` and the basket panel. Locale key `GB` (loads `en-GB`). Seen: home, 20 product cards on the bikes list, the C Line Explore page with its gallery, colour swatches and Add to Cart, and the empty basket panel. Every request to `localhost` returned 200, including the header icons, `/_ipx` images and fonts. The only broken images come from `dam-dev.brompton.com`, and the only console errors are the Salesforce sandbox refusing `localhost` (CORS). Neither depends on this change.
- `SKIPPED` for the second market. Locale key `DE` (should load `de-DE`). Seen: the server rendered `lang="de"`, but the page hydrated to `en-GB` with the UK title under `yarn dev`, under `nuxt start`, and after a build made with the DE values, so no German page was on screen. Please check one non-UK market on UAT instead.
- Production boot with `NODE_ENV=production`: home, `/c/bikes` and a product page return 200, and `/__open-in-editor` returns 404, so the dev route stays off in production.
- Dev boot (`yarn dev`): `nuxt` and `middleware.js` both start under `concurrently`. `/__open-in-editor?file=nuxt.config.js` answers 200 and runs the test editor command, a missing file answers an empty 200, and a call with no file answers the middleware's 500 message. Nothing crashed.

**How to Test (Step-by-Step Smoke Check):** on UAT after the deploy.
1. **Happy Path**: on UK, open the home page, the bikes list and a product page. Icons in the header (menu, logo, store finder, account, basket) and product images should show as before.
2. **Edge Case / Empty State**: open the basket panel with an empty basket. Its icon and the "Your cart is empty" text should show.
3. **Regression Check (Untouched Flows)**: `/find-a-store` and individual shop pages (`/find-a-store/stores/:id`) behave as before, and checkout start on UK still reaches the payment step.
4. **Multi-Market / Cloudflare Note**: every market uses the same build, so the stylesheets are the same everywhere. Open the home page and a product page on one non-UK market (for example Germany), because the local check could not show a German page.
5. **Build and tests (AC2)**: the PR's Jest and ESLint workflows pass, and the UAT deploy builds and starts.
6. **Security scan (AC1)**: run `sec-baseline scan --target brompton-vsf` on the merged branch. No svgo, launch-editor or shell-quote finding should remain.

**Already checked by the developer (old versions against new, untouched `dev` `f3c56780` as the baseline):**
- Lock diff: only svgo (two entries), `@trysound/sax` (removed), `sax` (added), launch-editor, launch-editor-middleware, shell-quote and a second picocolors entry changed, all from `registry.yarnpkg.com`. `yarn install --frozen-lockfile` passes on the new lock.
- `yarn build` passes with the same 13 warning lines, Jest passes 192 of 192 suites and 1794 of 1794 tests, and `yarn lint` is clean, before and after. The 52 client CSS files are byte-identical.
- `sec-baseline` run `20261215T055247Z`: the 11 findings on svgo 2.8.0, launch-editor 2.6.1 and shell-quote 1.8.1 listed by run `20261214T104745Z` are all gone. The 15 findings that run did not list are all on the Node runtime, because the production Node version was answered "don't know". Dependency-Check and SonarQube could not run (no Docker), as in earlier runs.
````

---

## Notes (not for the PR or Jira)

- **Stage `IN_REVIEW`** (2026-12-15): Johash Perera accepted the risk for V1 to V4 (`riskAcceptedBy` in `manifest.json`, and `audit-ac-deviations.mjs --stage=IN_REVIEW` passes) and accepted the skipped DE browser check, with the UK pass and the byte-identical CSS as the browser evidence. QA checks a German page on UAT (How to Test step 4). Product still has not confirmed V1 to V4, so the QA comment keeps "NOT CONFIRMED BY PRODUCT".
- **Windows install**: the lock was written with `yarn install --ignore-scripts`, as in BS-4037, BS-4040 and BS-4042, because a plain `yarn install` exits 1 on `deasync` (untouched `dev` too). That install also reset `vue-demi` to Vue 3 mode and removed `sharp`'s native build, which made 100 Jest suites fail with `vueDemi.effectScope is not a function`. Running `node node_modules/vue-demi/scripts/postinstall.js` and copying `sharp` 0.30.7's `build/` and `vendor/` from `brompton-vsf-bs4037` fixed both, and the rerun was fully green. CI runs on Ubuntu and is not affected.
- **Spec corrections (not contract rows)**: applied to `agent-tech-spec.md` and `implementation-plan.json` after the senior review on 2026-12-15, along with the lock lines re-cited at `a10b9952`. Section 4 expected the shell-quote entry to carry three keys. It carries two (`^1.10.0, ^1.7.3`), because once launch-editor 2.6.1 is gone nothing asks for `^1.8.1`. The `BS-4043#C1` row says "one lock entry per range" and still holds. Gate 7b expected a missing file to produce an error response. In launch-editor 2.14.2 a missing file returns quietly and the middleware answers an empty 200, which is still not a crash. Opus point 7 said the `LAUNCH_EDITOR` call exercises shell-quote. It does not: launch-editor calls `shellQuote.parse` only when Nuxt's `editor` option is set, and `nuxt.config.js` does not set it. shell-quote 1.12.0 was checked directly instead: `parse`, `quote`, and launch-editor's `guessEditor('code --wait')` all returned the expected values.
- **DE locale on localhost**: with all five DE `LOCALHOST_*` values from `.env` in the shell, the server rendered `lang="de"` and, after a DE build, served `de-localhost:3000` in its config, but the client still switched to `en-GB`. This happens before any code this ticket touches and is worth its own look if local market checks matter. The worktree's `.nuxt/` now holds that DE build. Run `yarn build` again before another GB check there.
- **Contract consumers**: `node scripts/check-contracts.mjs check BS-4043` flagged none (output below in the chat reply). No sibling needs `/sync-ticket` from this run.
- **Merge order**: BS-4037 and BS-4038 are on `dev`. BS-4040 and BS-4042 are not. Whoever merges second reruns `yarn install` and checks `BS-4043#C1` (svgo 2.8.4 and 3.3.5 or later, launch-editor and middleware 2.14.2 or later, shell-quote 1.11.0 or later).
- **Worktree**: `brompton-vsf-bs4043` on `feature/BS-4043-svgo-launch-editor-upgrade` from `origin/dev` `f3c56780`, one commit, `a10b9952` (`fix(BS-4043): upgrade svgo, launch-editor and shell-quote under nuxt`), changing only `yarn.lock`, made by the developer and not yet pushed. `.env` was copied from the main clone (git-ignored), and `.sec-baseline/` ignores itself in git.
