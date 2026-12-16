---
category: domain
repos:
  - brompton-vsf
  - brompton-cornerstone
verifiedCommit:
  - brompton-vsf@0a068e28
  - brompton-cornerstone@25dff781
verifiedOn: 2026-11-10
status: provisional
tickets:
  - "[[BS-3622]]"
  - "[[BS-3799]]"
  - "[[BS-3801]]"
  - "[[BS-3803]]"
  - "[[BS-3813]]"
  - "[[BS-4037]]"
  - "[[BS-4040]]"
  - "[[BS-4042]]"
  - "[[BS-4048]]"
systems:
  - "[[BigCommerce]]"
  - "[[Bloomreach CMS]]"
  - "[[Bloomreach Engage]]"
  - "[[CycleScheme]]"
  - "[[JobRad]]"
  - "[[Randem Retail]]"
decisions:
  - "[[ADR-001-nearest-store-order]]"
  - "[[ADR-003-always-on-routing-rule]]"
  - "[[ADR-004-handoffs-through-the-contractor]]"
aliases:
  - Glossary
---
# Brompton E-Commerce Glossary

The shared words for the Brompton website, checkout, and integrations: one name per concept, what that thing is, and which other names to avoid. Artifacts take their first-use definitions from here instead of writing a fresh one per ticket (`AGENTS.md` §1.2).

- **Seeded**: `2026-11-06` from existing wiki pages, without re-reading product code. Each entry names the page and citation it came from. Those pages were verified on `brompton-vsf` `dev` @ `0a068e28` and `brompton-cornerstone` `dev` @ `25dff781`. Re-read the cited lines before a definition supports a `brief.md` requirement (`AGENTS.md` §2 rule 5, wiki trust gate).
- **Format** (from the `domain-modeling` skill in `mattpocock/skills`): `**Term**:` then one or two sentences saying what the thing *is*, not how the code does it. `_Avoid_:` lists aliases seen in tickets or code that should not be used for this concept, comma-separated, each optionally followed by a reason in parentheses; the line is left out when no alias has been seen. `scripts/audit-prose-tells.mjs` warns when an avoided alias appears in `brief.md` or `po-questions.md` prose outside inline code, so list only words that are wrong in prose, never a word that is also a valid name. Implementation details, decisions, and open questions belong in `architecture/`, `domain/`, `invariants/`, or `decisions/`, never here.
- **Updated by**: `/stow-knowledge` Step 3, when a ticket settles a term or exposes two words for one thing. Add the new term as soon as it is settled; do not batch.

---

## Platforms and systems

**Alokai (Vue Storefront)**: The headless storefront framework that `brompton-vsf`, the customer-facing Brompton website, is built on. Alokai is the current brand name for Vue Storefront 2. Checkout runs in a separate repo, `brompton-cornerstone` (see BigCommerce Stencil). Source: [brompton-vsf.md](../architecture/brompton-vsf.md) §1 (`package.json:2-6`).

**BigCommerce**: The commerce platform that holds the catalog, cart, and checkout. Source: [brompton-vsf.md](../architecture/brompton-vsf.md) §1.

**BigCommerce Stencil**: BigCommerce's theme system, Handlebars templates plus client-side JavaScript compiled and uploaded to the store. `brompton-cornerstone` is the Stencil theme that renders checkout and the pages BigCommerce still owns. Cornerstone is the name of the theme, so it never names the platform. Source: [brompton-cornerstone.md](../architecture/brompton-cornerstone.md) §1.

**Bloomreach CMS**: The content system that stores website pages and the per-market settings document (`vue-storefront/config`). Source: [brompton-vsf.md](../architecture/brompton-vsf.md) §1 and §3.3.

**Bloomreach Engage**: The customer-profile and campaign-email system, which sends the dealer email for a test ride enquiry. Source: [brompton-vsf.md](../architecture/brompton-vsf.md) §1 and §3.4 (`integrations/src/testRide/testRideService.ts:41-74`).
_Avoid_: Exponea (the older product name the code still uses in many places)

**Randem Retail**: The dealer and inventory API that supplies the shop list for Find a Store and the test ride overlay. Source: [brompton-vsf.md](../architecture/brompton-vsf.md) §1; [cross-system-contracts.md](../invariants/cross-system-contracts.md) invariant 1.

**Channel Metafields**: BigCommerce custom fields stored on a sales channel, which the site reads for market-specific settings such as `storeJunctionPriorityRadius` and the allowed shipping countries. Source: [brompton-vsf.md](../architecture/brompton-vsf.md) §1; [brompton-cornerstone.md](../architecture/brompton-cornerstone.md) §5.1 (`checkout.js:278-292`).

