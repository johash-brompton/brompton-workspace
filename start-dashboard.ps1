param(
    [int]$Port = 4321,
    [switch]$NoBrowser
)

$ErrorActionPreference = "Stop"
$WorkspaceRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$ServerScript = Join-Path $WorkspaceRoot "dashboard\server.mjs"

if (-not (Test-Path $ServerScript)) {
    Write-Error "Dashboard server not found at $ServerScript"
    exit 1
}

$env:PORT = "$Port"
$Url = "http://127.0.0.1:$Port"

Write-Host "Starting Brompton Agentic Engineering Dashboard on $Url ..." -ForegroundColor Cyan

if (-not $NoBrowser) {
    Start-Job -ScriptBlock {
        param($TargetUrl)
        Start-Sleep -Milliseconds 650
        Start-Process $TargetUrl
    } -ArgumentList $Url | Out-Null
}

node $ServerScript
