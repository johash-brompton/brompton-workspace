<!--
Written by /senior-review when the verdict holds a 🔴 BLOCKER, and read by /implement-ticket in its Review Fix Pass.
Dashboard contract: the "Review findings" tab renders this file as Markdown. No heading is parsed, so headings may change.
Keep one `### B<n>` section per blocker so /implement-ticket can report each one back by its ID.
-->
# `BS-3901`: Senior Review Findings (`review-findings.md`)

> **Current record (2026-11-26)**: PASSED, 0 blockers, 5 nits. The 23 Nov 2026 BLOCKED report (B1 to B3, resolved in the Review Fix Pass, then PASSED on `12b0d47e`) follows after the horizontal rule for reference.

> **Scout output**: `/senior-review` changed no product code. It ran at the Standard tier on the developer's instruction, although the workflow recommends Tier Deep.

- **Reviewed**: `brompton-vsf` `feature/BS-3901-test-ride-desktop-layout` @ `dd5532ba` against base `feature/BS-3801-test-ride-page-shell` @ `aa6f7a5c` (contains `origin/dev` @ `5ab9b7b6`). Diff `aa6f7a5c..dd5532ba`: `pages/TestRide/TestRide.vue`, `TestRide.scss`, `TestRide.spec.ts` (+137/-4). BS-3801 code was not re-graded.
- **Verdict**: PASSED (0 blockers, 5 nits)
- **Merge check**: the diff deletes no line of BS-3801's SCSS or tests. Its mobile root block, 16:10 banner, square map, brand submit styles and below-1024px tests (`TestRide.spec.ts:208,268,277`) are intact; the BS-3901 `describe` starts at line 288.
- **Spec review** (`spec-reviewer`): every required change, T1-T5, S1-S5 and contract rows C1/C2 delivered; nothing unrequested; no path outside `pages/TestRide`. One nit (N1).
- **Standards review** (`blast-radius-auditor`): no shared caller, invariant, env, PII or logging impact; page-level markup and CSS only. Four nits (R1-R4).
- **Runs**: Jest `pages/TestRide` 31/31 (re-run today); developer's post-merge run 9 suites, 152/152 (TestRide, useBloomreachVsfConfig, StoreFinderBTRF/Details/Map, useStoreFinder, PageHero); ESLint clean on `pages/TestRide`; `audit-implementation-blueprint.mjs BS-3901` PASS, 0 errors, 0 warnings. No browser check (done separately).

## Nits (do not block)

- **N1 (spec, `TestRide.spec.ts:372`)**: S5 finds the band rule by the first `max-width: calc(1400px` text, so an earlier such string would read the wrong selectors. The spec prescribes this; leave unless tightened.
- **R1 (`TestRide.scss:15-24` and `36-46`)**: `&__heading, &__intro` sit in two rules, one padding and one capping width. Preference only.
- **R2 (`TestRide.vue:9`)**: `image-high-fetch-priority` makes both hero pictures eager, so the hidden one competes with the LCP image. Intended by T5; note it in the PR handover.
- **R3 (`TestRide.spec.ts:289-300`, `345-355`)**: CSS tests are source-text checks, not compiled output. Consistent with the file's existing pattern.
- **R4 (`TestRide.vue:20`)**: the empty `#test-ride-store-cards` cell takes half the row from 1024px until a later story fills it. Confirm visually at 1022px and 1024px.

**Mutation survivors accepted by the spec** (section 9 step 4, Q4, left to manual rows at 1024 and 1280px): band `width`, 1400px cap and `margin: auto`; `&__band--narrow` and submit `max-width`; `flex-direction`, `gap`, `flex: 1 1 0`.

---

## Historical review (2026-11-23)

> **Scout output**: `/senior-review` wrote this file and changed no product code.

