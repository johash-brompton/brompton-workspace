const SAVE_DELAY_MS = 500;
const STATUS_LABELS = [
  { value: 'todo', label: 'To do' },
  { value: 'doing', label: 'Doing' },
  { value: 'done', label: 'Done' },
];

let tasks = [];
let selectedId = null;
let draftStatus = 'todo';
let savedSignature = '';
let timer = 0;
let flying = 0;
let adding = false;
let chain = Promise.resolve();
const removedIds = new Set();
let listFilter = 'open'; // 'open' (to do and doing) | 'doing' | 'done'
let completedOpen = false;
let ticketIndex = Array.isArray(window.bromptonTicketIndex) ? window.bromptonTicketIndex : [];

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function isoDate(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function offsetIso(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return isoDate(date);
}

function nextMondayIso() {
  const date = new Date();
  const ahead = ((8 - date.getDay()) % 7) || 7;
  date.setDate(date.getDate() + ahead);
  return isoDate(date);
}

function endOfWeekIso() {
  const date = new Date();
  date.setDate(date.getDate() + ((7 - date.getDay()) % 7));
  return isoDate(date);
}

function localDate(iso) {
  const [y, m, d] = String(iso).split('-').map(Number);
  return new Date(y, m - 1, d);
}

function plannedLabel(iso) {
  if (!iso) return '';
  const today = offsetIso(0);
  if (iso === today) return 'Today';
  if (iso === offsetIso(1)) return 'Tomorrow';
  if (iso === offsetIso(-1)) return 'Yesterday';
  const date = localDate(iso);
  const base = `${DAYS[date.getDay()]} ${date.getDate()} ${MONTHS[date.getMonth()]}`;
  return date.getFullYear() === new Date().getFullYear() ? base : `${base} ${date.getFullYear()}`;
}

function stampLabel(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const time = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  if (isoDate(date) === offsetIso(0)) return `Today at ${time}`;
  if (isoDate(date) === offsetIso(-1)) return `Yesterday at ${time}`;
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}, ${time}`;
}

function linkedTicketIds(task) {
  const text = `${task.title || ''}\n${task.notes || ''}`;
  return [...new Set((text.match(/\bBS-\d+\b/gi) || []).map((id) => id.toUpperCase()))];
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function statusIcon(status) {
  const icon = el('span', `todo-state todo-state-${status}`);
  icon.setAttribute('aria-hidden', 'true');
  return icon;
}

function selected() {
  return tasks.find((task) => task.id === selectedId) || null;
}

function snapshot(task) {
  return {
    title: (task.title || '').trim(),
    notes: task.notes || '',
    status: task.status || 'todo',
    plannedFor: task.plannedFor || '',
  };
}

function collect() {
  return {
    title: (document.getElementById('todoTitle')?.value || '').trim(),
    notes: document.getElementById('todoNotes')?.value ?? '',
    status: draftStatus,
    plannedFor: document.getElementById('todoPlanned')?.value || '',
  };
}

function unsaved() {
  if (!document.getElementById('todoTitle')) return false;
  return JSON.stringify(collect()) !== savedSignature;
}

function updateCount() {
  const open = tasks.filter((task) => task.status !== 'done').length;
  const badge = document.getElementById('navTodoCount');
  if (badge) badge.textContent = String(open);
  const head = document.getElementById('todoOpenCount');
  if (head) head.textContent = `${open} open`;
  const counts = {
    open,
    doing: tasks.filter((task) => task.status === 'doing').length,
    done: tasks.filter((task) => task.status === 'done').length,
  };
  for (const btn of document.querySelectorAll('[data-todo-filter]')) {
    const key = btn.dataset.todoFilter;
    btn.classList.toggle('active', key === listFilter);
    btn.setAttribute('aria-pressed', key === listFilter ? 'true' : 'false');
    const count = btn.querySelector('.seg-count');
    if (count) count.textContent = String(counts[key] ?? 0);
  }
}

function showListMessage(text) {
  const message = document.getElementById('todoListMessage');
  if (!message) return;
  message.hidden = !text;
  message.textContent = text || '';
}

function setStatusLine(text) {
  const line = document.getElementById('todoSaved');
  if (line) line.textContent = text || '';
}

function savedLabel(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `Saved ${hours}:${minutes}`;
}

function comparePlanned(a, b) {
  if (!a.plannedFor && !b.plannedFor) return String(a.createdAt).localeCompare(String(b.createdAt));
  if (!a.plannedFor) return 1;
  if (!b.plannedFor) return -1;
  if (a.plannedFor !== b.plannedFor) return a.plannedFor < b.plannedFor ? -1 : 1;
  return String(a.createdAt).localeCompare(String(b.createdAt));
}

function compareDone(a, b) {
  if (!a.completedAt && !b.completedAt) return String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
  if (!a.completedAt) return 1;
  if (!b.completedAt) return -1;
  if (a.completedAt === b.completedAt) return 0;
  return a.completedAt < b.completedAt ? 1 : -1;
}

function matchesFilter(task) {
  const query = (document.getElementById('todoFilter')?.value || '').trim().toLowerCase();
  if (!query) return true;
  return task.title.toLowerCase().includes(query) || (task.notes || '').toLowerCase().includes(query);
}

async function readJson(response) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'The task list could not be saved.');
  return data;
}

function enqueueSave() {
  if (!selectedId || !document.getElementById('todoTitle')) return chain;
  const id = selectedId;
  const body = collect();
  const run = chain.then(() => saveCaptured(id, body));
  chain = run.then(() => undefined, () => undefined);
  return run;
}

function scheduleSave() {
  clearTimeout(timer);
  timer = setTimeout(() => {
    timer = 0;
    void enqueueSave();
  }, SAVE_DELAY_MS);
}

function saveImmediately() {
  clearTimeout(timer);
  timer = 0;
  return enqueueSave();
}

async function saveCaptured(id, body) {
  if (removedIds.has(id) || !body) return;
  if (!body.title) {
    if (selectedId === id) setStatusLine('Add a title.');
    return;
  }
  const signature = JSON.stringify(body);
  if (selectedId === id && signature === savedSignature) return;
  flying += 1;
  if (selectedId === id) setStatusLine('Saving...');
  try {
    const response = await fetch(`/api/todos/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    });
    const data = await readJson(response);
    const saved = data.task;
    const local = tasks.find((task) => task.id === id);
    if (local && saved) {
      local.completedAt = saved.completedAt;
      local.updatedAt = saved.updatedAt;
      local.createdAt = saved.createdAt;
      local.origin = saved.origin;
      if (selectedId === id && document.getElementById('todoTitle')) {
        const live = collect();
        local.title = document.getElementById('todoTitle').value;
        local.notes = document.getElementById('todoNotes')?.value ?? saved.notes;
        local.status = live.status;
        local.plannedFor = live.plannedFor;
        if (JSON.stringify(live) === signature) {
          savedSignature = signature;
          const title = document.getElementById('todoTitle');
          if (title && title.value.trim() === saved.title) title.value = saved.title;
          local.title = title.value;
          setStatusLine(savedLabel(saved.updatedAt));
        }
      } else {
        local.title = saved.title;
        local.notes = saved.notes;
        local.status = saved.status;
        local.plannedFor = saved.plannedFor;
      }
    }
    updateCount();
    renderList();
    if (selectedId === id) renderRail();
  } catch (err) {
    if (selectedId === id) setStatusLine(err.message || 'Could not save.');
    throw err;
  } finally {
    flying = Math.max(0, flying - 1);
  }
}

