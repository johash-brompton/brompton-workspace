// Security view data (GET /api/security). Read-only.
//
// For each product repo it reads what the company sec-baseline scanner left in
// <repo>/.sec-baseline/ (latest.json, then that run's report.json), the per-machine index
// /security-scan writes to .scratch/work/_security/<repo>.json, and the SEC tickets opened from
// findings (.scratch/work/SEC-*/sec-baseline-findings.json). The scanner freshness verdict comes
// from scripts/sec-baseline.mjs, whose release lookup is cached, so a page load never hits GitHub.
//
// Finding text is reduced to what the view shows. notes and instances are never sent, and a
// secret finding keeps only its title, file, and line, so no secret value can reach the page.
// Fix units and batches come from the index, including the facts scripts/sec-units.mjs adds
// (dependency chain, where it runs, affected files, effort, Jira draft) for the Fix details dialog.

import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { loadOwnershipMap, secUnitDevops } from '../scripts/devops-ownership.mjs';

export const REPOS = ['brompton-vsf', 'brompton-cornerstone', 'brompton-integrations'];
const LIST_TIERS = new Set(['P0', 'P1']);
const MAX_LISTED = 200;

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

export function locateRepo(workspaceRoot, name) {
  for (const candidate of [path.join(workspaceRoot, name), path.resolve(workspaceRoot, '..', name)]) {
    if (fs.existsSync(path.join(candidate, '.git'))) return candidate;
  }
  return null;
}

/** Resolve a path named in latest.json, refusing anything outside <repo>/.sec-baseline/. */
function insideSecBaseline(repoPath, rel) {
  const base = path.join(repoPath, '.sec-baseline');
  const abs = path.resolve(base, String(rel || ''));
  return abs === base || abs.startsWith(base + path.sep) ? abs : null;
}

export function slimFinding(f) {
  const base = {
    id: f.id,
    tier: f.tier,
    severity: f.severity,
    category: f.category,
    title: f.title,
    path: f.path || null,
    line: f.line ?? null,
    level: f.verification?.level || null,
    status: f.status || null,
  };
  if (f.category === 'secret') return base;
  return {
    ...base,
    package: f.package || null,
    version: f.version || null,
    fixed: Array.isArray(f.fixed) ? f.fixed.slice(0, 4) : [],
    ids: Array.isArray(f.ids) ? f.ids.slice(0, 4) : [],
    exploited: f.exploited === true,
    rule: f.rule || null,
  };
}

/** Latest run summary for one repo, or { scanned: false } when it was never scanned here. */
export function readLatestRun(repoPath) {
  const latest = readJson(path.join(repoPath, '.sec-baseline', 'latest.json'));
  if (!latest?.path) return { scanned: false };
  const runDir = insideSecBaseline(repoPath, latest.path);
  const report = runDir ? readJson(path.join(runDir, 'report.json')) : null;
  if (!report) return { scanned: true, run: latest.run, generatedAt: latest.generated_at || null, error: 'report.json could not be read' };
  const findings = Array.isArray(report.findings) ? report.findings : [];
  const listed = findings.filter((f) => LIST_TIERS.has(f.tier) && f.status !== 'fixed');
  return {
    scanned: true,
    run: latest.run,
    runDir: latest.path,
    generatedAt: latest.generated_at || null,
    reportPath: latest.report ? `.sec-baseline/${latest.report}` : null,
    remediationPath: latest.remediation ? `.sec-baseline/${latest.remediation}` : null,
    scanners: report.meta?.scanners || [],
    core: report.meta?.core || null,
    tiers: report.summary?.tiers || {},
    levels: report.summary?.levels || {},
    coverage: (report.coverage || []).map((c) => ({
      scanner: c.scanner,
      title: c.title,
      state: c.state,
      backend: c.backend || null,
      detail: c.state === 'ran' ? null : c.detail || null,
    })),
    history: report.history || null,
    findings: listed.slice(0, MAX_LISTED).map(slimFinding),
    findingsTruncated: listed.length > MAX_LISTED,
  };
}

