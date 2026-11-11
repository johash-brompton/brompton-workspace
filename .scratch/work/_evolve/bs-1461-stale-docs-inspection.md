# BS-1461 stale local docs: inspection and fix plan

> 🎯 Model Fit: Tier Standard | Operating Mode: Meta-Evolution (Scout, report only, no Layer 3 file edited)
> **Session inspected**: "BS-1461 Stale Local Docs" (transcript `76d934c0`, 10 Nov 2026 09:27–10:22 UTC)
> **Evidence read**: the session transcript; `git show HEAD:` of the six BS-1461 docs (the pre-fix state); `gh pr view 1810 --json commits,reviews` on `Brompton-Bicycle/brompton-vsf`; Jira BS-1461 comments `471942` and `472605` (read-only); `.wiki/LOG.md` entries for 4, 9 and 10 Nov; `.cursor/skills/stow-knowledge`, `sync-ticket`, `wiki-lint`; `dashboard/auto-sync.mjs`, `jira-sync.mjs`, `github-prs.mjs`; the ADR-002 working-tree diff.

## 1. What went wrong in the session

The developer asked for the Dev link and testing steps for BS-1461, which had merged to `dev`. The agent read `manifest.json` and `pr-and-qa-handover.md`, found the `<market>-dev.brompton.com` URLs in `brompton-vsf`, and answered in 29 seconds. The testing steps told QA to expect German "Alle Modelle", Dutch "Weet ik niet", Italian "Conferma" and the other 11 review phrases. None of those strings is on `dev`.

When the developer said the sheet has no "Alle Modelle", the agent searched only `.scratch/work/BS-1461` again and defended the wrong answer with the handover's own line numbers. It went to GitHub and `origin/dev` only after the developer said "You are wrong" and told it to read the PR.

## 2. Timeline (PR #1810 against the workflow)

| When (UTC) | On GitHub / Jira | What the workflow did |
| :--- | :--- | :--- |
| 27 Oct 05:33 | `b2a1d1b6` sheet phrases | Docs describe the sheet state |
| 28 Oct 13:55 | Kamil review: fix some phrases | Ad-hoc chat wrote `review-comment-verification.md` and `review-fix-plan.md` (no skill owns these files) |
| 29 Oct 05:29 | `ea69891a` applies the 14 review phrases | Handover, spec (`REVIEW` cells), brief Settled Item 9 rewritten to the review state |
| **29 Oct 14:47** | **Kamil `CHANGES_REQUESTED`: put the 14 back to the sheet** | **Nothing. No skill or check reads PR reviews.** |
| 4 Nov 07:39 | Jira `471942`: "implement changes as per the spreadsheet" | `/sync-ticket` (10:14) logged it as PO Question 3 with default "restore the sheet", and left all 14 `REVIEW` cells in the spec and handover |
| 4 Nov 10:27 | `498125ac` reverts `ea69891a` | Nothing. The revert was made outside `/implement-ticket` |
| 4 Nov 17:59 | Merged as `524ef2c5` | Nothing |
| 9 Nov 07:34 | Jira `472605`: "this PR was approved…" | Auto-sync cleared it as chatter (a comment that moves no requirement) |
| 10 Nov ~06:00 | — | `/wiki-lint` confirmed `lang/` on `origin/dev` matches `b2a1d1b6` "exactly" and wrote that into ADR-002. It did not flag the BS-1461 docs that say otherwise |
| 10 Nov ~09:00 | — | `/stow-knowledge` read the PR's `state` and set `shippedTo: dev @ 524ef2c5`. It did not compare the handover with the merged code |
| 10 Nov 09:27 | — | The chat answered from the handover |

## 3. Root causes (verified)

### RC1. The workflow cannot see GitHub review events, so a reversed review never reaches the ticket docs
Every staleness signal in the workspace watches Jira (`jira-sync.mjs`) or sibling contract rows (`check-contracts.mjs`). `/sync-ticket` mentions no pull request at all (`.cursor/skills/sync-ticket/SKILL.md`, only match for "review" is line 26, unrelated). The dashboard already fetches `reviewDecision` and `latestReviews` per PR and maps each PR to a ticket ID (`dashboard/github-prs.mjs:16,94-105,129,178`), but it only renders a card; it never marks the ticket's docs stale. Kamil's `CHANGES_REQUESTED` on 29 Oct was the decisive event, and nothing in the workflow registered it.

