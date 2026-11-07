// PRs tab: pull requests waiting on your review and the ones you raised (GET /api/prs).
// Read-only. Every action is a link that opens GitHub in a new tab, except the ticket chip,
// which opens the local ticket in the Tickets view.
// Fetches at page load and when the tab opens, then every 5 minutes while the tab is visible.
//
// Card layout: next-action line (coloured dot, left accent), repo # / ticket / size, title,
// only the detail that explains the next action, a reviewer and checks strip, then links.

import {
  STAGE_LABELS, VERDICT_LABELS, applyBaseline, markAllSeen, nextAction, pruneSeen, relativeAge, sizeBucket, sortCards, unseenActivity,
} from './prs-model.js';

const POLL_MS = 5 * 60 * 1000;
const SEEN_KEY = 'brompton-pr-seen';

let data = null;
let loading = false;
let active = false;
let pollTimer = 0;
let root = null;
// PR urls whose "N new" list is expanded, so a poll re-render keeps it open.
const openActivity = new Set();

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

function readSeen() {
  try {
    return JSON.parse(localStorage.getItem(SEEN_KEY) || '{}') || {};
  } catch {
    return {};
  }
}

function writeSeen(seen) {
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify(seen));
  } catch {
    /* private window or blocked storage: markers just reset next load */
  }
}

function link(href, label, extra = '') {
  return `<a class="pr-link ${extra}" href="${esc(href)}" target="_blank" rel="noopener noreferrer">${label}</a>`;
}

function actionLine(action, age, badge = '') {
  return `<div class="pr-action">
    <span class="pr-dot" aria-hidden="true"></span>
    <span class="pr-action-label">${esc(action.label)}</span>
    ${age ? `<span class="pr-age">${esc(age)}</span>` : ''}
    ${badge}
  </div>`;
}

function ticketChip(pr) {
  if (!pr.ticketId) return '';
  const t = pr.localTicket;
  if (!t) return `<span class="pr-chip pr-chip-ticket-plain" title="No local ticket folder">${esc(pr.ticketId)}</span>`;
  const stage = STAGE_LABELS[t.stage] || t.stage;
  return `<button type="button" class="pr-chip pr-chip-ticket" data-open-ticket="${esc(t.id)}" title="Open ${esc(t.id)} in the Tickets view">${esc(t.id)}${stage ? ` · ${esc(stage)}` : ''} →</button>`;
}

function sizeChip(pr) {
  const bucket = sizeBucket(pr.size);
  if (!bucket) return '';
  const { additions, deletions, files } = pr.size;
  return `<span class="pr-size" title="${esc(`${additions} lines added, ${deletions} removed, ${files} files`)}">
    <span class="pr-size-bucket pr-size-${bucket.toLowerCase()}">${bucket}</span>
    <span class="pr-add">+${esc(additions)}</span> <span class="pr-del">−${esc(deletions)}</span> · ${esc(files)} file${files === 1 ? '' : 's'}
  </span>`;
}

function headLine(pr) {
  const repo = pr.repo.split('/')[1] || pr.repo;
  return `
    <div class="pr-card-head">
      <span class="pr-repo">${esc(repo)} #${esc(pr.number)}</span>
      ${ticketChip(pr)}
      ${sizeChip(pr)}
    </div>
    <div class="pr-title">${link(pr.links.conversation, esc(pr.title))}</div>`;
}

/** Small chips for states that are true but did not win the next-action line. */
function secondaryChips(pr, action) {
  const chips = [];
  if (pr.conflicts && action.key !== 'conflicts') chips.push(['failing', 'Conflicts']);
  if (pr.behind && action.key !== 'behind') chips.push(['pending', 'Behind base']);
  const c = pr.checks;
  if (c && c.state !== 'none' && !['checks-failing', 'checks-running'].includes(action.key)) {
    chips.push({ failing: ['failing', `${c.failing.length} failing`], pending: ['pending', `${c.pending} running`], passing: ['passing', 'Checks pass'] }[c.state]);
  } else if (!c || c.state === 'none') {
    chips.push(['muted', 'No checks']);
  }
  return chips.filter(Boolean).map(([tone, label]) => `<span class="pr-chip pr-chip-${tone}">${esc(label)}</span>`).join('');
}

function failingList(pr) {
  const items = pr.checks.failing.map((c) => `<li>${c.url ? link(c.url, esc(c.name)) : esc(c.name)}</li>`).join('');
  return `<ul class="pr-failing" aria-label="Failing checks">${items}</ul>`;
}

/** The newest change request's text, so you can see what to fix without opening GitHub. */
function changeRequestQuote(pr) {
  const latest = (pr.activity || []).find((a) => a.kind === 'review' && a.state === 'CHANGES_REQUESTED' && a.excerpt);
  return latest ? `<blockquote class="pr-quote">${link(latest.url, `“${esc(latest.excerpt)}”`)}</blockquote>` : '';
}

/** Only the detail that explains the next action. */
function actionDetail(pr, action) {
  if (action.key === 'checks-failing') return failingList(pr);
  if (action.key === 'changes') return changeRequestQuote(pr);
  return '';
}

