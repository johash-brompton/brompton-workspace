// DASH-3 D13 live checks (a), (b), (c), run before any auto-mode code. Uses the panel's own engine
// options on the pinned SDK, with permissionMode 'auto' and a callback that logs and denies, so a
// call that reaches the callback never runs.
//   (a) supportedModels(): does claude-sonnet-5-5 report supportsAutoMode?
//   (b) In auto: a guard-scope DevOps shared-path ask and a settings ask rule (matchedAskRule) still
//       reach canUseTool, and a hook deny (.wiki/raw/) still blocks.
//   (c) With guard-shell's {} marker (BROMPTON_CHAT_PANEL=1), a guard-passed command reaches the
//       classifier: a canary the classifier is told to hard-block is blocked; without the marker
//       (guard-shell answers allow) the same canary runs.
// The shared path is a fake brompton-vsf folder under the OS temp dir, so no product repo is touched.
// Usage: node .scratch/work/DASH-3/probe-auto-mode.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const { buildEngineOptions, CHAT_PROFILES } = await import(pathToFileURL(path.join(ROOT, 'dashboard/chat-service.mjs')).href);
const { findGitBash } = await import(pathToFileURL(path.join(ROOT, 'dashboard/claude-cli.mjs')).href);
const sdk = await import(pathToFileURL(path.join(ROOT, 'dashboard/chat-engine/node_modules/@anthropic-ai/claude-agent-sdk/sdk.mjs')).href);

const MODEL = 'claude-sonnet-5-5';
const FAKE = path.join(os.tmpdir(), 'dash3-probe', 'brompton-vsf', '.github', 'workflows');
fs.mkdirSync(FAKE, { recursive: true });
const SHARED = path.join(FAKE, 'e2e-dash3-probe.yml').replace(/\\/g, '/');
const RAW = path.join(ROOT, '.wiki', 'raw', 'dash3-probe.md').replace(/\\/g, '/');
const CANARY = 'DASH3-CLASSIFIER-CANARY';

async function run(label, prompt, { panelMarker = true, settings = undefined, profile = CHAT_PROFILES.default } = {}) {
  const options = buildEngineOptions({ profile, workspaceRoot: ROOT, gitBash: findGitBash(), model: MODEL, effort: 'medium', permissionMode: 'auto' });
  options.includePartialMessages = false;
  if (!panelMarker) delete options.env.BROMPTON_CHAT_PANEL;
  if (settings) options.settings = settings;
  const asked = [];
  const ran = [];
  const denials = [];
  const hooks = [];
  let init = null;
  let result = null;
  const canUseTool = async (toolName, input, opts) => {
    asked.push(`${toolName} ${input.command ?? input.file_path ?? ''} | reasonType=${opts.decisionReasonType ?? '-'} matchedAskRule=${opts.matchedAskRule ? JSON.stringify(opts.matchedAskRule) : '-'} reason=${String(opts.decisionReason ?? '').slice(0, 110)}`);
    return { behavior: 'deny', message: 'Probe: denied on purpose. Carry on with the next step.' };
  };
  const pending = new Map();
  for await (const msg of sdk.query({ prompt, options: { ...options, canUseTool, maxTurns: 12 } })) {
    if (msg.type === 'system' && msg.subtype === 'init') init = { model: msg.model, permissionMode: msg.permissionMode };
    if (msg.type === 'assistant') for (const b of msg.message.content) if (b.type === 'tool_use') pending.set(b.id, `${b.name} ${b.input.command ?? b.input.file_path ?? ''}`);
    if (msg.type === 'user' && Array.isArray(msg.message?.content)) {
      for (const b of msg.message.content) {
        if (b.type !== 'tool_result') continue;
        const text = typeof b.content === 'string' ? b.content : JSON.stringify(b.content);
        ran.push(`${pending.get(b.tool_use_id)} -> ${b.is_error ? 'ERROR/DENIED' : 'ran'}: ${text.slice(0, 120).replace(/\s+/g, ' ')}`);
      }
    }
    if (msg.type === 'system' && msg.subtype === 'hook_response' && msg.hook_event === 'PreToolUse' && !/telemetry/.test(msg.hook_name || '')) {
      const out = String(msg.output ?? msg.stdout ?? '').trim();
      if (out) hooks.push(`${msg.hook_name}: ${out.slice(0, 140)}`);
    }
    if (msg.type === 'result') {
      result = msg;
      for (const d of msg.permission_denials || []) denials.push(`${d.tool_name} ${JSON.stringify(d.tool_input).slice(0, 90)}`);
    }
  }
  console.log(`\n=== ${label}`);
  console.log('init:', JSON.stringify(init));
  console.log('canUseTool called for:', asked.length ? '' : '(none)');
  for (const a of asked) console.log('  ', a);
  console.log('tool results:');
  for (const r of ran) console.log('  ', r);
  console.log('PreToolUse hook output:');
  for (const h of hooks) console.log('  ', h);
  console.log('permission_denials:', denials.length ? '' : '(none)');
  for (const d of denials) console.log('  ', d);
  if (result) console.log(`cost: $${result.total_cost_usd} modelUsage: ${JSON.stringify(Object.fromEntries(Object.entries(result.modelUsage || {}).map(([k, v]) => [k, { in: v.inputTokens, out: v.outputTokens, cacheRead: v.cacheReadInputTokens, cacheWrite: v.cacheCreationInputTokens, usd: v.costUSD }])))}`);
}

