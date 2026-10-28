// Brompton Workspace — Clean Document-First Frontend Application

import './api-token.js';
import { initRobotPod } from './robot-pod.js';
import { copyJiraTechnicalAnalysis } from './jira-clipboard.js';
import { resolveTechSpecMode, techSpecArtifactKey } from './tech-spec-mode.js';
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
  activeTicketSubTab: 'overview', // 'overview' | 'po' | 'techspec' | 'prqa'
  activeTechSpecMode: null, // null opens the Implementation Blueprint | 'blueprint' | 'jira' | 'agent'
  blueprintPresentOpen: false,
  blueprintQuery: '',
  blueprintSelectedId: null,
  blueprintRole: 'overview',
  blueprintHiddenStepIds: [],
  blueprintDrawerOpen: true,
  isEditingTicketArtifact: false,
  showTicketProperties: false,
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
};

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
};

const WIKI_CATEGORY_LABELS = {
  index: 'Index',
  log: 'Activity Log',
  architecture: 'Architecture',
  invariants: 'Invariants',
  domain: 'Domain Guide',
  decisions: 'Decision (ADR)',
  raw: 'Reference',
  root: 'Guide',
};

const TAB_TO_ARTIFACT_KEY = {
  overview: 'brief',
  po: 'poQuestions',
  techspec: 'jiraTechAnalysis', // overridden by activeTechSpecMode when on Tech Spec tab
  prqa: 'prAndQaHandover',
};