/** { "<repo>:<SB id>": { ticketId, stage, title } } from SEC tickets opened by /security-scan. */
export function readFindingTickets(workDir) {
  const out = {};
  let dirs = [];
  try {
    dirs = fs.readdirSync(workDir, { withFileTypes: true }).filter((d) => d.isDirectory() && /^SEC-/i.test(d.name));
  } catch {
    return out;
  }
  for (const d of dirs) {
    const src = readJson(path.join(workDir, d.name, 'sec-baseline-findings.json'));
    if (!src || !Array.isArray(src.findingIds)) continue;
    const manifest = readJson(path.join(workDir, d.name, 'manifest.json')) || {};
    for (const id of src.findingIds) {
      out[`${src.repo}:${id}`] = {
        ticketId: d.name,
        stage: manifest.workflowStage || null,
        title: manifest.title || src.title || '',
        devopsApprovedBy: manifest.devops?.approvedBy || null,
      };
    }
  }
  return out;
}

function gitRevParse(repoPath, ref) {
  return new Promise((resolve) => {
    execFile('git', ['-C', repoPath, 'rev-parse', '--verify', '--quiet', ref], { windowsHide: true }, (err, stdout) =>
      resolve(err ? null : stdout.trim() || null)
    );
  });
}

/** origin/dev, or origin/development, as known locally (no fetch). */
async function localOriginDev(repoPath) {
  return (await gitRevParse(repoPath, 'origin/dev')) || (await gitRevParse(repoPath, 'origin/development'));
}

export function versionSummary(status) {
  if (!status) return { verdict: 'unknown', latestTag: null, updateCommand: null, checkedAt: null, releaseError: 'not checked yet' };
  return {
    verdict: status.verdict,
    latestTag: status.latestTag || null,
    latestPublishedAt: status.latestPublishedAt || null,
    updateCommand: status.updateCommand || null,
    checkedAt: status.checkedAt || null,
    releaseCheckedAt: status.releaseCheckedAt || null,
    releaseError: status.releaseError || null,
    differingFiles: (status.changed?.length || 0) + (status.missingFiles?.length || 0) + (status.extraFiles?.length || 0),
  };
}

export async function loadSecurityOverview({ workspaceRoot, workDir, versionStatus, originDev = localOriginDev }) {
  const tickets = readFindingTickets(workDir);
  let ownership = null;
  try {
    ownership = loadOwnershipMap();
  } catch {
    ownership = null;
  }
  const repos = [];
  for (const name of REPOS) {
    const repoPath = locateRepo(workspaceRoot, name);
    if (!repoPath) {
      repos.push({ name, present: false });
      continue;
    }
    const latest = readLatestRun(repoPath);
    const index = readJson(path.join(workDir, '_security', `${name}.json`));
    // The index only describes the latest run when both name the same run id.
    const own = index && latest.run && index.run === latest.run ? index : null;
    const scannedHead = own?.scanned?.head || null;
    const devNow = await originDev(repoPath);
    const units = own?.units || [];
    const unitOf = new Map(units.flatMap((u) => (u.findingIds || []).map((id) => [id, u.key])));
    const findings = (latest.findings || []).map((f) => ({ ...f, ticket: tickets[`${name}:${f.id}`] || null, unitKey: unitOf.get(f.id) || null }));
    // A unit counts as tracked when any of its findings already has a SEC ticket.
    const unitsOut = units.map((u) => ({
      ...u,
      ticket: (u.findingIds || []).map((id) => tickets[`${name}:${id}`]).find(Boolean) || null,
      // DevOps chip: which DevOps-owned or shared files this unit's fix changes (scripts/devops-ownership.json).
      devops: ownership ? secUnitDevops(ownership, name, u) : null,
    }));
    repos.push({
      name,
      present: true,
      location: path.relative(workspaceRoot, repoPath).split(path.sep).join('/') || name,
      // Absolute checkout path, only for the dialog's vscode://file links on this machine.
      repoPath: repoPath.split(path.sep).join('/'),
      ...latest,
      findings,
      scannedCommit: scannedHead,
      scannedBranch: own?.scanned?.branch || null,
      originDev: devNow,
      behindDev: Boolean(scannedHead && devNow && !devNow.startsWith(scannedHead) && !scannedHead.startsWith(devNow)),
      secBaselineTag: own?.secBaselineTag || null,
      units: unitsOut,
      batches: own?.batches || [],
      assessedAt: own?.assessedAt || null,
    });
  }
  return { version: versionSummary(versionStatus), repos };
}
