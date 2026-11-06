<!--
Written by /senior-review when the verdict holds a 🔴 BLOCKER, and read by /implement-ticket in its Review Fix Pass.
Dashboard contract: the "Review findings" tab renders this file as Markdown. No heading is parsed, so headings may change.
Keep one `### B<n>` section per blocker so /implement-ticket can report each one back by its ID.
-->
# `<TICKET-ID>`: Senior Review Findings (`review-findings.md`)

> **Scout output**: `/senior-review` wrote this file and changed no product code. Run `/implement-ticket <TICKET-ID>` to fix the blockers below on the existing feature branch, then run `/senior-review <TICKET-ID>` again.

- **Reviewed**: YYYY-MM-DD, `<repo>` diff on `feature/<TICKET-ID>-<short-kebab-slug>` against `origin/<branch>` @ `<commit-sha>`
- **Verdict**: 🔴 BLOCKED (`<n>` blockers, `<n>` nits)
- **Reviewers**: spec `<n>` findings, standards `<n>` findings, `<n>` dropped after the lines were opened

---

## 1. 🔴 Blockers

### B1: <One-line statement of what breaks>
- **Where**: `<path>:<line>`
- **Found by**: `spec` (`S<n>`), `standards` (`R<n>`), or `both`. A contradiction between the two reviewers is always fix kind `decision`.
- **What breaks**: <Who or what is affected, through which mechanism, and what the customer or system sees.>
- **Fix kind**: `code` (the spec already says what is right) or `decision` (a person decides; `/implement-ticket` stops and asks)
- **Spec reference**: <`agent-tech-spec.md` section or requirement ID, or "not covered by the spec">
- **Test that must catch it**: <Input, the value the spec requires, and the changed line the test must fail on when reverted.>

---

## 2. 🟡 Nits / Smells

- <Optional. `/implement-ticket` does not act on these unless the developer asks.>

---

## 3. 🟢 Verified Safe

- <Areas the review checked and found safe, so the next review can confirm them quickly.>

---

## 4. Fix Pass Log

<!-- /implement-ticket appends one line per blocker: `B1: fixed (test <name> red→green, mutant killed)` or `B1: waiting on decision (<question>)`. -->
