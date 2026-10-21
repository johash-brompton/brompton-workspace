import http from 'node:http';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as jiraSync from './jira-sync.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const WORKSPACE_ROOT = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(__dirname, 'public');
const SCRATCH_WORK_DIR = path.join(WORKSPACE_ROOT, '.scratch', 'work');
const TEMPLATES_DIR = path.join(SCRATCH_WORK_DIR, '_templates');
const WIKI_DIR = path.join(WORKSPACE_ROOT, '.wiki');
const CURSOR_DIR = path.join(WORKSPACE_ROOT, '.cursor');

const PORT = Number(process.env.PORT || 4321);
const HOST = process.env.HOST || '127.0.0.1';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

const SKILL_CATALOG = [
  {
    id: 'sync-ticket',
    slash: '/sync-ticket',
    label: 'Sync Story Updates',
    mode: 'Read-Only',
    defaultModel: 'Tier Standard',
    description: 'Applies new Jira comments and story edits to the brief, PO questions, and tech specs after you review the alert.',
    promptTemplate: '/sync-ticket {{TICKET_ID}}',
  },
  {
    id: 'bearings',
    slash: '/bearings',
    label: 'Workspace Summary',
    mode: 'Read-Only',
    defaultModel: 'Tier Fast',
    description: 'Quick overview of active tickets, open questions, and recommended priorities.',
    promptTemplate: '/bearings',
  },
  {
    id: 'refine-story',
    slash: '/refine-story',
    label: 'Refine Story',
    mode: 'Read-Only',
    defaultModel: 'Tier Standard',
    description: 'Analyzes ticket requirements against the codebase and drafts Product Owner questions.',
    promptTemplate: '/refine-story {{TICKET_ID}}',
  },
  {
    id: 'triage-bug',
    slash: '/triage-bug',
    label: 'Triage Bug & RCA',
    mode: 'Read-Only',
    defaultModel: 'Tier Standard',
    description: 'Classifies a Jira Bug, scores Severity vs. Priority, traces Probable RCA, and drafts a surgical Fix Plan.',
    promptTemplate: '/triage-bug {{TICKET_ID}}',
  },
  {
    id: 'teach-me',
    slash: '/teach-me',
    label: 'Walk Through Code',
    mode: 'Read-Only',
    defaultModel: 'Tier Fast',
    description: 'Plain-English walkthrough of the feature flow with code references and diagrams.',
    promptTemplate: '/teach-me {{TICKET_ID}}',
  },
  {
    id: 'technical-analysis',
    slash: '/technical-analysis',
    label: 'Write Jira Tech Spec',
    mode: 'Read-Only',
    defaultModel: 'Tier Standard',
    description: 'Generates the 9-Point Technical Analysis ready to paste into Jira.',
    promptTemplate: '/technical-analysis {{TICKET_ID}}',
  },
  {
    id: 'implement-ticket',
    slash: '/implement-ticket',
    label: 'Implement Ticket',
    mode: 'Code Changes',
    defaultModel: 'Tier Standard',
    description: 'Runs existing tests, adds unit tests for new requirements, and implements the code changes.',
    // No pre-authorised fallback: /implement-ticket asks about RED requirements itself (Blocker Gate).
    promptTemplate: '/implement-ticket {{TICKET_ID}}',
  },
  {
    id: 'senior-review',
    slash: '/senior-review',
    label: 'Review Local Changes',
    mode: 'Read-Only',
    defaultModel: 'Tier Deep',
    description: 'Reviews local git changes for regressions, multi-storefront impact, and data safety.',
    promptTemplate: '/senior-review {{TICKET_ID}}',
  },
  {
    id: 'stow-knowledge',
    slash: '/stow-knowledge',
    label: 'Update Knowledge Base',
    mode: 'Read-Only',
    defaultModel: 'Tier Standard',
    description: 'Saves newly discovered architecture notes and decisions from this ticket into .wiki/.',
    promptTemplate: '/stow-knowledge {{TICKET_ID}}',
  },
  {
    id: 'extract-architecture',
    slash: '/extract-architecture',
    label: 'Scan Repository Architecture',
    mode: 'Read-Only',
    defaultModel: 'Tier Standard',
    description: 'Maps repository structure or traces a feature domain into the Knowledge Base.',
    promptTemplate: '/extract-architecture repo-map',
  },
  {
    id: 'wiki-lint',
    slash: '/wiki-lint',
    label: 'Check Docs Against Git',
    mode: 'Read-Only',
    defaultModel: 'Tier Fast',
    description: 'Verifies that Knowledge Base file references and commit hashes match recent git history.',
    promptTemplate: '/wiki-lint',
  },
  {
    id: 'evolve-workflow',
    slash: '/evolve-workflow',
    label: 'Audit & Update Rules',
    mode: 'Config Update',
    defaultModel: 'Tier Standard',
    description: 'Reviews workspace rules and templates or checks rule file line limits.',
    promptTemplate: '/evolve-workflow retro',
  },
];

// ---------------------------------------------------------------------------
// Markdown & Fenced Copy-Block Extraction Helpers
// ---------------------------------------------------------------------------

/**
 * Extracts fenced blocks wrapped in ````markdown ... ```` or ```text ... ```
 */
function extractFourBacktickBlocks(markdown = '') {
  const blocks = [];
  const regex = /````(?:markdown|text|[a-zA-Z0-9_-]*)?\r?\n([\s\S]*?)````/g;
  let match;
  while ((match = regex.exec(markdown)) !== null) {
    blocks.push(match[1].trim());
  }
  return blocks;
}

