# `SEC-1` — 9-Point AI-Agent Technical Spec (`agent-tech-spec.md`)

> **Audience**: AI agents (`/implement-ticket`, `/senior-review`) and developers who need exact file paths, line ranges, interfaces, and Red-Green verifier steps.
> **Not for Jira paste**: The Jira field copy lives in `jira-tech-analysis.md`.
> **Model Fit**: Tier Standard (single repository, lockfile-only change, no checkout or payment code).

---

## 1. Executive Summary
- **Ticket**: `SEC-1` — Upgrade form-data to 4.0.6 in back-in-stock
- **Target Repository**: `brompton-integrations`
- **Verified Against**: branch `dev` @ commit `a09f3b2b` (local `HEAD` equals `origin/dev`, fetched 2026-11-09)
- **Dev Total SPs**: `1.0` · **Complexity Tier**: `S`
- **Specification Basis**: Final Agreed Requirements (the sec-baseline acceptance criteria for fix unit `dep:form-data:backinstock`; no Product decision is involved)
- **One-sentence outcome**: The back-in-stock Lambdas ship form-data 4.0.6 in their node-modules layer, so the scan stops reporting `SB-0302f3c5613f` and `SB-b51daf34466d` and no request, email, or stock check changes behaviour.

**Symptom → probable cause → fix target.** The company scan (run `20261108T164050Z`) reports form-data 4.0.0 in `backinstock/functions/back-in-stock/package-lock.json`. The version is old because the lockfile was resolved when 4.0.0 was the newest 4.x release, and nothing has refreshed it since. axios 1.6.4 asks for `^4.0.0`, which already accepts 4.0.6. The fix is a lockfile refresh in that one function folder. Exposure is low: the function never builds a multipart body, so neither vulnerable code path runs (Section 8).

---

## 2. System Invariants & Cross-System Contracts

1. **Every outbound back-in-stock request stays JSON.** BigCommerce REST and GraphQL calls, the Randem Retail stock lookup, and the Bloomreach Engage transactional email all send plain objects or no body. A form-data refresh must not change any request shape.
   - Evidence: `brompton-integrations` @ `a09f3b2b` — `backinstock/functions/back-in-stock/src/bloomreach/BloomreachEngagementAPI.ts:29-49`, `src/bigcommerce/BigCommerceAPI.ts:177-192` and `:225-245`, `src/randemretail/randemRetailAPI.ts:28-42`
2. **axios stays at 1.6.4 in this ticket.** The axios upgrade is SEC-2's fix unit. SEC-1 changes only the form-data entries, so the two reviews stay separate.
   - Evidence: `brompton-integrations` @ `a09f3b2b` — `backinstock/functions/back-in-stock/package.json` (`"axios": "^1.6.4"`), `package-lock.json:4351-4360`
3. **Production node_modules ship in the `BackInStockNodeModulesLayer`.** The layer is built by `npm i --production --ignore-scripts` from the lockfile, so the lockfile is the only file that decides which form-data version reaches Lambda.
   - Evidence: `brompton-integrations` @ `a09f3b2b` — `backinstock/template.yaml:296-304`, `backinstock/functions/back-in-stock/package.json:22-23`
4. **The registration endpoint returns empty bodies.** `POST /back-in-stock` answers 200, 409, or 500 with `body: ''`, so no server-side random value reaches the shopper.
   - Evidence: `brompton-integrations` @ `a09f3b2b` — `backinstock/functions/back-in-stock/src/functions/backInStockRegistrationHandler.ts:26-34`

---

## 3. Implementation Approach (Ponytail Minimalism Ladder)