function renderList({ reveal = false } = {}) {
  const pane = document.getElementById('todoGroups');
  if (!pane) return;
  const scroll = pane.scrollTop;
  pane.replaceChildren();
  if (!tasks.length) {
    const hint = document.createElement('p');
    hint.className = 'todo-hint';
    hint.textContent = 'No tasks yet. Add one above.';
    pane.append(hint);
    return;
  }
  const matching = tasks.filter(matchesFilter);
  const shown = matching.filter((task) => {
    if (listFilter === 'doing') return task.status === 'doing';
    if (listFilter === 'done') return task.status === 'done';
    return task.status !== 'done';
  });
  const completed = listFilter === 'open' ? matching.filter((task) => task.status === 'done').sort(compareDone) : [];
  if (!shown.length && !completed.length) {
    const hint = document.createElement('p');
    hint.className = 'todo-hint';
    hint.textContent = listFilter === 'done' ? 'Nothing is done yet.' : 'Nothing matches that filter.';
    pane.append(hint);
    return;
  }

  const today = offsetIso(0);
  const weekEnd = endOfWeekIso();
  const groups = listFilter === 'done'
    ? [{ key: 'done', label: 'Completed', items: shown.sort(compareDone) }]
    : [
        { key: 'overdue', label: 'Overdue', test: (t) => t.plannedFor && t.plannedFor < today },
        { key: 'today', label: 'Today', meta: `${DAYS[new Date().getDay()]} ${new Date().getDate()} ${MONTHS[new Date().getMonth()]}`, test: (t) => t.plannedFor === today },
        { key: 'week', label: 'This week', test: (t) => t.plannedFor > today && t.plannedFor <= weekEnd },
        { key: 'later', label: 'Later', test: (t) => t.plannedFor > weekEnd },
        { key: 'none', label: 'Not planned', test: (t) => !t.plannedFor },
      ].map((group) => ({ ...group, items: shown.filter(group.test).sort(comparePlanned) }));

  for (const group of groups) {
    if (!group.items.length) continue;
    const section = el('section', `todo-group todo-group-${group.key}`);
    const heading = el('h2', 'todo-group-head');
    heading.append(el('span', '', group.label), el('span', 'todo-group-meta', group.meta || String(group.items.length)));
    section.append(heading);
    for (const task of group.items) section.append(taskRow(task));
    pane.append(section);
  }

  if (completed.length) {
    const section = el('section', 'todo-group todo-group-completed');
    const toggle = el('button', 'todo-completed-toggle');
    toggle.type = 'button';
    toggle.setAttribute('aria-expanded', completedOpen ? 'true' : 'false');
    toggle.append(el('span', 'todo-chevron', completedOpen ? '▾' : '▸'), el('span', '', 'Completed'), el('span', 'todo-group-meta', String(completed.length)));
    toggle.addEventListener('click', () => {
      completedOpen = !completedOpen;
      renderList();
    });
    section.append(toggle);
    if (completedOpen) for (const task of completed) section.append(taskRow(task));
    pane.append(section);
  }

  pane.scrollTop = scroll;
  if (reveal) pane.querySelector('.todo-row.is-selected')?.scrollIntoView({ block: 'nearest' });
}

