# Token efficiency research: three articles

Fetched 2026-12-11 with WebFetch. Bullets are paraphrased. Fetch summaries were produced by a small model, so treat figures as the article's own claims, not verified measurements.

## 1. Google Cloud: "Guide to AI tokenomics: eleven principles for token-efficient software engineering"

- URL: https://cloud.google.com/blog/topics/developers-practitioners/guide-to-ai-tokenomics-eleven-principles-for-token-efficient-software-engineering
- Fetch: worked. Full article body read.
- Start with a mid-tier default model and escalate to a larger model or higher reasoning only when a task fails, takes too many hops, or needs real design work.
- Package recurring workflows, test rules and environment facts as skill files with scripts, so prompts stay short and the agent does not re-search docs or re-inspect the environment each time.
- Have the agent build small local tools for repeated chores and run read-only commands to learn the codebase before editing, which avoids long trial-and-error loops.
- Delegate output-heavy research or separate frontend and backend work to sub-agents, then keep only their final results, not their full transcripts.
- Split planning and execution into separate sessions: a long-context planning session writes a plan, and a clean session executes it. Commit artifacts often so a fresh session can restart from disk.
- Run cheap local checks (build, unit, functional tests) first and save costly browser smoke tests for milestone end.
- When the agent drifts, undo or revert rather than stacking corrective prompts, which the article says pollute the context.
- Point the agent at exact files, sections or errors instead of open-ended searching. Precise inline annotations work well.
- When the same correction recurs, move it into the standing rules file or the skill, so it persists without re-prompting.
- Supervisor or autonomous loops that scan for work can burn the whole budget. Set hard limits and stop conditions, and prefer event-driven wakeups over polling.
- Start a new chat for each new topic, and stay in one chat only while the topic is unchanged.
- Numbers: none given. The article has no token counts or percentages.
- Cheaper models for simple steps: not stated directly. It recommends a balanced default plus escalation, and mentions a tiered approach without naming the tiers.

## 2. ml.ai: "Token optimization techniques"

