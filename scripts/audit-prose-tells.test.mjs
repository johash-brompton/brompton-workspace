import assert from "node:assert/strict";
import test from "node:test";

import { analyzeBrief, analyzePoFence, exitCodeFor } from "./audit-prose-tells.mjs";

function brief(sections) {
  return [
    "# BS-1 Example (Colleague Refinement Brief)",
    "",
    "> Banner line with a dash \u2014 ignored.",
    "",
    "## 1. Plain-English Colleague Walkthrough",
    "",
    sections[1] ?? "The form sends one request.",
    "",
    "## 2. How to Defend This in Refinement",
    "",
    sections[2] ?? "The change stays small.",
    "",
    "## 3. Requirements Feasibility & Blast-Radius Matrix",
    "",
    sections[3] ?? "| AC | Status |\n|---|---|\n| AC1 | Green |",
    "",
    "## 4. 3-Bucket Scenario Triage Summary",
    "",
    sections[4] ?? "Nothing is escalated.",
    "",
  ].join("\n");
}

const codes = (list) => list.map(({ code }) => code).sort();

test("a clean brief has no findings", () => {
  const result = analyzeBrief(brief({}));
  assert.deepEqual(result, { errors: [], warnings: [] });
});

test("flags em and en dashes in prose sections as errors", () => {
  const result = analyzeBrief(brief({ 1: "The form sends one request \u2014 then waits.", 4: "Shops sort A\u2013Z." }));
  assert.deepEqual(codes(result.errors), ["DASH", "DASH"]);
});

test("ignores dashes in headings, section 3, tables, fences, blockquotes, inline code, paths, and SP strings", () => {
  const text = brief({
    1: [
      "### Bucket A \u2014 Settled",
      "> Quote \u2014 skipped.",
      "| Col \u2014 one | two |",
      "```mermaid",
      "flowchart TD",
      "  a[\"A \u2014 B\"] --> b",
      "```",
      "The value comes from `a \u2014 b` in `pages/find\u2014store.vue`.",
      "The estimate is BS-3799 (3.0 SP \u2014 store list).",
      "See docs/a\u2014b/notes for detail.",
    ].join("\n"),
    3: "The matrix prose has a dash \u2014 here.",
  });
  assert.deepEqual(analyzeBrief(text), { errors: [], warnings: [] });
});

test("flags not X but Y and not just X, but Y as errors", () => {
  const result = analyzeBrief(
    brief({
      1: "This is not a bug but a missing feature.",
      2: "The change is not just a sort, but a new list.",
    })
  );
  assert.deepEqual(codes(result.errors), ["NOT_JUST_BUT", "NOT_X_BUT_Y"]);
});

test("allows a two-clause contrast with a comma", () => {
  const result = analyzeBrief(brief({ 1: "The API does not return the store type, but the CMS does." }));
  assert.deepEqual(result.errors, []);
});

test("warns on rather than, chatbot residue, and curly quotes", () => {
  const result = analyzeBrief(
    brief({
      1: "We reuse the list rather than build a new one.",
      2: "Certainly the list works. Let me know if this is wrong.",
      4: "The label says \u201CNearest\u201D.",
    })
  );
  assert.deepEqual(result.errors, []);
  assert.deepEqual(codes(result.warnings), ["CHATBOT_RESIDUE", "CURLY_QUOTE", "RATHER_THAN"]);
});

test("warns on three consecutive bullets with the same first two words", () => {
  const result = analyzeBrief(
    brief({
      1: ["- The form sends a request.", "- The form shows a message.", "- **The form** clears the fields."].join("\n"),
    })
  );
  assert.deepEqual(codes(result.warnings), ["REPEATED_OPENER"]);
});

test("treats numbered bold labels as different openers", () => {
  const result = analyzeBrief(
    brief({
      4: ["- **Settled Item 1**: One.", "- **Settled Item 2**: Two.", "- **Settled Item 3**: Three."].join("\n"),
    })
  );
  assert.deepEqual(result.warnings, []);
});

test("does not join bullet runs across a heading", () => {
  const result = analyzeBrief(
    brief({
      1: ["- The form sends.", "- The form shows.", "### 1.2 Next", "- The form clears."].join("\n"),
    })
  );
  assert.deepEqual(result.warnings, []);
});

test("warns on three consecutive sentences with the same first two words", () => {
  const result = analyzeBrief(
    brief({ 2: "The list loads first. The list sorts by distance. The list shows ten shops." })
  );
  assert.deepEqual(codes(result.warnings), ["REPEATED_OPENER"]);
});

test("audits only the first four-backtick fence in po-questions.md", () => {
  const text = [
    "# Wrapper \u2014 heading",
    "",
    "Outside prose \u2014 ignored.",
    "",
    "````markdown",
    "No product decision is open \u2014 on BS-1.",
    "````",
    "",
    "````markdown",
    "Second fence \u2014 ignored.",
    "````",
  ].join("\n");
  const result = analyzePoFence(text);
  assert.deepEqual(codes(result.errors), ["DASH"]);
  assert.equal(result.errors[0].line, 6);
});

test("--warn-only never fails", () => {
  const results = [{ ticketId: "BS-1", errors: [{ code: "DASH" }], warnings: [] }];
  assert.equal(exitCodeFor(results), 1);
  assert.equal(exitCodeFor(results, { warnOnly: true }), 0);
  assert.equal(exitCodeFor([{ ticketId: "BS-2", errors: [], warnings: [{}] }]), 0);
});
