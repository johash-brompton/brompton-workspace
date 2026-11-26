# ARB brief: leaving Alokai Cloud (self-host vs rewrite)

*Prepared 16 Nov 2026 for the ARB session on Fri 20 Nov 2026. Status: analysis complete; the contract review is outstanding.*
*Not legal advice. Every licensing conclusion below is conditional on the full Alokai agreement, which the team has not seen.*

---

## 1. Decision requested

1. **Direction.** Approve self-hosting on Azure as the target, rather than renewing Alokai Cloud.
2. **Gate.** Agree that the choice between **Option A (self-host the current app)** and **Option B (rebuild the frontend on Nuxt 4)** is decided by the **legal answer on the theme code** (§4). Set a date for that answer.
3. **No-regret work.** Approve starting it now, in parallel with legal:
   - the clean-room BigCommerce integration (needed by both A and B);
   - the Azure infrastructure;
   - the actions in §7.
4. **Owner.** Name an owner to obtain the full contract and put the questions in `alokai-contract-questions.md` to Alokai / legal / procurement. Escalate the **notice-period** question first, this week.

## 2. Short answer

**Self-hosting is technically feasible. A rewrite "from scratch" is not required.** What must be rewritten depends on the contract.

| Part | Licence | Outcome |
|---|---|---|
| BigCommerce integration `@vsf-enterprise/bigcommerce-api` | VSFEL (proprietary, compiled JS) | **Must be rewritten in every option.** 29 methods. Clean-room only: clause 2.2(d) forbids adapting or reverse-engineering it. |
| Middleware server `@vue-storefront/middleware` 4.2 | MIT | **Keep.** Alokai's FAQ: "Projects already in production under the old license can continue to operate under the original terms." |
| Brompton's own code: ~90% of production lines, all 25 custom middleware methods, 11 custom integrations, login/JWT | Brompton / agency (confirm ownership) | **Keep.** |
| Code that originated from the enterprise theme `@vsf-enterprise/bigcommerce-theme` | VSFEL | **Depends on the contract.** It is ~6.9k production lines in ~123 files, ~10% of production code (§4). |
| `brompton-integrations` (AWS Lambdas), `brompton-cornerstone` (BigCommerce checkout theme) | Brompton / MIT | **Unaffected.** |

## 3. Options

| | Option | What happens | Rough effort* | Fits before 31 Mar 2027? | Notes |
|---|---|---|---|---|---|
| **0** | Renew Alokai Cloud | Status quo | none | n/a | £32k/yr (Apr 2026–Mar 2027 price). Staying doesn't fix Nuxt 2/Vue 2 end-of-life. Moving to Alokai's current stack (Nuxt 4 / Next) would be a separate migration project on top of the subscription. |
| **A** | **Self-host current app** | Rewrite BigCommerce integration (29 methods); remove `@vsf-enterprise` type imports (~100 files); replace small `@vue-storefront/core` helpers; Azure infra + CI/CD; regression on all storefronts | **10–14 weeks, 2–3 engineers** | **Tight but yes**, if started by early Dec | **Only valid if the contract lets Brompton keep the theme-derived code after termination.** Leaves the app on EOL Nuxt 2/Vue 2, so a framework upgrade is still needed in 2027. |
| **B** | **Self-host + rebuild frontend on Nuxt 4 + Storefront UI 3 (MIT)** | Everything in A, plus port 161 components / 22 pages / ~41 composables to Vue 3; replace Storefront UI 0.13 (used in 83 files, no Vue 3 version, so a UI rebuild), vee-validate 3, nuxt-i18n 6, portal-vue, vue-slick-carousel, etc.; theme-derived files are rewritten during the port | **~5–8 months, 3–4 engineers** (order of magnitude; needs sizing) | **No.** Needs a short Alokai extension, or a theme-only licence, to bridge | Removes both the licence issue and the EOL framework. Business logic (Pinia stores, composables, middleware integrations) carries over with adaptation. |
| **C** | **Full rewrite on BigCommerce Catalyst** (Next.js/React, MIT) | New React storefront; port Bloomreach (React SDK), Algolia (React InstantSearch), Adyen, multi-storefront; middleware integrations re-homed | **~6–12 months** | No | Largest change: a team skill shift from Vue to React. The BigCommerce integration work in A/B is mostly not reusable (Catalyst calls BigCommerce GraphQL directly). Choose only if moving to React/Catalyst is a strategic goal. |

\*Estimates come from code measurements (see `analysis-addendum-2026-11-16.md`) and a working 3-method spike. They are not a formal plan. Effort is engineering time only.

