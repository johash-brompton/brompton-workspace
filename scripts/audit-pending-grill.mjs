#!/usr/bin/env node
// Pending-grill stage gate: a headless run cannot grill, so it writes each open decision under the
// "Pending (no developer present)" heading of grill-log.md and settles none of them. A ticket with a
// pending item cannot sit at a stage past BLOCKED_ON_PO until the developer answers it.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { STAGES } from "./audit-ac-deviations.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const WORK_DIR = path.join(ROOT, ".scratch", "work");

// REFINING and BLOCKED_ON_PO may carry pending items. CLOSED means Jira closed the ticket, so nothing is left to grill.
export const GATED_STAGES = STAGES.slice(STAGES.indexOf("BLOCKED_ON_PO") + 1).filter((stage) => stage !== "CLOSED");

// The whole line is "None." or "N/A", or it opens with "Nothing is pending" / "No pending items" (an explanation may follow).
const NO_ITEMS = /^[\s>*_-]*(?:(?:none|n\/a)[.\s*_]*$|nothing (?:is )?pending\b|no pending items?\b)/i;
// "## Pending" or "## Pending (no developer present)", never "## Pending decisions resolved".
const PENDING_HEADING = /^#{1,6}\s+pending\s*(?:\(.*)?$/i;

function shorten(text) {
  const clean = text.replace(/\*\*|`/g, "").trim();
  return clean.length > 110 ? `${clean.slice(0, 107)}...` : clean;
}

// Reads the section the grill-ticket skill defines (section 3b): a heading that starts with "Pending",
// closed by the next heading of the same or a higher level. "None.", "N/A", "Nothing is pending" or "No pending items" means empty.
// Items are its sub-headings (### P1 ...), else its top-level bullets, else the text as one item.
export function parsePendingItems(grillText) {
  const lines = grillText.replace(/^﻿/, "").replace(/\r\n?/g, "\n").split("\n");
  // A later headless run may append a second Pending section, so every one is read.
  const items = [];
  lines.forEach((line, heading) => {
    if (PENDING_HEADING.test(line)) items.push(...sectionItems(lines, heading));
  });
  return items;
}

function sectionItems(lines, heading) {
  const level = lines[heading].match(/^#+/)[0].length;
  const body = [];
  for (const line of lines.slice(heading + 1)) {
    const next = line.match(/^(#{1,6})\s/);
    if (next && next[1].length <= level) break;
    body.push(line);
  }
  const text = body.filter((line) => line.trim());
  if (!text.length || NO_ITEMS.test(text[0])) return [];
  const subHeadings = text.filter((line) => /^#{2,6}\s/.test(line)).map((line) => line.replace(/^#+\s+/, ""));
  if (subHeadings.length) return subHeadings.map(shorten);
  const bullets = text.filter((line) => /^[-*]\s/.test(line)).map((line) => line.replace(/^[-*]\s+/, ""));
  if (bullets.length) return bullets.map(shorten);
  return [shorten(text[0])];
}

export function analyzePendingGrill({ manifest, grillText = null, stage, file = "manifest.json", grillFile = "grill-log.md" }) {
  const errors = [];
  const warnings = [];
  const effectiveStage = stage ?? manifest?.workflowStage;
  if (effectiveStage === undefined) {
    warnings.push({ code: "NO_STAGE", file, message: "manifest.json has no workflowStage and no --stage was given, so nothing was checked." });
    return { errors, warnings, pending: [] };
  }
  const pending = grillText === null ? [] : parsePendingItems(grillText);
  if (pending.length && GATED_STAGES.includes(effectiveStage)) {
    errors.push({
      code: "PENDING_GRILL",
      file: grillFile,
      message:
        `${grillFile} has ${pending.length} pending grill item(s), so the ticket cannot be ${effectiveStage}. ` +
        `Keep it at BLOCKED_ON_PO until the developer answers them with /grill-ticket. Pending: ${pending.map((item) => `"${item}"`).join("; ")}`,
    });
  }
  return { errors, warnings, pending };
}

function ticketIds(workDir) {
  return fs
    .readdirSync(workDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && /^BS-\d+$/.test(entry.name))
    .map((entry) => entry.name)
    .sort();
}

export function auditTicket(ticketId, workDir = WORK_DIR, options = {}) {
  const relative = (name) => `.scratch/work/${ticketId}/${name}`;
  const manifestFile = path.join(workDir, ticketId, "manifest.json");
  if (!fs.existsSync(manifestFile)) {
    return { ticketId, errors: [{ code: "MISSING_FILE", file: relative("manifest.json"), message: "manifest.json is required." }], warnings: [], pending: [] };
  }
  let manifest;
  try {
    manifest = JSON.parse(fs.readFileSync(manifestFile, "utf8").replace(/^﻿/, ""));
  } catch (error) {
    return { ticketId, errors: [{ code: "MANIFEST_INVALID", file: relative("manifest.json"), message: `manifest.json is not valid JSON: ${error.message}` }], warnings: [], pending: [] };
  }
  const grillFile = path.join(workDir, ticketId, "grill-log.md");
  return {
    ticketId,
    ...analyzePendingGrill({
      manifest,
      grillText: fs.existsSync(grillFile) ? fs.readFileSync(grillFile, "utf8") : null,
      stage: options.stage,
      file: relative("manifest.json"),
      grillFile: relative("grill-log.md"),
    }),
  };
}

export function auditTickets(ids, workDir = WORK_DIR, options = {}) {
  if (options.stage !== undefined && !STAGES.includes(options.stage)) {
    throw new Error(`Unknown --stage ${JSON.stringify(options.stage)}. Use one of: ${STAGES.join(", ")}.`);
  }
  const selected = ids.includes("--all") ? ticketIds(workDir) : ids;
  return selected.map((ticketId) => auditTicket(ticketId, workDir, options));
}

// With warnOnly, a gate error prints as WARN and does not fail the run (npm test uses it on real tickets).
function printResults(results, warnOnly) {
  let errorCount = 0;
  let warningCount = 0;
  for (const result of results) {
    if (!result.errors.length && !result.warnings.length) continue;
    console.log(`\n${result.ticketId}`);
    for (const error of result.errors) {
      if (warnOnly) {
        warningCount += 1;
        console.log(`  WARN ${error.code}: ${error.message}`);
      } else {
        errorCount += 1;
        console.log(`  ERROR ${error.code}: ${error.message}`);
      }
    }
    for (const warning of result.warnings) {
      warningCount += 1;
      console.log(`  WARN ${warning.code}: ${warning.message}`);
    }
  }
  console.log(`\nPending grill audit: ${results.length} ticket(s), ${errorCount} error(s), ${warningCount} warning(s).`);
  return errorCount;
}

const isCli = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCli) {
  const args = process.argv.slice(2);
  const isStageArg = (arg) => arg === "--stage" || arg.startsWith("--stage=");
  const stageArg = args.find(isStageArg);
  const warnOnly = args.includes("--warn-only");
  const workDirArg = args.find((arg) => arg.startsWith("--work-dir="));
  const ids = args.filter((arg) => !isStageArg(arg) && arg !== "--warn-only" && !arg.startsWith("--work-dir="));
  const stage = stageArg ? stageArg.slice("--stage=".length) : undefined;
  if (!ids.length) {
    console.error("Usage: node scripts/audit-pending-grill.mjs <BS-XXXX> [BS-YYYY] | --all [--stage=<workflowStage>] [--warn-only] [--work-dir=<dir>]");
    process.exitCode = 2;
  } else {
    try {
      process.exitCode = printResults(auditTickets(ids, workDirArg ? path.resolve(workDirArg.slice("--work-dir=".length)) : WORK_DIR, { stage }), warnOnly) ? 1 : 0;
    } catch (error) {
      console.error(error.message);
      process.exitCode = 2;
    }
  }
}
