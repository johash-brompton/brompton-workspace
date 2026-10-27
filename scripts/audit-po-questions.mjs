#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const WORK_DIR = path.join(ROOT, ".scratch", "work");

const CLOSED_SENTENCE =
  /^no\s+(?:product(?:\s+or\s+qa)?|qa(?:\s+or\s+product)?)\s+decision is open\b/i;

// A second sentence may name work that is not a Product decision.
// The names are the dependency kinds already used in closed ticket fences.
const DEPENDENCY =
  /\b(?:Legal|Engage|Google Tag Manager|GTM|BigCommerce|Bloomreach|Engineering|designs|parked|translation sheet|outside)\b|\bBS-\d{3,5}\b/i;

const CONFIRMATION =
  /\b(?:thanks\b|noted for the team|we will implement|confirmation note|optional confirmation)\b|\(confirmed\)/i;

function extractFence(text) {
  const match = text.match(/````markdown\s*\r?\n([\s\S]*?)\r?\n````/);
  return match?.[1] ?? null;
}

function plain(value) {
  return value.replace(/[*_`]/g, "").replace(/\s+/g, " ").trim();
}

function proseSentences(fence) {
  const prose = fence
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !/^#{1,6}\s/.test(line) && line !== "---")
    .map((line) => plain(line.replace(/^\s*(?:[-*]|\d+[.)])\s+/, "")))
    .filter(Boolean)
    .join(" ");

  return prose
    .split(/(?<=[.!?])\s+(?=[A-Z0-9])/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);
}

export function analyzePoQuestions({
  text,
  openPoQuestionsCount,
  file = "po-questions.md",
}) {
  const errors = [];
  const add = (code, message) => errors.push({ code, file, message });
  const fence = extractFence(text);

  if (!fence) {
    add("MISSING_FENCE", "No four-backtick Product Owner copy fence was found.");
    return { errors, warnings: [] };
  }

  if (!Number.isInteger(openPoQuestionsCount) || openPoQuestionsCount < 0) {
    add(
      "MANIFEST_COUNT",
      "manifest.json openPoQuestionsCount must be a whole number before this fence can be checked."
    );
    return { errors, warnings: [] };
  }

  if (openPoQuestionsCount > 0) return { errors, warnings: [] };

  if (/^\s*#{1,6}\s/m.test(fence)) {
    add(
      "ZERO_QUESTION_HEADING",
      "A closed Product Owner fence is plain prose. Remove the heading."
    );
  }
  if (/^\s*(?:[-*]|\d+[.)])\s+/m.test(fence)) {
    add(
      "ZERO_QUESTION_LIST",
      "A closed Product Owner fence cannot contain a list or a repeated decision."
    );
  }
  if (/\*\*Option\s+[A-Z]\b/.test(fence)) {
    add(
      "ZERO_QUESTION_OPTION",
      "A closed Product Owner fence cannot contain Option A or Option B."
    );
  }
  if (CONFIRMATION.test(fence)) {
    add(
      "CONFIRMATION_NOTE",
      "A closed Product Owner fence cannot thank Product, confirm a decision, or say the team will implement it."
    );
  }
  if (/`[^`]*[/\\][^`]*`|\.scratch\/work\/|\b[\w./-]+\.(?:vue|ts|tsx|js|mjs|json|scss)\b/i.test(fence)) {
    add(
      "INTERNAL_DETAIL",
      "A closed Product Owner fence contains an internal path or file name."
    );
  }

  const sentences = proseSentences(fence);
  if (!sentences.length) {
    add("EMPTY_FENCE", "The closed Product Owner fence has no sentence.");
    return { errors, warnings: [] };
  }
  if (!CLOSED_SENTENCE.test(sentences[0])) {
    add(
      "CLOSED_STATEMENT",
      "The first sentence must say that no product decision is open."
    );
  }
  if (sentences.length > 2) {
    add(
      "TOO_MANY_SENTENCES",
      `The closed fence has ${sentences.length} sentences. Keep one sentence, or a second sentence that names a non-Product dependency.`
    );
  } else if (sentences.length === 2 && !DEPENDENCY.test(sentences[1])) {
    add(
      "DECISION_RESTATEMENT",
      "The second sentence restates the decision. Keep it only when Legal, Engage, Google Tag Manager, Engineering, or another ticket still has work."
    );
  }

  return { errors, warnings: [] };
}

function ticketIds(workDir) {
  return fs
    .readdirSync(workDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && /^BS-\d+$/.test(entry.name))
    .map((entry) => entry.name)
    .sort();
}

export function auditTicket(ticketId, workDir = WORK_DIR) {
  const relativeFile = `.scratch/work/${ticketId}/po-questions.md`;
  const questionFile = path.join(workDir, ticketId, "po-questions.md");
  const manifestFile = path.join(workDir, ticketId, "manifest.json");
  if (!fs.existsSync(questionFile) || !fs.existsSync(manifestFile)) {
    return {
      ticketId,
      errors: [
        {
          code: "MISSING_FILE",
          file: relativeFile,
          message: "Both po-questions.md and manifest.json are required.",
        },
      ],
      warnings: [],
    };
  }

  const manifest = JSON.parse(fs.readFileSync(manifestFile, "utf8"));
  return {
    ticketId,
    ...analyzePoQuestions({
      text: fs.readFileSync(questionFile, "utf8"),
      openPoQuestionsCount: manifest.openPoQuestionsCount,
      file: relativeFile,
    }),
  };
}

export function auditTickets(ids, workDir = WORK_DIR) {
  const available = ticketIds(workDir);
  const selected = ids.includes("--all") ? available : ids;
  return selected.map((ticketId) => auditTicket(ticketId, workDir));
}

function printResults(results) {
  let errorCount = 0;
  for (const result of results) {
    console.log(`\n${result.ticketId}`);
    for (const error of result.errors) {
      errorCount += 1;
      console.log(`  ERROR ${error.code}: ${error.message}`);
    }
    if (!result.errors.length) console.log("  PASS");
  }
  console.log(`\nProduct Owner fence audit: ${errorCount} error(s).`);
  return errorCount;
}

const isCli = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCli) {
  const ids = process.argv.slice(2);
  if (!ids.length) {
    console.error("Usage: node scripts/audit-po-questions.mjs <BS-XXXX> [BS-YYYY] | --all");
    process.exitCode = 2;
  } else {
    try {
      process.exitCode = printResults(auditTickets(ids)) ? 1 : 0;
    } catch (error) {
      console.error(error.message);
      process.exitCode = 2;
    }
  }
}
