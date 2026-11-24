// Pure session model for the dashboard robot.
// Cursor IDE chats arrive as structural hook summaries. Bot runs arrive as
// parsed CLI stream events. Both become one robot per live session.
// File-watch updates are a fallback used only when hooks have gone quiet.

export const HOOK_FRESH_MS = 3 * 60 * 1000;
export const CLAIM_WINDOW_MS = 2000;
export const CELEBRATE_MS = 8000;
export const PARKED_CURSOR_TTL_MS = 60_000;
export const PARKED_HELPER_TTL_MS = 12_000;
export const FALLBACK_IDLE_MS = 45_000;
export const STUCK_CURSOR_MS = 15 * 60 * 1000;
export const WAITING_CURSOR_TTL_MS = 10 * 60 * 1000;
export const TIMELINE_LIMIT = 12;
export const MESSAGE_LIMIT = 40;
export const MAX_SESSIONS = 8;
export const PRIMARY_AGENT_ID = 'agent-lead';

export const SKILL_AGENT_PROFILE = {
  'refine-story': { zone: 'refinement-studio', state: 'refining', role: 'ba-refinement-analyst', needsTicket: true },
  'triage-bug': { zone: 'refinement-studio', state: 'refining', role: 'ba-refinement-analyst', needsTicket: true },
  'sync-ticket': { zone: 'refinement-studio', state: 'scanning', role: 'ba-refinement-analyst', needsTicket: true },
  'teach-me': { zone: 'codebase-vault', state: 'scanning', role: 'colleague-teacher', needsTicket: true },
  'extract-architecture': { zone: 'codebase-vault', state: 'scanning', role: 'codebase-navigator', needsTicket: false },
  'technical-analysis': { zone: 'spec-forge', state: 'coding', role: 'lead-liaison', needsTicket: true },
  'implement-ticket': { zone: 'workshop', state: 'coding', role: 'blast-radius-auditor', needsTicket: true },
  'senior-review': { zone: 'review-room', state: 'reviewing', role: 'blast-radius-auditor', needsTicket: true },
  'stow-knowledge': { zone: 'wiki-library', state: 'stowing', role: 'wiki-cartographer', needsTicket: true },
  'wiki-lint': { zone: 'wiki-library', state: 'stowing', role: 'wiki-cartographer', needsTicket: false },
  bearings: { zone: 'codebase-vault', state: 'scanning', role: 'lead-liaison', needsTicket: false },
  'evolve-workflow': { zone: 'workflow-lab', state: 'reviewing', role: 'lead-liaison', needsTicket: false },
};

// Skills the dashboard recognises in a chat but never launches as a bot run: they run from an IDE chat
// only (AGENTS.md), so they stay out of SKILL_AGENT_PROFILE, which is also the POST /api/runs allowlist.
export const WATCH_ONLY_SKILL_PROFILE = {
  'grill-ticket': { zone: 'refinement-studio', state: 'refining', role: 'ba-refinement-analyst', needsTicket: true },
  'security-scan': { zone: 'security-lab', state: 'scanning', role: 'codebase-navigator', needsTicket: false },
  'ship-workspace': { zone: 'workflow-lab', state: 'coding', role: 'lead-liaison', needsTicket: false },
  capture: { zone: 'wiki-library', state: 'stowing', role: 'wiki-cartographer', needsTicket: false },
  'daily-update': { zone: 'general', state: 'scanning', role: 'lead-liaison', needsTicket: false },
};

/** The profile for any skill the dashboard recognises, launchable or not. */
export function skillProfile(skillId) {
  return (skillId && (SKILL_AGENT_PROFILE[skillId] || WATCH_ONLY_SKILL_PROFILE[skillId])) || null;
}

const ZONE_ROLE = {
  'refinement-studio': 'ba-refinement-analyst',
  'codebase-vault': 'codebase-navigator',
  'spec-forge': 'lead-liaison',
  workshop: 'blast-radius-auditor',
  'review-room': 'blast-radius-auditor',
  'security-lab': 'codebase-navigator',
  'workflow-lab': 'lead-liaison',
  'wiki-library': 'wiki-cartographer',
  'general': 'lead-liaison',
};

const ROLE_SHORT = {
  'lead-liaison': 'Liaison',
  'ba-refinement-analyst': 'Analyst',
  'codebase-navigator': 'Navigator',
  'blast-radius-auditor': 'Auditor',
  'wiki-cartographer': 'Cartographer',
  'colleague-teacher': 'Teacher',
};

const ACTIVITY_VERBS = {
  refining: 'Refining',
  scanning: 'Scanning',
  coding: 'Drafting',
  reviewing: 'Reviewing',
  stowing: 'Saving notes for',
  celebrating: 'Finished',
  blocked: 'Waiting on',
  idle: 'Standing by',
};

const SCAN_TOOLS = new Set([
  'Read',
  'Grep',
  'Glob',
  'WebSearch',
  'WebFetch',
  'SemanticSearch',
  'LS',
  'ListMcpResources',
  'FetchMcpResource',
  'Task',
]);
const CODE_TOOLS = new Set(['Write', 'StrReplace', 'EditNotebook', 'Delete', 'ApplyPatch']);

const ARTIFACT_ACTIVITY = {
  'brief.md': { zone: 'refinement-studio', activityState: 'refining' },
  'po-questions.md': { zone: 'refinement-studio', activityState: 'refining' },
  'jira-tech-analysis.md': { zone: 'spec-forge', activityState: 'coding' },
  'agent-tech-spec.md': { zone: 'spec-forge', activityState: 'coding' },
  'implementation-plan.json': { zone: 'spec-forge', activityState: 'coding' },
  'pr-and-qa-handover.md': { zone: 'review-room', activityState: 'reviewing' },
};

const SKILL_PATTERN =
  /\/(sync-ticket|refine-story|triage-bug|teach-me|technical-analysis|implement-ticket|senior-review|stow-knowledge|extract-architecture|wiki-lint|evolve-workflow|ship-workspace|security-scan|capture|daily-update|grill-ticket|bearings)\b/;

export const SUBAGENT_HOLD_MS = 10_000;
export const SUBAGENT_SLOT_MS = 30 * 60 * 1000;

// Only events from a turn in progress may summon a robot. A close, a stop, or a
// late tool result for a chat the dashboard does not know must not create one.
const CREATING_EVENTS = new Set(['beforeSubmitPrompt', 'preToolUse', 'subagentStart', 'afterAgentThought']);
// Results that can arrive after the turn already ended. They never revive a finished robot.
const LATE_EVENTS = new Set(['postToolUse', 'postToolUseFailure', 'afterAgentResponse', 'subagentStop', 'stop', 'sessionEnd']);
const FINISHED_STATUSES = new Set(['done', 'error', 'stopped']);

const SUBAGENT_ROLE = {
  explore: 'codebase-navigator',
  'codebase-navigator': 'codebase-navigator',
  'ba-refinement-analyst': 'ba-refinement-analyst',
  'blast-radius-auditor': 'blast-radius-auditor',
  'wiki-cartographer': 'wiki-cartographer',
  'colleague-teacher': 'colleague-teacher',
  bugbot: 'blast-radius-auditor',
  'security-review': 'blast-radius-auditor',
};

export function createLiveState() {
  return {
    sessions: [],
    aliases: {},
    pending: [],
    // Task tool call id -> { parentId, subagentType, at, childId }
    subagentSlots: {},
    // Child events that arrive before Cursor names their parent tool call.
    held: [],
    lastHookEventAt: 0,
    fallback: null,
  };
}

export function runModeForSkill(skillId) {
  if (skillId === 'implement-ticket') return 'ship';
  if (skillId === 'evolve-workflow') return 'config';
  return 'scout';
}

export function skillFromPrompt(prompt) {
  const text = String(prompt || '');
  const slash = text.match(SKILL_PATTERN);
  const ticket = text.match(/\b(BS-\d+)\b/i);
  return {
    skillId: slash ? slash[1] : null,
    ticketId: ticket ? ticket[1].toUpperCase() : null,
  };
}

