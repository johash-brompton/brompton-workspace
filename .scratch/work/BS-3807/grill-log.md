# BS-3807 — Grill Log

> **Ticket**: [BS-3807](https://brompton.atlassian.net/browse/BS-3807) | **Started**: 2026-12-07, by unattended /sync-ticket

## Open decisions

None.

## Pending (no developer present)

- **P1 (confirmation body helper after BS-3812 C6, 3 Dec 2026)**: C6 now makes the confirmation body a `$t` key whose sheet value uses `{store_name}`. Choice: keep the `confirmationBody(template, storeName)` helper and its `[store]` marker, or drop the helper and interpolate with `$t('...', { store_name })`. Recommended: drop the helper and its test row, interpolate with `$t`, and let the spec, the Jira fence, and the plan nodes follow the key names. The acceptance criteria stay the requirement ("Request sent!", "will contact me shortly"). The sheet wording difference is already decided as V1. Nothing is settled here.
