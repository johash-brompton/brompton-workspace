---
title: BS-1461 senior review findings, explained and decided
status: done
created: 2026-12-07
lastTouched: 2026-12-07
sessions: []
openQuestions: 0
---

## Summary

The review blocked BS-1461 on two missing decisions, not on bad code. Both are now settled. B2 (Q1): the `{ location }` argument in `StoreFinder.vue:30` and `:55` gets a page test, so the address can't vanish silently from the result line on any shop. B1 (Q2, reopened): `tests/unit/lang/` stays, because `tests/unit/` mirrors root folders and root `lang/` exists; only the spec's `Follows` cell is corrected. The Q1 page test goes beside the page in `pages/StoreFinder/StoreFinder.spec.ts`. Nits N1 to N4 need no decision: regenerate the plan, and check line endings before commit. No question is left open, no research was run, and there are no proposals.

Order of work: `/technical-analysis BS-1461` updates the spec's Create row and section 9 step 6 for both decisions and regenerates `implementation-plan.json` (N1); `/implement-ticket BS-1461` runs the Review Fix Pass; `/senior-review BS-1461` re-reviews.

## Idea

The developer asked for the senior reviewer's findings on BS-1461 (`.scratch/work/BS-1461/review-findings.md`, 2026-12-07, verdict BLOCKED with 2 blockers and 4 nits) to be explained simply. Both blockers are decisions, not missing code, so the discussion settles one decision per blocker. The nits need no decision.

## Open questions

| Q | Title | Depends on | Settled by |
| --- | --- | --- | --- |

## Settled

- **Q1 (B2)**, asked: "Add a shallow mount of `StoreFinder.vue` that checks the searched address appears in both result lines, or record the QA smoke as the only guard?" Answer: "Yes, add the test". Confirmed reading: `/implement-ticket` adds a page spec that mounts `StoreFinder.vue` with composables stubbed, `selectedLocation.formatted_address = 'Berlin, Deutschland'`, one result, and an interpolating `$t` mock; it asserts both `.store-finder__sidebar-stats span` and `.store-finder__grid-view-stats span` contain the address, and each assertion fails when its own line's `{ location: … }` argument is removed. The handover's "survivor by the developer's choice" line goes. 2026-12-07.

- **Q2 (B1)**, asked: "Put the `{location}` placeholder check inside the new colocated `pages/StoreFinder/StoreFinder.spec.ts` and delete `tests/unit/lang/`?" Answer: "yes". Confirmed reading: `availableNearPlaceholder.spec.ts` and the `tests/unit/lang/` folder are removed; its per-language case (each of the nine `lang/*.js` files has `available near` containing `{location}`, failing when removed from that file) moves into `pages/StoreFinder/StoreFinder.spec.ts`, beside the Q1 page test. The spec's Create row `Follows` cell then names `pages/StoreFinder/StoreFinderUtils.spec.ts`. 2026-12-07.

- **Q2 (B1), reopened**, asked: "Given that `tests/unit/` mirrors root folders and root `lang/` exists, keep `tests/unit/lang/availableNearPlaceholder.spec.ts` as committed in `61c051dd`, or colocate it in `pages/StoreFinder/StoreFinder.spec.ts`?" Answer: "Keep tests/unit/lang". Confirmed reading: the language-file spec stays where `61c051dd` put it; only the spec's Create row `Follows` cell changes, to say it mirrors root `lang/` the way `tests/unit/helpers/` mirrors root `helpers/`. This replaces the earlier Q2 answer above. The Q1 page test still goes in `pages/StoreFinder/StoreFinder.spec.ts` and covers only the page wiring. 2026-12-07.

## Facts found

- B1: worktree `brompton-vsf-bs1461` @ `bb8aa8d9` has `tests/unit/{composables,helpers,lang,plugins,stores,vue-stubs}`; `lang/` is new in this diff. Reviewer: `origin/dev` has no `tests/unit/lang/`, and Sindujan removed the earlier `findAStoreCopy.spec.ts` there from PR #1810 (`review-findings.md` B1).
- B2: `pages/StoreFinder/StoreFinder.vue:30` @ worktree reads `$t('available near', { location: selectedLocation.formatted_address })`; same at `:55` (per review). No spec mounts `StoreFinder.vue`.
- B2: `grill-log.md` G5 settles the placeholder design but records no choice about testing it; `pr-and-qa-handover.md:133` claims "Survivor by the developer's choice of 7 December 2026" with no record behind it.
- Q2: Sindujan's PR #1810 objection to `findAStoreCopy.spec.ts` was that it hardcoded every sentence and had to be edited on each copy change (`BS-1461/review-fix-plan.md:16`). The new spec checks only that `{location}` is present, not wording.
- Q2: `pages/StoreFinder/StoreFinderUtils.spec.ts` already sits beside the page, and five other pages have colocated `*.spec.ts` files (`Login`, `Register`, `TestRide`, `ForgotPassword`, `MyRegisteredBikes`) @ worktree `bb8aa8d9`. `tests/unit/helpers/` holds only helper-function specs.
- Q2 reopen, 2026-12-07: `/technical-analysis` pointed out that `tests/unit/` mirrors root folders. Checked @ `61c051dd` (the BS-1461 commit, on `bb8aa8d9`): `composables`, `helpers`, `plugins` and `stores` all exist at the root and under `tests/unit/`; only `vue-stubs` (test infrastructure) has no root twin. Root `lang/` exists, so `tests/unit/lang/` follows that pattern. This weakens B1: the folder has a sibling layout, and the spec's `Follows` cell just named the wrong one.
- Nits: N1 plan older than spec (regenerate with `/technical-analysis`); N2/N3 wording values not unit-tested on purpose; N4 LF→CRLF warning on `StoreFinder.vue`.

## Next question

None. Discussion done 2026-12-07.
