# Manual test checklist: remaining work (2026-11-16)

Done already (see `.wiki/LOG.md`, 2026-11-16 evolve): Step 6a in `.cursor/skills/implement-ticket/SKILL.md`, `manual-test-checklist.template.json`, `manifest.schema.json` `artifacts.manualTestChecklist`.

Decisions: file is `.scratch/work/<ID>/manual-test-checklist.json`; the agent writes `smoke`, only the developer writes `verified` through the dashboard; unticked items block nothing.

## 1. Re-mirror (clears the one `npm test` failure)
Run `npm run setup` so `.claude/skills/implement-ticket/SKILL.md` matches `.cursor/`.

## 2. Dashboard (`dashboard/`)
- `ticket-artifacts.mjs`: register `manualTestChecklist: 'manual-test-checklist.json'` beside `prAndQaHandover` (lines 10 and 29 pattern; the JSON has no template-copy step, so only the artifact name list).
- `server.mjs`: add an endpoint that takes `{ticket, id, checked, note}` and rewrites only `items[].verified` (`checked`, `by` from the git user, `on` today, `note`) in that ticket's file. Refuse any other field, any path outside `.scratch/work/<ID>/`, and an unknown `id`. Same token and grant rules as the existing file PUT.
- `public/app.js`: ticket detail panel listing items. Each row shows the title, steps, expected result, a smoke badge (PASS green, FAIL red, SKIPPED and NOT_RUN grey, with URL, locale and "seen" on expand), and a tick box. Smoke PASS rows get a highlight but start unticked.
- Ticket card chip: "n of m verified". No stage or notification change.
- Tests: endpoint rejects extra fields and bad paths; a re-render keeps ticks; chip counts.

## 3. Docs prose
One short mention each in `AGENTS.md` (section 1.1 or the `/implement-ticket` description), `README.md`, and `USAGE_GUIDE.md` (artifact list). Run the humanizer file-mode pass on the two guides. `brompton-overrides.md` needs no row: the JSON has no prose fence.
