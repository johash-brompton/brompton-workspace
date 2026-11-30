param(
    [int]$ServerPort = 4321,
    [int]$VitePort = 5173,
    [switch]$NoBrowser
)

$ErrorActionPreference = "Stop"
$WorkspaceRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$V2Root = Join-Path $WorkspaceRoot "dashboard-v2"
$DevScript = Join-Path $V2Root "dev.mjs"
$Url = "http://127.0.0.1:$VitePort"

function Test-PortOpen([int]$Port) {
    $client = New-Object System.Net.Sockets.TcpClient
    try {
        $connect = $client.BeginConnect("127.0.0.1", $Port, $null, $null)
        return ($connect.AsyncWaitHandle.WaitOne(300) -and $client.Connected)
    } catch {
        return $false
    } finally {
        $client.Close()
    }
}

if (-not (Test-Path $DevScript)) {
    Write-Error "Dashboard V2 launcher not found at $DevScript"
    exit 1
}

if (-not (Test-Path (Join-Path $V2Root "node_modules\vite"))) {
    Write-Host "Dashboard V2 dependencies are missing. Run 'npm install' in $V2Root, then try again." -ForegroundColor Red
    Read-Host "Press Enter to close"
    exit 1
}

if (Test-PortOpen $VitePort) {
    Write-Host "Dashboard V2 is already running on $Url. Opening it." -ForegroundColor Cyan
    if (-not $NoBrowser) { Start-Process $Url }
    exit 0
}

$env:DASH_SERVER_PORT = "$ServerPort"
$env:DASH_VITE_PORT = "$VitePort"
if (Test-PortOpen $ServerPort) {
    Write-Host "Dashboard server already running on port $ServerPort. Dashboard V2 will reuse it." -ForegroundColor Yellow
    $env:DASH_V2_NO_SERVER = "1"
} else {
    Remove-Item Env:DASH_V2_NO_SERVER -ErrorAction SilentlyContinue
}

Write-Host "Starting Brompton Dashboard V2 on $Url ..." -ForegroundColor Cyan

if (-not $NoBrowser) {
    Start-Job -ScriptBlock {
        param($TargetUrl, $ApiPort, $UiPort)
        function Test-PortOpen([int]$Port) {
            $client = New-Object System.Net.Sockets.TcpClient
            try {
                $connect = $client.BeginConnect("127.0.0.1", $Port, $null, $null)
                return ($connect.AsyncWaitHandle.WaitOne(300) -and $client.Connected)
            } catch { return $false } finally { $client.Close() }
        }
        # The page reads the server's per-launch token on load, so wait for both ports.
        $deadline = (Get-Date).AddSeconds(30)
        while ((Get-Date) -lt $deadline) {
            if ((Test-PortOpen $UiPort) -and (Test-PortOpen $ApiPort)) { break }
            Start-Sleep -Milliseconds 250
        }
        Start-Process $TargetUrl
    } -ArgumentList $Url, $ServerPort, $VitePort | Out-Null
}

node $DevScript
