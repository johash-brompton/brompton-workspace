# Proposal: Precedent-First Placement (derive the repo's patterns, don't list them)

> **Model Fit Banner**: Tier Standard (workflow design across one skill, one subagent, one rule, and one audit script). Scout only. Nothing is built yet. This is input for a future `/evolve-workflow` run.

- **Status**: Analysis and plan, 5 Nov 2026. No workflow file, hook, script, ticket artifact, or product repository was changed.
- **Verified against**: workspace `main` @ `3832841`. After `git fetch --all --prune`: `brompton-vsf` `origin/dev` @ `81ca1423`, `brompton-cornerstone` `origin/dev` @ `8f8f586d` (local `HEAD` `3d2b7c55` on `feature/BS-1189-checkout-logo-fetchpriority`), `brompton-integrations` `origin/dev` @ `a09f3b2`. Every repo-layout count below was read with `git ls-tree origin/dev`, not from a working tree.
- **Trigger**: The developer asked why `/technical-analysis` sometimes ignores the project's architecture, folder structure, and patterns. They also asked that the fix make the workflow work out the right behaviour in new situations, instead of adding one instruction per scenario.
- **Related**: `agent-trajectory-and-rule-watch-proposal.md` (same idea applied to agent behaviour: judge from evidence, not memory) and `sibling-propagation-proposal.md`.

---

## 1. The problem in one paragraph

`/technical-analysis` chooses file paths from memory, from the brief, or from sibling tickets, and then asks the `codebase-navigator` subagent to *verify* those paths. No step asks what the repo's existing layout looks like before a path is chosen. The one written layout rule (`01-brompton-architecture.mdc` §3) covers a single case, composable helpers in `brompton-vsf`. It was added after BS-3799 broke it. The audit checks for that case only warn, and they cannot read the cell format the spec template itself uses. So a new file whose shape has no precedent in the repo can reach `READY_TO_IMPLEMENT` with zero audit errors. The only place that catches it is `/senior-review` Step 4, which runs after the code exists.

---

## 2. Evidence

### 2.1 Specs that are ready to implement today

Create rows from every `agent-tech-spec.md`, compared with the sibling files in the target folder on `origin/dev`:

| Ticket (stage) | Proposed Create row | What the siblings on `origin/dev` show |
| :--- | :--- | :--- |
| BS-3802 (`READY_TO_IMPLEMENT`) | `composables/useTestRideModel/modelInterest.ts`, no `index.ts` | All 43 composables have `index.ts`, and 34 have `types/index.ts`. The 16 that have pure helpers keep them in `helpers/index.ts`. This repeats the BS-3799 mistake. |
| BS-3800 (`READY_TO_IMPLEMENT`) | `composables/useStoreFinder/helpers/nearestStoreOrder.ts` and `tests/unit/composables/useStoreFinder/nearestStoreOrder.spec.ts` | Only `useLogger` keeps more than one file in `helpers/`. `useStoreFinder/helpers/` holds `index.ts` alone. |
| BS-3807 (`READY_TO_IMPLEMENT`) | `components/brompton/organisms/TestRideConfirmation/links.ts` | Across 84 component folders, the only non-index, non-spec `.ts` file is `Navigation/HeaderMerchandising/types.ts`. |
| BS-3804 (`READY_TO_IMPLEMENT`) | `components/brompton/molecules/TestRideRequestContact/diallingCodes.ts` | Same as BS-3807. |
| BS-3802, BS-3803, BS-3804, BS-3807 | New component folders with only `.vue` and `.spec.ts` | 81 of 84 component folders also have an `index.ts` re-export (a barrel). No Create row lists one. |
| BS-3802, BS-3803 | New composables | Every composable is re-exported from `composables/index.ts`. Only BS-3812 mentions that file. |
| BS-3892 (`BLOCKED_ON_PO`) | `indexing/functions/product-update/test/unit/runtimeVersion.test.ts` in `brompton-integrations` | `test/unit/` holds 11 folders and no files. A loose test there has no precedent. No current rule covers this repo at all. |

Two Create rows match their siblings, which shows the check described below would not be over-strict:

- BS-3801 creates `pages/TestRide/TestRide.spec.ts`, and `pages/Login/Login.spec.ts`, `pages/Register/Register.spec.ts`, and three other page specs sit next to their page in the same way.
- BS-1189 created a loose spec in `brompton-cornerstone` `assets/js/test-unit/theme/`, which already holds two loose specs (`carousel.spec.js`, `cart.spec.js`).

### 2.2 The audit does not see these cases

`node scripts/audit-implementation-blueprint.mjs` on the six `READY_TO_IMPLEMENT` tickets above reports **0 errors** each. Layout findings come back as `FOLLOWS_MISSING` and `COMPOSABLE_LAYOUT` warnings only. Three gaps:

1. **The parser can't read the template's own format.** `pathsIn` in `scripts/spec-projection.mjs:63-70` matches a single backtick pair. The template writes cells as `` `path` `` (two backticks plus a space). On BS-3804, `agentSpecFileRecords` returns `0` records, so every Section 4 check (`PLAN_MISSING_FILE`, `PRESERVE_CONFLICT`, `FOLLOWS_MISSING`, `COMPOSABLE_LAYOUT`) silently passes.
2. **The layout regex lists one case.** `LOOSE_COMPOSABLE_FILE` (`spec-projection.mjs:51`) only matches a file at a composable root. A file in `helpers/`, in a component folder, or in another repo passes.
3. **Severity.** Both layout findings are warnings (`spec-projection.mjs:326-336`), and `/senior-review` Step 1 reports them as `🟡 NIT` on the spec.

### 2.3 Rules added one case at a time

Layer 3 files (`AGENTS.md`, rules, skills, agents) cite ticket IDs 34 times. `technical-analysis/SKILL.md` alone cites 18. BS-3799 is named in 9 Layer 3 files and scripts. The `codebase-navigator` and `blast-radius-auditor` definitions name Store Finder symbols (`StoreFinder*`, `sf_*`, `Test_Ride__c`, Randem) 9 times, which steers both agents toward one domain. Each incident added a sentence about that incident. The next ticket then broke a pattern nobody had written down (component barrels, the `composables/index.ts` barrel, Integrations test folders).

---

## 3. Root causes

| # | Cause | Where |
| :--- | :--- | :--- |
| R1 | No step discovers the layout before a path is chosen. The navigator is asked to *verify* paths, and its protocol traces calls between files, not folder shape. | `technical-analysis/SKILL.md:28`, `.cursor/agents/codebase-navigator.md` §2 |
| R2 | Ladder rung 2 (Wiki, Graph, then Code) can't see layout. The wiki has no conventions page, and Graphify records functions and imports, not folder patterns. | `agent-tech-spec.template.md` §3, `.wiki/INDEX.md` |
| R3 | The written convention covers one case in one repo. The 75-line cap stops the list from growing to cover the rest. | `01-brompton-architecture.mdc:40-44` |
| R4 | Phase C compares the draft with sibling ticket analyses, so a ticket-made habit (a helper file next to its caller) spreads from ticket to ticket instead of coming from the repo. | `technical-analysis/SKILL.md:171` |
| R5 | The checks only warn, only cover one case, and can't parse the template's cell format. | `spec-projection.mjs:51`, `:63-70`, `:326-336` |
| R6 | After the spec is written, the spec is treated as the oracle. Placement is only checked against the repo once code exists. | `senior-review/SKILL.md` Steps 1 and 4 |
| R7 | Evidence can come from the wrong tree. Earlier today the local `brompton-vsf` checkout was on `feature/BS-3799-participating-test-ride-stores` @ `0d0c3677` (it is now on `feature/BS-3813-test-ride-analytics-builders` @ `81ca1423`). The wiki pages are verified at `0a068e28`. An agent that lists the working tree sees a sibling ticket's choices as "the repo". | `.wiki/architecture/brompton-vsf.md:5`, BS-3813 Findings Record |

---

## 4. Design: one principle, one procedure, one check