/** First fenced block (3+ backticks, any language tag) after a heading. */
function extractThreeBacktickBlockAfterHeading(markdown = '', headingSubstring = '') {
  const idx = markdown.toLowerCase().indexOf(headingSubstring.toLowerCase());
  const slice = idx >= 0 ? markdown.slice(idx) : markdown;
  const match = slice.match(/(`{3,})[^\r\n]*\r?\n([\s\S]*?)\r?\n\1/);
  return match ? match[2].trim() : '';
}

function extractCopyBlocks({
  poQuestions = '',
  jiraTechAnalysis = '',
  agentTechSpec = '',
  prAndQaHandover = '',
}) {
  const poBlocks = extractFourBacktickBlocks(poQuestions);
  const techBlocks = extractFourBacktickBlocks(jiraTechAnalysis);
  const agentBlocks = extractFourBacktickBlocks(agentTechSpec);
  const prQaBlocks = extractFourBacktickBlocks(prAndQaHandover);
  const branchAndCommit = extractThreeBacktickBlockAfterHeading(
    prAndQaHandover,
    'Suggested Branch & Commit Message'
  );

  // Fallback when an agent used 3-backtick fences: read the fence under each numbered heading.
  const blockUnder = (heading) =>
    prAndQaHandover.toLowerCase().includes(heading.toLowerCase())
      ? extractThreeBacktickBlockAfterHeading(prAndQaHandover, heading)
      : '';
  const prBlock = prQaBlocks[0] || blockUnder('Copy-Ready Pull Request Description');
  const qaBlock = prQaBlocks[1] || blockUnder('Copy-Ready Jira @QA Handover');

  return {
    poQuestionsBlock: poBlocks[0] || '',
    jiraTechAnalysisBlock: techBlocks[0] || '',
    agentTechSpecBlock: agentBlocks[0] || agentTechSpec || '',
    branchAndCommitBlock: branchAndCommit || '',
    prDescriptionBlock: prBlock,
    qaHandoverBlock: qaBlock,
  };
}

/**
 * Parses `brief.md` into structured sections for the UI (Defendability Pitch, Feasibility Matrix, 3-Bucket Triage)
 */
function parseBriefSections(briefMarkdown = '') {
  const getSection = (headingPattern, nextHeadingPattern) => {
    const startMatch = briefMarkdown.match(headingPattern);
    if (!startMatch) return '';
    const startIdx = startMatch.index + startMatch[0].length;
    const rest = briefMarkdown.slice(startIdx);
    if (!nextHeadingPattern) return rest.trim();
    const endMatch = rest.match(nextHeadingPattern);
    return (endMatch ? rest.slice(0, endMatch.index) : rest).trim();
  };

  // Everything before "## 1." (title, Model Fit banner, status and Jira lines, epistemic notices)
  const firstSectionIdx = briefMarkdown.search(/^##\s+1\./m);
  const preamble = firstSectionIdx > 0 ? briefMarkdown.slice(0, firstSectionIdx).replace(/^---+\s*$/gm, '').trim() : '';
  // Everything from "## 5." onwards, so no brief content is ever dropped from the structured view
  const trailing = getSection(/^##\s+5\..*$/m, null);

  const walkthrough = getSection(/^##\s+1\..*$/m, /^##\s+2\./m);
  const defendability = getSection(/^##\s+2\..*$/m, /^##\s+3\./m);
  const matrixRaw = getSection(/^##\s+3\..*$/m, /^##\s+4\./m);
  const triageRaw = getSection(/^##\s+4\..*$/m, /^##\s+5\./m);

  // Extract sub-parts of Section 2 (Defendability)
  const pitch30s = (() => {
    const m = defendability.match(/###\s+2\.1[^\n]*\r?\n([\s\S]*?)(?=###\s+2\.2|$)/);
    return m ? m[1].trim() : '';
  })();
  const ponytailPath = (() => {
    const m = defendability.match(/###\s+2\.2[^\n]*\r?\n([\s\S]*?)(?=###\s+2\.3|$)/);
    return m ? m[1].trim() : '';
  })();
  const qaSection = (() => {
    const m = defendability.match(/###\s+2\.3[^\n]*\r?\n([\s\S]*?)$/);
    return m ? m[1].trim() : '';
  })();

  // Parse Markdown table rows in Section 3 (Requirements Feasibility & Blast-Radius Matrix)
  const matrixRows = [];
  const tableLines = matrixRaw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.startsWith('|') && l.endsWith('|'));

  if (tableLines.length >= 3) {
    for (let i = 2; i < tableLines.length; i++) {
      const cells = tableLines[i]
        .slice(1, -1)
        .split('|')
        .map((c) => c.trim());
      if (cells.length >= 7) {
        const statusRaw = cells[6] || '';
        const isGreen = /GREEN/i.test(statusRaw) && !/RED/i.test(statusRaw.split('GREEN')[0]);
        matrixRows.push({
          id: cells[0].replace(/\*\*/g, '').trim(),
          requestedBehavior: cells[1],
          codebaseReality: cells[2],
          technicalFeasibility: cells[3],
          blastRadius: cells[4],
          workingFallback: cells[5],
          statusText: statusRaw.replace(/`/g, ''),
          statusColor: isGreen ? 'GREEN' : 'RED',
        });
      }
    }
  }

  // Parse Bucket A, Bucket B, Bucket C from Section 4
  const extractBucket = (pattern, nextPattern) => {
    const m = triageRaw.match(pattern);
    if (!m) return '';
    const slice = triageRaw.slice(m.index + m[0].length);
    const end = nextPattern ? slice.match(nextPattern) : null;
    return (end ? slice.slice(0, end.index) : slice).trim();
  };

  const bucketA = extractBucket(/###\s+Bucket A[^\n]*\r?\n/, /###\s+Bucket B/);
  const bucketB = extractBucket(/###\s+Bucket B[^\n]*\r?\n/, /###\s+Bucket C/);
  const bucketC = extractBucket(/###\s+Bucket C[^\n]*\r?\n/, null);

  return {
    preamble,
    walkthrough,
    trailing,
    defendability: {
      raw: defendability,
      pitch30s,
      ponytailPath,
      qaSection,
      qaPairs: parseQaPairs(qaSection),
    },
    matrixRows,
    triage: {
      raw: triageRaw,
      bucketA,
      bucketB,
      bucketC,
      counts: {
        A: countBucketItems(bucketA),
        B: countBucketItems(bucketB),
        C: countBucketItems(bucketC),
      },
    },
  };
}

/**
 * Splits the "Likely Questions" section into { question, answer } pairs.
 * Handles story briefs (`1. **Q: "..."**`) and bug briefs (`1. **Q: *"..."***`).
 */
function parseQaPairs(qaSection = '') {
  if (!qaSection) return [];
  const lines = qaSection.split(/\r?\n/);
  const pairs = [];
  let current = null;
  const stripMd = (s) => s.replace(/\*+/g, '').trim();

  for (const line of lines) {
    const q = line.match(/^\s*\d+\.\s+\*\*Q:\s*(.+)$/);
    if (q) {
      if (current) pairs.push(current);
      current = { question: stripMd(q[1]).replace(/^["“]|["”]$/g, ''), answerLines: [] };
      continue;
    }
    if (current) current.answerLines.push(line);
  }
  if (current) pairs.push(current);

  return pairs.map((p) => ({
    question: p.question,
    answer: p.answerLines
      .join('\n')
      .replace(/^\s*-\s*\*\*Your Answer\*\*:\s*/m, '')
      .trim(),
  }));
}

/** Counts top-level bullets in a bucket; a lone "None ..." bullet counts as zero. */
function countBucketItems(bucketText = '') {
  const items = bucketText.split(/\r?\n/).filter((l) => /^[-*]\s+/.test(l));
  if (items.length === 0) return 0;
  if (items.length === 1 && /^[-*]\s+\**None\b/i.test(items[0])) return 0;
  return items.length;
}

/**
 * Computes the next recommended Slash command & explanation based on workflowStage
 */
const STAGE_ORDER = [
  'REFINING',
  'BLOCKED_ON_PO',
  'READY_FOR_TECH_SPEC',
  'READY_TO_IMPLEMENT',
  'IN_REVIEW',
  'DONE',
];

/** Prerequisite tickets from `dependsOn` whose stage is not yet IN_REVIEW or DONE (read from their manifests). */
function unmetDependencies(manifest) {
  const deps = Array.isArray(manifest.dependsOn) ? manifest.dependsOn : [];
  return deps.filter((depId) => {
    try {
      const dep = JSON.parse(fs.readFileSync(path.join(SCRATCH_WORK_DIR, depId, 'manifest.json'), 'utf8'));
      return !['IN_REVIEW', 'DONE'].includes(dep.workflowStage);
    } catch {
      return true; // no local manifest means we cannot confirm it is built
    }
  });
}

function getRecommendedAction(manifest) {
  const action = computeRecommendedAction(manifest);
  const idx = STAGE_ORDER.indexOf(manifest.workflowStage);
  return {
    ...action,
    stageIndex: idx >= 0 ? idx : 0,
    stageCount: STAGE_ORDER.length,
    frontierEscalationRecommended: Boolean(manifest.frontierEscalationRecommended),
    frontierEscalationReason: manifest.frontierEscalationReason || null,
  };
}

function computeRecommendedAction(manifest) {
  const id = manifest.ticketId;
  const isBug = (manifest.ticketType || 'STORY') === 'BUG';
  if (manifest.jiraSync?.stale === true) {
    return {
      slashCommand: `/sync-ticket ${id}`,
      secondaryCommand: `/teach-me ${id}`,
      model: manifest.recommendedModel || 'Tier Standard',
      label: 'Jira story updated: review changes and sync docs',
      guidance:
        'New Jira comments or edits were found. Open the notification bell to review them, then run /sync-ticket before the next step.',
    };
  }
  switch (manifest.workflowStage) {
    case 'REFINING':
      if (isBug) {
        return {
          slashCommand: `/triage-bug ${id}`,
          secondaryCommand: `/teach-me ${id}`,
          model: manifest.recommendedModel || 'Tier Standard',
          label: 'Triage bug, trace RCA & draft fix plan',
          guidance:
            'Run /triage-bug in Agent Chat to classify the bug, score Severity vs. Priority, trace Probable RCA, and draft a surgical Fix Plan.',
        };
      }
      return {
        slashCommand: `/refine-story ${id}`,
        secondaryCommand: `/teach-me ${id}`,
        model: manifest.recommendedModel || 'Tier Standard',
        label: 'Refine story & draft PO questions',
        guidance: 'Run /refine-story in Agent Chat to analyze requirements and generate PO questions.',
      };
    case 'BLOCKED_ON_PO':
      return {
        // Build against a fallback only when a real spec exists. Otherwise write the spec first.
        // /implement-ticket asks about the RED requirements itself, so the command carries no pre-approval.
        slashCommand:
          manifest.workingFallbackAvailable && manifest.devStoryPoints
            ? `/implement-ticket ${id}`
            : `/technical-analysis ${id}`,
        secondaryCommand: `/teach-me ${id}`,
        model: manifest.frontierEscalationRecommended
          ? 'Largest available model'
          : manifest.recommendedModel || 'Tier Standard',
        label:
          manifest.workingFallbackAvailable && manifest.devStoryPoints
            ? 'Awaiting PO reply (fallback spec ready to build)'
            : manifest.workingFallbackAvailable
              ? 'Awaiting PO reply (write the tech spec on the fallback first)'
              : 'Awaiting PO reply on open questions',
        guidance:
          'Copy the PO Questions block into Jira or Slack, or proceed using the documented fallback.',
      };
    case 'READY_FOR_TECH_SPEC':
      return {
        slashCommand: `/technical-analysis ${id}`,
        secondaryCommand: `/teach-me ${id}`,
        model: manifest.recommendedModel || 'Tier Standard',
        label: 'Write Jira Technical Analysis',
        guidance: 'Generate the 9-Point Technical Analysis ready to paste into Jira.',
      };
    case 'READY_TO_IMPLEMENT':
      return {
        slashCommand: `/implement-ticket ${id}`,
        secondaryCommand: `/senior-review ${id}`,
        model: manifest.frontierEscalationRecommended
          ? 'Largest available model'
          : manifest.recommendedModel || 'Tier Standard',
        label: 'Implement ticket changes',
        guidance: (() => {
          const unmet = unmetDependencies(manifest);
          const base = 'Run unit tests and implement the code changes for this story.';
          return unmet.length
            ? `${base} Prerequisite stories not yet finished: ${unmet.join(', ')}. Confirm the branch base before you start.`
            : base;
        })(),
      };
    case 'IN_REVIEW':
      return {
        slashCommand: `/senior-review ${id}`,
        secondaryCommand: `/stow-knowledge ${id}`,
        model: 'Tier Deep',
        label: 'Review local diff',
        guidance: 'Audit local git changes for regressions and multi-storefront impact before committing.',
      };
    case 'DONE':
    default:
      return {
        slashCommand: manifest.wikiStowed ? `/bearings` : `/stow-knowledge ${id}`,
        secondaryCommand: `/wiki-lint`,
        model: 'Tier Standard',
        label: manifest.wikiStowed ? 'Complete' : 'Save notes to Knowledge Base',
        guidance: manifest.wikiStowed
          ? 'Ticket is complete and documented.'
          : 'Run /stow-knowledge to save new architectural notes from this ticket into .wiki/.',
      };
  }
}

// ---------------------------------------------------------------------------
// Ticket Data Loaders & Mutators
// ---------------------------------------------------------------------------

async function readSafeText(filePath) {
  try {
    return await fsp.readFile(filePath, 'utf8');
  } catch {
    return '';
  }
}

const VALID_TICKET_TYPES = new Set(['STORY', 'BUG', 'EPIC', 'TASK']);

/**
 * Infers ticketType for manifests that predate the field, preferring brief.md cues.
 */
function normalizeTicketType(manifest, briefMarkdown = '') {
  const existing = String(manifest.ticketType || '').toUpperCase();
  if (VALID_TICKET_TYPES.has(existing)) {
    return existing;
  }

  const briefLower = briefMarkdown.toLowerCase();
  if (
    /\bis a bug\b/.test(briefLower) ||
    /\|\s*\*\*type\*\*:\s*bug\b/i.test(briefMarkdown) ||
    /\*\*type\*\*:\s*`?bug`?/i.test(briefMarkdown)
  ) {
    return 'BUG';
  }
  if (
    /\|\s*\*\*type\*\*:\s*releasable feature\b/i.test(briefMarkdown) ||
    /\bparent of\b/i.test(briefMarkdown) ||
    /\bepic-level\b/i.test(briefLower) ||
    (!manifest.parentEpicId && /15 child stories|child stories \(BS-/i.test(briefMarkdown))
  ) {
    return 'EPIC';
  }
  if (/\bis a task\b/.test(briefLower) || /\|\s*\*\*type\*\*:\s*task\b/i.test(briefMarkdown)) {
    return 'TASK';
  }
  return 'STORY';
}

// Matches .wiki/INDEX.md. The older c95612fb snapshot was retired because two of its claims were wrong.
const DEFAULT_VERIFIED_COMMIT = 'dev @ 0a068e281f008dd6860dc5165d2b8417fcaded02';

const ARTIFACT_TEMPLATES = {
  jiraTechAnalysis: 'jira-tech-analysis.template.md',
  agentTechSpec: 'agent-tech-spec.template.md',
  prAndQaHandover: 'pr-and-qa-handover.template.md',
};

/** Fills the scaffold placeholders of a template from a ticket manifest. */
function fillTemplate(tpl = '', manifest = {}) {
  const title = manifest.title || 'Untitled Story';
  return tpl
    .replace(/<TICKET-ID>/g, manifest.ticketId || '')
    .replace(/<EPIC-ID>/g, manifest.parentEpicId || 'BS-3798')
    .replace(/<Story Title>/g, title)
    .replace(/<repo>/g, (manifest.targetRepositories || []).join(', '))
    .replace(/<branch>/g, 'dev')
    .replace(/<commit-sha>/g, '0a068e281f008dd6860dc5165d2b8417fcaded02')
    .replace(/YYYY-MM-DD/g, new Date().toISOString().slice(0, 10))
    .replace(/<short-kebab-slug>/g, title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40));
}

async function loadTicket(ticketId, includeFullArtifacts = false) {
  const ticketDir = path.join(SCRATCH_WORK_DIR, ticketId);
  const manifestPath = path.join(ticketDir, 'manifest.json');
  const rawManifest = await readSafeText(manifestPath);
  if (!rawManifest) return null;

  const manifest = JSON.parse(rawManifest);
  const brief = await readSafeText(path.join(ticketDir, 'brief.md'));
  const poQuestions = await readSafeText(path.join(ticketDir, 'po-questions.md'));
  const jiraTechAnalysis = await readSafeText(path.join(ticketDir, 'jira-tech-analysis.md'));
  const agentTechSpec = await readSafeText(path.join(ticketDir, 'agent-tech-spec.md'));
  const prAndQaHandover = await readSafeText(path.join(ticketDir, 'pr-and-qa-handover.md'));

  manifest.ticketType = normalizeTicketType(manifest, brief);

  const copyBlocks = extractCopyBlocks({
    poQuestions,
    jiraTechAnalysis,
    agentTechSpec,
    prAndQaHandover,
  });
  const briefStructured = parseBriefSections(brief);
  const recommendedAction = getRecommendedAction(manifest);

  const result = {
    manifest,
    copyBlocks,
    briefStructured,
    recommendedAction,
  };

  if (includeFullArtifacts) {
    result.rawArtifacts = {
      brief,
      poQuestions,
      jiraTechAnalysis,
      agentTechSpec,
      prAndQaHandover,
    };
    // Templates for artifacts that no skill has generated yet, so the editor can still start from one.
    result.templateArtifacts = {};
    for (const [key, file] of Object.entries(ARTIFACT_TEMPLATES)) {
      if (!result.rawArtifacts[key]) {
        result.templateArtifacts[key] = fillTemplate(await readSafeText(path.join(TEMPLATES_DIR, file)), manifest);
      }
    }
  }

  return result;
}

async function listAllTickets() {
  try {
    const entries = await fsp.readdir(SCRATCH_WORK_DIR, { withFileTypes: true });
    const ticketDirs = entries
      .filter((e) => e.isDirectory() && !e.name.startsWith('_'))
      .map((e) => e.name)
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

    const tickets = [];
    for (const id of ticketDirs) {
      const t = await loadTicket(id, true);
      if (t) tickets.push(t);
    }
    return tickets;
  } catch {
    return [];
  }
}

const UML_LAYER_LABELS = {
  'entry-points': 'Entry Points & Layout',
  'page-form': 'Test Ride Page & Form',
  'composables-services': 'Store Finder & Config Composables',
  integrations: 'Server Middleware & Bloomreach Engage',
  'analytics-config': 'Analytics & Multi-Market Config',
};

function inferUmlLayerFromText(text = '') {
  const lower = String(text).toLowerCase();
  if (/gtm|datalayer|analytics|bloomreach.*config|vsf config|i18n|copy key/.test(lower)) {
    return 'analytics-config';
  }
  if (/email|engage|transactional|testRideService|middleware|lambda|campaign/.test(lower)) {
    return 'integrations';
  }
  if (/useStoreFinder|useRandem|getFilteredStores|composable|helper|nearby|store feed/.test(lower)) {
    return 'composables-services';
  }
  if (/sticky|bar|article|pdp|product\.vue|layout|entry point|card/.test(lower)) {
    return 'entry-points';
  }
  if (/form|route|page|confirmation|contact|model|location|map/.test(lower)) {
    return 'page-form';
  }
  return 'page-form';
}

function statusColorFromManifest(manifest) {
  const reqs = manifest?.requirementsSummary || {};
  if (Number(reqs.red || 0) > 0) return 'RED';
  if (Number(reqs.green || 0) > 0 || Number(reqs.total || 0) > 0) return 'GREEN';
  return 'UNKNOWN';
}

function matrixRowToRoadmapEntry(row, index) {
  const ticketId = String(row.id || '')
    .replace(/\*\*/g, '')
    .trim()
    .toUpperCase();
  if (!/^BS-\d+$/.test(ticketId)) return null;
  const blast = `${row.blastRadius || ''} ${row.requestedBehavior || ''}`;
  return {
    ticketId,
    title: String(row.requestedBehavior || ticketId).slice(0, 120),
    implementationOrder: index + 1,
    implementationPhase: 'From Epic Brief Matrix',
    dependsOn: [],
    umlLayer: inferUmlLayerFromText(blast),
    statusColor: row.statusColor === 'RED' ? 'RED' : row.statusColor === 'GREEN' ? 'GREEN' : 'UNKNOWN',
    workingFallback: row.workingFallback || '',
    requestedBehavior: row.requestedBehavior || '',
    technicalFeasibility: row.technicalFeasibility || '',
  };
}

/**
 * Builds a complete Epic hierarchy for every Epic (or parentEpicId group),
 * merging epicRoadmap, brief.md matrix rows, and scaffolded child manifests.
 * Generic for any future Epic — not hardcoded to BS-3798.
 */
function buildEpicHierarchies(tickets = []) {
  const byId = new Map();
  for (const t of tickets) {
    byId.set(t.manifest.ticketId, t);
  }

  const epicIds = new Set();
  for (const t of tickets) {
    const m = t.manifest;
    if (m.ticketType === 'EPIC') epicIds.add(m.ticketId);
    if (m.parentEpicId) epicIds.add(m.parentEpicId);
  }

  const hierarchies = {};

  for (const epicId of [...epicIds].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))) {
    const epicTicket = byId.get(epicId) || null;
    const epicManifest = epicTicket?.manifest || null;
    const matrixRows = epicTicket?.briefStructured?.matrixRows || [];

    const roadmapById = new Map();

    // Tier 1: explicit epicRoadmap on the Epic manifest
    const roadmap = Array.isArray(epicManifest?.epicRoadmap) ? epicManifest.epicRoadmap : [];
    for (const entry of roadmap) {
      const id = String(entry.ticketId || '').toUpperCase();
      if (!/^BS-\d+$/.test(id)) continue;
      roadmapById.set(id, {
        ticketId: id,
        title: entry.title || id,
        implementationOrder: Number(entry.implementationOrder) || roadmapById.size + 1,
        implementationPhase: entry.implementationPhase || 'Unphased',
        dependsOn: Array.isArray(entry.dependsOn) ? entry.dependsOn.map((d) => String(d).toUpperCase()) : [],
        umlLayer: entry.umlLayer || inferUmlLayerFromText(entry.title || ''),
        statusColor: entry.statusColor || 'UNKNOWN',
        workingFallback: '',
        requestedBehavior: '',
        technicalFeasibility: '',
      });
    }

    // Tier 2: brief.md feasibility matrix rows (fill gaps / enrich titles)
    matrixRows.forEach((row, index) => {
      const entry = matrixRowToRoadmapEntry(row, index);
      if (!entry) return;
      const existing = roadmapById.get(entry.ticketId);
      if (existing) {
        if (!existing.requestedBehavior) existing.requestedBehavior = entry.requestedBehavior;
        if (!existing.workingFallback) existing.workingFallback = entry.workingFallback;
        if (!existing.technicalFeasibility) existing.technicalFeasibility = entry.technicalFeasibility;
        if (existing.statusColor === 'UNKNOWN' && entry.statusColor !== 'UNKNOWN') {
          existing.statusColor = entry.statusColor;
        }
        if (existing.title === existing.ticketId && entry.title) existing.title = entry.title;
      } else {
        roadmapById.set(entry.ticketId, entry);
      }
    });

    // Tier 3: scaffolded children with parentEpicId
    for (const t of tickets) {
      const m = t.manifest;
      if (m.parentEpicId !== epicId) continue;
      const existing = roadmapById.get(m.ticketId);
      if (existing) {
        existing.title = m.title || existing.title;
        if (m.implementationOrder != null) existing.implementationOrder = Number(m.implementationOrder);
        if (m.implementationPhase) existing.implementationPhase = m.implementationPhase;
        if (Array.isArray(m.dependsOn) && m.dependsOn.length) {
          existing.dependsOn = m.dependsOn.map((d) => String(d).toUpperCase());
        }
        if (m.umlLayer) existing.umlLayer = m.umlLayer;
        existing.statusColor = statusColorFromManifest(m);
      } else {
        roadmapById.set(m.ticketId, {
          ticketId: m.ticketId,
          title: m.title,
          implementationOrder: m.implementationOrder != null ? Number(m.implementationOrder) : 999,
          implementationPhase: m.implementationPhase || 'Unphased',
          dependsOn: Array.isArray(m.dependsOn) ? m.dependsOn.map((d) => String(d).toUpperCase()) : [],
          umlLayer: m.umlLayer || inferUmlLayerFromText(m.title),
          statusColor: statusColorFromManifest(m),
          workingFallback: '',
          requestedBehavior: '',
          technicalFeasibility: '',
        });
      }
    }

    const children = [...roadmapById.values()]
      .map((entry) => {
        const childTicket = byId.get(entry.ticketId) || null;
        const childManifest = childTicket?.manifest || null;
        const scaffolded = Boolean(childTicket);
        const statusColor = scaffolded
          ? statusColorFromManifest(childManifest)
          : entry.statusColor || 'UNKNOWN';
        const matrixFromEpic = matrixRows.find(
          (r) =>
            String(r.id || '')
              .replace(/\*\*/g, '')
              .trim()
              .toUpperCase() === entry.ticketId
        );

        return {
          ticketId: entry.ticketId,
          title: childManifest?.title || entry.title,
          parentEpicId: epicId,
          scaffolded,
          workflowStage: childManifest?.workflowStage || null,
          ticketType: childManifest?.ticketType || 'STORY',
          openPoQuestionsCount: childManifest?.openPoQuestionsCount ?? 0,
          jiraStale: childManifest?.jiraSync?.stale === true,
          requirementsSummary: childManifest?.requirementsSummary || { total: 0, green: 0, red: 0 },
          implementationOrder: Number(entry.implementationOrder) || 999,
          implementationPhase: entry.implementationPhase || 'Unphased',
          dependsOn: entry.dependsOn || [],
          umlLayer: entry.umlLayer || 'page-form',
          umlLayerLabel: UML_LAYER_LABELS[entry.umlLayer] || UML_LAYER_LABELS['page-form'],
          statusColor,
          jiraUrl: childManifest?.jiraUrl || `https://brompton.atlassian.net/browse/${entry.ticketId}`,
          bugTriage: childManifest?.bugTriage || null,
          devStoryPoints: childManifest?.devStoryPoints || null,
          requestedBehavior: entry.requestedBehavior || matrixFromEpic?.requestedBehavior || '',
          workingFallback: entry.workingFallback || matrixFromEpic?.workingFallback || '',
          technicalFeasibility: entry.technicalFeasibility || matrixFromEpic?.technicalFeasibility || '',
          codebaseReality: matrixFromEpic?.codebaseReality || '',
        };
      })
      .sort((a, b) => {
        if (a.implementationOrder !== b.implementationOrder) {
          return a.implementationOrder - b.implementationOrder;
        }
        return a.ticketId.localeCompare(b.ticketId, undefined, { numeric: true });
      });

    const phases = [];
    const phaseMap = new Map();
    for (const child of children) {
      const phaseName = child.implementationPhase || 'Unphased';
      if (!phaseMap.has(phaseName)) {
        const phase = { name: phaseName, stories: [] };
        phaseMap.set(phaseName, phase);
        phases.push(phase);
      }
      phaseMap.get(phaseName).stories.push(child.ticketId);
    }

    const umlPackages = Object.entries(UML_LAYER_LABELS).map(([key, label]) => ({
      key,
      label,
      stereotype: key === 'integrations' ? 'integration' : key === 'composables-services' ? 'service' : 'component',
      stories: children.filter((c) => c.umlLayer === key).map((c) => c.ticketId),
    }));

    const scaffoldedCount = children.filter((c) => c.scaffolded).length;
    const greenCount = children.filter((c) => c.statusColor === 'GREEN').length;
    const redCount = children.filter((c) => c.statusColor === 'RED').length;
    const estimatedDevSpTotal = children.reduce((sum, c) => {
      const total = c.devStoryPoints?.total;
      return sum + (typeof total === 'number' ? total : 0);
    }, 0);

    hierarchies[epicId] = {
      epicId,
      title: epicManifest?.title || epicId,
      ticketType: epicManifest?.ticketType || 'EPIC',
      scaffolded: Boolean(epicTicket),
      workflowStage: epicManifest?.workflowStage || null,
      jiraUrl: epicManifest?.jiraUrl || `https://brompton.atlassian.net/browse/${epicId}`,
      openPoQuestionsCount: epicManifest?.openPoQuestionsCount ?? 0,
      requirementsSummary: epicManifest?.requirementsSummary || {
        total: children.length,
        green: greenCount,
        red: redCount,
      },
      estimatedDevSpTotal,
      children,
      phases,
      umlPackages,
      progress: {
        total: children.length,
        scaffolded: scaffoldedCount,
        green: greenCount,
        red: redCount,
      },
    };
  }

  return hierarchies;
}