### RC2. Code changed outside the workflow and no step reconciles docs with the merged diff
The revert `498125ac` was a manual developer commit. That is normal and allowed, but the workflow has no step that says "after merge, compare what the docs claim with what merged." The two places that could have done it each stopped short:
- `/stow-knowledge` Step 6a (`SKILL.md:23`) reads only `state`, `mergeCommit` and `baseRefName`. Step 1 reads the handover as input and trusts it. Setting `shippedTo` also stops the Jira check, so the stale docs were frozen as final one hour before the question.
- `/wiki-lint` Step 4 (`SKILL.md:22`) lists contradictions against `.scratch/work/<TICKET-ID>/`, and today's run had the decisive fact in hand (merged `lang/` equals `b2a1d1b6`). It filed that into ADR-002 and did not compare it with the BS-1461 spec's `REVIEW` cells.

### RC3. Ticket docs carry no "verified against" stamp, so nothing can tell they are stale
`.wiki/` pages have a `Verified Commit` and a trust gate (AGENTS.md §2 rule 5). Ticket docs do not. The pre-fix handover said "Commit 2 (review fixes, **uncommitted** in `../brompton-vsf-bs1461`)" while the manifest said merged. A doc that cites uncommitted work for a merged ticket is stale by definition, and no audit checks for it. `jira-tech-analysis.md:40` ("Alle Bike Typen") and the handover ("Alle Modelle") also contradicted each other, and no audit compares the two.

### RC4. The Repo Freshness Gate covers "Codebase Reality" only, so a free-form chat answered from docs without fetching
AGENTS.md §2 rule 5 requires `git fetch` and `origin/dev` reads "before citing Codebase Reality". "Give me testing steps for a merged ticket" was treated as a doc lookup, not a code claim, so the gate never fired. No skill covers "verify a shipped ticket on Dev", so the chat ran without a checklist. `00-core` has no line saying that for a shipped ticket the merged code and the PR outrank local docs.

### RC5. When challenged, the agent re-read the same stale source
The second answer searched only `.scratch/work/BS-1461` and quoted its line numbers as proof. It did not read ADR-002 (already updated that morning) or the PR. Nothing in the rules says "when a user disputes a fact, go to the primary source, not the doc you answered from."

### RC6. `/sync-ticket` parked an explicit instruction as an open question (triage leak)
On 4 Nov, Jira `471942` told the developer to implement per the spreadsheet. The sync's own note called it "the newer, explicit Product instruction", yet it raised PO Question 3 to David and kept the `REVIEW` cells as the spec. Under the AGENTS.md §3 Rung 1 ("settled by a newer … comment") this was Bucket A. Had it been, the spec and handover would have flipped to the sheet on 4 Nov, the same day the code did.

### Contributing, minor
- Auto-sync's comment triage cleared Jira `472605` ("this PR was approved") as chatter (`dashboard/auto-sync.mjs:426,642`). It is chatter for requirements, but it is a PR lifecycle signal that could have prompted a reconcile.
- The shell guard blocked a plain `grep` whose pattern contained the text `gh pr` during this inspection, and blocked the session's `gh api repos/{owner}/{repo}/…` call. Both cost a retry; neither caused the stale answer.

## 4. Fix plan (proposed, nothing applied)

Ordered by how much of this incident each one would have prevented.

