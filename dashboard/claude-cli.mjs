// Launcher for the Claude Code CLI (`claude`), the only engine for the read-only
// Jira check (jira-sync.mjs) and the auto-sync agents (auto-sync.mjs).
//
// The prompt goes through stdin, so a multi-line prompt never meets cmd.exe
// quoting. The Atlassian server comes from a temporary config file for the
// same reason: a JSON argument would need inner quotes.
//
// Read-only is enforced three ways: no built-in tools (`--tools ""`), an
// allowlist of Atlassian read tools in `dontAsk` mode (anything else is
// refused, never prompted), and the Atlassian write tools named in
// `--disallowedTools`. Project settings still load, so guard-mcp.mjs runs too.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execSync, spawn } from 'node:child_process';
import { quoteCmdArg } from './cursor-cli.mjs';

export const CLAUDE_READ_TOOLS = [
  'mcp__atlassian__getAccessibleAtlassianResources',
  'mcp__atlassian__getJiraIssue',
  'mcp__atlassian__listJiraIssueComments',
  'mcp__atlassian__executeRead',
];

export const CLAUDE_DENIED_TOOLS = [
  'mcp__atlassian__executeWrite',
  'mcp__atlassian__executeDestructive',
  'mcp__atlassian__createJiraIssue',
  'mcp__atlassian__editJiraIssue',
  'mcp__atlassian__transitionJiraIssue',
  'mcp__atlassian__addCommentToJiraIssue',
];

const DEFAULT_ATLASSIAN_SERVER = { type: 'http', url: 'https://mcp.atlassian.com/v2/mcp' };

let cachedBin = null;
let cachedKey = null;

function firstExisting(candidates) {
  for (const candidate of candidates) {
    const trimmed = String(candidate || '').trim();
    if (trimmed && fs.existsSync(trimmed)) return trimmed;
  }
  return null;
}

function windowsClaudeCandidates() {
  const home = process.env.USERPROFILE || os.homedir();
  const appData = process.env.APPDATA;
  return [
    path.join(home, '.local', 'bin', 'claude.exe'),
    appData ? path.join(appData, 'npm', 'claude.cmd') : null,
  ];
}

/** Resolves the Claude Code CLI. Honors CLAUDE_CLI_BIN from process.env and workspace .env. */
export function resolveClaudeBinSync(fromEnvFile = '') {
  const key = `${process.env.CLAUDE_CLI_BIN || ''}|${fromEnvFile || ''}|${process.platform}`;
  if (cachedKey === key) return cachedBin;
  cachedKey = key;

  cachedBin = firstExisting([process.env.CLAUDE_CLI_BIN, fromEnvFile]);
  if (cachedBin) return cachedBin;

  try {
    const out = execSync(process.platform === 'win32' ? 'where claude' : 'which claude', {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    // `where` lists an extensionless Git Bash shim first; only .exe and .cmd can be spawned.
    const lines = out.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const usable =
      process.platform === 'win32' ? lines.filter((l) => /\.(exe|cmd)$/i.test(l)) : lines;
    cachedBin = firstExisting(usable);
    if (cachedBin) return cachedBin;
  } catch {
    // not on PATH; try the default install locations
  }

  cachedBin = process.platform === 'win32' ? firstExisting(windowsClaudeCandidates()) : null;
  return cachedBin;
}

/** The Atlassian entry from the workspace .mcp.json, so the CLI reuses the server it has a sign-in for. */
export function atlassianServerConfig(workspaceRoot) {
  try {
    const raw = JSON.parse(fs.readFileSync(path.join(workspaceRoot, '.mcp.json'), 'utf8'));
    const server = raw?.mcpServers?.atlassian;
    if (server && typeof server === 'object') return server;
  } catch {
    // fall back to the public Atlassian endpoint
  }
  return DEFAULT_ATLASSIAN_SERVER;
}

export function buildClaudeReadArgs({ model = '', effort = '', mcpConfigPath, maxTurns = 25, tools = CLAUDE_READ_TOOLS }) {
  const args = [
    '-p',
    '--output-format',
    'json',
    '--no-session-persistence',
    '--max-turns',
    String(maxTurns),
    '--permission-mode',
    'dontAsk',
    '--tools',
    '',
    '--strict-mcp-config',
    '--mcp-config',
    mcpConfigPath,
    '--allowedTools',
    ...tools,
    '--disallowedTools',
    ...CLAUDE_DENIED_TOOLS,
  ];
  const m = String(model || '').trim();
  if (m) args.push('--model', m);
  const e = String(effort || '').trim();
  if (e) args.push('--effort', e);
  return args;
}

/** True when `claude mcp list` shows the Atlassian server connected. */
export function claudeAtlassianIsReady(stdout) {
  return String(stdout || '')
    .split(/\r?\n/)
    .some((line) => /^\s*atlassian\b/i.test(line) && /connected/i.test(line) && !/needs auth|failed/i.test(line));
}

/** Decides how to start `claude`: an .exe or Unix binary runs directly, a .cmd shim through cmd.exe. */
export function resolveClaudeLaunch(bin, args) {
  const userArgs = args.map((value) => String(value));
  if (process.platform === 'win32' && /\.cmd$/i.test(bin)) {
    const quoted = [bin, ...userArgs].map((value) => (value === '' ? '""' : quoteCmdArg(value)));
    return {
      mode: 'cmd',
      command: process.env.ComSpec || 'cmd.exe',
      args: ['/d', '/s', '/c', quoted.join(' ')],
    };
  }
  return { mode: 'direct', command: bin, args: userArgs };
}

/**
 * Runs `claude` with `input` on stdin and resolves { stdout, stderr, code }.
 * Points the CLI at Git Bash (see findGitBash) so the project hooks run.
 */
export function runClaude(bin, args, { cwd, input = '', timeoutMs, label = 'Claude CLI', env = {} }) {
  const gitBash = findGitBash();
  const shellError = hookShellError(process.platform, gitBash, label);
  if (shellError) return Promise.reject(new Error(shellError));
  const launch = resolveClaudeLaunch(bin, args);
  return new Promise((resolve, reject) => {
    const child = spawn(launch.command, launch.args, {
      cwd,
      env: { ...process.env, ...(gitBash ? { CLAUDE_CODE_GIT_BASH_PATH: gitBash } : {}), ...env },
      stdio: ['pipe', 'pipe', 'pipe'],
      shell: false,
      windowsHide: true,
      ...(launch.mode === 'cmd' ? { windowsVerbatimArguments: true } : {}),
    });
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      child.kill('SIGTERM');
      reject(new Error(`${label} timed out after ${Math.round(timeoutMs / 1000)} seconds`));
    }, timeoutMs);
    child.stdout.on('data', (d) => {
      stdout += d;
    });
    child.stderr.on('data', (d) => {
      stderr += d;
    });
    child.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      // `claude -p --output-format json` exits 1 on is_error, with the reason in stdout.
      if (code !== 0 && !stdout.trim()) {
        reject(new Error(`${label} exited ${code}: ${String(stderr).trim().slice(0, 400)}`));
        return;
      }
      resolve({ stdout, stderr, code });
    });
    child.stdin.on('error', () => {
      // the process may exit before reading stdin; close/error handlers report it
    });
    child.stdin.end(input);
  });
}

