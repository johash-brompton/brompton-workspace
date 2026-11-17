// Brompton Workspace — Clean Document-First Frontend Application

import './api-token.js';
import { initRobotPod } from './robot-pod.js';
import { copyJiraTechnicalAnalysis } from './jira-clipboard.js';
import { resolveTechSpecMode, techSpecArtifactKey } from './tech-spec-mode.js';
import { checklistChipHtml, renderChecklistPanelHtml } from './manual-checklist.js';
import {
  ROLE_PRESETS,
  adjacentSequenceId,
  allItems,
  codeProjectionEmptyMessage,
  layoutBlueprint,
  matchingItemIds,
  moveSelection,
  sequenceBoundary,
  structuralProblems,
  visiblePlan,
} from './blueprint-model.js';

let robotPod = null; // 3D agent companion pod, created in init()

const state = {
  overview: null,
  activeView: 'tickets',
  activeTicketId: null,
  activeTicketSubTab: 'overview', // 'overview' | 'po' | 'techspec' | 'prqa' | 'review'
  activeTechSpecMode: null, // null opens the Implementation Blueprint | 'blueprint' | 'jira' | 'agent'
  blueprintPresentOpen: false,
  blueprintQuery: '',
  blueprintSelectedId: null,
  blueprintRole: 'overview',
  blueprintHiddenStepIds: [],
  blueprintDrawerOpen: true,
  isEditingTicketArtifact: false,
  showTicketProperties: false,
  railInline: false, // below 1280px the rail renders above the tabs when this is on
  agentState: null, // latest robot sessions, used by the rail's Agent activity card
  acFilter: 'ALL', // 'ALL' | 'RED' | 'GREEN' (requirement cards on Overview)
  readinessFilter: [], // empty = any status; else BLOCKED | PO | READY, matched as a union
  waveGrouping: true, // group Epic children by implementation wave
  collapsedWaves: {}, // `${epicId}::${phase}` -> true when collapsed
  editorDirty: false,
  detailsOpen: {}, // data-persist id -> open state, survives re-renders and live reloads
  showAdvancedFilters: false,
  openFilterPanel: null, // 'type' | 'status' | 'scope' | 'filters' | 'list' | null
  roadmapScope: 'all', // 'all' | 'scaffolded'
  collapsedEpics: {}, // epicId -> true when collapsed
  previewRoadmapChild: null, // unscaffolded child story preview
  epicDiagramOpen: false,
  epicDiagramEpicId: null,
  epicDiagramView: 'flow', // 'flow' | 'uml'
  epicDiagramSelectedId: null,
  ticketStageFilter: 'ALL',
  ticketTypeFilter: [], // empty = every type; else STORY | BUG | EPIC | TASK
  ticketRepoFilter: 'ALL',
  ticketEpicFilter: 'ALL',
  ticketSearchQuery: '',
  wikiCategoryFilter: 'ALL',
  wikiSearchQuery: '',
  activeWikiRelPath: '.wiki/INDEX.md',
  activeWikiContent: '',
  activeWikiImmutable: false,
  isEditingWiki: false,
  drawerOpen: false,
};

const STAGE_LABELS = {
  REFINING: 'Refining',
  BLOCKED_ON_PO: 'Blocked on PO',
  READY_FOR_TECH_SPEC: 'Ready for Tech Spec',
  READY_TO_IMPLEMENT: 'Ready to Implement',
  IN_REVIEW: 'In Review',
  DONE: 'Done',
  CLOSED: 'Closed (no change)',
};

// The stepper's six steps. CLOSED is not a step: a closed ticket shows a note instead.
const STEPPER_STAGES = ['REFINING', 'BLOCKED_ON_PO', 'READY_FOR_TECH_SPEC', 'READY_TO_IMPLEMENT', 'IN_REVIEW', 'DONE'];

const TYPE_LABELS = {
  STORY: 'Story',
  BUG: 'Bug',
  EPIC: 'Epic',
  TASK: 'Task',
};

const READINESS_FILTER_LABELS = {
  BLOCKED: 'Blocked',
  PO: 'Open questions',
  READY: 'Ready',
};

const STAGE_FILTER_LABELS = {
  REFINING: 'Refining',
  BLOCKED_ON_PO: 'Blocked on product owner',
  READY_FOR_TECH_SPEC: 'Ready for Tech Spec',
  READY_TO_IMPLEMENT: 'Ready to implement',
  IN_REVIEW: 'In review',
  DONE: 'Done',
  CLOSED: 'Closed in Jira (no change)',
};

const WIKI_CATEGORY_LABELS = {
  index: 'Index',
  log: 'Activity Log',
  architecture: 'Architecture',
  invariants: 'Invariants',
  domain: 'Domain Guide',
  decisions: 'Decision (ADR)',
  systems: 'System',
  tickets: 'Ticket note',
  raw: 'Reference',
  root: 'Guide',
};

const TAB_TO_ARTIFACT_KEY = {
  overview: 'brief',
  po: 'poQuestions',
  techspec: 'jiraTechAnalysis', // overridden by activeTechSpecMode when on Tech Spec tab
  prqa: 'prAndQaHandover',
  review: 'reviewFindings',
};

const ARTIFACT_FILENAMES = {
  brief: 'brief.md',
  poQuestions: 'po-questions.md',
  jiraTechAnalysis: 'jira-tech-analysis.md',
  agentTechSpec: 'agent-tech-spec.md',
  implementationPlan: 'implementation-plan.json',
  prAndQaHandover: 'pr-and-qa-handover.md',
  reviewFindings: 'review-findings.md',
};

const TIER_LABELS = {
  S: 'Tier S: Concise',
  M: 'Tier M: Standard',
  L: 'Tier L: Deep Slice',
};

function getTechSpecArtifactKey(ticket) {
  return techSpecArtifactKey(resolveTechSpecMode(state.activeTechSpecMode, ticket));
}

let blueprintMount = null;
let presentBlueprintMount = null;
let blueprintGeneration = 0;
let blueprintOpenSection = 'what-happens';
let blueprintOpenSectionItemId = null;

function destroyBlueprintMount() {
  blueprintGeneration += 1;
  blueprintMount?.destroy?.();
  blueprintMount = null;
}

function renderDevSpCardHtml(devStoryPoints) {
  if (!devStoryPoints || typeof devStoryPoints.total !== 'number') {
    return `
      <div class="dev-sp-card dev-sp-card-empty">
        <div class="dev-sp-card-title">Dev Total SPs</div>
        <p class="text-muted">Not sized yet. Run <code>/technical-analysis</code> to calculate 0.5-increment Dev SPs and assign Tier S / M / L.</p>
      </div>`;
  }
  const tier = devStoryPoints.tier || '?';
  const days = Number(devStoryPoints.total).toFixed(1);
  const factors = [
    { key: 'base', label: 'Base', title: 'Base implementation scope', value: devStoryPoints.baseScopeSp },
    { key: 'ui', label: 'UI / SDK', title: 'UI, styling and browser SDKs', value: devStoryPoints.uiAndSdkSp },
    { key: 'cms', label: 'CMS / Ext', title: 'CMS, admin and external systems', value: devStoryPoints.cmsAndExternalSp },
    { key: 'ssr', label: 'SSR / Blast', title: 'SSR, hydration and blast radius', value: devStoryPoints.ssrAndBlastRadiusSp },
  ];
  const factorTotal = factors.reduce((sum, f) => sum + (Number(f.value) || 0), 0);
  const bar = factors
    .filter((f) => Number(f.value) > 0)
    .map(
      (f) =>
        `<span class="effort-seg effort-${f.key}" style="flex-grow:${Number(f.value)}" title="${escapeHtml(f.label)} ${escapeHtml(
          String(f.value)
        )} SP"></span>`
    )
    .join('');
  const legend = factors
    .map(
      (f) =>
        `<span class="effort-legend-item" title="${escapeHtml(f.title)}"><span class="effort-swatch effort-${f.key}"></span>${escapeHtml(
          f.label
        )} <strong>${escapeHtml(String(f.value ?? '—'))}</strong></span>`
    )
    .join('');
  const refs = (Array.isArray(devStoryPoints.referenceTickets) ? devStoryPoints.referenceTickets : []).map(parseReferenceTicket);
  return `
    <section class="dev-sp-strip" aria-label="Dev story points">
      <div class="dev-sp-cell">
        <div class="stat-label">Dev estimate</div>
        <div class="stat-value">${escapeHtml(String(devStoryPoints.total))}<span class="stat-unit">SP</span></div>
        <div class="stat-sub">About ${escapeHtml(days)} tracked days</div>
        <span class="badge badge-tier-${escapeHtml(String(tier).toLowerCase())}">${escapeHtml(TIER_LABELS[tier] || `Tier ${tier}`)}</span>
      </div>
      <div class="dev-sp-cell dev-sp-effort">
        <div class="stat-label">Where the effort goes</div>
        <div class="effort-bar" role="img" aria-label="Effort split">${bar || '<span class="effort-seg effort-empty"></span>'}</div>
        <div class="effort-legend">${legend}</div>
        ${factorTotal && factorTotal !== Number(devStoryPoints.total) ? `<div class="stat-sub">Factors add to ${escapeHtml(String(factorTotal))} SP</div>` : ''}
      </div>
      <div class="dev-sp-cell dev-sp-refs">
        <div class="stat-label">Sized against</div>
        ${
          refs.length
            ? `<ul class="sized-against">${refs
                .map(
                  (r) => `<li>
                    <span class="sized-id">${escapeHtml(r.id || r.raw)}</span>
                    <span class="sized-scope" title="${escapeHtml(r.scope)}">${escapeHtml(r.scope)}</span>
                    ${r.sp != null ? `<span class="sized-sp">${escapeHtml(String(r.sp))} SP</span>` : ''}
                  </li>`
                )
                .join('')}</ul>`
            : '<p class="stat-sub">No comparison tickets recorded.</p>'
        }
      </div>
      ${
        devStoryPoints.rationale
          ? `<div class="dev-sp-rationale callout callout-info">${INFO_ICON}<p>${escapeHtml(devStoryPoints.rationale)}</p></div>`
          : ''
      }
    </section>`;
}

const INFO_ICON =
  '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>';

/** Splits "BS-3429 (5.5 SP — scope)" into its parts; anything else is kept whole as the scope. */
function parseReferenceTicket(raw) {
  const text = String(raw || '');
  const match = text.match(/^\s*(BS-\d+)\s*\(\s*(\d+(?:\.\d+)?)\s*SP\s*[—–-]\s*(.+?)\)\s*$/i);
  if (!match) {
    const id = text.match(/BS-\d+/i)?.[0]?.toUpperCase() || '';
    return { raw: text, id, sp: null, scope: id ? text.replace(id, '').replace(/^[\s:—–-]+/, '') : text };
  }
  return { raw: text, id: match[1].toUpperCase(), sp: Number(match[2]), scope: match[3] };
}

// ---------------------------------------------------------------------------
// Utility & Clipboard Helpers
// ---------------------------------------------------------------------------

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function parseDate(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** "26 Oct", or "26 Oct 2025" outside the current year. Date-only strings carry no time. */
function formatShortDate(value) {
  const date = parseDate(value);
  if (!date) return value ? String(value) : '';
  const base = `${date.getDate()} ${MONTHS_SHORT[date.getMonth()]}`;
  return date.getFullYear() === new Date().getFullYear() ? base : `${base} ${date.getFullYear()}`;
}

function formatDateTime(value) {
  const date = parseDate(value);
  if (!date) return value ? String(value) : '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(String(value))) return formatShortDate(value);
  const time = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  const today = new Date();
  if (date.toDateString() === today.toDateString()) return `Today at ${time}`;
  return `${formatShortDate(value)}, ${time}`;
}

function timeAgo(value) {
  const date = parseDate(value);
  if (!date) return '';
  const seconds = Math.round((Date.now() - date.getTime()) / 1000);
  if (seconds < 45) return 'just now';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days === 1) return 'yesterday';
  if (days < 7) return `${days} days ago`;
  return formatShortDate(value);
}

function showToast(message) {
  const container = document.getElementById('toastContainer');
  if (!container) return;
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => {
    el.remove();
  }, 2600);
}

// Remember the last clicked button so every copy action can confirm right where the eyes are.
let lastClickedButton = null;
document.addEventListener(
  'click',
  (e) => {
    lastClickedButton = e.target.closest?.('button, .drawer-command-row') || null;
  },
  true
);

function flashCopied(btn) {
  if (!btn || !btn.isConnected || btn.classList.contains('is-copied')) return;
  const original = btn.innerHTML;
  btn.classList.add('is-copied');
  btn.innerHTML = '&#10003; Copied!';
  setTimeout(() => {
    if (!btn.isConnected) return;
    btn.classList.remove('is-copied');
    btn.innerHTML = original;
  }, 1400);
}

async function copyJiraAnalysis(markdown, label = 'Copied Jira Technical Analysis') {
  if (!markdown) {
    showToast('Nothing to copy in this block yet.');
    return;
  }
  const target = lastClickedButton;
  try {
    const mode = await copyJiraTechnicalAnalysis(markdown, {
      clipboard: navigator.clipboard,
      ClipboardItem: window.ClipboardItem,
      writePlain: async (plain) => {
        const ta = document.createElement('textarea');
        ta.value = plain;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
      },
    });
    if (target && target.tagName === 'BUTTON') flashCopied(target);
    showToast(mode === 'rich' ? label : `${label} (plain text)`);
  } catch {
    showToast('Could not copy the Jira analysis.');
  }
}

async function copyToClipboard(text, label = 'Copied to clipboard', btn = null) {
  if (!text) {
    showToast('Nothing to copy in this block yet.');
    return;
  }
  const target = btn || lastClickedButton;
  if (target && target.tagName === 'BUTTON') flashCopied(target);
  try {
    await navigator.clipboard.writeText(text);
    showToast(label);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
    showToast(label);
  }
}

function getStageBadgeClass(stage) {
  switch (stage) {
    case 'DONE':
    case 'READY_TO_IMPLEMENT':
      return 'badge-green';
    case 'BLOCKED_ON_PO':
      return 'badge-red';
    case 'REFINING':
    case 'READY_FOR_TECH_SPEC':
      return 'badge-amber';
    case 'IN_REVIEW':
      return 'badge-purple';
    case 'CLOSED':
      return 'badge-neutral';
    default:
      return 'badge-blue';
  }
}

function formatStageLabel(stage) {
  return STAGE_LABELS[stage] || stage;
}

function formatTypeLabel(ticketType) {
  return TYPE_LABELS[ticketType] || ticketType || 'Story';
}

function getTypeBadgeClass(ticketType) {
  switch (ticketType) {
    case 'BUG':
      return 'badge-red';
    case 'EPIC':
      return 'badge-purple';
    case 'TASK':
      return 'badge-amber';
    case 'STORY':
    default:
      return 'badge-blue';
  }
}

function getSeverityBadgeClass(severity) {
  switch (String(severity || '').toUpperCase()) {
    case 'CRITICAL':
    case 'HIGH':
      return 'badge-red';
    case 'MEDIUM':
      return 'badge-amber';
    case 'LOW':
      return 'badge-green';
    default:
      return 'badge-neutral';
  }
}

function getPriorityBadgeClass(priority) {
  switch (String(priority || '').toUpperCase()) {
    case 'P1':
      return 'badge-red';
    case 'P2':
      return 'badge-amber';
    case 'P3':
      return 'badge-blue';
    case 'P4':
      return 'badge-neutral';
    default:
      return 'badge-neutral';
  }
}

function renderBugTriageBadgesHtml(bugTriage) {
  if (!bugTriage || typeof bugTriage !== 'object') return '';
  const parts = [];
  if (bugTriage.severity && bugTriage.severity !== 'UNKNOWN') {
    parts.push(
      `<span class="badge ${getSeverityBadgeClass(bugTriage.severity)}" title="Technical severity">Sev: ${escapeHtml(
        bugTriage.severity
      )}</span>`
    );
  }
  if (bugTriage.priority && bugTriage.priority !== 'UNKNOWN') {
    parts.push(
      `<span class="badge ${getPriorityBadgeClass(bugTriage.priority)}" title="Business priority">Pri: ${escapeHtml(
        bugTriage.priority
      )}</span>`
    );
  }
  if (bugTriage.rcaConfidence) {
    const confClass =
      String(bugTriage.rcaConfidence).toUpperCase() === 'HIGH'
        ? 'badge-green'
        : String(bugTriage.rcaConfidence).toUpperCase() === 'MEDIUM'
          ? 'badge-amber'
          : 'badge-neutral';
    parts.push(
      `<span class="badge ${confClass}" title="Probable RCA confidence">RCA: ${escapeHtml(
        bugTriage.rcaConfidence
      )}</span>`
    );
  }
  if (bugTriage.disposition) {
    parts.push(
      `<span class="badge badge-purple" title="Triage disposition">${escapeHtml(bugTriage.disposition)}</span>`
    );
  }
  if (bugTriage.duplicateOf) {
    parts.push(
      `<span class="badge badge-neutral" title="Likely duplicate">Dup of ${escapeHtml(
        bugTriage.duplicateOf
      )}</span>`
    );
  }
  return parts.join('');
}

function hasActiveTicketFilters() {
  return (
    state.ticketStageFilter !== 'ALL' ||
    state.ticketTypeFilter.length > 0 ||
    state.ticketRepoFilter !== 'ALL' ||
    state.ticketEpicFilter !== 'ALL' ||
    state.readinessFilter.length > 0 ||
    state.roadmapScope === 'scaffolded' ||
    Boolean(state.ticketSearchQuery.trim())
  );
}

function resetTicketFilters() {
  state.ticketStageFilter = 'ALL';
  state.ticketTypeFilter = [];
  state.ticketRepoFilter = 'ALL';
  state.ticketEpicFilter = 'ALL';
  state.readinessFilter = [];
  state.roadmapScope = 'all';
  state.ticketSearchQuery = '';

  const searchInput = document.getElementById('ticketFilterSearch');
  if (searchInput) searchInput.value = '';
  const stageSelect = document.getElementById('ticketStageFilter');
  if (stageSelect) stageSelect.value = 'ALL';
  const repoSelect = document.getElementById('ticketRepoFilter');
  if (repoSelect) repoSelect.value = 'ALL';
  const epicSelect = document.getElementById('ticketEpicFilter');
  if (epicSelect) epicSelect.value = 'ALL';

  renderTicketSidebar();
}

function getReadinessFlags(item) {
  const reqs = item.requirementsSummary || {};
  const stage = item.workflowStage || null;
  const statusColor =
    item.statusColor ||
    (Number(reqs.red || 0) > 0 ? 'RED' : Number(reqs.green || 0) > 0 ? 'GREEN' : 'UNKNOWN');
  return {
    blocked: statusColor === 'RED' || stage === 'BLOCKED_ON_PO',
    hasPo: Number(item.openPoQuestionsCount || 0) > 0,
    ready: statusColor === 'GREEN' || stage === 'READY_TO_IMPLEMENT' || stage === 'DONE',
  };
}

function matchesReadinessFilter(item) {
  if (state.readinessFilter.length === 0) return true;
  const f = getReadinessFlags(item);
  return state.readinessFilter.some((key) => {
    if (key === 'BLOCKED') return f.blocked;
    if (key === 'PO') return f.hasPo;
    if (key === 'READY') return f.ready && !f.blocked;
    return false;
  });
}

function ticketMatchesFilters(manifestLike, opts = {}) {
  const ticketType = manifestLike.ticketType || 'STORY';
  if (!matchesReadinessFilter(manifestLike)) return false;
  const query = state.ticketSearchQuery.trim().toLowerCase();
  const parentEpicId = manifestLike.parentEpicId || null;
  const workflowStage = manifestLike.workflowStage || null;
  const repos = manifestLike.targetRepositories || [];

  if (state.ticketTypeFilter.length > 0 && !state.ticketTypeFilter.includes(ticketType)) {
    return false;
  }
  if (state.ticketStageFilter !== 'ALL') {
    if (!workflowStage || workflowStage !== state.ticketStageFilter) {
      if (!opts.allowMissingStage) return false;
    }
  }
  if (state.ticketRepoFilter !== 'ALL') {
    if (opts.allowMissingRepos) {
      // roadmap-only children may not have repos yet
    } else if (!repos.includes(state.ticketRepoFilter)) {
      return false;
    }
  }
  if (state.ticketEpicFilter === 'NONE') {
    if (parentEpicId || ticketType === 'EPIC') return false;
  } else if (state.ticketEpicFilter !== 'ALL') {
    if (ticketType === 'EPIC') {
      if (manifestLike.ticketId !== state.ticketEpicFilter) return false;
    } else if (parentEpicId !== state.ticketEpicFilter) {
      return false;
    }
  }
  if (query) {
    const haystack = [
      manifestLike.ticketId,
      manifestLike.title,
      parentEpicId || '',
      ticketType,
      formatTypeLabel(ticketType),
      manifestLike.implementationPhase || '',
    ]
      .join(' ')
      .toLowerCase();
    if (!haystack.includes(query)) return false;
  }
  return true;
}

function getFilteredTickets() {
  if (!state.overview) return [];
  return state.overview.tickets.filter((t) => ticketMatchesFilters(t.manifest));
}

function getEpicHierarchy(epicId) {
  return state.overview?.epicHierarchies?.[epicId] || null;
}

function getEpicIdForTicket(manifest) {
  if (!manifest) return null;
  if (manifest.ticketType === 'EPIC') return manifest.ticketId;
  return manifest.parentEpicId || null;
}

function listRank(item) {
  const stage = item.workflowStage;
  const blocked = item.statusColor === 'RED' || stage === 'BLOCKED_ON_PO';
  if (blocked) return 0;
  if (stage === 'CLOSED') return 3;
  if (stage === 'DONE') return 2;
  return 1;
}

function sortForList(items) {
  return items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => listRank(a.item) - listRank(b.item) || a.index - b.index)
    .map((row) => row.item);
}

function describeRowStatus(item, { isEpic = false } = {}) {
  if (isEpic) {
    const blocked = Number(item.progress?.red || 0);
    const ready = Number(item.progress?.green || 0);
    if (blocked > 0) return { text: `${blocked} blocked`, blocked: true };
    if (ready > 0) return { text: `${ready} ready`, blocked: false };
    return null;
  }
  if (item.statusColor === 'RED' || item.workflowStage === 'BLOCKED_ON_PO') {
    return { text: 'Blocked', blocked: true };
  }
  return null;
}

function statusWordHtml(status) {
  if (!status) return '';
  const blockedClass = status.blocked ? ' is-blocked' : '';
  return `<span class="ticket-status-word${blockedClass}">${escapeHtml(status.text)}</span>`;
}

