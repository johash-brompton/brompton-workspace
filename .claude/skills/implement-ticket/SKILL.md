---
name: implement-ticket
description: Executes an approved Brompton Technical Analysis in Ship Mode using Karpathy's Verifier-First Red-Green Loop, Ponytail 7-Rung Minimalism Ladder, Step Checkpoints, Fail Loud discipline, and Postman collection sync. Use ONLY when the user explicitly invokes /implement, /implement-ticket, or authorizes coding for a ticket.
---

# `/implement` — Karpathy Red-Green Verifier Loop Implementation Skill

Executes an approved ticket specification in **Ship Mode** using **Karpathy's Loop Engineering (Verifier-First Execution)** while strictly obeying all Git/Jira safety guardrails.

## 1. Model Fit & Frontier Escalation Banner
Always output this banner first:
- **Single-Repo Implementation**: `🎯 Model Fit: Tier Standard | Operating Mode: Ship (Local Code & Test Loop)`
- **Frontier Escalation Check**: Display `⚠️ FRONTIER MODEL ESCALATION RECOMMENDED (use the largest available model)` immediately if:
  1. The ticket requires changes across 2+ repositories,
  2. A unit test fails **twice in a row** during the Red-Green loop, or
  3. The change touches `brompton-cornerstone` checkout/payment state machines or complex Nuxt 2 `useAsync`/`ssrRef` hydration.

## 2. Pre-Implementation Gate Check (Human-in-the-Loop)

Before touching any file in `brompton-vsf`, `brompton-cornerstone`, or `brompton-integrations`:
0. **Repository Mount Gate**: Resolve every repository in `manifest.json` `targetRepositories` at `./<repo>` or `../<repo>`. If a directory is missing, STOP and say so. Never invent test output for a repository that is not on disk.
1. Read `.scratch/work/<TICKET-ID>/manifest.json`, `brief.md`, and **`agent-tech-spec.md`** (full 9-Point implementation spec). If `agent-tech-spec.md` is missing, fall back to `jira-tech-analysis.md`.
1a. **Spec Completeness Gate**: The spec must have been written by `/technical-analysis`. If it still holds scaffold placeholders (for example `<One-sentence outcome>`, `<Scenario>`, `<Assertion>`, or `<path>`), STOP and send the user to `/technical-analysis <TICKET-ID>`.
1b. **Jira Drift Gate**: If `manifest.json` `jiraSync.stale` is true (or `node dashboard/jira-sync.mjs check --slot-aware <TICKET-ID>` finds changes), STOP and show the alert. Ask the user to run `/sync-ticket <TICKET-ID>` first so code is never built against stale requirements. Continue only if the user explicitly says to proceed anyway.
2. **Blocker Gate**: If any requirement in the ticket is still `RED`, stop and ask the user whether to:
   - Implement using the documented **Working Fallback**, or
   - Implement only the `GREEN` requirements first.
3. **Branch Check**: Verify current branch (`git status` / `git branch`). Standard convention is branching from `dev`/`development` (`feature/BS-<NUMBER>-<short-slug>`). Never run `git commit` or `git push`.
4. **Prerequisite Gate**: Read `manifest.json` `dependsOn`. For each prerequisite, read its manifest stage and check that the files or symbols it introduces exist on the current branch. If one is missing, STOP and ask whether to (a) branch from the prerequisite's feature branch, or (b) build only the self-contained parts. Never recreate a prerequisite's file or helper inside this ticket, because two branches would then collide on merge.

---

## 3. The 6-Step Red-Green Verifier Loop

