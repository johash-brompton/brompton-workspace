#!/usr/bin/env node

// Read-only parity audit for .scratch/work/<TICKET-ID>/engineering-manager-brief.md.
// The brief is a projection of agent-tech-spec.md and manifest.json, so every check
// compares it with those two files instead of with the product code.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const WORK_DIR = path.join(ROOT, ".scratch", "work");

export const BRIEF_FILE = "engineering-manager-brief.md";

export const REQUIRED_SECTIONS = [
  "At a glance",
  "How we will build it",
  "Solution flow",
  "Files we will touch",
  "How we contain the change",
  "How we prove it is safe",
  "Likely manager questions",
];
export const RISK_SECTION = "Dependencies, risks, and open decisions";

const PATH_EXTENSIONS =
  "vue|ts|tsx|js|mjs|cjs|json|scss|css|html|hbs|tf|yaml|yml|md|py|sh|ps1";
const PATH_PATTERN = new RegExp(
  `^(?:[\\w@.~\\[\\]-]+\\/)+[\\w@.\\[\\]-]+$|^[\\w.-]+\\.(?:${PATH_EXTENSIONS})$`
);

export function extractFence(text = "") {
  const match = text.match(/````markdown\s*\r?\n([\s\S]*?)\r?\n````/);
  return match?.[1] ?? null;
}

