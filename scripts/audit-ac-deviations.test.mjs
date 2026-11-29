import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { analyzeAcDeviations, auditTicket, auditTickets, HANDOVER_HEADING } from "./audit-ac-deviations.mjs";

const SCRIPT = fileURLToPath(new URL("./audit-ac-deviations.mjs", import.meta.url));
const FIXTURES = path.join(path.dirname(fileURLToPath(import.meta.url)), "fixtures", "ac-deviations");

const confirmed = {
  id: "V1",
  ac: 'AC1: "the copy is entirely in German"',
  built: "The store-type dropdown stays in English",
  direction: "narrower",
  decidedBy: "developer",
  decidedOn: "2026-10-26",
  productConfirmation: { ref: "473999", by: "David Tidy", on: "2026-11-13" },
  riskAcceptedBy: null,
};
const unconfirmed = { ...confirmed, id: "V2", productConfirmation: { ref: null, by: null, on: null } };

const codes = (list) => list.map(({ code }) => code);
const run = (manifest, extra = {}) =>
  analyzeAcDeviations({ manifest: { workflowStage: "READY_TO_IMPLEMENT", ...manifest }, ...extra });
const handover = (body) => `### Ready for QA\n\n**${HANDOVER_HEADING} (please test against this):**\n${body}\n`;

const both = handover("- V1: x\n- V2: y");

// Rule 1
test("a manifest with no acDeviations key is legacy: pass with a warning", () => {
  const result = run({ workflowStage: "IN_REVIEW" });
  assert.deepEqual(result.errors, []);
  assert.deepEqual(codes(result.warnings), ["LEGACY_MANIFEST"]);
});

// Rule 2
test("rejects ill-formed and duplicate ids", () => {
  const result = run({ acDeviations: [{ ...confirmed, id: "D1" }, confirmed, { ...confirmed }] });
  assert.deepEqual(codes(result.errors), ["ID_FORMAT", "ID_DUPLICATE"]);
});

test("rejects missing fields, a bad direction and bad dates", () => {
  const { built, ...noBuilt } = confirmed;
  assert.deepEqual(codes(run({ acDeviations: [noBuilt] }).errors), ["MISSING_FIELD"]);
  assert.deepEqual(codes(run({ acDeviations: [{ ...confirmed, direction: "wider" }] }).errors), ["BAD_DIRECTION"]);
  assert.deepEqual(codes(run({ acDeviations: [{ ...confirmed, decidedOn: "2026-02-30" }] }).errors), ["BAD_DATE"]);
  assert.deepEqual(codes(run({ acDeviations: [{ ...confirmed, decidedOn: "26/10/2026" }] }).errors), ["BAD_DATE"]);
  assert.deepEqual(codes(run({ acDeviations: "none" }).errors), ["BAD_TYPE"]);
});

test("rejects a malformed productConfirmation or riskAcceptedBy", () => {
  const noReason = { by: "Johash", on: "2026-11-28" };
  assert.deepEqual(codes(run({ acDeviations: [{ ...confirmed, riskAcceptedBy: noReason }] }).errors), ["BAD_RISK_ACCEPTANCE"]);
  assert.deepEqual(
    codes(run({ acDeviations: [{ ...confirmed, productConfirmation: { ref: "1", by: "", on: null } }] }).errors),
    ["BAD_CONFIRMATION"]
  );
  assert.deepEqual(codes(run({ acDeviations: [{ ...confirmed, productConfirmation: { ref: null } }] }).errors), [
    "BAD_CONFIRMATION",
    "BAD_CONFIRMATION",
  ]);
});

// Rule 3
test("deviations need the handover heading and every id", () => {
  const items = [confirmed, { ...confirmed, id: "V2" }];
  assert.deepEqual(codes(run({ acDeviations: items }, { handoverText: "### Ready for QA\n- V1 V2" }).errors), [
    "HANDOVER_BLOCK_MISSING",
  ]);
  assert.deepEqual(codes(run({ acDeviations: items }, { handoverText: handover("- V1: AC1 says it.") }).errors), [
    "HANDOVER_ID_MISSING",
  ]);
  assert.deepEqual(run({ acDeviations: items }, { handoverText: handover("- V1: x\n- V2: y") }).errors, []);
});

test("an empty array expects the heading and a None line, as a warning", () => {
  const none = handover("None. The build follows every acceptance criterion as written.");
  assert.deepEqual(run({ acDeviations: [] }, { handoverText: none }).warnings, []);
  const missing = run({ acDeviations: [] }, { handoverText: "### Ready for QA\n" });
  assert.deepEqual(missing.errors, []);
  assert.deepEqual(codes(missing.warnings), ["HANDOVER_NONE_MISSING"]);
});

