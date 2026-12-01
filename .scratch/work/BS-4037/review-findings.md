<!--
Written by /senior-review when the verdict holds a 🔴 BLOCKER, and read by /implement-ticket in its Review Fix Pass.
Dashboard contract: the "Review findings" tab renders this file as Markdown. No heading is parsed, so headings may change.
Keep one `### B<n>` section per blocker so /implement-ticket can report each one back by its ID.
-->
# `BS-4037`: Senior Review Findings (`review-findings.md`)

> **Scout output**: `/senior-review` wrote this file and changed no product code. Neither blocker below needs a code change. Both are sign-offs the developer records in `manifest.json`. Run `/senior-review BS-4037` again once they are recorded.

- **Reviewed**: 2026-12-01. The review covered the uncommitted `brompton-vsf` diff (`package.json`, `yarn.lock`) on `feature/BS-4037-crypto-browserify-upgrade` in worktree `brompton-vsf-bs4037`, against `origin/dev` @ `0a1b0d17`. `HEAD` is the same commit.
- **Verdict**: 🔴 BLOCKED (2 blockers, 5 nits)
- **Reviewers**: the spec reviewer had 3 findings (all nits) and the AC trace mapped both AC lines. The standards reviewer had 2 findings (both nits). One finding was raised by both and merged. None was dropped after the lines were opened.
- **Where the blockers come from**: both come from the `node scripts/audit-ac-deviations.mjs BS-4037 --stage=DONE` gate. Neither reviewer found anything wrong with the code.

---

## 1. 🔴 Blockers

### B1: Unconfirmed AC deviation V1 (pbkdf2 3.1.7 and cipher-base 1.0.7 instead of 3.1.3 and 1.0.5)
- **Where**: `.scratch/work/BS-4037/manifest.json` `acDeviations[0]`. The change itself is at `brompton-vsf/yarn.lock:11333` (pbkdf2 3.1.7) and `:5240` (cipher-base 1.0.7).
- **Found by**: the AC-deviation gate (`UNCONFIRMED_DEVIATION: V1`)
- **What breaks**: the ticket's Problem text names pbkdf2 3.1.3 and cipher-base 1.0.5. The build installs 3.1.7 and 1.0.7, the newest versions the existing ranges allow. This is the safer choice: the baseline scan shows pbkdf2 needs 3.1.7 anyway for CVE-2026-102414. But neither Product nor the developer has signed off on the difference, and `productConfirmation.ref` and `riskAcceptedBy` are both empty. The ticket cannot reach `DONE` until one is recorded.
- **Fix kind**: `decision`. Post `decisions-fyi.md` item 1 on Jira and record Product's reply in `productConfirmation`, or the developer sets `riskAcceptedBy`. Never infer a reference.
- **Spec reference**: `agent-tech-spec.md` §1 "AC deviations" V1 and §5 "Product reply on V1 and V2"
- **Test that must catch it**: `node scripts/audit-ac-deviations.mjs BS-4037 --stage=DONE` reports no `V1` error.

### B2: Unconfirmed AC deviation V2 (CVE-2025-14505 stays listed as residual risk)
- **Where**: `.scratch/work/BS-4037/manifest.json` `acDeviations[1]`. The evidence is in `brompton-vsf/.sec-baseline/runs/20261201T071428Z/report.md:495`.
- **Found by**: the AC-deviation gate (`UNCONFIRMED_DEVIATION: V2`)
- **What breaks**: AC1 says the scan lists every finding for the four packages as fixed. After the change, the re-scan reports zero P0 findings. One P3 elliptic finding, CVE-2025-14505, is still listed because no elliptic release fixes it. So AC1 is met only in the narrower sense recorded as V2, and nobody has signed off on that reading yet.
- **Fix kind**: `decision`. Post `decisions-fyi.md` item 2 on Jira and record Product's reply, or the developer sets `riskAcceptedBy`.
- **Spec reference**: `agent-tech-spec.md` §1 V2, §5 "CVE-2025-14505 in elliptic has no fixed release", §8
- **Test that must catch it**: `node scripts/audit-ac-deviations.mjs BS-4037 --stage=DONE` reports no `V2` error.

---

## 2. 🟡 Nits / Smells

