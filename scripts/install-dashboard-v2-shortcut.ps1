# Creates (or refreshes) "Brompton Dashboard V2" on the desktop, pointing at start-dashboard-v2.cmd.
$ErrorActionPreference = "Stop"
$WorkspaceRoot = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$Target = Join-Path $WorkspaceRoot "start-dashboard-v2.cmd"
$Icon = Join-Path $WorkspaceRoot "dashboard-v2\brommie-v2.ico"

foreach ($p in @($Target, $Icon)) {
    if (-not (Test-Path $p)) { Write-Error "Missing $p (run scripts\build-dashboard-v2-icon.ps1 for the icon)"; exit 1 }
}

$Desktop = [Environment]::GetFolderPath('Desktop')
$LinkPath = Join-Path $Desktop "Brompton Dashboard V2.lnk"

$shell = New-Object -ComObject WScript.Shell
$link = $shell.CreateShortcut($LinkPath)
$link.TargetPath = $Target
$link.WorkingDirectory = $WorkspaceRoot
$link.IconLocation = "$Icon,0"
$link.WindowStyle = 7
$link.Description = "Start and open Brompton Dashboard V2"
$link.Save()

Write-Host "Shortcut ready: $LinkPath"
