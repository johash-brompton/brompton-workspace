#!/usr/bin/env node
// Freshness gate for the company sec-baseline skill (Brompton-Bicycle/brompton-sec-baseline).
//
// The installer writes only the package version into VERSION, and several releases can share
// one version string, so this compares file contents instead: every shipped file in the
// installed skill folder is hashed the way git hashes a blob and matched against the latest
// release's git tree. Line endings are tolerated (a Windows clone may have CRLF copies).
//
//   node scripts/sec-baseline.mjs status [--json] [--refresh]
//   node scripts/sec-baseline.mjs update
//
// Exit codes: 0 current, 1 outdated or missing, 2 unknown (GitHub could not be read).
// It never installs anything: `update` prints the pinned command for the developer to run,
// because that command executes code fetched from GitHub.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const SOURCE_REPO = 'Brompton-Bicycle/brompton-sec-baseline';
const SHIPPED_FILES = new Set(['SKILL.md', 'REFERENCE.md']);
const SHIPPED_DIRS = ['bin/', 'core-py/', 'core-node/', 'backends/', 'waves/'];
const IGNORED_SEGMENTS = new Set(['__pycache__', 'node_modules']);
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;

const WORKSPACE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const CACHE_FILE = path.join(WORKSPACE, '.scratch', 'work', '_security', 'version.json');

export function defaultSkillDir(env = process.env) {
  return env.SEC_BASELINE_SKILL_DIR || path.join(os.homedir(), '.claude', 'skills', 'sec-baseline');
}

export function isShipped(rel) {
  if (rel.split('/').some((seg) => IGNORED_SEGMENTS.has(seg)) || rel.endsWith('.pyc')) return false;
  return SHIPPED_FILES.has(rel) || SHIPPED_DIRS.some((d) => rel.startsWith(d));
}

function gitBlobSha(buf) {
  return crypto.createHash('sha1').update(`blob ${buf.length}\0`).update(buf).digest('hex');
}

/** Hashes of a file as git would store it, with and without CRLF→LF (text files only). */
export function blobHashes(buf) {
  const hashes = new Set([gitBlobSha(buf)]);
  if (!buf.includes(0)) {
    const lf = Buffer.from(buf.toString('latin1').replace(/\r\n/g, '\n'), 'latin1');
    hashes.add(gitBlobSha(lf));
  }
  return hashes;
}

/** Map of shipped relative path → Set of acceptable blob hashes, or null when the folder is absent. */
export function hashInstalled(skillDir) {
  if (!fs.existsSync(path.join(skillDir, 'SKILL.md'))) return null;
  const out = new Map();
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const abs = path.join(dir, entry.name);
      const rel = path.relative(skillDir, abs).split(path.sep).join('/');
      if (entry.isDirectory()) {
        if (!IGNORED_SEGMENTS.has(entry.name)) walk(abs);
      } else if (entry.isFile() && isShipped(rel)) {
        out.set(rel, blobHashes(fs.readFileSync(abs)));
      }
    }
  };
  walk(skillDir);
  return out;
}

/** Compare installed hashes with a release tree ({ path: sha }). */
export function compareToRelease(installed, releaseFiles) {
  if (installed === null) return { verdict: 'missing', changed: [], missingFiles: [], extraFiles: [] };
  const wanted = Object.entries(releaseFiles).filter(([rel]) => isShipped(rel));
  const changed = [];
  const missingFiles = [];
  for (const [rel, sha] of wanted) {
    const have = installed.get(rel);
    if (!have) missingFiles.push(rel);
    else if (!have.has(sha)) changed.push(rel);
  }
  const extraFiles = [...installed.keys()].filter((rel) => !(rel in releaseFiles));
  const current = changed.length === 0 && missingFiles.length === 0 && extraFiles.length === 0;
  return { verdict: current ? 'current' : 'outdated', changed, missingFiles, extraFiles };
}

function ghJson(args) {
  return new Promise((resolve, reject) => {
    execFile('gh', ['api', ...args], { maxBuffer: 32 * 1024 * 1024, windowsHide: true }, (err, stdout, stderr) => {
      if (err) return reject(new Error((stderr || err.message).trim().split('\n')[0]));
      try {
        resolve(JSON.parse(stdout));
      } catch (e) {
        reject(e);
      }
    });
  });
}

/** Latest release tag and its shipped file hashes, read with read-only gh api GETs. */
export async function fetchLatestRelease(gh = ghJson) {
  const release = await gh([`repos/${SOURCE_REPO}/releases/latest`]);
  const tag = release.tag_name;
  if (!tag) throw new Error('the latest release has no tag');
  const tree = await gh([`repos/${SOURCE_REPO}/git/trees/${encodeURIComponent(tag)}?recursive=1`]);
  if (tree.truncated) throw new Error('the release tree was truncated by GitHub');
  const files = {};
  for (const node of tree.tree || []) if (node.type === 'blob') files[node.path] = node.sha;
  return { tag, publishedAt: release.published_at || null, url: release.html_url || null, files };
}