// ---------------------------------------------------------------------------
// 3-Layer Wiki & Layer 3 Health Loaders
// ---------------------------------------------------------------------------

async function walkMarkdownFiles(dir, baseDir = dir) {
  const results = [];
  try {
    const entries = await fsp.readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        const sub = await walkMarkdownFiles(fullPath, baseDir);
        results.push(...sub);
      } else if (entry.isFile() && (entry.name.endsWith('.md') || entry.name.endsWith('.mdc'))) {
        const relPath = path.relative(baseDir, fullPath).replace(/\\/g, '/');
        const content = await readSafeText(fullPath);
        const stat = await fsp.stat(fullPath);
        const lines = content.split(/\r?\n/);
        const headingLine = lines.find((l) => l.startsWith('# ')) || entry.name;
        const title = headingLine.replace(/^#+\s*/, '').trim();
        results.push({
          name: entry.name,
          relPath,
          title,
          lineCount: lines.length,
          lastModified: stat.mtime.toISOString(),
          content,
        });
      }
    }
  } catch {
    // ignore missing dir
  }
  return results;
}

function parseWikiLogEntries(logMarkdown = '') {
  const entries = [];
  const regex = /^##\s+\[([^\]]+)\]\s+([a-zA-Z0-9_-]+)\s+\|\s+(.+)$/gm;
  const matches = [...logMarkdown.matchAll(regex)];
  for (let i = 0; i < matches.length; i++) {
    const m = matches[i];
    const startIdx = m.index + m[0].length;
    const endIdx = i + 1 < matches.length ? matches[i + 1].index : logMarkdown.length;
    const body = logMarkdown
      .slice(startIdx, endIdx)
      .replace(/^---+\s*$/gm, '')
      .trim();
    entries.push({
      date: m[1].trim(),
      operation: m[2].trim(),
      title: m[3].trim(),
      body,
    });
  }
  return entries;
}

