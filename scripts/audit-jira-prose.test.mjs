import assert from "node:assert/strict";
import test from "node:test";

import { analyzeDocument } from "./audit-jira-prose.mjs";

function documentWith(body) {
  return ["# Wrapper", "", "````markdown", body.trim(), "````"].join("\n");
}

function codes(list) {
  return list.map(({ code }) => code);
}

// The engineering manager's sample for the Login page. It is the target shape,
// so a rule change that rejects it is a regression.
const managerSample = `
### components\\brompton\\organisms\\Header\\Header.vue
- Currently, the function that handles opening the model is in line 149
  - Instead of the **toggleLoginModal** function, **router.push** can be called with a new path *sign-in*

### nuxt.config.js
- The new *sign-in* path will have to be registered here above the catch-all path in line 219

### pages\\SignIn\\SignIn.vue
- A new page can be created here for logging in + signing up
- The logic from the vue-storefront **LoginModal** component can be reused within this page
- In line 89, the logic for the button should be kept similar to switch between the log-in/sign-up forms when clicked
- All template code between lines 99 and 234 should be moved to the new account creation page
- All template code below line 235 belongs to the password reset form, which should be moved to its own page
- The *useUiState* composable can be completely removed from the code
  - Currently a verification modal is not being show, so *showVerificationModal* can be removed as well
- The "Remember me" checkbox is currently not utilized and can be removed if necessary
- Datalayer events will have to be maintained as-is
`;

const cmsAndFiles = `
### Bloomreach
- A \`testRideConfig\` group will have to be added to each market's Vue Storefront config document
  - Primary CTA Label (String)
  - Form Intro (Text)

### stores\\bloomreachVsfConfig.ts
- **testRideConfig** should be added to **BloomreachVsfConfigStoreState** in line 24

### types\\bloomreach\\VueStorefrontConfigBR.ts
- **VueStorefrontTestRideConfigBR** should be exported and attached in line 123
`;

// BS-3901 as the workflow generated it on 27 Oct 2026. It passed the old audit.
const bs3901Before = `
From 1024 pixels, \`/find-a-store/test-ride\` shows the hero across the window and a centred form no wider than 1400 pixels, and Closest store places the shop cards on the left of the map in two equal columns. Model, contact details, and Send Request stay stacked on the page BS-3801 creates.

---

### \`pages/TestRide/TestRide.vue\`
- BS-3801 leaves \`desktopImage\` empty, so from 1024 pixels the phone picture is hidden. Pass the \`cdn_url\` parsed from \`heroImage\` into \`desktopImage\` and \`mobileImage\`, and pass \`heroImageAltText\` into both alt props.
- Add \`test-ride__band\` to \`#test-ride-model\`, \`#test-ride-closest-store\`, \`#test-ride-contact\`, and \`#test-ride-submit\`.
  - The banner stays outside that class and remains the first content child, so the picture still spans the window.
- Inside \`#test-ride-closest-store\`, keep the section heading where BS-3801 placed it, then add \`.test-ride__store-row\` with \`#test-ride-map\` followed by \`#test-ride-store-cards\`.
  - When \`TestRideStoreList\` is already in the section, move it into \`#test-ride-store-cards\` and leave its props. Until BS-3803 fills that element, it stays empty.
- \`#test-ride-submit\` stays \`type="button"\` and the last child of the page root.
- The banner receives no link props.
- Leave the route, the settings group, the UK English sentences, the sanitising, and the missing-key logs with BS-3801.
- This page does not write \`sf_results\` at \`composables/useStoreFinder/index.ts\` line 25.

### \`pages/TestRide/TestRide.scss\`
- \`.test-ride__store-row\` defaults to \`flex-direction: column\`, so below 1024 pixels the map stays above the cards.
- \`for-desktop\` is min-width 1024 pixels. From that width, \`.test-ride__band\` uses \`max-width: 1400px\` and centres with automatic side margins.
- The same block sets the row to \`flex-direction: row\` and \`align-items: stretch\`, with \`gap: var(--brom-spacer-lg)\`, so the columns share one height.
  - \`--brom-spacer-lg\` is \`2rem\` at \`assets/styles/variables/_layout.scss\` line 8.
- The contact section keeps the full width of \`.test-ride__band\`, because the criteria include no request summary beside it.
`;

