---
name: implement-ticket
description: Executes an approved Brompton Technical Analysis in Ship Mode using Karpathy's Verifier-First Red-Green Loop, Ponytail 7-Rung Minimalism Ladder, Step Checkpoints, Fail Loud discipline, and Postman collection sync. After lint, a chat with browser tools runs the local storefront smoke and records it on the handover. Use ONLY when the user explicitly invokes /implement, /implement-ticket, or authorizes coding for a ticket.
---

# `/implement-ticket` — Karpathy Red-Green Verifier Loop Implementation Skill

Executes an approved ticket specification in **Ship Mode** using **Karpathy's Loop Engineering (Verifier-First Execution)** while strictly obeying all Git/Jira safety guardrails.

## 1. Model Fit & Frontier Escalation Banner
Always output this banner first:
- **Single-Repo Implementation**: `🎯 Model Fit: Tier Standard | Operating Mode: Ship (Local Code & Test Loop)`
- **Frontier Escalation Check**: Display `⚠️ FRONTIER MODEL ESCALATION RECOMMENDED (use the largest available model)` immediately if:
  1. The ticket requires changes across 2+ repositories,
  2. A behavioral assertion fails **twice in a row** during the Red-Green loop (a single test-file compile or harness repair does not count), or
  3. The change touches `brompton-cornerstone` checkout/payment state machines or complex Nuxt 2 `useAsync`/`ssrRef` hydration.

## 2. Pre-Implementation Gate Check (Human-in-the-Loop)

Before touching any file in `brompton-vsf`, `brompton-cornerstone`, or `brompton-integrations`:
0. **Repository Mount Gate**: Resolve every repository in `manifest.json` `targetRepositories` at `./<repo>` or `../<repo>`. If a directory is missing, STOP and say so. Never invent test output for a repository that is not on disk.
1. Read `.scratch/work/<TICKET-ID>/manifest.json`, `brief.md`, and **`agent-tech-spec.md`** (full 9-Point implementation spec). If `agent-tech-spec.md` is missing, fall back to `jira-tech-analysis.md`.
1a. **Spec Completeness Gate**: The spec must have been written by `/technical-analysis`. If it still holds scaffold placeholders (for example `<One-sentence outcome>`, `<Scenario>`, `<Assertion>`, `<path>`, or an empty Target mutant cell), STOP and send the user to `/technical-analysis <TICKET-ID>`.
1b. **Jira Drift Gate**: If `manifest.json` `jiraSync.stale` is true (or `node dashboard/jira-sync.mjs check <TICKET-ID>` finds changes), STOP and show the alert. Ask the user to run `/sync-ticket <TICKET-ID>` first so code is never built against stale requirements. Run `node scripts/check-contracts.mjs check <TICKET-ID>` too: a sibling change on a contract this story consumes stops the run the same way, because the spec may still describe the provider's old helper or copy. Continue only if the user explicitly says to proceed anyway. `prototypeSync.stale` is a heads-up, not a stop: the prototype is indicative, so say in one line that the epic links a newer prototype than the spec read, and that `/sync-ticket` grills the developer on the changed screens, then carry on.
1c. **DevOps Gate**: Read `manifest.json` `devops` and run `node scripts/devops-ownership.mjs check <repo> <path>...` on the spec's file list (`.wiki/invariants/devops-ownership.md`). When `devops.owned` is `true` (or the check finds an owned path) and `approvedBy` is empty, STOP: show the owned paths, point to `devops-handoff.md` or draft the ask from `_templates/devops-handoff.template.md`, and tell the developer to ask DevOps first. Never set `approvedBy` yourself; a developer records it from what DevOps said. When `devops.owned` is `"shared"`, warn which paths DevOps must be told about, and continue. The write guard denies an owned path that the manifest does not list with an approver, in every run mode.
2. **Blocker Gate**: Run `node scripts/audit-pending-grill.mjs <TICKET-ID>`. If it fails, `grill-log.md` still holds a pending grill item: set `workflowStage` to `BLOCKED_ON_PO`, name the items, send the user to `/grill-ticket <TICKET-ID>`, and stop. Then, if any requirement in the ticket is still `RED`, stop and ask the user whether to:
   - Implement using the documented **Working Fallback**, or
   - Implement only the `GREEN` requirements first.
