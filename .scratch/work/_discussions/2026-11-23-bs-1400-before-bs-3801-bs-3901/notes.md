---
title: Can the BS-1400 defect fix be delivered before BS-3801 or BS-3901?
status: done
created: 2026-11-23
lastTouched: 2026-11-23
sessions: []
openQuestions: 0
---

## Summary

**Idea (final):** can the BS-1400 defect fix (QA, Udana Rathnayaka, 2026-11-20: state missing outside Japan; fix agreed as grill-log D1-D3) be built, merged to `dev` and returned to QA ahead of BS-3801 and BS-3901? **Yes.** The fix is one line at `StoreFinderDetails.vue:147` plus spec rows, and neither test-ride story edits that file or shows a store address (facts 2-4).

**Settled:**
- **Q1:** build the fix in a new worktree `brompton-vsf-bs1400` on `feature/BS-1400-state-row` cut from `origin/dev`, so the uncommitted BS-3801/3901 work in the main clone is untouched and the fix does not wait for it.
- **Q2:** the BS-1400 `stage` cherry-pick PR (`d06bc739` plus the fix commit) adds the `useContext` import and `const context = useContext()` itself, so it does not wait for BS-3813, whose QA is on hold behind BS-3801 and BS-3803. Cost: BS-3813's own `stage` cherry-pick will meet a small conflict on that import line.

**Clarified along the way (developer questions):** `useContext` is the Nuxt platform composable, not test-ride code; BS-3813 only happened to add the declaration first (fact 9). The BS-1400 branch was correctly cut from the `dev` tip `61bc4263`; the friction comes from `stage` taking per-ticket cherry-picks.

**Left open:** none. **Workflow gap noticed:** sibling checks in specs look at `dev` only, so code reused from a sibling not yet on `stage` is never flagged as a promotion-order dependency; candidate for `/evolve-workflow`.

**Research files:** none.

## Idea

QA (Udana Rathnayaka) moved BS-1400 to "35. Defect" on 2026-11-20 because the store page does not show `state` outside Japan. The fix was agreed in Teams and recorded in `.scratch/work/BS-1400/grill-log.md` D1-D3 (non-Japan order street, city, postcode, state, country; empty state skipped). The developer wants to know whether that fix can be implemented, merged to `dev` and handed back to QA before BS-3801 and BS-3901, which are in review with a BLOCKED senior review, without waiting on them or getting in their way.

_Confirmed by the developer ("Yes", 2026-11-23). The first one (2026-11-23) was rejected: it treated BS-1400 as already delivered and missed the defect. Cause: the agent read `manifest.json` and the 2026-11-18 `pr-and-qa-handover.md` but not `brief.md:163` or `grill-log.md`, and misread `workflowStage: READY_TO_IMPLEMENT` as stale when it is the defect fix waiting for Ship Mode._

## Open questions

| Q | Title | Depends on | Settled by |
| :--- | :--- | :--- | :--- |

## Settled

**Restatement** (2026-11-23). Developer's answer: "Yes". Confirmed reading: the question is whether the BS-1400 defect fix (grill-log D1-D3) can be built, merged to `dev` and returned to QA ahead of BS-3801 and BS-3901 without depending on or disturbing them.

**Q1 — Where the fix gets built** (2026-11-23). Asked: build the fix in the main clone (on the BS-3801 branch with uncommitted test-ride work) or elsewhere; recommended a new worktree `brompton-vsf-bs1400` on `feature/BS-1400-state-row` cut from `origin/dev`. Developer's answer: "yes". Confirmed reading: `/implement-ticket BS-1400` runs in a new worktree `brompton-vsf-bs1400` on `feature/BS-1400-state-row` from `origin/dev`; the main clone and its uncommitted BS-3801/3901 work are not touched, so the fix's timing does not depend on them.

**Q2 — Getting the fix to `stage` without BS-3813** (2026-11-23). Asked: should the BS-1400 `stage` PR add BS-3813's two `useContext` lines itself, or should BS-3813's commit go to `stage` first. Developer's answer: "yes" (after asking why test-ride code is used and whether the branch was cut wrongly; answered in chat, facts 9). Confirmed reading: the `stage` cherry-pick PR for BS-1400 carries `d06bc739`, the fix commit, and the `useContext` import plus `const context = useContext()`; BS-1400 does not wait for BS-3813 to reach `stage`.