function buildTicketTreeGroups() {
  if (!state.overview) return { epicGroups: [], standalone: [] };
  const hierarchies = state.overview.epicHierarchies || {};
  const ticketsById = new Map(state.overview.tickets.map((t) => [t.manifest.ticketId, t]));
  const claimedChildIds = new Set();

  const epicGroups = Object.values(hierarchies)
    .map((hierarchy) => {
      const epicTicket = ticketsById.get(hierarchy.epicId) || null;
      const epicManifest = epicTicket?.manifest || {
        ticketId: hierarchy.epicId,
        title: hierarchy.title,
        ticketType: 'EPIC',
        parentEpicId: null,
        workflowStage: hierarchy.workflowStage,
        targetRepositories: [],
      };

      if (!ticketMatchesFilters(epicManifest, { allowMissingStage: !epicTicket, allowMissingRepos: !epicTicket })) {
        // Still show epic if any child matches
      }

      let children = hierarchy.children || [];
      if (state.roadmapScope === 'scaffolded') {
        children = children.filter((c) => c.scaffolded);
      }

      children = children.filter((c) => {
        const childManifest = c.scaffolded
          ? ticketsById.get(c.ticketId)?.manifest
          : {
              ticketId: c.ticketId,
              title: c.title,
              ticketType: c.ticketType || 'STORY',
              parentEpicId: hierarchy.epicId,
              workflowStage: c.workflowStage,
              targetRepositories: [],
              implementationPhase: c.implementationPhase,
              statusColor: c.statusColor,
              openPoQuestionsCount: c.openPoQuestionsCount,
            };
        return ticketMatchesFilters(childManifest || c, {
          allowMissingStage: !c.scaffolded,
          allowMissingRepos: !c.scaffolded,
        });
      });

      children.forEach((c) => claimedChildIds.add(c.ticketId));

      const epicVisible =
        ticketMatchesFilters(epicManifest, { allowMissingStage: !epicTicket, allowMissingRepos: !epicTicket }) ||
        children.length > 0;

      if (!epicVisible) return null;

      return {
        hierarchy,
        epicTicket,
        epicManifest,
        children,
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.hierarchy.epicId.localeCompare(b.hierarchy.epicId, undefined, { numeric: true }));

  const standalone = state.overview.tickets.filter((t) => {
    const m = t.manifest;
    if (m.ticketType === 'EPIC') return false;
    if (m.parentEpicId && hierarchies[m.parentEpicId]) return false;
    if (claimedChildIds.has(m.ticketId)) return false;
    return ticketMatchesFilters(m);
  });

  return { epicGroups, standalone };
}

function populateEpicFilterOptions() {
  const select = document.getElementById('ticketEpicFilter');
  if (!select || !state.overview) return;

  const epicIds = new Set();
  for (const t of state.overview.tickets) {
    if (t.manifest.parentEpicId) epicIds.add(t.manifest.parentEpicId);
    if (t.manifest.ticketType === 'EPIC') epicIds.add(t.manifest.ticketId);
  }

  const sortedEpics = [...epicIds].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const previous = state.ticketEpicFilter;

  select.innerHTML = `
    <option value="ALL">All epics</option>
    <option value="NONE">Standalone</option>
    ${sortedEpics
      .map((id) => `<option value="${escapeHtml(id)}">${escapeHtml(id)}</option>`)
      .join('')}
  `;

  const stillValid =
    previous === 'ALL' || previous === 'NONE' || sortedEpics.includes(previous);
  state.ticketEpicFilter = stillValid ? previous : 'ALL';
  select.value = state.ticketEpicFilter;
}

function markFilterChoice(el, chosen) {
  if (!el) return;
  el.classList.remove('active');
  el.classList.toggle('is-chosen', chosen);
  el.setAttribute('aria-pressed', String(chosen));
}

function selectedFilterLabels(values, labels) {
  return values.map((value) => labels[value]).filter(Boolean);
}

function advancedFilterLabels() {
  const parts = [];
  if (STAGE_FILTER_LABELS[state.ticketStageFilter]) parts.push(STAGE_FILTER_LABELS[state.ticketStageFilter]);
  if (state.ticketRepoFilter !== 'ALL') parts.push(state.ticketRepoFilter);
  if (state.ticketEpicFilter === 'NONE') parts.push('Standalone');
  else if (state.ticketEpicFilter !== 'ALL') parts.push(state.ticketEpicFilter);
  return parts;
}

function ticketPlaceLine(visibleCount) {
  const parts = [
    ...selectedFilterLabels(state.ticketTypeFilter, TYPE_LABELS),
    ...selectedFilterLabels(state.readinessFilter, READINESS_FILTER_LABELS),
    ...advancedFilterLabels(),
  ];
  if (state.roadmapScope === 'scaffolded') parts.push('Scaffolded');
  const query = state.ticketSearchQuery.trim();
  if (query) parts.push(query);
  if (parts.length === 0) {
    return `${visibleCount} ${visibleCount === 1 ? 'ticket' : 'tickets'}`;
  }
  return `${parts.join(' · ')} · ${visibleCount} shown`;
}

function setFilterSummary(id, text) {
  const el = document.getElementById(id);
  if (el) el.textContent = text || '';
}

function syncCheckboxGroup(selector, values, attr) {
  document.querySelectorAll(selector).forEach((input) => {
    const value = input.getAttribute(attr);
    input.checked = values.includes(value);
  });
}

function syncTicketFilterChrome() {
  const panels = [
    ['type', 'typeFilterPanel', 'openTypeFilterBtn'],
    ['status', 'statusFilterPanel', 'openStatusFilterBtn'],
    ['scope', 'scopeFilterPanel', 'openScopeFilterBtn'],
    ['filters', 'advancedTicketFilters', 'toggleAdvancedFiltersBtn'],
    ['list', 'listViewPanel', 'openListViewBtn'],
  ];
  state.showAdvancedFilters = state.openFilterPanel === 'filters';
  for (const [key, panelId, btnId] of panels) {
    const open = state.openFilterPanel === key;
    document.getElementById(panelId)?.classList.toggle('hidden', !open);
    const btn = document.getElementById(btnId);
    btn?.classList.remove('active');
    btn?.classList.toggle('is-open', open);
    btn?.setAttribute('aria-expanded', String(open));
  }

  syncCheckboxGroup('#ticketTypeFilterChips input[data-type]', state.ticketTypeFilter, 'data-type');
  syncCheckboxGroup('#readinessFilterChips input[data-readiness]', state.readinessFilter, 'data-readiness');
  setFilterSummary('typeFilterSummary', selectedFilterLabels(state.ticketTypeFilter, TYPE_LABELS).join(', '));
  setFilterSummary('statusFilterSummary', selectedFilterLabels(state.readinessFilter, READINESS_FILTER_LABELS).join(', '));
  setFilterSummary('scopeFilterSummary', state.roadmapScope === 'scaffolded' ? 'Scaffolded' : '');
  setFilterSummary('advancedFilterSummary', advancedFilterLabels().join(', '));
  setFilterSummary('listFilterSummary', state.waveGrouping ? 'wave' : 'none');
  syncReadinessSegment();

  const scopeAll = document.getElementById('roadmapScopeAllBtn');
  const scopeScaffolded = document.getElementById('roadmapScopeScaffoldedBtn');
  if (scopeAll) {
    scopeAll.classList.remove('active', 'is-chosen');
    scopeAll.setAttribute('aria-pressed', String(state.roadmapScope === 'all'));
  }
  markFilterChoice(scopeScaffolded, state.roadmapScope === 'scaffolded');
  markFilterChoice(document.getElementById('waveGroupingBtn'), state.waveGrouping);
  markFilterChoice(document.getElementById('flatListBtn'), !state.waveGrouping);
}

/** Every row the sidebar can show: scaffolded tickets plus roadmap children without a workspace yet. */
function allSidebarItems() {
  if (!state.overview) return [];
  const items = state.overview.tickets.map((t) => t.manifest);
  const known = new Set(items.map((m) => m.ticketId));
  for (const h of Object.values(state.overview.epicHierarchies || {})) {
    for (const c of h.children || []) {
      if (!c.scaffolded && !known.has(c.ticketId)) {
        known.add(c.ticketId);
        items.push(c);
      }
    }
  }
  return items;
}

function readinessSegmentCounts() {
  const counts = { ALL: 0, READY: 0, BLOCKED: 0, PO: 0 };
  for (const item of allSidebarItems()) {
    if (item.ticketType === 'EPIC') continue;
    const f = getReadinessFlags(item);
    counts.ALL += 1;
    if (f.blocked) counts.BLOCKED += 1;
    else if (f.ready) counts.READY += 1;
    if (f.hasPo) counts.PO += 1;
  }
  return counts;
}

function activeReadinessSegment() {
  if (state.readinessFilter.length === 0) return 'ALL';
  if (state.readinessFilter.length === 1) return state.readinessFilter[0];
  return null;
}

function syncReadinessSegment() {
  const segment = document.getElementById('readinessSegment');
  if (!segment) return;
  const counts = readinessSegmentCounts();
  const active = activeReadinessSegment();
  segment.querySelectorAll('[data-readiness-seg]').forEach((btn) => {
    const key = btn.getAttribute('data-readiness-seg');
    const on = key === active;
    btn.classList.toggle('active', on);
    btn.setAttribute('aria-pressed', String(on));
  });
  segment.querySelectorAll('[data-seg-count]').forEach((el) => {
    el.textContent = String(counts[el.getAttribute('data-seg-count')] ?? 0);
  });
}

function toggleFilterPanel(name) {
  state.openFilterPanel = state.openFilterPanel === name ? null : name;
  syncTicketFilterChrome();
}

// ---------------------------------------------------------------------------
// Markdown & Flowchart Renderer
// ---------------------------------------------------------------------------

function renderMermaidFlowchart(mermaidCode) {
  const lines = mermaidCode
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('%%'));

  const nodeLabels = {};
  const edges = [];
  const groups = [{ id: '__root', label: '', nodes: [] }];
  const groupStack = [groups[0]];
  const nodeGroup = {};

  const cleanLabel = (s) => String(s).replace(/\\n/g, ' - ').replace(/<br\s*\/?>/gi, ' - ');

  const parseNodeToken = (token) => {
    const m = token.trim().match(/^([A-Za-z0-9_]+)\s*(?:\["?([^"\]]+)"?\]|\{"?([^"}]+)"?\}|\("?([^")]+)"?\))?$/);
    if (!m) return token.trim();
    const id = m[1];
    const label = m[2] || m[3] || m[4];
    if (label) nodeLabels[id] = cleanLabel(label);
    if (!nodeGroup[id]) {
      const g = groupStack[groupStack.length - 1];
      nodeGroup[id] = g;
      g.nodes.push(id);
    }
    return id;
  };

  for (const line of lines) {
    if (/^(flowchart|graph)\b/i.test(line)) continue;

    const sg = line.match(/^subgraph\s+([A-Za-z0-9_]+)\s*(?:\["?([^"\]]*)"?\])?\s*$/i);
    if (sg) {
      const group = { id: sg[1], label: cleanLabel(sg[2] || sg[1]), nodes: [] };
      groups.push(group);
      groupStack.push(group);
      continue;
    }
    if (/^end$/i.test(line)) {
      if (groupStack.length > 1) groupStack.pop();
      continue;
    }

    if (line.includes('-->') || line.includes('-.->') || line.includes('<-->')) {
      const parts = line.split(/\s*(?:<-->|-\.->|-->)\s*/);
      let prevId = null;
      for (let i = 0; i < parts.length; i++) {
        let piece = parts[i].trim();
        let edgeLabel = '';
        const labelMatch = piece.match(/^\|"?([^"|]+)"?\|\s*(.+)$/);
        if (labelMatch) {
          edgeLabel = labelMatch[1];
          piece = labelMatch[2];
        }
        const id = parseNodeToken(piece);
        if (prevId !== null) edges.push({ fromId: prevId, toId: id, label: edgeLabel });
        prevId = id;
      }
    } else {
      parseNodeToken(line);
    }
  }

  if (edges.length === 0 && groups.every((g) => g.nodes.length === 0)) {
    return `<pre><code>${escapeHtml(mermaidCode)}</code></pre>`;
  }

  const nameOf = (id) => nodeLabels[id] || id;
  const chip = (id) => `<span class="flowchart-node">${escapeHtml(nameOf(id))}</span>`;

  const namedGroups = groups.filter((g) => g.id !== '__root' && g.nodes.length > 0);
  const groupsHtml = namedGroups
    .map(
      (g) => `
      <div class="flowchart-group">
        <div class="flowchart-group-title">${escapeHtml(g.label)}</div>
        <div class="flowchart-group-nodes">${g.nodes.map(chip).join('')}</div>
      </div>`
    )
    .join('');

  const rowsHtml = edges
    .map(
      (e) => `
      <div class="flowchart-edge-row">
        ${chip(e.fromId)}
        <span class="flowchart-arrow">${e.label ? `&mdash; ${escapeHtml(e.label)} &rarr;` : '&rarr;'}</span>
        ${chip(e.toId)}
      </div>`
    )
    .join('');

  return `
    <div class="code-card">
      <div class="code-card-header">
        <span>Data flow diagram</span>
        <button class="btn btn-secondary btn-xs btn-copy-inline" data-copy="${encodeURIComponent(mermaidCode)}">
          Copy Mermaid
        </button>
      </div>
      ${groupsHtml ? `<div class="flowchart-groups">${groupsHtml}</div>` : ''}
      ${rowsHtml ? `<div class="flowchart-nodes-grid">${rowsHtml}</div>` : ''}
    </div>
  `;
}

function formatInlineMarkdown(text = '') {
  let out = escapeHtml(text);
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/\*([^*\n]+)\*/g, '<em>$1</em>');
  out = out.replace(/`([^`]+)`/g, (_m, code) => {
    if (code === 'GREEN' || code.startsWith('🟢')) {
      return `<span class="badge badge-green">${code}</span>`;
    }
    if (code === 'RED' || code.startsWith('🔴') || code === 'BLOCKED_ON_PO') {
      return `<span class="badge badge-red">${code}</span>`;
    }
    return `<code>${code}</code>`;
  });
  out = out.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_m, label, href) => {
    if (href.startsWith('http://') || href.startsWith('https://')) {
      return `<a href="${href}" target="_blank" rel="noopener noreferrer">${label}</a>`;
    }
    return `<a href="#" class="internal-wiki-link" data-href="${href}">${label}</a>`;
  });
  return out;
}

function renderMarkdown(md = '') {
  if (!md) return '<p class="text-muted">No content available.</p>';

  const codePlaceholders = [];
  // Fence info strings may hold citations such as "43:52:path/to/file.ts", so accept any text up to the newline.
  let processed = md.replace(/````([^\r\n`]*)\r?\n([\s\S]*?)````/g, (_m, lang, code) => {
    const idx = codePlaceholders.length;
    const trimmed = code.trim();
    codePlaceholders.push(`
      <div class="code-card">
        <div class="code-card-header">
          <span>Copy-Ready Block (${escapeHtml(lang || 'markdown')})</span>
          <button class="btn btn-primary btn-xs btn-copy-inline" data-copy="${encodeURIComponent(trimmed)}">
            Copy Block
          </button>
        </div>
        <pre><code>${escapeHtml(trimmed)}</code></pre>
      </div>
    `);
    return `\n@@CODE_BLOCK_${idx}@@\n`;
  });

  processed = processed.replace(/```([^\r\n`]*)\r?\n([\s\S]*?)```/g, (_m, lang, code) => {
    const idx = codePlaceholders.length;
    const trimmed = code.trim();
    lang = lang.trim();
    if (lang.toLowerCase() === 'mermaid') {
      codePlaceholders.push(renderMermaidFlowchart(trimmed));
    } else {
      codePlaceholders.push(`
        <div class="code-card">
          <div class="code-card-header">
            <span>${escapeHtml(lang || 'code')}</span>
            <button class="btn btn-secondary btn-xs btn-copy-inline" data-copy="${encodeURIComponent(trimmed)}">
              Copy
            </button>
          </div>
          <pre><code>${escapeHtml(trimmed)}</code></pre>
        </div>
      `);
    }
    return `\n@@CODE_BLOCK_${idx}@@\n`;
  });

  const lines = processed.split(/\r?\n/);
  const htmlParts = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    const placeholderMatch = trimmed.match(/^@@CODE_BLOCK_(\d+)@@$/);
    if (placeholderMatch) {
      htmlParts.push(codePlaceholders[Number(placeholderMatch[1])]);
      i++;
      continue;
    }

    if (/^---+$/.test(trimmed)) {
      htmlParts.push('<hr class="doc-divider" />');
      i++;
      continue;
    }

    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      htmlParts.push(`<h${level}>${formatInlineMarkdown(headingMatch[2])}</h${level}>`);
      i++;
      continue;
    }

    if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
      const tableLines = [];
      while (i < lines.length && lines[i].trim().startsWith('|') && lines[i].trim().endsWith('|')) {
        tableLines.push(lines[i].trim());
        i++;
      }
      if (tableLines.length >= 2) {
        const headerCells = tableLines[0]
          .slice(1, -1)
          .split('|')
          .map((c) => `<th>${formatInlineMarkdown(c.trim())}</th>`)
          .join('');
        const bodyRows = tableLines
          .slice(2)
          .map((rowLine) => {
            const cells = rowLine
              .slice(1, -1)
              .split('|')
              .map((c) => `<td>${formatInlineMarkdown(c.trim())}</td>`)
              .join('');
            return `<tr>${cells}</tr>`;
          })
          .join('');
        htmlParts.push(`<div class="table-scroll"><table><thead><tr>${headerCells}</tr></thead><tbody>${bodyRows}</tbody></table></div>`);
        continue;
      }
    }

    if (trimmed.startsWith('>')) {
      const quoteLines = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      htmlParts.push(`<blockquote>${quoteLines.map(formatInlineMarkdown).join('<br/>')}</blockquote>`);
      continue;
    }

    if (/^([-*]|\d+\.)\s+/.test(trimmed)) {
      const isOrdered = /^\d+\.\s+/.test(trimmed);
      if (isOrdered) {
        const items = [];
        while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
          const itemText = lines[i].replace(/^\s*\d+\.\s+/, '');
          items.push(`<li>${formatInlineMarkdown(itemText)}</li>`);
          i++;
        }
        htmlParts.push(`<ol>${items.join('')}</ol>`);
        continue;
      }
      const items = [];
      while (i < lines.length && /^[ \t]*[-*]\s+/.test(lines[i])) {
        const match = lines[i].match(/^([ \t]*)[-*]\s+(.*)$/);
        const indent = match[1].replace(/\t/g, '  ').length;
        items.push({ depth: Math.floor(indent / 2), text: match[2] });
        i++;
      }
      const renderFrom = (index, depth) => {
        let html = '<ul>';
        while (index < items.length && items[index].depth >= depth) {
          const current = items[index];
          index += 1;
          let inner = formatInlineMarkdown(current.text);
          if (index < items.length && items[index].depth > current.depth) {
            const nested = renderFrom(index, current.depth + 1);
            inner += nested.html;
            index = nested.index;
          }
          html += `<li>${inner}</li>`;
        }
        html += '</ul>';
        return { html, index };
      };
      htmlParts.push(renderFrom(0, items[0].depth).html);
      continue;
    }

    const paraLines = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !lines[i].trim().startsWith('#') &&
      !lines[i].trim().startsWith('>') &&
      !lines[i].trim().startsWith('|') &&
      !/^([-*]|\d+\.)\s+/.test(lines[i].trim()) &&
      !/^---+$/.test(lines[i].trim()) &&
      !/^@@CODE_BLOCK_\d+@@$/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i].trim());
      i++;
    }
    htmlParts.push(`<p>${paraLines.map(formatInlineMarkdown).join(' ')}</p>`);
  }

  return `<div class="markdown-body">${htmlParts.join('\n')}</div>`;
}

// ---------------------------------------------------------------------------
// API Fetching & Live State Sync
// ---------------------------------------------------------------------------

function applyHookHint(agentState) {
  robotPod?.setHooksSilent(!agentState?.lastHookEventAt);
  // The Office tab (office-view.js) walks one Brommie per live session from the same agent state.
  if (agentState) window.dispatchEvent(new CustomEvent('agent-state-updated', { detail: agentState }));
}

async function fetchOverview() {
  const res = await fetch('/api/overview');
  if (!res.ok) throw new Error('Failed to load workspace overview');
  state.overview = await res.json();
  state.agentState = state.overview.agentState || state.agentState;

  if (!state.activeTicketId && state.overview.tickets.length > 0) {
    state.activeTicketId = state.overview.tickets[0].manifest.ticketId;
  }
  renderAll();
  publishTicketIndex();
  robotPod?.setAgentState(state.overview.agentState);
  applyHookHint(state.overview.agentState);
}

async function updateTicketManifest(ticketId, patch) {
  if (!confirmDiscardEdits()) return;
  const res = await fetch(`/api/tickets/${ticketId}/manifest`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
  if (!res.ok) {
    showToast('Could not update ticket status');
    return;
  }
  await fetchOverview();
  showToast(`Updated ${ticketId}`);
}

async function saveTicketArtifact(ticketId, artifactKey, content) {
  const res = await fetch(`/api/tickets/${ticketId}/artifact/${artifactKey}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content }),
  });
  if (!res.ok) {
    showToast('Failed to save changes');
    return;
  }
  state.isEditingTicketArtifact = false;
  state.editorDirty = false;
  await fetchOverview();
  showToast(`Saved ${ARTIFACT_FILENAMES[artifactKey] || artifactKey}`);
}

async function loadWikiFile(relPath) {
  if (!confirmDiscardEdits()) return;
  state.activeWikiRelPath = relPath;
  state.isEditingWiki = false;
  const res = await fetch(`/api/file?path=${encodeURIComponent(relPath)}`);
  if (!res.ok) {
    state.activeWikiContent = `# Document Not Found\nCould not read \`${relPath}\`.`;
    state.activeWikiImmutable = true;
  } else {
    const data = await res.json();
    state.activeWikiContent = data.content;
    state.activeWikiImmutable = data.immutable;
  }
  renderWikiView();
}

// ---------------------------------------------------------------------------
// Top Nav Counts
// ---------------------------------------------------------------------------

function renderTopCounts() {
  if (!state.overview) return;
  const tickets = state.overview.tickets || [];
  const wikiFiles = state.overview.wiki?.files || [];

  const ticketCountEl = document.getElementById('navTicketCount');
  const wikiCountEl = document.getElementById('navWikiCount');
  if (ticketCountEl) ticketCountEl.textContent = String(tickets.length);
  if (wikiCountEl) wikiCountEl.textContent = String(wikiFiles.length);
}

// ---------------------------------------------------------------------------
// VIEW 1: Tickets (Sidebar + Document-First Main Pane)
// ---------------------------------------------------------------------------

function getActiveTicket() {
  if (!state.overview) return null;
  return (
    state.overview.tickets.find((t) => t.manifest.ticketId === state.activeTicketId) ||
    state.overview.tickets[0] ||
    null
  );
}

const STAGE_SHORT_LABELS = {
  REFINING: 'Refining',
  BLOCKED_ON_PO: 'Blocked on PO',
  READY_FOR_TECH_SPEC: 'Tech Spec',
  READY_TO_IMPLEMENT: 'Ready to Build',
  IN_REVIEW: 'In Review',
  DONE: 'Done',
};

const CHECK_SVG =
  '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 8.5 6.5 11.5 12.5 4.5"/></svg>';

function renderStageStepperHtml(m) {
  if (m.workflowStage === 'CLOSED') {
    const c = m.closed || {};
    const who = [c.by, formatShortDate(c.on)].filter(Boolean).join(', ');
    return `<div class="stage-closed-note" role="status"><span class="badge badge-neutral">Closed in Jira</span>
      <span>${escapeHtml(c.reason || 'Jira closed this ticket with no change.')}${who ? ` (${escapeHtml(who)})` : ''}</span></div>`;
  }
  const stages = STEPPER_STAGES;
  const currentIdx = Math.max(0, stages.indexOf(m.workflowStage));
  const updated = formatShortDate(m.lastUpdated);
  const steps = stages
    .map((st, idx) => {
      const status = idx < currentIdx ? 'done' : idx === currentIdx ? 'current' : 'todo';
      const finished = status === 'done' || (status === 'current' && st === 'DONE');
      const mark = finished ? CHECK_SVG : String(idx + 1);
      const last = idx === stages.length - 1;
      return `
        <button
          type="button"
          class="stage-step stage-step-${status}${last ? ' stage-step-last' : ''}"
          data-stage="${st}"
          ${status === 'current' ? 'aria-current="step"' : ''}
          title="${status === 'current' ? 'Current stage' : `Move ${escapeHtml(m.ticketId)} to ${escapeHtml(formatStageLabel(st))}`}"
        >
          <span class="stage-step-track">
            <span class="stage-step-mark">${mark}</span>
            ${last ? '' : '<span class="stage-step-line" aria-hidden="true"></span>'}
          </span>
          <span class="stage-step-label">${escapeHtml(STAGE_SHORT_LABELS[st] || st)}</span>
          ${status === 'current' && updated ? `<span class="stage-step-meta">Updated ${escapeHtml(updated)}</span>` : ''}
        </button>`;
    })
    .join('');
  return `<nav class="stage-stepper" aria-label="Workflow stage for ${escapeHtml(m.ticketId)}">${steps}</nav>`;
}

const NEXT_STEP_ICON =
  '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/></svg>';

function nextActionTone(m) {
  if (m.jiraSync?.lastError && m.jiraSync?.stale !== true) return 'red';
  // A prototype change is a heads-up (the prototype is indicative), so it keeps the default tone.
  if (m.jiraSync?.stale === true || m.siblingSync?.stale === true || m.workflowStage === 'BLOCKED_ON_PO') return 'amber';
  if (m.devopsStatus === 'ask') return 'amber';
  if (m.workflowStage === 'IN_REVIEW' && m.seniorReview?.verdict === 'BLOCKED') return 'amber';
  return 'blue';
}

