# QA-1 plan: a blind QA agent for tickets merged to dev

Read [`brief.md`](brief.md) first for the evaluation and the evidence. This file is the build plan. Nothing here has been built. Every Layer 3 edit below goes through `/evolve-workflow` (Mode B), on a `workflow/qa-agent` branch, with `npm test` green before the PR.

Verified at `brompton-workspace` `main` @ `95cf2e3c` and `brompton-vsf` `origin/dev` @ `7c9c5783` on 2026-12-03.

## The design in one page

`/qa-ticket <TICKET-ID>` runs three steps with two contexts.

1. **The lead builds the QA brief.** The lead is the chat that runs the skill, and it knows the workflow. It reads the Jira story fresh through the read-only Atlassian connection and writes `qa-brief.md`. The brief holds only what a human tester would be given.
2. **The tester tests blind.** The lead launches the `qa-tester` subagent with a fresh context and one input, the path to the brief. The tester writes its test design first, then opens the dev site in a browser, runs its cases, and writes its report.
3. **The lead reconciles.** The lead reads the report beside the notes the tester never saw, labels each finding, and tells the developer.

### What the tester is given, and what it is not

| Given (in `qa-brief.md`) | Withheld |
| :--- | :--- |
| The story's summary, description, acceptance criteria and story notes, copied verbatim from Jira | `brief.md`, `grill-log.md`, `po-questions.md`, `decisions-fyi.md` |
| The epic's Feature Descriptions, verbatim | `agent-tech-spec.md`, `jira-tech-analysis.md`, `implementation-plan.json` |
| Jira comments from Product and QA, newest first, verbatim | `manual-test-checklist.json`, `pr-and-qa-handover.md`, `review-findings.md` |
| The prototype link, labelled "indicative" | The Jira Technical Analysis field and the developer's handover comment (decision D2) |
| The dev hosts to test and the markets they serve | `manifest.json`, including `acDeviations` (decision D1) |
| The safety list: which submits are allowed, and the test data to use | `.wiki/`, the product source, the diff, and the PR description |
| Where to write its files | Every other ticket folder |

The tester's files live in their own tree, `.scratch/work/_qa/<TICKET-ID>/`, away from the ticket folder. A scout run may write there (`scripts/hooks/write-scope.mjs`, `.scratch/work/` rule), and a later read rule can then be one line: the tester reads only its own `_qa` folder.

### How the tester works (the body of `qa-tester.md`)

1. Read the brief. Restate each acceptance criterion as something that can be observed on a page. Write down every ambiguity as a question. Do not resolve one by guessing.
2. Write `test-design.md` before opening the site. For each criterion: the expected case, the opposite case, the boundaries, and the states a customer can arrive in (first visit, back button, refresh, deep link, empty result, slow or failed response, a permission prompt allowed and refused). Then the cases no criterion names: the pages a customer passes through before and after the feature, a phone, a tablet and a desktop width, each market in the brief, keyboard-only use, and browser console errors and failed requests.
3. Run the cases on the dev hosts. Record each as `PASS`, `FAIL`, `BLOCKED` or `NOT_RUN`, with the URL, the market, the width, what was on screen, and a screenshot for every `FAIL`.
4. Write `qa-report.md`. Each finding has repro steps, the expected result with the criterion quoted (or "no criterion covers this: observation"), the actual result, Severity, and Priority, scored separately. End with the list of what was not tested and why.

Negative constraints for the tester: never read a file outside its `_qa` folder, never open a host the brief does not list, never submit a form the safety list does not name, never enter real personal details, never propose a code fix, never mark a case passed without having seen the page.

### How the lead reconciles

The tester's report stays byte for byte as written. The lead writes `qa-reconciliation.md` beside it and puts every finding in one class.

| Class | Evidence the lead uses | What the developer does |
| :--- | :--- | :--- |
| Acceptance-criteria failure | The criterion and the tester's evidence | Fix, or draft a bug for Jira |
| Known deviation | A `manifest.json` `acDeviations` row (`V<n>`), with its Product confirmation state | Nothing if confirmed. Chase Product if not |
| Owned by an unshipped sibling | `dependsOn`, contract rows, and the sibling's `shippedTo` | Nothing. Re-run QA when the sibling ships |
| Environment or data | Dev-only config, CMS content, a feature flag | Fix the environment, then re-run |
| Outside the ticket | Present on dev with no link to this ticket | Draft a separate bug if it matters |