function taskRow(task) {
  const button = el('button', `todo-row${task.id === selectedId ? ' is-selected' : ''}${task.status === 'done' ? ' is-done' : ''}`);
  button.type = 'button';
  button.setAttribute('aria-current', task.id === selectedId ? 'true' : 'false');
  const body = el('span', 'todo-row-body');
  body.append(el('span', 'todo-row-title', task.title || 'Untitled'));
  const meta = el('span', 'todo-row-meta');
  if (task.plannedFor) {
    const overdue = task.status !== 'done' && task.plannedFor < offsetIso(0);
    meta.append(el('span', `todo-row-date${overdue ? ' is-overdue' : ''}`, plannedLabel(task.plannedFor)));
  }
  if (task.status === 'doing') meta.append(el('span', 'todo-row-status', 'Doing'));
  const linked = linkedTicketIds(task);
  if (linked.length) {
    meta.append(el('span', 'todo-row-links', linked.length === 1 ? linked[0] : `${linked.length} tickets`));
  }
  if (meta.childNodes.length) body.append(meta);
  button.append(statusIcon(task.status), body);
  button.addEventListener('click', () => {
    void openTask(task.id);
  });
  return button;
}

function emptyDetail() {
  const wrap = document.createElement('div');
  wrap.className = 'todo-empty-detail';
  const heading = document.createElement('h2');
  heading.textContent = 'No task open';
  const copy = document.createElement('p');
  copy.textContent = 'Add a task, or choose one from the list. Enter adds it and opens it here.';
  wrap.append(heading, copy);
  return wrap;
}

