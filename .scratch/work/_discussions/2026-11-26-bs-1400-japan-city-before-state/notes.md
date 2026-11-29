---
title: BS-1400 Japan address — city before state
status: done
created: 2026-11-26
lastTouched: 2026-11-26
sessions: []
openQuestions: 0
---

## Summary

**Final idea.** On the Japan website (`ja-JP`) only, the second row of the shop page address swaps from "prefecture, city" to "city, prefecture": `StoreFinderDetails.vue:144` joins `[city, state]` instead of `[state, city]`. Postcode stays first, street and country stay where they are, the empty-prefecture case (city alone) is unchanged, and every other storefront is untouched.

**Settled decisions.**
- Q0: only row 2 changes (developer).
- Q1: the request is Jira BS-1400 comment 475712 by Udana Rathnayaka (QA), 2026-11-26.
- Q2: shop page only; order confirmation (`OrderSummaryAddressField.vue:11,25`, BS-1516) keeps prefecture first, accepting that the two pages differ, to stay out of checkout code.
- Q3: David Tidy (PO) confirmed city first at the 2026-11-26 stand-up, Japanese-script records included. Build now, no further Product question, and show one Japanese-script before/after in the QA handover.

**Open questions.** None.

**Research files.** None (all facts from the workspace, `brompton-vsf` @ `7d296d1e` and Jira).

**Suggested next steps.** `/sync-ticket BS-1400` to bring in comment 475712 and record David's stand-up confirmation in `grill-log.md` together with the defence note below, then `/implement-ticket BS-1400`. The spec rows at `agent-tech-spec.md:195-196` flip from `'Tokyo, Shibuya'` to `'Shibuya, Tokyo'`.

## How to defend this later

If someone later asks why Japanese-script addresses read `世田谷区, 東京都` (city first), which is the opposite of the native Japanese order (東京都世田谷区, largest area first):

- **Who decided and when.** QA (Udana Rathnayaka) asked for city first in Jira BS-1400 comment 475712 on 2026-11-26. The PO, David Tidy, confirmed it verbally at the stand-up the same day. The developer confirmed that the confirmation covered Japanese-script records, not just romanised ones like "Shibuya, Tokyo".
- **What we knew when we agreed.** 57 of 97 live Japan shops hold a prefecture, written in Japanese characters (`.scratch/work/BS-1400/live-data-check.md:17-31`), so we knew the swap would show Western order in Japanese script on most complete records. We raised it before building, not after.
- **What we deliberately left alone.** Order confirmation (BS-1516) still shows prefecture first. The two pages differ on purpose: BS-1400 covers only the shop page, and changing it would have touched checkout code.
- **Weakness of the record.** The PO confirmation was verbal (stand-up). It is not in a Jira comment or the acceptance criteria. If it is challenged, ask David to add a one-line Jira comment, or point to this note and the BS-1400 `grill-log.md` entry.
- **How to reverse it.** Swap `[city, state]` back to `[state, city]` at `StoreFinderDetails.vue:144` and flip the two Japan spec rows. It is one line and has no effect on data or other storefronts.

## Idea

Developer's words: "We need to make one small change in BS-1400. For Japan addresses, currently we show State first city after. We need to change to City first State after."

Confirmed restatement (2026-11-26): On the Japan website (`ja-JP`), the shop page address block shows postcode / "prefecture, city" / street / country. The change swaps only the second row to "city, prefecture" (for example `世田谷区, 東京都` instead of `東京都, 世田谷区`). The postcode-first row order, the empty-prefecture handling, and every non-Japan storefront stay as they are.

## Open questions

| Q | Title | Depends on | Settled by |
| :-- | :-- | :-- | :-- |
(none)

## Settled

- **Q0 — Confirm the restatement (2026-11-26)**. Asked: only row 2 swaps to "city, prefecture", postcode stays first, non-Japan unchanged? Developer: "Yes. Only the second row changes." Confirmed reading: on `ja-JP`, `StoreFinderDetails.vue:144` joins `[city, state]` instead of `[state, city]`; rows 1, 3, 4 and all other storefronts are unchanged.
- **Q1 — Source of the request (settled by fact, 2026-11-26)**. Jira BS-1400 comment 475712, Udana Rathnayaka (QA), 2026-11-26 10:17 UTC: "Assigned to Johash to change the order of the address (city first then state) for Japan." No PO comment or AC edit accompanies it.
- **Q2 — Scope (2026-11-26)**. Asked: shop page only, or also order confirmation (`OrderSummaryAddressField.vue:11,25`, BS-1516)? Recommendation stated the cost (the two pages disagree for Japanese customers). Developer: "Yes, shop page only". Confirmed reading: `OrderSummaryAddressField.vue` is not touched; only `StoreFinderDetails.vue:144` and its spec change.
- **Q3 — Japanese-script trade-off (2026-11-26)**. Asked: build as asked with a QA handover note, or ask Product first, given that Japanese-script records will read `世田谷区, 東京都`? Developer: "David already confirmed this in today's standup." Restated: David Tidy (PO) confirmed city before prefecture on the Japan shop page, Japanese-script records included; build now, no further Product question; the QA handover still shows one Japanese-script before/after. Developer: "This is right. But keep a note for ourselves in case we have to defend this in the future." Defence note written under `## How to defend this later`.

## Facts found

- Shop page Japan branch today: `brompton-vsf` @ `7d296d1e` (origin/dev) — `components/brompton/molecules/StoreFinderDetails/StoreFinderDetails.vue:143-144` returns `[zipCode, [state, city].filter(Boolean).join(', '), street, country]`. The swap is `[city, state]` on line 144.
- Order confirmation (BS-1516) uses the same "state, city" order: `OrderSummaryAddressField.vue:11` (shipping) and `:25` (payment) @ `7d296d1e`.
- Live Japan data (`.scratch/work/BS-1400/live-data-check.md:17-31`): 97 shops; complete records are Japanese script, e.g. Blue Lug Kamiuma renders `154-0011` / `東京都, 世田谷区` / `上馬2丁目38-5` / `Japan`. 40 shops have an empty prefecture, so row 2 is the city alone and the swap does not change them.
- Jira BS-1400 comment 475712 (Udana Rathnayaka, 2026-11-26): the request. 12 comments total; the newest five read.
- BS-1400 manifest status is `COMPLETE`; spec tests at `agent-tech-spec.md:195-196` lock `'Tokyo, Shibuya'` and must flip to `'Shibuya, Tokyo'`.

## Next question

None. Discussion done.