function sections(markdown = "") {
  const map = new Map();
  const headings = [...markdown.matchAll(/^##\s+(.+?)\s*$/gm)];
  headings.forEach((heading, index) => {
    const start = heading.index + heading[0].length;
    const end = index + 1 < headings.length ? headings[index + 1].index : markdown.length;
    map.set(heading[1].trim(), markdown.slice(start, end).trim());
  });
  return map;
}

function findSection(map, pattern) {
  for (const [title, body] of map) {
    if (pattern.test(title)) return body;
  }
  return null;
}

function metadataValue(markdown, label) {
  const match = markdown.match(new RegExp(`\\*\\*${label}\\*\\*:\\s*(.+)`, "i"));
  return match ? match[1].trim() : null;
}

function stripTicks(value = "") {
  return value.replace(/`/g, "").trim();
}

export function normalizePath(token) {
  const cleaned = token.trim().replace(/^\.\//, "").replace(/:\d+(?:-\d+)?$/, "");
  return PATH_PATTERN.test(cleaned) && !/[<>]/.test(cleaned) ? cleaned : null;
}

function pathsIn(text = "") {
  const found = new Set();
  for (const match of text.matchAll(/`([^`\n]+)`/g)) {
    const normalized = normalizePath(match[1]);
    if (normalized) found.add(normalized);
  }
  return found;
}

function tablePaths(body = "") {
  const found = new Set();
  for (const line of body.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed.startsWith("|") || /^\|\s*:?-+/.test(trimmed)) continue;
    const cells = trimmed.slice(1, -1).split("|");
    for (const cell of cells.slice(0, 2)) {
      for (const p of pathsIn(cell)) found.add(p);
    }
  }
  return found;
}

/** File paths from agent-tech-spec.md section 4 (the Modify and Create tables). */
export function agentSpecFiles(agentSpec = "") {
  const match = agentSpec.match(/^##\s+4\.[^\n]*\n([\s\S]*?)(?=^##\s+5\.|(?![\s\S]))/m);
  if (!match) return new Set();
  const section = match[1].split(/^###\s+Key contracts/im)[0];
  const tables = section.split(/^###\s+/m).filter((part) => /^(Modify|Create)/i.test(part));
  const found = new Set();
  for (const table of tables) {
    for (const line of table.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed.startsWith("|") || /^\|\s*:?-+/.test(trimmed)) continue;
      const firstCell = trimmed.slice(1, -1).split("|")[0];
      for (const p of pathsIn(firstCell)) found.add(p);
    }
  }
  return found;
}

function specificationBasis(text = "") {
  const value = metadataValue(text, "Specification Basis");
  if (!value) return null;
  return /working fallback|pending/i.test(value) ? "FALLBACK" : "FINAL";
}

function shortShas(text = "") {
  return [...String(text).matchAll(/\b[0-9a-f]{7,40}\b/gi)].map((m) => m[0].toLowerCase());
}

function countMermaidNodes(code) {
  const ids = new Set();
  for (const match of code.matchAll(/(?:^|-->|-\.->|<-->|\s)([A-Za-z][A-Za-z0-9_]*)\s*[[({]/gm)) {
    ids.add(match[1]);
  }
  return ids.size;
}

export function analyzeBrief({ brief, agentSpec = "", manifest = {}, file = BRIEF_FILE }) {
  const errors = [];
  const warnings = [];
  const addError = (code, message) => errors.push({ code, file, message });
  const addWarning = (code, message) => warnings.push({ code, file, message });

  const fence = extractFence(brief);
  if (!fence) {
    addError("MISSING_FENCE", "No four-backtick markdown copy fence was found.");
    return { errors, warnings };
  }

  const map = sections(fence);
  const tier = manifest.devStoryPoints?.tier;
  const openQuestions = Number(manifest.openPoQuestionsCount || 0);
  const redRequirements = Number(manifest.requirementsSummary?.red || 0);
  const hasOpenDecision = openQuestions > 0 || redRequirements > 0;

  const missingSections = REQUIRED_SECTIONS.filter((title) => !map.has(title));
  const riskRequired = tier !== "S" || hasOpenDecision;
  if (riskRequired && !map.has(RISK_SECTION)) missingSections.push(RISK_SECTION);
  if (missingSections.length) {
    addError("MISSING_SECTION", `The brief is missing: ${missingSections.join(", ")}.`);
  }

  const ticket = stripTicks(metadataValue(fence, "Ticket") || "");
  if (manifest.ticketId && ticket !== manifest.ticketId) {
    addError("TICKET_MISMATCH", `Ticket is "${ticket}" but manifest.json says ${manifest.ticketId}.`);
  }

  const repoValue = metadataValue(fence, "Target Repositories") || "";
  const briefRepos = new Set(
    stripTicks(repoValue)
      .split(/[,+|]|\band\b/)
      .map((repo) => repo.trim())
      .filter(Boolean)
  );
  const manifestRepos = new Set(manifest.targetRepositories || []);
  const reposMatch =
    briefRepos.size === manifestRepos.size && [...manifestRepos].every((repo) => briefRepos.has(repo));
  if (manifestRepos.size && !reposMatch) {
    addError(
      "REPOSITORY_MISMATCH",
      `Target Repositories (${[...briefRepos].join(", ")}) do not match manifest.json (${[...manifestRepos].join(", ")}).`
    );
  }

  const dsp = manifest.devStoryPoints;
  if (dsp && typeof dsp.total === "number") {
    const spValue = stripTicks(metadataValue(fence, "Dev Total SPs") || "");
    const spNumber = Number.parseFloat(spValue);
    if (!Number.isFinite(spNumber) || spNumber !== dsp.total) {
      addError("ESTIMATE_MISMATCH", `Dev Total SPs is "${spValue}" but manifest.json says ${dsp.total} SP.`);
    }
    const tierValue = stripTicks(metadataValue(fence, "Complexity Tier") || "");
    if (dsp.tier && !new RegExp(`^${dsp.tier}\\b`, "i").test(tierValue)) {
      addError("TIER_MISMATCH", `Complexity Tier is "${tierValue}" but manifest.json says ${dsp.tier}.`);
    }
  }

  const manifestShas = shortShas(manifest.verifiedCommit);
  if (manifestShas.length) {
    const briefShas = shortShas(metadataValue(fence, "Verified Against") || "");
    const matches = briefShas.some((sha) =>
      manifestShas.some((expected) => sha.startsWith(expected) || expected.startsWith(sha))
    );
    if (!matches) {
      addError(
        "COMMIT_MISMATCH",
        `Verified Against does not name the manifest commit (${manifestShas.join(", ")}).`
      );
    }
  }

  const briefBasis = specificationBasis(fence);
  const agentBasis = specificationBasis(agentSpec);
  if (!briefBasis) {
    addError("MISSING_BASIS", "The Specification Basis line is missing.");
  } else if (agentBasis && briefBasis !== agentBasis) {
    addError(
      "BASIS_MISMATCH",
      `The brief reads as ${briefBasis} but agent-tech-spec.md reads as ${agentBasis}.`
    );
  }

  const fileSection = map.get("Files we will touch") || "";
  const briefFiles = tablePaths(fileSection);
  const specFiles = agentSpecFiles(agentSpec);
  if (agentSpec && !specFiles.size) {
    addWarning("NO_SPEC_FILES", "agent-tech-spec.md section 4 lists no file paths to compare.");
  }
  const missingFiles = [...specFiles].filter((p) => !briefFiles.has(p));
  const inventedFiles = [...briefFiles].filter((p) => specFiles.size && !specFiles.has(p));
  if (missingFiles.length) {
    addError("MISSING_FILE", `Files from agent-tech-spec.md section 4 are not listed: ${missingFiles.join(", ")}.`);
  }
  if (inventedFiles.length) {
    addError("INVENTED_FILE", `Files are not in agent-tech-spec.md section 4: ${inventedFiles.join(", ")}.`);
  }

  const flow = map.get("Solution flow") || "";
  const mermaid = flow.match(/```mermaid\s*\r?\n([\s\S]*?)```/);
  if (!mermaid) {
    addError("MISSING_DIAGRAM", "Solution flow has no mermaid block.");
  } else {
    const nodes = countMermaidNodes(mermaid[1]);
    if (nodes < 3 || nodes > 6) {
      addWarning("DIAGRAM_SIZE", `The solution flow has ${nodes} labelled nodes. Aim for three to six.`);
    }
    if (/\b(?:style|classDef|click)\b|:::/.test(mermaid[1])) {
      addError("DIAGRAM_STYLING", "The diagram uses styling or click syntax. The dashboard theme applies colours.");
    }
  }

  const risk = map.get(RISK_SECTION) || "";
  const claimsNothingOpen =
    /\bno (?:open |product )*(?:decisions?|questions?)\b|\bnothing (?:is )?open\b|\bno decision is open\b/i.test(risk);
  if (hasOpenDecision && (!risk || claimsNothingOpen || !/decision|question|fallback/i.test(risk))) {
    addError(
      "OPEN_DECISION_HIDDEN",
      `manifest.json has ${openQuestions} open PO question(s) and ${redRequirements} RED requirement(s), but the brief does not show them as open.`
    );
  }

  if (/<[A-Za-z][^<>\n]{0,80}>/.test(fence)) {
    addError("PLACEHOLDER", "The fence still contains a template placeholder in angle brackets.");
  }

  const lineCitations = [
    ...fence.matchAll(/`[^`\n]*\.(?:\w+):\d+(?:-\d+)?`|`:\d+(?:-\d+)?`|\blines?\s+\d+\s*[-–]\s*\d+/gi),
  ];
  if (lineCitations.length) {
    addError(
      "LINE_NUMBERS",
      `The fence cites line numbers (${lineCitations.length}). Keep them in agent-tech-spec.md.`
    );
  }

  const sensitive = [
    [/[\w.+-]+@[\w-]+\.[\w.-]+/, "an email address"],
    [/\+\d[\d\s-]{8,}\d/, "a phone number"],
    [/\b[a-f0-9]{64}\b/i, "a 64-character hash"],
    [/\b(?:bearer\s+[\w.-]{10,}|api[_-]?key\s*[:=]|secret\s*[:=]|password\s*[:=])/i, "a credential"],
  ];
  for (const [pattern, label] of sensitive) {
    if (pattern.test(fence)) addError("SENSITIVE_DATA", `The fence contains ${label}.`);
  }

  if (manifest.ticketType === "BUG") {
    const approach = `${map.get("How we will build it") || ""}\n${map.get("At a glance") || ""}`;
    if (!/probable|confirmed/i.test(approach) || !/confidence/i.test(approach)) {
      addWarning(
        "BUG_RCA_LABEL",
        "A bug brief should state the Probable (or confirmed) cause and its Confidence in the approach."
      );
    }
  }

  return { errors, warnings };
}

function readText(file) {
  return fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
}

export function auditTicket(ticketId, workDir = WORK_DIR) {
  const dir = path.join(workDir, ticketId);
  const briefPath = path.join(dir, BRIEF_FILE);
  if (!fs.existsSync(briefPath)) {
    throw new Error(`No Engineering Manager Brief found for ${ticketId}: ${briefPath}`);
  }
  const manifestText = readText(path.join(dir, "manifest.json"));
  const agentPath = path.join(dir, "agent-tech-spec.md");
  const result = analyzeBrief({
    brief: readText(briefPath),
    agentSpec: readText(agentPath),
    manifest: manifestText ? JSON.parse(manifestText) : {},
    file: path.relative(ROOT, briefPath).replaceAll("\\", "/"),
  });
  if (!fs.existsSync(agentPath)) {
    result.errors.push({
      code: "MISSING_AGENT_SPEC",
      file: BRIEF_FILE,
      message: "agent-tech-spec.md is missing, so the brief has no source of truth.",
    });
  } else if (fs.statSync(agentPath).mtimeMs > fs.statSync(briefPath).mtimeMs + 1000) {
    result.warnings.push({
      code: "OLDER_THAN_SPEC",
      file: BRIEF_FILE,
      message: "agent-tech-spec.md changed after the brief. Regenerate the brief if the spec content changed.",
    });
  }
  return { ticketId, ...result };
}

export function briefTicketIds(workDir = WORK_DIR) {
  if (!fs.existsSync(workDir)) return [];
  return fs
    .readdirSync(workDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && /^[A-Z]+-\d+$/.test(entry.name))
    .filter((entry) => fs.existsSync(path.join(workDir, entry.name, BRIEF_FILE)))
    .map((entry) => entry.name)
    .sort();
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
      console.log(`  WARN  ${warning.code}: ${warning.message}`);
    }
    if (!result.errors.length && !result.warnings.length) console.log("  PASS");
  }
  console.log(`\nManager brief audit: ${errorCount} error(s), ${warningCount} warning(s).`);
  return errorCount;
}

const isCli = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCli) {
  const args = process.argv.slice(2);
  if (!args.length) {
    console.error("Usage: node scripts/audit-manager-brief.mjs <BS-XXXX> [BS-YYYY] | --all");
    process.exitCode = 2;
  } else {
    try {
      const ids = args.includes("--all") ? briefTicketIds() : args;
      process.exitCode = printResults(ids.map((id) => auditTicket(id))) ? 1 : 0;
    } catch (error) {
      console.error(error.message);
      process.exitCode = 2;
    }
  }
}
