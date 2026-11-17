// Chat service for the Office chat panels (DASH-2 Phase 2).
//
// Runs Claude Code chats through an injected engine (the Claude Agent SDK in
// production, a fake in tests) and turns their messages into small panel
// events. The workspace is every chat's cwd and the `.claude/settings.json`
// hooks load unchanged (E6, E12). A Default chat is an ordinary IDE chat
// (BROMPTON_RUN_MODE unset). A task profile (DASH-3) sets a stricter run mode,
// so the hooks hold its wall, and the callback below then allows without asking
// only what sits inside the profile's write roots or read-only shell list.
// Nothing here can loosen a guard, and `bypassPermissions` is refused.
//
// Approvals and questions come through the engine's permission callback. The
// service parks each one until the panel or the Brommie bubble answers, and a
// timeout denies it. Hiding a panel never touches a parked request; only Stop
// does.

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { assessWorkspaceWrite, toWorkspaceRelative } from '../scripts/hooks/write-scope.mjs';
import { branchOf } from '../scripts/hooks/devops-scope.mjs';
import { assessShipWrite, targetRepositoriesOf } from '../scripts/hooks/ship-scope.mjs';
import { locateProductPath } from '../scripts/devops-ownership.mjs';
import { findGitBash, hookShellError } from './claude-cli.mjs';
import { cacheShare, contextSummary, filePreview, hookSaid, requestRisk } from './public/office/chat-model.js';

export const DEFAULT_SOFT_LIMIT = 6;
export const DEFAULT_APPROVAL_TIMEOUT_MS = 15 * 60 * 1000;
const EVENT_LOG_LIMIT = 3000;
/** How long a stopped chat stays listed so its panel can catch up, before its log is freed. */
export const DEFAULT_STOPPED_TTL_MS = 10 * 60 * 1000;
/** The longest string a logged tool input keeps (the panel shows at most this much). */
export const INPUT_TEXT_LIMIT = 20000;

/**
 * A copy of a tool call's input for the event log, with every string cut to INPUT_TEXT_LIMIT. A Write
 * of a large file would otherwise sit in memory up to 3,000 times over. The approval itself keeps the
 * full input, because that is what the engine runs when the developer allows it.
 */
export function clipInput(value, depth = 0) {
  if (typeof value === 'string') {
    return value.length > INPUT_TEXT_LIMIT ? `${value.slice(0, INPUT_TEXT_LIMIT)}\n… (${value.length - INPUT_TEXT_LIMIT} more characters not kept)` : value;
  }
  if (!value || typeof value !== 'object' || depth > 6) return value;
  if (Array.isArray(value)) return value.map((v) => clipInput(v, depth + 1));
  const out = {};
  for (const [k, v] of Object.entries(value)) out[k] = clipInput(v, depth + 1);
  return out;
}

/**
 * "Allow for this chat" (Phase 7 security review): only the SDK's allow-rule suggestions are kept, and
 * each is pinned to this session. A suggestion can name localSettings, projectSettings or userSettings,
 * which would write a lasting rule into a settings file for every later chat, or be a setMode change
 * such as acceptEdits; neither may come from a panel click.
 */
export function sessionRules(suggestions) {
  return (Array.isArray(suggestions) ? suggestions : [])
    .filter((s) => s && s.type === 'addRules' && s.behavior === 'allow' && Array.isArray(s.rules) && s.rules.length)
    .map((s) => ({ type: 'addRules', rules: s.rules, behavior: 'allow', destination: 'session' }));
}

/**
 * Permission modes a profile may ask for. `bypassPermissions` never: it skips the hooks' asks and the
 * human. `acceptEdits` neither: it would approve every edit with no folder check. `auto` (DASH-3 D13)
 * lets the SDK's classifier approve routine calls; hooks still run first, so a hook deny blocks and a
 * hook or ask-rule ask still reaches the panel (checked live, probe-auto-mode.mjs). A ship profile
 * may not use auto until it has its own decision (D13 d).
 */
export const PROFILE_PERMISSION_MODES = new Set(['default', 'auto', 'plan', 'dontAsk']);
/** Modes the panel switcher offers on a live chat: Auto, Ask (default) and Plan. */
export const SWITCH_PERMISSION_MODES = new Set(['auto', 'default', 'plan']);
export const CHAT_EFFORTS = new Set(['low', 'medium', 'high', 'xhigh', 'max']);
/** D12: what a panel chat starts on unless its profile or the switcher names otherwise. */
export const DEFAULT_CHAT_MODEL = 'claude-sonnet-5-5';
export const DEFAULT_CHAT_EFFORT = 'medium';
/** D13: the mode every panel profile starts in. */
export const DEFAULT_CHAT_MODE = 'auto';
const MODEL_NAME = /^[a-z0-9][a-z0-9.\-[\]]{0,80}$/i;
// `group`, `command` and `hint` are picker text only (profileSummary); they never reach the engine.
const PROFILE_KEYS = new Set(['id', 'label', 'description', 'group', 'command', 'hint', 'model', 'effort', 'permissionMode', 'allowedTools', 'disallowedTools', 'appendSystemPrompt', 'runMode', 'writeRoots', 'shellAllow', 'agents']);
const WRITE_TOOLS = ['Write', 'Edit', 'MultiEdit', 'NotebookEdit'];
const SHELL_TOOLS = new Set(['Bash', 'PowerShell']);

/**
 * Run modes a task profile may set (write-scope.mjs). `ide` is not one: it is what a chat without a
 * run mode already is, and it never auto-approves (D5).
 */
export const PROFILE_RUN_MODES = new Set(['scout', 'config', 'ship']);
/** A Jira-style ticket id, as BROMPTON_TICKET carries it to the DevOps scope hook. */
export const TICKET_ID = /^[A-Z][A-Z0-9]{0,15}-\d{1,7}$/;

/**
 * Shell commands a task profile may let through without asking (D4, decided 2026-11-16). Each entry
 * matches the start of one plain command; `*` stands for a file-name part. shellAllowed() refuses
 * anything chained, redirected or substituted, and the flags that make git write or run a program.
 */