function reviewerStrip(pr) {
  const icon = { APPROVED: '✓', CHANGES_REQUESTED: '✕', COMMENTED: '💬', DISMISSED: '–' };
  const verdicts = (pr.verdicts || []).map((v) => `<li class="pr-verdict pr-verdict-${esc(v.state.toLowerCase())}">${link(v.url, `${esc(v.login)} <span aria-hidden="true">${icon[v.state] || ''}</span>`, '')}<span class="visually-hidden"> ${esc(VERDICT_LABELS[v.state] || v.state)}</span></li>`);
  const pending = (pr.pendingReviewers || []).map((p) => `<li class="pr-verdict pr-verdict-pending" title="Waiting">${esc(p)} <span aria-hidden="true">⏳</span><span class="visually-hidden"> waiting</span></li>`);
  const all = [...verdicts, ...pending];
  return all.length ? `<ul class="pr-verdicts" aria-label="Reviewers">${all.join('')}</ul>` : '';
}

function activityToggle(pr, items) {
  if (!items.length) return '';
  const label = { review: 'review', comment: 'comment', 'line-comment': 'line comment' };
  const rows = items.slice(0, 6).map((a) => `<li>
      ${link(a.url, `${esc(a.author)} · ${esc(label[a.kind] || a.kind)}${a.path ? ` on ${esc(a.path)}` : ''}`)}
      <span class="pr-age">${esc(relativeAge(a.at))}</span>
      ${a.excerpt ? `<div class="pr-excerpt">${esc(a.excerpt)}</div>` : ''}
    </li>`).join('');
  const more = items.length > 6 ? `<li class="pr-note">and ${items.length - 6} more</li>` : '';
  return `<details class="pr-activity-wrap" data-activity="${esc(pr.url)}" ${openActivity.has(pr.url) ? 'open' : ''}>
    <summary>${items.length} new since you last looked</summary>
    <ul class="pr-activity" aria-label="New since you last looked">${rows}${more}</ul>
  </details>`;
}

function footer(pr, left) {
  return `<div class="pr-foot">
    <div class="pr-foot-left">${left}</div>
    <div class="pr-links">
      ${link(pr.links.conversation, 'Conversation')}
      ${link(pr.links.files, 'Files')}
      ${link(pr.links.checks, 'Checks')}
    </div>
  </div>`;
}

function reviewCard(pr) {
  const action = nextAction(pr, 'review');
  const checks = pr.checks?.state === 'failing' ? failingList(pr) : '';
  return `<article class="pr-card pr-tone-${action.tone}" data-pr="${esc(pr.url)}">
    ${actionLine(action, `opened ${relativeAge(pr.createdAt)}`)}
    ${headLine(pr)}
    ${checks}
    ${footer(pr, `<span class="pr-by">by ${esc(pr.author)}</span>${secondaryChips(pr, action)}`)}
  </article>`;
}

function myCard(pr, seen) {
  const action = nextAction(pr, 'mine');
  const fresh = unseenActivity(pr, seen);
  const badge = fresh.length ? `<span class="pr-chip pr-chip-new">${fresh.length} new</span>` : '';
  return `<article class="pr-card pr-tone-${action.tone}" data-pr="${esc(pr.url)}">
    ${actionLine(action, `updated ${relativeAge(pr.updatedAt)}`, badge)}
    ${headLine(pr)}
    ${actionDetail(pr, action)}
    ${footer(pr, `${reviewerStrip(pr)}${secondaryChips(pr, action)}`)}
    ${activityToggle(pr, fresh)}
  </article>`;
}

function recentCard(pr) {
  const merged = pr.state === 'MERGED';
  const action = { label: merged ? 'Merged' : 'Closed', tone: merged ? 'green' : 'grey' };
  return `<article class="pr-card pr-card-compact pr-tone-${action.tone}" data-pr="${esc(pr.url)}">
    ${actionLine(action, relativeAge(pr.mergedAt || pr.closedAt))}
    ${headLine(pr)}
  </article>`;
}

function emptyNote(text) {
  return `<p class="pr-empty">${esc(text)}</p>`;
}

