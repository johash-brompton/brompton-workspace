#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const WORK_DIR = path.join(ROOT, ".scratch", "work");
const GLOSSARY = path.join(ROOT, ".wiki", "domain", "GLOSSARY.md");

// brief.md sections whose prose is humanized. Section 3 is the matrix. A
// trailing "DevOps Handoff" section (## 5. or ## 6.) is humanized too.
const PROSE_SECTIONS = new Set(["1", "2", "4"]);

const SP_STRING = /\bBS-\d+\s*\(\s*\d+(?:\.\d+)?\s*SP\s*[\u2014\u2013-][^)]*\)/g;
const INLINE_CODE = /`[^`]*`/g;
const LINK_TARGET = /\]\([^)]*\)/g;
const URL = /\bhttps?:\/\/\S+/g;
const PATH_TOKEN = /\S*[\\/]\S*|\S+\.(?:vue|ts|tsx|js|mjs|cjs|json|md|scss|css|html|yml|yaml|lock)\b/gi;
const DASH = /[\u2014\u2013]/;

const NOT_JUST_BUT = /\bnot\s+(?:just|only|merely)\b[^.!?]*?\bbut\b/i;
// No comma before "but": "X is not set, but Y is" is a real two-clause contrast.
const NOT_X_BUT_Y = /(?:\bnot|n't)\s+(?:[\w'-]+\s+){0,5}?[\w'-]+\s+but\s+/i;
const RATHER_THAN = /\brather than\b/i;
const CURLY_QUOTE = /[\u2018\u2019\u201C\u201D]/;
const RESIDUE = [
  /\bI hope this helps\b/i,
  /(?:^|[.!?]\s+)Certainly\b/,
  /\bGreat question\b/i,
  /\bWould you like\b/i,
  /\bLet me know\b/i,
];

const BULLET = /^\s*(?:[-*+]|\d+[.)])\s+/;

function stripExempt(line) {
  return line
    .replace(INLINE_CODE, " ")
    .replace(SP_STRING, " ")
    .replace(LINK_TARGET, "]")
    .replace(URL, " ")
    .replace(PATH_TOKEN, " ");
}

function plain(value) {
  return value.replace(/[*_`]/g, "").replace(/\s+/g, " ").trim();
}

