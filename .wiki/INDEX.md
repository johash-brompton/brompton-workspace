# Brompton 3-Layer LLM Wiki — Master Index (`INDEX.md`)

> **Maintenance Rule (`AGENTS.md` §4)**: Always read this index before scanning live repositories. Every hand-written page in `.wiki/` has one row here: the page, its category, when it was last verified, and a one-sentence summary. The page's own frontmatter holds the details (`repos`, `verifiedCommit`, `verifiedOn`, `status`, `tickets`), and `node scripts/check-wiki-frontmatter.mjs` checks them. Keep each row to one line; a fact that matters goes in the page body, never only in this row. The generated concept notes under `systems/` and `tickets/` share one row per folder (Layer 2E).

- **Last Wiki Update**: `2026-11-13` (concept notes: `systems/` and `tickets/` generated, pages link to them through properties). Earlier updates are in [LOG.md](LOG.md) and, once folded, its monthly archives under `log/`.
- **Primary Verified Commit (`brompton-vsf`)**: `dev` @ `0a068e28`
- **Status at a glance**: `node scripts/check-wiki-frontmatter.mjs` lists drifted pages and marked claims. In Obsidian, open [wiki.base](wiki.base).

---

## Layer 1: Immutable Raw Sources (`.wiki/raw/`)
*Never edited or overwritten by agents. Files named `YYYY-MM-DD-<slug>-<sha8>.<ext>` were copied byte for byte from the developer's Obsidian `Inbox/` by `/capture` (`scripts/capture-inbox.mjs`). Their original name, captured date, and sha256 are in the append-only ledger `raw/_captured.json` (created by the first capture), so they get no row here; cite them by file name. Proposals that came from them live in `.scratch/work/_capture/`.*

| File | Source | Captured | Summary |
| :--- | :--- | :--- | :--- |
| [onboarding-e-commerce-summary.md](raw/onboarding-e-commerce-summary.md) | `SE1-E-Commerce-061026-102322.pdf` | `2026-10-14` | Baseline architecture across the three repos, 11 storefronts, and external systems. |

---

## Layer 2A: Repository Architecture Maps (`.wiki/architecture/`)
*Macro cartography maintained by `/extract-architecture repo-map` and JIT file-back.*

| Page | Category | Verified | Summary |
| :--- | :--- | :--- | :--- |
| [brompton-vsf.md](architecture/brompton-vsf.md) | architecture | `2026-12-10` (vsf `9d3af1fe`) | Alokai/VSF 2 + Nuxt 2 SSR storefront: state, composables, 11 storefronts, Express middleware server, Bloomreach, Randem Retail, and Salesforce. |
| [brompton-cornerstone.md](architecture/brompton-cornerstone.md) | architecture | `2026-11-10` (cornerstone `25dff781`, **drifted**) | BigCommerce Stencil checkout: CycleScheme, JobRad, shipping-country allow-list, subscription address fill, GTM, and the BS-1189 logo boundary. |
| [brompton-integrations.md](architecture/brompton-integrations.md) | architecture | `2026-12-10` (integrations `43eb1f18`) | SAM/Lambda domains, the enquiry counter, Terraform, and the Onfido address metafield. |
| [dashboard-robot.md](architecture/dashboard-robot.md) | architecture | `2026-10-29` (workspace) | Brommie render tiers, the local Three.js vendor route, materials, fold transitions, and the draw-call budget. Also the separate Dashboard V2 Brommie: file map, canvas visor, gestures. |
| [dashboard-chat-panels.md](architecture/dashboard-chat-panels.md) | architecture | `2026-11-16` (workspace `8994b93`) | Agent Office chat panels: the Agent SDK engine, the chat service and routes, approvals and their limits, the Office link, keyboard reach, long-transcript windowing, and the context ring, hook output and rewind, and the Agent SDK traps. |
| `systems.json` | system map | `2026-11-06` (vsf `81ca1423`, cornerstone `8f8f586d`, integrations `a09f3b2`) | Hand-checked systems, cited data flows (some `verified: false`) and domains for the Galaxy view; build with `npm run galaxy`. |
| `tours/` | tours | `2026-11-06` (same commits as `systems.json`) | Guided Galaxy tours (Find a store, Book a test ride, Checkout hand-off), validated by `npm run galaxy`. |
| `workflow.json` | workflow map | Live from the working tree | Hand-written layer of the Workflow map (stages, lanes, guardrails, cited edges); a cite whose text is gone fails `npm test`. |
| `tours/workflow/` | tours | Live from the working tree | Guided Workflow-map tours whose stops cite text, not line numbers. |

