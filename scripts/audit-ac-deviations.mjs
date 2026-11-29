#!/usr/bin/env node
// Silent-decision gate: where the build differs from a ticket's literal acceptance criteria (AC),
// manifest.json `acDeviations` records it, the QA handover shows it, and Product confirms it on Jira
// (or the developer risk-accepts it). Asking Product is optional; telling is not.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const WORK_DIR = path.join(ROOT, ".scratch", "work");

export const HANDOVER_HEADING = "Where this build differs from the acceptance criteria";
const ID_PATTERN = /^V[1-9]\d*$/;
const DIRECTIONS = ["narrower", "broader", "different"];
const BLOCKING_STAGES = ["IN_REVIEW", "DONE"];
// Same list as workflowStage in .scratch/work/_templates/manifest.schema.json.
export const STAGES = ["REFINING", "BLOCKED_ON_PO", "READY_FOR_TECH_SPEC", "READY_TO_IMPLEMENT", "IN_REVIEW", "DONE", "CLOSED"];
const REQUIRED_FIELDS = ["id", "ac", "built", "direction", "decidedBy", "decidedOn", "productConfirmation", "riskAcceptedBy"];

function isText(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function isDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function isConfirmed(item) {
  return isText(item?.productConfirmation?.ref) || (item?.riskAcceptedBy && typeof item.riskAcceptedBy === "object");
}

function checkShape(items, add) {
  const seen = new Set();
  items.forEach((item, index) => {
    const where = `acDeviations[${index}]`;
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      add("MISSING_FIELD", `${where} must be an object.`);
      return;
    }
    const label = isText(item.id) ? `${where} (${item.id})` : where;

    for (const field of REQUIRED_FIELDS) {
      if (!(field in item)) add("MISSING_FIELD", `${label} is missing "${field}".`);
    }

    if ("id" in item) {
      if (typeof item.id !== "string" || !ID_PATTERN.test(item.id)) {
        add("ID_FORMAT", `${where} id ${JSON.stringify(item.id)} must look like V1, V2, V3.`);
      } else if (seen.has(item.id)) {
        add("ID_DUPLICATE", `${where} repeats id ${item.id}.`);
      } else {
        seen.add(item.id);
      }
    }
    for (const field of ["ac", "built", "decidedBy"]) {
      if (field in item && !isText(item[field])) add("MISSING_FIELD", `${label} "${field}" must be a non-empty string.`);
    }
    if ("direction" in item && !DIRECTIONS.includes(item.direction)) {
      add("BAD_DIRECTION", `${label} direction ${JSON.stringify(item.direction)} must be one of ${DIRECTIONS.join(", ")}.`);
    }
    if ("decidedOn" in item && !isDate(item.decidedOn)) {
      add("BAD_DATE", `${label} decidedOn ${JSON.stringify(item.decidedOn)} must be a real YYYY-MM-DD date.`);
    }

    if ("productConfirmation" in item) {
      const confirmation = item.productConfirmation;
      if (!confirmation || typeof confirmation !== "object" || Array.isArray(confirmation)) {
        add("BAD_CONFIRMATION", `${label} productConfirmation must be { ref, by, on }.`);
      } else {
        for (const field of ["ref", "by", "on"]) {
          if (!(field in confirmation)) add("BAD_CONFIRMATION", `${label} productConfirmation is missing "${field}".`);
        }
        if ("ref" in confirmation && confirmation.ref !== null && !isText(confirmation.ref)) {
          add("BAD_CONFIRMATION", `${label} productConfirmation.ref must be a Jira comment id or link, or null.`);
        }
        if ("on" in confirmation && confirmation.on !== null && !isDate(confirmation.on)) {
          add("BAD_DATE", `${label} productConfirmation.on ${JSON.stringify(confirmation.on)} must be a real YYYY-MM-DD date or null.`);
        }
        if (isText(confirmation.ref) && (!isText(confirmation.by) || !isDate(confirmation.on))) {
          add("BAD_CONFIRMATION", `${label} productConfirmation names a Jira reference, so "by" and "on" must be filled.`);
        }
      }
    }

    if ("riskAcceptedBy" in item && item.riskAcceptedBy !== null) {
      const risk = item.riskAcceptedBy;
      if (!risk || typeof risk !== "object" || Array.isArray(risk) || !isText(risk.by) || !isDate(risk.on) || !isText(risk.reason)) {
        add("BAD_RISK_ACCEPTANCE", `${label} riskAcceptedBy must be null or { by, on, reason } with a real date.`);
      }
    }
  });
}

