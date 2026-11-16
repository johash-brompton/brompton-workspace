---
category: architecture
repos:
  - brompton-cornerstone
verifiedCommit:
  - brompton-cornerstone@25dff781
verifiedOn: 2026-11-10
status: drifted
tickets:
  - "[[BS-268]]"
  - "[[BS-1189]]"
  - "[[BS-3795]]"
  - "[[BS-4021]]"
systems:
  - "[[Adyen]]"
  - "[[BigCommerce]]"
  - "[[CycleScheme]]"
  - "[[JobRad]]"
  - "[[Onfido]]"
  - "[[Randem Retail]]"
---
# Architecture Map — `brompton-cornerstone` (BigCommerce Stencil checkout)

- **Repository**: `brompton-cornerstone`
- **Branch**: `dev`
- **Last Verified Commit**: `25dff781` (full `25dff781860faba6a103c3845db8224a4880da61`)
- **Last Updated**: `2026-10-28`
- **⚠️ Drift (`2026-11-10`, `/wiki-lint`)**: `dev` = `origin/dev` = `8f8f586d` now. Four PRs landed since `25dff781`: BS-3795 #184 and #187 (`checkout.js` 46 lines changed, `subscriptionValidate.js`, new `subscriptionValidate.spec.js`), the Trivy gate and Teams cards in the theme deploy pipeline #186 (`pull_request_push_bigcommerce.yml`, new `trivy.yml`, `.github/scripts/teams-card.mjs`), and BS-1189 #188 (`checkout.html:59`). The BS-3795 and BS-1189 paragraphs near the end of this page were re-read on `8f8f586d`. The older `checkout.js` citations below line ~150 of that file (the shipping-country allow-list and country-name compare sections) are **not** re-read: those lines moved down by about 26 to 32, and the compare `item.countryName === <shown text>` became `displayedCountryMatches(item, <shown text>)`, with `localizedCountryName` filled per channel country from `browserLocale` in `validateShippingCountries`. Re-extract the checkout slice before citing those lines.
- **Status**: Live repo-map (replaces the onboarding baseline)
- **Related Pages**: [brompton-vsf.md](brompton-vsf.md), [brompton-integrations.md](brompton-integrations.md), [cross-system-contracts.md](../invariants/cross-system-contracts.md)

---

## 1. Plain-English Overview

`brompton-cornerstone` is the **BigCommerce Stencil** theme that renders checkout, cart, and the classic storefront pages BigCommerce still owns. Stencil is BigCommerce's theme system: Handlebars templates plus client-side JavaScript, compiled and uploaded to the store rather than served by the Nuxt app in `brompton-vsf`.

`package.json` names the package `bigcommerce-cornerstone` at `6.8.0-rc.3` and depends on `@bigcommerce/stencil-utils` `6.13.0`, `axios` `^1.6.5`, and `jquery` `^3.6.1` (`package.json:2-5`, `package.json:8-18`). `config.json` calls the theme Cornerstone, sets `template_engine` to `handlebars_v4`, and records theme version `6.8.8` (`config.json:2-4`). Those two version numbers are not the same.

Checkout, CycleScheme, JobRad, and payment-step behaviour in this repo are high blast-radius. Tickets that change that state machine should be reviewed with a frontier model.

---

## 2. Directory Map

### 2.1 Checkout JavaScript

