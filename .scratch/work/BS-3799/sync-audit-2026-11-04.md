# BS-3799: Source Sync Audit (4 Nov 2026)

> **🎯 Model Fit**: `Tier Standard` | **Operating Mode**: `Scout (Read-Only Product Code & Jira)`
> **Verified Codebase**: `brompton-vsf` `origin/dev` @ `724f0182` (fetched 4 Nov 2026, unchanged since 3 Nov). Feature branch `feature/BS-3799-participating-test-ride-stores` @ `0d0c3677`, one local commit, no upstream.
> **Jira**: ⚠️ **NOT READ LIVE.** The Atlassian connector in this session only grants `johashdev.atlassian.net`, not `brompton.atlassian.net`, so every Jira statement below comes from the `jiraSync` baselines in the local manifests, not from Jira itself.

## What was checked

This audit compared the seven BS-3799 artifacts (`manifest.json`, `brief.md`, `po-questions.md`, `jira-tech-analysis.md`, `jira-tech-analysis-correction.md`, `agent-tech-spec.md`, `implementation-plan.json`, `pr-and-qa-handover.md`) with each other, with the committed code, with the epic BS-3798 and the sibling stories that consume this helper (BS-3803 and BS-3812), and with `.wiki/`.

## Verified in sync

- **Code matches the spec.** `composables/useStoreFinder/helpers/index.ts:121-124` @ `0d0c3677` is exactly the sketch in `agent-tech-spec.md:76` and `implementation-plan.json:69`: `(stores ?? []).filter(item => checkTestRidesAvailableAtStore(item?.locationInformation))`. No existing export changed (5 lines added).
- **Tests re-run today.** The three `tests/unit/composables/useStoreFinder` suites pass (46 tests, including the 12 new ones: 9 `it` blocks plus one `it.each` over `null`, `undefined`, `[]`). `StoreFinderDetails.spec.ts` and `StoreFinderBTRF.spec.ts` pass (29 tests), so the store page's Book a Test Ride button and booking overlay still behave as before.
- **Blueprint audit.** `node scripts/audit-implementation-blueprint.mjs BS-3799` passes with 0 errors and 0 warnings.
- **SP and scope.** The manifest, `jira-tech-analysis.md`, and `implementation-plan.json` all carry `1.0` SP, Tier S, and the removal of scenario 4 on 3 Nov.

## Gaps to fix before going forward

### 🔴 Blocking

1. **BS-3799 was not in the 4 Nov Jira checks.** Its last check was `2026-11-03:night`, while the epic and every sibling were checked on `2026-11-04:afternoon`. The dashboard probably skips `DONE` tickets. The epic BS-3798 has two new comments from David Tidy on 4 Nov (08:46 and 08:48 UTC). The second asks whether choosing models "should only tell the shop what they hope to ride", or also filter which participating shops are shown. If Product chooses filtering, the participating list from this story would gain a model condition, or BS-3802 would add a second filter on top of it. Someone with Brompton Jira access needs to read BS-3799 and those two epic comments before this story is treated as closed. Then run `/sync-ticket BS-3798`.
2. **Jira still holds the old numbers and sketch.** According to `manifest.json` and `pr-and-qa-handover.md` §2b, Jira Dev Total SPs still reads `1.5` (should be `1`). The Jira Technical Analysis field also still shows the `!!item?.locationInformation &&` guard. That guard was dropped because `hasAttribute` (`helpers/index.ts:49-51`) already handles a missing value safely.
3. **The local Jira Technical Analysis block has two defects of its own.** You can either re-paste the whole block or apply `jira-tech-analysis-correction.md`. Before either, fix:
   - `jira-tech-analysis.md:15` repeats a phrase: "which **getParticipatingTestRideStores**, which **getParticipatingTestRideStores**, which calls…".
   - The test bullets (lines 21-26) do not mention the null-item test (`omits a null item without throwing`, spec line 78). The correction file and the code both have that test.

   Once the block is fixed, pasting it in full replaces the correction file, and only one Jira edit is needed.

### 🟠 Internal drift in BS-3799's own files

4. **`brief.md` still says `READY_TO_IMPLEMENT`** (line 4), while `manifest.json` says `DONE` and the senior review passed. The brief also never records the outcome: commit `0d0c3677`, the dropped guard, and the 12 tests.
5. **`implementation-plan.json` still marks the built work as `ready`.** Runtime node `helper-filters-test-ride-flag` (line 58) and build step `step-1-create-participation-helper` (line 148) should read `complete`.
6. **The manifest has no record of the branch or commit.** `verifiedCommit` names only `dev @ 724f0182`. The branch has not been pushed and has no PR, so the next story cannot reach the helper from `dev` yet.

### 🟠 Sibling drift (fix before BS-3803 starts)

7. **BS-3803** (`stale: true`, epic and issue updated 3 Nov):
   - `agent-tech-spec.md:79` and `:104` say the helper is "not on this branch" and call that a hard blocker. The helper now exists, but only on the unpushed BS-3799 branch. The real blocker is that branch reaching `dev`.
   - `agent-tech-spec.md:104` and `implementation-plan.json:89` say BS-3799 supplies "the not-available message". BS-3799's spec (`agent-tech-spec.md:90`) says the copy comes from BS-3812's config and that BS-3803 renders it. BS-3799 supplies only the list.
   - `po-questions.md:19` still points at `.scratch/work/BS-3799-3803-expanded-empty-state-requirements.md` (the 600-mile search), which was marked superseded on 23 Oct.
8. **BS-3812** (`stale: true`): the default for `notAvailableMessage` is still "Test rides are not available in this market." That wording comes from the whole-market hide, which was removed on 3 Nov. Scenario 5 on BS-3799 needs a "within 300 miles" sentence (`BS-3799 agent-tech-spec.md:90`, `:123`). Kamil Stepien's 3 Nov comment on BS-3812 ("we need fields") has not been applied either.
9. **BS-3798** (epic): `BLOCKED_ON_PO`, `stale: true`, and its Jira check reports `NO_BASELINE`, so field changes on the epic cannot be compared against a saved copy.

### 🟡 Wiki and workspace housekeeping

10. **Wiki not stowed** (`wikiStowed: false`). Outside `LOG.md`, no `.wiki/` page mentions `getParticipatingTestRideStores`. `.wiki/domain/book-a-test-ride.md:258` still describes BS-3799 AC4 as an open feasibility gap and does not say Kamil Stepien removed it on 3 Nov. Both domain pages verify at `0a068e28`. That is still accurate, because only CI and packaging files changed before `724f0182`.
11. **The BS-3799 artifacts are not committed** to the workspace repo: 7 files are modified, and `jira-tech-analysis-correction.md`, `pr-and-qa-handover.md`, and this audit are new.

## Suggested order

1. Someone with Brompton Jira access reads BS-3799 and the two 4 Nov epic comments (gap 1). If the model question touches the participating list, stop and run `/sync-ticket BS-3799`.
2. Fix the local Technical Analysis block (gap 3), then paste it into Jira and set Dev Total SPs to `1` (gap 2).
3. Bring the brief and plan statuses up to date and record the commit (gaps 4-6), then push the branch and open the PR.
4. Run `/sync-ticket BS-3803` and `/sync-ticket BS-3812` (gaps 7-8), then `/sync-ticket BS-3798` (gap 9).
5. Run `/stow-knowledge BS-3799` (gap 10) and commit the workspace artifacts on a `workflow/` branch (gap 11).
