<!--
Dashboard parser contract: do not rename or renumber these headings or reorder these fences:
- `## 1.` (the branch and commit heading), followed by its three-backtick `text` fence
- `## 2.` (the pull request description heading), whose four-backtick `markdown` fence is the first in the file
- `## 3.` (the Jira QA handover heading), whose four-backtick `markdown` fence is the second in the file
- The dashboard finds these headings by their title text, so keep the three titles below byte-exact; this comment paraphrases them on purpose
-->
# `BS-4038`: Pull Request & QA Handover (`pr-and-qa-handover.md`)

> **Human-Controlled Git Rule**: Agents never run `git commit`, `git push`, or `gh pr create`. Use the copy-ready blocks below when you create your PR and hand the ticket over to QA.

---

## 1. Suggested Branch & Commit Message

```text
Branch: feature/BS-4038-express-subtree-upgrade
Commit: fix(BS-4038): upgrade proxy-addr, path-to-regexp and body-parser under express
```

---

## 2. Copy-Ready Pull Request Description

````markdown
## Summary (BS-4038)
- **Jira Ticket**: [https://brompton.atlassian.net/browse/BS-4038](https://brompton.atlassian.net/browse/BS-4038)
- **Parent Epic**: None (standalone security ticket)
- **What Changed**:
  - `package.json` `resolutions`: `body-parser` moves from 1.20.3 to 1.20.9, and a new `path-to-regexp` pin sets 0.1.13. express 4.18.2 asks for both by exact version, so a pin is the only way to move them without moving express.
  - `yarn.lock`: the body-parser, path-to-regexp and proxy-addr entries were deleted and regenerated, so proxy-addr reaches 2.0.8. body-parser 1.20.9 asks for newer `qs`, `raw-body` and `http-errors` ranges, so those arrive as second entries in its own subtree. Because body-parser was their only user, the old `qs` 6.13.0 and `raw-body` 2.5.2 entries are gone.
  - No application code changed. express stays on 4.18.2, so the CORS patch in `middleware.js` still finds `app._router.stack`.
- **AC deviations**: None.

## System Invariants & Shared Callers Verified
- [x] Untouched callers: no source file changed. `middleware.js` starts and serves with the new versions (see the QA comment).
- [x] Multi-market behavior: every market calls the one API middleware image and `middleware.js` has no market branching. UK and DE were not run against a local middleware (no credentials).
- [x] Zero raw or hashed customer PII added to GTM `dataLayer`: no analytics code changed.

## Merge Danger
- **Door**: `Two-way`. A revert of `package.json` and `yarn.lock` restores the old versions. Nothing outside the repository changes.
- **Blast radius**: The API middleware container (`api.Dockerfile` runs `node middleware.js`) parses every request body and matches every route through these packages, so a regression would reach all 11 storefronts at once. The Nuxt storefront container does not run express. DevOps should be told about the `yarn.lock` change when this PR opens (shared path, all packages from `registry.yarnpkg.com`).

## Verifier Loop Results (Unit Tests & Linters)
- [x] Baseline locking tests passed: root Jest 192 of 192 suites, 1789 of 1789 tests; `integrations/` 58 of 58 suites, 528 of 528 tests (these drive the real express server through supertest).
- [x] New unit tests added & passing: none added. A lockfile change cannot fail a spec. The checks are the scan, the lock diff and the middleware probes in the QA comment.
- [x] `yarn build` passes with the same 26 warning lines as before the change.
- [ ] Local browser smoke (Step 5b): `PASS` for cart and checkout start on `LOCALHOST_ISO_CODE=GB` (loads `en-GB`) and `DE` (loads `de-DE`) against the local middleware and the dev settings. `SKIPPED`: login, payment, and store results (see the QA comment)
````

---

## 3. Copy-Ready Jira `@QA` Handover Comment

````markdown
### Ready for QA: BS-4038

**Where this build differs from the acceptance criteria (please test against this):**
None. The build follows every acceptance criterion as written.

**What was built:**
- The API middleware now installs body-parser 1.20.9, path-to-regexp 0.1.13 and proxy-addr 2.0.8 under the unchanged express 4.18.2. Customers should see no difference.
- The next `sec-baseline` scan no longer lists any finding for these three packages. Two express findings and the qs findings on express's own qs 6.11.x stay open on purpose, and a follow-up ticket covers the express 4.22.3 refresh.

**Environment / Config / Bloomreach Dependencies:**
- No Bloomreach, CMS or environment variable change.
- DevOps is told about the `yarn.lock` change when the PR opens (shared path, no registry host change).

**Local browser smoke (dev machine):**
- `PASS` (partial). `http://localhost:3000` with key `GB` (loads `en-GB`) and key `DE` (loads `de-DE`), against the upgraded middleware on `localhost:8181` and dev settings. On both: the home page and a product page load, adding a product puts it in the cart at the right price, and Go to checkout opens `/checkout-login` with the guest-checkout form and an order summary (German labels on DE). The middleware log showed no errors. The checkout page showed no console errors. The home page showed an image-proxy error and Vue warnings that come from the local setup and the CMS components, not from express; there was no side-by-side run on the old versions.
- `SKIPPED`: a real login, a wrong-password login, the payment step, and any form submit. The store finder page, filters and map load on both, but a London search returned no stores because the dev Maps key cannot look up addresses, so store results were not seen.
- Two guest carts (brake pads, lighting set) were left on the dev store by this run.

**How to Test (Step-by-Step Smoke Check):** on UAT after the deploy.
1. **Happy Path**: log in, add a product to the cart, start checkout and open the store finder on UK and DE. All should work as before the change.
2. **Edge Case / Empty State**: log in with a wrong password. The usual error message should appear, which shows error bodies still parse.
3. **Regression Check (Untouched Flows)**: checkout start on UK still reaches the payment step. `/find-a-store` and individual shop pages behave as before.
4. **Multi-Market / Cloudflare Note**: one API middleware image serves every market, so UK and DE are a sample of the same code path.
5. **Security scan (AC1)**: run `sec-baseline scan --target brompton-vsf` on the merged branch. No finding should remain for proxy-addr, path-to-regexp or body-parser. The two express findings and the qs findings on the qs 6.11.x that express ships with stay open on purpose.

**What to watch for after the deploy:** the API container logs. New `PayloadTooLargeError`, "Failed to resolve apiClient or function" or JSON parse errors that were not there before would point at this change. If one appears, revert `package.json` and `yarn.lock` (nothing else changed) and tell the developer.

**Already checked by the developer (old versions against new, dev settings):**
- The API middleware starts, `/healthz` returns `ok`, an allowed origin is echoed and a disallowed one is refused, an unknown route returns the same 404, bad JSON returns the same 400, and an oversized body gives the same error.
- `/bigcommerce/config` returns HTTP 200 with the same 669-byte config JSON on both versions.
- Root Jest (192 of 192 suites) and the `integrations/` suite (58 of 58 suites, which run real requests through express) pass. The build passes with the same warnings as before.
- `sec-baseline` run `20261210T091013Z`: every proxy-addr, path-to-regexp and body-parser finding is gone. The scan also lists 36 findings that the earlier scan did not, all on packages this change does not touch (they look like advisories published since the earlier scan; that was not checked). Dependency-Check and SonarQube could not run (no Docker), as in the earlier run.
````
