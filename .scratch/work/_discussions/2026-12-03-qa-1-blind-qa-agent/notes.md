---
title: "QA-1: blind QA agent that tests a ticket on dev after its PR merges"
status: done
created: 2026-12-03
lastTouched: 2026-12-03
sessions: []
openQuestions: 0
---

## Summary

**The idea in its final form.** A `/qa-ticket <ID>` skill, run by the developer from an IDE chat once a ticket's PR is merged to `dev`. The informed lead writes `qa-brief.md` from a fresh read-only Jira read. The brief holds the story, the epic Feature Descriptions, Product and QA comments, the indicative prototype link, an "Environment and test data" section in the lead's own words, the dev hosts, and a safety list. The lead then runs a preflight. If the preflight passes, a blind `qa-tester` subagent writes its own test design before it opens a page, tests on the deployed dev hosts only, and reports. The lead reconciles each finding against the notes the tester never saw. The report blocks nothing.

**Settled decisions (D1 to D7 in `.scratch/work/QA-1/plan.md`).**

- **D1 (Q1)**: the tester never sees `acDeviations`. The lead labels matching findings "Known deviation" afterwards. That is how human QA tests the literal criteria, and it shows which deviations a customer-level tester notices.
- **D2 (Q2)**: the brief leaves out the Jira Technical Analysis field and the `@QA` handover comment. It gains an "Environment and test data" section written by the lead, with no steps, no expected results and no spec wording. This keeps the developer's checklist out of the tester's head without starving it of test data.
- **D3 (Q3)**: the tester uses deployed dev only, never a local server, with no fallback. A fail-loud preflight runs before the tester launches. It checks that the newest successful dev deploy includes the merge commit and that every listed host loads without a wall. Any failure stops the whole run, with no report and no `qaReview`, so no tokens are wasted on a broken environment. (Changed from the plan's local fallback.)
- **D4 (Q4)**: Phase 1 starts manually from an IDE chat. Phase 3 adds a bell row with "Copy /qa-ticket". The unattended run waits for Phase 4.
- **D5 (Q5)**: the run is report only. It adds no stage and gates neither `/stow-knowledge` nor dependent tickets. A gate is decided after real runs show the noise level.
- **D6 (Q6)**: blindness is enforced in phases. Phase 1 uses an instruction plus `audit-qa-brief.mjs`. Phase 2 checks the first real run's telemetry debug log for `subagent_id`, then builds `audit-qa-blindness.mjs` if it is there. Phase 4 adds a read-denying `qa` run mode. The guard is not touched until the reports have proved their worth.
- **D7 (Q7)**: the tester stops before every submit unless the brief's safety list names the form and the target. It always uses the brief's test identity. A `[TEST]` prefix alone grants nothing.

**Phase 0 results.** Both checks in `plan.md` are now answered:

- **Reach**: all 11 storefront dev hosts answer, and unknown names do not resolve.
- **Deployed version**: `gh run list` gives the deployed commit.

**Carried into the build, not open questions in this discussion.**

- Does the host send `subagent_id` on a subagent's tool calls (Q9)? This is settled by the Phase 2 step on the first real run.
- Are dev's Bloomreach Engagement project and store emails separate from production's? This matters only when the developer puts a submit on a safety list. Ask the tech lead before the first listed submit.
- How long after the deploy workflow finishes does the host serve the new build? The preflight's host load partly covers this. Watch it on the first run.

**Research files used.** None. Every fact came from the workspace, `brompton-vsf` `origin/dev`, `gh`, and this chat's browser.

## Idea

_Confirmed by the developer ("yes"), 2026-12-03._

The workflow gains a QA role beside `/senior-review`: a `/qa-ticket <ID>` skill whose informed lead writes a QA brief from the fresh Jira story, and a `qa-tester` subagent that, knowing only that brief and the deployed dev site, designs its own tests before opening a page, runs them in a browser, and reports. The lead then labels each finding against what the workflow already knows (agreed deviations, unshipped siblings, environment), and the developer gets a report that blocks nothing. This discussion settles D1 to D7 in `.scratch/work/QA-1/plan.md` and the Phase 0 facts they depend on.

## Open questions

_None. Q9 moved into the Phase 2 build step (see Summary)._

## Settled

### Q1 — D1: does the tester see the agreed `acDeviations`? (2026-12-03)

- **Asked**: Should the tester see the manifest's `acDeviations` rows, or test the literal criteria and let the lead label matches afterwards? Recommended: hide them; lead labels afterwards. Cost named: every agreed deviation arrives as a finding the lead must label.
- **Developer's answer**: "yes"
- **Confirmed reading**: `qa-brief.md` never contains `acDeviations` rows or their wording. The tester tests the literal acceptance criteria. In the reconciliation step the lead classes any finding that matches a `V<n>` row as "Known deviation" with its Product confirmation state, and separately lists deviations the tester did not notice.

### Q2 — D2: does the tester see the Jira Technical Analysis field and the `@QA` handover comment? (2026-12-03)

- **Asked**: Leave both out of the brief? The developer asked "Is the cost too much?"; the answer was that the real loss is environment hints, which the brief can carry without the developer's steps.
- **Developer's answer**: "yes" (to the revised recommendation)
- **Confirmed reading**: `qa-brief.md` contains neither the Jira Technical Analysis field nor the developer's `@QA` handover comment. Product and QA comments still go in verbatim. The brief template gains an "Environment and test data" section the lead writes in its own words: dev hosts, markets, test stores or accounts, and data known to be missing on dev. It holds no test steps, no expected results and no spec wording, and `audit-qa-brief.mjs` checks it like the rest of the brief. A finding caused by a dev-only gap is classed "Environment or data" by the lead.

### Q5 — D5: does a `FAILED` verdict block anything? (2026-12-03)

- **Asked**: Report only, or a gate? Trade-off named: a real failure can sit unread; a gate would re-block dependents on possible noise.
- **Developer's answer**: "yes"
- **Confirmed reading**: A QA run of any verdict sets only `manifest.json` `qaReview`, `artifacts.qaReport` and `lastUpdated`. It adds no `workflowStage`, changes no existing stage, and does not block `/stow-knowledge` or any dependent ticket. A gate is a later decision, made after several real runs show the noise level.

### Q3 — D3: where does it test? (2026-12-03)

- **Asked**: Deployed dev hosts, with a local server on `origin/dev` as fallback?
- **Developer's answers**: "QA should only test in deployed dev. never in local." Then, rejecting "mark cases BLOCKED on an unreachable host": "No. It should fail loud before the testing start. This can prevent unnessacary token spend." Then "yes." to the revised reading.
- **Confirmed reading**: The tester tests only on the deployed dev hosts listed in `qa-brief.md`, never on a local server, and the skill offers no local fallback. Before launching the tester, the lead runs a preflight: (1) `gh run list` shows the newest successful dev deploy includes the merge commit; (2) each listed host loads once with no login or access wall. If any check fails, the run stops before the tester starts, names the failed check and host, writes no report, sets no `qaReview`, and tells the developer to re-run once dev is fixed. One failing host out of several stops the whole run. A host lost after preflight passed marks the remaining cases on it `BLOCKED`.

### Q4 — D4: what starts a run? (2026-12-03)

- **Asked**: Manual `/qa-ticket` from an IDE chat in Phase 1, a bell row after a merge in Phase 3, unattended only in Phase 4? Trade-off named: a forgotten merge goes untested until the bell exists.
- **Developer's answer**: "yes"
- **Confirmed reading**: Phase 1: the developer runs `/qa-ticket <ID>` from an IDE chat; a run without browser tools stops and says so. Phase 3: the dashboard bell shows "Merged to dev, not QA-tested: `<ticket>`" for a recently merged PR mapped to a local ticket whose manifest has no `qaReview`, with a "Copy /qa-ticket" button; no timed check is added. Phase 4 (unattended, headless browser, guard changes) is decided after Phase 1 runs.

### Q7 — D7: which form submits may the tester make on dev? (2026-12-03)

- **Asked**: Stop before every submit unless the developer lists the target in the brief's safety list? Trade-off named: post-submit states go untested unless listed; "any `[TEST]` store" rejected because the naming convention is unconfirmed.
- **Developer's answer**: "yes."
- **Confirmed reading**: The tester's default is to stop before every form submit and record the case `NOT_RUN` with the reason "submit not on safety list". It submits only to a target the developer names in that ticket's `qa-brief.md` safety list (form plus specific store or account, e.g. "test-ride form, `[TEST] Brompton Junction Store 1` only"). It always uses the brief's test identity and never real personal details. A `[TEST]` prefix alone grants nothing.

### Q6 — D6: how is blindness enforced, phase by phase? (2026-12-03)

- **Asked**: Phase 1 instruction plus brief audit, Phase 2 telemetry check (if the host sends `subagent_id`), Phase 4 read-denying hook? Trade-off named: Phase 1 reports rest on trust; blocking reads now means touching the fail-closed guard before the reports are proven.
- **Developer's answer**: "yes"
- **Confirmed reading**: Phase 1 enforces blindness by the `qa-tester` instruction (read only its `_qa/<TICKET-ID>/` folder) and `audit-qa-brief.mjs` failing a brief that leaks workflow files, paths, code names or spec wording. Phase 2 starts by reading the telemetry debug log from the first real run for `subagent_id`; if present, `audit-qa-blindness.mjs` is built and the lead stamps each reconciliation `BLIND: VERIFIED` or `CONTAMINATED: <path>`, and a contaminated report is kept but not counted as a pass; if absent, enforcement moves to Phase 4. Phase 4 adds a `qa` run mode in which `guard-scope.mjs` denies the tester's reads outside its `_qa` folder. `guard-scope.mjs` is not changed in Phases 1 to 3.

## Facts found

- Evaluation and evidence already verified today at `brompton-workspace` `main` @ `95cf2e3c` and `brompton-vsf` `origin/dev` @ `7c9c5783`: `.scratch/work/QA-1/brief.md`, `.scratch/work/QA-1/plan.md`.
- Q9 (partial, carried to Phase 2): `scripts/hooks/agent-telemetry.mjs:120-127` @ workspace `95cf2e3c` keys events by `conversation_id`/`session_id` and writes `parent_conversation_id`, `subagent_id` and `child_conversation_id` only to its debug log, and only when the payload carries them. Whether the host sends those keys on a subagent's own tool calls was not checked; the debug log from a real subagent run would settle it.
- Q8 (settled): this IDE chat's browser loaded `https://uk-dev.brompton.com/find-a-store` and `https://us-dev.brompton.com/find-a-store` on 2026-12-03 with no login or access wall. UK dev lists 25 stores near London, including `[TEST] Brompton Junction Store 1` and `[TEST] Brompton Bronze Retailer 1`, so dev carries named test stores. US dev showed "Sorry! There are no Brompton brand or retail stores in this location yet" for the New York default, so dev data differs by market. A HEAD request on 2026-12-03 returned 200 from `uk-dev`, `us-dev`, `sg-dev`, `fr-dev`, `de-dev`, `be-dev`, `nl-dev`, `it-dev`, `es-dev`, `jp-dev` and `global-dev.brompton.com`; invented names (`www-dev`, `int-dev`, `eu-dev`) did not resolve, so there is no wildcard DNS and each of the 11 storefronts has a dev host. Only UK and US pages were opened; the other nine were checked by status code only.
- Q10 (settled): a test-ride submit calls `TestRideService.sendBookTestRideEmail` (`brompton-vsf` `integrations/src/testRide/testRideService.ts:61-101` @ `7c9c5783`). It takes an enquiry number from the enquiry counter (`:41-59`, prefixed with the environment name outside production, e.g. `DEV-000123`) and sends the "Try Brompton Test Ride Dealer Email" through Bloomreach Engagement to `params.storeEmail` (`:72-93`). `sendTestRideEvent` (`:103` on) writes the customer's email, name and phone to a Bloomreach Engagement customer profile and event. No Salesforce write. Not checked: whether dev's Bloomreach Engagement project and store emails are separate from production's, so a dev submit to a real store may email a real dealer.
- Q11 (settled): `gh run list --workflow deploy-vue-storefront-cloud.yml --branch dev` returns `headSha`, `status` and `conclusion` per run. On 2026-12-03 the latest was `7c9c5783` ("Added contact form (#1837)"), `completed`/`success`. A run can compare the PR's merge SHA with the newest successful run's `headSha`. Not checked: the delay between the workflow finishing and the host serving the new build.

## Next question

_None. Discussion done 2026-12-03._
