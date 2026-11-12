# PowerShell wrapper for scripts/setup-workspace.mjs (Cross-Platform Node.js setup).
# Safe to re-run after a clone, after a git pull, or after editing a skill or subagent.
# That script installs the Cursor hooks: shell guard, scout write scope, MCP write guard, live-bot telemetry, and the opt-in session hot cache.
param(
    [switch]$SkipMcp,
    [switch]$Quiet
)

$ErrorActionPreference = "Stop"
$ScriptArgs = @("$PSScriptRoot\setup-workspace.mjs")
if ($SkipMcp) { $ScriptArgs += "--skip-mcp" }
if ($Quiet) { $ScriptArgs += "--quiet" }

& node @ScriptArgs
exit $LASTEXITCODE
