<!--
Dashboard parser contract: do not rename or renumber these headings or reorder these fences:
- `## 1.` (the branch and commit heading), followed by its three-backtick `text` fence
- `## 2.` (the pull request description heading), whose four-backtick `markdown` fence is the first in the file
- `## 3.` (the Jira QA handover heading), whose four-backtick `markdown` fence is the second in the file
- The dashboard finds these headings by their title text, so keep the three titles below byte-exact; this comment paraphrases them on purpose
-->
# `BS-3901`: Pull Request & QA Handover (`pr-and-qa-handover.md`)

> **Human-Controlled Git Rule**: Agents never run `git commit`, `git push`, or `gh pr create`. Use the copy-ready blocks below when you create your PR and hand the ticket over to QA.

> **Session log, 26 Nov 2026**: merged BS-3801 @ `aa6f7a5c` into this branch (`dd5532ba`, pushed); 9 suites and 152/152 tests, ESLint clean; `/senior-review` PASSED with 0 blockers and 5 nits; `/sync-ticket` found no clash with BS-3801 C1; US browser smoke re-run. PR #1831 is being switched to base #1830's branch (stacked); `pr-body-1831.md` holds the description to paste.

> **Rebuilt 23 Nov 2026 on its own branch.** The 22 Nov build lived in BS-3801's uncommitted tree. Review decision Q1 split the two stories, so this build sits on `feature/BS-3901-test-ride-desktop-layout`, cut from BS-3801's commit `7bb3969e`, with the 23 Nov spec and the Review Fix Pass applied. The earlier hunks in `snapshot-2026-11-23/` were reference only. Nothing was copied over BS-3801's committed lines.

---

## 1. Suggested Branch & Commit Message

```text
Branch: feature/BS-3901-test-ride-desktop-layout   (pushed; head dd5532ba)
Commits: 12b0d47e  feat(BS-3901) desktop layout (1400px band, store row, 45rem contact column, Send Request cap, PageHero eager prop)
         1d4a19bb  earlier merge of BS-3801 @ be19b298
         dd5532ba  merge of BS-3801 @ aa6f7a5c (already contains origin/dev @ 5ab9b7b6)
Merge resolution: one conflict, pages/TestRide/TestRide.spec.ts. Kept BS-3801's two below-1024px tests, then BS-3901's describe('desktop layout (BS-3901)') block: 31 tests in the file.
Files vs BS-3801 (+137/-4): pages/TestRide/TestRide.vue, TestRide.scss, TestRide.spec.ts
Leave out: .nvmrc (untracked, stays out of every commit)
PR: #1831, stacked on #1830 (BS-3801, feature/BS-3801-test-ride-page-shell). Base is being switched from dev to that branch; merge #1830 first, then retarget #1831 to dev.
```

---

## 2. Copy-Ready Pull Request Description

