import http from 'node:http';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as jiraSync from './jira-sync.mjs';
import * as autoSync from './auto-sync.mjs';
import { computeContractState, siblingSyncFor } from '../scripts/check-contracts.mjs';
import { devopsAction, devopsStatus, isProvisional, loadOwnershipMap } from '../scripts/devops-ownership.mjs';
import { createAgentRunner } from './agent-runner.mjs';
import { createChatService, createSessionProfileStore, createSessionUsageStore } from './chat-service.mjs';
import { loadSdkEngine } from './chat-engine.mjs';
import { handleChatApi } from './chat-routes.mjs';
import { createPanelStore } from './office-panels.mjs';
import { TOKEN_HEADER, checkRequest, checkShipAuthorisation, createShipGrants, createToken } from './request-guard.mjs';
import { resolveThreeVendor } from './three-vendor.mjs';
import { createWorkspaceChangeFilter } from './workspace-watch.mjs';
import { loadGalaxy, loadWorkflowGalaxy } from './galaxy-route.mjs';
import { listOverlayTickets, loadTicketOverlay } from './galaxy-ticket.mjs';
import { listWorkflowComets } from './workflow-comets.mjs';
import {
  ARTIFACT_TEMPLATES,
  READ_ONLY_ARTIFACT_KEYS,
  TICKET_ARTIFACT_FILES,
  extractCopyBlocks,
  fillTemplate,
  hasOpenReviewBlockers,
  stripBom,
} from './ticket-artifacts.mjs';
import { writeVerification } from './manual-checklist.mjs';
import { summarizeChecklist } from './public/manual-checklist.js';
import {
  FALLBACK_IDLE_MS,
  HOOK_FRESH_MS,
  MAX_SESSIONS,
  SKILL_AGENT_PROFILE,
  activityFromRelativePath,
  linkChatEvent,
  applyFallbackActivity,
  clearFallback,
  createLiveState,
  dismissSession,
  hydrateState,
  ingestHook,
  projectAgents,
  runModeForSkill,
  serializeState,
  summariseHookPayload,
  sweep,
} from './session-model.mjs';
import { handleTodoApi } from '../todos/routes.mjs';
import { createPrService } from './github-prs.mjs';
import { loadSecurityOverview } from './security-baseline.mjs';
import { buildOfficeData } from './public/office/office-data.js';
import { getStatus as getSecBaselineStatus } from '../scripts/sec-baseline.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const WORKSPACE_ROOT = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(__dirname, 'public');
const TODOS_PUBLIC_DIR = path.join(WORKSPACE_ROOT, 'todos', 'public');
const THREE_BUILD_DIR = path.join(WORKSPACE_ROOT, 'node_modules', 'three', 'build');
const THREE_ADDONS_DIR = path.join(WORKSPACE_ROOT, 'node_modules', 'three', 'examples', 'jsm');
const VENDOR_MIME = {
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.cjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.wasm': 'application/wasm',
};
const SCRATCH_WORK_DIR = path.join(WORKSPACE_ROOT, '.scratch', 'work');
const TEMPLATES_DIR = path.join(SCRATCH_WORK_DIR, '_templates');
const WIKI_DIR = path.join(WORKSPACE_ROOT, '.wiki');
const GALAXY_PATH = path.join(WORKSPACE_ROOT, '.scratch', 'galaxy', 'galaxy.json');
const CURSOR_DIR = path.join(WORKSPACE_ROOT, '.cursor');

const PORT = Number(process.env.PORT || 4321);
const HOST = process.env.HOST || '127.0.0.1';
const TOKEN_PATH = path.join(WORKSPACE_ROOT, '.scratch', `dashboard-token-${PORT}`);
const DASHBOARD_TOKEN = createToken();
const shipGrants = createShipGrants();
// Second secret for ship grants: served only inside index.html, never written to disk (audit F-03).
const SHIP_SECRET = createToken();
// PRs tab: read-only gh calls only (dashboard/github-prs.mjs), cached for a minute.
const prService = createPrService();
// Security tab: is the installed company sec-baseline skill the latest release? The GitHub
// lookup is cached for 6 h by scripts/sec-baseline.mjs; this memo also stops the cache write
// (inside .scratch/work, so it fires the file watcher) from re-triggering itself.
let secVersion = { status: null, at: 0 };
async function secBaselineStatus({ refresh = false } = {}) {
  if (!refresh && secVersion.status && Date.now() - secVersion.at < 60 * 1000) return secVersion.status;
  try {
    secVersion = { status: await getSecBaselineStatus({ refresh }), at: Date.now() };
  } catch (err) {
    console.warn(`[security] ${err.message}`);
  }
  return secVersion.status;
}