function renderDetail({ focusNotes = false } = {}) {
  const pane = document.getElementById('todoDetail');
  if (!pane) return;
  pane.replaceChildren();
  const task = selected();
  if (!task) {
    draftStatus = 'todo';
    pane.append(emptyDetail());
    renderRail();
    return;
  }
  draftStatus = task.status || 'todo';
  const editor = document.createElement('div');
  editor.className = 'todo-editor';

  const head = el('div', 'todo-detail-head');
  const crumb = el('nav', 'todo-breadcrumb');
  crumb.setAttribute('aria-label', 'Task location');
  crumb.append(el('span', '', 'To do'), el('span', 'todo-crumb-sep', '/'), el('span', 'todo-crumb-current', task.title || 'Untitled'));
  const actions = el('div', 'todo-head-actions');

  const title = document.createElement('input');
  title.id = 'todoTitle';
  title.className = 'todo-title';
  title.type = 'text';
  title.maxLength = 200;
  title.value = task.title || '';
  title.setAttribute('aria-label', 'Title');
  title.addEventListener('input', () => {
    task.title = title.value;
    const current = pane.querySelector('.todo-crumb-current');
    if (current) current.textContent = title.value || 'Untitled';
    renderList();
    renderRail();
    scheduleSave();
  });
  title.addEventListener('blur', () => {
    title.value = title.value.trim();
    task.title = title.value;
    renderList();
    void saveImmediately();
  });
  title.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    title.value = title.value.trim();
    task.title = title.value;
    renderList();
    void saveImmediately();
  });

  const statusField = document.createElement('div');
  statusField.className = 'todo-field todo-field-status';
  const statusLabel = document.createElement('span');
  statusLabel.textContent = 'Status';
  const statusRow = document.createElement('div');
  statusRow.className = 'todo-status';
  statusRow.setAttribute('role', 'radiogroup');
  statusRow.setAttribute('aria-label', 'Status');
  for (const option of STATUS_LABELS) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'todo-status-btn';
    button.dataset.status = option.value;
    button.textContent = option.label;
    button.setAttribute('role', 'radio');
    const selectedStatus = option.value === draftStatus;
    button.classList.toggle('is-selected', selectedStatus);
    button.setAttribute('aria-checked', selectedStatus ? 'true' : 'false');
    button.addEventListener('click', () => {
      draftStatus = option.value;
      task.status = option.value;
      if (option.value === 'done' && !task.completedAt) task.completedAt = new Date().toISOString();
      if (option.value !== 'done') task.completedAt = null;
      for (const btn of statusRow.querySelectorAll('.todo-status-btn')) {
        const on = btn.dataset.status === draftStatus;
        btn.classList.toggle('is-selected', on);
        btn.setAttribute('aria-checked', on ? 'true' : 'false');
      }
      updateCount();
      renderList();
      renderRail();
      void saveImmediately();
    });
    button.prepend(statusIcon(option.value));
    statusRow.append(button);
  }
  statusField.append(statusLabel, statusRow);

  const dateField = document.createElement('div');
  dateField.className = 'todo-date';
  const dateLabel = document.createElement('label');
  dateLabel.htmlFor = 'todoPlanned';
  dateLabel.textContent = 'Planned';
  const dateRow = document.createElement('div');
  dateRow.className = 'todo-date-row';
  const date = document.createElement('input');
  date.id = 'todoPlanned';
  date.type = 'date';
  date.value = task.plannedFor || '';
  const clear = document.createElement('button');
  clear.type = 'button';
  clear.className = 'todo-clear';
  clear.textContent = 'Clear';
  const quickPicks = [
    { label: 'Today', value: () => offsetIso(0) },
    { label: 'Tomorrow', value: () => offsetIso(1) },
    { label: 'Next week', value: nextMondayIso },
  ].map((pick) => {
    const btn = el('button', 'todo-quick', pick.label);
    btn.type = 'button';
    btn.dataset.value = pick.value();
    return btn;
  });
  const syncQuickPicks = () => {
    for (const btn of quickPicks) btn.classList.toggle('is-selected', btn.dataset.value === date.value);
    clear.hidden = !date.value;
  };
  const applyDate = (value) => {
    date.value = value;
    task.plannedFor = value;
    syncQuickPicks();
    renderList();
    renderRail();
    void saveImmediately();
  };
  date.addEventListener('change', () => applyDate(date.value));
  date.addEventListener('blur', () => {
    void saveImmediately();
  });
  clear.addEventListener('click', () => applyDate(''));
  for (const btn of quickPicks) btn.addEventListener('click', () => applyDate(btn.dataset.value));
  dateRow.append(date, ...quickPicks, clear);
  dateField.append(dateLabel, dateRow);
  syncQuickPicks();

  const fields = document.createElement('div');
  fields.className = 'todo-fields';
  fields.append(statusField, dateField);

  const notes = document.createElement('textarea');
  notes.id = 'todoNotes';
  notes.className = 'todo-notes';
  notes.maxLength = 20000;
  notes.value = task.notes || '';
  notes.setAttribute('aria-label', 'Notes');
  notes.placeholder = 'Write notes. Mention a ticket such as BS-1234 to link it.';
  notes.addEventListener('input', () => {
    task.notes = notes.value;
    renderList();
    renderRail();
    scheduleSave();
  });
  notes.addEventListener('blur', () => {
    task.notes = notes.value;
    void saveImmediately();
  });

  const saved = document.createElement('p');
  saved.id = 'todoSaved';
  saved.className = 'todo-saved';
  saved.setAttribute('role', 'status');
  if (JSON.stringify(snapshot(task)) === savedSignature) saved.textContent = savedLabel(task.updatedAt);
  const copyMd = el('button', 'todo-head-btn', 'Copy as Markdown');
  copyMd.type = 'button';
  copyMd.addEventListener('click', async () => {
    const live = collect();
    const markdown = `# ${live.title || 'Untitled'}\n\n${live.notes || ''}`.trimEnd();
    try {
      await navigator.clipboard.writeText(markdown);
      copyMd.textContent = 'Copied';
    } catch {
      copyMd.textContent = 'Copy failed';
    }
    setTimeout(() => {
      copyMd.textContent = 'Copy as Markdown';
    }, 1400);
  });
  const remove = document.createElement('button');
  remove.type = 'button';
  remove.className = 'todo-delete';
  remove.textContent = 'Delete';
  remove.addEventListener('click', () => {
    void deleteSelected();
  });
  actions.append(saved, copyMd, remove);
  head.append(crumb, actions);

  const notesCard = el('div', 'todo-notes-card');
  const notesFoot = el('div', 'todo-notes-foot');
  notesFoot.append(el('span', '', 'Plain text. Saves as you type.'), el('span', '', task.origin === 'agent' ? 'Added by an agent' : ''));
  notesCard.append(notes, notesFoot);

  editor.append(head, title, fields, notesCard);
  pane.append(editor);
  renderRail();
  if (focusNotes) notes.focus();
}

