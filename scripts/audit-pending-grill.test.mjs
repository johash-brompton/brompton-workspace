import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { analyzePendingGrill, auditTicket, auditTickets, GATED_STAGES, parsePendingItems } from "./audit-pending-grill.mjs";

const SCRIPT = fileURLToPath(new URL("./audit-pending-grill.mjs", import.meta.url));
const FIXTURES = path.join(path.dirname(fileURLToPath(import.meta.url)), "fixtures", "pending-grill");

const codes = (list) => list.map(({ code }) => code);
const withPending = "## Pending (no developer present)\n\n- **P1 (Question)**: Drop it?\n";

test("only the stages past BLOCKED_ON_PO are gated", () => {
  assert.deepEqual(GATED_STAGES, ["READY_FOR_TECH_SPEC", "READY_TO_IMPLEMENT", "IN_REVIEW", "DONE"]);
});

test("parses top-level bullets and ignores nested ones", () => {
  const text = `${withPending}  - Question for the developer: keep it?\n- **P2 (Another)**: Yes?\n`;
  assert.deepEqual(parsePendingItems(text), ["P1 (Question): Drop it?", "P2 (Another): Yes?"]);
});

test("parses sub-headings and stops at the next section", () => {
  const text = "## Pending (no developer present)\n\n### P1 — First\n\n- note\n\n### P2 — Second\n\n## Settled decisions\n\n### D1 — Not pending\n";
  assert.deepEqual(parsePendingItems(text), ["P1 — First", "P2 — Second"]);
});

test("None and Nothing mean no pending items, in any common spelling", () => {
  for (const body of ["None.", "None", "- None", "*None.*", "Nothing is pending. D5 was answered.", ""]) {
    assert.deepEqual(parsePendingItems(`## Pending (no developer present)\n\n${body}\n\n## Settled\n\n- D1\n`), [], body);
  }
});

test("no Pending heading means no pending items, and unstructured text counts as one item", () => {
  assert.deepEqual(parsePendingItems("# Grill\n\n## Open decisions\n\n- D1\n"), []);
  assert.deepEqual(parsePendingItems("## Pending\n\nStill waiting on the developer about the label.\n"), ["Still waiting on the developer about the label."]);
});

test("handles CRLF and a BOM", () => {
  assert.equal(parsePendingItems(`﻿${withPending.replace(/\n/g, "\r\n")}`).length, 1);
});

test("a pending item blocks every stage past BLOCKED_ON_PO", () => {
  for (const stage of GATED_STAGES) {
    const result = analyzePendingGrill({ manifest: { workflowStage: stage }, grillText: withPending });
    assert.deepEqual(codes(result.errors), ["PENDING_GRILL"], stage);
    assert.match(result.errors[0].message, /BLOCKED_ON_PO/);
    assert.match(result.errors[0].message, /P1 \(Question\)/);
  }
});

test("a pending item is fine at REFINING, BLOCKED_ON_PO and CLOSED", () => {
  for (const stage of ["REFINING", "BLOCKED_ON_PO", "CLOSED"]) {
    assert.deepEqual(analyzePendingGrill({ manifest: { workflowStage: stage }, grillText: withPending }).errors, [], stage);
  }
});

test("--stage checks the stage a skill is about to set, not the manifest's current one", () => {
  const manifest = { workflowStage: "BLOCKED_ON_PO" };
  assert.deepEqual(codes(analyzePendingGrill({ manifest, grillText: withPending, stage: "READY_FOR_TECH_SPEC" }).errors), ["PENDING_GRILL"]);
  assert.deepEqual(analyzePendingGrill({ manifest: { workflowStage: "DONE" }, grillText: withPending, stage: "BLOCKED_ON_PO" }).errors, []);
});

test("no grill-log.md passes; no stage at all warns", () => {
  assert.deepEqual(analyzePendingGrill({ manifest: { workflowStage: "DONE" }, grillText: null }).errors, []);
  assert.deepEqual(codes(analyzePendingGrill({ manifest: {}, grillText: withPending }).warnings), ["NO_STAGE"]);
});

