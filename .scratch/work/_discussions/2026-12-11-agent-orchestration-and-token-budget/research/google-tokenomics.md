---
question: What are the eleven principles in Google Cloud's "Guide to AI Tokenomics" for token-efficient software engineering (names, action, reason, risk or number)?
answeredOn: 2026-12-11
confidence: medium
---

## Answer
The page (published July 17, 2026) lists eleven principles, below by the page's own names. It gives no benchmarks, percentages, prices or latency figures. Only one principle cites a source. Reasons are often implied rather than stated. Caveat: the page was read through a fetch tool that summarises with a small model, so the wording is not verbatim. I could not read the raw HTML, and the account below is a paraphrase.

## Evidence
1. Start with a balanced model - begin with the default Gemini 3.5 Flash at Medium reasoning. Move to a larger model or higher reasoning only if a task fails, takes too many hops, or needs complex design. Reason: implied (match capability to task). No source.
2. Use skills from the beginning - stop restating workflow, testing rules and environment in every prompt. Package them as SKILL.md files plus scripts. Reason: prompts stay clean and the agent stops searching online docs or inspecting code and environment. No source.
3. Automate with scripts and CLI tools - have the agent build local tools for repeated chores, use official CLIs for setup, lint and test, and run read-only commands to study the codebase before coding. Reason: avoids long trial-and-error loops. No source.
4. Delegate output-heavy tasks - send deep research or separate frontend/backend work to sub-agents and reconcile only their final results. Reason: implied (you skip reading the full trajectory). No source.
5. Divide and conquer - a high-reasoning, long-context session (the "Elephant") writes a detailed plan (the "Goldfish"). Run the plan in a clean, low-token session and checkpoint with commits or artifacts. Reason: you can restart clean when context fills. Cites David Rensin, "Elephants, Goldfish and the New Golden Age of Software Engineering" (linked on research.google). This is the only principle with a cited source.
6. Shift verification left - run local builds, unit and functional tests early. Keep the expensive browser smoke test for just before handoff. Reason: keeps costly verification loops to the end of a milestone. No source.
7. Undo when adrift - if the agent drifts and you know the fix, use Undo or revert files instead of stacking corrective prompts. Risk: corrective prompts on a broken state "poison the context". No source.
8. Be specific with context - name the exact file, section or error. Inline comments are suggested (example annotation: "SHOULD BE X, NOT Y, FIX THIS"). Reason: a clear instruction beats a polished broad one and avoids open-ended search (the page mentions a "10k log"; "10k" is unexplained, no unit given). A link to antigravity.google/docs/artifact-review covers inline comments only.
9. Iterate on rules - when you keep correcting the same behaviour, update AGENTS.md or the skill instead of re-prompting. Reason: the fix persists. No source.
10. Avoid uncontrolled loops - set strict limits and stop conditions on supervisor loops. Use event-driven wakeups instead of polling. Risk: loops can burn the entire token budget. High autonomy needs tighter guardrails and better evaluations. No source.
11. Start new sessions for each new topic - stay in one chat for one topic and open a new chat when the topic changes. Reason: the agent answers better with fewer tokens when it pulls in only the context it needs. No source.

Intro: no numbers. It names context bloat as raising latency, causing forgetting or hallucination, adding cost and diverting attention. Conclusion: says tokens are not infinite and a tiered approach balances speed, quality and spend. No source.

All numeric items on the page: "eleven/11", "Gemini 3.5 Flash" (model name), "10k" (above), publication date July 17, 2026.

## Unknowns and follow-ups
- Verbatim wording not verified (fetch tool summarised). Re-check any principle before quoting it.
- Principle 1 and 8 numbers/units: not explained. Whether any further figures sit in images or code blocks: unknown.
- The Rensin paper was not fetched, so its content is unknown.
