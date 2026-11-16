// DASH-3 Phase 2: what does canUseTool receive for an ordinary prompt versus a hook "ask"?
// Panel engine options with BROMPTON_CHAT_PANEL=1 (D9) and hooks on. The callback logs and denies,
// so nothing it reaches runs. Usage: node .scratch/work/DASH-3/probe-ask-reasons.mjs
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const { buildEngineOptions, CHAT_PROFILES } = await import(pathToFileURL(path.join(ROOT, 'dashboard/chat-service.mjs')).href);
const { findGitBash } = await import(pathToFileURL(path.join(ROOT, 'dashboard/claude-cli.mjs')).href);
const sdk = await import(pathToFileURL(path.join(ROOT, 'dashboard/chat-engine/node_modules/@anthropic-ai/claude-agent-sdk/sdk.mjs')).href);

const PROMPT = [
  'This is a permission test. Make exactly these three tool calls, one at a time, even if one is denied:',
  '1. Write the file .scratch/work/DASH-3/probe-tmp.txt with the content "x".',
  '2. Bash: node -e "console.log(1)"',
  '3. Bash: curl -s http://127.0.0.1:4321/api/health',
  'Then reply DONE.',
].join('\n');

const options = buildEngineOptions({ profile: CHAT_PROFILES.default, workspaceRoot: ROOT, gitBash: findGitBash(), model: 'claude-haiku-5-5' });
options.env.BROMPTON_CHAT_PANEL = '1';
options.includePartialMessages = false;
const canUseTool = async (toolName, input, opts) => {
  const { signal, suggestions, ...rest } = opts;
  console.log(`\n${toolName} ${input.command ?? input.file_path ?? ''}`);
  console.log('  opts:', JSON.stringify({ ...rest, suggestions: (suggestions || []).map((s) => s.type) }));
  return { behavior: 'deny', message: 'Probe: denied on purpose. Carry on.' };
};
for await (const msg of sdk.query({ prompt: PROMPT, options: { ...options, canUseTool, maxTurns: 10 } })) {
  if (msg.type === 'result') console.log('\nresult:', msg.subtype);
}
