// Manual test checklist panel and ticket-card chip. Pure functions, shared by app.js and the tests.
// `smoke` is what the agent saw in the local browser; `verified` is the developer's tick.
// A smoke PASS highlights a row but is never counted as verified.

const SMOKE_BADGE = {
  PASS: { cls: 'badge-green', text: 'Smoke: pass' },
  FAIL: { cls: 'badge-red', text: 'Smoke: fail' },
  SKIPPED: { cls: 'badge-neutral', text: 'Smoke: skipped' },
  NOT_RUN: { cls: 'badge-neutral', text: 'Smoke: not run' },
};

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function itemsOf(checklist) {
  return Array.isArray(checklist?.items) ? checklist.items.filter((item) => item && typeof item === 'object') : [];
}

/** Counts for the card chip and the panel header, or null when the ticket has no checklist items. */
export function summarizeChecklist(checklist) {
  const items = itemsOf(checklist);
  if (!items.length) return null;
  return {
    total: items.length,
    verified: items.filter((item) => item.verified?.checked === true).length,
    smokePass: items.filter((item) => item.smoke?.status === 'PASS').length,
    smokeFail: items.filter((item) => item.smoke?.status === 'FAIL').length,
  };
}

/** "n of m verified" for the ticket card, or '' when there is nothing to count. */
export function checklistChipHtml(summary) {
  if (!summary || !summary.total) return '';
  const all = summary.verified === summary.total;
  const cls = all ? 'badge-green' : 'badge-neutral';
  const title = `${summary.verified} of ${summary.total} manual checks ticked by you. ${summary.smokePass} passed the agent's local smoke run. Unticked checks block nothing.`;
  return `<span class="badge ${cls} mtc-chip" title="${esc(title)}">${summary.verified} of ${summary.total} verified</span>`;
}

function smokeUrlHtml(url) {
  if (!url) return '<span class="text-muted">none</span>';
  return /^https?:\/\//i.test(url)
    ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(url)}</a>`
    : esc(url);
}

function itemHtml(item, ticketId, openIds) {
  const smoke = item.smoke || {};
  const badge = SMOKE_BADGE[smoke.status] || SMOKE_BADGE.NOT_RUN;
  const checked = item.verified?.checked === true;
  const steps = Array.isArray(item.steps) ? item.steps : [];
  const v = item.verified || {};
  const classes = ['mtc-item', smoke.status === 'PASS' ? 'mtc-smoke-pass' : '', smoke.status === 'FAIL' ? 'mtc-smoke-fail' : '', checked ? 'mtc-verified' : '']
    .filter(Boolean)
    .join(' ');
  return `
    <li class="${classes}" data-mtc-item="${esc(item.id)}">
      <label class="mtc-tick" title="Tick when you have checked this yourself">
        <input type="checkbox" data-mtc-ticket="${esc(ticketId)}" data-mtc-id="${esc(item.id)}" ${checked ? 'checked' : ''} />
        <span class="mtc-title">${esc(item.title || item.id)}</span>
      </label>
      <span class="badge ${badge.cls} mtc-smoke">${badge.text}</span>
      ${item.kind ? `<span class="mtc-kind">${esc(item.kind)}</span>` : ''}
      ${steps.length ? `<ol class="mtc-steps">${steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>` : ''}
      ${item.expected ? `<p class="mtc-expected"><strong>Expected:</strong> ${esc(item.expected)}</p>` : ''}
      <details class="mtc-details" data-mtc-open="${esc(item.id)}" ${openIds.has(item.id) ? 'open' : ''}>
        <summary>What the smoke run saw</summary>
        <dl class="mtc-smoke-facts">
          <dt>URL</dt><dd>${smokeUrlHtml(smoke.url)}</dd>
          <dt>Locale</dt><dd>${smoke.localeKey ? `<code>${esc(smoke.localeKey)}</code>` : '<span class="text-muted">none</span>'}</dd>
          <dt>Seen</dt><dd>${esc(smoke.seen || 'Nothing recorded.')}</dd>
          ${item.specRef ? `<dt>Spec</dt><dd>${esc(item.specRef)}</dd>` : ''}
          ${checked ? `<dt>Ticked</dt><dd>${esc(v.by || 'unknown')}, ${esc(v.on || 'no date')}</dd>` : ''}
        </dl>
        <label class="mtc-note">
          <span>Your note</span>
          <input type="text" maxlength="500" data-mtc-note="${esc(item.id)}" data-mtc-ticket="${esc(ticketId)}" value="${esc(v.note || '')}" />
        </label>
      </details>
    </li>`;
}

/**
 * The checklist panel for the PR & QA tab. `openIds` keeps expanded rows open across re-renders.
 * Returns '' when the ticket has no checklist and no parse error.
 */
export function renderChecklistPanelHtml({ ticketId, checklist, error = '', openIds = new Set() }) {
  if (error) {
    return `<section class="mtc-panel doc-surface"><h3 class="doc-section-title">Manual test checklist</h3><p class="text-muted">${esc(error)}</p></section>`;
  }
  const summary = summarizeChecklist(checklist);
  if (!summary) return '';
  return `
    <section class="mtc-panel doc-surface" aria-label="Manual test checklist">
      <div class="doc-action-bar">
        <div>
          <h3 class="doc-section-title">Manual test checklist</h3>
          <p class="doc-section-subtitle">Tick each check after you have done it yourself. A smoke pass is the agent's local run, not your tick, and unticked checks block nothing.</p>
        </div>
        ${checklistChipHtml(summary)}
      </div>
      <ul class="mtc-list">${itemsOf(checklist).map((item) => itemHtml(item, ticketId, openIds)).join('')}</ul>
    </section>`;
}
