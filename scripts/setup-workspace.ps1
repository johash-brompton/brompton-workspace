# PowerShell wrapper for scripts/setup-workspace.mjs (Cross-Platform Node.js setup).
# Safe to re-run after a clone, after a git pull, or after editing a skill or subagent.
# That script installs the Cursor hooks: shell guard, scout write scope, MCP write guard, and live-bot telemetry.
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