- **N1, a dependency change nobody wrote down (found by both: spec S2 and standards R1).** hash-base 3.1.2 now depends on `readable-stream "^2.3.8"` (`yarn.lock:7908`). hash-base 3.1.0 on `origin/dev` depended on `^3.6.0`, and the header at `yarn.lock:12640` no longer lists `readable-stream@^3.6.0`. No package version changed, but md5.js and ripemd160 now load readable-stream 2.3.8 instead of 3.6.2 through hash-base. Gate 4 shows that chain is in the client bundle. Jest results and the UK/DE smoke are unchanged. Add one line about this to the spec §4 implementation note and to the "outside the crypto chain" note in `pr-and-qa-handover.md`.
- **N2, gate 4 failed and the spec still states the old expectation (spec S1).** `agent-tech-spec.md:189` still says "no match in either run". `gates/after-bundle-search.log` shows elliptic 6.6.1 in `.nuxt/dist/client/aa2fda6.modern.js` and `c26e5ae.js`, and the baseline run matched too. The §8 `[!contradicted]` callout and the HIGH severity record the finding, but no line records a person choosing to carry on past the gate. Either reword gate 4 as a before-and-after probe or record the acceptance. Separately, the root cause (`@vsf-enterprise/bigcommerce-api` → `jsonwebtoken` in the client bundle) has no ticket yet.
- **N3, the re-scan used only one scanner (spec S3).** `gates/after-scan.log:20-24` shows npm-audit, yarn-audit and live were skipped, so trivy ran alone. The baseline used all five. Every baseline finding for the four packages was also reported by trivy, so the evidence still covers AC1. Run the full set once on the merged branch, as the AC1 QA smoke already plans.
- **N4, DevOps has not been told yet (standards R2).** `yarn.lock` is a shared path under the `registry-host` rule. Every entry still resolves from `registry.yarnpkg.com`, so DevOps needs telling, not asking. Tell them when the PR opens and record `devops.askedOn`.
- **N5, workflow bookkeeping.** `implementation-plan.json` is older than the spec (`PLAN_OLDER_THAN_SPEC` warning from `audit-implementation-blueprint.mjs`). `manifest.json` `workflowStage` was `READY_TO_IMPLEMENT` after the build. The developer had it moved to `IN_REVIEW` on 2026-12-01.

---

## 3. 🟢 Verified Safe

- **`package.json`**: the only change is `resolutions.elliptic` going from 6.5.7 to 6.6.1 at `:110`. Every other resolution, `engines`, the scripts and the dependency lists are untouched.
- **One lock entry each**: elliptic 6.6.1 (`:6570`), pbkdf2 3.1.7 (`:11333`), cipher-base 1.0.7 (`:5240`), sha.js 2.4.12 (`:13220`), ripemd160 2.0.3 (`:12870`), hash-base 3.1.2 (`:7901`), typed-array-buffer 1.0.3 (`:14340`) and to-buffer 1.2.2 (`:14142`). isarray was not added, because `isarray@^2.0.5` (`:8651`) already covers to-buffer.
- **The 16 extra helper packages** match the spec's implementation note and grill D10. Each one's integrity hash matches the registry (`npm view`, read-only).
- **Registry hosts**: no new host. There are still 2 `registrynpm.storefrontcloud.io` entries, and every other entry resolves from `registry.yarnpkg.com`.
- **Files that had to stay unchanged** were not touched: `nuxt.config.js`, `jest.config.js`, `.npmrc`, the Dockerfiles, the workflows and all application source. No `process.env` or `NUXT_ENV_*` changes.
- **Build and tests**: Jest ran 184/184 suites and 1581/1581 tests both before and after the change. The build shows the same warnings as the baseline, and lint passes.
- **All 11 storefronts** share one install and one build, so no market behaves differently from another.
- **Cross-story contract C1** (BS-4055): the lockfile meets the version floor the contract sets.
- **Mutant check**: if `package.json:110` were reverted, `SB-9a0d417fb16a` would come back. If the lock deletions were skipped, older second entries would remain. Each spec oracle catches its mutant.

---

## 4. Fix Pass Log

<!-- /implement-ticket appends one line per blocker: `B1: fixed (test <name> red→green, mutant killed)` or `B1: waiting on decision (<question>)`. -->
