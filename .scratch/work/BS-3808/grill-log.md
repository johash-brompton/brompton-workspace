# BS-3808 — Grill Log

> **Ticket**: [BS-3808](https://brompton.atlassian.net/browse/BS-3808) | **Started**: 2026-12-07, by unattended /sync-ticket

## Open decisions

None settled.

## Pending (no developer present)

- **P1 (which element of the bar is the Engage weblayer, after BS-3812 C2, 3 Dec 2026)**: BS-3812 C2 now says sheet v1.9 rows 2 to 4 put the call-to-action labels and the bar copy in a Bloomreach Engage weblayer, with no wording yet, so no `testRideFormConfig` field and no `$t` key exist for them, and BS-3808 settles how the website hands off to that weblayer. Choice: (a) keep the Vue bar in the layout and hard-code "Test ride a Brompton" from the acceptance criteria, or (b) hand the bar copy to an Engage weblayer. Recommended: (a), because the route rules, the inert button, the focus offset and the BS-3809 tab all need the Vue route and the same element; the weblayer stays the content source only if the developer wants it. The acceptance criteria stay the requirement ("Test ride a Brompton"). Nothing is settled here.