| Area | Path | What it does on this commit |
| :--- | :--- | :--- |
| Checkout page class | `assets/js/theme/checkout.js` | `Checkout` extends `PageManager`. On load it fetches checkout plus VSF config, then wires sale prices, shipping countries, CycleScheme, JobRad, Mention Me, channel overrides, subscription checks, and address autocomplete (`checkout.js:1-46`). |
| HTTP helpers | `assets/js/theme/api.js` | `middlewareFetch` calls the VSF middleware. BigCommerce storefront checkout is `GET /api/storefront/checkout/:cartId` (`api.js:10-28`). |
| UK Cycle to Work | `assets/js/theme/custom/cyclescheme.js` and `assets/js/theme/global/cyclescheme.js` | Checkout imports `showCycleschemeIneligibilityPopup` and `createField` (`checkout.js:5-8`). |
| German JobRad leasing | `assets/js/theme/custom/jobrad.js` | Builds a `jobrad` payment option and a continue button (`jobrad.js:25-69`). Checkout calls `createJobRadPaymentOption` (`checkout.js:9`, `checkout.js:27`). |
| Randem pickup copy | `assets/js/theme/custom/randem-retail.js` | Reads theme language strings whose keys start with `langRandem` (`randem-retail.js:4`). |
| Address autocomplete | `assets/js/theme/custom/address-autocomplete/index.js`, `places-api.js`, `address-helpers.js` | Imported as `AddressAutocomplete` (`checkout.js:11`). |
| Checkout analytics | `assets/js/theme/custom/checkout-event-tracking.js` | Pushes `checkout_interaction` and `checkout_store_selection` through `window.dataLayer` (`checkout-event-tracking.js:1-16`). |
| Subscription gate | `assets/js/theme/custom/subscriptionValidate.js` | Used when the cart is a subscription (`checkout.js:10`, `checkout.js:30-41`). |
| GTM helper | `assets/js/composables/useGTM` | Imported by checkout (`checkout.js:2`). `config.json` default `GTM_container_id` is `GTM-TDF3P45` (`config.json:47`). |

Other theme entry files in `assets/js/theme/` include `account.js`, `auth.js`, `brand.js`, `cart.js`, `catalog.js`, `category.js`, `compare.js`, `contact-us.js`, `gift-certificate.js`, `global.js`, `page-manager.js`, `product.js`, `search.js`, and `wishlist.js`.

### 2.2 Checkout templates

`templates/pages/checkout.html` injects Randem pickup language keys (`langRandemPickUpInStore`, `langRandemSelectYourStore`, and the rest of the `optimized_checkout_custom.randem_retail.*` set) and theme flags `cyclescheme_enabled` and `jobrad_enabled` (`templates/pages/checkout.html:13-30`).

Other notable page templates: `cart.html`, `order-confirmation.html`, `product.html`, `category.html`, `search.html`, `home.html`, plus account, auth, gift-certificate, and error pages under `templates/pages/`.

---

## 3. How checkout talks to the Nuxt site

`middlewareFetch` reads the cookie `vsf-site-url`. When that cookie is present, requests go to `https://{that host}/api`. When it is missing, they go to `http://localhost:8181` (`assets/js/theme/api.js:10-22`). `fetchConfig` then posts to `/bigcommerce/config` on that middleware, sending header `x-bigcommerce-channel-id` from the BigCommerce checkout payload (`assets/js/theme/api.js:25-40`).

Store Finder pages are not in this theme. Dealer search lives in `brompton-vsf`.

---

## 4. Traps verified on this commit

1. **Package version and theme version disagree.** npm says `6.8.0-rc.3` (`package.json:4`). Stencil `config.json` says `6.8.8` (`config.json:3`). Quote the file you mean.

2. **Checkout sends the customer name and email into the data layer.** The constructor builds `customerType`, `email`, `firstName`, and `lastName`, then pushes `{ event: 'customer', customer: this.customer }` (`checkout.js:49-59`). That is raw customer data in Google Tag Manager. New analytics in `brompton-vsf` should not copy this pattern.

3. **JobRad and CycleScheme are checkout UI here, and server integrations in `brompton-vsf`.** This theme paints the payment options (`checkout.js:26-27`). The Nuxt middleware still owns the CycleScheme and JobRad server modules. Changing one side without the other leaves the button and the API out of step.

4. **Adyen is not a local module in this theme.** The only match under the theme JS is a comment in `checkout.js` about an Adyen checklist body (`checkout.js:420`). The Adyen web SDK dependency is in `brompton-vsf` `package.json`.

5. **Subscription checkout bounces anonymous shoppers back to the Nuxt host.** If `checkSubscriptionCart` is true and there is no `context.customer`, the browser is sent to `https://{vsf-site-url}?action=login&redirectPath=checkout` (`checkout.js:31-34`). Unverified customers are sent to `?action=verification` (`checkout.js:36-38`).

---

## 5. Checkout country list, JobRad Austria, and subscription Onfido address

Verified on `dev` @ `25dff781`. `git diff dev origin/main` for `checkout.js` and `subscriptionValidate.js` was empty. This JavaScript runs in the browser. `PageManager.onElementRendered` watches `document.body` with a `MutationObserver` (`page-manager.js:17-29`). BigCommerce renders the checkout form into `{{{ checkout.checkout_content }}}` (`templates/pages/checkout.html:68`). This theme has no country `<select>` of its own.

