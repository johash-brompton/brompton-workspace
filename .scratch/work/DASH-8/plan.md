# DASH-8 plan — always-on routing rule (the Contractor), step 4

Step 4 of the settled plan in `.scratch/work/_discussions/2026-12-11-agent-orchestration-and-token-budget/notes.md`. Steps 1 to 3 are merged: pinned helpers and tool allowlists (#122), the token ledger (#123, DASH-7), and the `AGENTS.md` §5 trim (#125).

Branch: `workflow/routing-rule`, cut from `main` @ `3409dce` on 2026-12-14 (local `main` equal to `origin/main` after `git fetch`). Nothing is committed or pushed.

## What changes

- **`AGENTS.md`**: one new subsection, `### 1.4 Routing Every Request (the Contractor)`, after §1.3. Nothing else in the file moves.
- **`.wiki/LOG.md`**: one `evolve` entry.
- **Only if the developer approves each item**: the four glossary entries in `.wiki/domain/GLOSSARY.md` and the two ADRs in `.wiki/decisions/`, from `proposals.md`.
- **Not touched**: skills, agents, rules (`.mdc`), guards, hooks, the dashboard, product repositories. No mirrored file changes, so `scripts/setup-workspace.ps1` does not need to run (it runs anyway as a check if a mirrored file is ever touched).

## Where each sentence comes from (no new rules)

| Section text | Source in `notes.md` |
| :-- | :-- |
| Front door for any work request | Q1, Summary |
| Uses the loaded skill and helper descriptions as the catalog; no `/go`, no new skill | Q3 |
| Three depths: answer directly, one specialist, next stage of a named ticket | Q2 |
| Small edit itself: one file under `.wiki/` or `.scratch/work/`, no gated skill, no product repo | Q2b |
| Ungated Scout skills start without asking; gated list; plan then go-ahead covering only named stages; commit, push and merge stay with the developer | Q4 |
| At most three helpers per job; a fourth is a change order | Q8 (3) |
| `needs: <capability>, suggested: <helper>`; main chat launches; helpers never launch helpers; second handoff is a change order | Q11 |
| Change orders: two guard denials, test failing twice, stale ticket | Q4 (5), Q10 |

Two wording choices, flagged for the developer:

1. **"on which tier"** replaces Q4's "on which model", because `AGENTS.md` §6 forbids naming a model or host.
2. **Capability map**: Q11 wants a small map file that loads only on a handoff. Each agent's `tools:` frontmatter line already is that map, since step 1 gave all seven helpers an allowlist. The section points there instead of creating a new file, which would duplicate seven lines and drift. If the developer wants the separate file, it is a later step.

One line was added that the notes imply but do not state, so the user's hard limit is visible in the text: "A go-ahead never replaces the explicit invoke `/implement-ticket` needs (§1.1)", plus "Routing only chooses between existing skills and loosens no gate in §1.1, §2 or §5."

## Draft text (1,559 bytes, 11 lines, `wc -c`)

Approved as drafted and inserted as `AGENTS.md` §1.4.

## Dry-run (no skill or helper was started)

What the section would make the main chat do, request by request.

**(a) "Add an AC to BS-4081's brief: the store list shows opening hours."** The ticket folder exists, the request names one change, and no gated skill applies. If the edit is `brief.md` alone, depth 1: the main chat edits that one file itself, with no helper. If the AC also needs an `acDeviations` row in `manifest.json` and a `decisions-fyi.md` line (rule 02 §2), it touches more than one file, so depth 2: one specialist, `/refine-story` for that ticket, which owns those files. Before either, a stale `jiraSync` makes it a change order that points to `/sync-ticket` (§5). Nothing gated starts.

**(b) "We need a saved-bikes feature across the PDP, basket and account pages."** No ticket is named, and the request is an idea spanning several screens, so it matches exactly one skill: `/sparring`, the architect step. Depth 2, ungated, starts without asking. If the developer names an epic instead, depth 3 applies: the manifest stage is behind "build it", so only the next stage runs, which is `/refine-story`. `/implement-ticket` is never reached from this request.

**(c) "How does the store finder decide which shops to show?"** A general question with no ticket. Depth 1 if `.wiki/domain/` already cites the answer (re-read the cited lines under the wiki trust gate, §2 rule 5). If not, depth 2: one read-only helper, `colleague-teacher` through `/teach-me`, or `codebase-navigator` for a bare file trace. No ticket folder is created.

**(d) "Implement BS-4055."** `/implement-ticket` is gated. The main chat shows a short plan (stages, in order, tier, files it writes) and stops for the go-ahead. It also checks the existing stops first: a stale `jiraSync` or `siblingSync` sends the developer to `/sync-ticket` (§5), and `devops.owned` without `approvedBy` stops `/implement-ticket` (§5). The developer's own words "implement BS-4055" are the explicit request §1.1 requires; the plan-and-go-ahead is in addition, not instead.

**(e) `codebase-navigator` is asked to confirm a requirement and finds it needs the newest Jira comment.** Its allowlist has no Atlassian tools. It stops and returns `needs: jira-read, suggested: ba-refinement-analyst`. The main chat launches `ba-refinement-analyst` with that context (the only helper whose `tools:` line has Jira reads). That is the one handoff for the job; a second would be a change order back to the developer. The navigator does not launch anything.

## Not verified

- Whether a helper actually receives `AGENTS.md`. If helpers do not load the project memory, they will not know the `needs:` line, and step (e) depends on the main chat noticing the failure instead. The fix would be one line per agent file, which is outside this step's scope.
- Behaviour in new sessions. The dry-run is reasoning over the text, not observed runs. The ledger shows the real effect only after new sessions exist.

## Measurements (2026-12-14, `wc -c` and `node scripts/token-ledger.mjs`)

- **Measured**: `AGENTS.md` 31,187 → 32,747 bytes (+1,560: the 1,559-byte section plus its leading blank line). Before step 3 it was 38,275 (`git show c3985dc:AGENTS.md | wc -c`), so the net always-on change across steps 3 and 4 is −5,528 bytes. The rules (`.mdc`, 14,890 bytes) and `CLAUDE.md` (548) did not change.
- **Measured**: the ledger re-import read 374 sessions and 227 helpers (18,299 distinct messages, 2026-11-05 to 2026-12-14). Fresh-session first-message prompt: median 94,146 tokens, mean 88,015, min 27,061, max 110,922 (369 non-resumed sessions). The DASH-7 baseline was a median of 93,425 over 391 sessions; the session count fell because the projects folder now holds fewer files, so the two medians are not a like-for-like comparison.
- **Estimated only**: at about 4 bytes per token, step 3 saved about 1,770 tokens per session and step 4 adds about 390, a net saving of about 1,380 tokens per fresh session (about 1.5% of the median). None of the 374 sessions started on the trimmed `AGENTS.md` with the new section, so the ledger cannot show this yet. Re-run the report once a week of new sessions exists, and compare medians over sessions started after this merges.

## Session log

- 2026-12-14: plan and draft written; the developer approved the section as drafted, all four glossary entries and both ADRs. Section inserted as `AGENTS.md` §1.4; glossary entries under `## Workflow` in `.wiki/domain/GLOSSARY.md` (the proposed `_Avoid_` aliases "approval" and "escalation" left out, because both are valid names elsewhere and the prose audit would flag them); ADR-003 and ADR-004 written with `INDEX.md` rows; `.wiki/LOG.md` entry; `npm run wiki:concepts` added `.wiki/tickets/DASH-8.md`. `npm test`: only the four known BS-4055 and BS-4081 missing-manifest failures. Staged by name; not committed or pushed.
