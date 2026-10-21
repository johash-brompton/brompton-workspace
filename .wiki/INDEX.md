# Brompton 3-Layer LLM Wiki — Master Index (`INDEX.md`)

> **Maintenance Rule (`AGENTS.md` §4)**: Always read this index before scanning live repositories. Every page in `.wiki/` must be cataloged here with its category, source repository, last-verified commit SHA, and a one-line summary.

- **Last Wiki Update**: `2026-10-21` (BS-3813 GTM payload and missing Test Ride page; `brompton-vsf` still `dev` @ `0a068e28`)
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
| [brompton-vsf.md](architecture/brompton-vsf.md) | `brompton-vsf` | `dev` @ `0a068e28` (`2026-10-14`) | Alokai/VSF 2 + Nuxt 2 SSR architecture, `useAsync`/`ssrRef` state, composables catalog, 11 storefronts, Bloomreach CMS/Engage, Randem Retail, and Salesforce Knowledge integration. |
| [brompton-cornerstone.md](architecture/brompton-cornerstone.md) | `brompton-cornerstone` | `dev` @ `25dff781` (`2026-10-15`) | BigCommerce Stencil checkout (`checkout.js`, `api.js`), CycleScheme (UK), JobRad (DE), the channel shipping-country allow-list, subscription Onfido address fill, Randem pickup copy, address autocomplete, and GTM events. |
| [brompton-integrations.md](architecture/brompton-integrations.md) | `brompton-integrations` | `dev` @ `edfdf56` (`2026-10-15`) | SAM/Lambda domains (`indexing`, `transactionalemails`, `backinstock`, `sync`, `seo`, `redirect`, `verification`, `testride`, `inventory`), enquiry counter, Terraform, and the Onfido address metafield (`line_1`, `city`, alpha-3 `country`). |

---

## Layer 2B: System Invariants & Cross-System Contracts (`.wiki/invariants/`)
*Hard boundary rules across Salesforce, Randem, BigCommerce, Bloomreach, and Nuxt 2 SSR.*

| Page | Scope | Verified Date | One-Line Summary |
| :--- | :--- | :--- | :--- |
| [cross-system-contracts.md](invariants/cross-system-contracts.md) | All 3 Repos + External APIs | `2026-10-14` | 8 cross-system invariants on `brompton-vsf` `dev` @ `0a068e28`: Randem vs Salesforce, 300-mile `measure: 'mi'`, `Level__c` vs `storeType`, `ssrRef` key `sf_results`, `NUXT_ENV_*` traps, 11 storefronts with per-channel Bloomreach config (no UK missing-key fallback in code), GTM PII limits, and the Book a Test Ride enquiry ceiling. |

---

## Layer 2C: Deep Domain Slices (`.wiki/domain/`)
*End-to-end feature flows maintained by `/extract-architecture <domain>`, JIT file-back, and `/stow-knowledge`.*

| Page | Domain | Verified Commit | One-Line Summary |
| :--- | :--- | :--- | :--- |
| [find-a-store.md](domain/find-a-store.md) | Find a Store locator | `brompton-vsf` `dev` @ `0a068e28` (`2026-10-15`) | Store locator routes, `sf_results`, nearby `measure: 'mi'` and radius 300, `Level__c` filters, and the overlay boundary. Bike type defaults to All Bike Types and filters one dealer flag (no Electric A Line or Renewed). Result cards show name, distance, and address with no accreditation label. No `/find-a-store/test-ride` route (that path hits the CMS catch-all). Store Finder has no `router-view`, so a test-ride page must be a sibling route. No GeoIP neighbourhood lookup. Map fits the searched place viewport (zoom 12 if none) and does not set scroll-wheel or gesture options. Marker click opens a popup; the list shows every result with no Load more. |
| [book-a-test-ride.md](domain/book-a-test-ride.md) | Shop product page → Find a Store → Book a Test Ride overlay | `brompton-vsf` `dev` @ `0a068e28`; `brompton-integrations` `dev` @ `edfdf56` (`2026-10-21`) | Product page only links to `/find-a-store`. `search()` needs a lat/lng and does not prompt geolocation. The overlay bike control is one select of line labels ending in `Not Sure`, matched with exact `true`. Booking opens on store details when `Test_Ride__c` and `Show_Email_on_COM__c` are true, then emails the dealer via Bloomreach Engage using an enquiry number from the `testride` Lambda. The overlay submit button is disabled while the form is invalid. A successful submit closes the overlay. No `pages/TestRide/TestRide.vue`. GTM sends `page_view` and is enabled only in production. No impression or `page_type` keys. Shop links use `locationId`. The shop card dials `tel:` and opens Google Maps at the coordinates. The shop email is not a mailto link. No confirmation panel exists. Customer profile properties omit `bike_type`; the enquiry event includes it. Phone on the overlay is optional, with no dialling-code default and no autocomplete attribute. |
| [page-surfaces.md](domain/page-surfaces.md) | Home, PLP, blog, and Salesforce article chrome | `brompton-vsf` `dev` @ `0a068e28` (`2026-10-21`) | Catch-all home, PLP and article insertion points, top sticky banners, Cookiebot with no in-repo chat widget. PDP reviews scroll to `.product__reviews-section` (no id). Blog related articles sit outside the HTML body. Home and guides share the catch-all, with no guide flag. The Salesforce article end-to-end test is skipped. No bottom-fixed layout bar; mobile menu, PLP filter sheet, and country sheet cover the bottom when open. External geo popup is `a[class*="closetext"]`. Engage snippet can show a weblayer; no Vue caller. No scroll-percentage listener on an article, no scroll-padding, and no layout unit test. |

---

## Layer 2D: Architecture & Product Decision Records (`.wiki/decisions/`)
*Lightweight ADRs capturing settled architectural and refinement decisions.*

| ADR | Status | Ticket(s) | One-Line Summary |
| :--- | :--- | :--- | :--- |
| *(None yet — run `/stow-knowledge <TICKET-ID>` after refining or implementing a ticket to record ADRs)* | — | — | — |
