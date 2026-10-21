# PowerShell wrapper for scripts/graphify-sync.mjs (Cross-Platform Node.js Graphify sync).
# Rebuilds the free, local Graphify code graphs under .scratch/graphify/.
param(
    [switch]$WithViz
)

$ErrorActionPreference = "Stop"
$ScriptArgs = @("$PSScriptRoot\graphify-sync.mjs")
if ($WithViz) { $ScriptArgs += "--with-viz" }

& node @ScriptArgs
exit $LASTEXITCODE
