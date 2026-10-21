#!/usr/bin/env pwsh
# Brompton Agentic Engineering Workflow - Runtime Shell Safety Guard
# Blocks git commit/push/merge/rebase, gh pr mutations, and mutating Jira CLI/API calls.
#
# Host-blind: the same script serves every agent tool. It reads the hook payload from stdin
# and answers in whichever schema the payload implies.
#   - Payload with tool_input.command (PreToolUse style)  -> answers with hookSpecificOutput
#   - Payload with a top-level command (beforeShellExecution style) -> answers with permission/user_message/agent_message

$ErrorActionPreference = "Stop"

$script:UsesToolInputSchema = $false

function Write-GuardDecision {
    param(
        [Parameter(Mandatory)][ValidateSet("allow", "deny", "ask")][string]$Decision,
        [string]$UserMessage = "",
        [string]$AgentMessage = ""
    )
    if ($script:UsesToolInputSchema) {
        $out = @{
            hookSpecificOutput = @{
                hookEventName            = "PreToolUse"
                permissionDecision       = $Decision
                permissionDecisionReason = if ($AgentMessage) { "$UserMessage $AgentMessage".Trim() } else { $UserMessage }
            }
        }
    }
    else {
        $out = @{ permission = $Decision }
        if ($UserMessage) { $out.user_message = $UserMessage }
        if ($AgentMessage) { $out.agent_message = $AgentMessage }
    }
    Write-Output ($out | ConvertTo-Json -Compress -Depth 5)
}

try {
    $rawInput = [Console]::In.ReadToEnd()
    if ([string]::IsNullOrWhiteSpace($rawInput)) {
        Write-GuardDecision -Decision allow
        exit 0
    }

    $payload = $rawInput | ConvertFrom-Json
    $cmd = ""
    if ($null -ne $payload.tool_input) {
        $script:UsesToolInputSchema = $true
        if ($null -ne $payload.tool_input.command) { $cmd = [string]$payload.tool_input.command }
    }
    elseif ($null -ne $payload.command) {
        $cmd = [string]$payload.command
    }

    # 1. Block mutating Git commands (commit, push, merge, rebase, reset --hard, clean -f) and commands that
    #    wipe uncommitted work (checkout --, checkout -f, restore, stash drop/clear, branch -D).
    #    Global flags such as `git -C <repo> commit` or `git -c k=v push` sit between `git` and the subcommand,
    #    so the pattern allows any number of them first.
    $gitGlobalFlag = '(?:\s+(?:-[Cc]\s+(?:"[^"]*"|''[^'']*''|\S+)|--[a-z][a-z-]*(?:=\S+)?))*'
    $gitMutations = 'commit|push|merge|rebase|cherry-pick|am|apply|tag\s+-[a-z]*a|reset\s+--hard|clean\s+-[a-z]*f|checkout\s+(?:--|-f\b|--force\b)|restore(?!\s+--staged\b)|stash\s+(?:drop|clear)|branch\s+-D\b'
    if ($cmd -match "(?i)\bgit$gitGlobalFlag\s+($gitMutations)") {
        Write-GuardDecision -Decision deny `
            -UserMessage "Blocked by Brompton Safety Guard: Agents are not allowed to run git commit, push, merge, rebase, or destructive resets. You remain in full control of all commits and pushes." `
            -AgentMessage "HARD SAFETY BOUNDARY: Do not run mutating git commands (commit, push, merge, rebase, reset --hard). Leave changes staged/unstaged locally and write the PR summary to .scratch/work/<TICKET-ID>/pr-and-qa-handover.md."
        exit 0
    }

    # 2. Block GitHub CLI PR/Issue creation or mutation
    if ($cmd -match '(?i)\bgh\s+(pr|issue|release)\s+(create|merge|close|reopen|edit|comment|review|ready)') {
        Write-GuardDecision -Decision deny `
            -UserMessage "Blocked by Brompton Safety Guard: Agents cannot create or mutate GitHub PRs or issues directly." `
            -AgentMessage "HARD SAFETY BOUNDARY: Do not create or modify PRs via gh CLI. Write copy-ready PR descriptions into .scratch/work/<TICKET-ID>/pr-and-qa-handover.md."
        exit 0
    }

    # 3. Block mutating Jira CLI or REST API calls
    if (($cmd -match '(?i)\bjira\s+(issue|epic|sprint)\s+(create|edit|update|assign|move|transition|comment|delete|link|worklog)') -or
        (($cmd -match '(?i)(atlassian\.net|/rest/api/[23]/)') -and ($cmd -match '(?i)(-X\s*(POST|PUT|DELETE|PATCH)|--request\s*(POST|PUT|DELETE|PATCH)|(Invoke-RestMethod|Invoke-WebRequest).*-Method\s+(Post|Put|Delete|Patch)|\s(-d|--data|--data-raw|--data-binary|--data-urlencode|--json|-F|--form)(\s|=)|fetch\(.*method\s*:\s*[''"](POST|PUT|DELETE|PATCH)[''"])'))) {
        Write-GuardDecision -Decision deny `
            -UserMessage "Blocked by Brompton Safety Guard: Jira access is strictly Read-Only. Agents cannot create, edit, transition, or comment on Jira tickets." `
            -AgentMessage "HARD SAFETY BOUNDARY: Jira is strictly READ-ONLY. Never mutate Jira issues or post comments via API/CLI. Output copy-ready PO questions to po-questions.md and Technical Analysis to jira-tech-analysis.md."
        exit 0
    }

    Write-GuardDecision -Decision allow
    exit 0
}
catch {
    Write-GuardDecision -Decision ask `
        -UserMessage "Brompton Safety Guard could not parse command payload. Please review command manually." `
        -AgentMessage "Hook parser warning; awaiting user confirmation."
    exit 0
}
