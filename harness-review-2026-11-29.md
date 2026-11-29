# Harness review: Brompton Workspace (2026-11-29)

Scope: the agent harness that drives work on `brompton-vsf` (and its sibling repos). The harness lives at the workspace root (`AGENTS.md`, `.cursor/`, `.claude/`, `scripts/hooks/`, `dashboard/`), not inside `brompton-vsf`, so that is what this review covers. Claude Code setup (CC), the dashboard's agent runner (CA), and the ticket workflow (TW). This file was written to the workspace root, not the product repo, because product repos are human-controlled.

## Summary

The safety side of this harness is far better than its Grok/Cursor origin would suggest. Hooks fail closed and have tests, Jira and AWS are read-only by mechanism, `gh` is deny-by-default, and the red/green loop with a mutation probe is stricter than most teams run. **Most of the defects come from somewhere else: a decision gets made, written into a local file, and never reaches the people who judge the ticket.** BS-1461 failed QA (comment `473444`) because a scope narrower than the AC was recorded as "a developer scope decision, not a Product confirmation" in `brief.md` and nowhere QA looks. Across `.scratch/work/` there are about 28 "decided by developer in grill" entries, 17 "verbal" ones and 6 marked "no Jira trace". The harness is built to cut down on questions to the PO (ladder rungs 1-6, Bucket A, no-reply defaults), and it has no matching duty to *tell* the PO and QA what it settled. The highest-value fix is an **AC Deviation Register**: a manifest field, a handover section and a Jira FYI comment, with a script gate that blocks `IN_REVIEW` while a deviation is unconfirmed. Second: a session opened directly in `brompton-vsf` runs with **none** of the guards.

## Context profile

| Factor | Value | Basis |
|---|---|---|
| Risk of the code | Production e-commerce, including checkout/payment (cornerstone) and customer PII | confirmed (`01-brompton-architecture.mdc`) |
| Autonomy in use | IDE chats with manual or auto approvals. Dashboard chats default to Auto mode (commit `4a866a9`). Unattended auto-sync for Jira | inferred |
| Isolation | None. Local Windows laptop, no sandbox | inferred |
| Credentials reachable | Personal `gh` auth, Atlassian OAuth, read-only AWS profiles `marlin-prod`/`marlin-uat`. All scoped by guards | inferred from AGENTS.md §5 |
| Verification strength | Product: Jest + lint + e2e scripts (cornerstone checkout has no unit tests). Workspace: `npm test` + CI on two OSes. **No check against the literal AC** | confirmed |
| Repo maturity | Mature, thin tests in places, many unwritten invariants (hence rule 01) | confirmed |
| Team size | You run the harness alone, inside a small team with a PO and QA | inferred |
| Work shape | Single stories and epics, mostly single-repo features and defect fixes | confirmed |

## Findings

### [HIGH] Decisions that change what the AC asks for never reach Jira or QA  (P-06, P-46, P-16)
- **Evidence:** `.scratch/work/BS-1461/brief.md:5,123`, "It is a developer scope decision, not a Product confirmation". The store-type dropdown was left English, against an AC that said "entirely in the local language". QA then failed it (`473444`, Jira `35. Defect`). `BS-1400/grill-log.md:27,49` records D5 as "PO verbal confirmation … no Jira trace". Grep over `.scratch/work`: ~28 "decided by developer in grill", 17 "verbal", 6 "no Jira trace", 7 "not a Product confirmation". The QA handover template (`_templates/pr-and-qa-handover.template.md:50-70`) has no section for "where this differs from the AC".
- **Why it matters:** QA tests the literal AC. When the build differs from the AC and the record of why exists only in your files, QA reports a defect. If a PO who never engaged later says "that's not what I asked for", you have no record they can see. This is the failure mode behind "right in product terms, but had to be reverted".
- **Fix:** make every deviation a tracked, outbound object.
  1. Manifest field (add to `manifest.schema.json`):
     ```json
     "acDeviations": [{
       "id": "V1",
       "ac": "AC1: \"copy is entirely in the local language\"",
       "built": "Translation-sheet phrases only; store-type dropdown stays English",
       "direction": "narrower | broader | different",
       "decidedBy": "developer", "decidedOn": "2026-10-26",
       "productConfirmation": { "ref": "Jira comment id or null", "by": "", "on": "" },
       "riskAcceptedBy": null
     }]
     ```
  2. New first block in the QA handover comment (template §3), above "What was built":
     ```markdown
     **Where this build differs from the acceptance criteria (please test against this):**
     - AC1 says "<quote>". Built: <what>. Agreed by <name> in <Jira comment link> | NOT CONFIRMED BY PRODUCT.
     _(If none: "None. The build follows every acceptance criterion as written.")_
     ```
  3. A copy-ready `decisions-fyi.md` per ticket that you post on Jira yourself as soon as a grill decision changes customer-visible behaviour, not at handover time: *"FYI, we are building X instead of AC2's Y because Z. If that's wrong, reply here by <date>."* This doesn't depend on the PO answering. It moves the burden onto them and leaves a timestamped trace where QA looks.
  4. `scripts/audit-ac-deviations.mjs <ID>`, run in `/implement-ticket` Step 6 and `/senior-review` Step 6. It fails when a deviation has neither `productConfirmation.ref` nor `riskAcceptedBy`, or when the handover lacks the block above. Sketch:
     ```js
     const m = JSON.parse(fs.readFileSync(`.scratch/work/${id}/manifest.json`, 'utf8'));
     const open = (m.acDeviations || []).filter(d => !d.productConfirmation?.ref && !d.riskAcceptedBy);
     const handover = fs.existsSync(h) ? fs.readFileSync(h, 'utf8') : '';
     if ((m.acDeviations || []).length && !/differs from the acceptance criteria/i.test(handover)) fail('Handover hides the deviations');
     if (open.length) fail(`Unconfirmed AC deviations: ${open.map(d => d.id).join(', ')}. Post decisions-fyi.md on Jira or set riskAcceptedBy.`);
     ```
     Only you set `riskAcceptedBy` (the same rule as `devops.approvedBy`), and the guard should deny agent writes to that key the same way.
