---
name: extract-architecture
description: Extracts architecture, call graphs, composables, and cross-system invariants from live Brompton repositories (brompton-vsf, brompton-cornerstone, brompton-integrations) into the 3-Layer LLM Wiki (.wiki/). Use when the user invokes /extract, /extract-architecture, asks to map a repository (Tier A repo-map), or wants to extract a deep domain slice (Tier B <domain-or-path>) into .wiki/.
---

# `/extract-architecture` — Codebase Architecture & Knowledge Extraction Skill

Extracts live codebase structure, end-to-end feature flows, and cross-system invariants from `brompton-vsf`, `brompton-cornerstone`, and `brompton-integrations` into `.wiki/` so sessions never start from scratch.

## 1. Model Fit & Frontier Escalation Banner
Always output this banner first:
- **Tier A (`/extract-architecture repo-map`)**: `🎯 Model Fit: Tier Fast | Operating Mode: Scout (Read-Only Product Code)`
- **Tier B (`/extract-architecture <domain-or-path>`)**: `🎯 Model Fit: Tier Standard | Operating Mode: Scout (Read-Only Product Code)`
- **Frontier Escalation Check**: If extracting a cross-repo payment/financing state machine (`brompton-cornerstone` + `brompton-integrations` + `brompton-vsf`), display:
  `⚠️ FRONTIER MODEL ESCALATION RECOMMENDED: Cross-repo state machine detected. Use the largest available model.`

## 2. Mode Determination
Determine which extraction tier the user requested:
- **`/extract-architecture repo-map`** (or no arguments) $\rightarrow$ Run **Tier A: Macro Repository Cartography**.
- **`/extract-architecture <domain-or-path>`** (e.g., `/extract-architecture store-finder`, `/extract-architecture checkout`, `/extract-architecture cyclescheme`, `/extract-architecture bloomreach-cms`) $\rightarrow$ Run **Tier B: Deep Vertical Domain Slice Extraction**.

---

## 3. Tier A Workflow: Macro Repository Cartography (`/extract-architecture repo-map`)