export const READ_ONLY_SHELL = Object.freeze(['git status', 'git diff', 'git log', 'git show', 'git fetch', 'npm test', 'node scripts/check-*.mjs']);
const SHELL_META = /[;&|<>`$(){}\r\n\\]/;
const SHELL_RISKY_ARGS = /(?:^|\s)(?:--output\b|--upload-pack\b|--receive-pack\b|--exec\b|--ext-diff\b|--textconv\b|-o\b)/i;

/** The D4 entry a command matches, or null. A profile names the entries it uses in `shellAllow`. */
export function shellAllowed(command, patterns) {
  const cmd = String(command || '').trim();
  if (!cmd || SHELL_META.test(cmd) || SHELL_RISKY_ARGS.test(cmd)) return null;
  for (const pattern of patterns || []) {
    const body = pattern.split('*').map((part) => part.replace(/[.+?^[\]]/g, '\\$&')).join('[\\w-]+');
    if (new RegExp(`^${body}(?:\\s|$)`).test(cmd)) return pattern;
  }
  return null;
}

// Fields a profile subagent may set (sdk.d.ts:38-108). Not permissionMode: a subagent in acceptEdits
// would approve its own edits without reaching the callback. Not mcpServers: a server the MCP guard
// has never seen (sdk-notes.md §6).
const AGENT_KEYS = new Set(['description', 'prompt', 'tools', 'disallowedTools', 'model', 'effort', 'maxTurns', 'background', 'skills']);
const AGENT_NAME = /^[a-z][a-z0-9-]{0,40}$/;

function checkAgents(agents) {
  if (agents == null) return null;
  if (typeof agents !== 'object' || Array.isArray(agents)) throw new Error('agents must map a name to a subagent.');
  const out = {};
  for (const [name, def] of Object.entries(agents)) {
    if (!AGENT_NAME.test(name)) throw new Error(`The subagent name "${name}" must be lowercase letters, digits and dashes.`);
    if (!def || typeof def !== 'object') throw new Error(`The subagent ${name} must be an object.`);
    const extra = Object.keys(def).filter((key) => !AGENT_KEYS.has(key));
    if (extra.length) throw new Error(`A profile subagent cannot set ${extra.join(', ')}.`);
    if (typeof def.description !== 'string' || !def.description.trim() || typeof def.prompt !== 'string' || !def.prompt.trim()) {
      throw new Error(`The subagent ${name} needs a description and a prompt.`);
    }
    out[name] = { ...def };
  }
  return Object.keys(out).length ? out : null;
}

/**
 * Checks a profile's write roots: workspace-relative folders ending in `/`, inside the workspace, each
 * one a place the scope hook allows in that run mode. The callback then never removes a prompt for a
 * write the hook would refuse.
 */
function checkWriteRoots(roots, runMode) {
  for (const root of roots) {
    if (!/^[\w.-][\w./-]*\/$/.test(root) || root.split('/').some((part) => part === '..' || part === '.')) {
      throw new Error(`The write root "${root}" must be a folder inside the workspace, written like .wiki/.`);
    }
    if (!assessWorkspaceWrite(`${root}x`, runMode).allowed) {
      throw new Error(`The write root "${root}" is one the scope hook refuses in ${runMode} mode.`);
    }
  }
  return roots;
}

/**
 * A task profile for one skill (DASH-3 D1). The run mode reaches the hooks through chatEnv, so the
 * scope hook refuses anything outside that mode; the callback removes the prompt only for a write
 * under `writeRoots` or a command on the D4 list.
 */
function taskProfile({ id, label, command, description, group, runMode, writeRoots }) {
  const roots = writeRoots.join(' and ');
  return Object.freeze({
    id,
    label,
    description,
    group,
    command,
    model: DEFAULT_CHAT_MODEL,
    effort: DEFAULT_CHAT_EFFORT,
    permissionMode: DEFAULT_CHAT_MODE,
    allowedTools: [],
    disallowedTools: [],
    appendSystemPrompt: `This chat was started from the dashboard's ${label} task profile, for ${command}. The hooks run it in ${runMode} mode. Writes under ${roots} and the read-only commands (${READ_ONLY_SHELL.join(', ')}) go through without asking. Anything else goes to auto mode's classifier, asks the developer, or is refused by the scope hook, so keep your writes inside ${roots} and describe any other change instead of making it.`,
    runMode,
    writeRoots: Object.freeze([...writeRoots]),
    shellAllow: Object.freeze([...READ_ONLY_SHELL]),
  });
}

// D2: the scout family writes all of .wiki/ (the hook still refuses raw/) and .scratch/work/.
const NOTE_ROOTS = ['.wiki/', '.scratch/work/'];
// D10 (2026-11-16, as recommended): config keeps the hook as it is, so scripts/ and dashboard/ stay in a Default chat.
const CONFIG_ROOTS = ['.cursor/', '.wiki/', '.scratch/'];

/**
 * The profiles the new-chat picker offers. Default and the read-only Scout (E11) ask about every
 * write. The task profiles (DASH-3 Phase 3) write inside their roots without asking.
 */
export const CHAT_PROFILES = Object.freeze({
  default: Object.freeze({
    id: 'default',
    label: 'Default',
    description: 'An ordinary Claude Code chat in the workspace, under the same hooks as a Desktop chat.',
    group: 'chat',
    hint: 'auto mode, hooks still ask',
    model: DEFAULT_CHAT_MODEL,
    effort: DEFAULT_CHAT_EFFORT,
    permissionMode: DEFAULT_CHAT_MODE,
    allowedTools: [],
    disallowedTools: [],
    appendSystemPrompt: '',
  }),
  scout: Object.freeze({
    id: 'scout',
    label: 'Scout (read-only)',
    description: 'Reads, searches and answers. The file-editing tools (Write, Edit, MultiEdit, NotebookEdit) are switched off. Shell commands still run under the guards, so ask it not to write through the shell.',
    group: 'chat',
    hint: 'read-only, no edits',
    model: DEFAULT_CHAT_MODEL,
    effort: DEFAULT_CHAT_EFFORT,
    permissionMode: DEFAULT_CHAT_MODE,
    allowedTools: [],
    disallowedTools: WRITE_TOOLS,
    appendSystemPrompt: 'This is a read-only Scout chat started from the dashboard. Do not create, edit or delete files, including through shell commands. If a change is needed, describe it and let the developer start a Default chat.',
  }),
  'refine-story': taskProfile({ id: 'refine-story', label: 'Refine story', command: '/refine-story', group: 'notes', runMode: 'scout', writeRoots: NOTE_ROOTS, description: 'Co-BA refinement: brief, PO questions and manifest for one story.' }),
  'triage-bug': taskProfile({ id: 'triage-bug', label: 'Triage bug', command: '/triage-bug', group: 'notes', runMode: 'scout', writeRoots: NOTE_ROOTS, description: 'Symptom to probable root cause and a fix plan for one bug.' }),
  'technical-analysis': taskProfile({ id: 'technical-analysis', label: 'Technical analysis', command: '/technical-analysis', group: 'notes', runMode: 'scout', writeRoots: NOTE_ROOTS, description: 'Jira Technical Analysis, agent spec and blueprint for a refined story.' }),
  'teach-me': taskProfile({ id: 'teach-me', label: 'Teach me', command: '/teach-me', group: 'notes', runMode: 'scout', writeRoots: NOTE_ROOTS, description: 'Explains a flow or ticket and files what it learns into the wiki.' }),
  'stow-knowledge': taskProfile({ id: 'stow-knowledge', label: 'Stow knowledge', command: '/stow-knowledge', group: 'notes', runMode: 'scout', writeRoots: NOTE_ROOTS, description: "Folds a finished ticket's facts and decisions into the wiki." }),
  // Phase 4 (D3): no fixed write roots. The ticket's targetRepositories decide where it writes, in the
  // scope hook and in profileAutoAllow. Not auto mode (D13 d): everything the profile does not allow asks.
  'implement-ticket': Object.freeze({
    id: 'implement-ticket',
    label: 'Implement ticket',
    description: "Writes code for a ticket that is ready to implement, in the repositories its manifest targets.",
    group: 'code',
    command: '/implement-ticket',
    model: DEFAULT_CHAT_MODEL,
    effort: DEFAULT_CHAT_EFFORT,
    permissionMode: 'default',
    allowedTools: [],
    disallowedTools: [],
    appendSystemPrompt: "This chat was started from the dashboard's Implement ticket task profile, for /implement-ticket. The hooks run it in ship mode. Edits in the ticket's target repositories, while each is on its feature/<ticket>-* branch, the ticket's own notes under .scratch/work/<ticket>/, and the read-only commands (" + READ_ONLY_SHELL.join(', ') + ") go through without asking. Everything else asks the developer. The scope hook refuses a write to any other repository and the shell guard refuses commits and pushes in product repositories, so describe those instead of attempting them.",
    runMode: 'ship',
    writeRoots: Object.freeze([]),
    shellAllow: Object.freeze([...READ_ONLY_SHELL]),
  }),
  'evolve-workflow': taskProfile({ id: 'evolve-workflow', label: 'Evolve workflow', command: '/evolve-workflow', group: 'workflow', runMode: 'config', writeRoots: CONFIG_ROOTS, description: 'Changes the workflow itself: skills, agents, rules and templates.' }),
});

// What each run mode's scope hook still asks about or refuses (write-scope.mjs, guard-shell.mjs), for the picker.
const MODE_ASKS = {
  ship: 'Every shell command beyond the read-only list (creating the feature branch, installs), edits before a repository is on its feature/<ticket>-* branch, and anything a hook flags.',
  scout: 'Any other shell command, web fetches, and anything a hook or your own ask rule flags (a DevOps shared path, for example).',
  config: 'AGENTS.md, CLAUDE.md, USAGE_GUIDE.md and README.md (the hook allows them, but a write root is a folder), any other shell command including setup-workspace.ps1, and anything a hook flags.',
};
const MODE_REFUSES = {
  ship: "Repositories the ticket's manifest does not list, DevOps-owned paths without approval, commits and pushes in product repositories, and .wiki/raw/. The hooks refuse these whatever you click.",
  scout: 'Product repositories, dashboard/, scripts/, workflow files and .wiki/raw/. The scope hook refuses these whatever you click.',
  config: 'Product repositories, dashboard/, scripts/, direct edits to .claude/, and .wiki/raw/. The scope hook refuses these whatever you click.',
};

/** Ticket folders under .scratch/work/, newest first, for the picker's ticket box. */
export function listTicketFolders(workspaceRoot, { limit = 60 } = {}) {
  const dir = path.join(String(workspaceRoot || ''), '.scratch', 'work');
  let entries = [];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return [];
  }
  return entries
    .filter((e) => e.isDirectory() && TICKET_ID.test(e.name))
    .map((e) => {
      let at = 0;
      try { at = fs.statSync(path.join(dir, e.name)).mtimeMs; } catch { /* keep 0 */ }
      return { id: e.name, at };
    })
    .sort((a, b) => b.at - a.at || a.id.localeCompare(b.id))
    .slice(0, limit)
    .map((e) => e.id);
}

function modeWords(mode) {
  return mode === 'auto'
    ? 'Auto mode: a classifier approves routine calls, and anything a hook or your ask rules flag still asks you.'
    : 'Every remaining write asks you.';
}

/** What a profile allows, in words, for the picker. */
export function profileSummary(profile) {
  const off = profile.disallowedTools || [];
  const mode = profile.runMode || null;
  return {
    id: profile.id,
    label: profile.label,
    description: profile.description || '',
    group: profile.group || 'chat',
    command: profile.command || null,
    hint: profile.hint || '',
    // D2: a ticket is optional for scout and config, required for ship, and refused without a run mode.
    ticket: mode === 'ship' ? 'required' : mode ? 'optional' : 'none',
    boundary: mode ? {
      roots: [...(profile.writeRoots || [])],
      shell: [...(profile.shellAllow || [])],
      asks: MODE_ASKS[mode] || 'Everything else asks you.',
      refuses: MODE_REFUSES[mode] || '',
    } : null,
    model: profile.model || DEFAULT_CHAT_MODEL,
    effort: profile.effort || DEFAULT_CHAT_EFFORT,
    permissionMode: profile.permissionMode || 'default',
    toolsOff: [...off],
    runMode: profile.runMode || null,
    writeRoots: [...(profile.writeRoots || [])],
    shellAllow: [...(profile.shellAllow || [])],
    allows: profile.runMode === 'ship'
      ? "Edits in the ticket's target repositories on its feature branch, the ticket's own notes, and read-only commands, without asking. Anything else asks you."
      : profile.runMode && (profile.writeRoots?.length || profile.shellAllow?.length)
      ? `Writes under ${(profile.writeRoots || []).join(', ') || 'no folder'} without asking${profile.shellAllow?.length ? ', and read-only commands' : ''}. Anything else asks you.`
      : off.length ? `Everything except ${off.join(', ')}. ${modeWords(profile.permissionMode)}` : `Every tool. ${modeWords(profile.permissionMode)}`,
  };
}

/** Validates a profile. Returns { profile } or { error }. Unknown keys are refused so nothing can smuggle engine options in. */
export function validateProfile(input) {
  const profile = input && typeof input === 'object' ? input : {};
  const unknown = Object.keys(profile).filter((key) => !PROFILE_KEYS.has(key));
  if (unknown.length) return { error: `A chat profile cannot set ${unknown.join(', ')}.` };
  const mode = profile.permissionMode || 'default';
  if (!PROFILE_PERMISSION_MODES.has(mode)) return { error: `A chat profile cannot use the ${mode} permission mode.` };
  if (mode === 'auto' && profile.runMode === 'ship') return { error: 'A ship profile cannot use auto mode until it has its own decision (DASH-3 D13 d).' };
  if (profile.effort != null && !CHAT_EFFORTS.has(String(profile.effort))) return { error: `Effort must be one of ${[...CHAT_EFFORTS].join(', ')}.` };
  const list = (value, name) => {
    if (value == null) return [];
    if (!Array.isArray(value) || value.some((item) => typeof item !== 'string' || !item.trim())) {
      throw new Error(`${name} must be a list of tool names.`);
    }
    return value.map((item) => item.trim());
  };
  try {
    if (list(profile.allowedTools, 'allowedTools').length) {
      return { error: 'A chat profile cannot pre-approve tools. A task profile allows writes only through its write roots.' };
    }
    const runMode = profile.runMode == null ? null : String(profile.runMode);
    if (runMode === 'ide') return { error: 'A profile cannot set the ide run mode: an ide chat never auto-approves. Leave runMode out instead.' };
    if (runMode && !PROFILE_RUN_MODES.has(runMode)) return { error: `"${runMode}" is not a run mode a profile can set.` };
    const writeRoots = list(profile.writeRoots, 'writeRoots');
    const shellAllow = list(profile.shellAllow, 'shellAllow');
    if (!runMode && (writeRoots.length || shellAllow.length)) {
      return { error: 'Write roots and a shell list need a run mode (scout, config or ship), so the hooks hold the same wall.' };
    }
    if (runMode === 'ship' && writeRoots.length) {
      return { error: "A ship profile's write roots come from its ticket's target repositories (Phase 4), not from a fixed list." };
    }
    const unlisted = shellAllow.filter((cmd) => !READ_ONLY_SHELL.includes(cmd));
    if (unlisted.length) return { error: `Only the read-only shell list (D4) can pass without asking, not ${unlisted.join(', ')}.` };
    checkWriteRoots(writeRoots, runMode);
    const agents = checkAgents(profile.agents);
    return {
      profile: {
        id: String(profile.id || 'custom'),
        label: String(profile.label || profile.id || 'Custom'),
        model: profile.model ? String(profile.model) : null,
        effort: profile.effort ? String(profile.effort) : null,
        permissionMode: mode,
        allowedTools: list(profile.allowedTools, 'allowedTools'),
        disallowedTools: list(profile.disallowedTools, 'disallowedTools'),
        appendSystemPrompt: String(profile.appendSystemPrompt || ''),
        runMode,
        writeRoots,
        shellAllow,
        agents,
      },
    };
  } catch (err) {
    return { error: err.message };
  }
}

// Variables a parent Claude Code session sets for its own children. A panel chat must not inherit
// them (spike note: "the child inherits the dashboard's environment"), nor a bot run's mode or ticket.
// The developer's own off switch for subagent progress summaries passes through (DASH-3 D6).
const STRIPPED_ENV = /^(CLAUDECODE|CLAUDE_CODE_(?!GIT_BASH_PATH$|DISABLE_AGENT_PROGRESS_SUMMARIES$).*|CLAUDE_AGENT_SDK_.*|BROMPTON_RUN_MODE|BROMPTON_TICKET|BROMPTON_CHAT_PANEL)$/i;

/** The chat's environment. `scope` carries a task profile's run mode and the chat's ticket (DASH-3). */
export function chatEnv(baseEnv, gitBash, scope = {}) {
  const env = {};
  for (const [key, value] of Object.entries(baseEnv || {})) {
    if (value != null && !STRIPPED_ENV.test(key)) env[key] = value;
  }
  if (gitBash) env.CLAUDE_CODE_GIT_BASH_PATH = gitBash;
  // A headless Claude Code session leaves out the task-list tools (TaskCreate, TaskUpdate) unless this
  // is set, and the panel's todo strip shows them. A planning aid only: it changes no permission.
  env.CLAUDE_CODE_ENABLE_TODO_TOOLS = 'true';
  // D9: guard-shell answers {} instead of an explicit allow here, so every shell call reaches the panel.
  env.BROMPTON_CHAT_PANEL = '1';
  if (scope.runMode) env.BROMPTON_RUN_MODE = scope.runMode;
  if (scope.ticket) env.BROMPTON_TICKET = scope.ticket;
  return env;
}

/**
 * Ship profile (D3): a write inside a target repository of the ticket, while that repository sits on
 * feature/<ticket>-*, or inside the ticket's own notes folder. The scope hook has already refused any
 * other repository; this only removes the prompt where the hook agrees. A repository on another branch
 * still asks, so the feature branch is made on purpose (creating it asks too).
 */
function shipAutoAllow(raw, root, ticket) {
  const abs = path.resolve(root, raw);
  const rel = toWorkspaceRelative(abs, root);
  if (rel.startsWith(`.scratch/work/${ticket}/`)) return `Allowed by profile: ${ticket}'s own notes`;
  const verdict = assessShipWrite(abs, { env: { BROMPTON_TICKET: ticket }, workspace: root });
  if (!verdict?.allowed) return null;
  const where = locateProductPath(abs, { home: '' });
  const branch = where ? branchOf(where.repoRoot) : '';
  if (!branch.startsWith(`feature/${ticket}-`)) return null;
  return `Allowed by profile: ${where.repo} is a target of ${ticket}, on ${branch}`;
}

