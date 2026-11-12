I rewrote the BS-3803 Jira fence and saved it as `jira-tech-analysis.md`. The headings, the bold symbols, the italic route, **Open choice** and the `BS-3429 (5.5 SP — store finder map rebuild)` sizing string are all unchanged.

- I removed the opening sentence and the `---` divider. The template only allows them when no change is needed, and the sentence was sales copy. Its one real fact, that the story adds a test-ride filter, now sits in the sub-bullet under the "Currently" bullet, so that bullet carries its change.
- The sub-bullets now state the point and nothing else: the default stays false, so existing callers are unaffected, and caching could improve performance.

Two things I didn't fix because they need facts the draft doesn't have:
- The Randem Retail **Open choice** doesn't say what to build if nobody replies. The house format needs that default before you paste.
- The **Dev Total SPs** line is still inside the fence. The template puts sizing below the fence, so you may want to drop it from the Jira paste.

Humanizer: jira-tech-analysis.md sections opening sentence, composables/useStoreFinder/helpers/index.ts, Randem Retail, Dev Total SPs, 12 tells removed (§1, §3, §4, §6, §8, §9, §12, §15, §16)