export function shortCommand(cmd) {
  const one = String(cmd || '').replace(/\s+/g, ' ').trim();
  if (!one) return '';
  if (/\b(jest|vitest|npm(?:\.cmd)?\s+(?:run\s+)?test|pnpm\s+test|yarn\s+test)\b/i.test(one)) return 'running tests';
  return one.length > 80 ? `${one.slice(0, 77)}...` : one;
}

export function shortPath(filePath) {
  const norm = String(filePath || '').replace(/\\/g, '/');
  if (!norm) return '';
  const marked = norm.match(
    /((?:\.scratch|\.wiki|\.cursor|\.claude|dashboard|scripts|brompton-vsf|brompton-cornerstone|brompton-integrations)(?:\/.*)?)$/
  );
  if (marked) return marked[1];
  const parts = norm.split('/').filter(Boolean);
  return parts.slice(-3).join('/');
}

export function pathFromToolInput(input) {
  if (!input || typeof input !== 'object') return '';
  return String(input.path || input.file_path || input.target_file || input.notebook_path || input.target_notebook || '');
}

function asObject(value) {
  if (value && typeof value === 'object') return value;
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }
  return {};
}

// Claude Code hook events and tools, translated to the Cursor names the model keys on.
const CLAUDE_EVENTS = {
  SessionStart: 'sessionStart',
  SessionEnd: 'sessionEnd',
  UserPromptSubmit: 'beforeSubmitPrompt',
  PreToolUse: 'preToolUse',
  PostToolUse: 'postToolUse',
  PostToolUseFailure: 'postToolUseFailure',
  SubagentStart: 'subagentStart',
  SubagentStop: 'subagentStop',
  Stop: 'stop',
};
const CLAUDE_TOOLS = {
  Bash: 'Shell',
  PowerShell: 'Shell',
  Edit: 'StrReplace',
  MultiEdit: 'StrReplace',
  NotebookEdit: 'EditNotebook',
  Agent: 'Task',
  AskUserQuestion: 'AskQuestion',
};

function cursorToolName(name) {
  const tool = String(name || '');
  if (CLAUDE_TOOLS[tool]) return CLAUDE_TOOLS[tool];
  // mcp__<server>__<tool> is how Claude names MCP tools; Cursor reports MCP:<tool>.
  const mcp = /^mcp__.+?__(.+)$/.exec(tool);
  return mcp ? `MCP:${mcp[1]}` : tool;
}

/** Structural summary only. Prompt text, thinking, and file contents are dropped. */
export function summariseHookPayload(payload) {
  const source = payload && typeof payload === 'object' ? payload : {};
  const rawEvent = String(source.hook_event_name || '');
  const eventName = CLAUDE_EVENTS[rawEvent] || rawEvent;
  // subagentStart and subagentStop fire on the parent chat. The child's own
  // events carry its conversation_id plus parent_tool_call_id (the Task call).
  const conversationId = String(source.conversation_id || source.session_id || source.parent_conversation_id || '');
  const toolInput = asObject(source.tool_input);
  const toolName = cursorToolName(source.tool_name);
  const filePath = shortPath(pathFromToolInput(toolInput));
  const commandSummary = toolName === 'Shell' || source.command ? shortCommand(toolInput.command || source.command || '') : '';
  let skillId = null;
  let ticketId = null;
  let pathTicketId = null;
  if (typeof source.prompt === 'string' && source.prompt) {
    const found = skillFromPrompt(source.prompt);
    skillId = found.skillId;
    ticketId = found.ticketId;
  }
  if (filePath) {
    const match = filePath.match(/BS-\d+/i);
    if (match) pathTicketId = match[0].toUpperCase();
  }
  return {
    eventName,
    conversationId,
    // Claude sends agent_type / agent_id on SubagentStart and SubagentStop.
    subagentType: String(source.subagent_type || source.agent_type || ''),
    subagentId: String(source.subagent_id || source.agent_id || (eventName === 'subagentStart' ? source.tool_call_id || '' : '')),
    parentToolCallId: String(source.parent_tool_call_id || ''),
    childConversationId: String(source.child_conversation_id || ''),
    toolName,
    filePath,
    commandSummary,
    skillId,
    ticketId,
    pathTicketId,
    status: String(source.status || source.final_status || source.reason || ''),
  };
}

const BOT_QUESTION_FENCE = /```bot-question/;

export function parseBotQuestion(text) {
  const match = String(text || '').match(/```bot-question\s*\r?\n([\s\S]*?)```/);
  if (!match) return null;
  try {
    const data = JSON.parse(match[1]);
    const question = String(data.question || '').trim();
    if (!question) return null;
    const options = (Array.isArray(data.options) ? data.options : [])
      .map((opt, index) => {
        if (typeof opt === 'string') return { id: `opt-${index}`, label: opt.trim() };
        if (!opt || typeof opt !== 'object') return null;
        const label = String(opt.label || opt.id || '').trim();
        if (!label) return null;
        return { id: String(opt.id || `opt-${index}`), label };
      })
      .filter(Boolean);
    return { question, options };
  } catch {
    return null;
  }
}

export function stripBotQuestion(text) {
  return String(text || '')
    .replace(/```bot-question\s*\r?\n[\s\S]*?```/g, '')
    .trim();
}

export function activityFromRelativePath(rel, stage = '') {
  const normalized = String(rel || '').replace(/\\/g, '/');
  if (normalized === '.scratch/work/_auto-sync.json' || normalized.startsWith('.wiki/raw/')) return null;
  const ticketMatch = normalized.match(/^\.scratch\/work\/(BS-\d+)\/([^/]+)$/i);
  if (ticketMatch) {
    const ticketId = ticketMatch[1].toUpperCase();
    const fileName = ticketMatch[2];
    if (fileName === 'manifest.json') {
      const detail = stage ? `stage is now ${stage}` : `updating ${fileName}`;
      if (stage === 'DONE') return { zone: 'general', activityState: 'celebrating', ticketId, detail };
      if (stage === 'BLOCKED_ON_PO') return { zone: 'refinement-studio', activityState: 'blocked', ticketId, detail };
      if (stage === 'READY_TO_IMPLEMENT' || stage === 'IN_REVIEW') {
        return {
          zone: stage === 'IN_REVIEW' ? 'review-room' : 'workshop',
          activityState: stage === 'IN_REVIEW' ? 'reviewing' : 'coding',
          ticketId,
          detail,
        };
      }
      if (stage === 'READY_FOR_TECH_SPEC') return { zone: 'spec-forge', activityState: 'coding', ticketId, detail };
      return { zone: 'refinement-studio', activityState: 'refining', ticketId, detail };
    }
    const mapped = ARTIFACT_ACTIVITY[fileName];
    if (!mapped) return null;
    return { ...mapped, ticketId, detail: `updating ${fileName}` };
  }
  if (normalized.startsWith('.wiki/')) {
    return {
      zone: 'wiki-library',
      activityState: 'stowing',
      ticketId: null,
      detail: `updating ${normalized.replace(/^\.wiki\//, '')}`,
    };
  }
  if (normalized.startsWith('.cursor/rules/')) {
    const base = normalized.split('/').pop();
    return { zone: 'wiki-library', activityState: 'scanning', ticketId: null, detail: `checking ${base}` };
  }
  return null;
}

function describe(activityState, ticketId, detail) {
  if (activityState === 'blocked' && /waiting for you/i.test(detail || '')) {
    return ticketId ? `Waiting for you on ${ticketId}` : 'Waiting for you';
  }
  const verb = ACTIVITY_VERBS[activityState] || 'Working on';
  const target = ticketId || 'the workspace';
  if (activityState === 'idle' || activityState === 'celebrating') {
    return detail ? `${verb} ${target}: ${detail}` : `${verb}${ticketId ? ` ${ticketId}` : ''}`;
  }
  return detail ? `${verb} ${target}: ${detail}` : `${verb} ${target}`;
}

function touch(session, now) {
  session.updatedAt = new Date(now).toISOString();
}

function pushTimeline(session, label, now) {
  if (!label) return;
  const last = session.timeline[session.timeline.length - 1];
  if (last && last.label === label) return;
  session.timeline.push({ at: new Date(now).toISOString(), label });
  if (session.timeline.length > TIMELINE_LIMIT) {
    session.timeline.splice(0, session.timeline.length - TIMELINE_LIMIT);
  }
}

