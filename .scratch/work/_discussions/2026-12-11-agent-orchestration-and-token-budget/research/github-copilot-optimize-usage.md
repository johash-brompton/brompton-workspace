---
question: What does GitHub's "optimize AI usage" Copilot tutorial recommend for cutting usage and cost (model choice, subagents, plan vs implement, context, MCP/tool scoping, monitoring), and is the 30% Copilot Fusion discount through 2026-12-31 real?
answeredOn: 2026-12-11
confidence: high
---

## Answer
Confirmed: the page says that through December 31, 2026, paid Copilot plan users get a 30% discount on model costs when using Copilot Fusion. Its main levers are: right-size the model (and run subagents on cheaper ones), plan with a strong model then implement with a cheaper one in separate sessions, keep context lean, scope tools, protect the prompt cache, set per-session credit limits, and monitor on the billing page. The page is about GitHub Copilot and AI credits; it never mentions a weekly limit (it speaks of a monthly limit).

## Evidence
Source for all items: https://docs.github.com/en/copilot/tutorials/optimize-ai-usage, fetched 2026-12-11. I read the page's raw HTML converted to text (27k chars, all sections), after a first summarised fetch; the two agreed.

- Cheaper models for simple steps: Defaulting to the top model often raises tokens without better results, and reasoning models can overthink execution work. Use reasoning models for architecture, hard debugging, design; mid-tier when the plan is clear; lighter models for refactoring, formatting, docs, routine scoped changes. Why: capability should match the task, which controls cost at scale.
- Reasoning level: use the regular level by default, raise only for hard tasks, because higher levels use more tokens and credits (VS Code and Copilot CLI, supported models).
- Copilot Fusion: picks an efficient execution pattern (one best model, or several for review passes). Three effort levels: Standard (balances cost, quality, latency), High (moderate token savings), Max (frontier capability with token efficiency in mind). It keeps the main conversation on one model so cache is reused; helper models such as reviewers get only the context they need.
- Discount: "Through December 31, 2026, users on paid Copilot plans receive a 30% discount on model costs when using Copilot Fusion." Confirmed, exact wording of dates and percent.
- Subagents: run them on cheaper models. They run in their own session without the main history, scope is one focused task, so a lighter model is often enough; and this does not break the main agent's cache the way a mid-session model switch does.
- Plan vs implement: split research, plan, implement. Always plan with a strong reasoning model, implement with a cheaper one. Use /plan in the CLI, or "Plan" in the VS Code agent dropdown. Start a new session between phases so each carries only what it needs (less cost, clearer agent).
- Session and context management: open tabs, attached files and long history all count as input tokens. Use /new or /clear when switching problems; /compact (optionally focused) to shrink long sessions you keep; /context to check usage. A maintained AGENTS.md or .github/copilot-instructions.md lets the agent read fewer files to orient itself.
- Cache: cached tokens are typically billed at 10% of normal input price. Cache is lost by switching models mid-session, pausing (expiry can be as short as a few minutes, varies by model and surface), and changing reasoning effort, context size, or enabled tools/MCP servers mid-session. /compact helps shrink context but does not guarantee cache reuse. Set these before starting and leave them.
- MCP/tool scoping: large tool sets (e.g. a full MCP server) add to context on every request; enable only the relevant toolsets. Changing the tool set mid-session also invalidates cache.
- Session limits: AI credit session limit in Copilot CLI and SDK; agent stops cleanly at the limit, notifies, lets you continue or raise it. Useful to avoid surprise costs and to find the minimum credits that still work. Soft limits; they do not replace user-level budgets or spending limits that govern monthly consumption.
- Prompts: define the task, give relevant files/logs upfront, and give a stopping condition, so the agent explores and retries less.
- Instructions file: keep it short, specific, grounded in observed agent behaviour (frameworks, pitfalls, output expectations, conventions, build/test/lint commands); avoid long generic docs, AI-generated filler, one-off preferences. It is in context every run.
- /chronicle (CLI): /chronicle tips and /chronicle cost-tips analyse session history for efficiency and token-use patterns.
- Guardrails: unit tests, linters, security scans give pass/fail feedback; this prevents long chains of wrong changes, "one of the biggest drivers" of token waste, and often lowers total tokens even if individual steps cost slightly more.
- Monitoring: the "AI usage" page under github.com/settings/billing breaks consumption down by feature and model. If you regularly approach your monthly limit, a higher plan (larger AI credit allowance) may cost less than extra usage.

## Unknowns and follow-ups
- The page gives no numeric savings for subagents, model tiers, or planning splits; only the 10% cached-token price and 30% Fusion discount are numeric.
- It says nothing about weekly limits, or about Claude Code or non-Copilot tools; the advice is Copilot-specific (/compact, /chronicle, Fusion), though the principles (cache preservation, cheap subagents, plan/implement split) are generic.
- Which models count as "lighter" or "mid-tier" is deferred to a linked AI model comparison page I did not fetch.
