# `/sync-ticket` misses changes it was never told to watch: diagnosis and proposal

Status: proposal, nothing applied. Written 2026-12-03 from a read of the workspace files below. No Layer 3 file, script, or manifest was changed.

Files read: `.cursor/skills/sync-ticket/SKILL.md`, `dashboard/jira-sync.mjs`, `dashboard/jira-mcp-read.md`, `dashboard/auto-sync.mjs`, `dashboard/auto-sync/{probe,triage,ticket-syncer}.md`, `scripts/check-contracts.mjs` (grep), `.scratch/work/_templates/manifest.schema.json` (grep).

Not verified: I did not call Jira, so I have not seen how the Atlassian MCP returns threaded replies or attachment metadata. Step 0 of the plan checks that before anything is built.

## 1. Diagnosis

### Root cause

The sync agent does not look for changes. It asks a detector whether anything changed, and the detector watches a fixed list of things. Anything the refinement relied on that is outside that list cannot raise a flag, and the skill reports "no flag" as "nothing to sync". Those are different statements, and the skill has no way to say the second one honestly.

The fixed list is:

| Watched | Where |
| :--- | :--- |
| `summary`, `description`, Acceptance Criteria, Story Notes | `dashboard/jira-mcp-read.md:8-11`, hashed in `jira-sync.mjs:246-252` |
| Parent epic Feature Descriptions | `jira-mcp-read.md:15`, `jira-sync.mjs:251` |
| Comments on the ticket itself (a 140-character preview of each) | `jira-sync.mjs:221-227`, `preview()` at `:213-216` |
| Cross-story contract rows named in `consumes` | `scripts/check-contracts.mjs:146-190` |
| Prototype links found in the epic Feature Descriptions | `scripts/check-prototype.mjs` |

Everything else is invisible. The word "attachment" appears nowhere in `jira-sync.mjs`, `auto-sync.mjs`, the collector prompt, the sync skill, or the refine skill.

### Your two incidents, traced

**The updated sheet.** There are two cases and both lose the change.

- The sheet is a link (Google Sheets, SharePoint, Confluence). Editing it moves nothing in Jira. The probe compares only the issue `updated` time (`auto-sync/probe.md:6`, `auto-sync.mjs:204-224`), so the ticket is never read at all.
- The sheet is a Jira attachment that was re-uploaded. Jira moves `updated`, no hashed field explains it, and the diff raises a bare `ISSUE_UPDATED` (`jira-sync.mjs:604-609`). Auto-sync then treats a ticket whose only change is `ISSUE_UPDATED` as "a field no document uses (status, assignee or sprint)" and clears it without an agent (`auto-sync.mjs:448-457`, `:688`). Nothing reads the changelog to check that guess. In a manual run the agent sees "Review the ticket history" and is free to skip it.

**The unread replies.** Several weaknesses stack here. I cannot say which one bit you without a live read, so the plan closes all of them.

- The collector prompt asks for "comments" and says nothing about replies, pagination, or ordering (`jira-mcp-read.md:14`). Whether replies come back depends on the MCP call and on a small model's choice (`JIRA_CHECK_CLAUDE_MODEL` defaults to `haiku`, `jira-sync.mjs:83`).
- The comment list is retyped by that model, and `commentCount` is the length of the retyped list (`jira-sync.mjs:236`), never Jira's own count. A dropped comment cannot be noticed.
- New comments are found by time only: `updated` later than the baseline's newest comment (`jira-sync.mjs:574-577`).
- `/sync-ticket`'s preferred `ack` reads Jira again and stores whatever is there now as the baseline without diffing it (`jira-sync.mjs:813-829`). A reply posted while the sync session was open is absorbed into the baseline unread. A Mode 2 session with a grill can be open for an hour.
- Comment-only tickets go to a triage model that sees each comment's 140-character preview with no parent comment and no PO question text, only the count of open questions (`auto-sync.mjs:492-500`). A reply such as "Yes, go with B" reads as chatter without its parent. The unattended syncer is told the same: if the pending summaries look like chatter, ack and stop "without reading the other files" (`auto-sync/ticket-syncer.md:6`).

