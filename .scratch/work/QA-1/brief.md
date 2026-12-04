<!--
Dashboard parser contract: do not rename or renumber these headings or reorder these fences:
- `## 1.` (everything above it is the preamble), `## 2.`, `## 3.`, `## 4.`, and an optional `## 5.` for trailing sections
- `### 2.1`, `### 2.2`, `### 2.3` inside section 2
- `N. **Q:` question lines and the `- **Your Answer**:` prefix inside `### 2.3`
- The section 3 matrix: a header row, a separator row, then rows of at least 7 `|` cells with `GREEN` or `RED` in the Status cell
- `### Bucket A`, `### Bucket B`, `### Bucket C`, in this order, inside section 4, each holding `- ` bullets (a lone `- None` bullet counts as zero)
-->
# `QA-1`: Blind QA agent for tickets merged to dev (Colleague Brief)

> **🎯 Model Fit**: `Tier Standard` | **Operating Mode**: `Scout (plan only; Layer 3 edits wait for /evolve-workflow)`
> **Status**: `REFINING` (`6` GREEN / `3` RED Requirements)
> **Jira**: none, local workspace ticket | **Parent Epic**: none
> **Verified Codebase**: `brompton-workspace` `main` @ `95cf2e3c` (HEAD equals `origin/main`), `brompton-vsf` `origin/dev` @ `7c9c5783` (local HEAD `3eb461bc` on `feature/BS-3803-test-ride-store-selection`; product files below were read with `git show origin/dev:<path>`), `2026-12-03`
> **Plan**: [`plan.md`](plan.md) holds the phases, the file list, and the seven open decisions. **Source**: the developer's request in an IDE chat on 2026-12-03.

---

## 1. Plain-English Colleague Walkthrough

### 1.1 What the Ticket Asks For (Customer & Business Goal)

The developer wants a QA role in the workflow, beside the senior reviewer. When a ticket's change is merged to `dev`, a QA agent tests the related feature the way a tester would and reports back to the developer.

The developer set one condition: the QA agent must not know the workflow's own notes. Those notes are the brief, the grill log, the tech spec, the implementation plan, the developer's test checklist, and the wiki. An agent that has read them tends to confirm what the developer already believes. An agent that has read only what a human tester reads (the Jira story and the site) finds what the developer missed.

The request is for an evaluation and a plan. Nothing in this ticket has been built.

### 1.2 How the Website Works Today (Codebase Reality)

This ticket changes the engineering workflow. It changes no Brompton website code.

**The workflow has no tester today, and every existing check knows the spec.** `/senior-review` launches two reviewers, and both are white-box. `spec-reviewer` takes `agent-tech-spec.md` as its oracle (`.cursor/agents/spec-reviewer.md:15-18`), and `blast-radius-auditor` reads the same diff against the standards (`.cursor/skills/senior-review/SKILL.md:21-25`). Both run before the merge, on a local diff.

**The one browser check is written by the agent that built the feature.** `/implement-ticket` Step 5b runs a browser smoke on `http://localhost:3000` from the `QA smoke` list in the spec (`.cursor/skills/implement-ticket/SKILL.md:86-105`). Step 6a turns it into `manual-test-checklist.json`, whose items come from the acceptance criteria as the developer's documents transcribe them, the spec, and the diff (`SKILL.md:53`). The same context that wrote the code decides what "tested" means.

**Nothing in the workflow looks at the site after a merge.** `/stow-knowledge` Step 6a records `shippedTo` once the PR is merged (`.cursor/skills/stow-knowledge/SKILL.md:23`), and that is the last step.

**The pieces a post-merge QA run needs mostly exist.**

- Merge detection: the dashboard already lists the developer's recently merged PRs (`dashboard/github-prs.mjs:9`, `:274-283`) and maps each PR to a local ticket (`dashboard/pr-local-ticket.mjs:13-33`).
- A deployed dev site: a push to `dev` deploys the `dev` instance (`brompton-vsf` `.github/workflows/deploy-vue-storefront-cloud.yml:8-22` @ `7c9c5783`). The repository's own Playwright config (Playwright is the browser test runner `brompton-vsf` uses for its end-to-end suite) names five dev hosts: `us-dev`, `sg-dev`, `uk-dev`, `fr-dev`, and `de-dev.brompton.com` (`playwright.config.ts:71-134` @ `7c9c5783`).
- A fresh-context pattern: `/senior-review` already gives each reviewer "only the ticket ID, the target repository, the feature branch, and the base" (`senior-review/SKILL.md:22`).