The lead adds two lists the tester cannot produce: deviations the tester did not notice, and a coverage comparison between the tester's cases and `manual-test-checklist.json` (what each side tested that the other did not). The lead then sets `manifest.json` `qaReview` to `{ "verdict": "PASSED" | "FAILED" | "BLOCKED", "testedOn": "<date>", "environment": "<hosts>", "devSha": "<sha>", "findings": <n>, "notTested": <n> }`, `artifacts.qaReport`, and `lastUpdated`. It leaves `workflowStage`, `seniorReview`, and every `verified` value alone.

## Open decisions for the developer

Each has a recommended answer. Phase 1 can be built on the recommendations. Settle them with `/sparring QA-1` or by editing this table.

| # | Decision | Recommended answer | Why |
| :--- | :--- | :--- | :--- |
| **D1** | Does the tester see the agreed `acDeviations`? | No. The lead labels them afterwards. | Human QA tests the literal criteria. Hiding them also shows which deviations a customer-level tester notices. |
| **D2** | Does the tester see the Jira Technical Analysis field and the developer's `@QA` handover comment? | No for the first pass. | Both are written from the spec. "How to Test" steps would turn the run into the developer's checklist again. |
| **D3** | Where does it test? | The deployed dev hosts. A local server on `origin/dev` only when dev is unreachable. | Dev has the real CMS content, CDN and config, and it is what human QA uses. Depends on Phase 0. |
| **D4** | What starts a run? | The developer runs `/qa-ticket` from an IDE chat. A bell row prompts it after a merge (Phase 3). | A bot run has no browser today, and a merge is not yet a finished deploy. |
| **D5** | Does a `FAILED` verdict block anything? | No. Report only, no new `workflowStage`. | `DONE` is read by dependent tickets. Learn the noise level first. |
| **D6** | How is blindness enforced? | Phase 1 by instruction and a brief audit, Phase 2 by checking the recorded tool calls, Phase 4 by a hook. | The guard cannot deny reads today (`guard-scope.mjs:63`), and a hook change needs its own tests. |
| **D7** | May the tester submit forms on dev? | Only the submits the developer lists in the brief's safety list for that ticket. Default: stop before submit. | A test-ride request on dev may still email a dealer or write to Salesforce. That was not checked for this plan. |

## Phase 0: two checks before anything is built

Neither check writes a file outside this folder.

1. **Reach.** From an IDE chat with browser tools, open `https://uk-dev.brompton.com/` and one other dev host. Record whether the page loads, whether a login or an access wall appears, and whether the find-a-store route exists there. Ask the tech lead or DevOps which of the 11 storefronts have a dev host; `playwright.config.ts:71-134` names only US, SG, UK, FR and DE.
2. **Deployed version.** Find how a run can tell that dev serves the merge commit. Candidates, all read-only: the deploy workflow's latest run for `dev` through `gh run list`, or a version marker on the site. Without this, the tester may test the build from before the merge.

Record both results in `brief.md` section 3 (R5) and turn the row GREEN or keep the fallback.

## Phase 1: the manual, IDE-only run (the smallest useful version)

Runs from an IDE chat only, like `/ship-workspace`. A run with no browser tools stops and says so. It does not substitute another browser and record a pass.

**Create**

| File | Contents | Follows |
| :--- | :--- | :--- |
| `.cursor/skills/qa-ticket/SKILL.md` | Banner (`Tier Standard`, Scout), preconditions, the three steps, the checklist, and the reply shape | `.cursor/skills/senior-review/SKILL.md` |
| `.cursor/agents/qa-tester.md` | The blind tester: inputs, method, report format, negative constraints | `.cursor/agents/spec-reviewer.md` |
| `.scratch/work/_templates/qa-brief.template.md` | The "Given" column above, as fixed headings | `po-questions.template.md` |
| `.scratch/work/_templates/qa-report.template.md` | Verdict, environment, case table, findings, not tested | `review-findings.template.md` |
| `scripts/audit-qa-brief.mjs` and `.test.mjs` | Fails a brief that contains a workflow file name, a `.scratch/` or `.wiki/` path, a source path, a code identifier from the spec, or a heading the template does not have | `scripts/audit-po-questions.mjs` |

**Modify**

| File | Change |
| :--- | :--- |
| `.scratch/work/_templates/manifest.schema.json` | Add `qaReview` and `artifacts.qaReport` |
| `AGENTS.md` | Section 1.1 (scout skill list, one sentence on the blind tester and the `_qa` folder) and section 6 (Tier Standard) |
| `.cursor/rules/00-core-colleague-and-safety.mdc` | Only if the banner or mode list needs the new skill; check the 75-line cap first |
| `README.md`, `USAGE_GUIDE.md` | Skill and subagent lists, the step-by-step guide, the tier table |
| `scripts/verify-workspace.mjs` | Register the new audit test |
| `.claude/skills/`, `.claude/agents/` | Mirrored by `.\scripts\setup-workspace.ps1`, never by hand |
| `.wiki/LOG.md` | The `evolve` entry |

