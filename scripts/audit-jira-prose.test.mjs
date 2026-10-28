import assert from "node:assert/strict";
import test from "node:test";

import { analyzeDocument } from "./audit-jira-prose.mjs";

function documentWith(body) {
  return ["# Wrapper", "", "````markdown", body.trim(), "````"].join("\n");
}

const fileOnly = `
The product page can add the test-ride link under the nearest-store link.

---

### \`pages/Product/Product.vue\`
- The nearest-store link is on line 357.
- Add the test-ride link under it with \`BrLink\`.
  - The link reads the product custom field \`Category\`.
- The search result stays on the existing \`ssrRef\` key.
`;

const cmsAndFiles = `
Editors can change the test-ride sentences in Bloomreach without a website release.

---

### Bloomreach
- Each market already has a Vue Storefront config document.
- Add a \`VueStorefrontTestRideConfig\` group to \`vue-storefront/config\`.
  - Primary CTA Label (String)
  - Form Intro (Text)

### \`stores/bloomreachVsfConfig.ts\`
- Add \`testRideConfig\` to \`BloomreachVsfConfigStoreState\`.

### \`types/bloomreach/VueStorefrontConfigBR.ts\`
- Export \`VueStorefrontTestRideConfigBR\` and attach it at line 123.
`;

test("accepts a file-only house-format analysis", () => {
  const result = analyzeDocument({ text: documentWith(fileOnly) });
  assert.deepEqual(result.errors, []);
});

test("accepts a content system followed by the files that read it", () => {
  const result = analyzeDocument({ text: documentWith(cmsAndFiles) });
  assert.deepEqual(result.errors, []);
});

test("rejects sizing arithmetic and keeps repository paths in the fence", () => {
  const result = analyzeDocument({
    text: documentWith(`
The dealer email can include the time the customer pressed send.

---

### \`pages/TestRide/TestRide.vue\`
- **Why this size**: Base \`1.0\` + UI \`0.5\`.
- The change lives in \`pages/TestRide/TestRide.vue\`.
`),
  });

  assert.deepEqual(
    result.errors.map(({ code }) => code),
    ["SIZING_ARITHMETIC"]
  );
});

test("rejects an unlabelled either/or and accepts the same choice when it is labelled", () => {
  const unlabelled = analyzeDocument({
    text: documentWith(`
The sticky bar can reuse the product page link.

---

### \`components/brompton/molecules/ProductStickyBar/ProductStickyBar.vue\`
- Either the page reads \`Category\` or the sticky bar receives the bike line as a prop.
`),
  });
  assert.deepEqual(
    unlabelled.errors.map(({ code }) => code),
    ["UNVERIFIED_ALTERNATIVE"]
  );

  const labelled = analyzeDocument({
    text: documentWith(`
The sticky bar can reuse the product page link.

---

### \`components/brompton/molecules/ProductStickyBar/ProductStickyBar.vue\`
- **Open choice**: Either the page reads \`Category\` or the sticky bar receives the bike line as a prop. Confirm the source with Product before implementation.
`),
  });
  assert.deepEqual(labelled.errors, []);
});

test("rejects an empty section and a generic section", () => {
  const empty = analyzeDocument({
    text: documentWith(`
The product page can add the test-ride link.

---

### \`pages/Product/Product.vue\`

### \`components/brompton/molecules/ProductStickyBar/ProductStickyBar.vue\`
- Add the same link on line 55.
`),
  });
  assert.deepEqual(
    empty.errors.map(({ code }) => code),
    ["EMPTY_SECTION"]
  );

  const generic = analyzeDocument({
    text: documentWith(`
The product page can add the test-ride link.

---

### Files
- Add the link under the nearest-store link.
`),
  });
  assert.deepEqual(
    generic.errors.map(({ code }) => code).sort(),
    ["GENERIC_SECTION", "MISSING_SECTION"]
  );
});

test("rejects the old customer-narrative headings", () => {
  const result = analyzeDocument({
    text: documentWith("## Summary and approach\nCustomers can choose a bike before they request a test ride."),
  });
  assert.equal(
    result.errors.some(({ code }) => code === "LEGACY_FORMAT"),
    true
  );
  assert.equal(
    result.errors.some(({ code }) => code === "MISSING_DIVIDER"),
    true
  );
});

test("reports exact explanatory prose repeated in a sibling story", () => {
  const repeated =
    "Bloomreach supplies this market-specific sentence, and the page uses UK English when editors leave it empty.";
  const body = `
${repeated}

---

### \`stores/bloomreachVsfConfig.ts\`
- Read the sentence from the market document.
`;
  const result = analyzeDocument({
    text: documentWith(body),
    siblings: [
      {
        file: ".scratch/work/BS-2/jira-tech-analysis.md",
        text: documentWith(body.replace("Read the sentence", "Map the sentence")),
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
    text: documentWith(`
${sentences}

---

### \`composables/useStoreFinder/index.ts\`
- Keep the existing search call on line 88.
`),
  });

  assert.deepEqual(result.errors, []);
  assert.equal(result.warnings.some(({ code }) => code === "UNIFORM_RHYTHM"), true);
});
