<!--
Written by /senior-review when the verdict holds a 🔴 BLOCKER, and read by /implement-ticket in its Review Fix Pass.
Dashboard contract: the "Review findings" tab renders this file as Markdown. No heading is parsed, so headings may change.
Keep one `### B<n>` section per blocker so /implement-ticket can report each one back by its ID.
-->
# `BS-1461`: Senior Review Findings (`review-findings.md`)

> **Scout output**: `/senior-review` wrote this file and changed no product code. Run `/implement-ticket BS-1461` to settle the blockers below on the existing feature branch, then run `/senior-review BS-1461` again.

- **Reviewed**: 2026-12-07, `brompton-vsf` uncommitted diff in worktree `brompton-vsf-bs1461` on `feature/BS-1461-store-type-defect` against `origin/dev` @ `bb8aa8d9` (HEAD is the same commit)
- **Verdict**: 🔴 BLOCKED (2 blockers, 4 nits)
- **Reviewers**: spec 2 findings (both nits), standards 4 findings, 2 dropped after the lines were opened. Both blockers are fix kind `decision`: each needs one sentence from the developer, not new code from the spec.

### AC trace (spec reviewer)

Every acceptance-criteria line maps. AC1 to AC6 map to the section 4 rows for `lang/de.js`, `fr.js`, `it.js`, `ja.js`, `nl.js` and `es.js`. The Store Type dropdown line (QA defect `473444`) maps to `StoreFinderForm.vue:58` plus the seven store-type keys. The workbook rows 9 to 14 line maps to the defect-fix key table and the two `{location}` template hunks. The "entirely in <language>" wording is narrowed by `acDeviations` V1 and V2, both risk-accepted by Johash Perera on 2026-12-07. `node scripts/audit-ac-deviations.mjs BS-1461 --stage=DONE` passes with 0 errors. No unmapped line.

---

## 1. 🔴 Blockers

### B1: The new test folder `tests/unit/lang/` has no matching sibling layout
- **Where**: `tests/unit/lang/availableNearPlaceholder.spec.ts` (new file, new folder)
- **Found by**: `standards` (`R4`)
- **What breaks**: Nothing at runtime; this is a placement rule. On `origin/dev` @ `bb8aa8d9`, `tests/unit/` holds only `composables`, `helpers`, `plugins`, `stores` and `vue-stubs`, so the spec opens a new top-level folder. `.cursor/rules/01-brompton-architecture.mdc` §3 says any other new file follows its nearest sibling's layout and the spec's Create row names that sibling. The Create row's `Follows` cell (`agent-tech-spec.md` section 4, Create table) names `components/brompton/molecules/StoreFinderForm/StoreFinderForm.spec.ts:5`. That file is a precedent for importing `~/lang/en.js` into a Jest spec, but it is a colocated component spec, so it does not match the `tests/unit/lang/` layout. The only earlier file in that folder was `findAStoreCopy.spec.ts`, which reviewer Sindujan Krishnamoorthy had removed from PR #1810.
- **Fix kind**: `decision`. Options: (a) keep `tests/unit/lang/` and have `/technical-analysis BS-1461` correct the `Follows` cell to say this opens a new folder on purpose; (b) move the file to `tests/unit/helpers/availableNearPlaceholder.spec.ts`, beside the flat helper specs; (c) drop the spec, which the spec's own "Open choice" allows, and keep the placeholder check in the QA smoke.
- **Spec reference**: `agent-tech-spec.md` section 4 Create row and its "Open choice"; section 9 step 6
- **Test that must catch it**: Unchanged under (a) or (b): one `it.each` case per language file asserting that `available near` contains `{location}`, failing when the placeholder is removed from that file.

### B2: The `{ location }` argument in the result line survives every unit test, and no human decision accepting that is recorded
- **Where**: `pages/StoreFinder/StoreFinder.vue:30` and `:55`
- **Found by**: `both` (spec `S1`, standards `R3`)
- **What breaks**: If a later edit drops `{ location: selectedLocation.formatted_address }` from either span, Vue i18n leaves the placeholder empty. All eleven shops then lose the searched address from the result line ("131 Geschäfte in der Nähe von"), with no error and no failing test. `availableNearPlaceholder.spec.ts` locks only the language files, and `pages/StoreFinder/` has no spec for `StoreFinder.vue` (only `StoreFinderUtils.spec.ts`).
- **Why it blocks**: The spec does not require a test here. It leaves an "Open choice" (section 9 step 6: add a shallow mount of `StoreFinder.vue`, or rely on the browser and QA smoke) and says to decide it at the start of `/implement-ticket`. `pr-and-qa-handover.md` section 5 says "Survivor by the developer's choice of 7 December 2026", but `grill-log.md`, `decisions-fyi.md` and `manifest.json` hold no record of that choice. A survivor the spec does not require stays a blocker until a person decides, and the review cannot take an agent-written line as that decision.
- **Fix kind**: `decision`. Either the developer confirms the smoke-only route (record it as a grill-log line, then re-review), or `/implement-ticket` adds a shallow mount of `StoreFinder.vue` with the composables stubbed.
- **Spec reference**: `agent-tech-spec.md` section 9 step 6 "Open choice"
- **Test that must catch it** (if a test is chosen): mount `StoreFinder.vue` with `selectedLocation.formatted_address = 'Berlin, Deutschland'`, one result, and a `$t` mock that interpolates `{location}`. Assert that `.store-finder__sidebar-stats span` and `.store-finder__grid-view-stats span` each contain `Berlin, Deutschland`. Each assertion must fail when the `{ location: … }` argument is removed from its own line.

