<!--
Dashboard parser contract: do not rename or renumber these headings or reorder these fences:
- `## 1.` (the branch and commit heading), followed by its three-backtick `text` fence
- `## 2.` (the pull request description heading), whose four-backtick `markdown` fence is the first in the file
- `## 3.` (the Jira QA handover heading), whose four-backtick `markdown` fence is the second in the file
- The dashboard finds these headings by their title text, so keep the three titles below byte-exact; this comment paraphrases them on purpose
-->
# `BS-3801`: Pull Request & QA Handover (`pr-and-qa-handover.md`)

> **Human-Controlled Git Rule**: Agents never run `git commit`, `git push`, or `gh pr create`. Use the copy-ready blocks below when you create your PR and hand the ticket over to QA.

> **All commits pushed (26 Nov 2026).** PR #1830 head is `aa6f7a5c`: four feature commits on `61bc4263`, then a merge of `origin/dev` @ `5ab9b7b6` (#1833, the consent checkbox) that merged without conflict. `/senior-review` on 26 Nov: PASSED, 0 blockers, 6 nits (`review-findings.md` section 5). The blueprint audit is 0 errors, 0 warnings. Still open: the `heroImage` smoke waits on Asitha adding the field in Bloomreach, the deploy step is not run, and the Cloudflare 404 purge note still applies.

---

## 1. Suggested Branch & Commit Message

```text
Branch: feature/BS-3801-test-ride-page-shell   (PR #1830 into dev; head aa6f7a5c; all commits pushed; D15 sanitizer change uncommitted in the working tree)
1. 7bb3969e  feat(BS-3801): add /find-a-store/test-ride page and wire the testRideFormConfig Bloomreach group
2. be19b298  style(BS-3801): set test ride text and Send Request in the Brompton brand toolkit styles
3. d43cbe18  refactor(BS-3801): drop the whatToExpectItems guard in the testRideFormConfig load
4. 54241cd7  style(BS-3801): keep the test ride page in a 600px column with a 16:10 banner and square map below 1024px
5. aa6f7a5c  Merge remote-tracking branch 'origin/dev' into feature/BS-3801-test-ride-page-shell
            (origin/dev @ 5ab9b7b6, #1833 consent checkbox; no conflict; drift note: dev-drift-1833.md)
Base:   61bc4263
Files in the PR (9):
        nuxt.config.js
        types/bloomreach/VueStorefrontConfigBR.ts
        stores/bloomreachVsfConfig.ts
        composables/useBloomreachVsfConfig/index.ts
        tests/__mocks__/bloomreachVsfConfig.mock.ts
        tests/unit/composables/useBloomreachVsfConfig/load.spec.ts
        pages/TestRide/TestRide.vue
        pages/TestRide/TestRide.scss
        pages/TestRide/TestRide.spec.ts
Left out: .nvmrc (untracked, not part of this story)
```

---

## 2. Copy-Ready Pull Request Description