function renderNextActionBarHtml(m, rec, ticketType) {
  const primary =
    rec.slashCommand || (ticketType === 'BUG' ? `/triage-bug ${m.ticketId}` : `/refine-story ${m.ticketId}`);
  const showPrimary = Boolean(rec.slashCommand);
  const secondary = rec.secondaryCommand || '';
  const primaryShort = primary.split(' ').slice(0, 2).join(' ');
  const frontier = rec.frontierEscalationRecommended
    ? `
      <div class="frontier-alert" role="alert">
        <strong>Frontier model recommended.</strong>
        ${escapeHtml(rec.frontierEscalationReason || 'Use the largest model available for this ticket.')}
      </div>`
    : '';
  return `
    <div class="next-action-bar tone-${nextActionTone(m)}">
      <span class="next-action-icon">${NEXT_STEP_ICON}</span>
      <div class="next-action-text">
        <div class="next-action-headline">
          <span class="next-action-kicker">Next step</span>
          <span class="next-action-label">${escapeHtml(rec.label || 'Review ticket')}</span>
        </div>
        <span class="next-action-guidance">${escapeHtml(rec.guidance || '')}</span>
      </div>
      <div class="next-action-controls">
        <span class="next-action-model" title="Capability tier suggested for this step">Model <strong>${escapeHtml(
          rec.model || 'Tier Standard'
        )}</strong></span>
        ${
          secondary
            ? `<button type="button" class="btn btn-secondary btn-sm btn-slash-quick" data-cmd="${escapeHtml(
                secondary
              )}">Copy <code>${escapeHtml(secondary.split(' ')[0])}</code></button>`
            : ''
        }
        ${
          showPrimary
            ? `<button type="button" class="btn btn-primary btn-sm" id="copyPrimarySlashBtn" data-copy-label="Copy prompt: ${escapeHtml(
                primaryShort
              )}" title="${escapeHtml(primary)}">
          Copy prompt <code>${escapeHtml(primaryShort)}</code>
        </button>`
            : ''
        }
      </div>
      ${frontier}
    </div>`;
}

const TYPE_ICON_SVG = {
  EPIC: '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="1.5" y="1.5" width="8" height="8"/><rect x="6.5" y="6.5" width="8" height="8"/></svg>',
  STORY: '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4 1.75h5.2L13 5.5V14.25H4z"/><path d="M9.2 1.75V5.5H13"/></svg>',
  BUG: '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5"><ellipse cx="8" cy="9.2" rx="3" ry="3.3"/><path d="M8 5.8V3.2M5.6 4.4 4 2.8M10.4 4.4 12 2.8M5 8.4H2.6M13.4 8.4H11M5.4 12.2 3.6 14M10.6 12.2 12.4 14"/></svg>',
  TASK: '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="2.25" y="2.25" width="11.5" height="11.5"/><path d="M4.8 8.2 7 10.3 11.3 5.8"/></svg>',
};

function ticketTypeIconHtml(ticketType) {
  const type = TYPE_ICON_SVG[ticketType] ? ticketType : 'STORY';
  const label = TYPE_LABELS[type] || 'Story';
  return `<span class="ticket-type-icon"><span class="visually-hidden">${escapeHtml(label)}</span>${TYPE_ICON_SVG[type]}</span>`;
}

function pointsCellHtml(total) {
  if (typeof total !== 'number' || !(total > 0)) return '<span class="ticket-points"></span>';
  return `<span class="ticket-points">${escapeHtml(String(total))} SP</span>`;
}

function epicProgressHtml(progress) {
  if (!progress || !progress.total) return '';
  const ready = Number(progress.green || 0);
  const blocked = Number(progress.red || 0);
  const greenPct = Math.round((ready / progress.total) * 100);
  const redPct = Math.round((blocked / progress.total) * 100);
  const label =
    blocked > 0
      ? `${blocked} blocked, ${ready} ready, ${progress.total} stories`
      : ready > 0
        ? `${ready} ready, ${progress.total} stories`
        : `${progress.total} stories`;
  return `<span class="epic-progress" role="img" aria-label="${escapeHtml(label)}"><span class="epic-progress-bar"><span class="epic-progress-fill epic-progress-green" style="width:${greenPct}%"></span><span class="epic-progress-fill epic-progress-red" style="width:${redPct}%"></span></span></span>`;
}

const ROW_STATE_LABELS = {
  done: 'Done',
  closed: 'Closed in Jira',
  blocked: 'Blocked',
  progress: 'In review',
  ready: 'Ready',
  todo: 'In refinement',
  draft: 'Not scaffolded',
};

function rowStateKey(item) {
  const stage = item.workflowStage || null;
  if (stage === 'DONE') return 'done';
  if (stage === 'CLOSED') return 'closed';
  if (item.statusColor === 'RED' || stage === 'BLOCKED_ON_PO' || Number(item.requirementsSummary?.red || 0) > 0) {
    return 'blocked';
  }
  if (stage === 'IN_REVIEW') return 'progress';
  if (stage === 'READY_TO_IMPLEMENT') return 'ready';
  if (item.scaffolded === false) return item.statusColor === 'GREEN' ? 'ready' : 'draft';
  if (item.statusColor === 'GREEN' && !stage) return 'ready';
  return 'todo';
}

function stateDotHtml(key) {
  const label = ROW_STATE_LABELS[key] || key;
  return `<span class="state-dot state-${escapeHtml(key)}" role="img" aria-label="${escapeHtml(label)}" title="${escapeHtml(label)}"></span>`;
}

// DevOps chip (.wiki/invariants/devops-ownership.md): ask = owned and not approved, tell = shared and DevOps not told yet.
const DEVOPS_CHIP = {
  ask: { cls: 'badge-red', text: 'DevOps: ask', why: 'DevOps owns a file this ticket changes and has not approved it yet.' },
  tell: { cls: 'badge-amber', text: 'DevOps: shared', why: 'This ticket changes a file DevOps shares; tell them, then record devops.askedOn.' },
  told: { cls: 'badge-neutral', text: 'DevOps: told', why: 'DevOps has been told about the shared files this ticket changes.' },
  approved: { cls: 'badge-green', text: 'DevOps: approved', why: 'DevOps approved the owned files this ticket changes.' },
};

function devopsChipHtml(item) {
  const chip = DEVOPS_CHIP[item.devopsStatus];
  if (!chip) return '';
  const lines = [chip.why, ...(item.devopsPaths || [])];
  if (item.devopsMapProvisional) lines.push('(provisional map, not yet confirmed by DevOps)');
  const title = lines.join('\n');
  return `<span class="badge ${chip.cls} devops-chip" title="${escapeHtml(title)}">${chip.text}</span>`;
}

/** "n of m verified" chip from the ticket's manual test checklist. Visible only; it gates nothing. */
function manualChecklistChipFor(ticketId) {
  const ticket = (state.overview?.tickets || []).find((t) => t.manifest?.ticketId === ticketId);
  return checklistChipHtml(ticket?.manualChecklistSummary);
}

// Expanded checklist rows, kept open when the panel re-renders after a tick or a file change.
const manualChecklistOpenIds = new Set();

async function saveManualChecklistTick(ticket, id, checked, note) {
  const res = await fetch('/api/manual-checklist', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ticket, id, checked, note }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    showToast(data.error || 'Could not save the checklist tick');
    await fetchOverview();
    return;
  }
  await fetchOverview();
}

function wireManualChecklist(pane) {
  pane.querySelectorAll('details[data-mtc-open]').forEach((el) => {
    el.addEventListener('toggle', () => {
      const id = el.getAttribute('data-mtc-open');
      if (el.open) manualChecklistOpenIds.add(id);
      else manualChecklistOpenIds.delete(id);
    });
  });
  const noteFor = (ticket, id) =>
    [...pane.querySelectorAll('input[data-mtc-note]')].find(
      (el) => el.getAttribute('data-mtc-note') === id && el.getAttribute('data-mtc-ticket') === ticket
    );
  pane.querySelectorAll('input[type="checkbox"][data-mtc-id]').forEach((box) => {
    box.addEventListener('change', () => {
      const ticket = box.getAttribute('data-mtc-ticket');
      const id = box.getAttribute('data-mtc-id');
      saveManualChecklistTick(ticket, id, box.checked, noteFor(ticket, id)?.value || '');
    });
  });
  pane.querySelectorAll('input[data-mtc-note]').forEach((input) => {
    input.addEventListener('change', () => {
      const ticket = input.getAttribute('data-mtc-ticket');
      const id = input.getAttribute('data-mtc-note');
      const box = [...pane.querySelectorAll('input[type="checkbox"][data-mtc-id]')].find(
        (el) => el.getAttribute('data-mtc-id') === id && el.getAttribute('data-mtc-ticket') === ticket
      );
      saveManualChecklistTick(ticket, id, box?.checked === true, input.value);
    });
  });
}

function renderCompactTicketCardHtml(item, { isEpic = false } = {}) {
  const isActive =
    item.ticketId === state.activeTicketId ||
    (state.previewRoadmapChild?.ticketId === item.ticketId && !item.scaffolded);
  const status = describeRowStatus(item, { isEpic });
  const done = item.workflowStage === 'DONE';
  const type = item.ticketType || (isEpic ? 'EPIC' : 'STORY');
  const points = isEpic ? item.estimatedDevSpTotal : item.devStoryPoints?.total;
  const title = (item.title || '').trim();
  const showTitle = title && title.toUpperCase() !== String(item.ticketId || '').toUpperCase();

  return `
    <button
      type="button"
      class="ticket-card ticket-card-compact ${isEpic ? 'ticket-card-epic' : 'ticket-card-story'} ${
        showTitle ? '' : 'ticket-card-untitled'
      } ${isActive ? 'active' : ''} ${done ? 'ticket-card-done' : ''} ${
        item.scaffolded === false ? 'ticket-card-unscaffolded' : ''
      }"
      data-ticket-id="${escapeHtml(item.ticketId)}"
      data-scaffolded="${item.scaffolded === false ? 'false' : 'true'}"
      data-is-epic="${isEpic ? 'true' : 'false'}"
    >
      ${isEpic ? '' : stateDotHtml(rowStateKey(item))}
      ${ticketTypeIconHtml(type)}
      <span class="ticket-id-badge">${escapeHtml(item.ticketId)}</span>
      ${showTitle ? `<span class="ticket-card-line2">${escapeHtml(title)}</span>` : ''}
      ${statusWordHtml(status)}
      ${isEpic ? '' : devopsChipHtml(item)}
      ${isEpic ? '' : manualChecklistChipFor(item.ticketId)}
      ${pointsCellHtml(points)}
      ${isEpic ? epicProgressHtml(item.progress) : ''}
    </button>
  `;
}

function renderEpicExtrasHtml(item) {
  return `
    <div class="epic-extra">
      <div class="epic-leave">
        <button type="button" class="epic-map-btn" data-open-diagram="${escapeHtml(item.ticketId)}">Map</button>
      </div>
    </div>
  `;
}

function waveSignal(items) {
  const blocked = items.filter((c) => c.statusColor === 'RED').length;
  const ready = items.filter((c) => c.statusColor === 'GREEN').length;
  if (blocked > 0) return { text: `${blocked} blocked`, blocked: true };
  if (ready > 0) return { text: `${ready} ready`, blocked: false };
  return null;
}

function renderEpicChildrenHtml(epicId, children) {
  const phases = [];
  const byPhase = new Map();
  for (const child of children) {
    const name = child.implementationPhase || 'Unphased';
    if (!byPhase.has(name)) {
      const entry = { name, items: [] };
      byPhase.set(name, entry);
      phases.push(entry);
    }
    byPhase.get(name).items.push(child);
  }
  for (const phase of phases) phase.items = sortForList(phase.items);

  if (!state.waveGrouping || phases.length <= 1) {
    return sortForList(children)
      .map((child) => renderCompactTicketCardHtml(child))
      .join('');
  }

  return phases
    .map((phase) => {
      const key = `${epicId}::${phase.name}`;
      const collapsed = Boolean(state.collapsedWaves[key]);
      const signal = waveSignal(phase.items);
      return `
        <div class="wave-group">
          <button type="button" class="wave-header" data-wave-toggle="${escapeHtml(key)}" aria-expanded="${!collapsed}">
            <span class="wave-chevron" aria-hidden="true">${collapsed ? '&#9656;' : '&#9662;'}</span>
            <span class="wave-name">${escapeHtml(phase.name)}</span>
            ${statusWordHtml(signal)}
          </button>
          <div class="wave-items ${collapsed ? 'hidden' : ''}">
            ${phase.items.map((child) => renderCompactTicketCardHtml(child)).join('')}
          </div>
        </div>`;
    })
    .join('');
}

function renderTicketSidebar() {
  const container = document.getElementById('ticketListContainer');
  if (!container || !state.overview) return;

  populateEpicFilterOptions();
  syncTicketFilterChrome();

  const { epicGroups, standalone } = buildTicketTreeGroups();
  const visibleCount =
    epicGroups.reduce((sum, g) => sum + 1 + g.children.length, 0) + standalone.length;
  const filtersActive = hasActiveTicketFilters();

  const countEl = document.getElementById('ticketFilterCount');
  if (countEl) countEl.textContent = ticketPlaceLine(visibleCount);
  const totalPill = document.getElementById('ticketTotalPill');
  if (totalPill) {
    totalPill.textContent = String(epicGroups.reduce((sum, g) => sum + g.children.length, 0) + standalone.length);
  }
  document.getElementById('ticketPlaceLine')?.classList.toggle('hidden', !filtersActive);

  const resetBtn = document.getElementById('resetTicketFiltersBtn');
  if (resetBtn) resetBtn.classList.toggle('hidden', !filtersActive);

  if (epicGroups.length === 0 && standalone.length === 0) {
    container.innerHTML = `
      <div class="empty-sidebar-note">
        <p>No tickets match the current filters.</p>
        ${
          filtersActive
            ? `<button type="button" class="btn btn-secondary btn-sm" id="clearTicketFiltersEmptyBtn">Clear filters</button>`
            : ''
        }
      </div>`;
    document.getElementById('clearTicketFiltersEmptyBtn')?.addEventListener('click', resetTicketFilters);
    return;
  }

  const parts = [];

  for (const group of epicGroups) {
    const h = group.hierarchy;
    const collapsed = Boolean(state.collapsedEpics[h.epicId]);
    const epicItem = {
      ticketId: h.epicId,
      title: h.title,
      ticketType: 'EPIC',
      workflowStage: h.workflowStage,
      openPoQuestionsCount: h.openPoQuestionsCount,
      requirementsSummary: h.requirementsSummary,
      statusColor: h.progress?.red > 0 ? 'RED' : 'GREEN',
      scaffolded: h.scaffolded,
      progress: h.progress,
      estimatedDevSpTotal: h.estimatedDevSpTotal,
    };

    const epicActive = h.epicId === state.activeTicketId;
    parts.push(`
      <div class="epic-tree-group" data-epic-group="${escapeHtml(h.epicId)}">
        <div class="epic-row">
          <button type="button" class="epic-collapse-btn" data-epic-toggle="${escapeHtml(
            h.epicId
          )}" aria-label="${collapsed ? 'Expand' : 'Collapse'} epic">${collapsed ? '▸' : '▾'}</button>
          ${renderCompactTicketCardHtml(epicItem, { isEpic: true })}
        </div>
        <div class="epic-children-list ${collapsed ? 'hidden' : ''}">
          ${!collapsed && epicActive ? renderEpicExtrasHtml(epicItem) : ''}
          ${renderEpicChildrenHtml(h.epicId, group.children)}
        </div>
      </div>
    `);
  }

  if (standalone.length > 0) {
    const orderedStandalone = sortForList(
      standalone.map((t) => {
        const red = Number(t.manifest.requirementsSummary?.red || 0);
        return {
          ticket: t,
          workflowStage: t.manifest.workflowStage,
          statusColor: red > 0 ? 'RED' : 'UNKNOWN',
        };
      })
    );
    parts.push(`
      <div class="sidebar-section-label">Standalone</div>
      ${orderedStandalone
        .map(({ ticket: t }) => {
          const m = t.manifest;
          return renderCompactTicketCardHtml({
            ticketId: m.ticketId,
            title: m.title,
            ticketType: m.ticketType || 'STORY',
            workflowStage: m.workflowStage,
            openPoQuestionsCount: m.openPoQuestionsCount,
            jiraStale: m.jiraSync?.stale === true,
            devopsStatus: m.devopsStatus || null,
            devopsMapProvisional: m.devopsMapProvisional === true,
            devopsPaths: (m.devops?.paths || []).map((p) => `${p.repo}/${p.path} (${p.level})`),
            requirementsSummary: m.requirementsSummary,
            bugTriage: m.bugTriage,
            devStoryPoints: m.devStoryPoints,
            statusColor:
              Number(m.requirementsSummary?.red || 0) > 0
                ? 'RED'
                : Number(m.requirementsSummary?.green || 0) > 0
                  ? 'GREEN'
                  : 'UNKNOWN',
            scaffolded: true,
            implementationOrder: m.implementationOrder,
          });
        })
        .join('')}
    `);
  }

  const listScrollTop = container.scrollTop;
  container.innerHTML = parts.join('');
  container.scrollTop = listScrollTop;

  container.querySelectorAll('[data-epic-toggle]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const epicId = btn.getAttribute('data-epic-toggle');
      state.collapsedEpics[epicId] = !state.collapsedEpics[epicId];
      renderTicketSidebar();
    });
  });

  container.querySelectorAll('[data-wave-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.getAttribute('data-wave-toggle');
      state.collapsedWaves[key] = !state.collapsedWaves[key];
      renderTicketSidebar();
    });
  });

  container.querySelectorAll('[data-open-diagram]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      openEpicDiagramModal(btn.getAttribute('data-open-diagram'));
    });
  });

  container.querySelectorAll('.ticket-card[data-ticket-id]').forEach((card) => {
    card.addEventListener('click', (e) => {
      if (e.target.closest('[data-epic-toggle], [data-open-diagram]')) return;
      if (!confirmDiscardEdits()) return;
      state.acFilter = 'ALL';
      const ticketId = card.getAttribute('data-ticket-id');
      const scaffolded = card.getAttribute('data-scaffolded') !== 'false';
      const isEpic = card.getAttribute('data-is-epic') === 'true';

      if (!scaffolded) {
        const hierarchy = Object.values(state.overview.epicHierarchies || {}).find((h) =>
          h.children.some((c) => c.ticketId === ticketId)
        );
        const child = hierarchy?.children.find((c) => c.ticketId === ticketId);
        state.previewRoadmapChild = child || null;
        state.activeTicketId = hierarchy?.epicId || state.activeTicketId;
        state.isEditingTicketArtifact = false;
        renderTicketSidebar();
        renderTicketDetail();
        return;
      }

      state.previewRoadmapChild = null;
      state.activeTicketId = ticketId;
      state.isEditingTicketArtifact = false;
      if (isEpic && state.collapsedEpics[ticketId]) {
        state.collapsedEpics[ticketId] = false;
      }
      renderTicketSidebar();
      renderTicketDetail();
    });
  });
}

// ---------------------------------------------------------------------------
// Right rail: details, agent activity, acceptance criteria, related tickets
// ---------------------------------------------------------------------------

const narrowRailQuery = window.matchMedia('(max-width: 1280px)');

function findRoadmapChild(ticketId) {
  for (const h of Object.values(state.overview?.epicHierarchies || {})) {
    const child = (h.children || []).find((c) => c.ticketId === ticketId);
    if (child) return { hierarchy: h, child };
  }
  return null;
}

function findTicket(ticketId) {
  return state.overview?.tickets.find((t) => t.manifest.ticketId === ticketId) || null;
}

function selectTicketById(ticketId) {
  if (!ticketId || !confirmDiscardEdits()) return;
  const ticket = findTicket(ticketId);
  if (ticket) {
    state.previewRoadmapChild = null;
    state.activeTicketId = ticketId;
  } else {
    const found = findRoadmapChild(ticketId);
    if (!found || found.child.scaffolded) return;
    state.previewRoadmapChild = found.child;
    state.activeTicketId = found.hierarchy.epicId;
  }
  state.isEditingTicketArtifact = false;
  state.acFilter = 'ALL';
  if (state.activeView !== 'tickets') switchView('tickets');
  renderTicketSidebar();
  renderTicketDetail();
}

function stripInlineMarkdown(text = '') {
  return String(text)
    .replace(/\*\*|__|`/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/<br\s*\/?>/gi, ' ')
    .trim();
}

function railRow(label, valueHtml) {
  return `<div class="rail-row"><dt>${escapeHtml(label)}</dt><dd>${valueHtml || '<span class="text-muted">—</span>'}</dd></div>`;
}

function railTicketRowHtml({ id, title, sp, stateKey, linkable }) {
  const inner = `
    ${stateKey ? stateDotHtml(stateKey) : ''}
    <span class="rail-ticket-id">${escapeHtml(id)}</span>
    <span class="rail-ticket-title" title="${escapeHtml(title || '')}">${escapeHtml(title || '')}</span>
    ${sp != null && sp !== '' ? `<span class="rail-ticket-sp">${escapeHtml(String(sp))}</span>` : ''}`;
  return linkable
    ? `<button type="button" class="rail-ticket" data-rail-ticket="${escapeHtml(id)}">${inner}</button>`
    : `<a class="rail-ticket" href="https://brompton.atlassian.net/browse/${encodeURIComponent(id)}" target="_blank" rel="noopener noreferrer" title="Not in this workspace. Opens Jira.">${inner}</a>`;
}

function rowItemForId(ticketId) {
  const ticket = findTicket(ticketId);
  if (ticket) {
    const m = ticket.manifest;
    return { item: { ...m, scaffolded: true }, title: m.title, sp: m.devStoryPoints?.total, linkable: true };
  }
  const found = findRoadmapChild(ticketId);
  if (found) return { item: found.child, title: found.child.title, sp: found.child.devStoryPoints?.total, linkable: true };
  return null;
}

function agentActivityEntries(m) {
  const agents = state.agentState?.agents || [];
  const entries = [];
  for (const agent of agents) {
    if (agent.ticketId !== m.ticketId) continue;
    const who = agent.name || 'Agent';
    for (const step of agent.timeline || []) {
      if (step?.label) entries.push({ at: step.at, text: step.label, who, kind: 'agent' });
    }
    if (!(agent.timeline || []).length && agent.message && agent.updatedAt) {
      entries.push({ at: agent.updatedAt, text: agent.message, who, kind: 'agent' });
    }
  }
  if (m.jiraSync?.lastSyncedAt) entries.push({ at: m.jiraSync.lastSyncedAt, text: 'Jira baseline synced', who: 'Jira check', kind: 'jira' });
  if (m.jiraSync?.lastCheckedAt && m.jiraSync.lastCheckedAt !== m.jiraSync.lastSyncedAt) {
    entries.push({
      at: m.jiraSync.lastCheckedAt,
      text: m.jiraSync.stale ? 'Jira changes found' : 'Jira checked, no changes',
      who: 'Jira check',
      kind: m.jiraSync.stale ? 'alert' : 'jira',
    });
  }
  if (m.lastUpdated) entries.push({ at: m.lastUpdated, text: 'Manifest updated', who: 'Workspace', kind: 'file' });
  return entries
    .filter((e) => parseDate(e.at))
    .sort((a, b) => parseDate(b.at) - parseDate(a.at))
    .slice(0, 4);
}

const ACTIVITY_ICONS = {
  agent: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="8" width="14" height="11" rx="3"/><path d="M12 4v4M9 13h.01M15 13h.01"/></svg>',
  jira: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/></svg>',
  alert: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/></svg>',
  file: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z"/><path d="M14 3v5h5"/></svg>',
};

function relatedTicketRows(m) {
  const rows = [];
  const seen = new Set([m.ticketId]);
  const push = (id, extra = {}) => {
    const key = String(id || '').toUpperCase();
    if (!key || seen.has(key)) return;
    seen.add(key);
    const local = rowItemForId(key);
    rows.push({
      id: key,
      title: extra.title || local?.title || '',
      sp: extra.sp ?? local?.sp ?? null,
      stateKey: local ? rowStateKey(local.item) : null,
      linkable: Boolean(local),
      reason: extra.reason,
    });
  };
  for (const dep of m.dependsOn || []) push(dep, { reason: 'Depends on' });
  for (const ref of m.devStoryPoints?.referenceTickets || []) {
    const parsed = parseReferenceTicket(ref);
    if (parsed.id) push(parsed.id, { title: parsed.scope, sp: parsed.sp, reason: 'Sized against' });
  }
  const epicId = m.ticketType === 'EPIC' ? m.ticketId : m.parentEpicId;
  const siblings = (getEpicHierarchy(epicId)?.children || []).filter((c) => c.ticketId !== m.ticketId);
  const samePhase = siblings.filter((c) => m.implementationPhase && c.implementationPhase === m.implementationPhase);
  for (const c of [...samePhase, ...siblings].slice(0, 4)) push(c.ticketId, { reason: m.ticketType === 'EPIC' ? 'Child story' : 'Same epic' });
  return rows.slice(0, 6);
}

function renderTicketRailHtml(ticket, propertiesEditorHtml) {
  const m = ticket.manifest;
  const type = m.ticketType || 'STORY';
  const epicId = getEpicIdForTicket(m);
  const repos = (m.targetRepositories || []).map((r) => `<code class="rail-code">${escapeHtml(r)}</code>`).join(' ');
  const commit = String(m.verifiedCommit || '').match(/[0-9a-f]{7,40}/i)?.[0];
  const commitBranch = String(m.verifiedCommit || '').split('@')[0].trim();
  const stageKey = rowStateKey({ ...m, scaffolded: true });
  const robotsHidden = document.getElementById('toggleRobotPodBtn')?.getAttribute('aria-pressed') === 'false';

  const details = `
    <section class="rail-section">
      <header class="rail-head">
        <h3>Details</h3>
        <button type="button" class="link-btn" id="togglePropsBtn" aria-expanded="${state.showTicketProperties ? 'true' : 'false'}" title="Edit counts, flags, and metadata">${
          state.showTicketProperties ? 'Done' : 'Edit'
        }</button>
      </header>
      ${propertiesEditorHtml || ''}
      <dl class="rail-dl">
        ${railRow('Status', `<span class="rail-status">${stateDotHtml(stageKey)}${escapeHtml(formatStageLabel(m.workflowStage))}</span>`)}
        ${railRow('Type', escapeHtml(formatTypeLabel(type)))}
        ${
          epicId && epicId !== m.ticketId
            ? railRow('Epic', `<button type="button" class="link-btn rail-link" data-rail-ticket="${escapeHtml(epicId)}">${escapeHtml(epicId)}</button>`)
            : ''
        }
        ${m.implementationPhase ? railRow('Wave', escapeHtml(m.implementationPhase)) : ''}
        ${railRow('Model', escapeHtml(m.recommendedModel || 'Tier Standard'))}
        ${railRow(repos.includes('</code> <code') ? 'Repositories' : 'Repository', repos)}
        ${commit ? railRow('Verified', `<code class="rail-code">${escapeHtml(commitBranch && commitBranch !== commit ? `${commitBranch} @ ` : '')}${escapeHtml(commit.slice(0, 8))}</code>`) : ''}
        ${railRow('PO questions', escapeHtml(String(m.openPoQuestionsCount ?? 0)))}
        ${railRow('Fallback', m.workingFallbackAvailable ? 'Ready' : 'Not yet')}
        ${railRow('Updated', escapeHtml(formatDateTime(m.lastUpdated)))}
        ${m.jiraSync?.lastCheckedAt ? railRow('Jira check', escapeHtml(timeAgo(m.jiraSync.lastCheckedAt))) : ''}
      </dl>
    </section>`;

  const entries = agentActivityEntries(m);
  const activity = `
    <section class="rail-section">
      <header class="rail-head">
        <h3>Agent activity</h3>
        ${robotsHidden ? '<button type="button" class="link-btn" id="railShowRobotsBtn">Show robots</button>' : ''}
      </header>
      ${
        entries.length
          ? `<ol class="rail-activity">${entries
              .map(
                (e) => `<li class="activity-${e.kind}">
                  <span class="activity-icon">${ACTIVITY_ICONS[e.kind] || ACTIVITY_ICONS.file}</span>
                  <div><p>${escapeHtml(e.text)}</p><span>${escapeHtml(e.who)}, ${escapeHtml(timeAgo(e.at))}</span></div>
                </li>`
              )
              .join('')}</ol>`
          : '<p class="rail-empty">No agent has worked on this ticket yet.</p>'
      }
    </section>`;

  const matrix = ticket.briefStructured?.matrixRows || [];
  const greenCount = matrix.filter((r) => r.statusColor !== 'RED').length;
  const criteria = matrix.length
    ? `
    <section class="rail-section">
      <header class="rail-head">
        <h3>Acceptance criteria</h3>
        <span class="rail-head-meta">${greenCount} of ${matrix.length}</span>
      </header>
      <ul class="rail-criteria">
        ${matrix
          .slice(0, 3)
          .map((r) => {
            const red = r.statusColor === 'RED';
            return `<li class="${red ? 'is-red' : 'is-green'}">
              <span class="criteria-icon">${red ? '&times;' : CHECK_SVG}</span>
              <span class="criteria-text" title="${escapeHtml(stripInlineMarkdown(r.requestedBehavior))}">${escapeHtml(
                stripInlineMarkdown(r.requestedBehavior) || r.id
              )}</span>
            </li>`;
          })
          .join('')}
      </ul>
      ${
        matrix.length > 3
          ? `<button type="button" class="link-btn rail-more" data-rail-goto="overview">${matrix.length - 3} more ${
              matrix.length - 3 === 1 ? 'criterion' : 'criteria'
            }</button>`
          : ''
      }
    </section>`
    : '';

  const related = relatedTicketRows(m);
  const relatedHtml = related.length
    ? `
    <section class="rail-section">
      <header class="rail-head"><h3>Related tickets</h3></header>
      <div class="rail-tickets">${related.map((r) => railTicketRowHtml(r)).join('')}</div>
    </section>`
    : '';

  return details + activity + criteria + relatedHtml;
}

function wireTicketRail(root) {
  root.querySelectorAll('[data-rail-ticket]').forEach((btn) => {
    btn.addEventListener('click', () => selectTicketById(btn.getAttribute('data-rail-ticket')));
  });
  root.querySelectorAll('[data-rail-goto]').forEach((btn) => {
    btn.addEventListener('click', () => goToSubTab(btn.getAttribute('data-rail-goto')));
  });
  root.querySelector('#railShowRobotsBtn')?.addEventListener('click', () => {
    document.getElementById('toggleRobotPodBtn')?.click();
    renderTicketRail(getActiveTicket(), '');
  });
}

let lastRailSignature = '';

/** Renders into the side rail, or above the tabs on narrow screens when the Details toggle is on. */
function renderTicketRail(ticket, propertiesEditorHtml = '') {
  const aside = document.getElementById('ticketRailPane');
  const inline = document.getElementById('ticketRailInline');
  const narrow = narrowRailQuery.matches;
  const target = narrow ? (state.railInline ? inline : null) : aside;
  for (const el of [aside, inline]) {
    if (el && el !== target) el.innerHTML = '';
  }
  lastRailSignature = '';
  if (!target || !ticket) return;
  target.innerHTML = renderTicketRailHtml(ticket, propertiesEditorHtml);
  lastRailSignature = railSignature(ticket);
  wireTicketRail(target);
}

function railSignature(ticket) {
  const m = ticket?.manifest;
  if (!m) return '';
  return JSON.stringify(agentActivityEntries(m));
}

/** Agent state changes arrive often; only the activity card can change, so skip identical renders. */
function refreshRailActivity() {
  if (state.activeView !== 'tickets' || state.showTicketProperties || state.previewRoadmapChild) return;
  const ticket = getActiveTicket();
  if (!ticket || railSignature(ticket) === lastRailSignature) return;
  renderTicketRail(ticket, '');
}

/** Shares a light ticket index with the To do view, which links BS ids found in task notes. */
function publishTicketIndex() {
  const tickets = allSidebarItems().map((item) => {
    const key = rowStateKey(item);
    return {
      ticketId: item.ticketId,
      title: item.title || '',
      sp: typeof item.devStoryPoints?.total === 'number' ? item.devStoryPoints.total : null,
      state: key,
      stateLabel: ROW_STATE_LABELS[key] || '',
      stageLabel: item.workflowStage ? formatStageLabel(item.workflowStage) : '',
      scaffolded: item.scaffolded !== false,
    };
  });
  window.bromptonTicketIndex = tickets;
  window.dispatchEvent(new CustomEvent('workspace-tickets', { detail: { tickets } }));
}

