<!--
Dashboard parser contract: do not rename or renumber these headings or reorder these fences:
- `## 1.` (everything above it is the preamble), `## 2.`, `## 3.`, `## 4.`, and an optional `## 5.` for trailing sections
- `### 2.1`, `### 2.2`, `### 2.3` inside section 2
- `N. **Q:` question lines and the `- **Your Answer**:` prefix inside `### 2.3`
- The section 3 matrix: a header row, a separator row, then rows of at least 7 `|` cells with `GREEN` or `RED` in the Status cell
- `### Bucket A`, `### Bucket B`, `### Bucket C`, in this order, inside section 4, each holding `- ` bullets (a lone `- None` bullet counts as zero)
-->
# `SEC-1`: `Upgrade form-data to 4.0.6 in back-in-stock` (Security Advisory Exposure Brief)

> **🎯 Model Fit**: `Tier Standard` | **Operating Mode**: `Scout (Read-Only Product Code & Jira)`
> **Status**: `READY_TO_IMPLEMENT` (`3` GREEN / `1` RED)
> **Type**: `SECURITY` | **Severity**: `LOW` | **Priority**: `P3` | **Exposure Confidence**: `HIGH`
> **Advisory**: [`CVE-2025-7783`](https://osv.dev/vulnerability/CVE-2025-7783) (GHSA-fjxv-7rqg-78g4) and [`CVE-2026-12143`](https://osv.dev/vulnerability/CVE-2026-12143) (GHSA-hmw2-7cc7-3qxx) | **Affected**: `form-data` `4.0.0` | **Fixed in**: `4.0.4` (CVE-2025-7783), `4.0.6` (both)
> **Verified Codebase**: `brompton-integrations` local `HEAD` @ `a09f3b2b`, `origin/dev` @ `a09f3b2b` (`2026-11-09`)
> **Source**: sec-baseline run `20261108T164050Z`, fix unit `dep:form-data:backinstock` (scanner tier P0), findings `SB-0302f3c5613f` and `SB-b51daf34466d`, each corroborated by npm-audit, OSV, and Trivy. There is no Jira ticket yet.

---

## 1. Plain-English Exposure Walkthrough

### 1.1 Advisory Intake: What Is Vulnerable and When It Triggers
form-data is a small npm library that builds `multipart/form-data` request bodies, the format a browser uses to upload files. axios, the HTTP client our Lambdas use, loads it so it can send that format when asked. Two advisories cover version 4.0.0. The first (CVE-2025-7783, which the advisory rates CRITICAL) says the library picks the boundary string between parts with `Math.random()`. An attacker who can see other random values from the same process, and who controls one field, could guess the boundary and inject extra fields into the request. The second (CVE-2026-12143, rated HIGH) says field names and filenames are written into the body without escaping line breaks. An attacker who controls a field name could add or override fields. Both need the application to build a multipart body that carries attacker input. Neither is on CISA's known-exploited list, and their exploit-likelihood (EPSS) scores are 0.0181 and 0.00669.

### 1.2 Exposure Path: Can the Trigger Reach Our Code
The back-in-stock service has three Lambdas. A shopper on any BigCommerce storefront (the platform that runs our checkout and product data) can ask to be emailed when a variant is back in stock. The storefront calls `POST /back-in-stock` with four values: `emailAddress`, `productId`, `variantId`, and `channelId` (`backinstock/functions/back-in-stock/src/functions/backInStockRegistrationHandler.ts:14-17`). The handler stores a DynamoDB record and answers 200, 409, or 500 with an empty body (`:26-34`). Every two hours a processor checks the variant in BigCommerce and the SKU in Randem Retail, the in-store stock system, and queues a message when stock returns. A sender Lambda then asks Bloomreach Engage, our email platform, to send the transactional email (`src/bloomreach/BloomreachEngagementAPI.ts:29-49`).

Each of those calls goes through axios with a JSON body or no body. A search of the function's `src` and `test` folders for `FormData`, `form-data`, `multipart`, `postForm`, `toFormData`, and `Math.random` finds nothing. The shopper's four values only ever travel as JSON values, so they never become a multipart field name, a filename, or a field next to a predictable boundary. form-data is loaded into memory because axios's Node build imports it at start-up (`dist/node/axios.cjs:4`), but its multipart code never runs. We read the axios 1.6.4 package itself, whose integrity hash matches our lockfile entry. axios passes a request to form-data in only two cases. The first is when the body is already a FormData object (`dist/node/axios.cjs:2766` and `:2776`). The second is when the request's Content-Type says `multipart/form-data`, or the body is a browser file list (`:1486`). Back-in-stock creates its three axios clients with only a timeout (`BigCommerceAPI.ts:37-39`, `BloomreachEngagementAPI.ts:16-18`, `randemRetailAPI.ts:15-17`). It sends plain objects with no Content-Type or with `application/json`, and it never calls `postForm`. Neither case can happen, so axios never asks form-data to build a body.

```mermaid
flowchart TD
    Shopper["Shopper on a BigCommerce storefront"] --> Reg["POST /back-in-stock<br/>backInStockRegistrationHandler.ts:14-34"]
    Reg --> Dynamo["DynamoDB registration (no outbound HTTP)"]
    Cron["Processor, every two hours"] --> BC["BigCommerce and Randem Retail<br/>axios JSON GET and POST"]
    SQS["SQS back-in-stock message"] --> Sender["Sender Lambda"] --> BRE["Bloomreach Engage<br/>axios JSON POST, BloomreachEngagementAPI.ts:29-49"]
    BC -.-> FD["form-data 4.0.0 loaded by axios,<br/>multipart functions never called"]
    BRE -.-> FD
```

### 1.3 Runtime and Dependency Inventory

| Repository | Runtime source (`Dockerfile*`, SAM `template.yaml` `Runtime`, workflow `node-version`, `engines`) | Dependency source (`package.json` `dependencies` / `resolutions`, `yarn.lock`, `package-lock.json`) | Resolved version | Affected? |
| :--- | :--- | :--- | :--- | :--- |
| `brompton-vsf` | Not in scope for this scan unit | Not checked | Not checked | Unknown |
| `brompton-cornerstone` | Not in scope for this scan unit | Not checked | Not checked | Unknown |
| `brompton-integrations` (back-in-stock) | `backinstock/template.yaml:139,191,247` `nodejs22.x`; `engines` `node >=22.0.0`; no `setup-node` in the back-in-stock workflows; no Dockerfile | `package.json` `axios ^1.6.4`; `package-lock.json` (lockfileVersion 2) axios 1.6.4 requires `form-data ^4.0.0` at `:4358` and `:13954` | form-data `4.0.0` at `:5912-5924` and `:14987-14996`, shipped in `BackInStockNodeModulesLayer` | Yes (installed), but the vulnerable code is not reached |
| `brompton-integrations` (six other functions) | Not traced | `indexing/functions/product-update`, `seo/functions/href-langs`, `sync/functions/order-sync`, and `verification/functions/verification` lock 4.0.0; `transactionalemails/functions/transactional-emails` locks 4.0.1; `inventory/functions/product-change` locks 4.0.5 | Below 4.0.6 | Unknown, outside SEC-1 |

---

## 2. How to Defend This Exposure Assessment

### 2.1 Your 30-Second Exposure Pitch
- **Point 1 (Where we are exposed)**: form-data 4.0.0 is installed in the back-in-stock Lambda layer because axios needs it. Back-in-stock only sends JSON, so the multipart code that both advisories describe never runs.
- **Point 2 (Severity vs. Priority, kept separate)**: Severity = LOW because no shopper input reaches a multipart body, even though the advisories rate themselves CRITICAL and HIGH. Priority = P3 because nothing is urgent, but the fix costs one lockfile refresh and removes a CRITICAL line from every future scan.
- **Point 3 (Remediation and blockers)**: Running `npm update form-data` in the function folder moves both lockfile entries to 4.0.6 without changing axios or `package.json`. The only unchecked prerequisite is that our npm mirror serves 4.0.6.

### 2.2 Why This Remediation Is the Smallest Safe Change
- **What we reuse**: axios's existing `^4.0.0` range already accepts 4.0.6, so npm can move the version without an `overrides` block or an axios upgrade.
- **Alternative we rejected & why**: Waiting for SEC-2's axios upgrade would tie a change with no behaviour risk to an untriaged jump of ten minor versions. An `overrides` pin would outlive its purpose in `package.json`.
- **System invariants protected**: Every outbound request stays JSON. axios stays at 1.6.4 until SEC-2. The Lambda layer still takes its versions only from the lockfile.

### 2.3 Likely Questions from Security, Delivery, or the Tech Lead & Your Ready Answers
1. **Q: *"The scanner says P0 and one CVE is CRITICAL. Are we actually exposed?"***
   - **Your Answer**: *"The package is installed, but the vulnerable code is not reachable. Both CVEs need us to build a multipart request with attacker input. Back-in-stock sends only JSON to BigCommerce, Randem Retail, and Bloomreach, and a search of its source finds no FormData or multipart use. The shopper's email and product IDs only travel as JSON values."*
2. **Q: *"How urgent is this and what does it cost?"***
   - **Your Answer**: *"It is P3 and 1 SP. The edit is a lockfile refresh. Most of the time goes on a dev deploy and checking that registration, the stock check, and the email still work, because the unit tests mock axios."*
3. **Q: *"Why not fold it into SEC-2, which upgrades axios in the same file?"***
   - **Your Answer**: *"We can, and that is the tech lead's call. By default we ship SEC-1 alone, because it has no behaviour change and SEC-2 has not been triaged. SEC-2 then has to keep form-data at 4.0.6 when it rebases, and that rule is recorded as contract C1 in SEC-1's spec."*

---

## 3. Exposure & Remediation Matrix

> **Epistemic Separation Rule**:
> - **Advisory Claim**: Literal advisory wording.
> - **Codebase Reality**: Verified runtime, dependency, and call path at `origin/dev` `a09f3b2b`.
> - **Remediation / Fallback**: Provisional until the verification step passes.

| # | Repository / Component | Advisory Claim | Codebase Reality (runtime, dependency, path) | Exposure & Confidence | Remediation / Fallback | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **SEC1** | `brompton-integrations` back-in-stock | CVE-2025-7783: form-data uses an unsafe random function to choose the multipart boundary (CRITICAL, fixed 4.0.4) | form-data 4.0.0 at `package-lock.json:5912-5924`; no multipart or `Math.random` in `src` or `test`; registration responses are empty (`backInStockRegistrationHandler.ts:26-34`) | Installed, not reachable. HIGH | `npm update form-data` to 4.0.6 | `GREEN` |
| **SEC2** | `brompton-integrations` back-in-stock | CVE-2026-12143: CRLF injection through unescaped multipart field names and filenames (HIGH, fixed 4.0.6) | Shopper input (`backInStockRegistrationHandler.ts:14-17`) travels only as JSON values; every axios call sends JSON (`BloomreachEngagementAPI.ts:29-49`) | Installed, not reachable. HIGH | Same refresh to 4.0.6 | `GREEN` |
| **SEC3** | `backinstock/functions/back-in-stock/package-lock.json` | Fixed in 4.0.6 | axios 1.6.4 requires `form-data ^4.0.0` (`:4358`, `:13954`), which allows 4.0.6 without touching `package.json` | Not applicable | Lockfile-only refresh of both entries | `GREEN` |
| **SEC4** | npm mirror `registrynpm.storefrontcloud.io` | Not applicable | Every `resolved` URL in the lockfile points at the mirror; no `.npmrc` is committed | Not checked | `npm view form-data@4.0.6 version --registry https://registrynpm.storefrontcloud.io`; if it is missing, wait for the mirror or get platform sign-off for the public registry | `RED` |

---

## 4. 3-Bucket Exposure Triage Summary

### Bucket A: Confirmed in Code (Not Exposed, or Exposed with a Clear Fix)
- **CVE-2025-7783 is not reachable**: Back-in-stock never builds a multipart body, so the predictable boundary is never used. The source has no `Math.random`, and the registration endpoint returns empty bodies (`backInStockRegistrationHandler.ts:26-34` @ `a09f3b2b`).
- **CVE-2026-12143 is not reachable**: The shopper's four values go to DynamoDB and to Bloomreach only as JSON values (`backInStockRegistrationHandler.ts:14-17`, `BloomreachEngagementAPI.ts:29-49` @ `a09f3b2b`), so none can become a multipart field name.
- **The fix is a lockfile refresh**: axios's `^4.0.0` range (`package-lock.json:4358` and `:13954` @ `a09f3b2b`) already accepts 4.0.6.
- **Order against SEC-2 is an engineering choice**: Both tickets edit the same lockfile. SEC-1 ships alone by default, and contract C1 tells SEC-2 to keep form-data at 4.0.6 or later. The tech lead may merge both into one PR instead.

### Bucket B: Missing Access or Evidence (Escalated in `po-questions.md`)
- **Mirror availability**: We have not checked whether `registrynpm.storefrontcloud.io` serves form-data 4.0.6. The developer checks it before the refresh. If it is missing, the ticket waits for the mirror to sync, and a switch to the public registry needs platform sign-off. This is an engineering check, so `po-questions.md` asks nothing.
- **Six other lockfiles**: Six other functions in `brompton-integrations` lock form-data below 4.0.6, and the scan index has no fix unit for them. Each needs the same multipart search before anyone rates it. `transactionalemails` locks 4.0.1, and its source has not been searched, so check it first. These lockfiles are outside SEC-1.

### Bucket C: Priority or Risk-Acceptance Decisions Needed (Escalated in `po-questions.md`)
- None

---

## 5. Verification Steps
1. **Mirror check (developer, before the refresh)**: `npm view form-data@4.0.6 version --registry https://registrynpm.storefrontcloud.io` prints `4.0.6`. If it does not, the refresh waits.
2. **Lockfile check (developer)**: In `backinstock/functions/back-in-stock`, `npm update form-data` followed by `npm ls form-data` prints `form-data@4.0.6` under `axios@1.6.4`, and `git diff` touches only `package-lock.json`.
3. **Unit tests and build (developer)**: `npm test` passes with the same count as on `dev`, and `npm run build` succeeds.
4. **Scan (developer)**: `sec-baseline scan --only npm-audit,osv,trivy --target brompton-integrations` lists `SB-0302f3c5613f` and `SB-b51daf34466d` as fixed.
5. **Dev smoke (QA or developer, after the merge workflow deploys)**: A registration returns 200, a duplicate returns 409, the integration tests pass in the merge workflow, and a restocked test variant still sends the Bloomreach email. CloudWatch shows no module-load errors for the three Lambdas.
