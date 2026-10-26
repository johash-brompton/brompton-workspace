import assert from "node:assert/strict";
import test from "node:test";

import { analyzeDocument } from "./audit-jira-prose.mjs";

function documentWith(body) {
  return [
    "# Wrapper",
    "",
    "````markdown",
    "# Technical Analysis — BS-1: Example",
    "",
    "- **Target Repository**: `brompton-vsf`",
    "- **Dev Total SPs**: `1.0 SP`",
    "",
    body,
    "````",
  ].join("\n");
}

test("accepts concise customer-facing prose", () => {
  const result = analyzeDocument({
    text: documentWith(
      "## Summary and approach\nCustomers can choose a bike before they request a test ride. The page keeps that choice when they select a shop."
    ),
  });

  assert.deepEqual(result.errors, []);
});

test("rejects sizing arithmetic and internal paths inside the Jira fence", () => {
  const result = analyzeDocument({
    text: documentWith(
      [
        "## 5. Estimated effort",
        "- **Why this size**: Base `1.0` + UI `0.5`.",
        "- The change lives in `pages/TestRide/TestRide.vue`.",
      ].join("\n")
    ),
  });

  assert.deepEqual(
    result.errors.map(({ code }) => code).sort(),
    ["INTERNAL_DETAIL", "SIZING_ARITHMETIC"]
  );
});

test("reports exact explanatory prose repeated in a sibling story", () => {
  const repeated =
    "Bloomreach supplies this market-specific sentence, and the page uses UK English when editors leave it empty.";
  const result = analyzeDocument({
    text: documentWith(`## Summary and approach\n${repeated}`),
    siblings: [
      {
        file: ".scratch/work/BS-2/jira-tech-analysis.md",
        text: documentWith(`## Summary and approach\n${repeated}`),
      },
    ],
  });

  assert.equal(
    result.warnings.some(({ code }) => code === "CROSS_TICKET_REPETITION"),
    true
  );
});

test("keeps rhythm as a warning rather than a hard failure", () => {
  const sentences = [
    "Customers open the page and see nearby shops.",
    "Customers choose a shop and see its details.",
    "Customers select a bike and keep their choice.",
    "Testers decline location access and see the fallback.",
    "Editors leave content empty and see English copy.",
    "Developers reuse the search and preserve store order.",
  ].join(" ");
  const result = analyzeDocument({
    text: documentWith(`## Summary and approach\n${sentences}`),
  });

  assert.deepEqual(result.errors, []);
  assert.equal(result.warnings.some(({ code }) => code === "UNIFORM_RHYTHM"), true);
});