async function loadWikiAndLayer3Health() {
  const wikiFilesRaw = await walkMarkdownFiles(WIKI_DIR, WIKI_DIR);
  const wikiFiles = wikiFilesRaw.map((f) => {
    const parts = f.relPath.split('/');
    let category = 'root';
    if (f.relPath === 'INDEX.md') category = 'index';
    else if (f.relPath === 'LOG.md') category = 'log';
    else if (parts.length > 1) category = parts[0];

    const immutable = category === 'raw';
    return {
      name: f.name,
      relPath: `.wiki/${f.relPath}`,
      wikiRelPath: f.relPath,
      category,
      immutable,
      title: f.title,
      lineCount: f.lineCount,
      lastModified: f.lastModified,
      preview: f.content
        .split(/\r?\n/)
        .filter((l) => l.trim() && !l.startsWith('#') && !l.startsWith('>'))
        .slice(0, 2)
        .join(' ')
        .slice(0, 200),
    };
  });

  const logFile = wikiFilesRaw.find((f) => f.relPath === 'LOG.md');
  const logEntries = logFile ? parseWikiLogEntries(logFile.content) : [];

  // Layer 3 Rules (.cursor/rules/*.mdc) — 75-line anti-bloat cap
  const rulesDir = path.join(CURSOR_DIR, 'rules');
  const ruleFilesRaw = await walkMarkdownFiles(rulesDir, WORKSPACE_ROOT);
  const rules = ruleFilesRaw.map((r) => {
    const maxLines = 75;
    let status = 'GREEN';
    if (r.lineCount > maxLines) status = 'RED';
    else if (r.lineCount >= 66) status = 'WARN';
    return {
      name: r.name,
      relPath: r.relPath,
      title: r.title,
      lineCount: r.lineCount,
      maxLines,
      remainingLines: maxLines - r.lineCount,
      utilizationPct: Math.min(100, Math.round((r.lineCount / maxLines) * 100)),
      status,
      content: r.content,
    };
  });

  // Layer 3 Agents (.cursor/agents/*.md)
  const agentsDir = path.join(CURSOR_DIR, 'agents');
  const agentFilesRaw = await walkMarkdownFiles(agentsDir, WORKSPACE_ROOT);
  const agents = agentFilesRaw.map((a) => {
    const descMatch = a.content.match(/description:\s*(.+)/);
    return {
      name: a.name.replace(/\.md$/, ''),
      relPath: a.relPath,
      lineCount: a.lineCount,
      description: descMatch ? descMatch[1].trim() : a.title,
    };
  });

  // Check runtime hook installation & local repo presence
  const activeHooksPath = path.join(CURSOR_DIR, 'hooks.json');
  const stagedHooksPath = path.join(WORKSPACE_ROOT, 'scripts', 'hooks', 'hooks.json');
  const hooksInstalled = fs.existsSync(activeHooksPath);
  const hooksStaged = fs.existsSync(stagedHooksPath);

  const repos = ['brompton-vsf', 'brompton-cornerstone', 'brompton-integrations'].map((repoName) => {
    const repoPath = path.join(WORKSPACE_ROOT, repoName);
    const parentRepoPath = path.resolve(WORKSPACE_ROOT, '..', repoName);
    const existsInRoot = fs.existsSync(repoPath);
    const existsInParent = fs.existsSync(parentRepoPath);
    return {
      name: repoName,
      present: existsInRoot || existsInParent,
      location: existsInRoot ? `./${repoName}` : existsInParent ? `../${repoName}` : 'Not mounted yet (Wiki Baseline Active)',
    };
  });

  return {
    wiki: {
      files: wikiFiles,
      logEntries,
    },
    layer3: {
      rules,
      agents,
      skills: SKILL_CATALOG,
      hooks: {
        installed: hooksInstalled,
        staged: hooksStaged,
        installCommand: '.\\scripts\\setup-workspace.ps1',
      },
      repos,
    },
  };
}

