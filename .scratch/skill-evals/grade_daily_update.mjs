// Grades /daily-update eval runs. Usage: node grade_daily_update.mjs <iteration-dir> <evals-dir> [judgments.json]
// judgments.json supplies verdicts for assertions that need reading: { "<case>/<config>/<n>": { "passed": bool, "evidence": "..." } }
import fs from 'node:fs';
import path from 'node:path';

const [iterDir, evalsDir, judgFile] = process.argv.slice(2).map((p) => p && path.resolve(p));
const judg = judgFile && fs.existsSync(judgFile) ? JSON.parse(fs.readFileSync(judgFile, 'utf8')) : {};
const read = (p) => (fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null);

function sections(text) {
  const out = {};
  let cur = null;
  for (const l of text.split(/\r?\n/)) {
    const h = /^##\s+(\w+)/.exec(l);
    if (h) { cur = h[1].toLowerCase(); out[cur] = { heading: l, lines: [] }; continue; }
    if (/^#\s/.test(l) || /^%%/.test(l)) { cur = null; continue; }
    if (cur && /^\s*- /.test(l)) out[cur].lines.push(l);
  }
  return out;
}
function headingOrder(text) {
  const want = ['yesterday', 'today', 'blockers', 'questions'];
  const idx = want.map((w) => text.search(new RegExp(`^##\\s+${w}`, 'im')));
  return idx.every((i) => i >= 0) && idx.every((v, i) => i === 0 || v > idx[i - 1]);
}
const TICKET = /\b(BS|SEC|CLEANUP)-(CVE-\d{4}-\d+|\d+)\b/;

const checks = {
  'fresh-note-for-today': (v, fx) => {
    const t = read(path.join(v, 'Stand-ups', '2026-11-13.md'));
    const s = t ? sections(t) : {};
    const all = t ? Object.values(s).flatMap((x) => x.lines) : [];
    const y = s.yesterday?.lines || [];
    return [
      [Boolean(t) && headingOrder(t), t ? 'headings checked' : 'note missing'],
      null,
      [y.length > 0 && y.length <= 8 && y.filter((l) => !TICKET.test(l)).length <= 1, `${y.length} bullets, ${y.filter((l) => !TICKET.test(l)).length} without ticket id`],
      [Boolean(t) && !all.some((l) => /—|\b[0-9a-f]{7,40}\b|[\w-]+\/[\w./-]+\.(m?js|ts|vue|json|md)\b|[A-Z]:\\/.test(l)), all.filter((l) => /—|\b[0-9a-f]{7,40}\b|[\w-]+\/[\w./-]+\.(m?js|ts|vue|json|md)\b|[A-Z]:\\/.test(l)).slice(0, 2).join(' | ') || 'clean'],
      null,
      [(s.questions?.lines || []).every((l) => /^- \[ \] /.test(l) || /None/.test(l)), (s.questions?.lines || []).slice(0, 3).join(' | ')],
      [read(path.join(v, 'Stand-ups', '2026-11-09.md')) === fx, 'compared with fixture'],
    ];
  },
  'rerun-keeps-my-edits': (v, fx) => {
    const t = read(path.join(v, 'Stand-ups', '2026-11-13.md')) || '';
    const ids = (t.match(/\s\^[a-z0-9-]+\s*$/gm) || []).map((x) => x.trim());
    const dup = ids.filter((x, i) => ids.indexOf(x) !== i);
    return [
      [t.includes('(pinged Sarah at 9:30)'), 'search'],
      [t.includes('Ask Asitha about the sprint demo slot'), 'search'],
      [!/\^y-workflow\s*$/m.test(t), 'search'],
      [dup.length === 0, dup.join(',') || 'no duplicates'],
      null,
      [read(path.join(v, 'Stand-ups', '2026-11-09.md')) === fx, 'compared with fixture'],
    ];
  },
  'backfill-a-missed-day': (v) => {
    const raw = read(path.join(v, 'Stand-ups', '2026-11-12.md'));
    const t = raw && raw.replace(/^%%.*%%\s*$/gm, '');
    return [
      [Boolean(t) && !fs.existsSync(path.join(v, 'Stand-ups', '2026-11-13.md')), `12th ${t ? 'exists' : 'missing'}, 13th ${fs.existsSync(path.join(v, 'Stand-ups', '2026-11-13.md')) ? 'exists' : 'absent'}`],
      null,
      null,
      [Boolean(t) && !/daily-update|stand-?up (skill|note skill)|obsidian skill/i.test(t), t ? (t.match(/.*(daily-update|stand-?up skill).*/i)?.[0] || 'no mention') : 'note missing'],
      [Boolean(t) && headingOrder(t), 'headings checked'],
    ];
  },
};

for (const name of Object.keys(checks)) {
  const fx = read(path.join(evalsDir, name, 'files', 'vault', 'Stand-ups', '2026-11-09.md'));
  const meta = JSON.parse(fs.readFileSync(path.join(iterDir, name, 'eval_metadata.json'), 'utf8'));
  for (const cfg of ['with_skill', 'without_skill']) {
    const runDir = path.join(iterDir, name, cfg);
    if (!fs.existsSync(runDir)) continue;
    const res = checks[name](path.join(runDir, 'outputs', 'vault'), fx);
    const expectations = meta.assertions.map((text, i) => {
      const j = judg[`${name}/${cfg}/${i + 1}`];
      if (res[i]) return { text, passed: Boolean(res[i][0]), evidence: String(res[i][1]) };
      if (j) return { text, passed: Boolean(j.passed), evidence: j.evidence };
      return { text, passed: false, evidence: 'NOT YET JUDGED' };
    });
    const passed = expectations.filter((e) => e.passed).length;
    fs.writeFileSync(path.join(runDir, 'grading.json'), JSON.stringify({
      expectations,
      summary: { passed, failed: expectations.length - passed, total: expectations.length, pass_rate: expectations.length ? passed / expectations.length : 0 },
    }, null, 2));
    console.log(`${name}/${cfg}: ${passed}/${expectations.length}${expectations.some((e) => e.evidence === 'NOT YET JUDGED') ? ' (needs judgments)' : ''}`);
  }
}