// ---------------------------------------------------------------------------
// Right rail: linked tickets, details, history
// ---------------------------------------------------------------------------

const TICKET_STATE_ORDER = ['done', 'ready', 'progress', 'blocked', 'todo', 'draft'];
const TICKET_STATE_LABELS = { done: 'Done', ready: 'Ready', progress: 'In review', blocked: 'Blocked', todo: 'Refining', draft: 'Not scaffolded' };

function railRow(label, value) {
  const row = el('div', 'rail-row');
  row.append(el('dt', '', label));
  const dd = el('dd');
  if (value instanceof Node) dd.append(value);
  else dd.textContent = value || '—';
  row.append(dd);
  return row;
}

function railSection(title, meta) {
  const section = el('section', 'rail-section');
  const head = el('header', 'rail-head');
  head.append(el('h3', '', title));
  if (meta) head.append(meta);
  section.append(head);
  return section;
}

function linkedTicketsSection(task) {
  const ids = linkedTicketIds(task);
  const section = railSection('Linked tickets', el('span', 'rail-head-meta', String(ids.length)));
  if (!ids.length) {
    section.append(el('p', 'rail-empty', 'Mention a ticket id such as BS-1234 in the title or notes to link it.'));
    return section;
  }
  const byId = new Map(ticketIndex.map((t) => [t.ticketId, t]));
  const rows = ids.map((id) => ({ id, ticket: byId.get(id) || null }));
  const known = rows.filter((r) => r.ticket);
  const totalSp = known.reduce((sum, r) => sum + (Number(r.ticket.sp) || 0), 0);

  if (known.length) {
    const summary = el('div', 'linked-summary');
    const total = el('div', 'linked-total');
    total.append(el('strong', '', String(Math.round(totalSp * 10) / 10)), el('span', '', ` SP across ${known.length} ${known.length === 1 ? 'ticket' : 'tickets'}`));
    const bar = el('div', 'linked-bar');
    const legend = el('div', 'linked-legend');
    for (const key of TICKET_STATE_ORDER) {
      const group = known.filter((r) => r.ticket.state === key);
      if (!group.length) continue;
      const sp = group.reduce((sum, r) => sum + (Number(r.ticket.sp) || 0), 0);
      const seg = el('span', `linked-seg seg-${key}`);
      seg.style.flexGrow = String(sp || group.length * 0.5);
      seg.title = `${TICKET_STATE_LABELS[key]}: ${group.length}`;
      bar.append(seg);
      const item = el('span', 'linked-legend-item');
      item.append(el('span', `linked-swatch seg-${key}`), el('span', '', TICKET_STATE_LABELS[key]), el('strong', '', sp ? String(sp) : String(group.length)));
      legend.append(item);
    }
    summary.append(total, bar, legend);
    section.append(summary);
  }

  const list = el('div', 'rail-tickets');
  for (const { id, ticket } of rows) {
    const row = el('button', 'rail-ticket');
    row.type = 'button';
    if (ticket) {
      const dot = el('span', `state-dot state-${ticket.state}`);
      dot.setAttribute('aria-hidden', 'true');
      row.append(dot, el('span', 'rail-ticket-id', id), el('span', `rail-ticket-title is-${ticket.state}`, ticket.stateLabel || ticket.stageLabel || ''));
      row.append(el('span', 'rail-ticket-sp', ticket.sp != null ? String(ticket.sp) : ''));
      row.title = ticket.title;
      row.addEventListener('click', () => window.dispatchEvent(new CustomEvent('open-ticket', { detail: { ticketId: id } })));
    } else {
      row.classList.add('is-unknown');
      row.append(el('span', 'rail-ticket-id', id), el('span', 'rail-ticket-title', 'Not in this workspace'), el('span', 'rail-ticket-sp', ''));
      row.title = 'Opens Jira';
      row.addEventListener('click', () => window.open(`https://brompton.atlassian.net/browse/${encodeURIComponent(id)}`, '_blank', 'noopener'));
    }
    list.append(row);
  }
  section.append(list);
  return section;
}