const ARTIFACT_FILENAMES = {
  brief: 'brief.md',
  poQuestions: 'po-questions.md',
  jiraTechAnalysis: 'jira-tech-analysis.md',
  agentTechSpec: 'agent-tech-spec.md',
  implementationPlan: 'implementation-plan.json',
  prAndQaHandover: 'pr-and-qa-handover.md',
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

function formatDevSpBadge(devStoryPoints) {
  if (!devStoryPoints || typeof devStoryPoints.total !== 'number') return '';
  const tier = devStoryPoints.tier || '?';
  return `<span class="badge badge-sp" title="${escapeHtml(
    TIER_LABELS[tier] || `Tier ${tier}`
  )}">${escapeHtml(String(devStoryPoints.total))} SP · Tier ${escapeHtml(tier)}</span>`;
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
  const refs = Array.isArray(devStoryPoints.referenceTickets)
    ? devStoryPoints.referenceTickets.map((r) => escapeHtml(r)).join(', ')
    : '';
  return `
    <div class="dev-sp-card">
      <div class="dev-sp-card-header">
        <div>
          <div class="dev-sp-card-title">Dev Total SPs</div>
          <div class="dev-sp-total">${escapeHtml(String(devStoryPoints.total))} SP <span class="text-muted">(~${escapeHtml(days)} tracked days)</span></div>
        </div>
        <span class="badge badge-tier-${escapeHtml(String(tier).toLowerCase())}">${escapeHtml(
          TIER_LABELS[tier] || `Tier ${tier}`
        )}</span>
      </div>
      <div class="dev-sp-factors">
        <span class="dev-sp-factor" title="Base implementation scope"><strong>Base</strong> ${escapeHtml(
          String(devStoryPoints.baseScopeSp ?? '—')
        )}</span>
        <span class="dev-sp-factor" title="UI, styling &amp; browser SDKs"><strong>UI/SDK</strong> ${escapeHtml(
          String(devStoryPoints.uiAndSdkSp ?? '—')
        )}</span>
        <span class="dev-sp-factor" title="CMS, admin &amp; external systems"><strong>CMS/Ext</strong> ${escapeHtml(
          String(devStoryPoints.cmsAndExternalSp ?? '—')
        )}</span>
        <span class="dev-sp-factor" title="SSR, hydration &amp; blast radius"><strong>SSR/Blast</strong> ${escapeHtml(
          String(devStoryPoints.ssrAndBlastRadiusSp ?? '—')
        )}</span>
      </div>
      ${
        devStoryPoints.rationale
          ? `<p class="dev-sp-rationale">${escapeHtml(devStoryPoints.rationale)}</p>`
          : ''
      }
      ${refs ? `<p class="dev-sp-refs text-muted">Sizing comparisons: ${refs}</p>` : ''}
    </div>`;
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
  setFilterSummary('listFilterSummary', state.waveGrouping ? 'By wave' : 'Flat');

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
}

async function fetchOverview() {
  const res = await fetch('/api/overview');
  if (!res.ok) throw new Error('Failed to load workspace overview');
  state.overview = await res.json();

  if (!state.activeTicketId && state.overview.tickets.length > 0) {
    state.activeTicketId = state.overview.tickets[0].manifest.ticketId;
  }
  renderAll();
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

function renderStageStepperHtml(m) {
  const stages = Object.keys(STAGE_LABELS);
  const currentIdx = Math.max(0, stages.indexOf(m.workflowStage));
  const steps = stages
    .map((st, idx) => {
      const status = idx < currentIdx ? 'done' : idx === currentIdx ? 'current' : 'todo';
      const mark = status === 'done' ? '&#10003;' : String(idx + 1);
      return `
        <button
          type="button"
          class="stage-step stage-step-${status}"
          data-stage="${st}"
          ${status === 'current' ? 'aria-current="step"' : ''}
          title="${status === 'current' ? 'Current stage' : `Move ${escapeHtml(m.ticketId)} to ${escapeHtml(formatStageLabel(st))}`}"
        >
          <span class="stage-step-mark">${mark}</span>
          <span class="stage-step-label">${escapeHtml(STAGE_SHORT_LABELS[st] || st)}</span>
        </button>`;
    })
    .join('<span class="stage-step-join" aria-hidden="true"></span>');
  return `<nav class="stage-stepper" aria-label="Workflow stage for ${escapeHtml(m.ticketId)}">${steps}</nav>`;
}

function renderNextActionBarHtml(m, rec, ticketType) {
  const primary =
    rec.slashCommand || (ticketType === 'BUG' ? `/triage-bug ${m.ticketId}` : `/refine-story ${m.ticketId}`);
  const showPrimary = Boolean(rec.slashCommand);
  const secondary = rec.secondaryCommand || '';
  const frontier = rec.frontierEscalationRecommended
    ? `
      <div class="frontier-alert" role="alert">
        <strong>Frontier model recommended.</strong>
        ${escapeHtml(rec.frontierEscalationReason || 'Use the largest model available for this ticket.')}
      </div>`
    : '';
  return `
    <div class="next-action-bar">
      <div class="next-action-text">
        <span class="next-action-kicker">Next step</span>
        <span class="next-action-label">${escapeHtml(rec.label || 'Review ticket')}</span>
        <span class="next-action-guidance">${escapeHtml(rec.guidance || '')}</span>
      </div>
      <div class="next-action-controls">
        <span class="badge badge-neutral" title="Capability tier suggested for this step">Model: ${escapeHtml(
          rec.model || 'Tier Standard'
        )}</span>
        ${
          secondary
            ? `<button type="button" class="btn btn-secondary btn-sm btn-slash-quick" data-cmd="${escapeHtml(
                secondary
              )}">Copy <code>${escapeHtml(secondary.split(' ')[0])}</code></button>`
            : ''
        }
        ${
          showPrimary
            ? `<button type="button" class="btn btn-primary btn-sm" id="copyPrimarySlashBtn" data-copy-label="Copy Prompt: ${escapeHtml(
                primary.split(' ').slice(0, 2).join(' ')
              )}" title="${escapeHtml(primary)}">
          Copy Prompt: <code>${escapeHtml(primary.split(' ').slice(0, 2).join(' '))}</code>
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
      ${isEpic ? '' : '<span class="ticket-chevron-spacer" aria-hidden="true"></span>'}
      ${ticketTypeIconHtml(type)}
      <span class="ticket-id-badge">${escapeHtml(item.ticketId)}</span>
      ${showTitle ? `<span class="ticket-card-line2">${escapeHtml(title)}</span>` : ''}
      ${statusWordHtml(status)}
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
    pane.innerHTML = `
      <div class="doc-surface">
        <h2>No Ticket Selected</h2>
        <p class="text-muted">Click <strong>+ New Ticket</strong> in the top bar to create a ticket workspace.</p>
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

  const propertiesDrawerHtml = state.showTicketProperties
    ? `
      <div class="ticket-props-bar">
        <div class="control-item">
          <label>
            Type:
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
        </div>

        <div class="control-item">
          <span>Requirements:</span>
          <label class="badge badge-green">
            Ready:
            <input type="number" id="greenReqsInput" value="${reqs.green}" min="0" max="50" />
          </label>
          <label class="badge badge-red">
            Blocked:
            <input type="number" id="redReqsInput" value="${reqs.red}" min="0" max="50" />
          </label>
        </div>

        <div class="control-item">
          <label>
            Open PO Questions:
            <input type="number" id="openPoCountInput" class="input-compact" value="${m.openPoQuestionsCount}" min="0" max="20" style="width:52px;" />
          </label>
        </div>

        <div class="control-item">
          <span>Repos:</span>
          ${(m.targetRepositories || [])
            .map((r) => `<span class="badge badge-neutral">${escapeHtml(r)}</span>`)
            .join('') || '<span class="text-muted">None</span>'}
        </div>

        ${
          m.implementationOrder != null
            ? `<div class="control-item">
                <span class="badge badge-blue">Step ${escapeHtml(String(m.implementationOrder))}</span>
                <span class="text-muted">${escapeHtml(m.implementationPhase || '')}</span>
              </div>`
            : ''
        }

        <div class="control-item">
          <label>
            Dev SPs:
            <input type="number" id="devSpTotalInput" class="input-compact" value="${
              dsp?.total != null ? dsp.total : ''
            }" min="0" max="20" step="0.5" style="width:64px;" placeholder="—" />
          </label>
          <label>
            Tier:
            <select id="devSpTierSelector" class="select-compact" aria-label="Complexity tier">
              <option value="" ${!dsp?.tier ? 'selected' : ''}>—</option>
              <option value="S" ${dsp?.tier === 'S' ? 'selected' : ''}>S Concise</option>
              <option value="M" ${dsp?.tier === 'M' ? 'selected' : ''}>M Standard</option>
              <option value="L" ${dsp?.tier === 'L' ? 'selected' : ''}>L Deep</option>
            </select>
          </label>
        </div>

        <label class="control-item checkbox-inline">
          <input type="checkbox" id="workingFallbackToggle" ${m.workingFallbackAvailable ? 'checked' : ''} />
          <span>Fallback Ready</span>
        </label>

        <label class="control-item checkbox-inline">
          <input type="checkbox" id="wikiStowedToggle" ${m.wikiStowed ? 'checked' : ''} />
          <span>Saved to Knowledge Base</span>
        </label>

        <span class="props-meta-right">
          Commit: <code>${escapeHtml((m.verifiedCommit || 'dev').slice(0, 22))}</code> &bull; Updated ${escapeHtml(m.lastUpdated || '')}
        </span>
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
        subtitle: 'Recommendation, then each system and file to change. Copy for Jira pastes this into the Technical Analysis field.',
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
    const modeButton = (id, label) =>
      `<button type="button" class="tech-spec-mode-btn ${mode === id ? 'active' : ''}" data-tech-mode="${id}">${label}</button>`;
    documentBodyHtml = `
      <div class="doc-surface">
        ${renderDevSpCardHtml(dsp)}
        <div class="tech-spec-mode-toggle" role="tablist" aria-label="Tech Spec view mode">
          ${modeButton('blueprint', 'Implementation Blueprint')}
          ${modeButton('jira', 'Jira Technical Analysis (Human / Three Amigos)')}
          ${modeButton('agent', 'AI Agent Spec (9-Point Implementation)')}
        </div>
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
    `;
  }

  pane.innerHTML = `
    <!-- Compact 1-Line Ticket Header -->
    <div class="ticket-header-card">
      <div class="ticket-header-bar">
        <div class="ticket-header-left">
          <a href="${escapeHtml(m.jiraUrl)}" target="_blank" rel="noopener noreferrer" class="ticket-jira-link" title="Open in Jira">
            ${escapeHtml(m.ticketId)} &#8599;
          </a>
          <h2 class="ticket-main-title">${escapeHtml(m.title)}</h2>
          <span class="badge ${getTypeBadgeClass(currentTicketType)}">${escapeHtml(formatTypeLabel(currentTicketType))}</span>
          ${
            m.implementationOrder != null
              ? `<span class="step-pill">Step ${escapeHtml(String(m.implementationOrder))}</span>`
              : ''
          }
          ${
            m.parentEpicId
              ? `<span class="badge badge-neutral">Epic: ${escapeHtml(m.parentEpicId)}</span>`
              : ''
          }
          ${
            reqs.red > 0
              ? `<span class="badge badge-red">${reqs.red} Blocked</span>`
              : reqs.green > 0
                ? `<span class="badge badge-green">${reqs.green} Ready</span>`
                : ''
          }
          ${formatDevSpBadge(dsp)}
          ${currentTicketType === 'BUG' ? renderBugTriageBadgesHtml(m.bugTriage) : ''}
        </div>

        <div class="ticket-header-right">
          ${
            relatedEpicId
              ? `<button class="btn btn-secondary btn-sm" id="openEpicDiagramHeaderBtn" title="Open chronological Epic map and UML architecture diagram">
                  Epic &amp; UML Map
                </button>`
              : ''
          }

          <button
            class="btn btn-secondary btn-sm ${state.showTicketProperties ? 'active' : ''}"
            id="togglePropsBtn"
            aria-expanded="${state.showTicketProperties ? 'true' : 'false'}"
            title="Edit counts, flags, and metadata"
          >
            Properties
          </button>
        </div>
      </div>

      ${renderStageStepperHtml(m)}
      ${renderNextActionBarHtml(m, rec, currentTicketType)}

      ${propertiesDrawerHtml}
    </div>

    <!-- Clean 4-Tab Document Navigation -->
    <div class="doc-tabs-bar">
      <div class="doc-tabs" role="tablist">
        <button class="doc-tab ${state.activeTicketSubTab === 'overview' ? 'active' : ''}" data-subtab="overview">
          Overview &amp; Triage
        </button>
        <button class="doc-tab ${state.activeTicketSubTab === 'po' ? 'active' : ''}" data-subtab="po">
          PO Questions
          ${m.openPoQuestionsCount > 0 ? `<span class="tab-pill badge-amber">${m.openPoQuestionsCount}</span>` : ''}
        </button>
        <button class="doc-tab ${state.activeTicketSubTab === 'techspec' ? 'active' : ''}" data-subtab="techspec">
          Tech Spec
          ${
            dsp?.tier
              ? `<span class="tab-pill badge-sp">Tier ${escapeHtml(dsp.tier)}</span>`
              : ''
          }
        </button>
        <button class="doc-tab ${state.activeTicketSubTab === 'prqa' ? 'active' : ''}" data-subtab="prqa">
          PR &amp; QA Handover
        </button>
      </div>
    </div>

    <!-- Active Document Content -->
    <div id="ticketSubTabBody">
      ${documentBodyHtml}
    </div>
  `;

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

  listEl.innerHTML = filtered
    .map((f) => {
      const active = f.relPath === state.activeWikiRelPath;
      const categoryLabel = WIKI_CATEGORY_LABELS[f.category] || f.category;
      return `
        <div class="ticket-card ${active ? 'active' : ''}" data-wiki-path="${escapeHtml(f.relPath)}">
          <div class="ticket-card-top">
            <span class="ticket-id-badge">${escapeHtml(f.wikiRelPath)}</span>
            <span class="badge ${f.immutable ? 'badge-neutral' : 'badge-blue'}">
              ${escapeHtml(categoryLabel)}
            </span>
          </div>
          <div class="ticket-card-title">${escapeHtml(f.title)}</div>
        </div>
      `;
    })
    .join('');

  listEl.querySelectorAll('.ticket-card').forEach((card) => {
    card.addEventListener('click', () => {
      loadWikiFile(card.getAttribute('data-wiki-path'));
    });
  });

  if (state.isEditingWiki && !state.activeWikiImmutable) {
    detailEl.innerHTML = `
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
    <div class="doc-surface">
      <div class="doc-action-bar">
        <div>
          <h3 class="doc-section-title"><code>${escapeHtml(state.activeWikiRelPath)}</code></h3>
        </div>
        <div class="doc-action-buttons">
          <button class="btn btn-secondary" id="copyWikiLintBtn">Copy <code>/wiki-lint</code></button>
          ${
            state.activeWikiImmutable
              ? `<span class="badge badge-neutral">Reference Doc (Read-Only)</span>`
              : `<button class="btn btn-primary" id="editWikiFileBtn">Edit Document</button>`
          }
        </div>
      </div>
      <div class="doc-reader-content">
        ${renderMarkdown(state.activeWikiContent)}
      </div>
    </div>
  `;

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

const SUBTAB_ORDER = ['overview', 'po', 'techspec', 'prqa'];

const SHORTCUTS = [
  ['1 - 4', 'Switch ticket tab (Overview, PO Questions, Tech Spec, PR & QA)'],
  ['[ and ]', 'Previous or next ticket in the sidebar (Alt+Up / Alt+Down also work)'],
  ['Ctrl+K', 'Search tickets and docs'],
  ['Ctrl+S', 'Save while editing a document'],
  ['Esc', 'Close a dialog, or leave the editor'],
  ['?', 'Show this shortcut list'],
];

function isEditingAnything() {
  return state.isEditingTicketArtifact || state.isEditingWiki;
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

  if (e.key === '?') {
    toggleDrawer(true);
    return;
  }
  if (state.activeView !== 'tickets') return;

  if (e.key === '[') stepTicket(-1);
  else if (e.key === ']') stepTicket(1);
  else if (/^[1-4]$/.test(e.key) && getActiveTicket() && !state.previewRoadmapChild) {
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
    tab.classList.toggle('active', tab.getAttribute('data-view') === viewName);
  });
  document.querySelectorAll('.view-panel').forEach((panel) => {
    panel.classList.toggle('active', panel.id === `view-${viewName}`);
  });
  window.dispatchEvent(new CustomEvent('workspace-view', { detail: { view: viewName } }));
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
// Notification bell: Jira story updates found by the 3x-daily check
// ---------------------------------------------------------------------------

const notifState = { open: false, status: null, checking: false };

function getJiraNotifications() {
  return (state.overview?.tickets || []).flatMap((t) => {
    const sync = t.manifest.jiraSync;
    if (!sync) return [];
    const rows = [];
    if (sync.stale === true) rows.push({ manifest: t.manifest, sync, kind: 'stale' });
    if (sync.lastError) rows.push({ manifest: t.manifest, sync, kind: 'failed' });
    return rows;
  });
}

async function fetchJiraStatus() {
  try {
    const res = await fetch('/api/jira/status');
    if (res.ok) notifState.status = await res.json();
  } catch {
    // dashboard keeps working without the status line
  }
  renderNotifications();
}

function formatSlotName(name = '') {
  return name ? name.charAt(0).toUpperCase() + name.slice(1) : '';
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

  if (badge) {
    badge.textContent = String(items.length);
    badge.classList.toggle('hidden', items.length === 0);
  }
  bell?.setAttribute('aria-expanded', notifState.open ? 'true' : 'false');
  if (!panel) return;
  panel.classList.toggle('hidden', !notifState.open);
  if (!notifState.open) return;

  const st = notifState.status;
  const slotLine = st?.slots?.length
    ? st.slots.map((s) => `${formatSlotName(s.name)} ${s.time}`).join(' · ')
    : 'Morning 09:00 · Afternoon 14:00 · Night 20:00';
  const lastLine = st?.lastCheckedAt ? `Last checked ${formatNotifTime(st.lastCheckedAt)}` : 'Not checked yet';
  const nextLine = st?.nextSlot
    ? `Next: ${formatSlotName(st.nextSlot.name)} ${st.nextSlot.time}${st.nextSlot.day === 'tomorrow' ? ' (tomorrow)' : ''}`
    : '';
  const lastErr =
    st?.lastError && st.configured !== false
      ? `<p class="notif-note notif-error">Last check failed: ${escapeHtml(st.lastError)}. ${escapeHtml(
          jiraCheckFailureHint(st.lastError)
        )}</p>`
      : '';
  const unconfigured =
    st && st.configured === false
      ? `<p class="notif-note">The dashboard cannot find the Cursor CLI (<code>agent</code>). Install it, run <code>agent login</code>, and connect the Atlassian plugin with read-only access. Optional: set <code>CURSOR_AGENT_BIN</code> in <code>.env</code> if <code>agent</code> is not on PATH.</p>`
      : '';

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
              <span class="notif-card-title">${escapeHtml(m.title || '')}</span>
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
                  : '<li>Jira changed since the last sync.</li>'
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
              <button type="button" class="btn btn-secondary btn-xs" data-notif-dismiss="${escapeHtml(m.ticketId)}" title="Mark as read without changing any document">Dismiss</button>
            </div>
          </div>`;
        })
        .join('')
    : st?.lastError
      ? `<div class="notif-empty">The Jira check failed, so these stories were not compared with Jira.${
          nextLine ? `<br/><span class="text-muted">${escapeHtml(nextLine)}</span>` : ''
        }</div>`
      : `<div class="notif-empty">All refined stories are up to date with Jira.${
          nextLine ? `<br/><span class="text-muted">${escapeHtml(nextLine)}</span>` : ''
        }</div>`;

  panel.innerHTML = `
    <div class="notif-panel-head">
      <div>
        <strong>Story update notifications</strong>
        <div class="notif-schedule">${escapeHtml(slotLine)}</div>
        <div class="notif-schedule">${escapeHtml(lastLine)}${nextLine && items.length ? ` · ${escapeHtml(nextLine)}` : ''}</div>
      </div>
      <button type="button" class="btn btn-secondary btn-xs" id="notifCheckNowBtn" ${notifState.checking ? 'disabled' : ''}>${
        notifState.checking ? 'Checking...' : 'Check now'
      }</button>
    </div>
    ${unconfigured}
    ${lastErr}
    <div class="notif-feed">${cards}</div>
  `;
}