function renderUnscaffoldedPreviewHtml(child) {
  if (!child) return '';
  return `
    <div class="doc-surface unscaffolded-preview">
      <div class="doc-action-bar">
        <div>
          <h3 class="doc-section-title">${escapeHtml(child.ticketId)} — Not Scaffolded Yet</h3>
          <p class="doc-section-subtitle">
            Step ${escapeHtml(String(child.implementationOrder))} · ${escapeHtml(child.implementationPhase || '')}
            · Epic ${escapeHtml(child.parentEpicId)}
          </p>
        </div>
        <div class="doc-action-buttons">
          <button class="btn btn-secondary" id="openEpicDiagramFromPreviewBtn">Epic &amp; UML Map</button>
          <button class="btn btn-primary" id="scaffoldRoadmapChildBtn">Scaffold ${escapeHtml(child.ticketId)} Workspace</button>
        </div>
      </div>
      <h2>${escapeHtml(child.title)}</h2>
      <div class="bucket-grid" style="margin-top:14px;">
        <div class="bucket-box bucket-a">
          <div class="bucket-title" style="color:var(--green)">Requested Behavior</div>
          <p>${escapeHtml(child.requestedBehavior || 'See parent Epic brief matrix.')}</p>
        </div>
        <div class="bucket-box bucket-b">
          <div class="bucket-title" style="color:var(--amber)">Depends On</div>
          <p>${
            (child.dependsOn || []).length
              ? child.dependsOn.map((d) => `<code>${escapeHtml(d)}</code>`).join(', ')
              : 'None'
          }</p>
          <p class="text-muted" style="margin-top:8px;">UML: ${escapeHtml(child.umlLayerLabel || child.umlLayer || '')}</p>
        </div>
        <div class="bucket-box bucket-c">
          <div class="bucket-title" style="color:var(--red)">Working Fallback</div>
          <p>${escapeHtml(child.workingFallback || 'Will be filled when you run /refine-story.')}</p>
        </div>
      </div>
    </div>
  `;
}

function statusLabel(status) {
  return {
    ready: 'Ready',
    blocked: 'Blocked',
    depends_on: 'Depends on',
    complete: 'Complete',
  }[status] || status;
}

function activeBlueprintView(plan) {
  return visiblePlan(plan, state.blueprintRole);
}

function renderSnippet(snippet) {
  return `
    <article class="bp-snippet">
      <header>
        <span class="bp-snippet-kind">${escapeHtml(snippet.kind === 'verified' ? 'Verified current code' : 'Proposed change')}</span>
        <span>${escapeHtml(snippet.title || snippet.sourceSection || '')}</span>
      </header>
      <pre><code>${escapeHtml(snippet.code || '')}</code></pre>
    </article>`;
}

function openBlueprintSection(itemId) {
  if (blueprintOpenSectionItemId !== itemId) {
    blueprintOpenSectionItemId = itemId;
    blueprintOpenSection = 'what-happens';
  }
  return blueprintOpenSection;
}

function renderBlueprintSection(id, title, body, openSection) {
  return `
    <details class="bp-accordion-item" data-bp-section="${escapeHtml(id)}"${openSection === id ? ' open' : ''}>
      <summary>${escapeHtml(title)}</summary>
      <div class="bp-accordion-body">${body}</div>
    </details>`;
}

function renderInspector(plan, prefix = 'blueprint') {
  const view = activeBlueprintView(plan);
  const items = allItems(view).filter((item) => !state.blueprintHiddenStepIds.includes(item.id));
  const selected = items.find((item) => item.id === state.blueprintSelectedId) || items[0] || null;
  state.blueprintSelectedId = selected?.id || null;
  if (!selected) return '<p class="text-muted">No step matches the current filters.</p>';
  const info = selected.evidence || {};
  const list = (entries, renderItem) =>
    entries?.length ? `<ul>${entries.map((item) => `<li>${renderItem(item)}</li>`).join('')}</ul>` : '<p class="text-muted">None in this step.</p>';
  const boundary = sequenceBoundary(plan, selected.id, state.blueprintRole);
  const openSection = openBlueprintSection(selected.id);
  const section = (id, title, body) => renderBlueprintSection(id, title, body, openSection);
  return `
    <div class="bp-inspector-nav">
      <button type="button" class="btn btn-secondary btn-xs" id="${prefix}PreviousBtn"${boundary.atStart ? ' disabled' : ''}>Previous</button>
      <button type="button" class="btn btn-secondary btn-xs" id="${prefix}NextBtn"${boundary.atEnd ? ' disabled' : ''}>Next</button>
      <button type="button" class="btn btn-secondary btn-xs" id="${prefix}DrawerCloseBtn">Hide details</button>
    </div>
    <div class="bp-inspector-scroll">
      <p class="bp-kicker">${selected.itemType === 'step' ? `Build step ${selected.number}` : `Runtime ${selected.order}`}</p>
      <h3>${escapeHtml(selected.title)}</h3>
      <span class="bp-status" data-status="${escapeHtml(selected.status)}">${escapeHtml(statusLabel(selected.status))}</span>
      <p>${escapeHtml(selected.outcome)}</p>
      <div class="bp-accordion">
        ${section('what-happens', 'What happens', `<p>${escapeHtml(info.narrative || '')}</p>`)}
        ${section('files', 'Files', list(info.files, (file) => `<code>${escapeHtml(file.path)}</code> — ${escapeHtml(file.detail || file.change || '')}`))}
        ${section('code', 'Code', info.snippets?.length ? info.snippets.map(renderSnippet).join('') : `<p class="text-muted">${escapeHtml(codeProjectionEmptyMessage())}</p>`)}
        ${section('contracts', 'Contracts', list(info.contracts, (item) => escapeHtml(item)))}
        ${section('dependencies', 'Dependencies', list(info.dependencies, (item) => escapeHtml(item)))}
        ${section('decisions', 'Decisions', list(info.decisions, (item) => `${escapeHtml(item.status)}: ${escapeHtml(item.summary)}`))}
        ${section('tests', 'Tests', list(info.tests, (item) => `<code>${escapeHtml(item.specFile)}</code> — ${escapeHtml(item.scenario)} Expected: ${escapeHtml(item.oracle)}`))}
        ${section('markets', 'Markets', `<p>${escapeHtml(info.markets || 'The specification does not name a market difference for this step.')}</p>`)}
        ${section('customer-data', 'Customer data', `<p>${escapeHtml(info.security || 'No new customer data is named for this step.')}</p>`)}
        ${section('sources', 'Source in the specification', list(info.sources, (item) => `Section ${escapeHtml(item.section)}: ${escapeHtml(item.note)}`))}
      </div>
    </div>
  `;
}

function wireBlueprintAccordion(inspector) {
  const items = [...(inspector?.querySelectorAll('.bp-accordion-item') || [])];
  let syncing = false;
  items.forEach((item) => {
    item.addEventListener('toggle', () => {
      if (syncing) return;
      if (item.open) {
        blueprintOpenSection = item.getAttribute('data-bp-section') || 'what-happens';
        syncing = true;
        items.forEach((other) => {
          if (other !== item) other.open = false;
        });
        syncing = false;
        return;
      }
      if (!items.some((other) => other.open)) blueprintOpenSection = '';
    });
  });
}

function wireBlueprintInspector(ticket, root = document, prefix = 'blueprint', mount = blueprintMount) {
  const inspectorId = prefix === 'presentBlueprint' ? 'blueprintPresentInspector' : 'blueprintInspector';
  wireBlueprintAccordion(root.querySelector?.(`#${inspectorId}`));
  root.querySelector?.(`#${prefix}PreviousBtn`)?.addEventListener('click', () => {
    const next = adjacentSequenceId(ticket.implementationPlan, state.blueprintSelectedId, 'previous', state.blueprintRole);
    if (next) selectBlueprintItem(ticket, next, { root, prefix, mount: mount || (prefix === 'presentBlueprint' ? presentBlueprintMount : blueprintMount) });
  });
  root.querySelector?.(`#${prefix}NextBtn`)?.addEventListener('click', () => {
    const next = adjacentSequenceId(ticket.implementationPlan, state.blueprintSelectedId, 'next', state.blueprintRole);
    if (next) selectBlueprintItem(ticket, next, { root, prefix, mount: mount || (prefix === 'presentBlueprint' ? presentBlueprintMount : blueprintMount) });
  });
  root.querySelector?.(`#${prefix}DrawerCloseBtn`)?.addEventListener('click', () => {
    if (prefix === 'presentBlueprint') {
      root.querySelector?.('#blueprintPresentStage')?.classList.add('drawer-closed');
      const inspector = root.querySelector?.('#blueprintPresentInspector');
      if (inspector) inspector.hidden = true;
    } else {
      state.blueprintDrawerOpen = false;
      renderTicketDetail();
    }
  });
}

function selectBlueprintItem(ticket, id, { root = document, prefix = 'blueprint', mount = blueprintMount } = {}) {
  state.blueprintSelectedId = id;
  mount?.setSelected(id);
  const inspector = root.querySelector?.(`#${prefix === 'presentBlueprint' ? 'blueprintPresentInspector' : 'blueprintInspector'}`);
  if (inspector) {
    inspector.innerHTML = renderInspector(ticket.implementationPlan, prefix);
    wireBlueprintInspector(ticket, root, prefix, mount);
  }
}

function renderBlueprintPanel(ticket) {
  if (!ticket.implementationPlan) {
    return `<div class="blueprint-empty"><p>No adaptive implementation plan yet. Run <code>/technical-analysis</code> to author <code>implementation-plan.json</code> from the AI Agent Spec.</p></div>`;
  }
  const problems = ticket.implementationPlanError
    ? [ticket.implementationPlanError]
    : structuralProblems(ticket.implementationPlan);
  if (problems.length) {
    return `<div class="blueprint-empty"><p>The implementation plan cannot be shown.</p><ul>${problems
      .map((problem) => `<li>${escapeHtml(problem)}</li>`)
      .join('')}</ul></div>`;
  }
  const plan = ticket.implementationPlan;
  const roleButtons = ROLE_PRESETS.map(
    (role) =>
      `<button type="button" class="btn btn-xs ${state.blueprintRole === role.id ? 'btn-primary' : 'btn-secondary'}" data-blueprint-role="${role.id}">${escapeHtml(role.label)}</button>`
  )
    .join('');
  const visibleSteps = activeBlueprintView(plan).buildSteps || [];
  const allStepsHidden = visibleSteps.length > 0 && visibleSteps.every((step) => state.blueprintHiddenStepIds.includes(step.id));
  return `
    <div class="blueprint-shell">
      <header class="blueprint-summary">
        <div>
          <p class="bp-kicker">${escapeHtml(plan.ticketId)} · ${escapeHtml(String(plan.estimate?.total ?? 'Unsized'))} SP · Tier ${escapeHtml(plan.estimate?.tier || '?')}</p>
          <h3>${escapeHtml(plan.title)}</h3>
          <p>${escapeHtml(plan.summary)}</p>
        </div>
      </header>
      <div class="blueprint-toolbar">
        <input type="search" id="blueprintSearch" placeholder="Search steps, files, systems" value="${escapeHtml(
          state.blueprintQuery
        )}" aria-label="Search the implementation plan">
        <button type="button" class="btn btn-secondary btn-xs" id="blueprintFitBtn">Fit</button>
        <button type="button" class="btn btn-secondary btn-xs" id="blueprintToggleStepsBtn">${allStepsHidden ? 'Expand build steps' : 'Collapse build steps'}</button>
        <button type="button" class="btn btn-secondary btn-xs" id="blueprintDrawerToggleBtn">${state.blueprintDrawerOpen ? 'Hide details' : 'Show details'}</button>
        <button type="button" class="btn btn-secondary btn-xs" id="blueprintResetBtn">Reset</button>
        <div class="bp-legend">
          <span class="edge-runtime">Runtime flow</span>
          <span class="edge-build">Build link</span>
        </div>
      </div>
      <div class="bp-role-presets" role="tablist" aria-label="Blueprint audience view">${roleButtons}</div>
      <div class="blueprint-stage ${state.blueprintDrawerOpen ? '' : 'drawer-closed'}">
        <div id="blueprintCanvas" class="blueprint-canvas"></div>
        <aside id="blueprintInspector" class="blueprint-inspector" aria-live="polite" ${state.blueprintDrawerOpen ? '' : 'hidden'}>${renderInspector(plan)}</aside>
      </div>
    </div>`;
}

function blueprintPrintOutline(plan) {
  const runtime = [...(plan.runtimeNodes || [])]
    .sort((a, b) => a.order - b.order)
    .map((node) => `<article><h4>${node.order}. ${escapeHtml(node.title)}</h4><p>${escapeHtml(node.outcome)}</p></article>`)
    .join('');
  const steps = [...(plan.buildSteps || [])]
    .sort((a, b) => a.number - b.number)
    .map((step) => `<article><h4>Build ${step.number}. ${escapeHtml(step.title)}</h4><p>${escapeHtml(step.outcome)}</p></article>`)
    .join('');
  return `<section><h3>How the finished change runs</h3>${runtime}</section><section><h3>How we will build it</h3>${steps}</section>`;
}

async function mountActiveBlueprint() {
  const canvas = document.getElementById('blueprintCanvas');
  const ticket = state.overview?.tickets?.find((item) => item.manifest.ticketId === state.activeTicketId);
  if (!canvas || !ticket?.implementationPlan || structuralProblems(ticket.implementationPlan).length) return;
  const generation = blueprintGeneration;
  const plan = activeBlueprintView(ticket.implementationPlan);
  if (!plan.runtimeNodes.length) {
    canvas.innerHTML = '<p class="blueprint-empty">No steps match the current filters.</p>';
    return;
  }
  try {
    const module = await import('/vendor/implementation-blueprint.js');
    if (generation !== blueprintGeneration) return;
    const layout = layoutBlueprint(ticket.implementationPlan, {
      role: state.blueprintRole,
      collapsedStepIds: state.blueprintHiddenStepIds,
    });
    blueprintMount = await module.mountBlueprint(canvas, plan, {
      selectedId: state.blueprintSelectedId,
      role: state.blueprintRole,
      hiddenStepIds: state.blueprintHiddenStepIds,
      highlightIds: matchingItemIds(plan, state.blueprintQuery),
      onSelect(id) {
        selectBlueprintItem(ticket, id);
      },
      onKey(direction, currentId) {
        const next = moveSelection(allItems(layout.view), layout.positions, currentId, direction);
        selectBlueprintItem(ticket, next);
      },
    });
    if (generation !== blueprintGeneration) {
      blueprintMount?.destroy?.();
      blueprintMount = null;
    }
  } catch (error) {
    if (generation !== blueprintGeneration) return;
    canvas.innerHTML = `<p class="blueprint-empty">The diagram could not be opened. ${escapeHtml(
      error.message || 'Unknown error'
    )}</p>`;
  }
}

function renderTicketDetail() {
  destroyBlueprintMount();
  const pane = document.getElementById('ticketDetailPane');
  if (!pane) return;
  const key = [
    state.activeTicketId,
    state.activeTicketSubTab,
    state.activeTechSpecMode,
    state.blueprintRole,
    state.blueprintHiddenStepIds.join(','),
    state.blueprintDrawerOpen,
    state.previewRoadmapChild?.ticketId || '',
    state.isEditingTicketArtifact,
  ].join('|');
  const keepScroll = key === lastDetailKey ? pane.scrollTop : 0;
  renderTicketDetailInner();
  applyPersistedDetails(pane);
  pane.scrollTop = keepScroll;
  lastDetailKey = key;
  void mountActiveBlueprint();
}

