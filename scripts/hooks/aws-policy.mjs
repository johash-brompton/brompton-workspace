// AWS CLI policy for guard-shell.mjs. Deny unless known, in every run mode.
//
// Agents may read AWS (describe, get, list, log searches) through the aws CLI so
// they can investigate Lambdas and logs. They never change AWS: deploys, deletes,
// updates, invokes, and anything this file does not recognise are denied, because
// infrastructure belongs to DevOps (.wiki/invariants/devops-ownership.md). Reads
// that hand back secrets or download data ask the developer first.
//
// The read-only IAM roles on the marlin-prod and marlin-uat profiles are the real
// control. This guard is the second layer, for a profile with write access (the
// brompton-dev role is an administrator) or a role that later gains permissions.
// It cannot see AWS SDK calls made from a script, or a package script such as
// `npm run deploy`; those stay covered only by IAM.

import { walkSegments } from './workflow-git.mjs';

const DENY = {
  decision: 'deny',
  userMessage: 'Blocked by Brompton Safety Guard: agents may read AWS but never change it, and this command is not on the AWS read list.',
  agentMessage:
    'DEVOPS BOUNDARY: AWS is read-only for agents. aws describe-*, get-*, list-*, wait, logs tail|filter-log-events|start-query|get-query-results, s3 ls, sts get-caller-identity, sso login|logout, and configure list|get are allowed. Deploys, deletes, updates, lambda invoke, cdk deploy, serverless deploy, and any unrecognised aws call are denied. Write the proposed change to .scratch/work/<TICKET-ID>/devops-handoff.md and ask the developer to raise it with DevOps (.wiki/invariants/devops-ownership.md).',
};
const ASK = {
  decision: 'ask',
  userMessage: 'Brompton Safety Guard: this AWS read returns secrets, credentials, or customer data. Approve it only if the task needs it.',
  agentMessage:
    'AWS SENSITIVE READ: secret values, decrypted parameters, tokens, local AWS config changes, and S3 downloads need the developer to approve each call. Never copy a secret or customer data into .wiki/ or .scratch/work/.',
};

// aws global options that take a value, so the value is not mistaken for the service.
const VALUE_OPTIONS = new Set([
  '--profile', '--region', '--output', '--query', '--endpoint-url', '--color', '--ca-bundle',
  '--cli-read-timeout', '--cli-connect-timeout', '--cli-binary-format',
]);
// Any operation on any service that starts with one of these reads only.
const READ_OPERATION = /^(describe|get|list|batch-get|head|lookup|search|filter|wait)(-|$)/;
// Reads that hand back a secret or a credential.
const SENSITIVE_OPERATION = /^(get|batch-get)-.*(secret|password|token|credential)/;
const SERVICE_READS = {
  logs: new Set(['tail', 'start-query', 'stop-query', 'start-live-tail']),
  s3: new Set(['ls']),
  sts: new Set(['get-caller-identity']),
  sso: new Set(['login', 'logout']),
  configure: new Set(['list', 'list-profiles', 'get']),
};
const SERVICE_ASKS = {
  configure: null,
  kms: new Set(['decrypt']),
  sts: new Set(['assume-role', 'assume-role-with-saml', 'assume-role-with-web-identity', 'get-session-token', 'get-federation-token']),
  s3: new Set(['presign']),
  s3api: new Set(['get-object', 'get-object-torrent']),
  dynamodb: new Set(['scan', 'query', 'get-item', 'batch-get-item', 'execute-statement']),
};
// cdk and serverless commands that never touch an AWS account.
const CDK_READS = new Set(['synth', 'synthesize', 'diff', 'ls', 'list', 'doctor', 'notices', 'docs', 'help']);
const SLS_READS = new Set(['print', 'info', 'package', 'help']);