---

## Layer 2B: System Invariants & Cross-System Contracts (`.wiki/invariants/`)
*Hard boundary rules across Salesforce, Randem, BigCommerce, Bloomreach, and Nuxt 2 SSR.*

| Page | Category | Verified | Summary |
| :--- | :--- | :--- | :--- |
| [runtime-versions.md](invariants/runtime-versions.md) | invariant | `2026-12-10` (vsf `9d3af1fe`; other rows vary, see page) | Node line per component, the report-only Trivy step, every place compressed HTTP data is decoded, vsf yarn resolutions, the crypto-browserify chain in the client bundle, sharp/IPX request-time exposure and the BS-4040 sharp pin, holding a reviewed version when "newest in range" moves, one lock copy per range and the `**/` prefix scoped pins need (BS-4042), finding IDs shared across lockfiles and the missing `osv` scanner (BS-4048), and the Windows install trap. |
| [cross-system-contracts.md](invariants/cross-system-contracts.md) | invariant | `2026-12-10` (vsf `9d3af1fe`) | Ten cross-system invariants: Randem vs Salesforce, 300-mile radius, store levels, `sf_results`, `NUXT_ENV_*` traps, per-channel config, GTM PII, the enquiry ceiling, BigCommerce SDK value imports bundling crypto into the browser, and the header flag's dependence on sharp's Linux binary in the Alokai image. |
| [workflow-guardrails.md](invariants/workflow-guardrails.md) | invariant | `2026-12-14` (workspace `54d7a4f`) | Full text of the hook fail modes, DevOps Ownership Boundary, Jira Drift Alerts and Dashboard bot runs, moved from `AGENTS.md` §5, which keeps a short rule for each. |
| [devops-ownership.md](invariants/devops-ownership.md) | invariant | `2026-11-11` (**provisional**) | DevOps-owned and shared paths per repo, mirrored by `scripts/devops-ownership.json` and enforced by the write guard. |

---

## Layer 2C: Deep Domain Slices (`.wiki/domain/`)
*End-to-end feature flows maintained by `/extract-architecture <domain>`, JIT file-back, and `/stow-knowledge`.*

| Page | Category | Verified | Summary |
| :--- | :--- | :--- | :--- |
| [find-a-store.md](domain/find-a-store.md) | domain | `2026-12-10` (vsf `9d3af1fe`) | Store locator routes, search, filters, sort, translations, map and list layout, and the booking overlay boundary. |
| [book-a-test-ride.md](domain/book-a-test-ride.md) | domain | `2026-12-10` (vsf `9d3af1fe`, integrations `43eb1f18`) | Product page to Find a Store to the Book a Test Ride overlay, the dealer email, the enquiry number, GTM, and the new test ride request page: its `testRideFormConfig` group, phone and desktop layout (BS-3801, BS-3901), its Closest store section (BS-3803), and its contact form and submit (BS-3804). |
| [page-surfaces.md](domain/page-surfaces.md) | domain | `2026-12-10` (vsf `9d3af1fe`) | Home, PLP, blog, and article chrome: routes, layouts, hero banner, page-width shells, and bottom-of-page overlays. |
| [back-in-stock.md](domain/back-in-stock.md) | domain | `2026-12-10` (integrations `43eb1f18`) | The `backinstock` SAM stack: register, two-hourly stock check, and the Bloomreach Engage email. |
| [new-integration-and-page-pattern.md](domain/new-integration-and-page-pattern.md) | domain | `2026-11-26` (vsf `5ab9b7b6`, integrations `43eb1f18`, **provisional**) | How a Bloomreach page, vsf config group, middleware integration and Lambda are added today (BS-4055 recon). |
| [product-indexing.md](domain/product-indexing.md) | domain | `2026-11-18` (integrations `43eb1f1`, stage `004e0e1`, main `6564d40`) | The `product-indexing` SAM stack: resources, event sources, and what blocks a clean decommission (BS-4081). |
| [GLOSSARY.md](domain/GLOSSARY.md) | domain | `2026-11-10` (**provisional**, seeded from wiki pages) | One name per concept, with names to avoid; artifacts take first-use definitions from here. |
| [country-selector.md](domain/country-selector.md) | domain | `2026-12-10` (vsf `9d3af1fe`) | The header country dropdown of ten shopping storefronts with its chevron (BS-3622, shipped), and the Global row deferred to a follow-up ticket. |

