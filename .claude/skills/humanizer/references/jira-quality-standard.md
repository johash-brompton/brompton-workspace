# Jira Technical Analysis quality standard

Use this reference for the copy-ready Jira Technical Analysis fence. The house-format headings and labels remain governed by `brompton-overrides.md` and `jira-tech-analysis.template.md`, whose example is the engineering manager's sample.

## Reader order

The field is read by Product, Delivery, QA, and Development, and a developer pastes it straight into Jira. Write in this order:

1. One section per external system this story changes, such as Bloomreach.
2. One section per repository file this story changes, with the path as the heading: source files, config, new pages, styles, then tests.
3. In the first section, a first bullet naming the ticket that must merge first, when `manifest.dependsOn` lists one.
4. Nested bullets only for the change paired with a "Currently" bullet, an edge case, or an exact value.

No opening paragraph and no divider, unless the finding is that no change is needed or the analysis reports current behaviour. Do not make the reader open `agent-tech-spec.md` to find the file list. The agent spec still holds the test matrix and the story-point breakdown stays below the fence.

## Current state versus change

Every top-level bullet names a change: something that can be, should be, or will have to be added, moved, passed, or removed. Current state appears only when the change depends on it, starts with "Currently", and carries its change in the same bullet (", so ...") or in a sub-bullet. Everything this story leaves alone goes in one bullet per file ("... will have to be maintained as-is"). Rationale, comparisons with other pages, and a sibling's scope stay in `agent-tech-spec.md`.

## Context budget

- Define a Brompton platform or supplier only when its role changes the edit.
- Define it once. Do not repeat the definition in later sections.
- Refer to a sibling ticket only when it owns a prerequisite or fills a slot this story adds, in one clause.
- Do not retell the epic. State the slice this story owns.
- Include the line number inline in the bullet that changes it. Never cite a line this story does not change.
- A field list may stay as names and types.

## Section test

Every section must name one external system or one repository path, and it must contain at least one bullet. Delete `### Files`, `### Notes`, `### Implementation`, and any section this story does not change.

An unresolved choice uses **Open choice**. A choice the analysis is already using uses **Assumption**. Either label says what the implementation should do if nobody replies. Two competing edits without one of those labels fail the audit.

## Repetition test

Compare the draft with Jira analyses for sibling stories. Fixed headings and contractual wording are exempt. A repeated explanatory sentence fails unless the same wording is necessary for accuracy. Rewrite with story-specific evidence or remove it; do not create a bank of interchangeable boilerplate.

Examples that usually need a story-specific rewrite:

- a generic disclaimer that no content system changes;
- the same Bloomreach or Randem Retail explanation copied from a sibling;
- factor-by-factor sizing arithmetic inside the Jira fence.

## Tone

Use the house modal voice from the manager's sample: "can be called", "should be moved", "will have to be registered". Repeated "Currently" and "The ... can be" openers are the house cadence. Use one name per thing, from the **Names** line, and never alternate (not hero, banner, and picture for one element). Bold symbols and components, italicise routes and composables. Keep genuine uncertainty on an **Open choice** or **Assumption** line. Avoid sales language, forced warmth, idioms, metaphors, and dramatic fragments.

## Cold-read questions

- Can a developer who has not seen the ticket discussion find the file, the symbol, and the line they need to edit?
- Does every "Currently" bullet say what changes because of it?
- Is every open choice labelled, with a default if nobody replies?
- Does each section earn its space, with at most one keep-as-is bullet?
- Would removing any repeated paragraph lose a fact?
