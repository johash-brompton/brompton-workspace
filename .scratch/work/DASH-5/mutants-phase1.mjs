// DASH-5 Phase 1 mutant check (AGENTS.md section 2 rule 4): flip one changed logic line at a time and
// confirm the tests fail, then restore it. Run from the workspace root: node .scratch/work/DASH-5/mutants-phase1.mjs
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';

const SVC = 'dashboard/chat-service.mjs';
const GUARD = 'scripts/hooks/guard-shell.mjs';
const TESTS = ['dashboard/chat-service.test.mjs', 'scripts/hooks/guard-shell.test.mjs'];

const MUTANTS = [
  [GUARD, 'panel branch returns {} again', 'if (usesToolInputSchema) {\n    const reason', "if (usesToolInputSchema && decision === 'allow' && process.env.BROMPTON_CHAT_PANEL === '1') {\n    out = {};\n  } else if (usesToolInputSchema) {\n    const reason"],
  [SVC, 'Skill no longer allowed', "if (name === 'Skill') return", "if (name === 'SkillX') return"],
  [SVC, 'unknown subagent type allowed', 'Object.hasOwn(workspaceSubagents(root), type))', 'true)'],
  [SVC, 'Agent/Task not allowed', "name === 'Agent' || name === 'Task'", "name === 'Agent'"],
  [SVC, 'graphify not allowed', "server === 'graphify'", "server === 'graphifyX'"],
  [SVC, 'atlassian write allowed', "assessMcpCall({ toolName: name, input }).decision === 'allow'", 'true'],
  [SVC, 'hook ask no longer reaches developer', "if (opts.decisionReasonType && opts.decisionReasonType !== 'other') return null;", ''],
  [SVC, 'plan mode no longer asks', "if (permissionMode === 'plan') return null;", ''],
  [SVC, 'subagent model wrong', "{ ...def, model: SUBAGENT_MODEL, effort: SUBAGENT_EFFORT }", "{ ...def, model: SUBAGENT_MODEL }"],
  [SVC, 'subagent effort wrong', "SUBAGENT_EFFORT = 'medium'", "SUBAGENT_EFFORT = 'high'"],
  [SVC, 'reviewers lose lead model', "keepLead.includes(name) ? { ...def, model: 'inherit' }", "false ? { ...def, model: 'inherit' }"],
  [SVC, 'profile agents no longer win', "...officeSubagents(workspaceRoot, LEAD_MODEL_AGENTS[profile.id] || []), ...(profile.agents || {})", "...(profile.agents || {}), ...officeSubagents(workspaceRoot, LEAD_MODEL_AGENTS[profile.id] || [])"],
  [SVC, 'readonly agent gets write tools', "else if (meta.readonly === 'true')", "else if (false)"],
  [SVC, 'hook asks counted as prompts', "if (why === 'hook') rec.hookAsks += 1;", "if (false) rec.hookAsks += 1;"],
  [SVC, 'prompts never counted', 'sessionUsage.countPrompt({ day: localDay(now()), tool: toolName, reason: opts.decisionReasonType });', ''],
  [SVC, 'day not local', "return `${d.getFullYear()}-${String(d.getMonth() + 1)", "return `${d.getFullYear()}-${String(d.getMonth())"],
  [SVC, 'delegation rule dropped from default', 'appendSystemPrompt: delegation(),', "appendSystemPrompt: '',"],
  [SVC, 'skill subagents not named', "${delegation(subagents)}`,", "${delegation()}`,"],
  [SVC, 'daily-update back to scout', "runMode: 'config', writeRoots: ['.scratch/']", "runMode: 'scout', writeRoots: ['.scratch/work/']"],
  [SVC, 'sparring roots widened', "writeRoots: ['.scratch/work/_discussions/']", "writeRoots: ['.scratch/work/']"],
  [SVC, 'status drops prompt count', 'promptsToday: { day, ...sessionUsage.promptsOn(day) }', 'promptsToday: null'],
];

const survived = [];
for (const [file, name, from, to] of MUTANTS) {
  const original = fs.readFileSync(file, 'utf8');
  if (!original.includes(from)) { console.log(`SKIP (pattern missing) ${name}`); survived.push(`${name} (pattern missing)`); continue; }
  if (from === to) { console.log(`SKIP (no-op) ${name}`); continue; }
  fs.writeFileSync(file, original.replace(from, () => to));
  let result;
  try {
    result = spawnSync(process.execPath, ['--test', ...TESTS], { encoding: 'utf8' });
  } finally {
    fs.writeFileSync(file, original);
  }
  const killed = result.status !== 0;
  console.log(`${killed ? 'killed  ' : 'SURVIVED'} ${name}`);
  if (!killed) survived.push(name);
}
console.log(survived.length ? `\nSurvivors: ${survived.join('; ')}` : '\nAll mutants killed.');
process.exit(survived.length ? 1 : 0);
