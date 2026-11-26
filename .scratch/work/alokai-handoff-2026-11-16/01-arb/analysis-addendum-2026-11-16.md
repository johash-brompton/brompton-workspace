# Analysis addendum (16 Nov 2026)

Extends `../02-analysis/alokai-self-hosting-revalidation.md` (28 Oct 2026) with the analysis done for the ARB.

All numbers come from the `brompton-vsf` working tree as of 28 Oct 2026, which contains uncommitted "updated source" changes. Line counts are approximate (`git diff --numstat`, `wc -l`).

---

## 1. Has anything changed at Alokai since 28 Oct? No.

Re-checked on 16 Nov 2026:

| Item | Status |
|---|---|
| alokai.com/news | Newest item is 1 Oct 2025 (Alokai Compass). Nothing on licensing, pricing, VSF2 EOL, self-hosting or the registry since the Sep 2024 licensing article. |
| Licensing FAQ | It still says: "Projects already in production under the old license can continue to operate under the original terms, but any upgrades or new deployments will need to comply with the new licensing terms." It also mentions there "could be fees for certain commercial uses" under the new licence (→ question 28). |
| `@vue-storefront/middleware` | Latest 5.4.1 (BSD-3). The 4.x line Brompton uses is MIT. |
| `@vue-storefront/nuxt` | 13.0.2 (MIT, 23 Oct 2026); it needs private `@alokai/connect`. |
| `@alokai/connect` | Still not on public npm (404). |
| github.com/vuestorefront/vue-storefront | Last commit still 13 Feb 2026, "remove all code, keep README only". |
| BigCommerce Catalyst | MIT, active (last push 13 Nov 2026). |

## 2. Theme-derived code (decides Option A vs B)

**Origin.** Commit `605ac5cc` (17 Oct 2022) imported the enterprise theme: 399 files, 277 code files, ~27k code lines.

**Today:**
- 191 of those 277 files still exist;
- ~14.6k original theme lines are still present (54% of the original);
- per-file data: `../02-analysis/theme-derived-files.tsv` (path, original lines, current lines, theme lines kept).

| Area | Files | Current lines | Theme lines kept |
|---|---:|---:|---:|
| tests (unit tests) | 68 | 9,776 | 7,747 |
| components/cms | 27 | 1,749 | 1,029 |
| pages/MyAccount | 4 | 919 | 767 |
| composables/useWishlist | 3 | 533 | 494 |
| composables/useCart | 3 | 822 | 447 |
| components/brompton | 10 | 732 | 401 |
| pages (other) | 4 | 509 | 269 |
| helpers | 1 | 253 | 253 |
| composables/useGuestWishlist | 2 | 258 | 249 |
| composables/useOrder, useCategory, useUser, useUserShipping, useLogger, useProduct, useChannel, useUiState, useReview, … | 37 | 3,602 | 1,986 |
| stores, plugins, assets, layouts, config files | 32 | 3,426 | 1,011 |
| **Total** | **191** | **22,579** | **14,653** |

**Distribution:**
- 111 files are still ≥ 80% theme code;
- 39 files are 50–80%;
- 41 files are under 50%.

**Production (non-test) theme code**: 6,906 theme lines in 123 files. Those files now have 12,803 lines in total. That is ≈ 10% of the ~72.6k production lines in the repo (excluding tests and specs, about 49k lines).

**Alokai notices** (relevant to clause 2.2(b)):
- No per-file copyright headers.
- Markers that exist:
  - `LICENSE` (VSFEL text);
  - `package.json` (`"name": "@vsf-enterprise/bigcommerce-theme"`, `"license": "VSFEL"`);
  - `<meta name="generator" content="Vue Storefront 2">` (`plugins/bigcommerce/index.ts:103`);
  - `components/vue-storefront/*`, 13 components.

**Implications:**
- **Option A**, if the theme code can be kept:
  - leave these files;
  - don't remove the notices (2.2(b)) until they are rewritten.
- **Rewriting just the theme-derived production code on Nuxt 2**: about 123 files / 6.9k lines plus their tests, roughly **4–6 engineer-weeks**. Not recommended: it is throw-away work on an EOL framework.
- **Option B**: the files are rewritten anyway as part of the Nuxt 4 port.