**Three things do not exist, and each one is a RED row in section 3.**

1. Nothing can stop an agent from reading a file. The scope guard checks writes only: `if (!WRITE_TOOLS.has(tool)) return { permission: 'allow' }` (`scripts/hooks/guard-scope.mjs:63`). Blindness would rest on an instruction.
2. A dashboard bot run has no browser. `/implement-ticket` records that a `Run here` job "starts `agent -p` with no browser attached" (`implement-ticket/SKILL.md:91`). An unattended QA run cannot open the site today.
3. Nobody has confirmed that the agent's browser can reach the dev hosts, or that the other six storefronts have a dev host at all. The five hosts above come from a config file. No page was loaded for this brief.

The existing end-to-end suite does not fill the gap. The PR workflow runs only tests tagged `@critical` against a local server (`.github/workflows/e2e-pr.yml` @ `7c9c5783`), and the store finder has one spec, tagged `@uk-only` (`e2e/spec/storeFinder/storeFinder.spec.ts:5-11`). A regression suite checks that old behaviour still works. It cannot check a new story against its acceptance criteria.

```mermaid
flowchart TD
    Merge["PR merged to dev and dev deploy finished"] --> Lead["/qa-ticket lead (knows the workflow)"]
    Jira["Jira story, read fresh and read-only"] --> Lead
    Lead -->|"writes qa-brief.md: Jira text, hosts, safety list"| Brief["QA brief"]
    Brief --> Tester["qa-tester (blind: reads the brief and the site, nothing else)"]
    Tester -->|"1. writes test-design.md before opening the site"| Design["Own test cases"]
    Design -->|"2. runs them in a browser on the dev hosts"| Report["qa-report.md and screenshots"]
    Report --> Recon["Lead reconciles: AC failure, known deviation, unshipped sibling, environment"]
    Notes["acDeviations, dependsOn, manual-test-checklist"] --> Recon
    Recon --> Dev["Developer: verdict, findings, coverage gap"]
```

---

## 2. How to Defend This in Refinement

### 2.1 Your 30-Second Pitch to the Team

- **Point 1 (What already exists)**: Two white-box reviewers before the merge, a localhost smoke written by the implementing agent, merged-PR detection in the dashboard, and a deployed dev site.
- **Point 2 (What we are changing surgically)**: One new skill (`/qa-ticket`), one new blind subagent (`qa-tester`), two templates, one audit script, and one manifest field. The tester is given the Jira story and the dev site. It designs its own tests before it opens a page. A second, informed step then labels its findings against what the workflow already knows.
- **Point 3 (What is blocked or needs confirmation)**: Seven developer decisions (D1 to D7 in `plan.md`), a check that the agent's browser reaches the dev hosts, and the unattended run, which needs a browser the bot runs do not have.

### 2.2 Why This Design Is the Simplest Surgical Path (Ponytail Ladder)

- **What we reuse**: the fresh-context subagent pattern from `/senior-review` (rung 3), the browser tools an IDE chat already has (rung 4), the dashboard's merged-PR list and PR-to-ticket mapping (rung 3), the Severity and Priority split from `/triage-bug` (rung 1), and a manifest flag shaped like `seniorReview` in place of a new `workflowStage` (rung 6).
- **Alternative we rejected & why**: Extending `spec-reviewer` would keep the spec as the oracle, which is the bias the developer wants removed. Having QA re-run `manual-test-checklist.json` would repeat the developer's own checks. Relying on the Playwright suite would test old behaviour only. Having the QA agent write Playwright specs into `brompton-vsf` would be a product-repo write outside `/implement-ticket`.
- **System invariants protected**: Jira stays read-only. Product repositories stay untouched. Only the developer ticks `verified` in `manual-test-checklist.json`. `DONE` keeps its meaning, so dependent tickets are not re-blocked. The tester never opens a production or UAT host and never submits a form that sends an email, creates a Salesforce record, or places an order unless the developer listed it as safe.