function renderRail() {
  const rail = document.getElementById('todoRail');
  if (!rail) return;
  rail.replaceChildren();
  const task = selected();
  if (!task) return;
  const status = STATUS_LABELS.find((s) => s.value === (task.status || 'todo'));

  const details = railSection('Details');
  const dl = el('dl', 'rail-dl');
  const statusValue = el('span', 'rail-status');
  statusValue.append(statusIcon(task.status || 'todo'), el('span', '', status?.label || 'To do'));
  dl.append(
    railRow('Status', statusValue),
    railRow('Planned', task.plannedFor ? plannedLabel(task.plannedFor) : 'Not planned'),
    railRow('Created', stampLabel(task.createdAt)),
    railRow('Last saved', stampLabel(task.updatedAt)),
    railRow('Added by', task.origin === 'agent' ? 'Agent' : 'You')
  );
  details.append(dl);

  const history = railSection('History');
  const events = [
    { at: task.createdAt, text: 'Task created' },
    task.updatedAt && task.updatedAt !== task.createdAt ? { at: task.updatedAt, text: 'Last edited' } : null,
    task.completedAt ? { at: task.completedAt, text: 'Marked done' } : null,
  ]
    .filter((e) => e && e.at)
    .sort((a, b) => String(b.at).localeCompare(String(a.at)));
  const list = el('ol', 'rail-activity');
  for (const event of events) {
    const item = el('li', 'activity-file');
    const icon = el('span', 'activity-icon');
    icon.append(el('span', 'activity-dot'));
    const body = el('div');
    body.append(el('p', '', event.text), el('span', '', stampLabel(event.at)));
    item.append(icon, body);
    list.append(item);
  }
  history.append(list);

  rail.append(linkedTicketsSection(task), details, history);
}

