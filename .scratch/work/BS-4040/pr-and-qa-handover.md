<!--
Dashboard parser contract: do not rename or renumber these headings or reorder these fences:
- `## 1.` (the branch and commit heading), followed by its three-backtick `text` fence
- `## 2.` (the pull request description heading), whose four-backtick `markdown` fence is the first in the file
- `## 3.` (the Jira QA handover heading), whose four-backtick `markdown` fence is the second in the file
- The dashboard finds these headings by their title text, so keep the three titles below byte-exact; this comment paraphrases them on purpose
-->
# `BS-4040`: Pull Request & QA Handover (`pr-and-qa-handover.md`)

> **Human-Controlled Git Rule**: Agents never run `git commit`, `git push`, or `gh pr create`. Use the copy-ready blocks below when you create your PR and hand the ticket over to QA.

---

## 1. Suggested Branch & Commit Message

```text
Branch: feature/BS-4040-sharp-node-forge-upgrade
Commit: fix(BS-4040): upgrade sharp to 0.35.6 and node-forge to 1.4.4 under ipx
```

The branch already exists in the sandbox worktree `brompton-vsf-bs4040`, cut from `origin/dev` @ `f3c56780` (BS-4037 and BS-4038 are both merged there). Both files are unstaged. The worktree also holds a git-ignored `.env` copy and a `.sec-baseline/` folder; neither is tracked, so delete them only if you no longer want them.

---

## 2. Copy-Ready Pull Request Description

