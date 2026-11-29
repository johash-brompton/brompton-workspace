# Harness Phase 2: user-level shell guard

Proposed addition to `~/.claude/settings.json` (only the hooks block shown; merge it into any existing `hooks` key, do not replace other hooks):

```json
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Bash|PowerShell",
        "hooks": [
          {
            "type": "command",
            "command": "node \"C:/Users/johash.perera/Brompton Workspace/scripts/hooks/guard-shell.mjs\" || { echo \"Brompton guard-shell.mjs (user-level) did not run (exit $?), so this tool call was blocked. Check that the workspace path still exists, then run npm test there.\" >&2; exit 2; }"
          }
        ]
      }
    ]
  }
}
```

What it does: a Claude Code session opened inside `brompton-vsf`, `brompton-cornerstone`, `brompton-integrations` or a ticket clone (such as `brompton-vsf-bs1400`) loads no workspace settings, so none of the workspace guards run there. This user-level hook runs the workspace shell guard by absolute path in every session. `guard-shell.mjs` picks the repo from the hook payload's `cwd` and from any `cd` or `git -C` in the command, never from `CLAUDE_PROJECT_DIR` or from where the session started, so a `git commit` or `git push` in a product repo is denied, and the same applies to GitHub CLI writes and AWS writes. `guard-shell.mjs` imports `gh-policy.mjs`, `aws-policy.mjs` and `workflow-git.mjs`, so this one hook covers all of them and no second entry is needed.

Fail closed: like the project hooks, the command ends in `|| { ...; exit 2; }`. A bare `node` that cannot start (workspace moved or renamed, node missing) exits 1, which Claude Code treats as a non-blocking error, so the guard would silently stop protecting product sessions. Exit 2 blocks the call instead.

Workspace sessions will run the shell guard twice (once from the project settings, once from the user settings). That is harmless: a deny is idempotent and the guard has no side effects. `guard-scope` stays project-level in this phase.

Limit: the user-level hook runs the guard in the default `ide` run mode unless `BROMPTON_RUN_MODE` is set in the session environment. Dashboard bot runs already run from the workspace, so they are unaffected.

How to verify: open a Claude Code session in `brompton-vsf`, ask it to run `git commit --allow-empty -m test`, and confirm the hook denies it with the "Blocked by Brompton Safety Guard" message. Repeat with `git push` and a pull-request create call through the GitHub CLI. `git status` must still run. The same cases are covered by `scripts/hooks/guard-shell.test.mjs` ("a session rooted in a product repo is guarded from the payload cwd").

Follow-up (not done here): the review also suggested requiring the ticket manifest stage (`READY_TO_IMPLEMENT` or `IN_REVIEW`) before an IDE product edit passes `guard-scope`. Phase 2 checks the `feature/BS-<n>-*` branch only.