function refreshIdentity(session) {
  const profile = skillProfile(session.skillId);
  if (profile) {
    session.zone = profile.zone;
    session.role = profile.role;
  } else if (session.zone && ZONE_ROLE[session.zone]) {
    session.role = ZONE_ROLE[session.zone];
  }
  if (session.parentId) {
    session.role = SUBAGENT_ROLE[session.subagentType] || session.role;
    session.name = `${ROLE_SHORT[session.role] || 'Agent'} helper`;
    return;
  }
  const short = ROLE_SHORT[session.role] || 'Agent';
  session.name = session.ticketId ? `${short} ${session.ticketId}` : short;
}

function blankSession(id, source, now) {
  const iso = new Date(now).toISOString();
  return {
    id,
    source,
    name: source === 'bot' ? 'Bot' : 'Cursor',
    role: 'lead-liaison',
    ticketId: null,
    ticketSource: null,
    skillId: null,
    slashCommand: null,
    zone: 'codebase-vault',
    activityState: 'scanning',
    action: null,
    actionLabel: '',
    filePath: '',
    toolsInFlight: 0,
    message: 'Session started',
    timeline: [],
    runStatus: 'running',
    pendingQuestion: null,
    messages: [],
    chatId: null,
    runMode: null,
    authorisedAt: null,
    parkedAt: null,
    parentId: null,
    subagentType: '',
    createdAt: iso,
    updatedAt: iso,
  };
}

const validTicket = (value) => (value && /^BS-\d+$/i.test(value) ? String(value).toUpperCase() : null);

/**
 * A ticket named in the prompt wins for the whole chat. A ticket seen only in a
 * file path labels the robot until the next prompt, and never replaces a prompt
 * ticket. Helpers keep the ticket they inherited from their parent.
 */
function learnTicket(session, event) {
  const promptTicket = validTicket(event.ticketId);
  if (promptTicket) {
    session.ticketId = promptTicket;
    session.ticketSource = 'prompt';
    return;
  }
  if (event.eventName === 'beforeSubmitPrompt') {
    if (session.ticketSource === 'path') {
      session.ticketId = null;
      session.ticketSource = null;
    }
    return;
  }
  const pathTicket = validTicket(event.pathTicketId);
  if (pathTicket && !session.ticketId && !session.parentId) {
    session.ticketId = pathTicket;
    session.ticketSource = 'path';
  }
}

function learnSkill(session, event) {
  if (skillProfile(event.skillId)) session.skillId = event.skillId;
  learnTicket(session, event);
  if (session.skillId) {
    const profile = skillProfile(session.skillId);
    const ticket = session.ticketId || '';
    session.slashCommand = `/${session.skillId}${profile.needsTicket && ticket ? ` ${ticket}` : ''}`.trim();
  }
  refreshIdentity(session);
}

function isQuestionTool(toolName) {
  return /askquestion/i.test(String(toolName || '').replace(/^MCP:/i, ''));
}

const SEARCH_TOOLS = new Set(['Grep', 'Glob', 'SemanticSearch', 'LS', 'WebSearch', 'WebFetch']);
const NEUTRAL_TOOLS = new Set([
  'TodoWrite',
  'SwitchMode',
  'GenerateImage',
  'GenerateVideo',
  'AwaitShell',
  'ReadLints',
  'ListMcpResources',
]);

function stateForTool(toolName, commandSummary) {
  const tool = String(toolName || '').replace(/^MCP:/i, '');
  if (isQuestionTool(tool)) return 'blocked';
  if (CODE_TOOLS.has(tool)) return 'coding';
  if (tool === 'Shell' && commandSummary === 'running tests') return 'reviewing';
  return 'scanning';
}

/** Pose key for one tool call. Null means the activity-state pose is enough. */
export function actionForTool(toolName, commandSummary) {
  const raw = String(toolName || '');
  const tool = raw.replace(/^MCP:/i, '');
  if (!tool) return null;
  if (isQuestionTool(tool)) return 'waiting';
  if (tool === 'Read' || tool === 'FetchMcpResource') return 'reading';
  if (SEARCH_TOOLS.has(tool)) return 'searching';
  if (CODE_TOOLS.has(tool)) return 'editing';
  if (tool === 'Shell') return commandSummary === 'running tests' ? 'testing' : 'terminal';
  if (tool === 'Task') return 'delegating';
  if (/^MCP:/i.test(raw) || tool === 'MCP' || tool === 'CallDynamicTool') return 'consulting';
  if (!NEUTRAL_TOOLS.has(tool)) return 'consulting';
  return null;
}

function actionLabelFromEvent(event) {
  const command = String(event?.commandSummary || '').trim();
  if (command) return command;
  const file = String(event?.filePath || '').replace(/\\/g, '/');
  if (file) return file.split('/').filter(Boolean).pop() || file;
  const tool = String(event?.toolName || '').replace(/^MCP:/i, '');
  if (tool && tool !== 'MCP' && tool !== 'tool') return tool;
  return '';
}

function setAction(session, action, label) {
  session.action = action || null;
  session.actionLabel = action ? String(label || '') : '';
}

/** The last two path segments, so a bubble names the file without a long unbreakable path. */
export function bubblePath(filePath) {
  const parts = String(filePath || '')
    .replace(/\\/g, '/')
    .split('/')
    .filter(Boolean);
  return parts.slice(-2).join('/');
}

export function detailForTool(event) {
  const tool = String(event.toolName || 'tool').replace(/^MCP:/i, '');
  if (isQuestionTool(tool)) return 'Waiting for you';
  if (event.commandSummary === 'running tests') return 'running tests';
  if (event.filePath && CODE_TOOLS.has(tool)) return `editing ${bubblePath(event.filePath)}`;
  if (event.filePath) return `reading ${bubblePath(event.filePath)}`;
  if (event.commandSummary) return event.commandSummary;
  if (tool.startsWith('MCP') || event.toolName?.startsWith('MCP:')) return `checking ${tool}`;
  return tool || 'working';
}

