---
category: invariant
repos:
  - brompton-vsf
  - brompton-cornerstone
  - brompton-integrations
  - external
verifiedCommit:
  - brompton-vsf@0a068e28
  - brompton-cornerstone@7c4cd041
  - brompton-integrations@edfdf56
verifiedOn: 2026-11-22
status: current
tickets:
  - "[[BS-3892]]"
  - "[[SEC-CVE-2026-111497]]"
  - "[[BS-4037]]"
systems:
  - "[[Algolia]]"
  - "[[BigCommerce]]"
  - "[[Randem Retail]]"
---
# Node.js Runtime Versions & Brotli Decode Paths (`runtime-versions.md`)

- **Scope**: `brompton-vsf`, `brompton-cornerstone`, `brompton-integrations`, AWS Lambda managed runtimes, Alokai (Vue Storefront Cloud) Docker builds
- **Last Verified**: `2026-11-10` (`/wiki-lint`) for the vsf and `seo` rows only, on `brompton-vsf` `origin/dev` @ `dfd7c6d8` and `brompton-integrations` `dev` @ `a09f3b2`. Other rows: `2026-10-23` against `brompton-vsf` `dev` @ `0a068e28` (full `0a068e281f008dd6860dc5165d2b8417fcaded02`), `brompton-cornerstone` `dev` @ `7c4cd041` (full `7c4cd04170eba6e7db7ad6fe5cd4e079725409b7`), `brompton-integrations` `dev` @ `edfdf56` (full `edfdf56bea8f68c7b3d14a43c5052f56c5fe42aa`). Indexing lines and the SEO drift note were re-read on `2026-10-27` during BS-3892 refinement. Local `dev` was still `edfdf56` and was one commit behind `origin/dev`.
- **Raised by**: CVE-2026-111497 (Node.js Brotli decoder out-of-bounds write, CSA AL-2026-154). Exposure brief: `.scratch/work/SEC-CVE-2026-111497/brief.md`.

This page records the Node line each deployed component runs, and every place that decodes compressed HTTP data. When a Node.js security release comes out, read this page first. The deployed runtimes were not read from AWS or Alokai. Everything here comes from repository config and library source.

---

## Invariant 1: Which Node line each component runs

| Component | Node line | Set in | Patching |
| :--- | :--- | :--- | :--- |
| Storefront server (Nuxt 2 SSR) | 22 (`origin/dev` @ `dfd7c6d8`; was 18 on `0a068e28`) | `brompton-vsf/.vuestorefrontcloud/docker/Dockerfile:1` (`FROM node:22`) | Floating `node:22` tag picks up 22.x patches on each image rebuild. |
| Server middleware (`node middleware.js`) | 22 (was 18 on `0a068e28`) | `brompton-vsf/.vuestorefrontcloud/docker/api.Dockerfile:1` (`FROM node:22`) | As above. |
| vsf CI (deploy, Jest, ESLint, middleware tests, Lighthouse, three Playwright workflows) | 22 (was 18 on `0a068e28`) | `brompton-vsf/.github/workflows/*.yml` `node-version: 22` / `'22'`. `package.json:5-7` `engines` `>=22`. | Floating major in `setup-node`. |
| `seo` Lambdas (four scheduled hreflang and sitemap generators, `CodeUri: functions/href-langs/dist`) | `nodejs22.x` (`dev` @ `a09f3b2`, local and origin, re-read `2026-11-10`; was `nodejs18.x` on `edfdf56`) | `brompton-integrations/seo/template.yaml:62,119,176,235` (layers `:284,295`) | AWS Auto runtime updates. |
| `indexing` Lambdas (`ProductUpdateFunction`, `InventoryUpdateFunction`, `ScheduledProductSyncFunction`, `OutOfStockFunction`, `ProductDocumentLoader`, `InventoryDocumentLoader`, `CodeUri: functions/product-update/dist`) | `nodejs18.x` | `brompton-integrations/indexing/template.yaml:209,272,332,394,460,518` | None. |
| `inventory`, `verification`, `transactionalemails`, `testride`, `sync`, `backinstock` Node Lambdas | `nodejs22.x` | each stack's `template.yaml` | AWS Auto runtime updates. No template sets `RuntimeManagementConfig`. |
| `redirect` | CloudFront Function `cloudfront-js-1.0` | `brompton-integrations/terraform/dev/cloudfront/terraform.tfstate:181` | Not Node. |
| Cornerstone theme CI (Stencil CLI `7.1.0`, webpack 5) | 16 | `brompton-cornerstone/.github/workflows/pull_request_review.yml:18`, `pull_request_push_bigcommerce.yml:69` (`matrix.node: [16.x]` @ `273d9693`) | None, but customers never run it, because BigCommerce hosts the theme. |
| Local developer machine (checked once) | 18.20.8, Brotli `1.1.0` | `node -p process.versions.brotli` | Not managed. |

