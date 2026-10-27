import assert from "node:assert/strict";
import test from "node:test";

import { analyzePoQuestions } from "./audit-po-questions.mjs";

function documentWith(body) {
  return ["# Wrapper", "", "````markdown", body, "````", ""].join("\n");
}

const originalBs3800 = [
  "## BS-3800 — Find a Store sort order (confirmed)",
  "",
  "Thanks Dave — noted for the team:",
  "",
  "- **Find a Store** lists the **nearest shop first** (Junction shops are **not** pinned above closer retailers).",
  "- When two shops are the **same distance**, order is **alphabetical by shop name** (A–Z).",
  "- The **test ride form** uses the same nearest-first, then name rule for participating shops.",
  "",
  "We will implement against this and update the Technical Analysis estimate to include the shared Find a Store list change.",
].join("\n");

test("rejects the original BS-3800 confirmation note when no question is open", () => {
  const result = analyzePoQuestions({
    text: documentWith(originalBs3800),
    openPoQuestionsCount: 0,
  });

  assert.deepEqual(
    result.errors.map(({ code }) => code).sort(),
    [
      "CLOSED_STATEMENT",
      "CONFIRMATION_NOTE",
      "TOO_MANY_SENTENCES",
      "ZERO_QUESTION_HEADING",
      "ZERO_QUESTION_LIST",
    ]
  );
});

test("accepts one closed sentence", () => {
  const result = analyzePoQuestions({
    text: documentWith("No product decision is open on BS-3800."),
    openPoQuestionsCount: 0,
  });

  assert.deepEqual(result.errors, []);
});

test("accepts a second sentence that names a non-Product dependency", () => {
  const dependencies = [
    "Legal still has to supply the terms text before the form goes live.",
    "The sender address and the subject line are set on the Engage template, so someone with Engage access has to configure them before release.",
    "Someone still has to map the four new event names in the Google Tag Manager container, which sits outside the website repository.",
    "On an article, the minimised tab appears at the same scroll point as the full bar, which follows the open question on BS-3808.",
    "Engineering will read the live German country list before changing the checkout theme.",
    "Development is waiting on the desktop designs and the second ticket for the desktop and mobile split that was agreed on 21 October.",
    "Development uses the translation sheet as the wording for this story, and the store-type list stays on the story that was parked on 9 September 2026.",
  ];

  for (const dependency of dependencies) {
    const result = analyzePoQuestions({
      text: documentWith(`No product decision is open on BS-1. ${dependency}`),
      openPoQuestionsCount: 0,
    });
    assert.deepEqual(result.errors, [], dependency);
  }
});

test("rejects a second sentence that restates the customer decision", () => {
  const result = analyzePoQuestions({
    text: documentWith(
      "No product decision is open on BS-3800. Find a Store lists the nearest shop first."
    ),
    openPoQuestionsCount: 0,
  });

  assert.deepEqual(
    result.errors.map(({ code }) => code),
    ["DECISION_RESTATEMENT"]
  );
});

test("rejects an internal path in a closed fence", () => {
  const result = analyzePoQuestions({
    text: documentWith(
      "No product decision is open on BS-3803. The empty state is specified in `.scratch/work/BS-3799-3803-expanded-empty-state-requirements.md`."
    ),
    openPoQuestionsCount: 0,
  });

  assert.equal(
    result.errors.some(({ code }) => code === "INTERNAL_DETAIL"),
    true
  );
});

test("leaves an open question fence unchanged", () => {
  const result = analyzePoQuestions({
    text: documentWith(
      [
        "## Questions for Product (BS-3799)",
        "",
        "### 1. Which shops should the customer see?",
        "",
        "- **Option A (Nearest)**: The customer sees the closest shop first.",
        "- **Option B (Current page)**: The customer sees today's shop order.",
      ].join("\n")
    ),
    openPoQuestionsCount: 1,
  });

  assert.deepEqual(result.errors, []);
});

test("requires the manifest count before judging a fence", () => {
  const result = analyzePoQuestions({
    text: documentWith("No product decision is open on BS-3800."),
    openPoQuestionsCount: null,
  });

  assert.deepEqual(
    result.errors.map(({ code }) => code),
    ["MANIFEST_COUNT"]
  );
});