export function updateCommand(tag) {
  return `npx github:${SOURCE_REPO}#${tag} setup --agents claude --scope user --yes --no-prefetch`;
}

function readCache(cacheFile) {
  try {
    return JSON.parse(fs.readFileSync(cacheFile, 'utf8'));
  } catch {
    return null;
  }
}

function writeCache(cacheFile, data) {
  try {
    fs.mkdirSync(path.dirname(cacheFile), { recursive: true });
    fs.writeFileSync(cacheFile, `${JSON.stringify(data, null, 2)}\n`);
  } catch {
    // A cache that cannot be written only costs another GitHub read next time.
  }
}

/**
 * Full status. The release lookup is cached (6 h) because it costs two GitHub calls; the
 * installed folder is always re-hashed, so an update shows as current at once.
 */
export async function getStatus({
  skillDir = defaultSkillDir(),
  cacheFile = CACHE_FILE,
  refresh = false,
  now = Date.now(),
  fetchRelease = fetchLatestRelease,
} = {}) {
  const installed = hashInstalled(skillDir);
  let release = null;
  let releaseError = null;
  const cache = readCache(cacheFile);
  const cachedRelease = cache?.release?.files && cache?.release?.tag ? cache.release : null;
  const cacheAge = cache?.releaseCheckedAt ? now - Date.parse(cache.releaseCheckedAt) : Infinity;
  let releaseCheckedAt = cache?.releaseCheckedAt || null;
  if (!refresh && cachedRelease && cacheAge >= 0 && cacheAge < CACHE_TTL_MS) {
    release = cachedRelease;
  } else {
    try {
      release = await fetchRelease();
      releaseCheckedAt = new Date(now).toISOString();
    } catch (err) {
      releaseError = err.message || String(err);
    }
  }

  let result;
  if (installed === null) {
    result = { verdict: 'missing', changed: [], missingFiles: [], extraFiles: [] };
  } else if (!release) {
    result = { verdict: 'unknown', changed: [], missingFiles: [], extraFiles: [] };
  } else {
    result = compareToRelease(installed, release.files);
  }

  const status = {
    verdict: result.verdict,
    skillDir,
    installedFiles: installed ? installed.size : 0,
    latestTag: release?.tag || null,
    latestPublishedAt: release?.publishedAt || null,
    latestUrl: release?.url || null,
    releaseCheckedAt,
    releaseError,
    changed: result.changed,
    missingFiles: result.missingFiles,
    extraFiles: result.extraFiles,
    updateCommand: release?.tag ? updateCommand(release.tag) : null,
    checkedAt: new Date(now).toISOString(),
  };
  // Keep the release tree in the cache (the dashboard reads the summary fields only).
  writeCache(cacheFile, { ...status, release: release || cachedRelease || null });
  return status;
}

export function describe(status) {
  const lines = [];
  const where = status.skillDir;
  switch (status.verdict) {
    case 'current':
      lines.push(`sec-baseline is current: ${where} matches release ${status.latestTag}.`);
      break;
    case 'outdated': {
      const n = status.changed.length + status.missingFiles.length + status.extraFiles.length;
      lines.push(`sec-baseline is OUTDATED: ${n} file(s) in ${where} differ from release ${status.latestTag}.`);
      lines.push('The VERSION file is not trusted here: different releases can carry the same version string.');
      break;
    }
    case 'missing':
      lines.push(`sec-baseline is MISSING: no SKILL.md in ${where}.`);
      break;
    default:
      lines.push(`sec-baseline freshness is UNKNOWN: the latest release could not be read (${status.releaseError}).`);
      lines.push('Unknown is not current. Check `gh auth status` and network access, then re-run with --refresh.');
  }
  if (status.verdict !== 'current' && status.updateCommand) {
    lines.push('Update it yourself in a terminal (this runs code fetched from GitHub, pinned to the release tag):');
    lines.push(`  ${status.updateCommand}`);
    lines.push('Then re-run: node scripts/sec-baseline.mjs status --refresh');
  }
  return lines.join('\n');
}

export function exitCodeFor(verdict) {
  if (verdict === 'current') return 0;
  if (verdict === 'unknown') return 2;
  return 1;
}

async function main(argv) {
  const [command = 'status', ...rest] = argv;
  const json = rest.includes('--json');
  const refresh = rest.includes('--refresh') || command === 'update';
  if (!['status', 'update'].includes(command)) {
    console.error('Usage: node scripts/sec-baseline.mjs status [--json] [--refresh] | update');
    return 64;
  }
  const status = await getStatus({ refresh });
  if (json) console.log(JSON.stringify(status, null, 2));
  else if (command === 'update' && status.verdict === 'current') console.log(describe(status) + '\nNothing to update.');
  else console.log(describe(status));
  return exitCodeFor(status.verdict);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).then(
    (code) => process.exit(code),
    (err) => {
      console.error(`[sec-baseline] ${err.message || err}`);
      process.exit(2);
    }
  );
}
