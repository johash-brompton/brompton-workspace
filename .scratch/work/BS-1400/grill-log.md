# BS-1400 — Grill Log

> **Ticket**: [BS-1400](https://brompton.atlassian.net/browse/BS-1400) (store page address format) | **Epic**: BS-1443
> **Started**: 2026-11-22, recording decisions made in Teams on 2026-11-20 after QA's "state is not rendered" report | **Verified Codebase**: `brompton-vsf` `origin/dev` @ `d2a7a8fb` (BS-1400 merge, PR #1828)

## Why this log exists

The 2026-11-11 `/refine-story` run settled "no state outside Japan" by itself, as a Bucket A default (`brief.md` R5), because the "future" mock-up of one shop showed no county and the run ranked it above the Technical Analysis table. Nobody asked the developer or Product. The mock-up shows a single address taken from the live page, which has never shown state, so it is no evidence about an optional field. QA (Udana Rathnayaka) found the gap on 2026-11-20: the dev Covent Garden record holds `state` = `England`, and the page does not show it. This log replaces that default with the decisions below.

Evidence read on 2026-11-20:
- The Story Acceptance Criteria (David Tidy, 2026-11-04) do not mention state.
- The Technical Analysis field's first line, "street, city, state (county), zipcode (postcode)", is Luke Tinklin's (2025-08-11). The code notes and the order table, whose non-Japan row is `street → zip/city → state → country`, are Asitha Navaratne's (2026-08-13). Source: Jira changelog.
- Before the merge, nothing in `brompton-vsf` read a Randem shop's `state` (`d2a7a8fb^1`, all 27 store-finder files). After the merge, only the Japan branch reads it (`StoreFinderDetails.vue:144`).
- The order confirmation page already shows non-Japan addresses as street / "zipCode, city" / state / country (`OrderSummaryAddressField.vue:41-47` @ `origin/dev`, BS-1516). Asitha's table copies it.

## Settled decisions

- **D1 — Show state outside Japan when Randem has a value (2026-11-20, developer with Asitha Navaratne, Teams)**: Asitha, author of the Technical Analysis table, explained it means "if the state field doesn't exist we skip it, but if it does we add it", Japan in the first row's order and every other channel in the second row's order. The developer replied "I'm taking this order as the final then. street → zip/city → state → country", and Asitha answered "Yes, for non JP channels". State is skipped when empty, with no blank row and no stray comma.
- **D2 — City and postcode on separate rows, city first (2026-11-20 20:49, David Tidy, Teams)**: Asitha asked David "Should city and zipcode be in separate rows and if so which should come first?". David answered "Yes, please separate them and City first, then ZIP". This replaces the "zip/city" pair in D1.
- **D3 — Resulting non-Japan order (developer, 2026-11-22)**: street, city, postcode, state, country. Each field is still split at its commas, with a trailing comma on every row except the last (AC2). State sits after the postcode, as in the order agreed under D1. Japan is unchanged: postcode / "state, city" / street / country.
  - Covent Garden on dev: `69,` / `Long Acre,` / `London,` / `WC2E 9JS,` / `England,` / `United Kingdom`.
  - Covent Garden on live: `69 Long Acre,` / `Covent Garden,` / `London,` / `WC2E 9JS,` / `Greater London,` / `United Kingdom`.
  - Code change: the non-Japan field list at `StoreFinderDetails.vue:147` becomes `[street, city, zipCode, state, country]`.

- **D4 — Skip the state row when it repeats the city (developer, 2026-11-23, during `/implement-ticket`)**: The live check (`live-data-check.md`, "State row check for the defect fix") found state equal to city on 65 of 339 UK shops, 22 of 190 German shops and 4 of 44 US shops, so D3 alone would print the city twice (`London,` / `EC4M 7LD,` / `London,`). Asked whether to keep D3 literally, skip a state that matches the city, or ask Product, the developer chose "Skip state if same as city". Confirmed reading: outside Japan the state row is left out when `state` matches `city` ignoring case and surrounding spaces; New York state is hidden on New York shops for the same reason. Japan is unchanged.

## Follow-ups

- **David's answer is only in Teams.** Paste it, with Asitha's confirmation, as a BS-1400 comment so QA can see where the requirement came from. Jira is read-only for agents.
- **Replace the Jira Technical Analysis field** with `jira-tech-analysis.md` once its follow-up section is final, so the ticket stops showing the old "zip/city" order.
- **State data differs between environments**: Covent Garden holds `England` on dev and `Greater London` on live (`live-data-check.md:11`). The page prints whatever Salesforce sends through Randem. Tell QA before they compare dev and live.
- **Code**: needs Ship Mode. Run `/implement-ticket BS-1400` on a new branch from `dev`.

## Routed to Product

- D2 (David Tidy, Teams, 2026-11-20). Answered.