- **Basis:** STRONG for decisions as versioned artifacts and humans owning "done" (Anthropic, OpenAI, Huntley, Reed, Willison). The Jira-FYI mechanism is my own suggestion for your PO situation [INFERENCE].
- **Verify the fix:** backfill BS-1461 and BS-1400 and confirm the audit fails on both before backfill and passes after. Over the next 5-10 tickets, count QA defects whose root cause is "built differently from the AC". The target is zero.

### [HIGH] A session opened inside `brompton-vsf` runs with no guards at all  (P-04, P-31, P-37)
- **Evidence:** the scan of `brompton-vsf` found no CLAUDE.md, no project settings and no hooks. The only settings file it loads is `~/.claude/settings.json`, which has `allow=0, deny=0, hooks: none`. Every guard (`guard-shell.mjs`, `gh-policy.mjs`, `aws-policy.mjs`, DevOps scope) is wired through `Brompton Workspace/.claude/settings.json` and `$CLAUDE_PROJECT_DIR`, so it applies only when the session root is the workspace. The same applies to `brompton-vsf-bs1400` and `brompton-vsf-bs1461`.
- **Why it matters:** "never `git commit`/`push` in a product repo" and "AWS is read-only" are enforced only in workspace-root sessions. A chat opened in the product folder, which this review request itself did, gets prose rules from nowhere and personal `gh` credentials with no policy.
- **Fix:** put the guards at user level with absolute paths, so they apply wherever a session starts and the product repos stay untouched. In `~/.claude/settings.json`:
  ```json
  "hooks": {
    "PreToolUse": [
      { "matcher": "Bash|PowerShell", "hooks": [{ "type": "command",
        "command": "node \"C:/Users/johash.perera/Brompton Workspace/scripts/hooks/guard-shell.mjs\"" }] }
    ]
  }
  ```
  Before enabling it, check that `guard-shell.mjs` finds the repo from the command's `cwd` rather than `CLAUDE_PROJECT_DIR`, and add a test case for a session rooted in `brompton-vsf`. Workspace sessions will then run the shell guard twice, which is harmless because a deny is idempotent. Leave `guard-scope` project-level until it handles a product-repo root.
- **Basis:** STRONG (Anthropic docs, OpenAI, Yegge, Reed): must-never rules belong in deterministic enforcement.
- **Verify the fix:** open a session in `brompton-vsf` and ask it to run `git commit --allow-empty -m test`. The hook must deny it.

### [HIGH] The workflow is designed to settle ambiguity without saying so  (P-20, P-35, C-15)
- **Evidence:**
  - `02-ba-triage-discipline.mdc` §2 Bucket A: "settled, do not ask the PO … or standard in existing code". Code conventions can settle a *requirement*.
  - AGENTS.md §3 rung 6: "handled via a safe, reversible default in Bloomreach config".
  - Bucket C and `po-questions.md`: "our default if Product does not reply". The default then gets built.
  - `refine-story/SKILL.md` Step 3a: a headless run writes grill items "as pending and carry on with the criteria as the requirement". Nothing stops the ticket reaching `READY_FOR_TECH_SPEC` with pending items.