function renderTicketDetailInner() {
  const pane = document.getElementById('ticketDetailPane');
  if (!pane) return;

  if (state.previewRoadmapChild) {
    pane.innerHTML = renderUnscaffoldedPreviewHtml(state.previewRoadmapChild);
    renderTicketRail(null);
    document.getElementById('scaffoldRoadmapChildBtn')?.addEventListener('click', () => {
      openScaffoldModalForRoadmapChild(state.previewRoadmapChild);
    });
    document.getElementById('openEpicDiagramFromPreviewBtn')?.addEventListener('click', () => {
      openEpicDiagramModal(state.previewRoadmapChild.parentEpicId, state.previewRoadmapChild.ticketId);
    });
    return;
  }

  const ticket = getActiveTicket();
  if (!ticket) {
    renderTicketRail(null);
    pane.innerHTML = `
      <div class="doc-surface empty-state">
        <h2>No ticket selected</h2>
        <p class="text-muted">Use <strong>New ticket</strong> in the top bar to create a ticket workspace.</p>
      </div>`;
    return;
  }

  const m = ticket.manifest;
  const copy = ticket.copyBlocks || {};
  const rec = ticket.recommendedAction || {};
  const reqs = m.requirementsSummary || { total: 0, green: 0, red: 0 };
  const stages = Object.keys(STAGE_LABELS);
  const currentArtifactKey =
    state.activeTicketSubTab === 'techspec'
      ? getTechSpecArtifactKey(ticket)
      : TAB_TO_ARTIFACT_KEY[state.activeTicketSubTab] || 'brief';
  const currentFileName = ARTIFACT_FILENAMES[currentArtifactKey];
  const dsp = m.devStoryPoints || null;

  const ticketTypes = Object.keys(TYPE_LABELS);
  const currentTicketType = m.ticketType || 'STORY';
  const relatedEpicId = getEpicIdForTicket(m);

  const propertiesEditorHtml = state.showTicketProperties
    ? `
      <div class="ticket-props-bar">
        <label class="prop-field">
          <span>Type</span>
          <select id="ticketTypeSelector" class="select-compact" aria-label="Ticket type">
            ${ticketTypes
              .map(
                (tt) =>
                  `<option value="${tt}" ${currentTicketType === tt ? 'selected' : ''}>${escapeHtml(
                    formatTypeLabel(tt)
                  )}</option>`
              )
              .join('')}
          </select>
        </label>
        <div class="prop-field-pair">
          <label class="prop-field">
            <span>Criteria ready</span>
            <input type="number" id="greenReqsInput" class="input-compact" value="${reqs.green}" min="0" max="50" />
          </label>
          <label class="prop-field">
            <span>Criteria blocked</span>
            <input type="number" id="redReqsInput" class="input-compact" value="${reqs.red}" min="0" max="50" />
          </label>
        </div>
        <label class="prop-field">
          <span>Open PO questions</span>
          <input type="number" id="openPoCountInput" class="input-compact" value="${m.openPoQuestionsCount}" min="0" max="20" />
        </label>
        <div class="prop-field-pair">
          <label class="prop-field">
            <span>Dev SPs</span>
            <input type="number" id="devSpTotalInput" class="input-compact" value="${
              dsp?.total != null ? dsp.total : ''
            }" min="0" max="20" step="0.5" placeholder="—" />
          </label>
          <label class="prop-field">
            <span>Tier</span>
            <select id="devSpTierSelector" class="select-compact" aria-label="Complexity tier">
              <option value="" ${!dsp?.tier ? 'selected' : ''}>—</option>
              <option value="S" ${dsp?.tier === 'S' ? 'selected' : ''}>S Concise</option>
              <option value="M" ${dsp?.tier === 'M' ? 'selected' : ''}>M Standard</option>
              <option value="L" ${dsp?.tier === 'L' ? 'selected' : ''}>L Deep</option>
            </select>
          </label>
        </div>
        <label class="prop-check">
          <input type="checkbox" id="workingFallbackToggle" ${m.workingFallbackAvailable ? 'checked' : ''} />
          <span>Fallback ready</span>
        </label>
        <label class="prop-check">
          <input type="checkbox" id="wikiStowedToggle" ${m.wikiStowed ? 'checked' : ''} />
          <span>Saved to knowledge base</span>
        </label>
      </div>
    `
    : '';

  let documentBodyHtml = '';

  if (state.isEditingTicketArtifact) {
    const rawText =
      (ticket.rawArtifacts && ticket.rawArtifacts[currentArtifactKey]) ||
      (ticket.templateArtifacts && ticket.templateArtifacts[currentArtifactKey]) ||
      '';
    documentBodyHtml = `
      <div class="doc-surface">
        <div class="doc-action-bar">
          <div>
            <span class="doc-section-title">Editing <code>.scratch/work/${escapeHtml(m.ticketId)}/${escapeHtml(currentFileName)}</code></span>
          </div>
          <div class="doc-action-buttons">
            <button class="btn btn-secondary" id="cancelArtifactEditBtn">Cancel</button>
            <button class="btn btn-primary" id="saveArtifactEditorBtn">Save Changes</button>
          </div>
        </div>
        <textarea id="artifactEditorTextarea" class="artifact-editor-textarea">${escapeHtml(rawText)}</textarea>
      </div>
    `;
  } else if (state.activeTicketSubTab === 'overview') {
    documentBodyHtml = renderOverviewTabHtml(ticket);
  } else if (state.activeTicketSubTab === 'po') {
    documentBodyHtml = `
      <div class="doc-surface">
        <div class="doc-action-bar">
          <div>
            <h3 class="doc-section-title">Product Owner Questions</h3>
            <p class="doc-section-subtitle">Ready to paste into Jira comments or Slack without internal code details</p>
          </div>
          <div class="doc-action-buttons">
            <button class="btn btn-secondary" id="toggleEditArtifactBtn">Edit</button>
            <button class="btn btn-primary" id="copyPoBlockBtn">
              Copy PO Questions (${m.openPoQuestionsCount})
            </button>
          </div>
        </div>

        <div class="clean-copy-preview">
          <pre><code>${escapeHtml(copy.poQuestionsBlock || 'No open PO questions.')}</code></pre>
        </div>

        <details class="supporting-details">
          <summary>View Engineering Notes &amp; Recommended Fallbacks</summary>
          <div class="supporting-details-body">
            ${renderMarkdown(ticket.rawArtifacts?.poQuestions || '')}
          </div>
        </details>
      </div>
    `;
  } else if (state.activeTicketSubTab === 'techspec') {
    const mode = resolveTechSpecMode(state.activeTechSpecMode);
    const jiraBody = copy.jiraTechAnalysisBlock || ticket.rawArtifacts?.jiraTechAnalysis || '';
    const agentBody = copy.agentTechSpecBlock || ticket.rawArtifacts?.agentTechSpec || '';
    const modeCopy = {
      blueprint: {
        title: 'Implementation Blueprint',
        subtitle: 'The finished runtime path with the numbered implementation sequence attached',
        copyButton: `<button class="btn btn-secondary" id="presentBlueprintBtn">Present</button>`,
        body: renderBlueprintPanel(ticket),
      },
      jira: {
        title: 'Jira Technical Analysis',
        subtitle: 'Each system and file to change, with the line numbers. Copy for Jira pastes this into the Technical Analysis field.',
        copyButton: `<button class="btn btn-primary" id="copyJiraTechBlockBtn">Copy for Jira</button>`,
        body: renderMarkdown(jiraBody || '_No Jira Technical Analysis yet._'),
      },
      agent: {
        title: 'AI Agent Technical Spec',
        subtitle: 'Full 9-Point implementation detail for /implement-ticket and /senior-review',
        copyButton: `<button class="btn btn-primary" id="copyAgentTechBlockBtn">Copy AI Spec</button>`,
        body: renderMarkdown(agentBody || '_No AI Agent Spec yet. Run `/technical-analysis` to generate `agent-tech-spec.md`._'),
      },
    }[mode];
    const modeButton = (id, label, title) =>
      `<button type="button" class="tech-spec-mode-btn ${mode === id ? 'active' : ''}" data-tech-mode="${id}" title="${title}">${label}</button>`;
    documentBodyHtml = `
      ${renderDevSpCardHtml(dsp)}
      <div class="tech-spec-mode-row">
        <div class="tech-spec-mode-toggle" role="tablist" aria-label="Tech Spec view mode">
          ${modeButton('blueprint', 'Implementation blueprint', 'Implementation Blueprint')}
          ${modeButton('jira', 'Jira technical analysis', 'Jira Technical Analysis (Human / Three Amigos)')}
          ${modeButton('agent', 'Agent spec (9 points)', 'AI Agent Spec (9-Point Implementation)')}
        </div>
        ${m.lastUpdated ? `<span class="tech-spec-meta">Updated ${escapeHtml(formatDateTime(m.lastUpdated))}</span>` : ''}
      </div>
      <div class="doc-surface">
        <div class="doc-action-bar">
          <div>
            <h3 class="doc-section-title">${modeCopy.title}</h3>
            <p class="doc-section-subtitle">${modeCopy.subtitle}</p>
          </div>
          <div class="doc-action-buttons">
            <button class="btn btn-secondary btn-slash-quick" data-cmd="/technical-analysis ${escapeHtml(m.ticketId)}">
              Copy <code>/technical-analysis</code>
            </button>
            <button class="btn btn-secondary" id="toggleEditArtifactBtn">Edit</button>
            ${modeCopy.copyButton}
          </div>
        </div>
        ${modeCopy.body}
      </div>
    `;
  } else if (state.activeTicketSubTab === 'prqa') {
    documentBodyHtml = `
      <div class="doc-surface">
        <div class="doc-action-bar">
          <div>
            <h3 class="doc-section-title">Pull Request &amp; QA Handover</h3>
            <p class="doc-section-subtitle">Branch name, commit message, PR description, and QA test notes</p>
          </div>
          <div class="doc-action-buttons">
            <button class="btn btn-secondary" id="copyBranchBtn">Copy Branch &amp; Commit</button>
            <button class="btn btn-secondary" id="copyPrBtn">Copy PR Description</button>
            <button class="btn btn-primary" id="copyQaBtn">Copy @QA Comment</button>
            <button class="btn btn-secondary" id="toggleEditArtifactBtn">Edit</button>
          </div>
        </div>
        ${renderMarkdown(
          ticket.rawArtifacts?.prAndQaHandover ||
            '_No handover yet. `/implement-ticket` writes `pr-and-qa-handover.md` after the Red-Green loop._'
        )}
      </div>
      ${renderChecklistPanelHtml({
        ticketId: m.ticketId,
        checklist: ticket.manualChecklist,
        error: ticket.manualChecklistError,
        openIds: manualChecklistOpenIds,
      })}
    `;
  } else if (state.activeTicketSubTab === 'review') {
    documentBodyHtml = `
      <div class="doc-surface">
        <div class="doc-action-bar">
          <div>
            <h3 class="doc-section-title">Senior Review Findings</h3>
            <p class="doc-section-subtitle">Blockers from <code>/senior-review</code> that <code>/implement-ticket</code> fixes on the same branch</p>
          </div>
          <div class="doc-action-buttons">
            <button class="btn btn-secondary" id="toggleEditArtifactBtn">Edit</button>
          </div>
        </div>
        ${renderMarkdown(
          ticket.rawArtifacts?.reviewFindings ||
            '_No review findings. `/senior-review` writes `review-findings.md` only when it finds a blocker._'
        )}
      </div>
    `;
  }

  const epicCrumb = relatedEpicId && relatedEpicId !== m.ticketId;
  const rawEpicTitle = epicCrumb ? getEpicHierarchy(relatedEpicId)?.title || '' : '';
  const epicTitle = rawEpicTitle.toUpperCase() === String(relatedEpicId).toUpperCase() ? '' : rawEpicTitle;
  const stageTone = { 'badge-green': 'green', 'badge-red': 'red', 'badge-amber': 'amber', 'badge-blue': 'blue', 'badge-purple': 'purple' }[
    getStageBadgeClass(m.workflowStage)
  ] || 'neutral';
  const tierWord = { S: 'concise', M: 'standard', L: 'deep' }[dsp?.tier] || '';

  pane.innerHTML = `
    <header class="ticket-header-card">
      <nav class="ticket-breadcrumb" aria-label="Ticket location">
        ${
          epicCrumb
            ? `<${findTicket(relatedEpicId) ? `button type="button" class="crumb-link" data-select-ticket="${escapeHtml(relatedEpicId)}"` : 'span class="crumb-link crumb-static"'}>
                ${TYPE_ICON_SVG.EPIC}<span class="crumb-id">${escapeHtml(relatedEpicId)}</span>
                ${epicTitle ? `<span class="crumb-title">${escapeHtml(epicTitle)}</span>` : ''}
              </${findTicket(relatedEpicId) ? 'button' : 'span'}>
              <span class="crumb-sep" aria-hidden="true">/</span>`
            : ''
        }
        <span class="crumb-current">${escapeHtml(m.ticketId)}</span>
      </nav>

      <div class="ticket-title-row">
        <h2 class="ticket-main-title">${escapeHtml(m.title)}</h2>
        <div class="ticket-header-right">
          ${
            relatedEpicId
              ? `<button class="btn btn-secondary btn-sm" id="openEpicDiagramHeaderBtn" title="Open chronological Epic map and UML architecture diagram">
                  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/></svg>
                  Epic and UML map
                </button>`
              : ''
          }
          <a href="${escapeHtml(m.jiraUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm ticket-jira-link" title="Open ${escapeHtml(m.ticketId)} in Jira">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>
            Open in Jira
          </a>
          <button type="button" class="btn btn-secondary btn-sm rail-toggle-btn" id="railInlineToggleBtn" aria-expanded="${state.railInline ? 'true' : 'false'}">
            Details
          </button>
        </div>
      </div>

      <div class="ticket-chip-row">
        <span class="chip chip-${stageTone}"><span class="chip-dot"></span>${escapeHtml(formatStageLabel(m.workflowStage))}</span>
        <span class="chip">${ticketTypeIconHtml(currentTicketType)}${escapeHtml(formatTypeLabel(currentTicketType))}</span>
        ${dsp?.tier ? `<span class="chip chip-tier-${escapeHtml(dsp.tier.toLowerCase())}">Tier ${escapeHtml(dsp.tier)}${tierWord ? `, ${tierWord}` : ''}</span>` : ''}
        ${typeof dsp?.total === 'number' ? `<span class="chip"><strong>${escapeHtml(String(dsp.total))}</strong> story points</span>` : ''}
        ${
          reqs.red > 0
            ? `<span class="chip chip-red"><strong>${reqs.red}</strong> criteria blocked</span>`
            : reqs.green > 0
              ? `<span class="chip"><strong>${reqs.green}</strong> criteria ready</span>`
              : ''
        }
        ${m.implementationOrder != null ? `<span class="chip">Step <strong>${escapeHtml(String(m.implementationOrder))}</strong></span>` : ''}
        ${currentTicketType === 'BUG' ? renderBugTriageBadgesHtml(m.bugTriage) : ''}
      </div>

      ${renderStageStepperHtml(m)}
      ${renderNextActionBarHtml(m, rec, currentTicketType)}
    </header>

    <div id="ticketRailInline" class="rail-inline"></div>

    <!-- Clean 5-Tab Document Navigation -->
    <div class="doc-tabs-bar">
      <div class="doc-tabs" role="tablist">
        <button class="doc-tab ${state.activeTicketSubTab === 'overview' ? 'active' : ''}" data-subtab="overview">
          Overview and triage
        </button>
        <button class="doc-tab ${state.activeTicketSubTab === 'po' ? 'active' : ''}" data-subtab="po">
          PO questions
          ${m.openPoQuestionsCount > 0 ? `<span class="tab-pill tab-pill-amber">${m.openPoQuestionsCount}</span>` : ''}
        </button>
        <button class="doc-tab ${state.activeTicketSubTab === 'techspec' ? 'active' : ''}" data-subtab="techspec">
          Tech spec
          ${
            dsp?.tier
              ? `<span class="tab-pill tab-pill-tier">Tier ${escapeHtml(dsp.tier)}</span>`
              : ''
          }
        </button>
        <button class="doc-tab ${state.activeTicketSubTab === 'prqa' ? 'active' : ''}" data-subtab="prqa">
          PR and QA handover
        </button>
        <button class="doc-tab ${state.activeTicketSubTab === 'review' ? 'active' : ''}" data-subtab="review">
          Review findings
          ${
            m.workflowStage === 'IN_REVIEW' && m.seniorReview?.verdict === 'BLOCKED'
              ? `<span class="tab-pill tab-pill-amber">${escapeHtml(String(m.seniorReview.blockerCount ?? '!'))}</span>`
              : ''
          }
        </button>
      </div>
    </div>

    <!-- Active Document Content -->
    <div id="ticketSubTabBody">
      ${documentBodyHtml}
    </div>
  `;

  // The rail holds the properties inputs, so it renders before the wiring below looks them up.
  renderTicketRail(ticket, propertiesEditorHtml);

  pane.querySelectorAll('[data-select-ticket]').forEach((btn) => {
    btn.addEventListener('click', () => selectTicketById(btn.getAttribute('data-select-ticket')));
  });
  document.getElementById('railInlineToggleBtn')?.addEventListener('click', () => {
    state.railInline = !state.railInline;
    renderTicketDetail();
  });

  // Wire header interactions
  pane.querySelectorAll('.stage-step[data-stage]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.getAttribute('data-stage');
      if (next && next !== m.workflowStage) updateTicketManifest(m.ticketId, { workflowStage: next });
    });
  });

  document.getElementById('copyPrimarySlashBtn')?.addEventListener('click', (e) => {
    const cmd =
      rec.slashCommand ||
      (currentTicketType === 'BUG' ? `/triage-bug ${m.ticketId}` : `/refine-story ${m.ticketId}`);
    copyToClipboard(cmd, `Copied "${cmd}" for Agent Chat`, e.currentTarget);
  });

  document.getElementById('togglePropsBtn')?.addEventListener('click', () => {
    state.showTicketProperties = !state.showTicketProperties;
    renderTicketDetail();
  });

  document.getElementById('openEpicDiagramHeaderBtn')?.addEventListener('click', () => {
    openEpicDiagramModal(relatedEpicId, m.ticketId);
  });

  // Wire properties inputs if open
  document.getElementById('ticketTypeSelector')?.addEventListener('change', (e) => {
    updateTicketManifest(m.ticketId, { ticketType: e.target.value });
  });

  const handleReqCountChange = () => {
    const green = Number(document.getElementById('greenReqsInput')?.value || 0);
    const red = Number(document.getElementById('redReqsInput')?.value || 0);
    updateTicketManifest(m.ticketId, {
      requirementsSummary: { total: green + red, green, red },
    });
  };
  document.getElementById('greenReqsInput')?.addEventListener('change', handleReqCountChange);
  document.getElementById('redReqsInput')?.addEventListener('change', handleReqCountChange);

  document.getElementById('openPoCountInput')?.addEventListener('change', (e) => {
    updateTicketManifest(m.ticketId, { openPoQuestionsCount: Number(e.target.value || 0) });
  });

  const persistDevStoryPoints = () => {
    const totalRaw = document.getElementById('devSpTotalInput')?.value;
    const tierRaw = document.getElementById('devSpTierSelector')?.value || '';
    if (totalRaw === '' && !tierRaw) {
      updateTicketManifest(m.ticketId, { devStoryPoints: null });
      return;
    }
    const total = totalRaw === '' ? null : Number(totalRaw);
    const next = {
      ...(dsp || {}),
      total: typeof total === 'number' && !Number.isNaN(total) ? total : dsp?.total ?? 0,
      tier: tierRaw || dsp?.tier || 'M',
      baseScopeSp: dsp?.baseScopeSp ?? 0,
      uiAndSdkSp: dsp?.uiAndSdkSp ?? 0,
      cmsAndExternalSp: dsp?.cmsAndExternalSp ?? 0,
      ssrAndBlastRadiusSp: dsp?.ssrAndBlastRadiusSp ?? 0,
      rationale: dsp?.rationale || '',
      referenceTickets: Array.isArray(dsp?.referenceTickets) ? dsp.referenceTickets : [],
    };
    updateTicketManifest(m.ticketId, { devStoryPoints: next });
  };
  document.getElementById('devSpTotalInput')?.addEventListener('change', persistDevStoryPoints);
  document.getElementById('devSpTierSelector')?.addEventListener('change', persistDevStoryPoints);

  document.getElementById('workingFallbackToggle')?.addEventListener('change', (e) => {
    updateTicketManifest(m.ticketId, { workingFallbackAvailable: e.target.checked });
  });
  document.getElementById('wikiStowedToggle')?.addEventListener('change', (e) => {
    updateTicketManifest(m.ticketId, { wikiStowed: e.target.checked });
  });

  // Wire Document Tabs
  pane.querySelectorAll('.doc-tab[data-subtab]').forEach((tab) => {
    tab.addEventListener('click', () => {
      goToSubTab(tab.getAttribute('data-subtab'));
    });
  });
  pane.querySelectorAll('[data-goto-tab]').forEach((btn) => {
    btn.addEventListener('click', () => goToSubTab(btn.getAttribute('data-goto-tab')));
  });
  pane.querySelectorAll('[data-ac-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.acFilter = btn.getAttribute('data-ac-filter') || 'ALL';
      renderTicketDetail();
    });
  });

  // Wire contextual Edit & Save buttons
  document.getElementById('toggleEditArtifactBtn')?.addEventListener('click', () => {
    state.isEditingTicketArtifact = true;
    state.editorDirty = false;
    renderTicketDetail();
    document.getElementById('artifactEditorTextarea')?.focus();
  });
  document.getElementById('cancelArtifactEditBtn')?.addEventListener('click', () => {
    if (!confirmDiscardEdits()) return;
    state.isEditingTicketArtifact = false;
    renderTicketDetail();
  });
  document.getElementById('saveArtifactEditorBtn')?.addEventListener('click', () => {
    const content = document.getElementById('artifactEditorTextarea')?.value || '';
    saveTicketArtifact(m.ticketId, currentArtifactKey, content);
  });

  // Wire contextual Copy buttons
  document.getElementById('copyPoBlockBtn')?.addEventListener('click', () => {
    copyToClipboard(copy.poQuestionsBlock, `Copied PO Questions for ${m.ticketId}`);
  });
  document.getElementById('copyJiraTechBlockBtn')?.addEventListener('click', () => {
    copyJiraAnalysis(copy.jiraTechAnalysisBlock, `Copied Jira Technical Analysis for ${m.ticketId}`);
  });
  document.getElementById('copyAgentTechBlockBtn')?.addEventListener('click', () => {
    copyToClipboard(
      copy.agentTechSpecBlock || ticket.rawArtifacts?.agentTechSpec || '',
      `Copied AI Agent Spec for ${m.ticketId}`
    );
  });
  document.getElementById('presentBlueprintBtn')?.addEventListener('click', () => {
    openBlueprintPresentation(ticket);
  });
  document.getElementById('blueprintSearch')?.addEventListener('input', (event) => {
    state.blueprintQuery = event.target.value;
    const caret = event.target.selectionStart;
    renderTicketDetail();
    const again = document.getElementById('blueprintSearch');
    if (again) {
      again.focus();
      again.setSelectionRange(caret, caret);
    }
  });
  document.getElementById('blueprintFitBtn')?.addEventListener('click', () => {
    void blueprintMount?.fit?.();
  });
  document.getElementById('blueprintToggleStepsBtn')?.addEventListener('click', () => {
    const steps = activeBlueprintView(ticket.implementationPlan).buildSteps || [];
    const allHidden = steps.length > 0 && steps.every((step) => state.blueprintHiddenStepIds.includes(step.id));
    state.blueprintHiddenStepIds = allHidden ? [] : steps.map((step) => step.id);
    renderTicketDetail();
  });
  document.getElementById('blueprintDrawerToggleBtn')?.addEventListener('click', () => {
    state.blueprintDrawerOpen = !state.blueprintDrawerOpen;
    renderTicketDetail();
  });
  document.getElementById('blueprintResetBtn')?.addEventListener('click', () => {
    state.blueprintQuery = '';
    state.blueprintRole = 'overview';
    state.blueprintHiddenStepIds = [];
    state.blueprintDrawerOpen = true;
    state.blueprintSelectedId = null;
    renderTicketDetail();
  });
  pane.querySelectorAll('[data-blueprint-role]').forEach((button) => {
    button.addEventListener('click', () => {
      state.blueprintRole = button.getAttribute('data-blueprint-role') || 'overview';
      state.blueprintSelectedId = null;
      renderTicketDetail();
    });
  });
  wireBlueprintInspector(ticket);
  pane.querySelectorAll('[data-tech-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.activeTechSpecMode = btn.getAttribute('data-tech-mode') || 'jira';
      state.isEditingTicketArtifact = false;
      renderTicketDetail();
    });
  });
  document.getElementById('copyBranchBtn')?.addEventListener('click', () => {
    copyToClipboard(copy.branchAndCommitBlock, `Copied Branch & Commit`);
  });
  document.getElementById('copyPrBtn')?.addEventListener('click', () => {
    copyToClipboard(copy.prDescriptionBlock, `Copied PR Description`);
  });
  document.getElementById('copyQaBtn')?.addEventListener('click', () => {
    copyToClipboard(copy.qaHandoverBlock, `Copied @QA Comment`);
  });

  pane.querySelectorAll('.btn-slash-quick').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cmd = btn.getAttribute('data-cmd');
      copyToClipboard(cmd, `Copied "${cmd}" for Agent Chat`);
    });
  });
  wireManualChecklist(pane);

  wireInlineMarkdownButtons(pane);
}

const BUCKET_COPY = {
  story: {
    A: { title: 'Settled in code or Jira', hint: 'No Product action needed' },
    B: { title: 'Feasibility mismatch', hint: 'Escalated with a fallback' },
    C: { title: 'Product contradiction', hint: 'Either / or question' },
  },
  bug: {
    A: { title: 'Confirmed in code', hint: 'Ready for a fix plan' },
    B: { title: 'Missing evidence', hint: 'Ask QA or Product' },
    C: { title: 'Behaviour or priority call', hint: 'Either / or question' },
  },
};

function renderBucketStripHtml(triage, isBug, openPoCount) {
  const copy = isBug ? BUCKET_COPY.bug : BUCKET_COPY.story;
  const counts = triage.counts || {};
  const card = (key, cls, body) => {
    const n = counts[key] ?? 0;
    const jump =
      key !== 'A' && openPoCount > 0
        ? `<button type="button" class="btn btn-secondary btn-xs" data-goto-tab="po">Open PO Questions (${openPoCount})</button>`
        : '';
    return `
      <section class="bucket-box bucket-${cls}" aria-label="${escapeHtml(copy[key].title)}">
        <header class="bucket-head">
          <span class="bucket-title">${escapeHtml(copy[key].title)}</span>
          <span class="badge ${n > 0 ? (key === 'A' ? 'badge-green' : key === 'B' ? 'badge-amber' : 'badge-red') : 'badge-neutral'}">${n}</span>
        </header>
        <p class="bucket-hint">${escapeHtml(copy[key].hint)}</p>
        <details class="bucket-details" data-persist="bucket-${key}" ${n > 0 && key !== 'A' ? 'open' : ''}>
          <summary>${n > 0 ? 'Show items' : 'Nothing here'}</summary>
          <div class="bucket-body">${renderMarkdown(body || 'None')}</div>
        </details>
        ${jump}
      </section>`;
  };
  return `
    <div class="bucket-grid">
      ${card('A', 'a', triage.bucketA)}
      ${card('B', 'b', triage.bucketB)}
      ${card('C', 'c', triage.bucketC)}
    </div>`;
}

function renderAcCardsHtml(rows, isBug) {
  if (!rows || rows.length === 0) return '';
  const filter = state.acFilter;
  const red = rows.filter((r) => r.statusColor === 'RED').length;
  const green = rows.length - red;
  const visible = rows.filter((r) => filter === 'ALL' || r.statusColor === filter);
  const filterBtn = (key, label, n) =>
    `<button type="button" class="type-chip ${filter === key ? 'active' : ''}" data-ac-filter="${key}">${label} <span class="chip-count">${n}</span></button>`;

  const cards = visible
    .map((r) => {
      const isRed = r.statusColor === 'RED';
      return `
        <article class="ac-card ${isRed ? 'ac-card-red' : 'ac-card-green'}">
          <header class="ac-card-head">
            <span class="ac-card-id">${escapeHtml(r.id)}</span>
            <span class="badge ${isRed ? 'badge-red' : 'badge-green'}">${isRed ? 'Blocked' : 'Ready'}</span>
          </header>
          <div class="ac-columns">
            <div class="ac-col">
              <h5>${isBug ? 'Observed failure' : 'Requested (ticket text)'}</h5>
              <p>${formatInlineMarkdown(r.requestedBehavior || '')}</p>
            </div>
            <div class="ac-col">
              <h5>${isBug ? 'Codebase reality and root cause' : 'Codebase reality (verified)'}</h5>
              <p>${formatInlineMarkdown(r.codebaseReality || '')}</p>
            </div>
            <div class="ac-col">
              <h5>${isBug ? 'Proposed fix or fallback' : 'Working fallback (provisional)'}</h5>
              <p>${formatInlineMarkdown(r.workingFallback || '')}</p>
            </div>
          </div>
          <details class="ac-more" data-persist="ac-${escapeHtml(r.id)}">
            <summary>Feasibility and blast radius</summary>
            <div class="ac-more-body">
              <h5>Feasibility</h5>
              <p>${formatInlineMarkdown(r.technicalFeasibility || '')}</p>
              <h5>Blast radius and shared callers</h5>
              <p>${formatInlineMarkdown(r.blastRadius || '')}</p>
            </div>
          </details>
        </article>`;
    })
    .join('');

  return `
    <section class="overview-region" aria-labelledby="ovAcTitle">
      <div class="region-head">
        <h3 id="ovAcTitle" class="region-title">${isBug ? 'Root cause and fix matrix' : 'Requirements and feasibility'}</h3>
        <div class="type-filter-chips" role="group" aria-label="Filter requirements">
          ${filterBtn('ALL', 'All', rows.length)}
          ${filterBtn('RED', 'Blocked', red)}
          ${filterBtn('GREEN', 'Ready', green)}
        </div>
      </div>
      <div class="ac-card-list">${cards || '<p class="text-muted">No requirements match this filter.</p>'}</div>
    </section>`;
}

function renderDefendCardHtml(def, isBug) {
  if (!def.pitch30s && !def.ponytailPath && !(def.qaPairs || []).length) return '';
  const qa = (def.qaPairs || [])
    .map(
      (p, i) => `
      <details class="qa-item" data-persist="qa-${i}">
        <summary>${escapeHtml(p.question)}</summary>
        <div class="qa-answer">${renderMarkdown(p.answer)}</div>
      </details>`
    )
    .join('');
  return `
    <section class="overview-region" aria-labelledby="ovDefendTitle">
      <div class="region-head">
        <h3 id="ovDefendTitle" class="region-title">${isBug ? 'How to defend this triage' : 'How to defend this in refinement'}</h3>
      </div>
      <div class="pitch-grid-2">
        <div class="summary-box">
          <h4>${isBug ? '30-second triage pitch' : '30-second pitch'}</h4>
          ${renderMarkdown(def.pitch30s || 'Not populated yet.')}
        </div>
        <div class="summary-box">
          <h4>${isBug ? 'Why this fix is surgical' : 'Why this design is the simplest'}</h4>
          ${renderMarkdown(def.ponytailPath || 'Not populated yet.')}
        </div>
      </div>
      ${qa ? `<h4 class="region-subtitle">Likely questions and your answers</h4><div class="qa-list">${qa}</div>` : ''}
    </section>`;
}