Copy and track this checklist:
```markdown
- [ ] Step 1 (Read Before Write): Inspect target files, exports, types, shared callers, and existing `.spec.ts` files
- [ ] Step 2 (Baseline Lock): Run existing unit tests for untouched shared callers and confirm GREEN baseline
- [ ] Step 3 (Red Phase): Write/update unit test cases in `.spec.ts` for the new Acceptance Criteria and verify they FAIL
- [ ] Step 4 (Green Phase): Implement minimal surgical code (Ponytail Rungs 1-6) until new and existing tests PASS. Circuit breaker: if a test fails twice in a row, STOP (see Key Loop Rules)
- [ ] Step 5 (Lint & Type Check + Postman Sync): Run the repository commands from section 4, and write a Postman request file only if an endpoint or payload changed
- [ ] Step 6 (Handover Artifact): Read `.scratch/work/_templates/pr-and-qa-handover.template.md`, generate `.scratch/work/<TICKET-ID>/pr-and-qa-handover.md` from it, run the Humanizer pass on the two prose lists below, and update `manifest.json` (`workflowStage: "IN_REVIEW"`, `artifacts.prAndQaHandover: ".scratch/work/<TICKET-ID>/pr-and-qa-handover.md"`, `lastUpdated`)
```

### Key Loop Rules:
- **2x Failure Circuit Breaker**: When the same or any new test fails twice in a row after a fix attempt, make no third attempt and do not continue to Step 5 or 6. Show `⚠️ FRONTIER MODEL ESCALATION RECOMMENDED (use the largest available model)`, set `frontierEscalationRecommended: true` and `frontierEscalationReason` in `manifest.json`, summarise both failure outputs, and hand control back to the user.
- **Step Checkpoints**: Report test runner output at Step 2 (Baseline), Step 3 (Red), and Step 4 (Green).
- **Fail Loud**: If Jest/Vitest or linters cannot execute in the local shell environment, state the exact error loudly and never claim tests passed without running them.
- **Surgical Isolation**: Never alter shared helper behavior (e.g., `getFilteredStores` or `checkTestRidesAvailableAtStore`) unless the ticket explicitly requires changing `/find-a-store` or the store details page and their locking tests are intentionally updated.
- **No Git Mutations**: Leave all changes unstaged or staged locally for the developer to inspect. Never run `git commit`, `git push`, or `gh pr create`.
- **Humanizer pass (embedded, scoped)**: After the handover draft is written, read `.cursor/skills/humanizer/SKILL.md` and `.cursor/skills/humanizer/brompton-overrides.md`. Rewrite only the **What Changed** bullets in the pull request fence and the **What was built** bullets in the QA fence. Leave the branch and commit block, both checklists, the environment bullets, and the test steps unchanged. Keep both fences and their order. The overrides win on conflict.

## 4. Repository Command Matrix (run from the repository named, never from this workspace root)

| Repository | Tests | Build, lint, type check | Traps |
| :--- | :--- | :--- | :--- |
| `brompton-vsf` UI (`pages/`, `components/`, `composables/`) | Root Jest, files `.spec.ts` | Root `yarn lint` | `useLogger` maps `NODE_ENV=test` to `none`, which silences `Logger.error`. Mock `~/composables/useLogger` in any test that asserts a log. Reset module-level `reactive` and `ssrRef` state (`useUiState`, `useStoreFinder`) between tests. |
| `brompton-vsf` middleware (`integrations/src/`) | Jest from `integrations/` | `yarn --cwd integrations build` so `integrations/dist/` matches the source Nuxt loads. The package has only `lint:fix`, which edits files, so review the diff after running it. | `typescript-is` needs the `ttypescript` build. A root Jest run does not cover this package. |
| `brompton-cornerstone` | Jest, files `.spec.js` under `assets/js/test-unit/` | `npm run stylelint` when SCSS changed, `npm run build` (webpack). No TypeScript. | No unit test covers `checkout.js` or `subscriptionValidate.js`, so a green Step 2 locks nothing there. Write a characterization test for the method you touch, or prove with a diff that untouched methods (`addJobRadPayment`, `addCycleSchemePayment`, `limitShippingCountries`) did not change. |
| `brompton-integrations` | Per-function folder, for example `testride/functions/test-ride`. Files are `.test.ts`, so a `.spec.ts` is never discovered. | `npm run lint`, and `buildCommonLayer` / `buildModulesLayer` when a shared layer changed. `terraform fmt -check` and `terraform validate` for `.tf`, `sam validate` for `template.yaml`. | There is no root `package.json`. Set the working directory to the function folder. |

**Postman**: none of the three repositories holds a Postman collection. When an endpoint or payload changes, write `.scratch/work/<TICKET-ID>/postman-collection.json` and list it in `manifest.json` `artifacts.postmanCollection`.
