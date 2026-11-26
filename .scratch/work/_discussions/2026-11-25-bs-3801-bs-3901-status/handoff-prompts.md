# Handoff prompts: BS-3801 and BS-3901 to merge-ready

Source of every decision: `.scratch/work/_discussions/2026-11-25-bs-3801-bs-3901-status/notes.md` (Summary and Settled). Run the steps in order. A "Session" step is a new agent chat with the prompt pasted as-is. A "You" step is yours to run by hand, because agents never commit, push, merge or edit PRs in `brompton-vsf`.

---

## Step 1 · Session: BS-3801 Review Fix Pass

```text
/implement-ticket BS-3801

Run the Review Fix Pass for the 2026-11-25 senior review (.scratch/work/BS-3801/review-findings.md, verdict BLOCKED, 1 blocker). Every decision is settled in .scratch/work/_discussions/2026-11-25-bs-3801-bs-3901-status/notes.md (Q2, Q3, Q4, Q6, Q7). Read it first and do not re-ask any of them.

Work on feature/BS-3801-test-ride-page-shell in brompton-vsf, on top of 7bb3969e and the uncommitted 25 Nov brand pass in pages/TestRide/TestRide.scss and TestRide.spec.ts. Keep .nvmrc out.

1. B1 (Q2): on hover, Send Request keeps #002FA7 and white text, and the shared sf-button light shadow is allowed. On press (:active), it stays flat #002FA7 with white text: no --c-primary-variant corners, no underline, no ~0.8s ripple on release. Do not suppress the browser tap highlight. Update the spec first (agent-tech-spec.md §4 code block, S3 row, D13 wording, contract C1, plus a C1 note that BS-3804's later :disabled rule must sit alongside the press rule). Then Red-Green with rule-scoped S3 assertions for the press rule, and verify hover and press in the browser on us.localhost:3000 (vsf-channels), with the pane in light colour scheme.
2. Nits (Q3): fix N1 (type comment at types/bloomreach/VueStorefrontConfigBR.ts:139 matches the spec wording), N5 (#002FA7 defined once as a page-local custom property on .test-ride__submit and used by the base, hover and press rules), N6 (split P1 at TestRide.spec.ts:46-64 into one behaviour per it). Leave N2, N3, N4, N7 and N8.
3. Handover (Q4, Q6, Q7) in .scratch/work/BS-3801/pr-and-qa-handover.md: one second commit "style(BS-3801): set test ride text and Send Request in the Brompton brand toolkit styles" listing every file it touches. Add to the PR description and the QA handover: "Do not promote to prod until BS-3804 makes Send Request work, unless the store-finder flag is off in prod." Add to the PR description: "The Trivy scan failure predates this branch; no dependency file changed."
4. Update manifest.json, manual-test-checklist.json (smoke results only) and the Fix Pass Log in review-findings.md. Run node scripts/check-contracts.mjs so BS-3901's C1 alert reflects the new C1 row.

Do not commit or push. Stop at the end with the exact git add file list for me.
```

## Step 2 · You: commit and push BS-3801's second commit

Use the file list Step 1 printed. If it differs from the list below, Step 1's list wins.

```powershell
git -C "C:\Users\johash.perera\Brompton Workspace\brompton-vsf" switch feature/BS-3801-test-ride-page-shell
```
```powershell
git -C "C:\Users\johash.perera\Brompton Workspace\brompton-vsf" add pages/TestRide/TestRide.scss pages/TestRide/TestRide.spec.ts types/bloomreach/VueStorefrontConfigBR.ts
```
```powershell
git -C "C:\Users\johash.perera\Brompton Workspace\brompton-vsf" commit -m "style(BS-3801): set test ride text and Send Request in the Brompton brand toolkit styles"
```
```powershell
git -C "C:\Users\johash.perera\Brompton Workspace\brompton-vsf" push
```

Check that `.nvmrc` is still untracked (`git status`). Copy the updated PR description from the handover into PR #1830.

## Step 3 · Session: re-review BS-3801

```text
/senior-review BS-3801

Re-review feature/BS-3801-test-ride-page-shell in brompton-vsf at its new pushed tip (two commits: 7bb3969e and the style(BS-3801) commit) against origin/dev after a fresh fetch. The previous review (2026-11-25) had blocker B1, the Send Request hover and press look. The settled reading is Q2 in .scratch/work/_discussions/2026-11-25-bs-3801-bs-3901-status/notes.md: the hover shadow is allowed, and the press stays flat #002FA7 with no corners, underline or ripple. Nits N1, N5 and N6 were fixed. N2, N3, N4, N7 and N8 are accepted (Q3), and N9 is accepted with the do-not-promote line (Q7). The failing Trivy check is pre-existing (Q6). Do not reopen those. Report the verdict and update manifest.json seniorReview.
```

