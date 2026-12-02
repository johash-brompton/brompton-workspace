# `BS-4040` — Jira Technical Analysis (`jira-tech-analysis.md`)

> **Audience**: The developer who pastes this into Jira, plus Product, QA, and Delivery who read that field.
> **Dashboard Copy Block**: Copy the fenced block below into the Jira **Technical Analysis** field (`customfield_11167`). The dashboard **Copy for Jira** button copies this block as rich text.
> **Complexity Tier**: `S` — still recorded for sizing (`0.5–1.5` = S, `2.0–3.5` = M, `4.0+` or cross-repo = L). The tier does not change the Jira headings.
> **Names**: sharp pin, lock entry, image proxy (`/_ipx`), header flag, 404 image, registered-bike photo, scan. The fence uses only these names.
> **AI Agent Detail**: The full 9-point implementation spec lives in `agent-tech-spec.md`. Do not paste that file into Jira.

---

## Copy-Ready Block for Jira `Technical Analysis` Field

````markdown
### package.json
- These changes land once BS-4037 is merged, since that story rewrites the same **resolutions** block and yarn.lock, so the branch should be cut from dev after the merge
- A sharp pin `"sharp": "0.35.6"` should be added as the last **resolutions** entry, after micromatch in line 113
  - ipx 0.9.11 asks for sharp `^0.30.7`, so a lock refresh alone can never reach 0.35
  - If BS-4038 merges first, the pin goes after its path-to-regexp entry instead
- The elliptic pin, every other **resolutions** entry, `engines`, the scripts, and **@nuxt/image** `^0.7.2` will have to be maintained as-is

### yarn.lock
- Currently the lock entries for node-forge (line 10738) and sharp (line 13236) hold 1.3.1 and 0.30.7, so both should be deleted
  - Those line numbers are the ones dev will have after BS-4037 merges
- After the deletion, `yarn install` will have to be run on Node 22 to write node-forge `1.4.4` and sharp `0.35.6` as one lock entry each
  - node-forge needs no pin, because selfsigned already asks for `^1`
  - New entries for the `@img/sharp-*` and `@img/sharp-libvips-*` packages can be accepted, and the Linux x64 ones must be among them
  - The prebuild-install and tar-fs 2.1.1 entries, and helpers nothing else asks for, can be removed, because sharp 0.35 has no install script
- yarn.lock is shared with DevOps, so DevOps will have to be told when the pull request opens, without waiting for their approval
  - sharp now installs its Linux binary from prebuilt `@img/sharp-*` packages on `registry.yarnpkg.com` instead of downloading it in an install script
- Every other lock entry, including ipx 0.9.11, selfsigned 2.4.1, tar-fs 3.0.4 and the versions from BS-4037 and BS-4038, will have to be maintained as-is, and any other moved package halts the work
- **Assumption**: ipx 0.9.11 works with sharp 0.35.6 for the width, height and size URLs **nuxt-img** builds, because those calls keep the same API. Hand-typed `trim_N` and `tint_<digits>` URLs return 500 afterwards, which the developer accepted, since the site never builds them.

### tests\unit
- After the change, `yarn test` should pass with the same count it reached on untouched dev before the change
- `sec-baseline scan --target brompton-vsf` should then list every finding in the dep:node-forge and dep:sharp fix units as fixed
- A manual check is needed, because Jest replaces **NuxtImg** with a plain `<img />` (jest.setup.js line 19) and never reaches the image proxy
  - After `yarn build`, on UK and DE, `/_ipx/s_24x24/icons/flags/<market>.webp`, `/_ipx/_/404.jpg` and `/_ipx/_/registered-bike.jpg` should return 200 with an image content type, and the server log should show no sharp load error
  - The header flag should show on the home page, the 404 image on a missing URL, and the registered-bike photo in My Account
  - After the pull request, the header flag should be checked on the UAT deploy, which runs the Linux sharp binary
````

---

## Dev Total SPs Calculation & Benchmark Breakdown (Do Not Paste into Jira)

> Brompton rule: **`1.0 SP` ≈ 4 hours** of tracked coding, unit tests, story testing, and PR creation. Sprint capacity is approximately **9 SP** per developer per 2-week sprint.

| Factor | Value (SP) | Evidence |
| :--- | :--- | :--- |
| Base Scope (`baseScopeSp`) | `1.0` | Two files change: one new `resolutions` line in `package.json` and two deleted lock entries in `yarn.lock`, which `yarn install` rewrites. No application code or test file changes. |
| UI / Styling / SDK (`uiAndSdkSp`) | `0.0` | No component, style or browser SDK changes. |
| CMS / External (`cmsAndExternalSp`) | `0.0` | No Bloomreach, BigCommerce or Randem Retail change. The scan is a local tool. |
| SSR / Blast Radius (`ssrAndBlastRadiusSp`) | `0.5` | sharp runs on the live storefront server for every image proxy request, which includes the header flag on every page of all 11 storefronts, and no automated test reaches it, so the change needs the UK and DE image proxy smoke and a UAT check on the Linux binary. |
| **Total → Tier** | **`1.5` → `S`** | |

- **Why this size**: The developer kept the ticket's 1.5 SP in grill D8. The edit itself is one line and two deleted lock entries. The rest of the time goes on the six gates from grill D5: a worktree baseline of build and Jest, the lock diff review, the image proxy smoke on UK and DE, the re-scan, and the UAT header flag check after the PR. BS-4037 set up the same worktree and scan routine, so this story reuses it rather than building it again.
- **Sizing comparisons**: `BS-4037 (2.0 SP — crypto-browserify lockfile upgrade with six sandbox gates)` is the same shape with more lock entries and a client bundle search this story does not need. `BS-1189 (1.0 SP — adding high fetch priority to the checkout logo)` is a one-attribute change whose cost was mostly checking a live page.
- **AI Agent Spec**: `.scratch/work/BS-4040/agent-tech-spec.md`