function jiraCheckFailureHint(message) {
  const m = String(message || '').toLowerCase();
  if (/out of usage|usage limit|increase your limit|actionrequirederror|increase limits/.test(m)) {
    return (
      'This is a Cursor usage limit on your account, not a Jira or login problem. ' +
      'Wait for your quota to reset, ask your admin for more usage, or set JIRA_CHECK_AGENT_MODEL=auto (or composer-2.5) in .env and restart the dashboard.'
    );
  }
  if (/sandbox/.test(m) && (/not available|macos|linux/.test(m))) {
    return 'Restart the dashboard so it runs the Windows-compatible agent settings, then use Check now.';
  }
  if (/workspace directory does not exist/.test(m)) {
    return 'The CLI received a broken workspace path — restart the dashboard after updating, then use Check now.';
  }
  if (/not found|login|auth|unauthorized|401|403/.test(m)) {
    return 'Run agent login, confirm the Atlassian connection is read-only in Cursor, then use Check now.';
  }
  return 'Run agent login, confirm the Atlassian connection is read-only in Cursor, then use Check now.';
}

async function runJiraCheckNow() {
  if (notifState.checking) return;
  notifState.checking = true;
  renderNotifications();
  try {
    const res = await fetch('/api/jira/check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ force: true }),
    });
    const data = await res.json();
    if (!res.ok) showToast(data.error || 'Jira check failed');
    else if (!data.configured) {
      showToast('Cursor CLI (agent) not found. Run agent login and connect Atlassian MCP.');
    } else if (data.skippedBySchedule) {
      showToast('Jira check skipped (already ran for this time slot). Try again after the next slot.');
    } else if (data.errors?.length) {
      const detail = data.errors[0]?.error ? `: ${data.errors[0].error}` : '';
      showToast(`Jira check failed${detail}`);
    } else showToast(`Checked ${data.checkedCount} stories, ${data.staleTickets.length} updated`);
  } catch {
    showToast('Jira check failed');
  }
  notifState.checking = false;
  await fetchOverview();
  await fetchJiraStatus();
}

function setupNotificationListeners() {
  document.getElementById('notificationBellBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    notifState.open = !notifState.open;
    if (notifState.open) fetchJiraStatus();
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
    if (e.target.closest('#notifCheckNowBtn')) {
      runJiraCheckNow();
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
    });
  });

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
      if (payload.type === 'agent-state-updated') {
        robotPod?.setAgentState(payload.agentState);
        applyHookHint(payload.agentState);
      } else if (payload.type === 'workspace-updated') {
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
    openTicket: (ticketId) => {
      if (!confirmDiscardEdits()) return;
      state.previewRoadmapChild = null;
      state.activeTicketId = ticketId;
      switchView('tickets');
      renderTicketSidebar();
      renderTicketDetail();
    },
  });
  connectSseLiveReload();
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