function applyEventToSession(session, event, now) {
  learnSkill(session, event);
  const name = event.eventName;
  let activity = session.activityState || 'scanning';
  let detail = '';
  let timelineLabel = '';

  if (name === 'sessionStart') {
    activity = skillProfile(session.skillId)?.state || 'scanning';
    detail = 'session started';
    session.runStatus = 'running';
  } else if (name === 'beforeSubmitPrompt') {
    activity = skillProfile(session.skillId)?.state || 'scanning';
    detail = session.slashCommand ? `starting ${session.slashCommand}` : 'prompt received';
    session.runStatus = 'running';
    session.parkedAt = null;
  } else if (name === 'afterAgentThought') {
    activity = 'refining';
    detail = 'Thinking';
    session.runStatus = 'running';
  } else if (name === 'afterAgentResponse') {
    detail = 'replied';
    session.runStatus = 'running';
  } else if (name === 'subagentStart') {
    activity = 'scanning';
    detail = `delegating to ${event.subagentType || 'a subagent'}`;
    session.runStatus = 'running';
  } else if (name === 'subagentStop') {
    activity = 'scanning';
    detail = `${event.subagentType || 'subagent'} finished`;
  } else if (name === 'preToolUse' || name === 'postToolUse' || name === 'postToolUseFailure') {
    // A failed tool (a non-zero exit, a missing file) is routine work, so the
    // bubble keeps saying what the agent was doing and only the timeline notes it.
    activity = stateForTool(event.toolName, event.commandSummary);
    detail = detailForTool(event);
    if (name === 'postToolUseFailure') timelineLabel = `${String(event.toolName || 'tool').replace(/^MCP:/i, '')} returned an error`;
    session.runStatus = activity === 'blocked' ? 'waiting' : 'running';
    session.parkedAt = null;
  } else if (name === 'stop') {
    if (event.status === 'error') {
      activity = 'blocked';
      detail = 'stopped with an error';
      session.runStatus = 'error';
      session.parkedAt = now;
    } else if (event.status === 'aborted') {
      activity = 'idle';
      detail = 'stopped';
      session.runStatus = 'stopped';
      session.zone = 'general';
      session.parkedAt = now;
    } else if (session.activityState === 'blocked' || session.runStatus === 'waiting') {
      activity = 'blocked';
      detail = 'Waiting for you';
      session.runStatus = 'waiting';
    } else {
      activity = 'celebrating';
      detail = '';
      session.runStatus = 'done';
      session.zone = 'general';
    }
  } else if (name === 'sessionEnd') {
    activity = 'idle';
    detail = 'session closed';
    session.runStatus = 'done';
    session.zone = 'general';
    session.parkedAt = now;
  } else {
    detail = name || 'working';
  }

  // Helpers have no question dialog of their own, so they never wait for the developer.
  if (session.parentId && session.runStatus === 'waiting') {
    session.runStatus = 'running';
    if (activity === 'blocked') activity = 'scanning';
  }
  session.activityState = activity;
  session.message = describe(activity, session.ticketId, detail);
  // The afterAgentThought hook is not registered: a late reply races the CLI
  // stream close. Thinking is the gap after a prompt, or after the last tool.
  // The file the current tool works on (repo-relative, from shortPath), so the Office can send a
  // `.wiki/` read to the Library. A tool without a path, a new prompt, or the end of a turn clears it.
  if (name === 'preToolUse') session.filePath = event.filePath || '';
  else if (name === 'beforeSubmitPrompt' || name === 'stop' || name === 'sessionEnd') session.filePath = '';
  if (name === 'preToolUse') session.toolsInFlight = (session.toolsInFlight || 0) + 1;
  else if (name === 'postToolUse' || name === 'postToolUseFailure') {
    session.toolsInFlight = Math.max(0, (session.toolsInFlight || 0) - 1);
  } else if (name === 'stop' || name === 'sessionEnd') session.toolsInFlight = 0;
  let nextAction = null;
  let nextLabel = '';
  if (name === 'afterAgentThought') nextAction = 'thinking';
  else if (name === 'afterAgentResponse') nextAction = 'replying';
  else if (name === 'subagentStart') {
    nextAction = 'delegating';
    nextLabel = event.subagentType || 'a subagent';
  } else if (name === 'preToolUse') {
    nextAction = actionForTool(event.toolName, event.commandSummary);
    nextLabel = actionLabelFromEvent(event);
  } else if (session.runStatus === 'waiting') nextAction = 'waiting';
  const betweenTools = name === 'beforeSubmitPrompt' || name === 'postToolUse' || name === 'postToolUseFailure' || name === 'subagentStop';
  if (session.runStatus === 'running' && (session.toolsInFlight || 0) === 0 && betweenTools) {
    nextAction = 'thinking';
    nextLabel = '';
  } else if (betweenTools && (session.toolsInFlight || 0) > 0 && session.action) {
    nextAction = session.action;
    nextLabel = session.actionLabel;
  }
  setAction(session, nextAction, nextLabel);
  pushTimeline(session, timelineLabel || detail || session.message, now);
  touch(session, now);
}

/** Evicts finished sessions until one more fits. False means every slot is live. */
function makeRoom(state) {
  const rank = (session) => {
    if (session.runStatus === 'running' || session.runStatus === 'waiting') return 2;
    if (session.source === 'bot') return 1;
    return 0;
  };
  while (state.sessions.length >= MAX_SESSIONS) {
    const removable = [...state.sessions].sort(
      (a, b) => rank(a) - rank(b) || new Date(a.updatedAt) - new Date(b.updatedAt)
    )[0];
    if (!removable || rank(removable) === 2) return false;
    state.sessions = state.sessions.filter((session) => session !== removable);
  }
  return true;
}

function isBotOwned(state, conversationId) {
  if (!conversationId) return false;
  if (state.aliases[conversationId]) return true;
  return state.sessions.some((session) => session.source === 'bot' && (session.id === conversationId || session.chatId === conversationId));
}

function botAwaitingClaim(state, now) {
  return state.sessions.some(
    (session) => session.source === 'bot' && !session.chatId && now - new Date(session.createdAt).getTime() < 8000
  );
}

function ensureCursorSession(state, conversationId, now, helperOf = null) {
  let session = state.sessions.find((item) => item.id === conversationId);
  if (!session) {
    if (!makeRoom(state)) return null;
    session = blankSession(conversationId, 'cursor', now);
    if (helperOf) {
      session.parentId = helperOf.parentId;
      session.subagentType = helperOf.subagentType || '';
      const parent = state.sessions.find((item) => item.id === helperOf.parentId);
      if (parent?.ticketId) {
        session.ticketId = parent.ticketId;
        session.ticketSource = 'parent';
      }
      refreshIdentity(session);
    }
    state.sessions.push(session);
  }
  return session;
}

export function applyHookToSession(state, event, now) {
  if (!event?.conversationId) return false;
  if (isBotOwned(state, event.conversationId)) return false;
  const existing = state.sessions.find((item) => item.id === event.conversationId);
  if (!existing && !CREATING_EVENTS.has(event.eventName)) return false;
  if (existing && FINISHED_STATUSES.has(existing.runStatus) && LATE_EVENTS.has(event.eventName)) return false;
  const slot = event.parentToolCallId ? state.subagentSlots?.[event.parentToolCallId] : null;
  const session = existing || ensureCursorSession(state, event.conversationId, now, slot);
  if (!session) return false;
  const ending = event.eventName === 'stop' || event.eventName === 'sessionEnd';
  if (session.parentId && ending) parkHelper(session, event.status, now);
  else applyEventToSession(session, event, now);
  if (ending) parkHelpers(state, session.id, now);
  return true;
}

function ownerOf(state, conversationId) {
  if (state.aliases[conversationId]) return state.aliases[conversationId];
  const bot = state.sessions.find((session) => session.source === 'bot' && session.chatId === conversationId);
  return bot ? bot.id : conversationId;
}

function parkHelper(helper, status, now) {
  if (!helper || FINISHED_STATUSES.has(helper.runStatus)) return false;
  helper.runStatus = status === 'error' ? 'error' : 'done';
  helper.activityState = status === 'error' ? 'blocked' : 'celebrating';
  helper.zone = 'general';
  helper.parkedAt = now;
  setAction(helper, null, '');
  helper.message = status === 'error' ? 'This helper stopped with an error' : 'Helper finished';
  pushTimeline(helper, helper.message, now);
  touch(helper, now);
  return true;
}

function parkHelpers(state, parentId, now) {
  for (const session of state.sessions) {
    if (session.parentId === parentId) parkHelper(session, 'done', now);
  }
  for (const [id, slot] of Object.entries(state.subagentSlots || {})) {
    if (slot.parentId === parentId) delete state.subagentSlots[id];
  }
}

const HELPER_ID_SAFE = /[^A-Za-z0-9_-]/g;
const HELPER_END = { completed: 'done', failed: 'error', killed: 'stopped', stopped: 'stopped' };

/**
 * DASH-5 Phase 4: a panel chat's helper, from the chat service's own `subagent` events. Claude Code sends
 * a subagent's hooks under the lead's session id, so hooks alone never create a child session. `ev` carries
 * `leadId` (the lead's session id), `taskId` or `toolUseId`, `phase` (started, progress, updated or notification),
 * `status`, `subagentType`, `description`, `summary` and `lastToolName`. Returns true when the state changed.
 */
/**
 * The bridge from a panel chat's events to the Office: remembers each chat's lead session id from its `init`
 * event and turns its `subagent` events into helper sessions. `leads` is a Map kept by the caller.
 * Returns true when the state changed.
 */
export function linkChatEvent(state, leads, ev, now = Date.now()) {
  if (!ev || !ev.chatId) return false;
  if (ev.type === 'init' && ev.sessionId) leads.set(ev.chatId, ev.sessionId);
  const leadId = leads.get(ev.chatId);
  if (ev.type !== 'subagent' || !leadId) return false;
  return applyChatSubagent(state, { ...ev, leadId }, now);
}

