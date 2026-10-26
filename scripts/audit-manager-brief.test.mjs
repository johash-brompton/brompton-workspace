import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import { agentSpecFiles, analyzeBrief, auditTicket, briefTicketIds } from "./audit-manager-brief.mjs";

const manifest = {
  ticketId: "BS-1",
  ticketType: "STORY",
  targetRepositories: ["brompton-vsf"],
  verifiedCommit: "brompton-vsf dev @ 0a068e28",
  openPoQuestionsCount: 0,
  requirementsSummary: { total: 2, green: 2, red: 0 },
  devStoryPoints: { total: 2.0, tier: "M" },
};

const agentSpec = [
  "## 1. Executive Summary",
  "- **Specification Basis**: Final Agreed Requirements",
  "",
  "## 4. Exact Files to Modify & Create",
  "### Modify",
  "| File | Change | Preserve |",
  "| :--- | :--- | :--- |",
  "| `pages/StoreFinder/StoreFinder.vue` (`:29-30`) | Add the label. | `tests/unit/other.spec.ts` |",
  "### Create (if any)",
  "| File | Purpose |",
  "| :--- | :--- |",
  "| `tests/unit/lang/copy.spec.ts` | Lock the copy. |",
  "### Key contracts (interfaces, `ssrRef` keys, env mappings)",
  "- `composables/useStoreFinder/index.ts` holds the state.",
  "",
  "## 5. Technical Blockers & Story Dependencies",
].join("\n");

const sectionsBody = {
  glance: "Customers see the translated label. The change is two files.",
  build: "- **Approach**: We reuse the existing lookup and add one key.",
  flow: [
    "```mermaid",
    "flowchart LR",
    '  page["Find a Store page"] --> lookup["Phrase lookup"]',
    '  lookup --> files["Language files"]',
    '  files --> result["Translated label"]',
    "```",
  ].join("\n"),
  files: [
    "| Change | File | What changes |",
    "| :--- | :--- | :--- |",
    "| Modify | `pages/StoreFinder/StoreFinder.vue` | The page prints the label through the lookup. |",
    "| Create | `tests/unit/lang/copy.spec.ts` | The test locks the copy. |",
  ].join("\n"),
  contain: "- **Stays as it is**: Search keeps the English filter value.",
  prove: "- **Regression checks**: The finder tests stay green.",
  risk: "- **Open decisions**: Product settled the copy on 26 October 2026.",
  questions: "- **Why this approach?** The page already uses the lookup.",
};

function briefWith(overrides = {}, metadata = {}) {
  const body = { ...sectionsBody, ...overrides };
  const meta = {
    Ticket: "`BS-1`",
    "Target Repositories": "`brompton-vsf`",
    "Verified Against": "`dev` @ `0a068e28`",
    "Dev Total SPs": "`2.0 SP`",
    "Complexity Tier": "`M`",
    "Specification Basis": "Final Agreed Requirements",
    ...metadata,
  };
  const parts = [
    "# Engineering Manager Brief — BS-1: Example",
    "",
    ...Object.entries(meta)
      .filter(([, value]) => value !== null)
      .map(([label, value]) => `- **${label}**: ${value}`),
    "",
    ["At a glance", body.glance],
    ["How we will build it", body.build],
    ["Solution flow", body.flow],
    ["Files we will touch", body.files],
    ["How we contain the change", body.contain],
    ["How we prove it is safe", body.prove],
    ["Dependencies, risks, and open decisions", body.risk],
    ["Likely manager questions", body.questions],
  ]
    .filter((entry) => !Array.isArray(entry) || entry[1] !== null)
    .map((entry) => (Array.isArray(entry) ? `## ${entry[0]}\n${entry[1]}\n` : entry));
  return ["# Wrapper", "", "````markdown", ...parts, "````"].join("\n");
}

const codes = (result) => result.errors.map(({ code }) => code).sort();

test("accepts a brief that matches the manifest and agent spec", () => {
  const result = analyzeBrief({ brief: briefWith(), agentSpec, manifest });
  assert.deepEqual(result.errors, []);
});

test("reads only the Modify and Create tables from agent spec section 4", () => {
  assert.deepEqual(
    [...agentSpecFiles(agentSpec)].sort(),
    ["pages/StoreFinder/StoreFinder.vue", "tests/unit/lang/copy.spec.ts"]
  );
});

