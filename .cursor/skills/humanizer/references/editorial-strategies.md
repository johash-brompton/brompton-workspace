# Editorial strategies for technical prose

Use this reference after the factual draft exists. Edit in this order so sentence polish does not preserve a weak structure.

## 1. Preserve the evidence

Keep every supported requirement, code fact, limitation, recommendation, number, citation, and uncertainty marker. Do not blend ticket wording, verified implementation evidence, and a provisional recommendation into one paragraph.

## 2. Find the reader's decision

Write down the one thing this section must help its reader understand or do. Lead with that outcome. Keep only the background that changes whether a Product Owner, tester, or developer agrees with it.

## 3. Stop at the reasoning completion point

Find the sentence where the decision, mechanism, and consequence are complete. Remove later restatements, “in other words” paragraphs, repeated exclusions, and second conclusions. A new paragraph stays only when it adds evidence, a boundary, or an action.

## 4. Restore actors and verbs

- Change `the implementation of the fallback` to `the page uses the fallback`.
- Change `verification of the empty state` to `QA triggers the empty state and sees...`.
- Change `configuration is required` to the named editor or system when the evidence identifies one.

Use passive voice when the actor is genuinely unknown or immaterial. The Jira Technical Analysis change bullets use the house modal passive ("can be removed", "will have to be registered"), because the actor is always the developer; leave them as they are.

## 5. Repair the paragraph, not isolated words

Move cause before mechanism and customer effect. Merge short sentences that split one thought. Split catalog sentences that hold unrelated facts. Remove a platform definition when the story is understandable without it.

## 6. Check rhythm without performing it

Read the paragraph aloud. Vary sentence length when the ideas have different weight. Do not force a punchy fragment, idiom, metaphor, semicolon, parenthesis, or rare word to make the prose seem human.

## 7. Compare with sibling documents

Search related Jira analyses for exact and near-identical sentences. Keep repeated contractual wording. For repeated explanatory prose, choose one of three fixes:

1. Delete it because the reader already has the context.
2. Replace it with the evidence specific to this story.
3. Point to the sibling decision that owns the shared behaviour.

Do not rotate boilerplate through synonyms. That hides repetition without improving the explanation.

## 8. Verify the final

Confirm that the edit preserved meaning, reduced reader effort, and left each section with one job. A sentence should contribute a decision, mechanism, customer effect, regression boundary, or test result.

## Source and adaptation

This reference adapts structural editing ideas from Brylie Christopher Oxley's `humanization_strategies.md`: https://github.com/brylie/agent-skills/blob/main/skills/ai-humanizer/references/humanization_strategies.md

The source repository is licensed under Apache License 2.0. This version changes the order for evidence-bound engineering documents and excludes forced idioms, visceral wording, punctuation injection, and deliberate perplexity.