- **Status**: SUPERSEDED by 2026-11-23 PASSED re-review (0 blockers, 5 nits); fresh re-review pending on merged tip `1d4a19bb`
- **Historical review (2026-11-23)**: `brompton-vsf` uncommitted working tree on `feature/BS-3801-test-ride-page-shell` (local `HEAD` `61bc4263`) against `origin/dev` @ `d2a7a8fb`. BS-3901's change is the added part of the untracked `pages/TestRide/TestRide.vue`, `TestRide.scss` and `TestRide.spec.ts`; the six modified tracked files and `.nvmrc` are BS-3801's and were not graded here.
- **Historical verdict**: 🔴 BLOCKED (3 blockers, 7 nits) — all 3 blockers closed in Section 4 below
- **Reviewers**: spec 4 findings, standards 6 findings, 0 dropped after the lines were opened (one finding, the hero width, was raised by both and is merged as B1)
- **Runs**: Jest `pages/TestRide/TestRide.spec.ts` 18/18 green; `load.spec.ts` and `PageHero.spec.ts` green; locking specs (`StoreFinderBTRF`, `StoreFinderDetails`, `StoreFinderMap`, `useStoreFinder`) 78/78 green; ESLint clean; `audit-implementation-blueprint.mjs BS-3901` 0 errors, 0 warnings; `devops-ownership.mjs check` no owned or shared path. No browser check was run.

Line numbers below are the working-tree lines of each file.

---

## 1. 🔴 Blockers

### B1: The hero banner never runs the full window width, which the spec promises
- **Where**: `pages/TestRide/TestRide.scss:1-4` (`.test-ride { margin: var(--brom-spacer-lg) var(--brom-page-gutter); }`, every width) with `pages/TestRide/TestRide.vue:2-9` (PageHero is a child of that root).
- **Found by**: `both` (spec `S3`, standards `R1`). The spec reviewer graded it a spec-text error, the standards reviewer a code blocker, so the fix kind is `decision`.
- **What breaks**: PageHero sits inside the page root, so the root's margins apply to it. `--brom-page-gutter` is `--brom-spacer-sm`, 16px (`assets/styles/variables/_layout.scss:6,15`), and the top margin is 32px. At 1280px the banner is 1248px wide and set 32px below the header, so it is not edge to edge. The spec says the opposite in three places: §1 outcome "keeps the hero at full width", §9 QA smoke Hero "runs the full window width at 1024 pixels and above", and the T3 mutant "the hero stops at 1400 pixels". At the same time §4 Preserve keeps BS-3801's `.test-ride` root as written (`BS-3801#C1`). QA following the handover will fail the Hero smoke row. T3 (`TestRide.spec.ts:179-186`) only checks the band class, and §9 step 4 admits Jest has no layout oracle, so nothing catches this.
- **Fix kind**: `decision`. Choose one:
  1. **Make the hero full-bleed** (matches the spec outcome): move the root's margin off the banner, for example onto the heading, intro and band children, or give the hero a rule that cancels the root margin. This touches BS-3801's root rule, so record it on `BS-3801#C1`, and settle standards nit N3 (desktop gutter) in the same change.
  2. **Correct the spec**: run `/technical-analysis BS-3901` to change §1, the QA Hero row and T3's mutant text to "outside the 1400px band, inside the page gutter". No product change.
- **Spec reference**: `agent-tech-spec.md` §1 outcome, §4 Preserve (`.test-ride` root), §9 T3 and QA smoke Hero.
- **Test that must catch it**: no Jest oracle for computed width. If option 1, add a manual-test checklist item: at 1280px the banner's left edge is at x=0 and its width equals the window width; and if the margin moves into a selector, a rule-scoped stylesheet assertion (S5 style) that the `.test-ride` root rule carries no side margin.

### B2: The card cell's class is a changed template binding no test checks, so contract BS-3901#C1 is unlocked
- **Where**: `pages/TestRide/TestRide.vue:19` (`class="test-ride__store-cards"`); test `TestRide.spec.ts:161-169` (T1).
- **Found by**: `spec` (`S1`).
- **What breaks**: T1 checks the row's class and the two child ids, and S1 only checks that `order: -1` appears somewhere in the stylesheet. Removing `test-ride__store-cards` from the div stops `order: -1` applying, so from 1024px the cards move to the right of the map. That breaks the layout BS-3803 relies on through `BS-3901#C1`, and all 18 tests stay green.
- **Fix kind**: `code`. The spec already requires the class (§4 Modify row) and the left-hand cards (`BS-3901#C1`), and §9 step 4 says every added class must fail a named test when reverted.
- **Spec reference**: `agent-tech-spec.md` §4 Modify `TestRide.vue`; `### Cross-story contracts` C1; §9 step 4 and T1.
- **Test that must catch it**: in T1, mount with `testRideFormConfig: null` and assert `row.children[1].classList.contains('test-ride__store-cards')` is `true`; reverting `TestRide.vue:19` must turn it red.

