---
title: BS-1400 Japan address — city before state
status: open
created: 2026-11-26
lastTouched: 2026-11-26
sessions: []
openQuestions: 4
---

## Idea

Developer's words: "We need to make one small change in BS-1400. For Japan addresses, currently we show State first city after. We need to change to City first State after."

Draft restatement (awaiting yes/no): On the Japan website (`ja-JP`), the shop page address block shows postcode / "prefecture, city" / street / country. The change swaps only the second row to "city, prefecture" (for example `世田谷区, 東京都` instead of `東京都, 世田谷区`). The postcode-first row order, the empty-prefecture handling, and every non-Japan storefront stay as they are.

## Open questions

| Q | Title | Depends on | Settled by |
| :-- | :-- | :-- | :-- |
| Q0 | Confirm the restatement (shop page, row 2 only) | none | Developer |
| Q1 | Source of the request and where it is recorded (Jira comment, QA, PO) | Q0 | Developer |
| Q2 | Scope: does order confirmation (BS-1516, same "state, city" row) change too | Q0 | Developer |
| Q3 | Script trade-off: 41% of JP shops hold Japanese-script data, where prefecture-first is the native order | Q0 | Developer |

## Settled

(none yet)

## Facts found

- Shop page Japan branch today: `brompton-vsf` @ `7d296d1e` (origin/dev) — `components/brompton/molecules/StoreFinderDetails/StoreFinderDetails.vue:143-144` returns `[zipCode, [state, city].filter(Boolean).join(', '), street, country]`. The swap is `[city, state]` on line 144.
- Order confirmation (BS-1516) uses the same "state, city" order: `OrderSummaryAddressField.vue:11` (shipping) and `:25` (payment) @ `7d296d1e`.
- Live Japan data (`.scratch/work/BS-1400/live-data-check.md:17-31`): 97 shops; complete records are Japanese script, e.g. Blue Lug Kamiuma renders `154-0011` / `東京都, 世田谷区` / `上馬2丁目38-5` / `Japan`. 40 shops have an empty prefecture, so row 2 is the city alone and the swap does not change them.
- BS-1400 manifest status is `COMPLETE`; spec tests at `agent-tech-spec.md:195-196` lock `'Tokyo, Shibuya'` and must flip to `'Shibuya, Tokyo'`.

## Next question

Q0 — confirm restatement.
