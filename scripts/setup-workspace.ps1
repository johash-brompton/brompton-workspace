# PowerShell wrapper for scripts/setup-workspace.mjs (Cross-Platform Node.js setup).
# Safe to re-run after a clone, after a git pull, or after editing a skill or subagent.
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