### 5.1 Where shipping country options come from

`Checkout` always calls `validateShippingCountries` after config loads (`checkout.js:25`, `checkout.js:278-292`). That runs only when `config.channelLocationsAllowedShippingCountries` has a length. The list is the BigCommerce channel metafield namespace `Channel Locations`, key `allowedShippingCountries`, flattened by `brompton-vsf` `ConfigurationService.convertText` (`configurationService.ts:72-73`). Checkout loads it with `POST /bigcommerce/config` and header `x-bigcommerce-channel-id` (`api.js:25-40`).

Names are filled from the browser call `GET /internalapi/v1/shipping/countries` (`api.js:107-116`), matching `item.code` to each entry's `iso` (`checkout.js:283-285`). `limitShippingCountries` then waits for `[name="shippingAddress.countryCode"]`, clears `#countryCodeInput`, keeps the blank option, and adds one `<option>` per metafield row (`value` = `iso`, text = `countryName`) (`checkout.js:295-313`). There is no `AT` or `DE` literal in that filter. Austria is absent from shipping only when this replacement list omits it, or when the metafield list is empty and BigCommerce's own shipping countries omit it. Those live values are not in the repo. The in-repo example is `[{"iso":"NA","countryName":"Narnia"}]` (`brompton-vsf` `integrations/test/__mocks__/bcGetAllMetafieldsResponse.mock.ts:18-19`). `ShippingCountriesResponse` has `iso` and `countryName` only (`composables/useConfiguration/types/index.ts:38-41`).

There is no listener for `[name="billingAddress.countryCode"]`. Billing options are whatever BigCommerce rendered.

Saved-address behaviour, still for every cart when the list is non-empty: `#checkout-shipping-continue` is disabled when the visible `.country-name` is not in the list (`checkout.js:316-333` and `checkout.js:336-341`). A collapsed shipping step whose country is neither in the list nor equal to `config.storeCountryName` is clicked open again (`checkout.js:362-372`). Subscription carts skip the continue-button disable once `verifiedSubscriptionAddress` is set (`checkout.js:339`).

### 5.2 JobRad and Austrian addresses

`display_jobrad_for_austrian_addresses` is injected as `displayJobRadForAustrianAddresses` (`checkout.html:31`). Prod theme config is `false`; dev, stage, and root `config.json` are `true` (`overrides/config/config-prod.json:370`, `config.json:370`). JobRad is built only when `jobradEnabled` is set and `config.storeCountryName === 'Germany'` (`checkout.js:647-660`). When the Austrian flag is true, the payment option is always added. When it is false, it is added only if no consignment address and the billing address are `countryCode === 'AT'`. The flag does not add or remove Austria from the country `<select>`.

### 5.3 Subscription Onfido address

`checkSubscriptionCart` posts to `/subscription/getCartFrequencyMetafield` (`api.js:141-152`). A verified subscription then posts to `/verification/getVerificationResult` (`api.js:156-168`). Status must be `VERIFIED` and `onfido_verification_address` must be present, or the browser goes to `?action=verification` (`checkout.js:36-41`).

`populateSubscriptionAddress` writes `first_name`, `last_name`, `line_1`, `city`, and `postcode` into `#firstNameInput`, `#lastNameInput`, `#addressLine1Input`, `#cityInput`, and `#postCodeInput`, then disables them (`subscriptionValidate.js:34-63`). Country uses the allow-list row whose `iso3` equals `verifiedAddress.country`, and writes that row's `iso` into `#countryCodeInput` (`subscriptionValidate.js:64-67`). State is set only when `country === 'USA'` (`subscriptionValidate.js:69-71`). `#sameAsBilling` is disabled and not checked (`subscriptionValidate.js:73-75`).

`checkShippingAndBillingMatchVerifiedAddress` reads the shipping summary `.adr`, not the inputs (`subscriptionValidate.js:3-31`). It returns false unless the street text includes `line_1`, `.locality` includes `city` when city is set, `.postal-code` includes `postcode`, and `.country-name` includes the allow-list `countryName` found by `iso3`. With `checkBilling` true, each shipping summary child must also equal the billing summary child. A failed shipping check clicks the shipping step header (`checkout.js:115-118`). A failed billing check on the payment step clicks `.checkout-step--shipping .optimizedCheckout-buttonSecondary` (`checkout.js:125-128`). If `iso3` is missing from the allow-list, the country warning is appended and the match cannot succeed (`checkout.js:137-148`, `subscriptionValidate.js:10` and `28-29`).