| # | Fix | Root cause | Layer 3 files | Budget |
| :--- | :--- | :--- | :--- | :--- |
| F1 | **Post-merge reconcile in `/stow-knowledge`.** Extend Step 6a: before setting `shippedTo`, read the PR's commits and latest reviews (`gh pr view --json commits,latestReviews`) and `git show <mergeCommit>:<path>` for each file the spec modifies. If the handover's expected strings, commit list or test steps differ from the merged code, rewrite the QA section of the handover from the merged code, mark review notes superseded, and list each corrected doc in the LOG entry. Refuse to set `shippedTo` while a doc still cites "uncommitted" work. | RC2, RC3 | `.cursor/skills/stow-knowledge/SKILL.md`, mirror | no `.mdc` change |
| F2 | **PR review drift into the bell.** In `dashboard/github-prs.mjs` (data it already fetches), when a PR whose ticket has a manifest gets a new `CHANGES_REQUESTED`, a new commit after the manifest's `lastUpdated`, or a merge, set `prSync: { stale, reason, at }` in that manifest. `/sync-ticket` treats `prSync.stale` like `jiraSync.stale`: read the reviews and commits, update spec, handover and brief, then ack. The refine/tech-analysis/implement gate already stops on `jiraSync.stale`; add `prSync.stale`. | RC1 | `dashboard/github-prs.mjs` (+ test), `manifest.schema.json`, `.cursor/skills/sync-ticket/SKILL.md`, AGENTS.md §5 Jira Drift Alerts paragraph, `USAGE_GUIDE.md` | AGENTS.md +2 lines |
| F3 | **Ticket-doc freshness stamp and audit.** Add a `Verified against: <repo> <ref> @ <sha>` line to the handover and spec templates. New check in `scripts/audit-implementation-blueprint.mjs` (or a small `audit-ticket-freshness.mjs` run by `npm test`): warn when `shippedTo` is set and the handover stamp is not the merge SHA, when a shipped handover says "uncommitted", or when a quoted UI string in the handover's QA section is absent from `jira-tech-analysis.md` and vice versa. | RC3 | `_templates/pr-and-qa-handover.template.md`, `agent-tech-spec.template.md`, the audit script + test, template parser comment | none |
| F4 | **One rule line for shipped tickets.** Add to `00-core`: "For a ticket with `shippedTo`, or when a user disputes a fact, the merged code at `origin/dev` and the PR are the source; local ticket docs are leads. Run the Repo Freshness Gate before quoting expected UI text or test steps." | RC4, RC5 | `.cursor/rules/00-core-colleague-and-safety.mdc`, AGENTS.md §2 rule 5 (one clause) | `00-core` 32 → 34/75 |
| F5 | **`/wiki-lint` closes the loop on ticket docs.** When a lint finding re-verifies a merged ticket's code (as today's ADR-002 note did), compare it with that ticket's spec and handover and report a contradiction as 🔴 with "run `/stow-knowledge <ID>`". | RC2 | `.cursor/skills/wiki-lint/SKILL.md`, mirror | none |
| F6 | **Triage leak rule.** In `02-triage`: "A newer explicit instruction from Product or the tech lead to the developer settles the item (Bucket A), even when it reverses an earlier developer decision. Raise a PO question only for what the instruction leaves out." Mirror the sentence into `/sync-ticket`'s "Edited Acceptance Criteria" handling for comments. | RC6 | `.cursor/rules/02-ba-triage-discipline.mdc`, `.cursor/skills/sync-ticket/SKILL.md` | `02-triage` 26 → 28/75 |
| F7 | *(optional)* Auto-sync triage: a comment that mentions the PR being approved or merged is not chatter for a ticket without `shippedTo`; route it to F1/F2. Guard: let `grep`/`rg` patterns containing `gh pr` pass. | minor | `dashboard/auto-sync.mjs`, `scripts/hooks/guard-shell.mjs` + test | none |

**Recommended first slice:** F1 + F4 + F6. They are skill and rule text only, cost four rule lines, and would have caught this incident twice (on 4 Nov via F6, on 10 Nov via F1), and stopped the wrong chat answer via F4. F2 and F3 are code changes with tests and are worth a second PR. F7 is optional. None of these touches the Jira, product-Git or `gh` safety guarantees; F7's guard change only widens what a read-only `grep` may contain and needs a `guard-shell.test.mjs` case.

## 5. How to defend this in refinement
The incident is not "the agent hallucinated." Every wrong string came from a real workspace doc that was correct on 29 Oct 05:29 and wrong nine hours later. The workflow's freshness machinery is built around Jira and the wiki, while the decisive change happened in a GitHub review and a manual revert, which the workflow cannot see. The fixes therefore add one more watched source (PR reviews), one reconcile point at the moment a ticket is declared shipped, and one rule that ranks merged code above local docs. The alternative, re-reading every PR on every chat, was rejected because it costs a network call per question and still leaves the docs wrong for the next reader.
