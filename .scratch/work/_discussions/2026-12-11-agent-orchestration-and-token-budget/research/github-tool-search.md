---
question: What is tool search in GitHub Copilot, how does it cut the token cost of loading many MCP tools, and does the idea apply to Claude Code and Cursor?
answeredOn: 2026-12-11
confidence: high
---

## Answer
Tool search is a Copilot CLI feature. The agent starts with only its built-in tools plus a way to look the rest up, and it pulls an MCP tool's full definition into context only when a step needs it. The Copilot page gives no measured savings, only a general claim about what tool definitions cost. Claude Code already does the same thing by default for MCP tools, so the developer gains nothing by adopting the Copilot feature. His tuning levers are in Claude Code settings. Cursor is not covered by any source I read.

## Evidence
Copilot-specific (raw page downloaded with curl and stripped of tags; the page is Copilot CLI only):
- Scope: the page describes it for Copilot CLI. The wording "Copilot CLI" appears throughout; nothing on it covers the IDE chat. — docs.github.com tool-search page, read 2026-12-11
- Problem statement: a few dozen tool definitions can use 10-20K tokens before any work, and several dozen visible tools make the model more likely to pick the wrong one. This is the only token figure on the page, and it is a general claim, not a measurement. — same page
- Threshold: below roughly 30 tools the CLI skips tool search and loads everything, because the saving is not worth it. The check is made on each prompt. — same page
- Up front when search is active: only built-in tools (grep, glob, bash, edit and so on). The agent can see that other tools exist and roughly what they are for; full definitions are held back. — same page
- On demand: when a step needs an unloaded tool, the agent runs a search and loads the closest matches. They stay loaded for the rest of the conversation. The first lookup costs one extra model exchange, which the page says is repaid by smaller context on later turns (no number given). — same page
- Always loaded: built-ins; tools from an MCP server set to `deferTools: "never"` (default `"auto"`, set via `/mcp edit` or `~/.copilot/mcp-config.json`); tools a custom agent lists by name. A custom Markdown agent in `.github/agents/*.md` can hand its named list back to search with `deferred-tool-loading: true` in its frontmatter. This only matters when search is active and the agent names its tools. — same page
- Enabled by default on supported models once past the threshold. Turn off with `toolSearch: false` in personal settings. Supported: Claude Mythos Preview, Fable, Haiku 4.5+, Sonnet 4.0+, Opus 4.0+; GPT 5.4 and later. Other models load every tool. — same page
- Matching: search compares the request against each tool's name, description, and parameter names and descriptions, so clear names and descriptions help. — same page
- Unknown: how the search ranks results, how many tools one search returns, and any benchmark. The page does not say.

Claude Code (confirmed from its docs; transfers directly because it is Claude Code's own feature):
- Only tool names and server instructions load at session start, so adding MCP servers has little effect on context. No fixed per-server tool cap. — https://code.claude.com/docs/en/mcp.md, "Scale with MCP tool search"
- Default is on: all MCP tools deferred, found through a `ToolSearch` tool. `ENABLE_TOOL_SEARCH` takes `true`, `false`, `auto` (load upfront while definitions total under 10% of the context window) or `auto:N` for a custom percentage. — same page, "Configure tool search"
- Per-server exemption: `"alwaysLoad": true` in the server's entry loads its tools up front; `"alwaysLoad": false` defers even tools the author marked to load up front (v2.1.287+). — same page
- Server instructions and non-deferred tool descriptions load up front, capped at 4,096 characters each; a description fetched through search is capped at 16,384 characters. `CLAUDE_CODE_MAX_MCP_DESCRIPTION_LENGTH` changes both limits (v2.1.280+). — same page
- `/context` labels tools "(deferred)" or "(loaded on-demand)". — same page
- Tool search is off with `CLAUDE_CODE_DISABLE_EXPERIMENTAL_BETAS`, on models older than Opus 4 / Sonnet 4, and on Foundry deployments on Azure. — same page

Cursor: no source read; nothing here transfers to it by evidence.

## Unknowns and follow-ups
- Cursor's handling of many MCP tools is unchecked. Narrow question: does Cursor's current documentation describe deferred or on-demand MCP tool loading, and is there a setting?
- Where the developer's roughly 22,000 tokens come from in Claude Code is unverified. Narrow question: what does `/context` show for his sessions, split between MCP server instructions, deferred tool names, CLAUDE.md and rule files, and skill descriptions? Server instructions and instruction files are not deferred in either product.
- Copilot publishes no measured saving, so there is no figure to compare against.
