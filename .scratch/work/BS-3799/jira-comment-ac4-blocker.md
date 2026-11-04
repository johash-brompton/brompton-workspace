# BS-3799 — Jira comment: AC4 blocker (Randem Retail) and Bloomreach suggestion

> Copy only the fenced block into a Jira comment on BS-3799. Jira is read-only for the agent, so post it by hand.
> Tone: plain English, no file paths or variable names.

````markdown
**Blocker on AC4 (market with no test ride stores): Randem Retail cannot give us the information we need**

AC4 says that when a market has no stores flagged "Test ride", the test ride bar, the article card, the bike page block and the bike page link are hidden. The test ride page also shows the "not available in this market" message.

To do that, the website has to know whether the whole market has zero flagged stores. Randem Retail has confirmed it has no market-wide lookup, so it cannot tell us that. The only store lookup the website can use asks for stores within 300 miles of one point, for example London for the UK or New York for the US. It does not accept a country or market. An empty result only means no flagged store sits inside that circle. A flagged store in Edinburgh or Chicago, for instance, could be outside the circle, so we cannot treat an empty result as "this market has no test ride stores". If we did, we could hide the test ride entry points in a market that does have participating stores.

AC1, AC2 and AC5 are not affected. They only need the stores inside the 300 miles around the location the customer enters, and Randem Retail already provides that.

**Proposed solution: add a Bloomreach configuration for AC4**

Since Randem Retail cannot supply this, a Bloomreach setting is the only option. We propose adding a per-market setting in Bloomreach, the content system that already holds the market copy for this journey. It would say whether test rides are available in that market. The bar, card, bike page block, bike page link and the test ride page would read that setting to decide whether to hide themselves. The "not available in this market" message already comes from Bloomreach, so this sits next to it.

- The setting is per market, so it works for all 11 storefronts. Global has no single market, so it would stay visible.
- If the setting is missing, the entry points stay visible. No market gets hidden by accident.
- It needs no new Randem Retail work, so AC4 is not waiting on the supplier.
- The trade-off: someone has to switch the setting when a market gains its first participating store or loses its last one. It does not follow the Test ride flag automatically.

Please note this for the Product Owner: a person will need to maintain this setting per market. We will build AC4 this way so the story is not held up.
````

---

## Internal Notes (Do Not Copy into Jira)

- **Outcome, 3 Nov 2026**: Johash posted this as comment `471227` at 08:24 UTC on 30 Oct. Kamil Stepien replied at 08:55 UTC on 3 Nov to continue with the current approach and remove AC4, and David Tidy struck scenario 4 at 09:44 UTC. The Bloomreach setting below is not built. The notes after this one are history.

- **Conflict with the earlier engineering decision**: `brief.md` and `po-questions.md` record a 27 Oct 2026 decision to hide the entry points from a complete Randem market list, and they list a Bloomreach switch as "Rejected" (an editor would have to keep it in step with the Test ride flag). This comment reverses that, on the basis that Randem cannot supply the market list. Treat this as a new engineering decision, and run `/sync-ticket BS-3799` after posting so `brief.md`, `po-questions.md`, `agent-tech-spec.md` and `implementation-plan.json` match (AC4 row, `getMarketTestRideAvailability`, and the 1.5 SP estimate).
- **Codebase Reality** (from `brief.md`, `brompton-vsf` `dev` @ `0a068e28`): nearby search is `GET /distance/nearby` with `radius: 300`, `measure: 'mi'` (`composables/useStoreFinder/index.ts:43-52`). It sends no country, and `getFilteredStores` does not read `country`.
- **Working Fallback (provisional)**: per-market Bloomreach flag in the `vue-storefront/config` document, read through `useBloomreachVsfConfig`. Per the architecture rule, that composable does not fall back to UK English on a missing market key, so the consuming page supplies its own default (visible) and logs the missing key.
- **Confirmed by the developer (30 Oct 2026)**: Randem Retail has no market-wide endpoint, so a Bloomreach market config is the only option. This is now a settled engineering decision, not a fallback.