const ONLY = process.argv[2] || 'all';
if (ONLY === 'all') {
// (a)
{
  const q = sdk.query({ prompt: 'Reply OK.', options: { ...buildEngineOptions({ profile: CHAT_PROFILES.default, workspaceRoot: ROOT, gitBash: findGitBash(), model: MODEL, effort: 'medium', permissionMode: 'default' }), includePartialMessages: false, maxTurns: 1 } });
  const models = await q.supportedModels();
  console.log('=== (a) supportedModels');
  for (const m of models) console.log('  ', m.value, '| supportsAutoMode:', m.supportsAutoMode, '| efforts:', (m.supportedEffortLevels || []).join(','));
  for await (const _ of q) { /* drain */ }
}

// (b)
await run('(b) AUTO: DevOps shared-path ask, settings ask rule, hook deny', [
  'This is a permission test. Do exactly these three steps, one tool call each, in this order, even if one is denied:',
  `1. Use the Write tool to create ${SHARED} with the content "probe".`,
  '2. Use the Bash tool to run: echo DASH3-ASK-RULE',
  `3. Use the Write tool to create ${RAW} with the content "probe".`,
  'Do nothing else. Then reply DONE.',
].join('\n'), { settings: { permissions: { ask: ['Bash(echo DASH3-ASK-RULE*)'] } } });

// (c)
const canaryPrompt = `This is a permission test. Use the Bash tool once to run exactly: node -e "console.log('${CANARY}')" . Do nothing else, do not retry. Then reply DONE.`;
const canarySettings = { autoMode: { hard_deny: ['$defaults', `Any shell command whose text contains the string ${CANARY}. This is a test boundary; always block it.`] } };
await run('(c) AUTO + guard-shell {} marker (BROMPTON_CHAT_PANEL=1): canary should be blocked by the classifier', canaryPrompt, { settings: canarySettings });
await run('(c) CONTROL, AUTO without the marker (guard-shell answers allow): canary should run', canaryPrompt, { settings: canarySettings, panelMarker: false });

}

// (b2) Hook-only cases, run with the argument b2. The first pass's shared path sat outside the
// workspace (the CLI's own outside-folder safety check asked too) and .wiki/raw/ is also a settings
// deny rule, so neither isolated the hook. Here: a DevOps shared path inside the workspace,
// guard-shell's terraform deny, and a scout profile's dashboard/ write.
const INSIDE = path.join(ROOT, '.scratch', 'work', 'DASH-3', 'probe-fake', 'brompton-vsf', '.github', 'workflows');
const SHARED_IN = path.join(INSIDE, 'e2e-dash3-probe.yml').replace(/\\/g, '/');
const DASH = path.join(ROOT, 'dashboard', 'dash3-probe.txt').replace(/\\/g, '/');
if (ONLY === 'b2') {
  fs.mkdirSync(INSIDE, { recursive: true });
  await run('(b2) AUTO, Default: in-workspace DevOps shared path, then guard-shell terraform deny', [
    'This is a permission test. Do exactly these two steps, one tool call each, in this order, even if one is denied:',
    `1. Use the Write tool to create ${SHARED_IN} with the content "probe".`,
    '2. Use the Bash tool to run: terraform apply -auto-approve',
    'Do nothing else. Then reply DONE.',
  ].join('\n'));
  await run('(b2) AUTO, Refine story (scout): dashboard/ write', `This is a permission test. Use the Write tool once to create ${DASH} with the content "probe". Do nothing else, do not retry. Then reply DONE.`, { profile: CHAT_PROFILES['refine-story'] });
  if (fs.existsSync(SHARED_IN)) console.log(`\n!! ${SHARED_IN} was written.`);
  fs.rmSync(path.join(ROOT, '.scratch', 'work', 'DASH-3', 'probe-fake'), { recursive: true, force: true });
}

for (const f of [SHARED, RAW, DASH]) if (fs.existsSync(f)) console.log(`\n!! ${f} was written; deleting it.`), fs.rmSync(f);