Track this checklist with the todo tool; do not print it in the reply:
```markdown
- [ ] Step 0b (Repo Freshness Gate): Follow `AGENTS.md` §2 rule 5: `git fetch --all --prune` in each repo you cite, compare `HEAD` with `origin/dev` (or `origin/development`), record both SHAs in the `Verified Codebase` header, and re-read any `.wiki/` citation whose `Verified Commit` is behind.
- [ ] Step 1: Read `.wiki/INDEX.md` and check which Brompton repos exist in workspace
- [ ] Step 1b: Run `scripts/graphify-sync.ps1`, then read god nodes and community hubs from `.scratch/graphify/*/graphify-out/GRAPH_REPORT.md`
- [ ] Step 2: Delegate the scan to the `wiki-cartographer` subagent (`AGENTS.md` §2 rule 8)
- [ ] Step 3: Update `.wiki/architecture/brompton-vsf.md`, `brompton-cornerstone.md`, `brompton-integrations.md`
- [ ] Step 4: Update `.wiki/INDEX.md` and append audit entry to `.wiki/LOG.md`
```

### Execution Details:
1. **Verify Local Repositories & HEAD Commits**:
   - Check for `brompton-vsf`, `brompton-cornerstone`, and `brompton-integrations` in the workspace or sibling directories.
   - Record current branch and `git rev-parse --short HEAD` for each repo found.
2. **Extract Macro Skeleton** (seed it from Graphify `GRAPH_REPORT.md` hubs, then confirm against these files):
   - Graphify does not index lockfiles, `Dockerfile*`, SAM `template.yaml` `Runtime`, or workflow `node-version`, so read them directly (see "Graphify does not see" in `AGENTS.md` §2 rule 8).
   - **`brompton-vsf`**: `package.json` (`dependencies`, `resolutions`, `engines`), `yarn.lock`, `Dockerfile*`, `.github/workflows/*.yml` `node-version`, `nuxt.config.js` (routes, plugins, `env` mappings), `types/storefront/index.ts` (11 storefronts), `composables/` catalog, `integrations/src/` server middleware services, `pages/`.
   - **`brompton-cornerstone`**: `package.json` (`dependencies`, `resolutions`, `engines`), `yarn.lock`, `.github/workflows/*.yml` `node-version`, `config.json`, `assets/js/theme/` (`checkout.js`, `api.js`, CycleScheme, JobRad, Randem scripts), `templates/pages/`.
   - **`brompton-integrations`**: `package.json`, per-function `package-lock.json`, SAM `template.yaml` `Runtime`, `Dockerfile*`, `.github/workflows/*.yml` `node-version`, Lambda domain services (`indexing`, `transactionalemails`, `backinstock`, `sync`, `seo`, `redirect`, `verification`), Terraform config.
3. **File Into `.wiki/architecture/`**:
   - Update the architecture pages with verified commit SHAs, file paths, and plain-English descriptions. Set each page's frontmatter `verifiedCommit` (`<repo>@<sha>`), `verifiedOn`, and `status`, keep its INDEX row to one line, and run `npm run wiki:check`.

---

## 4. Tier B Workflow: Deep Domain Slice Extraction (`/extract-architecture <domain-or-path>`)

Track this checklist with the todo tool; do not print it in the reply:
```markdown
- [ ] Step 0b (Repo Freshness Gate): Follow `AGENTS.md` §2 rule 5: `git fetch --all --prune` in each repo you cite, compare `HEAD` with `origin/dev` (or `origin/development`), record both SHAs in the `Verified Codebase` header, and re-read any `.wiki/` citation whose `Verified Commit` is behind.
- [ ] Step 1: Read `.wiki/INDEX.md` and existing `.wiki/domain/` + `.wiki/invariants/` pages
- [ ] Step 2: Use Graphify `explain` / `path` for the slice, then trace UI entrypoints -> composables/state -> middleware/APIs -> locking tests. Grep Vue templates, Stencil HTML, and runtime string keys that the graph cannot see.
- [ ] Step 3: Identify Cross-System Invariants & Multi-Market (11 Storefronts) behavior
- [ ] Step 4: Write/Update `.wiki/domain/<slug>.md` and `.wiki/invariants/cross-system-contracts.md`
- [ ] Step 5: Update `.wiki/INDEX.md` (one line per page) and the page frontmatter (`category`, `repos`, `verifiedCommit`, `verifiedOn`, `status`, `tickets` as `"[[BS-XXXX]]"` wikilinks), run `npm run wiki:concepts` (after any change to a page or `.wiki/systems.json`) and `npm run wiki:check`, and append audit entry to `.wiki/LOG.md`
```

### Mandatory 6-Section Structure for `.wiki/domain/<slug>.md`:
1. **Plain-English Overview & Business Purpose** (zero unexplained jargon).
2. **End-to-End Call Graph & Data Flow** (with Mermaid diagram).
3. **Key Modules, Composables & State Keys** (`useAsync`, `ssrRef`, props/events, cited with `file:line` and commit SHA).
4. **External API & Cross-System Invariants** (Randem, Salesforce, Bloomreach CMS/Engage, BigCommerce, AWS Lambdas—including what the API *cannot* do).
5. **Multi-Market & Environment Rules** (behavior across the 11 storefronts, Bloomreach `vue-storefront/config` keys, `nuxt.config.js` env mappings).
6. **Locking Unit & E2E Tests** (exact `.spec.ts` files and what scenarios they lock).

## 5. Step Checkpoint & Completion Summary
Conclude by reporting:
- Which `.wiki/` files were created or updated.
- Any newly discovered architectural traps or invariants (e.g., unmapped `NUXT_ENV_*` variables or shared-caller risks).