- **Implication for tickets**: A Node security release that names only supported lines (22, 24, 26) still affects every Node 18 and Node 16 row above (on `2026-11-10`: the `indexing` Lambdas and cornerstone theme CI), because the Node.js project treats end-of-life lines as always affected. A runtime upgrade is the only fix for those rows. The SAM templates use `nodejs22.x` in six stacks, so that is the pattern for the remaining two.
- **Checkout drift (`2026-10-27`, BS-3892)**: The table above matches local `brompton-integrations` `dev` @ `edfdf56`. `origin/dev` @ `a09f3b2` (`Moved SEO function to Node 22 (#508)`, Asitha Navaratne, 26 Oct 2026) changes only `seo/template.yaml`, `seo/functions/href-langs/package.json`, and that lockfile: four runtimes, both layer compatible runtimes, both build methods, and `engines` from `nodejs18.x` / `>=18.10.0` to `nodejs22.x` / `>=22.0.0`. Indexing is unchanged in that commit. On the local commit, `seo/template.yaml` is still `nodejs18.x`.
- **vsf Node 22 upgrade (`2026-11-10`, `/wiki-lint`)**: `brompton-vsf` `36a39ac5` (`update node version to 22 (#1806)`, 26 Oct 2026, merged by `7a58289a`) moves both Alokai Dockerfiles, every workflow `node-version`, `README.md` and `package.json` `engines` from 18 to 22. The three vsf rows above were re-read on `origin/dev` @ `dfd7c6d8`. Whether the running Alokai deployment has been rebuilt on the new image was not checked. The remaining Node 18 rows are the `indexing` Lambdas; the SEO row is 22 on `origin/dev` (note above), and cornerstone theme CI stays on 16.
- **Indexing dev deploy**: The six indexing functions are created only when `ENVIRONMENT` is not `dev` (`indexing/template.yaml:71`, condition on each function). `indexing/samconfig.toml` `[dev]` passes `ENVIRONMENT="dev"` (`:23`). `[uat]` passes `uat` (`:35`) and `[prod]` passes `prod` (`:47`). A development deploy does not create those functions. UAT is the first config that does.
- **`transactionalemails` also has a Python Lambda.** `HealthCheckFunction` is inline code on `python3.13` (`transactionalemails/template.yaml:120-135`). The order-email Lambda in that stack is `nodejs22.x` (`transactionalemails/template.yaml:265`). Re-read on `2026-10-27` during BS-3892 verification.

> [!unverified] Whether the running Alokai deployment was rebuilt on the Node 22 image (2026-11-10)
> The vsf rows above say Node 22 because the repository moved there in `36a39ac5`. Nobody read the deployed image, so re-check the Alokai deployment before telling anyone production runs Node 22.

---

## Invariant 2: Where compressed HTTP data is decoded

- **Inbound customer request bodies are never Brotli-decoded.** `brompton-vsf/package.json:111` pins `body-parser` to `1.20.3` through `resolutions`, and that version's `lib/read.js` handles only `deflate`, `gzip` and `identity`. Lambda handlers parse `event.body` as JSON. None of the three repositories calls `zlib` directly outside lockfiles.
- **Storefront server axios has no Brotli path.** `brompton-vsf/package.json:112` pins `axios` to `0.28.0` through `resolutions`, and that version's HTTP adapter has no `br` branch.
- **Two storefront calls can decode Brotli.** `integrations/src/auth/loginService.ts:7,180` calls `node-fetch` for the BigCommerce SSO login link. The yarn lockfile has `node-fetch` 2.7.0 and 3.3.2, and both decode `br` (`src/index.js:337` in 2.7.0, `:353-354` in 3.3.2), although 2.7.0 asks only for `gzip,deflate`. Separately, `middleware.config.js:52` sends `headers: { 'Accept-Encoding': '*' }` on the BigCommerce SDK. The SDK's HTTP client is not visible because `@vsf-enterprise/bigcommerce-api` comes from a private registry.
- **Partner calls that use axios 1.x can decode Brotli.** The lockfiles do not all resolve `^1.6.4` to `1.13.2`. On local `dev` @ `edfdf56`, `indexing/functions/product-update/package-lock.json:4285-4286` resolves axios to `1.6.4`. `inventory/functions/product-change/package-lock.json:3473-3474` resolves it to `1.13.2`. `seo/functions/href-langs/package-lock.json:4120-4121` resolves `1.6.8`. `backinstock/functions/back-in-stock/package-lock.json:4352` and `sync/functions/order-sync/package-lock.json:4140` stay on `1.6.4`. `transactionalemails/functions/transactional-emails/package-lock.json:3613` resolves `1.7.9`, and `verification/functions/verification/package-lock.json:3919` resolves `1.7.7`. `testride/functions/test-ride/package.json` has no axios dependency. axios 1.x sends `Accept-Encoding: gzip, compress, deflate, br` and pipes `br` through `zlib.createBrotliDecompress` (axios `v1.6.4` `lib/adapters/http.js:38,395-396,508-510`). On Node 18, the `indexing` functions call BigCommerce, Randem Retail and Algolia, and the `seo` functions call BigCommerce, the Bloomreach Delivery API and S3.
- **Implication for tickets**: A decoder bug in Node reaches our code through partner responses, not through customer requests. Narrowing `Accept-Encoding` reduces the requests that invite Brotli, but it fixes nothing, because both `node-fetch` versions decode `br` that the server sends unasked.