/**
 * Why a task profile lets this call through without asking, or null to ask the developer as usual.
 * The hooks have already run (sdk-notes.md §1), so this only removes a prompt; it never widens access.
 */
export function profileAutoAllow(profile, toolName, input, opts = {}, { root, permissionMode, ticket } = {}) {
  if (!profile?.runMode) return null; // an ide chat never auto-approves (D5)
  if (permissionMode === 'plan') return null; // Plan sends edits here even under an allow rule (§3)
  if (opts.matchedAskRule || opts.blockedPath) return null; // the developer's own ask rule, or an outside path (§2)
  // A hook, rule or safety-check ask reaches the developer; only a plain prompt can be removed (§9).
  if (opts.decisionReasonType && opts.decisionReasonType !== 'other') return null;
  if (WRITE_TOOLS.includes(toolName)) {
    const raw = String(input?.file_path || input?.notebook_path || '');
    if (!raw || !root) return null;
    if (profile.runMode === 'ship') return shipAutoAllow(raw, root, ticket);
    const rel = toWorkspaceRelative(raw, root);
    // The scope hook's own rule refuses a path outside the workspace in scout and config mode.
    if (!rel || !assessWorkspaceWrite(rel, profile.runMode).allowed) return null;
    const hit = (profile.writeRoots || []).find((dir) => rel.startsWith(dir));
    return hit ? `Allowed by profile: inside ${hit}` : null;
  }
  if (SHELL_TOOLS.has(toolName)) {
    const hit = shellAllowed(input?.command, profile.shellAllow);
    return hit ? `Allowed by profile: read-only command (${hit})` : null;
  }
  return null;
}