## 3. Frontend migration sizing (Option B input)

| Measure | Value |
|---|---|
| Vue components / pages / composable folders | 161 / 22 / ~41 |
| Files importing Storefront UI 0.13 (`@storefront-ui/vue`) | 83 (no Vue 3 version; SFUI 3 is a different, Tailwind-based library, so this is a UI rebuild) |
| Vue 2–only libraries to replace | `vee-validate` 3 (→ 4, different API), `nuxt-i18n` 6 (→ `@nuxtjs/i18n` 8+), `portal-vue` 2 (→ `<Teleport>`), `vue-slick-carousel`, `vue-lazy-hydration`, `nuxt-lazy-load`, `@nuxtjs/pwa`, `@nuxtjs/composition-api` (→ native) |
| Already Vue 3-friendly | Pinia 2, Composition API style, `vue-instantsearch` 4, Bloomreach SDK (Vue 3 SDK to be confirmed), Adyen web |
| Carries over (logic) | middleware integrations (unchanged), stores, most composable logic, GTM events, multi-storefront config |

The estimate for B, **~5–8 months with 3–4 engineers**, is an order of magnitude. Before committing, size it properly with a 1–2 week spike: port one page vertical, such as PDP → cart.

## 4. Remaining BigCommerce methods (26 after the spike)

**Key finding: customer authentication is Brompton's own code.**
- The `customer-data` cookie is a BigCommerce-style HS256 JWT containing `customer_id`. Brompton's `integrations/src/auth/loginService.ts:175,204-212` issues it, via `service/tokenService.ts`.
- `adyenService`, `subscriptionService`, `verificationService` and `OrderService` already verify it.
- So every customer-scoped method can resolve the customer from the cookie using existing Brompton code. No enterprise auth logic is needed.
- The only enterprise import there is the constant `COOKIE_KEY_CUSTOMER_DATA = 'customer-data'`; replace it with a local constant.

| Class | Methods | Caller | Notes |
|---|---|---|---|
| **S: simple REST passthrough** | `deleteCart`, `updateCartItem`, `removeCartItem`, `getCategory`, `getChannel`, `getCurrencies`, `getProductReviewCollection`, `createProductReview` | useCart, useCategory, useChannel, useReview | Same pattern as the spike (~30–60 lines each) |
| **M: customer-scoped** (resolve `customer_id` from the JWT, enforce ownership) | `updateCart` (assign cart to customer), `getCustomers` (current customer), `getCustomerAddress`, `createCustomerAddress`, `updateCustomerAddress`, `deleteCustomerAddress`, `updateCustomerFormFields`, `getAllWishlists`, `createWishlist`, `deleteWishlist`, `addWishlistItems`, `removeWishlistItem`, `getOrders`, `getOrderProducts` | useCart, useUser, useUserShipping, useWishlist, useOrder, useOrderProducts, Product.vue | Add server-side ownership checks: an improvement over trusting client IDs |
| **U: behaviour to pin down first** | `createCart` (channel/currency/customer handling, empty `line_items`), `logoutCustomer` (which cookies are cleared, with what options; must match `loginService`), `getStoreMeta` (what it aggregates), `getOrdersWithDetails` (what "details" includes, pagination) | useCart, useUser, useChannel, useOrder | Specify from frontend usage + BigCommerce docs. Verify via parity/E2E (subject to legal answer F21) |

**Estimate for all 26:**
- ~3–4 engineer-weeks including tests;
- plus 1–2 weeks of E2E regression across storefronts.

This is consistent with the 28 Oct estimate (3–5 weeks for the integration).

**Also needed for Option A:**
- Replace ~70 enterprise type names, 12 enums and 2 cookie constants imported in ~100 files: 1–2 weeks, mostly mechanical. Generate types from BigCommerce OpenAPI.
- Replace `@vue-storefront/core` helpers (`apiClientFactory` → middleware export; small in-house `integrationPlugin`, `onSSR`, `sharedRef`): ~1 week.

## 5. Status of the spike code (uncommitted in `brompton-vsf`)

See `../03-spike/README.md`.
- Built after the analysis phase.
- The repo owner asked for analysis only, so the spike is still uncommitted and could be removed.
- A snapshot is included in this archive.