function firstTwoWords(value) {
  const words = plain(value).toLowerCase().match(/[a-z0-9']+/g) ?? [];
  return words.length >= 2 ? `${words[0]} ${words[1]}` : null;
}

function splitSentences(value) {
  return value
    .split(/(?<=[.!?])\s+(?=[A-Z0-9"'(])/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);
}

// Returns [{ line, text }] for prose lines, skipping fences, tables, headings,
// blockquotes, HTML comments, and rules. `include(heading)` decides scope.
function proseLines(lines, offset, include = () => true) {
  const out = [];
  let fence = null;
  let inComment = false;
  let inScope = include(null);

  lines.forEach((raw, index) => {
    const line = raw.replace(/\r$/, "");
    const lineNo = offset + index + 1;
    const separate = () => {
      if (inScope && out.length && !out[out.length - 1].hard) out.push({ line: lineNo, text: "", hard: true });
    };
    const fenceMatch = line.match(/^\s*(`{3,}|~{3,})/);
    if (fence) {
      if (fenceMatch && fenceMatch[1][0] === fence[0] && fenceMatch[1].length >= fence.length
          && !line.trim().slice(fenceMatch[1].length).trim()) {
        fence = null;
      }
      return;
    }
    if (fenceMatch) {
      separate();
      fence = fenceMatch[1];
      return;
    }
    if (inComment) {
      if (line.includes("-->")) inComment = false;
      return;
    }
    if (/^\s*<!--/.test(line)) {
      if (!line.includes("-->")) inComment = true;
      return;
    }
    if (/^\s*#{1,6}\s/.test(line)) {
      separate();
      inScope = include(line);
      return;
    }
    if (!inScope) return;
    if (/^\s*>/.test(line) || /^\s*\|/.test(line) || /^\s*(?:-{3,}|\*{3,})\s*$/.test(line)) {
      separate();
      return;
    }
    out.push({ line: lineNo, text: line });
  });
  return out;
}

// Reads `**Term**:` entries and their `_Avoid_:` lines from the glossary.
// Each alias is comma-separated; a reason in parentheses is dropped.
export function parseAvoidedTerms(text) {
  const avoided = [];
  let term = null;
  for (const raw of text.split("\n")) {
    const line = raw.replace(/\r$/, "");
    const termMatch = line.match(/^\*\*(.+?)\*\*:/);
    if (termMatch) term = plain(termMatch[1]);
    const avoidMatch = line.match(/^_Avoid_:\s*(.+)$/);
    if (!avoidMatch || !term) continue;
    for (const part of avoidMatch[1].replace(/\([^)]*\)/g, "").split(",")) {
      const alias = part.replace(/[`"'*_]/g, "").trim();
      if (alias) avoided.push({ alias, term });
    }
  }
  return avoided;
}

function loadAvoidedTerms(file = GLOSSARY) {
  return fs.existsSync(file) ? parseAvoidedTerms(fs.readFileSync(file, "utf8")) : [];
}

const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function analyzeProse(entries, file, avoided = []) {
  const errors = [];
  const warnings = [];
  const add = (list, code, line, message) => list.push({ code, file, line, message });
  const aliasPatterns = avoided.map(({ alias, term }) => ({
    alias,
    term,
    pattern: new RegExp(`(?<![\\w-])${escapeRegExp(alias)}(?![\\w-])`, "i"),
    preferred: new RegExp(`(?<![\\w-])${escapeRegExp(term)}(?![\\w-])`, "i"),
  }));

  for (const { line, text } of entries) {
    if (!text.trim()) continue;
    const stripped = stripExempt(text);
    if (DASH.test(stripped)) {
      add(errors, "DASH", line, "Em or en dash in prose. Use a comma, colon, full stop, or parentheses.");
    }
    if (NOT_JUST_BUT.test(stripped)) {
      add(errors, "NOT_JUST_BUT", line, "\"Not just X, but Y\" framing. State Y directly.");
    } else if (NOT_X_BUT_Y.test(stripped)) {
      add(errors, "NOT_X_BUT_Y", line, "\"Not X but Y\" framing. State Y directly.");
    }
    if (RATHER_THAN.test(stripped)) {
      add(warnings, "RATHER_THAN", line, "\"Rather than\" contrast. Check whether the sentence only needs Y.");
    }
    if (RESIDUE.some((pattern) => pattern.test(stripped))) {
      add(warnings, "CHATBOT_RESIDUE", line, "Chatbot residue (I hope this helps, Certainly, Great question, Would you like, Let me know).");
    }
    if (CURLY_QUOTE.test(stripped)) {
      add(warnings, "CURLY_QUOTE", line, "Curly quote. Use straight quotes.");
    }
    // A line that also names the preferred term is explaining the alias, so it passes.
    for (const { alias, term, pattern, preferred } of aliasPatterns) {
      if (pattern.test(stripped) && !preferred.test(stripped)) {
        add(warnings, "GLOSSARY_AVOID", line,
          `"${alias}" is listed under _Avoid_ for ${term} in .wiki/domain/GLOSSARY.md. Use "${term}".`);
      }
    }
  }

  // Three or more consecutive bullets, or sentences in one paragraph, with the same opener.
  const flagRun = (run) => {
    if (run.length >= 3) {
      add(warnings, "REPEATED_OPENER", run[0].line,
        `${run.length} consecutive items open with "${run[0].key}".`);
    }
  };
  const scan = (items) => {
    let run = [];
    for (const item of items) {
      if (item.key && run.length && run[0].key === item.key) run.push(item);
      else {
        flagRun(run);
        run = item.key ? [item] : [];
      }
    }
    flagRun(run);
  };

  const bullets = [];
  let paragraph = [];
  const flushParagraph = () => {
    if (!paragraph.length) return;
    const joined = paragraph.map((entry) => entry.text.trim()).join(" ");
    scan(splitSentences(joined).map((sentence) => ({ key: firstTwoWords(sentence), line: paragraph[0].line })));
    paragraph = [];
  };
  const flushBullets = () => {
    scan(bullets.splice(0));
  };

  for (const entry of entries) {
    if (!entry.text.trim()) {
      flushParagraph();
      if (entry.hard) flushBullets();
      continue;
    }
    if (BULLET.test(entry.text)) {
      flushParagraph();
      const body = entry.text.replace(BULLET, "");
      const label = body.match(/^\*\*([^*]+)\*\*/);
      bullets.push({ key: label ? plain(label[1]).toLowerCase() : firstTwoWords(body), line: entry.line });
      continue;
    }
    if (/^\s{2,}\S/.test(entry.text) && bullets.length) continue;
    flushBullets();
    paragraph.push(entry);
  }
  flushParagraph();
  flushBullets();

  return { errors, warnings };
}

export function analyzeBrief(text, file = "brief.md", avoided = []) {
  const include = (heading) => {
    if (heading === null) return false;
    const top = heading.match(/^\s*##\s+(\d+)\./);
    if (top) return PROSE_SECTIONS.has(top[1]) || /DevOps Handoff/i.test(heading);
    if (/^\s*#\s/.test(heading) || /^\s*##\s/.test(heading)) return false;
    return undefined;
  };
  let scope = false;
  const entries = proseLines(text.split("\n"), 0, (heading) => {
    const next = include(heading);
    if (next !== undefined) scope = next;
    return scope;
  });
  return analyzeProse(entries, file, avoided);
}

export function analyzePoFence(text, file = "po-questions.md", avoided = []) {
  const lines = text.split("\n");
  const start = lines.findIndex((line) => /^\s*````(?!`)/.test(line));
  if (start === -1) return { errors: [], warnings: [] };
  let end = lines.findIndex((line, index) => index > start && /^\s*````\s*\r?$/.test(line));
  if (end === -1) end = lines.length;
  return analyzeProse(proseLines(lines.slice(start + 1, end), start + 1), file, avoided);
}

function ticketIds(workDir) {
  return fs
    .readdirSync(workDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && /^(BS|SEC)-[A-Za-z0-9-]+$/.test(entry.name))
    .map((entry) => entry.name)
    .sort();
}

export function auditTicket(ticketId, workDir = WORK_DIR, avoided = loadAvoidedTerms()) {
  const errors = [];
  const warnings = [];
  const targets = [
    ["brief.md", analyzeBrief],
    ["po-questions.md", analyzePoFence],
    // The copy-ready message to DevOps is the first ```` fence, the same shape as the PO fence.
    ["devops-handoff.md", analyzePoFence],
  ];
  for (const [name, analyze] of targets) {
    const full = path.join(workDir, ticketId, name);
    if (!fs.existsSync(full)) continue;
    const result = analyze(fs.readFileSync(full, "utf8"), `.scratch/work/${ticketId}/${name}`, avoided);
    errors.push(...result.errors);
    warnings.push(...result.warnings);
  }
  return { ticketId, errors, warnings };
}

export function auditTickets(args, workDir = WORK_DIR) {
  const ids = args.filter((arg) => !arg.startsWith("--") || arg === "--all");
  const selected = ids.includes("--all") ? ticketIds(workDir) : ids;
  const avoided = loadAvoidedTerms();
  return selected.map((ticketId) => auditTicket(ticketId, workDir, avoided));
}

export function exitCodeFor(results, { warnOnly = false } = {}) {
  if (warnOnly) return 0;
  return results.some((result) => result.errors.length) ? 1 : 0;
}

function printResults(results) {
  let errorCount = 0;
  let warningCount = 0;
  for (const result of results) {
    errorCount += result.errors.length;
    warningCount += result.warnings.length;
    console.log(`\n${result.ticketId}: ${result.errors.length} error(s), ${result.warnings.length} warning(s)`);
    for (const error of result.errors) {
      console.log(`  ERROR ${error.code} ${error.file}:${error.line}: ${error.message}`);
    }
    for (const warning of result.warnings) {
      console.log(`  WARN  ${warning.code} ${warning.file}:${warning.line}: ${warning.message}`);
    }
  }
  console.log(`\nProse tell audit: ${errorCount} error(s), ${warningCount} warning(s) across ${results.length} ticket(s).`);
}

const isCli = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCli) {
  const args = process.argv.slice(2);
  const warnOnly = args.includes("--warn-only");
  if (!args.some((arg) => arg !== "--warn-only")) {
    console.error("Usage: node scripts/audit-prose-tells.mjs <BS-XXXX> [BS-YYYY] | --all [--warn-only]");
    process.exitCode = 2;
  } else {
    try {
      const results = auditTickets(args);
      printResults(results);
      process.exitCode = exitCodeFor(results, { warnOnly });
    } catch (error) {
      console.error(error.message);
      process.exitCode = 2;
    }
  }
}