/**
 * Phase 4: why a ship chat cannot start on this ticket, or null. A manifest that records DevOps ownership
 * with nobody's approval stops /implement-ticket (AGENTS.md section 5). An unreadable manifest is not
 * refused here: the scope hook then denies every product write with its own words.
 */
export function devopsHold(ticketId, workspaceRoot) {
  let manifest = null;
  try {
    manifest = JSON.parse(fs.readFileSync(path.join(workspaceRoot, '.scratch', 'work', ticketId, 'manifest.json'), 'utf8').replace(/^﻿/, ''));
  } catch {
    return null;
  }
  const d = manifest?.devops;
  if (d?.owned === true && !(typeof d.approvedBy === 'string' && d.approvedBy.trim())) {
    return `${ticketId} changes paths DevOps owns and nobody has approved them yet. Ask DevOps, record who approved in the manifest's devops.approvedBy, then start again.`;
  }
  return null;
}

/**
 * D13 (a): whether the SDK's model list says this model supports auto mode. true or false when the
 * model is listed by its exact id or alias, null when it is not (the init message's mode decides then).
 */
export function autoModeSupport(models, model) {
  const want = String(model || '');
  const hit = (Array.isArray(models) ? models : []).find((m) => m && m.value === want);
  if (!hit) return null;
  return hit.supportsAutoMode === true;
}

/**
 * D14: token totals from a result's modelUsage (every model call in the query pipeline, cumulative
 * across turns; the permission classifier is not in it, sdk.d.ts ModelUsage). null when absent.
 */
export function usageTotals(modelUsage) {
  if (!modelUsage || typeof modelUsage !== 'object') return null;
  const t = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };
  for (const u of Object.values(modelUsage)) {
    t.input += Number(u?.inputTokens) || 0;
    t.output += Number(u?.outputTokens) || 0;
    t.cacheRead += Number(u?.cacheReadInputTokens) || 0;
    t.cacheWrite += Number(u?.cacheCreationInputTokens) || 0;
  }
  return { ...t, total: t.input + t.output + t.cacheRead + t.cacheWrite };
}

/**
 * D14: the latest cost and tokens per session, for History. File-backed in the dashboard (git-ignored),
 * in memory in tests. A result's totals are cumulative, so each one replaces the last.
 */
export function createSessionUsageStore({ file = null } = {}) {
  let records = {};
  if (file) {
    try {
      const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) records = parsed;
    } catch {
      records = {};
    }
  }
  return {
    get(sessionId) {
      const rec = records[sessionId];
      return rec && typeof rec === 'object' ? { costUsd: rec.costUsd ?? null, tokens: rec.tokens ?? null } : null;
    },
    set(sessionId, rec) {
      records[sessionId] = { costUsd: rec.costUsd ?? null, tokens: rec.tokens ?? null };
      if (!file) return;
      try {
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, `${JSON.stringify(records, null, 2)}\n`);
      } catch {
        // a lost record only hides a cost in History
      }
    },
  };
}

/**
 * Which profile and ticket each session was started with, so a resume cannot change them
 * (sdk-notes.md §7). File-backed in the dashboard; in memory when no file is given (tests).
 */
export function createSessionProfileStore({ file = null } = {}) {
  let records = {};
  if (file) {
    try {
      const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) records = parsed;
    } catch {
      records = {};
    }
  }
  return {
    get(sessionId) {
      const rec = records[sessionId];
      return rec && typeof rec.profile === 'string' ? { profile: rec.profile, ticket: rec.ticket || null } : null;
    },
    set(sessionId, rec) {
      records[sessionId] = { profile: rec.profile, ticket: rec.ticket || null };
      if (!file) return;
      try {
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, `${JSON.stringify(records, null, 2)}\n`);
      } catch {
        // a lost record means the session reopens only as a Default chat, the safe side
      }
    },
  };
}

/** The folders of a ticket's target repositories that exist beside or inside the workspace. */
export function shipRepoDirs(ticketId, workspaceRoot) {
  const repos = targetRepositoriesOf(ticketId, workspaceRoot) || [];
  const dirs = [];
  for (const repo of repos) {
    const hit = [path.join(workspaceRoot, repo), path.join(workspaceRoot, '..', repo)].find((dir) => {
      try { return fs.statSync(dir).isDirectory(); } catch { return false; }
    });
    if (hit) dirs.push(path.resolve(hit));
  }
  return dirs;
}

/**
 * Engine options for one chat. The profile fills only its own fields; the safety-relevant ones
 * (settings sources, cwd, env, prompt preset) are set here after it and cannot be overridden.
 */
export function buildEngineOptions({ profile, workspaceRoot, gitBash, baseEnv = process.env, resume = null, resumeAt = null, model = null, effort = null, permissionMode = null, ticket = null }) {
  const options = {
    model: model || profile.model || DEFAULT_CHAT_MODEL,
    permissionMode: permissionMode || profile.permissionMode,
    allowedTools: [],
    disallowedTools: [...profile.disallowedTools],
    systemPrompt: { type: 'preset', preset: 'claude_code', ...(profile.appendSystemPrompt ? { append: profile.appendSystemPrompt } : {}) },
    // All three sources, so `.claude/settings.json` and its four hooks always load.
    settingSources: ['user', 'project', 'local'],
    cwd: workspaceRoot,
    env: chatEnv(baseEnv, gitBash, { runMode: profile.runMode, ticket }),
    includePartialMessages: true,
    // Phase 8: hook_response messages, so a tool card can show what a guard said. Read only.
    includeHookEvents: true,
    // Phase 8: a backup before each Write, Edit or NotebookEdit, so a rewind can put files back.
    enableFileCheckpointing: true,
    // DASH-3 D6: short model-written "what this subagent is doing" lines for the dock and the Office.
    agentProgressSummaries: true,
    allowDangerouslySkipPermissions: false,
  };
  // Phase 4: a path outside the working folder carries `blockedPath` and always asks (sdk-notes.md §2), so a
  // ship chat mounts its ticket's target repositories, found at ./<repo> or ../<repo> as /implement-ticket's
  // Repository Mount Gate does. Only repos the manifest lists, and only ones that exist.
  if (profile.runMode === 'ship' && ticket) {
    const dirs = shipRepoDirs(ticket, workspaceRoot);
    if (dirs.length) options.additionalDirectories = dirs;
  }
  // A profile's own subagents, passed afresh on every query, resume and rewind (sdk-notes.md §7).
  if (profile.agents) options.agents = profile.agents;
  if (resume) options.resume = resume;
  // Rewind: resume the session only up to the last entry before the chosen message.
  if (resume && resumeAt) options.resumeSessionAt = resumeAt;
  options.effort = effort || profile.effort || DEFAULT_CHAT_EFFORT;
  return options;
}

/**
 * Checks the switcher's settings (model, effort, mode) for a start or a live change. Returns
 * { settings } with only the keys given, or { error }. A null model or effort means the profile's own (D12).
 */
export function checkChatSettings(input = {}) {
  const settings = {};
  if ('model' in input) {
    const model = input.model == null || input.model === '' ? null : String(input.model);
    if (model && !MODEL_NAME.test(model)) return { error: 'That model name is not valid.' };
    settings.model = model;
  }
  if ('effort' in input) {
    const effort = input.effort == null || input.effort === '' ? null : String(input.effort);
    if (effort && !CHAT_EFFORTS.has(effort)) return { error: `Effort must be one of ${[...CHAT_EFFORTS].join(', ')}.` };
    settings.effort = effort;
  }
  if ('permissionMode' in input && input.permissionMode != null) {
    const mode = String(input.permissionMode);
    if (!SWITCH_PERMISSION_MODES.has(mode)) return { error: `A chat can switch only between ${[...SWITCH_PERMISSION_MODES].join(' and ')} modes.` };
    settings.permissionMode = mode;
  }
  return { settings };
}

const IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/gif', 'image/webp']);
export const IMAGE_LIMITS = Object.freeze({ count: 4, base64Chars: 1_000_000 });

/** Checks pasted images: [{ mediaType, data (base64) }]. Returns { images } or { error }. */
export function checkImages(input) {
  if (input == null) return { images: [] };
  if (!Array.isArray(input)) return { error: 'Images must be a list.' };
  if (input.length > IMAGE_LIMITS.count) return { error: `Attach at most ${IMAGE_LIMITS.count} images to one message.` };
  const images = [];
  for (const item of input) {
    const mediaType = String(item?.mediaType || '');
    const data = String(item?.data || '');
    if (!IMAGE_TYPES.has(mediaType)) return { error: 'Images must be PNG, JPEG, GIF or WebP.' };
    if (!data || data.length > IMAGE_LIMITS.base64Chars || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) {
      return { error: 'An image is empty, too large (about 750 KB each) or not base64.' };
    }
    images.push({ mediaType, data });
  }
  return { images };
}

