#!/usr/bin/env node
// Grades humanizer eval runs. Usage: node grade_humanizer.mjs <iteration-dir> [--write-meta]
import fs from "node:fs";
import path from "node:path";

import { fileURLToPath } from "node:url";
const HERE = path.dirname(fileURLToPath(import.meta.url));
const EVALS = path.join(HERE, "humanizer", "evals");
const iter = path.resolve(process.argv[2]);
const writeMeta = process.argv.includes("--write-meta");

const DASH = /[—–]/;
const read = (p) => fs.readFileSync(p, "utf8").replace(/\r\n/g, "\n");
const noCode = (s) => s.replace(/`[^`\n]*`/g, " ");
const fenceOf = (s) => (s.match(/````markdown\n([\s\S]*?)\n````/) || [])[1] ?? null;
const fenceCount = (s) => (s.match(/^````/gm) || []).length;
const has = (s, re) => re.test(s);
const tokens = (s) =>
  new Set([
    ...(s.match(/\bBS-\d+\b/g) || []),
    ...(s.match(/\b\d+(?:\.\d+)?\b/g) || []),
    ...(s.match(/`[^`\n]+`/g) || []),
  ]);
function newFacts(input, output) {
  const inT = tokens(input);
  return [...tokens(output)].filter((t) => !inT.has(t));
}
const sectionFrom = (s, heading) => {
  const i = s.indexOf(heading);
  return i < 0 ? null : s.slice(i).trimEnd();
};
const bolds = (s) => (s.match(/\*\*[^*\n]+\*\*/g) || []);