---

## 2. 🟡 Nits / Smells

- **N1 (spec, from the audit)**: `node scripts/audit-implementation-blueprint.mjs BS-1461` warns `PLAN_OLDER_THAN_SPEC`: `agent-tech-spec.md` (12:04) changed after `implementation-plan.json` (11:23). Fix: `/technical-analysis BS-1461` regenerates the plan. Does not block correct code.
- **N2 (spec `S2`)**: No unit test reads the wording values in the six non-English files. The spec makes this choice on purpose (section 4, after Sindujan's PR #1810 request), and the spec reviewer compared every value against the defect-fix key table and found them all exact. The QA smoke remains the only guard against a later typo.
- **N3 (standards `R3`)**: `StoreFinderForm.spec.ts:187-191` locks the display-only `$t` through one option, `Test Rides`. That is enough to kill the `$t(storeType.name)` mutant on `StoreFinderForm.vue:58`, but the other six store-type keys are untested (same reasoning as N2).
- **N4 (standards)**: Git warns that `pages/StoreFinder/StoreFinder.vue` will be converted from LF to CRLF on the next commit. The diff is 4 lines, not a whole-file rewrite; check the line endings before committing.

**Dropped after opening the lines**:
- Standards `R1` (the `Apply`, `As soon as possible`, `All Bike Types` and `Product availability:` rewrites are "unrequested"). They are required by grill G3 and G4 and listed in the spec's defect-fix key table; the spec reviewer matched every cell. The other callers the auditor named (`StoreFinderDateTimePicker.vue`, `StoreFinderDetails.vue`) are where those phrases are meant to change, and the dealer-email consumer is contract C1 (`BS-3805`), which still gets a non-empty sentence.
- Standards `R2` (Brompton Bike Hire Dock untranslated). This is deliberate and recorded as `acDeviations` V2. The English files resolve the store-type names through the missing-key fallback to the same English text.

---

## 3. 🟢 Verified Safe

- **Store-type value**: `StoreFinderForm.vue:56` keeps `:value="storeType.name"` in English; only the option text at `:58` goes through `$t`. Search, the Channel Metafield flag filtering, GTM `store_type` (lower-cased English name) and the `sf_selectedStoreType` state are unchanged. The existing flag tests pass.
- **Placeholder coverage**: `available near` has no caller outside `StoreFinder.vue:30` and `:55`, and all nine language files (including `en.js`, which also serves Belgium and Global, and the en-GB fallback) contain `{location}`.
- **Contracts**: C1 (`As soon as possible` stays one non-empty sentence for the dealer email, consumer `BS-3805`) and C2 (the `{location}` placeholder) both hold.
- **Leave-unchanged keys**: Morning, Afternoon, First Name, Last Name and Message are untouched; no helper, composable or GTM file changed.
- **Security and PII**: `{{ }}` interpolation is escaped and there is no `v-html`; nothing reaches the `dataLayer`; no env var, dependency, lockfile or DevOps-owned path changed.
- **Tests**: `npx jest tests/unit/lang components/brompton/molecules/StoreFinderForm --silent` passes (2 suites, 27 tests), run read-only by both reviewers.

---

## 4. Fix Pass Log

<!-- /implement-ticket appends one line per blocker: `B1: fixed (test <name> red→green, mutant killed)` or `B1: waiting on decision (<question>)`. -->
- B1: fixed by decision, no code change (grill G7: `tests/unit/lang/` stays, mirroring root `lang/`; spec `Follows` cell already corrected).
- B2: fixed (test `pages/StoreFinder/StoreFinder.spec.ts`, 2 cases; removing `{ location }` from `StoreFinder.vue:30` failed only the map view case and from `:55` only the grid view case, restored green; mutants killed).