// The deviation block runs from the heading line to the next heading or bold section label
// (for example "**What was built:**"), so an id mentioned elsewhere does not satisfy the check.
function deviationBlock(text) {
  const at = text.lastIndexOf(HANDOVER_HEADING);
  if (at === -1) return null;
  const rest = text.slice(at).split("\n").slice(1);
  const stop = rest.findIndex((line) => /^\s*(?:#{1,6}\s|\*\*)/.test(line));
  return (stop === -1 ? rest : rest.slice(0, stop)).join("\n");
}

function checkHandover(items, rawText, file, add, warn) {
  const block = deviationBlock(rawText.replace(/\r\n?/g, "\n"));
  if (items.length === 0) {
    if (block === null || !/^[\s>*_-]*None\b/m.test(block)) {
      warn(
        "HANDOVER_NONE_MISSING",
        `acDeviations is empty, so ${file} should carry "${HANDOVER_HEADING}" followed by a "None" line.`,
        file
      );
    }
    return;
  }
  if (block === null) {
    add("HANDOVER_BLOCK_MISSING", `${file} has deviations but no "${HANDOVER_HEADING}" block for QA.`, file);
    return;
  }
  for (const item of items) {
    if (!isText(item?.id)) continue;
    if (!new RegExp(`\\b${item.id}\\b`).test(block)) {
      add("HANDOVER_ID_MISSING", `${file} does not mention ${item.id} inside the "${HANDOVER_HEADING}" block.`, file);
    }
  }
}

export function analyzeAcDeviations({
  manifest,
  handoverText = null,
  hasDecisionsFyi = false,
  stage,
  file = "manifest.json",
  handoverFile = "pr-and-qa-handover.md",
}) {
  const errors = [];
  const warnings = [];
  const add = (code, message, at = file) => errors.push({ code, file: at, message });
  const warn = (code, message, at = file) => warnings.push({ code, file: at, message });

  if (!manifest || !Object.prototype.hasOwnProperty.call(manifest, "acDeviations")) {
    // An explicit stage means a gate (implement-ticket or senior-review), where a legacy manifest is not allowed through.
    if (stage !== undefined) add("MISSING_KEY", "manifest.json has no acDeviations key. Add acDeviations; an empty array is fine.");
    else warn("LEGACY_MANIFEST", "No acDeviations key. Legacy manifest, so nothing was checked. Add acDeviations (an empty array is fine) when this ticket is next refined.");
    return { errors, warnings };
  }
  if (!Array.isArray(manifest.acDeviations)) {
    add("BAD_TYPE", "acDeviations must be an array.");
    return { errors, warnings };
  }

  const items = manifest.acDeviations;
  checkShape(items, add);
  const effectiveStage = stage ?? manifest.workflowStage;
  const blocking = BLOCKING_STAGES.includes(effectiveStage);
  if (handoverText !== null) checkHandover(items, handoverText, handoverFile, add, warn);
  else if (blocking) {
    add("HANDOVER_MISSING", `${handoverFile} is missing. QA must see the AC deviations (or "None") before the ticket can be ${effectiveStage}.`, handoverFile);
  }
  const unconfirmed = items.filter((item) => item && typeof item === "object" && !isConfirmed(item));
  for (const item of unconfirmed) {
    const label = isText(item.id) ? item.id : "A deviation";
    const message = `${label} has no Product confirmation reference and no developer risk acceptance. Post decisions-fyi.md on Jira and record the reply, or the developer sets riskAcceptedBy.`;
    if (blocking) add("UNCONFIRMED_DEVIATION", `${message} The ticket cannot be ${effectiveStage} like this.`);
    else warn("UNCONFIRMED_DEVIATION", message);
  }
  if (unconfirmed.length && !hasDecisionsFyi) {
    warn("DECISIONS_FYI_MISSING", "Unconfirmed deviations exist but decisions-fyi.md is missing. Write it from _templates/decisions-fyi.template.md.", "decisions-fyi.md");
  }

  return { errors, warnings };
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
    return {
      ticketId,
      errors: [{ code: "MISSING_FILE", file: relative("manifest.json"), message: "manifest.json is required." }],
      warnings: [],
    };
  }

  const raw = fs.readFileSync(manifestFile, "utf8");
  let manifest;
  if (raw.charCodeAt(0) === 0xfeff) {
    return {
      ticketId,
      errors: [{ code: "MANIFEST_INVALID", file: relative("manifest.json"), message: "manifest.json starts with a UTF-8 BOM. Re-save it with the Edit tool or Node, not PowerShell." }],
      warnings: [],
    };
  }
  try {
    manifest = JSON.parse(raw);
  } catch (error) {
    return {
      ticketId,
      errors: [{ code: "MANIFEST_INVALID", file: relative("manifest.json"), message: `manifest.json is not valid JSON: ${error.message}` }],
      warnings: [],
    };
  }
  const handoverFile = path.join(workDir, ticketId, "pr-and-qa-handover.md");
  return {
    ticketId,
    ...analyzeAcDeviations({
      manifest,
      handoverText: fs.existsSync(handoverFile) ? fs.readFileSync(handoverFile, "utf8") : null,
      hasDecisionsFyi: fs.existsSync(path.join(workDir, ticketId, "decisions-fyi.md")),
      stage: options.stage,
      file: relative("manifest.json"),
      handoverFile: relative("pr-and-qa-handover.md"),
    }),
  };
}

export function auditTickets(ids, workDir = WORK_DIR, options = {}) {
  if (options.stage !== undefined && !STAGES.includes(options.stage)) {
    throw new Error(`Unknown --stage ${JSON.stringify(options.stage)}. Use one of: ${STAGES.join(", ")}.`);
  }
  const available = ticketIds(workDir);
  const selected = ids.includes("--all") ? available : ids;
  return selected.map((ticketId) => auditTicket(ticketId, workDir, options));
}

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
      console.log(`  WARN ${warning.code}: ${warning.message}`);
    }
    if (!result.errors.length) console.log("  PASS");
  }
  console.log(`\nAC deviation audit: ${errorCount} error(s), ${warningCount} warning(s).`);
  return errorCount;
}

const isCli = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCli) {
  const args = process.argv.slice(2);
  const isStageArg = (arg) => arg === "--stage" || arg.startsWith("--stage=");
  const stageArg = args.find(isStageArg);
  const ids = args.filter((arg) => !isStageArg(arg));
  const stage = stageArg ? stageArg.slice("--stage=".length) : undefined;
  if (!ids.length) {
    console.error("Usage: node scripts/audit-ac-deviations.mjs <BS-XXXX> [BS-YYYY] | --all [--stage=IN_REVIEW|DONE]");
    process.exitCode = 2;
  } else {
    try {
      process.exitCode = printResults(auditTickets(ids, WORK_DIR, { stage })) ? 1 : 0;
    } catch (error) {
      console.error(error.message);
      process.exitCode = 2;
    }
  }
}
