# BS-4055 — Developer Grill Log

- **Ticket**: BS-4055 "Brompton Digital Product Passport - Website" (Releasable Feature, 20 children BS-4058..BS-4077)
- **Run**: `/refine-story` Step 3a, started 2026-11-26
- **Verified Codebase**: `brompton-vsf` origin/dev @ `5ab9b7b6`; `brompton-integrations` origin/dev @ `43eb1f18`; `brompton-cornerstone` origin/dev @ `273d9693`
- **Design Source**: `index no bread.html` (Jira attachment 2026-11-17 16:16), hash `75a8671953edc269`, [inventory](design-inventory-v2026-11-17.md), read as HTML only

## Open decisions

| ID | Title | Depends on | Owner |
| :--- | :--- | :--- | :--- |
| D1 | Scope of this refinement: website stories only (BS-4058..4065, 4070, 4071, 4073), the website consumes a passport API another team owns, and the nine non-website stories are marked "scope owner TBD" | — | Developer |
| D2 | Where the serial lookup runs: a new Alokai middleware integration in `brompton-vsf` (bike-registration pattern) or a new Lambda in `brompton-integrations` (test-ride pattern) | D1 | Developer |
| D3 | Route: explicit `/dpp` entry in `nuxt.config.js` `extendRoutes`, copy from the Bloomreach `vue-storefront/config` document | D1 | Developer |
| D4 | Restricted data and the PDF: the server filters attributes by verified access group; the PDF is built in the browser from that filtered response (jsPDF, new dependency) | D1 | Developer |
| D5 | Where the 92-attribute schema lives (BS-4060 "no code release"): Bloomreach config group or JSON in the repo | D3 | Developer |
| D6 | Which storefronts host the page | D3 | Developer (Product if markets differ) |
| D7 | AC-vs-prototype: the criteria win on serial format, `?serial=` URL, "Not yet available", unknown-serial message, EU sign-in instead of the email/role form, Brompton fonts and colours, document card wording | — | Developer |
| D8 | Prototype-only aids: leave out "Simulate a scan", journeys list, reviewer "view as" bar; leave out attribute search, copy ID/link, "Open on your phone" QR panel unless Product asks | — | Developer |
| D9 | Bloomreach copy (hero, intros, button labels, help lines): editor content, UK English fallback in code | D3 | Developer |
| D10 | Search engines: keep the passport page `noindex` (prototype has it, AC silent) | D3 | Developer |
| D11 | Archived or unknown passport state (sheet has DPP Status Active/Archived, no AC) | D1 | Developer (Product if copy differs) |
| D12 | Delivery cut for 18 Feb 2027: public passport first, restricted access and registry later if EU services are late | D1 | Product |

## Settled decisions

_None yet._

## Routed to Product

_None yet._