`addAddressAutocomplete` runs only in the `checkSubscriptionCart` `.catch` (`checkout.js:45`). A resolved B2C or subscription cart does not start it. When it does run, Places suggestions are limited to the selected `#countryCodeInput` value, or to every non-blank option (`address-autocomplete/index.js:116-118`).

No checkout function verifies a dealer address or branches on B2B. The Onfido match runs only inside `handleSubscriptionCheckout`. The country replacement runs for every cart when the metafield list is non-empty. `git log --all --grep` for dealer and B2B on this repo is empty. On `dev`, `checkout.js` was last changed by `25dff781` (`2026-03-19`, "remove jp custom address manipulation fns"). That file has no August 2025 or August 2026 commit on `dev`. The Austrian JobRad hide is `28da7693` (`2025-03-13`, BS-268) and only skips the payment row.

`lang/de.json` has never contained `checkout.countryWarning` or `checkout.subscriptionCountryWarning` (`git log -S` is empty; the checkout object is only `title` at `lang/de.json:36-38`). English has `countryWarning` since `62b2d8b9` (`2023-06-08`, `lang/en.json:39`) and `subscriptionCountryWarning` since `8a657ba4` (`2024-10-25`, `lang/en.json:40`). Japanese has both since `281d92e5` (`2025-08-01`). There is no `checkout.js` or `subscriptionValidate.js` unit test under `assets/js/test-unit/`.

The same channel list is also the My Account shipping-country prop (`brompton-vsf` `pages/MyAccount/ShippingDetails.vue:19`, `dev` @ `0a068e28`, file last touched `c8099d21` `2026-04-07`). That page does not run `limitShippingCountries`.

---

## 6. Checkout logo delivery and BS-1189 performance boundary

Verified on clean, synchronized `dev` @ `25dff781` (`2026-10-28`). The checkout page places an ordinary parser-discovered `<img>` in the initial Handlebars HTML when BigCommerce supplies `checkout.header_image`; otherwise it renders the shop name as text (`templates/pages/checkout.html:52-63`). The URL comes from the BigCommerce checkout context. It does not use the repository's shared `templates/components/common/store-logo.html`, and no matching Brompton checkout logo asset is stored in this repository.

The theme does not preload the logo itself. `templates/layout/checkout.html:12-18` renders BigCommerce's injected head and then the page's head partial, while `templates/layout/checkout.html:26-34` gives a preload resource hint only to `theme-bundle.main.js`. The injected `checkout.checkout_head` can contain platform-managed markup that is not visible in this checkout, so a deployed network trace is required to prove whether BigCommerce adds a logo preload or which CDN and cache headers serve `checkout.header_image`.

The canonical Handlebars HTML change is `fetchpriority="high"`, in lowercase. `fetchPriority` is the JavaScript `HTMLImageElement` property; it reflects the lowercase HTML content attribute. The template passes through Stencil rather than Babel or webpack: webpack processes JavaScript entries only (`webpack.common.js:11-38`), while CI validates the whole theme with Stencil CLI 7.1.0 (`.github/workflows/pull_request_review.yml:36-47`). Modern Chrome/Edge, Firefox, and Safari support the hint; older browsers safely ignore it.

Static code cannot establish that this logo is the live Largest Contentful Paint element. The local Lighthouse 8.5.1 script exists (`package.json:55-58`, `package.json:70-77`), but its custom configuration audits only time to first byte, first meaningful paint, and interactive; it does not request Largest Contentful Paint (`lighthouse-config.js:11-27`, `lighthouse-config.js:41-45`). The Playwright matrix lists desktop and mobile Chromium, Firefox, and WebKit (`playwright.config.ts:52-80`), but there is no checkout performance scenario. A live checkout trace must identify the LCP element and compare before/after runs under the same mobile throttling, cold-cache, channel, cart, consent, and third-party conditions.

