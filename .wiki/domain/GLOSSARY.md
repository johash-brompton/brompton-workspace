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
  - "[[BS-3799]]"
  - "[[BS-3813]]"
systems:
  - "[[BigCommerce]]"
  - "[[Bloomreach CMS]]"
  - "[[Bloomreach Engage]]"
  - "[[CycleScheme]]"
  - "[[JobRad]]"
  - "[[Randem Retail]]"
decisions:
  - "[[ADR-001-nearest-store-order]]"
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

## Markets

**Storefront**: One of the eleven market websites (Belgium, France, Germany, Global, Italy, Japan, Netherlands, Singapore, Spain, United Kingdom, United States), each with its own channel, locale, and Bloomreach configuration. Global has the shop turned off. Source: [brompton-vsf.md](../architecture/brompton-vsf.md) §3.1 (`types/storefront/index.ts:1-13`); [country-selector.md](country-selector.md).

## Shops and test rides

**Store type**: The customer-facing accreditation of a shop, such as `Brompton Junction Store`, `Gold Retailer`, or `Retailer`, read from the Randem attribute `Level__c`. Source: [cross-system-contracts.md](../invariants/cross-system-contracts.md) invariant 2 (`helpers/index.ts:20-27`).
_Avoid_: storeType (the numeric Randem field, which the finder ignores)

**Junction store**: A shop whose store type is `Brompton Junction Store`. Source: [cross-system-contracts.md](../invariants/cross-system-contracts.md) invariant 2; [ADR-001](../decisions/ADR-001-nearest-store-order.md).

**Participating test ride store**: A shop that accepts test ride bookings through the website, because its Randem record has both `Test_Ride__c` and the show-email attribute set to `'true'`. Source: [book-a-test-ride.md](book-a-test-ride.md) (BS-3799, `composables/useStoreFinder/helpers/index.ts:96-104` on `brompton-vsf` `origin/dev` @ `5c262cf7`, was `:116-124` @ `dfd7c6d8`).

**Test ride page type**: The kind of page a test ride analytics event came from: `home`, `article`, `product`, `store_finder`, or `other`. Every test ride analytics event carries it as `page_type`, together with the storefront name. Source: [book-a-test-ride.md](book-a-test-ride.md) 2026-11-10 lint note (BS-3813, `composables/useGTM/helpers/index.ts:169-175` on `brompton-vsf` `origin/dev` @ `dfd7c6d8`).

**Enquiry number**: The six-digit reference a test ride booking receives from the `testride` Lambda counter before the dealer email is sent. Source: [brompton-integrations.md](../architecture/brompton-integrations.md) (`testRideService.ts:41-54`).