---

## Invariant 3: No automated dependency or runtime scanning
- No repository has `.github/dependabot.yml`, Renovate, Snyk, CodeQL or an `npm audit` / `yarn audit` step. `brompton-vsf/zap/zap.conf` is an OWASP ZAP baseline rules file, and no workflow runs it.
- GitHub organisation-level Dependabot alerts were not checked.
- **Implication for tickets**: Runtime and dependency CVEs reach us through public advisories. A Node or library security release needs a manual scout against this page.

> [!contradicted] brompton-vsf now has a Trivy gate (2026-11-22)
> `brompton-vsf` `origin/dev` @ `d2a7a8fb` has `.github/workflows/trivy.yml` (added in `c631b231`, 27 Oct 2026). Its header says it scans `yarn.lock` and `integrations/package-lock.json`, gates the deploy pipeline, and halts on HIGH/CRITICAL findings that have a fix. The bullet above is still true for cornerstone and integrations, which were not re-read.

---

## Invariant 4: vsf yarn `resolutions` pins hold transitive packages still (BS-4037)
Verified on `brompton-vsf` `origin/dev` @ `d2a7a8fb` (lockfile unchanged since the sec-baseline scan at `81ca1423`).
- **Yarn 1 classic.** `yarn.lock:2` reads `# yarn lockfile v1`. There is no `.yarnrc` and no `packageManager` field, so `package.json:94-114` `resolutions` is the override mechanism.
- **A resolution freezes the version against any lockfile refresh.** `package.json:110` pins `"elliptic": "6.5.7"` (added in `f8aeb9b9`, BSD-48/BC-383, 23 Sep 2024), which is why the lock header is `elliptic@6.5.7, elliptic@^6.5.3, elliptic@^6.5.4` (`yarn.lock:6534-6535`). Moving elliptic means editing that resolution; deleting the lock entry alone puts 6.5.7 back.
- **Browser crypto polyfill chain.** Nuxt 2 runs webpack `4.47.0` (`yarn.lock:14910-14911`), whose `node-libs-browser ^2.2.1` (`:14932`) brings `crypto-browserify 3.12.0` (`:5805-5806`) and through it `pbkdf2`, `cipher-base`, `sha.js`, `create-hash`, `browserify-sign` and `elliptic`. Each of those has one lockfile copy today. App code never imports Node `crypto` in client code: `helpers/sha256-browser.ts` uses `window.crypto.subtle`, and the two `import * as crypto from 'crypto'` hits (`integrations/src/auth/utils.ts:1`, `integrations/src/service/northbeamService.ts:3`) are server middleware. Whether a third-party client package makes webpack bundle the polyfill was not checked with a bundle analysis.
- **Newer patches add packages.** `pbkdf2@3.1.3` declares `ripemd160 =2.0.1` and `create-hash ~1.1.3`, so a refresh adds second copies beside `ripemd160 2.0.2` (`yarn.lock:12760-12761`) and `create-hash 1.2.0` (`:5732-5733`), and `ripemd160 2.0.1` brings `hash-base ^2.0.0`. `sha.js@2.4.12` and `pbkdf2@3.1.3` add `to-buffer ^1.2.0`, which is new to the lockfile and needs `typed-array-buffer ^1.0.3` (the lock has `1.0.2` under `^1.0.1`, `:14208-14209`). Read from the npm registry on 2026-11-22.
- **CI and the Alokai image do not freeze the lockfile.** `Dockerfile:168` and the Jest, ESLint and middleware workflows run `yarn install --update-checksums` with no `--frozen-lockfile`.
- **Implication for tickets**: Before calling a transitive CVE fix "a plain lockfile refresh", check `package.json` `resolutions` for the package, and expect new lockfile entries when the patched version adds dependencies.