`fetchpriority="high"` is a low-risk browser hint, not a guarantee of LCP below 2.5 seconds. The header image is already discoverable in the initial document and is not lazy-loaded (`templates/pages/checkout.html:58-60`), so the hint can only improve request scheduling. Server response time, injected BigCommerce checkout code, CSS/fonts, GTM, image transfer/decode cost, CDN cache state, and the dynamic checkout body can still dominate LCP. Inline SVG or SVG reduction cannot be scoped from this repository until the live `checkout.header_image` URL, media type, bytes, cache headers, and LCP candidacy are captured.

Re-verified on `dev` @ `50f418e1` (`2026-10-29`, BS-1189 technical analysis); the lines cited above are unchanged. No Jest test reads a Stencil template today: the specs under `assets/js/test-unit/theme/` exercise JavaScript modules only, and `jest.config.js` runs them in `jsdom`, so a template spec can parse the file with `fs.readFileSync` and `innerHTML`. ESLint skips `*.spec.js` (`grunt/eslint.js`), and `npx grunt check` runs ESLint, Jest, and Stylelint (`grunt/aliases.yml`). A push to `dev`, `stage`, or `main` runs `npx grunt check`, `npx stencil bundle --name bundle`, and `stencil push -a -d -c 1` against that environment's store (`.github/workflows/pull_request_push_bigcommerce.yml:11-17,88-100`), so a merged template change can be measured on the dev store without a browser override. The `playwright/tests` folder that `playwright.config.ts:14` points to does not exist on `origin/dev`. A single-run Lighthouse comparison on 29 October 2026 showed the hint raising the logo request from Medium to High while simulated mobile LCP moved by 8 ms, because render-blocking scripts and styles gate the first paint (`.scratch/work/BS-1189/lcp-measurement-plan.md` §5.1).

Merged to `dev` as `8f8f586d` (`[BS-1189] - Add fetchpriority high to checkout header logo (#188)`); `templates/pages/checkout.html:59` on `origin/dev` @ `8f8f586d` carries `fetchpriority="high"` (re-read `2026-11-10`, `/wiki-lint`). Implemented 2026-10-30 (BS-1189): `brompton-cornerstone` @ `50f418e1` + working tree (BS-1189), branch `feature/BS-1189-checkout-logo-fetchpriority`. `templates/pages/checkout.html:59` now has `fetchpriority="high"` on `img#logoImage`; the text-logo branch is unchanged. No theme JavaScript or SCSS selects `#logoImage` or `.checkoutHeader-logo`. A temporary Jest spec went Red then Green and was deleted, so no template test remains. `npx grunt check` fails on about 9800 `linebreak-style` CRLF errors on a Windows checkout (`core.autocrlf=true`), on the untouched baseline too; ESLint passes with that one rule off. `stencil bundle --name bundle` succeeds. The local browser smoke was skipped, because checkout only runs on the BigCommerce dev store. Open: the dev-store before-and-after LCP medians (`lcp-measurement-plan.md` §5.2) are not recorded, and the Jira criterion "LCP under 2.5s" needs a human edit to match the measured acceptance. Replace the working-tree citation with the real SHA after the developer commits.

> [!unverified] Whether the BS-1189 logo hint changes checkout LCP on the dev store (2026-11-10)
> The dev-store before-and-after LCP medians (`lcp-measurement-plan.md` §5.2) are not recorded, and the one Lighthouse run moved simulated mobile LCP by 8 ms. Treat any LCP improvement from `fetchpriority="high"` as unmeasured until those medians exist.

Subscription country matching and address-fill retry, updated 2026-11-07 (BS-3795 auto-sync), `brompton-cornerstone` @ `8f8f586d`. Jira shows BS-3795 Released in v25.42.0 through PRs #184 (`7c4cd041`) and #187 (`e508ee6a`), which fixed the German subscription step and did not add the `iso3` lookup change an earlier brief proposed. `localizedCountryName` and `displayedCountryMatches` (`assets/js/theme/custom/subscriptionValidate.js:3-20`) match a shipping-summary country by its English name or its browser-language name, and `assets/js/theme/checkout.js:309,361,369,398` call them. `queueSubscriptionAddressFill` (`checkout.js:153-176`, `subscriptionValidate.js:73-117`) retries the address fill up to 10 times, 150 ms apart, until the country and province options exist; a new `subscriptionValidate.spec.js` covers it. The `iso3` lookups are unchanged (`checkout.js:131`, `subscriptionValidate.js:29,83`), `limitShippingCountries` is now at `checkout.js:327`, and `lang/de.json` `checkout` still holds only `title`. The Austria half of BS-3795 has no recorded fix, because neither PR touches the country list, so it stays an open PO question.

