---
title: BS-3801 and BS-3901 senior review findings
status: done
created: 2026-11-23
lastTouched: 2026-11-23
sessions: []
openQuestions: 0
---

## Summary

**Final idea**: settle every decision in the 2026-11-23 senior reviews of BS-3801 and BS-3901 so each ticket's `/implement-ticket` Review Fix Pass can run without stopping.

**Decisions**
- **Q1 Split.** BS-3801 ships alone, one column, from `feature/BS-3801-test-ride-page-shell`; BS-3901's hunks leave the tree before the developer commits BS-3801, and BS-3901 gets its own branch from that commit and its own PR (grill D2). Reason: each ticket's work is tracked separately.
- **Q2 Full-bleed hero, fixed in BS-3801.** The `.test-ride` root loses its margin; PageHero runs edge to edge at every width like CMS heroes. Rule-scoped test on the root, manual checklist row, note on `BS-3801#C1`. Closes BS-3901 B1.
- **Q3 Gutter as section padding; keep 1400px.** 16px on phones, 32px `--brom-page-gutter-lg` from 1024px, as padding on the heading, intro, sections and submit (house pattern, e.g. OrderConfirmation), set in BS-3801. BS-3901 keeps the page-local 1400px content cap from the linked 1.8 design, gutter outside it.
- **Q4 Lock only the contract.** Three rule-scoped, `for-desktop`-scoped tests (`display: flex`, `min-width: 0`, `order: -1`); whole-file width checks removed and moved to the manual checklist and §9 step 4 exemptions. Plus B2's card-cell class test.
- **Q5 BS-3801 nits.** Fix N2, N3, N5, N6; `.nvmrc` stays out of the commit; N4 becomes proposal P1; N8 moves to BS-3901; N7 leaves with the split.
- **Q6 BS-3901 nits.** Fix N1, N2, N5; add N8; N4 noted on `BS-3901#C1` for BS-3803.

**Left for the next commands (not settled here)**: how BS-3901's hunks are preserved while BS-3801 is committed (a copy of the three `pages/TestRide/` files under `.scratch/work/BS-3901/` before removal is one safe way); BS-3901's manifest still records BS-3801's branch with status `COMPLETE`, which its next run must correct.

**Research files**: none (all facts came from the workspace and `brompton-vsf @ 61bc4263`).

## Idea

(Confirmed by developer, "Yes", 2026-11-23.) `/senior-review` blocked both tickets on 2026-11-23. BS-3801 has one decision blocker (B1: BS-3901's wide layout is mixed into BS-3801's uncommitted tree, so split the branches or ship one combined PR) and eight nits. BS-3901 has two decision blockers (B1: the hero is not full-bleed although the spec says it is; B3: the stylesheet tests cannot tell which rule a declaration sits under), one code blocker (B2: the card-cell class is untested) and seven nits. This discussion settles every decision so `/implement-ticket` can run each ticket's Review Fix Pass without stopping.

## Open questions

None.


BS-3901 B2 (card-cell class untested) needs no decision: the spec already requires the class and the review names the test (`review-findings.md` B2), so it is a plain code fix.

## Settled

