<!--
Written by /senior-review when the verdict holds a 🔴 BLOCKER, and read by /implement-ticket in its Review Fix Pass.
Dashboard contract: the "Review findings" tab renders this file as Markdown. No heading is parsed, so headings may change.
Keep one `### B<n>` section per blocker so /implement-ticket can report each one back by its ID.
-->
# `BS-3801`: Senior Review Findings (`review-findings.md`)

> **Scout output**: `/senior-review` wrote this file and changed no product code. Run `/implement-ticket BS-3801` to fix the blocker below on the existing feature branch, then run `/senior-review BS-3801` again.

- **Reviewed**: 2026-11-25 (re-review). The `brompton-vsf` diff on `feature/BS-3801-test-ride-page-shell` was HEAD `7bb3969e`, one commit, plus the uncommitted brand-style pass in `pages/TestRide/TestRide.scss` and `TestRide.spec.ts`. The base was `origin/dev` @ `91b8ceff` (fetched today; the branch was cut from `61bc4263`).
- **Verdict**: 🔴 BLOCKED (1 blocker, 9 nits)
- **Reviewers**: spec 3 findings (all nits or record-only), standards 7 findings. None was dropped after the lines were opened. The two reviewers raised no overlapping finding.
- **Previous review (23 Nov)**: the split resolved B1. The spec reviewer confirmed that `TestRide.vue`, `.scss` and `.spec.ts` no longer contain BS-3901 markup, rules or tests. N2, N3, N5 and N6 are fixed. N1 (`.nvmrc`) is still untracked and left out of the commit.
- **Blueprint audit**: `node scripts/audit-implementation-blueprint.mjs BS-3801` passed with 0 errors and 0 warnings.
- **Tests**: Both reviewers ran `TestRide.spec.ts` and `load.spec.ts` with Jest, and 19 of 19 tests passed. Mutant kills were judged by reading the tests, not by running mutants.

---

## Spec review (diff against `agent-tech-spec.md`)

The nine changed files are exactly the spec's Modify and Create rows, and no hunk falls outside them. The brand-pass stylesheet matches the spec's §4 code block line for line. S2 and S3 assert the seven and six declarations the spec names. The spec reviewer found no blocker.

## Standards review (diff against the house standards)

The standards reviewer found one blocker, B1. Its other six findings are nits.

---

## 1. 🔴 Blockers

### B1: Hovering Send Request still adds a drop shadow, so the "hovering changes nothing" contract does not hold
- **Where**: `pages/TestRide/TestRide.scss:55-58` (the `&:hover` rule inside `&__submit`, in the working tree), and the button's `sf-button` class at `pages/TestRide/TestRide.vue:25`.
- **Found by**: `standards` (`R1`). The spec reviewer passed the same lines because they match the spec's §4 code block. That code block is what falls short of the spec's own C1 row.
- **What breaks**: The button carries the `sf-button` class, so the global Storefront UI button stylesheet applies to it (`node_modules/@storefront-ui/shared/styles/components/atoms/SfButton.scss`).
  - On `:hover` (lines 60-63) that stylesheet sets `--button-box-shadow-opacity: 0.25`. Through the `box-shadow` mixin, that variable turns on a grey `::before` drop shadow (`helpers/_layout.scss:42-68`: 4px 12px 24px in `--c-gray`).
  - The page's `&:hover` rule resets only `background-color` and `color`, so the shadow still appears.
  - The hover background stays blue. The hover gradient's transparent centre, at `center/15000%`, covers the whole button, so `#002fa7` shows through. The shadow is the only change on hover.
  - On press (`:active`, lines 64-70), the same stylesheet sets `--button-text-decoration: underline` and `background-size: 100%` on a gradient that is transparent only to 40%. While the button is held down, the label is underlined and dark `--c-primary-variant` corners surround a blue centre.
  - **Evidence gap**: I confirmed this by reading the CSS, not in a browser. The 25 Nov smoke item `send-request-colour` measured only the computed `background-color` and `color` under `:hover`. It could not see the `::before` shadow or the press state.
  - The S3 test passes, because it reads the stylesheet text and not the rendered result.