test("accepts the engineering manager's sample with no opening or divider", () => {
  const result = analyzeDocument({ text: documentWith(managerSample) });
  assert.deepEqual(result.errors, []);
  assert.deepEqual(result.warnings, []);
});

test("accepts a content system followed by the files that read it", () => {
  const result = analyzeDocument({ text: documentWith(cmsAndFiles) });
  assert.deepEqual(result.errors, []);
});

test("accepts catalogue values under a system heading", () => {
  const result = analyzeDocument({
    text: documentWith(`
### Bloomreach
- A \`testRideConfig\` group will have to be added to the channel document
- \`formHeading\` is "Try a Brompton". \`modelSectionHeading\` is "Models".
- \`inlineCardBody\` and \`formIntro\` share "Submit this form and the store will contact you."
`),
  });
  assert.deepEqual(result.errors, []);
});

test("rejects the BS-3901 fence the workflow generated before this contract", () => {
  const result = analyzeDocument({
    text: documentWith(bs3901Before),
    manifest: { dependsOn: ["BS-3801"] },
  });
  const found = new Set(codes(result.errors));
  for (const code of ["STATE_WITHOUT_CHANGE", "KEEP_SPRAWL", "CONDITIONAL_INSTRUCTION"]) {
    assert.equal(found.has(code), true, `expected ${code}`);
  }
  assert.equal(codes(result.warnings).includes("CATALOG_SENTENCE"), true);
});

test("rejects a bullet that describes the code without a change", () => {
  const result = analyzeDocument({
    text: documentWith(`
### pages\\TestRide\\TestRide.vue
- The banner receives no link props in line 40
- **desktopImage** should be passed the parsed **cdn_url** in line 42
`),
  });
  assert.deepEqual(codes(result.errors), ["STATE_WITHOUT_CHANGE"]);
});

test("accepts a Currently bullet whose change sits in a sub-bullet, and warns when Currently is missing", () => {
  const marked = analyzeDocument({
    text: documentWith(`
### pages\\TestRide\\TestRide.vue
- Currently **desktopImage** is passed an empty string in line 42
  - The parsed **cdn_url** should be passed to both image props
`),
  });
  assert.deepEqual(marked.errors, []);
  assert.deepEqual(marked.warnings, []);

  const unmarked = analyzeDocument({
    text: documentWith(`
### pages\\TestRide\\TestRide.vue
- **desktopImage** is passed an empty string in line 42
  - The parsed **cdn_url** should be passed to both image props
`),
  });
  assert.deepEqual(unmarked.errors, []);
  assert.deepEqual(codes(unmarked.warnings), ["UNMARKED_STATE"]);
});

test("rejects more than one keep-as-is bullet in a file", () => {
  const result = analyzeDocument({
    text: documentWith(`
### pages\\TestRide\\TestRide.vue
- A \`test-ride__band\` class should be added to each section in line 30
- The route stays with BS-3801.
- Datalayer events will have to be maintained as-is
`),
  });
  assert.deepEqual(codes(result.errors), ["KEEP_SPRAWL"]);
});

test("rejects an instruction that branches on another ticket's output", () => {
  const result = analyzeDocument({
    text: documentWith(`
### pages\\TestRide\\TestRide.vue
- **TestRideStoreList** should be moved into the store cards slot in line 50
  - When it is already in the section, its props can be left as they are
`),
  });
  assert.deepEqual(codes(result.errors), ["CONDITIONAL_INSTRUCTION"]);
});

test("requires the first section to name a manifest dependency", () => {
  const body = `
### pages\\TestRide\\TestRide.vue
- A \`test-ride__band\` class should be added to each section in line 30
`;
  const missing = analyzeDocument({
    text: documentWith(body),
    manifest: { dependsOn: ["BS-3801"] },
  });
  assert.deepEqual(codes(missing.errors), ["MISSING_DEPENDENCY"]);

  const stated = analyzeDocument({
    text: documentWith(`
### pages\\TestRide\\TestRide.vue
- This file is created by BS-3801, so these changes land once that story is merged
- A \`test-ride__band\` class should be added to each section
`),
    manifest: { dependsOn: ["BS-3801"] },
  });
  assert.deepEqual(stated.errors, []);
  assert.deepEqual(stated.warnings, []);
});

