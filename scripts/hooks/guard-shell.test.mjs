import assert from 'node:assert/strict';
import test from 'node:test';
import { assessCommand } from './guard-shell.mjs';

const decide = (cmd, mode) => assessCommand(cmd, mode).decision;

test('a scout run cannot change a repository or install packages from the shell', () => {
  for (const cmd of [
    'git checkout -b feature/BS-3799-participating-stores && git status -sb',
    'git -C brompton-vsf switch dev',
    'git branch feature/x',
    'git stash',
    'git.exe -C brompton-vsf switch dev',
    'git.exe branch feature/x',
    'npm install lodash',
    'Set-Content brompton-vsf/pages/index.vue "x"',
    'echo hi > brompton-vsf/README.md',
  ]) {
    assert.equal(decide(cmd, 'scout'), 'deny', cmd);
  }
});

test('a scout run can still read, and a normal chat or ship run keeps branch commands', () => {
  for (const cmd of ['git status -sb', 'git branch --show-current', 'git log --oneline -5', 'git diff', 'npm test', 'node dashboard/jira-sync.mjs status']) {
    assert.equal(decide(cmd, 'scout'), 'allow', cmd);
  }
  assert.equal(decide('git checkout -b feature/BS-3799', 'ship'), 'allow');
  assert.equal(decide('git checkout -b feature/BS-3799', 'ide'), 'allow');
  assert.equal(decide('git push origin main', 'ship'), 'deny');
});

test('git.exe is held to the same commit and push rules as git in a product repo', () => {
  for (const cmd of ['git.exe commit -m "x"', 'git.exe push origin dev', 'git.exe -C brompton-vsf push --force', 'git.exe reset --hard']) {
    assert.equal(decide(cmd, 'ship'), 'deny', cmd);
    // inProduct is defined below; node:test runs this body after the module has loaded.
    assert.equal(inProduct(cmd, 'ide'), 'deny', cmd);
  }
  assert.equal(inProduct('git.exe status -sb', 'ide'), 'allow');
});

test('a scout run can fetch and read origin/dev but cannot pull or switch branches', () => {
  for (const cmd of ['git fetch --all --prune', 'git show origin/dev:package.json']) {
    assert.equal(decide(cmd, 'scout'), 'allow', cmd);
  }
  for (const cmd of ['git pull', 'git checkout dev']) {
    assert.equal(decide(cmd, 'scout'), 'deny', cmd);
  }
});

// Workflow-repo exemption. These run against this workspace checkout and a throwaway
// repo standing in for a product repository.
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WORKSPACE_ROOT } from './workflow-git.mjs';

const productRepo = fs.mkdtempSync(path.join(os.tmpdir(), 'brompton-vsf-'));
execFileSync('git', ['init', '-q', productRepo]);
const inWorkspace = (cmd, mode = 'ide') => assessCommand(cmd, mode, WORKSPACE_ROOT).decision;
const inProduct = (cmd, mode = 'ide') => assessCommand(cmd, mode, productRepo).decision;

// Commit tests name their branch with a leading switch, so the result does not
// depend on which branch this checkout is on (main locally and in CI on push).
const onBranch = 'git switch -c workflow/test && ';

test('workflow commits, feature-branch pushes, and PRs pass in the workspace repo', () => {
  for (const cmd of [
    `${onBranch}git commit -m "Tighten refine-story checklist"`,
    `${onBranch}git add AGENTS.md .cursor/rules/00-core-colleague-and-safety.mdc && git commit -m "x"`,
    `${onBranch}git commit -m "$(cat <<'EOF'\nUpdate rules; mention git push --force is blocked\n\nCo-Authored-By: x\nEOF\n)"`,
    'git checkout -b workflow/test && git commit -m x',
    'git switch -c workflow/guard && git push -u origin workflow/guard',
    'git push origin HEAD:workflow/guard 2>&1 | tail -5',
    'git merge origin/main',
    'git rebase origin/main',
    'gh pr create --title "Workflow: guard" --body "x"',
    'gh pr merge 12 --squash --delete-branch',
    'gh pr create -R johash-brompton/brompton-workspace --title x --body y',
    `git -C "${productRepo}" status && ${onBranch}git commit -m "x"`,
  ]) {
    assert.equal(inWorkspace(cmd), 'allow', cmd);
  }
  assert.equal(inWorkspace('git switch -c workflow/x && git add AGENTS.md && git commit -m x', 'config'), 'allow');
});