### B3: The store row's flex switch survives mutation, and the stylesheet tests cannot tell which rule a declaration sits under
- **Where**: `pages/TestRide/TestRide.scss:51` (`display: flex` in `&__store-row`), `:61` (`min-width: 0` in `&__store-row > *`); tests `TestRide.spec.ts:197-202` (S1), `:204-208` (S2), `:219-221` (S3).
- **Found by**: `spec` (`S2`) and `standards` (`R2`), different mechanisms on the same tests, merged here.
- **What breaks**: removing `display: flex` leaves `flex-direction` and `gap` doing nothing, so the map and the card cell stack at every width. That breaks the acceptance criterion that the closest store and the map sit beside each other and are not stacked, and no test fails. A plain `toContain('display: flex')` would not help, because the root rule at `TestRide.scss:2` already has it. Removing `min-width: 0` lets BS-3803's map or card content push the columns off equal widths, also unseen. Separately, every S1-S3 assertion is a whole-file `toContain`, so moving `order: -1` from `&__store-cards` to `&__map`, or moving the band declarations out of `@include for-desktop`, keeps the suite green while the layout breaks. §9 step 4 exempts only `width: 100%` and the `for-desktop` wrappers, yet the S1 oracle does not name `display: flex` or `min-width: 0`, so these are survivors the spec does not settle.
- **Fix kind**: `decision`. Choose one:
  1. Scope the stylesheet assertions to their rule blocks (the S5 pattern at `TestRide.spec.ts:210-217`): `&__store-row` holds `display: flex`, `flex-direction: row` and `gap`; `&__store-row > *` holds `flex: 1 1 0` and `min-width: 0`; `&__store-cards` holds `order: -1`. Then update the spec's S1 oracle to match.
  2. Accept the manual checklist row "at 1024px the row appears, equal widths, cards left" as the only check for these declarations, and record that in the spec's §9 step 4 exemption list.
- **Spec reference**: `agent-tech-spec.md` §9 S1, S2, S3 and step 4; acceptance criterion (David Tidy, 27 Oct 2026) "beside each other and not stacked".
- **Test that must catch it**: with option 1, deleting `TestRide.scss:51` or `:61`, or moving `order: -1` into `&__map`, must each turn a named test red.

---

## 2. 🟡 Nits / Smells

- **N1 (spec S4)**: §9 T3 says "`.page-hero` is the first child of the page root". PageHero's root is a wrapping `<div>` (`components/brompton/organisms/PageHero/PageHero.vue:2-3`), so `.page-hero` is never a direct child. The test is right (it checks the component root, where a class would land); fix the spec text in the next `/technical-analysis BS-3901`.
- **N2 (spec S2)**: `align-items: stretch` (`TestRide.scss:53`) is the flex default, so removing it changes nothing. Drop it or leave it; it is an equivalent mutant.
- **N3 (standards R3)**: `pages/Register/Register.scss:1-6` (and Login, ForgotPassword) switch to `margin: var(--brom-spacer-xl) var(--brom-page-gutter-lg)` from `for-desktop`; TestRide keeps the 16px phone gutter at every width, so between 1024 and 1432px the band runs nearly edge to edge. Settle with B1 option 1.
- **N4 (standards R4)**: `TestRide.vue:17-20` puts the map first in the DOM and `order: -1` puts the cards first on screen, so keyboard and screen-reader order differs from visual order once BS-3803 fills the cell (WCAG 1.3.2 / 2.4.3). A known trade-off of the map-first-on-phones choice; note it on `BS-3901#C1` for BS-3803.
- **N5 (standards R5)**: T3 (`TestRide.spec.ts:183-184`) repeats W2's first-child and `.page-hero` checks (`:122-123`); only `:185` is new. Trim T3 to that assertion.
- **N6 (standards R2)**: S1 (`TestRide.spec.ts:197-202`) checks three behaviours in one `it` (row, equal columns, cards left). Split it when B3 is fixed.
- **N7 (standards R6, BS-3801 carry-overs)**: still open in the same tree and already in `.scratch/work/BS-3801/review-findings.md`: P1 checks many behaviours (N6 there), the `br-component-stub` check cannot fail (N3 there), the hero image loads lazily because `TestRide.vue:3-9` passes no `image-high-fetch-priority` (`PageHero.vue:17-18,26-27`; more visible now the banner is the desktop above-the-fold image), and the untracked `.nvmrc` must stay out of the commit (N1 there).

