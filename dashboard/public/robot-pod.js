// Agent Companion Pod controller: shows the 3D robot, the live "what is the agent doing" bubble,
// the squad roster, and the "+ Add Agent" dispatcher. app.js feeds it agent state from /api/overview
// and from the "agent-state-updated" server event, so the pod never polls.

import { createRobotStage } from './robot-companion.js';

const VISIBLE_KEY = 'brompton-robot-pod-visible';
const POSITION_KEY = 'brompton-robot-pod-position';
const FALLBACK_ACCENT = '#3b82f6';
const DRAG_THRESHOLD_PX = 6;

const escapeHtml = (value = '') =>
  String(value).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);

export function initRobotPod({ getTicketIds, openTicket, copy, toast, getTheme }) {
  const $ = (id) => document.getElementById(id);
  const pod = $('robotCompanionPod');
  if (!pod) return null;

  const els = {
    toggleBtn: $('toggleRobotPodBtn'),
    toggleLabel: $('toggleRobotPodLabel'),
    countBadge: $('robotAgentCountBadge'),
    header: $('robotPodDragHandle'),
    speechCloud: $('robotSpeechCloud'),
    name: $('robotPodName'),
    role: $('robotPodRole'),
    zone: $('robotPodZone'),
    stateText: $('robotPodState'),
    bubble: $('robotPodBubble'),
    canvas: $('robotPodCanvas'),
    note: $('robotStageNote'),
    roster: $('robotPodRoster'),
    form: $('robotSpawnForm'),
    skill: $('robotSpawnSkill'),
    ticket: $('robotSpawnTicket'),
    ticketList: $('robotSpawnTicketList'),
    role_select: $('robotSpawnRole'),
    menu: $('robotControlMenu'),
  };

  const model = {
    agentState: null,
    selectedId: 'agent-lead',
    visible: localStorage.getItem(VISIBLE_KEY) !== 'false',
    menuOpen: false,
    stage: null,
    stageLoading: false,
  };

  const roleById = (id) => model.agentState?.roles?.find((r) => r.id === id);
  const zoneById = (id) => model.agentState?.zones?.find((z) => z.id === id);
  const selectedAgent = () => {
    const agents = model.agentState?.agents || [];
    return agents.find((a) => a.id === model.selectedId) || agents.find((a) => a.primary) || agents[0] || null;
  };

  async function ensureStage() {
    if (model.stage || model.stageLoading) return;
    model.stageLoading = true;
    const agent = selectedAgent();
    const role = roleById(agent?.role);
    model.stage = await createRobotStage(els.canvas, {
      theme: getTheme(),
      accent: role?.accent || FALLBACK_ACCENT,
      prop: role?.prop,
    });
    model.stageLoading = false;
    if (model.stage.mode === '2d') {
      els.note.textContent = 'Flat mode: the 3D library could not load.';
      els.note.classList.remove('hidden');
    }
    model.stage.setVisible(model.visible);
    syncStage();
  }

  /** Aligns the control menu so it never overflows the left or top edge of the viewport. */
  function alignMenu() {
    if (!model.menuOpen) return;
    els.menu.classList.remove('menu-right', 'menu-down');
    const rect = els.menu.getBoundingClientRect();
    if (rect.left < 8) els.menu.classList.add('menu-right');
    if (rect.top < 8) els.menu.classList.add('menu-down');
  }

  /** Opens or closes the controls popover. Closing also folds away the Add Agent form. */
  function setMenu(open) {
    model.menuOpen = Boolean(open) && model.visible;
    els.menu.classList.toggle('hidden', !model.menuOpen);
    pod.classList.toggle('menu-open', model.menuOpen);
    if (!model.menuOpen) {
      els.form.classList.add('hidden');
      return;
    }
    alignMenu();
  }

  function syncStage() {
    const agent = selectedAgent();
    if (!agent || !model.stage) return;
    const role = roleById(agent.role);
    model.stage.setAgent({ accent: role?.accent, prop: role?.prop, activityState: agent.activityState });
  }

  function renderBubble(agent) {
    const message = escapeHtml(agent.message || 'Standing by.');
    if (!agent.ticketId) {
      els.bubble.innerHTML = message;
      return;
    }
    const link = `<button type="button" class="robot-ticket-link" data-open-ticket="${escapeHtml(agent.ticketId)}">${escapeHtml(agent.ticketId)}</button>`;
    els.bubble.innerHTML = message.split(escapeHtml(agent.ticketId)).join(link);
  }

  function renderRoster(agents) {
    const chips = agents
      .map((agent) => {
        const role = roleById(agent.role);
        const active = agent.id === selectedAgent()?.id;
        const remove = agent.primary
          ? ''
          : `<button type="button" class="robot-chip-remove" data-remove-agent="${escapeHtml(agent.id)}" aria-label="Remove ${escapeHtml(agent.name)}" title="Remove agent">&times;</button>`;
        return `<span class="robot-chip ${active ? 'active' : ''}" role="tab" aria-selected="${active}" data-select-agent="${escapeHtml(agent.id)}" style="--robot-accent:${escapeHtml(role?.accent || FALLBACK_ACCENT)}" title="${escapeHtml(agent.message || '')}">
          <span class="robot-chip-dot"></span>${escapeHtml(agent.name)}${remove}</span>`;
      })
      .join('');
    const full = agents.length >= (model.agentState?.maxAgents || 8);
    els.roster.innerHTML = `${chips}<button type="button" class="robot-chip robot-chip-add" id="robotAddAgentBtn" ${full ? 'disabled title="Squad is full"' : ''}>+ Add Agent</button>`;
  }

  function renderSpawnOptions() {
    const state = model.agentState;
    if (!state) return;
    const previousSkill = els.skill.value;
    els.skill.innerHTML = state.skills
      .map((s) => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.slash)}</option>`)
      .join('');
    if (previousSkill) els.skill.value = previousSkill;
    const previousRole = els.role_select.value;
    els.role_select.innerHTML =
      `<option value="">Auto-match to task</option>` +
      state.roles.map((r) => `<option value="${escapeHtml(r.id)}">${escapeHtml(r.label)}</option>`).join('');
    els.role_select.value = previousRole;
    els.ticketList.innerHTML = (getTicketIds() || []).map((id) => `<option value="${escapeHtml(id)}"></option>`).join('');
  }

  function render() {
    const state = model.agentState;
    if (!state) return;
    const agent = selectedAgent();
    if (!agent) return;
    model.selectedId = agent.id;
    const role = roleById(agent.role);
    const zone = zoneById(agent.zone);

    pod.style.setProperty('--robot-accent', role?.accent || FALLBACK_ACCENT);
    els.name.textContent = agent.name;
    els.role.textContent = role?.label || agent.role;
    els.zone.textContent = zone?.label || agent.zone;
    els.zone.title = zone?.description || '';
    els.stateText.textContent = agent.activityState;
    pod.classList.toggle('is-working', agent.activityState !== 'idle');
    renderBubble(agent);
    renderRoster(state.agents);
    els.countBadge.textContent = String(state.agents.length);
    syncStage();
  }

  function applyVisibility() {
    pod.classList.toggle('hidden', !model.visible);
    els.toggleBtn.setAttribute('aria-pressed', String(model.visible));
    els.toggleLabel.textContent = model.visible ? 'Agent Bot' : 'Spawn Bot';
    localStorage.setItem(VISIBLE_KEY, String(model.visible));
    if (!model.visible) setMenu(false);
    if (model.visible) {
      ensureStage().then(() => model.stage?.setVisible(true));
    } else {
      model.stage?.setVisible(false);
    }
  }

  async function api(path, options = {}) {
    const res = await fetch(path, {
      headers: { 'Content-Type': 'application/json' },
      ...options,
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Agent request failed');
    return data;
  }

  // --- Events -------------------------------------------------------------

  els.toggleBtn.addEventListener('click', () => {
    model.visible = !model.visible;
    applyVisibility();
  });
  $('robotPodHideBtn').addEventListener('click', () => {
    model.visible = false;
    applyVisibility();
  });
  // Click anywhere outside the robot and its menu, or press Esc, to close the menu.
  // composedPath() is read at dispatch time, so re-rendered (detached) chips still count as inside.
  document.addEventListener('pointerdown', (event) => {
    if (model.menuOpen && !event.composedPath().includes(pod)) setMenu(false);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && model.menuOpen) setMenu(false);
  });
  $('robotWaveBtn').addEventListener('click', () => model.stage?.wave());
  $('robotIdleBtn').addEventListener('click', async () => {
    const agent = selectedAgent();
    if (!agent) return;
    try {
      await api(`/api/agents/${agent.id}`, { method: 'PATCH', body: { status: 'idle' } });
    } catch (err) {
      toast(err.message);
    }
  });
  $('robotCopyCmdBtn').addEventListener('click', () => {
    const agent = selectedAgent();
    if (!agent?.slashCommand) {
      toast('This agent has no task command yet. Use + Add Agent to give it one.');
      return;
    }
    copy(agent.slashCommand, `Copied "${agent.slashCommand}" for Agent Chat`);
  });

  els.bubble.addEventListener('click', (event) => {
    const link = event.target.closest('[data-open-ticket]');
    if (link) openTicket(link.getAttribute('data-open-ticket'));
  });

  els.roster.addEventListener('click', async (event) => {
    const removeBtn = event.target.closest('[data-remove-agent]');
    if (removeBtn) {
      event.stopPropagation();
      try {
        await api(`/api/agents/${removeBtn.getAttribute('data-remove-agent')}`, { method: 'DELETE' });
      } catch (err) {
        toast(err.message);
      }
      return;
    }
    if (event.target.closest('#robotAddAgentBtn')) {
      renderSpawnOptions();
      els.form.classList.toggle('hidden');
      return;
    }
    const chip = event.target.closest('[data-select-agent]');
    if (chip) {
      model.selectedId = chip.getAttribute('data-select-agent');
      render();
    }
  });

  $('robotSpawnCancelBtn').addEventListener('click', () => els.form.classList.add('hidden'));
  els.form.addEventListener('submit', async (event) => {
    event.preventDefault();
    try {
      const data = await api('/api/agents/spawn', {
        method: 'POST',
        body: { skillId: els.skill.value, ticketId: els.ticket.value.trim(), role: els.role_select.value || undefined },
      });
      model.agentState = data.agentState;
      model.selectedId = data.agent.id;
      els.form.classList.add('hidden');
      els.ticket.value = '';
      render();
      await copy(data.slashCommand, `Spawned ${data.agent.name} & copied "${data.slashCommand}"`);
    } catch (err) {
      toast(err.message);
    }
  });

  // --- Direct Dragging (Works on the Robot Canvas, Speech Bubble, and Panel Header) ---

  const savedPosition = (() => {
    try {
      return JSON.parse(localStorage.getItem(POSITION_KEY) || 'null');
    } catch {
      return null;
    }
  })();

  const placePod = (left, top) => {
    const podWidth = pod.offsetWidth || 204;
    const podHeight = pod.offsetHeight || 216;
    const maxLeft = Math.max(8, window.innerWidth - podWidth - 8);
    const maxTop = Math.max(44, window.innerHeight - podHeight - 8);
    pod.style.left = `${Math.min(Math.max(8, left), maxLeft)}px`;
    pod.style.top = `${Math.min(Math.max(44, top), maxTop)}px`;
    pod.style.right = 'auto';
    pod.style.bottom = 'auto';
  };
  if (savedPosition && typeof savedPosition.left === 'number' && typeof savedPosition.top === 'number') {
    placePod(savedPosition.left, savedPosition.top);
  }

  window.addEventListener('resize', () => {
    if (pod.style.left && pod.style.top && pod.style.left !== 'auto') {
      const r = pod.getBoundingClientRect();
      placePod(r.left, r.top);
      alignMenu();
    }
  });

  /**
   * Binds unified drag/click/spin gesture handling to a surface.
   * - Dragging (>= 6px): moves the robot pod anywhere on the viewport and feeds velocity into the 3D banking spring.
   * - Clicking (< 6px on the robot canvas): triggers a wave and toggles the control menu.
   * - Shift+drag or Right-click+drag on the robot canvas: spins the 3D robot turntable in place without moving the pod.
   */
  const bindPodDragSurface = (surfaceEl, { toggleMenuOnClick = false } = {}) => {
    if (!surfaceEl) return;
    if (toggleMenuOnClick) {
      surfaceEl.addEventListener('contextmenu', (e) => e.preventDefault());
    }
    surfaceEl.addEventListener('pointerdown', (event) => {
      const isRightClickSpin = toggleMenuOnClick && event.button === 2;
      if (event.button !== undefined && event.button !== 0 && !isRightClickSpin) return;
      if (event.target.closest('button, a, input, select, textarea')) return;

      const startX = event.clientX;
      const startY = event.clientY;
      let lastX = startX;
      let lastY = startY;
      const rect = pod.getBoundingClientRect();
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
          if (!spinMode) pod.classList.add('is-dragging');
        }
        if (!dragConfirmed) return;

        if (spinMode) {
          model.stage?.spinBy(stepX);
        } else {
          placePod(e.clientX - offsetX, e.clientY - offsetY);
          model.stage?.setDragMotion({ dragging: true, vx: stepX, vy: stepY });
          alignMenu();
        }
      };

      const finish = () => {
        surfaceEl.removeEventListener('pointermove', move);
        surfaceEl.removeEventListener('pointerup', finish);
        surfaceEl.removeEventListener('pointercancel', finish);
        pod.classList.remove('is-dragging');
        model.stage?.endSpin?.();
        model.stage?.setDragMotion({ dragging: false, vx: 0, vy: 0 });

        if (dragConfirmed && !spinMode) {
          const r = pod.getBoundingClientRect();
          localStorage.setItem(POSITION_KEY, JSON.stringify({ left: r.left, top: r.top }));
          alignMenu();
        } else if (!dragConfirmed && toggleMenuOnClick && !isRightClickSpin) {
          model.stage?.wave();
          setMenu(!model.menuOpen);
        }
      };

      surfaceEl.addEventListener('pointermove', move);
      surfaceEl.addEventListener('pointerup', finish);
      surfaceEl.addEventListener('pointercancel', finish);
    });
  };

  bindPodDragSurface(els.canvas, { toggleMenuOnClick: true });
  bindPodDragSurface(els.speechCloud, { toggleMenuOnClick: false });
  bindPodDragSurface(els.header, { toggleMenuOnClick: false });

  applyVisibility();

  return {
    setAgentState(next) {
      if (!next) return;
      model.agentState = next;
      render();
      if (!els.form.classList.contains('hidden')) renderSpawnOptions();
    },
    setTheme(theme) {
      model.stage?.setTheme(theme);
    },
  };
}