test('workspace commits on main, master, a detached HEAD, or an unknown branch are blocked', () => {
  for (const cmd of [
    'git switch main && git commit -m x',
    'git checkout master && git commit -m x',
    `${onBranch}git switch main && git commit -m x`,
    'git switch --detach origin/main && git commit -m x',
    'git switch - && git commit -m x',
    'git switch -c main && git commit -m x',
  ]) {
    assert.equal(inWorkspace(cmd), 'deny', cmd);
  }
  // A switch inside a product repo does not move the workspace branch.
  assert.equal(inWorkspace(`${onBranch}git -C "${productRepo}" switch main && git commit -m x`), 'allow');
});

test('the workspace repo still blocks main, force pushes, and destructive flags', () => {
  for (const cmd of [
    'git push origin main',
    'git push origin HEAD:main',
    'git push origin workflow/x:refs/heads/master',
    'git push --force origin workflow/x',
    'git push -uf origin workflow/x',
    'git push --force-with-lease origin workflow/x',
    'git push origin +workflow/x',
    'git push origin :workflow/x',
    'git push --delete origin workflow/x',
    'git push --all origin',
    'git commit -m x && git push --force origin workflow/x',
    'git reset --hard origin/main',
    'git rebase --exec "git push --force origin main" origin/main',
    'gh pr merge 12 --admin --squash',
    'git add brompton-vsf-bs1461 && git commit -m x',
  ]) {
    assert.equal(inWorkspace(cmd), 'deny', cmd);
  }
});

test('product repositories stay blocked, however the command reaches them', () => {
  for (const cmd of [
    'git commit -m "ship it"',
    'git push origin feature/BS-1',
    'git merge dev',
    'gh pr create --title x --body y',
  ]) {
    assert.equal(inProduct(cmd), 'deny', cmd);
  }
  for (const cmd of [
    `cd "${productRepo}" && git commit -m x`,
    `git -C "${productRepo}" commit -m x`,
    `git -C "${productRepo}" push origin feature/BS-1`,
    'gh pr create -R Brompton-Bicycle/brompton-vsf --title x --body y',
    'gh pr merge 99 --repo Brompton-Bicycle/brompton-cornerstone',
    'git commit -m "$(git push --force origin main)"',
    'git commit -m x; `git push --force`',
    'git --git-dir=brompton-vsf/.git commit -m x',
    'GIT_DIR=brompton-vsf/.git git commit -m x',
    'bash -c "git commit -m x"',
  ]) {
    assert.equal(inWorkspace(cmd), 'deny', cmd);
  }
});

test('ship and scout runs get no workflow exemption', () => {
  assert.equal(inWorkspace('git commit -m x', 'ship'), 'deny');
  assert.equal(inWorkspace('git commit -m x', 'scout'), 'deny');
  assert.equal(inWorkspace('git add AGENTS.md', 'scout'), 'deny');
});

// A linked worktree of the workspace (a parallel agent session) counts as the workspace.
// It is added detached so the test creates no branch; commits name their branch with onBranch.
const workspaceWorktree = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ws-worktree-')), 'wt');
execFileSync('git', ['-C', WORKSPACE_ROOT, 'worktree', 'add', '-q', '--detach', workspaceWorktree], { stdio: 'ignore' });
const inWorktree = (cmd, mode = 'ide') => assessCommand(cmd, mode, workspaceWorktree).decision;

