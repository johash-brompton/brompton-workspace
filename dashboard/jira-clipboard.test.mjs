import assert from "node:assert/strict";
import test from "node:test";

import { copyJiraTechnicalAnalysis, jiraClipboardPayload } from "./public/jira-clipboard.js";

const fileOnly = [
  "The product page can add the test-ride link under the nearest-store link.",
  "",
  "---",
  "",
  "### `pages/Product/Product.vue`",
  "- The nearest-store link is on line 357.",
  "- Add **Test ride a Brompton** with `BrLink`.",
  "  - Read `Category` from the product.",
].join("\n");

const cmsAndFiles = [
  "Editors can change the test-ride sentences without a website release.",
  "",
  "---",
  "",
  "### Bloomreach",
  "- Add a `VueStorefrontTestRideConfig` group.",
  "  - Primary CTA Label (String)",
  "  - Form Intro (Text)",
  "",
  "### `stores/bloomreachVsfConfig.ts`",
  "- Add `testRideConfig` to the store state.",
  "- See [the config guide](https://example.com/config) before editing.",
].join("\n");

test("a file-only analysis becomes nested Jira HTML and plain markdown", () => {
  const payload = jiraClipboardPayload(fileOnly);
  assert.equal(payload.plain, fileOnly);
  assert.equal(
    payload.html,
    [
      "<div>",
      "<p>The product page can add the test-ride link under the nearest-store link.</p>",
      "<hr>",
      "<h3><code>pages/Product/Product.vue</code></h3>",
      "<ul>",
      "<li>The nearest-store link is on line 357.</li>",
      "<li>Add <strong>Test ride a Brompton</strong> with <code>BrLink</code>.",
      "<ul><li>Read <code>Category</code> from the product.</li></ul>",
      "</li>",
      "</ul>",
      "</div>",
    ].join("")
  );
});

test("a content-system analysis keeps the system heading, nested fields, and safe links", () => {
  const { html } = jiraClipboardPayload(cmsAndFiles);
  assert.match(html, /<h3>Bloomreach<\/h3>/);
  assert.match(
    html,
    /<li>Add a <code>VueStorefrontTestRideConfig<\/code> group\.<ul><li>Primary CTA Label \(String\)<\/li><li>Form Intro \(Text\)<\/li><\/ul><\/li>/
  );
  assert.match(html, /<h3><code>stores\/bloomreachVsfConfig.ts<\/code><\/h3>/);
  assert.match(html, /<a href="https:\/\/example.com\/config">the config guide<\/a>/);
  assert.doesNotMatch(html, /<script|javascript:/i);
});

test("unsafe markup is escaped and a non-http link stays text", () => {
  const { html } = jiraClipboardPayload("Keep a <script> tag out of [the page](javascript:alert(1)).");
  assert.match(html, /&lt;script&gt;/);
  assert.doesNotMatch(html, /<script|href="javascript:/i);
});

test("rich copy writes HTML and plain text", async () => {
  const writes = [];
  class FakeItem {
    constructor(data) {
      this.data = data;
    }
  }
  const mode = await copyJiraTechnicalAnalysis(fileOnly, {
    clipboard: {
      write: async (items) => {
        writes.push(items);
      },
      writeText: async () => {
        throw new Error("plain writer should not run");
      },
    },
    ClipboardItem: FakeItem,
  });

  assert.equal(mode, "rich");
  const data = writes[0][0].data;
  assert.equal(await data["text/html"].text(), jiraClipboardPayload(fileOnly).html);
  assert.equal(await data["text/plain"].text(), fileOnly);
});

test("a rejected rich copy falls back to plain text", async () => {
  let plain = "";
  const mode = await copyJiraTechnicalAnalysis("Add the link on line 357.", {
    clipboard: {
      write: async () => {
        throw new Error("rich copy blocked");
      },
      writeText: async (value) => {
        plain = value;
      },
    },
    ClipboardItem: class FakeItem {},
  });
  assert.equal(mode, "plain");
  assert.equal(plain, "Add the link on line 357.");
});

test("a rejected clipboard falls back to the plain-text writer", async () => {
  let plain = "";
  const mode = await copyJiraTechnicalAnalysis("Add the link on line 357.", {
    clipboard: {
      write: async () => {
        throw new Error("rich copy blocked");
      },
      writeText: async () => {
        throw new Error("plain copy blocked");
      },
    },
    ClipboardItem: class FakeItem {},
    writePlain: async (value) => {
      plain = value;
    },
  });
  assert.equal(mode, "plain");
  assert.equal(plain, "Add the link on line 357.");
});