test("fixture BS-9001: pending items at READY_TO_IMPLEMENT fail and name both items", () => {
  const result = auditTicket("BS-9001", FIXTURES);
  assert.deepEqual(codes(result.errors), ["PENDING_GRILL"]);
  assert.equal(result.pending.length, 2);
  assert.equal(result.errors[0].file, ".scratch/work/BS-9001/grill-log.md");
});

test("fixture BS-9002: the same pending items at BLOCKED_ON_PO pass", () => {
  assert.deepEqual(auditTicket("BS-9002", FIXTURES).errors, []);
});

test("fixture BS-9003 and BS-9005: an empty Pending section passes at a later stage", () => {
  assert.deepEqual(auditTicket("BS-9003", FIXTURES).errors, []);
  assert.deepEqual(auditTicket("BS-9005", FIXTURES).errors, []);
});

test("fixture BS-9004: sub-heading items at DONE fail and the Settled section is not counted", () => {
  const result = auditTicket("BS-9004", FIXTURES);
  assert.deepEqual(codes(result.errors), ["PENDING_GRILL"]);
  assert.equal(result.pending.length, 2);
});

test("fixture BS-9006: a ticket with no grill-log.md passes", () => {
  assert.deepEqual(auditTicket("BS-9006", FIXTURES).errors, []);
});

test("a missing ticket is a MISSING_FILE error", () => {
  assert.deepEqual(codes(auditTicket("BS-9999", FIXTURES).errors), ["MISSING_FILE"]);
});

test("--all finds every fixture ticket", () => {
  assert.equal(auditTickets(["--all"], FIXTURES).length, 6);
});

test("an unknown --stage is a usage error", () => {
  assert.throws(() => auditTickets(["BS-9001"], FIXTURES, { stage: "in_review" }), /Unknown --stage/);
  assert.throws(() => auditTickets(["BS-9001"], FIXTURES, { stage: "" }), /Unknown --stage/);
  assert.equal(spawnSync(process.execPath, [SCRIPT, "BS-9001", "--stage=nope"], { encoding: "utf8" }).status, 2);
  assert.equal(spawnSync(process.execPath, [SCRIPT], { encoding: "utf8" }).status, 2);
});

test("CLI exit codes: 1 on a gate error, 0 with --warn-only, 0 when clean", () => {
  const run = (...args) => spawnSync(process.execPath, [SCRIPT, ...args, `--work-dir=${FIXTURES}`], { encoding: "utf8" });
  assert.equal(run("--all").status, 1);
  const warnOnly = run("--all", "--warn-only");
  assert.equal(warnOnly.status, 0);
  assert.match(warnOnly.stdout, /WARN PENDING_GRILL/);
});

test("every Pending section is read, not only the first", () => {
  const log = "## Pending (no developer present)\n\nNone.\n\n## Settled decisions\n\n- D1\n\n## Pending (no developer present)\n\n- **P2**: open\n";
  assert.deepEqual(parsePendingItems(log), ["P2: open"]);
});

test("a line that only starts with None or Nothing is still an item", () => {
  assert.deepEqual(parsePendingItems("## Pending\n\nNone of these are settled: ask D1\n"), ["None of these are settled: ask D1"]);
  assert.deepEqual(parsePendingItems("## Pending\n\nNo pending items.\n"), []);
  assert.deepEqual(parsePendingItems("## Pending\n\nN/A\n"), []);
  assert.deepEqual(parsePendingItems("## Pending\n\nNothing is pending. D5 was answered on 22 Nov.\n"), []);
});

test("a heading that only starts with the word Pending is not a Pending section", () => {
  assert.deepEqual(parsePendingItems("## Pending decisions resolved\n\n- D1 answered\n"), []);
  assert.deepEqual(parsePendingItems("## Pending\n\n- P1 open\n"), ["P1 open"]);
});