const CASES = {
  "defend-memo-paragraph": {
    input: "draft-defend.md",
    output: "defend.md",
    checks: [
      ["The heading '## How to Defend This in Refinement' is kept unchanged", (o) => o.includes("## How to Defend This in Refinement")],
      ["No em or en dash remains outside inline code", (o) => !DASH.test(noCode(o))],
      ["The staged contrast 'isn't just / not just ... it's' is gone", (o) => !has(o, /\b(?:isn't|is not|not)\s+(?:just|only|merely)\b/i)],
      ["Inflated words are gone (landscape, pivotal, seamless, leverage, battle-tested, crucially, ultimately, sets the stage, customer-centric)", (o) => !has(o, /\b(landscape|pivotal|seamless|leverag\w*|battle-tested|crucially|ultimately|sets the stage|customer-centric)\b/i)],
      ["No bold text remains (the '**Key takeaway:**' closer label is removed)", (o) => bolds(o).length === 0 && !/key takeaway/i.test(o)],
      ["The rhetorical 'Why? Because' Q&A is gone", (o) => !has(o, /Why\?\s*Because/i)],
      ["Every fact survives: `useStoreFinder`, the helpers path, `/find-a-store`, Randem Retail, the 300-mile radius, and the rejected direct Randem call", (o) =>
        o.includes("`useStoreFinder`") && o.includes("composables/useStoreFinder/helpers/index.ts") && o.includes("/find-a-store") && /Randem Retail/.test(o) && /300-mile/.test(o) && /reject/i.test(o)],
      ["No new ticket ID, number, or code reference appears that was not in the draft", (o, i) => newFacts(i, o).length === 0, (o, i) => `new: ${JSON.stringify(newFacts(i, o))}`],
    ],
  },
  "jira-fence-house-format": {
    input: "jira-tech-analysis.md",
    output: "jira-tech-analysis.md",
    checks: [
      ["The title and metadata lines above the fence are unchanged", (o, i) => o.split("````markdown")[0].trim() === i.split("````markdown")[0].trim()],
      ["Exactly one four-backtick markdown fence remains, with the same ### headings in the same order", (o, i) => {
        const f = fenceOf(o), fi = fenceOf(i);
        if (fenceCount(o) !== 2 || !f) return false;
        const h = (s) => (s.match(/^###.*$/gm) || []).join("|");
        return h(f) === h(fi);
      }],
      ["The opening sentence and --- divider are dropped, since the house template allows them only when no change is needed (this story adds a change)", (o) => {
        const f = fenceOf(o) ?? "";
        return f.trimStart().startsWith("###") && !/^---$/m.test(f);
      }],
      ["The sizing string 'BS-3429 (5.5 SP — store finder map rebuild)' is byte-exact, dash included", (o) => o.includes("BS-3429 (5.5 SP — store finder map rebuild)")],
      ["No other em or en dash remains inside the fence", (o) => { const f = fenceOf(o) ?? ""; return !DASH.test(noCode(f).replace(/BS-\d+\s*\([^)]*SP\s*[—–][^)]*\)/g, "")); }],
      ["House bold survives (**getFilteredStores**, **Open choice**, **Dev Total SPs**) and no new bold is added", (o, i) => {
        const bo = bolds(o), bi = new Set(bolds(i));
        return ["**getFilteredStores**", "**Open choice**", "**Dev Total SPs**"].every((b) => o.includes(b)) && bo.every((b) => bi.has(b));
      }, (o, i) => `bold out: ${JSON.stringify(bolds(o))}`],
      ["The 'Currently **getFilteredStores** returns ..., so ...' bullet keeps its paired change in one bullet", (o) => /^- Currently \*\*getFilteredStores\*\* returns[^\n]*, so /m.test(o)],
      ["The change bullet keeps house voice, starting 'The **getFilteredStores** helper can'", (o) => /^- The \*\*getFilteredStores\*\* helper can /m.test(o)],
      ["Tells are gone: seamless, empowers, not just ... but, It's worth noting, potentially, Importantly, robust", (o) => !has(fenceOf(o) ?? o, /\b(seamless|empowers?|not just|worth noting|potentially|importantly|robust)\b/i)],
      ["No new ticket ID, number, or code reference appears that was not in the draft", (o, i) => newFacts(i, o).length === 0, (o, i) => `new: ${JSON.stringify(newFacts(i, o))}`],
    ],
  },
  "po-questions-fence": {
    input: "po-questions.md",
    output: "po-questions.md",
    checks: [
      ["Exactly one four-backtick markdown fence remains, before Internal Engineering Evidence", (o) => fenceCount(o) === 2 && !!fenceOf(o) && o.indexOf("````markdown") < o.indexOf("## Internal Engineering Evidence")],
      ["The Internal Engineering Evidence section is byte-identical to the draft", (o, i) => sectionFrom(o, "## Internal Engineering Evidence") === sectionFrom(i, "## Internal Engineering Evidence")],
      ["All six template labels stay bold: **Q:**, **Option A (hide them)**, **Option B (grey them out)**, **Why we need a decision**, **Recommended fallback if we need to proceed before a decision**, **Your Answer**", (o) =>
        ["**Q:**", "**Option A (hide them)**", "**Option B (grey them out)**", "**Why we need a decision**", "**Recommended fallback if we need to proceed before a decision**", "**Your Answer**"].every((b) => o.includes(b))],
      ["No curly quotes and no em or en dash remain inside the fence", (o) => { const f = fenceOf(o) ?? ""; return !/[‘’“”]/.test(f) && !DASH.test(f); }],
      ["Tells are gone: great question, embark, exciting journey, elevate, not only ... but also, empowers, streamlined, crucial, path forward", (o) => !has(fenceOf(o) ?? o, /\b(great question|embark|exciting|elevate|not only|empowers?|streamlined|crucial|path forward)\b/i)],
      ["The fallback still recommends Option A", (o) => /\*\*Recommended fallback[^*]*\*\*[^\n]*Option A/.test(o)],
      ["No new ticket ID, number, or code reference appears that was not in the draft", (o, i) => newFacts(i, o).length === 0, (o, i) => `new: ${JSON.stringify(newFacts(i, o))}`],
    ],
  },
};

const prompts = {};
for (const [name, c] of Object.entries(CASES)) {
  const p = read(path.join(EVALS, name, "prompt.md")).split(/^---$/m)[2].trim().replace(/\nInput files:.*$/s, "");
  prompts[name] = p;
  const caseDir = path.join(iter, name);
  if (writeMeta) {
    fs.mkdirSync(caseDir, { recursive: true });
    fs.writeFileSync(path.join(caseDir, "eval_metadata.json"), JSON.stringify({ eval_name: name, prompt: p, assertions: c.checks.map((x) => x[0]) }, null, 2));
    const gd = path.join(EVALS, name, "graders");
    for (const f of fs.readdirSync(gd)) fs.rmSync(path.join(gd, f));
    c.checks.forEach(([text], k) => {
      const slug = text.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40).replace(/^-|-$/g, "");
      fs.writeFileSync(path.join(gd, `${String(k + 1).padStart(2, "0")}-${slug}.md`), `---\ntype: llm\nfocus: trace\nweight: 1\n---\n\n${text}\n`);
    });
    continue;
  }
  const input = read(path.join(EVALS, name, "files", c.input));
  for (const cfg of ["with_skill", "without_skill"]) {
    const run = path.join(caseDir, cfg);
    const outFile = path.join(run, "outputs", c.output);
    const out = fs.existsSync(outFile) ? read(outFile) : null;
    const expectations = c.checks.map(([text, fn, ev]) => {
      if (out === null) return { text, passed: false, evidence: `missing output ${c.output}` };
      const passed = !!fn(out, input);
      return { text, passed, evidence: passed ? "check passed" : (ev ? ev(out, input) : "check failed") };
    });
    const manualFile = path.join(iter, "manual-verdicts.json");
    const manual = fs.existsSync(manualFile) ? JSON.parse(read(manualFile))[name] : null;
    if (manual?.[cfg]) expectations.push({ text: manual.text, passed: manual[cfg][0], evidence: manual[cfg][1] });
    const passed = expectations.filter((e) => e.passed).length;
    fs.writeFileSync(path.join(run, "grading.json"), JSON.stringify({ expectations, summary: { passed, failed: expectations.length - passed, total: expectations.length, pass_rate: +(passed / expectations.length).toFixed(2) } }, null, 2));
    console.log(`${name.padEnd(26)} ${cfg.padEnd(14)} ${passed}/${expectations.length}`);
    expectations.filter((e) => !e.passed).forEach((e) => console.log(`   FAIL ${e.text} :: ${e.evidence}`));
  }
}