function renderOverviewTabHtml(ticket) {
  const m = ticket.manifest;
  const bs = ticket.briefStructured || {};
  const def = bs.defendability || {};
  const triage = bs.triage || {};
  const isBug = (m.ticketType || 'STORY') === 'BUG';
  const rawBrief = ticket.rawArtifacts?.brief || '';

  const isStructured = Boolean(
    bs.walkthrough || (bs.matrixRows || []).length || def.pitch30s || triage.bucketA || triage.bucketB || triage.bucketC
  );

  const bugTriageBar =
    isBug && m.bugTriage
      ? `
      <div class="summary-box bug-snapshot">
        <h4>Bug triage snapshot</h4>
        <div class="bug-snapshot-badges">
          ${renderBugTriageBadgesHtml(m.bugTriage)}
          ${
            m.bugTriage.failureCategory && m.bugTriage.failureCategory !== 'UNKNOWN'
              ? `<span class="badge badge-neutral">${escapeHtml(m.bugTriage.failureCategory)}</span>`
              : ''
          }
          ${
            m.bugTriage.defectType && m.bugTriage.defectType !== 'UNKNOWN'
              ? `<span class="badge badge-neutral">${escapeHtml(m.bugTriage.defectType)}</span>`
              : ''
          }
        </div>
      </div>`
      : '';

  const preambleBody = (bs.preamble || '')
    .split(/\r?\n/)
    .filter((l) => !/^#\s/.test(l))
    .join('\n')
    .trim();

  let bodyHtml;
  if (isStructured) {
    bodyHtml = `
      ${bugTriageBar}
      ${preambleBody ? `<details class="brief-status" data-persist="ov-preamble"><summary>Brief status and sources</summary><div class="brief-status-body">${renderMarkdown(preambleBody)}</div></details>` : ''}
      <section class="overview-region" aria-labelledby="ovTriageTitle">
        <div class="region-head"><h3 id="ovTriageTitle" class="region-title">${isBug ? 'Bug triage buckets' : 'Question triage'}</h3></div>
        ${renderBucketStripHtml(triage, isBug, Number(m.openPoQuestionsCount || 0))}
      </section>
      ${renderAcCardsHtml(bs.matrixRows, isBug)}
      ${renderDefendCardHtml(def, isBug)}
      ${
        bs.walkthrough
          ? `<section class="overview-region" aria-labelledby="ovWalkTitle">
              <details class="walkthrough-details" data-persist="ov-walkthrough" open>
                <summary id="ovWalkTitle" class="region-title">${isBug ? 'Bug walkthrough and probable root cause' : 'Plain-English walkthrough'}</summary>
                <div class="doc-reader-content reader-measure">${renderMarkdown(bs.walkthrough)}</div>
              </details>
            </section>`
          : ''
      }
      ${
        bs.trailing
          ? `<section class="overview-region"><details class="walkthrough-details" data-persist="ov-trailing"><summary class="region-title">Additional sections</summary><div class="doc-reader-content reader-measure">${renderMarkdown(bs.trailing)}</div></details></section>`
          : ''
      }
      <details class="raw-brief" data-persist="ov-raw">
        <summary>View raw <code>brief.md</code></summary>
        <div class="doc-reader-content raw-brief-body"></div>
      </details>`;
  } else {
    bodyHtml = `${bugTriageBar}<div class="doc-reader-content reader-measure">${renderMarkdown(rawBrief)}</div>`;
  }

  return `
    <div class="doc-surface">
      <div class="doc-action-bar">
        <div>
          <h3 class="doc-section-title">${
            isBug ? 'Bug walkthrough, RCA and fix feasibility' : 'Feature walkthrough and feasibility'
          }</h3>
          <p class="doc-section-subtitle">${
            isBug
              ? 'Symptom versus probable root cause, severity and priority, and disposition buckets'
              : 'Question triage, requirement matrix, refinement pitch, and walkthrough'
          }</p>
        </div>
        <div class="doc-action-buttons">
          <button class="btn btn-secondary" id="toggleEditArtifactBtn">Edit Brief</button>
        </div>
      </div>
      ${bodyHtml}
    </div>
  `;
}

// ---------------------------------------------------------------------------
// Epic Chronological Map & UML Architecture Diagram Modal
// ---------------------------------------------------------------------------

function openScaffoldModalForRoadmapChild(child) {
  if (!child) return;
  const modal = document.getElementById('newTicketModal');
  modal?.classList.remove('hidden');
  const idEl = document.getElementById('newTicketId');
  const titleEl = document.getElementById('newTicketTitle');
  const epicEl = document.getElementById('newParentEpicId');
  const typeEl = document.getElementById('newTicketType');
  if (idEl) idEl.value = child.ticketId;
  if (titleEl) titleEl.value = child.title || '';
  if (epicEl) epicEl.value = child.parentEpicId || '';
  if (typeEl) typeEl.value = child.ticketType || 'STORY';
  idEl?.focus();
}

function openEpicDiagramModal(epicId, selectedTicketId = null) {
  if (!epicId || !getEpicHierarchy(epicId)) {
    showToast('No Epic hierarchy available for this ticket yet.');
    return;
  }
  state.epicDiagramOpen = true;
  state.epicDiagramEpicId = epicId;
  state.epicDiagramSelectedId = selectedTicketId || null;
  document.getElementById('epicDiagramModal')?.classList.remove('hidden');
  renderEpicDiagramModal();
}

function closeEpicDiagramModal() {
  state.epicDiagramOpen = false;
  state.epicDiagramEpicId = null;
  state.epicDiagramSelectedId = null;
  document.getElementById('epicDiagramModal')?.classList.add('hidden');
}

function openBlueprintPresentation(ticket) {
  const modal = document.getElementById('blueprintPresentModal');
  const live = document.getElementById('blueprintPresentLive');
  const inspector = document.getElementById('blueprintPresentInspector');
  const controls = document.getElementById('blueprintPresentControls');
  const stage = document.getElementById('blueprintPresentStage');
  const outline = document.getElementById('blueprintPrintOutline');
  if (!modal || !live || !inspector || !controls || !stage || !outline) return;
  document.getElementById('blueprintPresentTitle').textContent = `Implementation Blueprint · ${ticket.manifest.ticketId}`;
  if (!ticket.implementationPlan || structuralProblems(ticket.implementationPlan).length) return;
  state.blueprintPresentOpen = true;
  document.body.classList.add('blueprint-presenting');
  modal.classList.remove('hidden');
  stage.classList.remove('drawer-closed');
  inspector.hidden = false;
  inspector.innerHTML = renderInspector(ticket.implementationPlan, 'presentBlueprint');
  outline.innerHTML = blueprintPrintOutline(ticket.implementationPlan);
  const roleButtons = ROLE_PRESETS.map(
    (role) =>
      `<button type="button" class="btn btn-xs ${state.blueprintRole === role.id ? 'btn-primary' : 'btn-secondary'}" data-present-blueprint-role="${role.id}">${escapeHtml(role.label)}</button>`
  ).join('');
  controls.innerHTML = `
    <div class="bp-role-presets">${roleButtons}</div>
    <div class="blueprint-present-actions">
      <button type="button" class="btn btn-secondary btn-xs" id="presentBlueprintFitBtn">Fit</button>
      <button type="button" class="btn btn-secondary btn-xs" id="presentBlueprintToggleStepsBtn">Toggle build steps</button>
      <button type="button" class="btn btn-secondary btn-xs" id="presentBlueprintShowDrawerBtn">Show details</button>
    </div>`;
  presentBlueprintMount?.destroy?.();
  presentBlueprintMount = null;
  const plan = activeBlueprintView(ticket.implementationPlan);
  const layout = layoutBlueprint(ticket.implementationPlan, {
    role: state.blueprintRole,
    collapsedStepIds: state.blueprintHiddenStepIds,
  });
  import('/vendor/implementation-blueprint.js')
    .then((module) => module.mountBlueprint(live, plan, {
      role: state.blueprintRole,
      hiddenStepIds: state.blueprintHiddenStepIds,
      selectedId: state.blueprintSelectedId,
      highlightIds: matchingItemIds(plan, state.blueprintQuery),
      onSelect(id) {
        selectBlueprintItem(ticket, id, {
          root: modal,
          prefix: 'presentBlueprint',
          mount: presentBlueprintMount,
        });
      },
      onKey(direction, currentId) {
        const next = moveSelection(allItems(layout.view), layout.positions, currentId, direction);
        selectBlueprintItem(ticket, next, {
          root: modal,
          prefix: 'presentBlueprint',
          mount: presentBlueprintMount,
        });
      },
    }))
    .then((mount) => {
      if (!state.blueprintPresentOpen) {
        mount?.destroy?.();
        return;
      }
      presentBlueprintMount = mount;
    })
    .catch((error) => {
      live.innerHTML = `<p class="blueprint-empty">The diagram could not be opened. ${escapeHtml(error.message || '')}</p>`;
    });
  controls.querySelectorAll('[data-present-blueprint-role]').forEach((button) => {
    button.addEventListener('click', () => {
      state.blueprintRole = button.getAttribute('data-present-blueprint-role') || 'overview';
      state.blueprintSelectedId = null;
      openBlueprintPresentation(ticket);
    });
  });
  document.getElementById('presentBlueprintFitBtn')?.addEventListener('click', () => void presentBlueprintMount?.fit?.());
  document.getElementById('presentBlueprintToggleStepsBtn')?.addEventListener('click', () => {
    const steps = activeBlueprintView(ticket.implementationPlan).buildSteps || [];
    const allHidden = steps.length && steps.every((step) => state.blueprintHiddenStepIds.includes(step.id));
    state.blueprintHiddenStepIds = allHidden ? [] : steps.map((step) => step.id);
    openBlueprintPresentation(ticket);
  });
  document.getElementById('presentBlueprintShowDrawerBtn')?.addEventListener('click', () => {
    stage.classList.remove('drawer-closed');
    inspector.hidden = false;
  });
  wireBlueprintInspector(ticket, modal, 'presentBlueprint', presentBlueprintMount);
  document.getElementById('closeBlueprintPresentBtn')?.focus();
}

function closeBlueprintPresentation() {
  state.blueprintPresentOpen = false;
  document.body.classList.remove('blueprint-presenting');
  presentBlueprintMount?.destroy?.();
  presentBlueprintMount = null;
  document.getElementById('blueprintPresentModal')?.classList.add('hidden');
}

function buildEpicMermaidSource(hierarchy, view) {
  if (!hierarchy) return '';
  if (view === 'uml') {
    const lines = ['flowchart TB'];
    for (const pkg of hierarchy.umlPackages || []) {
      if (!pkg.stories.length) continue;
      const safeId = pkg.key.replace(/[^a-zA-Z0-9]/g, '_');
      lines.push(`  subgraph ${safeId}["«${pkg.stereotype}» ${pkg.label}"]`);
      for (const sid of pkg.stories) {
        const child = hierarchy.children.find((c) => c.ticketId === sid);
        if (!child) continue;
        lines.push(`    ${sid.replace(/-/g, '_')}["${sid}: ${String(child.title).replace(/"/g, "'").slice(0, 40)}"]`);
      }
      lines.push('  end');
    }
    for (const child of hierarchy.children) {
      for (const dep of child.dependsOn || []) {
        lines.push(`  ${dep.replace(/-/g, '_')} --> ${child.ticketId.replace(/-/g, '_')}`);
      }
    }
    return lines.join('\n');
  }

  const lines = ['flowchart LR'];
  (hierarchy.phases || []).forEach((phase, idx) => {
    const pid = `wave_${idx}`;
    lines.push(`  subgraph ${pid}["${String(phase.name).replace(/"/g, "'")}"]`);
    for (const sid of phase.stories) {
      const child = hierarchy.children.find((c) => c.ticketId === sid);
      if (!child) continue;
      lines.push(
        `    ${sid.replace(/-/g, '_')}["Step ${child.implementationOrder}: ${sid}"]`
      );
    }
    lines.push('  end');
  });
  for (const child of hierarchy.children) {
    for (const dep of child.dependsOn || []) {
      lines.push(`  ${dep.replace(/-/g, '_')} --> ${child.ticketId.replace(/-/g, '_')}`);
    }
  }
  return lines.join('\n');
}

function renderEpicDiagramInspector(hierarchy, selectedId) {
  const panel = document.getElementById('epicDiagramInspector');
  if (!panel || !hierarchy) return;

  const child = hierarchy.children.find((c) => c.ticketId === selectedId);
  if (!child) {
    panel.innerHTML = `
      <h3>${escapeHtml(hierarchy.epicId)}</h3>
      <p>${escapeHtml(hierarchy.title)}</p>
      <p class="text-muted">${hierarchy.progress.total} stories · ${hierarchy.progress.scaffolded} scaffolded · ${
        hierarchy.progress.green
      } ready · ${hierarchy.progress.red} blocked</p>
      <p class="text-muted" style="margin-top:12px;">Click a story node to inspect prerequisites, dependents, and feasibility notes.</p>
    `;
    return;
  }

  const dependents = hierarchy.children.filter((c) => (c.dependsOn || []).includes(child.ticketId));
  panel.innerHTML = `
    <div class="inspector-header">
      <span class="step-pill">Step ${escapeHtml(String(child.implementationOrder))}</span>
      <span class="badge ${child.statusColor === 'RED' ? 'badge-red' : child.statusColor === 'GREEN' ? 'badge-green' : 'badge-neutral'}">${escapeHtml(
        child.statusColor
      )}</span>
      ${child.scaffolded ? '<span class="badge badge-blue">Scaffolded</span>' : '<span class="badge badge-neutral">Unscaffolded</span>'}
    </div>
    <h3>${escapeHtml(child.ticketId)}</h3>
    <p>${escapeHtml(child.title)}</p>
    <p class="text-muted">${escapeHtml(child.implementationPhase || '')}</p>
    <p class="text-muted">UML: ${escapeHtml(child.umlLayerLabel || '')}</p>

    <h4>Depends On</h4>
    <p>${
      (child.dependsOn || []).length
        ? child.dependsOn
            .map(
              (d) =>
                `<button type="button" class="btn btn-secondary btn-xs inspector-dep-btn" data-select-node="${escapeHtml(
                  d
                )}">${escapeHtml(d)}</button>`
            )
            .join(' ')
        : '<span class="text-muted">None</span>'
    }</p>

    <h4>Dependents</h4>
    <p>${
      dependents.length
        ? dependents
            .map(
              (d) =>
                `<button type="button" class="btn btn-secondary btn-xs inspector-dep-btn" data-select-node="${escapeHtml(
                  d.ticketId
                )}">${escapeHtml(d.ticketId)}</button>`
            )
            .join(' ')
        : '<span class="text-muted">None</span>'
    }</p>

    <h4>Requested Behavior</h4>
    <p>${escapeHtml(child.requestedBehavior || 'See Epic brief matrix when scaffolded.')}</p>

    <h4>Working Fallback</h4>
    <p>${escapeHtml(child.workingFallback || '—')}</p>

    <div class="inspector-actions">
      ${
        child.scaffolded
          ? `<button type="button" class="btn btn-primary btn-sm" id="inspectorOpenTicketBtn">Open Ticket</button>`
          : `<button type="button" class="btn btn-primary btn-sm" id="inspectorScaffoldBtn">Scaffold Workspace</button>`
      }
    </div>
  `;

  panel.querySelectorAll('.inspector-dep-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.epicDiagramSelectedId = btn.getAttribute('data-select-node');
      renderEpicDiagramModal();
    });
  });
  document.getElementById('inspectorOpenTicketBtn')?.addEventListener('click', () => {
    if (!confirmDiscardEdits()) return;
    state.activeTicketId = child.ticketId;
    state.previewRoadmapChild = null;
    closeEpicDiagramModal();
    renderTicketSidebar();
    renderTicketDetail();
  });
  document.getElementById('inspectorScaffoldBtn')?.addEventListener('click', () => {
    closeEpicDiagramModal();
    openScaffoldModalForRoadmapChild(child);
  });
}

function renderFlowDiagramSvg(hierarchy, selectedId) {
  const phases = hierarchy.phases || [];
  const children = hierarchy.children || [];
  const colW = 200;
  const rowH = 72;
  const padX = 24;
  const padY = 48;
  const maxRows = Math.max(1, ...phases.map((p) => p.stories.length));
  const width = Math.max(640, phases.length * colW + padX * 2);
  const height = Math.max(280, maxRows * rowH + padY * 2 + 40);

  const positions = {};
  phases.forEach((phase, col) => {
    phase.stories.forEach((sid, row) => {
      positions[sid] = {
        x: padX + col * colW + 16,
        y: padY + row * rowH,
        w: colW - 40,
        h: 56,
      };
    });
  });

  const selected = children.find((c) => c.ticketId === selectedId);
  const highlightUp = new Set(selected?.dependsOn || []);
  const highlightDown = new Set(
    children.filter((c) => (c.dependsOn || []).includes(selectedId)).map((c) => c.ticketId)
  );

  const edges = [];
  for (const child of children) {
    for (const dep of child.dependsOn || []) {
      const from = positions[dep];
      const to = positions[child.ticketId];
      if (!from || !to) continue;
      const x1 = from.x + from.w;
      const y1 = from.y + from.h / 2;
      const x2 = to.x;
      const y2 = to.y + to.h / 2;
      const mid = (x1 + x2) / 2;
      const active =
        selectedId &&
        (child.ticketId === selectedId ||
          dep === selectedId ||
          highlightUp.has(dep) ||
          highlightDown.has(child.ticketId));
      edges.push(
        `<path d="M ${x1} ${y1} C ${mid} ${y1}, ${mid} ${y2}, ${x2} ${y2}" class="diagram-edge ${
          active ? 'diagram-edge-active' : ''
        }" fill="none" />`
      );
    }
  }

  const phaseHeaders = phases
    .map((phase, col) => {
      const short = phase.name.replace(/^Wave\s*\d+:\s*/i, '');
      return `<text x="${padX + col * colW + (colW - 40) / 2}" y="28" text-anchor="middle" class="diagram-phase-label">${escapeHtml(
        short.length > 28 ? short.slice(0, 26) + '…' : short
      )}</text>`;
    })
    .join('');

  const nodes = children
    .map((child) => {
      const pos = positions[child.ticketId];
      if (!pos) return '';
      const isSelected = child.ticketId === selectedId;
      const isRelated = highlightUp.has(child.ticketId) || highlightDown.has(child.ticketId);
      const statusClass =
        child.statusColor === 'RED' ? 'node-red' : child.statusColor === 'GREEN' ? 'node-green' : 'node-amber';
      return `
        <g class="diagram-node ${statusClass} ${isSelected ? 'node-selected' : ''} ${
          isRelated ? 'node-related' : ''
        }" data-node-id="${escapeHtml(child.ticketId)}" style="cursor:pointer">
          <rect x="${pos.x}" y="${pos.y}" width="${pos.w}" height="${pos.h}" rx="8" />
          <text x="${pos.x + 10}" y="${pos.y + 20}" class="diagram-node-id">Step ${escapeHtml(
            String(child.implementationOrder)
          )} · ${escapeHtml(child.ticketId)}</text>
          <text x="${pos.x + 10}" y="${pos.y + 40}" class="diagram-node-title">${escapeHtml(
            (child.title || '').slice(0, 28)
          )}${(child.title || '').length > 28 ? '…' : ''}</text>
        </g>`;
    })
    .join('');

  return `<svg viewBox="0 0 ${width} ${height}" width="100%" height="${height}" class="epic-flow-svg" role="img">${phaseHeaders}${edges.join(
    ''
  )}${nodes}</svg>`;
}

function renderUmlDiagramSvg(hierarchy, selectedId) {
  const packages = (hierarchy.umlPackages || []).filter((p) => p.stories.length > 0);
  const children = hierarchy.children || [];
  const colW = 220;
  const rowH = 52;
  const padX = 20;
  const padY = 56;
  const maxRows = Math.max(1, ...packages.map((p) => p.stories.length));
  const width = Math.max(640, packages.length * colW + padX * 2);
  const height = Math.max(300, maxRows * rowH + padY * 2 + 50);

  const positions = {};
  packages.forEach((pkg, col) => {
    pkg.stories.forEach((sid, row) => {
      positions[sid] = {
        x: padX + col * colW + 12,
        y: padY + row * rowH,
        w: colW - 28,
        h: 44,
      };
    });
  });

  const selected = children.find((c) => c.ticketId === selectedId);
  const highlightUp = new Set(selected?.dependsOn || []);
  const highlightDown = new Set(
    children.filter((c) => (c.dependsOn || []).includes(selectedId)).map((c) => c.ticketId)
  );

  const packageBoxes = packages
    .map((pkg, col) => {
      const x = padX + col * colW;
      const h = pkg.stories.length * rowH + 36;
      return `
        <rect x="${x}" y="36" width="${colW - 8}" height="${h}" rx="10" class="uml-package-box" />
        <text x="${x + 10}" y="54" class="uml-stereotype">«${escapeHtml(pkg.stereotype)}»</text>
        <text x="${x + 10}" y="70" class="diagram-phase-label">${escapeHtml(
          pkg.label.length > 26 ? pkg.label.slice(0, 24) + '…' : pkg.label
        )}</text>`;
    })
    .join('');

  const edges = [];
  for (const child of children) {
    for (const dep of child.dependsOn || []) {
      const from = positions[dep];
      const to = positions[child.ticketId];
      if (!from || !to) continue;
      const x1 = from.x + from.w / 2;
      const y1 = from.y + from.h;
      const x2 = to.x + to.w / 2;
      const y2 = to.y;
      const active = selectedId && (child.ticketId === selectedId || dep === selectedId);
      edges.push(
        `<path d="M ${x1} ${y1} C ${x1} ${y1 + 20}, ${x2} ${y2 - 20}, ${x2} ${y2}" class="diagram-edge ${
          active ? 'diagram-edge-active' : ''
        }" fill="none" marker-end="url(#arrowhead)" />`
      );
    }
  }

  const nodes = children
    .map((child) => {
      const pos = positions[child.ticketId];
      if (!pos) return '';
      const isSelected = child.ticketId === selectedId;
      const isRelated = highlightUp.has(child.ticketId) || highlightDown.has(child.ticketId);
      const statusClass =
        child.statusColor === 'RED' ? 'node-red' : child.statusColor === 'GREEN' ? 'node-green' : 'node-amber';
      return `
        <g class="diagram-node uml-node ${statusClass} ${isSelected ? 'node-selected' : ''} ${
          isRelated ? 'node-related' : ''
        }" data-node-id="${escapeHtml(child.ticketId)}" style="cursor:pointer">
          <rect x="${pos.x}" y="${pos.y}" width="${pos.w}" height="${pos.h}" rx="6" />
          <text x="${pos.x + 8}" y="${pos.y + 18}" class="diagram-node-id">${escapeHtml(child.ticketId)}</text>
          <text x="${pos.x + 8}" y="${pos.y + 34}" class="diagram-node-title">${escapeHtml(
            (child.title || '').slice(0, 24)
          )}${(child.title || '').length > 24 ? '…' : ''}</text>
        </g>`;
    })
    .join('');

  return `
    <svg viewBox="0 0 ${width} ${height}" width="100%" height="${height}" class="epic-uml-svg" role="img">
      <defs>
        <marker id="arrowhead" markerWidth="8" markerHeight="6" refX="8" refY="3" orient="auto">
          <polygon points="0 0, 8 3, 0 6" class="diagram-arrowhead" />
        </marker>
      </defs>
      ${packageBoxes}${edges.join('')}${nodes}
    </svg>`;
}

function renderEpicDiagramModal() {
  const hierarchy = getEpicHierarchy(state.epicDiagramEpicId);
  if (!hierarchy) return;

  const titleEl = document.getElementById('epicDiagramModalTitle');
  const subtitleEl = document.getElementById('epicDiagramModalSubtitle');
  const canvas = document.getElementById('epicDiagramCanvas');
  if (titleEl) titleEl.textContent = `${hierarchy.epicId} — Epic Map & UML`;
  if (subtitleEl) {
    subtitleEl.textContent = `${hierarchy.title} · ${hierarchy.progress.total} stories in chronological build order`;
  }

  document.getElementById('epicDiagramViewFlowBtn')?.classList.toggle('active', state.epicDiagramView === 'flow');
  document.getElementById('epicDiagramViewUmlBtn')?.classList.toggle('active', state.epicDiagramView === 'uml');

  if (canvas) {
    canvas.innerHTML =
      state.epicDiagramView === 'uml'
        ? renderUmlDiagramSvg(hierarchy, state.epicDiagramSelectedId)
        : renderFlowDiagramSvg(hierarchy, state.epicDiagramSelectedId);

    canvas.querySelectorAll('[data-node-id]').forEach((node) => {
      node.addEventListener('click', () => {
        state.epicDiagramSelectedId = node.getAttribute('data-node-id');
        renderEpicDiagramModal();
      });
    });
  }

  renderEpicDiagramInspector(hierarchy, state.epicDiagramSelectedId);
}

// ---------------------------------------------------------------------------
// VIEW 2: Knowledge Base (.wiki/)
// ---------------------------------------------------------------------------

function wikiBreadcrumbHtml(relPath, file) {
  const section = file ? WIKI_CATEGORY_LABELS[file.category] || file.category : '';
  const name = String(relPath || '').split('/').pop();
  return `
    <nav class="ticket-breadcrumb" aria-label="Document location">
      <span>Knowledge base</span>
      ${section ? `<span class="crumb-sep" aria-hidden="true">/</span><span>${escapeHtml(section)}</span>` : ''}
      <span class="crumb-sep" aria-hidden="true">/</span>
      <span class="crumb-current">${escapeHtml(name)}</span>
    </nav>`;
}

