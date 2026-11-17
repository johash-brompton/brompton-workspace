---
title: BS-1400 implementability and Japan addresses
status: open
created: 2026-11-17
lastTouched: 2026-11-17
sessions: []
openQuestions: 3
---

## Idea

The developer narrowed the discussion in their own words to: "settle how a Japanese address would look", because the workspace Technical Analysis and what is written in the Jira ticket seem to contradict. Go/no-go for `/implement-ticket` stays a side question (see Q4).

## Open questions

| Q | Title | Depends on | Settled by |
| :-- | :-- | :-- | :-- |
| Q2 | Japan building row: Jira lists `buildingName`, our spec drops it | none | Developer |
| Q3 | Japan trigger: Japan website or Japanese shop ("when in Japan") | Q2 | Developer |
| Q4 | Is the unverified real Randem record a gate before coding | Q2, Q3 | Developer |

## Settled

Q1 (restatement) was replaced by the developer's narrower framing above; no separate yes was recorded.

**What "JP specific layout" means** (2026-11-17). Asked whether the AC's "JP specific layout" is the BS-1516 layout. Developer's answer: "Yes. David means BS-1516 JP layout." Confirmed reading: the Japan layout on the shop page is the BS-1516 field order (postcode, prefecture/state with city, address, building, country) as far as a Randem shop record supplies those fields. Treated as the developer's statement of David's intent; not written on the ticket.

**Developer's challenge on Q3/Q4** (same day): "Why do we need to clarify 'when in Japan'?" and "Why do we need Randem data?" Both are being questioned as gates; see the reply in chat. Neither is recorded as settled.

## Facts found

- Store search is by distance from a latitude/longitude, not filtered by the site's country (`composables/useStoreFinder/index.ts:45`, `getFilteredStores`). The Japan site's default search point is Tokyo with Japanese labels (`composables/useStoreFinder/assets/index.ts:85-97`). So a visitor sees a shop from another country only by searching outside their own market.

- Ticket state: workspace manifest says `READY_TO_IMPLEMENT`, 8 GREEN, 0 RED, `devops: null`, target `brompton-vsf`, Dev SP 1.5 — `.scratch/work/BS-1400/manifest.json`.
- Jira today (read 2026-11-17): status is **"40. In Dev"**, assignee Johash Perera, sprint "Website dev sprint 43". The brief's claim that the ticket sits in Refinement Blocked is out of date. Kamil Stepien's comment of 2026-11-11 says "Answers were provided and this is ready for dev." Only three comments exist; Asitha's (2026-08-13) asked for the exact place, the new UI and ACs.
- Jira AC (David Tidy, 2026-11-04): "the address fields are displayed on separate rows after each comma" and "the format matches the JP specific layout when in Japan". No Japan mock-up; two UK screenshots only.
- Jira "Technical Analysis" field (the existing text, not our proposed replacement): `ja-JP` order = zip → state/city → street → **buildingName** → country; everything else = street → zip/city → state → country; says a helper should also be used in `OrderConfirmation.vue`.
- Workspace spec (`agent-tech-spec.md` §4): Japan rows = `zipCode` / `state, city` / `street` unsplit / `country`, **no building row**; non-Japan = comma split of street, city, zipCode, country, no state.
- Where the two differ for Japan: only the building row. Row order and the `ja-JP` locale trigger match. Where they differ outside Japan: Jira shows `state` and puts zip/city together; the mock-up and AC do not.
- `buildingName` exists only on BigCommerce order data (`street_2`) — `brompton-vsf` @ `origin/dev` `composables/useOrder/helpers/index.ts:50,62`. `RandemLocationInformation` has `street, city, state, zipCode, country` and an `attributes: {name, value}[]` array of unknown content, and no building field — `composables/useRandem/types/index.ts:46-68`.
- Freshness: `origin/dev` is `61bc4263`; spec verified at `5c262cf7`; the one commit between them (BS-3622) changes nothing under `StoreFinderDetails`, `OrderSummaryAddressField` or `useRandem`. Local `HEAD` `ba97db51` is behind.
- Not verified anywhere: a real Randem record for a Japanese shop (what `street`, `state` hold, whether they are in Japanese script or romanised, whether `attributes` carries a building).

- Research (medium confidence, `research/japan-address-standards.md`): in Japanese script the address runs postcode (with 〒) → prefecture → one address line holding city, town, blocks and building, separated by line breaks not commas (Google libaddressinput JP data). Romanised, postcode comes last: address line, then "City, Prefecture", then "Postal Code, Country"; Japan Post calls this the inverse of the Japanese order and gives the building name its own row. Not confirmed: UPU S42, CLDR, Japan Post's Japanese envelope rules. 
- Research (low confidence, `research/japan-address-real-sites.md`): only 3 of 6 requested pages loaded (Apple Japan Ginza and Shibuya, Rapha Tokyo). All three show postcode first (no 〒), then prefecture+ward+block as one unspaced string, then building; none shows a country. Apple (Japanese pages) uses 3 lines, no commas; Rapha uses one line with a comma after the postcode. No English-language page was confirmed (Apple English 404, MUJI timeout, Patagonia holding page, Uniqlo JS-only, tokyobike 404, Amazon not tried), so Western versus Japanese order on English pages is unknown. The fetch tool summarises pages, so line breaks are not from raw HTML.

- BS-1516 read live from Jira (2026-11-17): "Address arrangement in Japanese Order Confirmation screen", reporter Luke Tinklin (who also reported BS-1400), created 2025-08-21, dev Asitha Navaratne, released (Website v25.21.0), UAT passed by Chris Warren 2026-01-20. AC order: last name, first name, company, phone, zip code, state, city, address, building name/room number. Its Technical Analysis lists: Zipcode / "Prefecture/State | City Town" / Address / Build name & room number / Country, and points to a layout image in its Documentation field (image not viewed). The BS-1400 Jira TA table is the same sequence. Code at `52cd2a72` uses a comma between state and city and prints country.
- BS-1516 is the only JP-specific address layout in the repo (`ja-JP` checks: `OrderSummaryAddressField.vue:3`, `OrderSummary.vue:129` name order, `useFromText:7`, `calendar-helpers.ts`). Nothing in BS-1400 (AC, comments, attachments) says "JP specific layout" means BS-1516; that link is an inference from author, date and identical field order.
- BS-1516 formats customer-typed BigCommerce addresses; BS-1400 shows a shop record from Randem. No source describes a Randem Japan shop record.

## Next question

Q2 — building row in the Japan layout.
