# Node.js Runtime Versions & Brotli Decode Paths (`runtime-versions.md`)

- **Scope**: `brompton-vsf`, `brompton-cornerstone`, `brompton-integrations`, AWS Lambda managed runtimes, Alokai (Vue Storefront Cloud) Docker builds
- **Last Verified**: `2026-10-23` against `brompton-vsf` `dev` @ `0a068e28` (full `0a068e281f008dd6860dc5165d2b8417fcaded02`), `brompton-cornerstone` `dev` @ `7c4cd041` (full `7c4cd04170eba6e7db7ad6fe5cd4e079725409b7`), `brompton-integrations` `dev` @ `edfdf56` (full `edfdf56bea8f68c7b3d14a43c5052f56c5fe42aa`)
- **Raised by**: CVE-2026-111497 (Node.js Brotli decoder out-of-bounds write, CSA AL-2026-154). Exposure brief: `.scratch/work/SEC-CVE-2026-111497/brief.md`.

This page records the Node line each deployed component runs, and every place that decodes compressed HTTP data. When a Node.js security release comes out, read this page first. The deployed runtimes were not read from AWS or Alokai. Everything here comes from repository config and library source.

---

## Invariant 1: Which Node line each component runs

| Component | Node line | Set in | Patching |
| :--- | :--- | :--- | :--- |
| Storefront server (Nuxt 2 SSR) | 18 | `brompton-vsf/.vuestorefrontcloud/docker/Dockerfile:1` (`FROM node:18`) | None. Node 18 is end-of-life. A floating `node:18` tag rebuilds to 18.20.8 at best. |
| Server middleware (`node middleware.js`) | 18 | `brompton-vsf/.vuestorefrontcloud/docker/api.Dockerfile:1` (`FROM node:18`) | None. |
| vsf CI (deploy, Jest, ESLint, middleware tests, Lighthouse, three Playwright workflows) | 18 | `brompton-vsf/.github/workflows/*.yml` `node-version: 18`. `package.json:5-7` `engines` `>=16.x`. | None. |
| `seo` Lambdas (four scheduled hreflang and sitemap generators, `CodeUri: functions/href-langs/dist`) | `nodejs18.x` | `brompton-integrations/seo/template.yaml:62,119,176,235` | None. AWS deprecated `nodejs18.x` on 1 Sep 2025. |
| `indexing` Lambdas (`ProductUpdateFunction`, `InventoryUpdateFunction`, `ScheduledProductSyncFunction`, `OutOfStockFunction`, `ProductDocumentLoader`, `InventoryDocumentLoader`, `CodeUri: functions/product-update/dist`) | `nodejs18.x` | `brompton-integrations/indexing/template.yaml:209,272,332,394,460,518` | None. |
| `inventory`, `verification`, `transactionalemails`, `testride`, `sync`, `backinstock` Lambdas | `nodejs22.x` | each stack's `template.yaml` | AWS Auto runtime updates. No template sets `RuntimeManagementConfig`. |
| `redirect` | CloudFront Function `cloudfront-js-1.0` | `brompton-integrations/terraform/dev/cloudfront/terraform.tfstate:181` | Not Node. |
| Cornerstone theme CI (Stencil CLI `7.1.0`, webpack 5) | 16 | `brompton-cornerstone/.github/workflows/pull_request_review.yml:18`, `pull_request_push_bigcommerce.yml:57` | None, but customers never run it, because BigCommerce hosts the theme. |
| Local developer machine (checked once) | 18.20.8, Brotli `1.1.0` | `node -p process.versions.brotli` | Not managed. |

- **Implication for tickets**: A Node security release that names only supported lines (22, 24, 26) still affects every Node 18 and Node 16 row above, because the Node.js project treats end-of-life lines as always affected. A runtime upgrade is the only fix for those rows. The SAM templates use `nodejs22.x` in six stacks, so that is the pattern for the remaining two.

---

## Invariant 2: Where compressed HTTP data is decoded

- **Inbound customer request bodies are never Brotli-decoded.** `brompton-vsf/package.json:111` pins `body-parser` to `1.20.3` through `resolutions`, and that version's `lib/read.js` handles only `deflate`, `gzip` and `identity`. Lambda handlers parse `event.body` as JSON. None of the three repositories calls `zlib` directly outside lockfiles.
- **Storefront server axios has no Brotli path.** `brompton-vsf/package.json:112` pins `axios` to `0.28.0` through `resolutions`, and that version's HTTP adapter has no `br` branch.
- **Two storefront calls can decode Brotli.** `integrations/src/auth/loginService.ts:7,180` calls `node-fetch` for the BigCommerce SSO login link. The yarn lockfile has `node-fetch` 2.7.0 and 3.3.2, and both decode `br` (`src/index.js:337` in 2.7.0, `:353-354` in 3.3.2), although 2.7.0 asks only for `gzip,deflate`. Separately, `middleware.config.js:52` sends `headers: { 'Accept-Encoding': '*' }` on the BigCommerce SDK. The SDK's HTTP client is not visible because `@vsf-enterprise/bigcommerce-api` comes from a private registry.
- **Every Lambda decodes Brotli from partners.** Lambda lockfiles resolve axios `1.6.4` to `1.13.2`. axios 1.x sends `Accept-Encoding: gzip, compress, deflate, br` and pipes `br` through `zlib.createBrotliDecompress` (axios `v1.6.4` `lib/adapters/http.js:38,395-396,508-510`). On Node 18, the `indexing` functions call BigCommerce, Randem Retail and Algolia, and the `seo` functions call BigCommerce, the Bloomreach Delivery API and S3.
- **Implication for tickets**: A decoder bug in Node reaches our code through partner responses, not through customer requests. Narrowing `Accept-Encoding` reduces the requests that invite Brotli, but it fixes nothing, because both `node-fetch` versions decode `br` that the server sends unasked.

---

## Invariant 3: No automated dependency or runtime scanning
- No repository has `.github/dependabot.yml`, Renovate, Snyk, CodeQL or an `npm audit` / `yarn audit` step. `brompton-vsf/zap/zap.conf` is an OWASP ZAP baseline rules file, and no workflow runs it.
- GitHub organisation-level Dependabot alerts were not checked.
- **Implication for tickets**: Runtime and dependency CVEs reach us through public advisories. A Node or library security release needs a manual scout against this page.
