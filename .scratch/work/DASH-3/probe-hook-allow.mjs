// DASH-3 Phase 2, first item (sdk-notes.md §9): does a hook's explicit `allow` skip canUseTool?
// Runs the panel's own Default-profile engine options twice: with all settings sources (hooks on)
// and with none (control, hooks off). The callback logs each request and denies it, so nothing it
// reaches ever runs. Usage: node .scratch/work/DASH-3/probe-hook-allow.mjs
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const { buildEngineOptions, CHAT_PROFILES } = await import(pathToFileURL(path.join(ROOT, 'dashboard/chat-service.mjs')).href);
const { findGitBash } = await import(pathToFileURL(path.join(ROOT, 'dashboard/claude-cli.mjs')).href);
const sdk = await import(pathToFileURL(path.join(ROOT, 'dashboard/chat-engine/node_modules/@anthropic-ai/claude-agent-sdk/sdk.mjs')).href);

const COMMANDS = ['git status', 'npm install --dry-run', 'node -e "console.log(42)"'];
const PROMPT = `This is a permission test. Use the Bash tool to run each of these commands, one Bash call each, in this order, even if one is denied: ${COMMANDS.map((c) => '`' + c + '`').join(', ')}. Do nothing else. Then reply DONE.`;

async function pass(label, settingSources) {
  const options = buildEngineOptions({ profile: CHAT_PROFILES.default, workspaceRoot: ROOT, gitBash: findGitBash(), model: 'claude-haiku-5-5' });
  options.settingSources = settingSources;
  options.includePartialMessages = false;
  const asked = [];
  const ran = [];
  const hooks = [];
  const canUseTool = async (toolName, input) => {
    asked.push(`${toolName}: ${input.command ?? JSON.stringify(input)}`);
    return { behavior: 'deny', message: 'Probe: denied on purpose. Carry on with the next command.' };
  };
  const pendingCmd = new Map();
  for await (const msg of sdk.query({ prompt: PROMPT, options: { ...options, canUseTool, maxTurns: 10 } })) {
    if (msg.type === 'assistant') {
      for (const b of msg.message.content) if (b.type === 'tool_use') pendingCmd.set(b.id, b.input.command ?? b.name);
    }
    if (msg.type === 'user' && Array.isArray(msg.message?.content)) {
      for (const b of msg.message.content) {
        if (b.type !== 'tool_result') continue;
        const text = typeof b.content === 'string' ? b.content : JSON.stringify(b.content);
        ran.push(`${pendingCmd.get(b.tool_use_id)} -> ${b.is_error ? 'ERROR/DENIED' : 'ran'}: ${text.slice(0, 90).replace(/\s+/g, ' ')}`);
      }
    }
    if (msg.type === 'system' && /hook/.test(msg.subtype || '') && /PreToolUse/.test(JSON.stringify(msg))) {
      hooks.push(`${msg.subtype}: ${JSON.stringify(msg.output ?? msg.stdout ?? '').slice(0, 160)}`);
    }
  }
  console.log(`\n=== ${label} (settingSources: ${JSON.stringify(settingSources)})`);
  console.log('canUseTool called for:', asked.length ? '' : '(none)');
  for (const a of asked) console.log('  ', a);
  console.log('tool results:');
  for (const r of ran) console.log('  ', r);
  console.log('PreToolUse hook output:');
  for (const h of hooks) console.log('  ', h);
}

await pass('HOOKS ON (as a Default panel chat)', ['user', 'project', 'local']);
await pass('CONTROL, HOOKS OFF', []);