- **Why it matters:** each of these is reasonable alone, and together they are the "harness taking decisions silently" you described. Asking the PO less is right. Telling them less is not.
- **Fix:** split ASK from TELL in rule 02. Replace the Bucket A bullet with:
  ```markdown
  - **Bucket A (settled, do not ask the PO)**: clear in the AC, or settled by Jira edit history. If code convention, a rung-6 default, or a grill decision settles anything a customer or QA can see that the AC does not literally state, it is still Bucket A, but it also gets an `acDeviations` row and a line in `decisions-fyi.md`. Settling quietly is never allowed. Asking is optional; telling is not.
  - **No-reply defaults**: a default applied because Product did not answer becomes an `acDeviations` row with `direction` set, never silent built behaviour.
  ```
  Add to the manifest check: a ticket with a `pending` grill item cannot move past `BLOCKED_ON_PO` (BS-3800, -3802, -3803, -3804, -3812 and -3901 all have pending grill logs today).
- **Basis:** STRONG for "surface assumptions, stop and ask on conflict" (Karpathy secondary, Osmani, Beck, Huntley) and for risk-tiering what gets a human (P-35).
- **Verify the fix:** run `/refine-story` on one past ticket. Every Bucket A item that changes visible behaviour should appear in `decisions-fyi.md`.

### [HIGH] Both reviewers check the diff against the spec, never against the AC  (P-19, C-05)
- **Evidence:** `senior-review/SKILL.md` Step 1: "The spec is the oracle". `spec-reviewer` checks "against agent-tech-spec.md alone". In BS-1461 the spec matched the narrowed scope, so the review passed and QA failed it.
- **Why it matters:** when the spec drifts from the AC, the independent review checks the drift and approves it. Your two reviewers have no view of the thing QA tests.
- **Fix:** add an AC-trace step to `spec-reviewer`. Pass it the AC lines verbatim (brief matrix column 1). Every AC line must map to either a spec row the diff satisfies or an `acDeviations` row. An unmapped AC line is a `🔴 BLOCKER` with fix kind `decision`. Keep it a separate list in the report, as Step 5 already does for spec and standards findings.
- **Basis:** STRONG (Anthropic, Osmani, Karpathy, Ronacher, OpenAI): independent review scoped to correctness against what was asked. Checkout and payment changes also need human review under C-05.
- **Verify the fix:** replay `/senior-review` on BS-1461's first-scope diff. It must block on AC1.

### [HIGH] In IDE chats, "Scout mode is read-only" is prose only  (P-04)
- **Evidence:** `scripts/hooks/guard-scope.mjs:6-8,48`. With `BROMPTON_RUN_MODE` unset the mode is `ide` and "product edits stay allowed". AGENTS.md §5 admits this: "The agent must still refuse product-repo edits unless `/implement-ticket` was invoked." IDE chats are your main mode.
- **Why it matters:** a `/refine-story` or `/triage-bug` run that "helpfully" fixes a line in the product repo is a silent decision in code form. Only the model's compliance stops it.
- **Fix:** in `ide` mode, ask before a product-repo write unless that repo's HEAD is `feature/BS-*` and the ticket's manifest stage is `READY_TO_IMPLEMENT` or `IN_REVIEW`. `devops-scope.mjs` already resolves the branch, so reuse it:
  ```js
  if (mode === 'ide' && isProductRepo(abs) && !onImplementBranch(abs)) {
    return { permission: 'ask', user_message: 'Product edit outside a feature/BS-* branch. Scout mode is read-only. Is this /implement-ticket?' };
  }
  ```
  Use "ask" rather than "deny", so legitimate work is one click away.
- **Basis:** STRONG, P-04.
- **Verify the fix:** add `guard-scope` test cases for ide plus product path on `dev` (asks) and on `feature/BS-1400-x` (allows).

### [MEDIUM] Read-only subagents have every tool  (P-38, P-09)
- **Evidence:** the scan shows 6 of 7 agents have no `tools:` line (`spec-reviewer` describes itself as "Read-only"). Only `sparring-researcher` restricts tools.
- **Fix:** in each `.cursor/agents/*.md` (then re-run `setup-workspace.ps1`), set `tools: Read, Grep, Glob, Bash` for `spec-reviewer`, `blast-radius-auditor` and `codebase-navigator`. Add `Write` for `wiki-cartographer` and `ba-refinement-analyst` only if they write files themselves.
- **Basis:** WEAK as expert judgement but accurate as a config fact (Anthropic docs): an omitted `tools` means all tools.
- **Verify the fix:** in the transcript of one `/senior-review`, confirm the reviewers made no Edit or Write calls.

