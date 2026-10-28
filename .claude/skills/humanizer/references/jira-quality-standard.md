# Jira Technical Analysis quality standard

Use this reference for the copy-ready Jira Technical Analysis fence. The house-format headings and labels remain governed by `brompton-overrides.md` and `jira-tech-analysis.template.md`.

## Reader order

The field is read by Product, Delivery, QA, and Development, and a developer pastes it straight into Jira. Write in this order:

1. One or two sentences with the recommended change, or with what the code does today when that is the finding.
2. A `---` divider.
3. One section per external system this story changes, such as Bloomreach.
4. One section per repository file this story changes, with the path as the heading.
5. Nested bullets for the detail that belongs to the bullet above.

Do not make the reader open `agent-tech-spec.md` to find the file list. The agent spec still holds the test matrix and the story-point breakdown stays below the fence.

## Context budget

- Define a Brompton platform or supplier only when its role changes the edit.
- Define it once. Do not repeat the definition in later sections.
- Refer to a sibling ticket only when it owns a prerequisite or an agreed shared behaviour.
- Do not retell the epic. State the slice this story owns.
- Include the repository-relative path, the symbol, and the useful line number in the section that changes them.
- A field list may stay as names and types. An explanatory bullet still says who acts and what results; a short sentence is fine.

## Section test

Every section after the divider must name one external system or one repository path, and it must contain at least one bullet. Delete `### Files`, `### Notes`, `### Implementation`, and any section this story does not change.

An unresolved choice uses **Open choice**. A choice the analysis is already using uses **Assumption**. Either label says what the implementation should do if nobody replies. Two competing edits without one of those labels fail the audit.

## Repetition test

Compare the draft with Jira analyses for sibling stories. Fixed headings and contractual wording are exempt. A repeated explanatory sentence fails unless the same wording is necessary for accuracy. Rewrite with story-specific evidence or remove it; do not create a bank of interchangeable boilerplate.

Examples that usually need a story-specific rewrite:

- a generic disclaimer that no content system changes;
- the same Bloomreach or Randem Retail explanation copied from a sibling;
- identical bullet openings;
- factor-by-factor sizing arithmetic inside the Jira fence.

## Tone

Use direct, neutral colleague language. Prefer active verbs and concrete nouns. Keep genuine uncertainty on an **Open choice** or **Assumption** line. Avoid sales language, forced warmth, idioms, metaphors, dramatic fragments, and attempts to sound unpredictable.

## Cold-read questions

- Can Product identify the recommendation without reading the file bullets?
- Can a developer find the file, the symbol, and the line they need to edit?
- Is every open choice labelled, with a default if nobody replies?
- Does each section earn its space?
- Would removing any repeated paragraph lose a fact?