3. **Branch Check**: Verify current branch (`git status` / `git branch`). Run `git fetch --all --prune` first and confirm the base branch matches `origin/dev` (or `origin/development`) before creating the feature branch. Standard convention is branching from `dev`/`development` (`feature/BS-<NUMBER>-<short-slug>`). Never run `git commit` or `git push`.
4. **Prerequisite Gate**: Read `manifest.json` `dependsOn`. For each prerequisite, read its manifest stage and `shippedTo`, and check that the files or symbols it introduces exist on the current branch. A prerequisite at `IN_REVIEW` or `DONE` without `shippedTo` is built on its feature branch only; name that branch. If one is missing, STOP and ask whether to (a) branch from the prerequisite's feature branch, or (b) build only the self-contained parts. Never recreate a prerequisite's file or helper inside this ticket, because two branches would then collide on merge.
5. **Review Fix Pass Gate**: If `manifest.json` `seniorReview.verdict` is `BLOCKED`, this run is a fix pass, not a fresh build:
   - Read `.scratch/work/<TICKET-ID>/review-findings.md`. If it is missing, STOP and send the user to `/senior-review <TICKET-ID>`.
   - Stay on the existing `feature/<TICKET-ID>-*` branch with its local diff. Do not cut a new branch, and do not reset or discard the diff. In the Branch Check, compare the base with `origin/dev` and report any drift without moving the branch.
   - Work only the listed blockers. For each `code` blocker, run the loop in section 3 with that blocker's **Test that must catch it** as the Red test. For each `decision` blocker, STOP and ask the developer before you touch it.
   - Gates 0 to 4 still apply. Nits stay untouched unless the developer asks.
   - In Step 6, update the existing handover. Append one line per blocker to the **Fix Pass Log** in `review-findings.md`. When every `code` blocker is fixed and every `decision` blocker is answered, set `seniorReview.verdict` to `FIXES_APPLIED` and `seniorReview.fixesAppliedAt` to today, keep `workflowStage` at `IN_REVIEW`, and end with `Next: /senior-review <TICKET-ID>`. Otherwise leave the verdict at `BLOCKED` and name what is still open.
6. **Rework Gate**: If `workflowStage` is `DONE` or `seniorReview.verdict` is `PASSED`, and this run changes product code, the earlier review no longer covers the diff. Stay on the existing `feature/<TICKET-ID>-*` branch. In Step 6, remove `seniorReview`, set `workflowStage` as section 5 allows (`IN_REVIEW` when every smoke check passed or was skipped for a stated reason, otherwise `READY_TO_IMPLEMENT`), update `lastUpdated`, and end with `Next: /senior-review <TICKET-ID>`. A run that changes only workspace artifacts leaves both fields alone.

---

## 3. The Red-Green Verifier Loop