- URL: https://ml.ai/blog/token-optimization-techniques
- Fetch: worked. Full article read. It is a vendor blog, and some figures are the vendor's own claims.
- Prefix caching: keep the static part of the prompt at the front. Cached reads cost about 10% of base input on most Anthropic and Gemini models. Risk: a variable token near the top breaks the match, and cache writes carry a premium (1.25x on Anthropic's 5-minute tier), so prefixes read only once or twice can cost more.
- Batch and off-peak APIs: about 50% off for non-interactive work with up to 24-hour turnaround. Suits offline evals and bulk agent runs, not anything a person waits on.
- Routing before the call: a classifier or rules send each request to the cheapest model likely to handle it. RouteLLM is cited at 35% to 85% cost cuts with about 95% of GPT-4 quality. Risk: misrouted hard requests give wrong answers and cost a retry.
- Cascade with a validation gate: try the cheap model first and escalate only when a check fails. FrugalGPT is cited at up to 98% savings at matched quality. The gate must be deterministic (schema, compile, tests) to work well; cascades lose money when most traffic is hard.
- Per-call reasoning budget: high effort for planning and hard debugging, low effort for renames, formatting and commit messages. Reasoning tokens bill as output.
- Tools as code (selective loading): load tool schemas on demand instead of every turn. Anthropic is cited at a drop from 150,000 to 2,000 tokens (98.7%) for one MCP workflow. ML.ai claims about 1,700 tokens saved per turn (vendor claim). Scoping MCP servers per agent is a smaller version.
- Prune tool results to the needed fields before they enter context. Minified JSON saved about a third in one benchmark (TOON), tabular formats more. The article says accuracy differences were within noise.
- One task per context window: start fresh per phase so research does not ride into implementation. Cited: 60% to 70% of always-loaded enterprise prompt tokens do not change answers, and one cleanup pass cut input by 56%. Quality can degrade past roughly half a full window.
- Subagents for exploration: a subagent returns only a summary. Risk: multi-agent systems use roughly 15x chat tokens, so the article treats this as worth it only for high-value tasks. Split subagents by capability (read-only, bounded write, plan-only).
- Compaction: summarize history at a threshold. Risk cited: a default summarizer fabricated 14 of 18 identifiers while sounding confident. Mitigate by compacting at phase boundaries, keeping identifiers in a structured scratchpad, and measuring tool calls after compaction. Mid-context edits also invalidate the cache from that point.
- Semantic caching: reuse answers for similar queries via embeddings. GPTCache is cited at 87.6% hits on paraphrases but 49.1% on a mixed set, with a 4.5% false-hit rate. Best for repetitive, low-stakes traffic.
- Replace model calls with code or small models: a cross-encoder reranker with thresholds replaced an LLM judge in one PropTech case, sending only ambiguous cases to the LLM. Reducing embedding size from 1,024 to 768 showed no measurable loss in that case.
- Cap and shape output: set max_tokens, use structured output, keep always-on instructions brief. A long style guide costs context on every call.
- Prompt compression (LLMLingua family): a small model drops low-value tokens. Up to 20x is cited on benchmark corpora. Ranks last: it adds a model to the critical path and is a poor fix for a wasteful prompt.
- Cheaper models for simple steps: yes. The routing, cascade and reranker techniques are the main mechanisms.

## 3. GitHub Docs: "Optimize AI usage" (Copilot tutorial)

- URL: https://docs.github.com/en/copilot/tutorials/optimize-ai-usage
- Fetch: worked. Full page read. The page notes a time-limited 30% model-cost discount on paid plans under Copilot Fusion through 2026-12-31.
- Match model tier to task: reasoning models for architecture and hard debugging, mid-tier once the plan is clear, light models for refactors, formatting and docs. Risk: reasoning models can overthink execution work and make unneeded changes.
- Set reasoning effort deliberately: keep the default and raise it only for hard problems.
- Copilot Fusion as default: it picks single or multi-model execution by task and effort level (Standard, High, Max). Reviewer models get only the context they need.
- Run subagents on cheaper models: they have their own sessions and do not inherit main history, so a light model is often enough and the main cache is undisturbed.
- Write clear prompts: define the task, supply relevant files, logs and errors up front, and state a stop condition. Fewer retries and less scope drift.
- Start new conversations when switching problems, because long threads resend full history every request.
- Compact long CLI sessions with a compact command (optionally topic-focused) and check usage with a context command. Compaction does not guarantee cache reuse.
- Keep a project map (AGENTS.md or copilot-instructions.md) so agents do not read many files to orient.
- Enable only needed tools: large toolsets add context on every request.
- Preserve the cache: avoid switching models, reasoning settings or tools mid-session, and avoid long pauses. Cached input is about 10% of normal price, and some caches expire within minutes.
- Session credit limits: a soft cap stops the agent cleanly and lets you continue or raise it.
- Research, plan, implement in separate sessions, using a strong model to plan and a cheaper one to implement.
- Use the chronicle insight commands (tips, cost-tips) to find waste.
- Encode recurring learnings in instruction files; keep those files short and specific, with real commands and pitfalls.
- Deterministic guardrails (unit tests, linters, security scans) as pass/fail feedback reduce retries and compounding errors, at a small up-front token cost.
- Monitor the usage dashboard and budgets, or move to a larger allowance if limits are hit often.
- Numbers: about 10% cached input price; 30% model-cost discount on paid plans through 2026; cache expiry within minutes. No other measurements.
- Cheaper models for simple steps: yes, for routine, well-scoped changes and for subagents.

---

## Synthesis

### (a) Distinct token-saving techniques named across the three articles

1. Model right-sizing (mid-tier default, escalate on failure): cuts price per step; risk is weaker output that needs a retry.
2. Model routing before the call: classifier sends easy requests to small models; risk is misrouting hard work.
3. Cascade with validation gate: cheap model first, escalate on failure; risk is a weak gate, which makes cascades lose money when most traffic is hard.
4. Reasoning-effort budget per step: less hidden output tokens on mechanical steps; risk is shallow reasoning on hard steps.
5. Prefix caching (stable prompt first): cached reads at about 10% of input; risk is cache breaks from early variable text, and write premiums.
6. Cache preservation within a session (no mid-session model, tool or reasoning changes; avoid long pauses): keeps cache hits; risk is cache expiry after idle time.
7. Batch and off-peak processing: about 50% off; risk is latency, so only for non-interactive work.
8. Semantic caching: reuses answers for similar queries; risk is false hits and lookup cost.
9. Replace LLM calls with code or small models (rules, rerankers, lookup tables): cheap deterministic steps; risk is lower quality on ambiguous cases.
10. Selective tool loading (tools as code, scoping MCP servers): removes unused schemas from every turn; risk is the agent lacking a tool it needs.
11. Pruning tool results to needed fields: smaller tool outputs; risk is dropping a field the agent later needs.
12. One task per context window / new session per topic or phase: stops irrelevant history from riding along; risk is losing context that the new session must re-learn.
13. Planning and execution split across sessions with a written plan on disk: lets execution start clean; risk is plan drift and the cost of checkpoints.
14. Compaction at phase boundaries: shrinks long history; risk is fabricated identifiers and cache invalidation.
15. Subagent delegation with summary-only returns: keeps exploration out of the main window; risk is high total token cost (about 15x chat, per the article).
16. Subagents on cheaper models: narrow tasks on a light model; risk is weaker results on anything non-trivial.
17. Project map and standing instructions (AGENTS.md, copilot-instructions): reduces exploration; risk is staleness and a growing always-on cost.
18. Keep instructions short and specific: less per-call overhead; risk is missing conventions.
19. Output caps (max_tokens) and structured output: limits output spend; risk is truncated answers.
20. Prompt compression with a small model: cuts long prompts; risk is extra model in the critical path and information loss.
21. Specific, precise prompts with files, errors and stop conditions: fewer retries and less exploration; risk is little (the article notes a clear but misspelled prompt beats a vague one).
22. Undo or revert on drift instead of stacking corrections: keeps the context clean; risk is losing work the undo removes.
23. Deterministic verification first (unit, lint, build), browser tests last: cheaper failure feedback; risk is slightly more up-front tokens.
24. Event-driven wakeups instead of polling loops, with hard stop limits: prevents runaway autonomous spend; risk is missed events if wakeups are misconfigured.
25. Session credit or budget caps and usage monitoring: visibility and a hard ceiling; risk is a soft cap that can be lifted.
26. Usage analysis commands (tips, cost-tips) to find waste: targets fixes; risk is none stated.
27. Turning repeated corrections into standing rules or skills: stops re-prompting; risk is rule bloat.

### (b) Aimed specifically at agents or multi-agent setups

- Subagent delegation with summary-only returns, and the cost warning (about 15x chat tokens for multi-agent work).
- Subagents on cheaper models, since they do not inherit main history and leave the main cache alone.
- Subagent splitting by capability (read-only, bounded write, plan-only).
- Reviewer models that get only the context they need (Copilot Fusion).
- Plan-then-implement in separate sessions with a written plan on disk; commit artifacts for restart.
- Selective tool loading and MCP scoping, which the articles tie to agents with many tools.
- Supervisor or autonomous loops: hard limits, stop conditions, event-driven wakeups.
- Compaction risks specific to long-running agents (fabricated identifiers, cache invalidation after mid-context edits).
- Project map and standing instructions files, which cut exploration turns.
- Undo on drift and deterministic guardrails as agent feedback.

### (c) Numbers and measurements given (all are article or vendor claims, not verified here)

- Cached input about 10% of base price (ml.ai and GitHub). Anthropic 5-minute cache writes at 1.25x (ml.ai).
- Batch or off-peak about 50% off (ml.ai); DeepSeek off-peak half price (ml.ai).
- RouteLLM: 35% to 85% cost cut with about 95% of GPT-4 performance (ml.ai, citing RouteLLM).
- FrugalGPT: up to 98% cost reduction at matched performance (ml.ai, citing FrugalGPT).
- Tools-as-code: 150,000 to 2,000 tokens (98.7%) for one MCP workflow (ml.ai, citing Anthropic); about 1,700 tokens per turn (ml.ai vendor claim).
- Minified JSON about one-third fewer tokens (TOON benchmark, ml.ai).
- 60% to 70% of always-loaded enterprise prompt tokens do not change answers; one cleanup cut input 56% (ml.ai).
- Multi-agent about 15x chat tokens (ml.ai).
- GPTCache: 87.6% hit rate on paraphrases, 49.1% on a mixed set, 4.5% false hits (ml.ai, citing GPTCache).
- Compaction test: 14 of 18 identifiers fabricated by a default summarizer (ml.ai).
- Embedding size 1,024 to 768 with no measurable relevance loss in one case (ml.ai).
- Up to 20x prompt compression on benchmark corpora (ml.ai, LLMLingua family).
- Copilot Fusion: 30% model-cost discount on paid plans through 2026-12-31 (GitHub, time-limited).
- Quality degradation past roughly half a full context window (ml.ai).
- Google article: no numbers.

### (d) Cheaper models for simple steps

- Google: start with a balanced model and escalate only on failure; no explicit cheap-model routing.
- ml.ai: routing, cascades and small rerankers are the main ways to send simple steps to cheap models; prompt compression also uses a small model.
- GitHub: explicit. Use lighter models for refactors, formatting and docs; use cheaper models for implementation after planning; run subagents on cheaper models.
- Shared caution across sources: cheap models fail on hard or ambiguous work, so pair them with a deterministic check and escalate on failure.