```mermaid
flowchart LR
  A[Spec drafts a Create or Modify path] --> B[Precedent scan<br/>git ls-tree origin/dev<br/>target folder, parent, root registries]
  B --> C[Precedent table in spec §4<br/>shared shape + nearest sibling]
  C --> D{audit: does the path<br/>match the shape?}
  D -- matches --> E[pass]
  D -- new shape, reason written --> F[pass, listed for review]
  D -- new shape, no reason --> G[error: spec not ready]
  H[/senior-review: same check<br/>on untracked files in the diff/] --> D
```

### 4.1 Principle (replaces `01-arch` §3 bullets 1, 3, and 4)

> A new file or folder copies the shape of its nearest existing siblings on `origin/dev`. A spec shows this with a precedent table; it does not claim it. A shape with no precedent needs a written reason.

This line names no repo, folder, or file type. It covers composables, components, pages, Stencil scripts, Lambda folders, tests, and folders that don't exist yet. Bullet 2 of §3 ("Surgical Changes protects functions and exports, not whole files") stays, because it is a policy choice, not something the repo layout shows.

### 4.2 Procedure (the precedent scan)

A new step, run by `codebase-navigator` before Section 4 is written. For each proposed path:

1. Read the target folder, its parent, and the repo root's registration files from `origin/dev` with `git ls-tree`, never from the working tree (R7).
2. Describe what the siblings share, using features that apply in any repo:
   - **Level kind**: does this level hold files, folders, or both?
   - **Name pattern**: the folder name matches the main file (`Foo/Foo.vue`), `index.*`, camelCase or PascalCase, and the `.spec`/`.test` suffix.
   - **Companions**: files that at least three-quarters of sibling folders have (`index.ts`, `*.spec.ts`, `*.scss`, `helpers/index.ts`, `types/index.ts`).
   - **Test location**: next to the file, or in a mirrored `tests/unit/...` tree.
   - **Registration**: a parent or root file that names most siblings (`composables/index.ts`, a component `index.ts`, `nuxt.config.js` routes, `middleware.config.js`, `template.yaml`). This is found by searching for sibling names, not from a list of known registries.
3. Name the nearest sibling as a concrete example, and the closest existing *idiom* when the spec introduces one (reading the storefront name, mocking `~/composables`, logging, fetching). An idiom precedent is a `path:line` call site, like the `useContext` and `StoreFinderForm.spec.ts` findings in the BS-3813 record.
4. Return **matches**, **new shape** (with the feature that differs), or **no siblings** (a new top-level area, which always needs a reason).

### 4.3 Spec format (replaces the `Follows` column)

A `### Precedent` table in Section 4 of `agent-tech-spec.template.md`, one row per Create path:

| New path | Siblings read (`origin/dev` @ SHA) | Shared shape | Nearest sibling | Verdict |
| :--- | :--- | :--- | :--- | :--- |
| `composables/useTestRideModel/index.ts` | `composables/*` (43 folders) | `index.ts` (43 of 43), `types/index.ts` (34 of 43), `helpers/index.ts` in all 16 folders that have helpers; exported from `composables/index.ts` | `composables/useCategory/` | matches (adds `helpers/index.ts` and a `composables/index.ts` Modify row) |

### 4.4 Generic audit check (replaces `COMPOSABLE_LAYOUT` and `FOLLOWS_MISSING`)

A `PRECEDENT_*` family in `spec-projection.mjs`:

- `PRECEDENT_MISSING` (**error**): a Create row has no Precedent row.
- `PRECEDENT_SHAPE` (**error**): the verdict is "new shape" or "no siblings" and no reason is written.
- `PRECEDENT_REGISTRATION` (**error**): the shared shape names a registration file and no Modify row touches it.
- `PRECEDENT_STALE` (**warning**): the SHA in the table is behind `origin/dev`.
- **Recompute when possible**: when the product repo is present locally, the audit runs the same `git ls-tree origin/dev` read and reports a mismatch with the table. In CI, where product repos are absent, it says loudly that it did not recompute (rule 7) instead of passing silently.

`/senior-review` Step 4 calls the same function on the untracked files in the diff. Spec time and review time then use one oracle, the repo, so a spec mistake is caught by the same rule both times (R6).