test('a linked worktree of the workspace gets the workspace rules, product repos do not', () => {
  assert.equal(inWorktree(`${onBranch}git commit -m "x"`), 'allow');
  assert.equal(inWorktree(`git -C "${workspaceWorktree}" switch -c workflow/test && git commit -m "x"`), 'allow');
  assert.equal(inWorktree('git commit -m "x"'), 'deny', 'detached HEAD stays blocked');
  assert.equal(inWorktree('git switch main && git commit -m "x"'), 'deny', 'main stays blocked');
  assert.equal(inWorktree(`${onBranch}git push --force origin workflow/test`), 'deny');
  assert.equal(inWorktree(`${onBranch}git commit -m "x"`, 'ship'), 'deny');
  assert.equal(inWorktree(`git -C "${productRepo}" commit -m x`), 'deny');
  assert.equal(inProduct(`${onBranch}git commit -m "x"`), 'deny');
});

test.after(() => {
  fs.rmSync(productRepo, { recursive: true, force: true });
  execFileSync('git', ['-C', WORKSPACE_ROOT, 'worktree', 'remove', '--force', workspaceWorktree], { stdio: 'ignore' });
  fs.rmSync(path.dirname(workspaceWorktree), { recursive: true, force: true });
});

// gh is deny unless known. One block per policy decision.
const VSF = 'Brompton-Bicycle/brompton-vsf';
const WS = 'johash-brompton/brompton-workspace';

test('1. gh api is read-only on every repo', () => {
  for (const cmd of [
    `gh api repos/${VSF}/pulls/42/comments`,
    `gh api -X GET repos/${VSF}/pulls -f state=open`,
    `gh api repos/${VSF}/pulls --paginate --jq ".[].title"`,
  ]) {
    assert.equal(inWorkspace(cmd), 'allow', cmd);
  }
  for (const cmd of [
    `gh api -X POST repos/${VSF}/pulls -f title=x -f head=feat -f base=dev`,
    `gh api --method PUT repos/${VSF}/pulls/42/merge`,
    `gh api repos/${VSF}/merges -f base=dev -f head=x`,
    `gh api repos/${WS}/pulls -F title=x`,
    'gh api graphql -f query="mutation { mergePullRequest }"',
    `gh api -XDELETE repos/${VSF}/git/refs/heads/dev`,
  ]) {
    assert.equal(inWorkspace(cmd), 'deny', cmd);
  }
});

test('2. Actions reads pass everywhere, Actions writes only on the workspace repo', () => {
  for (const cmd of [`gh run list -R ${VSF}`, `gh run view 123 -R ${VSF} --log-failed`, `gh workflow list -R ${VSF}`, 'gh run rerun 123 --failed', `gh workflow run verify.yml -R ${WS}`]) {
    assert.equal(inWorkspace(cmd), 'allow', cmd);
  }
  for (const cmd of [`gh workflow run deploy.yml -R ${VSF}`, `gh run rerun 123 -R ${VSF}`, `gh run cancel 9 -R ${VSF}`, `gh workflow disable ci.yml -R ${VSF}`]) {
    assert.equal(inWorkspace(cmd), 'deny', cmd);
  }
  assert.equal(inProduct('gh run rerun 123'), 'deny');
  assert.equal(inWorkspace('gh run rerun 123', 'ship'), 'deny');
});

test('3. repo administration is read-only on every repo', () => {
  for (const cmd of [`gh release list -R ${VSF}`, `gh repo view ${VSF}`, 'gh secret list', 'gh label list']) {
    assert.equal(inWorkspace(cmd), 'allow', cmd);
  }
  for (const cmd of [
    `gh release delete v1 -R ${VSF}`,
    'gh release create v1',
    `gh repo edit ${VSF} --default-branch x`,
    `gh repo delete ${WS} --yes`,
    'gh secret set TOKEN --body x',
    'gh variable set X --body y',
    'gh label create bug',
  ]) {
    assert.equal(inWorkspace(cmd), 'deny', cmd);
  }
});

