# Layer 1 Immutable Source — Brompton E-Commerce Platform Onboarding Baseline

- **Source Document**: `SE1-E-Commerce-061026-102322.pdf` (Brompton E-Commerce Engineering Onboarding Guide)
- **Layer**: `.wiki/raw/` (Layer 1 — Immutable Source Reference; never overwritten by agents)
- **Captured Date**: `2026-10-14`

---

## 1. Core Repositories & Technology Stack

1. **`brompton-vsf` (Headless Storefront — Alokai / Vue Storefront 2)**:
   - **Framework**: Nuxt 2 (Vue 2 SSR + `@nuxtjs/composition-api`).
   - **Responsibilities**: Main customer-facing storefront (`www.brompton.com`), product discovery (PLP/PDP), content & guide pages, Store Finder (`/find-a-store`), and Test Ride booking/request journeys (`/find-a-store/test-ride`).
   - **Middleware**: Server middleware (`integrations/src/`) connecting to Bloomreach CMS, Bloomreach Engage, BigCommerce catalog/cart, Randem Retail, and Salesforce Knowledge Articles.
   - **Markets (11 Storefronts)**: `Belgium`, `France`, `Germany`, `Global`, `Italy`, `Japan`, `Netherlands`, `Singapore`, `Spain`, `United Kingdom`, and `United States`.

2. **`brompton-cornerstone` (Checkout & Payment Theme — BigCommerce Stencil)**:
   - **Framework**: BigCommerce Cornerstone Stencil theme (`checkout.js`, `api.js`, Handlebars templates).
   - **Responsibilities**: Cart-to-checkout handoff, shipping/billing address autocomplete, payment gateway integrations (Adyen), specialist cycle-to-work financing (CycleScheme in UK, JobRad in Germany), Randem retail checkout scripts, and checkout Google Tag Manager (GTM) events.

3. **`brompton-integrations` (Serverless Domain Microservices — AWS Lambda & Terraform)**:
   - **Framework**: Node.js / TypeScript AWS Lambda functions provisioned via Terraform.
   - **Domain Services**:
     - `indexing`: Product/catalog search indexing.
     - `transactionalemails`: Order and transactional notifications.
     - `backinstock`: Back-in-stock customer alerts.
     - `sync`: Background synchronization between BigCommerce, Randem Retail (inventory & subscriptions), and internal systems.
     - `seo` & `redirect`: SEO metadata and URL redirect management.
     - `verification`: Order/customer verification and sequential enquiry counter generation.

---

## 2. External Systems & Third-Party Integrations

- **BigCommerce**: Core e-commerce engine (products, variants, pricing, channel metafields, cart, and Stencil checkout).
- **Bloomreach Content (CMS)**: Headless content management for homepages, marketing pages, component trees, and per-country configuration documents (`vue-storefront/config`).
- **Bloomreach Engage (Exponea)**: Customer data platform (CDP), marketing consent profiles, and transactional/dealer email campaigns (e.g., `Try Brompton Test Ride Dealer Email`).
- **Randem Retail**: Dealer/store locator API (`GET /distance/nearby`, store details by `locationId`), bike inventory, and subscription integration.
- **Salesforce**: Source of truth for dealer accreditation (`Level__c`), store capabilities (`Test_Ride__c`, `Show_Email_on_COM__c`, `Show_on_Dealer_Locater__c`, `C_Line_Dealer__c` synced into Randem store attributes), and Knowledge Articles (`SalesforceService.getArticle`).
- **Cloudflare**: CDN, edge caching, and security layer in front of `brompton-vsf`.
- **Cookiebot & Google Tag Manager (GTM)**: Consent management and analytics event tracking (`dataLayer`).
