# DASH-5 Phase 6 mockup (Office v2)

Status: waiting for the developer's yes. No app code, nothing in `dashboard/` changes until then.

`agent-office-v2.html` is one self-contained file: open it in a browser, no server and no vendored libraries. It starts from the DASH-1 mockup's room plan (eight rooms, one corridor) and applies the settled v2 direction (DASH-1 D9 to D17, DASH-5 D12).

## What it shows
- **The office**: one entrance at the left end of the corridor. Scenarios: a `/refine-story` run, a plain chat in the General room, two chats at once, a chat waiting for the developer, and an empty office. Each Brommie carries a short step caption (same text as the Phase 4 helper header), and the station in use lights up.
- **Palette**: neutral warm greys in dark and light side by side, Brompton Blue as the only identity accent, green, amber and red only for state. The Brommie wears Brompton Blue plus a small role mark (D13).
- **Security Lab**: one case file per repository, stacked severity bar, dimmed when stale or never scanned, red only for P0 (D14). A button shows a scan running.
- **General room**: stand-up board, a working state and a waiting state (amber lamp, short bubble).
- **Poses**: read, write, run, search, rest at four stations, with the tool-to-pose table (D15, D17).
- **Helper handover**: the helper walks to its lead, holds out a typed item, the lead thanks it, reads it and carries on, and the helper leaves by the entrance (D16). Pick the helper type to change the item.

## Limits of this mockup
- It is a flat oblique sketch with a drawn Brommie, not the Three.js scene or the real Brommie model. It judges layout, palette, tone and captions.
- Severity numbers and captions are sample text.
- Jira and GitHub counters are not shown (DASH-1 Phase 11 is deferred).
- It honours `prefers-reduced-motion` by showing still frames.

The DASH-1 mockup in `../../DASH-1/mockup/` is unchanged.
