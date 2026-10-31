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
        "The Jira fence still uses the old tier headings. Use one section per system or repository file.",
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

  const firstHeadingIndex = lines.findIndex((line) => /^#{1,6}\s+\S/.test(line.trim()));
  const preambleEnd = firstHeadingIndex < 0 ? lines.length : firstHeadingIndex;
  const preamble = lines.slice(0, preambleEnd);
  const dividerIndex = preamble.findIndex((line) => line.trim() === "---");
  const hasOpening = preamble.some((line) => {
    const trimmed = line.trim();
    return trimmed && trimmed !== "---" && !trimmed.startsWith("<!--");
  });
  if (hasOpening && dividerIndex < 0) {
    errors.push({
      code: "MISSING_DIVIDER",
      message:
        "An opening sentence needs a --- divider before the first system or file section. Most analyses start at the first section and need neither.",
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

const CHANGE_MARKER = new RegExp(
  [
    String.raw`\b(?:can|should|must)\b`,
    String.raw`\bwill\s+(?:also\s+|still\s+)?(?:be|have\s+to|need\s+to)\b`,
    String.raw`\b(?:needs?|has|have)\s+to\b`,
    String.raw`\b(?:is|are)\s+to\s+be\b`,
    String.raw`\b(?:add|create|register|move|remove|replace|reuse|call|pass|rename|update|wrap|delete|change|mock|render|mount|set|read|extract|export|import|push|use|initialise|initialize)\b`,
  ].join("|"),
  "i"
);
const EXPLICIT_KEEP = /\bmaintained as-is\b|\bas it is\b|\bunchanged\b|\bno changes to\b/i;
const KEEP_WORDS = /\b(?:stays?|stay|remains?|leaves?|leave|keeps?|does not|do not|doesn't|don't)\b|\bkeep\b[^.]*\bout\b/i;
const LABELLED = /^\*\*(?:open choice|assumption)\*\*/i;
const DEPENDENCY = /\bcreated by\b|\bcreates\b|\bdepends on\b|\bonce\b[^.]*\bmerged\b|\bafter\s+BS-\d+|\blands? once\b/i;
const MANUAL_CHECK = /\bmanual check\b|\bin a browser\b/i;
const SCHEMA_FIELD = /^[\w\s'-]+\([\w\s|]+\)\.?$/;
const CATALOGUE_VALUE = /^`[^`]+`(?:,?\s+(?:and\s+)?`[^`]+`)*\s+(?:is|are|share)\b/;
const LINE_REF = /\blines?\s+\d+|\bL\?|\bL\d+/;
const NEW_FILE = /\bnew (?:page|file|component|composable|spec)\b|\bcan be created\b|\bcreate this file\b/i;
const CONDITIONAL = [
  /\b(?:if|when)\b[^.]*\balready\b/i,
  /\buntil\b[^.]*\b(?:fills?|lands?|adds?|creates?|ships?|merges?)\b/i,
];

function stripBullet(line) {
  return line.replace(/^\s*[-*]\s+/, "").trim();
}

function fileSections(fence) {
  const sections = [];
  let current = null;
  let bullet = null;
  for (const raw of fence.split(/\r?\n/)) {
    const line = raw.replace(/\s+$/, "");
    const trimmed = line.trim();
    if (/^#{1,6}\s+\S/.test(trimmed)) {
      current = { title: headingTitle(trimmed), bullets: [] };
      sections.push(current);
      bullet = null;
      continue;
    }
    if (!current || !trimmed) continue;
    if (/^[-*]\s+/.test(line)) {
      bullet = { text: stripBullet(line), subs: [] };
      current.bullets.push(bullet);
    } else if (/^\s+[-*]\s+/.test(line) && bullet) {
      bullet.subs.push(stripBullet(line));
    } else if (bullet) {
      bullet.text = `${bullet.text} ${trimmed}`;
    }
  }
  return sections;
}

function isKeepBullet(text) {
  return EXPLICIT_KEEP.test(text) || (KEEP_WORDS.test(text) && !CHANGE_MARKER.test(text));
}

function snippet(text) {
  return text.length > 80 ? `${text.slice(0, 77)}...` : text;
}

function clarityFindings(fence, manifest = {}) {
  const errors = [];
  const warnings = [];
  const sections = fileSections(fence);
  const filesNotCreatedYet = (sections[0]?.bullets ?? []).some(
    ({ text }) => /\bcreated by\s+BS-\d+|\bBS-\d+\s+creates\b/i.test(text)
  );

  for (const section of sections) {
    const system = isSystemHeading(section.title);
    let keepCount = 0;
    for (const { text, subs } of section.bullets) {
      if (LABELLED.test(text)) continue;
      if (system && (SCHEMA_FIELD.test(text.replace(/[`*_]/g, "")) || CATALOGUE_VALUE.test(text))) continue;
      if (DEPENDENCY.test(text) && /\bBS-\d+/.test(text)) continue;
      if (MANUAL_CHECK.test(text)) continue;
      if (isKeepBullet(text)) {
        keepCount += 1;
        continue;
      }
      const ownChange = CHANGE_MARKER.test(text);
      const subChange = subs.some((sub) => CHANGE_MARKER.test(sub));
      if (!ownChange && !subChange) {
        errors.push({
          code: "STATE_WITHOUT_CHANGE",
          message: `In "${section.title}", this bullet describes the code without saying what changes. Pair it with "so ... can be / should be ..." or move it to the agent spec: "${snippet(text)}"`,
        });
      } else if (!ownChange && !/^(?:currently|today)\b/i.test(text)) {
        warnings.push({
          code: "UNMARKED_STATE",
          message: `In "${section.title}", a current-state bullet does not start with "Currently": "${snippet(text)}"`,
        });
      }
    }
    if (keepCount > 1) {
      errors.push({
        code: "KEEP_SPRAWL",
        message: `"${section.title}" has ${keepCount} keep-as-is bullets. Merge them into one bullet ("... will have to be maintained as-is").`,
      });
    }
    const allText = section.bullets.flatMap(({ text, subs }) => [text, ...subs]).join(" ");
    if (
      !system &&
      !filesNotCreatedYet &&
      isPathHeading(section.title) &&
      section.bullets.length &&
      !LINE_REF.test(allText) &&
      !DEPENDENCY.test(allText) &&
      !NEW_FILE.test(allText)
    ) {
      warnings.push({
        code: "MISSING_LINE_REF",
        message: `"${section.title}" names no line ("in line 149", "between lines 99 and 234"). Add the line the next edit needs.`,
      });
    }
  }

  for (const { text, subs } of sections.flatMap((section) => section.bullets)) {
    for (const sentence of [text, ...subs]) {
      if (CONDITIONAL.some((pattern) => pattern.test(sentence))) {
        errors.push({
          code: "CONDITIONAL_INSTRUCTION",
          message: `An instruction branches on another ticket's output. Check the code and state the result, or ask: "${snippet(sentence)}"`,
        });
      }
    }
  }

  const dependsOn = Array.isArray(manifest.dependsOn) ? manifest.dependsOn : [];
  if (dependsOn.length) {
    const first = sections[0]?.bullets ?? [];
    const stated = first.some(({ text }) =>
      DEPENDENCY.test(text) && dependsOn.some((id) => text.includes(id))
    );
    if (!stated) {
      errors.push({
        code: "MISSING_DEPENDENCY",
        message: `manifest.dependsOn lists ${dependsOn.join(", ")}, but the first section does not say so. Add a first bullet such as "This file is created by ${dependsOn[0]}, so these changes land once that story is merged." or "These changes land once ${dependsOn[0]} is merged."`,
      });
    }
  }

  return { errors, warnings };
}

export function analyzeDocument({ text, file = "jira-tech-analysis.md", siblings = [], manifest = {} }) {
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
  const clarity = clarityFindings(fence, manifest);
  for (const problem of clarity.errors) addError(problem.code, problem.message);
  for (const problem of clarity.warnings) addWarning(problem.code, problem.message);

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
    if (wordCount(sentence) >= 35 && (sentence.match(/,/g) ?? []).length >= 2) {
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
  const houseOpener = /^(?:currently|today|the|a|an|all|this)\b|\b(?:can|should|will|must)\b/;
  for (let index = 2; index < bulletOpenings.length; index += 1) {
    const group = bulletOpenings.slice(index - 2, index + 1);
    if (houseOpener.test(group[0].opening)) continue;
    if (group.every(({ opening }) => opening === group[0].opening)) {
      addWarning(
        "REPEATED_OPENING",
        `Three bullets repeat "${group[0].opening}" near fence line ${group[0].lineNumber}.`
      );
      break;
    }
  }

  const bulletLines = new Set(
    narrativeLines(fence)
      .filter(({ line }) => /^[-*]\s+/.test(line))
      .map(({ lineNumber }) => lineNumber)
  );
  const lengths = sentences
    .filter(({ lineNumber }) => !bulletLines.has(lineNumber))
    .map(({ sentence }) => wordCount(sentence))
    .filter((count) => count >= 4);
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
      manifest: ticket.manifest,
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