### 4.5 The wiki holds measurements, not rules

`/extract-architecture repo-map` may generate `.wiki/architecture/code-shapes.md` from the same scan, with a SHA. It saves the navigator a lookup. Like every wiki page, it only helps locate evidence, and the scan still reads `origin/dev`.

### 4.6 What stays a specific rule

Some facts can't be worked out from the code, so those rules stay as written:

- policy and business decisions (no raw or hashed PII in `dataLayer`, Jira read-only, product Git human-controlled)
- external API limits (the Randem 300-mile radius, Salesforce `getArticle` only)
- traps where the code itself misleads a reader (`NUXT_ENV_*` not mapped in `nuxt.config.js`, `useLogger` silenced under `NODE_ENV=test`)

### 4.7 Rule admission test for `/evolve-workflow`

This keeps the workflow from going back to one rule per scenario. Before a new Layer 3 rule is written, `/evolve-workflow` asks: **"Could an agent rediscover this by reading the repo or the ticket?"**

- **Yes**: improve a procedure or a generic check (for example, add a shape feature to the precedent scan), and record the incident as an example in `.wiki/`, not in a rule.
- **No** (a decision, a policy, or something outside the repo): write the rule, and cite the decision.

A ticket ID in a rule or skill is allowed only as the citation for a decision, not as the rule itself.

---

## 5. Files touched (Layer 3 Synchronization Matrix)

| File | Change | Line budget |
| :--- | :--- | :--- |
| `.cursor/rules/01-brompton-architecture.mdc` | §3 shrinks from four bullets to the principle (4.1) plus the "functions and exports" bullet | 44 → about 41 of 75 |
| `.cursor/skills/technical-analysis/SKILL.md` | New step between Steps 2 and 3: delegate the precedent scan. §4B "Section 4 placement" paragraph becomes two sentences that point to the Precedent table. §4D layout-warning sentences replaced by the `PRECEDENT_*` list. Phase C step 2 says sibling analyses are compared for *wording* only, never for paths or file shape. | Net shorter |
| `.cursor/agents/codebase-navigator.md` | New "Precedent scan" protocol step (4.2). Its output format gains a Precedent table. Store Finder examples become examples from other domains where they stand in for a general rule. | +12 lines |
| `.cursor/agents/blast-radius-auditor.md` | Point 1 mentions registration files from the Precedent table as shared callers. Store Finder examples are generalised the same way. | About +2 |
| `.scratch/work/_templates/agent-tech-spec.template.md` | `### Precedent` table replaces the `Follows` column. Cell examples use single backticks. Rung 2 row reads "Wiki, Graph, Code, and sibling layout". | About +6 |
| `scripts/spec-projection.mjs` and `audit-implementation-blueprint.test.mjs` | Fix `pathsIn` for `` `path` `` cells. Add `PRECEDENT_*`. Remove `LOOSE_COMPOSABLE_FILE`. Fixtures: the seven tickets in 2.1 (fail), BS-3801 and BS-1189 (pass). | Code |
| `.cursor/skills/senior-review/SKILL.md` | Step 4 calls the shared precedent check on untracked files instead of reading `01-arch` §3 by hand. | Shorter |
| `.cursor/skills/evolve-workflow/SKILL.md` | Rule admission test (4.7) added to Step 2. | +5 |
| `.cursor/skills/extract-architecture/SKILL.md` | Tier A may emit `code-shapes.md` (4.5). | +3 |
| `AGENTS.md` §2 rule 5 | One clause: "including the layout of the folder you write into". | +1 |
| `README.md`, `USAGE_GUIDE.md` | Artifact description for the Precedent table. Humanizer file-mode pass. | Prose |
| `.claude/skills/`, `.claude/agents/` | Regenerated with `scripts/setup-workspace.ps1`. | Mirror |
| `.wiki/LOG.md` | `evolve` entry. BS-3799's story moves here as the worked example. | Log |

---

## 6. Phased plan