**Cross-ticket context (not graded here)**: BS-3801's own review blocker B1 (`.scratch/work/BS-3801/review-findings.md:20`) is still open: BS-3901's layout lives in BS-3801's uncommitted tree, and BS-3801's QA item "Wide window … still one column" contradicts it. The split-or-combine choice there decides which PR these fixes land in.

---

## 3. 🟢 Verified Safe

- **Spec conformance**: `test-ride__band` on model, closest store, contact and submit (`TestRide.vue:12,15,22,28`); heading and intro without a new class (D6); `test-ride__band--narrow` only on contact and submit (D5); `div.test-ride__store-row` wraps `#test-ride-map` (class and id kept) then `#test-ride-store-cards`, under the section `h2` (`:16-20`); PageHero first and without the band class; root order, `type="button"`, `copy`/`heroImageUrl`/`heroImageAlt` computeds and `useMeta` unchanged.
- **Stylesheet**: new rules (`TestRide.scss:32-69`) match the spec block; all inside `@include for-desktop` (provided globally through `styleResources`, `nuxt.config.js:289-295`); `&__band--narrow` follows `&__band` at equal specificity so 45rem wins; the band's auto side margins override the earlier `&__heading` shorthand; `flex: 1 1 0` with `min-width: 0` overrides `&__map`'s `width: 100%`; no `25rem`, `30rem` or `height: 300px`. Tokens `--brom-spacer-lg` (2rem), `--brom-spacer-5xl`, `--c-grey-1` exist.
- **Tests**: T1-T4 and S1-S5 present (`TestRide.spec.ts:161-227`); BS-3801's P1-P4 and W1-W5 kept and green, P1 still passes because heading and intro carry no new class; S5's rule-scoped selector parse works on the nested block.
- **Shared callers**: every BS-3901 edit stays in `pages/TestRide/`; Find a Store, `StoreFinderDetails`, `StoreFinderBTRF`, `StoreFinderMap`, PageHero and `layouts/default.vue` have no BS-3901 diff and their locking specs pass; no `useStoreFinder` import, so `sf_results` is not written.
- **11 storefronts / env**: same CSS on every market, no market value read; no new `NUXT_ENV_*`.
- **Security / PII**: no PII field, no `dataLayer` push, no dealer email, no `v-html`; copy bound as text (W5 covers markup in the heading); Send Request has no handler.
- **DevOps ownership**: no owned or shared path.

---

## 4. Fix Pass Log

<!-- /implement-ticket appends one line per blocker: `B1: fixed (test <name> red→green, mutant killed)` or `B1: waiting on decision (<question>)`. -->
- B1: fixed upstream by BS-3801's `7bb3969e` (root has no margin, so PageHero is full-bleed; BS-3801's root-margin test locks it). Rebuilt on that commit 2026-11-23; hero row in `manual-test-checklist.json` is SKIPPED until a channel fills `heroImage`.
- B2: fixed (T1 "puts the map and then the store card cell in one row…" red→green; mutant M7, `test-ride__store-cards` removed from the card cell, killed).
- B3: fixed per decision Q4 (S1 `display: flex`, S2 `min-width: 0`, S3 `order: -1`, each scoped to its rule and `for-desktop` block, red→green; mutants M8 delete `display: flex`, M13 move it out of `for-desktop`, M9 delete `min-width: 0`, M10 move `order: -1` into `&__map`, all killed). Whole-file width checks removed and listed in spec §9 step 4.
- Nits per decision Q6: N1 spec text (already in the 23 Nov spec), N2 `align-items: stretch` not carried over, N5 T3 trimmed, N8 `image-high-fetch-priority` added (T5, mutant M1 killed), N4 noted on `BS-3901#C1`. N3 settled by BS-3801's gutter padding, N6 moot after Q4, N7 covered by BS-3801's pass.