**Hosting cost (all self-host options):** Azure ≈ **£6–13k/yr** (prod + non-prod; indicative, not yet priced in the Azure calculator) vs **£32k/yr** for Alokai Cloud. The team takes on WAF/DDoS, monitoring, on-call and patching, which Alokai Cloud currently bundles.

## 4. The deciding question: theme-derived code

- **Origin.** The storefront repo was created in Oct 2022 from Alokai's enterprise theme: commit `605ac5cc`, 399 files, `"license": "VSFEL"`.
- **What survives today:**
  - 191 of the theme's 277 code files are still present;
  - ~14.6k of their lines are original theme lines, of which ~7.7k are tests;
  - production code from the theme ≈ **6.9k lines in ~123 files**, out of ~72.6k production lines.
  - Biggest areas: `components/cms` (27 files), My Account pages, and the wishlist / cart / order / user / category / shipping composables, stores and plugins.
- **Clause 2.2** (only part of the agreement seen):
  - (b) forbids removing Alokai notices, which matters if the code is kept;
  - (d) forbids adapting or reverse-engineering the "Proprietary Software … in Object Code form".
  - Whether the theme (delivered as source) is part of the "Proprietary VSF Platform", and whether rights survive termination, are **not answered by the visible text**.
- **If legal confirms Brompton may keep and modify it after termination → Option A.** If not → Option B, or rewrite those ~123 files on Nuxt 2. That last route isn't recommended: it's throw-away work on an unpatched framework.

## 5. What has been verified (evidence)

- **Licensing facts** (re-checked 16 Nov 2026):
  - no Alokai announcements since Oct 2025;
  - middleware ≤ 5.3.x is MIT and 5.4+ is BSD-3;
  - `@alokai/connect` (the new stack) is still private;
  - Alokai's main OSS repo has been emptied (Feb 2026);
  - BigCommerce Catalyst is MIT and active.
- **Dependency audit:**
  - the frontend calls 54 BigCommerce middleware methods: 29 enterprise, 25 Brompton custom;
  - the frontend uses Brompton's own `$bigcommerce` proxy, not Alokai composables, so the swap needs no runtime frontend changes.
- **Customer authentication is Brompton's own code.** The `customer-data` JWT is issued by `integrations/src/auth/loginService.ts` and verified by four Brompton services, so the customer-scoped methods still to rewrite can reuse it.
- **Spike** (uncommitted, in the `brompton-vsf` working tree):
  - `getCart`, `addCartItems` and `getCategoryTree` were reimplemented from BigCommerce public docs behind the `BC_INHOUSE_METHODS` flag;
  - a comparison against the sandbox store was **36/36 identical** to the enterprise package (one intentional difference: 404 vs 500 for a channel without a category tree).
  - ⚠️ That comparison exercised the enterprise package as a black box. Legal should confirm this is acceptable under 2.2(d) before it is used again.

## 6. Risks

| Risk | Impact | Mitigation |
|---|---|---|
| Contract auto-renews / notice period already missed | £32k+ for another year | Check the notice clause **this week** |
| Theme code cannot be retained | Option A invalid; B overruns 31 Mar | Legal answer early; ask Alokai for a theme-only licence or short extension |
| Clean-room challenge (the enterprise package was read and analysed in Jan 2026; black-box comparison in Oct 2026) | Legal exposure under 2.2(d) | Developers who did not see the package write the remaining methods; record provenance; legal sign-off on the parity method |
| Nuxt 2 / Vue 2 unpatched since 2023–24, with login and Adyen tokenisation in scope | Security / PCI exposure | Option B, or HeroDevs NES as a stop-gap |
| Ops capability (WAF, on-call, SLAs) moves in-house | Availability | Azure Front Door/Cloudflare WAF, App Service slots, App Insights alerts; agree SLOs |
| Leaked credentials (see §7) | Supply-chain / data exposure | Rotate now |

## 7. Actions that are needed whatever is decided

1. **Rotate the Alokai npm registry credentials** committed in `brompton-vsf/.npmrc`. They are in git history.
2. **Secrets in Alokai's image registry.** `api.Dockerfile` bakes BigCommerce, Adyen, SendGrid, Salesforce and other secrets into images held in Alokai's image registry. At exit:
   - ask Alokai to delete them;
   - rotate all of them;
   - move the secrets to Azure Key Vault.
3. **Clean up the copy-over in `brompton-vsf/integrations`.** The orphaned `src/tradePlatform/` and `src/bikeRegistration/tradePlatformService.ts` break `yarn build`.
4. **Obtain the full Alokai agreement and the agency contract(s)**, so the ownership of Brompton's customisations is clear.