async function openTask(id) {
  if (!id || id === selectedId) return;
  const title = document.getElementById('todoTitle');
  if (title && !collect().title && title.value) {
    setStatusLine('Add a title.');
    return;
  }
  try {
    await saveImmediately();
  } catch {
    return;
  }
  if (!tasks.some((task) => task.id === id)) return;
  const task = tasks.find((item) => item.id === id);
  selectedId = id;
  draftStatus = task.status;
  savedSignature = JSON.stringify(snapshot(task));
  renderList({ reveal: true });
  renderDetail();
}

async function deleteSelected() {
  const task = selected();
  if (!task) return;
  if (!window.confirm('Delete this task?')) return;
  removedIds.add(task.id);
  clearTimeout(timer);
  timer = 0;
  await chain.catch(() => {});
  try {
    const response = await fetch(`/api/todos/${encodeURIComponent(task.id)}`, { method: 'DELETE' });
    await readJson(response);
  } catch (err) {
    removedIds.delete(task.id);
    setStatusLine(err.message || 'The task could not be deleted.');
    return;
  }
  tasks = tasks.filter((item) => item.id !== task.id);
  if (selectedId === task.id) {
    selectedId = null;
    savedSignature = '';
  }
  updateCount();
  renderList();
  renderDetail();
}

async function addTask(title) {
  if (adding) return;
  const currentTitle = document.getElementById('todoTitle');
  if (currentTitle && !collect().title && currentTitle.value) {
    setStatusLine('Add a title.');
    return;
  }
  adding = true;
  try {
    await saveImmediately();
    const response = await fetch('/api/todos', {
      method: 'POST',
      body: JSON.stringify({ title, status: 'todo' }),
    });
    const data = await readJson(response);
    const task = data.task;
    tasks.push(task);
    selectedId = task.id;
    draftStatus = task.status;
    savedSignature = JSON.stringify(snapshot(task));
    const addInput = document.getElementById('todoAddInput');
    if (addInput) addInput.value = '';
    showListMessage('');
    updateCount();
    renderList({ reveal: true });
    renderDetail({ focusNotes: true });
  } finally {
    adding = false;
  }
}

async function loadTasks() {
  const response = await fetch('/api/todos');
  const data = await readJson(response);
  tasks = Array.isArray(data.tasks) ? data.tasks : [];
  if (selectedId && !tasks.some((task) => task.id === selectedId)) {
    selectedId = null;
    savedSignature = '';
  }
  showListMessage('');
  updateCount();
  renderList();
}