test('4. workspace PRs can be maintained end to end, never reviewed, never on product repos', () => {
  for (const cmd of ['gh pr edit 5 --title x', 'gh pr comment 5 --body "Addressed"', 'gh pr ready 5', 'gh pr close 5', 'gh pr reopen 5', `gh pr view 5 -R ${VSF}`, `gh pr checks 5 -R ${VSF}`]) {
    assert.equal(inWorkspace(cmd), 'allow', cmd);
  }
  for (const cmd of [
    'gh pr review 5 --approve',
    `gh pr comment 5 -R ${VSF} --body x`,
    `gh pr merge https://github.com/${VSF}/pull/5 --squash`,
    `gh pr close https://github.com/${VSF}/pull/5`,
  ]) {
    assert.equal(inWorkspace(cmd), 'deny', cmd);
  }
  for (const cmd of ['gh pr edit 5 --title x', 'gh pr comment 5 --body x', 'gh pr close 5']) {
    assert.equal(inProduct(cmd), 'deny', cmd);
  }
});

test('5. anything gh does not list as a read is denied, including bypass routes', () => {
  for (const cmd of ['gh auth status', 'gh search prs --repo x/y fix', 'gh status', 'gh --version', 'gh pr --help']) {
    assert.equal(inWorkspace(cmd), 'allow', cmd);
  }
  for (const cmd of [
    'gh alias set m "pr merge --admin"',
    'gh extension install owner/gh-x',
    'gh auth login',
    'gh auth token',
    'gh auth status --show-token',
    'gh auth status -t',
    'gh auth status --hostname github.com --show-token',
    'gh issue create --title x',
    'gh gist create notes.md',
    'gh cache delete --all',
    'gh some-future-command do-it',
    'GH_REPO=Brompton-Bicycle/brompton-vsf gh pr merge 5',
    'echo 5 | xargs gh pr merge',
    'bash -c "gh pr merge 5"',
    'gh pr merge $(gh pr list -q .[0].number)',
  ]) {
    assert.equal(inWorkspace(cmd), 'deny', cmd);
  }
});

test('terraform state changes and SAM deploys are denied in every mode', () => {
  for (const mode of ['ide', 'ship', 'scout', 'config']) {
    for (const cmd of [
      'terraform apply',
      'cd terraform/dev/cloudfront && terraform apply -auto-approve',
      'terraform -chdir=terraform/dev/core destroy',
      'terraform state rm aws_cloudfront_distribution.dev',
      'cd backinstock && sam deploy --config-env dev',
      'sam.cmd delete --stack-name back-in-stock',
      'bash -c "terraform apply"',
      // Mutant: stripping every heredoc would let a shell heredoc run terraform.
      "bash <<'EOF'\nterraform apply\nEOF",
      "node - <<'EOF'\nconsole.log(1)\nEOF\nterraform apply",
    ]) {
      // Mutant: anchoring the pattern to the start of the command lets "cd x && terraform apply" through.
      assert.equal(decide(cmd, mode), 'deny', `${mode}: ${cmd}`);
    }
  }
});

test('read-only terraform and SAM commands, and messages that name them, stay allowed', () => {
  for (const cmd of [
    'terraform plan',
    'terraform validate',
    'terraform fmt -check',
    'sam build --use-container',
    'sam validate',
    'echo "never run terraform apply here"',
    "node - <<'EOF'\nconst doc = `SAM deploy config, then terraform apply by DevOps`;\nEOF",
    'cat > notes.md <<EOF\nDevOps runs terraform apply.\nEOF',
  ]) {
    // Mutant: matching any terraform or sam word, or quoted text, would block these.
    assert.equal(decide(cmd, 'ide'), 'allow', cmd);
  }
});

test('git messages that mention gh are not mistaken for gh calls', () => {
  assert.equal(inWorkspace(`${onBranch}git commit -m "Document gh pr merge rules"`), 'allow');
  assert.equal(inWorkspace('gh pr create --title "Guard" --body "Blocks git push to main"'), 'allow');
});

