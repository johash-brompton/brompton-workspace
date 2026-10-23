// Decides whether a bot run may write a workspace-relative path.
// `ide` is a normal Cursor chat (no BROMPTON_RUN_MODE). `scout` is a read-only
// skill that still writes notes. `config` is /evolve-workflow. `ship` is an
// authorised /implement-ticket run. Layer 1 (.wiki/raw) stays immutable in every mode.

import path from 'node:path';

const CONFIG_FILES = new Set(['AGENTS.md', 'CLAUDE.md', 'USAGE_GUIDE.md', 'README.md']);

export function toWorkspaceRelative(filePath, workspaceRoot) {
  const raw = String(filePath || '').trim();
  if (!raw || !workspaceRoot) return '';
  const abs = path.isAbsolute(raw) ? path.resolve(raw) : path.resolve(workspaceRoot, raw);
  const rel = path.relative(workspaceRoot, abs).replace(/\\/g, '/');
  if (!rel || rel === '.') return '';
  if (rel.startsWith('..') || path.isAbsolute(rel)) return rel.startsWith('..') ? rel : `../${rel}`;
  return rel;
}

export function assessWorkspaceWrite(relPath, mode = 'ide') {
  const rel = String(relPath || '').replace(/\\/g, '/').replace(/^\.\//, '');
  const runMode = mode || 'ide';
  if (!rel || rel.startsWith('..') || rel.includes('/../')) {
    // A normal chat writes plans and agent stores under the user profile, and
    // product repositories may be cloned next to this folder. Bot scout and
    // config runs stay inside the workspace.
    if (rel && (runMode === 'ide' || runMode === 'ship')) return { allowed: true, reason: '' };
    return { allowed: false, reason: 'That path sits outside the workspace, so the write was blocked.' };
  }
  if (rel === '.wiki/raw' || rel.startsWith('.wiki/raw/')) {
    return { allowed: false, reason: 'Layer 1 (.wiki/raw) stays immutable, so the write was blocked.' };
  }
  if (runMode === 'ship' || runMode === 'ide') return { allowed: true, reason: '' };
  const scoutOk = rel.startsWith('.wiki/') || rel.startsWith('.scratch/work/');
  if (runMode === 'scout') {
    return scoutOk
      ? { allowed: true, reason: '' }
      : { allowed: false, reason: 'A scout run can only write under .wiki/ and .scratch/work/.' };
  }
  if (runMode === 'config') {
    const configOk =
      scoutOk || rel.startsWith('.cursor/') || rel.startsWith('.scratch/') || CONFIG_FILES.has(rel);
    return configOk
      ? { allowed: true, reason: '' }
      : { allowed: false, reason: 'This run can edit workflow files, and product code stays untouched.' };
  }
  return { allowed: false, reason: `Unknown run mode "${runMode}", so the write was blocked.` };
}