### Dependencies

Other agents tell you to sync because they read `dependsOn` and the briefs. The detectors do not. `dependsOn` is used by no detector (only `wiki-concepts.mjs` and `audit-jira-prose.mjs` read it). A dependency reaches the bell only when the consumer has a `consumes` entry and the provider's sync edited a `### Cross-story contracts` row. A prerequisite ticket that was never tech-specced, a Jira issue link, a parent epic comment, and a sibling's own Jira edit raise nothing on the dependent ticket.

### Why telling the agent what to look at works

When you name the sheet or the reply, you supply the one thing the system lacks: a record of what this ticket's documents were built from. That record should exist from refinement onwards.

## 2. Proposed fix: a source ledger and a coverage report

The agnostic part is that no new source type needs a new detector, a new manifest block, and a new bell category the way the prototype did. One list, one check, one report.

### 2.1 Source ledger (`manifest.sources`)

Every skill that reads something to produce or change a ticket document records it:

```json
{
  "id": "S3",
  "kind": "jira-attachment",
  "locator": "BS-3812 attachment 48211 (copy-matrix.xlsx)",
  "fingerprint": "size:48122|created:2026-11-20T09:14:00Z",
  "fingerprintBasis": "metadata",
  "readOn": "2026-11-21",
  "usedBy": ["brief.md#requirements", "agent-tech-spec.md#4"]
}
```

Kinds to start with: `jira-field`, `jira-comment`, `jira-attachment`, `jira-link` (issue links and `dependsOn`), `jira-ticket` (another ticket's fields and comments, including the parent epic's comments), `url` (sheet, Confluence page, Figma, anything linked from a watched field), `contract-row`, `prototype`. The last two already exist as `consumes` and `prototype`; they keep working and move into the ledger later, or never.

`usedBy` is what lets a sync stay surgical: a changed source names the sections to re-triage.

### 2.2 One checker, per-kind adapters, three answers

`scripts/check-sources.mjs check BS-XXXX` walks the ledger and gives each source one of three answers:

- `changed`: the fingerprint moved.
- `unchanged`: re-read and identical.
- `not-checked`: no adapter, no access, or the read failed. The reason is recorded.

A kind with no adapter is `not-checked`, never `unchanged`. That is the rule that makes the design safe to extend: adding a source type the system cannot read yet makes the gap visible instead of silent.

Adapters, cheapest first:

| Kind | Fingerprint | Notes |
| :--- | :--- | :--- |
| `jira-field` | existing normalized hash | Any field, by id, not five hard-coded ones |
| `jira-comment` | id, `updated`, hash of the full body, parent id | Plus Jira's own total, compared with the list length |
| `jira-attachment` | id, filename, size, created | Catches a re-upload. Content hash when the file can be downloaded |
| `jira-link`, `jira-ticket` | the linked ticket's `updated` and field hashes | Includes `dependsOn` and the epic's comments |
| `url` | Confluence version through the MCP; HTTP `ETag` or content hash where a plain fetch works | Google Sheets and SharePoint behind sign-in are `not-checked` until someone adds an adapter |

The discovery half is the same script: on each Jira read, list attachments, issue links, and URLs found in watched fields and comments. One that is not in the ledger is raised as `SOURCE_NOT_IN_LEDGER`, so a sheet attached after refinement is noticed the day it appears.

### 2.3 Coverage report replaces "nothing to sync"

`/sync-ticket` may say a ticket is up to date only when every ledger source is `unchanged`. Otherwise it prints the table, for example:

```
BS-3812: 7 sources. 5 unchanged, 1 changed, 1 not checked.
changed      S3  copy-matrix.xlsx (attachment re-uploaded 2026-12-01)  -> brief.md requirements, spec §4
not checked  S6  Google Sheet "Market copy" (needs sign-in; last read 2026-11-21)
```

