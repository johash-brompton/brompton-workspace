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
- [ ] Step 2: Check Untouched Shared Callers (Read full files importing modified functions)
- [ ] Step 3: Check Cross-System Invariants (`.wiki/invariants/cross-system-contracts.md`). Compare the diff with each `### Cross-story contracts` row this ticket provides or cites. Code that no longer matches a provided row is a `🔴 BLOCKER` with fix kind `code` when the spec is right, or a `decision` when the row must change, because sibling stories are built against that row
- [ ] Step 4: Audit Karpathy Simplicity & Taste (Bloat, dead flags, unnecessary abstractions). List every new file in the diff (`git status --short` shows untracked ones) next to its folder's siblings, and check each against `.cursor/rules/01-brompton-architecture.mdc` §3. A loose file at a `composables/use<Name>/` root, or a new file whose layout no sibling shares, is a `🔴 BLOCKER` with fix kind `decision`, because the spec chose that path. It drops to `🟡 NIT` only when the spec's `Follows` cell names a matching sibling.
- [ ] Step 5: Audit 11-Storefront Multi-Market, Env Vars (`NUXT_ENV_*`), and Security/PII/GDPR
- [ ] Step 5a: Audit new tests for one behavior per case, an oracle from the spec, and a killed mutant on each changed logic or template line
- [ ] Step 6: Output structured Paged-Senior Verdict (`🔴 BLOCKER`, `🟡 NIT / SMELL`, `🟢 VERIFIED SAFE`). When there is no `🔴 BLOCKER`, set `manifest.json` `workflowStage` from `IN_REVIEW` to `DONE`, set `seniorReview` to `{ "verdict": "PASSED", "reviewedAt": "<YYYY-MM-DD>", "blockerCount": 0 }`, and update `lastUpdated`. When a blocker exists, run Step 7.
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