/** Why chats cannot start on this machine, or null. Git Bash is required on Windows (E12). */
export function chatStartBlocker({ platform = process.platform, gitBash, engineError = null }) {
  const shell = hookShellError(platform, gitBash, 'The chat');
  if (shell) return shell;
  if (engineError) return engineError;
  return null;
}

function textOf(content) {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  return content
    .map((block) => (block?.type === 'text' ? block.text : ''))
    .filter(Boolean)
    .join('\n');
}

/**
 * Maps one SDK message to zero or more panel events. Pure, so the panel contract is tested
 * without the SDK. Every event keeps `parentToolUseId`, which nests subagent output under the
 * lead's Agent call.
 */
export function mapSdkMessage(msg) {
  if (!msg || typeof msg !== 'object') return [];
  const parentToolUseId = msg.parent_tool_use_id || null;
  if (msg.type === 'system' && msg.subtype === 'init') {
    return [
      {
        type: 'init',
        sessionId: msg.session_id,
        model: msg.model || null,
        permissionMode: msg.permissionMode || null,
        effort: msg.effort || null,
        slashCommands: Array.isArray(msg.slash_commands) ? msg.slash_commands : [],
        skills: Array.isArray(msg.skills) ? msg.skills : [],
      },
    ];
  }
  if (msg.type === 'system' && /^task_(started|progress|updated|notification)$/.test(msg.subtype || '')) {
    // Shapes checked live (sdk-notes.md §10). `task_updated` keeps its status in `patch` and carries no
    // tool_use_id, so the panel joins it through taskId. A notification's `summary` is the final report;
    // a progress event's `summary` is the SDK's short model-written line (agentProgressSummaries).
    const phase = msg.subtype.slice(5);
    const usage = msg.usage && typeof msg.usage === 'object'
      ? { tokens: Number(msg.usage.total_tokens) || 0, toolUses: Number(msg.usage.tool_uses) || 0, durationMs: Number(msg.usage.duration_ms) || 0 }
      : null;
    const str = (v, max = 2000) => (typeof v === 'string' ? v.slice(0, max) : '');
    return [
      {
        type: 'subagent',
        phase,
        taskId: msg.task_id || null,
        toolUseId: msg.tool_use_id || null,
        description: str(msg.description || msg.patch?.description),
        summary: phase === 'progress' ? str(msg.summary) : '',
        report: phase === 'notification' ? str(msg.summary, 20000) : '',
        status: msg.status || msg.patch?.status || null,
        error: str(msg.patch?.error || msg.error),
        subagentType: str(msg.subagent_type, 100),
        // local_agent for a subagent; a background shell (local_bash) also sends task events.
        taskType: str(msg.task_type, 50),
        background: typeof (msg.is_backgrounded ?? msg.patch?.is_backgrounded) === 'boolean' ? (msg.is_backgrounded ?? msg.patch.is_backgrounded) : null,
        prompt: str(msg.prompt, 20000),
        usage,
        lastToolName: str(msg.last_tool_name, 100),
        parentToolUseId,
      },
    ];
  }
  // Phase 8: what a settings-file hook said on a tool call. Silent hooks (telemetry) are dropped here.
  if (msg.type === 'system' && msg.subtype === 'hook_response' && /^(PreToolUse|PostToolUse|PostToolUseFailure)$/.test(msg.hook_event || '')) {
    const said = hookSaid({ output: msg.output, stdout: msg.stdout, stderr: msg.stderr, exitCode: msg.exit_code ?? null, outcome: msg.outcome });
    if (!said) return [];
    const toolName = String(msg.hook_name || '').split(':').slice(1).join(':');
    return [{ type: 'hook', hookEvent: msg.hook_event, toolName, decision: said.decision, text: said.text, parentToolUseId }];
  }
  if (msg.type === 'system' && msg.subtype === 'compact_boundary') {
    return [{ type: 'compact', trigger: msg.compact_metadata?.trigger || null, preTokens: Number(msg.compact_metadata?.pre_tokens) || null }];
  }
  if (msg.type === 'stream_event') {
    const delta = msg.event?.type === 'content_block_delta' ? msg.event.delta : null;
    if (delta?.type === 'text_delta' && delta.text) return [{ type: 'text-delta', text: delta.text, parentToolUseId }];
    return [];
  }
  if (msg.type === 'assistant') {
    const events = [];
    for (const block of msg.message?.content || []) {
      if (block.type === 'text' && block.text) events.push({ type: 'assistant-text', text: block.text, parentToolUseId });
      if (block.type === 'tool_use') {
        events.push({ type: 'tool-use', toolUseId: block.id, name: block.name, input: block.input || {}, parentToolUseId });
        if (block.name === 'TodoWrite' && Array.isArray(block.input?.todos)) {
          events.push({ type: 'todos', todos: block.input.todos, parentToolUseId });
        }
      }
    }
    return events;
  }
  if (msg.type === 'user' && Array.isArray(msg.message?.content)) {
    return msg.message.content
      .filter((block) => block?.type === 'tool_result')
      .map((block) => ({
        type: 'tool-result',
        toolUseId: block.tool_use_id,
        isError: Boolean(block.is_error),
        text: textOf(block.content).slice(0, 20000),
        parentToolUseId,
      }));
  }
  if (msg.type === 'result') {
    return [
      {
        type: 'result',
        subtype: msg.subtype || null,
        isError: Boolean(msg.is_error),
        text: typeof msg.result === 'string' ? msg.result : '',
        costUsd: typeof msg.total_cost_usd === 'number' ? msg.total_cost_usd : null,
        tokens: usageTotals(msg.modelUsage),
        durationMs: typeof msg.duration_ms === 'number' ? msg.duration_ms : null,
        sessionId: msg.session_id || null,
        cache: cacheShare(msg.usage),
      },
    ];
  }
  return [];
}

/**
 * Events for a past session read from disk. Live chats get their `user` event from send(), so
 * only history adds the developer's own prompts here. A slash command shows as its name; other
 * wrapped text (command output, system reminders) and the SDK's meta messages are left out.
 */
export function historyEvents(messages) {
  const events = [];
  for (const msg of messages || []) {
    if (msg?.type === 'user' && !msg.parent_tool_use_id && !msg.isMeta) {
      const content = msg.message?.content;
      const hasToolResult = Array.isArray(content) && content.some((b) => b?.type === 'tool_result');
      const text = hasToolResult ? '' : textOf(content).trim();
      const command = text.match(/<command-name>\s*(\/?[\w:-]+)\s*<\/command-name>/);
      if (command) events.push({ type: 'user', text: command[1].startsWith('/') ? command[1] : `/${command[1]}` });
      else if (text && !text.startsWith('<')) events.push({ type: 'user', text: text.slice(0, 20000) });
    }
    events.push(...mapSdkMessage(msg));
  }
  return events;
}

function matchesQuery(info, query) {
  if (!query) return true;
  const hay = [info.summary, info.customTitle, info.firstPrompt, info.gitBranch, info.sessionId].filter(Boolean).join(' ').toLowerCase();
  return query
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => hay.includes(word));
}

/**
 * Engine contract (see chat-engine.mjs for the SDK one):
 *   engine.open({ options, canUseTool, onMessage, onEnd }) -> { send(text), interrupt(), close() }
 *   engine.listSessions({ dir }) -> Promise<SDKSessionInfo[]>
 *   engine.readSession(sessionId, { dir }) -> Promise<messages[]>
 *   engine.unavailable() -> string | null   (why the engine cannot run, e.g. not installed)
 */