test('no agent shell reads the dashboard token file, in any mode (audit F-02, F-03)', () => {
  for (const cmd of [
    'cat .scratch/dashboard-token-4321',
    'cat .scratch/dashboard-token-*',
    'Get-Content .scratch\\dashboard-token-4321',
    'type .scratch\\dashboard-token-4321',
    'gc "$PWD/.scratch/dashboard-token-4321" | Set-Clipboard',
    `node -e "console.log(require('fs').readFileSync('.scratch/dashboard-token-4321','utf8'))"`,
  ]) {
    for (const mode of ['ide', 'scout', 'ship']) assert.equal(decide(cmd, mode), 'deny', `${mode}: ${cmd}`);
  }
});

test('agent shells cannot call the dashboard API: a bot run is denied, an IDE chat asks', () => {
  for (const cmd of [
    'curl http://127.0.0.1:4321/',
    'curl -s -X POST localhost:4321/api/runs/authorise -d "{}"',
    'Invoke-WebRequest http://localhost:4321/api/file?path=.env',
    `node -e "fetch('http://[::1]:4321/').then(r => r.text()).then(console.log)"`,
  ]) {
    assert.equal(decide(cmd, 'scout'), 'deny', cmd);
    assert.equal(decide(cmd, 'ship'), 'deny', cmd);
    assert.equal(decide(cmd, 'ide'), 'ask', cmd);
  }
});

test('code searches that name the token, and other local servers, stay allowed', () => {
  for (const cmd of [
    'grep -rn "dashboard-token" dashboard/server.mjs',
    'ls .scratch',
    'npm test',
    'curl http://localhost:3000/',
    'curl http://127.0.0.1:43210/',
    'node scripts/verify-workspace.mjs',
  ]) {
    assert.equal(decide(cmd, 'scout'), 'allow', cmd);
  }
});

// File tools: Cursor's preToolUse sends every tool to guard-scope.mjs; Claude Code denies the Read
// family through a permissions rule, because its guard-scope hook only sees edit tools.
import { decideScope } from './guard-scope.mjs';

test('file tools cannot open the dashboard token file, and other files stay readable', () => {
  const token = path.join(WORKSPACE_ROOT, '.scratch', 'dashboard-token-4321');
  for (const [tool, input] of [
    ['Read', { path: token }],
    ['Read', { target_file: '.scratch/dashboard-token-4321' }],
    ['Grep', { pattern: '.', path: token }],
    ['Glob', { glob_pattern: '.scratch/dashboard-token-*' }],
  ]) {
    assert.equal(decideScope({ tool_name: tool, tool_input: input }, {}).permission, 'deny', `${tool} ${JSON.stringify(input)}`);
  }
  assert.equal(decideScope({ tool_name: 'Read', tool_input: { path: path.join(WORKSPACE_ROOT, 'dashboard', 'server.mjs') } }, {}).permission, 'allow');
  assert.equal(decideScope({ tool_name: 'Grep', tool_input: { pattern: 'dashboard-token', path: 'dashboard' } }, {}).permission, 'allow');
  const settings = JSON.parse(fs.readFileSync(path.join(WORKSPACE_ROOT, '.claude', 'settings.json'), 'utf8'));
  assert.ok(settings.permissions.deny.includes('Read(/.scratch/dashboard-token-*)'), 'Claude settings deny Read of the token file');
});

test('a folder whose name merely contains dashboard-token is not the token file', () => {
  assert.equal(decide('ls "C:/work/.claude/worktrees/audit-dashboard-token-69edaf/dashboard"', 'scout'), 'allow');
  assert.equal(decideScope({ tool_name: 'Read', tool_input: { path: 'C:/w/audit-dashboard-token-1/README.md' } }, {}).permission, 'allow');
});

