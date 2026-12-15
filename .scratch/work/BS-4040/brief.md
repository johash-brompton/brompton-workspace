<!--
Dashboard parser contract: do not rename or renumber these headings or reorder these fences:
- `## 1.` (everything above it is the preamble), `## 2.`, `## 3.`, `## 4.`, and an optional `## 5.` for trailing sections
- `### 2.1`, `### 2.2`, `### 2.3` inside section 2
- `N. **Q:` question lines and the `- **Your Answer**:` prefix inside `### 2.3`
- The section 3 matrix: a header row, a separator row, then rows of at least 7 `|` cells with `GREEN` or `RED` in the Status cell. A third header starting `Design` (the prototype column) makes rows 8 cells; Status stays last
- `### Bucket A`, `### Bucket B`, `### Bucket C`, in this order, inside section 4, each holding `- ` bullets (a lone `- None` bullet counts as zero)
- An optional `## 5. DevOps Handoff` (table + one paragraph) when a planned file is DevOps-owned or shared; it renders with the trailing sections and its prose is humanized
-->
# `BS-4040`: [Security] - [brompton-vsf] Upgrade node-forge, sharp under ipx (P1) (Colleague Refinement Brief)

> **🎯 Model Fit**: `Tier Standard` | **Operating Mode**: `Scout (Read-Only Product Code & Jira; developer grill before the brief)`
> **Status**: `READY_FOR_TECH_SPEC` (`2` GREEN / `0` RED Requirements)
> **Jira**: [`BS-4040`](https://brompton.atlassian.net/browse/BS-4040) (Task, label `Sec`, Priority `Must`, status `00. Parking Lot`, estimate 1.5 SP) | **Parent Epic**: none
> **Verified Codebase**: `brompton-vsf` `origin/dev` @ `d685695f` (`2026-12-02`); local `HEAD` `ac7eeea9` on `feature/BS-3901-test-ride-desktop-layout`. Every repository citation below was read with `git show origin/dev:<path>`; `node_modules` reads come from the local install, whose versions match that lock (@nuxt/image 0.7.2, ipx 0.9.11, sharp 0.30.7, listhen 0.2.15, selfsigned 2.4.1, node-forge 1.3.1).
> **Design Source**: `None linked` (security task, no epic, no prototype)
> **Severity / Priority**: Severity `MEDIUM` (sharp MEDIUM, runs on the live server per image request; node-forge LOW, never loaded) / Priority `Must` as Jira records it (grill D7)
> **Grill**: D1 to D8 settled in [`grill-log.md`](grill-log.md); nothing routed to Product. Research: [`research-node-forge.md`](research-node-forge.md), [`research-sharp.md`](research-sharp.md).

---

## 1. Plain-English Colleague Walkthrough

### 1.1 What the Ticket Asks For (Customer & Business Goal)

The company security scan (`sec-baseline`, run `20261108T162432Z`) found two vulnerable libraries in `brompton-vsf`, the Nuxt 2 storefront built on Alokai (Vue Storefront), the headless framework that serves the customer-facing Brompton website. node-forge 1.3.1 has 12 P1 findings and sharp 0.30.7 has 4. Both arrive through `@nuxt/image`, the module behind the `<nuxt-img>` tag, so one lockfile change can close both. The ticket accepts the work when a re-scan lists every node-forge and sharp finding as fixed (AC1), and when the build and unit tests still pass (AC2).

Nothing a customer sees is meant to change. The goal is a clean scan without breaking the images the site resizes on its own server.

### 1.2 How the Website Works Today (Codebase Reality)

`@nuxt/image` sits in `devDependencies` (`package.json:121`) but is registered in `modules` (`nuxt.config.js:116`), so it also loads when the production server starts. There is no `image:` block in `nuxt.config.js`, so the module picks its default provider, ipx, and always mounts ipx as server middleware at `/_ipx` (`node_modules/@nuxt/image/dist/module.cjs:99-140`). The Alokai image keeps devDependencies: `.vuestorefrontcloud/docker/Dockerfile:1` is `FROM node:22`, and `:168` runs a plain `yarn install` followed by `yarn build`.

ipx loads sharp, a native image library, the first time an image request reaches it (`ipx/dist/shared/ipx.72b0591f.mjs:453`). Because the module's `domains` list is empty, product photos from BigCommerce and content images from Bloomreach CMS, the content system behind our pages, are full URLs that bypass `/_ipx`. Only files in the repo's `static/` folder go through sharp: the Country selector flag in the header (`CountrySelector.vue:11-16`, placed by `Header.vue:38`) on every page of every storefront, the 404 page image (`layouts/error.vue:3,10`), and the registered-bike photo in My Account. The scanner labels sharp "runs in build", but sharp actually runs on the live server for every request to those images.

node-forge sits further down the same tree. ipx depends on listhen, listhen on selfsigned, and selfsigned on `node-forge ^1` (`yarn.lock:12958-12965`). Only the ipx command-line tool loads listhen, and listhen loads selfsigned only to make an HTTPS certificate for a local dev server (`listhen/dist/index.cjs:354,419`). Nothing in the website, its build, `yarn dev` or CI runs that path, so node-forge is installed but never executed.

The two packages need different fixes. selfsigned's `^1` range already allows node-forge 1.4.4, so deleting its lock entry and re-installing is enough. ipx asks for `sharp ^0.30.7` (`yarn.lock:8285`), which can never reach 0.35, so sharp needs a Yarn `resolutions` pin. Yarn 1 then gives ipx a sharp five minor versions newer than it was built for. A line-by-line audit found that the only calls our URLs make (load, resize, encode) behave the same; the modifiers that changed are ones `@nuxt/image` never generates (`research-sharp.md`).

```mermaid
flowchart LR
    A["nuxt.config.js:116 modules: @nuxt/image 0.7.2"] --> B["/_ipx server middleware (ipx 0.9.11)"]
    B -->|"each request for a static/ image"| C["sharp 0.30.7 to 0.35.6 (resolutions pin)"]
    C --> D["Header flag 24x24, 404 image, registered-bike photo"]
    B -. "CLI only, never run" .-> E["listhen 0.2.15"]
    E -. "only for an HTTPS dev server" .-> F["selfsigned 2.4.1"]
    F --> G["node-forge 1.3.1 to 1.4.4 (lock refresh)"]
    H["BigCommerce and Bloomreach image URLs"] -. "bypass /_ipx (domains empty)" .-> I["Browser loads directly"]
```

#### Key Existing Code Snippets

```json
// brompton-vsf/package.json:94-121 @ d685695f (resolutions block, where the sharp pin goes; @nuxt/image is a devDependency)
"resolutions": {
    ...
    "braces": "3.0.3",
    "elliptic": "6.5.7",
    "body-parser": "1.20.3",
    "axios": "0.28.0",
    "micromatch": "4.0.8"
},
"devDependencies": {
    ...
    "@nuxt/image": "^0.7.2",
```

```text
# brompton-vsf/yarn.lock @ d685695f
ipx@^0.9.11:                      # :8272
  version "0.9.11"
  dependencies:
    listhen "^0.2.15"             # :8282
    sharp "^0.30.7"               # :8285, cannot reach 0.35, so a resolutions pin is needed

selfsigned@^2.0.1:                # :12958
  version "2.4.1"
  dependencies:
    node-forge "^1"               # :12964, already allows 1.4.4, so a refresh is enough

node-forge@^1:                    # :10629
  version "1.3.1"

sharp@^0.30.7:                    # :13113
  version "0.30.7"
  dependencies:
    prebuild-install "^7.1.1"     # leaves the lock with 0.35.x prebuilt packages
    tar-fs "^2.1.1"
```

```js
// brompton-vsf/node_modules/ipx/dist/shared/ipx.72b0591f.mjs:452-455 (ipx 0.9.11, local install)
const animated = modifiers.animated !== void 0 || modifiers.a !== void 0 || format === "gif";
const Sharp = await import('sharp').then((r) => r.default || r);
let sharp = Sharp(data, { animated });
Object.assign(sharp.options, options.sharp);
```

---

## 2. How to Defend This in Refinement

### 2.1 Your 30-Second Pitch to the Team
- **Point 1 (What already exists)**: The scan flags node-forge and sharp, both pulled in by `@nuxt/image`. node-forge is on disk only and never runs. sharp runs on the live server for every `/_ipx` image, which in practice means the header flag on every page, the 404 image and the My Account bike photo.
- **Point 2 (What we are changing surgically)**: Two files change. `package.json` gets one `resolutions` line, `"sharp": "0.35.6"`, and `yarn.lock` loses its node-forge and sharp entries so `yarn install` rewrites them as 1.4.4 and 0.35.6. No application code changes.
- **Point 3 (What is blocked or needs PO confirmation)**: Nothing is blocked and nothing goes to Product. Two versions differ from the ticket text (node-forge 1.4.4, sharp 0.35.6) and I have accepted that risk; Product gets an FYI note. The branch is cut after BS-4037 merges.

### 2.2 Why This Design Is the Simplest Surgical Path (Ponytail Ladder)
- **What we reuse**: The existing Yarn 1 `resolutions` block (`package.json:94-114`) holds the sharp pin in the same exact-version style as its other entries. Yarn's own refresh, which resolves a deleted entry to the newest version its range allows, moves node-forge without a pin. The lock method and sandbox follow BS-4037 (2 SP, crypto-browserify lockfile refresh), grill D7 and D8.
- **Alternative we rejected & why**: A newer ipx does not help, because ipx 1.x keeps the same `trim(number)` call and ipx 2.x and later drop `createIPXMiddleware`, which `@nuxt/image` 0.7.2 calls. `@nuxt/image` 1.x needs Nuxt 3. Patching ipx with `patch-package` would add a tool, a `postinstall` script and a patch file only to fix modifiers we never use. An allow-list in front of `/_ipx` is useful hardening but not needed for either criterion, so it stays a note (grill D3).
- **System invariants protected**: BS-4037#C1 (elliptic ≥ 6.6.1, pbkdf2 ≥ 3.1.7, cipher-base ≥ 1.0.7, sha.js ≥ 2.4.12) and BS-4038#C1 (body-parser ≥ 1.20.9, path-to-regexp ≥ 0.1.13, proxy-addr ≥ 2.0.8) stay intact, each with one lock entry. `@nuxt/image` stays in `modules`, so `/_ipx` keeps serving the same URLs.

### 2.3 Likely Questions in Refinement & Your Ready Answers
1. **Q: *"ipx 0.9.11 was written for sharp 0.30. Why is forcing 0.35.6 under it safe?"***
   - **Your Answer**: *"`<nuxt-img>` in our code only produces width, height and size URLs. Those reach load, resize and encode, which behave the same in 0.35.6 (`ipx.72b0591f.mjs:227-239,453-471`). The modifiers that changed, like `trim` and `sharpen`, only appear in hand-typed URLs. We prove it at runtime: the flag, 404 and bike URLs return 200 on UK and DE, and UAT shows the flag on the real Linux image."*
2. **Q: *"The scanner says sharp only runs at build time. Why call it MEDIUM?"***
   - **Your Answer**: *"Because it doesn't only run at build. `@nuxt/image` is in `modules`, so `/_ipx` is live in production and sharp decodes our static images per request. The image bytes are always ours, since remote domains are off, which keeps it at MEDIUM. node-forge is LOW because nothing ever loads it."*
3. **Q: *"Why 1.4.4 and 0.35.6 when the ticket says 1.4.1 and 0.35.5?"***
   - **Your Answer**: *"node-forge 1.4.1 leaves five newer advisories open, which 1.4.3 and 1.4.4 fix, so AC1 would fail. sharp 0.35.6 is a bug-fix patch on 0.35.5 that fixes a PNG decoding regression on the exact path ipx uses. Both are recorded as deviations V1 and V3."*
4. **Q: *"Will customers notice anything?"***
   - **Your Answer**: *"No. Product and CMS images never touch sharp. The flag, 404 image and bike photo get re-encoded by a newer libvips, so the bytes differ slightly but the pictures look the same. If sharp failed to load, those three images would break and the pages would still render; the smoke and UAT check catch that before release."*

---

## 3. Requirements Feasibility & Blast-Radius Matrix

> **Epistemic Separation Rule**:
> - **Requested Behavior (Literal AC)**: Exact Story Description wording (only edit; created 2026-11-17 07:57, updated 2026-11-23 10:37).
> - **Current Codebase Reality**: Verified behavior at `d685695f`.
> - **Working Fallback / Colleague Recommendation**: The settled grill decision.

| # | Requested Behavior (Literal AC) | Current Codebase Reality | Technical Feasibility | Blast Radius & Shared Callers | Working Fallback / Recommendation | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **AC1** | "`sec-baseline scan --target brompton-vsf` lists every finding of dep:node-forge, dep:sharp as fixed." | node-forge 1.3.1 (`yarn.lock:10629`) via selfsigned `^1`; sharp 0.30.7 (`yarn.lock:13113`) via ipx `^0.30.7` (`:8285`). | Feasible. node-forge 1.4.4 fixes every advisory listed today, including five that 1.4.1 leaves open. sharp 0.35.5 is the lowest version fixing all four; 0.35.6 also clears them. osv.dev lists nothing against 1.4.4 or 0.35.6. | `yarn.lock` and `resolutions` are shared with BS-4037 and BS-4038 (contracts consumed); BS-4055 plans a change in the same lock. No app code. | Decided by developer in grill, 2026-12-02 (D1, D2, D4): node-forge 1.4.4 by lock refresh (V1), `"sharp": "0.35.6"` pin (V3). If the re-scan still lists a finding only because the scanner records no fixed version, add a narrow V2 with developer risk acceptance. | `GREEN` |
| **AC2** | "The brompton-vsf build and unit tests pass." | Jest stubs `NuxtImg` as `<img />` (`jest.setup.js:19`), so no unit test reaches ipx or sharp. Playwright specs only check visibility. | Feasible, but passing AC2 alone cannot show the image proxy works. | Runtime: the Country selector flag on every page of all 11 storefronts, the 404 image, the registered-bike photo. Product, checkout and CMS images are unaffected. | Decided by developer in grill, 2026-12-02 (D5): six gates, including a `/_ipx` smoke on UK and DE and a UAT flag check after the PR. | `GREEN` |

---

## 4. 3-Bucket Scenario Triage Summary

### Bucket A: Straightforward & Settled
- **Sync 2026-12-10, siblings and Jira**: BS-4043 and BS-4044 now name this story as a consumer of their `C1` rows (svgo, launch-editor, shell-quote; compression, tmp). Neither touches sharp or node-forge, so this story only keeps those versions and the `tmp` pin unchanged after `yarn install` (spec Section 4 and gate 2). Jira's 2026-12-08 changes (Ready for Dev, sprint 45, developer Johash Perera, Dev Total SPs 1) change no requirement; the local estimate stays 1.5 SP.
- **Sync 2026-12-15, sibling**: BS-4048 now names this story as a consumer of `BS-4048#C1` (the `picomatch` lock entry). This story does not touch `picomatch`, so it only keeps that entry unchanged after `yarn install` (spec Section 4 and gate 2).
- **Scope is the two fix units**: The Story Description is the only edit (2026-11-23 10:37) and names only dep:node-forge and dep:sharp. With no epic and no prototype, nothing else can override it.
- **node-forge moves without a pin**: selfsigned 2.4.1 asks for `node-forge ^1` (`yarn.lock:12964` @ `d685695f`), which allows 1.4.4. This matches the ticket's Proposed fix ("refresh the entries whose parent ranges already allow the fixed version").
- **sharp needs a pin**: ipx asks for `sharp ^0.30.7` (`yarn.lock:8285` @ `d685695f`), so only a `resolutions` entry can move it, as the Proposed fix's second branch says. The block at `package.json:94-114` uses exact versions.
- **Node is compatible**: sharp 0.35.x needs Node 20.9 or later; `package.json:5-7` declares `>=22` and the Alokai Dockerfile uses `FROM node:22` (Debian, glibc 2.36, which the Linux prebuilt accepts).
- **Grill Decision D1**: The ticket says node-forge "1.3.1 → 1.4.1"; the build resolves 1.4.4, which closes 17 advisories against the 12 that 1.4.1 closes, with no behaviour change on the certificate path selfsigned uses (`research-node-forge.md`). Decided by developer in grill, 2026-12-02 (V1).
- **Grill Decision D2**: The ticket says sharp "0.30.7 → 0.35.5"; the build pins 0.35.6, a bug-fix patch that also fixes a PNG decode regression ([sharp#4644](https://github.com/lovell/sharp/issues/4644)). Decided by developer in grill, 2026-12-02 (V3).
- **Grill Decision D3**: The pin only, with no ipx patch, new middleware or `nuxt.config.js` edit. Accepted residual risks: hand-typed `trim_N` and `tint_<digits>` URLs return 500, `sharpen` numbers are ignored, flip and rotate order and normalize, AVIF, GIF and SVG output differ, libvips 8.18 re-encodes bytes, and the Linux binary must load in the Alokai image. Decided by developer in grill, 2026-12-02.
- **Grill Decision D4**: A narrow V2 is added at implementation only if the re-scan lists a finding whose advisory has no fixed version. Decided by developer in grill, 2026-12-02.
- **Grill Decision D5**: Six gates before the PR: a separate worktree on `feature/BS-4040-*`, a lock diff limited to node-forge, sharp, the `@img/sharp-*` packages and the removed `prebuild-install` chain, `yarn build`, a Jest baseline, a `/_ipx` smoke on UK and DE (the flag, 404 and bike URLs return 200, and `trim_5` returning 500 is recorded), and a re-scan. A UAT header-flag check follows the PR. Decided by developer in grill, 2026-12-02.
- **Grill Decision D6**: The branch is cut from `dev` after BS-4037 merges. BS-4040 consumes BS-4037#C1 and BS-4038#C1 and provides its own C1 (sharp ≥ 0.35.6, node-forge ≥ 1.4.4, one lock entry each) to BS-4038 and BS-4055. Decided by developer in grill, 2026-12-02.
- **Sibling contract added, 2026-12-07**: BS-4042 now lists this story as a consumer of its C1. After this change, `yarn.lock` keeps brace-expansion at 1.1.21+ (1.x) and 2.1.7+ (2.x), minimatch at 3.1.4+, 5.1.8+ and 9.0.7+, and keeps the two scoped minimatch pins. BS-4040 changes no requirement; the diff review gate checks those versions as it does for BS-4037 and BS-4038.
- **Grill Decisions D7 and D8**: Severity MEDIUM and Priority "Must" as recorded; the estimate stays 1.5 SP as the ticket states. Decided by developer in grill, 2026-12-02.
- **Side effect, not a fix**: sharp 0.35.x has no install script, so `prebuild-install` and `tar-fs` 2.1.1 leave the lock. The separate dep:tar-fs unit stays open, because `@lhci/cli` still brings `tar-fs` 3.0.4 through puppeteer (`yarn.lock:2884`).
- **Noted for later, no ticket now (grill D3)**: (1) A modifier allow-list in front of `/_ipx` (`f, fit, w, h, s, q, b`, capped width and height), registered without a `path` so `@nuxt/image` still mounts ipx (`module.cjs:107`). (2) `static/registered-bike.jpg` is a 40 MB, 8256×6192 camera original added in `6b355f27` (2023-07-28, MAR-675). It is served full-size through `/_ipx/_/` to be drawn 200 px wide (`BikeCard.scss:11-13`). Both predate this ticket and neither affects AC1 or AC2.

### Bucket B: Technical Feasibility Mismatches (Escalated in `po-questions.md`)
- None

### Bucket C: True Business / Customer Contradictions (Escalated in `po-questions.md`)
- None

---

## 5. DevOps Handoff

| Repo | Path | Level | Rule | What DevOps needs to know |
| :--- | :--- | :--- | :--- | :--- |
| `brompton-vsf` | `yarn.lock` | shared | `yarn.lock` | node-forge moves to 1.4.4 and sharp to 0.35.6 with its prebuilt `@img/sharp-*` packages, all from `registry.yarnpkg.com`; `prebuild-install` and its `tar-fs` 2.1.1 chain leave the lock. |

`yarn.lock` is shared under the provisional ownership map, so DevOps is told when the PR opens and does not need to approve it first. The `package.json` change matched no rule. The point worth flagging is that sharp now installs a Linux binary package at `yarn install` instead of downloading one in an install script. The Alokai image's plain `yarn install` keeps optional packages, so it should work unchanged, and the UAT header-flag check confirms it.
