<!--
Dashboard parser contract: do not rename or renumber these headings or reorder these fences:
- `## 1.` (everything above it is the preamble), `## 2.`, `## 3.`, `## 4.`, and an optional `## 5.` for trailing sections
- `### 2.1`, `### 2.2`, `### 2.3` inside section 2
- `N. **Q:` question lines and the `- **Your Answer**:` prefix inside `### 2.3`
- The section 3 matrix: a header row, a separator row, then rows of at least 7 `|` cells with `GREEN` or `RED` in the Status cell
- `### Bucket A`, `### Bucket B`, `### Bucket C`, in this order, inside section 4, each holding `- ` bullets (a lone `- None` bullet counts as zero)
- An optional `## 5. DevOps Handoff` (table + one paragraph) when a planned file is DevOps-owned or shared; it renders with the trailing sections and its prose is humanized
-->
# `BS-4021`: `Fix vulnerabilities on the brompton-cornerstone repository` (Colleague Refinement Brief)

> **🎯 Model Fit**: `Tier Standard` | **Operating Mode**: `Scout (Read-Only Product Code & Jira)`
> **Status**: `BLOCKED_ON_PO` (`4` GREEN / `1` RED Requirements)
> **Jira**: [`BS-4021`](https://brompton.atlassian.net/browse/BS-4021) | **Parent Epic**: none (Technical Debt, sibling of [`BS-3993`](https://brompton.atlassian.net/browse/BS-3993))
> **Verified Codebase**: `brompton-cornerstone` branch `dev`: local `HEAD` @ `25dff781`, `origin/dev` @ `273d9693` (`2026-11-16`). All cornerstone citations below were read with `git show origin/dev:<path>`.

---

## 1. Plain-English Colleague Walkthrough

### 1.1 What the Ticket Asks For (Customer & Business Goal)

**Jira ticket text.** The summary is "Fix vulnerabilities on the brompton-cornerstone repository". The Story Description narrows it to "the vulnerabilities on the brompton-cornerstone repository related to workflows still running Node 16.x". There are no acceptance criteria, and the Technical Analysis field says "Not Defined". Asitha Navaratne, who raised the ticket, commented on 2026-11-12 that the Technical Analysis "will be updated with the details of the work", and it was still empty when the ticket was last updated on 2026-11-16.

`brompton-cornerstone` is our BigCommerce Stencil theme. Stencil is BigCommerce's theme system: Handlebars templates plus client-side JavaScript that we compile and upload to the store, and Cornerstone renders checkout and the other pages BigCommerce still owns. Customers never run our Node version, because BigCommerce serves the uploaded theme from its own servers. Node only runs on the GitHub build machines that check, bundle and upload the theme. Those machines still use Node 16, which reached end of life in 2023. The Node.js project treats every end-of-life line as affected by each new security release (CVE-2026-111497, the Brotli decoder bug, was one), so the only fix is a newer Node line. The business goal is to get the theme pipeline off an unpatched runtime without changing what customers see at checkout.

### 1.2 How the Website Works Today (Codebase Reality)

Two workflows pin Node 16 through a one-entry matrix. The pull request check (`pull_request_review.yml`) runs on every PR into `main` or `dev`: it installs Stencil CLI 7.1.0 globally, runs `npm ci`, `npx grunt check` (lint and Jest), and `npx stencil bundle`. The deploy workflow (`pull_request_push_bigcommerce.yml`) runs on every push to `dev`, `stage` or `main`. It maps the branch to an environment, runs the Trivy scan job, repeats the same build steps, and then runs `stencil push -a -d -c 1`, which uploads the theme and activates it on that environment's live store. The upload tool is the part most exposed to a Node change, because a failure there stops theme deploys to every store.

Stencil CLI 7.1.0 declares support for Node 16 to 18 and npm 8 to 9 only. Node 22 ships npm 10, so both runtime and package manager fall outside that range. Recon found no run of 7.1.0 on Node 20 or 22 anywhere in this repository's history. The next Stencil CLI lines are 8.x (Node 18 and up) and 9.0 to 9.1 (Node 20 and up). 9.2 and 10.x need Node 24. Moving off Node 16 therefore almost certainly means a major Stencil CLI upgrade as well. The earlier plan, "Ticket 3" in `SEC-CVE-2026-111497/jira-tech-analysis.md`, priced this at 1.0 SP and assumed two matrix values were the only change.

The Trivy job and the Teams notification step have no `setup-node` step, so they run on whatever Node the `ubuntu-latest` image provides, not Node 16. The two files under `.github/workflow-examples/` still say Node 14, but no trigger runs them. `package.json` has no `engines` field, there is no `.nvmrc`, and `README.md:115-117` still tells developers to use Node 10.

The 8 Nov security scan of cornerstone (`.scratch/work/_security/brompton-cornerstone.json`, run against `8f8f586d`) found three fixable package groups: `form-data` 4.0.0 (P0, pulled in by axios and Jest), `axios` 1.6.5 (P1, 13 findings) and `lodash` 4.17.21 (P1). None of the fixed versions needs a newer Node, and all three ship inside the checkout JavaScript customers download. Trivy's filesystem scan does not look at the Node version a workflow uses, so these findings and the Node 16 problem are separate pieces of work.

```mermaid
flowchart LR
    A["PR into dev/main"] --> B["pull_request_review.yml<br/>Node 16.x"]
    P["Push to dev/stage/main"] --> S["setup: branch → environment"]
    S --> T["trivy.yml (report-only, runner default Node)"]
    T --> C["build job, Node 16.x"]
    B --> D["npm i -g stencil-cli@7.1.0<br/>npm ci · grunt check · stencil bundle"]
    C --> D2["same steps, then stencil init + stencil push -a<br/>(upload AND activate theme)"]
    D2 --> E["BigCommerce store (dev / stage / prod)<br/>serves theme to customers"]
    C --> N["notify: teams-card.mjs (runner default Node)"]
```

#### Key Existing Code Snippets

```yaml
# brompton-cornerstone/.github/workflows/pull_request_push_bigcommerce.yml:61-76 @ 273d9693
  build:
    runs-on: ubuntu-latest
    needs: [setup, trivy]
    environment: ${{ needs.setup.outputs.environment }}
    env:
      ENVIRONMENT: ${{ needs.setup.outputs.environment }}
    strategy:
      matrix:
        node: [16.x]
    steps:
    - name: Checkout code
      uses: actions/checkout@v4
    - name: Use Node.js ${{ matrix.node }}
      uses: actions/setup-node@v4
      with:
        node-version: ${{ matrix.node }}
```

```yaml
# brompton-cornerstone/.github/workflows/pull_request_push_bigcommerce.yml:87-103 @ 273d9693
    - name: Install Stencil CLI Dependency
      run: npm install -g @bigcommerce/stencil-cli@7.1.0
    - name: Install Theme Dependencies
      run: npm ci
    - name: Grunt Check
      run: npx grunt check
    - name: Validate theme successfully bundles
      run: npx stencil bundle --name bundle
    - name: Connect to BigCommerce store
      env:
        URL: ${{ vars.BIGCOMMERCE_STENCIL_STORE_URL }}
        TOKEN: ${{ secrets.BIGCOMMERCE_STENCIL_ACCESS_TOKEN }}
      run: stencil init -u $URL -t $TOKEN -p 3000 -h https://api.bigcommerce.com -pm
    - name: Push theme live, automatically deleting oldest theme if necessary
      env:
        HEADLESS_BASE_URL: ${{ vars.HEADLESS_BASE_URL }}
      run: stencil push -a -d -c 1
```

```yaml
# brompton-cornerstone/.github/workflows/pull_request_review.yml:16-27,37-38 @ 273d9693
    strategy:
      matrix:
        node: [16.x]
    steps:
    - name: Checkout code
      uses: actions/checkout@v4
    - name: Use Node.js ${{ matrix.node }}
      uses: actions/setup-node@v4
      with:
        node-version: ${{ matrix.node }}
    # ...
    - name: Install Stencil CLI Dependency
      run: npm install -g @bigcommerce/stencil-cli@7.1.0
```

| Stencil CLI (npm registry, read 2026-11-16) | Declared Node | Declared npm |
| :--- | :--- | :--- |
| 7.1.0 (pinned today) | `>=16 <19` | `>=8 <10` |
| 8.0.0 to 8.10.5 | `>=18` | none |
| 9.0.0 to 9.1.0 | `>=20` | none |
| 9.2.0 and 10.x | `>=24` | none |

---

## 2. How to Defend This in Refinement

### 2.1 Your 30-Second Pitch to the Team
- **Point 1 (What already exists)**: Two GitHub workflows build the theme on Node 16 and use Stencil CLI 7.1.0 to bundle it and push it live. Customers never run that Node, because BigCommerce hosts the theme, but the build machines sit on a line that gets no security fixes.
- **Point 2 (What we are changing surgically)**: Both workflows move to Node 22, which brompton-vsf already uses, and Stencil CLI moves to a release that supports Node 22. Before anything goes to the dev store, we prove `npm ci`, `grunt check` and `stencil bundle` pass on Node 22 on a branch. Checkout JavaScript does not change.
- **Point 3 (What is blocked or needs PO confirmation)**: The title says "fix vulnerabilities" and the description says "workflows still running Node 16.x", so we need the ticket author to say whether the three package fixes from the 8 Nov scan are in this ticket or a separate one. The deploy workflow is DevOps-owned, so DevOps must approve that file before anyone edits it.

### 2.2 Why This Design Is the Simplest Surgical Path (Ponytail Ladder)
- **What we reuse**: The existing `setup-node@v4` matrix and the same build steps, with only the Node value and the Stencil CLI version changed. Node 22 follows brompton-vsf (`36a39ac5`) and the six SAM stacks on `nodejs22.x`, as recorded in `.wiki/invariants/runtime-versions.md`.
- **Alternative we rejected & why**: Changing only the matrix to 22 and keeping Stencil CLI 7.1.0, as the earlier 1.0 SP plan assumed, leaves the tool that activates the live theme outside its declared Node and npm ranges, and nobody has run it there. Node 20 is already past end of life, so it would bring this ticket back. Stencil CLI 9.2 and later would force Node 24 for no gain. Bundling the axios, lodash and form-data upgrades into the same PR mixes deploy-pipeline risk with checkout runtime risk, and one rollback would undo both.
- **System invariants protected**: Customer checkout JavaScript stays byte-for-byte the same under Reading A. `stencil-utils` 6.13.0 stays where it is, because it is bundled into checkout code and only produces an engines warning. The branch-to-store mapping and the report-only Trivy gate from BS-3994 stay unchanged.

### 2.3 Likely Questions in Refinement & Your Ready Answers
1. **Q: *"Isn't this just two lines, 16.x to 22.x?"***
   - **Your Answer**: *"The Node change is two lines, but Stencil CLI 7.1.0 only declares Node 16 to 18 and npm 8 to 9 (npm registry, 2026-11-16). Node 22 brings npm 10. The supported path is Stencil CLI 8.x or 9.0 to 9.1, which is a major upgrade of the tool that runs `stencil push -a` at `pull_request_push_bigcommerce.yml:103`, so 1.0 SP is likely too low."*
2. **Q: *"Will customers notice anything at checkout?"***
   - **Your Answer**: *"Not if we keep to the description's scope. Only the build machine changes. We still push to the dev store first and run a UK CycleScheme order and a DE JobRad order, so a rare difference in the built files shows up before stage."*
3. **Q: *"Does this clear the Trivy findings?"***
   - **Your Answer**: *"No. Trivy scans packages and does not read a workflow's Node version. The 8 Nov scan's fixable items are form-data, axios and lodash, and none of them needs a newer Node. They are a separate decision, which is the one question we have for Asitha."*
4. **Q: *"Why do we need DevOps?"***
   - **Your Answer**: *"Our ownership map lists `.github/workflows/**` in cornerstone as DevOps-owned, with only the PR review workflow shared. The deploy workflow pushes and activates the theme on all three stores, so DevOps approves before we edit it. The map is still provisional."*

---

## 3. Requirements Feasibility & Blast-Radius Matrix

> **Epistemic Separation Rule**:
> - **Requested Behavior (Literal AC)**: Exact story wording.
> - **Current Codebase Reality**: Verified behavior at `273d9693`.
> - **Working Fallback / Colleague Recommendation**: Provisional engineering approach until Product confirms.

| # | Requested Behavior (Literal AC) | Current Codebase Reality | Technical Feasibility | Blast Radius & Shared Callers | Working Fallback / Recommendation | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **AC1** | No AC field. Description: fix vulnerabilities "related to workflows still running Node 16.x" (PR check). | `pull_request_review.yml:16-27` pins `matrix.node: [16.x]`. | Feasible. Shared DevOps path, so DevOps is told. | Every PR into `main`/`dev`. No store impact. | Move to `22.x`. Prove `npm ci`, `grunt check` and `stencil bundle` pass on a branch first. | `GREEN` |
| **AC2** | Same description (deploy pipeline). | `pull_request_push_bigcommerce.yml:67-76` pins `[16.x]`; `:103` runs `stencil push -a -d -c 1` on dev, stage and prod stores. | Feasible. DevOps-owned path: implementation waits for approval. | Theme upload and activation on all three stores. | Move to `22.x` after DevOps approval. Deploy to dev first, then a UK CycleScheme and a DE JobRad test order. | `GREEN` |
| **AC3** | Implied: the toolchain must work on the new Node. | Both workflows install `@bigcommerce/stencil-cli@7.1.0` (`review:38`, `push:88`), declared Node `>=16 <19`, npm `>=8 <10`. | Feasible through Stencil CLI 8.x (Node `>=18`) or 9.0 to 9.1 (Node `>=20`). 9.2+ needs Node 24. Never run here. | `stencil init ... -pm` (`push:99`) and `stencil push` flags may change across a major release (unverified). | Branch spike on Node 22 with the chosen 8.x or 9.1 release before any store push. Re-estimate in `/technical-analysis`; above 1.0 SP. | `GREEN` |
| **AC4** | Summary: "Fix vulnerabilities on the brompton-cornerstone repository". | 8 Nov scan (`_security/brompton-cornerstone.json` @ `8f8f586d`): `form-data` 4.0.0 → 4.0.6 (P0), `axios` 1.6.5 → 1.16.0 (P1), `lodash` 4.17.21 → 4.18.0 (P1). None needs newer Node. | Feasible, but scope is unclear: the description limits the ticket to Node 16 workflows. | Checkout runtime JS: axios in `assets/js/theme/api.js` and `custom/address-autocomplete/places-api.js`; lodash in 13 theme files. | Reading A: keep BS-4021 to the CI runtime, and raise the three package fixes as a separate ticket, chunked like BS-3993. | `RED` |
| **AC5** | Not requested: other Node references. | Trivy and notify run on runner default Node; `workflow-examples/*.yml` say Node 14 but never run; `README.md:115-117` says Node 10; `stencil-utils` 6.13.0 engines `>=14 <15` (warning only). | Nothing to fix for the stated scope. | None if left alone. | Leave the examples and `stencil-utils`. Optional: correct the README line in the same PR. | `GREEN` |

---

## 4. 3-Bucket Scenario Triage Summary

### Bucket A: Straightforward & Settled
- **Target Node is 22**: brompton-vsf moved to Node 22 in `36a39ac5` and six SAM stacks use `nodejs22.x` (`.wiki/invariants/runtime-versions.md`). The earlier plan for this exact change also chose 22 (`SEC-CVE-2026-111497/jira-tech-analysis.md:100-127`). Node 20 is already end of life on 2026-11-16, so it would repeat this ticket.
- **Stencil CLI moves to 8.x or 9.0 to 9.1**: 7.1.0 declares Node `>=16 <19` and npm `>=8 <10`, which Node 22 and npm 10 fall outside. 9.2 and later need Node 24. The engineer picks the release from the branch run on Node 22, which is an engineering decision for `/technical-analysis`.
- **Trivy and the Teams card step are out of scope**: neither has `setup-node`, so they use whichever Node the `ubuntu-latest` image ships (`trivy.yml:137-168`, `pull_request_push_bigcommerce.yml:107-140`).
- **Workflow examples are out of scope**: `.github/workflow-examples/*.yml` still say Node 14, but no trigger runs them.
- **`stencil-utils` 6.13.0 stays**: its engines range only produces an npm warning, and it is bundled into checkout JavaScript, so changing it here would add checkout risk the description does not ask for.
- **The earlier estimate is too low**: the 1.0 SP in the SEC-CVE "Ticket 3" plan assumed two matrix lines. A major Stencil CLI upgrade on a pipeline that activates the live theme, plus a DevOps approval round, needs a fresh estimate in `/technical-analysis`.

### Bucket B: Technical Feasibility Mismatches (Escalated in `po-questions.md`)
- None

### Bucket C: True Business / Customer Contradictions (Escalated in `po-questions.md`)
- **Scope of "fix vulnerabilities"**: the summary and the vsf sibling BS-3993 read as "fix the scanner's findings", while the Story Description limits the work to "workflows still running Node 16.x". Under Reading A, BS-4021 moves the two workflows and Stencil CLI to Node 22 and leaves checkout code alone. Under Reading B, it also upgrades form-data, axios and lodash, which changes JavaScript customers download and needs cart, product, account and address regression. The recommended default is Reading A, with the package fixes raised as their own ticket, because the description is the more specific text and each risk can then be tested and rolled back on its own. The question goes to Asitha Navaratne and David Tidy, since this is Technical Debt and Asitha said the Technical Analysis would carry the detail.

---

## 5. DevOps Handoff

| Repo | Path | Level | Rule | What DevOps needs to know |
| :--- | :--- | :--- | :--- | :--- |
| `brompton-cornerstone` | `.github/workflows/pull_request_push_bigcommerce.yml` | owned | `.github/workflows/**` | The build job moves from Node 16 to 22, and the global Stencil CLI moves from 7.1.0 to a release that supports Node 22, ahead of the `stencil push -a` step that activates the theme. |
| `brompton-cornerstone` | `.github/workflows/pull_request_review.yml` | shared | `.github/workflows/pull_request_review.yml` | The PR check gets the same Node and Stencil CLI change. |

DevOps need to approve the deploy workflow edit before implementation starts, because that pipeline pushes and activates the theme on the dev, stage and production stores. They only need to be told about the PR check. The developer asks DevOps and records `askedOn`, `approvedBy` and `approvedOn` in `manifest.json`, and `/implement-ticket` stays blocked until `approvedBy` is set. The Node 22 branch spike can run before approval, because it changes no repository file. If Reading B is chosen, `package-lock.json` (shared, `registry-host` rule) joins this table, although a version bump on the same registry host is a developer change. The ownership map is still provisional, because nobody at DevOps has confirmed it yet.