// ---------------------------------------------------------------------------
// Full-Text Search Across Tickets & Wiki
// ---------------------------------------------------------------------------

async function searchWorkspace(query = '') {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  const matches = [];
  const wikiFiles = await walkMarkdownFiles(WIKI_DIR, WORKSPACE_ROOT);
  const ticketFiles = await walkMarkdownFiles(SCRATCH_WORK_DIR, WORKSPACE_ROOT);
  const ruleFiles = await walkMarkdownFiles(path.join(CURSOR_DIR, 'rules'), WORKSPACE_ROOT);

  const allFiles = [
    ...ticketFiles.filter((f) => !/[\\/]_[^\\/]*/.test(f.relPath.replace(/^.*\.scratch[\\/]work/, ''))),
    ...wikiFiles,
    ...ruleFiles,
  ];

  for (const file of allFiles) {
    const lines = file.content.split(/\r?\n/);
    const lineHits = [];
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].toLowerCase().includes(q)) {
        lineHits.push({
          lineNumber: i + 1,
          text: lines[i].trim().slice(0, 220),
        });
        if (lineHits.length >= 4) break;
      }
    }
    if (lineHits.length > 0 || file.title.toLowerCase().includes(q)) {
      matches.push({
        relPath: file.relPath,
        title: file.title,
        lineHits,
      });
    }
  }
  return matches.slice(0, 30);
}

// ---------------------------------------------------------------------------
// New Ticket Workspace Scaffolder
// ---------------------------------------------------------------------------