// agent-telemetry.mjs reads this file to sign hook events.
fs.mkdirSync(path.dirname(TOKEN_PATH), { recursive: true });
fs.writeFileSync(TOKEN_PATH, DASHBOARD_TOKEN, 'utf8');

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
    // Copy-only: the company scan asks the developer to approve its plan, so it has no bot profile.
    id: 'security-scan',
    slash: '/security-scan',
    label: 'Security Scan',
    mode: 'Read-Only',
    defaultModel: 'Tier Standard',
    description: 'Runs the company sec-baseline scan on one repo (after checking it is the latest release) and opens chosen findings as SEC tickets.',
    promptTemplate: '/security-scan brompton-vsf',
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
    description: 'Writes the Jira Technical Analysis in the recent house format, plus the 9-point spec and story points.',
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
    // Briefs written after the prototype-as-requirement change carry a "Design (prototype vX)" column after the
    // literal AC. Older briefs have seven cells. Status is always the last cell.
    const header = tableLines[0].slice(1, -1).split('|').map((c) => c.trim());
    const designCol = header.findIndex((h) => /^design\b/i.test(h.replace(/\*\*/g, '')));
    const shift = designCol === 2 ? 1 : 0;
    for (let i = 2; i < tableLines.length; i++) {
      const cells = tableLines[i]
        .slice(1, -1)
        .split('|')
        .map((c) => c.trim());
      if (cells.length >= 7 + shift) {
        const statusRaw = cells[6 + shift] || '';
        const isGreen = /GREEN/i.test(statusRaw) && !/RED/i.test(statusRaw.split('GREEN')[0]);
        matrixRows.push({
          id: cells[0].replace(/\*\*/g, '').trim(),
          requestedBehavior: cells[1],
          ...(shift ? { designBehavior: cells[2] } : {}),
          codebaseReality: cells[2 + shift],
          technicalFeasibility: cells[3 + shift],
          blastRadius: cells[4 + shift],
          workingFallback: cells[5 + shift],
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

/** Prerequisite tickets from `dependsOn` whose stage is not yet IN_REVIEW or DONE (read from their manifests). CLOSED ones are listed apart. */
function unmetDependencies(manifest) {
  const deps = Array.isArray(manifest.dependsOn) ? manifest.dependsOn : [];
  return deps.filter((depId) => {
    try {
      const dep = JSON.parse(stripBom(fs.readFileSync(path.join(SCRATCH_WORK_DIR, depId, 'manifest.json'), 'utf8')));
      return !['IN_REVIEW', 'DONE', 'CLOSED'].includes(dep.workflowStage);
    } catch {
      return true; // no local manifest means we cannot confirm it is built
    }
  });
}

/** Prerequisites closed in Jira with no change: this ticket cannot rely on them, so they need a decision. */
function closedDependencies(manifest) {
  const deps = Array.isArray(manifest.dependsOn) ? manifest.dependsOn : [];
  return deps.filter((depId) => {
    try {
      return JSON.parse(stripBom(fs.readFileSync(path.join(SCRATCH_WORK_DIR, depId, 'manifest.json'), 'utf8'))).workflowStage === 'CLOSED';
    } catch {
      return false;
    }
  });
}

/** Prerequisites that count as built but are not on dev yet (no `shippedTo` in their manifest). */
function unshippedDependencies(manifest) {
  const deps = Array.isArray(manifest.dependsOn) ? manifest.dependsOn : [];
  return deps.filter((depId) => {
    try {
      const dep = JSON.parse(stripBom(fs.readFileSync(path.join(SCRATCH_WORK_DIR, depId, 'manifest.json'), 'utf8')));
      return ['IN_REVIEW', 'DONE'].includes(dep.workflowStage) && !dep.shippedTo;
    } catch {
      return false; // unmetDependencies already reports a missing manifest
    }
  });
}

function getRecommendedAction(manifest) {
  const action = computeRecommendedAction(manifest);
  // CLOSED is off the stage order: it sits past the last stage, so a progress bar reads it as finished.
  const idx = manifest.workflowStage === 'CLOSED' ? STAGE_ORDER.length - 1 : STAGE_ORDER.indexOf(manifest.workflowStage);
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
  if (manifest.jiraSync?.lastError && manifest.jiraSync?.stale !== true) {
    return {
      slashCommand: null,
      secondaryCommand: `/teach-me ${id}`,
      model: manifest.recommendedModel || 'Tier Standard',
      label: `Jira check failed for ${id}`,
      guidance: `${manifest.jiraSync.lastError} Fix the Claude Code Atlassian login (run claude, then /mcp), then use Sync now in the bell.`,
    };
  }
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
  if (manifest.siblingSync?.stale === true) {
    const from = [...new Set((manifest.siblingSync.pendingChanges || []).map((c) => c.from))];
    return {
      slashCommand: `/sync-ticket ${id}`,
      secondaryCommand: `/teach-me ${id}`,
      model: manifest.recommendedModel || 'Tier Standard',
      label: 'Sibling story changed: sync the contract it provides',
      guidance: `${from.join(', ') || 'A sibling story'} changed a contract this story relies on. Run /sync-ticket before the next step.`,
    };
  }
  if (manifest.prototypeSync?.stale === true) {
    return {
      slashCommand: `/sync-ticket ${id}`,
      secondaryCommand: `/teach-me ${id}`,
      model: manifest.recommendedModel || 'Tier Standard',
      label: 'Epic prototype changed: grill the changed screens',
      guidance:
        'The epic links a prototype this story has not read, or the prototype file changed. The prototype is indicative and blocks nothing; run /sync-ticket to read the new version and decide each difference from the acceptance criteria with the developer.',
    };
  }
  const devopsGate = devopsAction(manifest);
  if (devopsGate) return devopsGate;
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
          const closed = closedDependencies(manifest);
          const unshipped = unshippedDependencies(manifest);
          const base = 'Run unit tests and implement the code changes for this story.';
          const notes = [];
          if (unmet.length) notes.push(`Prerequisite stories not yet finished: ${unmet.join(', ')}.`);
          if (closed.length) notes.push(`Prerequisites closed in Jira with no change: ${closed.join(', ')}. Decide whether this story still needs what they would have built.`);
          if (unshipped.length) notes.push(`Built but not on dev yet: ${unshipped.join(', ')}.`);
          return notes.length ? `${base} ${notes.join(' ')} Confirm the branch base before you start.` : base;
        })(),
      };
    case 'IN_REVIEW':
      // The stage stays IN_REVIEW so dependents still count this ticket as built; the review flag routes the fix.
      if (hasOpenReviewBlockers(manifest)) {
        const count = manifest.seniorReview.blockerCount;
        return {
          slashCommand: `/implement-ticket ${id}`,
          secondaryCommand: `/senior-review ${id}`,
          model: manifest.frontierEscalationRecommended
            ? 'Largest available model'
            : manifest.recommendedModel || 'Tier Standard',
          label: 'Fix review blockers',
          guidance: `Senior review found ${count ? `${count} blocker${count === 1 ? '' : 's'}` : 'blockers'}. Read the Review findings tab, run /implement-ticket to fix them on the same branch, then review again.`,
        };
      }
      return {
        slashCommand: `/senior-review ${id}`,
        secondaryCommand: `/stow-knowledge ${id}`,
        model: 'Tier Deep',
        label: 'Review local diff',
        guidance: 'Audit local git changes for regressions and multi-storefront impact before committing.',
      };
    case 'CLOSED':
      // The ticket header shows who closed it and why (manifest.closed), so the next step stays short.
      return {
        slashCommand: '/bearings',
        secondaryCommand: `/sync-ticket ${id}`,
        model: 'Tier Fast',
        label: 'Closed in Jira: no change',
        guidance: `Nothing to build. If the ticket is reopened in Jira, run /sync-ticket ${id}.`,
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
    return stripBom(await fsp.readFile(filePath, 'utf8'));
  } catch {
    return '';
  }
}

/**
 * PRs tab: adds `localTicket: { id, stage }` to each PR whose ticket has a .scratch/work folder,
 * so the card's ticket chip can open it here. Read on every request (cheap), so the stage is never stale.
 * Returns a copy; the cached gh payload is left alone.
 */
async function withLocalTickets(data) {
  const stages = new Map();
  const stageOf = async (id) => {
    if (!id || !/^BS-\d+$/.test(id)) return null;
    if (!stages.has(id)) {
      const raw = await readSafeText(path.join(SCRATCH_WORK_DIR, id, 'manifest.json'));
      let stage = null;
      try {
        stage = raw ? JSON.parse(raw).workflowStage || '' : null;
      } catch {
        stage = '';
      }
      stages.set(id, stage);
    }
    return stages.get(id);
  };
  const enrich = async (list) => Promise.all((list || []).map(async (pr) => {
    const stage = await stageOf(pr.ticketId);
    return stage === null ? pr : { ...pr, localTicket: { id: pr.ticketId, stage } };
  }));
  return { ...data, needsReview: await enrich(data.needsReview), mine: await enrich(data.mine), recent: await enrich(data.recent) };
}

const VALID_TICKET_TYPES = new Set(['STORY', 'BUG', 'EPIC', 'TASK', 'SECURITY', 'SPIKE']);
const VALID_TIERS = new Set(['Tier Fast', 'Tier Standard', 'Tier Deep']);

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

async function loadTicket(ticketId, includeFullArtifacts = false, contractState = null) {
  const ticketDir = path.join(SCRATCH_WORK_DIR, ticketId);
  const manifestPath = path.join(ticketDir, 'manifest.json');
  const rawManifest = await readSafeText(manifestPath);
  if (!rawManifest) return null;

  const manifest = JSON.parse(rawManifest);
  const artifacts = {};
  for (const [key, file] of Object.entries(TICKET_ARTIFACT_FILES)) {
    artifacts[key] = await readSafeText(path.join(ticketDir, file));
  }
  const { brief } = artifacts;

  manifest.ticketType = normalizeTicketType(manifest, brief);
  // Sibling contract drift is derived on every read, so a stale or missing siblingSync on disk never hides it.
  const siblingSync = siblingSyncFor(contractState || computeContractState(SCRATCH_WORK_DIR), ticketId);
  if (siblingSync.stale || manifest.siblingSync) manifest.siblingSync = siblingSync;
  // DevOps ownership (.wiki/invariants/devops-ownership.md): derived on every read for the chip and the bell.
  const devops = devopsStatus(manifest);
  if (devops) {
    manifest.devopsStatus = devops;
    try {
      manifest.devopsMapProvisional = isProvisional(loadOwnershipMap());
    } catch {
      manifest.devopsMapProvisional = true;
    }
  }

  const copyBlocks = extractCopyBlocks(artifacts);
  const briefStructured = parseBriefSections(brief);
  const recommendedAction = getRecommendedAction(manifest);
  let implementationPlan = null;
  let implementationPlanError = '';
  if (artifacts.implementationPlan) {
    try {
      implementationPlan = JSON.parse(artifacts.implementationPlan);
    } catch {
      implementationPlanError = 'The implementation plan is not valid JSON.';
    }
  }

  // Manual test checklist (/implement-ticket Step 6a). Shown on the card and in the PR & QA tab; it gates nothing.
  let manualChecklist = null;
  let manualChecklistError = '';
  if (artifacts.manualTestChecklist) {
    try {
      manualChecklist = JSON.parse(stripBom(artifacts.manualTestChecklist));
    } catch {
      manualChecklistError = 'manual-test-checklist.json is not valid JSON.';
    }
  }

  const result = {
    manifest,
    copyBlocks,
    briefStructured,
    recommendedAction,
    implementationPlan,
    implementationPlanError,
    manualChecklist,
    manualChecklistError,
    manualChecklistSummary: summarizeChecklist(manualChecklist),
  };

  if (includeFullArtifacts) {
    result.rawArtifacts = artifacts;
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
    const contractState = computeContractState(SCRATCH_WORK_DIR);
    for (const id of ticketDirs) {
      // One unreadable manifest must not blank every other ticket.
      try {
        const t = await loadTicket(id, true, contractState);
        if (t) tickets.push(t);
      } catch (err) {
        console.error(`[dashboard] Skipped ${id}: .scratch/work/${id}/manifest.json is not valid JSON (${err.message})`);
      }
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
          devopsStatus: childManifest?.devopsStatus || null,
          devopsMapProvisional: childManifest?.devopsMapProvisional === true,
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
      // Trust status from the page frontmatter and its open claim callouts, for the Office view's library.
      status: (f.content.match(/^status:\s*(\S+)/m) || [])[1] || 'none',
      openClaims: (f.content.match(/> \[!(unverified|contradicted)\]/g) || []).length,
      // Skip the YAML properties block at the top of a wiki page (scripts/check-wiki-frontmatter.mjs),
      // the %% marker lines of a generated concept note (scripts/wiki-concepts.mjs), and wikilink brackets.
      preview: f.content
        .replace(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/, '')
        .replace(/\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]+))?\]\]/g, (_m, target, label) => (label || target).trim())
        .split(/\r?\n/)
        .filter((l) => l.trim() && !l.startsWith('#') && !l.startsWith('>') && !l.startsWith('%%'))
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
  const recommendedModel = VALID_TIERS.has(payload.recommendedModel) ? payload.recommendedModel : 'Tier Standard';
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
      implementationPlan: null,
      prAndQaHandover: null,
      reviewFindings: null,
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
// One session per live Cursor chat or bot run. Hook events drive the robots.
// File watching is only a fallback after hooks go quiet. State lives in
// .scratch/agent-sessions.json.
// ---------------------------------------------------------------------------

