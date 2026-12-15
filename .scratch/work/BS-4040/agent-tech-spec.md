# `BS-4040` — 9-Point AI-Agent Technical Spec (`agent-tech-spec.md`)

> **Audience**: AI agents (`/implement-ticket`, `/senior-review`) and developers who need exact file paths, line ranges, interfaces, and Red-Green verifier steps.
> **Not for Jira paste**: The Jira field copy lives in `jira-tech-analysis.md`.
> **Model Fit**: Tier Standard (single repository, two files, no checkout or payment code; sharp runs on the live storefront server, so the image proxy smoke in gate 5 is mandatory).

---

## 1. Executive Summary
- **Ticket**: `BS-4040` — [Security] - [brompton-vsf] Upgrade node-forge, sharp under ipx (P1)
- **Target Repository**: `brompton-vsf`
- **Verified Against**: branch `dev` @ commit `d685695f` (fetched 2026-12-02; local `HEAD` `ac7eeea9` is the unrelated `feature/BS-3901-test-ride-desktop-layout`, so every citation was read with `git show origin/dev:<path>`; `node_modules` reads come from the local install, which matches that lock). Post-merge `yarn.lock` line numbers come from BS-4037's branch `feature/BS-4037-crypto-browserify-upgrade` @ `7e1a70d2` (PR #1835, open), which this story builds on.
- **Dev Total SPs**: `1.5` · **Complexity Tier**: `S`
- **Specification Basis**: Final Agreed Requirements (the two acceptance criteria in the Story Description, with decisions D1 to D8 settled by the developer in the grill on 2026-12-02)
- **One-sentence outcome**: The storefront installs node-forge 1.4.4 and sharp 0.35.6 under the unchanged `@nuxt/image` 0.7.2 and ipx 0.9.11, so the next scan reports the dep:node-forge and dep:sharp fix units as fixed and the header flag, 404 image and registered-bike photo still load.

**Symptom → probable cause → fix target.** The company scan (`sec-baseline` run `20261108T162432Z`) reports node-forge 1.3.1 (12 P1 findings) and sharp 0.30.7 (4 P1 findings) in `brompton-vsf`. Both arrive through `@nuxt/image`, the Nuxt module behind the `<nuxt-img>` tag, which pulls in ipx, its image proxy. ipx asks for `sharp ^0.30.7`, which can never reach 0.35, while selfsigned (under ipx → listhen) asks for `node-forge ^1`, which already allows 1.4.4. The fix target is one new `resolutions` pin for sharp and two refreshed lock entries.

### AC deviations
- `V1`: The Story Description's Problem section says "`node-forge` 1.3.1 → 1.4.1 (P1, 12 findings)". This spec installs node-forge 1.4.4, the newest version selfsigned's `^1` range allows, which also closes CVE-2026-125332 to 125335 (fixed in 1.4.3) and GHSA-w73w-hhm4-q25p (fixed in 1.4.4) that 1.4.1 leaves open. Decided by the developer in grill D1 on 2026-12-02; not confirmed by Product yet. Recorded on Jira through `decisions-fyi.md` item 1.
- `V3`: The Story Description's Problem section says "`sharp` 0.30.7 → 0.35.5 (P1, 4 findings)". This spec pins sharp to exactly 0.35.6, a bug-fix patch on 0.35.5 that clears the same four advisories and fixes the 0.35.x PNG decode regression ([sharp#4644](https://github.com/lovell/sharp/issues/4644)) on the decode path ipx uses. Decided by the developer in grill D2 on 2026-12-02; not confirmed by Product yet. Recorded on Jira through `decisions-fyi.md` item 2.
- `V2` is reserved by grill D4. `/implement-ticket` adds it only if the gate 6 re-scan still lists a finding whose advisory records no fixed version.

---

## 2. System Invariants & Cross-System Contracts

1. **ipx's range cannot reach a fixed sharp.** ipx 0.9.11 asks for `sharp ^0.30.7`, so only a Yarn 1 `resolutions` entry can move sharp to 0.35.x. Yarn 1 then hands ipx a sharp five minor versions newer than it declared.
   - Evidence: `brompton-vsf` @ `d685695f` — `yarn.lock:8272-8286` (ipx 0.9.11, `sharp "^0.30.7"` at `:8285`), `:13113-13125` (sharp 0.30.7)