async function scaffoldNewTicket(payload) {
  const ticketId = String(payload.ticketId || '').trim().toUpperCase();
  if (!/^BS-\d+$/.test(ticketId)) {
    throw new Error('Ticket ID must match BS-<number> (for example, BS-3801).');
  }

  const ticketDir = path.join(SCRATCH_WORK_DIR, ticketId);
  if (fs.existsSync(ticketDir)) {
    throw new Error(`Ticket folder .scratch/work/${ticketId} already exists.`);
  }

  const parentEpicId = payload.parentEpicId ? String(payload.parentEpicId).trim().toUpperCase() : null;
  const title = String(payload.title || 'Untitled Story').trim();
  const ticketTypeRaw = String(payload.ticketType || 'STORY').trim().toUpperCase();
  const ticketType = VALID_TICKET_TYPES.has(ticketTypeRaw) ? ticketTypeRaw : 'STORY';
  const targetRepositories = Array.isArray(payload.targetRepositories) && payload.targetRepositories.length > 0
    ? payload.targetRepositories
    : ['brompton-vsf'];
  const recommendedModel = payload.recommendedModel || 'Tier Standard';
  const today = new Date().toISOString().slice(0, 10);
  const verifiedCommit = payload.verifiedCommit || DEFAULT_VERIFIED_COMMIT;

  await fsp.mkdir(ticketDir, { recursive: true });

  const isBug = ticketType === 'BUG';
  const implementationOrder =
    payload.implementationOrder != null && payload.implementationOrder !== ''
      ? Number(payload.implementationOrder)
      : null;
  const implementationPhase = payload.implementationPhase
    ? String(payload.implementationPhase).trim()
    : null;
  const dependsOn = Array.isArray(payload.dependsOn)
    ? payload.dependsOn.map((d) => String(d).trim().toUpperCase()).filter((d) => /^BS-\d+$/.test(d))
    : [];
  const umlLayer = payload.umlLayer ? String(payload.umlLayer).trim() : null;
  const epicRoadmap = Array.isArray(payload.epicRoadmap) ? payload.epicRoadmap : ticketType === 'EPIC' ? [] : undefined;

  const manifest = {
    ticketId,
    parentEpicId: parentEpicId || null,
    title,
    jiraUrl: `https://brompton.atlassian.net/browse/${ticketId}`,
    ticketType,
    workflowStage: 'REFINING',
    recommendedModel,
    frontierEscalationRecommended: targetRepositories.length > 1,
    frontierEscalationReason:
      targetRepositories.length > 1
        ? `Cross-repository ${isBug ? 'bug' : 'story'} spanning ${targetRepositories.join(', ')}`
        : null,
    targetRepositories,
    verifiedCommit,
    requirementsSummary: {
      total: Number(payload.totalRequirements ?? 0),
      green: 0,
      red: 0,
    },
    openPoQuestionsCount: 0,
    workingFallbackAvailable: false, // /refine-story or /triage-bug sets this when it documents a fallback
    wikiStowed: false,
    implementationOrder,
    implementationPhase,
    dependsOn,
    umlLayer,
    bugTriage: isBug
      ? {
          failureCategory: 'UNKNOWN',
          defectType: 'UNKNOWN',
          severity: 'UNKNOWN',
          priority: 'UNKNOWN',
          rcaConfidence: 'LOW',
          disposition: 'Await QA/PO Clarification',
          duplicateOf: null,
        }
      : null,
    devStoryPoints: null,
    lastUpdated: today,
    artifacts: {
      brief: `.scratch/work/${ticketId}/brief.md`,
      poQuestions: `.scratch/work/${ticketId}/po-questions.md`,
      jiraTechAnalysis: null,
      agentTechSpec: null,
      prAndQaHandover: null,
    },
  };
  if (epicRoadmap !== undefined) {
    manifest.epicRoadmap = epicRoadmap;
  }

  // Only the refinement artifacts are written now. The tech spec, Jira analysis, and handover
  // are created by /technical-analysis and /implement-ticket. Until then the editor loads the
  // template on demand (see templateArtifacts in loadTicket), so a scaffold never looks like a finished spec.
  const briefTemplateName = isBug ? 'bug-brief.template.md' : 'brief.template.md';
  const briefTpl = await readSafeText(path.join(TEMPLATES_DIR, briefTemplateName));
  const poTpl = await readSafeText(path.join(TEMPLATES_DIR, 'po-questions.template.md'));

  await fsp.writeFile(path.join(ticketDir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');
  await fsp.writeFile(path.join(ticketDir, 'brief.md'), fillTemplate(briefTpl, manifest), 'utf8');
  await fsp.writeFile(path.join(ticketDir, 'po-questions.md'), fillTemplate(poTpl, manifest), 'utf8');

  return await loadTicket(ticketId, true);
}

// ---------------------------------------------------------------------------
// Agent Squad & World-Zone Engine
// One shared state model feeds the dashboard Companion Pod today and the
// 3D Isometric World page later. State lives in .scratch/agent-sessions.json.
// ---------------------------------------------------------------------------

const AGENT_STORE_PATH = path.join(WORKSPACE_ROOT, '.scratch', 'agent-sessions.json');
const AGENT_IDLE_AFTER_MS = 45_000;
const AGENT_CELEBRATE_MS = 8_000;
const MAX_AGENTS = 8;
const PRIMARY_AGENT_ID = 'agent-lead';

const WORLD_ZONES = [
  { id: 'refinement-studio', label: 'Refinement Studio', defaultRole: 'ba-refinement-analyst', description: 'Refining stories and triaging bugs (brief.md, po-questions.md).' },
  { id: 'codebase-vault', label: 'Codebase Vault', defaultRole: 'codebase-navigator', description: 'Reading the repositories and walking through code.' },
  { id: 'spec-forge', label: 'Spec Forge', defaultRole: 'lead-liaison', description: 'Writing Technical Analysis and agent specs.' },
  { id: 'test-arena', label: 'Test & Review Arena', defaultRole: 'blast-radius-auditor', description: 'Implementing, testing, and reviewing changes.' },
  { id: 'wiki-library', label: 'Wiki Library', defaultRole: 'wiki-cartographer', description: 'Saving knowledge into .wiki/ and linting it.' },
  { id: 'idle-lounge', label: 'Standby Dock', defaultRole: 'lead-liaison', description: 'Waiting for the next task.' },
];

const AGENT_ROLES = [
  { id: 'lead-liaison', label: 'Lead Liaison', shortName: 'Liaison', accent: '#3b82f6', prop: 'blueprint-cube' },
  { id: 'ba-refinement-analyst', label: 'BA Refinement Analyst', shortName: 'Analyst', accent: '#f59e0b', prop: 'holo-clipboard' },
  { id: 'codebase-navigator', label: 'Codebase Navigator', shortName: 'Navigator', accent: '#06b6d4', prop: 'scanner-loupe' },
  { id: 'blast-radius-auditor', label: 'Blast-Radius Auditor', shortName: 'Auditor', accent: '#10b981', prop: 'hex-shield' },
  { id: 'wiki-cartographer', label: 'Wiki Cartographer', shortName: 'Cartographer', accent: '#a855f7', prop: 'knowledge-tome' },
  { id: 'colleague-teacher', label: 'Colleague Teacher', shortName: 'Teacher', accent: '#14b8a6', prop: 'holo-pointer' },
];

// Which zone, animation state, and bot role each slash skill maps to.
const SKILL_AGENT_PROFILE = {
  'refine-story': { zone: 'refinement-studio', state: 'refining', role: 'ba-refinement-analyst', needsTicket: true },
  'triage-bug': { zone: 'refinement-studio', state: 'refining', role: 'ba-refinement-analyst', needsTicket: true },
  'sync-ticket': { zone: 'refinement-studio', state: 'scanning', role: 'ba-refinement-analyst', needsTicket: true },
  'teach-me': { zone: 'codebase-vault', state: 'scanning', role: 'colleague-teacher', needsTicket: true },
  'extract-architecture': { zone: 'codebase-vault', state: 'scanning', role: 'codebase-navigator', needsTicket: false },
  'technical-analysis': { zone: 'spec-forge', state: 'coding', role: 'lead-liaison', needsTicket: true },
  'implement-ticket': { zone: 'test-arena', state: 'coding', role: 'blast-radius-auditor', needsTicket: true },
  'senior-review': { zone: 'test-arena', state: 'reviewing', role: 'blast-radius-auditor', needsTicket: true },
  'stow-knowledge': { zone: 'wiki-library', state: 'stowing', role: 'wiki-cartographer', needsTicket: true },
  'wiki-lint': { zone: 'wiki-library', state: 'stowing', role: 'wiki-cartographer', needsTicket: false },
  bearings: { zone: 'codebase-vault', state: 'scanning', role: 'lead-liaison', needsTicket: false },
  'evolve-workflow': { zone: 'spec-forge', state: 'reviewing', role: 'lead-liaison', needsTicket: false },
};

const ARTIFACT_ACTIVITY = {
  'brief.md': { zone: 'refinement-studio', state: 'refining' },
  'po-questions.md': { zone: 'refinement-studio', state: 'refining' },
  'jira-tech-analysis.md': { zone: 'spec-forge', state: 'coding' },
  'agent-tech-spec.md': { zone: 'spec-forge', state: 'coding' },
  'pr-and-qa-handover.md': { zone: 'test-arena', state: 'reviewing' },
};

const ACTIVITY_VERBS = {
  refining: 'Refining',
  scanning: 'Scanning',
  coding: 'Drafting',
  reviewing: 'Reviewing',
  stowing: 'Saving notes for',
  celebrating: 'Finished',
  blocked: 'Waiting on PO for',
  idle: 'Standing by',
};

let agentState = { agents: [] };
let agentSaveTimer = null;
let agentBroadcastTimer = null;
let lastWorkspaceEventAt = 0;
let jiraSyncDepth = 0;
let suppressAgentActivityUntil = 0;
const fileMtimeCache = new Map();
const RECENT_WRITE_WINDOW_MS = 5_000;

async function withJiraSyncGuard(fn) {
  jiraSyncDepth += 1;
  try {
    return await fn();
  } finally {
    jiraSyncDepth = Math.max(0, jiraSyncDepth - 1);
    suppressAgentActivityUntil = Date.now() + 750;
  }
}

async function isRealWorkspaceWrite(rel) {
  const fullPath = isSafeWorkspaceFile(rel);
  if (!fullPath) return false;
  try {
    const stat = await fsp.stat(fullPath);
    if (!stat.isFile()) return false;
    const prevMtime = fileMtimeCache.get(rel);
    fileMtimeCache.set(rel, stat.mtimeMs);
    if (prevMtime !== undefined && stat.mtimeMs === prevMtime) return false;
    if (Date.now() - stat.mtimeMs > RECENT_WRITE_WINDOW_MS) return false;
    return true;
  } catch {
    return false;
  }
}

function zoneById(id) {
  return WORLD_ZONES.find((z) => z.id === id) || WORLD_ZONES[WORLD_ZONES.length - 1];
}

function makePrimaryAgent() {
  const now = new Date().toISOString();
  return {
    id: PRIMARY_AGENT_ID,
    name: 'Brommie',
    role: 'lead-liaison',
    primary: true,
    ticketId: null,
    skillId: null,
    slashCommand: null,
    zone: 'idle-lounge',
    activityState: 'idle',
    message: 'Standing by. Watching the workspace for changes.',
    createdAt: now,
    updatedAt: now,
  };
}

function loadAgentState() {
  try {
    const parsed = JSON.parse(fs.readFileSync(AGENT_STORE_PATH, 'utf8'));
    if (Array.isArray(parsed.agents)) agentState = { agents: parsed.agents };
  } catch {
    agentState = { agents: [] };
  }
  if (!agentState.agents.some((a) => a.id === PRIMARY_AGENT_ID)) {
    agentState.agents.unshift(makePrimaryAgent());
  }
}

function saveAgentStateSoon() {
  if (agentSaveTimer) clearTimeout(agentSaveTimer);
  agentSaveTimer = setTimeout(async () => {
    try {
      await fsp.mkdir(path.dirname(AGENT_STORE_PATH), { recursive: true });
      await fsp.writeFile(AGENT_STORE_PATH, JSON.stringify(agentState, null, 2) + '\n', 'utf8');
    } catch {
      // Persistence is best effort; the live state still works from memory.
    }
  }, 300);
}

function getAgentState() {
  return {
    agents: agentState.agents,
    zones: WORLD_ZONES,
    roles: AGENT_ROLES,
    skills: Object.entries(SKILL_AGENT_PROFILE).map(([id, p]) => {
      const catalog = SKILL_CATALOG.find((s) => s.id === id);
      return { id, label: catalog?.label || id, slash: catalog?.slash || `/${id}`, needsTicket: p.needsTicket, zone: p.zone, role: p.role };
    }),
    maxAgents: MAX_AGENTS,
    idleAfterSeconds: AGENT_IDLE_AFTER_MS / 1000,
  };
}

function broadcastAgentState() {
  saveAgentStateSoon();
  if (agentBroadcastTimer) clearTimeout(agentBroadcastTimer);
  agentBroadcastTimer = setTimeout(() => {
    const payload = JSON.stringify({
      type: 'agent-state-updated',
      agentState: getAgentState(),
      timestamp: new Date().toISOString(),
    });
    for (const res of sseClients) res.write(`data: ${payload}\n\n`);
  }, 120);
}

function buildAgentMessage(state, ticketId, detail) {
  const verb = ACTIVITY_VERBS[state] || 'Working on';
  const target = ticketId || 'the workspace';
  return detail ? `${verb} ${target} — ${detail}` : `${verb} ${target}`;
}

/** Applies a zone, animation state, and message to one agent. Primary bot morphs to the zone's default role. */
function applyAgentActivity(agent, { zone, state, ticketId, detail }) {
  agent.zone = zone;
  agent.activityState = state;
  if (ticketId !== undefined) {
    if (agent.primary) agent.ticketId = ticketId || null;
    else if (ticketId) agent.ticketId = ticketId;
  }
  if (agent.primary) agent.role = zoneById(zone).defaultRole;
  agent.message = buildAgentMessage(state, agent.ticketId, detail);
  agent.updatedAt = new Date().toISOString();
}

/**
 * Turns a changed workspace path into an agent update.
 * `rel` is workspace-relative with forward slashes, for example `.scratch/work/BS-3799/brief.md`.
 */
async function classifyWorkspaceActivity(rel) {
  if (jiraSyncDepth > 0 || Date.now() < suppressAgentActivityUntil) return;
  const normalized = String(rel || '').replace(/\\/g, '/');
  if (normalized === '.scratch/work/_jira-schedule.json' || normalized.startsWith('.wiki/raw/')) return;
  let activity = null;
  let ticketId = null;
  let detail = '';

  const ticketMatch = normalized.match(/^\.scratch\/work\/(BS-\d+)\/([^/]+)$/i);
  if (ticketMatch) {
    ticketId = ticketMatch[1].toUpperCase();
    const fileName = ticketMatch[2];
    detail = `updating ${fileName}`;
    if (fileName === 'manifest.json') {
      const manifestRaw = await readSafeText(path.join(SCRATCH_WORK_DIR, ticketId, 'manifest.json'));
      let stage = '';
      try {
        stage = JSON.parse(manifestRaw).workflowStage || '';
      } catch {
        stage = '';
      }
      if (stage === 'DONE') activity = { zone: 'idle-lounge', state: 'celebrating' };
      else if (stage === 'BLOCKED_ON_PO') activity = { zone: 'refinement-studio', state: 'blocked' };
      else if (stage === 'READY_TO_IMPLEMENT') activity = { zone: 'test-arena', state: 'coding' };
      else if (stage === 'IN_REVIEW') activity = { zone: 'test-arena', state: 'reviewing' };
      else if (stage === 'READY_FOR_TECH_SPEC') activity = { zone: 'spec-forge', state: 'coding' };
      else activity = { zone: 'refinement-studio', state: 'refining' };
      detail = stage ? `stage is now ${stage}` : detail;
    } else {
      activity = ARTIFACT_ACTIVITY[fileName] || null;
    }
  } else if (normalized.startsWith('.wiki/')) {
    activity = { zone: 'wiki-library', state: 'stowing' };
    detail = `updating ${normalized.replace(/^\.wiki\//, '')}`;
  } else if (normalized.startsWith('.cursor/rules/')) {
    activity = { zone: 'wiki-library', state: 'scanning' };
    detail = `checking ${path.basename(normalized)}`;
  }

  if (!activity) return;
  lastWorkspaceEventAt = Date.now();

  const primary = agentState.agents.find((a) => a.primary);
  const target =
    (ticketId && agentState.agents.find((a) => !a.primary && a.ticketId === ticketId)) || primary;
  if (!target) return;

  applyAgentActivity(target, { zone: activity.zone, state: activity.state, ticketId, detail });
  broadcastAgentState();
}

/** Sends quiet agents back to the Standby Dock and ends celebrations. */
function sweepIdleAgents() {
  const now = Date.now();
  let changed = false;
  for (const agent of agentState.agents) {
    const age = now - new Date(agent.updatedAt).getTime();
    if (agent.activityState === 'celebrating' && age > AGENT_CELEBRATE_MS) {
      agent.zone = 'idle-lounge';
      agent.activityState = 'idle';
      if (agent.primary) {
        agent.role = 'lead-liaison';
        agent.ticketId = null;
      }
      agent.message = 'Standing by. Watching the workspace for changes.';
      agent.updatedAt = new Date().toISOString();
      changed = true;
    } else if (
      !['idle', 'blocked', 'celebrating'].includes(agent.activityState) &&
      age > AGENT_IDLE_AFTER_MS
    ) {
      const lastTicketId = agent.ticketId;
      agent.zone = 'idle-lounge';
      agent.activityState = 'idle';
      if (agent.primary) {
        agent.role = 'lead-liaison';
        agent.ticketId = null;
      }
      agent.message = lastTicketId ? `Parked after ${lastTicketId}. Waiting for the next change.` : 'Standing by.';
      agent.updatedAt = new Date().toISOString();
      changed = true;
    }
  }
  if (changed) broadcastAgentState();
}

function buildSlashCommand(skillId, ticketId) {
  const catalog = SKILL_CATALOG.find((s) => s.id === skillId);
  const template = catalog?.promptTemplate || `/${skillId}`;
  return template.replace(/\{\{TICKET_ID\}\}/g, ticketId || '').replace(/\s+/g, ' ').trim();
}

function spawnAgent({ role, ticketId, skillId }) {
  const profile = SKILL_AGENT_PROFILE[skillId];
  if (!profile) throw new Error(`Unknown skill: ${skillId}`);
  const cleanTicket = ticketId ? String(ticketId).trim().toUpperCase() : null;
  if (cleanTicket && !/^BS-\d+$/.test(cleanTicket)) throw new Error('Ticket ID must match BS-<number>.');
  if (profile.needsTicket && !cleanTicket) throw new Error(`/${skillId} needs a ticket ID.`);
  if (agentState.agents.length >= MAX_AGENTS) throw new Error(`The squad is full (${MAX_AGENTS} agents). Remove one first.`);
  const chosenRole = AGENT_ROLES.some((r) => r.id === role) ? role : profile.role;
  const roleInfo = AGENT_ROLES.find((r) => r.id === chosenRole);
  const sameRoleCount = agentState.agents.filter((a) => a.role === chosenRole && !a.primary).length;
  const now = new Date().toISOString();
  const agent = {
    id: `agent-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`,
    name: `${roleInfo.shortName}-${sameRoleCount + 1}`,
    role: chosenRole,
    primary: false,
    ticketId: cleanTicket,
    skillId,
    slashCommand: buildSlashCommand(skillId, cleanTicket),
    zone: profile.zone,
    activityState: profile.state,
    message: '',
    createdAt: now,
    updatedAt: now,
  };
  agent.message = buildAgentMessage(profile.state, cleanTicket, `ready for ${agent.slashCommand}`);
  agentState.agents.push(agent);
  broadcastAgentState();
  return agent;
}

function patchAgent(id, patch) {
  const agent = agentState.agents.find((a) => a.id === id);
  if (!agent) return null;
  if (patch.skillId) {
    const profile = SKILL_AGENT_PROFILE[patch.skillId];
    if (!profile) throw new Error(`Unknown skill: ${patch.skillId}`);
    const ticket = patch.ticketId ? String(patch.ticketId).trim().toUpperCase() : agent.ticketId;
    if (profile.needsTicket && !/^BS-\d+$/.test(ticket || '')) throw new Error(`/${patch.skillId} needs a ticket ID.`);
    agent.skillId = patch.skillId;
    agent.ticketId = ticket || null;
    agent.slashCommand = buildSlashCommand(patch.skillId, agent.ticketId);
    if (!agent.primary) agent.role = AGENT_ROLES.some((r) => r.id === patch.role) ? patch.role : profile.role;
    applyAgentActivity(agent, { zone: profile.zone, state: profile.state, detail: `ready for ${agent.slashCommand}` });
  } else if (patch.status === 'idle') {
    applyAgentActivity(agent, { zone: 'idle-lounge', state: 'idle', ticketId: agent.primary ? null : undefined });
    if (agent.primary) agent.role = 'lead-liaison';
    agent.message = 'Standing by.';
  } else if (patch.status === 'done') {
    applyAgentActivity(agent, { zone: 'idle-lounge', state: 'celebrating' });
  } else if (patch.status === 'working') {
    const profile = SKILL_AGENT_PROFILE[agent.skillId] || { zone: 'refinement-studio', state: 'refining' };
    applyAgentActivity(agent, { zone: profile.zone, state: profile.state });
  } else {
    throw new Error('Nothing to update. Send status (idle, working, done) or skillId.');
  }
  broadcastAgentState();
  return agent;
}

function removeAgent(id) {
  if (id === PRIMARY_AGENT_ID) throw new Error('The primary agent cannot be removed. Hide the pod instead.');
  const before = agentState.agents.length;
  agentState.agents = agentState.agents.filter((a) => a.id !== id);
  if (agentState.agents.length === before) return false;
  broadcastAgentState();
  return true;
}

// ---------------------------------------------------------------------------
// Server-Sent Events (SSE) Live Watcher
// ---------------------------------------------------------------------------

const sseClients = new Set();
let debounceTimer = null;

function broadcastChange(changedPath) {
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    const payload = JSON.stringify({
      type: 'workspace-updated',
      path: changedPath,
      timestamp: new Date().toISOString(),
    });
    for (const res of sseClients) {
      res.write(`data: ${payload}\n\n`);
    }
  }, 180);
}

