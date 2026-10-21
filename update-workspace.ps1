# PowerShell shortcut for pulling workflow, .wiki/, and ticket updates safely.
# Runs `git pull --rebase --autostash` and re-syncs .claude/ mirrors and safety hooks.
$ErrorActionPreference = "Stop"
& node "$PSScriptRoot\scripts\update-workspace.mjs" @args
exit $LASTEXITCODE
