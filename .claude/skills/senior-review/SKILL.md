---
name: senior-review
description: Performs a Paged-Senior Staff Engineer review of local diffs or technical specs across brompton-vsf, brompton-cornerstone, and brompton-integrations. Audits architectural taste, bloat/abstraction smell, shared-caller regression, cross-system invariants, 11-storefront multi-market impact, and security/PII/GDPR leaks. Use when the user invokes /review, /senior-review, or asks to review local changes before committing.
---

# `/senior-review` — Paged-Senior Staff Engineer Diff & Invariant Review Skill

Reviews local unpushed code changes (`git diff`) or technical specs with the rigor of a Senior Brompton Staff Engineer who gets paged at 2 AM if production breaks.

## 1. Model Fit & Frontier Escalation Banner
Always output this banner first:
- **Standard Diff Review**: `🎯 Model Fit: Tier Deep | Operating Mode: Scout (Read-Only Review)`
- **Frontier Escalation Check**: If reviewing changes across 2+ repositories or checkout/payment logic in `brompton-cornerstone`, display:
  `⚠️ FRONTIER MODEL ESCALATION RECOMMENDED: Use the largest available model.`

## 2. Review Execution Checklist

Track this checklist with the todo tool; do not print it in the reply:
```markdown
- [ ] Step 1: Run read-only `git status` and `git diff` in target repository + read `.scratch/work/<TICKET-ID>/agent-tech-spec.md` (fallback: `jira-tech-analysis.md`). Run `node scripts/audit-implementation-blueprint.mjs <TICKET-ID>`. The spec is the oracle, so report each audit error and each layout warning (`PRESERVE_CONFLICT`, `COMPOSABLE_LAYOUT`, `FOLLOWS_MISSING`) as a `🟡 NIT / SMELL` on the spec, and name `/technical-analysis <TICKET-ID>` as the fix. A spec finding does not block correct code
- [ ] Step 2 (Two independent reviewers): Launch two subagents in parallel (`AGENTS.md` §2 rule 8), each with a fresh context. Give each one only the ticket ID, the target repository, the feature branch, and the base (`origin/dev` @ SHA). Do not pass your own reading of the diff, and do not pass one reviewer's report to the other.
  - `spec-reviewer` checks the diff against `agent-tech-spec.md`: required changes present, nothing unrequested, "leave unchanged" files untouched, `### Cross-story contracts` rows and Key contracts honoured, and each new test asserting the spec's value and killing the mutant on each changed line. It also gets the acceptance criteria verbatim (the `AC<n>` rows of `brief.md` section 3, column "Requested Behavior (Literal AC)", and `manifest.json` `acDeviations`) and traces every AC line to a spec row the diff satisfies or an `acDeviations` row. That quoted text is the one input beyond the ticket ID, repository, branch and base; it is not your reading of the diff.
  - `blast-radius-auditor` in Diff Review Mode checks the same diff against the standards: untouched shared callers, cross-system invariants, simplicity and file placement (`.cursor/rules/01-brompton-architecture.mdc` §3), 11 storefronts, env mapping, security and PII, test shape, and logging.
  - For a review of a spec with no diff, launch only `blast-radius-auditor` against the spec.
  - If your tool cannot launch subagents, say so loudly (rule 7) and run both checklists yourself, the spec one first, keeping their findings in separate lists.