---

## Layer 2D: Architecture & Product Decision Records (`.wiki/decisions/`)
*Lightweight ADRs capturing settled architectural and refinement decisions. New ADRs use `.scratch/work/_templates/adr.template.md` and must pass its three-part admission test.*

| ADR | Category | Verified | Summary |
| :--- | :--- | :--- | :--- |
| [ADR-001-nearest-store-order.md](decisions/ADR-001-nearest-store-order.md) | decision | `2026-12-10` (accepted by Product; vsf `9d3af1fe`: decisions 1 and 4 contradicted) | BS-3800: sort by distance then shop name, no Junction pinning, Junction cards labelled Brompton Junction Store. |
| [ADR-002-find-a-store-sheet-phrases.md](decisions/ADR-002-find-a-store-sheet-phrases.md) | decision | `2026-12-10` (developer scope; vsf `9d3af1fe`: decisions 4 and 5 contradicted) | BS-1461: sheet phrases on six shops, with English filter ids and booking values. |
| [ADR-003-always-on-routing-rule.md](decisions/ADR-003-always-on-routing-rule.md) | decision | `2026-12-14` (developer decision; workspace) | DASH-8: routing lives in `AGENTS.md` §1.4, capped at about 1.5 KB, no `/go` command. |
| [ADR-004-handoffs-through-the-contractor.md](decisions/ADR-004-handoffs-through-the-contractor.md) | decision | `2026-12-14` (developer decision; workspace) | DASH-8: a helper missing a tool returns a `needs:` line and the main chat launches the next helper; one handoff per job. |
| [ADR-005-brommie-authored-in-blender.md](decisions/ADR-005-brommie-authored-in-blender.md) | decision | `2026-12-15` (developer decision; workspace) | DASH-9: Brommie made in Blender as a `.glb` of rigid named parts, 17 loops and 4 one-shots, a scrubbed fold clip, code keeps clip choice and live layers. |
| [ADR-006-galaxy-pieces-from-blender-layout-from-data.md](decisions/ADR-006-galaxy-pieces-from-blender-layout-from-data.md) | decision | `2026-12-17` (developer decision; workspace) | DASH-10: Galaxy stage tools, gate, baked shading and sky come from Blender; positions, focus, halo and tours stay in data and code; tools picked by stage id, shaded with the Galaxy's fake-light shader. |

---

## Layer 2E: Concept Notes (`.wiki/systems/`, `.wiki/tickets/`)
*Generated by `npm run wiki:concepts` (`scripts/wiki-concepts.mjs`), so the Obsidian graph shows tickets and systems as nodes. Pages link to them through their `tickets`, `systems`, and `decisions` properties. Each note's generated block is rebuilt on every run; write under its `## Notes` heading instead.*

| Folder | Category | Verified | Summary |
| :--- | :--- | :--- | :--- |
| `systems/` | system | From `systems.json` | One note per system in `systems.json`, named with the GLOSSARY preferred name: what it is, its cited data flows to other systems, and its domains. |
| `tickets/` | ticket | Live from `.scratch/work/` | One note per workspace ticket folder (stage, open PO questions, DevOps state, epic, dependencies, contracts, ADRs), plus a reference note for each ticket a page or manifest names without a folder. |
