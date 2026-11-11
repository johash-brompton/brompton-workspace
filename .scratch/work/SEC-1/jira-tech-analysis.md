# `SEC-1` — Jira Technical Analysis (`jira-tech-analysis.md`)

> **Audience**: The developer who pastes this into Jira, plus Product, QA, and Delivery who read that field.
> **Dashboard Copy Block**: Copy the fenced block below into the Jira **Technical Analysis** field (`customfield_11167`). The dashboard **Copy for Jira** button copies this block as rich text.
> **Complexity Tier**: `S` — still recorded for sizing (`0.5–1.5` = S, `2.0–3.5` = M, `4.0+` or cross-repo = L). The tier does not change the Jira headings.
> **Names**: form-data, axios, lockfile, back-in-stock Lambdas, scan. The fence uses only these names.
> **AI Agent Detail**: The full 9-point implementation spec lives in `agent-tech-spec.md`. Do not paste that file into Jira.

---

## Copy-Ready Block for Jira `Technical Analysis` Field

````markdown
The back-in-stock Lambdas ship form-data 4.0.0 because the lockfile predates the fixed releases. They never build a multipart request, so neither advisory can be triggered today.

---

### backinstock\functions\back-in-stock\package-lock.json
- Currently form-data is locked at 4.0.0 in lines 5912 and 14987, so both entries should be moved to 4.0.6
  - `npm update form-data` can be run in this folder to move both entries
  - `npm ls form-data` should then print `form-data@4.0.6` under `axios@1.6.4`
- axios 1.6.4, `package.json`, and every other package version will have to be maintained as-is
- **Open choice**: The tech lead confirms whether this lands alone or inside SEC-2's axios upgrade of the same lockfile. Implementation assumes it lands alone, and SEC-2 then keeps form-data at 4.0.6 or later when it rebases.
- **Assumption**: The mirror `registrynpm.storefrontcloud.io` serves form-data 4.0.6. If it does not, the refresh waits for the mirror to sync, and switching to the public registry needs platform sign-off.

### backinstock\functions\back-in-stock\test
- The existing unit tests in this folder can be rerun with `npm test`, and they should pass with the same count as on dev
- The scan can be rerun with `sec-baseline scan --only npm-audit,osv,trivy --target brompton-integrations`, and it should list SB-0302f3c5613f and SB-b51daf34466d as fixed
- A manual check on dev is needed after deploy, because the unit tests mock axios
  - A back-in-stock registration should return 200, and a duplicate should return 409
  - A restocked test variant should still send the back-in-stock email
````

---

## Dev Total SPs Calculation & Benchmark Breakdown (Do Not Paste into Jira)

> Brompton rule: **`1.0 SP` ≈ 4 hours** of tracked coding, unit tests, story testing, and PR creation. Sprint capacity is approximately **9 SP** per developer per 2-week sprint.

| Factor | Value (SP) | Evidence |
| :--- | :--- | :--- |
| Base Scope (`baseScopeSp`) | `0.5` | One generated file changes, with no source edit and no new test. |
| UI / Styling / SDK (`uiAndSdkSp`) | `0.0` | Server-side Lambda only. |
| CMS / External (`cmsAndExternalSp`) | `0.5` | The dev smoke has to exercise the BigCommerce, Randem Retail, and Bloomreach Engage calls through the real axios adapter, because the unit tests mock it. |
| SSR / Blast Radius (`ssrAndBlastRadiusSp`) | `0.0` | The lockfile belongs to one function folder, and no shared code moves. |
| **Total → Tier** | **`1.0` → `S`** | |

- **Why this size**: The edit itself takes minutes. Most of the point goes on the dev deploy and on checking that registration, the stock check, and the email still work, because no automated test before the merge workflow runs the real HTTP adapter. This matches the scan's own 1 SP estimate for the unit.
- **Sizing comparisons**: `BS-1189 (1.0 SP — adding high fetch priority to the checkout logo)`, a one-attribute change whose cost was mostly the verification on a live journey.
- **AI Agent Spec**: `.scratch/work/SEC-1/agent-tech-spec.md`