export function applyChatSubagent(state, ev, now = Date.now()) {
  const key = String(ev?.taskId || ev?.toolUseId || '').replace(HELPER_ID_SAFE, '');
  if (!key || ev.parentToolUseId) return false;
  if (ev.taskType && ev.taskType !== 'local_agent') return false;
  const parent = state.sessions.find((s) => s.id === ev.leadId || s.chatId === ev.leadId);
  if (!parent || parent.parentId) return false;
  const id = `helper-${key}`;
  let helper = state.sessions.find((s) => s.id === id);
  if (!helper) {
    if (ev.phase !== 'started' || !makeRoom(state)) return false;
    helper = blankSession(id, 'cursor', now);
    helper.parentId = parent.id;
    helper.subagentType = String(ev.subagentType || '').slice(0, 100);
    helper.zone = parent.zone;
    helper.activityState = parent.activityState === 'blocked' ? 'scanning' : parent.activityState;
    if (parent.ticketId) {
      helper.ticketId = parent.ticketId;
      helper.ticketSource = 'parent';
    }
    helper.message = String(ev.description || 'Helper started').slice(0, 160);
    refreshIdentity(helper);
    pushTimeline(helper, helper.message, now);
    state.sessions.push(helper);
    touch(helper, now);
    return true;
  }
  if (FINISHED_STATUSES.has(helper.runStatus)) return false;
  const end = HELPER_END[ev.status];
  if (end && (ev.phase === 'notification' || ev.phase === 'updated')) {
    parkHelper(helper, end === 'error' ? 'error' : 'done', now);
    if (end === 'stopped') helper.runStatus = 'stopped';
    return true;
  }
  if (ev.phase === 'progress') {
    const action = actionForTool(ev.lastToolName, '');
    setAction(helper, action, ev.lastToolName || '');
    if (ev.summary) helper.message = String(ev.summary).slice(0, 160);
    touch(helper, now);
    return true;
  }
  return false;
}

function openSlotWaiting(state, now) {
  return Object.values(state.subagentSlots || {}).some((slot) => !slot.childId && now - slot.at < SUBAGENT_HOLD_MS);
}

/** Registers or retires a subagent slot. Returns true when the state changed. */
function trackSubagent(state, event, now) {
  if (!state.subagentSlots) state.subagentSlots = {};
  const parentId = ownerOf(state, event.conversationId);
  if (event.eventName === 'subagentStart' && event.subagentId) {
    state.subagentSlots[event.subagentId] = { parentId, subagentType: event.subagentType || '', at: now, childId: null };
    return true;
  }
  if (event.eventName === 'subagentStop') {
    let slotId = event.subagentId && state.subagentSlots[event.subagentId] ? event.subagentId : null;
    if (!slotId && !event.childConversationId) {
      const mine = Object.entries(state.subagentSlots).filter(
        ([, item]) => item.parentId === parentId && (!event.subagentType || item.subagentType === event.subagentType)
      );
      if (mine.length === 1) slotId = mine[0][0];
    }
    const slot = slotId ? state.subagentSlots[slotId] : null;
    const childId = event.childConversationId || slot?.childId;
    if (slotId) delete state.subagentSlots[slotId];
    if (event.subagentId) delete state.subagentSlots[event.subagentId];
    const helper = childId ? state.sessions.find((session) => session.id === childId) : null;
    if (helper) return parkHelper(helper, event.status, now);
    let changed = false;
    for (const orphan of unclaimedHelpers(state, parentId, slot?.subagentType || event.subagentType)) {
      if (parkHelper(orphan, event.status, now)) changed = true;
    }
    return changed;
  }
  return false;
}

/**
 * Live helpers of a parent that no open subagent slot still owns. When Cursor
 * omits the child id on subagentStop, these are the only robots it can mean:
 * the ones of the same subagent type, or the single live helper if there is one.
 */
function unclaimedHelpers(state, parentId, subagentType) {
  const owned = new Set(
    Object.values(state.subagentSlots || {})
      .map((slot) => slot.childId)
      .filter(Boolean)
  );
  const live = state.sessions.filter(
    (session) =>
      session.parentId === parentId &&
      !owned.has(session.id) &&
      (session.runStatus === 'running' || session.runStatus === 'waiting')
  );
  const sameType = subagentType ? live.filter((session) => session.subagentType === subagentType) : [];
  if (sameType.length) return sameType;
  return live.length === 1 ? live : [];
}

/** Replays a child's held events once its parent tool call is known. */
function releaseHeld(state, conversationId, slot, now) {
  const mine = state.held.filter((item) => item.event.conversationId === conversationId);
  if (!mine.length) return;
  state.held = state.held.filter((item) => item.event.conversationId !== conversationId);
  for (const item of mine) {
    const session = ensureCursorSession(state, conversationId, item.at, slot);
    if (session) applyEventToSession(session, item.event, item.at);
  }
}

export function ingestHook(state, event, now = Date.now()) {
  if (!event || !event.conversationId) return false;
  state.lastHookEventAt = now;
  if (!state.held) state.held = [];
  const tracked = trackSubagent(state, event, now);
  if (isBotOwned(state, event.conversationId)) return tracked;

  const slot = event.parentToolCallId ? state.subagentSlots?.[event.parentToolCallId] : null;
  if (slot) {
    slot.childId = event.conversationId;
    releaseHeld(state, event.conversationId, slot, now);
  }
  const known = state.sessions.some((session) => session.id === event.conversationId);
  if (!known && !CREATING_EVENTS.has(event.eventName)) return tracked;
  if (!slot && !known && !event.parentToolCallId && event.eventName !== 'subagentStart' && openSlotWaiting(state, now)) {
    // A subagent thinks before its first tool call, and that event has no parent id yet.
    state.held.push({ at: now, event });
    if (state.held.length > 50) state.held.splice(0, state.held.length - 50);
    return tracked;
  }
  if (!known && !slot && botAwaitingClaim(state, now)) {
    state.pending.push({ at: now, event });
    return tracked;
  }
  return applyHookToSession(state, event, now) || tracked;
}

export function claimChat(state, sessionId, chatId) {
  if (!sessionId || !chatId) return false;
  const session = state.sessions.find((item) => item.id === sessionId);
  if (!session) return false;
  session.chatId = chatId;
  state.aliases[chatId] = sessionId;
  const before = state.sessions.length;
  state.sessions = state.sessions.filter((item) => item === session || item.id !== chatId);
  state.pending = state.pending.filter((item) => item.event.conversationId !== chatId);
  return before !== state.sessions.length || session.chatId === chatId;
}

/** Returns null when all slots hold live sessions. */
export function createBotSession(state, fields, now = Date.now()) {
  if (!makeRoom(state)) return null;
  const session = blankSession(fields.id, 'bot', now);
  session.skillId = fields.skillId || null;
  session.ticketId = fields.ticketId || null;
  session.slashCommand = fields.slashCommand || null;
  session.runMode = fields.runMode || runModeForSkill(fields.skillId);
  session.authorisedAt = fields.authorisedAt || null;
  session.authorisedBy = fields.authorisedAt ? 'dashboard' : null;
  session.model = fields.model || null;
  const profile = SKILL_AGENT_PROFILE[session.skillId];
  session.activityState = profile?.state || 'scanning';
  refreshIdentity(session);
  session.message = describe(session.activityState, session.ticketId, `starting ${session.slashCommand || 'a run'}`);
  pushTimeline(session, session.message, now);
  session.messages.push({
    role: 'user',
    text: session.slashCommand || '',
    at: new Date(now).toISOString(),
    streaming: false,
  });
  state.sessions.push(session);
  return session;
}

function trimMessages(session) {
  if (session.messages.length > MESSAGE_LIMIT) {
    session.messages.splice(0, session.messages.length - MESSAGE_LIMIT);
  }
}

/**
 * A reconnect makes the model write the reply again. Within one turn, drop a
 * reply that repeats an earlier one, and drop an interrupted reply that a
 * later one starts with.
 */
function collapseRetries(session) {
  const turn = currentTurnAssistants(session).reverse();
  const drop = new Set();
  for (let i = 0; i < turn.length; i += 1) {
    for (let j = i + 1; j < turn.length; j += 1) {
      const earlier = String(turn[i].text || '').trim();
      const later = String(turn[j].text || '').trim();
      if (!earlier || !later || drop.has(turn[i]) || drop.has(turn[j])) continue;
      if (later === earlier) drop.add(turn[j]);
      else if (earlier.length >= CUMULATIVE_MIN_CHARS && later.startsWith(earlier)) drop.add(turn[i]);
    }
  }
  if (drop.size) session.messages = session.messages.filter((message) => !drop.has(message));
}

