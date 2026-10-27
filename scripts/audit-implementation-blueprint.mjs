#!/usr/bin/env node

// Read-only audit for the adaptive Implementation Blueprint plan.
// agent-tech-spec.md remains the implementation source of truth.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { agentSpecFiles, validateImplementationPlan } from './spec-projection.mjs';

export { agentSpecFiles };

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WORK_DIR = path.join(ROOT, '.scratch', 'work');
export const PLAN_FILE = 'implementation-plan.json';

function readText(file) {
  return fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
}

export function analyzePlan({ plan, agentSpec = '', manifest = {} }) {
  return validateImplementationPlan(plan, { agentSpec, manifest });
}

export function auditTicket(ticketId, workDir = WORK_DIR) {
  const dir = path.join(workDir, ticketId);
  const planPath = path.join(dir, PLAN_FILE);
  const agentPath = path.join(dir, 'agent-tech-spec.md');
  const manifestPath = path.join(dir, 'manifest.json');
  const errors = [];
  const warnings = [];

  if (!fs.existsSync(planPath)) {
    errors.push({
      code: 'MISSING_PLAN',
      file: PLAN_FILE,
      message: 'implementation-plan.json is missing, so the interactive blueprint has no source.',
    });
  }
  if (!fs.existsSync(agentPath)) {
    errors.push({
      code: 'MISSING_AGENT_SPEC',
      file: PLAN_FILE,
      message: 'agent-tech-spec.md is missing, so the blueprint has no canonical source.',
    });
  }
  if (!fs.existsSync(manifestPath)) {
    errors.push({
      code: 'MISSING_MANIFEST',
      file: PLAN_FILE,
      message: 'manifest.json is missing, so blueprint metadata cannot be verified.',
    });
  }
  if (errors.length) return { ticketId, errors, warnings };

  const agentSpec = readText(agentPath);
  const manifest = JSON.parse(readText(manifestPath));
  try {
    const plan = JSON.parse(readText(planPath));
    const result = analyzePlan({ plan, agentSpec, manifest });
    errors.push(...result.errors);
    warnings.push(...result.warnings);
  } catch {
    errors.push({
      code: 'PLAN_JSON',
      file: PLAN_FILE,
      message: 'implementation-plan.json is not valid JSON.',
    });
  }

  if (fs.statSync(agentPath).mtimeMs > fs.statSync(planPath).mtimeMs + 1000) {
    warnings.push({
      code: 'PLAN_OLDER_THAN_SPEC',
      file: PLAN_FILE,
      message: 'agent-tech-spec.md changed after the implementation plan. Regenerate the plan if the spec content changed.',
    });
  }
  return { ticketId, errors, warnings };
}

export function planTicketIds(workDir = WORK_DIR) {
  if (!fs.existsSync(workDir)) return [];
  return fs
    .readdirSync(workDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && /^[A-Z]+-\d+$/.test(entry.name))
    .filter((entry) => fs.existsSync(path.join(workDir, entry.name, PLAN_FILE)))
    .map((entry) => entry.name)
    .sort();
}

export const briefTicketIds = planTicketIds;

function printResults(results) {
  let errorCount = 0;
  let warningCount = 0;
  for (const result of results) {
    console.log(`\n${result.ticketId}`);
    for (const error of result.errors) {
      errorCount += 1;
      console.log(`  ERROR ${error.code}: ${error.message}`);
    }
    for (const warning of result.warnings) {
      warningCount += 1;
      console.log(`  WARN  ${warning.code}: ${warning.message}`);
    }
    if (!result.errors.length && !result.warnings.length) console.log('  PASS');
  }
  console.log(`\nImplementation Blueprint audit: ${errorCount} error(s), ${warningCount} warning(s).`);
  return errorCount;
}

const isCli = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCli) {
  const args = process.argv.slice(2);
  if (!args.length) {
    console.error('Usage: node scripts/audit-implementation-blueprint.mjs <BS-XXXX> [BS-YYYY] | --all');
    process.exitCode = 2;
  } else {
    try {
      const ids = args.includes('--all') ? planTicketIds() : args;
      process.exitCode = printResults(ids.map((id) => auditTicket(id))) ? 1 : 0;
    } catch (error) {
      console.error(error.message);
      process.exitCode = 2;
    }
  }
}