// A second dashboard on another port (the verify script, a test run) keeps its own sessions.
const AGENT_STORE_PATH = path.join(
  WORKSPACE_ROOT,
  '.scratch',
  PORT === 4321 ? 'agent-sessions.json' : `agent-sessions-${PORT}.json`
);

const WORLD_ZONES = [
  { id: 'refinement-studio', label: 'Refinement Studio', defaultRole: 'ba-refinement-analyst', description: 'Refining stories and triaging bugs (brief.md, po-questions.md).' },
  { id: 'codebase-vault', label: 'Codebase Vault', defaultRole: 'codebase-navigator', description: 'Reading the repositories and walking through code.' },
  { id: 'spec-forge', label: 'Spec Forge', defaultRole: 'lead-liaison', description: 'Writing Technical Analysis, agent specs, and Implementation Blueprints.' },
  { id: 'workshop', label: 'Workshop', defaultRole: 'blast-radius-auditor', description: 'Implementing and testing changes.' },
  { id: 'review-room', label: 'Review Room', defaultRole: 'blast-radius-auditor', description: 'Reviewing a diff against its spec.' },
  { id: 'security-lab', label: 'Security Lab', defaultRole: 'codebase-navigator', description: 'Running a security scan on a product repository.' },
  { id: 'workflow-lab', label: 'Workflow Lab', defaultRole: 'lead-liaison', description: 'Changing the workflow itself and shipping workspace changes.' },
  { id: 'wiki-library', label: 'Wiki Library', defaultRole: 'wiki-cartographer', description: 'Saving knowledge into .wiki/ and linting it.' },
  { id: 'general', label: 'General room', defaultRole: 'lead-liaison', description: 'Waiting for the next task.' },
];