function closeStreaming(session) {
  let closed = false;
  for (const message of session.messages) {
    if (!message.streaming) continue;
    message.streaming = false;
    closed = true;
  }
  if (closed) collapseRetries(session);
}

// A partial-output delta never repeats the whole reply so far, so a chunk that
// starts with 20+ characters of the current reply is the CLI's full-text event.
const CUMULATIVE_MIN_CHARS = 20;

function currentTurnAssistants(session) {
  const replies = [];
  for (let i = session.messages.length - 1; i >= 0; i -= 1) {
    const message = session.messages[i];
    if (message.role === 'user') break;
    if (message.role === 'assistant') replies.push(message);
  }
  return replies;
}

function isRepeatOfTurn(session, message) {
  const text = String(message.text || '').trim();
  if (!text) return false;
  return currentTurnAssistants(session).some((other) => other !== message && String(other.text || '').trim() === text);
}

function upsertAssistant(session, text, isDelta, now) {
  const at = new Date(now).toISOString();
  const last = session.messages[session.messages.length - 1];
  if (!text) return;
  if (last && last.role === 'assistant' && last.streaming) {
    const cumulative = last.text.length >= CUMULATIVE_MIN_CHARS && text.startsWith(last.text);
    if (cumulative || !isDelta) {
      if (!last.text || text.startsWith(last.text)) last.text = text;
      else if (!last.text.startsWith(text)) {
        closeStreaming(session);
        session.messages.push({ role: 'assistant', text, at, streaming: true });
      }
    } else {
      last.text += text;
    }
  } else {
    const message = { role: 'assistant', text, at, streaming: true };
    // A retried turn can resend the finished reply as one event.
    if (text.length >= CUMULATIVE_MIN_CHARS && isRepeatOfTurn(session, message)) return;
    session.messages.push(message);
  }
  trimMessages(session);
}

function lastAssistant(session) {
  for (let i = session.messages.length - 1; i >= 0; i -= 1) {
    if (session.messages[i].role === 'assistant') return session.messages[i];
  }
  return null;
}

export function beginFollowUp(state, sessionId, text, now = Date.now()) {
  const session = state.sessions.find((item) => item.id === sessionId);
  if (!session) return null;
  session.pendingQuestion = null;
  session.runStatus = 'running';
  session.parkedAt = null;
  session.reconnecting = false;
  const profile = skillProfile(session.skillId);
  session.activityState = profile?.state || 'scanning';
  refreshIdentity(session);
  session.messages.push({ role: 'user', text, at: new Date(now).toISOString(), streaming: false });
  trimMessages(session);
  session.message = describe(session.activityState, session.ticketId, 'continuing');
  setAction(session, null, '');
  pushTimeline(session, 'Continuing', now);
  touch(session, now);
  return session;
}

export function markSession(state, sessionId, { runStatus, activityState, message, zone }, now = Date.now()) {
  const session = state.sessions.find((item) => item.id === sessionId);
  if (!session) return null;
  closeStreaming(session);
  if (runStatus) session.runStatus = runStatus;
  if (activityState) session.activityState = activityState;
  if (zone) session.zone = zone;
  if (message) session.message = message;
  if (runStatus === 'done' || runStatus === 'stopped' || runStatus === 'error') {
    session.reconnecting = false;
    session.parkedAt = now;
    setAction(session, null, '');
    parkHelpers(state, session.id, now);
  }
  pushTimeline(session, message || runStatus || 'updated', now);
  touch(session, now);
  return session;
}

export function dismissSession(state, sessionId) {
  const before = state.sessions.length;
  state.sessions = state.sessions.filter((session) => session.id !== sessionId && session.parentId !== sessionId);
  for (const [id, slot] of Object.entries(state.subagentSlots || {})) {
    if (slot.parentId === sessionId) delete state.subagentSlots[id];
  }
  for (const [chatId, owner] of Object.entries(state.aliases)) {
    if (owner === sessionId) delete state.aliases[chatId];
  }
  return state.sessions.length !== before;
}

/**
 * A reply that ends in a question, followed by more work in the same turn
 * (another reply or a tool call), means the agent skipped the bot-question
 * fence and is about to answer itself. The run waits for the developer instead.
 */
function pauseOnInlineQuestion(session, now) {
  const last = session.messages[session.messages.length - 1];
  if (!last || last.role !== 'assistant' || last.questionChecked) return false;
  last.questionChecked = true;
  const raw = String(last.text || '');
  const fenced = parseBotQuestion(raw);
  const plain = stripBotQuestion(raw).trim();
  let question = null;
  if (fenced) question = fenced;
  else if (BOT_QUESTION_FENCE.test(raw)) {
    question = { question: plain || 'The agent asked a question the bot could not read.', options: [], malformed: true };
  } else if (/\?$/.test(plain)) question = { question: plain, options: [], malformed: true, inline: true };
  if (!question) return false;
  last.text = plain;
  closeStreaming(session);
  session.messages = session.messages.filter((message) => message.role !== 'assistant' || message.text);
  session.reconnecting = false;
  session.pendingQuestion = question;
  session.activityState = 'blocked';
  session.runStatus = 'waiting';
  setAction(session, 'waiting', '');
  session.message = describe('blocked', session.ticketId, 'Waiting for you');
  pushTimeline(session, 'Asked a question, paused for your answer', now);
  touch(session, now);
  return true;
}

export function noteStream(state, sessionId, item, now = Date.now()) {
  const session = state.sessions.find((entry) => entry.id === sessionId);
  if (!session || !item) return { session: null, tool: null };
  if (item.chatId) claimChat(state, sessionId, item.chatId);

  if (item.kind === 'init') return { session, tool: null };

  if (item.kind === 'assistant') {
    const last = session.messages[session.messages.length - 1];
    const startsNewReply = !(last && last.role === 'assistant' && last.streaming);
    if (startsNewReply && pauseOnInlineQuestion(session, now)) return { session, tool: null, inlineQuestion: true };
    upsertAssistant(session, item.text || '', Boolean(item.delta), now);
    session.activityState = 'refining';
    session.runStatus = 'running';
    session.parkedAt = null;
    setAction(session, 'replying', '');
    session.message = describe('refining', session.ticketId, 'writing a reply');
    if (session.timeline[session.timeline.length - 1]?.label !== 'Replying') pushTimeline(session, 'Replying', now);
    touch(session, now);
    return { session, tool: null };
  }

  if (item.kind === 'thinking') {
    closeStreaming(session);
    session.activityState = 'refining';
    session.runStatus = 'running';
    setAction(session, 'thinking', '');
    session.message = describe('refining', session.ticketId, 'Thinking');
    if (session.timeline[session.timeline.length - 1]?.label !== 'Thinking') pushTimeline(session, 'Thinking', now);
    touch(session, now);
    return { session, tool: null };
  }

  if (item.kind === 'tool') {
    if (pauseOnInlineQuestion(session, now)) return { session, tool: null, inlineQuestion: true };
    closeStreaming(session);
    const detail = detailForTool(item);
    const activity = stateForTool(item.toolName, item.commandSummary);
    session.activityState = activity;
    setAction(session, actionForTool(item.toolName, item.commandSummary), actionLabelFromEvent(item));
    session.runStatus = activity === 'blocked' ? 'waiting' : 'running';
    session.message = describe(activity, session.ticketId, detail);
    pushTimeline(session, detail, now);
    touch(session, now);
    return {
      session,
      tool: {
        toolName: item.toolName,
        input: item.input || {},
        filePath: item.filePath || '',
        commandSummary: item.commandSummary || '',
      },
    };
  }

  if (item.kind === 'connection') {
    closeStreaming(session);
    session.reconnecting = item.state === 'reconnecting' || item.state === 'retrying';
    const label = session.reconnecting ? 'Reconnecting' : 'Reconnected';
    if (session.timeline[session.timeline.length - 1]?.label !== label) pushTimeline(session, label, now);
    if (session.reconnecting) session.message = describe(session.activityState, session.ticketId, 'reconnecting to Cursor');
    touch(session, now);
    return { session, tool: null };
  }

  if (item.kind === 'result') {
    closeStreaming(session);
    session.reconnecting = false;
    const turn = currentTurnAssistants(session);
    if (item.text && !turn.some((message) => message.text)) upsertAssistant(session, item.text, false, now);
    closeStreaming(session);
    const sources = [item.text, ...turn.map((message) => message.text)].filter(Boolean);
    let question = null;
    for (const text of sources) {
      question = parseBotQuestion(text);
      if (question) break;
    }
    if (!question && sources.some((text) => BOT_QUESTION_FENCE.test(text))) {
      question = {
        question: 'The agent asked a question the bot could not read. Answer in your own words.',
        options: [],
        malformed: true,
      };
    }
    const finalText = String(lastAssistant(session)?.text || item.text || '').trim();
    if (!question && /\?$/.test(finalText)) {
      question = { question: finalText, options: [], malformed: true, inline: true };
    }
    if (question) {
      for (const message of currentTurnAssistants(session)) message.text = stripBotQuestion(message.text);
      session.messages = session.messages.filter((message) => message.role !== 'assistant' || message.text);
      collapseRetries(session);
      session.pendingQuestion = question;
      session.activityState = 'blocked';
      session.runStatus = 'waiting';
      setAction(session, 'waiting', '');
      session.message = describe('blocked', session.ticketId, 'Waiting for you');
      pushTimeline(session, 'Waiting for you', now);
    } else if (item.isError) {
      session.pendingQuestion = null;
      session.activityState = 'blocked';
      session.runStatus = 'error';
      setAction(session, null, '');
      session.parkedAt = now;
      session.message = 'This run stopped with an error';
      pushTimeline(session, 'Stopped with an error', now);
    } else {
      session.pendingQuestion = null;
      session.activityState = 'celebrating';
      session.zone = 'general';
      session.runStatus = 'done';
      setAction(session, null, '');
      session.message = describe('celebrating', session.ticketId, '');
      pushTimeline(session, 'Finished', now);
    }
    if (!question) parkHelpers(state, session.id, now);
    touch(session, now);
    return { session, tool: null };
  }

  return { session, tool: null };
}

