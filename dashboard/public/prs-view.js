// PRs tab: pull requests waiting on your review and the ones you raised (GET /api/prs).
// Read-only. Every action is a link that opens GitHub in a new tab.
// Fetches at page load and when the tab opens, then every 5 minutes while the tab is visible.

import { VERDICT_LABELS, applyBaseline, markAllSeen, pruneSeen, relativeAge, unseenActivity } from './prs-model.js';

const POLL_MS = 5 * 60 * 1000;
const SEEN_KEY = 'brompton-pr-seen';

let data = null;
let loading = false;
let active = false;
let pollTimer = 0;
let root = null;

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

function checksChip(checks) {
  if (!checks || checks.state === 'none') return '<span class="pr-chip pr-chip-muted">No checks</span>';
  const label = { failing: `${checks.failing.length} failing`, pending: `${checks.pending} running`, passing: 'Checks pass' }[checks.state];
  return `<span class="pr-chip pr-chip-${checks.state}">${esc(label)}</span>`;
}

function failingList(pr) {
  if (!pr.checks?.failing?.length) return '';
  const items = pr.checks.failing.map((c) => `<li>${c.url ? link(c.url, esc(c.name)) : esc(c.name)}</li>`).join('');
  return `<ul class="pr-failing" aria-label="Failing checks">${items}</ul>`;
}

function headerLine(pr) {
  const repo = pr.repo.split('/')[1] || pr.repo;
  return `
    <div class="pr-card-head">
      <span class="pr-repo">${esc(repo)} #${esc(pr.number)}</span>
      ${pr.isDraft ? '<span class="pr-chip pr-chip-muted">Draft</span>' : ''}
      ${pr.ticketId ? `<span class="pr-chip pr-chip-ticket">${esc(pr.ticketId)}</span>` : ''}
    </div>
    <div class="pr-title">${link(pr.links.conversation, esc(pr.title))}</div>`;
}

function sectionLinks(pr) {
  return `<div class="pr-links">
    ${link(pr.links.conversation, 'Conversation')}
    ${link(pr.links.files, 'Files changed')}
    ${link(pr.links.checks, 'Checks')}
  </div>`;
}

function reviewCard(pr) {
  const mine = pr.myLastReview ? `You last ${esc((VERDICT_LABELS[pr.myLastReview.state] || pr.myLastReview.state).toLowerCase())} ${esc(relativeAge(pr.myLastReview.submittedAt))}` : '';
  return `<article class="pr-card" data-pr="${esc(pr.url)}">
    ${headerLine(pr)}
    <div class="pr-meta">
      <span>by ${esc(pr.author)}</span>
      <span>opened ${esc(relativeAge(pr.createdAt))}</span>
      <span>asked ${pr.requestedVia === 'you' ? 'you directly' : `via ${esc(pr.requestedVia)}`}</span>
      ${checksChip(pr.checks)}
    </div>
    ${mine ? `<div class="pr-note">${mine}</div>` : ''}
    ${sectionLinks(pr)}
  </article>`;
}

function verdictRow(pr) {
  const verdicts = pr.verdicts.map((v) => `<li class="pr-verdict pr-verdict-${esc(v.state.toLowerCase())}">${link(v.url, `${esc(v.login)}: ${esc(VERDICT_LABELS[v.state] || v.state)}`)} <span class="pr-age">${esc(relativeAge(v.submittedAt))}</span></li>`);
  const pending = pr.pendingReviewers.map((p) => `<li class="pr-verdict pr-verdict-pending">${esc(p)}: waiting</li>`);
  const all = [...verdicts, ...pending];
  return all.length ? `<ul class="pr-verdicts" aria-label="Reviewers">${all.join('')}</ul>` : '<div class="pr-note">No reviewers yet.</div>';
}

function activityList(items) {
  if (!items.length) return '';
  const label = { review: 'review', comment: 'comment', 'line-comment': 'line comment' };
  const rows = items.slice(0, 6).map((a) => `<li>
      ${link(a.url, `${esc(a.author)} · ${esc(label[a.kind] || a.kind)}${a.path ? ` on ${esc(a.path)}` : ''}`)}
      <span class="pr-age">${esc(relativeAge(a.at))}</span>
      ${a.excerpt ? `<div class="pr-excerpt">${esc(a.excerpt)}</div>` : ''}
    </li>`).join('');
  const more = items.length > 6 ? `<li class="pr-note">and ${items.length - 6} more</li>` : '';
  return `<ul class="pr-activity" aria-label="New since you last looked">${rows}${more}</ul>`;
}

function myCard(pr, seen) {
  const fresh = unseenActivity(pr, seen);
  const flags = [
    pr.conflicts ? '<span class="pr-chip pr-chip-failing">Merge conflicts</span>' : '',
    pr.behind ? '<span class="pr-chip pr-chip-pending">Behind base</span>' : '',
    fresh.length ? `<span class="pr-chip pr-chip-new">${fresh.length} new</span>` : '',
  ].join('');
  return `<article class="pr-card${fresh.length ? ' pr-card-new' : ''}" data-pr="${esc(pr.url)}">
    ${headerLine(pr)}
    <div class="pr-meta">
      <span>updated ${esc(relativeAge(pr.updatedAt))}</span>
      ${checksChip(pr.checks)}
      ${flags}
    </div>
    ${verdictRow(pr)}
    ${failingList(pr)}
    ${activityList(fresh)}
    ${sectionLinks(pr)}
  </article>`;
}

function recentCard(pr) {
  const merged = pr.state === 'MERGED';
  return `<article class="pr-card pr-card-compact" data-pr="${esc(pr.url)}">
    ${headerLine(pr)}
    <div class="pr-meta">
      <span class="pr-chip ${merged ? 'pr-chip-passing' : 'pr-chip-muted'}">${merged ? 'Merged' : 'Closed'}</span>
      <span>${esc(relativeAge(pr.mergedAt || pr.closedAt))}</span>
    </div>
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
  const needs = data?.needsReview || [];
  const mine = data?.mine || [];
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
  const anchor = event.target.closest('a.pr-link');
  const card = anchor?.closest('[data-pr]');
  if (card) markPrSeen(card.getAttribute('data-pr'));
}

function mount() {
  root = document.getElementById('view-prs');
  if (!root || root.dataset.mounted === 'true') return;
  root.dataset.mounted = 'true';
  root.addEventListener('click', onClick);
  // Middle-click opens a link too, so it also counts as looking at the PR.
  root.addEventListener('auxclick', onClick);
  window.addEventListener('workspace-view', onView);
  document.addEventListener('visibilitychange', () => {
    if (active && document.visibilityState === 'visible') void load();
  });
  schedulePoll();
  void load();
}

mount();
