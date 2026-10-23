// Shared launcher for the Cursor CLI (`agent`). jira-sync and the dashboard
// bot runner both use it so Windows quoting stays in one place.
//
// On Windows the installed `agent.cmd` only forwards to PowerShell, and
// PowerShell forwards to `versions\<newest>\node.exe`. Spawning that node
// binary directly keeps quotes, `&`, `|`, and multi-line prompts intact.
// cmd.exe cuts a command at the first line break, and Node's default
// quoting turns inner quotes into `\"`, which cmd then tries to execute.

import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const SHIM_NAMES = new Set(['agent.cmd', 'cursor-agent.cmd', 'agent.ps1', 'cursor-agent.ps1']);

/** Same directory-name rule as cursor-agent.ps1 (date, optional time, commit). */
export const VERSION_DIR_RE = /^\d{4}\.\d{1,2}\.\d{1,2}(?:-\d{2}-\d{2}-\d{2})?-[a-f0-9]+$/;

/** Quote one argument for cmd.exe when using /d /s /c (paths with spaces stay intact). */
export function quoteCmdArg(value) {
  const s = String(value);
  if (!/[\s"]/u.test(s)) return s;
  return `"${s.replace(/"/g, '""')}"`;
}

function versionDateKey(name) {
  const [year, month, day] = name.split('-')[0].split('.');
  return Number(year + month.padStart(2, '0') + day.padStart(2, '0'));
}

function nodeEntryIn(dir) {
  const nodeExe = path.join(dir, 'node.exe');
  const indexJs = path.join(dir, 'index.js');
  if (fs.existsSync(nodeExe) && fs.existsSync(indexJs)) return { nodeExe, indexJs };
  return null;
}

function newestVersionEntry(shimDir) {
  const versionsDir = path.join(shimDir, 'versions');
  let names;
  try {
    names = fs
      .readdirSync(versionsDir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && VERSION_DIR_RE.test(entry.name))
      .map((entry) => entry.name);
  } catch {
    return null;
  }
  names.sort((a, b) => versionDateKey(b) - versionDateKey(a) || b.localeCompare(a));
  for (const name of names) {
    const entry = nodeEntryIn(path.join(versionsDir, name));
    if (entry) return entry;
  }
  return null;
}

/**
 * Decides how to start the Cursor CLI.
 * On Windows, a shim with a versioned node.exe returns that binary plus index.js.
 * Anything else on Windows falls back to cmd.exe, and refuses a multi-line
 * argument because cmd.exe would execute the second line as a new command.
 */
export function resolveAgentLaunch(agentBin, args) {
  const userArgs = args.map((value) => String(value));
  if (process.platform !== 'win32') {
    return { mode: 'direct', command: agentBin, args: userArgs, env: {} };
  }

  const base = path.basename(agentBin).toLowerCase();
  if (SHIM_NAMES.has(base)) {
    const dir = path.dirname(agentBin);
    const entry = nodeEntryIn(dir) || newestVersionEntry(dir);
    if (entry) {
      const env = { CURSOR_INVOKED_AS: path.basename(agentBin) };
      if (!process.env.NODE_COMPILE_CACHE && process.env.LOCALAPPDATA) {
        env.NODE_COMPILE_CACHE = path.join(process.env.LOCALAPPDATA, 'cursor-compile-cache');
      }
      return {
        mode: 'direct',
        command: entry.nodeExe,
        args: [entry.indexJs, ...userArgs],
        env,
      };
    }
  }

  if (userArgs.some((value) => /[\r\n]/u.test(value))) {
    const versionsDir = path.join(path.dirname(agentBin), 'versions');
    throw new Error(
      `Cursor CLI on Windows needs node.exe under ${versionsDir}; multi-line prompts cannot pass through cmd.exe`
    );
  }

  const command = [quoteCmdArg(agentBin), ...userArgs.map(quoteCmdArg)].join(' ');
  return {
    mode: 'cmd',
    command: process.env.ComSpec || 'cmd.exe',
    args: ['/d', '/s', '/c', command],
    env: {},
  };
}

export function spawnAgentProcess(agentBin, args, options = {}) {
  const launch = resolveAgentLaunch(agentBin, args);
  const env = { ...(options.env || process.env), ...launch.env };
  return spawn(launch.command, launch.args, {
    ...options,
    env,
    shell: false,
    windowsHide: true,
    ...(launch.mode === 'cmd' ? { windowsVerbatimArguments: true } : {}),
  });
}