````markdown
## Summary (BS-3801)
- **Jira Ticket**: [https://brompton.atlassian.net/browse/BS-3801](https://brompton.atlassian.net/browse/BS-3801)
- **Parent Epic**: [https://brompton.atlassian.net/browse/BS-3798](https://brompton.atlassian.net/browse/BS-3798)
- **What Changed**:
  - New page at `/find-a-store/test-ride`, registered in `nuxt.config.js` inside the existing `NUXT_ENV_STORE_FINDER_ENABLED` block. With the flag off the path falls through to the catch-all as it does today.
  - The page shows the heading, intro, Model(s), Closest store and contact sections, and a Send Request button, in one column. Send Request is `type="button"` and sends nothing yet; BS-3804 adds sending and BS-3803 adds the map and store cards.
  - The text comes from a new Bloomreach config group, `testRideFormConfig`, wired like the other groups (type, store field, one line in `load()`). A channel without the group stores `null` and the page shows fallback text from the code.
  - `whatToExpectItems` is sanitised with the sanitize-html defaults (no `allowedTags` or `allowedAttributes`), because Product fills it with the Bloomreach rich text editor. The defaults keep lists, paragraphs and links and strip scripts. `sanitizeHtmlValue` itself is unchanged.
  - An optional PageHero banner shows when `heroImage` is set. Below 1024px the content sits in a centred column up to 600px wide, with a 16:10 banner and a square map box. Fonts and the Brompton Blue button follow the brand toolkit.

## System Invariants & Shared Callers Verified
- [x] Untouched callers verified unbroken: `useBloomreachVsfConfig()` is still called only from `layouts/default.vue`, no other store reader uses `testRideFormConfig`, and PageHero, `/find-a-store` and `StoreFinderDetails.vue` are not changed.
- [x] Multi-market: the same unprefixed path on all 11 storefronts; each channel reads its own `testRideFormConfig` and falls back to the code text without it. Checked in the browser on US (group present) and UK (group absent).
- [x] Zero raw or hashed customer PII added to GTM `dataLayer`. The page pushes no event.

## Merge Danger
- **Door**: `One-way`. The new route replaces the live Bloomreach content page at `/find-a-store/test-ride` in UK, US, DE, FR, NL, IT, ES and JP. A revert brings that page back, but the edge cache for the URL has to be purged after the deploy (and after a revert) or it keeps serving the old response.
- **Blast radius**: `nuxt.config.js` routes, the Bloomreach config store and its `load()`, and the new `pages/TestRide/` files. Do not promote to prod with the store-finder flag on until BS-3804 makes Send Request work.

## Verifier Loop Results (Unit Tests & Linters)
- [x] Baseline locking tests passed: `load.spec.ts`, `PageHero.spec.ts`, `StoreFinderDetails.spec.ts`, `StoreFinderBTRF.spec.ts`, `StoreFinderMap.spec.ts`, `useStoreFinder` specs, `useGTM/helpers.spec.ts`, `RegistrationForm.spec.ts`, `Register.spec.ts`
- [x] New unit tests added & passing: `pages/TestRide/TestRide.spec.ts`, `tests/unit/composables/useBloomreachVsfConfig/load.spec.ts`. Full Jest suite: 184 suites, 1581 tests.
- [x] Linter & TypeScript checks passed: ESLint clean on `pages/TestRide`, `tsc --noEmit` 0 errors.
- [x] Local browser smoke (Step 5b): `PASS` (`http://us.localhost:3000/find-a-store/test-ride` and `http://uk.localhost:3000/find-a-store/test-ride`, 320px to 1280px). The banner was checked with a local `heroImage` value because the field is not in Bloomreach yet.
````

---

## 3. Copy-Ready Jira `@QA` Handover Comment

````markdown
### Ready for QA: BS-3801

**What was built:**
- A new phone page at `/find-a-store/test-ride`, served only where Find a Store is switched on. It shows the heading, the intro, three section headings with empty sections, and a Send Request button, one under the other.
- The heading, intro, and model heading come from the market's Bloomreach test ride settings. The Closest store and contact headings and the button label come from the same settings once Asitha adds those fields; until then the page shows "Select your closest store", "Your contact details", and "Send Request".
- A market without the test ride settings shows "Try a Brompton", "Submit this form and the store will contact you to schedule an appointment.", and the three code headings.
- When an editor adds a banner picture to the settings, it shows above the heading on phones and wide screens and spans the full window width. Without a picture there is no banner.
- The text and Send Request sit 16px in from the window edge on phones and 32px in from 1024px. The form stays one column at every width.
- Below 1024px the page sits in a centred column no wider than 600px, as in prototype v1.8. The banner sits inside that column at a 16:10 shape, so on a phone the heading shows without scrolling. The map box is a square as wide as the column. Up to 600px the column is the whole window, so the banner still runs edge to edge. Fonts and sizes do not shrink below 390px as the prototype's do; that difference is decided, not a bug.
- Send Request looks enabled and does nothing yet. BS-3804 adds sending. The page ends at Send Request, and only the site footer follows.
- The fonts and the button colour come from the Brompton brand toolkit, not from prototype v1.8. The title is Brompton Slab, and the intro and section headings are Bilo, none of them bold. Send Request is Brompton Blue with white uppercase Bilo Medium text. It keeps that colour under the pointer, where a light grey shadow may show beneath it, and it stays flat Brompton Blue while pressed, with no dark corners, underline, or ripple.
- Prototype v1.8 shows the intro and the button in Arial, with the button text bold. The toolkit allows only Bilo for body text and short titles, so the page uses Bilo there. Please test against the toolkit values in step 2 below and do not log the Arial difference as a bug.

**Environment / Config / Bloomreach Dependencies:**
- `NUXT_ENV_STORE_FINDER_ENABLED=true` at build time. With it off, the URL shows the normal "Lost your way?" not-found page.
- On the test CMS only the US test channel (`en-us-msf_dev`) has the `testRideFormConfig` group. Editors fill it per channel.
- The picture part of AC1 passes only once Asitha adds `heroImage` to the group and an editor fills it on the channel under test. `storeHeading`, `contactHeading`, and `sendRequestLabel` are no longer Bloomreach fields: BS-3812 (3 Dec 2026) made them `$t` keys, which a follow-up change adds.
- The live Bloomreach content page at this address in UK, US, DE, FR, NL, IT, ES and JP stops showing. The developer tells those content editors before the release.
- After the first deploy, purge the edge cache for `/find-a-store/test-ride` if it cached a 404 or the old page.
- Do not promote to prod until BS-3804 makes Send Request work, unless the store-finder flag is off in prod.
- The branch now includes `origin/dev` @ `5ab9b7b6` (the Book a Test Ride consent checkbox, #1833). The test ride page does not use that checkbox, so QA sees no change on `/find-a-store/test-ride` from it; the shop-page overlay is covered by step 3.

**Local browser smoke (dev machine):**
- Happy path: PASS (23 Nov). `http://us.localhost:3000/find-a-store/test-ride` (US storefront, channel `en-us-msf_dev`) at 375x812. Seen: "Try a Brompton", the Bloomreach intro, the model heading, then Closest store with the map box inside it, the contact section and Send Request, in that order; store and contact headings show the code sentences; no banner; no horizontal scroll.
- Page end: PASS (23 Nov). Same URL at 1280x900. Send Request is the last child of the page, `type="button"` and enabled; pressing it changed no URL and sent no request; the site footer follows.
- Tab title: PASS (22 Nov, `useMeta` unchanged since). US: "Try a Brompton | Brompton USA". UK: "Try a Brompton | Brompton UK".
- Wide window: PASS (23 Nov). 1280x900: the sections stack in one column; text starts 32px in.
- Full-width banner: PASS (23 Nov) with a local store value (`heroImage` set in the browser to the site's `forest-landscape.jpg`), because the field is not in Bloomreach yet. 375px: banner first, x=0, 375px wide, phone picture shown. 1280px: x=0, 1265px wide (window less the 15px scrollbar), wide picture shown. Alt text on both.
- Page gutter: PASS (23 Nov, re-checked 25 Nov after the margin changes). 375px: heading, intro, section headings and Send Request start at 16px, Send Request 343px wide. 1280px: all at 32px, Send Request 32px from each edge. No horizontal scroll at either width.
- Brand text styles: PASS (25 Nov). `http://us.localhost:3000/find-a-store/test-ride` (US storefront). 375x812: title "Brompton Slab Regular", weight 400, 32px; intro Bilo-Regular 400 18px; section headings Bilo-Regular 400 22px. 1280x900: title 40px, section headings 24px, same fonts and weights. Gaps at both widths: 24px above the title, 8px under it, 24px under the intro and each section, 16px under each section heading. The browser reported Brompton Slab, Bilo-Regular and Bilo-Medium as loaded. The title draws in capitals although no CSS uppercases it, which looks like the Slab font itself.
- Send Request colour: PASS (25 Nov). Same URL at 375x812 and 1280x900: background `rgb(0, 47, 167)` (`#002FA7`), text white, Bilo-Medium 400, uppercase. With the pointer resting on the button, background and text stayed the same at both widths. Re-run PASS (25 Nov, review fix pass) at 800x900 with the pane in light colour scheme: at rest `rgb(0, 47, 167)`, white, shadow opacity 0; with a real pointer hover `rgb(0, 47, 167)`, white, no underline, shadow opacity 0.25 (allowed); pressed, emulated by copying the shared and page `:active` rules onto a class because the pane cannot hold a mouse button down, `rgb(0, 47, 167)`, white, no background image, no underline. A control with only the shared rule showed the underline and the dark gradient, so the emulation does see the old look. A real click, recorded frame by frame for 2.5s, showed no change in background size after release. The pane could not show the 0.8s ripple in the control either, so "no ripple" rests on the pressed state having no gradient left to animate.
- Missing settings: PASS (22 Nov). `http://uk.localhost:3000/find-a-store/test-ride` (`en-gb_dev`, no group): code sentences, no PageHero, no console error from the page.
- Absent pieces: PASS (22 Nov). No overlay or sticky test ride bar at 375px or 1280px. Global search not checked (no global host in `vsf-channels`).
- Flag off: PASS (first pass, route unchanged since). URL `http://localhost:3000/find-a-store/test-ride`. Locale key `GB` (loads `en-GB`), `NUXT_ENV_STORE_FINDER_ENABLED=false`. Seen: HTTP 404 with the "Lost your way?" page; no `store-finder` or `test-ride-request` route registered.
- Prototype column, banner and map: PASS (26 Nov). `http://us.localhost:3000/find-a-store/test-ride` (US storefront, `en-us-msf_dev`), local `heroImage` (`forest-landscape.jpg` set in the `bloomreachVsfConfig` store), light colour scheme. Banner: 320x200, 375x235, 390x244, 600x375 at x=0; 600x375 at x=76 (768) and x=203 (1022). Map: 320x320, 375x375, 390x390, 600x600, with no side gutter. Column 600px wide at 768 and 1022, Send Request 568px wide and centred. "Try a Brompton" at y=409 on a 375x812 window. No horizontal scroll from 320 to 1022px. At 1024 and 1280px the banner is 500px tall at full width, the map 400px tall and the gutter 32px, as before. The 1023px row ran at 1022px: the pane's device pixel ratio of 1.5 makes "1023px" about 1023.3px, which matches neither `max-width: 1023px` nor `min-width: 1024px`.
- Full-width banner: re-checked PASS (26 Nov) at 375px (x=0, 375px wide) and 1280px (x=0, 1265px wide).
- Old page gone: SKIPPED. Locale key `US` was set in the first pass, but `localhost:3000` took its channel from the `LOCALHOST_*` block in the developer's `.env`, so the US shop was not loaded. The `us.localhost:3000` host of `vsf-channels` loads the US storefront for the next try.
- Regression: SKIPPED. Locale key `GB`. The local Find a Store search returned no stores for New York and Brooklyn, so no store page could be opened. `StoreFinderDetails.spec.ts` passes and the file is not in the diff.

**How to Test (Step-by-Step Smoke Check):**
1. **Happy Path**: With the store finder flag on, open `/find-a-store/test-ride` below 1024px on a channel whose `testRideFormConfig` group is filled (the US test channel today). Expect the Bloomreach heading "Try a Brompton", the intro "Take a spin, see the fold, and get all your questions answered.", and the model heading, then "Select your closest store" with an empty map box, "Your contact details", and Send Request in that order, with the header above. The picture shows above the heading only once `heroImage` exists and is filled.
2. **Edge Case / Tie-Break / Empty State**: After Send Request only the site footer follows, and pressing it does nothing. The tab reads "Try a Brompton | Brompton UK" on the UK shop. At 1024px or wider the form is still one column, and a filled picture shows in the wide banner too. At 375px and 1280px the banner's left edge is at x=0 and its width equals the window; the heading, intro, section headings, and Send Request start 16px (375px) or 32px (1280px) from the edge, with no horizontal scroll. On a channel without the group (UK on the test CMS today), the code sentences show and there is no banner. With the flag off, the URL is the not-found page. At 375px "Try a Brompton" is Brompton Slab, not bold, at 32px (40px at 1280px); the intro is Bilo at 18px; the three section headings are Bilo, not bold, at 22px (24px at 1280px). Gaps: 24px above the title, 8px under it, 24px under the intro and each section, 16px under each section heading. Send Request is Brompton Blue (`#002FA7`) with white uppercase Bilo Medium text, not bold. It keeps that colour when the pointer rests on it, and a light grey shadow under it is expected. Press and hold it, then release: it stays flat Brompton Blue with white text, with no dark corners, no underline, and no ripple. On a phone the browser's own tap highlight may flash, as on other site buttons.
2b. **Below 1024px layout (prototype v1.8)**: With a banner picture set, at 320, 375, 390 and 600px the banner fills the window width at a 16:10 shape (200px tall at 320px, 234px at 375px) and "Try a Brompton" is visible without scrolling on a 375x812 phone. At 768px and 1023px the banner, heading, intro, sections and Send Request sit in a centred 600px column, and the banner is 600x375. The empty map box is a square as wide as the column with no gap at its sides (320x320 at 320px, 600x600 at 768px). At 1024px and wider nothing changed: full-width banner, 400px map box, 32px gutter. No horizontal scroll at any of these widths.
3. **Regression Check (Untouched Flows)**: Verify `/find-a-store` and individual shop pages (`/find-a-store/stores/:id`) behave as before; Book a Test Ride on a shop page still opens the overlay there.
4. **Multi-Market / Cloudflare Note**: On the US shop the old "Take a test ride" content page no longer shows at this address. There is no booking overlay or product sticky bar, and on Global the search box stays hidden. If the edge cached a 404 for this URL, purge it after the first deploy.
````

---

## Notes

- **Prototype smoke fix pass (26 Nov 2026)**: Findings from Pass A of `.scratch/work/_discussions/2026-11-25-bs-3801-bs-3901-prototype-smoke/smoke-findings.md`, each marked there as fixed or left. A1, A3 and A5 were asked first, one at a time, because they change D3, the 23 Nov review's edge-to-edge banner, and D12/D14; the answers are in `grill-log.md`. Spec first: `agent-tech-spec.md` got a Section 4 fix-pass table and code, C1 gained the below-1024px column, banner and map sentence, S1 was revised, S4 to S6 were added with a verifier loop and a QA smoke row, and a "How to Defend" bullet. The spec's first draft named a plain scoped `.page-hero` rule and no `width: 100%`; the browser check disproved both, and the spec now records why each is needed. Mutants were run by a scratch script that rewrote one declaration at a time and restored the CRLF file byte for byte. The browser check used this session's own `vsf-channels` server; the console showed only the known `sharp`/IPX 500 for the header flag image. Pass A's note that the header overflows sideways at 1023px is most likely the same pixel-ratio gap: at 1022px the document is exactly the window width. Contracts: C1 changed, and `check-contracts.mjs` wrote `siblingSync` to BS-3901. `/sync-ticket BS-3901` for C1 is still to run. The Jira check failed to parse the collector's reply on 26 Nov; the manifest's last good sync (25 Nov) was not stale.

- **Asitha's comment fix pass (25 Nov 2026)**: The comment on PR #1831 asked whether the `testRideFormConfig` checks are needed, since the other groups have none; it shows on #1831 only because that PR's base is still `dev`. Spec first: `agent-tech-spec.md` snippet, type row, a fix-pass table, the shared-callers line, L4 removed from the loader table, and a verifier loop; `jira-tech-analysis.md`, `implementation-plan.json` (blueprint audit PASS), and this file followed. Product diff: one line in `composables/useBloomreachVsfConfig/index.ts:73`, one in `types/bloomreach/VueStorefrontConfigBR.ts:138`, and the 13-line L4 test removed from `load.spec.ts`. Built on `feature/BS-3801-test-ride-page-shell` at `be19b298`, switched from `feature/BS-3901-test-ride-desktop-layout` with only `.nvmrc` untracked. `origin/dev` is `5ab9b7b6`, five commits ahead, with the #1833 drift noted below; the branch was not moved. Contracts C1 to C3 do not mention the inner guard, so no row changed. The push and the `/senior-review` are done.
- **Review fix pass (25 Nov 2026)**: B1 fixed by discussion Q2 (press rule, hover shadow kept, tap highlight left alone), and N1, N5, N6 by Q3; N2, N3, N4, N7 and N8 stay as recorded (N8 becomes its own ticket). The spec changed first: `agent-tech-spec.md` Section 4 code block and row, a fix-pass paragraph, C1 (press look, plus the note that BS-3804's `&:disabled` rule sits alongside and after the press rule), S3, the P1 split, the Send Request QA row, and a review fix pass verifier loop; `grill-log.md` D13 gained a revision line. Baseline: four suites, 50 tests green. Red: the three S3 tests failed (literal hex, no custom property, no `&:active`). Green: 24 of 24 in the page and loader specs. Mutants: 13 of 13 killed (custom property, base and hover reads, hover colour, each press line, an added `tap-highlight-color`, the three fallbacks, the map's place, and `type="button"`). The smoke ran on another chat's `vsf-channels` server serving this same folder; the served stylesheet held the new `:active` rule.
- **Branch drift (25 Nov 2026)**: `origin/dev` moved from `91b8ceff` to `5ab9b7b6` ("Added new test ride consent checkbox (#1833)"). That commit touches `types/bloomreach/VueStorefrontConfigBR.ts`, `stores/bloomreachVsfConfig.ts`, `composables/useBloomreachVsfConfig/index.ts`, and `tests/__mocks__/bloomreachVsfConfig.mock.ts`, which this branch also changes, to add `testRideDetailsConsentLabel` to `formConfig`. Its hunks sit away from this branch's lines, but no merge check ran then. Resolved 26 Nov: `origin/dev` was merged in as `aa6f7a5c` with no conflict, and GitHub shows #1830 as MERGEABLE.
- **Contracts (25 Nov 2026)**: C1 changed (press look and the BS-3804 `&:disabled` note). See the check-contracts result below for the consumers it flags.

- **Brand text styles (25 Nov 2026)**: Built on `feature/BS-3801-test-ride-page-shell` at `7bb3969e`, switched from `feature/BS-3901-test-ride-desktop-layout` with only `.nvmrc` untracked. `origin/dev` is `91b8ceff`, 4 commits ahead of the branch; the spec found no `assets/styles` drift, and the branch was not moved. S3 slices the `&__submit` rule only up to its `&:hover {`, not to the end of the file as the spec's slice note says: the hover rule repeats `background-color` and `color`, so a slice to the end would let the hover lines hide a removed base line, and the spec's own mutation row requires S3 to kill those two lines. Mutants were run by deleting each declaration line (19, 20, 25, 34, 35, 36, 49 to 53, 56, 57) and running S2 and S3; all 13 failed and the file was restored byte for byte. The smoke ran on another chat's `vsf-channels` server, which serves this same `brompton-vsf` folder; the served CSS showed the new `.test-ride__submit[data-v-a4920c74]:hover` rule, so it was serving this diff. Screenshots draw the page area dark because the page background is transparent all the way up to `<html>`; that is the capture, not this change. Console errors were the known IPX image 500s and the cart 404s.
- **Workflow stage**: this run changed product code after a `PASSED` review, so `seniorReview` was removed from `manifest.json` and `workflowStage` set to `IN_REVIEW` (every smoke row this run touched passed).
- **BS-3901**: its branch and `.scratch/work/BS-3901/` were not touched. It picks this change up through the developer's merge. Contract C1 already states the D11 to D13 look, and `check-contracts.mjs` reports no sibling changes.

- **Review fix pass (23 Nov 2026)**: B1 was settled by the developer as a split (grill-log, 23 Nov). BS-3901's band classes, store-row wrapper, `#test-ride-store-cards`, `for-desktop` band rules and nine layout tests left the tree; `#test-ride-map` is a direct child of Closest store again. The snapshot in `.scratch/work/BS-3901/snapshot-2026-11-23/` was byte-identical to the tree before the split. Baseline after the split: 12 locking suites, 173 tests green. Red: S1 failed on the root `margin`. Green: 17 of 17 in the page and loader specs. Mutants: root `margin` restored (S1), `<br-component />` added and PageHero `v-if` dropped (P1b), and `v-html` on each of the six copy bindings (W5), 9 of 9 killed. The gutter padding, heading top margin, and Send Request width and bottom margin are exempt from unit mutation by the spec and rest on the browser rows. The Send Request gutter is the spec's **Assumption** (a centred width, not padding); confirm it in the browser check.
- **BS-3901 next**: BS-3901 branches from the BS-3801 commit and restores its work from the snapshot. Its `image-high-fetch-priority` change (review N8) goes with it.
- **Browser smoke (23 Nov)**: run after stopping a stray `brompton-vsf-bs1400` dev server on port 3000 (developer's yes). The Send Request **Assumption** looks right on screen: the button lines up with the text at both widths. Local console errors came from the header flag icon (`sharp` is not installed for IPX) and the cart's `getCartFrequencyMetafield` middleware call (404), not from this page. Start `vsf-channels` from `.claude/launch.json` (`yarn --cwd brompton-vsf dev` with `NUXT_ENV_STORE_FINDER_ENABLED=true` and the per-market `*_CHANNEL_HOST` values) and open `http://us.localhost:3000/find-a-store/test-ride`. That host maps to the United States storefront, whose Bloomreach channel is `US_BR_CHANNEL=en-us-msf_dev` in the developer's `.env`, the only channel with `testRideFormConfig`. `http://uk.localhost:3000/find-a-store/test-ride` (`en-gb_dev`, no group) covers Missing settings. Plain `http://localhost:3000` uses `LOCALHOST_BR_CHANNEL`, which the `.env` currently sets to `de-de_dev`.
- **Decision D15 (26 Nov 2026, supersedes D10)**: At reviewer SindujanK's request the `whatToExpectItems` call drops its `allowedTags` and `allowedAttributes` and uses the sanitize-html defaults; L3 adds a `<p>` and expects it kept. Documents updated on 26 Nov (`grill-log.md` D15, `agent-tech-spec.md` "Sanitizer defaults fix pass", `BS-3812#C3` and `#C6`). **Code and L3 changed locally on 26 Nov, not committed or pushed**: `composables/useBloomreachVsfConfig/index.ts` now calls `sanitizeHtml(...whatToExpectItems.value)` with no options, and L3 (renamed `should keep paragraph and list tags and an allowed link in whatToExpectItems and strip a script`) adds `<p>Please bring:</p>`. Verifier loop: baseline 5/5 green; Red (stored `Please bring:<ul>...`, `<p>` stripped); Green, `load.spec.ts` plus `TestRide.spec.ts` 26/26; mutants killed 2 of 2 (D10 options restored, and the call replaced by the raw value); eslint clean on both files. No browser check, because BS-3801 does not render `whatToExpectItems`. Next: commit and push on this branch, then paste `pr-body-1830.md`, whose bullet already describes the defaults. `check-contracts.mjs` flags BS-3807 (consumer of C6) and BS-3901 (consumer of this story's C3, wording only). Next: `/sync-ticket BS-3807`.
- **Decision D10 (22 Nov 2026, superseded by D15)**: "Keep list tags." The `whatToExpectItems` line keeps `ul` and `li`; load test L3 pins it. `BS-3812#C3` and `#C6` were updated, so `node scripts/check-contracts.mjs` flags BS-3807 (consumer of C6). Next: `/sync-ticket BS-3807`. The same report also flags BS-3802, BS-3803, BS-3804, BS-3809, BS-3811, and BS-3901 for this story's 22 Nov C1 and C3 rewrite and BS-3812's rewrite. Next: `/sync-ticket` on each.
- **Mutation probe (wiring step)**: 38 of 38 mutants killed: 9 on the `load()` line (assignment, null guard, `whatToExpectItems` guard, the sanitize call, each of `ul`, `li`, `href`, `target`, and the `storeToRefs` entry, the last one by a compile failure) and 29 on the page (PageHero `v-if`, order, four image bindings, each text binding, each field read, each fallback, both image computeds, the `useMeta` call and title, and a `v-html` heading). Type, store-default, and mock lines are declarations and were not mutated. The route push in `nuxt.config.js` still has no unit test; the Flag off smoke row covers it.
- **Full suite**: root Jest 184 suites, 1549 tests, all passing.
- **Contracts**: The built code matches C1, C2, and C3 as written in `agent-tech-spec.md`, so no row changed in Step 6b.
- **Postman**: No change. No endpoint or payload changed; the config document request already existed.
- **Branch drift**: The branch sits at `61bc4263` and `origin/dev` at `d2a7a8fb`. The drift touches only `StoreFinderDetails.vue`, `.scss`, and `.spec.ts` (BS-1400), none of which this story edits, so no rebase is needed before the PR. The developer decides whether to update the branch.
- **Untracked file**: `brompton-vsf/.nvmrc` (`22.23.4`) is untracked on the branch and was not created by this run. Leave it out of the commit unless it is meant to ship.
- **No debug lines**: the diff holds no `[DEBUG-BS-3801]` log.

- **Session log (26 Nov 2026)**: Branch pushed at `aa6f7a5c` (four feature commits plus the `origin/dev` merge, #1833, no conflict). `/senior-review` PASSED, 0 blockers, 6 nits. Blueprint audit 0/0. PR body refreshed in `pr-body-1830.md` for the developer to paste. Open: `heroImage` smoke (Asitha), deploy not run, Cloudflare purge note.