function setupWatchers() {
  // Each target gets a workspace-relative prefix so the classifier can tell the sources apart.
  const watchTargets = [
    { dir: SCRATCH_WORK_DIR, prefix: '.scratch/work/' },
    { dir: WIKI_DIR, prefix: '.wiki/' },
    { dir: path.join(CURSOR_DIR, 'rules'), prefix: '.cursor/rules/' },
  ];
  for (const { dir, prefix } of watchTargets) {
    if (!fs.existsSync(dir)) continue;
    try {
      fs.watch(dir, { recursive: true }, (_eventType, filename) => {
        if (!filename) return;
        const rel = prefix + String(filename).replace(/\\/g, '/');
        isRealWorkspaceWrite(rel)
          .then((isWrite) => {
            if (!isWrite) return;
            broadcastChange(rel);
            return classifyWorkspaceActivity(rel);
          })
          .catch(() => {});
      });
    } catch {
      // recursive watch fallback if unsupported on an older OS
    }
  }
}

// ---------------------------------------------------------------------------
// HTTP Request Handler & Router
// ---------------------------------------------------------------------------

function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(data));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 5 * 1024 * 1024) {
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function isSafeWorkspaceFile(relPath = '') {
  const normalized = path.normalize(relPath).replace(/^(\.\.(\/|\\|$))+/, '');
  const fullPath = path.resolve(WORKSPACE_ROOT, normalized);
  if (!fullPath.startsWith(WORKSPACE_ROOT)) return null;
  return fullPath;
}

const server = http.createServer(async (req, res) => {
  try {
    const parsedUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = parsedUrl.pathname;

    // 1. SSE Live Reload Stream
    if (req.method === 'GET' && pathname === '/api/events') {
      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
      });
      res.write(`data: ${JSON.stringify({ type: 'connected', timestamp: new Date().toISOString() })}\n\n`);
      sseClients.add(res);
      req.on('close', () => sseClients.delete(res));
      return;
    }

    // 2. Full Dashboard Overview
    if (req.method === 'GET' && pathname === '/api/overview') {
      const [tickets, wikiAndLayer3] = await Promise.all([
        listAllTickets(),
        loadWikiAndLayer3Health(),
      ]);
      const epicHierarchies = buildEpicHierarchies(tickets);
      return sendJson(res, 200, {
        workspaceRoot: WORKSPACE_ROOT,
        serverTime: new Date().toISOString(),
        tickets,
        epicHierarchies,
        agentState: getAgentState(),
        ...wikiAndLayer3,
      });
    }

    // 2b. Agent Squad & World Zones
    if (req.method === 'GET' && pathname === '/api/agents') {
      return sendJson(res, 200, getAgentState());
    }

    if (req.method === 'POST' && pathname === '/api/agents/spawn') {
      const body = await readJsonBody(req);
      try {
        const agent = spawnAgent({ role: body.role, ticketId: body.ticketId, skillId: body.skillId });
        return sendJson(res, 201, { agent, slashCommand: agent.slashCommand, agentState: getAgentState() });
      } catch (err) {
        return sendJson(res, 400, { error: err.message });
      }
    }

    const agentMatch = pathname.match(/^\/api\/agents\/([a-z0-9-]+)$/i);
    if (agentMatch && req.method === 'PATCH') {
      const patch = await readJsonBody(req);
      try {
        const agent = patchAgent(agentMatch[1], patch);
        if (!agent) return sendJson(res, 404, { error: `Agent ${agentMatch[1]} not found` });
        return sendJson(res, 200, { agent, agentState: getAgentState() });
      } catch (err) {
        return sendJson(res, 400, { error: err.message });
      }
    }
    if (agentMatch && req.method === 'DELETE') {
      try {
        if (!removeAgent(agentMatch[1])) return sendJson(res, 404, { error: `Agent ${agentMatch[1]} not found` });
        return sendJson(res, 200, { ok: true, agentState: getAgentState() });
      } catch (err) {
        return sendJson(res, 400, { error: err.message });
      }
    }

    // 3. Single Ticket Details
    const ticketMatch = pathname.match(/^\/api\/tickets\/(BS-\d+)$/i);
    if (req.method === 'GET' && ticketMatch) {
      const ticketId = ticketMatch[1].toUpperCase();
      const ticket = await loadTicket(ticketId, true);
      if (!ticket) return sendJson(res, 404, { error: `Ticket ${ticketId} not found` });
      return sendJson(res, 200, ticket);
    }

    // 4. Scaffold New Ticket
    if (req.method === 'POST' && pathname === '/api/tickets') {
      const body = await readJsonBody(req);
      const created = await scaffoldNewTicket(body);
      broadcastChange(`.scratch/work/${created.manifest.ticketId}`);
      return sendJson(res, 201, created);
    }

    // 5. Update Ticket Manifest (Stage, GREEN/RED counts, PO questions count, flags)
    const manifestMatch = pathname.match(/^\/api\/tickets\/(BS-\d+)\/manifest$/i);
    if (req.method === 'PATCH' && manifestMatch) {
      const ticketId = manifestMatch[1].toUpperCase();
      const manifestPath = path.join(SCRATCH_WORK_DIR, ticketId, 'manifest.json');
      const existingRaw = await readSafeText(manifestPath);
      if (!existingRaw) return sendJson(res, 404, { error: `Ticket ${ticketId} not found` });

      const existing = JSON.parse(existingRaw);
      const patch = await readJsonBody(req);

      const allowedFields = [
        'title',
        'parentEpicId',
        'ticketType',
        'workflowStage',
        'recommendedModel',
        'frontierEscalationRecommended',
        'frontierEscalationReason',
        'targetRepositories',
        'verifiedCommit',
        'requirementsSummary',
        'openPoQuestionsCount',
        'workingFallbackAvailable',
        'wikiStowed',
        'bugTriage',
        'devStoryPoints',
        'implementationOrder',
        'implementationPhase',
        'dependsOn',
        'umlLayer',
        'epicRoadmap',
      ];

      for (const key of allowedFields) {
        if (patch[key] !== undefined) {
          existing[key] = patch[key];
        }
      }
      if (existing.ticketType) {
        const normalized = String(existing.ticketType).toUpperCase();
        existing.ticketType = VALID_TICKET_TYPES.has(normalized) ? normalized : 'STORY';
      }
      existing.lastUpdated = new Date().toISOString().slice(0, 10);

      await fsp.writeFile(manifestPath, JSON.stringify(existing, null, 2) + '\n', 'utf8');
      broadcastChange(`.scratch/work/${ticketId}/manifest.json`);
      const updated = await loadTicket(ticketId, true);
      return sendJson(res, 200, updated);
    }

    // 6. Save Ticket Markdown Artifact (brief, poQuestions, jiraTechAnalysis, prAndQaHandover)
    const artifactMatch = pathname.match(/^\/api\/tickets\/(BS-\d+)\/artifact\/([a-zA-Z]+)$/i);
    if (req.method === 'PUT' && artifactMatch) {
      const ticketId = artifactMatch[1].toUpperCase();
      const artifactKey = artifactMatch[2];
      const fileMap = {
        brief: 'brief.md',
        poQuestions: 'po-questions.md',
        jiraTechAnalysis: 'jira-tech-analysis.md',
        agentTechSpec: 'agent-tech-spec.md',
        prAndQaHandover: 'pr-and-qa-handover.md',
      };
      const fileName = fileMap[artifactKey];
      if (!fileName) return sendJson(res, 400, { error: `Invalid artifact key: ${artifactKey}` });

      const ticketDir = path.join(SCRATCH_WORK_DIR, ticketId);
      if (!fs.existsSync(ticketDir)) return sendJson(res, 404, { error: `Ticket ${ticketId} not found` });

      const body = await readJsonBody(req);
      if (typeof body.content !== 'string') {
        return sendJson(res, 400, { error: 'Missing string content field' });
      }

      await fsp.writeFile(path.join(ticketDir, fileName), body.content, 'utf8');

      // Touch manifest lastUpdated
      const manifestPath = path.join(ticketDir, 'manifest.json');
      const rawManifest = await readSafeText(manifestPath);
      if (rawManifest) {
        const m = JSON.parse(rawManifest);
        m.lastUpdated = new Date().toISOString().slice(0, 10);
        await fsp.writeFile(manifestPath, JSON.stringify(m, null, 2) + '\n', 'utf8');
      }

      broadcastChange(`.scratch/work/${ticketId}/${fileName}`);
      const updated = await loadTicket(ticketId, true);
      return sendJson(res, 200, updated);
    }

    // 7. Read Any Safe Workspace Doc (.wiki/*, .cursor/*, AGENTS.md, USAGE_GUIDE.md)
    if (req.method === 'GET' && pathname === '/api/file') {
      const relPath = parsedUrl.searchParams.get('path') || '';
      const fullPath = isSafeWorkspaceFile(relPath);
      if (!fullPath || !fs.existsSync(fullPath)) {
        return sendJson(res, 404, { error: `File not found: ${relPath}` });
      }
      const content = await readSafeText(fullPath);
      return sendJson(res, 200, {
        relPath,
        content,
        immutable: relPath.replace(/\\/g, '/').startsWith('.wiki/raw/'),
      });
    }

    // 8. Save Edits to Layer 2 Wiki File (Protects Layer 1 .wiki/raw/ immutability)
    if (req.method === 'PUT' && pathname === '/api/file') {
      const body = await readJsonBody(req);
      const relPath = String(body.relPath || '').replace(/\\/g, '/');
      if (!relPath.startsWith('.wiki/') || relPath.startsWith('.wiki/raw/')) {
        return sendJson(res, 403, {
          error: 'Only Layer 2 (.wiki/) files can be edited here. Layer 1 (.wiki/raw/) is immutable.',
        });
      }
      const fullPath = isSafeWorkspaceFile(relPath);
      if (!fullPath) return sendJson(res, 400, { error: 'Invalid path' });
      await fsp.writeFile(fullPath, String(body.content || ''), 'utf8');
      broadcastChange(relPath);
      return sendJson(res, 200, { ok: true, relPath });
    }

    // 9. Full-Text Search
    if (req.method === 'GET' && pathname === '/api/search') {
      const q = parsedUrl.searchParams.get('q') || '';
      const results = await searchWorkspace(q);
      return sendJson(res, 200, { query: q, results });
    }

    // 9b. Jira drift detection (read-only via Cursor CLI + Atlassian MCP; writes only manifest jiraSync)
    if (req.method === 'GET' && pathname === '/api/jira/status') {
      return sendJson(res, 200, await jiraSync.getScheduleStatus());
    }
    if (req.method === 'POST' && pathname === '/api/jira/check') {
      const body = await readJsonBody(req);
      const ticketId = body.ticketId ? String(body.ticketId).toUpperCase() : null;
      if (ticketId && !/^BS-\d+$/.test(ticketId)) return sendJson(res, 400, { error: 'Invalid ticketId' });
      const result = await withJiraSyncGuard(() =>
        jiraSync.runCheck({
          slotAware: Boolean(body.slotAware),
          force: Boolean(body.force),
          ticketId,
        })
      );
      if (result.checkedCount > 0) broadcastChange('.scratch/work/jira-check');
      return sendJson(res, 200, result);
    }
    const ackMatch = pathname.match(/^\/api\/tickets\/(BS-\d+)\/jira-sync\/acknowledge$/i);
    if (req.method === 'POST' && ackMatch) {
      const ticketId = ackMatch[1].toUpperCase();
      try {
        const result = await withJiraSyncGuard(() => jiraSync.acknowledgeTicket(ticketId));
        broadcastChange(`.scratch/work/${ticketId}/manifest.json`);
        return sendJson(res, 200, result);
      } catch (err) {
        return sendJson(res, 502, { error: `Could not acknowledge ${ticketId}: ${err.message}` });
      }
    }

    // 10. Static Files from dashboard/public/
    let staticFile = pathname === '/' ? '/index.html' : pathname;
    const safeStaticPath = path.resolve(PUBLIC_DIR, '.' + staticFile);
    if (safeStaticPath.startsWith(PUBLIC_DIR) && fs.existsSync(safeStaticPath) && fs.statSync(safeStaticPath).isFile()) {
      const ext = path.extname(safeStaticPath).toLowerCase();
      const mime = MIME_TYPES[ext] || 'application/octet-stream';
      const content = await fsp.readFile(safeStaticPath);
      res.writeHead(200, { 'Content-Type': mime, 'Cache-Control': 'no-cache' });
      res.end(content);
      return;
    }

    sendJson(res, 404, { error: `Not Found: ${pathname}` });
  } catch (err) {
    sendJson(res, 500, { error: err.message || 'Internal Server Error' });
  }
});