export function createChatService({
  engine,
  workspaceRoot,
  gitBash = findGitBash(),
  platform = process.platform,
  baseEnv = process.env,
  liveElsewhere = () => false,
  softLimit = DEFAULT_SOFT_LIMIT,
  approvalTimeoutMs = DEFAULT_APPROVAL_TIMEOUT_MS,
  stoppedTtlMs = DEFAULT_STOPPED_TTL_MS,
  now = () => Date.now(),
  newId = () => `chat-${crypto.randomBytes(6).toString('hex')}`,
  sessionProfiles = createSessionProfileStore(),
  sessionUsage = createSessionUsageStore(),
} = {}) {
  const chats = new Map();
  const listeners = new Set();

  function blocker() {
    return chatStartBlocker({ platform, gitBash, engineError: engine?.unavailable?.() || null });
  }

  function liveCount() {
    let count = 0;
    for (const chat of chats.values()) if (chat.state !== 'stopped') count += 1;
    return count;
  }

  function status() {
    const live = liveCount();
    return { ready: !blocker(), blocker: blocker(), live, softLimit, overLimit: live > softLimit, gitBash: gitBash || null };
  }

  function summary(chat) {
    return {
      id: chat.id,
      sessionId: chat.sessionId,
      profile: chat.profile.id,
      ticket: chat.ticket,
      model: chat.model,
      effort: chat.effort,
      permissionMode: chat.permissionMode,
      modeNote: chat.modeNote,
      usage: chat.usage,
      state: chat.state,
      hidden: chat.hidden,
      title: chat.title,
      startedAt: chat.startedAt,
      updatedAt: chat.updatedAt,
      pending: [...chat.pending.values()].map((item) => item.event),
      lastSeq: chat.seq,
    };
  }

  function emit(chat, event) {
    chat.seq += 1;
    chat.updatedAt = new Date(now()).toISOString();
    const full = { ...event, chatId: chat.id, seq: chat.seq, at: chat.updatedAt };
    if (full.input && typeof full.input === 'object') full.input = clipInput(full.input);
    chat.log.push(full);
    if (chat.log.length > EVENT_LOG_LIMIT) chat.log.splice(0, chat.log.length - EVENT_LOG_LIMIT);
    for (const listener of listeners) {
      try {
        listener(full);
      } catch {
        // a broken listener (closed SSE socket) must not stop the chat
      }
    }
    return full;
  }

  function setState(chat, state) {
    if (chat.state === state) return;
    chat.state = state;
    emit(chat, { type: 'state', state });
    // A stopped chat cannot run again (a resume starts a new one), so after a grace period for an open
    // panel to catch up, its event log is freed. History still reads the session from disk.
    if (state === 'stopped') setTimeout(() => { if (chats.get(chat.id) === chat) chats.delete(chat.id); }, stoppedTtlMs).unref?.();
  }

  function settle(chat, requestId, result, reason) {
    const item = chat.pending.get(requestId);
    if (!item) return false;
    chat.pending.delete(requestId);
    clearTimeout(item.timer);
    item.resolve(result);
    emit(chat, { type: 'approval-settled', requestId, behavior: result.behavior, reason });
    if (!chat.pending.size && chat.state === 'waiting') setState(chat, 'running');
    return true;
  }

  function makeCanUseTool(chat) {
    return (toolName, input, opts = {}) =>
      new Promise((resolve) => {
        if (chat.state === 'stopped') {
          resolve({ behavior: 'deny', message: 'The chat was stopped.' });
          return;
        }
        const requestId = String(opts.requestId || opts.toolUseID || crypto.randomBytes(8).toString('hex'));
        // DASH-3: a task profile lets a call inside its boundary through without parking it. No
        // updatedPermissions, so nothing outlives this one call.
        const why = profileAutoAllow(chat.profile, toolName, input, opts, { root: workspaceRoot, permissionMode: chat.permissionMode, ticket: chat.ticket });
        if (why) {
          emit(chat, { type: 'auto-approved', requestId, toolName, toolUseId: opts.toolUseID || null, agentId: opts.agentID || null, input, reason: why });
          resolve({ behavior: 'allow', updatedInput: input });
          return;
        }
        const isQuestion = toolName === 'AskUserQuestion';
        const event = {
          type: isQuestion ? 'question' : 'approval',
          requestId,
          toolName,
          toolUseId: opts.toolUseID || null,
          input,
          title: opts.title || null,
          description: opts.description || null,
          decisionReason: opts.decisionReason || null,
          blockedPath: opts.blockedPath || null,
          agentId: opts.agentID || null,
          canAllowForSession: sessionRules(opts.suggestions).length > 0 && !opts.suppressAlwaysAllowRule,
          defaultToNo: Boolean(opts.defaultToNo),
          risk: null,
          expiresAt: new Date(now() + approvalTimeoutMs).toISOString(),
        };
        // One classification for the panel, the bubble and the allow-session rule below (E3).
        if (!isQuestion) {
          event.risk = requestRisk(toolName, input, { root: workspaceRoot, blockedPath: event.blockedPath, decisionReason: event.decisionReason, canAllowForSession: event.canAllowForSession });
          event.canAllowForSession = event.risk.canSession;
        }
        const timer = setTimeout(() => {
          settle(chat, requestId, { behavior: 'deny', message: 'Nobody answered in time, so the dashboard denied this.' }, 'timeout');
        }, approvalTimeoutMs);
        chat.pending.set(requestId, { resolve, timer, event, suggestions: opts.suggestions || [], input });
        opts.signal?.addEventListener?.('abort', () => settle(chat, requestId, { behavior: 'deny', message: 'Cancelled.' }, 'aborted'), { once: true });
        emit(chat, event);
        setState(chat, 'waiting');
      });
  }

  function findBySession(sessionId) {
    for (const chat of chats.values()) if (chat.sessionId === sessionId && chat.state !== 'stopped') return chat;
    return null;
  }

  /**
   * Starts a chat. `resume` reopens a past session. Returns { chat } (201), { focus } when that
   * session is already open here (E5), or { error, status }.
   */
  function start({ resume = null, profile = CHAT_PROFILES.default, ticket = null, prompt = '', model = null, effort = null, permissionMode = null, title = '', images = null } = {}) {
    const block = blocker();
    if (block) return { error: block, status: 503 };
    const checked = validateProfile(profile);
    if (checked.error) return { error: checked.error, status: 400 };
    const ticketId = ticket ? String(ticket).trim() : null;
    if (ticketId && !TICKET_ID.test(ticketId)) return { error: 'That ticket id is not valid.', status: 400 };
    // A ticket reaches the DevOps scope hook, so only a profile with a stricter run mode may name one.
    if (ticketId && !checked.profile.runMode) return { error: 'Only a task profile can work on a ticket. Pick one, or leave the ticket out.', status: 400 };
    if (checked.profile.runMode === 'ship' && !ticketId) return { error: 'A ship profile needs the ticket it implements.', status: 400 };
    if (checked.profile.runMode === 'ship') {
      const hold = devopsHold(ticketId, workspaceRoot);
      if (hold) return { error: hold, status: 409 };
    }
    const picked = checkChatSettings({ model, effort, permissionMode });
    if (picked.error) return { error: picked.error, status: 400 };
    if (picked.settings.permissionMode === 'auto' && checked.profile.runMode === 'ship') return { error: 'A ship profile cannot use auto mode (DASH-3 D13 d).', status: 400 };
    const pics = checkImages(images);
    if (pics.error) return { error: pics.error, status: 400 };
    const resumeId = resume ? String(resume) : null;
    if (resumeId && !/^[0-9a-f-]{8,64}$/i.test(resumeId)) return { error: 'That session id is not valid.', status: 400 };
    if (resumeId) {
      const open = findBySession(resumeId);
      if (open) {
        open.hidden = false;
        emit(open, { type: 'focus' });
        return { focus: summary(open), status: 200 };
      }
      if (liveElsewhere(resumeId)) {
        return { error: 'That session is live in another window. Close it there first so two chats do not write to it at once.', status: 409 };
      }
      // A session keeps the profile and ticket it started with; one with no record was a Default chat.
      const was = sessionProfiles.get(resumeId) || { profile: 'default', ticket: null };
      if (was.profile !== checked.profile.id || (was.ticket || null) !== ticketId) {
        const as = was.ticket ? `the ${was.profile} profile on ${was.ticket}` : `the ${was.profile} profile`;
        return { error: `This session started with ${as}, so it can only be resumed that way.`, status: 409 };
      }
    }
    const chat = {
      id: newId(),
      sessionId: resumeId,
      profile: checked.profile,
      ticket: ticketId,
      model: picked.settings.model || checked.profile.model || DEFAULT_CHAT_MODEL,
      effort: picked.settings.effort || checked.profile.effort || DEFAULT_CHAT_EFFORT,
      permissionMode: picked.settings.permissionMode || checked.profile.permissionMode,
      // Set when auto mode was asked for but the model cannot run it, so the chat asks instead (D13 a).
      modeNote: null,
      // The mode to return to when an approved plan ends Plan mode.
      modeBeforePlan: null,
      usage: null,
      state: 'starting',
      hidden: false,
      title: String(title || ''),
      startedAt: new Date(now()).toISOString(),
      updatedAt: new Date(now()).toISOString(),
      seq: 0,
      log: [],
      pending: new Map(),
      handle: null,
      gen: 0,
      resumedFrom: resumeId,
      // Rewind (Phase 8): each message sent here, with the last transcript entry before it.
      turns: [],
      lastEntry: null,
    };
    chats.set(chat.id, chat);
    const options = buildEngineOptions({ profile: checked.profile, workspaceRoot, gitBash, baseEnv, resume: resumeId, model: picked.settings.model, effort: picked.settings.effort, permissionMode: picked.settings.permissionMode, ticket: ticketId });
    try {
      openEngine(chat, options);
    } catch (err) {
      chats.delete(chat.id);
      return { error: `The chat could not start: ${err.message}`, status: 500 };
    }
    emit(chat, { type: 'started', resume: resumeId, profile: checked.profile.id, ticket: ticketId });
    emitSettings(chat);
    checkAutoSupport(chat);
    if (prompt || pics.images.length) send(chat.id, prompt, pics.images);
    const live = liveCount();
    return { chat: summary(chat), status: 201, live, softLimit, overLimit: live > softLimit };
  }

  /**
   * Opens one engine query for a chat. A rewind opens a new one on the same chat, so each carries a
   * generation and the callbacks of a closed query are ignored (its ending must not stop the chat).
   */
  function openEngine(chat, options) {
    const gen = ++chat.gen;
    chat.handle = engine.open({
      options,
      canUseTool: makeCanUseTool(chat),
      onMessage: (msg) => { if (gen === chat.gen) onMessage(chat, msg); },
      onEnd: (err) => { if (gen === chat.gen) onEnd(chat, err); },
    });
  }

  function emitSettings(chat) {
    emit(chat, { type: 'settings', model: chat.model, effort: chat.effort, permissionMode: chat.permissionMode, modeNote: chat.modeNote });
  }

  /** D13 (a): auto mode on a model that cannot run it falls back to Ask, and the strip says why. */
  function fallBackToAsk(chat, why) {
    chat.permissionMode = 'default';
    chat.modeNote = why;
    Promise.resolve(chat.handle?.setPermissionMode?.('default')).catch(() => {});
    emitSettings(chat);
  }

  function checkAutoSupport(chat) {
    if (chat.permissionMode !== 'auto' || typeof chat.handle?.supportedModels !== 'function') return;
    const gen = chat.gen;
    const model = chat.model;
    Promise.resolve()
      .then(() => chat.handle.supportedModels())
      .then((models) => {
        if (gen !== chat.gen || chat.state === 'stopped' || chat.permissionMode !== 'auto' || chat.model !== model) return;
        if (autoModeSupport(models, model) === false) fallBackToAsk(chat, `Auto mode is not available on ${model}, so this chat asks instead.`);
      })
      .catch(() => {});
  }

  /** After a reply, asks the engine how full the context window is (no API call in summary mode). */
  function refreshContext(chat) {
    const gen = chat.gen;
    if (typeof chat.handle?.contextUsage !== 'function') return;
    Promise.resolve()
      .then(() => chat.handle.contextUsage())
      .then((raw) => {
        if (gen !== chat.gen || chat.state === 'stopped') return;
        const context = contextSummary(raw, { root: workspaceRoot });
        if (context) emit(chat, { type: 'context', context });
      })
      .catch(() => {});
  }

  function onMessage(chat, msg) {
    if (chat.state === 'stopped') return;
    if (msg?.session_id && !chat.sessionId) {
      chat.sessionId = msg.session_id;
      // Only profiled chats are recorded: a session with no record reopens as Default.
      if (chat.profile.id !== 'default' || chat.ticket) sessionProfiles.set(chat.sessionId, { profile: chat.profile.id, ticket: chat.ticket });
    }
    // The newest main-thread transcript entry: where a rewind to the next message resumes from.
    if ((msg?.type === 'assistant' || msg?.type === 'user') && !msg.parent_tool_use_id && msg.uuid) chat.lastEntry = msg.uuid;
    for (const event of mapSdkMessage(msg)) {
      if (event.type === 'init') {
        // The engine started in Ask although auto was asked for: the SDK does that where auto is unavailable.
        const refused = chat.permissionMode === 'auto' && event.permissionMode === 'default';
        chat.model = event.model || chat.model;
        chat.permissionMode = event.permissionMode || chat.permissionMode;
        chat.effort = event.effort || chat.effort;
        if (refused) {
          emit(chat, event);
          fallBackToAsk(chat, `Auto mode is not available on ${chat.model}, so this chat asks instead.`);
          continue;
        }
      }
      if (event.type === 'result') {
        chat.usage = { costUsd: event.costUsd, tokens: event.tokens };
        if (chat.sessionId) sessionUsage.set(chat.sessionId, chat.usage);
      }
      emit(chat, event);
      if (event.type === 'result') {
        setState(chat, 'idle');
        refreshContext(chat);
      }
    }
  }

  function onEnd(chat, err) {
    if (chat.state === 'stopped') return;
    for (const requestId of [...chat.pending.keys()]) settle(chat, requestId, { behavior: 'deny', message: 'The chat ended.' }, 'ended');
    if (err) emit(chat, { type: 'error', message: String(err.message || err).slice(0, 500) });
    setState(chat, 'stopped');
  }

  function get(chatId) {
    const chat = chats.get(String(chatId || ''));
    return chat || null;
  }

  function send(chatId, text, images = null) {
    const chat = get(chatId);
    if (!chat) return { error: 'That chat does not exist.', status: 404 };
    if (chat.state === 'stopped') return { error: 'That chat has stopped. Resume it from history.', status: 409 };
    const pics = checkImages(images);
    if (pics.error) return { error: pics.error, status: 400 };
    const body = String(text || '').trim();
    if (!body && !pics.images.length) return { error: 'Message text is required.', status: 400 };
    if (!chat.title) chat.title = (body || 'Image').slice(0, 80);
    // The uuid names this message to the engine, so a rewind can find it (rewindFiles, resumeSessionAt).
    const uuid = crypto.randomUUID();
    chat.turns.push({ uuid, before: chat.lastEntry, text: body });
    // The log keeps the count, not the pixels, so a replay stays small.
    emit(chat, { type: 'user', text: body, images: pics.images.length, uuid });
    chat.handle.send(body, pics.images, uuid);
    setState(chat, chat.pending.size ? 'waiting' : 'running');
    return { chat: summary(chat), status: 200 };
  }

  async function interrupt(chatId) {
    const chat = get(chatId);
    if (!chat) return { error: 'That chat does not exist.', status: 404 };
    if (chat.state === 'stopped') return { error: 'That chat has stopped.', status: 409 };
    for (const requestId of [...chat.pending.keys()]) settle(chat, requestId, { behavior: 'deny', message: 'Interrupted by the developer.', interrupt: true }, 'interrupted');
    await chat.handle.interrupt();
    emit(chat, { type: 'interrupted' });
    setState(chat, 'idle');
    return { chat: summary(chat), status: 200 };
  }

  function stop(chatId) {
    const chat = get(chatId);
    if (!chat) return { error: 'That chat does not exist.', status: 404 };
    if (chat.state === 'stopped') return { chat: summary(chat), status: 200 };
    for (const requestId of [...chat.pending.keys()]) settle(chat, requestId, { behavior: 'deny', message: 'The chat was stopped.' }, 'stopped');
    setState(chat, 'stopped');
    try {
      chat.handle.close();
    } catch {
      // the engine may already be gone
    }
    return { chat: summary(chat), status: 200 };
  }

  /**
   * Changes a live chat's model, effort or permission mode (the panel switcher). Only Ask and Plan
   * modes are offered, so nothing here can loosen what asks.
   */
  async function configure(chatId, input = {}) {
    const chat = get(chatId);
    if (!chat) return { error: 'That chat does not exist.', status: 404 };
    if (chat.state === 'stopped') return { error: 'That chat has stopped.', status: 409 };
    const checked = checkChatSettings(input);
    if (checked.error) return { error: checked.error, status: 400 };
    const s = checked.settings;
    if (s.permissionMode === 'auto' && chat.profile.runMode === 'ship') return { error: 'A ship profile cannot use auto mode (DASH-3 D13 d).', status: 400 };
    try {
      if ('model' in s) await chat.handle.setModel(s.model || undefined);
      if ('effort' in s) await chat.handle.setEffort(s.effort);
      if ('permissionMode' in s) await chat.handle.setPermissionMode(s.permissionMode);
    } catch (err) {
      return { error: `The chat did not accept that change: ${err.message}`, status: 502 };
    }
    if ('model' in s) chat.model = s.model || chat.profile.model || DEFAULT_CHAT_MODEL;
    if ('effort' in s) chat.effort = s.effort;
    if ('permissionMode' in s) {
      if (s.permissionMode === 'plan' && chat.permissionMode !== 'plan') chat.modeBeforePlan = chat.permissionMode;
      chat.permissionMode = s.permissionMode;
      chat.modeNote = null;
    }
    emitSettings(chat);
    if ('model' in s || 'permissionMode' in s) checkAutoSupport(chat);
    return { chat: summary(chat), status: 200 };
  }

  /** Hiding is only a panel state. The chat and any parked approval keep going (E2). */
  function setHidden(chatId, hidden) {
    const chat = get(chatId);
    if (!chat) return { error: 'That chat does not exist.', status: 404 };
    chat.hidden = Boolean(hidden);
    emit(chat, { type: hidden ? 'hidden' : 'shown' });
    return { chat: summary(chat), status: 200 };
  }

  /**
   * Answers a parked request. `decision`: 'allow' | 'allow-session' | 'deny'. For a question,
   * `answers` maps each question text to the chosen label(s).
   */
  function answer(chatId, requestId, { decision, message = '', answers = null } = {}) {
    const chat = get(chatId);
    if (!chat) return { error: 'That chat does not exist.', status: 404 };
    const item = chat.pending.get(String(requestId || ''));
    if (!item) return { error: 'That request was already answered or has expired.', status: 410 };
    let result;
    if (item.event.type === 'question') {
      if (decision === 'deny') result = { behavior: 'deny', message: message || 'The developer declined to answer.' };
      else {
        if (!answers || typeof answers !== 'object') return { error: 'Answers are required.', status: 400 };
        const clean = {};
        for (const [question, value] of Object.entries(answers)) clean[String(question)] = Array.isArray(value) ? value.map(String).join(', ') : String(value);
        result = { behavior: 'allow', updatedInput: { ...item.input, answers: clean } };
      }
    } else if (decision === 'allow') {
      result = { behavior: 'allow', updatedInput: item.input };
    } else if (decision === 'allow-session') {
      if (!item.event.canAllowForSession) return { error: 'This request can only be allowed once.', status: 400 };
      result = { behavior: 'allow', updatedInput: item.input, updatedPermissions: sessionRules(item.suggestions) };
    } else if (decision === 'deny') {
      result = { behavior: 'deny', message: String(message || 'The developer denied this.').slice(0, 500) };
    } else {
      return { error: 'Decision must be allow, allow-session or deny.', status: 400 };
    }
    settle(chat, item.event.requestId, result, decision);
    // An approved plan returns the chat to the mode it was in before Plan (Ask when it started in Plan).
    if (item.event.toolName === 'ExitPlanMode' && result.behavior === 'allow' && chat.permissionMode === 'plan') {
      const back = chat.modeBeforePlan && chat.modeBeforePlan !== 'plan' ? chat.modeBeforePlan : 'default';
      chat.permissionMode = back;
      chat.modeBeforePlan = null;
      Promise.resolve(chat.handle.setPermissionMode?.(back)).catch(() => {});
      emitSettings(chat);
    }
    return { chat: summary(chat), status: 200 };
  }

  // ---------- Rewind (Phase 8) ----------

  function rewindable(chatId, uuid) {
    const chat = get(chatId);
    if (!chat) return { error: 'That chat does not exist.', status: 404 };
    if (chat.state === 'stopped') return { error: 'That chat has stopped. Resume it from History to carry on.', status: 409 };
    const turn = chat.turns.find((t) => t.uuid === String(uuid || ''));
    if (!turn) return { error: 'Only a message sent in this panel can be rewound to.', status: 400 };
    return { chat, turn };
  }

  /** What rewinding files to before this message would change, without changing anything. */
  async function rewindPreview(chatId, uuid) {
    const found = rewindable(chatId, uuid);
    if (found.error) return found;
    const { chat, turn } = found;
    let result;
    try {
      result = typeof chat.handle.rewindFiles === 'function'
        ? await chat.handle.rewindFiles(turn.uuid, { dryRun: true })
        : { canRewind: false, error: 'This chat engine cannot rewind files.' };
    } catch (err) {
      result = { canRewind: false, error: err.message };
    }
    return { status: 200, preview: filePreview(result, { root: workspaceRoot }) };
  }

  /**
   * The transcript entry the conversation resumes at, so the chosen message and everything after it
   * go. Read from the session on disk (our uuid is stored there); the entry tracked at send time is
   * the fallback. undefined means it cannot be worked out, null means "start the chat afresh".
   */
  async function resumePoint(chat, turn) {
    if (chat.sessionId) {
      try {
        const messages = (await engine.readSession(chat.sessionId, { dir: workspaceRoot })) || [];
        const at = messages.findIndex((m) => m?.uuid === turn.uuid);
        if (at > 0) return messages[at - 1].uuid || undefined;
        if (at === 0) return null;
      } catch {
        // fall back to the entry tracked at send time
      }
    }
    if (turn.before) return turn.before;
    return chat.turns[0] === turn && !chat.resumedFrom ? null : undefined;
  }

  /**
   * Rewinds a chat to just before one of its messages. The conversation always goes back; files go
   * back only when `files` is exactly true, the developer's explicit choice in the panel. Files are
   * restored first, so a failed file rewind changes nothing.
   */
  async function rewind(chatId, { uuid, files = false } = {}) {
    const found = rewindable(chatId, uuid);
    if (found.error) return found;
    const { chat, turn } = found;
    if (chat.state !== 'idle') return { error: 'Wait for the reply to finish, or interrupt it, before rewinding.', status: 409 };
    const at = await resumePoint(chat, turn);
    if (at === undefined) return { error: 'This chat cannot find where to rewind to. Nothing was changed.', status: 409 };
    let restored = null;
    if (files === true) {
      // A real rewind reports no file list, so the count comes from a dry run just before it.
      let result;
      try {
        const dry = await chat.handle.rewindFiles(turn.uuid, { dryRun: true });
        result = dry?.canRewind ? await chat.handle.rewindFiles(turn.uuid) : dry;
        if (result?.canRewind) restored = (dry.filesChanged || []).length;
      } catch (err) {
        result = { canRewind: false, error: err.message };
      }
      if (!result?.canRewind) return { error: `The files could not be rewound, so nothing was changed: ${result?.error || 'no reason given'}.`, status: 409 };
    }
    const old = chat.handle;
    const options = buildEngineOptions({
      profile: chat.profile, workspaceRoot, gitBash, baseEnv,
      resume: at ? chat.sessionId : null, resumeAt: at, model: chat.model, effort: chat.effort, permissionMode: chat.permissionMode, ticket: chat.ticket,
    });
    try {
      openEngine(chat, options);
    } catch (err) {
      chat.handle = old;
      return { error: `The chat could not restart at that message: ${err.message}${restored != null ? ' The files were already restored.' : ''}`, status: 500 };
    }
    try {
      old.close();
    } catch {
      // the old query may already be gone
    }
    const index = chat.turns.indexOf(turn);
    chat.turns = chat.turns.slice(0, index);
    chat.lastEntry = at;
    if (!at) chat.sessionId = null;
    emit(chat, { type: 'rewound', uuid: turn.uuid, files: restored });
    return { status: 200, chat: summary(chat), text: turn.text, files: restored };
  }

  function subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  /** Events after `afterSeq`, so a panel reopened from hidden can catch up. */
  function replay(chatId, afterSeq = 0) {
    const chat = get(chatId);
    if (!chat) return null;
    return chat.log.filter((event) => event.seq > afterSeq);
  }

  function list() {
    return [...chats.values()].map(summary);
  }

  async function history({ query = '', limit = 50 } = {}) {
    const sessions = await engine.listSessions({ dir: workspaceRoot });
    return (sessions || [])
      .filter((info) => matchesQuery(info, String(query || '').trim()))
      .sort((a, b) => (b.lastModified || 0) - (a.lastModified || 0))
      .slice(0, Math.max(1, Math.min(200, Number(limit) || 50)))
      .map((info) => {
        const here = findBySession(info.sessionId);
        // DASH-3: a profiled session resumes only on its own profile and ticket, so History hands them back.
        const was = sessionProfiles.get(info.sessionId);
        return {
          sessionId: info.sessionId,
          profile: was?.profile || 'default',
          ticket: was?.ticket || null,
          usage: sessionUsage.get(info.sessionId),
          title: info.customTitle || info.summary || info.firstPrompt || info.sessionId,
          firstPrompt: info.firstPrompt || '',
          gitBranch: info.gitBranch || null,
          lastModified: info.lastModified || null,
          openChatId: here ? here.id : null,
          liveElsewhere: !here && Boolean(liveElsewhere(info.sessionId)),
        };
      });
  }

  async function readHistory(sessionId) {
    const id = String(sessionId || '');
    if (!/^[0-9a-f-]{8,64}$/i.test(id)) return { error: 'That session id is not valid.', status: 400 };
    const messages = await engine.readSession(id, { dir: workspaceRoot });
    return { sessionId: id, events: historyEvents(messages), status: 200 };
  }

  function stopAll() {
    for (const chat of chats.values()) stop(chat.id);
  }

  return { status, start, send, configure, interrupt, stop, setHidden, answer, rewindPreview, rewind, subscribe, replay, list, history, readHistory, stopAll, get: (id) => (get(id) ? summary(get(id)) : null) };
}