| Rung | Finding |
| :--- | :--- |
| 1. History & Sibling Check | SEC-2 upgrades axios in the same lockfile. SEC-1 provides the form-data floor that SEC-2 must keep (contract C1 below). No ADR covers dependency refreshes. |
| 2. Wiki → Graph → Code | `.wiki/domain/back-in-stock.md` was filed during this triage. The lockfile and source were opened at `a09f3b2b`. |
| 3. Existing Composable / Service | Not applicable. No application code changes. |
| 4. Platform Native | npm resolves transitive versions inside the parent's range. `npm update form-data` moves the nested entry without touching `package.json`. |
| 5. Installed Package | axios's existing `^4.0.0` range already allows 4.0.6, so no `overrides` block and no new dependency is needed. |
| 6. Minimal Extension | Not needed. |
| 7. New Logic (only if needed) | None. |

**Chosen approach**: The lockfile was resolved when form-data 4.0.0 was current. axios's range never forced a newer copy, so every build since has installed the vulnerable version into the Lambda layer. Refreshing the two form-data entries in `package-lock.json` (the v2 `packages` entry and the legacy `dependencies` entry) makes the next `sam build` ship 4.0.6. The function's JSON requests do not use form-data, so the shopper's registration, the two-hourly stock check, and the back-in-stock email behave the same.

```bash
cd backinstock/functions/back-in-stock
npm update form-data
npm ls form-data
```

---

## 4. Exact Files to Modify & Create

### Modify
| File | Change | Preserve |
| :--- | :--- | :--- |
| `` `backinstock/functions/back-in-stock/package-lock.json` `` | Move `node_modules/form-data` (`:5912-5924`) and the legacy `form-data` entry (`:14987-14996`) from 4.0.0 to 4.0.6, with the new `resolved` and `integrity` values npm writes. Accept any sub-dependency entries 4.0.6 needs that npm adds alongside it. | The axios 1.6.4 entries (`:4351-4360`, `:13948-13957`), every other package version, and `lockfileVersion: 2` (`:4`). |

Current entry at `origin/dev` (`package-lock.json:5912-5924`):

```json
"node_modules/form-data": {
  "version": "4.0.0",
  "resolved": "https://registrynpm.storefrontcloud.io/form-data/-/form-data-4.0.0.tgz",
  "integrity": "sha512-ETEklSGi5t0QMZuiXoA/Q6vcnxcLQP5vdugSpuAyi6SVGi2clPPp+xgEhuMaHC+zGgn31Kd235W35f7Hykkaww==",
  "license": "MIT",
  "dependencies": {
    "asynckit": "^0.4.0",
    "combined-stream": "^1.0.8",
    "mime-types": "^2.1.12"
  },
  "engines": {
    "node": ">= 6"
  }
}
```

### Leave these files unchanged
`backinstock/functions/back-in-stock/package.json`, `backinstock/template.yaml`, everything under `backinstock/functions/back-in-stock/src/`, and the six other function lockfiles that also pin form-data below 4.0.6 (`indexing/functions/product-update`, `inventory/functions/product-change`, `seo/functions/href-langs`, `sync/functions/order-sync`, `transactionalemails/functions/transactional-emails`, `verification/functions/verification`). Those six are separate scan units.

### Key contracts (interfaces, `ssrRef` keys, env mappings)
- `axios` `^1.6.4` → `form-data` `^4.0.0` — `backinstock/functions/back-in-stock/package-lock.json:4358` and `:13954`

### Cross-story contracts

| ID | Provides | Consumers | Contract |
| :--- | :--- | :--- | :--- |
| C1 | form-data 4.0.6 or later resolved in `backinstock/functions/back-in-stock/package-lock.json` | SEC-2 | After SEC-1 merges, every later change to this lockfile, including SEC-2's axios upgrade, must keep `npm ls form-data` at 4.0.6 or later. A rebase that takes the old lockfile side brings back findings `SB-0302f3c5613f` and `SB-b51daf34466d`. |

---