### Q1: BS-3801 B1, split the branch or ship one combined PR (2026-11-23)
- **Asked**: Split (take BS-3901's hunks out, commit BS-3801 as one column, cut a BS-3901 branch from that commit and put the hunks back) or one combined PR with BS-3801's spec rewritten?
- **Answer, in the developer's words**: first "No i need to ship both in a single PR"; then, after the combined reading was restated, "No let's go with the split. I think we can track the work that way."
- **Confirmed reading**: Split, as recommended. BS-3801 ships alone from `feature/BS-3801-test-ride-page-shell` as one column at every width, matching its spec. BS-3901's hunks in `pages/TestRide/TestRide.vue`, `TestRide.scss` and `TestRide.spec.ts` (bands, `test-ride__store-row`, `#test-ride-store-cards`, the `for-desktop` rules and the `describe('desktop layout (BS-3901)')` tests) leave the BS-3801 tree before it is committed. After the developer commits BS-3801, BS-3901 gets its own branch cut from that commit and its own PR, as BS-3901 grill D2 already says. Reason given: each ticket's work can be tracked separately. Neither spec's delivery text needs to change.

### Q2: BS-3901 B1, make the hero full-bleed or correct the spec (2026-11-23)
- **Asked**: Fix the hero to run edge to edge, in BS-3801 (whose root margin causes the inset), or leave the code and rewrite BS-3901's outcome, T3 mutant text and QA Hero row to "inset by the page gutter"?
- **Answer, in the developer's words**: "yes" (to the recommendation).
- **Confirmed reading**: Full-bleed, fixed in BS-3801. BS-3801's Review Fix Pass moves the side and top margin off the `.test-ride` root and onto the heading, intro and sections (and the submit button), so PageHero runs edge to edge at every width, like CMS heroes. A rule-scoped stylesheet test asserts the `.test-ride` root rule carries no side margin. BS-3801's manual-test checklist gains a row: at 375px and 1280px the banner's left edge is at x=0 and its width equals the window width. BS-3801's spec gets a one-line note on contract C1 that the root no longer carries the page margin. BS-3901 inherits the behaviour; its §1 outcome and QA Hero row stay as written, and its B1 closes once BS-3901 is rebuilt on the fixed BS-3801 commit.

### Q3 (part 1): gutter as section padding (2026-11-23)
- **Asked**: Gutter as padding on the heading, intro, sections and submit, `--brom-page-gutter` (16px) on phones and `--brom-page-gutter-lg` (32px) from 1024px, like OrderConfirmation; BS-3801 sets it in the Q2 fix; BS-3901 keeps the 1400px cap with the gutter outside it.
- **Answer, in the developer's words**: "I agree with the padding decision. But why are we going to keep the prototype cap?"
- **Confirmed reading**: The padding half is settled as asked. The 1400px cap is not settled and stays open as the rest of Q3.

### Q3 (part 2): keep, drop or change the 1400px cap (2026-11-23)
- **Asked**: Keep 1400px (only width in the design Product linked), drop it like Find a Store, or use 1540px like MyAccount?
- **Answer, in the developer's words**: "yes" (to keeping 1400px).
- **Confirmed reading**: BS-3901 keeps `max-width: 1400px` from 1024px as a page-local value in `pages/TestRide/TestRide.scss`, not a shared token. The cap measures content; the 32px `--brom-page-gutter-lg` padding (Q3 part 1) sits outside it. The 45rem contact column (D5) stays centred inside the band. The spec records the reason: the 1.8 prototype is the desktop design Product linked (Asitha 21 Oct, David 27 Oct), and the criteria are silent on width.

### Q4: BS-3901 B3, rule-scoped stylesheet tests or manual checklist only (2026-11-23)
- **Asked**: first, rule-scope every S1-S3 declaration (S5 pattern); developer asked "Isnt the trade off too big here?"; revised to lock only the contract-critical declarations.
- **Answer, in the developer's words**: "yes" (to the revised recommendation).
- **Confirmed reading**: BS-3901's spec gains rule-scoped tests, each asserting the declaration sits under its own selector and inside `@include for-desktop`: `&__store-row` has `display: flex`; `&__store-row > *` has `min-width: 0`; `&__store-cards` has `order: -1`. Deleting `TestRide.scss` `display: flex` or `min-width: 0`, or moving `order: -1` into `&__map`, must each turn a named test red. The whole-file `toContain` checks for `max-width: 1400px`, `max-width: 45rem`, `gap` and the auto margins are removed; those widths are covered by the manual checklist row at 1024px and 1280px and listed in the spec's §9 step 4 exemption list. No `sass` or `postcss` dependency is added. B2 (card-cell class test) is fixed alongside as a plain code fix.

### Q5: BS-3801 nits in the fix pass (2026-11-23)
- **Asked**: Fix N2, N3, N5, N6 now; leave N1 out of the commit; N4 as a wiki exception proposal; N8 deferred to BS-3901; N7 leaves with the split.
- **Answer, in the developer's words**: "yes".
- **Confirmed reading**: BS-3801's Review Fix Pass, alongside the Q2 hero fix and Q3 padding: N2 widens the no-`v-html` test (W5) to the heading, intro, three section headings and the button label; N3 changes P1's check from `br-component-stub` to `br-component`; N5 makes `whatToExpectItems` optional in `types/bloomreach/VueStorefrontConfigBR.ts:138` and in the spec's interface block; N6 splits P1 into an order test and a no-hero/no-img test. N1: the developer leaves `.nvmrc` out of the BS-3801 commit. N4: proposal in `proposals.md` for `/stow-knowledge`. N8: moves to BS-3901 (see Q6). N7: closed by the split, since the stylesheet-text tests leave BS-3801.

### Q6: BS-3901 nits in the fix pass (2026-11-23)
- **Asked**: Fix N1 (spec text), N2 (drop `align-items: stretch`), N5 (trim T3); add N8 (`image-high-fetch-priority`) with a spec note; N4 noted on `BS-3901#C1` only. N3 settled by Q3, N6 moot after Q4, N7 covered by Q5.
- **Answer, in the developer's words**: "yes".
- **Confirmed reading**: BS-3901's Review Fix Pass: N1 changes §9 T3's text from "`.page-hero` is the first child of the page root" to "PageHero's root is the first child of the page root"; N2 removes `align-items: stretch` from `&__store-row`; N5 trims T3 to its one new assertion (the hero carries no `test-ride__band` class); N8 passes `image-high-fetch-priority` to PageHero in `pages/TestRide/TestRide.vue`, with a one-line spec note on why (the banner is the desktop above-the-fold image). N4: the `BS-3901#C1` row gains a note for BS-3803 that the DOM order is map then cards while the screen order from 1024px is cards then map (WCAG 1.3.2 / 2.4.3), so BS-3803 settles it when it fills the card cell; no DOM change in BS-3901.

## Facts found

- Product repo state: `brompton-vsf` on `feature/BS-3801-test-ride-page-shell`, `HEAD` `61bc4263`, nothing committed. Six tracked files modified (BS-3801 wiring), `pages/TestRide/` and `.nvmrc` untracked. The three `pages/TestRide/` files hold both tickets' changes in one tree.
- BS-3801 spec §1 Delivery: "One PR against `dev`" and "the wide layout is BS-3901" (`.scratch/work/BS-3801/agent-tech-spec.md:22,25`); §4 says `TestRide.scss` is "One column at every width … No side-by-side rule; that is BS-3901" (`:89`).
- BS-3901 spec: "BS-3901 branches from `feature/BS-3801-test-ride-page-shell` (grill D2)" (`.scratch/work/BS-3901/agent-tech-spec.md:63`); outcome keeps "the hero at full width" (`:20`); QA Hero smoke row (`:228`).
- BS-3901 manifest records its implementation on BS-3801's branch with status `COMPLETE` (`.scratch/work/BS-3901/manifest.json:109-110`).
- BS-3901 brief: the 1.8 prototype shows the hero running the full page width (`.scratch/work/BS-3901/brief.md:25`).
- BS-3901 review run: Jest 18/18 green, locking specs 78/78 green, ESLint clean; no browser check (`.scratch/work/BS-3901/review-findings.md` header).

- CMS heroes run edge to edge: `RenderContent.vue` gives every CMS block `width: 100%; margin: 0 auto` with no side margin (`brompton-vsf/components/cms/page/RenderContent.vue:68-72 @ 61bc4263`). The TestRide root puts `margin: var(--brom-spacer-lg) var(--brom-page-gutter)` on the page root at every width, and PageHero is the root's first child (`pages/TestRide/TestRide.scss:1-4`, `TestRide.vue:2-9`, working tree). So the TestRide hero is inset 16px on phones too, which is BS-3801's root rule, not BS-3901's.
- Gutter tokens: `--brom-page-gutter` 16px, `--brom-page-gutter-md` 24px, `--brom-page-gutter-lg` 32px (`brompton-vsf/assets/styles/variables/_layout.scss:15-17 @ 61bc4263`). Register, Login and ForgotPassword switch to `margin: var(--brom-spacer-xl) var(--brom-page-gutter-lg)` from `for-desktop` (`pages/Register/Register.scss:1-6`). BS-3901's band uses `margin-left/right: auto` with `max-width: 1400px` (`pages/TestRide/TestRide.scss:32-41`, working tree), so between 1024px and 1400px it has no side gutter at all.
- House gutter pattern (asked by developer before answering Q3, 2026-11-23): at least ten pages use `--brom-page-gutter` (16px) on phones and switch to `--brom-page-gutter-lg` (32px) inside `@include for-desktop`. As root margin: Register, Login, ForgotPassword, UpdatePassword (`*.scss:1-6`), ForcePasswordChange (`ForcePasswordChange.vue:172-175`). As padding inside a section, so a coloured or full-width area can run edge to edge: OrderConfirmation (`OrderConfirmation.scss:36-63`), Product (`Product.scss:20-23`), StoreFinder sidebar (`StoreFinder.scss:25-32`), Category (`Category.scss:36-69`). No shared container mixin or max-width token exists (`grep @mixin assets/styles` empty); content caps are page-local (MyAccount `max-width: 1540px`, `MyAccount.vue:248`; auth pages `30rem`). No page uses 1400px; that value comes from the 1.8 prototype (BS-3901 brief). All `brompton-vsf @ 61bc4263`.
- Origin of the 1400px cap: never a developer decision. BS-3901 grill-log lists "Equal columns, 1400px cap, full-width hero" under "criteria are silent on widths, so the prototype fills the gap (indicative)" (`.scratch/work/BS-3901/grill-log.md:28`; spec `agent-tech-spec.md:24`). The 1.8 prototype stylesheet sets the form width to `Math.min(1400, window width - 80)`, i.e. a 40px side gutter and a 1400px cap; caps above ~1280px were read from the stylesheet only (`brief.md:166`). Asitha, 13 Oct: follow Find a Store unless separate designs are provided; 21 Oct 10:21: desktop designs will be provided; David linked 1.8 as those designs on 27 Oct (`po-questions.md:20`). Find a Store has no content cap. D5's 45rem contact column is centred inside the band (`grill-log.md:22`).
- Stylesheet test tooling: S5 (`brompton-vsf/pages/TestRide/TestRide.spec.ts:210-217`, working tree) finds a rule by slicing the raw SCSS text back to the selector before `max-width: 1400px`; it does not check that the rule sits inside `@include for-desktop`. `sass` and `postcss` exist in `node_modules` only as transitive dependencies; neither is in `package.json` (checked 2026-11-23), so compiling the SCSS in Jest would mean adding a dev dependency (AGENTS.md rung 5 counts only packages in `package.json`).
- No SCSS formatter: `brompton-vsf` has no Prettier or Stylelint config, and `lint` runs ESLint on `.ts,.vue` only (`package.json:18-20`, checked 2026-11-23), so `.scss` files change only by hand edits. Developer asked "Isnt the trade off too big here?" on Q4's first recommendation (all S1-S3 declarations rule-scoped); recommendation narrowed to the contract-critical declarations only.

## Next question

None. Discussion done 2026-11-23.