// Wiki pages open with YAML properties (scripts/check-wiki-frontmatter.mjs). The reader shows the
// body and puts the properties in the rail, so the block never renders as text. Link properties hold
// Obsidian wikilinks ("[[BS-3800]]"), which the rail shows as plain names (BS-3800).
const WIKILINK_RE = /\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]+))?\]\]/g;
function wikiPropValue(v) {
  const t = String(v).trim().replace(/^(["'])(.*)\1$/, '$2');
  return t.replace(WIKILINK_RE, (_m, target, label) => (label || target).trim());
}
function splitWikiFrontmatter(md = '') {
  const m = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(md);
  if (!m) return { props: null, body: md };
  const props = {};
  let listKey = null;
  for (const line of m[1].split(/\r?\n/)) {
    const item = /^\s+-\s*(.*)$/.exec(line);
    if (item && listKey) { props[listKey].push(wikiPropValue(item[1])); continue; }
    const kv = /^([A-Za-z][\w-]*):\s*(.*)$/.exec(line);
    if (!kv) continue;
    listKey = kv[2] ? null : kv[1];
    const flow = /^\[(?!\[)(.*)\]$/.exec(kv[2].trim());
    if (!kv[2]) props[kv[1]] = [];
    else if (flow) props[kv[1]] = flow[1].split(',').map(wikiPropValue).filter(Boolean);
    else props[kv[1]] = wikiPropValue(kv[2]);
  }
  return { props, body: md.slice(m[0].length) };
}

// Generated concept notes (scripts/wiki-concepts.mjs) wrap their block in Obsidian %% comment lines
// and link with [[wikilinks]]; the reader hides the comments and shows each link as its name.
function wikiBodyForReader(body = '') {
  return body
    .split(/\r?\n/)
    .filter((l) => !/^%%.*%%\s*$/.test(l))
    .join('\n')
    .replace(WIKILINK_RE, (_m, target, label) => (label || target).trim());
}

function wikiPropRows(props) {
  if (!props) return '';
  const text = (v) => escapeHtml(Array.isArray(v) ? v.join(', ') : String(v ?? ''));
  return [
    ['Status', props.status],
    ['Stage', props.stage],
    ['Verified on', props.verifiedOn],
    ['Verified commit', props.verifiedCommit],
    ['Tickets', props.tickets],
    ['Systems', props.systems],
    ['Decisions', props.decisions],
    ['Uses contracts from', props.providers],
    ['Contracts used by', props.consumers],
  ]
    .filter(([, v]) => v && (!Array.isArray(v) || v.length))
    .map(([label, v]) => railRow(label, text(v)))
    .join('');
}

function renderWikiRail(file, relPath) {
  const rail = document.getElementById('wikiRailPane');
  if (!rail) return;
  if (!relPath) {
    rail.innerHTML = '';
    return;
  }
  const headings = [...document.querySelectorAll('#wikiDetailPane .doc-reader-content :is(h1, h2, h3)')];
  const outline = headings
    .map((h, i) => ({ i, level: Number(h.tagName.slice(1)), text: h.textContent.trim() }))
    .filter((h) => h.text && h.level > 1)
    .slice(0, 40);
  rail.innerHTML = `
    <section class="rail-section">
      <header class="rail-head"><h3>Document</h3></header>
      <dl class="rail-dl">
        ${railRow('Section', escapeHtml(file ? WIKI_CATEGORY_LABELS[file.category] || file.category : '—'))}
        ${railRow('Path', `<code class="rail-code">${escapeHtml(relPath)}</code>`)}
        ${file?.lineCount ? railRow('Lines', escapeHtml(String(file.lineCount))) : ''}
        ${file?.lastModified ? railRow('Modified', escapeHtml(formatDateTime(file.lastModified))) : ''}
        ${railRow('Access', state.activeWikiImmutable ? 'Read-only reference' : 'Editable')}
        ${wikiPropRows(splitWikiFrontmatter(state.activeWikiContent).props)}
      </dl>
    </section>
    ${
      outline.length
        ? `<section class="rail-section">
            <header class="rail-head"><h3>On this page</h3><span class="rail-head-meta">${outline.length}</span></header>
            <ol class="rail-outline">${outline
              .map(
                (h) =>
                  `<li class="outline-l${h.level}"><button type="button" data-outline-index="${h.i}">${escapeHtml(h.text)}</button></li>`
              )
              .join('')}</ol>
          </section>`
        : ''
    }`;
  rail.querySelectorAll('[data-outline-index]').forEach((btn) => {
    btn.addEventListener('click', () => {
      headings[Number(btn.getAttribute('data-outline-index'))]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });
}

function renderWikiView() {
  const listEl = document.getElementById('wikiFileListContainer');
  const detailEl = document.getElementById('wikiDetailPane');
  if (!listEl || !detailEl || !state.overview) return;
  const key = `${state.activeWikiRelPath}|${state.isEditingWiki}`;
  const keepDetailScroll = key === lastWikiKey ? detailEl.scrollTop : 0;
  const keepListScroll = listEl.scrollTop;
  renderWikiViewInner();
  applyPersistedDetails(detailEl);
  detailEl.scrollTop = keepDetailScroll;
  listEl.scrollTop = keepListScroll;
  lastWikiKey = key;
}

function renderWikiViewInner() {
  const listEl = document.getElementById('wikiFileListContainer');
  const detailEl = document.getElementById('wikiDetailPane');
  if (!listEl || !detailEl || !state.overview) return;

  const files = state.overview.wiki?.files || [];
  const filtered = files.filter((f) => {
    if (state.wikiCategoryFilter !== 'ALL') {
      if (state.wikiCategoryFilter === 'index' && f.category !== 'index' && f.category !== 'log') {
        return false;
      }
      if (state.wikiCategoryFilter !== 'index' && f.category !== state.wikiCategoryFilter) {
        return false;
      }
    }
    if (state.wikiSearchQuery) {
      const q = state.wikiSearchQuery.toLowerCase();
      return (
        f.title.toLowerCase().includes(q) ||
        f.relPath.toLowerCase().includes(q) ||
        f.preview.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const countPill = document.getElementById('wikiCountPill');
  if (countPill) countPill.textContent = String(filtered.length);

  listEl.innerHTML = filtered.length
    ? filtered
        .map((f) => {
          const active = f.relPath === state.activeWikiRelPath;
          const categoryLabel = WIKI_CATEGORY_LABELS[f.category] || f.category;
          return `
        <div class="ticket-card ${active ? 'active' : ''}" data-wiki-path="${escapeHtml(f.relPath)}" role="button" tabindex="0">
          <div class="ticket-card-title">${escapeHtml(f.title)}</div>
          <div class="ticket-card-top">
            <span class="ticket-id-badge">${escapeHtml(f.wikiRelPath)}</span>
            <span class="wiki-category ${f.immutable ? 'is-reference' : ''}">${escapeHtml(categoryLabel)}</span>
          </div>
        </div>
      `;
        })
        .join('')
    : '<div class="empty-sidebar-note"><p>No documents match this filter.</p></div>';

  listEl.querySelectorAll('.ticket-card').forEach((card) => {
    card.addEventListener('click', () => {
      loadWikiFile(card.getAttribute('data-wiki-path'));
    });
    card.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      loadWikiFile(card.getAttribute('data-wiki-path'));
    });
  });

  const activeFile = files.find((f) => f.relPath === state.activeWikiRelPath) || null;
  const crumbs = wikiBreadcrumbHtml(state.activeWikiRelPath, activeFile);

  if (state.isEditingWiki && !state.activeWikiImmutable) {
    renderWikiRail(null, '');
    detailEl.innerHTML = `
      ${crumbs}
      <div class="doc-surface">
        <div class="doc-action-bar">
          <div>
            <h3 class="doc-section-title">Editing <code>${escapeHtml(state.activeWikiRelPath)}</code></h3>
          </div>
          <div class="doc-action-buttons">
            <button class="btn btn-secondary" id="cancelWikiEditBtn">Cancel</button>
            <button class="btn btn-primary" id="saveWikiEditBtn">Save Document</button>
          </div>
        </div>
        <textarea id="wikiEditorTextarea" class="artifact-editor-textarea">${escapeHtml(
          state.activeWikiContent
        )}</textarea>
      </div>
    `;
    document.getElementById('cancelWikiEditBtn')?.addEventListener('click', () => {
      if (!confirmDiscardEdits()) return;
      state.isEditingWiki = false;
      renderWikiView();
    });
    document.getElementById('saveWikiEditBtn')?.addEventListener('click', async () => {
      const newContent = document.getElementById('wikiEditorTextarea')?.value || '';
      const res = await fetch('/api/file', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ relPath: state.activeWikiRelPath, content: newContent }),
      });
      if (res.ok) {
        state.activeWikiContent = newContent;
        state.isEditingWiki = false;
        state.editorDirty = false;
        showToast(`Saved ${state.activeWikiRelPath}`);
        await fetchOverview();
      } else {
        showToast('Could not save document');
      }
    });
    return;
  }

  detailEl.innerHTML = `
    ${crumbs}
    <div class="wiki-title-row">
      <h2 class="ticket-main-title">${escapeHtml(activeFile?.title || state.activeWikiRelPath.split('/').pop())}</h2>
      <div class="ticket-header-right">
        <button class="btn btn-secondary btn-sm" id="copyWikiLintBtn">Copy <code>/wiki-lint</code></button>
        ${
          state.activeWikiImmutable
            ? `<span class="chip">Reference doc, read-only</span>`
            : `<button class="btn btn-primary btn-sm" id="editWikiFileBtn">Edit document</button>`
        }
      </div>
    </div>
    <div class="doc-surface">
      <div class="doc-reader-content">
        ${renderMarkdown(wikiBodyForReader(splitWikiFrontmatter(state.activeWikiContent).body))}
      </div>
    </div>
  `;
  renderWikiRail(activeFile, state.activeWikiRelPath);

  document.getElementById('copyWikiLintBtn')?.addEventListener('click', () => {
    copyToClipboard('/wiki-lint', 'Copied /wiki-lint for Agent Chat');
  });
  document.getElementById('editWikiFileBtn')?.addEventListener('click', () => {
    state.isEditingWiki = true;
    state.editorDirty = false;
    renderWikiView();
    document.getElementById('wikiEditorTextarea')?.focus();
  });

  wireInlineMarkdownButtons(detailEl);
}

// ---------------------------------------------------------------------------
// Slide-Over Drawer: Commands & Workspace Status
// ---------------------------------------------------------------------------

function renderDrawer() {
  const container = document.getElementById('drawerBodyContainer');
  if (!container || !state.overview) return;

  const { rules = [], skills = [], hooks = {}, repos = [] } = state.overview.layer3 || {};
  const activeId = state.activeTicketId || 'BS-XXXX';

  const skillsHtml = skills
    .map((s) => {
      const resolvedCmd = (s.promptTemplate || s.slash).replace(/\{\{TICKET_ID\}\}/g, activeId);
      return `
        <div class="drawer-command-row" data-cmd="${escapeHtml(resolvedCmd)}">
          <div class="drawer-command-main">
            <div class="drawer-command-top">
              <code>${escapeHtml(resolvedCmd)}</code>
              <span class="badge badge-neutral">${escapeHtml(s.label)}</span>
            </div>
            <p>${escapeHtml(s.description)}</p>
          </div>
          <button class="btn btn-secondary btn-xs">Copy</button>
        </div>
      `;
    })
    .join('');

  const reposHtml = repos
    .map(
      (r) => `
      <div class="drawer-status-row">
        <code>${escapeHtml(r.name)}</code>
        <span class="badge ${r.present ? 'badge-green' : 'badge-neutral'}">${escapeHtml(r.location)}</span>
      </div>`
    )
    .join('');

  const rulesHtml = rules
    .map((r) => {
      const badgeClass =
        r.status === 'RED' ? 'badge-red' : r.status === 'WARN' ? 'badge-amber' : 'badge-green';
      return `
        <div class="drawer-status-row">
          <span><code>${escapeHtml(r.name)}</code></span>
          <span class="badge ${badgeClass}">${r.lineCount} / ${r.maxLines} lines</span>
        </div>
      `;
    })
    .join('');

  container.innerHTML = `
    <div class="drawer-section">
      <h3>Workflow Commands (Active Ticket: ${escapeHtml(activeId)})</h3>
      <div class="drawer-command-list">
        ${skillsHtml}
      </div>
    </div>

    <div class="drawer-section">
      <h3>Keyboard Shortcuts</h3>
      <div class="drawer-status-list">
        ${SHORTCUTS.map(
          ([keys, desc]) => `
          <div class="drawer-status-row">
            <span>${escapeHtml(desc)}</span>
            <kbd>${escapeHtml(keys)}</kbd>
          </div>`
        ).join('')}
      </div>
    </div>

    <div class="drawer-section">
      <h3>Repository Checkouts</h3>
      <div class="drawer-status-list">
        ${reposHtml}
      </div>
    </div>

    <div class="drawer-section">
      <h3>Workspace Guardrails &amp; Rule Limits</h3>
      <div class="drawer-status-list">
        <div class="drawer-status-row">
          <span>Git &amp; Jira Read-Only Safety Hook</span>
          <span class="badge ${hooks.installed ? 'badge-green' : 'badge-amber'}">
            ${hooks.installed ? 'Active' : 'Not installed: run scripts/setup-workspace.ps1'}
          </span>
        </div>
        ${rulesHtml}
      </div>
    </div>
  `;

  container.querySelectorAll('.drawer-command-row').forEach((row) => {
    row.addEventListener('click', () => {
      const cmd = row.getAttribute('data-cmd') || '';
      copyToClipboard(cmd, `Copied "${cmd}" for Agent Chat`);
    });
  });
}

// ---------------------------------------------------------------------------
// Shared Inline Markdown Button Wiring (Copy Code & Internal Wiki Links)
// ---------------------------------------------------------------------------

function wireInlineMarkdownButtons(rootEl) {
  rootEl.querySelectorAll('.btn-copy-inline').forEach((btn) => {
    btn.addEventListener('click', () => {
      const raw = decodeURIComponent(btn.getAttribute('data-copy') || '');
      copyToClipboard(raw, 'Copied to clipboard');
    });
  });

  rootEl.querySelectorAll('.internal-wiki-link').forEach((link) => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const href = link.getAttribute('data-href') || '';
      const cleaned = href.replace(/^(\.\.\/)+/, '');
      const targetPath = cleaned.startsWith('.wiki/') ? cleaned : `.wiki/${cleaned}`;
      switchView('wiki');
      loadWikiFile(targetPath);
    });
  });
}

// ---------------------------------------------------------------------------
// View Switcher, Search, Drawer, Modal & SSE Live Sync
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// User control: unsaved-edit guard, persisted disclosure state, shortcuts
// ---------------------------------------------------------------------------

let lastDetailKey = '';
let lastWikiKey = '';
let syncBadgeTimer = null;

const SUBTAB_ORDER = ['overview', 'po', 'techspec', 'prqa', 'review'];

const SHORTCUTS = [
  ['1 - 5', 'Switch ticket tab (Overview, PO Questions, Tech Spec, PR & QA, Review Findings)'],
  ['[ and ]', 'Previous or next ticket in the sidebar (Alt+Up / Alt+Down also work)'],
  ['Ctrl+K', 'Search tickets and docs'],
  ['Ctrl+S', 'Save while editing a document'],
  ['Esc', 'Close a dialog, or leave the editor'],
  ['?', 'Show this shortcut list'],
];

function isEditingAnything() {
  return state.isEditingTicketArtifact || state.isEditingWiki;
}

/** Opens one ticket in the Tickets view (robot pod links and PR card ticket chips). */
function openTicketView(ticketId) {
  if (!confirmDiscardEdits()) return;
  state.previewRoadmapChild = null;
  state.activeTicketId = ticketId;
  switchView('tickets');
  renderTicketSidebar();
  renderTicketDetail();
}

/** Returns true when it is safe to continue. Asks first if there are unsaved edits. */
function confirmDiscardEdits() {
  if (!state.editorDirty || !isEditingAnything()) return true;
  const ok = window.confirm('You have unsaved changes. Discard them?');
  if (ok) {
    state.editorDirty = false;
    state.isEditingTicketArtifact = false;
    state.isEditingWiki = false;
  }
  return ok;
}

function goToSubTab(tab) {
  if (!SUBTAB_ORDER.includes(tab) || !confirmDiscardEdits()) return;
  state.activeTicketSubTab = tab;
  state.isEditingTicketArtifact = false;
  renderTicketDetail();
}

// Disclosure state is remembered per ticket (or per wiki page), so one ticket's choices never leak into another.
function persistKey(el) {
  const scope = el.closest('#wikiDetailPane') ? state.activeWikiRelPath : state.activeTicketId;
  return `${scope}:${el.getAttribute('data-persist')}`;
}

function applyPersistedDetails(root) {
  root.querySelectorAll('details[data-persist]').forEach((el) => {
    const id = persistKey(el);
    if (Object.prototype.hasOwnProperty.call(state.detailsOpen, id)) {
      el.open = state.detailsOpen[id];
    }
  });
}

function showSyncNotice(changedPath) {
  const badgeText = document.getElementById('sseStatusText');
  if (!badgeText) return;
  const name = String(changedPath || '').split(/[\\/]/).filter(Boolean).slice(-2).join('/');
  badgeText.textContent = name ? `Synced ${name}` : 'Synced';
  clearTimeout(syncBadgeTimer);
  syncBadgeTimer = setTimeout(() => {
    badgeText.textContent = 'Live';
  }, 2500);
}

function stepTicket(delta) {
  const cards = [...document.querySelectorAll('#ticketListContainer .ticket-card[data-ticket-id]')].filter(
    (c) => c.offsetParent !== null
  );
  if (!cards.length) return;
  let idx = cards.findIndex((c) => c.classList.contains('active'));
  idx = idx < 0 ? 0 : Math.min(cards.length - 1, Math.max(0, idx + delta));
  cards[idx].click();
  cards[idx].scrollIntoView({ block: 'nearest' });
}

function anyModalOpen() {
  return Boolean(document.querySelector('.modal-backdrop:not(.hidden), .drawer-backdrop:not(.hidden)'));
}

function handleGlobalShortcuts(e) {
  const tag = (e.target?.tagName || '').toLowerCase();
  const typing = tag === 'input' || tag === 'textarea' || tag === 'select' || e.target?.isContentEditable;

  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' && isEditingAnything()) {
    e.preventDefault();
    (document.getElementById('saveArtifactEditorBtn') || document.getElementById('saveWikiEditBtn'))?.click();
    return;
  }

  if (e.key === 'Escape' && isEditingAnything() && !anyModalOpen()) {
    (document.getElementById('cancelArtifactEditBtn') || document.getElementById('cancelWikiEditBtn'))?.click();
    return;
  }

  if (typing || e.ctrlKey || e.metaKey) return;

  if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
    e.preventDefault();
    if (state.activeView === 'tickets') stepTicket(e.key === 'ArrowDown' ? 1 : -1);
    return;
  }
  if (e.altKey || anyModalOpen()) return;

  if (e.key === '?' && state.activeView !== 'office') { // the Office view opens its own shortcut sheet
    toggleDrawer(true);
    return;
  }
  if (state.activeView !== 'tickets') return;

  if (e.key === '[') stepTicket(-1);
  else if (e.key === ']') stepTicket(1);
  else if (/^[1-5]$/.test(e.key) && getActiveTicket() && !state.previewRoadmapChild) {
    goToSubTab(SUBTAB_ORDER[Number(e.key) - 1]);
  }
}

document.addEventListener('input', (e) => {
  if (e.target?.id === 'artifactEditorTextarea' || e.target?.id === 'wikiEditorTextarea') {
    state.editorDirty = true;
  }
});

document.addEventListener(
  'toggle',
  (e) => {
    const el = e.target;
    if (el?.matches?.('details[data-persist]')) {
      state.detailsOpen[persistKey(el)] = el.open;
      // The raw brief repeats the sections above, so it is only built when the reader asks for it.
      if (el.getAttribute('data-persist') === 'ov-raw' && el.open) {
        const body = el.querySelector('.raw-brief-body');
        if (body && !body.hasChildNodes()) {
          body.innerHTML = renderMarkdown(getActiveTicket()?.rawArtifacts?.brief || '');
          wireInlineMarkdownButtons(body);
        }
      }
    }
  },
  true
);

window.addEventListener('beforeunload', (e) => {
  if (state.editorDirty && isEditingAnything()) {
    e.preventDefault();
    e.returnValue = '';
  }
});

function switchView(viewName) {
  state.activeView = viewName;
  document.querySelectorAll('.nav-tab').forEach((tab) => {
    const on = tab.getAttribute('data-view') === viewName;
    tab.classList.toggle('active', on);
    tab.setAttribute('aria-checked', String(on));
  });
  syncViewSwitcher();
  document.querySelectorAll('.view-panel').forEach((panel) => {
    panel.classList.toggle('active', panel.id === `view-${viewName}`);
  });
  window.dispatchEvent(new CustomEvent('workspace-view', { detail: { view: viewName } }));
}

// The closed view switcher names the open view and copies that view's count pill. A red dot
// appears beside it when the PRs pill is flagged (reviews waiting, fresh updates, or a load
// error) and you are on another view, so moving PRs into the menu does not hide them.
function syncViewSwitcher() {
  const active = document.querySelector(`.nav-tab[data-view="${state.activeView}"]`);
  const label = document.getElementById('viewSwitcherLabel');
  const count = document.getElementById('viewSwitcherCount');
  const alertDot = document.getElementById('viewSwitcherAlert');
  if (!active || !label || !count || !alertDot) return;
  label.textContent = active.querySelector('.nav-tab-label')?.textContent || '';
  const pill = active.querySelector('.tab-pill');
  if (pill) {
    count.textContent = pill.textContent;
    count.className = pill.className;
    count.title = pill.title || '';
  } else {
    count.classList.add('hidden');
  }
  const prPill = document.getElementById('navPrCount');
  const prFlagged =
    !!prPill && (prPill.classList.contains('tab-pill-amber') || prPill.classList.contains('pr-badge-dot'));
  const secPill = document.getElementById('navSecurityCount');
  const secFlagged = !!secPill && secPill.classList.contains('tab-pill-amber');
  const prAlert = prFlagged && state.activeView !== 'prs';
  const secAlert = secFlagged && state.activeView !== 'security';
  const showAlert = prAlert || secAlert;
  alertDot.classList.toggle('hidden', !showAlert);
  document.getElementById('viewSwitcherBtn').title = showAlert
    ? `Switch view.${prAlert ? ` PRs: ${prPill.title}.` : ''}${secAlert ? ` Security: ${secPill.title}.` : ''}`
    : 'Switch view';
}

function setViewMenuOpen(open, { focus = null } = {}) {
  const btn = document.getElementById('viewSwitcherBtn');
  const menu = document.getElementById('viewSwitcherMenu');
  if (!btn || !menu) return;
  menu.classList.toggle('hidden', !open);
  btn.setAttribute('aria-expanded', String(open));
  const items = [...menu.querySelectorAll('.nav-tab')];
  if (open) {
    const start = focus === 'last' ? items.length - 1 : Math.max(0, items.findIndex((i) => i.classList.contains('active')));
    items[start]?.focus();
  } else if (focus === 'button') {
    btn.focus();
  }
}

function setupViewSwitcher() {
  const wrap = document.getElementById('viewSwitcher');
  const btn = document.getElementById('viewSwitcherBtn');
  const menu = document.getElementById('viewSwitcherMenu');
  if (!wrap || !btn || !menu) return;
  const isOpen = () => btn.getAttribute('aria-expanded') === 'true';

  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    setViewMenuOpen(!isOpen());
  });
  btn.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setViewMenuOpen(true, { focus: e.key === 'ArrowUp' ? 'last' : null });
    }
  });
  menu.addEventListener('keydown', (e) => {
    const items = [...menu.querySelectorAll('.nav-tab')];
    const i = items.indexOf(document.activeElement);
    let next = null;
    if (e.key === 'ArrowDown') next = (i + 1) % items.length;
    else if (e.key === 'ArrowUp') next = (i - 1 + items.length) % items.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = items.length - 1;
    else if (e.key === 'Escape' || e.key === 'Tab') {
      if (e.key === 'Escape') e.preventDefault();
      setViewMenuOpen(false, { focus: e.key === 'Escape' ? 'button' : null });
      return;
    }
    if (next === null) return;
    e.preventDefault();
    e.stopPropagation();
    items[next].focus();
  });
  document.addEventListener('click', (e) => {
    if (isOpen() && !e.target.closest('#viewSwitcher')) setViewMenuOpen(false);
  });

  // Other modules (todos.js, prs-view.js, renderTopCounts) write straight into the menu's
  // pills, so watch them and mirror any change onto the closed button.
  const observer = new MutationObserver(() => syncViewSwitcher());
  menu.querySelectorAll('.tab-pill').forEach((pill) => {
    observer.observe(pill, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['class', 'title'] });
  });
  syncViewSwitcher();
}

function toggleDrawer(open) {
  state.drawerOpen = open;
  const drawer = document.getElementById('statusDrawer');
  if (drawer) {
    drawer.classList.toggle('hidden', !open);
  }
  if (open) renderDrawer();
}

// ---------------------------------------------------------------------------
// Notification bell: Jira story updates found by the startup and Sync now runs
// ---------------------------------------------------------------------------

// security: { version, newP0 } from security-view.js (`security-status` event).
const notifState = { open: false, status: null, starting: false, autoSync: null, security: { version: null, newP0: [] } };

// Security rows in the bell: sec-baseline is not the latest release, or a repo has a P0
// finding that no SEC ticket tracks yet. Both send you to the Security view.
function securityNotificationCards() {
  const sec = notifState.security || {};
  const cards = [];
  if (sec.version) {
    const v = sec.version;
    const what =
      v.verdict === 'unknown'
        ? 'Could not check sec-baseline against GitHub.'
        : v.verdict === 'missing'
          ? 'sec-baseline is not installed.'
          : `sec-baseline is not release ${escapeHtml(v.latestTag || '')}.`;
    cards.push(`
      <div class="notif-card notif-card-failed">
        <div class="notif-card-head">
          <span class="ticket-id-badge">Security</span>
          <span class="notif-card-title">sec-baseline ${escapeHtml(v.verdict)}</span>
        </div>
        <ul class="notif-changes"><li>${what} <code>/security-scan</code> will not scan until it is current. Run the update in your own terminal.</li></ul>
        <div class="notif-actions">
          ${v.updateCommand ? `<button type="button" class="btn btn-primary btn-xs" data-notif-sec-copy="${escapeHtml(v.updateCommand)}">Copy update command</button>` : ''}
          <button type="button" class="btn btn-secondary btn-xs" data-notif-sec-open>Open Security view</button>
        </div>
      </div>`);
  }
  for (const r of sec.newP0 || []) {
    const cmd = `/security-scan ${r.repo} --index-only`;
    cards.push(`
      <div class="notif-card">
        <div class="notif-card-head">
          <span class="ticket-id-badge">Security</span>
          <span class="notif-card-title">${escapeHtml(r.count)} untracked P0 finding${r.count === 1 ? '' : 's'} in ${escapeHtml(r.repo)}</span>
        </div>
        <ul class="notif-changes"><li>P0 means act now. Group them into fix units and open SEC tickets with <code>${escapeHtml(cmd)}</code>.</li></ul>
        <div class="notif-actions">
          <button type="button" class="btn btn-primary btn-xs" data-notif-sec-copy="${escapeHtml(cmd)}" title="${escapeHtml(cmd)}">Copy command</button>
          <button type="button" class="btn btn-secondary btn-xs" data-notif-sec-open>Open Security view</button>
        </div>
      </div>`);
  }
  return cards;
}

// DevOps rows in the bell (.wiki/invariants/devops-ownership.md): "Needs DevOps sign-off"
// while an owned change has no devops.approvedBy, "Tell DevOps" while a shared change has no
// devops.askedOn, and one row while the ownership map itself is still provisional.
function devopsNotificationCards() {
  const tickets = (state.overview?.tickets || []).filter((t) => t.manifest?.devopsStatus);
  const cards = [];
  for (const t of tickets) {
    const m = t.manifest;
    if (m.devopsStatus !== 'ask' && m.devopsStatus !== 'tell') continue;
    const ask = m.devopsStatus === 'ask';
    const paths = (m.devops?.paths || []).filter((p) => (ask ? p.level === 'owned' : true));
    const message = t.copyBlocks?.devopsHandoffBlock || '';
    cards.push(`
      <div class="notif-card ${ask ? 'notif-card-failed' : ''}" data-ticket-id="${escapeHtml(m.ticketId)}">
        <div class="notif-card-head">
          <span class="ticket-id-badge">${escapeHtml(m.ticketId)}</span>
          <span class="notif-card-title">${ask ? 'Needs DevOps sign-off' : 'Tell DevOps'}: ${escapeHtml(m.ticketId)}</span>
        </div>
        <ul class="notif-changes">
          ${paths.slice(0, 4).map((p) => `<li><code>${escapeHtml(`${p.repo}/${p.path}`)}</code> (${escapeHtml(p.level)})</li>`).join('')}
          <li>${
            ask
              ? 'DevOps owns this change. Ask them first, then record who approved in <code>manifest.json</code> <code>devops.approvedBy</code>. Implementation and the write guard refuse until then.'
              : 'DevOps shares these files. Tell them about the change, then record the date in <code>devops.askedOn</code>.'
          }</li>
        </ul>
        <div class="notif-actions">
          ${message ? `<button type="button" class="btn btn-primary btn-xs" data-notif-sec-copy="${escapeHtml(message)}">Copy DevOps message</button>` : ''}
          <button type="button" class="btn btn-secondary btn-xs" data-notif-open="${escapeHtml(m.ticketId)}">Open ticket</button>
        </div>
      </div>`);
  }
  if (tickets.some((t) => t.manifest.devopsMapProvisional)) {
    cards.push(`
      <div class="notif-card">
        <div class="notif-card-head">
          <span class="ticket-id-badge">DevOps</span>
          <span class="notif-card-title">DevOps ownership map not yet confirmed</span>
        </div>
        <ul class="notif-changes"><li>Ask DevOps to read <code>.wiki/invariants/devops-ownership.md</code>, then set <code>confirmedBy</code> and <code>confirmedOn</code> in <code>scripts/devops-ownership.json</code>. The map is enforced in the meantime.</li></ul>
      </div>`);
  }
  return cards;
}

// ---------------------------------------------------------------------------
// Background auto-sync (dashboard/auto-sync.mjs): a pill beside the bell while it runs and
// until you open the bell after it finishes, plus a section at the top of the bell panel.
// ---------------------------------------------------------------------------

const AUTO_SYNC_RUNNING = ['probing', 'confirming', 'triaging', 'planned', 'syncing', 'acknowledging'];
const AUTO_SYNC_SEEN_KEY = 'brompton-auto-sync-seen';
let autoSyncTimer = null;

function autoSyncIsRunning(s) {
  return Boolean(s && AUTO_SYNC_RUNNING.includes(s.state));
}

function autoSyncSeen(s) {
  try {
    return localStorage.getItem(AUTO_SYNC_SEEN_KEY) === (s.finishedAt || s.startedAt);
  } catch {
    return false;
  }
}

function markAutoSyncSeen() {
  const s = notifState.autoSync;
  if (!s || autoSyncIsRunning(s)) return;
  try {
    localStorage.setItem(AUTO_SYNC_SEEN_KEY, s.finishedAt || s.startedAt);
  } catch {
    // the pill just stays until the next run
  }
}