// Programs that run another command from their arguments.
const RUNNERS = new Set([
  'bash', 'sh', 'zsh', 'pwsh', 'powershell', 'cmd', 'xargs', 'env', 'sudo', 'nohup', 'time', 'wsl',
  'start-process', 'saps', 'invoke-expression', 'iex', 'node', 'python', 'python3', 'py', 'deno', 'bun',
]);
const MENTIONS = /(^|[^A-Za-z0-9_.-])(aws|cdk|serverless|sls|awscli)(\.exe|\.cmd)?\b/i;
// The CLIs and their subcommands are lowercase, so prose such as "AWS CLI writes" in a
// note or message the parser cannot follow is not mistaken for a call.
const MENTIONS_CALL = /(^|[\s;&|('"`=\\/])(aws|cdk|serverless|sls)(\.exe|\.cmd)?\s+-*[a-z]/;
const DATA_HEREDOC = /\b(?:node|cat|python3?|tee)\b[^\n]*<<-?\s*(['"]?)(\w+)\1[^\n]*\n[\s\S]*?\n\s*\2\s*(?:\n|$)/g;
const isHelp = (words) => words.some((w) => w === 'help' || w === '--help' || w === '-h' || w === '--version');
const programName = (name) => name.replace(/\.(cmd|bat|ps1)$/, '');

function positionals(args) {
  const words = [];
  for (let i = 0; i < args.length; i += 1) {
    const text = args[i].text;
    if (VALUE_OPTIONS.has(text.toLowerCase())) i += 1;
    else if (!text.startsWith('-')) words.push(args[i]);
  }
  return words;
}

function assessAws(args) {
  if (args.some((t) => t.dynamic)) return DENY;
  const words = positionals(args);
  const all = args.map((t) => t.text.toLowerCase());
  if (!words.length || isHelp(all)) return null;
  const service = words[0].text.toLowerCase();
  const operation = (words[1]?.text || '').toLowerCase();
  if (SERVICE_ASKS[service] === null || SERVICE_ASKS[service]?.has(operation)) {
    if (service === 'configure' && SERVICE_READS.configure.has(operation)) return null;
    return ASK;
  }
  if (service === 's3' && (operation === 'cp' || operation === 'sync')) {
    // Downloading from S3 to this machine is a read; anything that writes to S3 is not.
    const destination = words[words.length - 1]?.text || '';
    if (words.length >= 4 && !/^s3:\/\//i.test(destination)) return ASK;
    return DENY;
  }
  if (SERVICE_READS[service]?.has(operation)) return null;
  if (service === 'ssm' && /^get-parameter/.test(operation) && all.includes('--with-decryption')) return ASK;
  if (READ_OPERATION.test(operation)) return SENSITIVE_OPERATION.test(operation) ? ASK : null;
  return DENY;
}

function assessTool(name, args) {
  if (args.some((t) => t.dynamic)) return DENY;
  const words = args.map((t) => t.text.toLowerCase());
  const action = words.find((w) => !w.startsWith('-')) || '';
  if (!action || isHelp(words)) return null;
  const reads = name === 'cdk' ? CDK_READS : SLS_READS;
  return reads.has(action) ? null : DENY;
}

// Unwraps npx cdk, yarn dlx serverless, python -m awscli, and similar launchers.
function unwrap(name, args) {
  const words = args.map((t) => t.text.toLowerCase());
  if (['npx', 'pnpx', 'bunx'].includes(name) && args.length) return { name: programName(words[0]), args: args.slice(1) };
  if (['yarn', 'pnpm', 'npm'].includes(name)) {
    const skip = ['dlx', 'exec', 'x'].includes(words[0]) ? 1 : 0;
    if (args.length > skip) return { name: programName(words[skip]), args: args.slice(skip + 1) };
  }
  if (['python', 'python3', 'py'].includes(name) && words[0] === '-m' && words[1] === 'awscli') return { name: 'aws', args: args.slice(2) };
  return { name, args };
}

/**
 * Rules on every aws, cdk, and serverless call in a shell command. Returns a deny
 * or ask decision, or null when every such call (if any) may run.
 */
export function assessAwsCommand(command) {
  // A heredoc fed to node, cat, python, or tee is a script or a document, not a shell,
  // so its body is ignored, as guard-shell.mjs does for Terraform and SAM.
  const text = String(command || '').replace(DATA_HEREDOC, '');
  if (!MENTIONS.test(text)) return null;
  const calls = walkSegments(text);
  if (!calls) return MENTIONS_CALL.test(text) ? DENY : null;
  let verdict = null;
  for (const call of calls) {
    const { name, args } = unwrap(programName(call.name), call.args);
    let result = null;
    if (name === 'aws') result = assessAws(args);
    else if (name === 'cdk' || name === 'serverless' || name === 'sls') result = assessTool(name, args);
    // aws handed to another program (bash -c "aws ...", xargs aws, node -e) cannot be checked.
    else if (RUNNERS.has(name) && MENTIONS_CALL.test(args.map((t) => t.text).join(' '))) result = DENY;
    if (result?.decision === 'deny') return result;
    verdict ||= result;
  }
  return verdict;
}