## 5. Technical Blockers & Story Dependencies
| Item | Status | Impact |
| :--- | :--- | :--- |
| SEC-2 (axios 1.6.4 → 1.16.0 in the same lockfile) | Open, not yet triaged | Does not block SEC-1. Whichever ticket merges second rebases the lockfile and must keep contract C1. |
| form-data 4.0.6 available from the mirror `registrynpm.storefrontcloud.io` | Not checked | Every `resolved` URL in this lockfile points at that mirror, and no `.npmrc` is committed. If the mirror lacks 4.0.6, the refresh waits for it to sync. Switching this lockfile to the public registry needs platform sign-off first. If CI cannot fetch a new `resolved` URL, the push workflow's `npm install` fails before any deploy. |
| Ship alone or with SEC-2 | **Open choice** | The tech lead confirms. Option A: SEC-1 merges alone, and SEC-2 rebases the lockfile and keeps contract C1. Option B: one PR upgrades axios and confirms form-data 4.0.6, saving one build and one smoke. Assume Option A if nobody replies, because SEC-2's ten-minor axios jump is untriaged and should not delay a refresh with no behaviour change. |
| Integration tests run only on `dev` in CI | Known | The unit tests mock axios, so only the merge workflow's integration run and the dev smoke exercise the real HTTP adapter (Section 9). |

---

## 6. Blast Radius & 11 Storefronts
- **Shared callers**: none in application code. The lockfile is scoped to the back-in-stock function folder. The three Lambdas (registration, the two-hourly processor, and the SQS sender) load the same node-modules layer.
- **Locking tests**: the 17 unit specs under `backinstock/functions/back-in-stock/test/unit/`, including the four HTTP-client specs (`bigcommerce/BigCommerceAPI.test.ts`, `bloomreach/BloomreachEngagementAPI.test.ts`, `randemretail/randemRetailAPI.test.ts`, `servererror/handleServerError.test.ts`). They use `jest.mock('axios')`, so they prove the build compiles, not that the adapter still works.
- **11 storefronts**: The back-in-stock service is shared by every BigCommerce channel that offers the notify-me form. The change is the same everywhere because no market-specific code or config is touched. The `channelId` in the registration body selects the channel, and that logic does not change.
- **Env mapping trap**: none. No environment variable is read or added.

---

## 7. CMS / Env / Config Dependencies
| Dependency | Owner action | Fallback if missing |
| :--- | :--- | :--- |
| The mirror `registrynpm.storefrontcloud.io` serving form-data 4.0.6 | The developer runs `npm view form-data@4.0.6 version --registry https://registrynpm.storefrontcloud.io` before refreshing the lockfile. | Wait for the mirror to sync, or get platform sign-off before resolving from the public registry. |

---