**Preconditions the skill checks before it starts**

- The ticket's PR is merged to `dev` (read-only `gh pr view`, or `shippedTo` in the manifest).
- The dev deploy for that commit has finished (Phase 0, check 2). If the skill cannot tell, it says so and asks the developer to confirm.
- `jiraSync.stale` is false, so the brief is not built from a story that changed since the build. If it is true, the skill sends the developer to `/sync-ticket`.

**Done when**

- A run on one merged story (BS-1400, merged as `brompton-vsf` #1834, is a candidate) produces a brief that passes the audit, a test design dated before the first page load, a report, and a reconciliation.
- The developer reads the report and judges it: did it find anything the senior review and the checklist did not, and how many findings were noise.
- `npm test` passes.

## Phase 2: proof of blindness

The telemetry hook already records each tool call with a short path summary (`scripts/hooks/agent-telemetry.mjs`, described in `AGENTS.md` section 5). Check first whether those events identify the subagent that made the call; `scripts/hooks/hooks.json` wires `subagentStart` and `subagentStop`, which suggests they can.

If they do: add `scripts/audit-qa-blindness.mjs`, which reads the tester's recorded calls and fails when one names a path outside `.scratch/work/_qa/<TICKET-ID>/` or a host outside the brief. The lead runs it in step 3 and stamps the reconciliation `BLIND: VERIFIED` or `CONTAMINATED: <path>`. A contaminated report is kept and labelled. It is not counted as a QA pass.

If they do not: record that in the brief and move enforcement to Phase 4.

One limit applies in every phase that runs inside this workspace. The always-applied rules reach agents that start here, and they carry architecture facts such as the 300-mile store search. Whether a subagent receives them differs by tool and was not checked. Those facts are not workflow notes on a ticket, so Phase 1 accepts this. Phase 4 can remove it by starting the tester in a folder outside the workspace.

## Phase 3: the prompt after a merge

- The dashboard bell gains a row, "Merged to dev, not QA-tested: `<ticket>`", when a PR in the recent list (`dashboard/github-prs.mjs`) maps to a local ticket (`dashboard/pr-local-ticket.mjs`) whose manifest has no `qaReview`. The row has a "Copy /qa-ticket" button, like the existing "Copy /sync-ticket".
- The ticket card shows the `qaReview` verdict and links the report.
- `SKILL_CATALOG` in `dashboard/server.mjs:117` gains a copy-only `qa-ticket` entry (no bot profile, as `security-scan` has none).
- This is a Dashboard Artifact change in the Synchronization Matrix: template parser-contract comments, `dashboard/server.mjs` readers, tests, and `USAGE_GUIDE.md`.
- No timed check is added. The row is computed when the dashboard loads the PR list, which it already does.

## Phase 4: the unattended run (optional, decide after Phase 1)

This is the version that matches "when changes merged to dev, my QA agent will test" with no action from the developer. It costs the most and touches the guards, so it waits for evidence that the reports are worth it.

- A headless browser for bot runs, added to `scripts/mcp.template.json` (Hook or MCP change row).
- A `qa` run mode: `scripts/hooks/guard-scope.mjs` denies the tester's file reads outside its `_qa` folder, and `scripts/hooks/guard-mcp.mjs` denies a browser navigation to a host the brief does not list. Both get tests in the existing guard test files and self-tests in `scripts/verify-workspace.mjs`.
- A starter modelled on `dashboard/auto-sync.mjs`: it runs when the dashboard starts or the developer clicks a button, names its allowed tools, treats Jira text as data, and caps the tickets per run.
- The safety list becomes a hard stop in this mode: with no developer present, the tester submits nothing.

## What this plan leaves out on purpose

- **No Jira writes.** Findings become copy-ready bug drafts in the `_qa` folder.
- **No Playwright specs written into `brompton-vsf`.** The report may list cases worth automating. Adding them is a ticket of its own.
- **No production or UAT testing.** The brief lists dev hosts only.
- **No gate on `DONE` or on `/stow-knowledge`.**
- **No change to `/senior-review` or `/implement-ticket`.** The smoke and the checklist stay the developer's own evidence.

## Next step

Settle D1 to D7 (`/sparring QA-1`), run the two Phase 0 checks, then `/evolve-workflow build Phase 1 of QA-1`.
