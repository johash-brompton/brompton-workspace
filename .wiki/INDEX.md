# Brompton 3-Layer LLM Wiki — Master Index (`INDEX.md`)

> **Maintenance Rule (`AGENTS.md` §4)**: Always read this index before scanning live repositories. Every page in `.wiki/` must be cataloged here with its category, source repository, last-verified commit SHA, and a one-line summary.

- **Last Wiki Update**: `2026-10-26` (BS-1461 Find a Store sheet phrases, [ADR-002](decisions/ADR-002-find-a-store-sheet-phrases.md); uncommitted on `brompton-vsf` `dev` @ `0a068e28`)
- **Primary Verified Commit (`brompton-vsf`)**: `dev` @ `0a068e28`

---

## Layer 1: Immutable Raw Sources (`.wiki/raw/`)
*Never edited or overwritten by agents.*

| File | Source | Captured | Summary |
| :--- | :--- | :--- | :--- |
| [onboarding-e-commerce-summary.md](raw/onboarding-e-commerce-summary.md) | `SE1-E-Commerce-061026-102322.pdf` | `2026-10-14` | Baseline architecture across `brompton-vsf`, `brompton-cornerstone`, `brompton-integrations`, 11 storefronts, and external systems. |

---

## Layer 2A: Repository Architecture Maps (`.wiki/architecture/`)
*Macro cartography maintained by `/extract-architecture repo-map` and JIT file-back.*

| Page | Target Repo | Verified Commit | One-Line Summary |
| :--- | :--- | :--- | :--- |
| [brompton-vsf.md](architecture/brompton-vsf.md) | `brompton-vsf` | `dev` @ `0a068e28` (`2026-10-26`) | Alokai/VSF 2 + Nuxt 2 SSR architecture, `useAsync`/`ssrRef` state, composables catalog, 11 storefronts, Bloomreach CMS/Engage, Randem Retail, and Salesforce Knowledge integration. Junction radius trap still live; BS-3800 order change is [ADR-001](decisions/ADR-001-nearest-store-order.md). BS-1461 sheet phrases are [ADR-002](decisions/ADR-002-find-a-store-sheet-phrases.md) and sit in the working tree. |
| [brompton-cornerstone.md](architecture/brompton-cornerstone.md) | `brompton-cornerstone` | `dev` @ `25dff781` (`2026-10-15`) | BigCommerce Stencil checkout (`checkout.js`, `api.js`), CycleScheme (UK), JobRad (DE), the channel shipping-country allow-list, subscription Onfido address fill, Randem pickup copy, address autocomplete, and GTM events. |
| [brompton-integrations.md](architecture/brompton-integrations.md) | `brompton-integrations` | `dev` @ `edfdf56` (`2026-10-15`) | SAM/Lambda domains (`indexing`, `transactionalemails`, `backinstock`, `sync`, `seo`, `redirect`, `verification`, `testride`, `inventory`), enquiry counter, Terraform, and the Onfido address metafield (`line_1`, `city`, alpha-3 `country`). |
| [dashboard-robot.md](architecture/dashboard-robot.md) | Workspace dashboard | `2026-10-26` | Brommie render tiers, local Three.js r186 vendor route, design-lab materials, soft sprite highlights, reduced-motion drawing, and the frame gate. |

---

## Layer 2B: System Invariants & Cross-System Contracts (`.wiki/invariants/`)
*Hard boundary rules across Salesforce, Randem, BigCommerce, Bloomreach, and Nuxt 2 SSR.*

| Page | Scope | Verified Date | One-Line Summary |
| :--- | :--- | :--- | :--- |
| [runtime-versions.md](invariants/runtime-versions.md) | All 3 Repos + AWS Lambda + Alokai builds | `2026-10-23` | Node line per component (storefront images and vsf CI on 18, `seo` and `indexing` Lambdas on `nodejs18.x`, six Lambdas on `nodejs22.x` with AWS Auto updates, `redirect` is a CloudFront Function, Cornerstone CI on 16) and every Brotli decode path. Customer request bodies are never decoded (`body-parser` 1.20.3). Partner responses are decoded by axios 1.x in every Lambda and by `node-fetch` in the storefront SSO login. No Dependabot or audit step in any repo. Raised by CVE-2026-111497. |
| [cross-system-contracts.md](invariants/cross-system-contracts.md) | All 3 Repos + External APIs | `2026-10-26` | 8 cross-system invariants on `brompton-vsf` `dev` @ `0a068e28`: Randem vs Salesforce, 300-mile `measure: 'mi'`, `Level__c` vs `storeType`, `ssrRef` key `sf_results`, `NUXT_ENV_*` traps (Junction radius `40233` still pins All Stores; [ADR-001](decisions/ADR-001-nearest-store-order.md) says that radius stops deciding order once BS-3800 is in the tree), 11 storefronts with per-channel Bloomreach config (no UK missing-key fallback in code), GTM PII limits, and the Book a Test Ride enquiry ceiling. [ADR-002](decisions/ADR-002-find-a-store-sheet-phrases.md) keeps the finder filter id and the booking bike value in English while the label may be translated. |

---

## Layer 2C: Deep Domain Slices (`.wiki/domain/`)
*End-to-end feature flows maintained by `/extract-architecture <domain>`, JIT file-back, and `/stow-knowledge`.*

