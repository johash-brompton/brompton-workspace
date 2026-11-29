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

- **D5 — Japan website: city before prefecture on the shop page (2026-11-26, QA request, PO verbal confirmation, developer in a sparring discussion)**: QA (Udana Rathnayaka) asked in Jira comment 475712, "Assigned to Johash to change the order of the address (city first then state) for Japan." The sparring discussion `.scratch/work/_discussions/2026-11-26-bs-1400-japan-city-before-state/notes.md` settled four points:
  - **Scope (Q0, Q2)**: only row 2 changes, on the Japan website (`ja-JP`) and the shop page only. Postcode stays first, street and country do not move, the empty-prefecture case (city alone) is unchanged, and every other storefront is unchanged. Order confirmation (`OrderSummaryAddressField.vue:11,25`, BS-1516) keeps prefecture first, accepting that the two pages differ, to stay out of checkout code.
  - **PO confirmation (Q3)**: David Tidy confirmed city first at the 2026-11-26 stand-up, Japanese-script records included, so Blue Lug Kamiuma reads `世田谷区, 東京都`. **The confirmation was verbal. It has no Jira comment and no acceptance-criteria edit.** No further Product question; the QA handover shows one Japanese-script before and after.
  - **Code change**: `brompton-vsf` @ `7d296d1e` (`origin/dev`), `StoreFinderDetails.vue:144`, `[state, city]` becomes `[city, state]`. Spec rows `agent-tech-spec.md` §9 flip `'Tokyo, Shibuya'` to `'Shibuya, Tokyo'`.
  - **Defence note (copied from the discussion, "How to defend this later")**: If someone later asks why Japanese-script addresses read `世田谷区, 東京都` (city first), which is the opposite of the native Japanese order (東京都世田谷区, largest area first):
    - **Who decided and when.** QA (Udana Rathnayaka) asked for city first in Jira BS-1400 comment 475712 on 2026-11-26. The PO, David Tidy, confirmed it verbally at the stand-up the same day. The developer confirmed that the confirmation covered Japanese-script records, not just romanised ones like "Shibuya, Tokyo".
    - **What we knew when we agreed.** 57 of 97 live Japan shops hold a prefecture, written in Japanese characters (`live-data-check.md:17-31`), so we knew the swap would show Western order in Japanese script on most complete records. We raised it before building, not after.
    - **What we deliberately left alone.** Order confirmation (BS-1516) still shows prefecture first. The two pages differ on purpose: BS-1400 covers only the shop page, and changing it would have touched checkout code.
    - **Weakness of the record.** The PO confirmation was verbal (stand-up). It is not in a Jira comment or the acceptance criteria. If it is challenged, ask David to add a one-line Jira comment, or point to the discussion note and this entry.
    - **How to reverse it.** Swap `[city, state]` back to `[state, city]` at `StoreFinderDetails.vue:144` and flip the two Japan spec rows. It is one line and has no effect on data or other storefronts.

## Follow-ups

- **D5's PO confirmation is only verbal (stand-up, 2026-11-26).** Ask David for a one-line Jira comment so QA and later readers can see it. Jira is read-only for agents.
- **David's answer is only in Teams.** Paste it, with Asitha's confirmation, as a BS-1400 comment so QA can see where the requirement came from. Jira is read-only for agents.
- **Replace the Jira Technical Analysis field** with `jira-tech-analysis.md` once its follow-up section is final, so the ticket stops showing the old "zip/city" order.
- **State data differs between environments**: Covent Garden holds `England` on dev and `Greater London` on live (`live-data-check.md:11`). The page prints whatever Salesforce sends through Randem. Tell QA before they compare dev and live.
- **Code**: needs Ship Mode. Run `/implement-ticket BS-1400` on a new branch from `dev`.

## Routed to Product

- D2 (David Tidy, Teams, 2026-11-20). Answered.
- D5 (David Tidy, verbal at stand-up, 2026-11-26). Answered, no Jira trace.
