# BS-4037 — Grill Log

> **Ticket**: [BS-4037](https://brompton.atlassian.net/browse/BS-4037) (security: crypto-browserify transitive upgrades in brompton-vsf) | **Epic**: none
> **Started**: 2026-11-22, by `/refine-story` (interactive) | **Verified Codebase**: `brompton-vsf` local `HEAD` `61bc4263` (feature branch), `origin/dev` @ `d2a7a8fb`

## Open decisions

| ID | Decision | Depends on | Owner |
| :--- | :--- | :--- | :--- |
| D1 | elliptic: change the `resolutions` pin at `package.json:110` to 6.6.1, or remove it | — | Developer |
| D2 | pbkdf2, cipher-base, sha.js: latest version in range, or the exact versions the ticket names | — | Developer |
| D3 | Record GHSA-848j-6mx2-7j84 (elliptic, LOW, no fixed version) as known residual risk | D1 | Developer |
| D4 | Search the built client bundle for crypto-browserify code before and after the change | — | Developer |
| D5 | Severity and Priority wording in the brief | D4 | Developer |
| D6 | Estimate: 1 SP or keep 2 SP | D1, D2, D4 | Developer |

## Settled decisions

- **D1 (elliptic pin)**, asked by `/refine-story` on 2026-11-25. Question: change the `resolutions` pin at `package.json:110` to 6.6.1, or remove it. Developer's answer: "A it is then." Confirmed reading: change `"elliptic": "6.5.7"` to `"elliptic": "6.6.1"` in `package.json` `resolutions`, and let `yarn.lock` resolve the `elliptic@6.5.7`, `^6.5.3` and `^6.5.4` entries to 6.6.1. The PR notes that this pin must move with the next elliptic fix. Evidence the choice rests on: `package.json:110` @ `d2a7a8fb`; the 6.5.7 to 6.6.1 diff read by the assistant through the GitHub API and by the `web-fetch` subagent, which agree (4 commits, 7 files, same dependencies, no `main` or `engines` change, edits only inside ECDSA sign and verify); advisory GHSA-vjh7-7g9h-fjfh fixed in 6.6.1. No app code imports elliptic. Not yet proven: the build, the tests, and whether a third-party client package uses elliptic (D4).

## Routed to Product

None.
