#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const WORK_DIR = path.join(ROOT, ".scratch", "work");

const FIXED_PREFIXES = [
  "target repository",
  "verified against",
  "complexity tier",
  "dev total sps",
  "specification basis",
];

function extractFence(text) {
  const match = text.match(/````markdown\s*\r?\n([\s\S]*?)\r?\n````/);
  return match?.[1] ?? null;
}

function narrativeLines(fence) {
  return fence
    .split(/\r?\n/)
    .map((line, index) => ({ line: line.trim(), lineNumber: index + 1 }))
    .filter(({ line }) => {
      if (!line || line.startsWith("#") || line === "---" || line.startsWith("<!--")) {
        return false;
      }
      const plain = line
        .replace(/^[-*\d.)\s]+/, "")
        .replace(/^\*\*([^*]+)\*\*:\s*/, "")
        .toLowerCase();
      return !FIXED_PREFIXES.some((prefix) => plain.startsWith(prefix));
    });
}

function sentencesFromFence(fence) {
  return narrativeLines(fence).flatMap(({ line, lineNumber }) => {
    const prose = line
      .replace(/^[-*\d.)\s]+/, "")
      .replace(/^\*\*([^*]+)\*\*:\s*/, "")
      .trim();
    return prose
      .split(/(?<=[.!?])\s+(?=[A-Z0-9`])/)
      .map((sentence) => sentence.trim())
      .filter(Boolean)
      .map((sentence) => ({ sentence, lineNumber }));
  });
}

function normalizeSentence(sentence) {
  return sentence
    .replace(/`[^`]+`/g, "`value`")
    .replace(/\s+/g, " ")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .trim()
    .toLowerCase();
}

function wordCount(sentence) {
  return sentence.split(/\s+/).filter(Boolean).length;
}

function standardDeviation(values) {
  if (!values.length) return 0;
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  const variance =
    values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length;
  return Math.sqrt(variance);
}

const LEGACY_HEADING =
  /^#{1,4}\s+(?:\d+\.\s*)?(?:Summary and approach|What we will change|How we will check it|What the customer sees today|Content, admin, and external systems|Where the work lands|What stays as it is|Estimated effort|How the journey runs|Limits, markets|Whether to split)\b/i;

const SYSTEMS = [
  "bloomreach engage",
  "bloomreach cms",
  "bloomreach",
  "randem retail",
  "randem",
  "salesforce",
  "bigcommerce",
  "google tag manager",
  "gtm",
  "aws",
  "engage",
  "adyen",
  "cyclescheme",
  "jobrad",
];

function headingTitle(line) {
  return line.replace(/^#{1,6}\s+/, "").replace(/[`*]/g, "").trim();
}

function isPathHeading(title) {
  return /[\\/]/.test(title) || /\.[a-z0-9]{1,5}$/i.test(title);
}

function isSystemHeading(title) {
  const plain = title.toLowerCase();
  return SYSTEMS.some((name) => plain === name || plain.startsWith(`${name} `));
}

function houseErrors(fence) {
  const errors = [];
  const lines = fence.split(/\r?\n/);
  if (lines.some((line) => LEGACY_HEADING.test(line.trim()))) {
    errors.push({
      code: "LEGACY_FORMAT",
      message:
        "The Jira fence still uses the old tier headings. Use the recommendation, divider, and system or file sections.",
    });
  }
  const metadata = lines.some((line) => {
    const plain = line
      .replace(/^[-*\s]+/, "")
      .replace(/^\*\*([^*]+)\*\*:?\s*/, "$1")
      .toLowerCase();
    return FIXED_PREFIXES.some((label) => plain.startsWith(label));
  });
  if (metadata) {
    errors.push({
      code: "METADATA_IN_FENCE",
      message:
        "The Jira fence contains repository, tier, or story-point metadata. Keep that above the fence.",
    });
  }

  const dividerIndex = lines.findIndex((line) => line.trim() === "---");
  if (dividerIndex < 0) {
    errors.push({
      code: "MISSING_DIVIDER",
      message:
        "The Jira fence needs a --- divider between the recommendation and the system or file sections.",
    });
    return errors;
  }

  const recommendation = lines
    .slice(0, dividerIndex)
    .filter((line) => {
      const trimmed = line.trim();
      return trimmed && !trimmed.startsWith("#") && !trimmed.startsWith("<!--");
    })
    .join(" ");
  if (wordCount(recommendation) < 4) {
    errors.push({
      code: "MISSING_RECOMMENDATION",
      message:
        "The Jira fence needs a short recommendation or current-behaviour sentence before the divider.",
    });
  }

  const headings = [];
  lines.forEach((line, index) => {
    if (index > dividerIndex && /^#{1,6}\s+\S/.test(line.trim())) {
      headings.push({ line: line.trim(), index });
    }
  });
  let validSections = 0;
  for (let headingNumber = 0; headingNumber < headings.length; headingNumber += 1) {
    const heading = headings[headingNumber];
    const title = headingTitle(heading.line);
    const nextIndex = headings[headingNumber + 1]?.index ?? lines.length;
    const hasBody = lines.slice(heading.index + 1, nextIndex).some((line) => line.trim());
    if (!hasBody) {
      errors.push({
        code: "EMPTY_SECTION",
        message: `The section "${title}" has no bullets. Add the change or delete the section.`,
      });
    }
    if (isPathHeading(title) || isSystemHeading(title)) {
      validSections += 1;
    } else {
      errors.push({
        code: "GENERIC_SECTION",
        message: `The section "${title}" is not an external system or a repository path.`,
      });
    }
  }
  if (validSections === 0) {
    errors.push({
      code: "MISSING_SECTION",
      message: "The Jira fence needs at least one system or file section after the divider.",
    });
  }

  let inCode = false;
  let unverified = false;
  for (const line of lines) {
    if (line.trim().startsWith("```")) {
      inCode = !inCode;
      continue;
    }
    if (inCode) continue;
    const labelled = /open choice|assumption|confirm|needs confirmation|working fallback/i.test(line);
    const choice =
      (/\beither\b/i.test(line) && /\bor\b/i.test(line)) ||
      /\boption [ab]\b/i.test(line) ||
      /\bapproach [ab]\b/i.test(line);
    if (!labelled && choice) unverified = true;
  }
  if (unverified) {
    errors.push({
      code: "UNVERIFIED_ALTERNATIVE",
      message: "An unlabelled either/or belongs on an **Open choice** or **Assumption** bullet.",
    });
  }
  return errors;
}

export function analyzeDocument({ text, file = "jira-tech-analysis.md", siblings = [] }) {
  const errors = [];
  const warnings = [];
  const fence = extractFence(text);

  if (!fence) {
    return {
      errors: [{ code: "MISSING_FENCE", file, message: "No four-backtick Jira copy fence was found." }],
      warnings,
    };
  }

  const addError = (code, message) => errors.push({ code, file, message });
  const addWarning = (code, message) => warnings.push({ code, file, message });

  if (/tracked developer days?/i.test(fence)) {
    addError(
      "SP_TIME_CONTRADICTION",
      "The Jira fence converts story points into developer days. Keep the fence at the agreed SP total."
    );
  }
  if (/Base\s+`?[\d.]+`?.*\+\s+UI\b/i.test(fence)) {
    addError(
      "SIZING_ARITHMETIC",
      "The Jira fence contains factor arithmetic. Keep the calculation below the fence."
    );
  }
  if (/<!--\s*=*\s*TIER\s+[SML]/i.test(fence)) {
    addError(
      "UNUSED_TIER",
      "The copy fence still contains template tier markers. Keep only the selected tier."
    );
  }

  for (const problem of houseErrors(fence)) {
    addError(problem.code, problem.message);
  }

  const sentences = sentencesFromFence(fence);
  for (const { sentence, lineNumber } of sentences) {
    if (
      /\b(?:implementation|utilization|verification|configuration|provision|selection) of\b/i.test(
        sentence
      )
    ) {
      addWarning(
        "NOMINALISATION",
        `Line ${lineNumber} uses a noun phrase where an actor and verb may be clearer: "${sentence}"`
      );
    }
    if (wordCount(sentence) >= 45 && (sentence.match(/,/g) ?? []).length >= 4) {
      addWarning(
        "CATALOG_SENTENCE",
        `Line ${lineNumber} contains ${wordCount(sentence)} words and several list clauses.`
      );
    }
  }

  const bulletOpenings = narrativeLines(fence)
    .filter(({ line }) => /^[-*]\s+/.test(line))
    .map(({ line, lineNumber }) => ({
      opening: line
        .replace(/^[-*]\s+/, "")
        .replace(/^\*\*([^*]+)\*\*:\s*/, "")
        .replace(/[`*_]/g, "")
        .split(/\s+/)
        .slice(0, 3)
        .join(" ")
        .toLowerCase(),
      lineNumber,
    }));
  for (let index = 2; index < bulletOpenings.length; index += 1) {
    const group = bulletOpenings.slice(index - 2, index + 1);
    if (group.every(({ opening }) => opening === group[0].opening)) {
      addWarning(
        "REPEATED_OPENING",
        `Three bullets repeat "${group[0].opening}" near fence line ${group[0].lineNumber}.`
      );
      break;
    }
  }

  const lengths = sentences.map(({ sentence }) => wordCount(sentence)).filter((count) => count >= 4);
  if (lengths.length >= 6 && standardDeviation(lengths) < 3.5) {
    addWarning(
      "UNIFORM_RHYTHM",
      "Sentence lengths are unusually uniform. Read the fence aloud and vary structure only where the ideas warrant it."
    );
  }

  const ownSentences = new Map(
    sentences
      .filter(({ sentence }) => wordCount(sentence) >= 9)
      .map(({ sentence }) => [normalizeSentence(sentence), sentence])
  );
  const siblingMatches = new Map();
  for (const sibling of siblings) {
    const siblingFence = extractFence(sibling.text);
    if (!siblingFence) continue;
    const siblingSet = new Set(
      sentencesFromFence(siblingFence).map(({ sentence }) => normalizeSentence(sentence))
    );
    for (const [normalized, original] of ownSentences) {
      if (!siblingSet.has(normalized)) continue;
      const matches = siblingMatches.get(normalized) ?? { original, files: [] };
      matches.files.push(sibling.file);
      siblingMatches.set(normalized, matches);
    }
  }
  for (const { original, files } of siblingMatches.values()) {
    addWarning(
      "CROSS_TICKET_REPETITION",
      `High-confidence repeat in ${files.join(", ")}: "${original}"`
    );
  }

  return { errors, warnings };
}

function readTicket(ticketId) {
  const file = path.join(WORK_DIR, ticketId, "jira-tech-analysis.md");
  if (!fs.existsSync(file)) {
    throw new Error(`No Jira Technical Analysis found for ${ticketId}: ${file}`);
  }
  const manifestFile = path.join(WORK_DIR, ticketId, "manifest.json");
  const manifest = fs.existsSync(manifestFile)
    ? JSON.parse(fs.readFileSync(manifestFile, "utf8"))
    : {};
  return { ticketId, file, text: fs.readFileSync(file, "utf8"), manifest };
}

function ticketIds() {
  return fs
    .readdirSync(WORK_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && /^[A-Z]+-\d+$/.test(entry.name))
    .filter((entry) => fs.existsSync(path.join(WORK_DIR, entry.name, "jira-tech-analysis.md")))
    .map((entry) => entry.name)
    .sort();
}

function relatedDocuments(ticket, allTickets) {
  const parent = ticket.manifest.parentEpicId;
  return allTickets
    .filter((candidate) => candidate.ticketId !== ticket.ticketId)
    .filter((candidate) => !parent || candidate.manifest.parentEpicId === parent)
    .map((candidate) => ({
      file: path.relative(ROOT, candidate.file).replaceAll("\\", "/"),
      text: candidate.text,
    }));
}

export function auditTickets(ids) {
  const allTickets = ticketIds().map(readTicket);
  const selected = ids.includes("--all")
    ? allTickets
    : ids.map((id) => allTickets.find((ticket) => ticket.ticketId === id) ?? readTicket(id));
  return selected.map((ticket) => ({
    ticketId: ticket.ticketId,
    ...analyzeDocument({
      text: ticket.text,
      file: path.relative(ROOT, ticket.file).replaceAll("\\", "/"),
      siblings: relatedDocuments(ticket, allTickets),
    }),
  }));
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
    if (!result.errors.length && !result.warnings.length) {
      console.log("  PASS");
    }
  }
  console.log(`\nJira prose audit: ${errorCount} error(s), ${warningCount} warning(s).`);
  return errorCount;
}

const isCli = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCli) {
  const ids = process.argv.slice(2);
  if (!ids.length) {
    console.error("Usage: node scripts/audit-jira-prose.mjs <BS-XXXX> [BS-YYYY] | --all");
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