## Facts found

1. **Original BS-1400 is on `dev` only.** `brompton-vsf` `origin/dev` @ `d2a7a8fb` is the merge of PR #1828 (2026-11-19), feature commit `d06bc739`. `git branch -r --contains d06bc739` lists only `origin/dev`; `origin/stage` is @ `9a9658ca`, `origin/main` @ `5225c12f`.
2. **The defect fix is one line plus tests.** `.scratch/work/BS-1400/agent-tech-spec.md:15`: the non-Japan list at `StoreFinderDetails.vue:147` becomes `[street, city, zipCode, state, country]`, with the spec rows at `agent-tech-spec.md:190-194`. `grill-log.md` "Follow-ups" says to run `/implement-ticket BS-1400` on a new branch from `dev`.
3. **BS-3801 and BS-3901 are not on `dev` and are not close to it.** Both sit on the local branch `feature/BS-3801-test-ride-page-shell` @ `61bc4263` (the commit before BS-1400) with the work uncommitted: six modified files (`nuxt.config.js`, `composables/useBloomreachVsfConfig/index.ts`, `stores/bloomreachVsfConfig.ts`, its mock and spec, `types/bloomreach/VueStorefrontConfigBR.ts`), untracked `pages/TestRide/` and `.nvmrc`. Both manifests are `IN_REVIEW` with `seniorReview.verdict: BLOCKED` (2026-11-23).
4. **No shared file and no shared screen.** `.scratch/work/BS-3801/agent-tech-spec.md:169` and `.scratch/work/BS-3901/agent-tech-spec.md:137` list `StoreFinderDetails.vue` under "Leave these files unchanged"; they only re-run `StoreFinderDetails.spec.ts` as a regression lock. `grep` of `pages/TestRide/` (working tree) finds no `StoreFinderDetails`, `address` or `zipCode`, so the test-ride page shows no store address. No `consumes` link either way.
5. **`stage` takes per-ticket cherry-pick PRs.** `git log origin/stage`: "[BS-3662] … - Stage (#1824)", "change pwd reset … (#1805) (#1820)". `.github/workflows/deploy-vue-storefront-cloud.yml` deploys on `dev`, `stage` and `main`.
8. **Worktree precedent.** `git worktree list` in `brompton-vsf`: the main clone is on `feature/BS-3801-test-ride-page-shell` @ `61bc4263`; a second worktree `brompton-vsf-bs1461` holds `feature/BS-1461-find-a-store-translations` @ `e7b25e1f`. A third worktree for BS-1400 would follow the same pattern.
6. **Hidden BS-3813 dependency for `stage`.** BS-1400's `addressRows` reads `context.i18n.locale` (`d06bc739`). `const context = useContext()` and its import came from BS-3813's `00907fa3`; `git diff origin/stage 61bc4263 -- StoreFinderDetails.vue` shows `stage` has neither, so cherry-picking BS-1400 alone onto `stage` would not compile. BS-3813 is not BS-3801 or BS-3901, but its QA is on hold until BS-3801 and BS-3803 (`.wiki/LOG.md:1625`).
9. **How the BS-3813 link arose** (asked by the developer 2026-11-23). BS-3813 `00907fa3` (2026-11-06, merged to `dev` in PR #1818 on 2026-11-09) added `const context = useContext()` to `StoreFinderDetails.vue` for its `test_ride_cta_click` storefront name. BS-1400 was cut from `61bc4263`, which already held it, and its spec deliberately reused that constant: `.scratch/work/BS-1400/agent-tech-spec.md:39` (rung 1 notes BS-3813 added it) and `:41` (rung 3: "The existing `context` constant is reused"). `:148` records BS-3813 as "Already on `dev` for this file … No contract row needed". The workflow checks siblings against `dev` only; nothing records that `stage` takes per-ticket cherry-picks, so a reuse that is free on `dev` became a promotion-order dependency nobody wrote down.

## Next question

None. Discussion done 2026-11-23.