- **Fix kind**: `decision`. The spec's C1 row ("hovering changes nothing", D13) is right. Meeting it means adding a declaration that neither the §4 code block nor the S3 row names, so the developer chooses:
  1. **Hover only, recommended**: add `--button-box-shadow-opacity: 0;` to `&:hover`, and add that declaration to S3's hover assertions and to the spec's §4 code block and S3 row. The press state stays as the shared button draws it, and that gets recorded as accepted.
  2. **Hover and press**: also add `&:active` with `background: #002fa7;` (the shorthand clears the gradient) and `--button-text-decoration: none;`. This is the house custom-property style (`assets/styles/_error-layout.scss:65-69`), and BS-3804's later `&:disabled` rule meets the same shorthand. C1 would then also say that pressing changes nothing.
- **Spec reference**: `agent-tech-spec.md` C1 row (line 310, "hovering changes nothing (BS-3801 grill D11 and D13)"), §4 `TestRide.scss` row (line 244), §9 S3 (line 397), and QA smoke item 10.
- **Test that must catch it**:
  - S3's hover slice must contain `--button-box-shadow-opacity: 0`, and the test must fail when that line is removed.
  - With option 2, a sibling assertion on the `&:active` slice is needed too.
  - Re-run smoke item `send-request-colour` with the pointer on the button and read `getComputedStyle(button, '::before').opacity`, which should be `0`. With option 2, also check the pressed state.

---

## 2. 🟡 Nits / Smells

- **N1 (spec, S1) — The type comment differs from the spec**: `types/bloomreach/VueStorefrontConfigBR.ts:139` reads `// Agreed on 22 Nov 2026; but not in Bloomreach yet.`, while spec line 127 reads `// Agreed with Asitha on 22 Nov 2026; not in Bloomreach yet.`. Dropping the name may be deliberate, but the "; but" reads badly.
- **N2 (spec, S2) — Two lines still have no unit test**: the route at `nuxt.config.js:251-255` and `head: {}` at `TestRide.vue:44`. The spec gives them no unit row, and QA smoke covers both.
- **N3 (spec, S3) — The four margin changes have no unit test**: `TestRide.scss:18,24,29,33`. The spec exempts them on purpose (§9 brand-pass step 4), and QA smoke `brand-text-styles` passed on 25 Nov with the measured gaps.
- **N4 (standards, R2) — The new style tests check stylesheet text, not what the page shows**: `TestRide.spec.ts:191-222`. Matching strings cannot see a cascade loss like B1, and the tests break on harmless edits such as switching to the `background` shorthand. The spec requires S2 and S3, so this is the developer's call. The smaller points: `scssRule` is declared between two `it` blocks instead of with the helpers at `:26-39`, and S3 checks two states.
- **N5 (standards, R3) — Brompton Blue is a raw hex in two places**: `TestRide.scss:49,56`. `_colors.scss` has no `#002FA7` token, and the spec keeps the change page-local on purpose (D11). A page-level SCSS variable would at least remove the duplicate before BS-3804 or BS-3807 copies the hex.
- **N6 (standards, R4) — P1 still checks several behaviours**: `TestRide.spec.ts:46-64` checks child order, heading and intro text, the map's location, and the button's type and label in one `it`. Order is the behaviour, and the fallback text is checked again at `:74-80` and `:137-147`, so the text lines could move out.
- **N7 (standards, R5) — No log when a market falls back to English**: `TestRide.vue:48-57`. This is the developer's recorded choice, and it departs from architecture invariant 6. It was already routed as a wiki exception (N4 of 23 Nov). Make sure `/stow-knowledge` applies it.
- **N8 (standards, R6) — The rich-text allow-list keeps `target` without `rel` and is a second copy**: `composables/useBloomreachVsfConfig/index.ts:75-78`. `sanitizeHtmlValue` has the same gap, and modern browsers imply `noopener`, so the risk is low. The second copy was a deliberate choice (D10). Nothing renders the field until BS-3807. **Resolved by D15 (26 Nov 2026)**: the call now passes no options, so there is no second copy of the allow-list; the sanitize-html defaults apply. `target` without `rel` remains, as it does in `sanitizeHtmlValue`, and modern browsers imply `noopener`.
- **N9 (standards, R7) — The page goes live with a button that does nothing**: `nuxt.config.js:251-255` registers the route under the same build flag as `/find-a-store`. Once the branch is promoted, every Store Finder market serves a crawlable page whose Send Request does nothing until BS-3804 lands. The spec accepts this, but the release order (hold the promotion or add `noindex`) should be a conscious call. Nobody checked whether a Bloomreach page already lives at that path.

---

## 3. 🟢 Verified Safe

