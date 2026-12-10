# `BS-4043` — Jira Technical Analysis (`jira-tech-analysis.md`)

> **Audience**: The developer who pastes this into Jira, plus Product, QA, and Delivery who read that field.
> **Dashboard Copy Block**: Copy the fenced block below into the Jira **Technical Analysis** field (`customfield_11167`). The dashboard **Copy for Jira** button copies this block as rich text.
> **Complexity Tier**: `M` — still recorded for sizing (`0.5–1.5` = S, `2.0–3.5` = M, `4.0+` or cross-repo = L). The tier does not change the Jira headings.
> **Names**: lock entry, lock diff, production start, dev server, editor route (`/__open-in-editor`), scan. The fence uses only these names.
> **AI Agent Detail**: The full 9-point implementation spec lives in `agent-tech-spec.md`. Do not paste that file into Jira.

---

## Copy-Ready Block for Jira `Technical Analysis` Field

````markdown
### yarn.lock
- These changes land once BS-4037 is merged, since that story rewrites the same file, so the branch should be cut from dev after the merge and the line numbers below read again on that base
- Currently the lock entries for svgo (lines 13762 and 13775), launch-editor (line 9696), launch-editor-middleware (line 9689) and shell-quote (line 13151) hold 2.8.0, 3.2.0, 2.6.1, 2.6.1 and 1.8.1, so all five should be deleted
  - Every parent range already allows the fixed version, so no pin and no change to package.json is needed
  - The shell-quote entry has to be deleted too, because launch-editor 2.14.2 asks for `^1.10.0` and the entry is shared with **concurrently** in line 5476
- After the deletion, `yarn install` will have to be run on Node 22 to write svgo 2.8.4 and 3.3.5, launch-editor and launch-editor-middleware 2.14.2, and shell-quote 1.12.0 as one entry
  - A new `sax@^1.5.0` entry at 1.6.1 can be accepted, and the `@trysound/sax@0.2.0` entry in line 3067 will go away, since only the two svgo entries asked for it
  - A second `picocolors@^1.1.1` entry at 1.1.1 can be accepted next to the existing 1.0.0 entry in line 11245
- DevOps owns part of yarn.lock, so the pull request description should tell them about the change, and their approval is not needed first
- Every other lock entry, including the versions from BS-4037, BS-4038, BS-4040 and BS-4042, will have to be maintained as-is, and any other moved package halts the work
- **Assumption**: svgo 2.8.4 and 3.3.5 produce the same stylesheets as before, because **postcss-svgo** only calls `optimize` and the releases since 2.8.0 and 3.2.0 change the xml parser and script removal.

### tests\unit
- After the change, `yarn install --frozen-lockfile` should exit 0, because the jest workflow (line 26) runs `yarn install --update-checksums` and would fix an inconsistent lock without anyone noticing
- After the change, `yarn build`, `yarn test` and `yarn lint` should pass with the same warnings and Jest count they had on untouched dev
- `sec-baseline scan --target brompton-vsf` should then list every finding in the dep:svgo and dep:launch-editor fix units, and the dep:shell-quote unit, as fixed
- A manual check is needed, because no Jest test reaches svgo, launch-editor or shell-quote
  - The production start (`yarn start` with `NODE_ENV=production`) should boot without a module error and serve the home page and one product page with status 200
  - On `yarn dev`, both **nuxt** and `middleware.js` should start under **concurrently**; the editor route called with `LAUNCH_EDITOR` set for `nuxt.config.js` should answer, and for a file that does not exist should return an error instead of crashing
  - The client CSS built on untouched dev and on the branch should be compared, and every difference explained
  - The home page, product list, a product page and the cart should show their icons and images on UK and one other market
````

---

## Dev Total SPs Calculation & Benchmark Breakdown (Do Not Paste into Jira)

> Brompton rule: **`1.0 SP` ≈ 4 hours** of tracked coding, unit tests, story testing, and PR creation. Sprint capacity is approximately **9 SP** per developer per 2-week sprint.

| Factor | Value (SP) | Evidence |
| :--- | :--- | :--- |
| Base Scope (`baseScopeSp`) | `1.5` | One file changes, but five lock entries across four package families are deleted and the lock diff has a known extra shape (`sax`, a second `picocolors`), which is more review than BS-4040's two entries. No application code or test file changes. |
| UI / Styling / SDK (`uiAndSdkSp`) | `0.5` | The CSS before and after diff and the storefront browser pass check what svgo does to emitted CSS and inline SVG. No component or style source changes. |
| CMS / External (`cmsAndExternalSp`) | `0.0` | No Bloomreach, BigCommerce or Randem Retail change. The scan is a local tool. |
| SSR / Blast Radius (`ssrAndBlastRadiusSp`) | `0.5` | The same lock feeds the one build and storefront image for all 11 storefronts, and `@nuxt/server` loads launch-editor-middleware at server start, so a production boot check is needed. |
| **Total → Tier** | **`2.5` → `M`** | |

- **Why this size**: The developer settled 2.5 SP in grill D5. The edit is five deleted lock entries. The time goes on the gates: a baseline build and Jest on a worktree, two builds for the CSS diff, a lock diff review, a frozen-lockfile install, the production and dev boots, a browser pass and a re-scan. **Loud note**: the Opus review (`agent-tech-spec.md`, section 3) puts it at 2.0 SP, because there is no pin, no `package.json` change and nothing on a live request path, and this rubric only reaches 2.5 by counting the CSS diff and browser pass as UI work. The evidence points to 2.0 to 2.5 SP; the developer's 2.5 stands unless they change it.
- **Sizing comparisons**: `BS-4040 (1.5 SP — sharp pin and node-forge lock refresh with an image proxy smoke)` is the nearest shape with fewer lock entries and no CSS diff. `BS-4042 (2.0 SP — brace-expansion and minimatch lockfile and pin upgrade)` and `BS-4037 (2.0 SP — crypto-browserify lockfile upgrade with six sandbox gates)` carry a comparable gate load.
- **AI Agent Spec**: `.scratch/work/BS-4043/agent-tech-spec.md`