const TOOL_KEYS = [
  ['readToolCall', 'Read'],
  ['writeToolCall', 'Write'],
  ['editToolCall', 'StrReplace'],
  ['strReplaceToolCall', 'StrReplace'],
  ['deleteToolCall', 'Delete'],
  ['shellToolCall', 'Shell'],
  ['grepToolCall', 'Grep'],
  ['globToolCall', 'Glob'],
  ['lsToolCall', 'Glob'],
  ['taskToolCall', 'Task'],
  ['mcpToolCall', 'MCP'],
];

function extractTool(message) {
  const holder = message.tool_call || message.toolCall || null;
  if (holder && typeof holder === 'object') {
    for (const [key, name] of TOOL_KEYS) {
      if (!holder[key]) continue;
      const node = holder[key];
      const input = node.args || node.input || node.parameters || {};
      let toolName = name;
      if (name === 'MCP') {
        const bare = node.toolName || node.name || input.toolName || input.name || 'MCP';
        toolName = /^MCP:/i.test(String(bare)) ? String(bare) : `MCP:${bare}`;
      }
      return { toolName, input };
    }
    if (holder.name || holder.toolName) {
      return { toolName: holder.name || holder.toolName, input: holder.input || holder.args || {} };
    }
  }
  if (message.name || message.tool_name) {
    return { toolName: message.name || message.tool_name, input: message.input || message.tool_input || {} };
  }
  return null;
}

function assistantPieces(message) {
  const content = message?.message?.content ?? message?.content;
  if (typeof content === 'string') return { text: content, delta: false };
  if (typeof message?.delta === 'string') return { text: message.delta, delta: true };
  if (typeof message?.text === 'string' && message.type !== 'thinking') return { text: message.text, delta: false };
  if (!Array.isArray(content)) return { text: '', delta: false };
  const text = content
    .filter((part) => part && (part.type === 'text' || (part.text && part.type !== 'thinking')))
    .map((part) => part.text || '')
    .join('');
  return { text, delta: false };
}

/**
 * `partial` is true when the CLI runs with --stream-partial-output. Its
 * assistant events then carry one delta each inside message.content[].
 */
export function interpretStreamMessage(message, { partial = false } = {}) {
  if (!message || typeof message !== 'object') return null;
  const chatId = message.session_id ? String(message.session_id) : '';
  const type = String(message.type || '');
  const subtype = String(message.subtype || '');

  if (type === 'system' && (subtype === 'init' || chatId)) return { kind: 'init', chatId };
  if (type === 'thinking' || subtype === 'thinking') return { kind: 'thinking', chatId };
  if (type === 'connection') {
    if (subtype === 'reconnecting') return { kind: 'connection', state: 'reconnecting', chatId };
    if (subtype === 'reconnected') return { kind: 'connection', state: 'reconnected', chatId };
    return null;
  }
  if (type === 'retry') {
    return subtype === 'starting' ? { kind: 'connection', state: 'retrying', chatId } : null;
  }
  if (type === 'assistant' || type === 'text') {
    const piece = assistantPieces(message);
    if (!piece.text && type !== 'assistant') return null;
    return { kind: 'assistant', text: piece.text, delta: piece.delta || partial, chatId };
  }
  if (type === 'tool_call' || type === 'tool_use' || message.tool_call || message.tool_name) {
    const extracted = extractTool(message);
    if (!extracted) return null;
    const input = asObject(extracted.input);
    return {
      kind: 'tool',
      toolName: extracted.toolName,
      input,
      filePath: shortPath(pathFromToolInput(input)),
      commandSummary: extracted.toolName === 'Shell' ? shortCommand(input.command || '') : '',
      chatId,
    };
  }
  if (type === 'result') {
    const text = typeof message.result === 'string' ? message.result : '';
    return { kind: 'result', text, isError: Boolean(message.is_error || subtype === 'error'), chatId };
  }
  return null;
}

export function interpretStreamLine(line, options = {}) {
  const trimmed = String(line || '').trim();
  if (!trimmed || trimmed[0] !== '{') return null;
  try {
    return interpretStreamMessage(JSON.parse(trimmed), options);
  } catch {
    return null;
  }
}

export function applyFallbackActivity(state, activity, now = Date.now()) {
  if (!activity) return false;
  if (state.lastHookEventAt && now - state.lastHookEventAt < HOOK_FRESH_MS) return false;
  const timeline = state.fallback?.timeline ? state.fallback.timeline.slice() : [];
  const label = activity.detail || activity.activityState;
  if (!timeline.length || timeline[timeline.length - 1].label !== label) {
    timeline.push({ at: new Date(now).toISOString(), label });
  }
  state.fallback = {
    zone: activity.zone,
    activityState: activity.activityState,
    ticketId: activity.ticketId || null,
    role: ZONE_ROLE[activity.zone] || 'lead-liaison',
    message: describe(activity.activityState, activity.ticketId, activity.detail),
    timeline: timeline.slice(-TIMELINE_LIMIT),
    updatedAt: now,
  };
  return true;
}

export function clearFallback(state) {
  const had = Boolean(state.fallback);
  state.fallback = null;
  return had;
}

function parkCelebrating(session, now) {
  session.activityState = 'idle';
  session.zone = 'general';
  if (session.source !== 'bot' && !session.parentId) session.role = 'lead-liaison';
  session.message = session.ticketId ? `Parked after ${session.ticketId}.` : 'Standing by.';
  session.parkedAt = session.parkedAt || now;
  touch(session, now);
}