/**
 * Git Bash for the CLI's hook shell on Windows. Claude Code only looks in the default
 * install folders, so a per-user Git install (AppData\Local\Programs\Git) is missed. The
 * CLI then runs hooks through PowerShell, where "$CLAUDE_PROJECT_DIR" is an empty PowerShell
 * variable, guard-mcp.mjs cannot be found, and every Atlassian call is denied.
 */
export function findGitBash() {
  if (process.platform !== 'win32') return null;
  const configured = process.env.CLAUDE_CODE_GIT_BASH_PATH;
  if (configured && fs.existsSync(configured)) return configured;
  try {
    const out = execSync('where git', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    for (const line of out.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)) {
      // <GitRoot>\cmd\git.exe, <GitRoot>\bin\git.exe, or <GitRoot>\<mingw>\bin\git.exe
      let dir = path.dirname(line);
      for (let i = 0; i < 3; i += 1) {
        const bash = path.join(dir, 'bin', 'bash.exe');
        if (fs.existsSync(bash)) return bash;
        dir = path.dirname(dir);
      }
    }
  } catch {
    // git not on PATH
  }
  return null;
}

/**
 * A headless run on Windows without Git Bash would run the guard hooks under PowerShell,
 * where they cannot load, so it is refused before it starts (audit F-20, F-01).
 */
export function hookShellError(platform, gitBash, label = 'Claude CLI') {
  if (platform !== 'win32' || gitBash) return null;
  return `${label} was not started: Git Bash was not found, so Claude Code would run the workspace safety hooks under PowerShell, where $CLAUDE_PROJECT_DIR is empty and the guards cannot load. Install Git for Windows, or set CLAUDE_CODE_GIT_BASH_PATH to its bin\\bash.exe.`;
}

/** Writes a one-server MCP config for --strict-mcp-config and returns its path and a cleanup. */
export function writeAtlassianMcpConfig(workspaceRoot) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jira-claude-mcp-'));
  const file = path.join(dir, 'mcp.json');
  fs.writeFileSync(file, JSON.stringify({ mcpServers: { atlassian: atlassianServerConfig(workspaceRoot) } }));
  return {
    file,
    cleanup: () => fs.rmSync(dir, { recursive: true, force: true }),
  };
}