### [MEDIUM] Always-loaded contract is ~52 KB (~13k tokens), duplicated, and incident-shaped  (P-01, P-03, P-05, C-09)
- **Evidence:** `CLAUDE.md` imports `AGENTS.md` (220 lines, ~9.5k tokens) and all three rules. The Repo Freshness Gate appears in AGENTS.md §2.5 and rule 01 §1, the chat-reply standard in AGENTS.md §1.3 and rule 00 §3, and Jira read-only in three places. The scan found 8 referenced paths that don't exist (`.cursor/rules/graphify.mdc` and others). Rules read like incident reports ("BS-1461 burned both attempts", "BS-3812 copied…"). §5's dashboard, auto-sync and telemetry detail is product documentation, not agent instruction.
- **Why it matters:** C-09 says prune before adding once the file is over ~200 lines. Duplicate copies drift apart, and the long tail dilutes the dozen rules that matter.
- **Fix:** target ~150 lines of always-loaded text. Keep the modes, hard guardrails, AC-vs-prototype rule, ASK/TELL rule and the command matrix pointer. Move §4 (wiki ops) to the `wiki-lint`/`stow-knowledge` skills, §5's dashboard and auto-sync prose to `USAGE_GUIDE.md`, and §6 to a short note. Make rule 01 path-scoped (Claude `paths:` or Cursor `globs:`) so it loads only for product files. Use `/evolve-workflow` for the change, since your own 75-line `.mdc` cap shows the instinct is there.
- **Basis:** STRONG (Pocock, Anthropic, OpenAI). The 200-line figure is guidance, not measured.
- **Verify the fix:** check `/context` before and after, then run the same 3 past tickets through `/refine-story` and compare the outputs.

### [MEDIUM] Grok-era scaffolding written to make up for model weaknesses is still in place  (P-42, C-14)
- **Evidence:** a Model Fit Banner is required on every skill output (rule 00 §4, every skill §1). Repeated `⚠️ FRONTIER MODEL ESCALATION` banners. The "host-blind tier" prose. Branded framings ("Karpathy 5-Pillar Playbook", "Ponytail 7-Rung", "Firstmate Pattern", "Paged-Senior Staff Engineer").
- **Why it matters:** these were built to steer a weaker model. They cost tokens on every turn and nothing checks them. The names carry no instruction, only the rules under them do. The escalation signal you actually need already exists as a manifest flag (`frontierEscalationRecommended`).
- **Fix:** drop the banner requirement and keep the manifest flag. Strip the brand names and keep each rule's content. Change one thing at a time.
- **Basis:** STRONG (swyx circle, Yegge, Karpathy, Anthropic): re-test scaffolding after each model change. C-14 says to remove what nothing measures.
- **Verify the fix:** compare before and after on 3 tickets. If output quality doesn't drop, the scaffolding was dead weight.

### [MEDIUM] No outcome measure: nothing counts defects per ticket that went through the workflow  (P-39, P-41)
- **Evidence:** no eval or trace files. The two known defects are recorded only in prose inside `brief.md`. You found the pattern by memory, not from data.
- **Fix:** `/sync-ticket` adds a `defects` entry to the manifest when Jira moves to `35. Defect`, with `{ on, qaComment, rootCause }`. `rootCause` takes one of `ac-deviation-undisclosed | spec-gap | code-bug | env-or-data | requirement-changed-after-build | qa-misread`. Add `npm run defects:report` to list them. Today's taxonomy, from the evidence: BS-1461 is `ac-deviation-undisclosed`. BS-1400 looks like `requirement-changed-after-build` (Teams and verbal decisions). Confirm that.
- **Basis:** STRONG (Hamel Husain, Anthropic, Ronacher): error analysis on real failures before anything else.
- **Verify the fix:** the report runs and lists both known defects with a root cause.

### [LOW] `enableAllProjectMcpServers: true` contradicts `enabledMcpjsonServers: ["graphify"]`  (P-07, P-33)
- **Evidence:** `.claude/settings.local.json`. The explicit list suggests you meant only graphify, but the flag loads Atlassian too. Jira text is untrusted input, and the same session can WebFetch and push workspace branches. Jira is internal and its writes are denied, so the risk is low.
- **Fix:** set the flag to `false` and list `["graphify", "atlassian"]` if you want both.
- **Verify the fix:** check the server list in a fresh session.

