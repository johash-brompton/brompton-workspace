# Technical prose signals

Use this reference when reviewing Jira analysis, engineering handovers, or other factual technical prose. These signals prompt an editorial review; they are not proof that a person or model wrote the text.

## Structure

- **Reasoning continues after the answer.** Stop at the reasoning completion point: the first place where the reader has the decision, the reason, and the consequence. Delete later paragraphs that only restate them.
- **The document captions its evidence.** A list of files, systems, or acceptance criteria is not analysis until it explains what changes for the customer, the tester, or the implementation.
- **Colon-list elision hides the relationship.** Rewrite `The result: X, Y, Z` when the reader has to infer how those items cause the outcome.
- **A catalog sentence carries too much.** Split a sentence that contains several unrelated fields, markets, states, or sibling stories. Keep related cause and effect together.
- **The same context returns in several sections.** Explain a platform, fallback, or dependency once. Later sections should add a decision, boundary, or test rather than repeat the introduction.

## Sentences

- **Nominalisation hides the actor.** Prefer `QA checks`, `the page loads`, or `Product chooses` over `verification of`, `implementation of`, and `selection of`.
- **A shallow `-ing` clause claims significance.** Remove endings such as `highlighting`, `underscoring`, or `ensuring` unless they name a supported consequence.
- **The actor disappears.** Passive voice is acceptable when the actor is unknown or irrelevant. Otherwise name who edits, calls, checks, or sees the result.
- **The syntax repeats.** Three or more sentences or bullets with the same opening, length, and clause shape need revision unless the repetition is intentional.
- **The prose avoids simple verbs.** Prefer `is`, `has`, `uses`, and `calls` when `serves as`, `provides the ability to`, or `facilitates` adds no precision.

## Corpus signals

- **A non-contractual sentence appears unchanged in sibling stories.** Replace it with story-specific evidence or remove it. Fixed headings, legal wording, API contracts, and agreed requirement text may remain identical.
- **Every story reintroduces the same platform.** Define a platform only when understanding this story depends on it. A sibling-ticket reference can carry shared epic context.
- **QA instructions use a generated cadence.** Vary the grammatical opening naturally while keeping each action and expected result explicit.

## Rhythm

Sentence-length variation can reveal monotonous prose, but it is a review signal rather than a target. Technical writing may be regular because the subject requires it. Do not insert unusual vocabulary, fragments, idioms, semicolons, or dashes merely to increase “burstiness” or “perplexity.”

## Source and adaptation

This reference adapts concepts from Brylie Christopher Oxley's `ai-humanizer` references, especially `detection_indicators.md`, `metrics.md`, and `superficial_analysis.md`: https://github.com/brylie/agent-skills/tree/main/skills/ai-humanizer/references

The source repository is licensed under Apache License 2.0. This Brompton adaptation changes the guidance for factual engineering prose, adds cross-ticket repetition checks, and rejects authorship scoring and artificial unpredictability as quality goals.
