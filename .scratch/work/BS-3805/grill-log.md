# BS-3805 grill log

Created 2026-12-08 by an unattended /sync-ticket run. Verified Codebase: `brompton-vsf` `origin/dev` @ `4ba14bd7`.

## Open decisions

| ID | Title | Depends on | Owner |
| :--- | :--- | :--- | :--- |
| D1 | Drop `submitted_at` and the Engage template dependency? | none | Developer |

## Settled decisions

None.

## Routed to Product

None.

## Pending (no developer present)

- **D1 (Developer) - Drop `submitted_at`?** The acceptance criteria edit on 8 Dec 2026 strikes "and the date/time submitted". `agent-tech-spec.md`, `jira-tech-analysis.md`, and `implementation-plan.json` still plan `submitted_at` on the campaign and an Engage template edit that prints it, with SP 2. The merged PR 1839 has no `submitted_at` in `testRideService.ts` on `origin/dev` @ `4ba14bd7`. Recommended: drop `submitted_at`, the Engage template release dependency, and the matching tests and Postman field, because the criteria no longer ask for it and QA tested the email on DEV without it. Other planned changes (validate before the enquiry number, return the helper failure, empty slot allowed) are not touched by this decision. The brief keeps the criteria as the requirement. The tech specs are left as written until the developer decides.