- [ ] Step 3 (Verify): Open every cited line yourself before a finding reaches the verdict. Drop a finding whose line does not show the problem, and say so.
- [ ] Step 4 (Merge and grade): Merge duplicates (same line, same mechanism) into one finding marked as found by both reviewers. Apply the severity rules below: a provided contract row the code no longer matches is a `🔴 BLOCKER` (`code` when the spec is right, `decision` when the row must change); a loose or unprecedented new file is a `🔴 BLOCKER` with fix kind `decision` unless the spec's `Follows` cell names a matching sibling; a mutation survivor the spec does not require is a `🔴 BLOCKER` with fix kind `decision`; an AC line the reviewer could map to neither a spec row the diff satisfies nor an `acDeviations` row is a `🔴 BLOCKER` named "Unmapped acceptance criterion" with fix kind `decision` (the spec can drift from the AC, as BS-1461's did). When the two reviewers contradict each other (the spec requires something the standards reviewer says breaks an invariant), the finding is a `🔴 BLOCKER` with fix kind `decision`, and the verdict names both sides.
- [ ] Step 5 (Report side by side): In the reply and in `review-findings.md`, keep the two reviews visible. List the spec findings, the AC-trace result (with its unmapped lines) and the standards findings under their own labels, so a crowded standards review cannot hide a missing requirement, and the other way round.
- [ ] Step 6: Run `node scripts/audit-ac-deviations.mjs <TICKET-ID> --stage=DONE` (a gate: a missing `acDeviations` key or handover is an error too). An audit error means no `DONE`: record each one as a `🔴 BLOCKER` named "Unconfirmed AC deviation" with fix kind `decision` (the developer posts `decisions-fyi.md` on Jira and records the reply, or sets `riskAcceptedBy`; never infer or invent a `productConfirmation.ref`). Output structured Paged-Senior Verdict (`🔴 BLOCKER`, `🟡 NIT / SMELL`, `🟢 VERIFIED SAFE`). When there is no `🔴 BLOCKER`, set `manifest.json` `workflowStage` from `IN_REVIEW` to `DONE`, set `seniorReview` to `{ "verdict": "PASSED", "reviewedAt": "<YYYY-MM-DD>", "blockerCount": 0 }`, and update `lastUpdated`. When a blocker exists, run Step 7.
- [ ] Step 7 (Blocker Handoff): Read `.scratch/work/_templates/review-findings.template.md` and write `.scratch/work/<TICKET-ID>/review-findings.md` from it, one `### B<n>` section per blocker (overwrite the file on a re-review). Leave `workflowStage` at `IN_REVIEW`. Set `seniorReview` to `{ "verdict": "BLOCKED", "reviewedAt": "<YYYY-MM-DD>", "blockerCount": <n> }`, `artifacts.reviewFindings`, and `lastUpdated`. End the reply with `Next: /implement-ticket <TICKET-ID>`.
```

## 2a. Blocker Handoff Rules
- **Never start the fix yourself.** This skill is read-only for product code. Do not launch `/implement-ticket`, a subagent that edits code, or any write in a product repository. Ship Mode starts only when the developer runs `/implement-ticket` (`AGENTS.md` §1.1).
- **Keep the stage at `IN_REVIEW`.** The dashboard counts `IN_REVIEW` as built when it checks a dependent ticket's prerequisites, so moving the ticket back to `READY_TO_IMPLEMENT` would mark every dependent as blocked. The `seniorReview.verdict` flag routes the fix.
- **Mark each blocker's fix kind.** Use `code` when `agent-tech-spec.md` already says what is right. Use `decision` when a person must choose, such as a mutation survivor the spec does not require. `/implement-ticket` stops and asks on every `decision` blocker.
- **Nits do not block.** A verdict with only `🟡 NIT / SMELL` findings passes. List them in the reply, and do not write `review-findings.md`.
- **Re-review after a fix pass.** When `seniorReview.verdict` is `FIXES_APPLIED`, read the **Fix Pass Log** in `review-findings.md`, confirm each blocker against the new diff, and then apply Step 6 or Step 7 as usual.

---

## 3. The 5 Paged-Senior Audit Dimensions

These are what the two reviewers in Step 2 cover between them. Dimensions 1 to 4 are the standards reviewer's. Dimension 5 is split: the spec reviewer owns the spec oracle and mutation survivors, and the standards reviewer owns one behaviour per test.

1. **Shared-Caller & Blast-Radius Integrity**:
   - Did a change to `useStoreFinder`, `useRandem`, `TestRideService`, or a shared component silently alter `/find-a-store`, `StoreFinderDetails.vue`, or other pages?
   - Does `ssrRef` (`sf_findNearestStoresResponse` vs. `results`) stay uncorrupted across SSR and client navigation?
2. **Cross-System Invariant Compliance**:
   - Are Salesforce attributes (`Test_Ride__c`, `Show_Email_on_COM__c`, `Show_on_Dealer_Locater__c`, `Level__c`) handled case-insensitively where required?
   - Is `Level__c` used for customer-facing store accreditation rather than numeric `storeType`?
   - Does the consuming page or component supply its own UK English fallback when a `vue-storefront/config` key is missing? `useBloomreachVsfConfig` itself does not fall back, and the diff must not add a global fallback to it.
3. **Environment & Logging Traps**:
   - Are any new `process.env.*` variables properly mapped in `nuxt.config.js` `env: {}`?
   - Does any server/client logging account for `useLogger` dropping `info` and `warn` in production, and for `NODE_ENV=test` silencing `Logger.error` unless the test mocks `~/composables/useLogger`?
4. **Security, GDPR/PII & Analytics Hygiene**:
   - Zero raw or hashed customer PII (`email`, `phone`, `name`) in GTM `dataLayer` events.
   - No exposure of dealer emails when `Show_Email_on_COM__c` is `false` (unless explicitly authorized for backend-only submission).
5. **Test Lock & Mutation Survivability**:
   - Do new unit tests assert a specific value from the spec (empty arrays, missing `storeName`, case-insensitive `'TRUE'`, equal distances)? `toBeDefined()`, `toBeTruthy()`, and a status check where a specific value exists do not lock the change.
   - Does each new `it` cover one behavior? An early text assertion that hides a `setValue` or `trigger` below it is assertion roulette. The event line has to be reachable on a failing run.
   - For each changed logic line or template binding in the diff, would the new test fail if that token were reverted or flipped (`:value` removed, `===` to `!==`, `<` to `<=`)? A changed line with no such assertion is a survivor.
   - If a survivor is not required by `agent-tech-spec.md`, the verdict is `🔴 BLOCKER` until a person decides. Do not accept a test that freezes the mutant into the suite.