### 2.3 Likely Questions in Refinement & Your Ready Answers

1. **Q: *"We already have a senior review and a browser smoke. Why a third check?"***
   - **Your Answer**: *"Both existing checks start from the spec, before the merge, on my machine. This one starts from the Jira story, after the merge, on the dev site. It is the only check that can find a requirement the spec dropped or a page that breaks only once it is deployed."*
2. **Q: *"If the QA agent does not know the agreed deviations, will it not report them as bugs?"***
   - **Your Answer**: *"Yes, and that is useful. Human QA tests the literal acceptance criteria too. A second step, which does know the `acDeviations` rows, labels each such finding as a known deviation and says whether Product has confirmed it. A deviation the blind tester never noticed is worth knowing about as well."*
3. **Q: *"How do you know the agent really did not read the notes?"***
   - **Your Answer**: *"In Phase 1 it is an instruction plus a brief that an audit script checks for leaks. Phase 2 checks the run's recorded tool calls afterwards and stamps the report as contaminated if a forbidden path appears. A hook that blocks the read outright comes with the unattended run in Phase 4."*
4. **Q: *"Does a failed QA run block anything?"***
   - **Your Answer**: *"No. It reports. The findings come to me, and I decide which become bug drafts. A gate can be added once we have seen how noisy the reports are."*

---

## 3. Requirements Feasibility & Blast-Radius Matrix

> **Epistemic Separation Rule**:
> - **Requested Behavior (Literal AC)**: what the developer asked for on 2026-12-03, split into testable lines. R4, R8 and R9 are implied by the request and the workspace contract, and are marked so.
> - **Current Codebase Reality**: verified at the SHAs in the header.
> - **Working Fallback / Colleague Recommendation**: provisional until the developer settles D1 to D7.

| # | Requested Behavior (Literal AC) | Current Codebase Reality | Technical Feasibility | Blast Radius & Shared Callers | Working Fallback / Recommendation | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **R1** | "I would like a QA role in the workflow", beside the senior reviewer. | No QA skill or subagent exists. `.cursor/agents/` holds seven subagents, none of them a tester. | Feasible | New skill and subagent, registered through the Layer 3 Synchronization Matrix (`evolve-workflow/SKILL.md:51-59`). | `/qa-ticket <ID>` plus a `qa-tester` subagent. | `GREEN` |
| **R2** | The QA agent "will think like a QA and test the related feature". | The only browser check is the implementing agent's localhost smoke from the spec's list (`implement-ticket/SKILL.md:86-105`). | Feasible | The subagent file only. | The tester writes its own test design from the Jira story before it opens the site: positive, negative, boundary, state, viewport, market, keyboard, console, and neighbouring pages. | `GREEN` |
| **R3** | The QA is "agnostic about workflow notes". | Every reviewer today is handed the spec (`spec-reviewer.md:15-18`). The Jira text itself is not stored locally; manifests hold hashes of it. | Feasible | A new QA brief written by the lead from a fresh read-only Jira read. | The tester's only input is `qa-brief.md`. An audit script fails the brief if it names a workflow file, a code path, or spec wording. | `GREEN` |
| **R4** | (Implied) The blindness is real, so the testing is "genuine and thorough". | The scope guard allows every read (`guard-scope.mjs:63`). Always-applied rules are injected into agents in this workspace and carry architecture facts. | Partly feasible | `scripts/hooks/guard-scope.mjs` and its tests if a read rule is added (Hook change row). | Phase 1: instruction and brief audit. Phase 2: after-the-fact check of the run's recorded tool calls. Phase 4: a `qa` run mode that denies the reads. | `RED` |
| **R5** | The run happens "when changes merged to dev", so it tests what is on dev. | `dev` deploys on push (`deploy-vue-storefront-cloud.yml:8-22`). Five dev hosts are named in `playwright.config.ts:71-134`. No page was loaded to confirm the agent's browser can reach them, and the other six storefronts' dev hosts are unknown. | Unverified | None in code. Phase 0 check. | Test the deployed dev hosts. If they are unreachable, fall back to a local server on `origin/dev`, which the developer starts. | `RED` |
| **R6** | The QA agent will "report back to me". | `review-findings.md` and the `seniorReview` manifest flag are the existing report pattern. | Feasible | New `qa-report.md`, a `qaReview` manifest field, and `manifest.schema.json`. The dashboard needs a reader only if the report is to show there. | Verdict, findings with Severity and Priority scored separately, evidence, and what was not tested and why. | `GREEN` |
| **R7** | The run starts by itself on a merge ("when changes merged to dev, my QA agent will..."). | Merged PRs are listed (`github-prs.mjs:274-283`), but a bot run has no browser (`implement-ticket/SKILL.md:91`), and the workflow has no timed check. | Not feasible today | Dashboard bell, `scripts/mcp.template.json`, and the guards, in Phases 3 and 4. | Phase 1: the developer runs `/qa-ticket` from an IDE chat. Phase 3: a bell row with a copy button. Phase 4: unattended, once a headless browser is wired. | `RED` |
| **R8** | (Implied) Testing on a shared environment harms nothing. | `/implement-ticket` already leaves "payment, financing, or a dealer email that sends" to a person (`pr-and-qa-handover.template.md` section 3). | Feasible | The subagent file and the brief template. | Dev hosts only. The tester stops before any submit that the brief's safety list does not name. Test data only, no real personal details. | `GREEN` |
| **R9** | (Implied) Existing guardrails and stage meanings hold. | `DONE` means the local review passed, and dependents read it (`dashboard/server.mjs:429-435`). Only the developer sets `verified` (`manual-test-checklist.template.json` `_contract`). | Feasible | None, by design. | No new `workflowStage`. QA never writes `verified`, never writes Jira, and never edits a product repository. | `GREEN` |

