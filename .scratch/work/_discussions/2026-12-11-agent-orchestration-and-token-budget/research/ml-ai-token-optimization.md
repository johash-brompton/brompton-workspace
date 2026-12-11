---
question: Which token optimization techniques does https://ml.ai/blog/token-optimization-techniques describe, how does each save tokens, what trade-offs does it name, and which figures does it give with their sourcing?
answeredOn: 2026-12-11
confidence: medium
---

## Answer
The page lists 14 techniques (prefix caching, batch/off-peak, routing, cascades, reasoning-effort budgets, one task per window, pruning tool results, tools as code, subagents, compaction, semantic caching, code/small models instead of an LLM, output caps, prompt compression). It is published by a vendor (ML.ai) that sells a product it recommends. Many figures come from YouTube talks, unlinked reports or the page's own arithmetic. Only some link to papers or vendor docs. Fetched via a summarising fetch tool, not raw text, so exact wording of numbers is the tool's rendering of the page (medium confidence); two Anthropic figures were re-checked at source and matched.

## Evidence
Context and multi-agent cost
- Every turn resends full history, so cost compounds (page citing a Microsoft architect's GitHub Copilot talk, YouTube link).
- Agents use roughly 4x chat tokens, multi-agent roughly 15x; cites Anthropic multi-agent research post. I opened https://www.anthropic.com/engineering/multi-agent-research-system: it gives about 4x (agent) and 15x (multi-agent) from the authors' internal data, and says it only pays for high-value tasks, and that most coding tasks fit poorly. MATCHED.
- Cost formula ET = m x (1.0 I + 0.1 C + 4.0 O): output 4x input, cache reads 0.1x. Source "GitHub's own cost model", no URL.
- Long-context degradation: Chroma report (18 models, 194,480 calls, no URL); NoLiMa arXiv 2502.05167 (11 of 13 models below 50% of baseline at 32K; GPT-4o 99.3% to 69.7%); RULER arXiv 2404.06654 (half of 17 models satisfactory at 32K); Lost in the Middle (TACL link; GPT-3.5-Turbo drops over 20 points, below 56.1% closed-book). Papers cited, not opened by me.

Techniques (page's figures, sourcing, trade-offs)
1. Prefix caching: reuse identical prefixes. Reads about 0.1x on most Anthropic models (0.05x/0.025x on some); OpenAI "up to 95%"; Gemini 10%; DeepSeek about 2-3% of miss price. Provider docs named, only Gemini pricing linked. Page's own claim: 4-hour implementation. Risks: minimum lengths (512-4,096 Anthropic; 1,024 OpenAI; 2,048/4,096 Gemini); Anthropic 5-minute write 1.25x so reads must repeat about twice to break even (page's calculation); Gemini storage $0.50/M tokens/hour; any early variable token breaks the match.
2. Batch/off-peak: 50% discount at OpenAI, Anthropic, Gemini (URLs for OpenAI and Gemini); DeepSeek off-peak half price (no URL). 24h turnaround; Anthropic cache hits best-effort in batch; not interactive.
3. Model routing: RouteLLM (lmsys): over 85% cost cut on MT Bench, 45% MMLU, 35% GSM8K at 95% of GPT-4 performance. Flagship vs small price gap about 24x (Toller talk). Risk: misrouted hard tasks fail and retry.
4. Cascade with validation: FrugalGPT arXiv 2305.05176, up to 98% cost reduction or 4% accuracy gain at equal cost. Needs reliable validator; loses money if most traffic is hard.
5. Reasoning-effort budget: no measured saving; GitHub auto-model selection 10% discount (via talk).
6. One task per window: page/talk claims 60-70% of always-loaded tokens uninformative; a cleanup pass cut input 56%, time-to-first-token 41%, re-asks about 30% (YouTube link). Recency bias past about 50% window use.
7. Prune tool results: TOON benchmark (GitHub, o200k_base): pretty JSON 4,308 tokens, YAML 3,487, compact JSON 2,892; CSV 47,153 vs pretty JSON 127,061 for 100 records. No figure for the PropTech case. Accuracy differences within confidence intervals.
8. Tools as code: Anthropic says token use falls from 150,000 to 2,000 (98.7%). I opened https://www.anthropic.com/engineering/code-execution-with-mcp: MATCHED, and it is one Google Drive-to-Salesforce example. ML.ai's own about 1,700 tokens/turn is a vendor-reported claim.
9. Subagents: isolate exploration, return a summary. Cites Anthropic that subagents may use tens of thousands of tokens and return a condensed result; multi-agent about 15x. Only worthwhile for high-value tasks.
10. Compaction: summarise at a fill threshold. No token saving figure. Independent test (YouTube, described by page): by the third summary 14 of 18 seal codes fabricated; recovery rereads hid a cost regression; self-editing used about 2x tokens in one run and only 10% of prompt came from cache in another. Risks: fabricated identifiers, hidden recovery costs, cache invalidation.
11. Semantic caching: GPTCache (ACL): 87.6% hit rate with 4.5% false hits on paraphrases; 49.1% on mixed queries; hit latency 0.17-0.20s vs about 3s. Authors say hit rates do not exceed 90%. Risks: lookup cost, false hits, threshold tuning.
12. Code or small models instead of LLM: PropTech reranker "one of the biggest" savings, no figure; embeddings 1,024 to 768 dims with no measured relevance loss (page claim).
13. Cap and shape output: no savings figure; output 4x weight (GitHub model); always-on instruction files add input cost.
14. Prompt compression: LLMLingua arXiv 2310.05736 up to 20x with little loss; LongLLMLingua 94.0% cost cut on LooGLE (no link beside claim), latency 1.4-2.6x (arXiv 2310.06839); LLMLingua-2 latency 1.6-2.9x (arXiv 2403.12968). Extra model in the critical path; may not match your prompts.

Other
- Compounding errors: 99% per step over 50 steps gives about 61%; 95% gives about 8% (Toller; arithmetic checks).
- GitHub savings: 62% (109 runs), 59%, 43%, 37% (8 runs), 19% (12 runs); one check 5% worse. "GitHub's method", no URL.
- Maturity: at $20/month a 50% saving is not worth an engineer's week (Toller).
- Vendor product claims: context meter amber 65%, red 85%; attachments capped 50 KB/2,000 lines/2,000 chars per line; five-level effort dial; code mode about 1,700 tokens/turn (68,000 over 40 turns); subagent scopes Explore, General, Architect, Plan.

## Unknowns and follow-ups
- Only the two Anthropic figures were verified at source; the papers (RouteLLM, FrugalGPT, NoLiMa, etc.) and the GitHub/Chroma/YouTube figures were not opened.
- Page text came through a summarising fetch; a raw re-read would confirm exact wording of numbers.
- Follow-up: does Anthropic's current docs state cache read 0.1x and write 1.25x (5-minute) for the models the developer uses?