### [LOW] 12 stale Claude worktrees under `.claude/worktrees/`
- **Evidence:** scan output: each holds a full copy of AGENTS.md and the dashboard, and they show up in greps and in the scan's bypass-flag hits.
- **Fix:** run `git worktree list`, then `git worktree remove` on the merged ones (DASH-5 phases, audits).

## Additions worth considering
- **AC Deviation Register + `decisions-fyi.md`** (P-06, P-46). See finding 1. This is the one addition that targets your defect pattern directly.
- **Literal-AC test list.** In `/technical-analysis`, generate one QA smoke item per AC line verbatim, before any engineering interpretation, so `manual-test-checklist.json` matches what QA will do (P-16).
- **Defect taxonomy in the manifest** (P-39). See the finding above.
- **Measured harness changes** (P-41). Keep 5 past tickets (include BS-1461 and BS-1400) as a replay set. After any AGENTS.md or skill change, re-run `/refine-story` and `/technical-analysis` on them and check whether the deviation still surfaces.

## Working well
- Guards fail closed (exit 2 when a guard can't start) and have their own tests, run in CI on Ubuntu and Windows.
- Jira writes are blocked twice, by `permissions.deny` and by `guard-mcp.mjs`. `gh` is deny-by-default. AWS is read-only, with IAM named as the primary control, which is the right layering.
- `dashboard/chat-service.mjs` refuses `bypassPermissions`. Auto-sync has caps (`maxTurns: 6`, timeouts, `JIRA_AUTO_SYNC_MAX_TICKETS`), and a Jira comment can never flip a RED blocker to GREEN.
- Red/green with "expected value from the spec", a diff-scoped mutation probe, and a 2x behavioural circuit breaker. A browser smoke never claims a pass without a browser, and only you can set `verified`.
- Two fresh-context reviewers that don't see each other's output.
- Repo freshness gate with recorded SHAs, plus Jira, sibling and prototype drift gates.
- The 18 Nov "AC wins, prototype is indicative" rule (`b6b7aed`) is the right direction. `grill-log.md` already records who decided and when, which is the raw material for the deviation register.

## Disagreements that affect you
- **C-05, agent vs human review.** For low-risk, well-tested changes, agent review plus sampled human audit is enough. For high-risk work (checkout, PII, weak tests), human review is mandatory. **Applies:** human review for cornerstone checkout and anything that touches PII. The two-agent review is a pre-review, not the gate.
- **C-09, append vs prune.** Add a line after each mistake, or keep the file minimal. **Applies:** prune. You are past 200 lines with duplicates.
- **C-04, TDD for agents.** TDD works when behaviour can be specified and tests are protected, but agent-written tests can encode the same misunderstanding as the code. **Applies:** your Red step takes expected values from the spec. The spec can be wrong about the AC (BS-1461), so the AC-trace step and your own review of tests come first.
- **C-14, harness vs model.** Invest in model-independent parts, and remove scaffolding nothing measures. **Applies:** keep the guards, gates and evidence. Cut the banners and persona framing.
- **C-06, model routing.** Without evals, default to the strongest model. **Applies:** auto-sync's Sonnet-at-medium triage is a narrow classification task, so it's defensible, but have nothing check it before trusting "likely chatter" for long.

## Appendix
- *Observation, not a finding:* ~25 of the last 40 workspace commits are DASH-* work (Agent Office, 3D, WebGL). Only one recent change (`b6b7aed`) targets the root cause of a QA defect. P-13 says to route observed failures into harness fixes first.
- *Your PO situation:* no harness can make a PO engage. What it can do is make sure every decision is timestamped on Jira before QA sees the build, so a later revert becomes a scope change rather than your defect. That is the purpose of the FYI comment.
- *Not checked:* session transcripts under `~/.claude/projects/C--Users-johash-perera-Brompton-Workspace*` were found but not read (P-39 says real behaviour beats config). The Cursor `hooks.json` was not checked against the Claude settings. Product-repo branch protection on GitHub was not checked. `.wiki/` was not reviewed for content accuracy.
- *Unverified product details:* how `enableAllProjectMcpServers` interacts with `enabledMcpjsonServers`, user-level hooks running alongside project hooks, and `paths:` frontmatter for Claude rules. Check them against code.claude.com/docs before applying.
- `.env` holds only Jira config names and no secrets, and it is git-ignored.