function render() {
  if (!root) return;
  const seen = readSeen();
  const status = data
    ? `As ${esc(data.login || 'unknown')} in ${esc(data.owner || 'GitHub')} · updated ${esc(relativeAge(data.fetchedAt))}`
    : 'Loading pull requests...';
  const errorBanner = data?.error
    ? `<div class="pr-error" role="alert">${esc(data.error.message)}</div>`
    : '';
  const partial = data?.errors?.length
    ? `<div class="pr-error pr-error-soft">Could not load ${data.errors.map((e) => esc(e.pr)).join(', ')}: ${esc(data.errors[0].message)}</div>`
    : '';
  const needs = sortCards(data?.needsReview || [], 'review');
  const mine = sortCards(data?.mine || [], 'mine');
  const recent = data?.recent || [];
  const newCount = mine.reduce((n, pr) => n + unseenActivity(pr, seen).length, 0);

  root.innerHTML = `
    <div class="pr-shell">
      <div class="pr-toolbar">
        <span class="pr-status">${status}</span>
        <div class="pr-toolbar-actions">
          <button type="button" class="btn btn-secondary btn-xs" data-pr-action="seen" ${newCount ? '' : 'disabled'}>Mark all seen</button>
          <button type="button" class="btn btn-secondary btn-xs" data-pr-action="refresh" ${loading ? 'disabled' : ''}>${loading ? 'Refreshing...' : 'Refresh'}</button>
        </div>
      </div>
      ${errorBanner}${partial}
      <div class="pr-columns">
        <section class="pr-column" aria-label="Needs my review">
          <h2 class="pr-column-title">Needs my review <span class="tab-pill">${needs.length}</span></h2>
          ${needs.length ? needs.map(reviewCard).join('') : emptyNote(data ? 'Nobody is waiting on your review.' : '')}
        </section>
        <section class="pr-column" aria-label="My PRs">
          <h2 class="pr-column-title">My PRs <span class="tab-pill">${mine.length}</span>${newCount ? ` <span class="tab-pill tab-pill-amber">${newCount} new</span>` : ''}</h2>
          ${mine.length ? mine.map((pr) => myCard(pr, seen)).join('') : emptyNote(data ? 'You have no open pull requests.' : '')}
          <h3 class="pr-subtitle">Merged or closed in the last 7 days</h3>
          ${recent.length ? recent.map(recentCard).join('') : emptyNote(data ? 'Nothing in the last 7 days.' : '')}
        </section>
      </div>
    </div>`;
}

function updateBadge() {
  const badge = document.getElementById('navPrCount');
  if (!badge) return;
  const count = data?.needsReview?.length || 0;
  badge.textContent = data?.error ? '!' : String(count);
  badge.classList.toggle('tab-pill-amber', count > 0 || !!data?.error);
  const fresh = (data?.mine || []).reduce((n, pr) => n + unseenActivity(pr, readSeen()).length, 0);
  badge.classList.toggle('pr-badge-dot', fresh > 0);
  badge.title = `${count} pull request${count === 1 ? '' : 's'} waiting on your review${fresh ? `, ${fresh} new update${fresh === 1 ? '' : 's'} on yours` : ''}`;
}

async function load({ force = false } = {}) {
  if (loading) return;
  loading = true;
  if (active) render();
  try {
    const res = await fetch(`/api/prs${force ? '?refresh=1' : ''}`);
    const body = await res.json();
    data = res.ok ? body : { ...(data || {}), error: { message: body.error || `HTTP ${res.status}` } };
  } catch (err) {
    data = { ...(data || {}), error: { message: `The dashboard could not reach /api/prs: ${err.message}` } };
  } finally {
    loading = false;
  }
  if (data && !data.error) writeSeen(pruneSeen(applyBaseline(readSeen(), data), data));
  updateBadge();
  if (active) render();
}

function markPrSeen(url) {
  if (!data?.fetchedAt || !(data.mine || []).some((p) => p.url === url)) return;
  writeSeen({ ...readSeen(), [url]: data.fetchedAt });
  updateBadge();
  // Leave the card as is until the next render, so the clicked link does not jump away.
}

function schedulePoll() {
  clearInterval(pollTimer);
  pollTimer = setInterval(() => {
    if (active && document.visibilityState === 'visible') void load({ force: true });
  }, POLL_MS);
}

function onView(event) {
  active = event.detail?.view === 'prs';
  if (active) {
    render();
    void load();
  }
}

function onClick(event) {
  const action = event.target.closest('[data-pr-action]')?.getAttribute('data-pr-action');
  if (action === 'refresh') return void load({ force: true });
  if (action === 'seen') {
    writeSeen(markAllSeen(readSeen(), data));
    updateBadge();
    return render();
  }
  const ticketId = event.target.closest('[data-open-ticket]')?.getAttribute('data-open-ticket');
  if (ticketId && event.type === 'click') {
    window.dispatchEvent(new CustomEvent('workspace-open-ticket', { detail: { ticketId } }));
    return;
  }
  const anchor = event.target.closest('a.pr-link');
  const card = anchor?.closest('[data-pr]');
  if (card) markPrSeen(card.getAttribute('data-pr'));
}

function onToggle(event) {
  const url = event.target?.getAttribute?.('data-activity');
  if (!url) return;
  if (event.target.open) openActivity.add(url);
  else openActivity.delete(url);
}

function mount() {
  root = document.getElementById('view-prs');
  if (!root || root.dataset.mounted === 'true') return;
  root.dataset.mounted = 'true';
  root.addEventListener('click', onClick);
  // Middle-click opens a link too, so it also counts as looking at the PR.
  root.addEventListener('auxclick', onClick);
  // toggle does not bubble, so listen in the capture phase.
  root.addEventListener('toggle', onToggle, true);
  window.addEventListener('workspace-view', onView);
  document.addEventListener('visibilitychange', () => {
    if (active && document.visibilityState === 'visible') void load();
  });
  schedulePoll();
  void load();
}

mount();