test("warns when a file section names no line", () => {
  const result = analyzeDocument({
    text: documentWith(`
### components\\brompton\\organisms\\Header\\Header.vue
- **router.push** can be called instead of **toggleLoginModal**
`),
  });
  assert.deepEqual(result.errors, []);
  assert.deepEqual(codes(result.warnings), ["MISSING_LINE_REF"]);
});

test("allows an opening sentence only with a divider", () => {
  const withDivider = analyzeDocument({
    text: documentWith(`
No change is needed: the header already links to the sign-in page.

---

### components\\brompton\\organisms\\Header\\Header.vue
- The sign-in link in line 149 will have to be maintained as-is
`),
  });
  assert.deepEqual(withDivider.errors, []);

  const withoutDivider = analyzeDocument({
    text: documentWith(`
No change is needed: the header already links to the sign-in page.

### components\\brompton\\organisms\\Header\\Header.vue
- The sign-in link in line 149 will have to be maintained as-is
`),
  });
  assert.deepEqual(codes(withoutDivider.errors), ["MISSING_DIVIDER"]);
});

test("rejects sizing arithmetic in the fence", () => {
  const result = analyzeDocument({
    text: documentWith(`
### pages\\TestRide\\TestRide.vue
- **Why this size**: Base \`1.0\` + UI \`0.5\`.
- The submit time should be added to the dealer email in line 20
`),
  });
  assert.equal(codes(result.errors).includes("SIZING_ARITHMETIC"), true);
});

test("rejects an unlabelled either/or and accepts the same choice when it is labelled", () => {
  const unlabelled = analyzeDocument({
    text: documentWith(`
### components\\brompton\\molecules\\ProductStickyBar\\ProductStickyBar.vue
- Either the page reads \`Category\` or the sticky bar should receive the bike line as a prop in line 55
`),
  });
  assert.deepEqual(codes(unlabelled.errors), ["UNVERIFIED_ALTERNATIVE"]);

  const labelled = analyzeDocument({
    text: documentWith(`
### components\\brompton\\molecules\\ProductStickyBar\\ProductStickyBar.vue
- **Open choice**: Either the page reads \`Category\` or the sticky bar receives the bike line as a prop in line 55. Confirm the source with Product before implementation.
`),
  });
  assert.deepEqual(labelled.errors, []);
});

test("rejects an empty section and a generic section", () => {
  const empty = analyzeDocument({
    text: documentWith(`
### pages\\Product\\Product.vue

### components\\brompton\\molecules\\ProductStickyBar\\ProductStickyBar.vue
- The same link should be added in line 55
`),
  });
  assert.deepEqual(codes(empty.errors), ["EMPTY_SECTION"]);

  const generic = analyzeDocument({
    text: documentWith(`
### Files
- The link should be added under the nearest-store link
`),
  });
  assert.deepEqual(codes(generic.errors).sort(), ["GENERIC_SECTION", "MISSING_SECTION"]);
});

test("rejects the old customer-narrative headings", () => {
  const result = analyzeDocument({
    text: documentWith("## Summary and approach\nCustomers can choose a bike before they request a test ride."),
  });
  assert.equal(codes(result.errors).includes("LEGACY_FORMAT"), true);
});

test("reports exact explanatory prose repeated in a sibling story", () => {
  const repeated =
    "Bloomreach supplies this market-specific sentence, and the page should use UK English when editors leave it empty.";
  const body = `
### stores\\bloomreachVsfConfig.ts
- ${repeated} The sentence can be read in line 40
`;
  const result = analyzeDocument({
    text: documentWith(body),
    siblings: [
      {
        file: ".scratch/work/BS-2/jira-tech-analysis.md",
        text: documentWith(body.replace("line 40", "line 41")),
      },
    ],
  });
  assert.equal(codes(result.warnings).includes("CROSS_TICKET_REPETITION"), true);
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

### composables\\useStoreFinder\\index.ts
- The existing search call in line 88 will have to be maintained as-is
`),
  });

  assert.deepEqual(result.errors, []);
  assert.equal(codes(result.warnings).includes("UNIFORM_RHYTHM"), true);
});