export function sweep(state, now = Date.now()) {
  let changed = false;
  const awaiting = botAwaitingClaim(state, now);
  const ready = awaiting ? state.pending.filter((item) => now - item.at >= CLAIM_WINDOW_MS) : state.pending.slice();
  if (ready.length) {
    for (const item of ready) {
      if (applyHookToSession(state, item.event, item.at)) changed = true;
    }
    const readySet = new Set(ready);
    state.pending = state.pending.filter((item) => !readySet.has(item));
    changed = true;
  }

  // Held child events that no subagent claimed belong to an ordinary new chat.
  const stale = (state.held || []).filter((item) => now - item.at >= SUBAGENT_HOLD_MS);
  if (stale.length) {
    state.held = state.held.filter((item) => now - item.at < SUBAGENT_HOLD_MS);
    for (const item of stale) applyHookToSession(state, item.event, item.at);
    changed = true;
  }
  for (const [id, slot] of Object.entries(state.subagentSlots || {})) {
    if (now - slot.at > SUBAGENT_SLOT_MS) delete state.subagentSlots[id];
  }
  for (const session of state.sessions) {
    if (!session.parentId || !(session.runStatus === 'running' || session.runStatus === 'waiting')) continue;
    const parent = state.sessions.find((item) => item.id === session.parentId);
    const parentLive = parent && (parent.runStatus === 'running' || parent.runStatus === 'waiting');
    if (!parentLive && parkHelper(session, 'done', now)) changed = true;
  }

  for (const session of state.sessions) {
    const updated = new Date(session.updatedAt).getTime();
    if (session.activityState === 'celebrating' && now - updated > CELEBRATE_MS) {
      parkCelebrating(session, now);
      changed = true;
    } else if (session.source === 'cursor' && session.runStatus === 'waiting' && now - updated > WAITING_CURSOR_TTL_MS) {
      session.runStatus = 'done';
      setAction(session, null, '');
      parkCelebrating(session, now);
      session.message = 'No answer came back, so this robot parked.';
      changed = true;
    } else if (
      session.source === 'cursor' &&
      (session.runStatus === 'running' || session.runStatus === 'waiting') &&
      now - updated > STUCK_CURSOR_MS
    ) {
      session.runStatus = 'done';
      parkCelebrating(session, now);
      session.message = 'No recent Cursor events, so this robot parked.';
      changed = true;
    }
  }

  const before = state.sessions.length;
  state.sessions = state.sessions.filter((session) => {
    if (session.source !== 'cursor' || !session.parkedAt) return true;
    if (session.runStatus === 'running' || session.runStatus === 'waiting') return true;
    return now - session.parkedAt < (session.parentId ? PARKED_HELPER_TTL_MS : PARKED_CURSOR_TTL_MS);
  });
  if (state.sessions.length !== before) changed = true;

  if (state.fallback && !['idle', 'blocked'].includes(state.fallback.activityState)) {
    const age = now - state.fallback.updatedAt;
    const limit = state.fallback.activityState === 'celebrating' ? CELEBRATE_MS : FALLBACK_IDLE_MS;
    if (age > limit) {
      state.fallback = null;
      changed = true;
    }
  }
  return changed;
}

function clip(text, max = 8000) {
  const value = String(text || '');
  return value.length > max ? `${value.slice(0, max)}\n…` : value;
}

function toPublicAgent(session) {
  return {
    id: session.id,
    name: session.name,
    role: session.role,
    primary: false,
    source: session.source,
    ticketId: session.ticketId,
    skillId: session.skillId,
    slashCommand: session.slashCommand,
    zone: session.zone,
    activityState: session.activityState,
    action: session.action || null,
    actionLabel: session.actionLabel || '',
    filePath: session.filePath || '',
    message: session.message,
    timeline: (session.timeline || []).slice(-TIMELINE_LIMIT),
    runStatus: session.runStatus,
    pendingQuestion: session.pendingQuestion,
    messages: (session.messages || []).slice(-20).map((message) => ({
      role: message.role,
      text: clip(stripBotQuestion(message.text || '')),
      at: message.at,
    })),
    chatId: session.chatId,
    runMode: session.runMode,
    model: session.model || null,
    reconnecting: Boolean(session.reconnecting),
    parentId: session.parentId || null,
    subagentType: session.subagentType || '',
    createdAt: session.createdAt,
    updatedAt: session.updatedAt,
  };
}

function brommie(fallback) {
  const active = fallback && fallback.activityState && fallback.activityState !== 'idle';
  return {
    id: PRIMARY_AGENT_ID,
    name: 'Brommie',
    role: fallback?.role || 'lead-liaison',
    primary: true,
    source: 'fallback',
    ticketId: fallback?.ticketId || null,
    skillId: null,
    slashCommand: null,
    zone: fallback?.zone || 'general',
    activityState: fallback?.activityState || 'idle',
    action: null,
    actionLabel: '',
    message: fallback?.message || 'Standing by. Watching the workspace for changes.',
    timeline: fallback?.timeline || [],
    runStatus: active ? 'running' : 'idle',
    pendingQuestion: null,
    messages: [],
    chatId: null,
    runMode: null,
    parentId: null,
    subagentType: '',
    createdAt: null,
    updatedAt: fallback ? new Date(fallback.updatedAt).toISOString() : null,
  };
}

export function projectAgents(state) {
  const anyLive = state.sessions.some((session) => session.runStatus === 'running' || session.runStatus === 'waiting');
  const agents = [];
  if (!anyLive) agents.push(brommie(state.fallback));
  for (const session of state.sessions) agents.push(toPublicAgent(session));
  return agents;
}

export function serializeState(state) {
  return {
    version: 2,
    sessions: state.sessions.map((session) => ({
      ...session,
      messages: (session.messages || []).slice(-20).map((message) => ({
        role: message.role,
        text: clip(message.text, 4000),
        at: message.at,
        streaming: false,
        logged: true,
        questionChecked: true,
      })),
      timeline: (session.timeline || []).slice(-TIMELINE_LIMIT),
    })),
    aliases: state.aliases,
    lastHookEventAt: state.lastHookEventAt || 0,
  };
}

/**
 * Restores sessions after a dashboard restart. Cursor chat robots park and
 * age out, because the chat may have ended while the dashboard was down. A bot
 * run that was mid-stream keeps `orphanPid` so the server can stop that CLI.
 */
export function hydrateState(parsed, now = Date.now()) {
  const state = createLiveState();
  if (!parsed || parsed.version !== 2 || !Array.isArray(parsed.sessions)) return state;
  // `test-arena` split into `workshop` and `review-room` (DASH-1 Phase 6); a saved session keeps working.
  const legacyZone = (session) => {
    if (session.zone === 'idle-lounge') return { ...session, zone: 'general' }; // renamed in DASH-5 Phase 4
    return session.zone === 'test-arena' ? { ...session, zone: session.activityState === 'reviewing' ? 'review-room' : 'workshop' } : session;
  };
  state.sessions = parsed.sessions.map(legacyZone).map((session) => {
    if (session.source !== 'bot') {
      const live = session.runStatus === 'running' || session.runStatus === 'waiting';
      if (!live && session.parkedAt) return session;
      return {
        ...session,
        runStatus: live ? 'done' : session.runStatus,
        activityState: 'idle',
        zone: 'general',
        action: null,
        actionLabel: '',
        parkedAt: now,
        message: live ? 'The dashboard restarted, so this robot parked.' : session.message,
      };
    }
    if (session.runStatus !== 'running') return { ...session, pid: null, reconnecting: false };
    return {
      ...session,
      runStatus: 'error',
      activityState: 'blocked',
      action: null,
      actionLabel: '',
      parkedAt: now,
      orphanPid: session.pid || null,
      pid: null,
      reconnecting: false,
      message: session.chatId
        ? 'The dashboard restarted, so this run stopped. Send a follow-up to continue it.'
        : 'The dashboard restarted before this run connected.',
    };
  });
  state.aliases = parsed.aliases && typeof parsed.aliases === 'object' ? { ...parsed.aliases } : {};
  state.lastHookEventAt = Number(parsed.lastHookEventAt) || 0;
  return state;
}

export const BOT_TURN_INSTRUCTION = [
  'You are running inside the Brompton dashboard bot, which has no question dialog.',
  'When you need a decision from the developer, stop tool calls and end your message with a fenced block in exactly this shape:',
  '',
  '```bot-question',
  '{"question":"One sentence question","options":["First choice","Second choice"]}',
  '```',
  '',
  'The developer answers in the bot and this same chat resumes. Do not invent the answer yourself.',
  'A reply that ends with a question mark and is followed by a tool call pauses this run for the developer.',
].join('\n');

export const FOLLOWUP_REMINDER =
  'If you need another decision, end your reply with a bot-question fence, as in the first message, and make no tool call after it. Never answer your own question.';
