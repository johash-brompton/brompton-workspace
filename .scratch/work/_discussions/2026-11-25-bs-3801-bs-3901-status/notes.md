---
title: Where BS-3801 and BS-3901 stand, and what comes next
status: done
created: 2026-11-25
lastTouched: 2026-11-25
sessions: []
openQuestions: 0
---

## Summary

**Final idea**: both tickets are further along than their manifests said. Both branches are pushed with draft PRs to `dev` (#1830 BS-3801 @ `7bb3969e`, #1831 BS-3901 @ `12b0d47e`). BS-3801 was held by one re-review blocker and an uncommitted brand pass; BS-3901 passed review on 23 Nov but sits on BS-3801's first commit, with a stale contract alert and a manifest behind git. This discussion settled the path for both to leave draft.

**Decisions, in run order**
- **Q2, B1 (BS-3801)**: hover keeps `#002FA7`, white text and the shared light shadow; press stays flat `#002FA7` with no dark corners, underline or ripple; the browser's tap highlight is left alone. D13 and C1 reworded, S3 asserts the press rule. Reason: prod buttons and prototype v1.8 have no colour change; the black press and ripple come from `sf-button`, not the design. Browser-checked on `us.localhost:3000`.
- **Q3, nits**: fix N1, N5 (one page-local custom property for `#002FA7`), N6 (split P1); leave N2, N3, N4, N7; N8 becomes its own small ticket covering both allow-lists.
- **Q4, commit shape**: one second commit `style(BS-3801)` on the same branch (brand pass + B1 + N1/N5/N6); #1830 updates in place; `/senior-review BS-3801` before leaving draft.
- **Q7, release (N9)**: #1830 merges into `dev` after review, with "Do not promote to prod until BS-3804 makes Send Request work, unless the store-finder flag is off in prod" in the PR and QA handover. Prod flag value still unknown.
- **Q5, BS-3901 follows**: developer merges BS-3801's branch into BS-3901's (no force-push), switches #1831's base to BS-3801's branch, then `/sync-ticket BS-3901` and `/senior-review BS-3901`.
- **Q6, scan check**: pre-existing lock-file findings; one line in both PR descriptions; separate `/security-scan brompton-vsf`.

**Order of work**: `/implement-ticket BS-3801` Review Fix Pass (Q2, Q3; handover lines from Q7, Q6) → developer commits and pushes → `/senior-review BS-3801` → developer merges BS-3801's branch into BS-3901's, pushes normally, and switches #1831's base to BS-3801's branch → `/sync-ticket BS-3901` → `/senior-review BS-3901` → take both out of draft. Later: `/stow-knowledge BS-3901` (`wikiStowed: false`), N8 ticket, `/security-scan brompton-vsf`.

**Left open**: none. Unknown fact: whether `NUXT_ENV_STORE_FINDER_ENABLED` is on in prod (repository variable unreadable here); whoever promotes checks it.

**Research files**: none. Facts came from the workspace, `brompton-vsf` (`origin/dev` @ `91b8ceff`), the dev server, GitHub reads, and the public prototype v1.8 file.

## Idea

(Confirmed by developer, "yes", 2026-11-25, after a first "Dig deeper.") Both tickets are further along than their manifests say: both branches are pushed and each has a draft PR to `dev`. BS-3801 is held by one decision blocker from today's re-review (the Send Request hover shadow) and its brand-style pass is not yet committed or pushed. BS-3901 passed its review on 23 Nov but is built on BS-3801's first commit only, its PR to `dev` carries BS-3801's commit as well, and its contract alert is stale. This discussion settles, in order, what BS-3801 needs to leave draft and how BS-3901 follows it, so `/implement-ticket`, `/sync-ticket` and `/senior-review` can run without stopping.

## Open questions

| Q | Title | Depends on | Settled by |
|---|---|---|---|

## Settled

### Q1: Confirm the idea (2026-11-25)
- **Asked**: first restatement (order of the remaining steps), then the revised one after "Dig deeper.", then once more after Q2.
- **Answers, in the developer's words**: "Dig deeper." then "yes".
- **Confirmed reading**: the `## Idea` paragraph as revised. This discussion settles what BS-3801 needs to leave draft PR #1830 (B1, nits, how the brand pass is committed), how BS-3901 follows (rebase onto BS-3801's new tip, PR #1831 base), and the failing scan check. Next commands are `/sync-ticket BS-3901` and re-reviews.

### Q6: The failing "Scan storefront and middleware" check (2026-11-25)
- **Asked**: treat it as pre-existing on `dev`, add one line to both PR descriptions, and handle the findings with a separate `/security-scan brompton-vsf`; or chase them in these PRs?
- **Answer, in the developer's words**: "yes."
- **Confirmed reading**: not a blocker for #1830 or #1831. Both PR descriptions (`BS-3801/` and `BS-3901/pr-and-qa-handover.md`) gain: "The Trivy scan failure predates this branch; no dependency file changed." The lock-file findings are handled by a separate `/security-scan brompton-vsf` and the `SEC-` tickets it opens.

### Q5: How BS-3901 follows BS-3801's second commit (2026-11-25)
- **Asked** (revised after the developer asked for a way round force-pushing and its risk): merge `feature/BS-3801-test-ride-page-shell` into BS-3901's branch with a normal push, switch #1831's base to BS-3801's branch, then `/sync-ticket BS-3901` and `/senior-review BS-3901`; or rebase with a lease-protected force push?
- **Answer, in the developer's words**: "Is there a better workaround that a force-push? And if we are to do a force push for 3901, what's the risk?" then "yes."
- **Confirmed reading**: after the developer pushes BS-3801's second commit, the developer merges `feature/BS-3801-test-ride-page-shell` into `feature/BS-3901-test-ride-desktop-layout`, resolves the `TestRide.scss` and `TestRide.spec.ts` conflicts in that merge commit, and pushes normally. The developer switches PR #1831's base to `feature/BS-3801-test-ride-page-shell`, so it shows only BS-3901's changes; when #1830 merges into `dev`, #1831 retargets to `dev`. Then `/sync-ticket BS-3901` (C1 change, stale `implementation` note and `review-findings.md`, new SHAs) and `/senior-review BS-3901` on the merged tip. Agents run none of the git or GitHub steps.

### Q7: When BS-3801's page may go live, N9 (2026-11-25)
- **Asked**: merge #1830 into `dev` once reviewed, with a line in the PR description and QA handover that it must not be promoted to prod until BS-3804 makes Send Request work, unless the store-finder flag is off in prod; or hold #1830 in draft until BS-3804?
- **Answer, in the developer's words**: "yes."
- **Confirmed reading**: #1830 merges into `dev` after the re-review passes. `BS-3801/pr-and-qa-handover.md` (PR description and Jira QA handover) gains the line: "Do not promote to prod until BS-3804 makes Send Request work, unless the store-finder flag is off in prod." The prod value of `<instance>_NUXT_ENV_STORE_FINDER_ENABLED` is still unknown and is checked by whoever promotes. N9 is closed as accepted with that guard.

### Q3: Which BS-3801 nits go into the second commit (2026-11-25)
- **Asked**: fix N1, N5, N6; leave N2, N3, N4, N7, N8 (N8 to its own ticket), with the N8 trade-off stated.
- **Answer, in the developer's words**: "yes"
- **Confirmed reading**: the second commit fixes **N1** (type comment at `types/bloomreach/VueStorefrontConfigBR.ts:139` matches the spec's wording), **N5** (`#002FA7` defined once as a page-local custom property on `.test-ride__submit` and used by the base, hover and new press rules), and **N6** (P1 at `TestRide.spec.ts:46-64` split so each `it` checks one behaviour). N2, N3, N4 and N7 stay as recorded spec or developer choices. N8 (`target` without `rel` in the `whatToExpectItems` allow-list copy and in `sanitizeHtmlValue`) is left in this PR and becomes a separate small ticket covering both.

### Q4: How the brand pass and B1 fix reach PR #1830 (2026-11-25)
- **Asked**: one second commit on `feature/BS-3801-test-ride-page-shell` (brand pass + B1 press fix + Q3's nits), pushed to the same branch so #1830 updates, `/senior-review BS-3801` before leaving draft; or a separate styling PR?
- **Answer, in the developer's words**: "yes"
- **Confirmed reading**: one second commit `style(BS-3801): ...` on the same branch holding the 25 Nov brand pass, the Q2 press fix and the nits Q3 keeps. The developer commits and pushes it; #1830 updates in place; `/senior-review BS-3801` runs on it before #1830 leaves draft. No separate PR. BS-3901 then needs one rebase.

### Q2: BS-3801 B1, Send Request's hover and press look (2026-11-25)
- **Asked** (after three revisions driven by the developer's checks of prod, the prototype and their screenshots): "Our CSS keeps the press flat `#002FA7` with white text, removing the shared button's black corners, underline and ripple. Hover keeps the shadow, and the browser's tap highlight is left alone, as it is on every other site button. Or design a lighter-blue pressed state on purpose (`#1565C0`, pale text)?"
- **Answers, in the developer's words**: "The shadow is okay to be there. But clicking on "Send Request" button, makes it black and has an animation for a second. We don't have that in the prototype." Then, to the recommendation: "yes."
- **Confirmed reading**:
  - **Hover**: background stays `#002FA7`, text stays white, and the shared `sf-button` light grey shadow (`::before` at opacity 0.25) is allowed. No opacity change.
  - **Press (`:active`)**: background stays flat `#002FA7` with white text. No near-black `--c-primary-variant` corners, no underline, and no ~0.8s ripple on release.
  - **Tap highlight**: the browser's own tap highlight is not suppressed, matching the rest of the site. No lighter-blue pressed style is designed.
  - D13 and contract C1 in `BS-3801/agent-tech-spec.md` are reworded from "hovering changes nothing" to this reading, and S3 gains assertions for the press rule. Fixing B1 means neutralising the press and keeping the hover shadow. `/implement-ticket BS-3801`'s Review Fix Pass applies it. BS-3804's later `:disabled` rule has to sit alongside the new press rule (flag on C1).

## Facts found

### Git and GitHub (`brompton-vsf`, fetched 2026-11-25, `origin/dev` @ `91b8ceff`)
- `feature/BS-3801-test-ride-page-shell` local = remote = `7bb3969e`. Draft PR #1830 to `dev`, opened 2026-11-23, mergeable, no reviews, no comments.
- `feature/BS-3901-test-ride-desktop-layout` local = remote = `12b0d47e` (one commit on `7bb3969e`). Draft PR #1831 to `dev`, opened 2026-11-25 05:10, mergeable, no reviews. Because its base is `dev`, not BS-3801's branch, PR #1831 shows both commits (BS-3801's nine files and BS-3901's three).
- Working tree on the BS-3801 branch: uncommitted `TestRide.scss` (+20/-4) and `TestRide.spec.ts` (+33), the 25 Nov brand pass (grill D11 to D14). Not on GitHub. `.nvmrc` untracked, stays out.
- `61bc4263..origin/dev` = four BS-1400 commits, touching only `StoreFinderDetails.*`; no overlap with `pages/TestRide/` or `nuxt.config.js`.
- CI on both PRs: three `test` jobs pass; "Scan storefront and middleware" (Trivy, `vuln,secret`, HIGH/CRITICAL) fails. It also failed on merged PR #1829 (BS-1400), so it is not caused by these branches.

### BS-3801 (`.scratch/work/BS-3801/`)
- `manifest.json`: stage `IN_REVIEW`; `seniorReview` BLOCKED, 2026-11-25, 1 blocker. 3.5 SP (rationale's 25 Nov line moves it from 3.0 for the brand pass; consistent).
- `review-findings.md` (re-review 2026-11-25 on `7bb3969e` + brand diff, base `91b8ceff`): 19/19 Jest green, blueprint audit clean, split confirmed, 23 Nov nits N2/N3/N5/N6 fixed.
  - **B1 (decision)**: `TestRide.scss:55-58` `&:hover` resets only background and colour; the shared `sf-button` stylesheet still turns on a grey drop shadow on hover and an underline plus dark corners on press, so C1's "hovering changes nothing" (D13) does not hold. Read from CSS, not seen in a browser. Option 1 (recommended there): `--button-box-shadow-opacity: 0` on hover; press stays as shared. Option 2: also neutralise `:active`.
  - Nits N1 to N9: type comment wording (N1), route and `head` untested (N2), margins untested by design (N3), style tests read text not render (N4), raw `#002FA7` twice (N5), P1 tests several behaviours (N6), no log on English fallback, developer's choice (N7), `target` without `rel` in the allow-list copy (N8), page goes live with a no-op button under the store-finder flag (N9).
- `pr-and-qa-handover.md`: plans the brand pass as a second commit `style(BS-3801): ...` on the same branch.

### BS-3901 (`.scratch/work/BS-3901/`)
- `manifest.json`: stage `DONE`; `seniorReview` PASSED 2026-11-23, 0 blockers, 5 nits. `implementation.note` still says the three files are "Uncommitted", but they are committed as `12b0d47e` and pushed: the manifest is behind git.
- `review-findings.md` is still the 23 Nov BLOCKED file (B1 to B3), superseded by the PASSED re-review in the manifest; the dashboard tab will show stale blockers.
- `siblingSync.stale: true`: BS-3801 changed contract C1 on 2026-11-25 (brand pass). Per AGENTS.md §5 this stops `/technical-analysis` and `/implement-ticket` on BS-3901 until `/sync-ticket BS-3901`.
- BS-3901's branch does not contain the brand pass; once BS-3801's second commit lands, BS-3901 needs that commit under it, and a rebase in a product repo is the developer's to run.
- `wikiStowed: false`; Jira not stale; handover leaves PR target (dev after BS-3801 merges, or stacked) to the developer.

### BS-3801 B1, checked in a browser (2026-11-25, this discussion)
- Dev server `http://us.localhost:3000/find-a-store/test-ride` (US channel, working tree of `feature/BS-3801-test-ride-page-shell` @ `7bb3969e` + brand diff; page shows Bilo-Medium, `rgb(0, 47, 167)` button). Viewport 800x600 in the browser pane.
- At rest: `#test-ride-submit::before` opacity `0`, box-shadow `rgb(166,166,166) 4px 12px 24px 0px`, z-index `-1`; no ancestor up six levels has a background or stacking context, so nothing hides the pseudo-element.
- Real mouse hover: `::before` opacity `0.25`; background stays `rgb(0, 47, 167)`, text white, background-image `radial-gradient(circle, transparent 1%, rgb(19,19,19) 1%)` at `15000%` (transparent centre covers the button). Zoomed screenshot shows a soft grey shadow under the button. **B1's hover shadow is confirmed, visible.**
- Press (`:active`) not reproducible with the pane's tools; from `node_modules/@storefront-ui/shared/styles/components/atoms/SfButton.scss:64-70`: `--button-box-shadow: none` (shadow goes), gradient `transparent 40%` with `background-size: 100%` (dark `rgb(19,19,19)` = `--c-primary-variant` → `--c-black-lighten`, `assets/styles/variables/_colors.scss:81`, around a blue centre), and `--button-text-decoration: underline`. Read from CSS only.
- Source lines: `pages/TestRide/TestRide.scss:45-63` (hover rule resets only `background-color` and `color`), `pages/TestRide/TestRide.vue:22-28` (`class="sf-button test-ride__submit"`), `SfButton.scss:29-37` (shadow mixin, opacity 0 at rest), `:60-63` (hover opacity 0.25), `helpers/_layout.scss:42-69` (mixin draws `::before` with `opacity: var(--button-box-shadow-opacity)`).
- **Developer input (2026-11-25)**: "I checked other buttons on the prod site, and also checked the prototype. There's no color change it seems. And you are checking with the popup overlay open i think."
- **Overlay check**: no fixed or sticky element over 300x200 on the page, no Cookiebot dialog. The dark band in the first screenshots was the browser pane reporting `prefers-color-scheme: dark` while `html` and `body` have a transparent background, so the canvas went dark. Not an overlay. Rechecked with the pane forced to light: at rest no shadow; on real hover `::before` opacity `0.25` and a faint grey shadow shows under the button (zoomed screenshot). B1 holds in light mode.
- **House button** `components/brompton/atoms/BrButton/Button.scss:28-47` (`BrButton`, used by Login, OrderConfirmation, Product, PaymentMethods): same shadow mixin at opacity 0, but its `&:hover` only sets `background: var(--button-hover-background, var(--c-primary))` and colour; it never raises `--button-box-shadow-opacity`. So site buttons get no hover change and no shadow, which matches what the developer saw on prod. Its `&:active` (`:41-47`) is the same as `sf-button`'s press (underline, `transparent 40%` gradient, `background-size: 100%`), so every site button already has that press look. `CountrySelector.scss:16` also pins `--button-box-shadow-opacity: 0`.
- `BrButton.vue` is a functional component with `type` (default `button`) and `disabled` props. The BS-3801 spec and grill never weighed it; they chose the raw `sf-button` class (`agent-tech-spec.md:292`, D11).
- **Developer input (2026-11-25)**: "The shadow is okay to be there. But clicking on "Send Request" button, makes it black and has an animation for a second. We don't have that in the prototype. The prototype only has a blue color fill and I think there's a slight opacity adjustment on hover."
- **Prototype v1.8 CSS** (public `https://bitmassive.github.io/mockups/online-booking-1.8.html`, fetched 2026-11-25, 394,289 bytes, copy in the session scratchpad): `.bk-submit` (line 468) is `background: var(--cta)` (`--cta: #002FA7`, line 18), white bold uppercase, no `transition`. The file has no `:hover`, `:active` or `:focus` rule for `.bk-submit` or `.btn`. Its only hover rules are on `.tag .x`, `.bk-chip-more` and `.hnav button`, and it has no `:active` rule at all. `tr-disabled-look` is toggled by `refreshSubmit()` (line 2671) but has no CSS rule in the file. **No opacity change on hover was found in the prototype's CSS.**
- **Why the press goes dark and animates** (`SfButton.scss:12-14,64-70`): on `:active` the gradient becomes `transparent 40%` with `background-size: 100%`, so near-black `--c-primary-variant` corners close in around a blue centre, and the label is underlined. `:active` sets `--button-transition: background 0s`. On release the base `transition: background 0.8s` brings back the hover gradient at `15000%`, which plays as a ripple for about 0.8s. That is the "animation for a second".
- **Developer screenshots (2026-11-25)** of prototype v1.8 in a phone frame: at rest Send Request is `#002FA7` with white text; while clicked it shows a lighter mid blue (about `#1565C0`) with pale blue text, covering the whole button. Developer: "Can you see when it's clicked there's a difference?"
- **Where the clicked colour comes from**: nothing in v1.8's code draws it. `.bk-submit` has no `:hover`/`:active`/`:focus` rule, `bkSubmit()` (lines 2673-2687) only flashes empty fields or moves to the confirm screen, and `:focus-visible` (line 41) is a 2px outline, not a fill. The prototype sets `-webkit-tap-highlight-color: transparent` only on two other button styles (lines 664-672, 792-799), not on `.bk-submit`. A semi-transparent light blue laid over the whole button (dark blue turns mid blue, white text turns pale blue) matches the browser's own tap highlight on a touch screen or a phone-emulated browser. **Probable, not reproduced**: the browser pane sends clicks as mouse clicks, so it cannot show a tap highlight.
- `brompton-vsf` sets `-webkit-tap-highlight-color` nowhere (`assets`, `components`, `pages`, `layouts`, Storefront UI shared styles), so the real page gets the same browser highlight on phones whatever press style the page sets.
- **Store-finder flag**: `NUXT_ENV_STORE_FINDER_ENABLED` comes per instance from a GitHub repository variable `<instance>_NUXT_ENV_STORE_FINDER_ENABLED` (`.github/workflows/deploy-vue-storefront-cloud.yml:251`, `.vuestorefrontcloud/docker/Dockerfile:77,154`); `.env:178` sets it `true` locally. The workspace guard denies reading repository variables, and a public curl to `uk.brompton.com` returned no status in this shell, so whether the flag is on in prod is **unknown**.
- **Developer asked (Q5, 2026-11-25)**: "Is there a better workaround that a force-push? And if we are to do a force push for 3901, what's the risk?"
- **Branch-sync convention in `brompton-vsf`**: in the last 400 commits on `origin/dev`, one feature branch was brought up to date by merging the base into it (`Merge branch 'dev' of ... into feature/BS-1461-find-a-store-translations`). `dev`, `stage` and `main` also move by merge (`Merge branch 'main' into stage`, `... into dev`). PRs land as merge commits (12 in that window). No rule forbids merge commits on feature branches.
- **BS-3901 branch**: only commit past `7bb3969e` is `12b0d47e`, authored by the developer alone. PR #1831 is a draft with 0 comments and 0 reviews, so no review thread hangs on the old SHA.
- **How GitHub shows a stacked PR after a merge**: the PR diff runs from the merge base. After `feature/BS-3801-test-ride-page-shell` is merged into BS-3901's branch, the merge base is BS-3801's tip, so #1831 based on BS-3801's branch shows only BS-3901's changes (plus any conflict resolution in the merge commit).
- **Failing scan on #1830** (run 45182054298, log saved in the session scratchpad): Trivy lists only dependency findings from the lock file, e.g. CRITICAL `cipher-base` 1.0.4, `elliptic` 6.5.7, `form-data` 3.0.1/4.0.0, `pbkdf2` 3.1.2, `proxy-addr` 2.0.7, `sha.js` 2.4.11, `shell-quote` 1.8.1, `tar` 6.2.0; HIGH `@xmldom/xmldom` 0.7.9 (many), `axios` 0.28.0, `@fastify/busboy`, `@babel/plugin-transform-modules-systemjs`. `git diff --name-only 61bc4263 origin/feature/BS-3901-test-ride-desktop-layout` changes no `package.json` or lock file, so neither branch adds or moves a dependency. Merged PR #1829 failed the same check, so the check is not required for merging.
- Workspace security tickets `SEC-1` to `SEC-4` target `brompton-integrations` only; `SEC-CVE-2026-111497` (Node Brotli) spans all three repos. No ticket covers these `brompton-vsf` lock-file findings. `brompton-vsf/.sec-baseline/` exists (`latest.json`, `plan.json`), so a `/security-scan` has run on it before.

### Earlier discussions
- `2026-11-23-bs-3801-bs-3901-review-findings` (done): split, full-bleed hero, gutter padding, 1400px cap, contract-only tests, nits.

## Next question

None. Discussion done.

## Verification of the handoff steps (2026-11-25)

Checked after the developer reported Steps 1 to 6 done. `brompton-vsf` fetched; `origin/dev` @ `5ab9b7b6`.

**Done as planned**
- Step 1 and 2: `feature/BS-3801-test-ride-page-shell` = `be19b298` `style(BS-3801)` on `7bb3969e`, local = remote. `.nvmrc` still untracked. `TestRide.scss` has `--test-ride-submit-blue` on `&__submit`, the hover rule, and `&:active { --button-text-decoration: none; background: var(--test-ride-submit-blue); }` (Q2, N5). N1 comment matches. BS-3801 handover carries the do-not-promote and Trivy lines (Q6, Q7).
- Step 3: BS-3801 manifest `seniorReview` PASSED 2026-11-25, 0 blockers; stage `DONE`.
- Step 4: `feature/BS-3901-test-ride-desktop-layout` = `1d4a19bb`, a merge of BS-3801's branch into `12b0d47e`; no force-push (`12b0d47e` still in history). Merged tip keeps BS-3801's press rule and BS-3901's seven `for-desktop` blocks and its `desktop layout (BS-3901)` tests. Jest on the tip: TestRide, load and PageHero specs 61/61 green; ESLint clean.
- Step 5: BS-3901 `siblingSync.stale` false; `implementation` note now says committed and pushed with `1d4a19bb`; `review-findings.md` marked SUPERSEDED; handover has Trivy line, stacked PR target, and new Depends on.
- Step 6: BS-3901 manifest `seniorReview` PASSED 2026-11-25, 0 blockers; stage `DONE`.
- Both PRs `MERGEABLE` against `dev` despite `5ab9b7b6` touching `types/bloomreach/VueStorefrontConfigBR.ts`.

**Not done or stale**
- PR #1831 base is still `dev`, so it lists BS-3801's nine files (Q5 said switch it to `feature/BS-3801-test-ride-page-shell`).
- PR descriptions on GitHub were not refreshed: #1830's body has no do-not-promote or Trivy line; #1831's body still says it depends on `7bb3969e` only and has no Trivy line. The handovers hold the right text.
- Both PRs are still drafts.
- `BS-3801/review-findings.md` still opens with the 25 Nov BLOCKED verdict on `7bb3969e`, with no record of the re-review on `be19b298`, while the manifest says PASSED. `BS-3901/review-findings.md` says "fresh re-review pending on merged tip `1d4a19bb`" although the manifest says PASSED. BS-3801's `verifiedCommit` still names `d2a7a8fb`.

**Knock-on, expected**: `node scripts/check-contracts.mjs` flags BS-3801#C1 for BS-3802, BS-3803 and BS-3804, BS-3901#C1 for BS-3803, and BS-3901#C2 for BS-3804 (all `READY_TO_IMPLEMENT`). Each needs `/sync-ticket` before `/implement-ticket`; BS-3804 most of all, because its `:disabled` rule meets the new press rule.