// DASH-5 D1 (replaces DASH-3 D9): a panel chat gets the same explicit "allow" an IDE chat gets, so a
// command the guard passes is not asked about a second time. Every deny and ask is still printed.
function runGuardCli(command, extraEnv = {}) {
  const env = { ...process.env, ...extraEnv };
  delete env.BROMPTON_RUN_MODE;
  if (!('BROMPTON_CHAT_PANEL' in extraEnv)) delete env.BROMPTON_CHAT_PANEL;
  const out = execFileSync(process.execPath, [path.join(WORKSPACE_ROOT, 'scripts', 'hooks', 'guard-shell.mjs')], {
    input: JSON.stringify({ hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: { command }, cwd: WORKSPACE_ROOT }),
    env,
    encoding: 'utf8',
  });
  return JSON.parse(out.trim());
}

test('a panel chat gets the same explicit allow as an IDE chat, and every deny and ask still shows (DASH-5 D1)', () => {
  for (const env of [{}, { BROMPTON_CHAT_PANEL: '1' }, { BROMPTON_CHAT_PANEL: '0' }]) {
    assert.equal(runGuardCli('node -e "console.log(42)"', env).hookSpecificOutput.permissionDecision, 'allow', JSON.stringify(env));
  }
  const panel = { BROMPTON_CHAT_PANEL: '1' };
  assert.equal(runGuardCli('terraform apply', panel).hookSpecificOutput.permissionDecision, 'deny');
  assert.equal(runGuardCli('curl http://127.0.0.1:4321/api/chats', panel).hookSpecificOutput.permissionDecision, 'ask');
});

// A Claude Code session rooted in a product repo runs this script from a user-level hook
// (absolute path), so the repo must come from the payload cwd, never from CLAUDE_PROJECT_DIR
// or the script's own folder.
const hookScript = fileURLToPath(new URL('./guard-shell.mjs', import.meta.url));

function runHook(command, cwd, env = {}) {
  const run = spawnSync(process.execPath, [hookScript], {
    input: JSON.stringify({ hook_event_name: 'PreToolUse', tool_name: 'Bash', cwd, tool_input: { command } }),
    encoding: 'utf8',
    env: { ...process.env, BROMPTON_RUN_MODE: '', CLAUDE_PROJECT_DIR: '', ...env },
  });
  assert.equal(run.status, 0, run.stderr);
  const out = JSON.parse(run.stdout.trim());
  return out.hookSpecificOutput?.permissionDecision;
}

test('a session rooted in a product repo is guarded from the payload cwd', () => {
  for (const env of [{ CLAUDE_PROJECT_DIR: productRepo }, { CLAUDE_PROJECT_DIR: '' }]) {
    // Mutant: resolving the repo from CLAUDE_PROJECT_DIR or the script folder would treat these as workspace calls.
    for (const cmd of ['git commit --allow-empty -m test', 'git push', 'git push origin HEAD', 'gh pr create --title x --body y']) {
      assert.equal(runHook(cmd, productRepo, env), 'deny', `${cmd} (${JSON.stringify(env)})`);
    }
    assert.equal(runHook('git status', productRepo, env), 'allow');
  }
  // Same product repo reached from the workspace with git -C.
  assert.equal(runHook(`git -C "${productRepo}" commit -m x`, WORKSPACE_ROOT, { CLAUDE_PROJECT_DIR: WORKSPACE_ROOT }), 'deny');
});

test('workspace-root behaviour is unchanged when run through the hook entry point', () => {
  const env = { CLAUDE_PROJECT_DIR: WORKSPACE_ROOT };
  assert.equal(runHook('git status', WORKSPACE_ROOT, env), 'allow');
  assert.equal(runHook('git switch main && git commit -m x', WORKSPACE_ROOT, env), 'deny');
  assert.equal(runHook('git push origin main', WORKSPACE_ROOT, env), 'deny');
  assert.equal(runHook('gh pr create -R Brompton-Bicycle/brompton-vsf --title x --body y', WORKSPACE_ROOT, env), 'deny');
});