function formatElapsed(fromIso, toIso) {
  const ms = (toIso ? new Date(toIso) : new Date()) - new Date(fromIso);
  if (!Number.isFinite(ms) || ms < 0) return '';
  const min = Math.floor(ms / 60000);
  if (min < 1) return 'under a minute';
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60} min`;
}

/** One short line for the pill and the panel heading. */
function autoSyncLabel(s) {
  const total = s.plan?.groups?.flat().length || 0;
  const synced = s.result?.synced?.length || 0;
  const failed = s.result?.failed?.length || 0;
  switch (s.state) {
    case 'probing':
      return 'Checking Jira for changes…';
    case 'confirming':
      return 'Reading changed stories…';
    case 'triaging':
      return 'Sorting real changes from chatter…';
    case 'planned':
      return 'Planning the sync…';
    case 'syncing':
      return s.progress ? `Syncing ${s.progress.done} of ${s.progress.total} stories…` : `Syncing ${total} stories…`;
    case 'acknowledging':
      return 'Saving the Jira baseline…';
    case 'done': {
      if (!total) {
        const cleared = s.triage?.cleared?.length || 0;
        const waiting = (s.triage?.likelyChatter?.length || 0) + (s.triage?.awaitingConfirmation?.length || 0);
        if (waiting) return `Jira sync done: ${waiting} left for you to review`;
        return cleared ? `Jira sync done: ${cleared} cleared, nothing needed a full sync` : 'Jira sync done: nothing changed';
      }
      const failPart = failed ? `, ${failed} failed` : '';
      return `Jira sync done: ${synced} updated${failPart}`;
    }
    case 'failed':
      return 'Jira sync failed';
    case 'interrupted':
      return 'Jira sync was interrupted';
    default:
      return '';
  }
}

/** The header pill has little room, so it gets a few words. */
function autoSyncShortLabel(s) {
  const total = s.plan?.groups?.flat().length || 0;
  switch (s.state) {
    case 'syncing':
      return `Syncing ${s.progress ? `${s.progress.done}/${s.progress.total}` : total}`;
    case 'done':
      return (s.result?.failed?.length || 0) > 0 ? 'Sync done, with failures' : 'Sync done';
    case 'failed':
      return 'Sync failed';
    case 'interrupted':
      return 'Sync interrupted';
    default:
      return 'Checking Jira';
  }
}

function renderAutoSyncPill() {
  const pill = document.getElementById('autoSyncPill');
  if (!pill) return;
  const s = notifState.autoSync;
  const running = autoSyncIsRunning(s);
  const show = Boolean(s && (running || !autoSyncSeen(s)));
  pill.classList.toggle('hidden', !show);
  if (!show) return;
  const failed = s.state === 'failed' || s.state === 'interrupted' || (s.result?.failed?.length || 0) > 0;
  const tone = running ? 'is-running' : failed ? 'is-failed' : 'is-done';
  pill.className = `auto-sync-pill ${tone}`;
  const icon = running
    ? '<span class="auto-sync-spinner" aria-hidden="true"></span>'
    : `<span aria-hidden="true">${failed ? '!' : '✓'}</span>`;
  pill.innerHTML = `${icon}<span>${escapeHtml(autoSyncShortLabel(s))}</span>`;
  pill.title = running
    ? `Background Jira sync, running for ${formatElapsed(s.startedAt)}. Click for details.`
    : 'Click for details';
}

function renderAutoSyncSection() {
  const s = notifState.autoSync;
  if (!s) return '';
  const running = autoSyncIsRunning(s);
  const took = s.finishedAt ? ` · took ${formatElapsed(s.startedAt, s.finishedAt)}` : '';
  const when = running
    ? `Started ${formatNotifTime(s.startedAt)} · running for ${formatElapsed(s.startedAt)}`
    : `Finished ${formatNotifTime(s.finishedAt || s.startedAt)}${took}`;
  const groups = s.plan?.groups || [];
  const chips = groups.map((g) => `<span class="auto-sync-group">${g.map(escapeHtml).join(' → ')}</span>`).join('');
  const planLine = groups.length ? `<div class="auto-sync-plan">${chips}</div>` : '';
  const synced = s.result?.synced || [];
  const failed = s.result?.failed || [];
  const rows = [];
  if (synced.length) rows.push(`<li>Updated: ${synced.map(escapeHtml).join(', ')}</li>`);
  for (const c of s.triage?.cleared || []) {
    rows.push(`<li class="text-muted">${escapeHtml(c.ticketId)} cleared without a sync: ${escapeHtml(c.reason || '')}</li>`);
  }
  for (const c of s.triage?.likelyChatter || []) {
    rows.push(
      `<li>${escapeHtml(c.ticketId)} looks like chatter (${escapeHtml(c.reason || '')}). Still flagged: read the comment, then acknowledge it or run /sync-ticket ${escapeHtml(c.ticketId)}.</li>`
    );
  }
  for (const id of s.triage?.awaitingConfirmation || []) {
    rows.push(
      `<li>${escapeHtml(id)} has a PO answer from Jira waiting for you to confirm. Run /sync-ticket ${escapeHtml(id)}; until then it stays RED and auto-sync leaves it alone.</li>`
    );
  }
  if (s.triage?.deferred?.length) {
    rows.push(
      `<li class="text-muted">Held for the next run (per-run cap): ${s.triage.deferred.map(escapeHtml).join(', ')}</li>`
    );
  }
  for (const f of failed) {
    rows.push(`<li class="auto-sync-fail">${escapeHtml(f.ticketId || '')}: ${escapeHtml(f.reason || 'failed')}</li>`);
  }
  if (s.error) rows.push(`<li class="auto-sync-fail">${escapeHtml(s.error)}</li>`);
  if (s.state === 'interrupted') {
    rows.push('<li class="auto-sync-fail">The dashboard stopped before the sync finished. Click Sync now to run it again.</li>');
  }
  const cost = Object.values(s.costUsd || {}).filter((v) => typeof v === 'number');
  const costLine = cost.length ? ` · cost $${cost.reduce((x, y) => x + y, 0).toFixed(2)}` : '';
  const spinner = running ? '<span class="auto-sync-spinner" aria-hidden="true"></span>' : '';
  const list = rows.length ? `<ul class="notif-changes">${rows.join('')}</ul>` : '';
  return `
    <div class="auto-sync-section ${running ? 'is-running' : ''}">
      <div class="auto-sync-head">${spinner}<strong>Background sync</strong> · ${escapeHtml(autoSyncLabel(s))}</div>
      <div class="notif-schedule">${escapeHtml(when + costLine)}</div>
      ${planLine}
      ${list}
    </div>`;
}

/** Applies a new auto-sync status from the API or the live event stream. */
function setAutoSyncStatus(next) {
  const wasRunning = autoSyncIsRunning(notifState.autoSync);
  notifState.autoSync = next || null;
  const running = autoSyncIsRunning(next);
  if (wasRunning && !running && next) {
    showToast(autoSyncLabel(next));
    fetchOverview();
  }
  if (running && !autoSyncTimer) {
    autoSyncTimer = setInterval(() => {
      renderAutoSyncPill();
      if (notifState.open) renderNotifications();
    }, 30000);
  } else if (!running && autoSyncTimer) {
    clearInterval(autoSyncTimer);
    autoSyncTimer = null;
  }
  if (notifState.open) markAutoSyncSeen();
  renderAutoSyncPill();
  renderNotifications();
}

function getJiraNotifications() {
  return (state.overview?.tickets || []).flatMap((t) => {
    const sync = t.manifest.jiraSync;
    const rows = [];
    // A sibling contract change is found by scripts/check-contracts.mjs, not by the Jira check.
    if (t.manifest.siblingSync?.stale === true) rows.push({ manifest: t.manifest, sync: t.manifest.siblingSync, kind: 'sibling' });
    // A prototype change is found by scripts/check-prototype.mjs: the epic links a new version or the file changed.
    if (t.manifest.prototypeSync?.stale === true) rows.push({ manifest: t.manifest, sync: t.manifest.prototypeSync, kind: 'prototype' });
    if (!sync) return rows;
    if (sync.stale === true) rows.push({ manifest: t.manifest, sync, kind: 'stale' });
    if (sync.lastError) rows.push({ manifest: t.manifest, sync, kind: 'failed' });
    return rows;
  });
}

async function fetchJiraStatus() {
  try {
    const res = await fetch('/api/jira/status');
    if (res.ok) {
      notifState.status = await res.json();
      setAutoSyncStatus(notifState.status.autoSync);
      return;
    }
  } catch {
    // dashboard keeps working without the status line
  }
  renderNotifications();
}

function formatNotifTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? ''
    : d.toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

function renderNotifications() {
  const badge = document.getElementById('notificationBadgeCount');
  const panel = document.getElementById('notificationPanel');
  const bell = document.getElementById('notificationBellBtn');
  const items = getJiraNotifications();
  const securityCards = securityNotificationCards();
  const devopsCards = devopsNotificationCards();
  const total = items.length + securityCards.length + devopsCards.length;

  if (badge) {
    badge.textContent = String(total);
    badge.classList.toggle('hidden', total === 0);
  }
  bell?.setAttribute('aria-expanded', notifState.open ? 'true' : 'false');
  if (!panel) return;
  panel.classList.toggle('hidden', !notifState.open);
  if (!notifState.open) return;

  const st = notifState.status;
  const unconfigured =
    st && st.configured === false
      ? `<p class="notif-note">The dashboard cannot find the Claude Code CLI to read Jira. Install it (<code>claude</code>), sign in, and authenticate <code>atlassian</code> under <code>/mcp</code>. Set <code>CLAUDE_CLI_BIN</code> in <code>.env</code> if it is not on PATH.</p>`
      : '';
  const syncRunning = notifState.starting || autoSyncIsRunning(notifState.autoSync);
  const lastSyncFailed = ['failed', 'interrupted'].includes(notifState.autoSync?.state);

  const cards = items.length
    ? items
        .map(({ manifest: m, sync, kind }) => {
          if (kind === 'failed') {
            return `
          <div class="notif-card notif-card-failed" data-ticket-id="${escapeHtml(m.ticketId)}">
            <div class="notif-card-head">
              <span class="ticket-id-badge">${escapeHtml(m.ticketId)}</span>
              <span class="notif-card-title">Jira check failed for ${escapeHtml(m.ticketId)}</span>
            </div>
            <p class="notif-note notif-error">${escapeHtml(sync.lastError || '')}</p>
            <div class="notif-actions">
              <button type="button" class="btn btn-secondary btn-xs" data-notif-open="${escapeHtml(m.ticketId)}">Open ticket</button>
            </div>
          </div>`;
          }
          const changes = sync.pendingChanges || [];
          const targets = [...new Set(changes.flatMap((c) => c.recommendedTargets || []))];
          return `
          <div class="notif-card" data-ticket-id="${escapeHtml(m.ticketId)}">
            <div class="notif-card-head">
              <span class="ticket-id-badge">${escapeHtml(m.ticketId)}</span>
              <span class="notif-card-title">${kind === 'sibling' ? 'Sibling change: ' : kind === 'prototype' ? 'Prototype change: ' : ''}${escapeHtml(m.title || '')}</span>
            </div>
            <ul class="notif-changes">
              ${
                changes.length
                  ? changes
                      .slice(0, 6)
                      .map(
                        (c) =>
                          `<li><span class="notif-change-time">${escapeHtml(formatNotifTime(c.timestamp))}</span> ${escapeHtml(c.summary)}</li>`
                      )
                      .join('')
                  : `<li>${kind === 'sibling' ? 'A sibling story changed a contract this story relies on.' : kind === 'prototype' ? 'The epic prototype changed since this story read it.' : 'Jira changed since the last sync.'}</li>`
              }
              ${changes.length > 6 ? `<li class="text-muted">and ${changes.length - 6} more</li>` : ''}
            </ul>
            ${
              targets.length
                ? `<div class="notif-targets">Update: ${targets
                    .map((t) => `<code>${escapeHtml(t)}</code>`)
                    .join(' ')}</div>`
                : ''
            }
            <div class="notif-actions">
              <button type="button" class="btn btn-primary btn-xs" data-notif-copy="${escapeHtml(m.ticketId)}">Copy <code>/sync-ticket ${escapeHtml(m.ticketId)}</code></button>
              <button type="button" class="btn btn-secondary btn-xs" data-notif-open="${escapeHtml(m.ticketId)}">Open ticket</button>
              ${
                kind === 'sibling' || kind === 'prototype'
                  ? ''
                  : `<button type="button" class="btn btn-secondary btn-xs" data-notif-dismiss="${escapeHtml(m.ticketId)}" title="Mark as read without changing any document">Dismiss</button>`
              }
            </div>
          </div>`;
        })
        .join('')
    : lastSyncFailed
      ? '<div class="notif-empty">The last sync did not finish, so these stories were not compared with Jira.</div>'
      : '<div class="notif-empty">All refined stories are up to date with Jira as of the last sync.</div>';

  panel.innerHTML = `
    <div class="notif-panel-head">
      <div>
        <strong>Story update notifications</strong>
        <div class="notif-schedule">Jira syncs when the dashboard starts and when you click Sync now.</div>
      </div>
      <button type="button" class="btn btn-secondary btn-xs" id="notifSyncNowBtn" ${syncRunning ? 'disabled' : ''}>${
        syncRunning ? 'Syncing...' : 'Sync now'
      }</button>
    </div>
    ${renderAutoSyncSection()}
    ${unconfigured}
    <div class="notif-feed">${devopsCards.join('')}${securityCards.join('')}${cards}</div>
  `;
}

/** Starts the same sync the dashboard runs at startup. Progress arrives through the auto-sync status. */
async function runJiraSyncNow() {
  if (notifState.starting || autoSyncIsRunning(notifState.autoSync)) return;
  notifState.starting = true;
  renderNotifications();
  try {
    const res = await fetch('/api/jira/sync', { method: 'POST' });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) showToast(data.error || 'Jira sync could not start');
    else showToast('Jira sync started');
  } catch {
    showToast('Jira sync could not start');
  }
  notifState.starting = false;
  await fetchJiraStatus();
}

function setupNotificationListeners() {
  document.getElementById('notificationBellBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    notifState.open = !notifState.open;
    if (notifState.open) {
      markAutoSyncSeen();
      renderAutoSyncPill();
      fetchJiraStatus();
    }
    renderNotifications();
  });
  document.getElementById('autoSyncPill')?.addEventListener('click', (e) => {
    e.stopPropagation();
    notifState.open = true;
    markAutoSyncSeen();
    renderAutoSyncPill();
    fetchJiraStatus();
    renderNotifications();
  });
  document.addEventListener('click', (e) => {
    if (notifState.open && !e.target.closest('.notif-wrap')) {
      notifState.open = false;
      renderNotifications();
    }
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && notifState.open) {
      notifState.open = false;
      renderNotifications();
    }
  });
  document.getElementById('notificationPanel')?.addEventListener('click', async (e) => {
    const copyBtn = e.target.closest('[data-notif-copy]');
    const openBtn = e.target.closest('[data-notif-open]');
    const dismissBtn = e.target.closest('[data-notif-dismiss]');
    const secCopyBtn = e.target.closest('[data-notif-sec-copy]');
    if (e.target.closest('#notifSyncNowBtn')) {
      runJiraSyncNow();
    } else if (secCopyBtn) {
      copyToClipboard(secCopyBtn.getAttribute('data-notif-sec-copy'), 'Copied', secCopyBtn);
    } else if (e.target.closest('[data-notif-sec-open]')) {
      notifState.open = false;
      switchView('security');
      renderNotifications();
    } else if (copyBtn) {
      const cmd = `/sync-ticket ${copyBtn.getAttribute('data-notif-copy')}`;
      copyToClipboard(cmd, `Copied "${cmd}" for Agent Chat`, copyBtn);
    } else if (openBtn) {
      if (!confirmDiscardEdits()) return;
      state.previewRoadmapChild = null;
      state.activeTicketId = openBtn.getAttribute('data-notif-open');
      notifState.open = false;
      switchView('tickets');
      renderTicketSidebar();
      renderTicketDetail();
      renderNotifications();
    } else if (dismissBtn) {
      const id = dismissBtn.getAttribute('data-notif-dismiss');
      dismissBtn.disabled = true;
      const res = await fetch(`/api/tickets/${id}/jira-sync/acknowledge`, { method: 'POST' });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        showToast(data.error || `Could not dismiss ${id}`);
        dismissBtn.disabled = false;
        return;
      }
      await fetchOverview();
      showToast(`Dismissed update for ${id}`);
    }
  });
}

function renderAll() {
  renderNotifications();
  renderTopCounts();
  renderTicketSidebar();
  renderTicketDetail();
  renderWikiView();
  if (state.drawerOpen) renderDrawer();
  if (state.epicDiagramOpen) renderEpicDiagramModal();
}

function setupEventListeners() {
  document.querySelectorAll('.nav-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      switchView(tab.getAttribute('data-view'));
      setViewMenuOpen(false, { focus: 'button' });
    });
  });
  setupViewSwitcher();

  document.getElementById('ticketStageFilter')?.addEventListener('change', (e) => {
    state.ticketStageFilter = e.target.value;
    renderTicketSidebar();
  });
  document.getElementById('ticketRepoFilter')?.addEventListener('change', (e) => {
    state.ticketRepoFilter = e.target.value;
    renderTicketSidebar();
  });
  document.getElementById('ticketEpicFilter')?.addEventListener('change', (e) => {
    state.ticketEpicFilter = e.target.value;
    renderTicketSidebar();
  });
  document.getElementById('ticketFilterSearch')?.addEventListener('input', (e) => {
    state.ticketSearchQuery = e.target.value;
    renderTicketSidebar();
  });
  document.getElementById('resetTicketFiltersBtn')?.addEventListener('click', resetTicketFilters);

  document.getElementById('openTypeFilterBtn')?.addEventListener('click', () => toggleFilterPanel('type'));
  document.getElementById('openStatusFilterBtn')?.addEventListener('click', () => toggleFilterPanel('status'));
  document.getElementById('openScopeFilterBtn')?.addEventListener('click', () => toggleFilterPanel('scope'));
  document.getElementById('toggleAdvancedFiltersBtn')?.addEventListener('click', () => toggleFilterPanel('filters'));
  document.getElementById('openListViewBtn')?.addEventListener('click', () => toggleFilterPanel('list'));
  document.getElementById('ticketTypeFilterChips')?.addEventListener('change', (e) => {
    const input = e.target.closest('input[data-type]');
    if (!input) return;
    const value = input.getAttribute('data-type');
    state.ticketTypeFilter = input.checked
      ? state.ticketTypeFilter.includes(value)
        ? state.ticketTypeFilter
        : [...state.ticketTypeFilter, value]
      : state.ticketTypeFilter.filter((item) => item !== value);
    renderTicketSidebar();
  });
  document.getElementById('readinessFilterChips')?.addEventListener('change', (e) => {
    const input = e.target.closest('input[data-readiness]');
    if (!input) return;
    const value = input.getAttribute('data-readiness');
    state.readinessFilter = input.checked
      ? state.readinessFilter.includes(value)
        ? state.readinessFilter
        : [...state.readinessFilter, value]
      : state.readinessFilter.filter((item) => item !== value);
    renderTicketSidebar();
  });
  document.getElementById('readinessSegment')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-readiness-seg]');
    if (!btn) return;
    const key = btn.getAttribute('data-readiness-seg');
    state.readinessFilter = key === 'ALL' || activeReadinessSegment() === key ? [] : [key];
    renderTicketSidebar();
  });
  document.getElementById('waveGroupingBtn')?.addEventListener('click', () => {
    state.waveGrouping = true;
    state.openFilterPanel = null;
    renderTicketSidebar();
  });
  document.getElementById('flatListBtn')?.addEventListener('click', () => {
    state.waveGrouping = false;
    state.openFilterPanel = null;
    renderTicketSidebar();
  });
  document.getElementById('roadmapScopeAllBtn')?.addEventListener('click', () => {
    state.roadmapScope = 'all';
    state.openFilterPanel = null;
    renderTicketSidebar();
  });
  document.getElementById('roadmapScopeScaffoldedBtn')?.addEventListener('click', () => {
    state.roadmapScope = 'scaffolded';
    state.openFilterPanel = null;
    renderTicketSidebar();
  });
  document.addEventListener('click', (e) => {
    if (!state.openFilterPanel) return;
    if (e.target.closest('#view-tickets .filter-dropdown')) return;
    state.openFilterPanel = null;
    syncTicketFilterChrome();
  });

  document.getElementById('closeBlueprintPresentBtn')?.addEventListener('click', closeBlueprintPresentation);
  document.getElementById('blueprintPresentModal')?.addEventListener('click', (e) => {
    if (e.target.id === 'blueprintPresentModal') closeBlueprintPresentation();
  });
  document.getElementById('printBlueprintBtn')?.addEventListener('click', () => window.print());

  document.getElementById('closeEpicDiagramModalBtn')?.addEventListener('click', closeEpicDiagramModal);
  document.getElementById('epicDiagramModal')?.addEventListener('click', (e) => {
    if (e.target.id === 'epicDiagramModal') closeEpicDiagramModal();
  });
  document.getElementById('epicDiagramViewFlowBtn')?.addEventListener('click', () => {
    state.epicDiagramView = 'flow';
    renderEpicDiagramModal();
  });
  document.getElementById('epicDiagramViewUmlBtn')?.addEventListener('click', () => {
    state.epicDiagramView = 'uml';
    renderEpicDiagramModal();
  });
  document.getElementById('copyEpicMermaidBtn')?.addEventListener('click', () => {
    const hierarchy = getEpicHierarchy(state.epicDiagramEpicId);
    const src = buildEpicMermaidSource(hierarchy, state.epicDiagramView);
    copyToClipboard(src, 'Copied Mermaid source for this Epic diagram');
  });

  document.getElementById('wikiCategoryFilter')?.addEventListener('change', (e) => {
    state.wikiCategoryFilter = e.target.value;
    renderWikiView();
  });
  document.getElementById('wikiFilterInput')?.addEventListener('input', (e) => {
    state.wikiSearchQuery = e.target.value;
    renderWikiView();
  });

  // Drawer controls
  document.getElementById('openDrawerBtn')?.addEventListener('click', () => toggleDrawer(true));
  document.getElementById('closeDrawerBtn')?.addEventListener('click', () => toggleDrawer(false));
  document.getElementById('statusDrawer')?.addEventListener('click', (e) => {
    if (e.target.id === 'statusDrawer') toggleDrawer(false);
  });

  // Theme toggle
  document.getElementById('themeToggleBtn')?.addEventListener('click', () => {
    const html = document.documentElement;
    const next = html.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    html.setAttribute('data-theme', next);
    localStorage.setItem('brompton-dashboard-theme', next);
    robotPod?.setTheme(next);
  });

  // Global Search Input + Ctrl+K shortcut
  const searchInput = document.getElementById('globalSearchInput');
  const dropdown = document.getElementById('searchResultsDropdown');
  let searchTimer = null;

  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      searchInput?.focus();
      return;
    }
    if (e.key === 'Escape' && state.openFilterPanel) {
      state.openFilterPanel = null;
      syncTicketFilterChrome();
      return;
    }
    if (e.key === 'Escape') {
      const hadOverlay = anyModalOpen() || !dropdown?.classList.contains('hidden');
      dropdown?.classList.add('hidden');
      document.getElementById('newTicketModal')?.classList.add('hidden');
      if (state.epicDiagramOpen) closeEpicDiagramModal();
      if (state.blueprintPresentOpen) closeBlueprintPresentation();
      toggleDrawer(false);
      // An open overlay consumes Escape; otherwise it may leave the editor.
      if (hadOverlay) return;
    }
    handleGlobalShortcuts(e);
  });

  searchInput?.addEventListener('input', () => {
    const q = searchInput.value.trim();
    if (!q) {
      dropdown.classList.add('hidden');
      return;
    }
    clearTimeout(searchTimer);
    searchTimer = setTimeout(async () => {
      const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
      if (!res.ok) return;
      const data = await res.json();
      if (!data.results || data.results.length === 0) {
        dropdown.innerHTML = `<div style="padding:10px;color:var(--text-muted)">No matches for "${escapeHtml(q)}"</div>`;
      } else {
        dropdown.innerHTML = data.results
          .map(
            (hit) => `
            <div class="search-hit-item" data-relpath="${escapeHtml(hit.relPath)}">
              <div class="search-hit-path">${escapeHtml(hit.relPath)}</div>
              <div class="search-hit-title">${escapeHtml(hit.title)}</div>
              ${
                hit.lineHits?.[0]
                  ? `<div class="search-hit-line">L${hit.lineHits[0].lineNumber}: ${escapeHtml(
                      hit.lineHits[0].text
                    )}</div>`
                  : ''
              }
            </div>`
          )
          .join('');

        dropdown.querySelectorAll('.search-hit-item').forEach((item) => {
          item.addEventListener('click', () => {
            const rel = item.getAttribute('data-relpath') || '';
            if (!confirmDiscardEdits()) return;
            dropdown.classList.add('hidden');
            const ticketMatch = rel.match(/\.scratch\/work\/(BS-\d+)\//i);
            if (ticketMatch) {
              state.activeTicketId = ticketMatch[1].toUpperCase();
              switchView('tickets');
              renderTicketSidebar();
              renderTicketDetail();
            } else if (rel.startsWith('.wiki/')) {
              switchView('wiki');
              loadWikiFile(rel);
            } else {
              toggleDrawer(true);
            }
          });
        });
      }
      dropdown.classList.remove('hidden');
    }, 150);
  });

  document.addEventListener('click', (e) => {
    if (!e.target.closest('.search-box')) {
      dropdown?.classList.add('hidden');
    }
  });

  // New Ticket Modal
  const modal = document.getElementById('newTicketModal');
  const updateNewTicketSubmitSlash = () => {
    const typeVal = document.getElementById('newTicketType')?.value || 'STORY';
    const slashEl = document.getElementById('newTicketSubmitSlash');
    if (slashEl) {
      slashEl.textContent = typeVal === 'BUG' ? '/triage-bug' : '/refine-story';
    }
  };

  document.getElementById('newTicketModalBtn')?.addEventListener('click', () => {
    modal?.classList.remove('hidden');
    updateNewTicketSubmitSlash();
    document.getElementById('newTicketId')?.focus();
  });
  document.getElementById('closeNewTicketModalBtn')?.addEventListener('click', () => {
    modal?.classList.add('hidden');
  });
  document.getElementById('cancelNewTicketBtn')?.addEventListener('click', () => {
    modal?.classList.add('hidden');
  });
  document.getElementById('newTicketType')?.addEventListener('change', updateNewTicketSubmitSlash);

  document.getElementById('newTicketForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const ticketId = document.getElementById('newTicketId').value.trim().toUpperCase();
    const parentEpicId = document.getElementById('newParentEpicId').value.trim().toUpperCase();
    const title = document.getElementById('newTicketTitle').value.trim();
    const ticketType = document.getElementById('newTicketType')?.value || 'STORY';
    const recommendedModel = document.getElementById('newTicketModel').value;
    const totalRequirements = Number(document.getElementById('newTicketTotalReqs').value || 4);
    const targetRepositories = Array.from(
      document.querySelectorAll('input[name="targetRepo"]:checked')
    ).map((el) => el.value);

    const roadmapChild =
      state.previewRoadmapChild?.ticketId === ticketId
        ? state.previewRoadmapChild
        : Object.values(state.overview?.epicHierarchies || {})
            .flatMap((h) => h.children)
            .find((c) => c.ticketId === ticketId && !c.scaffolded);

    const res = await fetch('/api/tickets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ticketId,
        parentEpicId,
        title,
        ticketType,
        recommendedModel,
        totalRequirements,
        targetRepositories,
        implementationOrder: roadmapChild?.implementationOrder ?? null,
        implementationPhase: roadmapChild?.implementationPhase ?? null,
        dependsOn: roadmapChild?.dependsOn || [],
        umlLayer: roadmapChild?.umlLayer ?? null,
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || 'Could not create ticket');
      return;
    }

    modal?.classList.add('hidden');
    state.previewRoadmapChild = null;
    state.activeTicketId = ticketId;
    switchView('tickets');
    await fetchOverview();
    const nextCmd = ticketType === 'BUG' ? `/triage-bug ${ticketId}` : `/refine-story ${ticketId}`;
    await copyToClipboard(nextCmd, `Created ${ticketId} & copied "${nextCmd}"`);
  });
}

function connectSseLiveReload() {
  const badgeText = document.getElementById('sseStatusText');
  const evtSource = new EventSource('/api/events');

  evtSource.onopen = () => {
    if (badgeText) badgeText.textContent = 'Live';
  };

  evtSource.onmessage = async (event) => {
    try {
      const payload = JSON.parse(event.data);
      if (payload.type === 'connected') {
        robotPod?.refreshAgents();
      } else if (payload.type === 'agent-state-updated') {
        robotPod?.setAgentState(payload.agentState);
        applyHookHint(payload.agentState);
        state.agentState = payload.agentState;
        refreshRailActivity();
      } else if (payload.type === 'auto-sync') {
        setAutoSyncStatus(payload.status);
      } else if (payload.type === 'workspace-updated') {
        window.dispatchEvent(new CustomEvent('workspace-updated', { detail: payload })); // the Office boards repaint themselves
        // Ticket files change while the sync runs; refresh its progress count.
        if (autoSyncIsRunning(notifState.autoSync)) fetchJiraStatus();
        // Never re-render underneath an open editor: the user's text lives in the textarea.
        if (!isEditingAnything()) {
          await fetchOverview();
          if (state.activeView === 'wiki' && state.activeWikiRelPath) {
            await loadWikiFile(state.activeWikiRelPath);
          }
          showSyncNotice(payload.path);
        } else {
          showSyncNotice(`${payload.path} (held while editing)`);
        }
      }
    } catch {
      // ignore malformed event
    }
  };

  evtSource.onerror = () => {
    if (badgeText) badgeText.textContent = 'Offline';
  };
}

// Initialize Workspace
(async function init() {
  const savedTheme = localStorage.getItem('brompton-dashboard-theme');
  if (savedTheme) {
    document.documentElement.setAttribute('data-theme', savedTheme);
  }
  setupEventListeners();
  setupNotificationListeners();
  robotPod = initRobotPod({
    getTheme: () => document.documentElement.getAttribute('data-theme') || 'dark',
    getTicketIds: () => (state.overview?.tickets || []).map((t) => t.manifest.ticketId),
    copy: copyToClipboard,
    toast: showToast,
    openTicket: openTicketView,
  });
  // The Security tab (security-view.js) reports scanner and P0 alerts for the bell.
  window.addEventListener('security-status', (e) => {
    notifState.security = e.detail || { version: null, newP0: [] };
    renderNotifications();
    syncViewSwitcher();
  });
  // A click on a Brommie in the Office opens that agent's robot menu, the same one its pod opens.
  window.addEventListener('workspace-open-agent', (e) => robotPod?.openAgent(e.detail?.agentId));
  // The PRs tab (prs-view.js) asks for a ticket through this event, so it needs no app.js import.
  window.addEventListener('workspace-open-ticket', (e) => {
    const ticketId = e.detail?.ticketId;
    if (ticketId && (state.overview?.tickets || []).some((t) => t.manifest.ticketId === ticketId)) openTicketView(ticketId);
  });
  connectSseLiveReload();
  narrowRailQuery.addEventListener('change', () => {
    if (isEditingAnything()) return;
    renderTicketDetail();
    renderWikiView();
  });
  window.addEventListener('open-ticket', (e) => selectTicketById(e.detail?.ticketId));
  // The Office tab's boards open the view that owns a number (a rack opens Security).
  window.addEventListener('workspace-open-view', (e) => {
    const view = String(e.detail?.view || '');
    if (document.querySelector(`.nav-tab[data-view="${CSS.escape(view)}"]`) && confirmDiscardEdits()) switchView(view);
  });
  // The Galaxy tab's "Open in Wiki" button: same path as an internal wiki link.
  window.addEventListener('open-wiki', (e) => {
    const rel = String(e.detail?.path || '');
    if (!rel.startsWith('.wiki/')) return;
    switchView('wiki');
    loadWikiFile(rel);
  });
  let loaded = false;
  for (let attempt = 0; !loaded && attempt < 5; attempt += 1) {
    try {
      await fetchOverview();
      loaded = true;
    } catch (err) {
      showToast(`The dashboard could not load (${err.message}). Retrying.`);
      await new Promise((resolve) => setTimeout(resolve, 2000 * (attempt + 1)));
    }
  }
  fetchJiraStatus();
  try {
    await loadWikiFile('.wiki/INDEX.md');
  } catch {
    // The wiki view shows its own empty state.
  }
})();
