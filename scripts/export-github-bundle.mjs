#!/usr/bin/env node
// Packages a clean, GitHub-ready directory under `.scratch/github-export/brompton-agentic-workspace`
// so you can copy it to another computer that has GitHub access, run `git init`, and push.
//
// Excludes all machine-local files (.scratch/tmp*, .scratch/graphify, .scratch/agent-sessions.json,
// .scratch/work/_jira-schedule.json, _auto-sync.json, .cursor/mcp.json, .mcp.json, .cursor/hooks.json, .env, product repos).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const WORKSPACE = path.resolve(__dirname, '..');

const EXPORT_ROOT = path.join(WORKSPACE, '.scratch', 'github-export');
const STAGE_DIR = path.join(EXPORT_ROOT, 'brompton-agentic-workspace');

const IGNORED_EXACT = new Set([
  '.git',
  'brompton-vsf',
  'brompton-cornerstone',
  'brompton-integrations',
  'node_modules',
  '.DS_Store',
  'Thumbs.db',
  '.env',
  '.mcp.json',
  '.cursor/mcp.json',
  '.cursor/hooks.json',
  '.claude/settings.local.json',
  '.scratch/agent-sessions.json',
  '.scratch/work/_jira-schedule.json',
  '.scratch/work/_auto-sync.json',
  '.scratch/graphify',
  '.scratch/github-export',
]);

function shouldExclude(relPosix) {
  if (!relPosix) return false;
  if (IGNORED_EXACT.has(relPosix)) return true;
  if (relPosix.startsWith('.env.') && relPosix !== '.env.example') return true;
  if (relPosix.startsWith('.scratch/tmp')) return true;
  if (relPosix.startsWith('.scratch/graphify/')) return true;
  if (relPosix.startsWith('.scratch/github-export/')) return true;
  const base = path.posix.basename(relPosix);
  if (base === '.DS_Store' || base === 'Thumbs.db') return true;
  return false;
}

let copiedFiles = 0;

function copyTree(srcDir, dstDir, relPrefix = '') {
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const relPosix = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
    if (shouldExclude(relPosix)) continue;

    const srcFull = path.join(srcDir, entry.name);
    const dstFull = path.join(dstDir, entry.name);

    if (entry.isDirectory()) {
      fs.mkdirSync(dstFull, { recursive: true });
      copyTree(srcFull, dstFull, relPosix);
    } else if (entry.isFile()) {
      fs.mkdirSync(path.dirname(dstFull), { recursive: true });
      fs.copyFileSync(srcFull, dstFull);
      copiedFiles++;
    }
  }
}

console.log('== Building clean GitHub repository export');
fs.rmSync(EXPORT_ROOT, { recursive: true, force: true });
fs.mkdirSync(STAGE_DIR, { recursive: true });

copyTree(WORKSPACE, STAGE_DIR);

const instructions = `# How to Push This Repository from Your Other Computer

This folder (\`brompton-agentic-workspace\`) is a clean, self-contained copy of the Brompton Agentic Engineering Workspace with all machine-specific cache files (\`.scratch/tmp*\`, \`.scratch/graphify/\`, \`.env\`, and local MCP paths) stripped out.

## Steps on Your Computer with GitHub Access

1. Copy the \`brompton-agentic-workspace\` folder to your computer.
2. Open a terminal inside \`brompton-agentic-workspace\` and run:

\`\`\`bash
git init -b main
git add .
git commit -m "Initial commit: Brompton Agentic Engineering Workspace"
git remote add origin <YOUR_GITHUB_REPO_URL>
git push -u origin main
\`\`\`

3. Verify the setup locally (optional):

\`\`\`bash
npm run setup
npm test
npm run dashboard
\`\`\`
`;

const guidePath = path.join(EXPORT_ROOT, 'PUSH-FROM-OTHER-PC.md');
fs.writeFileSync(guidePath, instructions, 'utf8');

console.log(`Copied ${copiedFiles} tracked repository files into:`);
console.log(`  ${STAGE_DIR}`);
console.log(`Handover push guide written to:`);
console.log(`  ${guidePath}`);