---

## 4. 3-Bucket Scenario Triage Summary

### Bucket A: Straightforward & Settled

- **Shape**: a skill with an informed lead and a blind tester, the same two-context shape `/senior-review` uses (`senior-review/SKILL.md:21-22`).
- **Oracle**: the Jira story, read fresh, as rule 02 section 1 defines the requirement. The prototype is passed as indicative.
- **Scoring**: Severity and Priority are separate, as rule 02 section 4 requires for bugs.
- **Jira**: findings become copy-ready bug drafts. The agent never creates a Jira issue.
- **Host-blind**: the skill names "the browser tools on this chat" and a capability tier. It names no tool and no model.

### Bucket B: Technical Feasibility Mismatches (Escalated in `po-questions.md`)

- **Enforced blindness (R4)**: no hook can deny a read today. Working fallback: instruction, brief audit, and an after-the-fact check. Developer decision D6.
- **Dev site reach (R5)**: unverified. Working fallback: a local server on `origin/dev`. Phase 0 check, then developer decision D3.
- **Automatic start (R7)**: bot runs have no browser. Working fallback: a manual command and a bell row. Developer decision D4.

### Bucket C: True Business / Customer Contradictions (Escalated in `po-questions.md`)

- **Blind tester versus agreed deviations**: rule 02 says the QA handover lists every `acDeviations` row, and the developer wants the QA agent to see no workflow notes. Reading A: the tester sees the deviations and tests against the build as agreed. Reading B: the tester sees only the literal criteria, and the lead labels deviations afterwards. Default if the developer does not choose: Reading B. Developer decision D1. This is the developer's call, so no `po-questions.md` is written.

---

## 5. What the Evaluation Concludes

The idea is sound, and it fills a real gap: the workflow has no check that starts from the requirement instead of the spec, and none that runs after the merge.

The value depends on three things holding. The tester must write its test design before it opens the site, or it will describe what it sees and call that a test. Its findings must pass through an informed second step, or every agreed deviation and every unshipped sibling story will arrive as a bug. And the report must say plainly what it could not test, because a blind agent on a shared environment will be stopped by forms it must not submit.

The main risk is false confidence. A `PASSED` from an agent that could not reach three markets or submit the form is weaker than it looks. The plan therefore makes "not tested, and why" a required part of the verdict, and keeps the run as a report with no gate until its noise level is known.

Build Phase 1 on the recommended answers in `plan.md`, try it on one merged story, and decide the later phases from that run.