function buildShell() {
  const shell = document.createElement('div');
  shell.className = 'todo-shell';

  const list = document.createElement('aside');
  list.className = 'todo-list-pane';

  const listHead = el('div', 'todo-list-head');
  const headLeft = el('div', 'todo-list-head-left');
  headLeft.append(el('h2', 'todo-list-title', 'To do'), el('span', 'todo-open-count', '0 open'));
  headLeft.lastChild.id = 'todoOpenCount';
  listHead.append(headLeft, el('span', 'todo-sort-label', 'Sorted by planned date'));

  const form = document.createElement('form');
  form.className = 'todo-add';
  form.id = 'todoAddForm';
  const plus = el('span', 'todo-add-icon', '+');
  plus.setAttribute('aria-hidden', 'true');
  const addInput = document.createElement('input');
  addInput.id = 'todoAddInput';
  addInput.type = 'text';
  addInput.maxLength = 200;
  addInput.placeholder = 'Add a task';
  addInput.setAttribute('aria-label', 'Add a task');
  addInput.autocomplete = 'off';
  const addButton = document.createElement('button');
  addButton.type = 'submit';
  addButton.textContent = 'Enter';
  addButton.setAttribute('aria-label', 'Add task');
  form.append(plus, addInput, addButton);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const title = addInput.value.trim();
    if (!title) return;
    void addTask(title).catch((err) => showListMessage(err.message || 'The task could not be added.'));
  });

  const filterWrap = document.createElement('div');
  filterWrap.className = 'todo-filter';
  const filter = document.createElement('input');
  filter.id = 'todoFilter';
  filter.type = 'search';
  filter.placeholder = 'Filter title and notes';
  filter.setAttribute('aria-label', 'Filter title and notes');
  filter.addEventListener('input', () => renderList());
  filterWrap.append(filter);

  const message = document.createElement('p');
  message.id = 'todoListMessage';
  message.className = 'todo-list-message';
  message.hidden = true;

  const groups = document.createElement('div');
  groups.id = 'todoGroups';
  groups.className = 'todo-groups';
  const loading = document.createElement('p');
  loading.className = 'todo-hint';
  loading.textContent = 'Loading tasks...';
  groups.append(loading);

  const segment = el('div', 'segmented todo-segment');
  segment.setAttribute('role', 'group');
  segment.setAttribute('aria-label', 'Show tasks');
  for (const [key, label] of [['open', 'Open'], ['doing', 'Doing'], ['done', 'Done']]) {
    const btn = el('button', 'segmented-btn');
    btn.type = 'button';
    btn.dataset.todoFilter = key;
    btn.append(el('span', '', label), el('span', 'seg-count', '0'));
    btn.addEventListener('click', () => {
      listFilter = key;
      updateCount();
      renderList();
    });
    segment.append(btn);
  }

  list.append(listHead, form, filterWrap, segment, message, groups);

  const detail = document.createElement('section');
  detail.id = 'todoDetail';
  detail.className = 'todo-detail';
  detail.setAttribute('aria-label', 'Task');

  const rail = document.createElement('aside');
  rail.id = 'todoRail';
  rail.className = 'todo-rail detail-rail';
  rail.setAttribute('aria-label', 'Task details');
  shell.append(list, detail, rail);
  return shell;
}

function onTickets(event) {
  ticketIndex = Array.isArray(event.detail?.tickets) ? event.detail.tickets : [];
  renderRail();
}

function onView(event) {
  if (event.detail?.view !== 'todos') return;
  if (timer || flying > 0 || unsaved()) return;
  void loadTasks()
    .then(() => {
      if (selectedId) {
        const task = selected();
        if (task) savedSignature = JSON.stringify(snapshot(task));
        renderDetail();
      }
    })
    .catch((err) => showListMessage(err.message || 'The task list could not be loaded.'));
}

function onLeave(event) {
  if (timer || flying > 0 || unsaved()) {
    event.preventDefault();
    event.returnValue = '';
  }
}

function mount() {
  const root = document.getElementById('view-todos');
  if (!root || root.dataset.mounted === 'true') return;
  root.dataset.mounted = 'true';
  root.append(buildShell());
  renderDetail();
  window.addEventListener('workspace-view', onView);
  window.addEventListener('workspace-tickets', onTickets);
  window.addEventListener('beforeunload', onLeave);
  void loadTasks().catch((err) => showListMessage(err.message || 'The task list could not be loaded.'));
}

mount();