loadAgentState();
setupWatchers();
setInterval(sweepIdleAgents, 5000);

// 3x-daily Jira check (morning, afternoon, night). The clock is read once a minute, but Jira is
// only called when the current slot has not completed yet, so a restart never causes extra calls.
async function tickJiraSchedule() {
  try {
    const result = await withJiraSyncGuard(() => jiraSync.runCheck({ slotAware: true }));
    if (result.checkedCount > 0) {
      broadcastChange('.scratch/work/jira-check');
      console.log(`[jira] ${result.slotKey}: checked ${result.checkedCount}, updated ${result.staleTickets.length}`);
    }
    if (result.errors?.length) console.warn(`[jira] ${result.errors.length} ticket check(s) failed`);
  } catch (err) {
    console.warn(`[jira] scheduled check failed: ${err.message}`);
  }
}
setTimeout(tickJiraSchedule, 3000);
setInterval(tickJiraSchedule, 60 * 1000).unref();

server.listen(PORT, HOST, () => {
  console.log(`\n======================================================================`);
  console.log(`  BROMPTON ENGINEERING WORKSPACE`);
  console.log(`  URL:       http://${HOST}:${PORT}`);
  console.log(`  Workspace: ${WORKSPACE_ROOT}`);
  console.log(`======================================================================\n`);
});
