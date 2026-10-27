#!/usr/bin/env node

// Removes the legacy markdown blueprint only after a valid version 2 plan exists.
// Adaptive graph content is authored by /technical-analysis, never synthesized here.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WORK_DIR = path.join(ROOT, '.scratch', 'work');

export function migrateTicket(dir, ticketId = path.basename(dir)) {
  const changes = [];
  const planPath = path.join(dir, 'implementation-plan.json');
  if (!fs.existsSync(planPath)) return [`${ticketId}: skipped because implementation-plan.json is missing`];
  let plan;
  try {
    plan = JSON.parse(fs.readFileSync(planPath, 'utf8'));
  } catch {
    return [`${ticketId}: skipped because implementation-plan.json is invalid JSON`];
  }
  if (plan.version !== 2) return [`${ticketId}: skipped until the adaptive version 2 plan is authored`];

  const manifestPath = path.join(dir, 'manifest.json');
  if (fs.existsSync(manifestPath)) {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    manifest.artifacts ||= {};
    if ('implementationBlueprint' in manifest.artifacts) {
      delete manifest.artifacts.implementationBlueprint;
      fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
      changes.push(`${ticketId}: removed the legacy manifest artifact`);
    }
  }

  const markdownPath = path.join(dir, 'implementation-blueprint.md');
  if (fs.existsSync(markdownPath)) {
    fs.unlinkSync(markdownPath);
    changes.push(`${ticketId}: removed implementation-blueprint.md`);
  }
  return changes;
}

function ticketDirs() {
  if (!fs.existsSync(WORK_DIR)) return [];
  return fs
    .readdirSync(WORK_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && /^[A-Z]+-\d+$/.test(entry.name))
    .map((entry) => path.join(WORK_DIR, entry.name));
}

const isCli = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCli) {
  const requested = process.argv.slice(2);
  const dirs = requested.length
    ? requested.map((ticketId) => path.join(WORK_DIR, ticketId))
    : ticketDirs();
  for (const dir of dirs) {
    for (const message of migrateTicket(dir)) console.log(message);
  }
}
