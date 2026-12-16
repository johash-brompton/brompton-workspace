# BS-4055 — Developer Grill Log

- **Ticket**: BS-4055 "[Website D2C] Brompton Digital Product Passport - Website" (Releasable Feature, parent BS-4182; 9 live children, 11 marked "To Delete" on 2026-12-08)
- **Run**: `/refine-story` Step 3a, restarted 2026-12-16 (the 2026-11-26 run assumed a `/dpp` page inside `brompton-vsf`; the epic edit of 2026-12-10 16:55 UTC moved the passport to a standalone site, so its D1-D12 are superseded and kept at the end for history)
- **Verified Codebase**: `brompton-vsf` origin/dev @ `f3c56780` (local HEAD `f46d041c`); `brompton-integrations` origin/dev @ `43eb1f1` (local `a09f3b2`); `brompton-cornerstone` origin/dev @ `273d9693` (local `8196fec4`)
- **Design Source**: `index (9).html` (Jira attachment 2026-12-07 16:00 UTC), hash `30031d021860cdd8`, [inventory](design-inventory-v2026-12-07.md), read as HTML only

## Open decisions

| ID | Title | Owner |
| :--- | :--- | :--- |
| G2 | Restricted attributes filtered server-side; PDF built server-side or in the browser | Developer |
| G3 | PDF download for public viewers too, or signed-in only | Developer |
| G4 | URL handling: `/battery/{serial}` only, or also accept `?serial=` | Developer |
| G5 | Prototype-only aids and wording (AC wording wins, aids left out) | Developer |
| G6 | Route the story re-cut (BS-4058, BS-4065 superseded; no story for registration, emails, 2FA, reset, approval) to Product | Developer |

## Settled decisions

| ID | Question | Decision | Decided |
| :--- | :--- | :--- | :--- |
| G1 | Where the standalone passport lives | A new small front-end repository served from S3 + CloudFront on `passport.brompton.com`, with the CSI, EDI, BDAM and auth APIs as SAM Lambdas in `brompton-integrations` (existing pattern). Hosting, DNS and secrets are a DevOps handoff. | Decided by developer in grill, 2026-12-16 |

## Routed to Product

_None yet._

## Superseded (2026-11-26 run)

D1 scope, D2 middleware vs Lambda, D3 `/dpp` route in `nuxt.config.js`, D4 server filter + jsPDF, D5 schema location, D6 storefronts, D7 AC-vs-prototype, D8 prototype aids, D9 Bloomreach copy, D10 noindex (now settled by comment 478758), D11 archived state, D12 delivery cut. None was answered; the live equivalents are G2-G6 and the Bucket B/C questions.