````markdown
## Summary (BS-3901)
- **Jira Ticket**: [https://brompton.atlassian.net/browse/BS-3901](https://brompton.atlassian.net/browse/BS-3901)
- **Parent Epic**: [https://brompton.atlassian.net/browse/BS-3798](https://brompton.atlassian.net/browse/BS-3798)
- **What Changed**:
  - Stacked on #1830 (BS-3801), so the diff covers only this story. Merge #1830 first; this PR then targets `dev`.
  - Adds the wide layout of the test ride page from 1024px. Below 1024px nothing changes. All edits are in `pages/TestRide/` (`TestRide.vue`, `TestRide.scss`, `TestRide.spec.ts`).
  - The heading, intro, Model(s) and Closest store sections sit in a centred band with content up to 1400px wide. The banner stays full width.
  - Closest store gets a row with a map box (`#test-ride-map`) and an empty card cell (`#test-ride-store-cards`), which BS-3803 fills. From 1024px the cards sit on the left and the map on the right at equal widths; below that the map sits above the cards.
  - The contact section and Send Request are centred at 45rem.
  - PageHero gets `image-high-fetch-priority`, so the banner image loads with high priority instead of lazily.

## System Invariants & Shared Callers Verified
- [x] Untouched callers verified unbroken: no shared code changed. The styles are scoped to the page, PageHero only receives an existing prop, and `/find-a-store` and `StoreFinderDetails.vue` are not changed.
- [x] Multi-market: the layout is the same CSS on all 11 storefronts on the unprefixed path. Markets differ only in BS-3801's text and banner.
- [x] Zero raw or hashed customer PII added to GTM `dataLayer`. No `dataLayer` push.

## Merge Danger
- **Door**: `Two-way`. A revert alone restores BS-3801's one-column layout. No CMS, config, env or data change ships with it.
- **Blast radius**: Only the `/find-a-store/test-ride` page from 1024px. From 1024px the DOM order is map then cards while the screen shows cards then map; BS-3803 settles that when it fills the cards.

## Verifier Loop Results (Unit Tests & Linters)
- [x] Baseline locking tests passed: `pages/TestRide/TestRide.spec.ts`, `load.spec.ts`, `PageHero.spec.ts`, `StoreFinderBTRF.spec.ts`, `StoreFinderDetails.spec.ts`, `StoreFinderMap.spec.ts`, `useStoreFinder` specs
- [x] New unit tests added & passing: `pages/TestRide/TestRide.spec.ts` (10 new tests, 31 in the file). Full Jest suite: 184 suites, 1581 tests.
- [x] Linter & TypeScript checks passed: ESLint clean on `pages/TestRide`.
- [x] Local browser smoke (Step 5b): `PASS` (`http://us.localhost:3000/find-a-store/test-ride` at 1022, 1024, 1280 and 1600px). Banner not seen in the browser because no `heroImage` is filled in Bloomreach yet; the high-priority prop is covered by a unit test. At 1024px the site header's icons cause a small sideways scroll, which `/find-a-store` also shows.
````

---

## 3. Copy-Ready Jira `@QA` Handover Comment

````markdown
### Ready for QA: BS-3901

**What was built:**
- On a window 1024 pixels or wider, the request page centres its heading, intro, model section and store row. Their content is at most 1400 pixels wide, and the banner above them still runs the full window width.
- In the closest store section the store cards sit on the left and the map on the right, in two equal columns. The card side is blank until BS-3803 ships.
- Contact details sit in a centred column 45rem (720 pixels) wide. Send Request below them has the same width and lines up with them.
- The banner pictures now load with high priority instead of lazily.
- Below 1024 pixels the page stays one column, with the map box above the card area.

**Environment / Config / Bloomreach Dependencies:**
- Find a Store must be switched on (`NUXT_ENV_STORE_FINDER_ENABLED`), or the route does not exist (BS-3801).
- The banner appears only when an editor has filled `testRideFormConfig.heroImage` for the market (BS-3801). Without it the page starts at the heading.
- Builds on BS-3801, which must merge first or ship in the same release.

**Local browser smoke (dev machine):**
- `PASS`. URL `http://us.localhost:3000/find-a-store/test-ride`, US storefront, run 26 Nov on `dd5532ba`. Seen at 1280 pixels: cards x=32 and map x=648, both 584 pixels wide; contact content 720 pixels and Send Request 720 pixels on the same left edge (x=272); no sideways scroll.
- `PASS`. Same URL at 1600 pixels. Seen: heading and model content 1400 pixels wide at x=92, so centred; cards and map 684 pixels each; contact content and Send Request 720 pixels at x=432.
- `PASS`. Same URL at 1022 and 1024 pixels (1022 stands in for 1023 because the pane's pixel ratio is 1.5). Seen: at 1022 the row is a block, the root is a 600 pixel column and the map sits above the empty card cell. At 1024 the row is flex, cards x=32 and map x=520 are each 456 pixels wide.
- `PASS`. Heading and intro band checked at the same widths; values match the 23 Nov UK run.
- Known and not caused by this change: at 1024 pixels `.header__icons` ends at 1174 pixels and the page scrolls sideways. `/find-a-store` does the same.
- `SKIPPED`: hero. No `heroImage` is filled in the CMS yet, so no banner renders. The high-priority load is covered by unit test T5.

**How to Test (Step-by-Step Smoke Check):**
1. **Happy Path**: Open `/find-a-store/test-ride` on the UK shop at 1280 pixels. The heading, intro, model section and store row run the window width with a 32 pixel gutter each side. In the store row the empty card cell is on the left and the grey map box on the right, at equal widths. Contact details sit in a centred column 45rem wide, and Send Request below them is the same width and lines up with them. Send Request is last and sends nothing.
2. **Wide window**: At 1600 pixels the content of the heading, intro, model section and store row is 1400 pixels wide and centred.
3. **Edge Case / Breakpoint**: At 1023 pixels the page is one column with a 16 pixel gutter and the map box sits above the card cell. At 1024 pixels the row appears.
4. **Hero**: On a test channel where an editor has filled `heroImage`, the banner's left edge is at x=0 and its width equals the window width at 1024 and 1280 pixels. The network panel shows the wide image requested with high priority. Without `heroImage` there is no banner (BS-3801).
5. **Regression Check (Untouched Flows)**: Verify `/find-a-store` and individual shop pages (`/find-a-store/stores/:id`) behave as before. The list stays 25rem wide from 1024 pixels and 30rem from 1200 pixels, Book a Test Ride on a store page still opens its overlay, and the request page has no sticky bar and no booking tray.
6. **Multi-Market / Cloudflare Note**: The layout is the same CSS on all 11 storefronts on the unprefixed path. Markets differ only in BS-3801's copy and banner.
````

---

## Notes

- **Review Fix Pass (23 Nov 2026)**: B1 was closed by BS-3801's `7bb3969e`, which gives the root no margin, so the banner is full-bleed. B2 and B3 are fixed in this build through the 23 Nov spec (T1 card-cell class; S1 to S3 scoped to their rule and `for-desktop` block). The nits that were settled are applied too: N1 (spec text), N2 (`align-items: stretch` dropped), N5 (T3 trimmed to its one assertion), N8 (`image-high-fetch-priority`), and N4 (noted on `BS-3901#C1`). See the Fix Pass Log in `review-findings.md`.
- **Accessibility note for BS-3803 (N4)**: from 1024 pixels the DOM order is map then cards, while the screen order is cards then map. BS-3803 settles that when it fills the card cell.
- **No Jest oracle (manual checklist rows cover these)**: the band's `width: 100%`, both `max-width` caps, the automatic side margins, Send Request's `max-width: 45rem`, `flex-direction: row`, `gap` and `flex: 1 1 0`. The browser numbers above confirm each one at 1024, 1280 and 1600 pixels.
- **Browser run**: this run used a dev server that another chat had already started from this `brompton-vsf` folder on port 3000. The page title read "Brompton UK" and hot reload served the new classes, so the key is `GB`.
- **Contracts**: BS-3901#C1 (store row for BS-3803) and #C2 (contact and Send Request width for BS-3804) match the built code. `node scripts/check-contracts.mjs check BS-3901` flags no consumer.
- No `[DEBUG-BS-3901]` line is in the diff. No endpoint or payload changed, so there is no Postman file.