| Phase | Scope | Exit test |
| :--- | :--- | :--- |
| **1. Make the current checks see** | Fix `pathsIn` for the template's cell format. Add parser fixtures for both backtick forms. | `agentSpecFileRecords` returns BS-3804's 6 Section 4 paths instead of 0. `npm test` green. |
| **2. Precedent check** | `PRECEDENT_*` in `spec-projection.mjs` with recompute-when-present. Fixtures from section 2.1. | The seven no-precedent rows fail, and BS-3801's page spec and BS-1189's Cornerstone spec pass. |
| **3. Precedent scan and spec format** | Navigator step, template table, `technical-analysis` and `senior-review` edits, mirrors. | A dry `/technical-analysis` on a copy of BS-3802 produces `composables/useTestRideModel/index.ts` + `helpers/index.ts` and a `composables/index.ts` Modify row, without being told. |
| **4. Admission test and cleanup** | `evolve-workflow` admission test. `01-arch` §3 shrinks. BS-3799 sentences in skills become wiki examples where they are not decision citations. | `/evolve-workflow lint-rules` passes. The count of ticket IDs in Layer 3 files goes down, and none is the only statement of a rule. |
| **5. Backfill** | Re-run the precedent check on every `READY_TO_IMPLEMENT` spec. Fix the failing ones with `/sync-ticket`-style surgical Section 4 edits, and update the matching `implementation-plan.json` nodes. | BS-3800, BS-3802, BS-3803, BS-3804, BS-3807, and BS-3812 pass the audit with 0 errors. BS-3892 is fixed when it next leaves `BLOCKED_ON_PO`. |

Phase 1 is a bug fix and can ship alone. Phases 2 and 3 should ship together, because the check without the scan only produces errors nobody knows how to fix.

---

## 7. Open choices

- **Open choice: companion threshold.** Three-quarters of siblings is the proposed bar for "shared". On `origin/dev` that makes the component `index.ts` (81 of 84) required and makes nothing out of an accidental pair. The developer confirms. If nobody replies, use three-quarters with at least four siblings, and fall back to the parent level below that.
- **Open choice: existing deviations.** A few files already break the shared shape (`useLogger/helpers/*.ts`, three component folders without `index.ts`). The proposal treats them as precedent only when the spec names them and gives a reason. The alternative is an allow-list, which would be a scenario list again. The developer confirms.
- **Assumption**: product repos are cloned next to the workspace whenever `/technical-analysis` runs, as they are today. If a repo is missing, the scan fails loud and the spec cannot reach `READY_TO_IMPLEMENT`.

---

## 8. How to Defend This in Refinement

**Why not just add the missing conventions to `01-arch`?** That's the approach that produced this gap. Each incident added a sentence about that incident (BS-3799 is named in 9 Layer 3 files), and the next ticket broke a convention nobody had written down. A list of conventions is always out of date and runs into the 75-line cap. A procedure that reads the repo is current at whatever SHA it reads.

**Why is a generic check safe?** It only asks whether the new file looks like its neighbours, and it lets a new shape through when there's a written reason. Section 2.1 shows it fails the six bad Create rows and passes BS-3801 and BS-1189, which are right. It needs no knowledge of Vue, Stencil, or Lambda, so it works in Cornerstone and Integrations, where no rule exists today.

**Why errors instead of warnings?** The warnings fired on BS-3802 and BS-3800, and both specs still reached `READY_TO_IMPLEMENT`. A warning that isn't read is worth nothing. The error has a simple fix: match the sibling, or say why not.

**Why run the same check in `/senior-review`?** Today the spec is the oracle at review time, so a placement mistake in the spec carries through review. With one shared check against the repo, the spec and the diff are both judged against the same evidence.

**What was rejected?** A hand-written allow-list of folder layouts (a scenario list in another format). An LLM judge that rates "architectural fit" (not repeatable, and it would read from memory just as the drafting agent does). Reading the working tree (it shows sibling branches as if they were the repo).

**Which invariants are protected?** Product repos stay read-only in Scout (`git ls-tree` and `git fetch` only). Jira stays read-only. Surgical Changes still protects functions and exports. The 75-line cap gets more room, not less.
