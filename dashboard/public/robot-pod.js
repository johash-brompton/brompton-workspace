// Agent Companion controller: one robot per live Cursor chat, bot run, or subagent helper.
// app.js feeds it agent state from /api/overview and the "agent-state-updated" event.
// Each robot has its own canvas and stage. The single controls menu moves into
// whichever robot is selected.

import { createRobotStage, restingFold, ROBOT_ACTIONS, ROBOT_STATES } from './robot-companion.js';
import { podsShown } from './robot-render-policy.js';

const VISIBLE_KEY = 'brompton-robot-pod-visible';
const LEGACY_POSITION_KEY = 'brompton-robot-pod-position';
const POSITIONS_KEY = 'brompton-robot-pod-positions';
const PRIMARY_ID = 'agent-lead';
const FALLBACK_ACCENT = '#3b82f6';
const DRAG_THRESHOLD_PX = 6;
const POD = { width: 204, height: 216, gap: 12, rowGap: 56 };
const HELPER = { width: 136, height: 144, gap: 8 };
const STATUS_LABELS = { done: 'Done', stopped: 'Stopped', error: 'Error', waiting: 'Waiting', reconnecting: 'Reconnecting' };
// A leaving robot folds up first, then the pod fades (the CSS delay matches FOLD_MS).
const FOLD_MS = 350;
const LEAVE_MS = FOLD_MS + 300;

const escapeHtml = (value = '') =>
  String(value).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);

function benchState(count) {
  const roles = [
    { id: 'lead-liaison', label: 'Lead Liaison', accent: '#3b82f6', prop: 'blueprint-cube' },
    { id: 'ba-refinement-analyst', label: 'BA Refinement Analyst', accent: '#f59e0b', prop: 'holo-clipboard' },
    { id: 'codebase-navigator', label: 'Codebase Navigator', accent: '#06b6d4', prop: 'scanner-loupe' },
    { id: 'blast-radius-auditor', label: 'Blast-Radius Auditor', accent: '#10b981', prop: 'hex-shield' },
    { id: 'wiki-cartographer', label: 'Wiki Cartographer', accent: '#a855f7', prop: 'knowledge-tome' },
    { id: 'colleague-teacher', label: 'Colleague Teacher', accent: '#14b8a6', prop: 'holo-pointer' },
  ];
  const agents = [];
  for (let i = 0; i < count; i += 1) {
    const helper = i % 2 === 1;
    agents.push({
      id: i === 0 ? PRIMARY_ID : `bench-${i}`,
      name: i === 0 ? 'Brommie' : `Bench ${i}`,
      primary: i === 0,
      parentId: helper ? agents[i - 1].id : null,
      role: roles[i % roles.length].id,
      zone: 'idle-lounge',
      activityState: i === 0 ? 'idle' : 'scanning',
      action: null,
      message: 'Bench',
      source: i === 0 ? 'fallback' : 'cursor',
      runStatus: 'idle',
    });
  }
  return { agents, roles, zones: [{ id: 'idle-lounge', label: 'Standby Dock' }], skills: [], maxAgents: 8 };
}

