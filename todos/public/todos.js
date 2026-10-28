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
  const badge = document.getElementById('navTodoCount');
  if (!badge) return;
  const open = tasks.filter((task) => task.status !== 'done').length;
  badge.textContent = String(open);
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
  const shown = tasks.filter(matchesFilter);
  if (!shown.length) {
    const hint = document.createElement('p');
    hint.className = 'todo-hint';
    hint.textContent = 'Nothing matches that filter.';
    pane.append(hint);
    return;
  }
  const groups = [
    { status: 'doing', label: 'Doing', compare: comparePlanned },
    { status: 'todo', label: 'To do', compare: comparePlanned },
    { status: 'done', label: 'Done', compare: compareDone },
  ];
  for (const group of groups) {
    const items = shown.filter((task) => task.status === group.status).sort(group.compare);
    if (!items.length) continue;
    const section = document.createElement('section');
    section.className = 'todo-group';
    const heading = document.createElement('h2');
    heading.textContent = group.label;
    section.append(heading);
    for (const task of items) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `todo-row${task.id === selectedId ? ' is-selected' : ''}`;
      button.setAttribute('aria-current', task.id === selectedId ? 'true' : 'false');
      const title = document.createElement('span');
      title.className = 'todo-row-title';
      title.textContent = task.title || 'Untitled';
      button.append(title);
      if (task.plannedFor) {
        const date = document.createElement('span');
        date.className = 'todo-row-date';
        date.textContent = task.plannedFor;
        button.append(date);
      }
      button.addEventListener('click', () => {
        void openTask(task.id);
      });
      section.append(button);
    }
    pane.append(section);
  }
  pane.scrollTop = scroll;
  if (reveal) pane.querySelector('.todo-row.is-selected')?.scrollIntoView({ block: 'nearest' });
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
    return;
  }
  draftStatus = task.status || 'todo';
  const editor = document.createElement('div');
  editor.className = 'todo-editor';

  const title = document.createElement('input');
  title.id = 'todoTitle';
  title.className = 'todo-title';
  title.type = 'text';
  title.maxLength = 200;
  title.value = task.title || '';
  title.setAttribute('aria-label', 'Title');
  title.addEventListener('input', () => {
    task.title = title.value;
    renderList();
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
      for (const el of statusRow.querySelectorAll('.todo-status-btn')) {
        const on = el.dataset.status === draftStatus;
        el.classList.toggle('is-selected', on);
        el.setAttribute('aria-checked', on ? 'true' : 'false');
      }
      renderList();
      void saveImmediately();
    });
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
  const applyDate = (value) => {
    date.value = value;
    task.plannedFor = value;
    renderList();
    void saveImmediately();
  };
  date.addEventListener('change', () => applyDate(date.value));
  date.addEventListener('blur', () => {
    void saveImmediately();
  });
  clear.addEventListener('click', () => applyDate(''));
  dateRow.append(date, clear);
  dateField.append(dateLabel, dateRow);

  const fields = document.createElement('div');
  fields.className = 'todo-fields';
  fields.append(statusField, dateField);

  const notes = document.createElement('textarea');
  notes.id = 'todoNotes';
  notes.className = 'todo-notes';
  notes.maxLength = 20000;
  notes.value = task.notes || '';
  notes.setAttribute('aria-label', 'Notes');
  notes.placeholder = 'Notes';
  notes.addEventListener('input', () => {
    task.notes = notes.value;
    renderList();
    scheduleSave();
  });
  notes.addEventListener('blur', () => {
    task.notes = notes.value;
    void saveImmediately();
  });

  const footer = document.createElement('div');
  footer.className = 'todo-footer';
  const saved = document.createElement('p');
  saved.id = 'todoSaved';
  saved.className = 'todo-saved';
  saved.setAttribute('role', 'status');
  if (JSON.stringify(snapshot(task)) === savedSignature) saved.textContent = savedLabel(task.updatedAt);
  const remove = document.createElement('button');
  remove.type = 'button';
  remove.className = 'todo-delete';
  remove.textContent = 'Delete';
  remove.addEventListener('click', () => {
    void deleteSelected();
  });
  footer.append(saved, remove);

  editor.append(title, fields, notes, footer);
  pane.append(editor);
  if (focusNotes) notes.focus();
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
  const form = document.createElement('form');
  form.className = 'todo-add';
  form.id = 'todoAddForm';
  const addInput = document.createElement('input');
  addInput.id = 'todoAddInput';
  addInput.type = 'text';
  addInput.maxLength = 200;
  addInput.placeholder = 'Add a task';
  addInput.setAttribute('aria-label', 'Add a task');
  addInput.autocomplete = 'off';
  const addButton = document.createElement('button');
  addButton.type = 'submit';
  addButton.textContent = 'Add';
  form.append(addInput, addButton);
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

  list.append(form, filterWrap, message, groups);

  const detail = document.createElement('section');
  detail.id = 'todoDetail';
  detail.className = 'todo-detail';
  detail.setAttribute('aria-label', 'Task');
  shell.append(list, detail);
  return shell;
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
  window.addEventListener('beforeunload', onLeave);
  void loadTasks().catch((err) => showListMessage(err.message || 'The task list could not be loaded.'));
}

mount();