const AGENT_ROLES = [
  { id: 'lead-liaison', label: 'Lead Liaison', shortName: 'Liaison', accent: '#3b82f6', prop: 'blueprint-cube' },
  { id: 'ba-refinement-analyst', label: 'BA Refinement Analyst', shortName: 'Analyst', accent: '#f59e0b', prop: 'holo-clipboard' },
  { id: 'codebase-navigator', label: 'Codebase Navigator', shortName: 'Navigator', accent: '#06b6d4', prop: 'scanner-loupe' },
  { id: 'blast-radius-auditor', label: 'Blast-Radius Auditor', shortName: 'Auditor', accent: '#10b981', prop: 'hex-shield' },
  { id: 'wiki-cartographer', label: 'Wiki Cartographer', shortName: 'Cartographer', accent: '#a855f7', prop: 'knowledge-tome' },
  { id: 'colleague-teacher', label: 'Colleague Teacher', shortName: 'Teacher', accent: '#14b8a6', prop: 'holo-pointer' },
];

let liveState = createLiveState();
let agentSaveTimer = null;
let agentBroadcastTimer = null;
let jiraSyncDepth = 0;
let suppressAgentActivityUntil = 0;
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

// Real writes and deletions pass; spurious fs.watch events (unchanged mtime, old files) do not.
const workspaceChangeFilter = createWorkspaceChangeFilter({
  resolve: (rel) => isSafeWorkspaceFile(rel),
  recentWindowMs: RECENT_WRITE_WINDOW_MS,
});

function loadAgentState() {
  try {
    const parsed = JSON.parse(fs.readFileSync(AGENT_STORE_PATH, 'utf8'));
    liveState = hydrateState(parsed);
  } catch {
    liveState = createLiveState();
  }
  for (const session of liveState.sessions) {
    if (!session.orphanPid) continue;
    stopOrphanCli(session.orphanPid);
    session.orphanPid = null;
  }
}

/**
 * Stops a Cursor CLI left running by a previous dashboard process. The PID may
 * have been reused, so it is killed only when its command line is a stream-json
 * print run.
 */
function stopOrphanCli(pid) {
  const id = Number(pid);
  if (!Number.isInteger(id) || id <= 0) return;
  try {
    if (process.platform === 'win32') {
      const probe = spawnSync(
        'powershell.exe',
        ['-NoProfile', '-Command', `(Get-CimInstance Win32_Process -Filter "ProcessId=${id}").CommandLine`],
        { encoding: 'utf8', windowsHide: true, timeout: 8000 }
      );
      if (!/stream-json/.test(probe.stdout || '')) return;
      spawnSync('taskkill', ['/PID', String(id), '/T', '/F'], { windowsHide: true, timeout: 8000 });
      return;
    }
    const cmdline = fs.readFileSync(`/proc/${id}/cmdline`, 'utf8');
    if (cmdline.includes('stream-json')) process.kill(id, 'SIGTERM');
  } catch {
    // The process is already gone.
  }
}

let agentSaving = Promise.resolve();

function saveAgentStateSoon() {
  if (agentSaveTimer) clearTimeout(agentSaveTimer);
  agentSaveTimer = setTimeout(() => {
    agentSaving = agentSaving.then(async () => {
      const tmp = `${AGENT_STORE_PATH}.${process.pid}.tmp`;
      try {
        await fsp.mkdir(path.dirname(AGENT_STORE_PATH), { recursive: true });
        await fsp.writeFile(tmp, `${JSON.stringify(serializeState(liveState), null, 2)}\n`, 'utf8');
        await fsp.rename(tmp, AGENT_STORE_PATH);
      } catch {
        // Persistence is best effort; the live state still works from memory.
        await fsp.rm(tmp, { force: true }).catch(() => {});
      }
    });
  }, 300);
}