export function initRobotPod({ getTicketIds, openTicket, copy, toast, getTheme }) {
  const $ = (id) => document.getElementById(id);
  const layer = $('robotSquadLayer');
  const template = $('robotPodTemplate');
  if (!layer || !template) return null;

  const els = {
    toggleBtn: $('toggleRobotPodBtn'),
    toggleLabel: $('toggleRobotPodLabel'),
    countBadge: $('robotAgentCountBadge'),
    tethers: $('robotTetherLayer'),
    live: $('robotLiveStatus'),
    header: $('robotPodDragHandle'),
    name: $('robotPodName'),
    source: $('robotPodSource'),
    role: $('robotPodRole'),
    zone: $('robotPodZone'),
    status: $('robotPodStatus'),
    roster: $('robotPodRoster'),
    panel: $('robotSessionPanel'),
    timeline: $('robotTimeline'),
    chat: $('robotChat'),
    question: $('robotQuestion'),
    replyForm: $('robotReplyForm'),
    replyInput: $('robotReplyInput'),
    stopBtn: $('robotStopBtn'),
    form: $('robotSpawnForm'),
    skill: $('robotSpawnSkill'),
    ticket: $('robotSpawnTicket'),
    ticketList: $('robotSpawnTicketList'),
    model: $('robotSpawnModel'),
    shipNote: $('robotShipNote'),
    runHereBtn: $('robotRunHereBtn'),
    openCursorBtn: $('robotOpenCursorBtn'),
    authoriseBtn: $('robotAuthoriseBtn'),
    menu: $('robotControlMenu'),
    hideBtn: $('robotPodHideBtn'),
  };

  let chatSignature = '';
  let questionSignature = '';
  let modelsLoaded = false;

  const model = {
    agentState: null,
    selectedId: PRIMARY_ID,
    visible: localStorage.getItem(VISIBLE_KEY) !== 'false',
    // True while the Office tab shows its 3D scene (office-view.js): the pods stop so one renderer runs there.
    officeScene: Boolean(window.__officeSceneActive),
    menuOpen: false,
    hooksSilent: false,
    pods: new Map(),
    busy: new Set(),
    // Robots already on screen at page load stand still; later ones unfold as they arrive.
    initialRenderDone: false,
  };
  const shown = () => podsShown({ wanted: model.visible, officeSceneActive: model.officeScene });
  const motionQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

  const positions = (() => {
    try {
      const map = JSON.parse(localStorage.getItem(POSITIONS_KEY) || '{}') || {};
      const legacy = JSON.parse(localStorage.getItem(LEGACY_POSITION_KEY) || 'null');
      if (legacy && typeof legacy.left === 'number' && !map[PRIMARY_ID]) map[PRIMARY_ID] = legacy;
      return map;
    } catch {
      return {};
    }
  })();

  function savePositions() {
    const live = new Set(model.pods.keys());
    for (const id of Object.keys(positions)) if (!live.has(id) && id !== PRIMARY_ID) delete positions[id];
    localStorage.setItem(POSITIONS_KEY, JSON.stringify(positions));
  }

  const agents = () => model.agentState?.agents || [];
  const agentById = (id) => agents().find((a) => a.id === id) || null;
  const roleById = (id) => model.agentState?.roles?.find((r) => r.id === id);
  const zoneById = (id) => model.agentState?.zones?.find((z) => z.id === id);
  const selectedAgent = () => agentById(model.selectedId) || agents().find((a) => a.primary) || agents()[0] || null;
  const selectedPod = () => model.pods.get(selectedAgent()?.id);

  const statusOf = (agent) => (agent.reconnecting ? 'reconnecting' : agent.primary ? '' : agent.runStatus);

  // --- Preview mode -------------------------------------------------------

  const query = new URLSearchParams(window.location.search);
  const previewOn = query.get('robotPreview') === '1';
  const frozenPreview = query.get('robotFrozen') === '1';
  const benchCount = Math.max(0, Math.min(8, Number(query.get('robotBench') || 0) || 0));
  const statsOn = query.get('robotStats') === '1' || benchCount > 0;
  const previewCycle = [...ROBOT_ACTIONS, ...ROBOT_STATES];
  let previewIndex = 0;

  function previewAgent(agent) {
    if (!previewOn || !agent) return agent;
    const name = previewCycle[previewIndex % previewCycle.length];
    const isAction = ROBOT_ACTIONS.includes(name);
    return {
      ...agent,
      activityState: isAction ? agent.activityState || 'scanning' : name,
      action: isAction ? name : null,
      actionLabel: isAction ? 'brief.md' : '',
      message: isAction ? `Preview ${name} brief.md` : `Preview ${name}`,
    };
  }

  // --- Pod lifecycle ------------------------------------------------------

  function createPod(agent) {
    const el = template.content.firstElementChild.cloneNode(true);
    const q = (selector) => el.querySelector(selector);
    const pod = {
      id: agent.id,
      el,
      cloud: q('.robot-speech-cloud'),
      chip: q('.robot-status-chip'),
      bubble: q('.robot-bubble'),
      reply: q('.robot-reply-snippet'),
      dots: q('.robot-thinking-dots'),
      hint: q('.robot-hook-hint'),
      canvas: q('.robot-pod-canvas'),
      note: q('.robot-stage-note'),
      stage: null,
      loading: false,
      disposed: false,
      helper: Boolean(agent.parentId),
      arriving: model.initialRenderDone,
    };
    el.dataset.agentId = agent.id;
    el.classList.toggle('is-helper', pod.helper);
    layer.appendChild(el);
    bindDragSurface(pod, pod.canvas, { toggleMenuOnClick: true });
    pod.canvas.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      pod.stage?.acknowledge();
      const same = selectedAgent()?.id === pod.id;
      selectAgent(pod.id, { openMenu: same ? !model.menuOpen : true });
    });
    bindDragSurface(pod, pod.cloud, { toggleMenuOnClick: false });
    pod.bubble.addEventListener('click', (event) => {
      const link = event.target.closest('[data-open-ticket]');
      if (link) openTicket(link.getAttribute('data-open-ticket'));
    });
    if (typeof ResizeObserver !== 'undefined') {
      pod.observer = new ResizeObserver(() => placeBubble(pod));
      pod.observer.observe(pod.cloud);
    }
    model.pods.set(agent.id, pod);
    if (shown()) ensureStage(pod);
    return pod;
  }

  async function ensureStage(pod) {
    if (pod.stage || pod.loading || pod.disposed) return;
    pod.loading = true;
    const agent = agentById(pod.id);
    const role = roleById(agent?.role);
    const stage = await createRobotStage(pod.canvas, {
      theme: getTheme(),
      accent: role?.accent || FALLBACK_ACCENT,
      prop: role?.prop,
      frozen: frozenPreview,
      detail: pod.helper ? 'simple' : 'full',
      presentation: { selected: pod.id === model.selectedId, helper: pod.helper },
    });
    pod.loading = false;
    if (pod.disposed) {
      stage.dispose();
      return;
    }
    pod.stage = stage;
    if (pod.arriving) stage.setFold(1, { instant: true });
    if (stage.mode === '2d') {
      pod.note.textContent = 'Flat mode: the 3D library could not load.';
      pod.note.classList.remove('hidden');
    }
    stage.setVisible(shown());
    syncStage(pod);
  }

  /**
   * Takes the pod out of the squad at once, so layout and tethers never see it again,
   * then lets the robot fold up and fade before its stage is disposed.
   */
  function removePod(pod) {
    pod.disposed = true;
    if (els.menu.parentElement === pod.el) {
      setMenu(false);
      layer.appendChild(els.menu);
    }
    pod.observer?.disconnect();
    model.pods.delete(pod.id);
    const finish = () => {
      pod.stage?.dispose();
      pod.el.remove();
    };
    if (!pod.stage || !shown() || motionQuery?.matches) {
      finish();
      return;
    }
    pod.stage.setFold(1);
    pod.el.classList.add('is-leaving');
    pod.el.setAttribute('aria-hidden', 'true');
    setTimeout(finish, LEAVE_MS);
  }

  function syncStage(pod) {
    const agent = previewAgent(agentById(pod.id));
    if (!agent || !pod.stage) return;
    const role = roleById(agent.role);
    pod.stage.setAgent({
      accent: role?.accent,
      prop: previewOn ? 'blueprint-cube' : role?.prop,
      activityState: agent.activityState,
      action: agent.action,
      actionLabel: agent.actionLabel,
      status: agent.reconnecting ? 'reconnecting' : agent.runStatus || '',
    });
    pod.stage.setFold(restingFold(agent));
    pod.stage.setPresentation?.({
      selected: agent.id === (selectedAgent()?.id || model.selectedId),
      helper: Boolean(agent.parentId),
    });
  }

  // --- Layout -------------------------------------------------------------

  function clampPosition(pod, left, top) {
    const width = pod.el.offsetWidth || (pod.helper ? HELPER.width : POD.width);
    const height = pod.el.offsetHeight || (pod.helper ? HELPER.height : POD.height);
    return {
      left: Math.min(Math.max(8, left), Math.max(8, window.innerWidth - width - 8)),
      top: Math.min(Math.max(44, top), Math.max(44, window.innerHeight - height - 8)),
    };
  }

  function placePod(pod, left, top) {
    const next = clampPosition(pod, left, top);
    pod.el.style.left = `${next.left}px`;
    pod.el.style.top = `${next.top}px`;
    pod.el.style.right = 'auto';
    pod.el.style.bottom = 'auto';
    return next;
  }

  function rectsOverlap(a, b) {
    const pad = 8;
    return a.left < b.right + pad && b.left < a.right + pad && a.top < b.bottom + pad && b.top < a.bottom + pad;
  }

  function podBox(pod, left, top) {
    const width = pod.el.offsetWidth || (pod.helper ? HELPER.width : POD.width);
    const height = pod.el.offsetHeight || (pod.helper ? HELPER.height : POD.height);
    return { left, top, right: left + width, bottom: top + height };
  }

  function dockOrigin(col, row) {
    return {
      left: window.innerWidth - 24 - POD.width - col * (POD.width + POD.gap),
      top: window.innerHeight - 18 - POD.height - row * (POD.height + POD.rowGap),
    };
  }

  /** First bottom-right dock cell that does not cover a robot already placed. */
  function freeDockSlot(pod, occupied) {
    const perRow = Math.max(1, Math.floor((window.innerWidth - 48) / (POD.width + POD.gap)));
    for (let slot = 0; slot < perRow * 8; slot += 1) {
      const origin = dockOrigin(slot % perRow, Math.floor(slot / perRow));
      const clamped = clampPosition(pod, origin.left, origin.top);
      if (!occupied.some((other) => rectsOverlap(podBox(pod, clamped.left, clamped.top), other))) return clamped;
    }
    const fallback = dockOrigin(0, 8);
    return clampPosition(pod, fallback.left, fallback.top);
  }

  /**
   * Places saved leads first (Brommie last). A saved Brommie spot that covers another
   * robot is given up, and each unsaved lead is pinned to a free dock cell so later
   * squad changes do not slide robots that are already on screen.
   */
  function layoutPods() {
    const leads = agents().filter((agent) => !agent.parentId);
    const ordered = [
      ...leads.filter((agent) => agent.id !== PRIMARY_ID),
      ...leads.filter((agent) => agent.id === PRIMARY_ID),
    ];
    const occupied = [];
    const unsaved = [];
    for (const agent of ordered) {
      const pod = model.pods.get(agent.id);
      if (!pod) continue;
      const saved = positions[agent.id];
      if (!(saved && typeof saved.left === 'number')) {
        unsaved.push(pod);
        continue;
      }
      const placed = placePod(pod, saved.left, saved.top);
      const box = podBox(pod, placed.left, placed.top);
      if (agent.id === PRIMARY_ID && occupied.some((other) => rectsOverlap(box, other))) {
        unsaved.push(pod);
        continue;
      }
      occupied.push(box);
    }
    let pinned = false;
    for (const pod of unsaved) {
      const origin = freeDockSlot(pod, occupied);
      const placed = placePod(pod, origin.left, origin.top);
      positions[pod.id] = { left: placed.left, top: placed.top };
      occupied.push(podBox(pod, placed.left, placed.top));
      pinned = true;
    }
    if (pinned) savePositions();
    const helperIndex = new Map();
    for (const agent of agents().filter((item) => item.parentId)) {
      const pod = model.pods.get(agent.id);
      if (!pod) continue;
      const saved = positions[agent.id];
      if (saved && typeof saved.left === 'number') {
        placePod(pod, saved.left, saved.top);
        continue;
      }
      const parent = model.pods.get(agent.parentId);
      const k = helperIndex.get(agent.parentId) || 0;
      helperIndex.set(agent.parentId, k + 1);
      if (parent) {
        const rect = parent.el.getBoundingClientRect();
        placePod(pod, rect.left - (HELPER.width + HELPER.gap) * (k + 1), rect.bottom - HELPER.height);
      } else {
        placePod(pod, window.innerWidth - 24 - HELPER.width, window.innerHeight - 18 - HELPER.height);
      }
    }
    pointNeighbours();
    drawTethers();
  }

  /** Tells each robot which side its nearest other robot is on, for the idle glance. */
  function pointNeighbours() {
    const centres = [...model.pods.values()].map((pod) => {
      const left = parseFloat(pod.el.style.left) || 0;
      const top = parseFloat(pod.el.style.top) || 0;
      const width = pod.el.offsetWidth || (pod.helper ? HELPER.width : POD.width);
      const height = pod.el.offsetHeight || (pod.helper ? HELPER.height : POD.height);
      return { pod, x: left + width / 2, y: top + height / 2 };
    });
    for (const me of centres) {
      let nearest = null;
      for (const other of centres) {
        if (other === me) continue;
        const distance = Math.hypot(other.x - me.x, other.y - me.y);
        if (!nearest || distance < nearest.distance) nearest = { distance, dx: other.x - me.x };
      }
      me.pod.stage?.setNeighbour(nearest ? nearest.dx : 0);
    }
  }

  function drawTethers() {
    if (!els.tethers) return;
    const lines = [];
    for (const agent of agents()) {
      if (!agent.parentId) continue;
      const child = model.pods.get(agent.id);
      const parent = model.pods.get(agent.parentId);
      if (!child || !parent) continue;
      const a = child.el.getBoundingClientRect();
      const b = parent.el.getBoundingClientRect();
      const accent = roleById(agent.role)?.accent || FALLBACK_ACCENT;
      lines.push(
        `<line x1="${a.left + a.width / 2}" y1="${a.top + a.height * 0.6}" x2="${b.left + b.width / 2}" y2="${b.top + b.height * 0.6}" stroke="${escapeHtml(accent)}" />`
      );
    }
    els.tethers.innerHTML = lines.join('');
  }

  function placeBubble(pod) {
    const cloud = pod.cloud;
    if (!cloud) return;
    const podRect = pod.el.getBoundingClientRect();
    const cloudHeight = cloud.offsetHeight || 48;
    cloud.classList.toggle('bubble-below', podRect.top < cloudHeight + 36);
    cloud.style.setProperty('--bubble-shift', '0px');
    const rect = cloud.getBoundingClientRect();
    let shift = 0;
    if (rect.left < 8) shift = 8 - rect.left;
    else if (rect.right > window.innerWidth - 8) shift = window.innerWidth - 8 - rect.right;
    if (shift) cloud.style.setProperty('--bubble-shift', `${Math.round(shift)}px`);
  }

  /** Aligns the control menu so it never overflows the left or top edge of the viewport. */
  function alignMenu() {
    if (!model.menuOpen) return;
    els.menu.classList.remove('menu-right', 'menu-down');
    const rect = els.menu.getBoundingClientRect();
    if (rect.left < 8) els.menu.classList.add('menu-right');
    if (rect.top < 8) els.menu.classList.add('menu-down');
  }

  /** Opens or closes the controls popover. Closing also folds away the Start a run form. */
  function setMenu(open) {
    const wasOpen = model.menuOpen;
    model.menuOpen = Boolean(open) && shown();
    const host = selectedPod();
    if (model.menuOpen && host && els.menu.parentElement !== host.el) host.el.appendChild(els.menu);
    els.menu.classList.toggle('hidden', !model.menuOpen);
    for (const pod of model.pods.values()) {
      pod.el.classList.toggle('menu-open', model.menuOpen && pod === host);
      pod.canvas?.setAttribute('aria-expanded', String(model.menuOpen && pod === host));
    }
    els.menu.classList.toggle('has-session', model.menuOpen && !els.panel.classList.contains('hidden'));
    if (!model.menuOpen) {
      els.form.classList.add('hidden');
      resetShipPrompt();
      const trigger = model.menuTrigger;
      model.menuTrigger = null;
      if (wasOpen && trigger?.isConnected) trigger.focus();
      return;
    }
    alignMenu();
    if (!wasOpen) {
      model.menuTrigger = document.activeElement;
      queueMicrotask(() => $('robotWaveBtn')?.focus());
    }
  }

  // --- Rendering ----------------------------------------------------------

  function latestReply(agent) {
    if (agent.source !== 'bot') return '';
    const messages = agent.messages || [];
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      const text = messages[i].role === 'assistant' ? String(messages[i].text || '').replace(/\s+/g, ' ').trim() : '';
      if (text) return text.slice(0, 420);
    }
    return '';
  }

  function renderBubble(pod, agent) {
    const shown = previewAgent(agent);
    const message = escapeHtml(shown.message || 'Standing by.');
    pod.bubble.title = shown.message || '';
    if (!shown.ticketId) {
      pod.bubble.innerHTML = message;
    } else {
      const ticket = escapeHtml(shown.ticketId);
      const link = `<button type="button" class="robot-ticket-link" data-open-ticket="${ticket}">${ticket}</button>`;
      pod.bubble.innerHTML = message.includes(ticket) ? message.split(ticket).join(link) : `${message} · ${link}`;
    }
    const status = statusOf(shown);
    pod.chip.textContent = STATUS_LABELS[status] || '';
    pod.chip.dataset.status = status || '';
    pod.chip.classList.toggle('hidden', !STATUS_LABELS[status]);
    const reply = latestReply(shown);
    pod.reply.textContent = reply;
    pod.reply.classList.toggle('hidden', !reply);
    pod.dots.classList.toggle('hidden', shown.action !== 'thinking');
    pod.hint.classList.toggle('hidden', !(agent.primary && model.hooksSilent));
    requestAnimationFrame(() => placeBubble(pod));
  }

  function renderPod(pod, agent) {
    const role = roleById(agent.role);
    pod.el.style.setProperty('--robot-accent', role?.accent || FALLBACK_ACCENT);
    pod.el.classList.toggle('hidden', !shown());
    pod.el.classList.toggle('is-selected', agent.id === selectedAgent()?.id);
    pod.el.classList.toggle('hooks-silent', Boolean(agent.primary && model.hooksSilent));
    const working = agent.activityState !== 'idle' || agent.runStatus === 'running' || agent.runStatus === 'waiting';
    pod.el.classList.toggle('is-working', working);
    pod.canvas.setAttribute('aria-label', `${agent.name}: ${agent.message || 'Standing by'}`);
    pod.canvas.setAttribute('aria-expanded', String(model.menuOpen && agent.id === selectedAgent()?.id));
    renderBubble(pod, agent);
    syncStage(pod);
  }

  function renderRoster(list) {
    const chips = list
      .map((agent) => {
        const role = roleById(agent.role);
        const active = agent.id === selectedAgent()?.id;
        const remove = agent.primary
          ? ''
          : `<button type="button" class="robot-chip-remove" data-remove-agent="${escapeHtml(agent.id)}" aria-label="Remove ${escapeHtml(agent.name)}" title="Remove agent">&times;</button>`;
        return `<span class="robot-chip-wrap"><button type="button" class="robot-chip ${active ? 'active' : ''}" role="tab" aria-selected="${active}" data-select-agent="${escapeHtml(agent.id)}" style="--robot-accent:${escapeHtml(role?.accent || FALLBACK_ACCENT)}" title="${escapeHtml(agent.message || '')}">
          <span class="robot-chip-dot"></span>${escapeHtml(agent.name)}</button>${remove}</span>`;
      })
      .join('');
    const full = list.filter((agent) => !agent.primary).length >= (model.agentState?.maxAgents || 8);
    els.roster.innerHTML = `${chips}<button type="button" class="robot-chip robot-chip-add" id="robotAddAgentBtn" ${full ? 'disabled title="Too many live sessions"' : ''}>+ Start a run</button>`;
  }

  function sourceLabel(agent) {
    if (agent.parentId) return 'Helper';
    if (agent.source === 'bot') return 'Bot';
    if (agent.source === 'cursor') return 'Cursor';
    return 'Standby';
  }

  function renderTimeline(agent) {
    const steps = agent.timeline || [];
    els.timeline.innerHTML = steps.map((step) => `<li>${escapeHtml(step.label || '')}</li>`).join('');
  }

  function renderChat(agent) {
    const show = agent.source === 'bot';
    els.chat.classList.toggle('hidden', !show);
    if (!show) return;
    const signature = `${agent.id}\n${(agent.messages || []).map((message) => `${message.role}:${message.text}`).join('\n')}`;
    if (signature === chatSignature) return;
    chatSignature = signature;
    els.chat.innerHTML = (agent.messages || [])
      .filter((message) => message.text)
      .map(
        (message) =>
          `<div class="robot-chat-line ${message.role === 'user' ? 'user' : 'assistant'}">${escapeHtml(message.text)}</div>`
      )
      .join('');
    els.chat.scrollTop = els.chat.scrollHeight;
  }

  function renderQuestion(agent) {
    const question = agent.pendingQuestion;
    const signature = question
      ? `${agent.id}|${question.question}|${(question.options || []).map((opt) => `${opt.id}:${opt.label}`).join('|')}`
      : agent.id;
    els.question.classList.toggle('hidden', !question);
    if (signature === questionSignature) return;
    questionSignature = signature;
    if (!question) {
      els.question.innerHTML = '';
      return;
    }
    const options = (question.options || [])
      .map(
        (opt) =>
          `<button type="button" class="btn btn-secondary btn-xs" data-option-id="${escapeHtml(opt.id)}" data-answer="${escapeHtml(opt.label)}">${escapeHtml(opt.label)}</button>`
      )
      .join('');
    els.question.innerHTML = `<p>${escapeHtml(question.question)}</p><div class="robot-question-options">${options}</div>`;
  }

  function renderMenu(agent) {
    const role = roleById(agent.role);
    const zone = zoneById(agent.zone);
    els.menu.style.setProperty('--robot-accent', role?.accent || FALLBACK_ACCENT);
    els.name.textContent = agent.name;
    els.source.textContent = sourceLabel(agent);
    els.role.textContent = role?.label || agent.role;
    els.zone.textContent = zone?.label || agent.zone;
    els.zone.title = zone?.description || '';
    const status = statusOf(agent);
    els.status.textContent = STATUS_LABELS[status] || '';
    els.status.dataset.status = status || '';
    els.status.classList.toggle('hidden', !STATUS_LABELS[status]);
    els.hideBtn.classList.toggle('hidden', Boolean(agent.primary));
    const showStop = agent.source === 'bot' && agent.runStatus === 'running';
    els.stopBtn.classList.toggle('hidden', !showStop);
    const question = agent.pendingQuestion;
    const needsFreeText = !question || question.malformed || !(question.options || []).length;
    const showReply = agent.source === 'bot' && agent.runStatus !== 'running' && Boolean(agent.chatId) && needsFreeText;
    els.replyForm.classList.toggle('hidden', !showReply);
    renderTimeline(agent);
    renderChat(agent);
    renderQuestion(agent);
    const showPanel = Boolean((agent.timeline || []).length) || agent.source === 'bot';
    els.panel.classList.toggle('hidden', !showPanel);
    els.menu.classList.toggle('has-session', showPanel && model.menuOpen);
  }

  /** The first new lead inherits Brommie's on-screen spot when the standby robot leaves. */
  function claimDepartingSpot(list, liveIds) {
    if (!model.pods.has(PRIMARY_ID) || liveIds.has(PRIMARY_ID)) return false;
    const incoming = list.find(
      (agent) =>
        !agent.parentId &&
        !model.pods.has(agent.id) &&
        !(positions[agent.id] && typeof positions[agent.id].left === 'number')
    );
    if (!incoming) return false;
    const pod = model.pods.get(PRIMARY_ID);
    const left = parseFloat(pod.el.style.left);
    const top = parseFloat(pod.el.style.top);
    if (Number.isFinite(left) && Number.isFinite(top)) {
      positions[incoming.id] = { left, top };
      return true;
    }
    const rect = pod.el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;
    positions[incoming.id] = { left: rect.left, top: rect.top };
    return true;
  }

  function render() {
    const state = model.agentState;
    if (!state) return;
    const list = agents();
    const ids = new Set(list.map((agent) => agent.id));
    const handedOff = claimDepartingSpot(list, ids);
    let removed = false;
    for (const pod of [...model.pods.values()]) {
      if (!ids.has(pod.id)) {
        removePod(pod);
        removed = true;
      }
    }
    for (const agent of list) {
      const pod = model.pods.get(agent.id);
      if (!pod) createPod(agent);
      else if (pod.helper !== Boolean(agent.parentId)) {
        pod.helper = Boolean(agent.parentId);
        pod.el.classList.toggle('is-helper', pod.helper);
      }
    }
    model.initialRenderDone = true;
    const agent = selectedAgent();
    if (!agent) {
      if (handedOff || removed) savePositions();
      return;
    }
    model.selectedId = agent.id;
    for (const item of list) renderPod(model.pods.get(item.id), item);
    layoutPods();
    if (handedOff || removed) savePositions();
    renderMenu(agent);
    if (model.menuOpen) setMenu(true);
    renderRoster(list);
    els.countBadge.textContent = String(list.filter((item) => !item.primary).length || list.length);
    const liveSig = `${agent.id}|${statusOf(agent)}|${agent.action || ''}|${agent.message || ''}`;
    if (els.live && liveSig !== model.liveSignature) {
      model.liveSignature = liveSig;
      const label = STATUS_LABELS[statusOf(agent)] || 'Standing by';
      els.live.textContent = `${agent.name}. ${label}. ${agent.message || ''}`;
    }
  }

  function selectAgent(id, { openMenu = model.menuOpen } = {}) {
    if (!agentById(id)) return;
    model.selectedId = id;
    chatSignature = '';
    questionSignature = '';
    render();
    setMenu(openMenu);
  }

  function applyVisibility() {
    const on = shown();
    layer.classList.toggle('hidden', !on);
    els.toggleBtn.setAttribute('aria-pressed', String(model.visible));
    els.toggleLabel.textContent = model.visible ? 'Agent Bot' : 'Spawn Bot';
    localStorage.setItem(VISIBLE_KEY, String(model.visible));
    if (!on) setMenu(false);
    for (const pod of model.pods.values()) {
      pod.el.classList.toggle('hidden', !on);
      if (on) ensureStage(pod).then(() => pod.stage?.setVisible(true));
      else pod.stage?.setVisible(false);
    }
    if (on) layoutPods();
  }

  // --- Server calls -------------------------------------------------------

  async function api(path, options = {}) {
    const res = await fetch(path, {
      headers: { 'Content-Type': 'application/json' },
      ...options,
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data.error || 'Agent request failed');
      err.data = data;
      throw err;
    }
    return data;
  }

  /** Runs one click handler at a time per key and disables its buttons meanwhile. */
  async function guarded(key, buttons, fn) {
    if (model.busy.has(key)) return;
    model.busy.add(key);
    const list = buttons.filter(Boolean);
    for (const button of list) button.disabled = true;
    try {
      await fn();
    } catch (err) {
      toast(err.message);
    } finally {
      model.busy.delete(key);
      for (const button of list) button.disabled = false;
    }
  }

  async function refreshAgents() {
    try {
      const res = await fetch('/api/agents');
      if (!res.ok) throw new Error(String(res.status));
      model.agentState = await res.json();
      render();
      return true;
    } catch {
      return false;
    }
  }

  async function loadModels() {
    if (modelsLoaded || !els.model) return;
    try {
      const data = await api('/api/models');
      const fallback = data.defaultModel ? `Default (${data.defaultModel})` : 'Default (Cursor CLI)';
      els.model.innerHTML = [`<option value="">${escapeHtml(fallback)}</option>`]
        .concat((data.models || []).map((m) => `<option value="${escapeHtml(m.id)}">${escapeHtml(m.label || m.id)}</option>`))
        .join('');
      modelsLoaded = (data.models || []).length > 0;
    } catch {
      // The default option still works.
    }
  }

  async function sendToRun(agent, body) {
    const payload = { ...body };
    if (agent.runMode === 'ship') {
      const ok = window.confirm(`Authorise code changes for ${agent.ticketId} again? Commit and push stay blocked.`);
      if (!ok) return;
      const grant = await api('/api/runs/authorise', { method: 'POST', body: { ticketId: agent.ticketId } });
      payload.grantId = grant.grantId;
    }
    await api(`/api/runs/${agent.id}/message`, { method: 'POST', body: payload });
  }

  // --- Spawn form ---------------------------------------------------------

  function renderSpawnOptions() {
    const state = model.agentState;
    if (!state) return;
    const previousSkill = els.skill.value;
    els.skill.innerHTML = state.skills
      .map((s) => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.slash)}</option>`)
      .join('');
    if (previousSkill) els.skill.value = previousSkill;
    els.ticketList.innerHTML = (getTicketIds() || []).map((id) => `<option value="${escapeHtml(id)}"></option>`).join('');
    loadModels();
  }

  function resetShipPrompt() {
    els.shipNote.classList.add('hidden');
    els.authoriseBtn.classList.add('hidden');
    els.runHereBtn.classList.remove('hidden');
  }

  function commandFromForm() {
    const skill = model.agentState?.skills?.find((item) => item.id === els.skill.value);
    if (!skill) throw new Error('Pick a task.');
    const ticket = els.ticket.value.trim().toUpperCase();
    if (ticket && !/^BS-\d+$/.test(ticket)) throw new Error('Ticket ID must match BS-<number>.');
    if (skill.needsTicket && !ticket) throw new Error('That task needs a ticket ID like BS-3799.');
    const command = String(skill.promptTemplate || skill.slash)
      .replace(/\{\{TICKET_ID\}\}/g, ticket)
      .replace(/\s+/g, ' ')
      .trim();
    return { skill, ticket, command };
  }

  function openInCursor(command) {
    const link = `cursor://anysphere.cursor-deeplink/prompt?text=${encodeURIComponent(command)}`;
    const frame = document.createElement('iframe');
    frame.setAttribute('aria-hidden', 'true');
    frame.style.display = 'none';
    frame.src = link;
    document.body.appendChild(frame);
    setTimeout(() => frame.remove(), 2000);
  }

  async function startRun(authoriseShip) {
    const { skill, ticket } = commandFromForm();
    if (skill.runMode === 'ship' && !authoriseShip) {
      els.shipNote.textContent = `Authorise code changes for ${ticket} before this run edits product code. Commit and push stay blocked.`;
      els.shipNote.classList.remove('hidden');
      els.authoriseBtn.classList.remove('hidden');
      els.runHereBtn.classList.add('hidden');
      return;
    }
    const grant = skill.runMode === 'ship' ? await api('/api/runs/authorise', { method: 'POST', body: { ticketId: ticket } }) : null;
    const data = await api('/api/runs', {
      method: 'POST',
      body: { skillId: skill.id, ticketId: ticket, grantId: grant?.grantId, model: els.model?.value || undefined },
    });
    model.agentState = data.agentState;
    model.selectedId = data.run.id;
    els.form.classList.add('hidden');
    els.ticket.value = '';
    resetShipPrompt();
    render();
    toast(`Started ${data.slashCommand}`);
  }

  // --- Events -------------------------------------------------------------

  // The Office tab says when its 3D scene is on screen (office-view.js): the pods stop and hide there.
  window.addEventListener('office-scene-state', (event) => {
    const active = Boolean(event.detail?.active);
    if (active === model.officeScene) return;
    model.officeScene = active;
    applyVisibility();
  });
  els.toggleBtn.addEventListener('click', () => {
    model.visible = !model.visible;
    applyVisibility();
  });
  /** Removes one run. Brommie has no close button; the top-bar toggle still hides the whole squad. */
  function closeAgent(id, button) {
    const agent = agentById(id);
    if (!agent || agent.primary) return;
    if (agent.runStatus === 'running' && !window.confirm(`Close ${agent.name}? This stops the run.`)) return;
    guarded(`remove:${id}`, [button].filter(Boolean), () => api(`/api/runs/${id}`, { method: 'DELETE' }));
  }

  els.hideBtn.addEventListener('click', () => {
    const agent = selectedAgent();
    if (agent) closeAgent(agent.id, els.hideBtn);
  });
  // Click outside every robot and the menu, or press Esc, to close the menu.
  // composedPath() is read at dispatch time, so re-rendered (detached) chips still count as inside.
  document.addEventListener('pointerdown', (event) => {
    if (!model.menuOpen) return;
    const inside = event.composedPath().some((node) => node === els.menu || node?.classList?.contains?.('robot-companion-overlay'));
    if (!inside) setMenu(false);
  });
  // Capture phase, so the editor's own Esc handler does not also cancel an edit.
  window.addEventListener(
    'keydown',
    (event) => {
      if (event.key !== 'Escape' || !model.menuOpen) return;
      event.stopPropagation();
      event.preventDefault();
      setMenu(false);
    },
    true
  );
  $('robotWaveBtn').addEventListener('click', () => selectedPod()?.stage?.wave());
  $('robotIdleBtn').addEventListener('click', (event) => {
    const agent = selectedAgent();
    if (!agent) return;
    guarded(`idle:${agent.id}`, [event.currentTarget], async () => {
      if (agent.primary || agent.source === 'fallback') await api('/api/fallback/clear', { method: 'POST', body: {} });
      else await api(`/api/runs/${agent.id}/park`, { method: 'POST', body: {} });
    });
  });
  els.stopBtn.addEventListener('click', () => {
    const agent = selectedAgent();
    if (!agent || agent.source !== 'bot') return;
    guarded(`stop:${agent.id}`, [els.stopBtn], () => api(`/api/runs/${agent.id}/stop`, { method: 'POST', body: {} }));
  });
  $('robotCopyCmdBtn').addEventListener('click', () => {
    const agent = selectedAgent();
    if (!agent?.slashCommand) {
      toast('This agent has no task command yet. Use + Start a run to give it one.');
      return;
    }
    copy(agent.slashCommand, `Copied "${agent.slashCommand}" for Agent Chat`);
  });

  els.roster.addEventListener('click', (event) => {
    const removeBtn = event.target.closest('[data-remove-agent]');
    if (removeBtn) {
      event.stopPropagation();
      closeAgent(removeBtn.getAttribute('data-remove-agent'), removeBtn);
      return;
    }
    if (event.target.closest('#robotAddAgentBtn')) {
      renderSpawnOptions();
      els.form.classList.toggle('hidden');
      return;
    }
    const chip = event.target.closest('[data-select-agent]');
    if (chip) {
      const id = chip.getAttribute('data-select-agent');
      selectAgent(id, { openMenu: true });
      model.pods.get(id)?.stage?.wave();
    }
  });

  $('robotSpawnCancelBtn').addEventListener('click', () => {
    els.form.classList.add('hidden');
    resetShipPrompt();
  });
  els.skill.addEventListener('change', resetShipPrompt);

  const spawnButtons = [els.runHereBtn, els.authoriseBtn, els.openCursorBtn];
  els.runHereBtn.addEventListener('click', () => guarded('spawn', spawnButtons, () => startRun(false)));
  els.authoriseBtn.addEventListener('click', () => guarded('spawn', spawnButtons, () => startRun(true)));
  els.openCursorBtn.addEventListener('click', () =>
    guarded('spawn', spawnButtons, async () => {
      const { command } = commandFromForm();
      openInCursor(command);
      await copy(command, 'Filled the command in Cursor. It is also on your clipboard if Cursor did not open.');
    })
  );

  els.question.addEventListener('click', (event) => {
    const button = event.target.closest('[data-answer]');
    if (!button) return;
    const agent = selectedAgent();
    if (!agent || agent.source !== 'bot') return;
    const optionButtons = [...els.question.querySelectorAll('button')];
    guarded(`answer:${agent.id}`, optionButtons, () =>
      sendToRun(agent, { text: button.getAttribute('data-answer'), optionId: button.getAttribute('data-option-id') })
    );
  });
  els.replyForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const agent = selectedAgent();
    const text = els.replyInput.value.trim();
    if (!agent || agent.source !== 'bot' || !text) return;
    const sendBtn = els.replyForm.querySelector('button[type="submit"]');
    guarded(`reply:${agent.id}`, [sendBtn, els.replyInput], async () => {
      await sendToRun(agent, { text });
      els.replyInput.value = '';
    });
  });

  // --- Dragging (robot canvas, speech bubble, and the menu header) ---------

  window.addEventListener('resize', () => {
    layoutPods();
    alignMenu();
    for (const pod of model.pods.values()) placeBubble(pod);
  });

  /**
   * Binds drag, click, and spin gestures to one surface of a robot.
   * - Dragging (>= 6px) moves that robot and feeds velocity into its 3D banking spring.
   * - Clicking (< 6px on the canvas) selects the robot, waves, and toggles the menu.
   * - Shift+drag or right-drag on the canvas spins the robot in place.
   */
  function bindDragSurface(podOrGetter, surfaceEl, { toggleMenuOnClick = false } = {}) {
    if (!surfaceEl) return;
    const podFor = typeof podOrGetter === 'function' ? podOrGetter : () => podOrGetter;
    if (toggleMenuOnClick) surfaceEl.addEventListener('contextmenu', (e) => e.preventDefault());
    surfaceEl.addEventListener('pointerdown', (event) => {
      const pod = podFor();
      if (!pod) return;
      const isRightClickSpin = toggleMenuOnClick && event.button === 2;
      if (event.button !== undefined && event.button !== 0 && !isRightClickSpin) return;
      if (event.target.closest('button, a, input, select, textarea')) return;

      const startX = event.clientX;
      const startY = event.clientY;
      let lastX = startX;
      let lastY = startY;
      const rect = pod.el.getBoundingClientRect();
      const offsetX = startX - rect.left;
      const offsetY = startY - rect.top;
      const spinMode = toggleMenuOnClick && (event.shiftKey || isRightClickSpin);
      let dragConfirmed = false;

      surfaceEl.setPointerCapture?.(event.pointerId);

      const move = (e) => {
        const dxTotal = e.clientX - startX;
        const dyTotal = e.clientY - startY;
        const stepX = e.clientX - lastX;
        const stepY = e.clientY - lastY;
        lastX = e.clientX;
        lastY = e.clientY;
        if (!dragConfirmed && Math.hypot(dxTotal, dyTotal) >= DRAG_THRESHOLD_PX) {
          dragConfirmed = true;
          if (!spinMode) pod.el.classList.add('is-dragging');
        }
        if (!dragConfirmed) return;
        if (spinMode) {
          pod.stage?.spinBy(stepX);
        } else {
          positions[pod.id] = placePod(pod, e.clientX - offsetX, e.clientY - offsetY);
          pod.stage?.setDragMotion({ dragging: true, vx: stepX, vy: stepY });
          layoutPods();
          alignMenu();
          placeBubble(pod);
        }
      };

      const finish = () => {
        surfaceEl.removeEventListener('pointermove', move);
        surfaceEl.removeEventListener('pointerup', finish);
        surfaceEl.removeEventListener('pointercancel', finish);
        pod.el.classList.remove('is-dragging');
        pod.stage?.endSpin?.();
        pod.stage?.setDragMotion({ dragging: false, vx: 0, vy: 0 });
        if (dragConfirmed && !spinMode) {
          savePositions();
          alignMenu();
        } else if (!dragConfirmed && toggleMenuOnClick && !isRightClickSpin) {
          pod.stage?.acknowledge();
          const same = selectedAgent()?.id === pod.id;
          selectAgent(pod.id, { openMenu: same ? !model.menuOpen : true });
        }
      };

      surfaceEl.addEventListener('pointermove', move);
      surfaceEl.addEventListener('pointerup', finish);
      surfaceEl.addEventListener('pointercancel', finish);
    });
  }

  bindDragSurface(() => selectedPod(), els.header, { toggleMenuOnClick: false });

  if (previewOn) {
    const showPreview = () => {
      for (const pod of model.pods.values()) {
        pod.note.textContent = `Preview: ${previewCycle[previewIndex]}`;
        pod.note.classList.remove('hidden');
        syncStage(pod);
        const agent = agentById(pod.id);
        if (agent) renderBubble(pod, agent);
      }
    };
    const previewTimer = window.setInterval(() => {
      previewIndex = (previewIndex + 1) % previewCycle.length;
      showPreview();
    }, 4000);
    window.__setRobotPreview = (name) => {
      const index = previewCycle.indexOf(name);
      if (index < 0) return;
      window.clearInterval(previewTimer);
      previewIndex = index;
      showPreview();
    };
  }

  if (benchCount > 0) {
    model.visible = true;
    model.agentState = benchState(benchCount);
  }
  applyVisibility();
  if (benchCount > 0) render();
  if (statsOn) {
    window.__brommieStats = () =>
      [...model.pods.values()].map((pod) => ({ id: pod.id, helper: pod.helper, ...(pod.stage?.getStats?.() || { mode: 'loading' }) }));
  }

  (async () => {
    for (let attempt = 0; attempt < 6 && !model.agentState; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 2500 * (attempt + 1)));
      if (!model.agentState) await refreshAgents();
    }
  })();

  return {
    refreshAgents: () => (benchCount > 0 ? Promise.resolve(false) : refreshAgents()),
    setAgentState(next) {
      if (benchCount > 0 || !next) return;
      model.agentState = next;
      render();
      if (!els.form.classList.contains('hidden')) renderSpawnOptions();
    },
    setHooksSilent(silent) {
      model.hooksSilent = Boolean(silent);
      const primary = model.pods.get(PRIMARY_ID);
      const agent = agentById(PRIMARY_ID);
      if (primary && agent) renderPod(primary, agent);
    },
    setTheme(theme) {
      for (const pod of model.pods.values()) pod.stage?.setTheme(theme);
    },
    /** Selects an agent and opens its menu, for a click on its Brommie in the Office. */
    openAgent(id) {
      if (benchCount > 0 || !id) return;
      selectAgent(id, { openMenu: true });
    },
  };
}