test("rejects metadata that drifts from the manifest and agent spec", () => {
  const result = analyzeBrief({
    brief: briefWith(
      {},
      {
        Ticket: "`BS-2`",
        "Target Repositories": "`brompton-vsf`, `brompton-cornerstone`",
        "Verified Against": "`dev` @ `1234567`",
        "Dev Total SPs": "`3.0 SP`",
        "Complexity Tier": "`L`",
        "Specification Basis": "Working Fallback pending PO reply on Question 1",
      }
    ),
    agentSpec,
    manifest,
  });
  assert.deepEqual(codes(result), [
    "BASIS_MISMATCH",
    "COMMIT_MISMATCH",
    "ESTIMATE_MISMATCH",
    "REPOSITORY_MISMATCH",
    "TICKET_MISMATCH",
    "TIER_MISMATCH",
  ]);
});

test("rejects a missing spec file and an invented file", () => {
  const files = [
    "| Change | File | What changes |",
    "| :--- | :--- | :--- |",
    "| Modify | `pages/StoreFinder/StoreFinder.vue` | The page prints the label. |",
    "| Modify | `composables/useRandem/index.ts` | The search changes. |",
  ].join("\n");
  const result = analyzeBrief({ brief: briefWith({ files }), agentSpec, manifest });
  assert.deepEqual(codes(result), ["INVENTED_FILE", "MISSING_FILE"]);
});

test("rejects a brief with no diagram and a missing section", () => {
  const result = analyzeBrief({
    brief: briefWith({ flow: "The page calls the lookup.", contain: null }),
    agentSpec,
    manifest,
  });
  assert.deepEqual(codes(result), ["MISSING_DIAGRAM", "MISSING_SECTION"]);
});

test("lets a settled Tier S brief drop the risk section", () => {
  const result = analyzeBrief({
    brief: briefWith({ risk: null }, { "Dev Total SPs": "`1.0 SP`", "Complexity Tier": "`S`" }),
    agentSpec,
    manifest: { ...manifest, devStoryPoints: { total: 1.0, tier: "S" } },
  });
  assert.deepEqual(result.errors, []);
});

test("rejects a brief that hides an open Product decision", () => {
  const result = analyzeBrief({
    brief: briefWith({ risk: "- **Open decisions**: No open decisions remain." }),
    agentSpec,
    manifest: { ...manifest, openPoQuestionsCount: 1 },
  });
  assert.deepEqual(codes(result), ["OPEN_DECISION_HIDDEN"]);
});

test("rejects placeholders, line numbers, and customer data", () => {
  const result = analyzeBrief({
    brief: briefWith({
      glance: "Customers see <the outcome>. Lines 12-30 change.",
      contain: "- **Stays as it is**: The email jane@example.com still arrives.",
    }),
    agentSpec,
    manifest,
  });
  assert.deepEqual(codes(result), ["LINE_NUMBERS", "PLACEHOLDER", "SENSITIVE_DATA"]);
});

test("warns when a bug brief omits its probable cause confidence", () => {
  const result = analyzeBrief({
    brief: briefWith(),
    agentSpec,
    manifest: { ...manifest, ticketType: "BUG" },
  });
  assert.equal(result.warnings.some(({ code }) => code === "BUG_RCA_LABEL"), true);
});

test("audits a ticket folder and fails when the agent spec is missing", () => {
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), "manager-brief-"));
  try {
    const dir = path.join(workDir, "BS-1");
    fs.mkdirSync(dir);
    fs.writeFileSync(path.join(dir, "manifest.json"), JSON.stringify(manifest));
    fs.writeFileSync(path.join(dir, "engineering-manager-brief.md"), briefWith());
    assert.deepEqual(briefTicketIds(workDir), ["BS-1"]);
    assert.equal(
      auditTicket("BS-1", workDir).errors.some(({ code }) => code === "MISSING_AGENT_SPEC"),
      true
    );
    fs.writeFileSync(path.join(dir, "agent-tech-spec.md"), agentSpec);
    const later = new Date(Date.now() + 5000);
    fs.utimesSync(path.join(dir, "engineering-manager-brief.md"), later, later);
    assert.deepEqual(auditTicket("BS-1", workDir).errors, []);
  } finally {
    fs.rmSync(workDir, { recursive: true, force: true });
  }
});