**CycleScheme**: The UK Cycle to Work scheme offered at checkout, with its own eligibility popup. Source: [brompton-cornerstone.md](../architecture/brompton-cornerstone.md) §2.1 (`assets/js/theme/custom/cyclescheme.js`).

**JobRad**: German bike leasing offered as a payment option at checkout. Source: [brompton-cornerstone.md](../architecture/brompton-cornerstone.md) §2.1 (`assets/js/theme/custom/jobrad.js:25-69`).

## Nuxt 2 rendering

**`useAsync`**: A Nuxt composition helper that runs a function during the first server render and reuses the result in the browser, so the page does not fetch the same data twice. Source: [brompton-vsf.md](../architecture/brompton-vsf.md) §1.

**`ssrRef`**: A reactive value whose contents are written into the server-rendered HTML and restored in the browser, so the visitor works with the same object the server computed. Each one is identified by a string key such as `sf_results`. Source: [brompton-vsf.md](../architecture/brompton-vsf.md) §1; [cross-system-contracts.md](../invariants/cross-system-contracts.md) invariant 4.

**crypto-browserify**: The browser stand-in for Node's `crypto` module that webpack 4, Nuxt 2's bundler, swaps in when browser code requires `crypto`. It carries the small cryptography libraries `elliptic`, `pbkdf2`, `sha.js` and `cipher-base`, and on the Brompton website it ships in every page's client bundle because the BigCommerce SDK is imported into client code. Wiki pages also call it "the browser crypto polyfill"; both names mean this package. Source: [runtime-versions.md](../invariants/runtime-versions.md) invariant 4; [cross-system-contracts.md](../invariants/cross-system-contracts.md) invariant 9 (BS-4037, `brompton-vsf` `origin/dev` @ `0a1b0d17`).

**IPX (`/_ipx` image proxy)**: The image-resizing server that `@nuxt/image`, the module behind the `<nuxt-img>` tag, mounts at `/_ipx` on the live storefront server. It resizes the website's own `static/` images on request, such as the header flag, the 404 images and the registered-bike photo, using sharp, a native image library. BigCommerce and Bloomreach images bypass it. Wiki pages also say "the image proxy"; both names mean this server. Source: [runtime-versions.md](../invariants/runtime-versions.md) invariant 4; [cross-system-contracts.md](../invariants/cross-system-contracts.md) invariant 10 (BS-4040, `brompton-vsf` `origin/dev` @ `f3c56780`).

**Scoped resolutions pin**: A line in the `resolutions` block of `brompton-vsf/package.json` that forces one version of a package only where a named parent depends on it, such as `"**/postcss-url/minimatch": "3.1.5"`, leaving every other copy of that package free to follow its own range. Yarn 1, the package manager the website uses, applies it only with the `**/` prefix when the parent is itself an indirect dependency. Wiki pages and tickets also say "scoped pin"; both names mean this line. Source: [runtime-versions.md](../invariants/runtime-versions.md) invariant 4 (BS-4042, `brompton-vsf` @ `e00d2ea8`, `package.json:109-110`).

## Markets

**Storefront**: One of the eleven market websites (Belgium, France, Germany, Global, Italy, Japan, Netherlands, Singapore, Spain, United Kingdom, United States), each with its own channel, locale, and Bloomreach configuration. Global has the shop turned off. Source: [brompton-vsf.md](../architecture/brompton-vsf.md) §3.1 (`types/storefront/index.ts:1-13`); [country-selector.md](country-selector.md).

**Country selector**: The flag button in the website header that opens a small dropdown of the ten shopping storefronts, each row linking to that market's website (component `CountrySelector`). Global is not listed yet; David Tidy asked for it on a separate backlog ticket (BS-3622). Source: [country-selector.md](country-selector.md) (`assets/storefronts/index.ts:3-14`).
_Avoid_: storefront selector (the BS-3622 Jira title), country picker (only the GTM event label), country modal (the full-screen modal it replaced)

## Shops and test rides

**Store type**: The customer-facing accreditation of a shop, such as `Brompton Junction Store`, `Gold Retailer`, or `Retailer`, read from the Randem attribute `Level__c`. Source: [cross-system-contracts.md](../invariants/cross-system-contracts.md) invariant 2 (`helpers/index.ts:20-27`).
_Avoid_: storeType (the numeric Randem field, which the finder ignores)