test("a missing handover is skipped before review and an error at IN_REVIEW or DONE", () => {
  assert.deepEqual(run({ acDeviations: [confirmed] }, { handoverText: null }).errors, []);
  for (const workflowStage of ["IN_REVIEW", "DONE"]) {
    const result = run({ workflowStage, acDeviations: [confirmed] }, { handoverText: null });
    assert.deepEqual(codes(result.errors), ["HANDOVER_MISSING"], workflowStage);
  }
  assert.deepEqual(codes(run({ acDeviations: [] }, { handoverText: null, stage: "DONE" }).errors), ["HANDOVER_MISSING"]);
});

test("V1 is not satisfied by V10", () => {
  const result = run({ acDeviations: [confirmed] }, { handoverText: handover("- V10: something else") });
  assert.deepEqual(codes(result.errors), ["HANDOVER_ID_MISSING"]);
});


test("a missing acDeviations key is an error at a gate (explicit stage) and a warning in a sweep", () => {
  const gate = run({ workflowStage: "IN_REVIEW" }, { stage: "IN_REVIEW" });
  assert.deepEqual(codes(gate.errors), ["MISSING_KEY"]);
  const sweep = run({ workflowStage: "IN_REVIEW" });
  assert.deepEqual(sweep.errors, []);
});

test("--stage must be a known stage, case-sensitive", () => {
  assert.throws(() => auditTickets(["BS-9001"], FIXTURES, { stage: "in_review" }), /Unknown --stage/);
  assert.throws(() => auditTickets(["BS-9001"], FIXTURES, { stage: "SHIPPED" }), /Unknown --stage/);
  assert.throws(() => auditTickets(["BS-9001"], FIXTURES, { stage: "" }), /Unknown --stage/);
  assert.equal(auditTickets(["BS-9001"], FIXTURES, { stage: "REFINING" }).length, 1);
  const cli = spawnSync(process.execPath, [SCRIPT, "BS-9001", "--stage=nope"], { encoding: "utf8" });
  assert.equal(cli.status, 2);
});


// Rule 4
test("an unconfirmed deviation is an error at IN_REVIEW and DONE, a warning before", () => {
  for (const workflowStage of ["IN_REVIEW", "DONE"]) {
    const result = run({ workflowStage, acDeviations: [unconfirmed] }, { hasDecisionsFyi: true, handoverText: both });
    assert.deepEqual(codes(result.errors), ["UNCONFIRMED_DEVIATION"], workflowStage);
  }
  const early = run({ acDeviations: [unconfirmed] }, { hasDecisionsFyi: true, handoverText: both });
  assert.deepEqual(early.errors, []);
  assert.deepEqual(codes(early.warnings), ["UNCONFIRMED_DEVIATION"]);
});

test("a verbal confirmation without a Jira reference is still unconfirmed", () => {
  const verbal = { ...unconfirmed, productConfirmation: { ref: null, by: "David Tidy (verbal)", on: "2026-11-26" } };
  const result = run({ workflowStage: "IN_REVIEW", acDeviations: [verbal] }, { hasDecisionsFyi: true, handoverText: both });
  assert.deepEqual(codes(result.errors), ["UNCONFIRMED_DEVIATION"]);
});

test("developer risk acceptance clears the error", () => {
  const accepted = { ...unconfirmed, riskAcceptedBy: { by: "Johash", on: "2026-11-28", reason: "QA is told in the handover" } };
  const result = run({ workflowStage: "IN_REVIEW", acDeviations: [accepted] }, { hasDecisionsFyi: true, handoverText: both });
  assert.deepEqual(result.errors, []);
  assert.deepEqual(result.warnings, []);
});

test("--stage overrides the manifest stage so the audit can run before IN_REVIEW is set", () => {
  const result = run({ acDeviations: [unconfirmed] }, { stage: "IN_REVIEW", hasDecisionsFyi: true, handoverText: both });
  assert.deepEqual(codes(result.errors), ["UNCONFIRMED_DEVIATION"]);
});

// Rule 5
test("unconfirmed deviations without decisions-fyi.md warn", () => {
  const missing = run({ acDeviations: [unconfirmed] }, { hasDecisionsFyi: false });
  assert.deepEqual(codes(missing.warnings), ["UNCONFIRMED_DEVIATION", "DECISIONS_FYI_MISSING"]);
  assert.deepEqual(run({ acDeviations: [confirmed] }, { hasDecisionsFyi: false }).warnings, []);
});

// Fixtures
test("fixture: legacy", () => {
  const result = auditTicket("BS-9001", FIXTURES);
  assert.deepEqual(result.errors, []);
  assert.deepEqual(codes(result.warnings), ["LEGACY_MANIFEST"]);
});