function getAgentState() {
  return {
    agents: projectAgents(liveState),
    zones: WORLD_ZONES,
    roles: AGENT_ROLES,
    skills: Object.entries(SKILL_AGENT_PROFILE).map(([id, profile]) => {
      const catalog = SKILL_CATALOG.find((skill) => skill.id === id);
      return {
        id,
        label: catalog?.label || id,
        slash: catalog?.slash || `/${id}`,
        needsTicket: profile.needsTicket,
        zone: profile.zone,
        role: profile.role,
        promptTemplate: catalog?.promptTemplate || `/${id} {{TICKET_ID}}`,
        runMode: runModeForSkill(id),
      };
    }),
    maxAgents: MAX_SESSIONS,
    idleAfterSeconds: FALLBACK_IDLE_MS / 1000,
    hooksFresh: Boolean(liveState.lastHookEventAt) && Date.now() - liveState.lastHookEventAt < HOOK_FRESH_MS,
    lastHookEventAt: liveState.lastHookEventAt ? new Date(liveState.lastHookEventAt).toISOString() : null,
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

function buildSlashCommand(skillId, ticketId) {
  const catalog = SKILL_CATALOG.find((skill) => skill.id === skillId);
  const template = catalog?.promptTemplate || `/${skillId}`;
  return template.replace(/\{\{TICKET_ID\}\}/g, ticketId || '').replace(/\s+/g, ' ').trim();
}

/**
 * File-watch fallback. Hook events within the last few minutes own the robots,
 * so a brief.md write does not override a live Cursor chat.
 */
async function classifyWorkspaceActivity(rel) {
  if (jiraSyncDepth > 0 || Date.now() < suppressAgentActivityUntil) return;
  let stage = '';
  const normalized = String(rel || '').replace(/\\/g, '/');
  const ticketMatch = normalized.match(/^\.scratch\/work\/(BS-\d+)\/manifest\.json$/i);
  if (ticketMatch) {
    const manifestRaw = await readSafeText(path.join(SCRATCH_WORK_DIR, ticketMatch[1].toUpperCase(), 'manifest.json'));
    try {
      stage = JSON.parse(manifestRaw).workflowStage || '';
    } catch {
      stage = '';
    }
  }
  const activity = activityFromRelativePath(normalized, stage);
  if (activity && applyFallbackActivity(liveState, activity, Date.now())) broadcastAgentState();
}

function sweepLiveSessions() {
  if (sweep(liveState, Date.now())) broadcastAgentState();
}

const agentRunner = createAgentRunner({
  workspaceRoot: WORKSPACE_ROOT,
  getState: () => liveState,
  onChange: () => broadcastAgentState(),
  resolveAgentBin: () => jiraSync.loadEnvConfig().agentBin,
  resolveDefaultModel: () => jiraSync.loadEnvConfig().botModel,
  port: PORT,
});

// Chat panels (DASH-2). The SDK engine loads from the opt-in dashboard/chat-engine/ package; until it
// is installed, or when Git Bash is missing, the service reports why and refuses to start chats.
const CHAT_LIVE_WINDOW_MS = 30 * 60 * 1000;
const chatEngine = { unavailable: () => 'The chat engine is still loading.', open() { throw new Error('The chat engine is still loading.'); }, listSessions: async () => [], readSession: async () => [] };
loadSdkEngine().then((engine) => Object.assign(chatEngine, engine));
const officePanels = createPanelStore({ dir: path.join(WORKSPACE_ROOT, '.scratch', 'office-panels') });
const chatService = createChatService({
  engine: chatEngine,
  panels: officePanels,
  workspaceRoot: WORKSPACE_ROOT,
  // Panel chats report telemetry to this dashboard, whatever port it runs on, so their Brommies and
  // approval bubbles appear here (agent-telemetry.mjs defaults to 4321).
  baseEnv: { ...process.env, BROMPTON_DASHBOARD_PORT: String(PORT) },
  softLimit: Number(process.env.DASHBOARD_CHAT_SOFT_LIMIT) || undefined,
  // DASH-3: the profile and ticket each panel session started with, so a resume keeps them (git-ignored).
  sessionProfiles: createSessionProfileStore({ file: path.join(WORKSPACE_ROOT, '.scratch', 'chat-session-profiles.json') }),
  sessionUsage: createSessionUsageStore({ file: path.join(WORKSPACE_ROOT, '.scratch', 'chat-session-usage.json') }),
  // E5: a session another window is still driving, as the telemetry sessions show it.
  liveElsewhere: (sessionId) =>
    liveState.sessions.some(
      (session) =>
        (session.id === sessionId || session.chatId === sessionId) &&
        !['done', 'error', 'stopped'].includes(session.runStatus) &&
        Date.now() - Date.parse(session.updatedAt || 0) < CHAT_LIVE_WINDOW_MS
    ),
});
// DASH-5 Phase 4: a panel chat's helpers reach the Office from the chat's own subagent events, because Claude
// Code sends a subagent's hooks under the lead's session id. The lead's session id comes from the chat's init event.
const chatLeads = new Map();
chatService.subscribe((ev) => {
  if (ev.type === 'state' && ev.state === 'stopped') setTimeout(() => chatLeads.delete(ev.chatId), 60_000).unref?.();
  else if (linkChatEvent(liveState, chatLeads, ev, Date.now())) broadcastAgentState();
});
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => { chatService.stopAll(); process.exit(0); });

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
        workspaceChangeFilter.check(rel)
          .then((change) => {
            if (!change) return;
            broadcastChange(rel);
            if (change === 'write') return classifyWorkspaceActivity(rel);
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
        req.destroy();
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

let cachedGitUser = null;
/** The workspace git user.name, read once, for the "by" field of a checklist tick. */
function gitUserName() {
  if (cachedGitUser === null) {
    const out = spawnSync('git', ['config', 'user.name'], { cwd: WORKSPACE_ROOT, encoding: 'utf8', windowsHide: true });
    cachedGitUser = (out.status === 0 && String(out.stdout || '').trim()) || 'developer';
  }
  return cachedGitUser;
}

function isSafeWorkspaceFile(relPath = '') {
  const normalized = path.normalize(relPath).replace(/^(\.\.(\/|\\|$))+/, '');
  const fullPath = path.resolve(WORKSPACE_ROOT, normalized);
  if (fullPath !== WORKSPACE_ROOT && !fullPath.startsWith(WORKSPACE_ROOT + path.sep)) return null;
  return fullPath;
}

/**
 * Resolves a path for PUT /api/file. The `.wiki/` and `.wiki/raw/` checks run on the resolved path,
 * so `.wiki/../scripts/...` or `.wiki/./raw/...` cannot slip past a raw-string prefix test.
 */
function editableWikiFile(relPath = '') {
  const fullPath = isSafeWorkspaceFile(relPath);
  if (!fullPath) return null;
  let rel = path.relative(WORKSPACE_ROOT, fullPath).split(path.sep).join('/');
  if (process.platform === 'win32') rel = rel.toLowerCase();
  if (!rel.startsWith('.wiki/') || rel.startsWith('.wiki/raw/') || rel === '.wiki/raw') return null;
  return fullPath;
}

// GET /api/file serves only what the page reads (wiki pages, including read-only raw sources) and the
// workflow docs its own comment promises. Everything else, such as .env, .claude/, .cursor/mcp.json, and
// .scratch/dashboard-token-<port>, is refused.
const READABLE_DIRS = ['.wiki/', '.cursor/rules/', '.cursor/skills/', '.cursor/agents/'];
const READABLE_FILES = new Set(['agents.md', 'readme.md', 'usage_guide.md']);

function readableWorkspaceFile(relPath = '') {
  const fullPath = isSafeWorkspaceFile(relPath);
  if (!fullPath) return null;
  const rel = path.relative(WORKSPACE_ROOT, fullPath).split(path.sep).join('/');
  const lower = rel.toLowerCase();
  if (/(^|\/)(\.env[^/]*|dashboard-token-[^/]*)$/.test(lower)) return null;
  if (READABLE_FILES.has(lower) || READABLE_DIRS.some((dir) => lower.startsWith(dir))) return { fullPath, rel };
  return null;
}

const server = http.createServer(async (req, res) => {
  try {
    const parsedUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = parsedUrl.pathname;
    const verdict = checkRequest({ method: req.method, pathname, headers: req.headers, port: PORT, token: DASHBOARD_TOKEN, bindHost: HOST, remoteAddress: req.socket.remoteAddress });
    if (!verdict.ok) return sendJson(res, verdict.status, { error: verdict.error });

    // 1. SSE Live Reload Stream
    if (req.method === 'GET' && pathname === '/api/events') {
      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
      });
      res.write(`data: ${JSON.stringify({ type: 'connected', timestamp: new Date().toISOString() })}\n\n`);
      // A reconnecting tab may hold robots that left while it was offline.
      res.write(
        `data: ${JSON.stringify({ type: 'agent-state-updated', agentState: getAgentState(), timestamp: new Date().toISOString() })}\n\n`
      );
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

    // 2a. Office tab board data (DASH-1 Phase 5): the same ticket, wiki and security readers as
    // /api/overview and /api/security, shaped for the room boards. No GitHub release check here, so the
    // view can refetch it on every workspace change.
    if (req.method === 'GET' && pathname === '/api/office') {
      const [tickets, wikiAndLayer3, security] = await Promise.all([
        listAllTickets(),
        loadWikiAndLayer3Health(),
        loadSecurityOverview({ workspaceRoot: WORKSPACE_ROOT, workDir: SCRATCH_WORK_DIR, versionStatus: null }),
      ]);
      return sendJson(res, 200, buildOfficeData({ overview: { serverTime: new Date().toISOString(), tickets, ...wikiAndLayer3 }, security }));
    }

    // 2b. Live agent sessions (Cursor hooks + bot runs)
    if (req.method === 'GET' && pathname === '/api/agents') {
      return sendJson(res, 200, getAgentState());
    }

    if (req.method === 'GET' && pathname === '/api/models') {
      const models = await agentRunner.listModels();
      return sendJson(res, 200, { models, defaultModel: jiraSync.loadEnvConfig().botModel || null });
    }

    if (req.method === 'POST' && pathname === '/api/agent-events') {
      const body = await readJsonBody(req);
      const event = body?.eventName ? body : summariseHookPayload(body);
      if (ingestHook(liveState, event, Date.now())) broadcastAgentState();
      return sendJson(res, 202, { ok: true });
    }

    if (req.method === 'POST' && pathname === '/api/fallback/clear') {
      if (clearFallback(liveState)) broadcastAgentState();
      return sendJson(res, 200, { agentState: getAgentState() });
    }

    if (req.method === 'POST' && pathname === '/api/runs/authorise') {
      const ship = checkShipAuthorisation({ headers: req.headers, port: PORT, bindHost: HOST, shipSecret: SHIP_SECRET });
      if (!ship.ok) return sendJson(res, ship.status, { error: ship.error });
      const body = await readJsonBody(req);
      const ticketId = String(body.ticketId || '').trim().toUpperCase();
      if (!/^BS-\d+$/.test(ticketId)) return sendJson(res, 400, { error: 'Ticket ID must match BS-<number>.' });
      const grant = shipGrants.issue(ticketId);
      return sendJson(res, 201, { grantId: grant.id, ticketId, expiresAt: new Date(grant.expiresAt).toISOString() });
    }

    if (req.method === 'POST' && pathname === '/api/runs') {
      const body = await readJsonBody(req);
      try {
        const skillId = String(body.skillId || '');
        const profile = SKILL_AGENT_PROFILE[skillId];
        if (!profile) return sendJson(res, 400, { error: `Unknown skill: ${skillId}` });
        const ticketId = body.ticketId ? String(body.ticketId).trim().toUpperCase() : '';
        if (ticketId && !/^BS-\d+$/.test(ticketId)) return sendJson(res, 400, { error: 'Ticket ID must match BS-<number>.' });
        if (profile.needsTicket && !ticketId) return sendJson(res, 400, { error: `/${skillId} needs a ticket ID.` });
        const runMode = runModeForSkill(skillId);
        let authorisedAt = null;
        if (runMode === 'ship') {
          const used = shipGrants.consume(body.grantId, ticketId);
          if (!used.ok) return sendJson(res, 403, { error: used.error });
          authorisedAt = new Date(used.grant.issuedAt).toISOString();
        }
        const model = agentRunner.resolveModel(body.model);
        if (model.error) return sendJson(res, 400, { error: model.error });
        const slashCommand = buildSlashCommand(skillId, ticketId);
        const session = agentRunner.start({
          id: `run-${Date.now().toString(36)}`,
          skillId,
          ticketId: ticketId || null,
          slashCommand,
          runMode,
          authorisedAt,
          model: model.model,
        });
        return sendJson(res, 201, { run: session, slashCommand, agentState: getAgentState() });
      } catch (err) {
        return sendJson(res, 400, { error: err.message });
      }
    }

    const runActionMatch = pathname.match(/^\/api\/runs\/([a-zA-Z0-9-]+)(?:\/(message|stop|park))?$/);
    if (runActionMatch && req.method === 'GET' && !runActionMatch[2]) {
      const session = liveState.sessions.find((item) => item.id === runActionMatch[1]);
      if (!session) return sendJson(res, 404, { error: 'That run does not exist.' });
      return sendJson(res, 200, { run: session });
    }
    if (runActionMatch && req.method === 'POST' && runActionMatch[2] === 'message') {
      const body = await readJsonBody(req);
      const text = String(body.text || '').trim();
      if (!text) return sendJson(res, 400, { error: 'Message text is required.' });
      const target = liveState.sessions.find((item) => item.id === runActionMatch[1]);
      if (target?.runMode === 'ship' && !agentRunner.isActive(target.id)) {
        const used = shipGrants.consume(body.grantId, target.ticketId);
        if (!used.ok) return sendJson(res, 403, { error: used.error, needsGrant: true });
      }
      const result = agentRunner.message(runActionMatch[1], text);
      if (result.error) return sendJson(res, result.status || 400, { error: result.error });
      return sendJson(res, 200, { run: result.session, agentState: getAgentState() });
    }
    if (runActionMatch && req.method === 'POST' && runActionMatch[2] === 'stop') {
      agentRunner.stop(runActionMatch[1]);
      return sendJson(res, 200, { ok: true, agentState: getAgentState() });
    }
    if (runActionMatch && req.method === 'POST' && runActionMatch[2] === 'park') {
      const session = liveState.sessions.find((item) => item.id === runActionMatch[1]);
      if (!session) return sendJson(res, 404, { error: 'That run does not exist.' });
      if (session.source === 'bot' && session.runStatus === 'running') agentRunner.stop(session.id);
      session.activityState = 'idle';
      session.zone = 'general';
      session.runStatus = session.runStatus === 'running' ? 'stopped' : session.runStatus;
      session.message = 'Parked.';
      session.updatedAt = new Date().toISOString();
      broadcastAgentState();
      return sendJson(res, 200, { agentState: getAgentState() });
    }
    if (runActionMatch && req.method === 'DELETE' && !runActionMatch[2]) {
      if (agentRunner.isActive(runActionMatch[1])) agentRunner.stop(runActionMatch[1]);
      if (!dismissSession(liveState, runActionMatch[1])) return sendJson(res, 404, { error: 'That run does not exist.' });
      broadcastAgentState();
      return sendJson(res, 200, { ok: true, agentState: getAgentState() });
    }

    // Chat panels (DASH-2): /api/chats/*
    if (await handleChatApi(req, res, { service: chatService, url: parsedUrl, sendJson, readJsonBody, workspaceRoot: WORKSPACE_ROOT, panels: officePanels })) return;

    // Personal to-do API. Runs before any ticket route.
    if (pathname === '/api/todos' || pathname.startsWith('/api/todos/')) {
      await handleTodoApi(req, res, pathname);
      return;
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
      if (existing.recommendedModel !== undefined && !VALID_TIERS.has(existing.recommendedModel)) {
        existing.recommendedModel = 'Tier Standard';
      }
      existing.lastUpdated = new Date().toISOString().slice(0, 10);

      await fsp.writeFile(manifestPath, JSON.stringify(existing, null, 2) + '\n', 'utf8');
      broadcastChange(`.scratch/work/${ticketId}/manifest.json`);
      const updated = await loadTicket(ticketId, true);
      return sendJson(res, 200, updated);
    }

    // 6. Save Ticket Markdown Artifact (any key in TICKET_ARTIFACT_FILES)
    const artifactMatch = pathname.match(/^\/api\/tickets\/(BS-\d+)\/artifact\/([a-zA-Z]+)$/i);
    if (req.method === 'PUT' && artifactMatch) {
      const ticketId = artifactMatch[1].toUpperCase();
      const artifactKey = artifactMatch[2];
      const fileName = TICKET_ARTIFACT_FILES[artifactKey];
      if (!fileName) return sendJson(res, 400, { error: `Invalid artifact key: ${artifactKey}` });
      if (READ_ONLY_ARTIFACT_KEYS.has(artifactKey)) {
        return sendJson(res, 403, { error: `${fileName} changes only through its tick boxes (PUT /api/manual-checklist).` });
      }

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

    // 6b. Tick or untick one manual test checklist item. Writes only items[].verified in
    // .scratch/work/<ID>/manual-test-checklist.json; checkRequest above applies the same token rules as PUT /api/file.
    if (req.method === 'PUT' && pathname === '/api/manual-checklist') {
      const body = await readJsonBody(req);
      const result = await writeVerification({
        workDir: SCRATCH_WORK_DIR,
        body,
        by: gitUserName(),
        on: new Date().toISOString().slice(0, 10),
      });
      if (result.status === 200) broadcastChange(result.body.relPath);
      return sendJson(res, result.status, result.body);
    }

    // 7. Read a workspace doc the page shows (.wiki/*, .cursor/{rules,skills,agents}/*, AGENTS.md, README.md, USAGE_GUIDE.md)
    if (req.method === 'GET' && pathname === '/api/file') {
      const relPath = parsedUrl.searchParams.get('path') || '';
      const readable = readableWorkspaceFile(relPath);
      if (!readable) return sendJson(res, 403, { error: `The dashboard does not serve ${relPath}.` });
      if (!fs.existsSync(readable.fullPath) || !fs.statSync(readable.fullPath).isFile()) {
        return sendJson(res, 404, { error: `File not found: ${relPath}` });
      }
      const content = await readSafeText(readable.fullPath);
      return sendJson(res, 200, {
        relPath,
        content,
        immutable: readable.rel.toLowerCase().startsWith('.wiki/raw/'),
      });
    }

    // 8. Save Edits to Layer 2 Wiki File (Protects Layer 1 .wiki/raw/ immutability)
    if (req.method === 'PUT' && pathname === '/api/file') {
      const body = await readJsonBody(req);
      const fullPath = editableWikiFile(String(body.relPath || ''));
      if (!fullPath) {
        return sendJson(res, 403, {
          error: 'Only Layer 2 (.wiki/) files can be edited here. Layer 1 (.wiki/raw/) is immutable.',
        });
      }
      const relPath = path.relative(WORKSPACE_ROOT, fullPath).split(path.sep).join('/');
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

    // 9b. Jira sync (read-only Jira via Claude Code CLI + Atlassian MCP). Runs at startup and on Sync now.
    if (req.method === 'GET' && pathname === '/api/jira/status') {
      return sendJson(res, 200, { ...jiraSync.getCheckStatus(), autoSync: await autoSync.readStatus() });
    }
    if (req.method === 'POST' && pathname === '/api/jira/sync') {
      const current = await autoSync.readStatus();
      if (autoSync.isAutoSyncRunning() || autoSync.RUNNING_STATES.includes(current?.state)) {
        return sendJson(res, 409, { error: 'A sync is already running.' });
      }
      startAutoSync({ manual: true });
      return sendJson(res, 202, { started: true });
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

    // 9b1. PRs tab: reviews waiting on you and PRs you raised, from read-only gh calls. ?refresh=1 skips the cache.
    if (req.method === 'GET' && pathname === '/api/prs') {
      const data = await prService.get({ force: parsedUrl.searchParams.get('refresh') === '1' });
      return sendJson(res, 200, await withLocalTickets(data));
    }

    // 9b1b. Security tab: latest sec-baseline run per repo, SEC tickets opened from findings, and
    // whether the installed scanner is the latest release. Read-only; ?refresh=1 re-reads GitHub.
    if (req.method === 'GET' && pathname === '/api/security') {
      const versionStatus = await secBaselineStatus({ refresh: parsedUrl.searchParams.get('refresh') === '1' });
      return sendJson(res, 200, await loadSecurityOverview({ workspaceRoot: WORKSPACE_ROOT, workDir: SCRATCH_WORK_DIR, versionStatus }));
    }

    // 9b2. Galaxy tab data, built by `npm run galaxy`. Read-only.
    if (req.method === 'GET' && pathname === '/api/galaxy') {
      const result = await loadGalaxy(GALAXY_PATH);
      return sendJson(res, result.status, result.body);
    }

    // 9b2b. The Galaxy tab's Workflow map, built live from the Layer 3 files. Read-only.
    if (req.method === 'GET' && pathname === '/api/galaxy/workflow') {
      const result = await loadWorkflowGalaxy(WORKSPACE_ROOT);
      return sendJson(res, result.status, result.body);
    }

    // 9b2c. Workflow map ticket comets (phase W3): every manifest, its evidence files and its next command.
    // The next command comes from getRecommendedAction after the same normalising the ticket card does. Read-only.
    if (req.method === 'GET' && pathname === '/api/galaxy/workflow/tickets') {
      const contractState = computeContractState(SCRATCH_WORK_DIR);
      return sendJson(res, 200, await listWorkflowComets({
        workDir: SCRATCH_WORK_DIR,
        recommend: (manifest, { brief }) => {
          manifest.ticketType = normalizeTicketType(manifest, brief);
          const siblingSync = siblingSyncFor(contractState, manifest.ticketId);
          if (siblingSync.stale || manifest.siblingSync) manifest.siblingSync = siblingSync;
          return getRecommendedAction(manifest);
        },
      }));
    }

    // 9b3. Galaxy ticket overlay: tickets with a tech spec, and one ticket's planned files on the map. Read-only.
    if (req.method === 'GET' && pathname === '/api/galaxy/tickets') {
      return sendJson(res, 200, { tickets: await listOverlayTickets(SCRATCH_WORK_DIR) });
    }
    const galaxyTicketMatch = pathname.match(/^\/api\/galaxy\/ticket\/([^/]+)$/);
    if (req.method === 'GET' && galaxyTicketMatch) {
      const result = await loadTicketOverlay({ workDir: SCRATCH_WORK_DIR, galaxyPath: GALAXY_PATH, ticketId: decodeURIComponent(galaxyTicketMatch[1]) });
      return sendJson(res, result.status, result.body);
    }

    // 9c. Pinned local Three.js r186. Nothing else under node_modules is exposed.
    if (req.method === 'GET' && pathname.startsWith('/vendor/three/')) {
      const resolved = resolveThreeVendor(pathname, { buildRoot: THREE_BUILD_DIR, addonsRoot: THREE_ADDONS_DIR });
      if (!resolved.file || !fs.existsSync(resolved.file) || !fs.statSync(resolved.file).isFile()) {
        return sendJson(res, 404, { error: 'Not Found' });
      }
      const content = await fsp.readFile(resolved.file);
      const mime = VENDOR_MIME[path.extname(resolved.file).toLowerCase()] || 'application/octet-stream';
      res.writeHead(200, { 'Content-Type': mime, 'Cache-Control': 'no-cache' });
      res.end(content);
      return;
    }

    // Personal to-do screen. Same containment check as dashboard/public, with a trailing
    // separator so a sibling folder cannot match. A miss stays a 404.
    if (req.method === 'GET' && (pathname === '/todos' || pathname.startsWith('/todos/'))) {
      const relative = pathname === '/todos' ? '/index.html' : pathname.slice('/todos'.length);
      const safeTodoPath = path.resolve(TODOS_PUBLIC_DIR, `.${relative.startsWith('/') ? relative : `/${relative}`}`);
      const prefix = TODOS_PUBLIC_DIR.endsWith(path.sep) ? TODOS_PUBLIC_DIR : `${TODOS_PUBLIC_DIR}${path.sep}`;
      if (safeTodoPath.startsWith(prefix) && fs.existsSync(safeTodoPath) && fs.statSync(safeTodoPath).isFile()) {
        const ext = path.extname(safeTodoPath).toLowerCase();
        const mime = MIME_TYPES[ext] || 'application/octet-stream';
        const content = await fsp.readFile(safeTodoPath);
        res.writeHead(200, { 'Content-Type': mime, 'Cache-Control': 'no-cache' });
        res.end(content);
        return;
      }
      return sendJson(res, 404, { error: 'Not Found' });
    }

    // 10. Static Files from dashboard/public/
    let staticFile = pathname === '/' ? '/index.html' : pathname;
    const safeStaticPath = path.resolve(PUBLIC_DIR, '.' + staticFile);
    if (safeStaticPath.startsWith(PUBLIC_DIR) && fs.existsSync(safeStaticPath) && fs.statSync(safeStaticPath).isFile()) {
      const ext = path.extname(safeStaticPath).toLowerCase();
      const mime = MIME_TYPES[ext] || 'application/octet-stream';
      let content = await fsp.readFile(safeStaticPath);
      if (path.basename(safeStaticPath) === 'index.html') {
        content = content
          .toString('utf8')
          .replace(
            '<head>',
            `<head>\n  <meta name="brommie-token" content="${DASHBOARD_TOKEN}" />\n  <meta name="brommie-ship-secret" content="${SHIP_SECRET}" />`
          );
        res.writeHead(200, { 'Content-Type': mime, 'Cache-Control': 'no-store' });
        res.end(content);
        return;
      }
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
setInterval(sweepLiveSessions, 1000);
setTimeout(() => agentRunner.listModels().catch(() => {}), 1500).unref();

// Jira sync: a cheap probe finds tickets that moved in Jira, then a background Claude Code agent
// syncs them (dashboard/auto-sync.mjs). It runs once at dashboard start (JIRA_AUTO_SYNC=off skips
// that) and whenever the bell's Sync now button calls POST /api/jira/sync. There is no timer.
async function startAutoSync({ manual = false } = {}) {
  try {
    const status = await autoSync.runAutoSync({
      manual,
      guard: withJiraSyncGuard,
      log: (msg) => console.log(`[auto-sync] ${msg}`),
      onStatus: (status) => {
        const payload = JSON.stringify({ type: 'auto-sync', status });
        for (const client of sseClients) client.write(`data: ${payload}

`);
      },
    });
    if (status?.skipped) console.log(`[auto-sync] skipped: ${status.skipped}`);
  } catch (err) {
    console.warn(`[auto-sync] ${err.message}`);
  } finally {
    broadcastChange('.scratch/work/jira-check');
  }
}
setTimeout(() => startAutoSync(), 3000);
// Warm the PRs tab cache so the review badge is ready when the page loads.
setTimeout(() => prService.get().catch((err) => console.warn(`[prs] ${err.message}`)), 1000).unref();
// Check the company security scanner against its latest release so the bell can say when it is outdated.
setTimeout(() => secBaselineStatus(), 2000).unref();

server.listen(PORT, HOST, () => {
  console.log(`\n======================================================================`);
  console.log(`  BROMPTON ENGINEERING WORKSPACE`);
  console.log(`  URL:       http://${HOST}:${PORT}`);
  console.log(`  Workspace: ${WORKSPACE_ROOT}`);
  console.log(`======================================================================\n`);
});
