#!/usr/bin/env node
// Rebuilds the free, local Graphify code graphs for this workspace (Cross-Platform Node.js).
// Graphs are written only under .scratch/graphify/. Product repositories are not modified.
// Requires: uv tool install "graphifyy[mcp,terraform,leiden]" --python 3.12

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const WORKSPACE = path.resolve(__dirname, '..');

const withViz = process.argv.slice(2).some((a) => /^(-WithViz|--with-viz)$/i.test(a));

const env = {
  ...process.env,
  GRAPHIFY_BACKEND: 'none',
  GRAPHIFY_NO_CTA: '1',
};

function resolveGraphifyExe() {
  const isWin = process.platform === 'win32';
  const cmd = isWin ? 'where' : 'which';
  const res = spawnSync(cmd, ['graphify'], { encoding: 'utf8' });
  if (res.status === 0 && res.stdout) {
    const first = res.stdout.split(/\r?\n/).map((s) => s.trim()).find(Boolean);
    if (first && fs.existsSync(first)) return first;
  }
  const home = os.homedir();
  const fallback = isWin
    ? path.join(home, '.local', 'bin', 'graphify.exe')
    : path.join(home, '.local', 'bin', 'graphify');
  if (fs.existsSync(fallback)) return fallback;
  throw new Error(
    'graphify was not found. Install it with: uv tool install "graphifyy[mcp,terraform,leiden]" --python 3.12'
  );
}

function runGraphify(exe, args) {
  const res = spawnSync(exe, args, { stdio: 'inherit', env });
  return res.status ?? 1;
}

const graphify = resolveGraphifyExe();
console.log(`Using ${graphify}`);
runGraphify(graphify, ['--version']);

const targets = [
  { tag: 'vsf', source: 'brompton-vsf', required: true },
  { tag: 'cornerstone', source: 'brompton-cornerstone', required: true },
  { tag: 'integrations', source: 'brompton-integrations', required: true },
  { tag: 'wiki', source: '.wiki', required: false },
];

const graphs = [];
const parentDir = path.dirname(WORKSPACE);

for (const target of targets) {
  let sourcePath = path.join(WORKSPACE, target.source);
  if (!fs.existsSync(sourcePath)) {
    const sibling = path.join(parentDir, target.source);
    if (fs.existsSync(sibling)) sourcePath = sibling;
  }
  if (!fs.existsSync(sourcePath)) {
    console.warn(`[warn] Skipping ${target.tag}: ${target.source} was not found inside or next to the workspace.`);
    continue;
  }

  const outRoot = path.join(WORKSPACE, '.scratch', 'graphify', target.tag);
  fs.mkdirSync(outRoot, { recursive: true });
  console.log(`\nExtracting ${target.tag} from ${sourcePath}`);
  const extractCode = runGraphify(graphify, ['extract', sourcePath, '--code-only', '--out', outRoot]);
  if (extractCode !== 0) {
    if (target.required) throw new Error(`graphify extract failed for ${target.tag} (exit ${extractCode})`);
    console.warn(`[warn] graphify extract failed for optional ${target.tag} (exit ${extractCode}). Continuing.`);
    continue;
  }

  const graphPath = path.join(outRoot, 'graphify-out', 'graph.json');
  if (!fs.existsSync(graphPath)) {
    if (target.required) throw new Error(`Expected graph was not written: ${graphPath}`);
    console.warn(
      `[warn] ${target.tag} produced no graph.json. Graphify 0.9.92 skips .md under --code-only, so a Markdown-only tree can be empty.`
    );
    continue;
  }
  graphs.push(graphPath);
  console.log(`Wrote ${graphPath}`);

  console.log(`Writing hub-labeled report for ${target.tag}`);
  const clusterCode = runGraphify(graphify, ['cluster-only', outRoot, '--no-viz']);
  if (clusterCode !== 0) {
    if (target.required) throw new Error(`graphify cluster-only failed for ${target.tag} (exit ${clusterCode})`);
    console.warn(`[warn] cluster-only failed for optional ${target.tag} (exit ${clusterCode}).`);
  }
}

if (graphs.length < 1) {
  console.warn(
    '[warn] No graphs were produced because no product repository was found. The workflow still works from .wiki/. Clone the repositories and re-run this script.'
  );
  process.exit(0);
}

const workspaceGraphDir = path.join(WORKSPACE, '.scratch', 'graphify', 'workspace', 'graphify-out');
fs.mkdirSync(workspaceGraphDir, { recursive: true });
const merged = path.join(workspaceGraphDir, 'graph.json');

console.log('');
if (graphs.length === 1) {
  fs.copyFileSync(graphs[0], merged);
  console.log(`Only one graph was available. Copied it to ${merged}`);
} else {
  console.log(`Merging ${graphs.length} graphs into ${merged}`);
  const mergeCode = runGraphify(graphify, ['merge-graphs', ...graphs, '--out', merged]);
  if (mergeCode !== 0) throw new Error(`graphify merge-graphs failed (exit ${mergeCode})`);
}

const workspaceRoot = path.join(WORKSPACE, '.scratch', 'graphify', 'workspace');
const clusterArgs = ['cluster-only', workspaceRoot, '--graph', merged];
if (!withViz) clusterArgs.push('--no-viz');

console.log('\nClustering merged graph (hub labels, no LLM). Pass --with-viz to also write graph.html.');
const finalClusterCode = runGraphify(graphify, clusterArgs);
if (finalClusterCode !== 0) throw new Error(`graphify cluster-only failed (exit ${finalClusterCode})`);

console.log(`\nDone. Merged graph: ${merged}`);
console.log('Repo tags in the merge are the folder names under .scratch/graphify/ (vsf, cornerstone, integrations, wiki).');
console.log("Do not run 'graphify cursor install'. This workspace does not use .cursor/rules/graphify.mdc.");