test("fixture: clean confirmed", () => {
  const result = auditTicket("BS-9002", FIXTURES);
  assert.deepEqual(result.errors, []);
  assert.deepEqual(result.warnings, []);
});

test("fixture: unconfirmed at IN_REVIEW (modelled on BS-1400 D4 and D5)", () => {
  const result = auditTicket("BS-9003", FIXTURES);
  assert.deepEqual(codes(result.errors), ["UNCONFIRMED_DEVIATION", "UNCONFIRMED_DEVIATION"]);
  assert.deepEqual(result.warnings, []);
});

test("fixture: handover missing the block", () => {
  const result = auditTicket("BS-9004", FIXTURES);
  assert.deepEqual(codes(result.errors), ["HANDOVER_BLOCK_MISSING"]);
});

test("fixture: empty array with the None line", () => {
  const result = auditTicket("BS-9005", FIXTURES);
  assert.deepEqual(result.errors, []);
  assert.deepEqual(result.warnings, []);
});

test("a missing manifest is an error", () => {
  assert.deepEqual(codes(auditTicket("BS-9999", FIXTURES).errors), ["MISSING_FILE"]);
});

test("CRLF line endings are read the same way", () => {
  const crlf = handover("- V1: x\n\n**What was built:**\n- y").replace(/\n/g, "\r\n");
  assert.deepEqual(run({ acDeviations: [confirmed] }, { handoverText: crlf }).errors, []);
  const none = handover("None. The build follows every acceptance criterion as written.").replace(/\n/g, "\r\n");
  assert.deepEqual(run({ acDeviations: [] }, { handoverText: none }).warnings, []);
});

test("the deviation block stops at the next bold label or heading", () => {
  const items = [confirmed, { ...confirmed, id: "V2" }];
  const elsewhere = handover("- V2: x\n\n**What was built:**\n- V1 is mentioned only here");
  assert.deepEqual(codes(run({ acDeviations: items }, { handoverText: elsewhere }).errors), ["HANDOVER_ID_MISSING"]);
  const afterHeading = handover("- V2: x\n\n### Another section\nV1");
  assert.deepEqual(codes(run({ acDeviations: items }, { handoverText: afterHeading }).errors), ["HANDOVER_ID_MISSING"]);
  const noneElsewhere = handover("\n**What was built:**\nNone. nope");
  assert.deepEqual(codes(run({ acDeviations: [] }, { handoverText: noneElsewhere }).warnings), ["HANDOVER_NONE_MISSING"]);
});

test("a missing acDeviations key is an error at a gate (explicit stage) and a warning in a sweep", () => {
  const gate = run({ workflowStage: "IN_REVIEW" }, { stage: "IN_REVIEW" });
  assert.deepEqual(codes(gate.errors), ["MISSING_KEY"]);
  const sweep = run({ workflowStage: "IN_REVIEW" });
  assert.deepEqual(sweep.errors, []);
  assert.deepEqual(codes(sweep.warnings), ["LEGACY_MANIFEST"]);
});

test("--stage must be a known stage, case-sensitive", () => {
  assert.throws(() => auditTickets(["BS-9001"], FIXTURES, { stage: "in_review" }), /Unknown --stage/);
  assert.throws(() => auditTickets(["BS-9001"], FIXTURES, { stage: "SHIPPED" }), /Unknown --stage/);
  assert.throws(() => auditTickets(["BS-9001"], FIXTURES, { stage: "" }), /Unknown --stage/);
  assert.equal(auditTickets(["BS-9001"], FIXTURES, { stage: "REFINING" }).length, 1);
  const cli = spawnSync(process.execPath, [SCRIPT, "BS-9001", "--stage=nope"], { encoding: "utf8" });
  assert.equal(cli.status, 2);
});

test("an invalid or BOM manifest is MANIFEST_INVALID and --all keeps going", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ac-audit-"));
  try {
    const put = (id, body) => {
      fs.mkdirSync(path.join(dir, id));
      fs.writeFileSync(path.join(dir, id, "manifest.json"), body);
    };
    put("BS-1", "{ not json");
    put("BS-2", "﻿" + JSON.stringify({ workflowStage: "REFINING", acDeviations: [] }));
    put("BS-3", JSON.stringify({ workflowStage: "REFINING", acDeviations: [] }));
    const results = auditTickets(["--all"], dir);
    assert.deepEqual(results.map((r) => r.ticketId), ["BS-1", "BS-2", "BS-3"]);
    assert.deepEqual(codes(results[0].errors), ["MANIFEST_INVALID"]);
    assert.deepEqual(codes(results[1].errors), ["MANIFEST_INVALID"]);
    assert.match(results[1].errors[0].message, /BOM/);
    assert.deepEqual(results[2].errors, []);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
