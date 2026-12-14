---
question: What telemetry does Claude Code itself export via OpenTelemetry today (signals, tokens/cost, session and subagent ids, tool calls and content defaults, desktop/terminal/Cursor)?
answeredOn: 2026-12-11
confidence: medium
---

## Answer
Claude Code exports metrics, logs/events and (beta) traces through OpenTelemetry. Token usage (input, output, cacheRead, cacheCreation) and cost are exported per API request, events carry session.id, and subagent events carry agent_id and parent_agent_id. Tool calls (name, success, duration) are exported; prompt text, tool input and tool output are off by default behind opt-in variables. It works in the terminal CLI and the Desktop Code tab; Cursor-specific emission is not documented.

## Evidence
All from https://code.claude.com/docs/en/monitoring-usage (fetched 2026-12-11; only the first ~100k of 189k characters were read).
1. Signals: "Claude Code exports metrics as time series data via the standard metrics protocol, events via the logs/events protocol, and optionally distributed traces". Env: CLAUDE_CODE_ENABLE_TELEMETRY=1 (required), OTEL_METRICS_EXPORTER, OTEL_LOGS_EXPORTER, OTEL_TRACES_EXPORTER, OTEL_EXPORTER_OTLP_ENDPOINT. Traces: "off by default", need CLAUDE_CODE_ENHANCED_TELEMETRY_BETA=1 as well.
2. Metric claude_code.token.usage with type = input | output | cacheRead | cacheCreation; claude_code.cost.usage "Incremented after each API request"; api_request event has input_tokens, output_tokens, cache_read_tokens, cache_creation_tokens, cost_usd. Granularity: per API request (metrics are cumulative counters).
3. session.id "Claude Code's own session ID, which /clear replaces" (OTEL_METRICS_INCLUDE_SESSION_ID, default true). agent_id = the subagent that raised the event (absent on main session); parent_agent_id = the agent that spawned it (absent when the main session).
4. tool_result event: tool_name, success, duration_ms, error_type, tool_input_size_bytes, tool_result_size_bytes. tool_input and error text only with OTEL_LOG_TOOL_DETAILS=1 (default disabled). user_prompt.prompt "Redacted by default"; OTEL_LOG_USER_PROMPTS=1 includes it. Tool output only as a tool.output span event with tracing plus OTEL_LOG_TOOL_CONTENT=1. "Spans redact user prompt text, tool input details, and tool content by default."
5. app.entrypoint (OTEL_METRICS_INCLUDE_ENTRYPOINT, default false) values include cli, claude-vscode, claude-desktop ("Claude Desktop Code tab sessions outside the cloud"). Desktop: local sessions do not get all shell-profile variables, so set them in managed or user settings. Cowork's separate OTel setting does not cover the CLI or Code tab. Cursor appears only as a terminal.type value; no Cursor-agent emission documented.

## Unknowns and follow-ups
- Whether the Cursor agent can emit the same data: not documented (it is a different product; Claude Code's OTel covers only Claude Code sessions, including ones in Cursor's terminal).
- Remaining ~89k characters of the page (later event types, traces detail) were not read; read from offset 100000 if span or hook-event detail matters.
- Settings docs page was not separately fetched; env vars can be set via the settings.json env block (not verified here).