## 8. Security / PII / GDPR
- **Advisory claims**: CVE-2025-7783 / GHSA-fjxv-7rqg-78g4 (CRITICAL; fixed 4.0.4) says form-data picks multipart boundaries with `Math.random()`, so an attacker who can observe other random values and control a field value can guess the boundary and inject parts. CVE-2026-12143 / GHSA-hmw2-7cc7-3qxx (HIGH; fixed 4.0.6) says field names and filenames are written into multipart headers without escaping CR and LF, so an attacker who controls a name can override fields. Neither is on the CISA KEV list. The EPSS scores are 0.0181 and 0.00669.
- **Exposure at `a09f3b2b`**: A `git grep` for `FormData|form-data|multipart|postForm|Math.random|toFormData` over the function's `src` and `test` folders returns nothing. Every axios call sends JSON (Section 2, invariant 1). The shopper controls `emailAddress`, `productId`, `variantId`, and `channelId` (`backInStockRegistrationHandler.ts:14-17`), and these travel only as JSON values. form-data is loaded because axios's Node build imports it (`dist/node/axios.cjs:4`), but its multipart functions are never called. This was confirmed by reading the axios 1.6.4 package downloaded with `npm pack` (its integrity hash equals the lockfile's axios entry at `package-lock.json:4351-4360`). In that package, axios builds or sends a form-data body only when the body is already FormData (`dist/node/axios.cjs:2766`, `:2776`), or when the Content-Type contains `multipart/form-data` or the body is a FileList (`:1486`). Back-in-stock's three `axios.create` calls set only `timeout` (`BigCommerceAPI.ts:37-39`, `BloomreachEngagementAPI.ts:16-18`, `randemRetailAPI.ts:15-17`), every body is a plain object or absent, and the only explicit Content-Type is `application/json`.
- **PII touched?** No. The shopper's email address is read and stored exactly as today.
- **Analytics**: Not applicable, because the change is in a server-side Lambda.
- **Cookies / consent**: Not applicable.
- **Secrets**: No credentials change. The Bloomreach basic-auth header (`BloomreachEngagementAPI.ts:30-40`) is untouched.

---

## 9. Verifier Loop, Locking Tests & QA Smoke Plan

### Red-Green Verifier Loop (`/implement-ticket`)
A dependency refresh has no behavioural acceptance criterion to write a failing unit test against. The scanner plays the Red and Green roles instead.
1. **Baseline Green**: In `backinstock/functions/back-in-stock`, run `npm ci` and `npm test` on `dev` and record the pass count.
2. **Red**: Run `sec-baseline scan --only npm-audit,osv,trivy --target brompton-integrations` and confirm `SB-0302f3c5613f` and `SB-b51daf34466d` are reported.
3. **Green**: Run `npm update form-data`, confirm `npm ls form-data` prints `form-data@4.0.6` under `axios@1.6.4`, then rerun `npm test` (same pass count) and `npm run build`. Rerun the same scan and confirm both findings are fixed.
4. **Regression**: Confirm `git diff` touches only `package-lock.json`, and that the only version change in it is form-data (plus any sub-dependency entries npm adds for it).

### Unit test cases to add or update

No unit test is added. The existing specs mock axios, so a form-data change cannot fail them. The checks below take their place.

| Spec file | Scenario and exact input | Oracle | Target mutant killed |
| :--- | :--- | :--- | :--- |
| `` `sec-baseline scan --only npm-audit,osv,trivy` `` | Scan of `brompton-integrations` after the refresh | `SB-0302f3c5613f` and `SB-b51daf34466d` are listed as fixed (sec-baseline acceptance criteria) | Reverting the `node_modules/form-data` version to 4.0.0 brings both findings back |
| `` `npm ls form-data` `` | Run in `backinstock/functions/back-in-stock` | `form-data@4.0.6` under `axios@1.6.4` | Leaving the legacy `dependencies` entry at 4.0.0 makes `npm ci` report a mismatch |
| `` `test-integration/functions/*.test.ts` `` (`npm run integ-test`) | The merge workflow's run on dev, with nock-mocked BigCommerce, Randem Retail, and Bloomreach responses | All three specs pass, as they do on `dev` today | A form-data version that breaks axios's Node adapter fails every outbound call |

### QA smoke (human)
- [ ] Happy path: on dev, register for a back-in-stock alert on an out-of-stock variant and confirm `POST /back-in-stock` returns 200, then a duplicate registration returns 409.
- [ ] Negative / edge: after the next processor run (every two hours), or by invoking the processor Lambda, confirm a restocked test variant sends the Bloomreach Engage email and the DynamoDB item is deleted.
- [ ] Untouched regression: CloudWatch logs for the three Lambdas show no new axios or module-load errors after deploy.

### Postman (if API/payload changes)
- Not applicable. No endpoint or payload changes.

---

## How to Defend This in Refinement
- **Why this approach**: axios already accepts form-data 4.0.6, so refreshing the lockfile is the smallest change that clears both findings. It touches one generated file and no source.
- **Alternatives rejected**: An `overrides` block would pin a version npm already picks, and it would stay in `package.json` long after it is needed. Folding the fix into SEC-2's axios upgrade would put a one-line refresh behind a minor-version upgrade with 13 findings and its own regression risk.
- **Invariants protected**: Requests stay JSON (§2.1), axios stays at 1.6.4 until SEC-2 (§2.2), and the Lambda layer picks up the new version only through the lockfile (§2.3).