| Page | Domain | Verified Commit | One-Line Summary |
| :--- | :--- | :--- | :--- |
| [find-a-store.md](domain/find-a-store.md) | Find a Store locator | `brompton-vsf` `dev` @ `0a068e28` + BS-1461 working tree (`2026-10-26`) | Store locator routes, `sf_results`, nearby `measure: 'mi'` and radius 300, `Level__c` filters, and the overlay boundary. On this commit All Stores still pins in-radius Junction shops. [ADR-001](decisions/ADR-001-nearest-store-order.md) (BS-3800, Dave, 22 Oct 2026) agrees every filter will sort by distance then shop name, and Junction cards will show Brompton Junction Store. That sort is not in the commit. Bike type defaults to All Bike Types and filters one dealer flag (no Electric A Line or Renewed). Result cards show name, distance, and address with no accreditation label. On `0a068e28` both dropdown names are printed in English. [ADR-002](decisions/ADR-002-find-a-store-sheet-phrases.md) is in the working tree: the bike-type name goes through Vue i18n, the store-type list stays English, and the filter id stays the attribute name. The store-type `name` selects a filter object; `Level__c` is compared to the accreditation enum, not to that sentence. The bike filter uses `bikeType.value`. Belgium `en-BE` uses `en.js`, and a missing phrase falls back to `en-GB`. `Use my current location` is missing from `en.js`. European Grid View, Map View, and Store Details values are still English. The BS-1461 working tree sets Store count to `{n}` and available near to the sheet phrase on the six non-English shops. `ja.js` swaps the capital-N First Name and Last Name keys. A dictionary edit does not change the CMS block, the marketing checkbox, country names, or service labels. No `/find-a-store/test-ride` route (that path hits the CMS catch-all). Store Finder has no `router-view`, so a test-ride page must be a sibling route. No GeoIP neighbourhood lookup. Map fits the searched place viewport (zoom 12 if none) and does not set scroll-wheel or gesture options. Marker click opens a popup; the list shows every result with no Load more. |
| [book-a-test-ride.md](domain/book-a-test-ride.md) | Shop product page → Find a Store → Book a Test Ride overlay | `brompton-vsf` `dev` @ `0a068e28` + BS-1461 working tree; `brompton-integrations` `dev` @ `edfdf56` (`2026-10-26`) | Product page only links to `/find-a-store`. The live overlay does not sort a shop list. BS-3800's request-form compare is [ADR-001](decisions/ADR-001-nearest-store-order.md) and must not call `getFilteredStores`. `search()` needs a lat/lng and does not prompt geolocation. The overlay bike control is one select of line labels ending in `Not Sure`, matched with exact `true`. [ADR-002](decisions/ADR-002-find-a-store-sheet-phrases.md) shows the translated option and keeps `:value` as the English label, so `bike_type` stays English. Booking opens on store details when `Test_Ride__c` and `Show_Email_on_COM__c` are true, then emails the dealer via Bloomreach Engage using an enquiry number from the `testride` Lambda. The overlay submit button is disabled while the form is invalid. A successful submit closes the overlay. No `pages/TestRide/TestRide.vue`. GTM sends `page_view` and is enabled only in production. No impression or `page_type` keys. Shop links use `locationId`. The shop card dials `tel:` and opens Google Maps at the coordinates. The shop email is not a mailto link. No confirmation panel exists. Customer profile properties omit `bike_type`; the enquiry event includes it. Phone on the overlay is optional, with no dialling-code default and no autocomplete attribute. |
| [page-surfaces.md](domain/page-surfaces.md) | Home, PLP, blog, and Salesforce article chrome | `brompton-vsf` `dev` @ `0a068e28` (`2026-10-21`) | Catch-all home, PLP and article insertion points, top sticky banners, Cookiebot with no in-repo chat widget. PDP reviews scroll to `.product__reviews-section` (no id). Blog related articles sit outside the HTML body. Home and guides share the catch-all, with no guide flag. The Salesforce article end-to-end test is skipped. No bottom-fixed layout bar; mobile menu, PLP filter sheet, and country sheet cover the bottom when open. External geo popup is `a[class*="closetext"]`. Engage snippet can show a weblayer; no Vue caller. No scroll-percentage listener on an article, no scroll-padding, and no layout unit test. |

---

## Layer 2D: Architecture & Product Decision Records (`.wiki/decisions/`)
*Lightweight ADRs capturing settled architectural and refinement decisions.*

| ADR | Status | Ticket(s) | One-Line Summary |
| :--- | :--- | :--- | :--- |
| [ADR-001-nearest-store-order.md](decisions/ADR-001-nearest-store-order.md) | Accepted by Product. Not in `dev` @ `0a068e28`. | BS-3800 | Find a Store and the request form sort by numeric distance, then shop name. Junction shops are not pinned. Cards use the existing phrase Brompton Junction Store. `storeJunctionPriorityRadius` stops affecting order. |
| [ADR-002-find-a-store-sheet-phrases.md](decisions/ADR-002-find-a-store-sheet-phrases.md) | Developer scope, 26 Oct 2026. Working tree on `0a068e28`. Not a Product confirmation. | BS-1461 | Six shops take the translation-sheet phrases. The bike-type label and "Not Sure" are translated on screen. Search keeps the attribute id, and the dealer email keeps the English bike name. The store-type list stays with parked BS-1544. |