**Junction store**: A shop whose store type is `Brompton Junction Store`. Source: [cross-system-contracts.md](../invariants/cross-system-contracts.md) invariant 2; [ADR-001](../decisions/ADR-001-nearest-store-order.md).

**Participating test ride store**: A shop that accepts test ride bookings through the website, because its Randem record has both `Test_Ride__c` and the show-email attribute set to `'true'`. Source: [book-a-test-ride.md](book-a-test-ride.md) (BS-3799, `composables/useStoreFinder/helpers/index.ts:96-104` on `brompton-vsf` `origin/dev` @ `5c262cf7`, was `:116-124` @ `dfd7c6d8`).

**Test ride page type**: The kind of page a test ride analytics event came from: `home`, `article`, `product`, `store_finder`, or `other`. Every test ride analytics event carries it as `page_type`, together with the storefront name. Source: [book-a-test-ride.md](book-a-test-ride.md) 2026-11-10 lint note (BS-3813, `composables/useGTM/helpers/index.ts:169-175` on `brompton-vsf` `origin/dev` @ `dfd7c6d8`).

**Test ride request page**: The website page at `/find-a-store/test-ride` where a customer asks a participating store to contact them about a test ride, with model, closest store and contact details on one form. It is separate from the Book a Test Ride overlay on a store page, which stays. Source: [book-a-test-ride.md](book-a-test-ride.md) 2026-11-25 stow note (BS-3801, `pages/TestRide/TestRide.vue` @ `7bb3969e`, PR #1830 open).
_Avoid_: `/schedule-test-ride` (the address in prototype v1.8, never a route), booking page (the overlay already books)

**Closest store section**: The part of the test ride request page where the customer gives a location, sees four participating shops at a time on a list and a map, and picks the shop that receives the request. Customers see it under the heading "Select your closest store". Source: [book-a-test-ride.md](book-a-test-ride.md) 2026-12-04 stow note (BS-3803, `pages/TestRide/TestRide.vue` and `composables/useTestRideLocation/index.ts` on `brompton-vsf` `origin/dev` @ `243cf204`).
_Avoid_: store selector, location section (both used in early BS-3803 notes for the same part), store finder (that is the Find a Store page)

**Test ride form config**: The `testRideFormConfig` settings group in each market's Bloomreach `vue-storefront/config` document, holding the request page's heading, intro, section headings, button label and banner picture. Source: [book-a-test-ride.md](book-a-test-ride.md) 2026-11-25 stow note (`types/bloomreach/VueStorefrontConfigBR.ts:125-144` @ `7bb3969e`).
_Avoid_: `testRideConfig`, `testRidePageConfig` (names from earlier BS-3812 and BS-3801 plans that were never built)

**Enquiry number**: The six-digit reference a test ride booking receives from the `testride` Lambda counter before the dealer email is sent. Source: [brompton-integrations.md](../architecture/brompton-integrations.md) (`testRideService.ts:41-54`).

## Workflow

**Contractor**: The main chat acting as the single front door for any work request. It decides where a request goes and how deep, answers questions itself, does small in-scope edits itself, hands the rest to helpers, and comes back to the developer for gated work and change orders. Source: `AGENTS.md` §1.4; [ADR-003](../decisions/ADR-003-always-on-routing-rule.md).
_Avoid_: orchestrator agent (it is not a separate program), supervisor, dispatcher

**Go-ahead**: The developer's reply to a short plan for gated work (what will run, in what order, on which tier, what it will write). One go-ahead covers the stages named in the plan and nothing outside it. Ungated read-only work needs none. Source: `AGENTS.md` §1.4.

**Change order**: A stop in the middle of a job that comes back to the developer: two guard denials on one target, a test assertion failing twice, a stale ticket, a second handoff, or a fourth helper. Source: `AGENTS.md` §1.4.

**Capability map**: The record of which helper holds which tools, read only when a helper hands work on. Today it is each helper's `tools:` frontmatter line in `.cursor/agents/`. Source: `AGENTS.md` §1.4; [ADR-004](../decisions/ADR-004-handoffs-through-the-contractor.md).
_Avoid_: tool registry

**Finding ID**: The `SB-…` number the company `sec-baseline` scan gives one vulnerable package and advisory pair. It is shared by every lockfile in the scan target that holds that package, so it is reported fixed only when no lockfile has the old version left. Source: [runtime-versions.md](../invariants/runtime-versions.md) (BS-4048 V2).