Track this checklist with the todo tool; do not print it in the reply:
```markdown
- [ ] Step 1 (Read Before Write): Inspect target files, exports, types, shared callers, and existing `.spec.ts` files
- [ ] Step 2 (Baseline Lock): Run existing unit tests for untouched shared callers and confirm GREEN baseline
- [ ] Step 3 (Red Phase): Write the new Acceptance Criteria tests. One behavior per `it`, or prove the event line runs during Red. Run ReadLints on each new or edited spec before Jest. Confirm they FAIL on the missing product behavior. Do not edit production code in this step
- [ ] Step 4 (Green Phase): Implement minimal surgical code (Ponytail Rungs 1-6) until tests PASS. A test-only compile or harness error gets one repair. A behavioral assertion that fails twice stops the loop (see Key Loop Rules)
- [ ] Step 4b (Diff-scoped mutation probe): For each changed logic or template binding, confirm the new test fails when that change is reverted or flipped, then passes when restored. If a survivor is not required by `agent-tech-spec.md`, STOP and ask the developer
- [ ] Step 5 (Lint & Type Check + Postman Sync): Run the repository commands from section 4, and write a Postman request file only if an endpoint or payload changed
- [ ] Step 5b (Local browser smoke): Run section 5 against the local site. Record PASS, FAIL, or SKIPPED with the URL, the locale, and what was on screen. A run with no browser records SKIPPED and does not claim the page was tested
- [ ] Step 6 (Handover Artifact): Read `.scratch/work/_templates/pr-and-qa-handover.template.md`, generate `.scratch/work/<TICKET-ID>/pr-and-qa-handover.md` from it, include the Step 5b record, fill the **Where this build differs from the acceptance criteria** block of the QA comment (and the PR pointer line) from `manifest.json` `acDeviations`, one bullet per row, or the `None.` line when the array is empty, fill **Merge Danger** (one-way when a revert alone would not undo the change, such as a CMS, config, env, data, or external-system change; blast radius from `agent-tech-spec.md` section 6), confirm no `[DEBUG-<TICKET-ID>]` log line is left in the diff, run the Humanizer pass on the two prose lists below, and update `manifest.json` (`artifacts.prAndQaHandover`, `lastUpdated`, and `workflowStage: "IN_REVIEW"` only when section 5 allows it and, with `pr-and-qa-handover.md` already written to disk, `node scripts/audit-ac-deviations.mjs <TICKET-ID> --stage=IN_REVIEW` reports no error: a missing handover or a missing `acDeviations` key is an error there). An audit error keeps `workflowStage` where it is, and the reply names each unconfirmed deviation with the next action: post `decisions-fyi.md` on Jira and record the reply in `productConfirmation` (the developer points to the Jira comment, and you copy its id; never infer or invent a `ref`), or the developer sets `riskAcceptedBy`. Never set `riskAcceptedBy` yourself
- [ ] Step 6a (Manual test checklist): Read `.scratch/work/_templates/manual-test-checklist.template.json` and write `.scratch/work/<TICKET-ID>/manual-test-checklist.json`. Items come first, one per acceptance-criteria line with `source: ac` and the verbatim `acQuote`, then one per `QA smoke (human)` line in `agent-tech-spec.md` (`source: spec`), plus one per market or edge the diff adds (`source: edge`). Copy each Step 5b result into the matching item's `smoke` (status, URL, locale key, what was on screen); an item no browser check touched gets `NOT_RUN`. `smoke` is the agent's claim and never counts as a pass for the release: leave every `verified.checked` false. On a re-run or a Review Fix Pass, keep each existing `verified` value whose `id` still exists and set `smoke` back to `NOT_RUN` for any item whose code changed. Write the handover's `How to Test` steps from the same items. Set `manifest.json` `artifacts.manualTestChecklist`, and end the chat reply with `Checklist: <n> items, <m> smoke PASS, 0 verified (tick them in the dashboard)`
- [ ] Step 6b (Contracts): If the built code differs from a `### Cross-story contracts` row in `agent-tech-spec.md` (a dropped guard, a moved export, a renamed key), correct that row to match the code. Then run `node scripts/check-contracts.mjs check <TICKET-ID>` and list each consumer it flags as `Next: /sync-ticket BS-XXXX` in the handover's notes and the chat reply
```

### Key Loop Rules:
- **ReadLints before Jest**: After creating or editing a `.spec.ts`, `.spec.js`, or `.test.ts` file, run ReadLints on that file before `yarn test` or `npm test`. A type error such as `TS2339` is a harness defect. Do not spend a Jest run on it.
- **One behavior per test, and the event line must run in Red**: Put one customer-visible behavior in each new `it`. When a case must check a label and then an event, the Red run has to reach `setValue` or `trigger`. An early text assertion that fails first hides a broken event line until Green, which is how `BS-1461` burned both attempts. Do not edit production files while writing or repairing tests.
- **Harness repair, once**: A test-only compile or harness error (a missing `HTMLSelectElement` cast, a shadowed Jest `it`, or `setValue` firing `change` on a `<select>` that listens for `input`) gets one repair when the product assertions that did run already match the spec. That repair does not set `frontierEscalationRecommended`.
- **2x Behavioral Circuit Breaker**: When the same behavioral assertion, or a new one, fails twice after a product-code fix, make no third attempt and do not continue to Step 4b, Step 5, Step 5b, or Step 6. Show `⚠️ FRONTIER MODEL ESCALATION RECOMMENDED (use the largest available model)`, set `frontierEscalationRecommended: true` and `frontierEscalationReason` in `manifest.json`, summarise both failure outputs, and hand control back to the user.
- **Step 4b, one mutant per changed line**: After Green, take each changed logic line or template binding. Revert or flip that one token (remove `:value`, flip `===` to `!==`, flip `<` to `<=`), run the new test, and confirm it fails. Restore the token and confirm it passes. A line with no covering assertion is a survivor. If `agent-tech-spec.md` does not say that boundary or value is required, stop and ask. Do not write the mutant's behavior into the test. Do not mutate language files, generated files, or lines outside the diff. Do not install Stryker or another mutation package for this check.
- **Step Checkpoints**: Report test runner output at Step 2 (Baseline), Step 3 (Red), Step 4 (Green), and Step 4b (each mutant killed or surviving). At Step 5b, report the URL, the locale key, and what was on screen, or the skip reason.
- **Fail Loud**: If Jest/Vitest or linters cannot execute in the local shell environment, state the exact error loudly and never claim tests passed without running them.
- **Surgical Isolation**: Never alter shared helper behavior (e.g., `getFilteredStores` or `checkTestRidesAvailableAtStore`) unless the ticket explicitly requires changing `/find-a-store` or the store details page and their locking tests are intentionally updated.
- **No Git Mutations**: Leave all changes unstaged or staged locally for the developer to inspect. Never run `git commit`, `git push`, or `gh pr create`.
- **Humanizer pass (embedded, scoped)**: Read `.cursor/skills/humanizer/SKILL.md` and `.cursor/skills/humanizer/brompton-overrides.md` before Step 6; the `/implement-ticket` row of the overrides scope table sets what to rewrite. Rewrite the pull request fence bullets as soon as you draft them, then the QA fence bullets, not in one pass at the end. Keep both fences and their order. The artifact stays clean. Add one chat line: `Humanizer: pr-and-qa-handover.md sections <list>, <n> tells removed (§ids)`. The overrides win on conflict.

## 4. Repository Command Matrix (run from the repository named, never from this workspace root)

| Repository | Tests | Build, lint, type check | Traps |
| :--- | :--- | :--- | :--- |
| `brompton-vsf` UI (`pages/`, `components/`, `composables/`) | Root Jest, files `.spec.ts` | Root `yarn lint` | `useLogger` maps `NODE_ENV=test` to `none`, which silences `Logger.error`. Mock `~/composables/useLogger` in any test that asserts a log. Reset module-level `reactive` and `ssrRef` state (`useUiState`, `useStoreFinder`) between tests. |
| `brompton-vsf` middleware (`integrations/src/`) | Jest from `integrations/` | `yarn --cwd integrations build` so `integrations/dist/` matches the source Nuxt loads. The package has only `lint:fix`, which edits files, so review the diff after running it. | `typescript-is` needs the `ttypescript` build. A root Jest run does not cover this package. |
| `brompton-cornerstone` | Jest, files `.spec.js` under `assets/js/test-unit/` | `npm run stylelint` when SCSS changed, `npm run build` (webpack). No TypeScript. | No unit test covers `checkout.js` or `subscriptionValidate.js`, so a green Step 2 locks nothing there. Write a characterization test for the method you touch, or prove with a diff that untouched methods (`addJobRadPayment`, `addCycleSchemePayment`, `limitShippingCountries`) did not change. |
| `brompton-integrations` | Per-function folder, for example `testride/functions/test-ride`. Files are `.test.ts`, so a `.spec.ts` is never discovered. | `npm run lint`, and `buildCommonLayer` / `buildModulesLayer` when a shared layer changed. `terraform fmt -check` and `terraform validate` for `.tf`, `sam validate` for `template.yaml`. | There is no root `package.json`. Set the working directory to the function folder. |

**Postman**: none of the three repositories holds a Postman collection. When an endpoint or payload changes, write `.scratch/work/<TICKET-ID>/postman-collection.json` and list it in `manifest.json` `artifacts.postmanCollection`.

**`brompton-vsf` Jest traps** (verified on `BS-1461`, `@vue/test-utils` 1.3 and `ts-jest` 27):

- `wrapper.find('select').setValue(x)` dispatches `change`. A `<select>` that listens for `@input` stays silent. Set `(select.element as HTMLSelectElement).value = x`, then `await select.trigger('input')`.
- `Wrapper.element` is typed as `Element`. Reading or writing `.value` needs `as HTMLInputElement` or `as HTMLSelectElement`. `StoreFinderDateTimePicker.spec.ts` already casts the input.
- `import it from '~/lang/it.js'` shadows Jest's `it`. Alias it: `import itMessages from '~/lang/it.js'`.

## 5. Local browser smoke (Step 5b)

Run this after Step 5 passes and before the handover file is finalized. Use the `QA smoke` list in `agent-tech-spec.md`. The same step applies to a later storefront ticket whose proof is visible on the local site.

**Skip, say so in the chat, and write `SKIPPED` with the reason.** Do not claim the page was tested.
- This run has no browser tools. A dashboard `Run here` job starts `agent -p` with no browser attached. A browser call that fails because none is attached is the same skip. Do not substitute Playwright or a shell browser and then record a pass.
- The proof is not on the local storefront. A Lambda or Terraform change has nothing to open. Payment, financing (Adyen, CycleScheme, JobRad), and a dealer email that actually sends stay human checks.
- The local site is not running and cannot be started from the product repository.

**When the proof is on screen** (`brompton-vsf` at `http://localhost:3000`):
1. Use the browser tools on this chat. Open the local URL from the smoke list and perform the visible checks.
2. One language per running dev server. `storefronts.config.ts` pins `localhost:3000` to the United States shop and reads `LOCALHOST_ISO_CODE` as a `StorefrontLocale` key: `BE`, `DE`, `ES`, `FR`, `GB`, `IT`, `JP`, `NL`, `SG`, `US`. Those keys load `en-BE`, `de-DE`, `es-ES`, `fr-FR`, `en-GB`, `it-IT`, `ja-JP`, `nl-NL`, `en-SG`, and `en-US`. A value such as `de-DE` is not a key, so the page stays on US English. Set the key in the shell that starts the server, then restart. In `brompton-vsf`, `yarn dev` starts Nuxt and the middleware. Find a Store is registered only when `NUXT_ENV_STORE_FINDER_ENABLED` is `true`. Do not edit the Windows hosts file. Do not start a second server for a second language. Stop the first, change the key, and start again.
3. The shop name on that host stays United States. A foreign city in the results, or the American default city, is expected.
4. Assert the copy or control this story changes. The map article, the store-type list, and another parked story may stay in English.
5. Do not submit a form that emails a dealer, takes a payment, or places an order. On a booking story, choose the option, read the outgoing field (the option value or the form state), and stop before send.
6. Tag each check with the QA smoke item it covers, so Step 6a can copy it into `manual-test-checklist.json`. Write each check as `PASS`, `FAIL`, or `SKIPPED` with the URL, the `LOCALHOST_ISO_CODE` key, the locale that key loads, and what was on screen.

If any check is `FAIL`, write it into the handover and leave `workflowStage` at `READY_TO_IMPLEMENT`. Set `IN_REVIEW` only when every check passed, or every check was skipped for a reason in this section. In a Review Fix Pass (section 2, gate 5) the stage is already `IN_REVIEW` and stays there: a `FAIL` keeps `seniorReview.verdict` at `BLOCKED` and goes into the Fix Pass Log instead.

**Fail loud**: When the server is up on the wrong language, stop and name the `LOCALHOST_ISO_CODE` value. Do not record a pass for a locale the server did not load.
