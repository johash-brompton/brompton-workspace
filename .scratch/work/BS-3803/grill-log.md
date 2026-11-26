# BS-3803 Grill Log

> **Run**: `/sync-ticket` prototype pass, 2026-11-26 | **Verified Codebase**: `brompton-vsf` `origin/dev` @ `81ca1423` (per manifest) | **Prototype**: v1.8, inventory `.scratch/work/BS-3798/design-inventory-v1.8.md`, hash `5b1cc6954a9d8be1`

## Open decisions

| ID | Title | Depends on | Owner |
| :--- | :--- | :--- | :--- |
| D1 | Where the four store-search sentences live (`$t` keys or inline constants), was pending P1 | — | Developer |
| D2 | Prototype wording on this section (not-found sentence, "x.x mi away", map aria-label) is editor content | D1 | Developer |
| D3 | Prototype draws a plain postcode input; the brief uses Google Places autocomplete | — | Developer |
| D4 | Prototype colours pins by tier (Junction navy with a gold ring) | — | Developer |
| D5 | Prototype's empty 300-mile state: greyed map zoomed out two levels and a "No test ride stores nearby" card | — | Developer |
| D6 | Prototype marks the selected card with a tick | — | Developer |

## Settled decisions

- **D0 (Permission prompt versus the prototype's IP lookup)**: the prototype note says location comes from the IP address with no prompt (linked 27 Oct 2026). Product confirmed the browser prompt on 15 Oct 2026, and David Tidy removed the no-prompt wording from AC1 on 4 Nov 2026, after the v1.8 link. The criteria win by newest edit. Settled from the docs (`brief.md` Bucket A "Permission prompt on open"), not asked. 2026-11-26, `/sync-ticket`.
- **Not this story's**: desktop map height following four cards and the card list scrolling after Load more belong to BS-3901's layout rows (inventory 1.9); the "Select your closest store" heading is BS-3801's heading row. Not asked here.

## Routed to Product

None.

## Pending (no developer present)

- **P1 → D1** above. Raised by unattended sync 2026-11-26: acceptance criterion 3 says the not-found error comes "from the VSF config", and BS-3812 now provides no field or `useTestRideCopy` for the four sentences (`BS-3812#C1`). Asked in the interactive run below.

## Paused 2026-11-26

The developer paused `/sync-ticket BS-3803` after D1 was asked and explained, with no answer given. Resume by asking D1 again (recommended: `$t` keys in `lang/en.js`), then D2 to D6. Still to do once the grill ends: delegate re-triage to `ba-refinement-analyst`, edit the brief Design column and specs, remove the stale "Brompton Junction Store line" from the manual check at `agent-tech-spec.md:236` (BS-3800 withdrew it on 19 Nov), append BS-3803 rows to the epic inventory's section 3, then run the audits, `jira-sync.mjs ack`, `check-prototype.mjs ack` and `check-contracts.mjs ack`. The Jira delta (status to Ready for Dev, sprint 43, assignee, Developer field) is chatter and changes no document.
