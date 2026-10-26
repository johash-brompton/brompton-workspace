# Jira Technical Analysis quality standard

Use this reference for narrative inside the copy-ready Jira Technical Analysis fence. The fixed tier headings and metadata remain governed by `brompton-overrides.md`.

## Reader order

The shared audience is Product, Delivery, QA, and Development. Write in this order:

1. What changes for the customer or editor.
2. Why the current system needs this work.
3. Where the change belongs, in customer-facing language.
4. What must remain unchanged.
5. What QA can do and what result QA should see.
6. Why the estimate is proportionate, in one plain-English sentence.

Do not make the reader cross-reference the agent specification to understand the Jira fence.

## Context budget

- Define a Brompton platform or supplier only when its role changes the decision or test.
- Define it once in the fence. Do not repeat the definition in later sections.
- Refer to a sibling ticket only when it owns a prerequisite or an agreed shared behaviour.
- Do not retell the epic. State the slice this story owns.
- Do not include source paths, component names, state keys, line numbers, or internal configuration namespaces. Put those in `agent-tech-spec.md`.

## Section test

Every paragraph or bullet must add at least one of:

- a customer or editor outcome;
- a causal mechanism needed to understand that outcome;
- a product decision or explicit assumption;
- a platform or market limit;
- a regression boundary;
- a QA action and expected result;
- an effort reason.

Delete a sentence that only announces, labels, or repeats one of those items.

## Repetition test

Compare the draft with Jira analyses for sibling stories. Fixed headings and contractual wording are exempt. A repeated explanatory sentence fails unless the same wording is necessary for accuracy. Rewrite with story-specific evidence or remove it; do not create a bank of interchangeable boilerplate.

Examples that usually need a story-specific rewrite:

- generic code-only disclaimers;
- `There is no open assumption` followed by a restatement of the ticket;
- repeated Bloomreach, Randem Retail, or UK-English explanations;
- identical QA bullet openings;
- factor-by-factor sizing arithmetic inside the Jira fence.

## Tone

Use direct, neutral colleague language. Prefer active verbs and concrete nouns. Keep genuine uncertainty and feasibility limits. Avoid sales language, forced warmth, idioms, metaphors, dramatic fragments, and attempts to sound unpredictable.

## Cold-read questions

- Can Product identify the outcome and any decision without reading implementation detail?
- Can QA turn each check into an action and expected result?
- Can Development see the boundary without opening a wall of file paths?
- Does each section earn its space?
- Would removing any repeated paragraph lose a fact?