- **Spec conformance**: the nine changed files are exactly the spec's rows. The leave-unchanged list has an empty diff: `pages/StoreFinder`, `components/brompton`, `helpers`, `MediaBR.ts`, `layouts`, `lang`, `composables/index.ts` and `useStoreFinder`.
- **Brand pass**: `TestRide.scss:17-63` matches the §4 code block. Every token exists (`--font-family--brompton-slab`, `--font-family--bilo-medium`, `--h3-font-size`, `--h3-line-height`, `--font-size--lg`, `--font-weight--normal`, the `--brom-spacer-*` scale and `--c-white`), and `TestRide.vue` is unchanged by the pass. QA smoke items `brand-text-styles` and `happy-path` were re-run on 25 Nov at 375px and 1280px and passed.
- **Page**:
  - The C1 order holds, with PageHero mounted only when there is a URL and given the same picture and alt in both slots.
  - All six copy fields bind as `{{ }}` text, and W5 locks that at `:155-180`.
  - The page has no PII, no `dataLayer` push, no `ssrRef` and no `useStoreFinder` import.
  - Submit is `type="button"` with no handler.
- **Loader**:
  - `composables/useBloomreachVsfConfig/index.ts:71-82` adds a guarded assignment after `headerConfig`, and `sanitizeHtmlValue` is untouched.
  - `heroImage` is stored unsanitized, so `&` survives (C3).
  - L1 to L4 (`load.spec.ts:63-113`) assert the spec values.
  - `useBloomreachVsfConfig()` is called only from `layouts/default.vue`.
- **Route**: `nuxt.config.js:251-255` sits inside the `NUXT_ENV_STORE_FINDER_ENABLED` block before `sortRoutes`. The diff adds no `process.env` read, and the route cannot collide with `store-finder` or `/find-a-store/stores/:id`.
- **Placement**: `pages/TestRide/` matches its siblings `pages/Register/` and `pages/ForgotPassword/`.
- **DevOps ownership**: no changed file matches an owned or shared path.

---

## 4. Fix Pass Log

<!-- /implement-ticket appends one line per blocker: `B1: fixed (test <name> red→green, mutant killed)` or `B1: waiting on decision (<question>)`. -->

- B1: fixed 2026-11-25 (decision answered in discussion `2026-11-25-bs-3801-bs-3901-status` Q2, beyond both options offered here: hover keeps the shared light shadow, press stays flat `#002FA7` with white text, no underline, no ripple, tap highlight left alone; tests "keeps Send Request Brompton Blue with white text on hover" and "keeps Send Request flat Brompton Blue with white text and no underline while pressed, and leaves the tap highlight alone" red→green; 8 of 8 stylesheet mutants killed; browser check on `us.localhost:3000` in light scheme: real hover, press emulated by copying both `:active` rules onto a class). Spec, C1 and S3 updated first. Nits fixed in the same pass (Q3): N1 (type comment), N5 (`--test-ride-submit-blue`), N6 (P1 split into four tests, 5 of 5 mutants killed). N2, N3, N4, N7, N8 left; N9 accepted with the release line in the handover (Q7).

## 5. Re-review 2026-11-26 (PASSED, 0 blockers)

Reviewed `61bc4263..54241cd7` (Standard model tier; the workflow recommends Tier Deep). B1 confirmed fixed (`TestRide.scss:77,82` hover and active rules). 26 of 26 tests pass in `pages/TestRide` and `useBloomreachVsfConfig`.

Nits (do not block):
- S1 `types/bloomreach/VueStorefrontConfigBR.ts:139` comment wording differs from the spec snippet.
- S2 `nuxt.config.js:251-255` route has no unit test (QA smoke only, as the spec allows).
- R1 `composables/useBloomreachVsfConfig/index.ts:71-82` a group with empty `whatToExpectItems` throws inside the shared try and logs a load error (deliberate, Asitha's PR #1831 comment).
- R2 `pages/TestRide/TestRide.scss:66` raw hex `#002fa7` in a local custom property (spec D14).
- Spec: `audit-implementation-blueprint` reports ERROR SNIPPET_MISSING (section 4 scss fence) and WARN PLAN_OLDER_THAN_SPEC. Fix with `/technical-analysis BS-3801`.
- Overlap with `origin/dev` 5ab9b7b6 (#1833): both touch `useBloomreachVsfConfig/index.ts`, `VueStorefrontConfigBR.ts`, `stores/bloomreachVsfConfig.ts`, `bloomreachVsfConfig.mock.ts`. Expect textual conflicts at rebase (adjacent additions); see the separate conflict preview.
