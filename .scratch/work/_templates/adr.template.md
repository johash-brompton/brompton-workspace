<!--
ADR template for .wiki/decisions/ADR-NNN-<slug>.md.
Number: scan .wiki/decisions/ for the highest ADR-NNN and add one. Register the ADR in .wiki/INDEX.md Layer 2D.

Admission test (all three must hold, otherwise do not write an ADR):
  1. Hard to reverse: undoing it later costs real rework, data migration, or a Product conversation.
  2. Surprising without context: a developer reading the code alone would likely "fix" it back.
  3. A real trade-off: at least one credible alternative was considered and rejected for a stated reason.
A decision that fails the test belongs in the ticket's brief.md, the domain page, or the glossary instead.

Status carries provenance. Name who decided and when, and say plainly when it is a developer scope call
rather than a Product confirmation. Provisional decisions say: PROVISIONAL (Pending PO confirmation on <TICKET-ID>).
Optional sections (Considered Options, Evidence) appear only when they add something the other sections do not.
Delete this comment block when filling the template, so the frontmatter below becomes the first lines of the file
(scripts/check-wiki-frontmatter.mjs checks it; status there is the wiki freshness state, not the decision status).
Write each ticket as a quoted wikilink, then run npm run wiki:concepts: it adds the systems and decisions lists
and the ticket notes the links point to.
-->
---
category: decision
repos:
  - <brompton-vsf | brompton-cornerstone | brompton-integrations>
verifiedCommit:
  - <repo>@<sha the cited lines were read on>
verifiedOn: <YYYY-MM-DD>
status: <current | provisional>
tickets:
  - "[[<TICKET-ID>]]"
aliases:
  - ADR-NNN
---
# ADR-NNN — <Decision in plain words, as a short sentence>

- **Status**: <Accepted by Product (<name>, <date>) | Developer scope, <date>. Not a Product confirmation. | PROVISIONAL (Pending PO confirmation on <TICKET-ID>) | Superseded by ADR-NNN>. <Whether it is on `origin/dev` yet: "Absent from `<repo>` `origin/dev` @ `<sha>`" or "In `<repo>` `origin/dev` @ `<sha>`".>
- **Ticket**: [<TICKET-ID>](https://brompton.atlassian.net/browse/<TICKET-ID>)
- **Parent**: [<EPIC-ID>](https://brompton.atlassian.net/browse/<EPIC-ID>) <or remove this line>
- **Build order**: <Which sibling tickets this depends on or unblocks, or remove this line.>

## Context

<What the code does today, cited as `<repo>` @ `<sha>` — `<path>:<lines>`, and what pressure forced a decision. Connected paragraphs: cause, mechanism, customer or system effect.>

## Decision

1. <What we will do, stated so a developer can check a diff against it.>

## Considered Options

<Optional. Each rejected alternative and the reason it lost.>

## Consequences

- <Tests, callers, sibling tickets, or invariants that change because of this decision.>

## Evidence

<Optional. Product answer (who, when, where it is recorded) and the code SHAs read.>