---

## 7. CI and Node runtime (BS-4021)

Verified on `origin/dev` @ `273d9693` (`2026-11-16`, BS-4021 recon; local `dev` was `25dff781`, so every line below was read with `git show origin/dev:<path>`). The rest of this page keeps its own verification notes; this section does not re-verify them, so the frontmatter `verifiedCommit` stays as it was.

The theme itself runs on BigCommerce's servers, so customers never reach our Node version. Node only matters on the GitHub Actions runners that lint, test, bundle, and push the theme. Two workflows pin it: `pull_request_review.yml:18` and `pull_request_push_bigcommerce.yml:69` both set `matrix.node: [16.x]` for `actions/setup-node@v4`, install `@bigcommerce/stencil-cli@7.1.0` globally, then run `npm ci`, `npx grunt check` (ESLint, `jest`, Stylelint through `grunt/aliases.yml:1-11` and `grunt/run.js:1-8`), and `npx stencil bundle --name bundle` (`pull_request_review.yml:18-47`, `pull_request_push_bigcommerce.yml:69-103`). The Teams notify step runs `node .github/scripts/teams-card.mjs` without `setup-node` (`pull_request_push_bigcommerce.yml:140`, `trivy.yml:168`), so it uses whatever Node the `ubuntu-latest` image ships.

Nothing else pins Node. `package.json` has no `engines` or `volta` field (`package.json:1-78`), and there is no `.nvmrc`, `.node-version`, `.npmrc`, or Dockerfile at the repo root. The two upstream examples under `.github/workflow-examples/` still say `node: [14.x]` with `setup-node@v2-beta` and an unpinned `stencil-cli` (`automatic_deployment_production.yml:15-35`, `poll_for_changed_configuration.yml:20-40`); no trigger runs them. `README.md:115-117` still tells developers the lockfile was made with Node 10 and npm 6.11.3, but `package-lock.json` is `lockfileVersion: 3` (`package-lock.json:4`), which only npm 7 or later writes, so that README note is stale.

Engine ranges that matter for a Node upgrade (registry metadata checked with `npm view` on `2026-11-16`, not a test run): Stencil CLI `7.1.0` declares `node >=16.0.0 <19.0.0` and `npm >=8.0.0 <10.0.0`. Stencil CLI 8.x declares `node >=18`, 9.0.0 to 9.1.0 declare `>=20`, and 9.2.0 and 10.x declare `>=24`. In the lockfile, `@bigcommerce/stencil-utils` `6.13.0` declares `node >=14.0.0 <15.0.0` and is the only one of 1,810 locked packages that excludes Node 20 and 22 (it already excludes 16, and `npm ci` only warns because no `engine-strict` is set). `stencil-utils` 6.18.0 and later declare `>=18`, and 6.21.0 and later declare `>=20`. `playwright` and `playwright-core` `1.52.0` (pulled in as a peer of `@axe-core/playwright`) declare `>=18`, so Node 16 already gets engine warnings for them. Build tooling in the lockfile is webpack `5.75.0`, webpack-cli `4.5.0`, jest `27.2.2` with babel-jest `25.5.1`, ESLint `4.19.1`, Stylelint `13.13.1`, Lighthouse `8.5.1`; there is no `node-sass` or `sass`.

History: Node went 12 to 14 upstream (`6d429019`, 2022-05-04), then 14 to 16 in `e5742b0b` (MAR-740, 2023-03-31). `d364c992` (MAR-1363, 2024-03-18) moved the actions to v4 but left Node at 16. No later commit touches the Node line. The CVE-driven plan to move to 22 is Ticket 3 in `.scratch/work/SEC-CVE-2026-111497/jira-tech-analysis.md`. The Node line per component is tracked in [runtime-versions.md](../invariants/runtime-versions.md).

> [!unverified] Whether Stencil CLI 7.1.0 actually runs `stencil bundle` and `stencil push` on Node 20 or 22, despite its `<19` engine range, has not been tested (2026-11-16)
