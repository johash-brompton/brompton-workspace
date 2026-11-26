# Alokai self-hosting: revalidation (28 Oct 2026)

Scope: re-check the Jan 2026 plan (shared chat) against (1) current Alokai licensing/announcements, (2) the current source of `brompton-vsf`, `brompton-integrations`, `brompton-cornerstone`, and (3) an Azure target.

> Not legal advice. Several conclusions below hinge on the signed Alokai agreement, which needs a legal read before work starts.

---

## TL;DR

| Jan 2026 conclusion | Status now | Why |
|---|---|---|
| Only `@vsf-enterprise/bigcommerce-api` is enterprise; "your frontend code is yours" | **Wrong / incomplete** | The storefront app itself was bootstrapped from the **enterprise theme** `@vsf-enterprise/bigcommerce-theme` (`brompton-vsf/package.json` → `"license": "VSFEL"`, `LICENSE` = VSFEL). 191 of the 277 code files from the Oct 2022 import (`git 605ac5cc`, 399 files) are still in the repo (~18% of today's ~1,036 code files), e.g. `components/vue-storefront/*`. |
| Swap one `location:` line in `middleware.config.js`, zero frontend changes | **Mostly right for runtime, wrong for compile-time** | Frontend uses a *custom* `$bigcommerce` axios proxy (`plugins/bigcommerce/index.ts`), not Alokai composables — good. But ~66 non-test files import **types, enums and cookie constants** from the VSFEL package (≈70 types, 12 enums, `COOKIE_KEY_CART_ID`, `COOKIE_KEY_CUSTOMER_DATA`), and 11 custom integrations use `context.client.v2/v3` that the VSFEL package creates. |
| 30 SDK methods + 22 custom | **Confirmed (29 + 25)** | 54 distinct `$bigcommerce.api.*` methods called: **29 stock VSFEL methods** to rewrite, **25 custom** via `extendApiMethods` (already yours). Original audit script was empty because it grepped `sdk.bigcommerce`. |
| Package ≈ 3.5–4k LOC | **Underestimated** | Compiled JS of `@vsf-enterprise/bigcommerce-api` 6.1.1 ≈ 11k lines (incl. generated code). Only the 29 used methods matter. |
| Middleware moved to BSD-3; add `@alokai/middleware` attribution | **Doesn't apply to you** | You use `@vue-storefront/middleware` **4.2.0 – MIT**. BSD-3 starts at 5.4.0. Alokai FAQ: *"Projects already in production under the old license can continue to operate under the original terms."* |
| Nuxt 2 / Vue 2 "security updates until Dec 2026" | **Wrong** | Nuxt 2 EOL **30 Jun 2024**, Vue 2 EOL **31 Dec 2023**. No upstream patches for 2+ years (paid option: HeroDevs NES). |
| Azure ≈ $75/month | **Unrealistic for prod** | Single small instances without WAF/zone redundancy/slots. Realistic prod is several hundred £/month (see §5) — still a fraction of £32k/yr. |
| Cancel Alokai 1 Apr 2026 | **Missed** | Now in the Apr 2026–Mar 2027 term (£32k). Next decision point is the **renewal/notice date before 31 Mar 2027** — check the notice period now. |

**Recommendation:** proceed with self-hosting, but as a two-track plan (§4): a **clean-room BFF + Azure infra** that removes every VSFEL *package* dependency before the contract ends, plus a **legal decision on the theme-derived frontend code**, which decides whether you patch Nuxt 2 or fold those files into a Nuxt 3/4 migration.

---

## 1. Alokai licensing – current facts (verified 28 Oct 2026)

- **Sep 2024 announcement** ([alokai.com/news/alokai-licensing-and-open-source-changes](https://alokai.com/news/alokai-licensing-and-open-source-changes)): middleware, SDK and Nuxt/Next SDK wrappers MIT → BSD-3; the Nuxt/Next storefront boilerplates are no longer public; Storefront UI stays open source. In-production projects stay on the original terms.
- **Feb 2026:** `github.com/vuestorefront/vue-storefront` was emptied to a README ("remove all code, keep README only"). Old tags are still there, e.g. `@vue-storefront/middleware@4.x`. No announcement found.
- **The new Alokai stack isn't self-hostable without enterprise access:** `@vue-storefront/nuxt` 13.x / `next` 10.x (MIT, Oct 2026) depend on `@alokai/connect`, which is **not on public npm** (404). There is no fully open current Alokai stack and no "community edition".
- **The VSFEL text isn't public.** The copy in `brompton-vsf/LICENSE` is an extract of the Cloud terms:
  - 2.1.2 grants use "during the term of the Agreement".
  - It also says *"The Customer shall not receive any right to the object code or source code of the Software."*
  - 2.2 says OSS SDKs are governed by their OSS licences.
- **Public package licences you depend on:**

| Package (installed) | Licence | Action |
|---|---|---|
| `@vsf-enterprise/bigcommerce-api` 6.1.1, `@vsf-enterprise/bigcommerce-types` 2.1.0 | **VSFEL (proprietary)** | Must go |
| `@vsf-enterprise/bigcommerce-theme` (the app's origin) | **VSFEL** | Legal decision (§3) |
| `@vue-storefront/middleware` 4.2.0 | MIT | Keep (pin < 5.4) |
| `@vue-storefront/nuxt`, `cache`, `http-cache` 2.8.0 | MIT | Keep or drop |
| `@vue-storefront/core` 2.8.0 | **No licence field** (repo was MIT) | Remove: small surface, removes ambiguity |
| `node-bigcommerce-fork-with-retry` 4.1.1, `graphql-request`, `node-cache` | MIT | Use directly in your own integration |
| `@storefront-ui/vue` / `nuxt` 3.x | MIT | For the Vue 3 future |
| BigCommerce **Catalyst** (Next.js) | MIT, actively maintained | Alternative long-term frontend |

---

## 2. What actually depends on Alokai (current source)

### brompton-vsf
1. **Server:** `middleware.config.js:23` → `location: '@vsf-enterprise/bigcommerce-api/server'`, with the 25 custom methods layered on via `extendApiMethods` (`:60-169`).
2. **The 29 stock methods to clean-room:**
   - Cart: `createCart`, `getCart`, `updateCart`, `deleteCart`, `addCartItems`, `updateCartItem`, `removeCartItem`
   - Wishlist: `getAllWishlists`, `createWishlist`, `deleteWishlist`, `addWishlistItems`, `removeWishlistItem`
   - Catalog/store: `getCategory`, `getCategoryTree`, `getChannel`, `getStoreMeta`, `getCurrencies`
   - Customer: `getCustomers`, `getCustomerAddress`, `createCustomerAddress`, `updateCustomerAddress`, `deleteCustomerAddress`, `updateCustomerFormFields`, `logoutCustomer`
   - Orders: `getOrders`, `getOrdersWithDetails`, `getOrderProducts`
   - Reviews: `getProductReviewCollection`, `createProductReview`
3. **Hidden behaviour to replicate** (verify from BigCommerce docs and observed HTTP traffic, not from the VSFEL source):
   - `cart_id` / `customer-data` cookies
   - channel resolution from the `x-bigcommerce-channel-id` header
   - customer-impersonation / GraphQL token handling
   - in-memory caching
   - error/status-code mapping onto `res.statusCode`
4. **`context.client.v2/v3`:** 39 uses across custom integrations. Replace by constructing `node-bigcommerce-fork-with-retry` (MIT) yourself in the new integration.
5. **Types/enums/constants** from VSFEL in ~66 app files and 34 test files. Replace with your own `types/bigcommerce` module, generated from BigCommerce's public OpenAPI/GraphQL schemas.
6. **`@vue-storefront/core`:**
   - `apiClientFactory` ×11 → switch to the export from `@vue-storefront/middleware` 4.x, which is MIT.
   - `integrationPlugin` ×11 and `onSSR` / `vsfRef` / `sharedRef` → small in-house replacements.
7. **Alokai Cloud coupling:**
   - `.github/workflows/deploy-vue-storefront-cloud.yml`: `registry.vuestorefront.cloud`, `farmer.storefrontcloud.io`.
   - The `registrynpm.storefrontcloud.io` registry is referenced in 7 more workflows, the Dockerfiles and `.npmrc`.
   - `/api/` same-host routing to the middleware.
   - The `additional-app-middleware` host check in `modules/monitor`.
   - The storefrontcloud host in `MIDDLEWARE_ALLOWED_ORIGINS`.
   - The robots fallback in `server-middleware/bot-blocker.js`.
   - The Dockerfiles use `node:18` while `engines` requires ≥22.

### brompton-integrations
AWS SAM Lambdas (eu-west-2), Terraform on AWS. **No Alokai dependency**: only old lockfiles resolved via the storefrontcloud npm proxy. Out of scope for the Alokai exit; it can stay on AWS and be migrated to Azure Functions later as a separate project.

### brompton-cornerstone
BigCommerce Stencil theme (MIT), **still live for checkout**. All other pages redirect to VSF via the `vsf-site-url` cookie. No Alokai dependency. Keep that cookie name and `HEADLESS_BASE_URL` in sync with the new hostnames.

---

## 3. The decision that gates everything: theme-derived code

The Jan plan assumed the frontend was 100% Brompton-owned. It isn't: it started as the VSFEL enterprise theme, and much of it still exists (modified). Three outcomes are possible:

| Outcome of legal / Alokai conversation | Consequence |
|---|---|
| **A.** Agreement (or written confirmation from Alokai) lets you keep and modify delivered theme code after termination | Track 1 alone gets you off Alokai on the existing Nuxt 2 app. |
| **B.** You may *not* keep it | The 191 theme-origin files must be rewritten. Doing that on Nuxt 2 (EOL) is throw-away work, so rewrite them as part of a **Nuxt 3/4 + Storefront UI v3 (MIT)** migration, or Catalyst. |
| **C.** Negotiable | Ask Alokai for a **source-licence-only / exit** term at a fraction of £32k, covering theme code, no hosting. This is often the cheapest de-risking move. |

Also confirm:
- the **notice period / auto-renewal** clause, to avoid rolling into 2027/28;
- whether running the enterprise package **off Alokai Cloud during the term**, for staging or parallel run, is permitted;
- that Alokai will **delete images in `registry.vuestorefront.cloud`**: `api.Dockerfile` bakes secrets into image ENV.

**Clean-room discipline:** the team has read the VSFEL package source. For the rewrite:
- Write the spec from BigCommerce public docs, observed request/response traffic, and your own call sites and tests.
- Have someone who hasn't studied the VSFEL source implement it, or at least record the provenance of each method.
- Don't copy VSFEL type definitions; generate them from BigCommerce schemas.

---

## 4. Revised plan

### Track 1: Exit Alokai packages and hosting (target: live before contract end, 31 Mar 2027)

| # | Work | Notes | Rough effort* |
|---|---|---|---|
| 0 | Legal / contract review, Alokai conversation, rotate leaked creds | Gating | 1–2 wks, elapsed |
| 1 | `integrations/src/bigcommerce/`: own `apiClientFactory` integration on MIT `@vue-storefront/middleware` 4.2, 29 methods, client v2/v3 wiring, cookies, channel header, cache, error mapping | Keep the existing `POST /{integration}/{method}` contract, so the frontend proxy is unchanged | 3–5 dev-wks |
| 2 | Replace VSFEL types/enums/constants (≈100 files, mostly mechanical) | Codemod and typecheck | 1–2 dev-wks |
| 3 | Drop `@vue-storefront/core` (and optionally `@vue-storefront/nuxt` / `cache`) | `useCache().addTags` is already a no-op | ~1 dev-wk |
| 4 | Azure IaC (Terraform, matching your existing tooling), CI/CD (GitHub Actions + OIDC), 3 environments | §5 | 2–3 dev-wks |
| 5 | Regression across all channels: existing Playwright suites for UK/US/DE/SG plus the remaining ones; contract tests per method (nock already in place) | | 2–3 wks |
| 6 | Cutover per storefront via DNS (canary with 1–2 channels, then the rest) | | 1–2 wks |

\*With 2–3 engineers using AI tooling, ≈ **10–14 weeks** elapsed. Today to 31 Mar 2027 is ~22 weeks, so it's achievable if started in November. The Jan estimates of "hours / 2–3 days" were not credible: the methods are the easy part, and parity testing across 11+ channels is the bulk.

### Track 2: Framework modernisation (2027)
- Nuxt 2/Vue 2 have had no security patches since 2023–24. The app also handles Adyen card tokenisation (`tokeniseCard`) and login, so this is a real risk, not a nicety.
- Target **Nuxt 3/4 + Storefront UI v3** (Vue-to-Vue; composables already use `@nuxtjs/composition-api` and Pinia, which helps). Alternative: **Catalyst** (React).
- The Track 1 BFF is framework-agnostic and carries over unchanged.
- If outcome B in §3 applies, Track 2 becomes mandatory for the theme-derived parts and should start immediately.

---

## 5. Azure target architecture

```
11+ storefront domains
        │
 Cloudflare (DNS/CDN/WAF – stated preference)  ── or ──  Azure Front Door Premium (CDN + WAF + DDoS)
        │   route /api/*  → middleware app
        │   route /*      → frontend app        (pass X-Forwarded-Host; honour s-maxage from http-cache)
        ▼
 App Service Plan (Linux, Premium v3, zone-redundant, autoscale)
  ├─ app-frontend   (Nuxt SSR container, port 3000, staging slot for blue/green)
  └─ app-middleware (Express @vue-storefront/middleware, port 8181, staging slot)
        │  SSR_MIDDLEWARE_URL over VNet integration / private endpoint
        ▼
 BigCommerce (channels) · Bloomreach · Algolia · Adyen · AWS Lambda services (unchanged)

 Shared: Azure Container Registry · Key Vault (Key Vault references + managed identity)
         Application Insights / Log Analytics (replaces Alokai monitoring) · optional Azure Managed Redis
```

**Key points**
- **Host-based channel selection** relies on `x-forwarded-host || host` (`plugins/bigcommerce/multiStorefront`). Either bind every domain to the frontend app, or have the edge forward `X-Forwarded-Host` and lock the origin to edge traffic: Front Door ID header, or Cloudflare IP allow-list / Tunnel.
- **Same-host `/api/`:** reproduce it with an edge route, or give the middleware its own hostname and set `API_BASE_URL` / `MIDDLEWARE_ALLOWED_ORIGINS`.
- **Secrets:** move everything out of Docker build args (`api.Dockerfile`) into Key Vault. Rotate all of them at cutover, because current images on Alokai's registry contain them.
- **Caching:** there is no Redis today, and the VSFEL package used in-process `node-cache`. Start with in-memory; add Azure Managed Redis only if multi-instance cache consistency matters.
- **Blue/green and rollback:** use App Service deployment slots, which replace Alokai Cloud's mechanism.
- **Ops you now own:** WAF rules, DDoS, uptime SLOs/alerts, patching base images, on-call. Alokai Cloud bundled these.
- **Indicative cost:**
  - prod ≈ **£400–900/month**: 2–3 P1v3 instances, edge/WAF, monitoring, ACR, Key Vault;
  - dev/stage ≈ £100–250/month;
  - total ≈ **£6–13k/yr vs £32k/yr**.
  - Validate in the Azure pricing calculator; Front Door Premium vs Cloudflare is the biggest swing.

---

## 6. Immediate actions

1. **Rotate the Alokai npm registry credentials.** `brompton-vsf/.npmrc` is committed to git with username and password. Purge them from history if the repo is shared beyond the team.
2. Get the signed agreement and answer the questions in §3: theme code rights, notice period, off-cloud use, image deletion.
3. Fix the audit: the correct method inventory is in §2. Replace `alokai-audit-results/` (its frequency file is empty).
4. ~~Spike: implement 3 methods behind a feature flag~~. Done, see §7. Next: run the UK suite against it on a throw-away Azure App Service to calibrate the estimates.

---

## 7. Spike results (28 Oct 2026)

**What was built.** Uncommitted, in `brompton-vsf`:
- `integrations/src/bigcommerce/` holds the clean-room `getCart`, `addCartItems` and `getCategoryTree`:
  - own axios client (`X-Auth-Token`, Management API v3);
  - per-channel category tree resolution via `GET /catalog/trees?channel_id:in=`, then `/catalog/trees/{id}/categories`;
  - in-memory tree cache (`BC_CATEGORY_TREE_TTL_SECONDS`, default 300 s, deduplicates concurrent SSR calls).
- **Feature flag `BC_INHOUSE_METHODS`** (`all` or a comma-separated list). It is spread into the existing `trading-platform-extension` in `middleware.config.js`, so each listed method overrides the enterprise one individually. Unset means no behaviour change.
- **Provenance:** written only from BigCommerce public docs and Brompton's own call sites. The VSFEL package source was not opened. See `integrations/src/bigcommerce/README.md`.
- **Tests:** `integrations/test/bigcommerce/` has 13 tests:
  - 9 integration tests through the real `@vue-storefront/middleware` server, with BigCommerce mocked by nock and network disabled;
  - 4 unit tests for the flag.
  - All pass. The full integrations suite has 541/541 tests passing.

**What it proved**
- The swap mechanism works with **zero frontend changes**. The frontend's `{ data }` destructuring is satisfied by returning BigCommerce's envelope as-is.
- Error semantics come for free. Re-throwing axios errors lets the MIT middleware pass BigCommerce's 404/422 through to the browser, which matches the frontend's `err.response?.status` checks.
- Per method, the effort is small: about 30–60 lines plus tests. This supports the 3–5 dev-week estimate for all 29 methods. The bulk of the risk is in **parity**, not code.

### Sandbox parity run (28 Oct 2026)

**Setup**
- Store: BigCommerce store "Brompton Bicycle Limited EU Sandbox 2" (`checkout-dev.brompton.com`, sandbox plan).
- Two middleware instances (enterprise vs `BC_INHOUSE_METHODS=getCart,addCartItems,getCategoryTree`) received identical requests. The responses were diffed after masking cart and line-item IDs and timestamps.
- Six throw-away guest carts were created and then deleted.

| Check | Result |
|---|---|
| `getCategoryTree` on 10 storefronts (US, SG, UK, FR, DE, ES, IT, BE, NL, JP) | **Identical**, including `meta`. Hidden categories are *not* filtered by the enterprise package either (UK has 21 of 40 hidden; both return all of them). |
| `getCart` (empty, with item, with and without `include`) on UK/US/DE | **Identical**, including `Set-Cookie` behaviour (none). |
| `addCartItems` on UK/US/DE, with the frontend's `name` field | **Identical**. `name` is passed through harmlessly. |
| Unknown cart (404) / unknown product (422) | **Same status.** Messages carry the same BigCommerce error body; only the prefix wording differs (deliberately not copied). The UI never shows these messages. |
| `getCategoryTree` on GLOBAL (no tree assigned in the sandbox) | Enterprise **500**, in-house **404**. Intentional: 404 is the correct status, and `useCategory` handles both the same way (generic catch). |

**Conclusion.** For these three methods the in-house implementation is a drop-in replacement.

**The harness is now in the repo:**
- Location: `brompton-vsf/integrations/scripts/parity/`; run it with `yarn parity:bigcommerce`.
- It refuses to run against non-sandbox stores.
- It compares error bodies with the implementation-specific prefixes stripped.
- Intentional differences are recorded in `EXPECTED_DIFFERENCES`.
- Re-run from the repo: **36/36 comparisons identical**, the GLOBAL 404 counted as expected; 6 test carts created and deleted.

**Still open**
1. **Cart ownership:** the in-house `getCart` does not check the `customer-data` cookie against `cart.customer_id`.
   - Only guest carts were compared, so the enterprise behaviour for logged-in customers' carts is still untested.
   - Re-run the harness with a logged-in sandbox customer cookie.
   - The frontend validates ownership client-side (`isCustomerCartValid`).
   - Consider a server-side check as a hardening item.
2. **E2E:** UK/DE Playwright suites with `BC_INHOUSE_METHODS=all` on dev.

**Pre-existing issue found in the working tree, not caused by the spike**
- `integrations/src/tradePlatform/*` and `integrations/src/bikeRegistration/tradePlatformService.ts` are orphaned: nothing imports them, they no longer type-check, and the new `src/auth/` replaced them.
- Because of them, `yarn build` (`ttsc --build`) fails and `test/bikeRegistration/tradePlatformService.spec.ts` fails.
- This looks like a copy-over that didn't delete removed files. Compare with the upstream repo and delete the leftovers.
- The spike was built with a temporary tsconfig that excludes those files.
