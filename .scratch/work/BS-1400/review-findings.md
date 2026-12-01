<!--
Written by /senior-review when the verdict holds a 🔴 BLOCKER, and read by /implement-ticket in its Review Fix Pass.
Dashboard contract: the "Review findings" tab renders this file as Markdown. No heading is parsed, so headings may change.
Keep one `### B<n>` section per blocker so /implement-ticket can report each one back by its ID.
-->
# `BS-1400`: Senior Review Findings (`review-findings.md`)

> **Scout output**: `/senior-review` wrote this file and changed no product code. Every blocker below is fix kind `decision` and lives in the ticket's records, not in the code. The developer settles each one (an `acDeviations` row in `manifest.json`, a `decisions-fyi.md` line posted on Jira, and the PO's reply or `riskAcceptedBy`), then runs `/senior-review BS-1400` again.

- **Reviewed**: 2026-12-01, `brompton-vsf` commit `52e00de4` on `feature/BS-1400-japan-city-first` against `origin/dev` @ `7d296d1e` (worktree `brompton-vsf-bs1400`, clean). **The diff is already on `origin/dev`.** PR #1834 merged it as `0a1b0d17`, so this review came after the merge.
- **Verdict**: 🔴 BLOCKED (5 blockers, 3 nits). The code is correct and matches the spec. The blockers are about the record: no AC deviation in this ticket has been written down.
- **Reviewers**: spec 2 findings (S1, S2) and 4 unmapped AC lines (A1 to A4). Standards found 1 (R1). I opened each cited line and dropped none.
- **Checks**:
  - Jest `StoreFinderDetails`: 26/26 pass (run by the spec reviewer).
  - `audit-implementation-blueprint.mjs BS-1400`: 0 errors, 0 warnings.
  - `audit-ac-deviations.mjs BS-1400 --stage=DONE`: **1 error**, `MISSING_KEY`.
  - DevOps ownership check: no match.

## Previous review (2026-11-17)

The 2026-11-17 B1 (`.trim()` survivor at `StoreFinderDetails.vue:149`) was accepted by the developer, and that line is unchanged by this diff. That review ran before the AC trace and the `--stage=DONE` gate became part of `/senior-review`. That is why B2, B4 and B5 below come from earlier work and only show up now.

---

## 1. 🔴 Blockers

### B1: Unconfirmed AC deviation: the manifest has no `acDeviations` key
- **Where**: `.scratch/work/BS-1400/manifest.json` (no `acDeviations` key). `decisions-fyi.md` does not exist.
- **Found by**: the `audit-ac-deviations.mjs --stage=DONE` gate (`MISSING_KEY`).
- **What breaks**: the DONE gate refuses the ticket. An empty array would pass the key check, but it would be false: B2 to B5 are four real deviations.
- **Fix kind**: `decision`
- **Spec reference**: `AGENTS.md` §3 (last paragraph); `.cursor/rules/02-ba-triage-discipline.mdc` §2.
- **Test that must catch it**: `node scripts/audit-ac-deviations.mjs BS-1400 --stage=DONE` exits 0 with B2 to B5 recorded as rows.

### B2: Unmapped acceptance criterion AC3a: the Japan row shows city before prefecture, and only a verbal PO confirmation backs it
- **Where**: `components/brompton/molecules/StoreFinderDetails/StoreFinderDetails.vue:144` @ `52e00de4`
- **Found by**: `spec` (A1). This diff introduced it.
- **What breaks**: the AC3a text says zip → state/city → street → country. The page now renders city, then prefecture: Blue Lug Kamiuma reads `世田谷区, 東京都`. A QA tester or a later reader who checks the criteria will see a mismatch. They will find no Jira comment or AC edit that explains it.
  - The decision itself is well reasoned (`grill-log.md` D5). QA requested it in comment 475712, and David Tidy confirmed it verbally at stand-up on 2026-11-26.
  - It is missing an `acDeviations` row and a Jira-visible confirmation.
- **Fix kind**: `decision`. Recommended:
  1. Add an `acDeviations` row citing D5.
  2. Post a `decisions-fyi.md` line on BS-1400.
  3. Ask David for a one-line Jira reply and record that reply as `productConfirmation.ref`.
  - Never use the stand-up as the ref.
- **Spec reference**: `agent-tech-spec.md` §1 (follow-up 2026-11-26), §9 Japan row.
- **Test that must catch it**: n/a. The code is already locked at `spec.ts:126,152`, and a revert fails both.

