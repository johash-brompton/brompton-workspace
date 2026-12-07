# BS-3803 merge smoke: summary (2026-12-03)

The merge being smoked is `origin/dev` @ 7c9c5783 ("Added contact form (#1837)") into `feature/BS-3803-test-ride-store-selection`, in the working tree and not yet committed. The smoke ran on a local dev server with the `vsf-channels` settings: three Sonnet sub-agents in parallel, then a keyboard check by the lead session.

| report | checks | result |
|---|---|---|
| [report-interactions.md](report-interactions.md) | contact form and store section together, desktop | 11/11 PASS |
| [report-checklist.md](report-checklist.md) | every `manual-test-checklist.json` item again, desktop | 0 FAIL. 15 PASS (5 partial), 2 PASS by simulation (were NOT_RUN), 2 SKIPPED (no location in the pane) |
| [report-responsive.md](report-responsive.md) | 375, 768, 1022 and 1024px | 39 PASS, 1 FAIL in the site header (exists before this branch), 1 SKIPPED (no Bloomreach terms text on dev) |

## Bug found and fixed during the smoke

The bug: typing in the postcode box, highlighting a Places suggestion with Down and pressing Enter searched the half-typed text ("Brooklyn"), not the suggestion. The Enter handler added in the merge runs before Google's own key handler, so the place was not filled in yet.

The fix: `submitPlaceOnEnter` in `pages/TestRide/TestRide.vue`. When a suggestion is highlighted (`.pac-container .pac-item-selected`), Enter only picks it, and the next Enter or Search runs the search with that place. The new spec test "only picks a highlighted suggestion on Enter, and does not search the half-typed text" failed before the fix and passes after it.

Browser check with real key presses on localhost: the first Enter filled "Brooklyn, NY, USA" without searching, and the second Enter searched it and closed the box. No contact field was flagged.

## Not caused by this branch, or environment only

- The page scrolls sideways at 1024px because of the site header icons. `/find-a-store` does the same.
- The placeSuggestion workaround on `uk.localhost` (where Maps refuses the referer) throws inside `searchAround` and shows Nuxt's error page. This is the workaround and the environment, not real use. Wrapping `submitPlace` in a try/catch is an optional hardening.
- On dev, the terms pop-up text, the marketing checkbox label and the model selector are empty because Bloomreach has no content for them.
- Load more stores and the allowed-location paths cannot be tested locally.