2. **node-forge moves without a pin.** selfsigned 2.4.1 is the only requester and asks for `node-forge ^1`, so the lock entry moves to 1.4.4 with no pin. Since 1.4.5 was published on 2026-12-14, deleting the entry makes Yarn pick 1.4.5, so the entry is written as 1.4.4 by hand with the registry's integrity hash (grill D1a).
   - Evidence: `brompton-vsf` @ `d685695f` — `yarn.lock:12958-12964`, `:10629-10632`
3. **sharp runs on the live storefront server, not only at build.** `@nuxt/image` is registered in `modules` with no `image:` block, so the default ipx provider mounts `/_ipx` as server middleware in production. ipx imports sharp lazily on each image request, so a broken sharp never stops the server from starting or rendering pages; only `/_ipx` image requests fail.
   - Evidence: `brompton-vsf` @ `d685695f` — `nuxt.config.js:116`; local `node_modules/@nuxt/image/dist/module.cjs:99-140`, `node_modules/ipx/dist/shared/ipx.72b0591f.mjs:453-455`
4. **Only `static/` raster images go through sharp.** `domains` is empty, so BigCommerce product images and Bloomreach CMS images, which are full URLs, bypass `/_ipx`. An SVG with no `format` modifier is returned raw before sharp is loaded.
   - Evidence: local `node_modules/@nuxt/image/dist/runtime/image.js:84-99`, `node_modules/ipx/dist/shared/ipx.72b0591f.mjs:445-451`
5. **No automated test reaches ipx or sharp.** Jest replaces **NuxtImg** with a plain `<img />` everywhere, and the Playwright specs check visibility only.
   - Evidence: `brompton-vsf` @ `d685695f` — `jest.setup.js:19`, `components/brompton/organisms/CountrySelector/CountrySelector.spec.ts:38-42` (asserts only the `src` string), `e2e/spec/header-footer/country-selector.spec.ts` (no image assertion)
6. **Nothing freezes the lockfile, and the storefront image keeps optional packages.** The Alokai Dockerfile runs `yarn install --update-checksums` with no `--frozen-lockfile`, no `--ignore-optional`, no `--production` and no `NODE_ENV=production`, so the committed lock has to be right on its own and the `@img/sharp-linux-x64` optional package installs on the Debian `node:22` image.
   - Evidence: `brompton-vsf` @ `d685695f` — `.vuestorefrontcloud/docker/Dockerfile:1`, `:168`
7. **Node is new enough.** sharp 0.35.x needs Node 20.9 or later; the repo declares `>=22`.
   - Evidence: `brompton-vsf` @ `d685695f` — `package.json:5-7`; sharp 0.35.6 `engines` (`research-sharp.md`)

---

## 3. Implementation Approach (Ponytail Minimalism Ladder)