````markdown
## Summary (BS-4040)
- **Jira Ticket**: [https://brompton.atlassian.net/browse/BS-4040](https://brompton.atlassian.net/browse/BS-4040)
- **Parent Epic**: None (security task)
- **What Changed**:
  - `package.json` `resolutions` gets one new entry, `"sharp": "0.35.6"`. ipx 0.9.11, the image proxy behind `<nuxt-img>`, asks for `sharp ^0.30.7`, and that range can never reach a fixed release, so only a pin moves it.
  - `yarn.lock` now resolves node-forge 1.4.4 with no pin. node-forge 1.4.5 was published on 2026-12-14, the day of this change, so a plain lock refresh picks it. The entry is held at 1.4.4, the version reviewed in refinement, with the registry's own integrity hash, and `yarn install --frozen-lockfile` accepts it. A later lock refresh may move it to 1.4.5.
  - sharp 0.35.6 ships its native binary as prebuilt `@img/sharp-*` optional packages, so the lock gains those (Linux x64 included) and drops prebuild-install, tar-fs 2.1.1 and twelve helpers only they used. detect-libc moves from 2.0.2 to 2.1.2 and a second semver entry (7.8.6) appears, both requested only by the new sharp. No other package changed version, and every entry resolves from `registry.yarnpkg.com`.
  - No application code changed.
- **AC deviations (accepted by the developer as risk owner, 2026-12-14)**:
  - V1: node-forge 1.4.4 instead of the 1.4.1 the ticket names, because 1.4.4 also fixes five advisories published after the ticket was written.
  - V3: sharp 0.35.6 instead of 0.35.5. It clears the same four advisories and fixes a PNG decode regression in 0.35.x.

## System Invariants & Shared Callers Verified
- [x] No application code changed; the diff is `package.json` (1 line) and `yarn.lock`.
- [x] All 11 storefronts share one install and one build. Every market's header flag goes through the same sharp call, so a sharp failure would hit every market at once; UK and DE were smoke-tested locally on the built app.
- [x] Zero raw or hashed customer PII added to GTM `dataLayer`.
- [x] Every added or changed lock entry resolves from `registry.yarnpkg.com`. DevOps to be told about the `yarn.lock` change (shared path, no approval needed): sharp now installs its Linux binary from `@img/sharp-*` optional packages instead of an install-time download.

## Merge Danger
- **Door**: Two-way. Reverting the commit restores the old lock entries and removes the pin, and the next install puts sharp 0.30.7 and node-forge 1.3.1 back. No data, CMS, config or external system changes.
- **Blast radius**: The `/_ipx` image route on the live storefront server, which resizes `static/` raster images: the header flag on every page of all 11 storefronts, the 404 page image, and the registered-bike photo in My Account. BigCommerce and Bloomreach images use full URLs and bypass it. Contract C1 goes to BS-4042, BS-4043, BS-4044 and BS-4055: whoever merges second reruns `yarn install` and checks sharp ≥ 0.35.6 (pinned), node-forge ≥ 1.4.4, one lock entry each, and the `@img/sharp-linux-x64` and `@img/sharp-libvips-linux-x64` entries.

## Verifier Loop Results (Unit Tests & Linters)
- [x] Baseline on untouched `origin/dev` `f3c56780`: `yarn build` exit 0 (11 warning lines), `yarn test` 192 suites / 1794 tests passed.
- [x] After the change: `yarn build` exit 0 with the same warning set (normalised diff empty), `yarn test` 192 suites / 1794 tests passed, `yarn lint` exit 0.
- [x] No new unit tests: a lockfile change cannot make a spec fail, and Jest stubs `NuxtImg`. The `sec-baseline` re-scan plays Red and Green instead.
- [x] Re-scan (`sec-baseline scan --only trivy,yarn-audit`, run `20261214T090024Z`): all 23 node-forge and sharp findings from run `20261108T162432Z` are gone (12 P1 node-forge, 4 P1 sharp, 7 P2/P3 node-forge), and no added package carries a finding.
- [x] Image proxy (`/_ipx`) on the built app, baseline and after: the UK and DE flags at 24×24 return 200 `image/webp`, `404.jpg`, `404-mobile.jpg` and `registered-bike.jpg` return 200 `image/jpeg`, and resized output has the right dimensions (flag 12×12, bike 200×150). `trim_5/404.jpg` changes from 200 to 500, the accepted residual behaviour from refinement. No sharp or ipx line in the server log.
- [x] Local browser smoke (Step 5b): PASS (`GB` and `DE` on `localhost:3000`; header flag on the home page and both 404 images on a missing URL). Details in the QA comment.
- [ ] Not proven here: the Linux binary loading inside the Alokai image. Only a UAT deploy proves it; do not merge to production before the header flag shows there.
- [ ] Windows only: `yarn install` exits 1 because `deasync` cannot spawn `node-gyp.cmd` on Node 22, as on untouched `origin/dev`. The lock was written with `yarn install --ignore-scripts` (no effect on version resolution) and `vue-demi`'s postinstall run by hand. sharp 0.35.6 has no install script, so it kept its binary. CI runs on Ubuntu and is not affected.
````

---

## 3. Copy-Ready Jira `@QA` Handover Comment

````markdown
### Ready for QA: BS-4040

**Where this build differs from the acceptance criteria (please test against this):**
- V1: The ticket says "node-forge 1.3.1 → 1.4.1". Built: node-forge 1.4.4, which also fixes five advisories published after the ticket was written. Risk accepted by the developer (Johash Perera) on 2026-12-14; security task, not routed to Product.
- V3: The ticket says "sharp 0.30.7 → 0.35.5". Built: sharp 0.35.6, a bug-fix release on 0.35.5 that clears the same four advisories and fixes a PNG decode problem. Risk accepted by the developer (Johash Perera) on 2026-12-14; security task, not routed to Product.

**What was built:**
- The storefront now installs sharp 0.35.6, the image library that resizes our own images such as the country flag in the header. It is pinned, because the image proxy would otherwise keep the old 0.30.7.
- node-forge, a library the image proxy's dev tooling pulls in but the live site never loads, moves to 1.4.4.
- No page, component or copy changed. Images should look the same; resized files may differ by a few bytes because the image library is newer.

**Environment / Config / Bloomreach Dependencies:**
- None in Bloomreach or env. The change is the dependency lockfile only.
- A UAT deploy is needed: it is the first place the new Linux image binary runs.

**Local browser smoke (dev machine):**
- PASS. URL `http://localhost:3000/`. Locale key `GB` (loads `en-GB`). Seen: header flag loaded at 24×24 (the local host is pinned to the United States shop, so the US flag shows); the UK and DE flag files returned 200 `image/webp` from the image proxy.
- PASS. URL `http://localhost:3000/this-page-does-not-exist-bs4040`. Locale key `GB` (loads `en-GB`). Seen: page served 404 with the desktop (1921×847) and mobile (750×750) 404 images loaded.
- PASS. URL `http://localhost:3000/`. Locale key `DE` (server-rendered `lang="de"`). Seen: header flag loaded at 24×24. The page switched to `en` after loading in the browser, because the API middleware was not running for this check, so the German copy itself was not checked; this story changes no copy.
- SKIPPED. Registered-bike photo in My Account: needs a signed-in test account and the API middleware. The image proxy returned it as 200 `image/jpeg` (resized to 200×150 on request); check it on UAT.

**How to Test (Step-by-Step Smoke Check):**
1. **Happy Path**: On UAT, open the UK and DE home pages and check the country flag shows in the header.
2. **Edge Case / Tie-Break / Empty State**: On UAT UK, open a URL that does not exist and check the 404 image shows at desktop and mobile widths.
3. **Regression Check (Untouched Flows)**: On UAT UK, open a product page and check its product images show; sign in with a test account and check the registered-bike photo shows in My Account.
4. **Multi-Market / Cloudflare Note**: Every market uses the same image library, so a failure would remove the header flag on all 11 storefronts at once while pages still render. If the flag is missing on UAT, stop the release and report it. Security check: run `sec-baseline scan --target brompton-vsf` on the merged branch; every dep:node-forge and dep:sharp finding should be listed as fixed.
````

---

## Notes

- **node-forge held at 1.4.4 (grill D1a, 2026-12-14).** Yarn picked 1.4.5 after the D1 recipe because 1.4.5 was published hours before this run. The developer chose to hold 1.4.4, the version reviewed in `research-node-forge.md`. The `node-forge@^1` lock entry was written as 1.4.4 with the registry's `resolved` URL and `integrity` hash, and `yarn install --frozen-lockfile` installed 1.4.4 without rewriting the lock.
- **DevOps.** Tell DevOps about the `yarn.lock` change when the PR opens, and record `askedOn` in `manifest.json` `devops`.
- **Contracts.** `node scripts/check-contracts.mjs check BS-4040` reports no consumer to re-sync: the C1 row is unchanged (node-forge 1.4.4 or later, sharp 0.35.6 or later).
- **BS-4038 manifest.** BS-4038 merged to `dev` (`f3c56780`, brompton-vsf #1850) but its manifest still says `IN_REVIEW` with no `shippedTo`.