If it passes, mark PR #1830 ready for review yourself. If it blocks, run `/implement-ticket BS-3801` again with the new findings, then repeat Steps 2 and 3.

## Step 4 · You: bring BS-3901 onto BS-3801's new tip (merge, no force-push, Q5)

```powershell
git -C "C:\Users\johash.perera\Brompton Workspace\brompton-vsf" switch feature/BS-3901-test-ride-desktop-layout
```
```powershell
git -C "C:\Users\johash.perera\Brompton Workspace\brompton-vsf" merge feature/BS-3801-test-ride-page-shell
```

Expect conflicts in `pages/TestRide/TestRide.scss` and `TestRide.spec.ts`. Keep both sides: BS-3801's brand rules and press rule, and BS-3901's `for-desktop` band, store-row and Send Request cap rules, plus its `desktop layout (BS-3901)` tests. Run the TestRide spec before committing the merge:

```powershell
yarn --cwd "C:\Users\johash.perera\Brompton Workspace\brompton-vsf" jest pages/TestRide/TestRide.spec.ts
```
```powershell
git -C "C:\Users\johash.perera\Brompton Workspace\brompton-vsf" push
```

Then on GitHub, edit PR #1831 and change its base from `dev` to `feature/BS-3801-test-ride-page-shell`. It should then show only BS-3901's three files.

If you'd rather have an agent resolve the conflicts, stop after the `merge` command and open a session with: `/implement-ticket BS-3901` "Resolve the in-progress merge of feature/BS-3801-test-ride-page-shell into feature/BS-3901-test-ride-desktop-layout. Keep both stories' rules and tests, run Jest and ESLint, and leave the merge uncommitted for me."

## Step 5 · Session: sync BS-3901

```text
/sync-ticket BS-3901

BS-3901's siblingSync is stale because BS-3801 changed contract C1 on 2026-11-25 (brand pass, then the Q2 hover and press rule from .scratch/work/_discussions/2026-11-25-bs-3801-bs-3901-status/notes.md). Apply the C1 change to BS-3901's brief, agent-tech-spec, jira-tech-analysis and implementation-plan, then ack the baseline. Also correct what is behind git. feature/BS-3901-test-ride-desktop-layout is committed and pushed (12b0d47e, plus the merge of BS-3801's branch at the new tip), so the implementation note must not say "Uncommitted". PR #1831 is now based on feature/BS-3801-test-ride-page-shell (Q5). review-findings.md still shows the superseded 23 Nov BLOCKED findings (the manifest records the PASSED re-review), so mark it superseded. Add to pr-and-qa-handover.md: "The Trivy scan failure predates this branch; no dependency file changed." (Q6).
```

## Step 6 · Session: re-review BS-3901

```text
/senior-review BS-3901

Review feature/BS-3901-test-ride-desktop-layout in brompton-vsf at its pushed tip, which includes the merge of feature/BS-3801-test-ride-page-shell. Grade only BS-3901's changes: the PR base is now BS-3801's branch, so diff against that branch, not dev. Check that the merge kept BS-3801's brand and press rules intact and that BS-3901's for-desktop rules still apply at 1023, 1024, 1280 and 1600px. Settled decisions are in .scratch/work/_discussions/2026-11-25-bs-3801-bs-3901-status/notes.md (Q5, Q6) and the 2026-11-23 review-findings discussion. Update manifest.json seniorReview.
```

If it passes, mark PR #1831 ready for review yourself. Once #1830 merges into `dev`, GitHub retargets #1831 to `dev`.

## Later (any order, separate sessions)

- `/stow-knowledge BS-3901` (its manifest has `wikiStowed: false`), and `/stow-knowledge BS-3801` for the press-rule and sf-button-versus-BrButton findings.
- An N8 ticket: `target` without `rel` in both `sanitizeHtmlValue` and BS-3801's `whatToExpectItems` allow-list copy (`composables/useBloomreachVsfConfig/index.ts:75-78`). Raise it in Jira yourself, then `/refine-story <ID>`.
- `/security-scan brompton-vsf` for the lock-file findings behind the failing Trivy check.
- Before anyone promotes `dev` to prod: check `<instance>_NUXT_ENV_STORE_FINDER_ENABLED` in prod (Q7).