A `not-checked` source that feeds a requirement row is a question to the developer in Mode 2 ("open it and tell me, or paste it"), and stays in the bell in Mode 3. This is the Fail Loud rule applied to detection.

### 2.4 Fixes to the existing Jira path

These are bugs on their own and do not wait for the ledger.

1. **Never clear `ISSUE_UPDATED` on a guess.** Read the changelog since the baseline. Clear only when every changed field is on an explicit ignore list (status, assignee, sprint, rank, fix version). Anything else, and anything unreadable, is `sync`.
2. **Comments by id, with the full body.** Store per-comment `{id, updated, bodyHash, parentId}` in the baseline. New means an id the baseline lacks; edited means a changed hash. Ask the collector for replies and every page, and fail the read when the list length differs from Jira's total.
3. **Ack what was read.** `ack` stores the state the sync actually processed (`pendingLive`), or diffs the fresh read first and refuses when it finds something new.
4. **Triage with context.** Give the triage model and the syncer the full comment, its parent, and the text of the open PO questions. A reply to a comment that was classified `sync`, or to a comment from the developer, is `sync`.
5. **A person asking is a signal.** In Mode 2, a clean detector result does not end the run. The agent re-reads the ledger sources directly and reports coverage.

### 2.5 Dependencies

`dependsOn` entries and Jira issue links become `jira-ticket` sources. When the upstream ticket changes, the dependent ticket gets a `DEPENDENCY_CHANGED` pending change naming the upstream ticket and what moved. I recommend heads-up strength, like the prototype alert: a contract row stays the only thing that stops `/implement-ticket`, because an upstream edit often changes nothing downstream.

## 3. Plan

| Step | What | Size |
| :--- | :--- | :--- |
| 0 | Live check: call the Atlassian MCP on one ticket with a reply and an attachment. Record what `listJiraIssueComments` returns for replies and paging, whether `getJiraIssue` returns `attachment`, `issuelinks` and the changelog, and whether attachment content can be fetched. Every later step depends on this. | Small |
| 1 | The five fixes in 2.4, each with a test in `jira-sync.test.mjs` or `auto-sync.test.mjs` (fixtures through `BROMPTON_TEST_MCP_JSON`). | Medium |
| 2 | `sources` in `manifest.schema.json`; `check-sources.mjs` with the Jira adapters, discovery, and the three answers; wired into `jira-sync.mjs check` and auto-sync the way `check-prototype.mjs` is. | Medium |
| 3 | Skills write the ledger: `/refine-story`, `/technical-analysis`, `/triage-bug`, `/sync-ticket`. Sync skill gets the coverage report and the Mode 2 direct re-read. `ticket-syncer.md` and the allowlist updated. Runs under `/evolve-workflow` because these are Layer 3 files. | Medium |
| 4 | Backfill: one agent pass per open ticket builds a ledger from the links and citations in `brief.md` and the live Jira read. Entries start without a fingerprint, so the first check reports them as `not-checked` until read. | Small per ticket |
| 5 | Dependencies (2.5) and the `url` adapters, starting with Confluence. Dashboard bell gets "Source changed" and "Source not checked" rows. | Medium |

Steps 1 and 2 are independent. Step 1 alone would have caught both incidents where the change was inside Jira; the linked-sheet case needs steps 2 and 5.

## 4. Decisions for you

1. Does a `not-checked` source that feeds a requirement stop `/implement-ticket`, or is it a heads-up? I recommend a stop only when the developer has never confirmed it, and a heads-up after they have looked once.
2. `DEPENDENCY_CHANGED`: heads-up (recommended) or stop.
3. External sheets behind sign-in: accept `not-checked` with a manual "I looked" confirmation, or have refinement snapshot the sheet into the ticket folder so later reads can diff it.
4. The Jira check runs on `haiku` and retypes text. Fix 2 adds a count check, which catches drops. Raising the model is a cost choice I have not measured.
