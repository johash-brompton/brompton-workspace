# Proposal: Security fix explorer and Galaxy walk-through

Status: **awaiting approval** (`/evolve-workflow` Step 4 checkpoint, 2026-11-08). No Layer 3 file has changed yet.

## What the developer asked for

On the Security view, each repo column lists open P0/P1 findings. The developer wants a button that opens a full-screen popup per fix, showing the suggested fix, a rough effort, the affected areas, the blast radius and a copy-ready Jira ticket. Fixes that can ship together should be shown as a structured batch. A second button should walk the developer through the Galaxy map to the areas a fix touches.

## What exists today (verified 2026-11-08)

- `dashboard/public/security-view.js` renders one card per repo with a findings table (tier, title, verified level, SEC ticket). It shows findings one by one; it never shows the fix units that `/security-scan` already writes.
- `.scratch/work/_security/<repo>.json` holds `units[]` (`key`, `title`, `tier`, `findingIds`) and nothing else. vsf has 11 P0 units, cornerstone 3, integrations 4 (integrations keys carry the Lambda folder, such as `dep:axios:backinstock`).
- The scanner's `report.json` gives each finding its package, version, `fixed` versions, advisories, `dev` flag and verification level. `remediation.md` gives a one-line fix and an acceptance check per finding. **Neither records which top-level dependency pulls a vulnerable package in**, and that is the fact blast radius and batching depend on.
- Galaxy Phase 5 (`dashboard/galaxy-ticket.mjs`) already turns a list of file paths into a lit overlay (`matchFootprint`), and Phase 4 already plays guided tours (stops, captions, cites, Back/Next).

## Research finding: most P0s collapse into a few batches

A read-only walk of `brompton-vsf/yarn.lock` at `81ca1423` shows where the 10 dependency P0s come from:

| Package | Pulled in by | Where it runs |
| :--- | :--- | :--- |
| pbkdf2, cipher-base, elliptic, sha.js | `nuxt` (webpack 4 browser crypto shims) | build, and the client bundle only where code imports `crypto` |
| tar | `nuxt` (via `cacache`) | build only |
| shell-quote | `nuxt` (`launch-editor`), `concurrently` | dev server and scripts |
| form-data | `axios`, `@vsf-enterprise/bigcommerce-api`, jest | server runtime (API calls) and tests |
| proxy-addr | `express` under `@vue-storefront/middleware` | server runtime (middleware) |
| basic-ftp | `@lhci/cli` | CI only (Lighthouse) |
| babel-traverse | `vue-jest` | tests only |

So the five crypto/tar units are one change (a `resolutions` pin under `nuxt`, one build and smoke test), and basic-ftp and babel-traverse never reach a customer. That is the "do several in one go" and the "blast radius" the popup should show, and it is computable without an LLM.

## Design

### 1. Facts are computed once, at scan time, and the dashboard only reads them
A new read-only script, `scripts/sec-units.mjs <repo>`, runs inside `/security-scan` after Step 3. For each unit it records:
- **Dependency chain**: the parent packages and the top-level `package.json` entries that pull the package in, from `yarn.lock` (v1) or `package-lock.json` (v2/v3, including Lambda subfolders).
- **Where it runs**: `server-runtime`, `client-bundle`, `build`, `dev-tooling`, `test`, or `ci`, from the top-level entry (dependencies vs devDependencies) plus a small known list (`@lhci/cli` is CI, `jest*`/`vue-jest` are test).
- **Affected files**: for a dependency, the source files that import its top-level owner (plain text search, skipped when the owner is the build tool itself, since then the whole build is affected and the popup says so); for code, config and secret units, the file itself plus its Graphify importers.
- **Fix mechanism and size**: patch or minor bump inside the allowed range, a `resolutions`/`overrides` pin, or a major upgrade of the owner.
- **Batches**: units that share the same owner and the same mechanism form one batch with one combined acceptance check.
- **Effort**: a heuristic baseline from mechanism and where it runs (for example, a pin on a build-only chain is small; a major owner upgrade on server runtime is large), which the agent may raise with a written reason.

The agent then adds the judgement fields the script cannot: a short plain-English "suggested fix" paragraph and the Jira draft (summary, description, acceptance criteria, labels). Everything lands in the existing index as `units[].assessment` and a new `batches[]`, so the dashboard stays read-only.

### 2. Popup ("Fix details")
- The repo card gains a **Fix units** list above the raw findings: each unit (or batch) with tier, title, effort chip and a **Fix details** button.
- The button opens a full-screen dialog: suggested fix, effort with its reason, where it runs, dependency chain, affected files (with Open in editor), the findings and advisories it closes, the acceptance check, and other units in the same batch.
- **Copy Jira ticket** copies rich text and plain text through the existing `jira-clipboard.js`. Jira stays read-only; the developer pastes it.
- A batch has its own dialog with one combined Jira draft.
- **Copy `/security-scan <repo> --open <unit>`**, or the SEC ticket link if one exists.

### 3. Galaxy walk-through ("Show in Galaxy")
- A new read-only route returns the unit's affected files as the same overlay shape the ticket overlay uses, so lit files, ghosts and the "not on the map" list come for free.
- It also returns a generated tour: repo system, then each affected domain, then each affected file, with captions taken from the assessment. The existing tour player runs it, so Back/Next/Esc behave as they do today.
- For build-only or CI-only units, the walk stops at the system level and says why: no product file changes behaviour, so lighting files would mislead.

## Phasing
1. **Phase A**: `sec-units.mjs` with tests, the `/security-scan` step, index fields, and the popup with Jira copy.
2. **Phase B**: the Galaxy overlay route and generated walk-through, and a Phase 6 section in `dashboard/galaxy-view-plan.md`.

Each phase ships as its own workspace PR.

## Files touched
| File | Change |
| :--- | :--- |
| `scripts/sec-units.mjs`, `scripts/sec-units.test.mjs` | new: chain, where-it-runs, affected files, batches, effort baseline |
| `.cursor/skills/security-scan/SKILL.md` (mirrored by `setup-workspace.ps1`) | Step 3b runs the script; agent writes the fix paragraph and Jira draft; index shape documented |
| `dashboard/security-baseline.mjs` (+ test) | pass `assessment`, `batches`, and finding-to-unit links through |
| `dashboard/public/security-view.js`, `security.css` | fix-unit list, full-screen dialog, Jira copy |
| `dashboard/galaxy-ticket.mjs`, `dashboard/server.mjs`, `dashboard/public/galaxy-view.js` (+ tests) | Phase B only: security overlay route, generated tour, open-from-Security event |
| `USAGE_GUIDE.md`, `dashboard/galaxy-view-plan.md` | describe the popup and walk-through |
| `.cursor/skills/humanizer/brompton-overrides.md` | add the Jira draft to the humanized scope, if approved |
| `.wiki/LOG.md` | `evolve` entry |

## Budget and safety
- Rule files unchanged: `00-core` 31/75, `01-arch` 44/75, `02-triage` 26/75.
- Product repos stay read-only: the script reads lockfiles, `package.json` and source text, and runs no package manager.
- Jira stays read-only: copy buttons only. No guard, hook or `gh` policy changes.

## Known limits (fail loud)
- The chain is only as good as the lockfile. A package bundled inside another package's `dist` is invisible to it.
- "Client bundle" for the crypto shims is a possibility, not a proof; the popup will say so until a build-output check exists.
- Effort is a rough baseline for planning, not a sprint estimate.