| Rung | Finding |
| :--- | :--- |
| 1. History & Sibling Check | BS-4037 (PR #1835, open) moves the elliptic pin and rewrites the same lockfile, and BS-4038 adds a path-to-regexp pin after micromatch. This story consumes `BS-4037#C1` and `BS-4038#C1`, lands after BS-4037 (grill D6), and provides C1 for BS-4038 and BS-4055. BS-4037's worktree, gate and scan routine is reused. |
| 2. Wiki → Graph → Code | No wiki page maps the `@nuxt/image` subtree. Graphify does not see `yarn.lock`, `resolutions` or Vue templates, so all three were read directly at `d685695f` by `codebase-navigator` and `blast-radius-auditor`. |
| 3. Existing Composable / Service | Not applicable. No application code changes. |
| 4. Platform Native | Yarn 1 resolves a deleted lock entry to the newest version its range allows, which moved node-forge to 1.4.4 with no override until 1.4.5 appeared on 2026-12-14; the entry is now held at 1.4.4 by hand, still with no override (grill D1a). |
| 5. Installed Package | The existing `resolutions` block already uses exact-version pins. |
| 6. Minimal Extension | One new flat `resolutions` key, `"sharp": "0.35.6"`, as the ticket's proposed fix suggests (grill D2). |
| 7. New Logic (only if needed) | None. A newer ipx, an ipx patch and a `/_ipx` allow-list were rejected or deferred in grill D3. |

**Chosen approach**: ipx 0.9.11 cannot ask for a fixed sharp, and the ipx releases that could either keep the same calls (1.x) or drop `createIPXMiddleware`, which `@nuxt/image` 0.7.2 needs (2.x and later), so a `resolutions` pin is the only small change. The calls our `<nuxt-img>` tags produce (load, resize to width and height, encode) keep the same sharp API in 0.35.6, so the header flag, 404 image and registered-bike photo should decode, resize and re-encode as before, with slightly different bytes from the newer libvips. node-forge only needs its lock entry refreshed, and nothing in production, the build, `yarn dev` or CI ever loads it. sharp 0.35.x ships its binary as prebuilt `@img/sharp-*` optional packages instead of an install script, so prebuild-install and tar-fs 2.1.1 leave the lock as a side effect.

The work happens in a separate worktree cut from `dev` after BS-4037 merges (grill D5, D6):

```bash
# from the brompton-vsf clone, once BS-4037 is on dev; the agent creates the branch and commits nothing
git fetch --all --prune
git worktree add ../brompton-vsf-bs4040 -b feature/BS-4040-sharp-node-forge-upgrade origin/dev
cd ../brompton-vsf-bs4040
yarn install && yarn build && yarn test                # baseline: build warnings, Jest count

# the change
# 1. package.json: add "sharp": "0.35.6" as the last resolutions entry
#    (after "micromatch": "4.0.8" at :113, or after "path-to-regexp" if BS-4038 merged first), with a comma on the line above
# 2. delete these two yarn.lock entries (header line plus its indented block):
#    node-forge@^1     (dev after BS-4037 :10738; :10629 @ d685695f)
#    sharp@^0.30.7     (:13236; :13113 @ d685695f)
yarn install
git diff --stat
git diff yarn.lock
```

**Windows install note (from BS-4037's handover).** If `yarn install` cannot save the lock on Windows because `deasync` fails to build, rerun it with `--ignore-scripts`, which does not change version resolution, then run `vue-demi`'s postinstall by hand. sharp 0.35.6 has no install script, so this route no longer leaves sharp without its binary as it did for BS-4037. Say so in the handover if it was needed.

---

## 4. Exact Files to Modify & Create

### Modify
| File | Change | Preserve |
| :--- | :--- | :--- |
| `` `package.json` `` | In `resolutions` (`:94-114`), add `"sharp": "0.35.6"` as the last entry, after `"micromatch": "4.0.8"` (`:113`) or after BS-4038's `"path-to-regexp"` if that has merged. | `resolutions.elliptic` (BS-4037#C1), `resolutions["body-parser"]` and `resolutions["path-to-regexp"]` (BS-4038#C1), every other `resolutions` entry, `engines` (`:5-7`), the `build` (`:14`) and `test` (`:22`) scripts, `dependencies`, and `devDependencies` including `"@nuxt/image": "^0.7.2"` (`:121`). |
| `` `yarn.lock` `` | Delete the `node-forge@^1` entry (`:10629-10632` @ `d685695f`; `:10738` on BS-4037's branch) and the `sharp@^0.30.7` entry (`:13113-13125` @ `d685695f`; `:13236`), then let `yarn install` write node-forge 1.4.4 and sharp 0.35.6 (header key carrying the pin). Accept new `@img/sharp-*` and `@img/sharp-libvips-*` entries, which must include `@img/sharp-linux-x64` and `@img/sharp-libvips-linux-x64`, plus sharp 0.35.6's own helpers. Accept the removal of entries whose only requesters were sharp 0.30.7 or prebuild-install: `prebuild-install@^7.1.1` (`:12104`), `tar-fs@^2.0.0, tar-fs@^2.1.1` (`:13812`), `node-addon-api@^5.0.0` (`:10571`), `color@^4.2.3` (`:5372`), `simple-get@^4.0.0, simple-get@^4.0.1` (`:13191`), `tunnel-agent@^0.6.0` (`:14161`) and the prebuild-install helpers nothing else asks for. | ipx 0.9.11 (`:8272`), listhen 0.2.15, selfsigned 2.4.1 (`:12958`), `@types/node-forge`, `tar-fs@3.0.4` (`:13803`, required by puppeteer at `:2893`), `node-addon-api@^1.7.1` (`:10566`), the shared `semver@7.x, …` entry (`:12966`), the versions in BS-4037#C1 and BS-4038#C1, and every other lock entry. |

Current pins at `origin/dev` (`package.json:94-114`, trimmed):

```json
"resolutions": {
    ...
    "braces": "3.0.3",
    "elliptic": "6.5.7",
    "body-parser": "1.20.3",
    "axios": "0.28.0",
    "micromatch": "4.0.8"
  },
```

Current lock entries at `origin/dev` `d685695f` (header keys shown as `name (keys)`; requests indented under their parent):

```text
8272   ipx (key ^0.9.11):                 version "0.9.11"
8282       listhen "^0.2.15"
8285       sharp "^0.30.7"                (cannot reach 0.35, so a resolutions pin is needed)
10629  node-forge (key ^1):               version "1.3.1"
12104  prebuild-install (key ^7.1.1):     version "7.1.1"   (only requester: sharp)
12958  selfsigned (key ^2.0.1):           version "2.4.1"
12964       node-forge "^1"               (already allows 1.4.4)
13113  sharp (key ^0.30.7):               version "0.30.7"
13812  tar-fs (keys ^2.0.0, ^2.1.1):      version "2.1.1"   (only requesters: sharp, prebuild-install)
```

The only place ipx loads sharp:

```javascript
// brompton-vsf/node_modules/ipx/dist/shared/ipx.72b0591f.mjs:452-455 (ipx 0.9.11, local install)
const animated = modifiers.animated !== void 0 || modifiers.a !== void 0 || format === "gif";
const Sharp = await import('sharp').then((r) => r.default || r);
let sharp = Sharp(data, { animated });
Object.assign(sharp.options, options.sharp);
```

The header flag, the one sharp-processed image on every page:

```vue
<!-- brompton-vsf/components/brompton/organisms/CountrySelector/CountrySelector.vue:11-16 @ d685695f (placed by Header.vue:38) -->
<nuxt-img
  :src="`/icons/flags/${storefrontName}.webp`"
  width="24"
  height="24"
  :alt="$t('Country')"
/>
```

### Leave these files unchanged
`nuxt.config.js`, `jest.setup.js`, `.npmrc`, `.vuestorefrontcloud/docker/Dockerfile`, `.vuestorefrontcloud/docker/api.Dockerfile`, `lighthouserc.js`, every file under `.github/workflows/`, every file under `static/`, and all application source (including `CountrySelector.vue`, `layouts/error.vue`, `MyRegisteredBikes.vue`, `BikeCard.vue` and `UnregisterConfirmationPopup.vue`).

### Key contracts (interfaces, `ssrRef` keys, env mappings)
- `resolutions.sharp` — new, last entry of `package.json` `resolutions`
- `/_ipx/<modifiers>/<static path>` — the image proxy route `@nuxt/image` mounts (`node_modules/@nuxt/image/dist/module.cjs:99-140`)
- Consumes `BS-4037#C1` (crypto versions and the elliptic pin) and `BS-4038#C1` (express helper versions and the body-parser and path-to-regexp pins) in the same two files.
- Consumes `BS-4042#C1` (brace-expansion 1.1.21+/2.1.7+ and minimatch 3.1.4+/5.1.8+/9.0.7+ in `yarn.lock`, plus the `postcss-url/minimatch` and `editorconfig/minimatch` pins in `resolutions`): `yarn install` here must leave those versions and pins as BS-4042 sets them.
- Consumes `BS-4043#C1` (svgo 2.8.4+/3.3.5+, launch-editor and launch-editor-middleware 2.14.2+, shell-quote 1.11.0+ in `yarn.lock`) and `BS-4044#C1` (compression 1.8.2+, tmp 0.2.7+ with one lock entry, and `"tmp": "0.2.7"` in `resolutions`): `yarn install` here must leave those versions and that pin as those stories set them. Neither touches sharp or node-forge.
- Consumes `BS-4048#C1` (the single `picomatch` lock entry at 2.3.2 or later, and no `picomatch` line in `resolutions`): `yarn install` here must leave it as BS-4048 sets it. This story does not touch `picomatch`.

### Cross-story contracts

| ID | Provides | Consumers | Contract |
| :--- | :--- | :--- | :--- |
| C1 | The patched sharp and node-forge versions in `brompton-vsf/yarn.lock` and the sharp pin in `brompton-vsf/package.json` `resolutions` | BS-4038, BS-4055, BS-4042, BS-4043, BS-4044, BS-4048 | After BS-4040 merges, every later change to `brompton-vsf/yarn.lock` or `package.json` keeps `resolutions.sharp` at 0.35.6 or later and resolves node-forge at 1.4.4 or later, each with one lock entry, and keeps the `@img/sharp-linux-x64` and `@img/sharp-libvips-linux-x64` entries. A branch that settles a lock conflict by taking its own side brings back the P1 findings in the dep:sharp and dep:node-forge fix units, or leaves the Linux image without a sharp binary. Whoever merges second reruns `yarn install` and checks those versions. |

---

## 5. Technical Blockers & Story Dependencies
| Item | Status | Impact |
| :--- | :--- | :--- |
| BS-4037 merged to `dev` (`BS-4037#C1`) | Open: PR #1835 at `7e1a70d2`, not merged | Blocks the start of implementation (grill D6). The worktree is cut from `dev` after the merge, and gate 2 confirms elliptic 6.6.1, pbkdf2 3.1.7, cipher-base 1.0.7 and sha.js 2.4.12 are unchanged. |
| BS-4038 (`BS-4038#C1`) | Spec written, no branch yet | No forced order (grill D6). Whichever merges second reruns `yarn install` and checks the other's versions; the sharp pin goes after whichever entry is last. |
| BS-4055 jsPDF dependency in the same lockfile | Not started in code | Possible text conflict in `yarn.lock`. Contract C1 tells BS-4055 what to keep. |
| DevOps told about the `yarn.lock` change | Due when the PR opens | `yarn.lock` is a shared path under the provisional ownership map. Every package stays on `registry.yarnpkg.com`, so DevOps is told, not asked (Section 7). |
| ipx 0.9.11 with sharp 0.35.6 | Unproven until gate 5 and the UAT check | Source-level audit only (`research-sharp.md`); libvips was not run. A failure stops the work before a PR exists (Fail Loud). |
| Linux binary in the Alokai image | Unproven until the UAT check after the PR | The lock written on Windows should still list `@img/sharp-linux-x64`, because Yarn 1 records every optional dependency; gate 2 checks that the entry is present. Only the UAT deploy proves the binary loads. |
| dep:tar-fs fix unit | Out of scope | tar-fs 2.1.1 leaves the lock, but `@lhci/cli` still brings tar-fs 3.0.4 through puppeteer (`yarn.lock:2893`), so that unit stays open. |

---

## 6. Blast Radius & 11 Storefronts
- **Shared callers**: sharp is reached only through ipx's `/_ipx` middleware, and only for `static/` raster files:
  - the header flag, `CountrySelector.vue:11-16` (`/icons/flags/<storefront>.webp`, 24×24), placed by `Header.vue:38` on every page;
  - the 404 image, `layouts/error.vue:3-8` (`/404.jpg`, desktop) and `:10-15` (`/404-mobile.jpg`);
  - the registered-bike photo, `src="registered-bike.jpg"` with no leading slash, in `pages/MyAccount/MyRegisteredBikes/MyRegisteredBikes.vue:12`, `components/brompton/organisms/BikeCard/BikeCard.vue:3-8` and `components/brompton/organisms/UnregisterConfirmationPopup/UnregisterConfirmationPopup.vue:13-18`.
  - The country list SVGs (`CountrySelector.vue:39-45`) and `/error/error.svg` (`layouts/error.vue:31-35`) are returned raw before sharp loads (§2.4). Product, CMS, menu and gallery images use full URLs and bypass `/_ipx`. Editor-typed relative paths in Bloomreach (menu thumbnails, `BikeRegistration.vue:5`, the size guide in `Product.vue:438,443`) would also reach sharp; live CMS data was not checked.
- **Locking tests**: `CountrySelector.spec.ts:38-42` asserts the flag `src` string and keeps passing because Jest stubs **NuxtImg** (`jest.setup.js:19`); it cannot catch a sharp failure. `BikeCard.spec.ts` and `MyRegisteredBikes.spec.ts` make no image assertions, and nothing tests `layouts/error.vue`. Only gate 5 and the UAT check exercise sharp.
- **11 storefronts**: Belgium, France, Germany, Global, Italy, Japan, Netherlands, Singapore, Spain, United Kingdom, and United States (`types/storefront/index.ts`).
  - Every market runs the same storefront image built from one `yarn install`, and each shows its own flag file from `static/icons/flags/` through the same sharp call, so a sharp failure would remove the header flag on every market at once while pages keep rendering. The smoke samples UK and DE: UK as the default English storefront and DE as a second language with its own flag file. `lighthouserc.js` runs only on the US storefront and asserts no image status.
- **Env mapping trap**: none. No `NUXT_ENV_*` variable is read or added.

---

## 7. CMS / Env / Config Dependencies
| Dependency | Owner action | Fallback if missing |
| :--- | :--- | :--- |
| DevOps told about `yarn.lock` (shared path, `registry-host` content rule) | The developer tells DevOps when the PR opens, says sharp now installs its Linux binary from `@img/sharp-*` optional packages instead of an install-time download, and records `askedOn` in `manifest.json` `devops`. | Nothing waits on approval, because no package changes registry host. If DevOps objects, the PR waits for their reply. |
| `registry.yarnpkg.com` serving node-forge 1.4.4, sharp 0.35.6 and the `@img/*` packages | None; the public registry serves them (npm registry read 2026-12-02, `research-sharp.md`). | If `yarn install` cannot fetch one, stop and report it. |
| A UAT deploy of the PR branch | The developer deploys and checks the header flag on UK and DE. | Without it the Linux binary is unproven; say so loudly in the handover and do not merge to production. |

---

## 8. Security / PII / GDPR
- **Advisory claims**: dep:node-forge holds 12 P1 findings, all fixed by 1.4.1; 1.4.4 also fixes CVE-2026-125332 to 125335 and GHSA-w73w-hhm4-q25p. dep:sharp holds 4 P1 findings in bundled decoders (libvips, libheif, librsvg, libwebp CVE-2023-4863), all fixed by 0.35.5. Source: `brompton-vsf/.sec-baseline/runs/20261108T162432Z/report.json`, `research-node-forge.md`, `research-sharp.md`.
- **Exposure at `d685695f`**: sharp is MEDIUM. It runs on the public `/_ipx` route on the production server for every request, but `domains` is empty, so it only decodes our own `static/` files, and an attacker chooses modifiers, not image bytes. node-forge is LOW, because it is installed but never loaded (grill D7). The scanner's `runsIn: build` label understates sharp.
- **Accepted residual behaviour (grill D3)**: hand-typed `/_ipx/trim_N/...` and `tint_<digits>` URLs return 500, `sharpen` numbers are ignored, and flip and rotate order and normalize, AVIF, GIF and SVG output differ. The site never builds any of these.
- **PII touched?** No. Image URLs carry no customer data.
- **Analytics**: Not applicable; no analytics event changes.
- **Cookies / consent**: Not applicable.
- **Secrets**: None added or moved.

---

## 9. Verifier Loop, Locking Tests & QA Smoke Plan

### Red-Green Verifier Loop (`/implement-ticket`)
A dependency refresh has no behaviour a failing unit test can pin, so the scan plays Red and Green, and the six gates from grill D5 replace the mutant check. Every gate runs in the worktree from Section 3, and any failure stops the work before a PR exists.
1. **Baseline Green**: On `dev` after BS-4037 merges, in the worktree, run `yarn install`, `yarn build` and `yarn test`, and run the gate 5 `curl` calls on a started baseline build. Record build warnings, the Jest pass count and the `curl` results.
2. **Red**: Confirm the scan run `20261108T162432Z` lists the two fix units (or rerun `sec-baseline scan --target brompton-vsf` on the baseline).
3. **Green**: Make the Section 4 change, then run gates 2 to 6 below in order.
4. **Regression**: Gates 3, 4 and 5 compare with the baseline.

**The six gates (grill D5):**
1. **Worktree**: a separate `git worktree` of `brompton-vsf` on `feature/BS-4040-*` cut from `origin/dev`, with its own `yarn install`. The agent commits nothing.
2. **Lock diff**: `git diff --stat` shows only `package.json` and `yarn.lock`. The `yarn.lock` diff changes only node-forge and sharp, adds only the `@img/sharp-*` and `@img/sharp-libvips-*` packages (with the Linux x64 entries present) and sharp 0.35.6's own helpers, and removes only prebuild-install, tar-fs 2.1.1 and helpers nothing else asks for. The BS-4037#C1 and BS-4038#C1 versions are unchanged. Any other moved package, or a host other than `registry.yarnpkg.com`, stops the work.
3. **Build**: `yarn build` passes on Node 22 with no warning the baseline did not have.
4. **Jest**: `yarn test` passes with the baseline count.
5. **Image proxy smoke**: start the built app and run the checks below on UK and DE.
6. **Re-scan**: `sec-baseline scan --target brompton-vsf` on the worktree lists every dep:node-forge and dep:sharp finding as fixed. A finding listed only because its advisory records no fixed version becomes `acDeviations` V2 with the developer's `riskAcceptedBy` (grill D4).

```bash
# gate 5: in the worktree after yarn build, with yarn start running on localhost:3000 (UK, then the DE storefront)
for p in s_24x24/icons/flags/united-kingdom.webp s_24x24/icons/flags/germany.webp _/404.jpg _/404-mobile.jpg _/registered-bike.jpg; do
  curl -s -o /dev/null -w "%{http_code} %{content_type} $p\n" "localhost:3000/_ipx/$p"   # expect: 200 image/webp or image/jpeg
done
curl -s -o /dev/null -w "%{http_code} trim_5\n" "localhost:3000/_ipx/trim_5/404.jpg"     # expect: 500, recorded as accepted grill D3 behaviour
```

Each command runs once on the baseline and once after the change. The status codes and content types must match, except `trim_5`, which returns 200 on the baseline and 500 after. The server log must show no sharp load error, and in a browser the header flag shows on the UK and DE home pages, the 404 image on a missing URL, and the registered-bike photo in My Account.

### Unit test cases to add or update

No unit test is added. A lockfile change cannot make a spec fail, and Jest stubs **NuxtImg**, so the checks below take the place of the test table.

| Spec file | Scenario and exact input | Oracle | Target mutant killed |
| :--- | :--- | :--- | :--- |
| `` `sec-baseline scan --target brompton-vsf` `` | Scan of the worktree after the change | Every finding in the dep:node-forge and dep:sharp fix units is fixed (AC1) | Skipping the sharp pin leaves 0.30.7 and its four findings; skipping the node-forge entry deletion leaves 1.3.1 and its twelve |
| `` `yarn.lock` `` diff review | `git diff yarn.lock` after `yarn install` | One lock entry each for node-forge 1.4.4 and sharp 0.35.6, `@img/sharp-linux-x64` present, BS-4037#C1, BS-4038#C1, BS-4042#C1, BS-4043#C1, BS-4044#C1 and BS-4048#C1 versions unchanged | A lock written without the Linux optional entries would install no binary on the Alokai image |
| `` `yarn test` `` (root Jest) | Full suite on Node 22 | Same pass count as the baseline (AC2) | A toolchain break from the new packages |
| `/_ipx` smoke (gate 5) | The six `curl` calls above on UK and DE | 200 with an image content type for the flag, 404 and bike URLs; 500 for `trim_5` | A sharp 0.35.6 that fails to load or breaks ipx's resize call returns `500 IPX Error` on the flag |

### QA smoke (human)
- [ ] AC1 (`source: ac`): "`sec-baseline scan --target brompton-vsf` lists every finding of dep:node-forge, dep:sharp as fixed." Run the scan on the merged branch; every finding in those two fix units is listed as fixed.
- [ ] AC2 (`source: ac`): "The brompton-vsf build and unit tests pass." The PR's Jest workflow passes and the UAT deploy builds the storefront image.
- [ ] Happy path (`source: spec`): on UAT, the header flag shows on the UK and DE home pages.
- [ ] Negative / edge (`source: spec`): on UAT, a missing URL on UK shows the 404 image at desktop and mobile widths.
- [ ] Untouched regression (`source: spec`): on UAT, a product page on UK shows its BigCommerce images, and the registered-bike photo shows in My Account for a signed-in test account.

### Postman (if API/payload changes)
- Not applicable. No endpoint or payload changes.

---

## How to Defend This in Refinement
- **Why this approach**: ipx 0.9.11 asks for `sharp ^0.30.7`, so one `resolutions` line is the only way to move sharp without replacing `@nuxt/image`, and node-forge moves on its own when its lock entry is refreshed.
- **Alternatives rejected**: A newer ipx does not help, because 1.x keeps the same calls and 2.x drops the middleware `@nuxt/image` 0.7.2 uses; `@nuxt/image` 1.x needs Nuxt 3. Patching ipx would add `patch-package`, a `postinstall` script and a patch file only to fix modifiers the site never builds. A `/_ipx` modifier allow-list is useful hardening but neither acceptance criterion needs it, so it stays a note (grill D3).
- **Invariants protected**:
  - The pin is exact and sharp keeps one lock entry, so ipx always gets the version the audit covered (§2.1).
  - sharp is checked on a running server, not only the build, because it runs per request and no test reaches it (§2.3, §2.5).
  - The committed lock is reviewed for the Linux optional entries, because CI and Docker do not freeze it (§2.6).