### B3: Unmapped acceptance criterion AC3a: `buildingName` row dropped
- **Where**: no hunk. The Japan branch at `StoreFinderDetails.vue:144` has no building row.
- **Found by**: `spec` (A2). From earlier work.
- **What breaks**: the AC3a order lists `buildingName`. The Randem record has no such field (`useRandem/types/index.ts:46-68`), so the row cannot exist. Brief row AC3a records this, but no deviation row does.
- **Fix kind**: `decision`. Recommended: add an `acDeviations` row with `riskAcceptedBy` or a PO reply, saying the field does not exist in the data.
- **Spec reference**: `agent-tech-spec.md` §9 Japan row ("no building row").
- **Test that must catch it**: n/a.

### B4: Unmapped acceptance criterion R5: state is hidden when it repeats the city
- **Where**: `StoreFinderDetails.vue:147,149` @ `52e00de4`
- **Found by**: `spec` (A3). From earlier work (`grill-log.md` D4, 2026-11-23).
- **What breaks**: R5 asks for state on every market. Outside Japan the state is dropped when it matches the city ignoring case. Live data has this on 65 UK, 22 German and 4 US shops (`live-data-check.md`). A tester who expects a state row on those shops will not see one.
- **Fix kind**: `decision`. Recommended: add an `acDeviations` row citing D4, and add a line to `decisions-fyi.md`.
- **Spec reference**: `agent-tech-spec.md` §1 (follow-up after PR #1828, D4).
- **Test that must catch it**: n/a. §9 already locks it.

### B5: Unmapped acceptance criterion R6: no shared helper with order confirmation
- **Where**: no hunk. The rows are a local computed at `StoreFinderDetails.vue:140-155`.
- **Found by**: `spec` (A4). From earlier work.
- **What breaks**: R6 (from the Jira Technical Analysis field) asks for a helper that `OrderConfirmation.vue` reuses, arranged per market. The spec rejected it on purpose (§3, rung 6) to stay out of checkout code. Because of D5, the two pages now order Japan addresses differently. The Jira field still describes the helper.
- **Fix kind**: `decision`. Recommended: add an `acDeviations` row, and replace the Jira Technical Analysis field with `jira-tech-analysis.md` (already a follow-up in `grill-log.md`).
- **Spec reference**: `agent-tech-spec.md` §3, rung 6.
- **Test that must catch it**: n/a.

---

## 2. 🟡 Nits / Smells

### Spec review
- **S1**: `spec.ts:152` (empty postcode, Japan) has no §9 row. The empty-prefecture row (§9, `spec.ts:139`) is order-independent and was rightly left alone. So §1's "plus the two Japan rows in §9" names the wrong pair. Fix with `/technical-analysis BS-1400`: add an empty-postcode Japan row to §9 and reword §1.
- **S2**: no survivor. Reverting `:144` gives `'Tokyo, Shibuya'`, which fails the `toEqual` at `:126` and `:152`. Information only.

### Standards review
- **R1**: `spec.ts:116` is still named *should render the Japanese address order on the ja-JP locale*. It now asserts city first, which is the opposite of native Japanese order and of order confirmation (BS-1516). A future reader could "fix" it back. Rename it to *should show the city before the prefecture on the ja-JP locale*. That needs a product-repo change in a later PR.

---

## 3. 🟢 Verified Safe

- **Spec conformance**: the `:144` swap matches §1 D5 exactly. No unrequested change.
  - None of the §4 leave-unchanged files was touched (`helpers/index.ts`, `helpers.spec.ts`, `OrderSummaryAddressField.vue`, `StoreFinderMap.vue`, `StoreFinderResults.vue`, `StoreFinder.vue`).
  - The spec has no `### Cross-story contracts` rows.
- **Template and selectors**: `data-testid="store-details-address"` (`:9`) and `store-details-address-row` (`:15`) are intact.
- **Mutant**: the `[state, city]` revert is killed. The non-Japan branch (`:147-155`) is byte-identical, and its tests are untouched and pass.
- **Shared callers**: `getStoreAddress`, the result cards and the map popup are untouched. `props.selectedStore` is only destructured, so the test ride form still gets the same `country`. Both BS-3813 GTM push tests pass.
- **SSR**: the locale gate is the existing `context.i18n.locale === 'ja-JP'`, set the same way on server and browser. No hydration risk.
- **11 storefronts**: only Japan changes.
- **Other areas**: no env vars, logging, `dataLayer`, PII, or DevOps-owned paths.

---

## 4. Fix Pass Log

<!-- /implement-ticket appends one line per blocker: `B1: fixed (test <name> red→green, mutant killed)` or `B1: waiting on decision (<question>)`. -->
