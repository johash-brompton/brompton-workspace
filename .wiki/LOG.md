# Brompton 3-Layer LLM Wiki — Audit Log (`LOG.md`)

> **Format**: Chronological, append-only log of all `seed`, `extract`, `query-fileback`, `stow`, `lint`, and `evolve` operations performed on `.wiki/` and Layer 3.

---

## [2026-10-14] seed | Initialized Clean Brompton Agentic Engineering Starter Workspace
- **Actor**: `wiki-cartographer` (Clean Starter Distro)
- **Source Inputs**:
  - `.wiki/raw/onboarding-e-commerce-summary.md` (`SE1-E-Commerce-061026-102322.pdf` baseline)
- **Pages Initialized**:
  - `.wiki/INDEX.md`
  - `.wiki/architecture/brompton-vsf.md`
  - `.wiki/architecture/brompton-cornerstone.md`
  - `.wiki/architecture/brompton-integrations.md`
  - `.wiki/invariants/cross-system-contracts.md`
- **Next Recommended Action**:
  - Mount `brompton-vsf`, `brompton-cornerstone`, and `brompton-integrations` alongside this workspace and run `/extract-architecture repo-map` to stamp live git commit SHAs.

---

## [2026-10-14] extract | Tier A repo-map
- **Actor**: `wiki-cartographer`
- **Operating mode**: Scout (read-only product code). Writes limited to `.wiki/`.
- **Verified commits** (all on branch `dev`):
  - `brompton-vsf` @ `0a068e28` (full `0a068e281f008dd6860dc5165d2b8417fcaded02`)
  - `brompton-cornerstone` @ `25dff781` (full `25dff781860faba6a103c3845db8224a4880da61`)
  - `brompton-integrations` @ `edfdf56` (full `edfdf56bea8f68c7b3d14a43c5052f56c5fe42aa`)
- **Pages updated**:
  - `.wiki/architecture/brompton-vsf.md`
  - `.wiki/architecture/brompton-cornerstone.md`
  - `.wiki/architecture/brompton-integrations.md`
  - `.wiki/INDEX.md` (Layer 2A rows and primary VSF commit)
- **Newly verified traps**:
  - Deploy sets `NUXT_ENV_DEFAULT_JUNCTION_PRIORITY_RADIUS`, but `getFilteredStores` reads `process.env.DEFAULT_JUNCTION_PRIORITY_RADIUS` and otherwise uses `40233`. `nuxt.config.js` has no `env` alias.
  - `/find-a-store` is registered only when `NUXT_ENV_STORE_FINDER_ENABLED === 'true'`.
  - Nearby search sends `measure: 'mi'` and `radius: 300`, not the string `miles`.
  - Global storefront sets `eCommDisabled: true` and reuses locale `en-GB`. Localhost defaults to the United States.
  - JobRad middleware is in `middleware.config.js`, but its Nuxt plugin is not listed in `nuxt.config.js`. CycleScheme is listed in both.
  - Cornerstone `package.json` version `6.8.0-rc.3` disagrees with `config.json` version `6.8.8`.
  - `checkout.js` pushes customer email and name into the GTM `customer` event.
  - Enquiry numbers come from the `testride` SAM app. `verification` is Onfido. `sync` is Northbeam order sync, not Randem. `inventory` is a separate BigCommerce inventory app. `redirect` is a CloudFront Function sketch, not a SAM stack.
- **Not verified live**: no calls to Randem, Salesforce, Bloomreach, or AWS. Radius and measure are what the website sends, not a captured API response.

---

## [2026-10-14] extract | Tier B find-a-store
- **Actor**: `wiki-cartographer`
- **Operating mode**: Scout (read-only product code). Writes limited to `.wiki/`. `.wiki/raw/` was not touched.
- **Repository**: `brompton-vsf`
- **Branch**: `dev`
- **Verified commit**: `0a068e28` (full `0a068e281f008dd6860dc5165d2b8417fcaded02`)
- **Pages written**:
  - `.wiki/domain/find-a-store.md` (created)
  - `.wiki/invariants/cross-system-contracts.md` (invariants 1–7 re-cited; measure and `ssrRef` key corrected; Find a Store addendum added)
  - `.wiki/INDEX.md` (Layer 2C row and invariant summary)
- **Newly verified traps**:
  - Nearby search sends query params `measure: 'mi'` and `radius: 300`, plus `latitude` and `longitude`. There is no JSON body. The previous invariant string `'miles'` was wrong.
  - Filtered stores live in `ssrRef` key `sf_results`, returned as `results`. Raw stores live in `sf_findNearestStoresResponse`. Initial load key is `useAsync` `sf_useAsync`.
  - `/find-a-store` and `/find-a-store/stores/:id` are registered only when `NUXT_ENV_STORE_FINDER_ENABLED === 'true'`, and both render `pages/StoreFinder/StoreFinder.vue`.
  - `/find-a-store/test-ride` does not exist on this branch. Test ride is the `StoreFinderBTRF` overlay on the details view.
  - Junction radius reads `process.env.DEFAULT_JUNCTION_PRIORITY_RADIUS` and otherwise uses `40233`. Deploy sets `NUXT_ENV_DEFAULT_JUNCTION_PRIORITY_RADIUS`. `nuxt.config.js` has no `env` alias. The number is compared to `store.distance` with no unit conversion, so a missing channel metafield treats every Junction store in the 300-mile circle as priority.
  - `useBloomreachVsfConfig` does not fall back to UK English when a `vue-storefront/config` key is missing. Finder chrome uses Vue i18n.
  - The UK Playwright scenario expects kilometre `distanceText` such as `9.28 km` while the request code sends `measure: 'mi'`. Not resolved with a live call.
- **Not verified live**: Randem, Salesforce, Bloomreach, Google Maps, and BigCommerce were not called. Radius, measure, and headers are what the website sends, not a captured response.
- **Follow-up on the same pass**: `.wiki/INDEX.md` already contained the parallel book-a-test-ride row, so Find a Store was added beside it. Invariant 8 (Book a Test Ride enquiry ceiling) from that extract was kept. The Find a Store addendum sits after it.

---

## [2026-10-14] extract | Tier B book-a-test-ride (shop product page)
- **Actor**: wiki cartography during `/extract-architecture` for the current Book a Test Ride flow reached from the shop product page.
- **Operating mode**: Scout (read-only product code). Writes limited to `.wiki/`.
- **Verified commits** (branch `dev`):
  - `brompton-vsf` @ `0a068e28` (full `0a068e281f008dd6860dc5165d2b8417fcaded02`)
  - `brompton-integrations` @ `edfdf56` (full `edfdf56bea8f68c7b3d14a43c5052f56c5fe42aa`)
- **Pages updated**:
  - `.wiki/domain/book-a-test-ride.md` (created)
  - `.wiki/invariants/cross-system-contracts.md` (measure string corrected to `mi`; invariant 8 added)
  - `.wiki/INDEX.md` (Layer 2C row)
- **Newly verified traps**:
  - The shop product page does not embed the booking form. It links to `/find-a-store` with no product context.
  - There is no `/find-a-store/test-ride` route.
  - The Book a Test Ride button needs `Test_Ride__c` and `Show_Email_on_COM__c`. The overlay also needs a non-empty `emailAddress`. The Test Rides filter checks only `Test_Ride__c`.
  - Bike dropdown options require the attribute value `'true'` exactly. The button compare is case-insensitive.
  - `getNextEnquiryId` runs before Joi validation, so a rejected body still consumes a DynamoDB counter value (`testRideEnquiryId`).
  - The form closes and fires `book_a_test_ride_form` whenever `sendBookTestRideEmail` did not throw, including when the middleware returns `is_valid: false`.
  - `book_a_test_ride_form` includes hashed email, hashed phone, and the raw dealer email.
- **Not verified live**: no calls to Randem, Bloomreach Engage, or the test-ride API Gateway. Payloads above are what the source sends.

---

## [2026-10-14] query-fileback | page surfaces and dealer-email ceiling
- **Actor**: `codebase-navigator`
- **Operating mode**: Scout (read-only product code). Writes limited to `.wiki/`.
- **Verified commit**: `brompton-vsf` `dev` @ `0a068e28` (`0a068e281f008dd6860dc5165d2b8417fcaded02`). Working tree HEAD matches the wiki target.
- **Pages updated**:
  - `.wiki/domain/page-surfaces.md` (created)
  - `.wiki/domain/book-a-test-ride.md` (one sentence on the dealer email: no customer campaign, no reply-to, no BCC)
  - `.wiki/INDEX.md` (Layer 2C row)
- **Newly verified**:
  - Home is the catch-all `pages/_.vue`. Listing pages are `pages/Category/Category.vue`. Blog and Salesforce articles render one HTML string. CMS guides are a block list.
  - Existing sticky bars are fixed to the top. No Vue file links a banner to `/find-a-store/test-ride`.
  - Cookiebot is `#CybotCookiebotDialog` in e2e helpers. There is no chat-widget component in the repo.
  - BigCommerce `Product` has `name`, `sku`, numeric `categories`, and `custom_fields`. `BRAND__Text` is free text. `COMPATIBLE_WITH_*` is accessory fitment.
  - Test-ride transactional email is only `Try Brompton Test Ride Dealer Email` to `storeEmail`.
- **Not verified live**: Bloomreach page documents, GTM container contents, and Cookiebot script injection were not called.

---

## [2026-10-14] query-fileback | BS-3800 store card and GeoIP
- **Actor**: `codebase-navigator`
- **Operating mode**: Scout (read-only product code). Writes limited to `.wiki/`.
- **Verified commit**: `brompton-vsf` `dev` @ `0a068e28` (`0a068e281f008dd6860dc5165d2b8417fcaded02`, `2026-10-14 10:42:57 +0530`).
- **Pages updated**:
  - `.wiki/domain/find-a-store.md` (card, popup, and details fields; `storeName`; filters that are not re-sorted; no GeoIP neighbourhood lookup)
  - `.wiki/INDEX.md` (Layer 2C row)
- **Newly verified**:
  - The result card renders `storeName`, `distanceText`, and street plus city. The details page and the map popup do not render an accreditation label. The Junction string `Brompton Junction Store` is the map-pin image alt.
  - `RandemLocationInformation.storeName` is the name field. Nearby items already include numeric `distance`.
  - No GeoIP neighbourhood lookup exists. Order payloads only carry `geoip_country` and `geoip_country_iso2`.
- **Not verified live**: Randem `GET /distance/nearby` was not called. Distance and `storeName` are what the TypeScript response type declares.

---

## [2026-10-14] query-fileback | find-a-store request-page shell
- **Actor**: `codebase-navigator`
- **Operating mode**: Scout (read-only product code). Writes limited to `.wiki/`.
- **Verified commit**: `brompton-vsf` `dev` @ `0a068e28` (`0a068e281f008dd6860dc5165d2b8417fcaded02`). Working tree HEAD matches the wiki target.
- **Pages updated**:
  - `.wiki/domain/find-a-store.md` (section 7: unregistered path, layout, sticky UI, config images)
  - `.wiki/INDEX.md` (Layer 2C one-line summary)
- **Newly verified**:
  - `/find-a-store/test-ride` is not a route. It matches `pages/_.vue` and renders Bloomreach `dynamic-page-container`, or 404 when that path has no CMS document.
  - The finder has no Vue hire, subscription, or FAQ block. The booking UI is a fixed overlay on `StoreFinder.vue`, not a bottom tray, and a new page does not inherit it.
  - `vue-storefront/config` can store images on other sections. It has no test-ride page section. Finder headings are Vue i18n.
- **Not verified live**: The Bloomreach page document at `/find-a-store` or `/find-a-store/test-ride` was not fetched.

---

## [2026-10-14] query-fileback | BS-3801 page-shell route mount
- **Actor**: `codebase-navigator`
- **Operating mode**: Scout (read-only product code). Writes limited to `.wiki/`.
- **Verified commit**: `brompton-vsf` `dev` @ `0a068e28` (`0a068e281f008dd6860dc5165d2b8417fcaded02`). HEAD is `dev`, matching `origin/dev`.
- **Pages updated**:
  - `.wiki/domain/find-a-store.md` (section 7: no `router-view`, sibling route, how a non-catch-all page mounts `<br-component>`)
  - `.wiki/INDEX.md` (Layer 2C one-line summary)
- **Newly verified**:
  - No page file contains `<router-view>`. A child beside `/find-a-store/stores/:id` does not mount its own component. `/find-a-store/test-ride` must be a sibling route with its own component.
  - `<br-page>` and `<br-component>` come from `Vue.use(BrSdk)` in `plugins/bloomreach-vue-sdk.js`. Product and category pages mount their own container names inside the layout’s `<br-page>`. An explicit Vue route does not render `dynamic-page-container`.
- **Not verified live**: The Bloomreach document at `/find-a-store/test-ride` was not fetched.

---

## [2026-10-15] query-fileback | BS-3802 model lines
- **Actor**: `codebase-navigator`
- **Operating mode**: Scout (read-only product code). Writes limited to `.wiki/`.
- **Verified commit**: `brompton-vsf` `dev` @ `0a068e28` (`0a068e281f008dd6860dc5165d2b8417fcaded02`, `2026-10-14 10:42:57 +0530`). HEAD is still that commit.
- **Pages updated**:
  - `.wiki/domain/find-a-store.md` (bike-type dropdown order, one-flag filter, electric G field name, no Electric A Line or Renewed)
  - `.wiki/domain/book-a-test-ride.md` (exact `true` on the overlay, single select, label string submitted)
  - `.wiki/domain/page-surfaces.md` (`Product.type` is physical/digital; `LINE_LOGOS` includes Electric A Line)
  - `.wiki/INDEX.md` (Layer 2C rows)
- **Newly verified**:
  - Finder bike dropdown defaults to All Bike Types (`*`). Order is A, C, P, T, G, then Electric C, P, T, G. `Electric_G_Line_Dealer__c` is the only electric flag with a `_Dealer` suffix.
  - The overlay keeps `attribute.value === 'true'` and appends `Not Sure`. The filter and the details list lowercase the value.
  - Accessory `LINE_LOGOS` has `'electric a line'`. `StoreAttributeName` does not.
- **Not verified live**: Randem store attributes and BigCommerce product payloads were not called.

---

## [2026-10-15] query-fileback | BS-3803 map camera and list paging
- **Actor**: `codebase-navigator`
- **Operating mode**: Scout (read-only product code). Writes limited to `.wiki/`.
- **Verified commit**: `brompton-vsf` `dev` @ `0a068e28` (`0a068e281f008dd6860dc5165d2b8417fcaded02`). `git rev-parse HEAD` on branch `dev` returned that SHA. Status was `## dev...origin/dev`.
- **Pages updated**:
  - `.wiki/domain/find-a-store.md` (map camera, omitted gesture options, marker vs popup, full list, invalid search)
  - `.wiki/INDEX.md` (Layer 2C find-a-store one-line summary)
- **Newly verified**:
  - The map constructor does not pass `gestureHandling`, `scrollwheel`, `disableDoubleClickZoom`, or `draggable`. Zoom is `fitBounds` of the place viewport, or center plus zoom `12`. Result changes do not refit the camera to pins.
  - A marker click toggles the popup. Navigation is a click on that popup. The result list renders every filtered store. There is no four-card page and no Load more control.
  - An unresolved typed search nulls `sf_results` and shows the i18n Sorry copy. The map watch leaves the camera where it was and the marker pass clears the pins.
- **Not verified live**: Google Maps, Randem, and Bloomreach were not called.

---

## [2026-10-15] query-fileback | de-checkout-address
- **Actor**: `codebase-navigator`
- **Operating mode**: Scout (read-only product code). Writes limited to `.wiki/`.
- **Verified commits** (branch `dev`, `git rev-parse HEAD`):
  - `brompton-cornerstone` @ `25dff781` (full `25dff781860faba6a103c3845db8224a4880da61`, `2026-03-19`). `git diff dev origin/main` was empty for `assets/js/theme/checkout.js` and `assets/js/theme/custom/subscriptionValidate.js`.
  - `brompton-integrations` @ `edfdf56` (full `edfdf56bea8f68c7b3d14a43c5052f56c5fe42aa`, `2026-06-24`).
- **Pages updated**:
  - `.wiki/architecture/brompton-cornerstone.md` (section 5: shipping country replacement, JobRad Austria flag, subscription Onfido fill and summary match)
  - `.wiki/architecture/brompton-integrations.md` (section 5: Onfido address metafield shape)
  - `.wiki/INDEX.md` (Layer 2A one-line summaries)
- **Newly verified**:
  - Shipping `#countryCodeInput` options are replaced from channel metafield `Channel Locations` / `allowedShippingCountries` when that array is non-empty (`checkout.js:278-313`). No `AT` literal. Billing `countryCode` is not rewritten. Live DE country rows are not in the repo.
  - `display_jobrad_for_austrian_addresses` only controls the JobRad payment row (`checkout.js:647-660`). Prod config is false (`overrides/config/config-prod.json:370`).
  - Subscription checkout writes Onfido `line_1`, `city`, `postcode`, and `iso3`→`iso` into the shipping form, then rejects the step unless the summary text includes those values (`subscriptionValidate.js:3-75`). That match does not run for a resolved non-subscription cart.
  - The webhook stores `line_1`, `city`, `postcode`, and alpha-3 `country` (`verificationWebhookProcessorService.ts:140-149`). The unit expectation for Great Britain is `GBR`.
- **Not verified live**: BigCommerce channel metafields, `/internalapi/v1/shipping/countries`, and Onfido were not called. No dealer-address function was found in checkout JS.

---

## [2026-10-15] query-fileback | BS-3803 location-button errors
- **Actor**: `codebase-navigator`
- **Operating mode**: Scout (read-only product code). Writes limited to `.wiki/`.
- **Verified commit**: `brompton-vsf` `dev` @ `0a068e28` (full `0a068e281f008dd6860dc5165d2b8417fcaded02`). `git rev-parse HEAD` on branch `dev` returned that SHA. Commit subject: `change pwd reset to dedicated page (#1805)`.
- **Pages updated**:
  - `.wiki/domain/find-a-store.md` (location button options and which geolocation failures share “Something went wrong.”)
- **Newly verified**:
  - `getCurrentPosition` uses `enableHighAccuracy: false`, `timeout: 10000`, `maximumAge: 30000`, then Geocoder (`StoreFinderForm.vue:233-244`).
  - Only permission-denied has its own sentence. Timeout and other codes use “Something went wrong.” The unit test does not pass timeout code `3` and does not assert the option object.
- **Not verified live**: Google Geolocation and Geocoder were not called. No `/find-a-store/test-ride` page file exists.

---

## [2026-10-19] evolve | Local Graphify free-tier graph for code recon
- **Mode**: `feature`
- **Why**: Code recon was spending large Grep/Read passes on call chains the local AST graph can answer in a short subgraph. Graphify here is the free local code-structure map (`graphifyy` 0.9.92, `--code-only`, no cloud API). It does not replace `.wiki/`.
- **Layer 3 Files Updated**: `scripts/graphify-sync.ps1`, `.cursor/mcp.json`, `.cursor/agents/codebase-navigator.md`, `.cursor/agents/blast-radius-auditor.md`, `.cursor/agents/wiki-cartographer.md`, `.cursor/skills/extract-architecture/SKILL.md`, `.cursor/skills/stow-knowledge/SKILL.md`, `.cursor/skills/wiki-lint/SKILL.md`, `.cursor/skills/refine-story/SKILL.md`, `.cursor/skills/technical-analysis/SKILL.md`, `.cursor/rules/00-core-colleague-and-safety.mdc`, `AGENTS.md`, `README.md`, `USAGE_GUIDE.md`
- **Not installed**: `.cursor/rules/graphify.mdc` (`graphify cursor install` was not run)
- **Rule Line Budgets**: `00-core` (39/75), `01-arch` (37/75), `02-triage` (34/75)
- **Installed CLI**: `uv tool install "graphifyy[mcp,terraform,leiden]" --python 3.12` (Python 3.15 has no prebuilt `tree-sitter` wheel on this machine)
- **Graphs written** (outside product git trees): `vsf` 4533 nodes, `cornerstone` 712 nodes, `integrations` 2579 nodes, merged workspace 7820 nodes / 18449 edges. `brompton-vsf` `built_at_commit` `0a068e281f008dd6860dc5165d2b8417fcaded02`. Product `git status` stayed clean.
- **Fail-loud limits on 0.9.92**: `.md` is classified as a document, so `--code-only` and `GRAPHIFY_BACKEND=none` skip `.wiki/` (the wiki extract exited 1 and was ignored). Vue `<template>`, Stencil `.html`, and runtime string keys are still invisible. `save-result` uses `--memory-dir`, not `--graph`. `reflect` has no `--if-stale`. Merge tags are the folder names `vsf`, `cornerstone`, and `integrations`. The merged graph has no single `built_at_commit`.

---

## [2026-10-19] evolve | Bug Triage, Probable RCA & Surgical Fix Plan (`/triage-bug`)
- **Mode**: `feature`
- **Why**: The workflow supported Story Co-BA refinement (`/refine-story`) but had no dedicated path for Jira Bug intake, Severity vs. Priority scoring, Symptom vs. Probable Root Cause Analysis, duplicate/noise filtering, Disposition, or a surgical Fix Plan. Grounded in Plane.so triage lifecycle + JigNect AI-driven bug triage / RCA practices, adapted to Brompton Scout Mode and the existing 4-artifact dashboard contract.
- **Layer 3 Files Updated**:
  - **New**: `.cursor/skills/triage-bug/SKILL.md`, `.scratch/work/_templates/bug-brief.template.md`
  - **Updated**: `.scratch/work/_templates/manifest.schema.json` (`bugTriage` object), `.cursor/agents/ba-refinement-analyst.md` (Bug Triage & RCA Audit Protocol), `.cursor/agents/codebase-navigator.md` (Symptom-to-RCA call-chain tracing), `.cursor/rules/00-core-colleague-and-safety.mdc`, `.cursor/rules/02-ba-triage-discipline.mdc`, `dashboard/server.mjs`, `dashboard/public/app.js`, `dashboard/public/index.html`, `AGENTS.md`, `README.md`, `USAGE_GUIDE.md`
- **Rule Line Budgets**: `00-core` (40/75), `01-arch` (37/75), `02-triage` (41/75) — all under the 75-line anti-bloat cap
- **Dashboard behavior**: `ticketType === 'BUG'` + `REFINING` recommends `/triage-bug`; new Bug tickets scaffold `bug-brief.template.md` and initialize `bugTriage`; Severity / Priority / RCA Confidence / Disposition badges render in the ticket UI
- **Safety unchanged**: Jira remains 100% read-only; Git remains human-controlled; Probable RCA is always a hypothesis with Confidence + Alternatives + Next Verification Step until verified

---

## [2026-10-19] query-fileback | BS-3795 de-checkout lang and history
- **Actor**: `codebase-navigator`
- **Operating mode**: Scout (read-only product code). Writes limited to `.wiki/`.
- **Verified commits** (`git rev-parse HEAD`, branch `dev`):
  - `brompton-cornerstone` @ `25dff781` (full `25dff781860faba6a103c3845db8224a4880da61`). `checkout.js` last touched by that commit on `2026-03-19`. `git diff dev origin/main` was empty for `checkout.js` and `subscriptionValidate.js`.
  - `brompton-integrations` @ `edfdf56` (full `edfdf56bea8f68c7b3d14a43c5052f56c5fe42aa`, HEAD `2026-06-24`). Onfido address copy last touched `22cf511` (`2025-07-07`).
  - `brompton-vsf` @ `0a068e28` (full `0a068e281f008dd6860dc5165d2b8417fcaded02`, HEAD `2026-10-14`).
- **Pages updated**: `.wiki/architecture/brompton-cornerstone.md` (section 5 closing notes)
- **Newly verified**:
  - `lang/de.json` has never had `checkout.countryWarning` or `checkout.subscriptionCountryWarning`. English and Japanese do.
  - No dealer or B2B commit exists in this theme. No August checkout.js commit is on `dev`.
  - No unit test covers `checkout.js` or `subscriptionValidate.js`. My Account shipping uses the same allow-list (`ShippingDetails.vue:19`) and does not call `limitShippingCountries`.

---

## [2026-10-19] evolve | Ticket Panel Hierarchy, Chronological Epic Tree & Interactive UML Map
- **Mode**: `feature`
- **Why**: The Ticket Panel was visually cluttered (many badges per card, permanently expanded filter dropdowns) and listed tickets flat alphabetically, with no Epic→story tree, no chronological implementation order, and no single big-picture Epic/UML diagram.
- **Layer 3 Files Updated**:
  - `.scratch/work/_templates/manifest.schema.json` (`implementationOrder`, `implementationPhase`, `dependsOn`, `umlLayer`, `epicRoadmap`)
  - `.scratch/work/BS-3798/manifest.json` through `BS-3803/manifest.json` (populated chronological roadmap for BS-3798's 15 child stories)
  - `dashboard/server.mjs` (`buildEpicHierarchies()`, overview `epicHierarchies`, PATCH/POST hierarchy fields)
  - `dashboard/public/index.html`, `dashboard/public/app.js`, `dashboard/public/styles.css` (compact tree sidebar, Filters toggle, All Roadmap vs Scaffolded, Epic & UML Map modal)
  - `.cursor/skills/refine-story/SKILL.md`, `USAGE_GUIDE.md`, `README.md`
- **Rule Line Budgets**: unchanged (`00-core` / `01-arch` / `02-triage` — no `.mdc` edits)
- **Generic for future Epics**: hierarchy is driven by `epicRoadmap` + `parentEpicId` + brief.md matrix fallback, not hardcoded ticket IDs in the UI
- **Safety unchanged**: Jira remains 100% read-only; Git remains human-controlled

---

## [2026-10-19] evolve | Dual Technical Analysis (Tier S/M/L Jira + 9-Point AI Spec) & Dev Total SPs
- **Mode**: `feature`
- **Why**: Jira Technical Analysis was a rigid 9-section code dump for every ticket size, hard for PO/QA/Delivery Lead to scan, and Dev Total SPs were not calculated or shown in the local dashboard. Industry Three-Amigos / proportional documentation standards (Atlassian, Public Agile, Microsoft Engineering Playbook) plus Brompton Confluence (`1 SP` ≈ 4h tracked) require size-adaptive Jira copy and a separate AI-agent implementation spec.
- **Layer 3 Files Updated**:
  - `.scratch/work/_templates/jira-tech-analysis.template.md` (Tier S Concise / M Standard / L Deep)
  - `.scratch/work/_templates/agent-tech-spec.template.md` (new — full 9-Point AI-Agent Spec)
  - `.scratch/work/_templates/manifest.schema.json` (`devStoryPoints`, `artifacts.agentTechSpec`)
  - `.cursor/skills/technical-analysis/SKILL.md` (dual output + 4-factor SP rubric + auto tier)
  - `.cursor/skills/implement-ticket/SKILL.md`, `senior-review/SKILL.md`, `triage-bug/SKILL.md` (read `agent-tech-spec.md` with Jira fallback; bug Stage 7 dual output)
  - `USAGE_GUIDE.md`, `README.md`
  - `dashboard/server.mjs`, `dashboard/public/app.js`, `dashboard/public/styles.css` (agent artifact, Jira vs AI Spec toggle, SP badges / factor card, Epic SP sum)
- **Backfill**:
  - Migrated full 9-Point specs → `agent-tech-spec.md` for `BS-3795`, `BS-3801`, `BS-3803`
  - Wrote proportional `jira-tech-analysis.md`: `BS-3795` Tier M `2.5 SP`, `BS-3801` Tier M `3.0 SP`, `BS-3803` Tier L `5.0 SP`
  - Populated `devStoryPoints` on `BS-3795`, `BS-3799`, `BS-3800`, `BS-3801`, `BS-3802`, `BS-3803`
- **Rule Line Budgets**: unchanged (no `.mdc` edits; 75-line cap preserved)
- **Safety unchanged**: Jira remains 100% read-only; Git remains human-controlled; product repos untouched (Scout / Layer 3 only)

---

## [2026-10-19] evolve | Natural prose for Jira Technical Analysis
- **Mode**: `feature`
- **Why**: `/technical-analysis` was copying template labels and compressed fragments into the Jira field. BS-3803 showed this as "closest-store section", "A refusal that falls back", "Benchmarks: BS-3429, BS-3801", "(Step-by-Step)", a roster of all 11 shops, and "Allow, deny, and timeout."
- **Layer 3 Files Updated**:
  - `.scratch/work/_templates/jira-tech-analysis.template.md` (colleague headings, full-sentence prompts, no country roster, sizing comparisons with SP and scope)
  - `.scratch/work/_templates/agent-tech-spec.template.md` (storefront inventory stays; "same path on" hint removed)
  - `.scratch/work/_templates/manifest.schema.json` (`referenceTickets` must match `BS-XXXX (Y.Y SP — scope)`)
  - `.cursor/skills/technical-analysis/SKILL.md` (Section 6 checklist is a finish gate)
  - `.cursor/skills/triage-bug/SKILL.md` (Stage 7 runs that same checklist)
  - `.cursor/rules/00-core-colleague-and-safety.mdc` (the five failing shapes named on the telegraphic-prose rule)
  - `dashboard/public/app.js` (Dev SP card label is "Sizing comparisons")
  - `USAGE_GUIDE.md` (Stage 4 names the checklist)
- **Rule Line Budgets**: `00-core` (42/75), `01-arch` (37/75), `02-triage` (40/75)
- **Safety unchanged**: Jira remains 100% read-only; Git remains human-controlled

---

## [2026-10-19] evolve | Humanizer writing pass on scoped workflow prose
- **Mode**: `feature`
- **Why**: Product Owner questions, Jira Technical Analysis narrative, pull request summaries, the QA "what was built" list, `/teach` explanations, the refinement defence section, `README.md`, and `USAGE_GUIDE.md` should read like a colleague wrote them. The pass must not change headings, fences, checklists, or sizing strings the dashboard and the technical-analysis gates depend on.
- **Layer 3 Files Updated**:
  - `.cursor/skills/humanizer/SKILL.md` (upstream v3.1.0, MIT, plus a pointer to the overrides)
  - `.cursor/skills/humanizer/LICENSE`
  - `.cursor/skills/humanizer/brompton-overrides.md` (scope, precedence, self-check)
  - `.cursor/skills/refine-story/SKILL.md`, `triage-bug/SKILL.md`, `technical-analysis/SKILL.md` (gate 9), `implement-ticket/SKILL.md`, `teach-me/SKILL.md`
  - `.cursor/agents/colleague-teacher.md`
  - `.cursor/skills/evolve-workflow/SKILL.md` (sync-matrix row for future guide edits)
  - `.cursor/rules/00-core-colleague-and-safety.mdc` (one scoped-prose bullet)
  - `AGENTS.md`, `README.md`, `USAGE_GUIDE.md`
- **Rule Line Budgets**: `00-core` (43/75), `01-arch` (37/75), `02-triage` (40/75)
- **Safety unchanged**: Jira remains 100% read-only; Git remains human-controlled; product repositories untouched

---

## [2026-10-21] query-fileback | BS-3804 contact-field limits on the test-ride overlay
- **Actor**: refine-story (Scout)
- **Verified commit**: `brompton-vsf` `dev` @ `0a068e28`
- **Pages updated**: `.wiki/domain/book-a-test-ride.md` (section 3.5 button binding corrected; section 3.6 added), `.wiki/INDEX.md`
- **Newly verified**:
  - `StoreFinderBTRF.vue:87` disables Send when vee-validate reports the form invalid, and also while `randemLoading` is true. The overlay never scrolls to the first error.
  - Phone is optional (`StoreFinderBTRF.vue:30-36`). The input has no dialling-code default. `StoreFinderContactFormField.vue:11-19` sets no `autocomplete` attribute.
  - The customer-profile command omits `bike_type` (`testRideService.ts:124-129`). The `test_ride_enquiry` event includes it (`testRideService.ts:149`). Joi still requires non-empty `testRideDate` and `testRideTime` (`testRideService.ts:257-258`).
  - Global's default search centre is ISO `GB` (`composables/useStoreFinder/assets/index.ts:53-55`). That record has no dialling code.

---

## [2026-10-21] query-fileback | BS-3807 shop-card contact actions and missing confirmation
- **Actor**: refine-story (Scout)
- **Verified commit**: `brompton-vsf` `dev` @ `0a068e28`
- **Pages updated**: `.wiki/domain/book-a-test-ride.md` (section 3.7), `.wiki/INDEX.md`
- **Newly verified**:
  - Phone on the shop card is `tel:` with spaces removed, and only when `phone` is non-empty (`StoreFinderDetails.vue:27-36`). Directions use latitude and longitude (`StoreFinderDetails.vue:132-134`). `mapUrl` is unread. The shop email is not a `mailto`.
  - A successful overlay submit calls `closeHandler` and does not navigate (`StoreFinderBTRF.vue:231-255`). There is no confirmation panel.
  - `SfBottomModal` is used by `CountrySelector.vue`, mounted from the header on the default layout. `isBookTestRideFormOpen` lives on the module-level `reactive` state in `useUiState`.

---

## [2026-10-21] query-fileback | BS-3805 dealer email send result
- **Actor**: refine-story (Scout)
- **Verified commit**: `brompton-vsf` `dev` @ `0a068e28`
- **Pages updated**: `.wiki/domain/book-a-test-ride.md` (section 4.3), `.wiki/INDEX.md`
- **Newly verified**:
  - `triggerTransactionalEmail` returns `{ is_valid: false }` and sets status 500 without throwing (`bloomreachEngagementService.ts:47-50`). `sendBookTestRideEmail` ignores that return and still returns `{ is_valid: true }` (`testRideService.ts:72-95`).
  - `RandemLocationInformation.timezone` exists (`composables/useRandem/types/index.ts:50`). The nearby mock sets it to `null`.

---

## [2026-10-21] query-fileback | BS-3806 customer acknowledgement ceiling
- **Actor**: refine-story (Scout)
- **Verified commit**: `brompton-vsf` `dev` @ `0a068e28`
- **Pages updated**: `.wiki/domain/book-a-test-ride.md` (section 4.2), `.wiki/INDEX.md`
- **Newly verified**:
  - `BRETransactionEmailRequestBody` has no sender and no subject (`integrations/src/service/types.ts:163-180`). Recipient `language` comes from the storefront locale and falls back to `en` (`bloomreachEngagementService.ts:13-27`).
  - The shop phone, the `tel:` link, the address line, and the Google Maps directions URL already exist on the store details panel (`StoreFinderDetails.vue:9-11`, `:28-31`, `:132-134`). `RandemLocationInformation.phone` is `composables/useRandem/types/index.ts:62`.

---

## [2026-10-21] query-fileback | BS-3808 sticky bottom bar overlap
- **Actor**: codebase-navigator (Scout)
- **Verified commit**: `brompton-vsf` `dev` @ `0a068e28`
- **Pages updated**: `.wiki/domain/page-surfaces.md` (Bottom edge), `.wiki/INDEX.md`
- **Newly verified**: The default layout has no `bottom: 0` bar and no unit spec. Mobile nav, the PLP filter sheet, and `SfBottomModal` (`isCountrySelectorModalOpen`) cover the bottom edge when open. No `scroll-padding`. No Vue chat widget; `embedded_svc` is an unused window type. Salesforce articles are the CMS type `vuestorefront:SalesforceArticle`, not a route.

---

## [2026-10-21] query-fileback | BS-3808 geo popup and Engage weblayer caller check
- **Actor**: refine-story (Scout)
- **Verified commit**: `brompton-vsf` `dev` @ `0a068e28`
- **Pages updated**: `.wiki/domain/page-surfaces.md` (Engage startup under Bottom edge), `.wiki/INDEX.md`
- **Newly verified**:
  - End-to-end `handleGeoPopup` closes `a[class*="closetext"]` (`e2e/helpers/popupHandler.ts:26-28`). That node is not in any Vue file. The header country picker is a separate `SfBottomModal`.
  - `app.html:6-15` lists `showWebLayer` and pre-inits non-personalised weblayers. `useExponeaStartup` (`composables/useExponeaStartup/index.ts:9-18`) only calls `exponea.start()`. No Vue file calls `showWebLayer`.

---

## [2026-10-21] query-fileback | BS-3809 weblayer startup and session storage
- **Actor**: refine-story (Scout)
- **Verified commit**: `brompton-vsf` `dev` @ `0a068e28`
- **Pages updated**: `.wiki/domain/page-surfaces.md` (Engage weblayer startup and visit memory), `.wiki/INDEX.md`
- **Newly verified**:
  - `app.html:6-15` loads the Exponea snippet with `showWebLayer`, `reloadWebLayers`, and `non_personalized_weblayers: true`, which pre-inits before `exponea.start()`.
  - `useExponeaStartup` (`composables/useExponeaStartup/index.ts:9-18`) starts the SDK immediately, or after Cookiebot marketing consent when `configRequireMarketingConsentForExponeaSdkInitialization` is true (`stores/configStore.ts:35-37`). No Vue file calls `showWebLayer` or `reloadWebLayers`.
  - `brompton-vsf` has no `sessionStorage` usage. `localStorage` in `composables/useCart/index.ts:398-407` survives the next visit.

---

## [2026-10-21] query-fileback | BS-3810 article card insertion points
- **Actor**: refine-story (Scout)
- **Verified commit**: `brompton-vsf` `dev` @ `0a068e28`
- **Pages updated**: `.wiki/domain/page-surfaces.md` (inline article card), `.wiki/INDEX.md`
- **Newly verified**:
  - Blog related articles render after the HTML body (`pages/BlogArticle.vue:23-36`), so halfway through the article is earlier than halfway down the page.
  - Home and block-built guides share `pages/_.vue` (`dynamic-page-container`). `RenderContent.vue` has no guide flag.
  - `e2e/spec/content/salesforceArticle.spec.ts:6-18` is skipped ("will not be using these pages for MLP") and opens `/salesforce-article-test-page`.
  - No article component measures scroll percent. `StickyBanner.vue:132-140` toggles the top content banner. `Category.vue` uses `IntersectionObserver` for paging.

---

## [2026-10-21] query-fileback | BS-3811 PDP test-ride link surfaces
- **Actor**: `codebase-navigator`
- **Operating mode**: Scout (read-only product code). Writes limited to `.wiki/`.
- **Verified commit**: `brompton-vsf` `dev` @ `0a068e28`.
- **Pages updated**: `.wiki/domain/book-a-test-ride.md`, `.wiki/domain/page-surfaces.md`, `.wiki/INDEX.md`
- **Newly verified**:
  - Reviews scroll target is the class `.product__reviews-section` (`Product.vue:406`). `ProductReviews` has no id. Sticky-bar menu clicks scroll; a CTA with `link` navigates.
  - `search()` clears results when geometry is missing and does not prompt geolocation (`useStoreFinder/index.ts:28-32`). There is no `pages/Product/Product.spec.ts`.
  - `LINE_LOGOS` keys are `'c line'` and `'electric c line'`. `'C LINE ELECTRIC'` misses. The on-page bike check is the parent category slug containing `bikes` (`Product.vue:879-883`).

---

## [2026-10-21] query-fileback | BS-3813 test-ride dataLayer
- **Actor**: refine-story (Scout)
- **Verified commit**: `brompton-vsf` `dev` @ `0a068e28`
- **Pages updated**: `.wiki/domain/book-a-test-ride.md` (analytics ceiling), `.wiki/INDEX.md`
- **Newly verified**:
  - `pages/TestRide/TestRide.vue` is not in the repo. No Vue or TypeScript file sets `page_type`, `impression`, or `minimise` on a dataLayer event.
  - `@nuxtjs/gtm` uses `pageViewEventName: 'page_view'` and `enabled` is true only when `NODE_ENV === 'production'` (`nuxt.config.js:277-283`).
  - `DataLayerGTM` is an open bag (`types/index.ts:44-47`). The market name is `storefrontConfig.name` (`composables/useStoreFinder/index.ts:10`).
  - Shop list links use `locationInformation.locationId` (`StoreFinderResults.vue:3-6`). `storeExternalId` is a second field (`composables/useRandem/types/index.ts:47-48`).


---

## [2026-10-21] evolve | Dual-host (Cursor + Claude Code) host-blind workflow and cloneable repo
- **Mode**: `feature`
- **Layer 3 Files Updated**: `CLAUDE.md` (new), `AGENTS.md` (§5, §6), `.cursor/rules/00-core-colleague-and-safety.mdc` (§4 tiers), all `.cursor/skills/*/SKILL.md` banners (Fast/Standard/Deep), `ba-refinement-analyst` and `blast-radius-auditor` frontmatter (`disallowedTools`), `.claude/settings.json` + `.claude/skills|agents` mirrors, `scripts/hooks/guard-shell.ps1` (accepts both hook payloads), `scripts/setup-workspace.ps1`, `scripts/mcp.template.json`, `scripts/graphify-sync.ps1` (finds repos inside or beside the workspace), `.gitignore`, dashboard labels and hook status, `evolve-workflow` sync matrix, `README.md`, `USAGE_GUIDE.md`
- **Rule Line Budgets**: `00-core` (45/75), `01-arch` (37/75), `02-triage` (40/75)
- **Safety core**: Jira read-only and Git human-controlled guardrails unchanged; the shell guard now also protects Claude Code.

## [2026-10-21] evolve | Humanizer workflow hardening and artifact backfill
- **Mode**: `retro`
- **Why**: Human-facing prose still carried tells after the first Humanizer pass: sections 1 and 4 of `brief.md` and the defence section of `agent-tech-spec.md` were out of scope, Gate 2 pushed QA bullets into repeated "The tester" openings, the PO template had no zero-question branch, and the self-check missed split contrasts, repeated openings, and curly quotes.
- **Layer 3 Files Updated**: `.cursor/skills/humanizer/brompton-overrides.md` (overrides 9 to 12, wider scope, longer self-check), `refine-story`, `triage-bug`, `technical-analysis`, `evolve-workflow` skills, `ba-refinement-analyst` agent, `po-questions`, `jira-tech-analysis`, `brief`, `bug-brief`, and `agent-tech-spec` templates, `00-core` and `01-arch` rules (`measure: 'mi'` fix, host-blind wording), `AGENTS.md`, `README.md`, `USAGE_GUIDE.md`, `dashboard/server.mjs` (search skips `_` folders). `.claude/` mirrors refreshed with `scripts/setup-workspace.ps1`.
- **Backfill**: `BS-3795` Jira analysis rewritten, `BS-3802`/`BS-3803` QA bullets reworded, nine zero-question PO fences shortened, "What we reuse" lines given verbs, curly quotes removed, host-specific model names replaced with tiers. The scratch `_humanizer-trial` folder was removed.
- **Not verified**: the `BS-3431` and `BS-3662` scope strings reused for `BS-3795` sizing come from other tickets in this workspace, not from Jira.
- **Rule Line Budgets**: `00-core` (45/75), `01-arch` (37/75), `02-triage` (40/75)
- **Safety unchanged**: Jira remains read-only; Git remains human-controlled; dashboard parsers passed on all 17 tickets.
## [2026-10-21] evolve | Dashboard UX refactor (stepper, next-step bar, triage cards, wave sidebar, editor safety)
- **Mode**: `feature`
- **Why**: The Overview tab printed sections 2 and 4 of `brief.md` twice, the stage was a bare dropdown, a 15-story Epic was one flat list, and a live reload could discard scroll position or collapse open sections. The design choices follow the reconciled claims from the Upslide best-practice list, the UX Design Institute 2026 principles, and Laws of UX (chunking, Hick's, Fitts's, Tesler's, Doherty).
- **Files Updated**: `dashboard/server.mjs` (brief parser now returns preamble, trailing sections, Q&A pairs, and bucket counts; recommended action returns stage index and frontier reason), `dashboard/public/app.js`, `dashboard/public/styles.css`, `dashboard/public/index.html`, `README.md`, `USAGE_GUIDE.md`.
- **Also fixed**: fenced blocks whose label is a citation such as `43:52:path` were mispaired by the Markdown reader and swallowed the Mermaid diagram that followed. The reader now accepts any label text.
- **Verified**: `node --check` on both scripts, `/api/tickets/*` payloads (BS-3799 and BS-3795), and a headless browser run that opened a story and a bug, used the filters and shortcuts, and confirmed the unsaved-edit prompt. No console errors.
- **Rule Line Budgets**: `00-core` (45/75), `01-arch` (37/75), `02-triage` (40/75). No rule, skill, or agent file changed.
- **Safety unchanged**: Jira remains read-only; Git remains human-controlled; no dependency was added to `dashboard/`.

## [2026-10-21] evolve | Jira story drift alerts, 3x-daily check, and /sync-ticket
- **Mode**: `feature`
- **Layer 3 Files Updated**: `.cursor/skills/sync-ticket/SKILL.md` (new); drift gates in `bearings`, `refine-story`, `triage-bug`, `technical-analysis`, `implement-ticket`; `00-core` and `02-triage` rules; `AGENTS.md`; `README.md`; `USAGE_GUIDE.md`; `manifest.schema.json` (`jiraSync`); `.env.example`; `.gitignore`.
- **Code**: `dashboard/jira-sync.mjs` (read-only Jira checker, slots 09:00/14:00/20:00, CLI for agents); `dashboard/server.mjs` (scheduler, `/api/jira/*`, stale-aware next step); notification bell and panel in `dashboard/public/`.
- **Rule Line Budgets**: `00-core` (45/75), `01-arch` (37/75), `02-triage` (42/75)
- **Safety unchanged**: Jira stays read-only (GET only); detection never edits `brief.md`, `po-questions.md`, or tech specs; Git stays human-controlled.
- **Not verified live**: No Jira token was available, so the live Jira fetch was not run. The diff logic was checked with a mock fingerprint, and the unconfigured API paths were exercised against a running dashboard.

## [2026-10-21] evolve | 3D agent robot companion and shared world-zone engine
- **Mode**: `feature`
- **Layer 3 Files Updated**: `README.md` and `USAGE_GUIDE.md` (dashboard sections); `.gitignore` (`/.scratch/agent-sessions.json`). No rule, skill, or agent file changed.
- **Code**: `dashboard/server.mjs` (six world zones, six bot roles, file-change classifier, idle sweep after 45 seconds, `/api/agents` spawn/patch/delete, `agentState` in `/api/overview`, `agent-state-updated` server event); `dashboard/public/robot-companion.js` (`createAgentRobotMesh` factory, single-robot stage, 2D fallback); `dashboard/public/robot-pod.js` (pod controller); `dashboard/public/index.html`, `styles.css`, `app.js`.
- **Why**: Gives the dashboard a live picture of agent activity and a shared state model that the planned 3D Isometric World page can reuse.
- **Verified**: `node --check` on all four scripts; a dashboard run on port 4399 returned the squad, spawned and removed an agent, rejected a ticket-less `/refine-story`, and served the robot module. The 3D rendering itself was not opened in a browser in this session.
- **Rule Line Budgets**: `00-core` (45/75), `01-arch` (37/75), `02-triage` (42/75)
- **Safety unchanged**: Jira stays read-only; Git stays human-controlled; spawning an agent only records state and copies a slash command, and it starts no process.

## [2026-10-21] evolve | Implementation layer hardening (14 verified claims)
- **Mode**: `feature`
- **Why**: A research pass over `/implement-ticket`, the shell guard, the dashboard, and the review and stow handoffs found failure modes that real tickets would hit: no per-repository test commands, a pre-approved Working Fallback in dashboard prompts, no prerequisite check, a guard that `git -C` could bypass, unfilled scaffold files that looked like finished specs, and stage transitions that never completed.
- **Layer 3 Files Updated**: `.cursor/skills/implement-ticket/SKILL.md` (repository mount, spec completeness, and prerequisite gates; 2x failure circuit breaker; repository command matrix; Postman and handover rules), `technical-analysis`, `senior-review`, and `stow-knowledge` skills (stage transitions, Bloomreach fallback wording, `NODE_ENV=test` logger trap, Graphify sync before stow, working-tree citation rule), `.cursor/rules/01-brompton-architecture.mdc`, `.wiki/invariants/cross-system-contracts.md`, `agent-tech-spec.template.md`, `manifest.schema.json` (`artifacts.postmanCollection`), `scripts/hooks/guard-shell.ps1`, `scripts/setup-workspace.ps1`, `.gitignore`, `dashboard/server.mjs`, `dashboard/public/app.js`, `BS-3795` and `BS-3799` manifests.
- **Rule Line Budgets**: `00-core` (45/75), `01-arch` (37/75), `02-triage` (42/75)
- **Safety**: Jira stays read-only and Git stays human-controlled. The guard now also blocks `git -C ... commit/push`, `checkout --`, `restore`, `stash drop/clear`, `branch -D`, and implicit-POST `curl` calls to Jira.
- **Verified**: guard cases run through the hook payload (deny and allow as intended), `node --check` on both dashboard scripts, and the dashboard API on a temporary port. Jest and the product repositories were not available here.

## [2026-10-22] query-fileback | BS-1461 dictionary inventory
- **Actor**: codebase-navigator (Scout)
- **Verified**: `brompton-vsf` `dev` @ `0a068e28` (`0a068e281f008dd6860dc5165d2b8417fcaded02`)
- **Filed**: Date-picker last-token split at `StoreFinderDateTimePicker.vue:337-341` (single space) and submit split at `StoreFinderBTRF.vue:194-196`. Contact form passes no dropdown. Store-type `name` is not the `Level__c` string. Bike filter uses `bikeType.value`. `ja.js` capital-N name keys are swapped. `Use my current location` is missing from `en.js`. European `Grid View` / `Map View` / `Store Details` / `Store count` values are still English. Service labels render with no `$t`.
- **Pages**: `.wiki/domain/find-a-store.md`, `.wiki/domain/book-a-test-ride.md`

## [2026-10-22] query-fileback | BS-1461 Find a Store language lookup
- **Actor**: refine-story (Scout)
- **Verified**: `brompton-vsf` `dev` @ `0a068e28`
- **Filed**: Store-type and bike-type dropdowns print English `name` strings with no `$t`. Booking bike options, including `Not Sure`, use the option text as the value. Belgium `en-BE` loads `en.js`. `fallbackLocale` is `en-GB`. The details headings `Product availability:` and `Services available:` are missing from `lang/en.js`.
- **Pages**: `.wiki/domain/find-a-store.md`, `.wiki/INDEX.md`

---

## [2026-10-22] evolve | Live agent bot
- **Mode**: `feature`
- **Why**: The dashboard robot guessed its pose from file writes, so it sat idle while an agent was reading, thinking, or waiting. The `+ Add Agent` button only copied a slash command.
- **Code**: `scripts/hooks/agent-telemetry.mjs` posts structural hook events to the dashboard. `guard-scope.mjs` limits scout writes to `.wiki/` and `.scratch/work/`. `guard-mcp.mjs` blocks Jira writes and GitHub mutations. `dashboard/session-model.mjs` maps those events, and the CLI stream, onto one robot per session. `dashboard/agent-runner.mjs` starts `agent -p --output-format stream-json` for `Run here`. Ship mode adds `--force` only after the bot records an authorisation. File watching remains a fallback when no hook event has arrived for a few minutes.
- **Layer 3**: `scripts/hooks/hooks.json`, `scripts/setup-workspace.mjs` (the script `setup-workspace.ps1` runs), `AGENTS.md` §5, `USAGE_GUIDE.md`, `README.md`, `.gitignore` (`.scratch/agent-runs/`).
- **Verified**: `node --test dashboard/session-model.test.mjs` and `npm test` (guard decisions, hook registration, a hook event creating a robot, and `/implement-ticket` refusing to start without authorisation). A live `/refine-story` was not started from the bot in this pass, and the Cursor prompt deep link was not clicked.
- **Safety**: Jira stays read-only. Git commit, push, merge, and rebase stay blocked. `.wiki/raw` stays immutable. Scout bot runs cannot write product repositories.

## [2026-10-23] stow | BS-3800 — Nearest shop first, Junction pin removed once implemented
- **Pages Updated**: `.wiki/decisions/ADR-001-nearest-store-order.md` (created), `.wiki/domain/find-a-store.md`, `.wiki/domain/book-a-test-ride.md`, `.wiki/invariants/cross-system-contracts.md`, `.wiki/architecture/brompton-vsf.md`, `.wiki/INDEX.md`, `.scratch/work/BS-3800/manifest.json` (`wikiStowed: true`)
- **Key Knowledge Compounded**: Dave (22 Oct 2026) confirmed nearest-first on Find a Store, then shop name when numeric distances match. That replaces the 9 Oct story note that said to leave Find a Store as it is. On `brompton-vsf` `dev` @ `0a068e28` All Stores still pins Junction shops inside `junctionPriorityRadius`, and a missing metafield still uses `40233`. The card still has no accreditation label. The agreed label is the existing pin alt `Brompton Junction Store`. The request form sorts the BS-3799 participating list with the same compare and does not call `getFilteredStores`. The place comes from BS-3803. The live `StoreFinderBTRF` overlay does not sort a shop list.
- **Graphify**: Skipped. This stow records a refinement. No product file was added or renamed. `.scratch/graphify/workspace/graphify-out/graph.json` is not present, so `graphify save-result` was not run.
- **Not verified live**: Randem was not called. The sort facts are the TypeScript on `0a068e28` plus the product answer in the ticket manifest.

## [2026-10-23] feature | Brommie poses and thinking bubble
- **Why**: The robot's head pitched the wrong way when the pointer moved down the page, and every read, search, and edit shared one scanning pose.
- **Code**: `dashboard/session-model.mjs` records an `action` and `actionLabel` from the hook or the bot stream. `dashboard/public/robot-companion.js` plays a pose per action, with a hologram in the hand and a folding Brompton inside the Lead Liaison cube. The head pitch follows the pointer downward. `dashboard/public/robot-pod.js` sizes the thinking bubble to the status line and, on a bot run, the latest reply. `?robotPreview=1` cycles the poses.
- **Verified**: `node --test dashboard/session-model.test.mjs` (11 passing). The dashboard at `http://127.0.0.1:4321/?robotPreview=1` showed the reading document, the editing keyboard, the idle Brompton cube, and a bubble that changed width when the status line changed.
- **Safety**: Jira stays read-only. Git commit, push, merge, and rebase stay blocked. Scout runs still write only under `.wiki/` and `.scratch/work/`. Hooks still omit thinking text.

## [2026-10-23] sync-ticket | BS-3799 — 22 Oct AC edit applied, 600-mile note superseded
- **Pages Updated**: none in `.wiki/`. `.scratch/work/BS-3799/` brief, PO questions, Jira Technical Analysis, agent spec, and manifest. `.scratch/work/BS-3799-3803-expanded-empty-state-requirements.md` marked superseded.
- **Decision recorded**: David Tidy's edit at 16:22 BST on 22 Oct 2026 names Randem Retail as the source, strikes the blank-email exclusion and log, and adds a fixed message for an empty 300-mile search. The request form reuses `checkTestRidesAvailableAtStore` unchanged (already documented in `domain/book-a-test-ride.md:88`). No 600-mile second search. Dev Total SPs stay `1.0`.
- **Fail loud**: `node dashboard/jira-sync.mjs check` and `ack` both failed with "Another Jira MCP check is already running" (32 retries in slot `2026-10-23:afternoon`). The delta was read through Atlassian MCP and the baseline reset by hand. BS-3803 and BS-3812 still cite the superseded note and need `/sync-ticket`.

## [2026-10-23] evolve | Jira sync Windows launch, stale lock expiry, retry cap
- **Mode**: `feature`
- **Why**: A dead `.scratch/work/_jira-check.lock` blocked every scheduled read, and `node dashboard/jira-sync.mjs ack` failed on Windows because `cmd.exe` received the Cursor CLI arguments. A failed slot then started another headless read every minute.
- **Code**: `dashboard/cursor-cli.mjs` starts `versions\<newest>\node.exe` with `index.js` so quotes and multi-line prompts reach the CLI. `dashboard/jira-sync.mjs` drops a lock whose owner is gone, or whose age is past the four-minute check plus five minutes. It waits out the 15-minute retry and stops after three failures when the slot never completed. A ticket missing from the read is that ticket's error, and the other tickets still update.
- **Layer 3 Files Updated**: `USAGE_GUIDE.md` (one sentence on stale locks). No skill, rule, or guardrail files.
- **Rule Line Budgets**: `00-core` (45/75), `01-arch` (37/75), `02-triage` (42/75)
- **Verified**: `node --test dashboard/` (20 passing) and `npm test`. Live `ack BS-3801` removed the lock left by pid 13528 and refreshed the baseline. `check` read 18 tickets with no errors, cleared `slotRetry`, and marked `2026-10-23:afternoon` complete.
- **Safety**: Jira stays read-only. Git commit, push, merge, and rebase stay blocked.

## [2026-10-23] query-fileback | CVE-2026-111497 — Node runtime versions and Brotli decode paths
- **Actor**: Scout run (read-only product code). Writes limited to `.wiki/` and `.scratch/work/SEC-CVE-2026-111497/`.
- **Trigger**: CSA alert AL-2026-154. Checked against the Node.js 21 Oct 2026 security release, NVD via Tenable, and the AWS Lambda runtime tables.
- **Verified**: `brompton-vsf` `dev` @ `0a068e28`, `brompton-cornerstone` `dev` @ `7c4cd041`, `brompton-integrations` `dev` @ `edfdf56`. Library source read at axios `v1.6.4` and `v0.28.0`, `node-fetch` `v2.7.0` and `v3.3.2`, and `body-parser` `1.20.3`.
- **Pages**: `.wiki/invariants/runtime-versions.md` (created), `.wiki/INDEX.md`
- **Filed**: Both storefront images use `FROM node:18`, and so does every vsf workflow. Ten `seo` and `indexing` Lambdas run `nodejs18.x`, which AWS deprecated on 1 Sep 2025. Six Lambdas run `nodejs22.x` with the default Auto update mode. `redirect` is a CloudFront Function. Local Node 18.20.8 bundles Brotli 1.1.0, which is inside the NVD range. Customer request bodies are never Brotli-decoded. Partner responses are decoded by axios 1.x in every Lambda and by `node-fetch` in `loginService.ts:180`. No repo has Dependabot or an audit step.
- **Drift noted**: `brompton-cornerstone` is now `dev` @ `7c4cd041`. `architecture/brompton-cornerstone.md` still cites `25dff781`. Run `/wiki-lint` to restamp.
- **Not verified live**: AWS runtime versions, the Alokai image digest, the BigCommerce SDK HTTP client, and GitHub organisation security settings. The checklist is in `.scratch/work/SEC-CVE-2026-111497/brief.md` section 5.
- **Graphify**: Skipped. The facts came from config files, lockfiles and third-party library source, and the graph does not index any of them.

## [2026-10-23] fix | Brommie end-to-end debug: API lock-down, stream assembly, helpers, guards, multi-robot UI
- **Why**: An end-to-end debug found that any web page could start a CLI run through a `text/plain` POST, that `--stream-partial-output` replies were stored one word per message, that `bot-question` blocks were missed, that subagents appeared as unrelated robots, and that robots for Cursor chats became ghosts after a restart. The guide promised one robot per chat while the page drew one.
- **Code**: `dashboard/request-guard.mjs` checks the loopback Host and Origin, a JSON body, and a per-launch token in `.scratch/dashboard-token-<port>`. It also issues single-use, ticket-scoped ship grants that expire after 10 minutes. `dashboard/public/api-token.js` signs page requests, and `scripts/hooks/agent-telemetry.mjs` signs hook events. `dashboard/session-model.mjs` joins partial deltas, drops a reply that a reconnect repeated, pauses a run on a `bot-question` block or a trailing question mark the moment the agent keeps going, and links subagent helpers by matching `subagentStart.tool_call_id` to the child's `parent_tool_call_id`. It also parks Cursor robots on hydrate and refuses a ninth live session. `dashboard/agent-runner.mjs` passes `--model` (request, then `BROMPTON_BOT_MODEL`, then the CLI default), flushes the last stream line, stops the CLI tree with `taskkill /T`, ignores output after a stop, and writes the transcript in order. `scripts/hooks/mcp-policy.mjs` allows only Atlassian reads, denies GitHub and Origin writes by verb, and unwraps `CallDynamicTool`. `scripts/hooks/write-scope.mjs` lets normal chats and ship runs write outside the workspace. `scripts/hooks/guard-shell.mjs` blocks branch, stage, reset, install, and product-repo writes from the shell in scout and config runs. `dashboard/public/robot-pod.js` draws one robot per session, with helpers tethered beside their parent.
- **Captured**: Cursor `2026.10.22-27dcf5f` loads project hooks for `agent -p` runs (`sessionStart` and `afterAgentThought` fired for the CLI chat). Subagent child events carry `parent_tool_call_id`, not `parent_conversation_id`. The CLI emits `connection` and `retry` events and can exit with code 1 and no `result` line ("WritableIterable is closed"). `afterAgentThought` is no longer registered. The robot infers "Thinking" from the prompt and from the last tool finishing. See the evolve entry of the same date.
- **Verified**: `node --test dashboard/ scripts/hooks/` (43 passing) and `npm test`. On a test dashboard at port 4399, a `/bearings` run on `grok-4.7-medium-fast` finished with whole replies. A follow-up paused at "Which ticket should I focus on next?" with two options, the UI answer resumed the same chat, and a double click sent one answer. A scout Write to `brompton-vsf/brommie-probe.txt` was blocked and the run stopped. Cross-site, unsigned, and rebinding POSTs returned 403. Three robots with two tethers rendered for a parent with two helpers.
- **Not verified live**: Helper robots from a real IDE chat, because the dashboard on port 4321 was still running the old code. The flow was checked with the captured payload shapes in unit tests and on port 4399.
- **Safety**: Jira stays read-only. Commits, pushes, merges, and rebases stay with the developer.

## [2026-10-23] evolve | Infer Thinking and drop the afterAgentThought hook
- **Mode**: `feature`
- **Why**: On CLI build `2026.10.22-27dcf5f`, the agent service closes the HTTP/2 stream about 150 ms after `turnEnded`, while `afterAgentThought` still takes about 0.9 s to start `node` on Windows. The late reply throws `WritableIterable is closed`, which the CLI counts as a server error and gives up on after 3 retries. The probe in `.scratch/work/_jira-sync-debug/probe-cli-session.log` failed 4 of 4 attempts before this change. The same probe afterwards exited 0 in 15 s, printed `OK`, and recorded `retries_attempted=0` with an empty stderr.
- **Code**: `dashboard/session-model.mjs` counts tools still running and sets the `thinking` action after `beforeSubmitPrompt`, and after `postToolUse`, `postToolUseFailure`, or `subagentStop` once that count is 0. A wait for a question stays `waiting`. The tool step stays on the timeline. `scripts/hooks/hooks.json` no longer registers `afterAgentThought`, and `node scripts/setup-workspace.mjs --skip-mcp` regenerated `.cursor/hooks.json`. `scripts/verify-workspace.mjs` fails if that hook is registered again.
- **Layer 3 Files Updated**: `dashboard/session-model.mjs`, `dashboard/session-model.test.mjs`, `scripts/hooks/hooks.json`, `.cursor/hooks.json`, `scripts/verify-workspace.mjs`. No rule or guardrail files.
- **Rule Line Budgets**: `00-core` (45/75), `01-arch` (37/75), `02-triage` (42/75)
- **Verified**: `npm test` passed, including the new inference tests. The headless probe used the same flags as the Jira check and did not call Jira.
- **Not done**: `node dashboard/jira-sync.mjs check BS-3804` was not run. A successful check writes `jiraSync` on the ticket manifest, and this change does not ack baselines or edit manifests. The CLI still treats a late exec reply after `turnEnded` as a server error. That bug is Cursor's, and `probe-cli-session.log` is the evidence to send them.
- **Safety**: Jira stays read-only. Git commit, push, merge, and rebase stay blocked. No product repository was edited.

## [2026-10-26] evolve | Local browser smoke step in /implement-ticket
- **Mode**: `feature`
- **Why**: `/implement-ticket` ended at lint, so a visible storefront change such as the Find a Store copy on BS-1461 stayed a human checklist. Step 5b opens the local site when the chat has browser tools. A dashboard Run here job records that the page was not opened.
- **Layer 3 Files Updated**: `.cursor/skills/implement-ticket/SKILL.md` (Step 5b), `.scratch/work/_templates/pr-and-qa-handover.template.md`, `.cursor/skills/humanizer/brompton-overrides.md`, `USAGE_GUIDE.md` Stage 5. `.claude/skills/` was mirrored with `scripts/setup-workspace.ps1`. `AGENTS.md` and `README.md` still match their skill lists.
- **Rule Line Budgets**: `00-core` (45/75), `01-arch` (37/75), `02-triage` (42/75). No `.mdc` file was edited.
- **Behavior**: After lint, the skill runs the QA smoke from `agent-tech-spec.md` on `http://localhost:3000`. `LOCALHOST_ISO_CODE` is a `StorefrontLocale` key (`DE` loads `de-DE`; `de-DE` leaves the page on US English). One language runs per dev server. A form that emails a dealer, takes a payment, or places an order is not submitted. A failed check leaves `workflowStage` at `READY_TO_IMPLEMENT`.
- **Verified**: `npm test` passed, including the 75-line cap and `.cursor/` to `.claude/` mirror parity.
- **Safety**: Jira stays read-only. Commit, push, merge, rebase, and pull request creation stay with the developer. No product repository was edited. BS-1461 was not implemented.

## [2026-10-26] evolve | Mutation-aware verifier loop
- **Mode**: `feature`
- **Why**: The BS-1461 booking test stacked three checks in one case, so the broken `setValue` line never ran during Red. The second failure was a missing `HTMLSelectElement` cast, and the two-failure stop treated that compile error as a product bug. A green test still does not show that removing the changed binding would fail the test.
- **Layer 3 Files Updated**: `.cursor/skills/implement-ticket/SKILL.md` (ReadLints before Jest, one behavior per test, one harness repair, Step 4b changed-line check, Vue Test Utils traps), `.cursor/skills/technical-analysis/SKILL.md`, `.scratch/work/_templates/agent-tech-spec.template.md` (oracle and target mutant columns), `.cursor/skills/senior-review/SKILL.md` (dimension 5), `AGENTS.md` rule 4, `.cursor/rules/00-core-colleague-and-safety.mdc` rule 4, `USAGE_GUIDE.md` stages 4–6 and the model table. `.claude/skills/` mirrored by `scripts/setup-workspace.ps1`.
- **Rule Line Budgets**: `00-core` (45/75), `01-arch` (37/75), `02-triage` (42/75)
- **Behavior**: Red tests isolate one behavior and pass the editor type check before Jest. A test-only compile or harness error gets one repair and does not raise the frontier flag. A behavior check that fails twice still stops the loop. After Green, each changed logic line or template binding is reverted once. The new test must fail, then pass when the line is restored. A survivor the spec does not require stops the run. No mutation package is installed.
- **Safety**: Jira stays read-only. Commit, push, merge, rebase, and pull request creation stay with the developer.

## [2026-10-26] implement | BS-1461 booking-option test repaired
- **Why**: The booking test compiled after the select element was cast to `HTMLSelectElement`. Removing `:value="option"` made that test expect `Not Sure` and receive nothing. Removing `$t(bikeType.name)` made the bike-type test expect the translated label and receive `C Line`. Both lines were restored.
- **Verified**: 7 suites, 94 tests passed. `yarn lint` on the changed Vue, spec, and language paths passed with `--max-warnings 0`. ReadLints reported no errors on the three spec files.
- **Not verified on screen**: `http://localhost:3000` did not answer within 5 seconds. The handover records Step 5b as `SKIPPED`. No dealer email was sent.
- **Safety**: Nothing was committed or pushed. Jira was not edited.

## [2026-10-26] evolve | Premium Jira Technical Analysis prose
- **Mode**: `feature`
- **Why**: Ten Jira analyses showed repeated disclaimers, platform explanations, QA sentence shapes, and sizing prose even after the existing Humanizer pass. The template also described one story point as both one developer day and four tracked hours.
- **Layer 3 Files Updated**: `.cursor/skills/humanizer/` (three selective references, skill routing, Brompton overrides), `.cursor/skills/technical-analysis/SKILL.md`, `.cursor/skills/triage-bug/SKILL.md`, `.cursor/skills/sync-ticket/SKILL.md`, `.scratch/work/_templates/jira-tech-analysis.template.md`, `scripts/audit-jira-prose.mjs`, `scripts/audit-jira-prose.test.mjs`, `package.json`, `AGENTS.md`, `README.md`, and `USAGE_GUIDE.md`. `.claude/skills/` was mirrored with `scripts/setup-workspace.ps1`.
- **Pilot Artifacts Updated**: `BS-3812`, `BS-3803`, and `BS-1461` Jira Technical Analysis fences now use customer-facing area names, plain-English sizing reasons, shorter story-specific context, and no SP-to-days conversion.
- **Rule Line Budgets**: `00-core` (45/75), `01-arch` (37/75), `02-triage` (42/75). No `.mdc` file was edited.
- **Verified**: `npm test` passed, including mirror parity and safety guards. `npm run test:prose-audit` passed 4 tests. The three pilot analyses passed the prose audit with 0 errors and 0 warnings.
- **Source**: The new references adapt useful structural checks from Brylie Christopher Oxley's Apache-2.0 `ai-humanizer` references. Brompton excludes forced idioms, visceral wording, punctuation injection, and perplexity targets because Jira technical prose must remain precise.
- **Safety**: Jira stayed read-only. Git commit, push, merge, rebase, and pull request creation stayed with the developer. No product repository was edited.

---

## [2026-10-26] stow | BS-1461 — Find a Store sheet phrases
- **Pages Updated**: `.wiki/decisions/ADR-002-find-a-store-sheet-phrases.md` (created), `.wiki/domain/find-a-store.md`, `.wiki/domain/book-a-test-ride.md`, `.wiki/invariants/cross-system-contracts.md`, `.wiki/architecture/brompton-vsf.md`, `.wiki/INDEX.md`. `wikiStowed` set on `.scratch/work/BS-1461/manifest.json`.
- **Key Knowledge Compounded**: Developer scope on 26 Oct 2026, not a Product confirmation. Six language files take the sheet phrases. `Store count` is `{n}` and `available near` is the nearby phrase. The bike-type label and the booking option go through Vue i18n. Search keeps `bikeType.value`. The booking `:value` stays the English label, so the dealer email and `bike_type` stay English. The store-type list stays with parked BS-1544. Japanese `As soon as possible` (`最短でのご案内を希望`) is the string submit stores. Citations are `brompton-vsf` @ `0a068e28` + working tree (BS-1461). The phrases are not on the commit.
- **Graphify**: `scripts/graphify-sync.ps1` refreshed the workspace graph (7830 nodes). `lang/de.js` and the other dictionary files yielded no symbols. `tests/unit/lang/findAStoreCopy.spec.ts` is node `vsf::tests_unit_lang_findastorecopy_spec`. `save-result` and `reflect` wrote `.scratch/graphify/workspace/graphify-out/memory/` and `reflections/LESSONS.md`.
- **Safety**: Jira stayed read-only. Nothing was committed or pushed. `.wiki/raw/` was not touched.

---

## [2026-10-26] query-fileback | Brommie design-lab renderer
- **Pages Updated**: `.wiki/architecture/dashboard-robot.md` (created), `.wiki/INDEX.md`.
- **What changed**: The dashboard robot now loads Three.js r186 from `/vendor/three/` (`three@0.186.1`). Selected, lead, helper, and static tiers live in `dashboard/public/robot-render-policy.js`. The shell is powder coat, the joints are brass, and the visor is smoked glass. Role colour stays on the eyes, chest lamp, and active hologram.
- **Measured on this machine**: One selected robot with the small glow was about 1.1 to 2.1 ms p95. Eight mixed robots summed to about 4.7 ms of per-robot p95. A direct scene is about 72 to 85 draw calls. The glow stayed on for the selected robot only.
- **Safety**: Jira stayed read-only. Nothing was committed or pushed. The product repositories were not edited.

## [2026-10-26] query-fileback | Brommie highlight tune
- **Pages Updated**: `.wiki/architecture/dashboard-robot.md`, `.wiki/INDEX.md`.
- **What changed**: The dashboard robot no longer runs a bloom pass. Eyes, the status lamp, and the hologram stay emissive, with a soft radial sprite and circular eye glints. Selected and lead robots both cap the pixel ratio at 2. Helpers stay at 1.
- **Measured with the tab visible**: Selected robot about 1.2 ms p95 at 1x and about 1.7 ms p95 at 2x. A full-size robot that is not selected was about 3 ms p95 at 2x, with a 408×432 canvas. Helper canvas stayed 136×144.
- **Safety**: Jira stayed read-only. Nothing was committed or pushed. The product repositories were not edited.

## [2026-10-26] query-fileback | Brommie data ritual
- **Pages Updated**: `.wiki/architecture/dashboard-robot.md`.
- **What changed**: Reading, searching, and consulting now run an arrive, inspect, file, and rest packet loop in `dashboard/public/robot-companion.js`. The head follows the packet instead of a fixed point. Thinking looks down at the chest. A nearby pointer pulls the packet and the gaze a bounded amount. Clicking during a ritual pulses the chest lamp through `stage.acknowledge()` (wired in `dashboard/public/robot-pod.js`).
- **Measured with the tab visible**: With `?robotBench=3`, the selected, helper, and lead robots ran at 1.1 to 1.8 ms p95 with 76 draw calls each. Reduced motion dropped to the static tier.
- **Verified**: `node --test dashboard/` passed 75 tests, including new ritual phase, transition, pointer-reach, and nearness tests.
- **Safety**: Jira stayed read-only. Nothing was committed or pushed. The product repositories were not edited.


---

## [2026-10-26] evolve | Engineering Manager Brief for Technical Analysis meetings
- **Mode**: `feature`
- **Why**: The developer presented each technical solution to the engineering manager by talking through the Jira Technical Analysis on a call. That text is written for the Jira field and the Three Amigos, and it does not show which files change, how the change stays contained, or how we prove nothing else breaks. The new brief answers those questions on one page with a small flow diagram.
- **Layer 3 Files Updated**:
  - **New**: `.scratch/work/_templates/engineering-manager-brief.template.md`, `scripts/audit-manager-brief.mjs`, `scripts/audit-manager-brief.test.mjs`, `dashboard/ticket-artifacts.mjs`, `dashboard/ticket-artifacts.test.mjs`, `dashboard/public/tech-spec-mode.js`
  - **Updated**: `.cursor/skills/technical-analysis/SKILL.md` (Step 8b, section 4D source map, Phase C scope), `.cursor/skills/triage-bug/SKILL.md` (Stage 7 brief with probable cause, confidence, and next check), `.cursor/skills/sync-ticket/SKILL.md` (rebuild the brief from the agent spec, audit before `ack`), `.cursor/skills/humanizer/brompton-overrides.md` (protected brief headings, labels, columns, and Mermaid), `.scratch/work/_templates/manifest.schema.json` (`artifacts.engineeringManagerBrief`), `dashboard/server.mjs`, `dashboard/public/app.js`, `dashboard/public/index.html`, `dashboard/public/styles.css`, `dashboard/jira-sync.mjs` (`targetsFor` exported, brief listed when present), `dashboard/session-model.mjs` (brief edits map to Spec Forge), `dashboard/jira-sync.test.mjs`, `dashboard/session-model.test.mjs`, `scripts/verify-workspace.mjs`, `package.json` (`brief:audit`, `test:brief-audit`), `AGENTS.md`, `README.md`, `USAGE_GUIDE.md`. `.claude/skills/` was mirrored with `npm run setup`.
- **Source of truth**: `agent-tech-spec.md` and `manifest.json` stay canonical. The brief is derived from them and carries no line numbers. The audit fails a brief whose files, estimate, tier, commit, repositories, or specification basis disagree with those sources, or that hides an open decision.
- **Dashboard behavior**: The Tech Spec tab gains a Manager Brief mode. It is the default when the brief exists and falls back to the Jira view for older tickets. Present opens a wide dialog that can be printed, and Copy Manager Brief copies the fenced block.
- **Smoke Artifacts**: `BS-3799` (Tier S, 1.0 SP) and `BS-3800` (Tier M, 2.0 SP) received real briefs and manifest pointers, and both passed the audit. A temporary copy of the `BS-3800` brief with one file row removed and a changed estimate failed with `MISSING_FILE` and `ESTIMATE_MISMATCH`. No other historical ticket was given a brief.
- **Rule Line Budgets**: `00-core` (45/75), `01-arch` (37/75), `02-triage` (42/75). No `.mdc` rule was added or edited for this feature.
- **Verified**: `npm test` passed, including mirror parity, the manager brief audit on both smoke tickets, and the new ticket artifact and audit unit tests. A local dashboard check on port 4399 showed Manager Brief as the default on `BS-3800`, the Jira fallback with "Manager Brief (not generated)" on `BS-1461`, a working Present dialog at full width, and Escape closing it.
- **Safety**: Jira stayed read-only. Nothing was committed or pushed. The product repositories were not edited.

## [2026-10-27] evolve | Closed Product Owner fences are checked
- **Mode**: `feature`
- **Why**: On 22 Oct 2026 the BS-3800 question file was rewritten as a confirmation note after Dave answered. The zero-question rule already required one or two sentences, and no check read the saved fence, so the note stayed in the copy block.
- **Layer 3 Files Updated**: `scripts/audit-po-questions.mjs`, `scripts/audit-po-questions.test.mjs`, `.cursor/skills/refine-story/SKILL.md`, `.cursor/skills/triage-bug/SKILL.md`, `.cursor/skills/sync-ticket/SKILL.md`, `.scratch/work/_templates/po-questions.template.md`, `scripts/verify-workspace.mjs`, `package.json` (`po:audit`, `test:po-audit`), `README.md`, `USAGE_GUIDE.md`. `.claude/skills/` was mirrored with `npm run setup`.
- **Behavior**: When `openPoQuestionsCount` is 0, the audit fails a heading, a list, options, a confirmation note, an internal path, more than two sentences, or a second sentence that restates the decision. A second sentence may name Legal, Engage, Google Tag Manager, Engineering, designs, or another ticket. The count is saved before the audit, and the audit runs before the Jira baseline. Open questions stay in their existing fences.
- **Artifacts**: Closed fences on BS-1461, BS-3795, BS-3800, BS-3801, BS-3803, BS-3804, BS-3805, BS-3806, BS-3807, BS-3809, BS-3812, and BS-3813 now match that shape. BS-3800's copy fence is the closed sentence. BS-3803's copy fence is the closed sentence, and the internal notes still hold the empty-state path and the 15 Oct location decision.
- **Rule Line Budgets**: `00-core` (45/75), `01-arch` (37/75), `02-triage` (42/75). No `.mdc` file was edited.
- **Verified**: The auditor's 7 unit tests passed, including the original BS-3800 confirmation block. `npm run po:audit` passed every ticket fence. `npm test` passed, including mirror parity, the safety guards, and the new fence check.
- **Safety**: Jira stayed read-only. Nothing was committed or pushed. The product repositories were not edited.

## [2026-10-27] evolve | Implementation Blueprint diagram
- **Mode**: `feature`
- **Why**: The Technical Analysis meeting needed one view that shows the whole implementation, including files, external systems, and the proof, without calling the page an engineering-manager brief.
- **Layer 3 Files Updated**:
  - **New**: `.scratch/work/_templates/implementation-plan.schema.json`, `scripts/spec-projection.mjs`, `scripts/audit-implementation-blueprint.mjs`, `scripts/audit-implementation-blueprint.test.mjs`, `scripts/implementation-plan.test.mjs`, `scripts/migrate-implementation-blueprint.mjs`, `scripts/build-blueprint-vendor.mjs`, `dashboard/public/blueprint-model.js`, `dashboard/blueprint-rete/entry.js`, `dashboard/public/vendor/implementation-blueprint.js`
  - **Renamed**: `implementation-blueprint.template.md` replaces the old brief template. The old audit script and template were removed.
  - **Updated**: `.cursor/skills/technical-analysis/SKILL.md`, `.cursor/skills/triage-bug/SKILL.md`, `.cursor/skills/sync-ticket/SKILL.md`, `.cursor/skills/humanizer/brompton-overrides.md`, `.scratch/work/_templates/manifest.schema.json`, `dashboard/server.mjs`, `dashboard/public/app.js`, `dashboard/public/index.html`, `dashboard/public/styles.css`, `dashboard/public/tech-spec-mode.js`, `dashboard/ticket-artifacts.mjs`, `dashboard/jira-sync.mjs`, `dashboard/session-model.mjs`, their tests, `scripts/verify-workspace.mjs`, `package.json`, `AGENTS.md`, `README.md`, `USAGE_GUIDE.md`. `.claude/skills/` was mirrored with `npm run setup`.
- **Behavior**: `agent-tech-spec.md` stays the source for `/implement-ticket`. `implementation-plan.json` and `implementation-blueprint.md` are projections of that spec. The Tech Spec tab opens on the read-only diagram. The written blueprint, the Jira analysis, and the agent spec stay as the other modes. A missing or invalid plan shows an empty state and is not rebuilt from the markdown.
- **Artifacts**: BS-1461, BS-3795, BS-3799, BS-3800, BS-3801, BS-3802, BS-3803, BS-3804, and BS-3812 now have both files. Existing written prose on BS-1461, BS-3799, and BS-3800 was renamed and kept. A second migration run reported the workspace already up to date.
- **Rule Line Budgets**: `00-core` (45/75), `01-arch` (37/75), `02-triage` (42/75). No `.mdc` file was edited.
- **Verified**: `npm test` passed, including mirror parity and the blueprint audit on every ticket that has one. The audit reported 0 errors and 6 warnings. On `http://127.0.0.1:4401`, BS-3800 opened on the diagram with 13 nodes, 12 edges, and 5 lanes. Search, lane filters, arrow keys, fit, reset, the inspector, light and dark backgrounds, the written document, Present, and print all worked. Print showed the five lane headings and hid the live canvas. BS-3798, which has no plan, showed the empty state. No visible label said Engineering Manager Brief.
- **Safety**: Jira stayed read-only. Nothing was committed or pushed. The product repositories were not edited.

## [2026-10-27] evolve | Adaptive interactive Implementation Blueprint
- **Mode**: `feature`
- **Why**: The first blueprint used one generic layout, split the plan across JSON and Markdown, and made the implementation flow difficult to explain. The replacement adapts its runtime path and numbered build steps to each story, while keeping evidence available without crowding the main canvas.
- **Contract**: `implementation-plan.json` is the only blueprint artifact. Version 2 requires story-specific runtime nodes and edges, numbered build steps attached to that runtime path, role metadata, display-only statuses, structured evidence, open decisions, source-backed snippets, affected files, tests, and systems. The generated `implementation-blueprint.md` artifact and its template were removed.
- **Dashboard behavior**: The Tech Spec view renders a runtime spine with attached implementation steps. Product, Developer, QA, and Risks presets change the visible emphasis. Search, Previous and Next navigation, expand and collapse, pan and zoom, a minimap, an evidence drawer, dark and light themes, and presentation mode keep the plan explorable without changing its saved statuses.
- **Artifacts migrated**: BS-1461, BS-3795, BS-3799, BS-3800, BS-3801, BS-3802, BS-3803, BS-3804, and BS-3812 now use version 2 plans. Obsolete blueprint Markdown files and manifest references were removed.
- **Rule Line Budgets**: `00-core` (45/75), `01-arch` (37/75), `02-triage` (42/75).
- **Verified**: `npm run brief:audit` passed all nine plans with 0 errors and 0 warnings. `npm test`, focused blueprint tests, JavaScript syntax checks, `npm run blueprint:build`, and `git diff --check` passed. Browser smoke checks on BS-3800 covered the Developer preset, build-step collapse and expansion, presentation mode, its evidence drawer, and dark and light themes.
- **Safety**: Jira stayed read-only. Nothing was committed or pushed. The product repositories were not edited.

## [2026-10-27] query-fileback | BS-3901 find-a-store desktop row
- **Actor**: codebase-navigator Scout
- **Verified**: `brompton-vsf` local HEAD `feature/BS-1461-find-a-store-translations` @ `b2a1d1b6` (full `b2a1d1b604e6119973a0c876af2dc6c983583105`, `2026-10-27 11:03:21 +0530`). Wiki `dev` @ `0a068e28` is still the parent commit those layout files match. `git diff 0a068e28 HEAD` for `StoreFinder.vue`, `StoreFinder.scss`, `nuxt.config.js`, `PageHero.vue`, `VueStorefrontConfigBR.ts`, and `useBloomreachVsfConfig/index.ts` was empty.
- **Filed**: Map view is a column below 1024px and a row from `@include for-desktop` (`$desktop-min`). `$desktop-l-min` (1200px) only widens the sidebar from 25rem to 30rem. `$tablet-min` (768px) is unused by this layout. The map-view list is `desktop-only`, so it is hidden while the map is stacked. No bottom booking tray and no `testRidePageConfig`.
- **Pages updated**: `.wiki/domain/find-a-store.md`, `.wiki/domain/book-a-test-ride.md`, `.wiki/INDEX.md`
- **Safety**: Jira stayed read-only. Nothing was committed or pushed. The product repositories were not edited.

## [2026-10-27] query-fileback | BS-3892 axios lockfile correction
- **Actor**: codebase-navigator Scout
- **Verified**: `brompton-integrations` local `dev` @ `edfdf56` (full `edfdf56bea8f68c7b3d14a43c5052f56c5fe42aa`). Working tree clean, one commit behind `origin/dev` @ `a09f3b2` (full `a09f3b2b68a6c98f162c801a6f872fac68bedfb9`).
- **Contradiction**: `.wiki/invariants/runtime-versions.md` said every Lambda lockfile resolves axios `1.6.4` to `1.13.2`. The indexing lockfile resolves axios to `1.6.4` (`package-lock.json:4285-4286`). Only the inventory lockfile resolves `1.13.2`. `transactionalemails/template.yaml:131` is `python3.13` for `HealthCheckFunction`, while the order-email Lambda at `:265` is `nodejs22.x`.
- **Pages updated**: `.wiki/invariants/runtime-versions.md`, `.wiki/INDEX.md`
- **Safety**: Jira stayed read-only. Nothing was committed or pushed. The product repositories were not edited.

## [2026-10-27] query-fileback | BS-3892 indexing Node 18 runtime
- **Actor**: `/refine-story` Scout
- **Verified**: `brompton-integrations` local `dev` @ `edfdf56` (full `edfdf56bea8f68c7b3d14a43c5052f56c5fe42aa`), one commit behind `origin/dev` @ `a09f3b2`
- **Filed**:
  - `indexing/template.yaml:71` omits all six indexing functions when `ENVIRONMENT` is `dev`. `samconfig.toml` dev/uat/prod values and the merge workflow mapping are now trap 6 in `.wiki/architecture/brompton-integrations.md`.
  - `origin/dev` commit `a09f3b2` upgrades the SEO stack to `nodejs22.x` and does not touch indexing. The runtime table in `.wiki/invariants/runtime-versions.md` still describes local `edfdf56`, with a drift note for that commit.
- **Pages updated**: `.wiki/architecture/brompton-integrations.md`, `.wiki/invariants/runtime-versions.md`, `.wiki/INDEX.md`
- **Safety**: Jira stayed read-only. Nothing was committed or pushed. The product repositories were not edited.

## [2026-10-27] query-fileback | BS-3801 standard hero banner
- **Actor**: `/sync-ticket` Scout
- **Verified**: `brompton-vsf` branch `dev` @ `0a068e28`
- **Filed**: `vuestorefront:PageHero` maps to the organism `components/brompton/organisms/PageHero/PageHero.vue`. Phone and wide images are separate props. `.smartphone-only` is hidden from 1024px and `.desktop-only` is hidden below 1024px. The organism does not read `vue-storefront/config`. A banner click event runs only when link props are passed.
- **Pages updated**: `.wiki/domain/page-surfaces.md`, `.wiki/INDEX.md`
- **Safety**: Jira stayed read-only. Nothing was committed or pushed. The product repositories were not edited.

## [2026-10-27] query-fileback | BS-3901 page width and hero height
- **Actor**: codebase-navigator Scout
- **Verified**: `brompton-vsf` HEAD `feature/BS-1461-find-a-store-translations` @ `b2a1d1b604e6119973a0c876af2dc6c983583105`. Parent commit is `0a068e281f008dd6860dc5165d2b8417fcaded02` (`dev`). `git diff 0a068e28 HEAD` was empty for the finder layout, `PageHero`, Bloomreach config, and `layouts/default.vue`. `pages/TestRide` is absent.
- **Filed**: Header and footer render only inside `<br-page v-if="content">`. No `1400px` or `87.5rem` shell. `#layout-full-width` is uncapped. Unused `#layout` is `1240px`. Auth forms use `max-width: 30rem`. Page hero is `min-height: 80vh` and `500px` from `for-desktop`. Both image props are required strings. Product sticky bar desktop `top` is `ProductStickyBar.scss:19-20`.
- **Pages updated**: `.wiki/domain/page-surfaces.md`, `.wiki/INDEX.md`
- **Safety**: Jira stayed read-only. Nothing was committed or pushed. The product repositories were not edited.

## [2026-10-27] query-fileback | BS-3807 confirmation panel
- **Actor**: codebase-navigator Scout
- **Verified**: `brompton-vsf` checkout `feature/BS-1461-find-a-store-translations` @ `b2a1d1b6`. `dev` is `0a068e281f008dd6860dc5165d2b8417fcaded02` (`change pwd reset to dedicated page`, 2026-10-14). `git diff 0a068e28 HEAD` was empty for the BS-3807 files cited in section 3.7.
- **Filed**: `SfBottomModal` props are `isOpen`, `title`, and `transition` only. The country sheet height is a CSS variable, `100vh` from `for-desktop`. No `useTestRideCopy`. No unit spec for `useUiState` or `layouts/default.vue`. The only other layout is `error.vue`, and no page sets `layout`. Nothing reads vue-router `from`. The error Back button calls `router.go(-1)`. Login return uses `redirectPath`.
- **Pages updated**: `.wiki/domain/book-a-test-ride.md`, `.wiki/domain/page-surfaces.md`, `.wiki/INDEX.md`
- **Safety**: Jira stayed read-only. Nothing was committed or pushed. The product repositories were not edited.

## [2026-10-27] query-fileback | BS-3806 dealer acknowledgement email
- **Actor**: codebase-navigator Scout
- **Verified**: `brompton-vsf` branch `dev` / `origin/dev` @ `0a068e28` (full `0a068e281f008dd6860dc5165d2b8417fcaded02`). Working tree was `feature/BS-1461-find-a-store-translations` @ `b2a1d1b6`. `git diff 0a068e28 HEAD` was empty for the test-ride email files.
- **Filed**: Template id wiring (`middleware.config.js`, API Dockerfile, deploy workflow, README). No Nuxt `env` block. Middleware does not read `process.env`. `getLanguage` maps channel metafield `locale` and falls back to `en`. `TestRideService` uses `console.error`. `vue-storefront/config` has no acknowledgement or confirmation keys. No Postman collection for the dealer email body.
- **Pages updated**: `.wiki/domain/book-a-test-ride.md`, `.wiki/INDEX.md`
- **Safety**: Jira stayed read-only. Nothing was committed or pushed. The product repositories were not edited.

## [2026-10-27] evolve | Jira Technical Analysis house format
- **Mode**: `feature`
- **Why**: Recent Technical Analysis updates on BS-3811 and BS-3812 name the system or file, then the change, with symbols and useful line numbers. The generated Jira block used a customer-narrative outline, and the dashboard copied that block as plain markdown.
- **Layer 3 Files Updated**:
  - `.scratch/work/_templates/jira-tech-analysis.template.md` (recommendation, divider, then one section per system or file)
  - `.scratch/work/_templates/agent-tech-spec.template.md` (pointer to the house-format Jira block)
  - `.cursor/skills/technical-analysis/SKILL.md`, `triage-bug/SKILL.md`, `sync-ticket/SKILL.md`
  - `.cursor/skills/humanizer/brompton-overrides.md` and `references/jira-quality-standard.md`
  - `scripts/audit-jira-prose.mjs` and `scripts/audit-jira-prose.test.mjs`
  - `dashboard/public/jira-clipboard.js`, `dashboard/public/app.js`, `dashboard/server.mjs`, `dashboard/jira-clipboard.test.mjs`, `dashboard/ticket-artifacts.test.mjs`
  - `scripts/verify-workspace.mjs`, `USAGE_GUIDE.md`, `README.md`
  - `.claude/skills` mirrors refreshed with `scripts/setup-workspace.ps1`
- **Left unchanged**: Existing `.scratch/work/BS-*/jira-tech-analysis.md` files stay until `/technical-analysis` is run for that ticket.
- **Rule Line Budgets**: `00-core` (45/75), `01-arch` (37/75), `02-triage` (42/75)
- **Safety unchanged**: Jira remains 100% read-only; Git remains human-controlled; product repos untouched

## [2026-10-27] evolve | Laws of UX dashboard skill
- **Mode**: `feature`
- **Why**: Future dashboard layout work needs the 30 Laws of UX pages (Jon Yablonski) as operating rules for the ticket list, filters, detail pane, notification bell, Knowledge Base, To do, and the command drawer. The laws stay in the skill file, not in the always-on rules.
- **Layer 3 Files Updated**:
  - `.cursor/skills/laws-of-ux-dashboard/SKILL.md`
  - `.cursor/skills/laws-of-ux-dashboard/laws.md`
  - `AGENTS.md` (Scout command list and Tier Standard)
  - `.cursor/rules/00-core-colleague-and-safety.mdc` (Tier Standard line)
  - `README.md` (slash-skill list and one dashboard sentence)
  - `USAGE_GUIDE.md` (cheat-sheet row)
  - `.claude/skills` mirror via `scripts/setup-workspace.ps1`
- **Left unchanged**: `dashboard/public/index.html` and the product repositories.
- **Rule Line Budgets**: `00-core` (46/75), `01-arch` (38/75), `02-triage` (43/75)
- **Safety unchanged**: Jira remains 100% read-only; Git remains human-controlled; product repos untouched

## [2026-10-27] query-fileback | Dashboard brand design system
- **Actor**: dashboard UI skill
- **Source**: Brompton Brand Toolkit at https://brompton.framer.website/, measured 27 Oct 2026 (colour, typography, logo, symbol, iconography, motion, how we talk).
- **Filed**: Canonical spec at `.cursor/skills/laws-of-ux-dashboard/design-system.md`. `SKILL.md` checklist Step 2 reads it before colour, type, radius, logo, or chrome changes. Laws still decide density, labels, hit area, and what stays in front.
- **Decision**: Brompton Blue `#002FA7` is the accent. Interface text stays `--font-sans`. Brompton Slab stays off rows, filters, tables, and nav. Header mark is the unfolded bike symbol because the wordmark minimum is 70px and the top bar is 52px.
- **Pages updated**: `.wiki/architecture/dashboard-design-system.md`, `.wiki/INDEX.md`, `.wiki/LOG.md`
- **Left unchanged**: `dashboard/public/styles.css`, `dashboard/public/index.html`, `todos/public/todos.css`, and the product repositories.
- **Safety**: Jira stayed read-only. Nothing was committed or pushed.

## [2026-10-27] query-fileback | Dashboard theme default is dark
- **Actor**: dashboard UI skill
- **Filed**: `.cursor/skills/laws-of-ux-dashboard/design-system.md` now sets dark as the default theme. `:root` and `[data-theme="dark"]` are what the page shows on first load. Light remains the toggle. A later token pass leaves `data-theme="dark"` on the `html` element.
- **Pages updated**: `.wiki/architecture/dashboard-design-system.md`, `.wiki/INDEX.md`, `.wiki/LOG.md`
- **Left unchanged**: `dashboard/public/styles.css`, `dashboard/public/index.html`, and the product repositories.
- **Safety**: Jira stayed read-only. Nothing was committed or pushed.

## [2026-10-28] evolve | Ticket column composition gate
- **Mode**: `feature`
- **Why**: A Laws of UX pass could still leave the ticket sidebar as a wall of equal pills. Figma's seven UI principles (hierarchy, progressive disclosure, consistency, contrast, accessibility, proximity, alignment) now fail that column when the first glance is filter chrome.
- **Layer 3 Files Updated**:
  - `.cursor/skills/laws-of-ux-dashboard/composition.md` (principles, disclosure order, fail checks, remove rung, refuse list)
  - `.cursor/skills/laws-of-ux-dashboard/SKILL.md` (ticket column is one surface; composition Fail overturns a laws pass)
  - `.cursor/skills/laws-of-ux-dashboard/laws.md` (Choice Overload no longer keeps type and readiness chips on screen)
  - `.cursor/skills/laws-of-ux-dashboard/design-system.md` (one accent, chip versus badge, row anatomy, gold is not a status colour)
- **Pages updated**: `.wiki/architecture/dashboard-design-system.md`, `.wiki/INDEX.md`, `.wiki/LOG.md`
- **Left unchanged**: `dashboard/public/index.html`, `dashboard/public/styles.css`, and the product repositories. The sidebar is not restyled in this change.
- **Safety unchanged**: Jira remains 100% read-only; Git remains human-controlled; product repos untouched

## [2026-10-28] evolve | Remove dashboard design and UX skill
- **Mode**: `feature`
- **Why**: The Laws of UX skill, the Figma composition gate, and the dashboard design system were steering every dashboard conversation onto one column and hiding ready state on the list. Those rules are no longer part of the workflow.
- **Layer 3 Files Updated**:
  - Removed `.cursor/skills/laws-of-ux-dashboard/` (`SKILL.md`, `laws.md`, `composition.md`, `design-system.md`)
  - `AGENTS.md` (Scout command list and Tier Standard)
  - `.cursor/rules/00-core-colleague-and-safety.mdc` (Tier Standard line)
  - `README.md` (slash-skill list and the dashboard sentence)
  - `USAGE_GUIDE.md` (cheat-sheet row)
  - Removed `.wiki/architecture/dashboard-design-system.md`
  - `.wiki/INDEX.md`
- **Left unchanged**: `dashboard/` and the product repositories. Jira and Git guardrails are unchanged.
- **Rule Line Budgets**: `00-core` (45/75), `01-arch` (37/75), `02-triage` (42/75)
- **Safety unchanged**: Jira remains 100% read-only; Git remains human-controlled; product repos untouched

---

## [2026-10-28] query-fileback | BS-1189 checkout logo performance
- **Actor**: `codebase-navigator`
- **Operating mode**: Scout. Product repositories remained read-only.
- **Repository**: `brompton-cornerstone`
- **Verified revision**: clean, synchronized `dev` @ `25dff781860faba6a103c3845db8224a4880da61`
- **Pages updated**:
  - `.wiki/architecture/brompton-cornerstone.md`
  - `.wiki/INDEX.md`
  - `.wiki/LOG.md`
- **Newly verified facts**:
  - Checkout renders BigCommerce's `checkout.header_image` directly in the initial HTML; it does not use a repository logo asset or the shared store-logo partial.
  - The repository does not explicitly preload the checkout logo. The deployed BigCommerce-injected head and CDN cache headers require a live trace.
  - Handlebars markup should use `fetchpriority="high"`; `fetchPriority` is the reflected JavaScript property.
  - The local Lighthouse configuration omits the Largest Contentful Paint audit, and no checkout performance test proves that the logo is the LCP element.
  - Fetch priority can improve scheduling but cannot guarantee LCP below 2.5 seconds.

---

## [2026-10-28] evolve | Workflow conflict audit fixes (five chats)
- **Mode**: `feature`
- **Why**: The conflict audit traced four symptoms to the workflow itself: analysis ran on a stale local branch with no lockfile coverage, the humanizer fought the templates and could be skipped unseen, chat replies copied the long artifact voice, and wiki citations stood in for opening the file. Each chat below fixed one slice. `.claude/skills` and `.claude/agents` were re-mirrored with `npm run setup` after every chat.
- **Layer 3 Files Updated**:
  - Chat 1 (schema and command names): `.scratch/work/_templates/manifest.schema.json` (tier enum, `SECURITY` and `SPIKE`, `(BS|SEC)-` ticket id), 21 `.scratch/work/BS-*/manifest.json` (`recommendedModel` only), the banners in `.scratch/work/BS-3795/brief.md` and `.scratch/work/BS-3798/brief.md`, new `.scratch/work/SEC-CVE-2026-111497/manifest.json`, `scripts/verify-workspace.mjs` (section 4 folder match), and full command names in `AGENTS.md`, `README.md`, `USAGE_GUIDE.md`, `.cursor/rules/00-core-colleague-and-safety.mdc`, `.cursor/skills/humanizer/brompton-overrides.md`, `.scratch/work/_templates/bug-brief.template.md`, two `.cursor/agents/*.md`, and ten `.cursor/skills/*/SKILL.md` bodies.
  - Chat 2 (contract and always-on rules): `AGENTS.md` (chat reply standard, Repo Freshness Gate, wiki trust gate, "Graphify does not see" list, IDE-chat note), `.cursor/rules/00-core-colleague-and-safety.mdc`, `.cursor/rules/01-brompton-architecture.mdc`, `.cursor/rules/02-ba-triage-discipline.mdc`, all five `.cursor/agents/*.md` (`codebase-navigator`, `colleague-teacher`, `wiki-cartographer`, `ba-refinement-analyst`, `blast-radius-auditor`), `.cursor/skills/bearings/SKILL.md`, and `.wiki/domain/book-a-test-ride.md` (BS-3798 refinement precedents).
  - Chat 3 (skills and guard test): Step 0b freshness gate in `refine-story`, `triage-bug`, `technical-analysis`, `teach-me`, `wiki-lint`, and `extract-architecture` `SKILL.md`; `implement-ticket/SKILL.md` branch check; dependency files in `extract-architecture` Tier A; `scripts/hooks/guard-shell.mjs` (comment only), `scripts/hooks/guard-shell.test.mjs`, and `scripts/verify-workspace.mjs` (scout `git fetch` and `git show` cases).
  - Chat 4 (templates and humanizer): `.scratch/work/_templates/brief.template.md`, `bug-brief.template.md`, `po-questions.template.md`, `pr-and-qa-handover.template.md` (no dashes or decorative parentheticals, parser-contract comment), `.cursor/skills/humanizer/brompton-overrides.md` (56 to 47 lines), `.cursor/skills/humanizer/SKILL.md`, the humanizer sections of `refine-story`, `triage-bug`, `technical-analysis`, `sync-ticket`, `implement-ticket`, and `teach-me`, and one-line scope pointers in `AGENTS.md`, `README.md`, and `USAGE_GUIDE.md`.
  - Chat 5 (tell audit and closeout): new `scripts/audit-prose-tells.mjs` and `scripts/audit-prose-tells.test.mjs`, `scripts/verify-workspace.mjs` (section 4c warn-only and the unit list), `package.json` (`prose:audit` now runs the tell audit; the Jira prose audit moved to `jira-prose:audit` and `test:jira-prose-audit`), and `.wiki/LOG.md`.
- **Verified**: `npm test` passes every check except the pre-existing `BS-1189/manifest.json` entry that points at a missing `jira-tech-analysis.md`. The tell audit reports 6 errors and 3 warnings across 22 tickets in warn-only mode.
- **Rule Line Budgets**: `00-core` (27/75), `01-arch` (38/75), `02-triage` (26/75)
- **Safety unchanged**: Jira remains 100% read-only; Git remains human-controlled; product repos untouched
- **Gap review follow-up (same day)**: A review of the five chats found gaps, and this pass closed them.
  - The skills told the agent to print its checklist while rule `00` said not to. Eleven checklist lines in ten `SKILL.md` files now say to track the checklist with the todo tool.
  - The tell audit is now a skill step. `refine-story` Step 6b, `triage-bug` Step 7, and `sync-ticket` Step 6 run `node scripts/audit-prose-tells.mjs <TICKET-ID>`. Section 4c of `scripts/verify-workspace.mjs` now fails on errors. Six old dashes were reworded in the `BS-3795`, `BS-3798`, `BS-3800`, `BS-3808`, `BS-3813`, and `SEC-CVE-2026-111497` briefs. The `evolve-workflow` tell audit runs `npm run prose:audit` and covers `SEC-*` folders.
  - The dashboard no longer offers `Largest available model` in `dashboard/public/index.html` or `dashboard/v2/src/features/chrome/new-ticket-form.tsx`. `dashboard/server.mjs` turns any value outside the three tiers into `Tier Standard`, and it keeps `SECURITY` and `SPIKE` as ticket types.
  - New `.scratch/work/_templates/advisory-brief.template.md`. `triage-bug` has an advisory mode (`--advisory`, `ticketType: "SECURITY"`). The template is registered in the `evolve-workflow` Synchronization Matrix and described in `USAGE_GUIDE.md`.
  - `BS-1189/manifest.json` `artifacts.jiraTechAnalysis` is now `null`, because the file never existed.
  - The tier banner sections in `bearings`, `wiki-lint`, `stow-knowledge`, and `sync-ticket` are one sentence each.
  - Epic-specific examples left in rule `01` and `blast-radius-auditor` are now generic. `technical-analysis` gate 2 and `humanizer/references/jira-quality-standard.md` use the rule `00` fragment wording and allow short sentences.
  - **Verified**: `npm run setup` re-mirrored `.claude/`. `npm test` passes every check. The tell audit reports 0 errors and 3 warnings across 22 tickets.
  - **Open**: `SEC-CVE-2026-111497` still cites `brompton-vsf dev @ 0a068e28`. Local `brompton-vsf` and `origin/dev` are now both at `724f0182`, so that brief needs a re-verify. This belongs with the `/wiki-lint` SHA refresh.


---

## [2026-10-28] evolve | Remove dashboard v2
- **Mode**: `cleanup`
- **Why**: The React dashboard v2 at `/v2` is no longer needed. Nothing in the agentic workflow referenced it.
- **Files Updated**:
  - Deleted `dashboard/v2/` (React and Vite source, `dist/`, its own `package.json` and lockfile).
  - Deleted `.scratch/work/dashboard-v2/` (the parallel-agent build plan and lane files).
  - `dashboard/server.mjs`: removed the `/v2` static route. The `/` dashboard and `/todos` are unchanged; `/v2` now falls through to the normal 404.
- **Note**: Earlier entries in this log that name `dashboard/v2/` are history and were left as written.

---

## [2026-10-28] evolve | Dashboard visual redesign
- **Mode**: `feature`
- **Why**: The dashboard moves to a three-column workbench (list, document, right rail) with charcoal surfaces, 8px cards, and one accent. Brompton Blue `#002FA7` stays the only accent. `--accent-text` is the same hue lifted for text on dark surfaces. Green, amber, and red stay status colours only.
- **Files Updated**:
  - `dashboard/public/styles.css`: new token scale (surfaces, borders, text, accent, status, radius, spacing, type, real shadows for popovers and modals) for dark and light. New top bar, sidebar rows with a status dot, segmented status filter, popover filter tags, ticket header (breadcrumb, chips, node stepper, Next step callout), Dev SP strip, segmented tech-spec modes, right rail, and Knowledge base list. Dead selectors removed.
  - `dashboard/public/index.html`: top bar with centred search and icon buttons, sidebar header with the Group by menu, readiness segment, and `#ticketRailPane` / `#wikiRailPane`.
  - `dashboard/public/app.js`: header, stepper, and callout markup; `renderTicketRail` (Details with the properties editor, Agent activity, Acceptance criteria, Related tickets); wiki breadcrumb, Document card, and On this page outline; `publishTicketIndex` for the To do view.
  - `todos/public/todos.js` and `todos/public/todos.css`: three columns, date groups (Overdue, Today, This week, Later, Not planned, Completed), Open / Doing / Done segment, quick date picks, Copy as Markdown, and a rail with Linked tickets (from `BS-` ids in the title and notes), Details, and History.
- **Unchanged**: `dashboard/server.mjs`, `todos/routes.mjs`, `todos/store.mjs`, robot JS, the blueprint vendor bundle, and every element id, data attribute, and JS-driven class that `app.js`, `robot-pod.js`, and `todos.js` look up.
- **Breakpoints**: the rail hides at 1280px and below. The ticket header then shows a Details button that renders the rail above the tabs. Brand text, robot label, and the search shortcut hint hide at 1140px.
- **Verified**: `npm test` passes every check. Headless screenshots at 1440, 1200, and 1024 px in both themes showed no page errors from the redesign. The Implementation Blueprint still logs `app.requestUpdate is not a function` from `vendor/implementation-blueprint.js` and still renders. The last commit logs the same error, so it predates this change.

---

## [2026-10-28] evolve | Brommie companion: stale robots, stale tickets, and bubble overflow
- **Mode**: `fix`
- **Why**: Five robot defects. A helper that stopped with an error turned into a "Waiting for you" robot on any later event and never left, because `waiting` sessions were never pruned. Closing a chat in Cursor summoned a new robot, because `sessionEnd` or a late `stop` on an unknown conversation created a session. A ticket seen in any file path overwrote the prompt's ticket and stayed for later prompts. `postToolUseFailure` showed "Reviewing <ticket>: Shell failed" for any non-zero exit. Long file paths escaped the thought bubble.
- **Files Updated**:
  - `dashboard/session-model.mjs`: `stop` checks error and aborted before waiting. Helpers never wait, park on their own `stop` or `sessionEnd`, and leave 12 s after parking (`PARKED_HELPER_TTL_MS`). `sweep` parks waiting helpers whose parent is gone, and parks a lead left waiting for 10 min (`WAITING_CURSOR_TTL_MS`). Only `beforeSubmitPrompt`, `preToolUse`, `subagentStart`, and `afterAgentThought` can create a robot; late results never revive a finished one. `subagentStop` without ids parks the one helper it can mean. `dismissSession` removes helpers and their slots. A parent's own `subagentStart` is no longer held as a child event. Tickets: prompt tickets win, path tickets (`pathTicketId`) last one prompt, helpers inherit the parent's ticket. A failed tool keeps the bubble on the work and adds "<tool> returned an error" to the timeline. `bubblePath` cuts bubble paths to two segments.
  - `dashboard/public/styles.css`: `.robot-thought` clips to the cloud radius (the puffs stay outside). `.robot-bubble` wraps anywhere and clamps at 3 lines; the hook hint and reply snippet wrap anywhere. `text-wrap: balance` removed from the bubble.
  - `dashboard/public/robot-pod.js`: the bubble's `title` holds the full message; `refreshAgents` is exposed.
  - `dashboard/server.mjs` and `dashboard/public/app.js`: `/api/events` sends the agent state right after `connected`, and the page refetches robots on connect, so a reconnected tab drops robots that left while it was offline.
  - `dashboard/session-model.test.mjs` and `dashboard/robot-contrast.test.mjs`: tests for each case. The normal-stop test now opens the chat first, since a bare `stop` no longer creates a robot.
- **Behaviour change**: opening an empty chat tab (`sessionStart`) no longer shows a robot until a prompt is sent.
- **Verified**: `npm test` passes every check. The bubble CSS was not checked in a browser in this session.

## [2026-10-28] evolve | Jira Technical Analysis in the engineering manager's format
- **Mode**: `feature`
- **Why**: A cold review of the BS-3901 analysis found it written for someone who already knew the answer: present-tense descriptions mixed with changes, eight scattered "stays / leave / does not" lines, dependencies mid-bullet, "If X is already there" instructions, line numbers on unchanged code, and hero, banner, and picture for one element. It passed both prose audits. The Humanizer rounds of 19, 21, and 26 Oct targeted AI tells, and nothing defined a change bullet. Several rules pushed the other way: §4A asked for "what is already there and what to change" with no marker, gates 2 and 3 and Humanizer §11 turned every bullet into an actor sentence, the same-opening rule pushed name rotation, and the template example paired a bare state line with a change. The engineering manager then supplied a sample Login page analysis as the target format.
- **Layer 3 Files Updated**:
  - `.scratch/work/_templates/jira-tech-analysis.template.md` (the manager's sample as the example, rules for "Currently ..., so ..." pairs, modal change bullets, inline lines, the dependency first bullet, one keep-as-is bullet, bold symbols, italic routes, and a **Names** line above the fence; no opening or divider unless the finding is no change)
  - `.cursor/skills/technical-analysis/SKILL.md` (§4A rewritten, merge-alone check in Step 4, gates 2 and 3 scoped to sub-bullets, new gates 9 and 10, Phase D deletion-only pass, new audit codes in Step 9)
  - `scripts/audit-jira-prose.mjs` (opening and divider optional; `STATE_WITHOUT_CHANGE`, `KEEP_SPRAWL`, `CONDITIONAL_INSTRUCTION`, `MISSING_DEPENDENCY` errors; `UNMARKED_STATE`, `MISSING_LINE_REF` warnings; rhythm judged on paragraphs only; house openers exempt from `REPEATED_OPENING`; `CATALOG_SENTENCE` at 35 words and 2 commas) and `scripts/audit-jira-prose.test.mjs` (the manager's sample and the pre-fix BS-3901 fence as fixtures)
  - `.cursor/skills/humanizer/brompton-overrides.md` (override 8, bold and italic allowed in the fence, self-check), `references/jira-quality-standard.md`, `references/editorial-strategies.md`
  - `.cursor/skills/triage-bug/SKILL.md`, `.cursor/skills/sync-ticket/SKILL.md`, `.scratch/work/_templates/agent-tech-spec.template.md`, `dashboard/public/app.js` (Jira card subtitle), `README.md`, `USAGE_GUIDE.md`
  - `.scratch/work/BS-3901/jira-tech-analysis.md` rewritten as the first analysis in the new format
- **Left unchanged**: Other `.scratch/work/BS-*/jira-tech-analysis.md` files fail the new checks and stay until `/technical-analysis` runs for that ticket. `verify-workspace.mjs` runs only the audit unit tests, so `npm test` is unaffected.
- **Rule Line Budgets**: `00-core` (27/75), `01-arch` (38/75), `02-triage` (26/75)
- **Safety unchanged**: Jira remains 100% read-only; Git remains human-controlled; product repos untouched

## [2026-10-29] evolve | Brommie companion visual upgrade
- **Mode**: `feature`
- **Why**: While a robot worked, its role prop was hidden, so only the accent told roles apart. The doc, code, tests, and terminal holograms shared one panel template. Waiting and blocked shared amber, and done or error showed only in the CSS chip. Pods vanished instantly, and nothing but the tiny bike in the blueprint cube tied the look to Brompton. The pale light-theme shell washed out on the white page.
- **Files Updated** (branch `robot-visual-upgrade`):
  - `dashboard/public/robot-companion.js`: holstered props, distinct holograms, `lampForStatus()`, Brompton hinge clamps, main tube and lathe lugs, the fold (`foldPose()`, `restingFold()`, `setFold`, `setNeighbour`), torso seams, accent rim tint, helper visor streak, darker light palette, merged eye catch-lights, and the 2D fallback lamp and fold.
  - `dashboard/public/robot-pod.js`: passes run status, arrival and parked fold, fold-then-fade departure, nearest-neighbour direction.
  - `dashboard/public/styles.css`: `.robot-companion-overlay.is-leaving`.
  - `dashboard/robot-companion.test.mjs`: holster, status lamp, fold, and resting-fold tests.
  - `.wiki/architecture/dashboard-robot.md` and `.wiki/INDEX.md`.
- **Verified**: `npm test` passes every check, and 57 robot and session tests pass. In the browser, signed hook events drove one session through arrival, parking, and departure; every pose draws at most 89 calls with 15 programs. Frame time was not measured, because Chrome throttled the automated tab.

## [2026-10-29] query-fileback | BS-1189 technical analysis
- **Actor**: `/technical-analysis BS-1189`
- **Verified Codebase**: `brompton-cornerstone` `dev`, local `HEAD` = `origin/dev` = `50f418e1`
- **Pages Updated**: `.wiki/architecture/brompton-cornerstone.md` §6 (no template test harness, ESLint skips specs, `grunt check` contents, deploy workflow lines, missing `playwright/tests`, 29 October measurement result)
- **Artifacts**: `.scratch/work/BS-1189/jira-tech-analysis.md`, `agent-tech-spec.md`, `implementation-plan.json`; `manifest.json` sized at 1.0 SP (Tier S) and moved to `READY_TO_IMPLEMENT`
- **Limitation**: The Jira drift check did not run (the dashboard Cursor CLI has no Atlassian login, and this session was not granted the Brompton Atlassian site).

## [2026-10-30] stow | BS-1189 - Checkout logo fetchpriority
- **Pages Updated**: `.wiki/architecture/brompton-cornerstone.md` section 6 (implementation record, CRLF lint trap, no template test left, open dev-store measurement), `.wiki/INDEX.md`, `.scratch/work/BS-1189/manifest.json` (`wikiStowed: true`)
- **Key Knowledge Compounded**: One-attribute change at `templates/pages/checkout.html:59` on a working tree over `50f418e1`; `grunt check` fails on Windows CRLF regardless of the change; LCP gain is unproven until dev-store runs are recorded. No ADR: no new settled decision.

## [2026-10-31] query-fileback | BS-3622 header country selector
- **Pages**: `.wiki/domain/country-selector.md` (new), `.wiki/INDEX.md`
- **Source**: `brompton-vsf` `origin/dev` @ `724f0182`

## [2026-11-01] evolve | Make subagent delegation explicit in every host
- **Mode**: `feature`
- **Why**: Skill steps said "Run `codebase-navigator`" without saying to launch a subagent. Cursor delegated (76 `subagentStart` events in its project logs); Claude Code did the work inline in the main conversation (0 Agent calls in the `/technical-analysis BS-1189` run of 2026-10-29 and in both `/refine-story` runs), so the context budget in `AGENTS.md` §2 rule 8 was not protected.
- **Change**: `AGENTS.md` §2 rule 8 gains a host-neutral **Delegated steps** bullet: a step that says "Delegate to the `<name>` subagent" launches that workspace subagent (`.cursor/agents/` or its `.claude/agents/` mirror), never runs inline, and fails loud when the tool cannot launch it. Delegation steps now use that wording in `technical-analysis` (Steps 2-3), `refine-story` (Steps 2-3), `triage-bug` (Step 2, Stages 5-6), `sync-ticket` (Step 4), and `extract-architecture` (Step 2, which drops its inline escape hatch).
- **Layer 3 Files Updated**: `AGENTS.md`, `README.md`, `.cursor/skills/{technical-analysis,refine-story,triage-bug,sync-ticket,extract-architecture}/SKILL.md`, `.claude/skills/` mirror via `scripts/setup-workspace.mjs`
- **Rule Line Budgets**: `00-core` (45/75), `01-arch` (37/75), `02-triage` (42/75) (unchanged)

## [2026-11-01] evolve | Manifest artifact paths must sit in the ticket folder
- **Mode**: `feature`
- **Why**: The `/refine-story BS-3622` run of 2026-10-31 wrote `artifacts.brief` and `artifacts.poQuestions` as bare `brief.md` and `po-questions.md`. `scripts/verify-workspace.mjs` resolves artifact paths from the workspace root, so `npm test` failed, while the dashboard (which loads fixed file names from the ticket folder) showed nothing wrong. Nothing validates manifests against the schema, which only said `"type": "string"`.
- **Change**: `manifest.schema.json` gives every artifact path a `.scratch/work/<TICKET-ID>/<file>` pattern and a description, and `jiraTechAnalysis` now allows `null` (six manifests already used it for "not written yet"). `scripts/verify-workspace.mjs` fails a path outside `.scratch/work/<folder>/` with a message that names the expected prefix, before the existence check. `refine-story` Step 6 states the path format.
- **Layer 3 Files Updated**: `.scratch/work/_templates/manifest.schema.json`, `scripts/verify-workspace.mjs`, `.cursor/skills/refine-story/SKILL.md` (mirrored to `.claude/skills/`)
- **Verified**: All 21 manifests on `main` and all 22 in the local checkout already pass the new rule. A planted bare `brief.md` in BS-3799 fails with `must start with .scratch/work/BS-3799/`.
- **Rule Line Budgets**: `00-core` (45/75), `01-arch` (37/75), `02-triage` (42/75) (unchanged)

## [2026-11-01] evolve | Keep workspace main in step after squash merges
- **Mode**: `feature`
- **Why**: PR #5 was squash-merged while local `main` still held two unpushed commits (`a540bb9`, `003a6fb`) that the PR branch had been cut from. The next `git pull` tried to merge two histories with the same content and stopped on 15 conflicted files, beside a leftover stash and two stale branches, which confused later agent runs. `workflow-git.mjs` blocked pushes to `main` but not commits on it, and `npm run update` ran `git pull --rebase --autostash`, which replays the same commits.
- **Change**: `workflow-git.mjs` denies a workspace commit on `main`, `master`, a detached `HEAD`, or a branch it cannot work out. A `git switch` or `git checkout` earlier in the same command sets the branch the commit is judged on, so the guard tests name their branch and pass on any checkout (CI on push runs on `main`). `update-workspace.mjs` fetches, fast-forwards `main` with `--ff-only --autostash`, stops with the reset steps when local `main` has commits `origin/main` lacks, and pulls nothing on other branches. `AGENTS.md` §5 states the post-merge sync and the stop-on-divergence rule, scoped to the workspace `main`.
- **Layer 3 Files Updated**: `AGENTS.md`, `README.md`, `USAGE_GUIDE.md`, `HANDOVER.md`, `.cursor/skills/evolve-workflow/SKILL.md` (mirrored to `.claude/skills/`), `scripts/hooks/workflow-git.mjs`, `scripts/hooks/guard-shell.test.mjs`, `scripts/verify-workspace.mjs`, `scripts/update-workspace.mjs`
- **Verified**: Guard tests pass on `main` and on a feature branch; a bare `git commit` is denied on `main` and allowed on `workflow/*`. The updater was run in a throwaway clone: a local commit on `main` exits 1 and pulls nothing, a feature branch pulls nothing, and a `main` one commit behind with an uncommitted edit fast-forwards and keeps the edit.
- **Rule Line Budgets**: `00-core` (29/75), `01-arch` (38/75), `02-triage` (26/75) (unchanged)


## [2026-11-04] evolve | Keep ticket JSON BOM-free and stop one bad manifest blanking the dashboard
- **Mode**: `feature`
- **Why**: `/implement-ticket BS-3799` rewrote `.scratch/work/BS-3799/manifest.json` with Windows PowerShell 5.1 `ConvertTo-Json`, which saved it with a UTF-8 BOM. `JSON.parse` rejected the file, and because `listAllTickets` in `dashboard/server.mjs` wrapped the whole loop in one `try`, the dashboard returned 0 of 23 tickets. `jira-sync.mjs` `listCheckableTicketIds` also silently dropped that ticket from the drift checks. `npm test` check 4 would have caught it, but it only runs before a workspace PR.
- **Change**: `stripBom` in `dashboard/ticket-artifacts.mjs` is applied in `readSafeText`, `unmetDependencies`, and `jira-sync.mjs` `readManifest`. `listAllTickets` loads each ticket in its own `try` and logs the folder it skipped. `scripts/verify-workspace.mjs` check 4 fails on any ticket `.json` that starts with a BOM. `00-core` §2 tells agents to edit ticket JSON with the Edit tool or Node, never PowerShell `ConvertTo-Json`, `Set-Content`, or `Out-File`.
- **Layer 3 Files Updated**: `.cursor/rules/00-core-colleague-and-safety.mdc`, `scripts/verify-workspace.mjs`, `dashboard/server.mjs`, `dashboard/jira-sync.mjs`, `dashboard/ticket-artifacts.mjs`, `dashboard/ticket-artifacts.test.mjs`, `dashboard/jira-sync.test.mjs`
- **Verified**: New unit tests failed before the fix and pass after it (28/28). An isolated copy of the dashboard on port 4399 returned the BOM ticket and the normal ticket and logged the corrupt one as skipped. The new verify check failed on that copy's BOM manifest. BS-3799's manifest was re-saved without a BOM, and the live dashboard returns all 23 tickets again.
- **Rule Line Budgets**: `00-core` (30/75), `01-arch` (38/75), `02-triage` (26/75)

## [2026-11-04] evolve | Route senior-review blockers back to /implement-ticket
- **Mode**: `feature`
- **Why**: When `/senior-review` found a `🔴 BLOCKER` it left the ticket at `IN_REVIEW` and stopped. Nothing recorded the blockers, and the dashboard's `IN_REVIEW` next step pointed at `/senior-review` again, so the developer had no route back to the fix. Moving the stage back to `READY_TO_IMPLEMENT` was rejected because `unmetDependencies` in `dashboard/server.mjs` counts `IN_REVIEW` as built, and BS-3799 is a prerequisite for the BS-3800..3813 stories.
- **Change**: `/senior-review` writes `review-findings.md` from a new template and sets `manifest.seniorReview.verdict` to `BLOCKED` (or `PASSED` with `DONE`). It still never starts Ship Mode. `/implement-ticket` gate 5 (Review Fix Pass) stays on the feature branch, fixes only the listed blockers test-first, asks on `decision` blockers, keeps `IN_REVIEW` (a failed smoke included), and sets `FIXES_APPLIED`. The dashboard routes `IN_REVIEW` + `BLOCKED` to `/implement-ticket` with an amber bar, and adds a fifth `Review findings` tab (key `5`) with an editor template.
- **Layer 3 Files Updated**: `.cursor/skills/senior-review/SKILL.md`, `.cursor/skills/implement-ticket/SKILL.md` (mirrored to `.claude/skills/`), `.scratch/work/_templates/review-findings.template.md`, `.scratch/work/_templates/manifest.schema.json`, `dashboard/ticket-artifacts.mjs`, `dashboard/ticket-artifacts.test.mjs`, `dashboard/server.mjs`, `dashboard/public/app.js`, `USAGE_GUIDE.md`
- **Verified**: `node --test dashboard/ticket-artifacts.test.mjs` 13/13. Manifests without `seniorReview` (all current tickets, including BS-3799) keep the current next step. The stage list, prerequisite check, session model, hooks, and guards are unchanged.
- **Rule Line Budgets**: `00-core` (30/75), `01-arch` (38/75), `02-triage` (26/75) (unchanged)

## [2026-11-04] evolve | Keep new composable code inside the existing folder layout
- **Mode**: `feature`
- **Why**: BS-3799 shipped `composables/useStoreFinder/getParticipatingTestRideStores.ts`, the only loose helper at the root of any of the 43 `brompton-vsf` composables. Every other composable keeps pure helpers in `helpers/index.ts`. The spec caused it: its preserve list named `useStoreFinder/helpers/index.ts` as a whole file, so a new sibling file was the only way left. No Layer 3 file recorded the folder layout, the blueprint audit did not look at paths, and `/senior-review` Step 4 passed it.
- **Change**: `01-arch` §3 records the composable and test layout and says Surgical Changes protects functions and exports, not whole files. The technical-analysis skill and the agent spec template ask for a `Follows` sibling on every Create row and a preserve list of functions and exports. `/senior-review` Step 4 compares each new file with its folder's siblings and treats a loose composable root file as a `decision` blocker. `spec-projection.mjs` emits a `COMPOSABLE_LAYOUT` warning (not an error) for a loose root Create row unless `Follows` names a root-level sibling.
- **Layer 3 Files Updated**: `.cursor/rules/01-brompton-architecture.mdc`, `.cursor/skills/technical-analysis/SKILL.md`, `.cursor/skills/senior-review/SKILL.md` (mirrored to `.claude/skills/`), `.scratch/work/_templates/agent-tech-spec.template.md`, `scripts/spec-projection.mjs`, `scripts/audit-implementation-blueprint.test.mjs`
- **Verified**: Blueprint audit tests 16/16, implementation-plan tests 7/7. Five mutants of the new check (index exclusion, Follows escape, create-only filter, path test, warning code) each fail a test. Run against real tickets, the warning fires on BS-3799 and also on BS-3802 (`composables/useTestRideModel/modelInterest.ts`). `npm test` matches the baseline taken before the change, except for the `01-arch` line count. Its one failure is BS-3799's uncommitted local spec edit, and the committed BS-3799 files audit with zero errors. Mirrors are byte-identical.
- **Rule Line Budgets**: `00-core` (30/75), `01-arch` (44/75), `02-triage` (26/75)

## [2026-11-04] evolve | Catch spec preserve conflicts and stale reviews after rework
- **Mode**: `feature`
- **Why**: After the BS-3799 helper was moved into `useStoreFinder/helpers/index.ts`, its `agent-tech-spec.md` still listed that file under "Leave these files unchanged" while §4 modified it. That whole-file preserve entry was what forced the original loose file. The Create row had no `Follows` cell, and the manifest kept `DONE` with a `PASSED` review that predated the move. `/senior-review` passed again because it treats the spec as the oracle and does not audit it.
- **Change**: `spec-projection.mjs` adds a `PRESERVE_CONFLICT` error (a Modify or Create path also appears under a `### Leave these files unchanged` heading or an inline `Leave these files unchanged:` line) and a `FOLLOWS_MISSING` warning (a Create row with no filled `Follows` column). It now finds `Follows` by its header name, not by position. `/implement-ticket` gate 6 (Rework Gate) removes `seniorReview` and leaves `DONE` when it changes product code after a passed review, then sends the developer to `/senior-review`. `/senior-review` Step 1 runs the blueprint audit and reports spec findings as nits that name `/technical-analysis`. The spec template gains a `Leave these files unchanged` heading. The BS-3799 spec drops `helpers/index.ts` from that list, names the functions to keep, and fills `Follows`.
- **Layer 3 Files Updated**: `scripts/spec-projection.mjs`, `scripts/audit-implementation-blueprint.test.mjs`, `.cursor/skills/implement-ticket/SKILL.md`, `.cursor/skills/technical-analysis/SKILL.md`, `.cursor/skills/senior-review/SKILL.md` (mirrored to `.claude/skills/`), `.scratch/work/_templates/agent-tech-spec.template.md`
- **Verified**: Blueprint audit tests 22/22 (6 new), implementation-plan and PO audit tests 7/7 each. Eight mutants of the new checks each fail a test. Across all 16 ticket blueprints, `PRESERVE_CONFLICT` fired only on BS-3799 (now fixed), and putting the old line back fails it again. `FOLLOWS_MISSING` warns on 26 Create rows in 13 older specs, and warnings do not fail `npm test`. The committed BS-3799 files audit with zero errors. `npm test` passes and matches the baseline. Mirrors are byte-identical. The BS-3799 spec and plan edits stay uncommitted with the developer's other ticket edits.
- **Rule Line Budgets**: `00-core` (30/75), `01-arch` (44/75), `02-triage` (26/75) (unchanged)

## [2026-11-04] sync-ticket | BS-3801 — BS-3901 link and Junction pinning removal checked, no requirement change
- **Delta**: David Tidy's 4 Nov 08:36 UTC comment links BS-3901 (desktop clone, criteria unchanged). The 28 Oct Feature Descriptions edit dropped assumptions A2, A3, and A7. His 4 Nov 08:46 UTC reply says Junction pinning on Find a Store was requested to be removed, which matches ADR-001 (Dave, 22 Oct) for BS-3800.
- **Result**: BS-3801 builds an empty Closest store section and sorts nothing, so no requirement, estimate, or plan row changed. BS-3800 and BS-3803 sorting assumptions stand.
- **Fail loud**: The slot check timed out (Cursor CLI, 60 s). The delta was read through Atlassian MCP.

## [2026-11-04] stow | BS-3799 — Participating test ride stores helper
- **Pages Updated**: `.wiki/domain/book-a-test-ride.md` (2026-11-04 BS-3799 note), `.wiki/decisions/ADR-001-nearest-store-order.md` (helper location), `.wiki/INDEX.md`.
- **Key Knowledge Compounded**: `getParticipatingTestRideStores` lives at `brompton-vsf` `feature/BS-3799-participating-test-ride-stores` @ `0d0c3677` (local, no PR) in `useStoreFinder/helpers/index.ts:121-124`. It is a pure filter on the existing two-flag check, null-safe via `hasAttribute`, with no sort and no market query. AC4 was removed by Kamil Stepien on 3 Nov, so no market-availability function exists. The loose-file placement was corrected to `helpers/index.ts`. BS-3800, BS-3801, and BS-3803 consume it. Dev Total SPs on Jira still reads 1.5 against the 1.0 estimate.
- **Not stowed**: no new invariant; `cross-system-contracts.md` already holds the logger test trap from this ticket.

## [2026-11-04] evolve | Flag sibling stories when a contract they rely on changes
- **Mode**: `feature`
- **Why**: BS-3799's requirements changed on 22 Oct (600-mile search replaced) and 3 Nov (AC4 removed). Both times the workflow wrote the sibling impact into BS-3799's own files (`agent-tech-spec.md:122-123`, `LOG.md` 23 Oct "Fail loud") and nothing reached BS-3803 or BS-3812. `dependsOn` only points forward, the Jira check cannot see a sibling's change because the consumer's own Jira text does not move, each contract was restated in three specs with no owner, and `jira-sync.mjs` dropped BS-3799 from checks at `DONE` while its branch was still unpushed. Diagnosis: `.scratch/work/_workflow/sibling-propagation-proposal.md`.
- **Change**: A provider spec owns each contract as a row in `### Cross-story contracts`. Consumers list `manifest.consumes` (`BS-XXXX#Cn` + fingerprint). `scripts/check-contracts.mjs` (`check`, `report`, `ack`) hashes the Provides and Contract cells and writes `siblingSync` (`SIBLING_CONTRACT_CHANGED`, `_ADDED`, `_REMOVED`) on the consumer. The dashboard derives the same state on every read, adds a "Sibling change" bell card and next step, and names prerequisites that are built but not shipped. `/sync-ticket` applies sibling changes, acks both baselines, and asks once whether to sync the consumers it flagged (Step 6b). The refine, technical-analysis, and implement gates run the check. `/implement-ticket` Step 6b corrects a row the code moved away from, `/senior-review` Step 3 compares the diff with the rows, and `/stow-knowledge` Step 6a sets `shippedTo` from a merged PR. The Jira check now skips a ticket only when `shippedTo` is set. `AGENTS.md` rule 7: cross-ticket impact is a row, not a sentence.
- **Layer 3 Files Updated**: `scripts/check-contracts.mjs`, `scripts/check-contracts.test.mjs`, `scripts/verify-workspace.mjs` (check 4d), `dashboard/jira-sync.mjs`, `dashboard/jira-sync.test.mjs`, `dashboard/server.mjs`, `dashboard/public/app.js`, `.scratch/work/_templates/manifest.schema.json`, `.scratch/work/_templates/agent-tech-spec.template.md`, `.cursor/skills/{sync-ticket,technical-analysis,implement-ticket,refine-story,senior-review,stow-knowledge}/SKILL.md` (mirrored to `.claude/skills/`), `AGENTS.md`, `USAGE_GUIDE.md`
- **Verified**: `check-contracts.test.mjs` 12/12; six mutants (consumers in the hash, no seen-check on added rows, removed rows ignored, rewrite on every check, ack keeps removed rows, duplicate IDs allowed) each fail a test. `jira-sync.test.mjs` 21/21 with a new shippedTo case. Backfill: BS-3799 now provides C1 (the helper) and C2 (the scenario 5 message); BS-3803 consumes C1 and C2, BS-3812 consumes C2, both acked after the 4 Nov sibling syncs. On a copy of those folders, reverting C2's sentence to "in this market" flagged BS-3803 and BS-3812 and left BS-3802 alone. `npm test` passes. The dashboard was not booted, because its startup schedules a Jira check against the live manifests.
- **Rule Line Budgets**: `00-core` (30/75), `01-arch` (44/75), `02-triage` (26/75) (unchanged)

---

## [2026-11-05] query-fileback | BS-3813 Phase 1 plan checked against brompton-vsf origin/dev
- **Actor**: Scout chat (read-only product code)
- **Verified Codebase**: `brompton-vsf` `origin/dev` @ `524ef2c5`; local checkout was on `feature/BS-3799-participating-test-ride-stores` @ `0d0c3677`.
- **What happened**: A Phase 1 split of BS-3813 (builders first) was drafted from ticket artifacts only, then checked against the code after the developer pointed to the BS-3799 placement mistake. Line refs, file existence, and the spec-mocking and storefront-name patterns were corrected.
- **Lessons for future agents**: Branch product work from `origin/dev`, not a sibling ticket's branch. Read the component and its spec before planning a push or a spec mock. New pure helpers go in `helpers/index.ts`.
- **Record**: `.scratch/work/BS-3813/jira-tech-analysis-phase1-builders.md` (section "Findings Record").

---

## [2026-11-06] evolve | Shared glossary and ADR admission test (AI Hero proposal Phase 1)
- **Mode**: `feature`
- **Source**: `.scratch/work/_workflow/aihero-skills-adoption-proposal.md` §5 and §9 Phase 1, adapted from the `domain-modeling` skill in `mattpocock/skills` @ `4ae2317`.
- **Layer 3 Files Updated**: `AGENTS.md` §1.2 (first-use definitions come from the glossary; avoided names are not used), `.cursor/skills/stow-knowledge/SKILL.md` Steps 3 and 5 (glossary upkeep; three-part ADR admission test), `.cursor/skills/teach-me/SKILL.md` §3, new `.scratch/work/_templates/adr.template.md`, `USAGE_GUIDE.md` Stage 7. Mirrored to `.claude/` with `setup-workspace`.
- **Layer 2 Pages**: new `.wiki/domain/GLOSSARY.md` (16 terms seeded from existing wiki pages, no product code re-read), `.wiki/INDEX.md` Layer 2C and 2D.
- **Not changed**: the existing ADR-001 and ADR-002, the dashboard (it copies templates by name, so the ADR template is not scaffolded into ticket folders), and every guard.
- **Rule Line Budgets**: `00-core` (30/75), `01-arch` (44/75), `02-triage` (26/75) (unchanged)

---

## [2026-11-06] evolve | New /grill-ticket interview skill (AI Hero proposal Phase 2)
- **Mode**: `feature`
- **Source**: `.scratch/work/_workflow/aihero-skills-adoption-proposal.md` §4 and §9 Phase 2, adapted from the `grilling` and `domain-modeling` skills in `mattpocock/skills` @ `4ae2317`.
- **Developer decisions (6 Nov 2026)**: a standalone skill, not a `/refine-story` flag; one question per turn, not batched rounds; grill drafts provisional ADRs and glossary entries, and writes each only after the developer confirms the wording. A vague answer is never recorded until the developer confirms one concrete reading.
- **Layer 3 Files Updated**: new `.cursor/skills/grill-ticket/SKILL.md`; `AGENTS.md` §1.1 (Scout list), §1.3 (grill turns replace the status report), §6 (Tier Standard); `.cursor/rules/00-core-colleague-and-safety.mdc` §3; `.cursor/skills/refine-story/SKILL.md` Steps 1 and 3 (read `grill-log.md`, do not re-raise settled decisions); `.cursor/skills/humanizer/brompton-overrides.md` scope table; `README.md` skill list; `USAGE_GUIDE.md` lifecycle diagram, Stage 2a interview section, and tier table. Mirrored to `.claude/` with `setup-workspace`.
- **New ticket artifact**: `.scratch/work/<TICKET-ID>/grill-log.md` (open, settled, and routed decisions). No template, schema, dashboard parser, or audit change: the dashboard does not read it, and the prose audits read only `brief.md` and `po-questions.md`.
- **Not yet done**: a pilot on a real story (proposal Phase 3).
- **Rule Line Budgets**: `00-core` (31/75), `01-arch` (44/75), `02-triage` (26/75)

---

## [2026-11-06] evolve | Ranked bug hypotheses, Merge Danger, and a glossary alias check (AI Hero proposal Phase 4)
- **Mode**: `feature`
- **Source**: `.scratch/work/_workflow/aihero-skills-adoption-proposal.md` §6.1, §6.3, §5.1, and §9 Phase 4, adapted from `diagnosing-bugs` and `pr` in `mattpocock/skills` @ `4ae2317`.
- **Layer 3 Files Updated**:
  - `.cursor/skills/triage-bug/SKILL.md` Stage 5 item 7 and `_templates/bug-brief.template.md` §1.3: every hypothesis gets the observation that would prove it wrong, how to check it, and the cost. They are ranked cheapest first, and row 1 is the Next Verification Step. `[DEBUG-<ticket>]` logging belongs to `/implement-ticket`.
  - `.cursor/agents/codebase-navigator.md` (Symptom-to-RCA item 5) returns a disproving observation and a cost for each alternative too.
  - `_templates/pr-and-qa-handover.template.md` adds **Merge Danger** (one-way or two-way door, plus blast radius) inside the pull request fence. `.cursor/skills/implement-ticket/SKILL.md` Step 6 fills it and checks that no `[DEBUG-<ticket>]` line is left. The dashboard parser finds the handover headings by title, so a section inside the fence does not move them.
  - `scripts/audit-prose-tells.mjs` adds a `GLOSSARY_AVOID` warning when an `_Avoid_` alias from `.wiki/domain/GLOSSARY.md` appears in `brief.md` or PO-fence prose outside inline code. A line that also names the preferred term passes, because it is explaining the alias. There are 6 new tests (17 in total), and each of two mutants (warning disabled, inline code not stripped) fails a test.
  - `.wiki/domain/GLOSSARY.md` now uses a parseable `_Avoid_` format. The Alokai and Stencil notes moved into their definitions, because those words are also valid names.
  - `USAGE_GUIDE.md` bug brief and Step 6 descriptions.
- **Effect on existing tickets**: the first run flagged three explanatory "called Exponea in the code" lines (BS-3808, BS-3809, BS-3810). The preferred-term rule clears them, and `npm run prose:audit` is back to its one earlier warning.
- **Rule Line Budgets**: `00-core` (31/75), `01-arch` (44/75), `02-triage` (26/75) (unchanged)

---

## [2026-11-06] evolve | /senior-review runs two independent reviewers (AI Hero proposal Phase 5)
- **Mode**: `feature`
- **Source**: `.scratch/work/_workflow/aihero-skills-adoption-proposal.md` §6.2 and §9 Phase 5, adapted from `code-review` in `mattpocock/skills` @ `4ae2317` (partly read).
- **Layer 3 Files Updated**:
  - New `.cursor/agents/spec-reviewer.md` (read-only): checks the diff against `agent-tech-spec.md` only. Required changes present, nothing unrequested, "leave unchanged" files untouched, contract rows honoured, and tests asserting the spec's value and killing each changed-line mutant.
  - `.cursor/agents/blast-radius-auditor.md` gains Diff Review Mode. It is the standards reviewer for callers, invariants, placement, markets, env, PII, test shape, and logging.
  - `.cursor/skills/senior-review/SKILL.md` Steps 2 to 5 launch both in parallel with fresh context and no shared opinions. The main review opens every cited line before a finding counts, merges duplicates, makes any contradiction between the two a `decision` blocker, and reports both lists side by side. Steps 6 and 7 are unchanged. Without subagent support, the run says so loudly and does both checklists inline.
  - `_templates/review-findings.template.md` adds **Found by** per blocker and a **Reviewers** count line. The dashboard renders this file as Markdown and parses no heading.
  - `README.md` subagent list and `USAGE_GUIDE.md` Stage 6.
- **Not changed**: the dashboard robot roles, so a `spec-reviewer` run shows with the default look. No rule file changed.
- **Not yet done**: a real review run with both reviewers.
- **Rule Line Budgets**: `00-core` (31/75), `01-arch` (44/75), `02-triage` (26/75) (unchanged)

---

## [2026-11-06] extract | System map for the dashboard Galaxy view
- **Actor**: IDE chat (workspace branch `workflow/galaxy-view`)
- **Operating mode**: read-only toward product repos (`git fetch`, `git show origin/dev:<path>`, `git grep`).
- **Verified commits** (`origin/dev`; local `HEAD` lags in vsf and cornerstone):
  - `brompton-vsf` @ `81ca1423` (local `HEAD` `00907fa3`)
  - `brompton-cornerstone` @ `8f8f586d` (local `HEAD` `3d2b7c55`)
  - `brompton-integrations` @ `a09f3b2`
- **Pages created**: `.wiki/systems.json`, with 15 systems, 19 cited edges and 32 curated domains with path globs. `scripts/galaxy-build.mjs` turns it into `.scratch/galaxy/galaxy.json`.
- **New findings**:
  - Cornerstone checkout never calls CycleScheme or JobRad directly. It calls the VSF middleware (`api.js:83-132`). The middleware calls the CycleScheme API (`integrations/src/cycleScheme/cycleSchemeService.ts:43`). The JobRad middleware only updates the BigCommerce order, and no JobRad API call was found.
  - The `inventory` Lambda app exposes two API Gateway routes into SQS: `/product-change` for BigCommerce and `/inventory-update` for Randem (`inventory/template.yaml:59-81`). The senders are assumed, so both edges are `verified: false`.
  - No vsf source file imports `algoliasearch`. Search runs through `vue-instantsearch` (`plugins/vue-instantsearch.js:1-4`), and the call site has not been traced, so that edge is `verified: false`.
- **Stale inputs**: the Graphify graph for vsf is at `0a068e28` and for cornerstone at `7c4cd041`. Both are behind `origin/dev`.

---

## [2026-11-06] extract | Guided tours for the dashboard Galaxy view
- **Actor**: IDE chat (workspace branch `workflow/galaxy-tours`)
- **Operating mode**: read-only toward product repos (`git fetch --all --prune`, `git show origin/dev:<path>`, `git grep`).
- **Verified commits** (`origin/dev`; local `HEAD` lags in vsf and cornerstone):
  - `brompton-vsf` @ `81ca1423` (local `HEAD` `00907fa3`)
  - `brompton-cornerstone` @ `8f8f586d` (local `HEAD` `3d2b7c55`)
  - `brompton-integrations` @ `a09f3b2b`
- **Pages created**: `.wiki/tours/find-a-store.json` (7 stops), `.wiki/tours/book-a-test-ride.json` (9 stops) and `.wiki/tours/checkout-hand-off.json` (10 stops). Every stop cites repo, path, lines and sha, and every caption was written from the cited lines at `origin/dev`, not from the wiki. `npm run galaxy` validates them and marks a stop stale when its cited file changes.
- **New findings**:
  - `TestRideService.sendBookTestRideEmail` fetches the enquiry number before it validates the form (`integrations/src/testRide/testRideService.ts:64-70`), so a booking that fails validation still uses up a number.
  - `useRandem.findNearestStores` swallows Randem errors and returns nothing (`composables/useRandem/index.ts:81-94`), so a Randem outage shows the "no stores in this location" message rather than an error.
  - The config Cornerstone checkout loads from `/bigcommerce/config` is the sales channel's Channel Metafields plus the checkout site URL (`integrations/src/service/configurationService.ts:19-50`), not the Bloomreach `vue-storefront/config` document.
  - Cornerstone finds the right storefront to call back through the `vsf-site-url` cookie that `useHostedCheckout` sets on `.brompton.com` (`composables/useHostedCheckout/index.ts:36-42`, cornerstone `assets/js/theme/api.js:10-12`). Without the cookie, `middlewareFetch` calls `localhost:8181`.
  - `JobRadService` accepts only an incomplete order on the German channel (`DE_CHANNEL_ID`) and moves it to manual verification required (`integrations/src/jobRad/jobRadService.ts:62-94`).

---

## [2026-11-07] extract | Data flow direction on the Galaxy system map
- **Actor**: IDE chat (workspace branch `workflow/galaxy-flow-direction`)
- **Operating mode**: read-only toward product repos (`git fetch --all --prune`, `git show origin/dev:<path>`, `git grep`).
- **Verified commits** (`origin/dev`; local `HEAD` differs in all three):
  - `brompton-vsf` @ `81ca1423` (local `HEAD` `0a068e28`)
  - `brompton-cornerstone` @ `8f8f586d` (local `HEAD` `25dff781`)
  - `brompton-integrations` @ `a09f3b2b` (local `HEAD` `edfdf56`)
- **Page changed**: `.wiki/systems.json`. Every edge now carries `flow` (`pull`, `push`, `both`, `navigate` or `unknown`) next to `from`/`to`, because `from` records who starts the call and the dashboard drew that as the data direction. `scripts/galaxy-build.mjs` rejects an edge with no flow, a verified edge with `unknown`, and `navigate` from anything but a client. `.wiki/tours/checkout-hand-off.json` stop 3 now names the corrected edge.
- **New findings**:
  - `useHostedCheckout` calls BigCommerce `checkoutLogin` and then sets `window.location.href` (`composables/useHostedCheckout/index.ts:26-44`). VSF never calls Cornerstone; the visitor's browser moves there. The edge is now `visitor → cornerstone` with `flow: navigate`, replacing `vsf → cornerstone`.
  - No code on `brompton-vsf` `origin/dev` creates an Algolia search client. `plugins/vue-instantsearch.js` only registers the plugin and `useSearch` queries BigCommerce GraphQL (`composables/useSearch/index.ts:20-30`). `vsf → algolia` stays unverified with `flow: unknown`.
  - Adyen is called server-side through `@adyen/api-library` in `integrations/src/adyen/adyenService.ts`; `useAdyen` both reads payment methods and tokenises cards and submits payment details (`composables/useAdyen/index.ts:23, 37, 51, 64, 78`), so `vsf → adyen` is `both`.
  - Every Cornerstone `middlewareFetch` to the VSF middleware is a POST (`assets/js/theme/api.js:31-159`), reading config and writing CycleScheme and JobRad changes, so `cornerstone → vsf` is `both`.

---

## [2026-11-07] sync | Dashboard auto-sync of refined tickets
- **Actor**: auto-sync lead with `ticket-syncer` subagents (Scout Mode; writes limited to `.scratch/work/` and `.wiki/`)
- **Synced**: BS-1189, BS-3622, BS-3795, BS-3799, BS-3800, BS-3901, BS-3803, BS-3802, BS-3804, BS-3805, BS-3807, BS-3808, BS-3809, BS-3810, BS-3811, BS-3813, BS-3892. Most were chatter-only; documents changed on BS-3622, BS-3795, BS-3802, BS-3807, BS-3809, BS-3811 and BS-3892.
- **Pages updated**: `.wiki/architecture/brompton-cornerstone.md` (subscription country matching and fill retry, `brompton-cornerstone` @ `8f8f586d`), `.wiki/domain/page-surfaces.md` (no Category field, `brompton-vsf` @ `81ca1423`).
- **Open**: BS-3795 Austria and BS-3622 Global dropdown PO questions; BS-3808 still blocked on PO. BS-3811 AC5 now rests on the BS-3799 decision and needs confirming. BS-3810, BS-3812 and BS-3801 may still describe the scrapped block or a market hide.
- **Note**: BS-3804 and BS-3892 subagents ran the Jira ack themselves, against instructions.

---

## [2026-11-07] evolve | Document the dashboard's unattended startup sync in Layer 3
- **Mode**: `feature`
- **Why**: PR #30 added `dashboard/auto-sync.mjs`, which runs `/sync-ticket` unattended when the dashboard starts. `AGENTS.md` still said Jira detection never edits ticket documents, and the skill described only the manual flow.
- **Layer 3 Files Updated**:
  - `AGENTS.md` §5 Jira Drift Alerts: the check stays read-only toward documents, plus a new Startup auto-sync bullet covering scope (Scout Mode, contract-grouped subagents, per-run cap, one model and effort for the whole run) and the off switch.
  - `.cursor/skills/sync-ticket/SKILL.md`, mirrored to `.claude/skills/sync-ticket/SKILL.md` by `scripts/setup-workspace.ps1`:
    - §2 notes the auto-sync.
    - New Mode 3 lists what the `ticket-syncer` subagent does differently: early stop on chatter, MCP reads only, no checkpoint or Step 6b question, inline Step 4 as the stated rule 8 exception, folder-scoped writes, and `ack-local`.
    - §5 documents `node dashboard/jira-sync.mjs ack-local BS-XXXX`.
  - `README.md`: the dashboard bullet names the startup sync.
- **Safety core**: unchanged. Jira stays read-only, the run uses `BROMPTON_RUN_MODE=scout`, and its subagents are denied the full Jira check and ack.
- **Rule Line Budgets**: `00-core` (31/75), `01-arch` (44/75), `02-triage` (26/75). No rule file changed.

---

## [2026-11-07] evolve | Remove the timed Jira check; sync only at dashboard start and on Sync now
- **Mode**: `feature`
- **Why**: The 3x-daily slot check only flagged tickets, and it ran beside the startup auto-sync, so two paths read Jira with different engines and rules. The developer wanted one path: the startup sync, plus a button that runs the same sync on demand.
- **Code**:
  - `dashboard/server.mjs`: the one-minute slot timer and the slot check before startup are gone. A new `POST /api/jira/sync` starts the same run (409 while one is running), and `GET /api/jira/status` returns `getCheckStatus()` with the auto-sync status.
  - `dashboard/jira-sync.mjs`: `JIRA_CHECK_SLOTS`, `JIRA_CHECK_ENGINE`, `JIRA_CHECK_AGENT_MODEL`, `_jira-schedule.json`, slot retry and skip logic, and the Cursor CLI read path are removed. Jira reads go only through the Claude Code CLI. `runCheck` now takes the chosen tickets only. The CLI keeps `check BS-XXXX`, `ack`, `ack-local`, and `status`. New baselines no longer write `jiraSync.lastCheckedSlot`. `agentBin` stays, because dashboard bot runs still use the Cursor CLI.
  - `dashboard/auto-sync.mjs`: `freshCheck` is replaced by `manual`. `JIRA_AUTO_SYNC=off` skips only the startup run. An in-process guard refuses a second run, and the status records `trigger`. Tickets with no Jira baseline now go to the confirm read, because the slot check that used to create their baseline no longer exists.
  - `dashboard/public/app.js`: the bell's **Check now** becomes **Sync now**, and the slot and next-check lines are removed.
  - `package.json`: `npm run jira:check` removed.
- **Layer 3 Files Updated**: `AGENTS.md` §5; `.cursor/skills/sync-ticket`, `bearings`, `technical-analysis`, `implement-ticket` (drift gates now run `check <TICKET-ID>`; `/bearings` reads manifests and `_auto-sync.json` with no Jira call), mirrored by `scripts/setup-workspace.ps1`; `.scratch/work/_templates/manifest.schema.json` (`lastCheckedSlot` removed); `README.md`, `USAGE_GUIDE.md`, `HANDOVER.md`, `.env.example`.
- **Tests**: slot and engine tests removed. New `auto-sync.test.mjs` cases cover the off switch versus Sync now, the second-click refusal, and the baseline for a ticket that has none, and each fails when its line is reverted. `verify-workspace.mjs` drops the schedule-file restore.
- **Safety core**: unchanged. Jira stays read-only, and no guard or `gh` policy changed.
- **Rule Line Budgets**: `00-core` (31/75), `01-arch` (44/75), `02-triage` (26/75). No rule file changed.

---

## [2026-11-07] evolve | Add a read-only PRs tab to the dashboard
- **Mode**: `feature`
- **Why**: Approving review requests and following the PRs the developer raised meant hunting through GitHub notifications every day. The developer asked for one place that shows both and links into GitHub, with no approve, comment, or merge actions in the dashboard.
- **Decisions (grilled 2026-11-07)**: a new top-level `PRs` tab; scope is the `Brompton-Bicycle` organisation; your own PRs show review verdicts, comments new since you last looked, CI and merge-conflict state, and PRs merged or closed in the last 7 days; data loads at dashboard start and when the tab opens, then every 5 minutes while the tab is on screen.
- **Code**:
  - `dashboard/github-prs.mjs` (new): `isReadOnlyGhArgs` allows only `gh search prs`, `gh pr view --repo --json`, and `gh api` GET of `user` and a PR's `reviews` or `comments`. `runGh` refuses everything else before spawning, and passes arguments to `execFile` without a shell. `loadPrDashboard` builds `needsReview`, `mine`, and `recent`. A failure on one PR goes into `errors`, and a missing or signed-out `gh` becomes a message naming the fix. `createPrService` caches the payload for 60 seconds and shares one in-flight load.
  - `dashboard/server.mjs`: `GET /api/prs` (`?refresh=1` skips the cache) and a cache warm-up one second after start.
  - `dashboard/public/prs-view.js`, `prs-model.js`, and `prs.css` (new), with the tab, section, stylesheet, and script added to `index.html`. "Last seen" is kept per PR in browser local storage. A PR shown for the first time starts with nothing marked new.
- **Layer 3 Files Updated**: `AGENTS.md` §5 (one sentence: the dashboard server runs `gh` with its own read-only allowlist), `USAGE_GUIDE.md` (new view 5, later views renumbered), `README.md` dashboard bullet.
- **Tests**: `dashboard/github-prs.test.mjs` and `dashboard/prs-model.test.mjs`, registered in `scripts/verify-workspace.mjs`. They cover the allowlist refusing `pr review`, `pr merge`, `api -X POST`, `-f`, and `graphql`, the org scope on every search, the 7-day closed filter, verdict precedence, partial failure, the signed-out message, cache behaviour, and the seen baseline. The tab was also checked in the browser against live GitHub data, in both themes.
- **Safety core**: unchanged. No guard, hook, or `gh-policy.mjs` rule changed. The dashboard never calls a `gh` write.
- **Rule Line Budgets**: `00-core` (31/75), `01-arch` (44/75), `02-triage` (26/75). No rule file changed.

## [2026-11-07] evolve | Lead each PR card with its next action
- **Mode**: `feature`
- **Why**: every part of a PR card had the same visual weight, so the developer had to read the whole card to learn whose move it was.
- **Decisions (grilled 2026-11-07)**: each card opens with one derived next-action line. On your own PRs the precedence is draft, merge conflicts, changes requested, failing checks, behind base, checks running, waiting on reviewers, then ready to merge. Cards that need you sort first, then waiting, then drafts, oldest first in each group, and a re-review request beats a first request. A card shows only the detail behind its next action, and new activity folds into a toggle. The ticket chip opens the local ticket and shows its workflow stage. PR size appears as an XS to XL bucket. A 3px left accent and a dot carry the tone.
- **Code**:
  - `dashboard/public/prs-model.js`: `nextAction`, `sortCards`, `sizeBucket`, and `STAGE_LABELS`.
  - `dashboard/github-prs.mjs`: the read-only PR view call also asks for `additions`, `deletions`, and `changedFiles`, and `baseItem` adds `size`. The allowlist is unchanged.
  - `dashboard/server.mjs`: `withLocalTickets` adds `localTicket: { id, stage }` from each ticket's `manifest.json` on every `/api/prs` response, and leaves the cached payload alone.
  - `dashboard/public/app.js`: `openTicketView` is the shared opener for the robot pod and a new `workspace-open-ticket` window event that the PRs tab sends.
  - `dashboard/public/prs-view.js` and `prs.css`: the new card layout.
- **Layer 3 Files Updated**: `USAGE_GUIDE.md` view 5 (PR card description).
- **Tests**: `dashboard/prs-model.test.mjs` covers the full precedence, review-card labels, sorting, and size buckets. `dashboard/github-prs.test.mjs` covers the size field. The tab was also checked in the browser against live GitHub data in both themes, and clicking a ticket chip opened that ticket.
- **Safety core**: unchanged. No guard, hook, or `gh-policy.mjs` rule changed.
- **Rule Line Budgets**: `00-core` (31/75), `01-arch` (44/75), `02-triage` (26/75). No rule file changed.

## [2026-11-08] evolve | Move the dashboard's five view tabs into one dropdown
- **Mode**: `feature`
- **Why**: The Tickets, Knowledge base, To do, PRs, and Galaxy tabs sat in a row in the top bar and made it crowded. The developer chose a single button that names the open view and opens a menu of all five.
- **Dashboard changes**:
  - `dashboard/public/index.html`: the `nav-tabs` row becomes a `view-switcher` button (label, the open view's count pill, a red alert dot, and a chevron) with the five `.nav-tab` buttons in a `role="menu"` list below it. Each item keeps its `data-view` and pill id, so `todos.js`, `prs-view.js`, and `renderTopCounts` still write their counts unchanged.
  - `dashboard/public/app.js`: `switchView` sets `aria-checked` and calls `syncViewSwitcher`, which copies the open view's label and pill onto the button and shows the alert dot when the PRs pill is flagged and you are on another view. `setupViewSwitcher` handles click to toggle, arrow keys, Home, End, `Esc`, `Tab`, and click-outside, and a `MutationObserver` on the menu pills keeps the closed button in step. No keyboard shortcuts were added, by the developer's choice.
  - `dashboard/public/styles.css`: the underline-tab rules are replaced by button and menu styles with a tick beside the open view, using the existing theme tokens.
- **Layer 3 Files Updated**: `USAGE_GUIDE.md` (the Main Views intro describes the view switcher).
- **Tests**: checked in the browser preview in dark and light themes at 1440px: switching by mouse and keyboard, focus returning to the button, `Esc` and click-outside closing the menu, Galaxy hiding the count, the PR alert dot, and a To do count change mirroring onto the button. No console errors.
- **Safety core**: unchanged. No guard, hook, or `gh-policy.mjs` rule changed.
- **Rule Line Budgets**: `00-core` (31/75), `01-arch` (44/75), `02-triage` (26/75). No rule file changed.

## [2026-11-08] evolve | Check the company sec-baseline skill against its latest release
- **Mode**: `feature`
- **Why**: The developer wants the company security scanner (`Brompton-Bicycle/brompton-sec-baseline`) inside this workflow without ever running an outdated copy. The copy installed on 30 Oct says `VERSION 0.1.0`, the same as the 5 Nov release, yet 21 shipped files differ and 10 are missing, because the installer writes only the package version. This is phase 1 of 3 (freshness gate, `/security-scan` skill, dashboard Security view).
- **Changes**:
  - `scripts/sec-baseline.mjs` (new): `status [--json] [--refresh]` hashes every shipped file in `~/.claude/skills/sec-baseline` the way git hashes a blob (tolerating CRLF copies) and compares it with the latest release's git tree, read with two read-only GitHub API GETs. The verdict is `current`, `outdated`, `missing`, or `unknown` (exit 0, 1, 1, 2); unknown is never treated as current. The release lookup is cached for 6 hours in `.scratch/work/_security/version.json`, and the installed folder is always re-hashed. `update` only prints the tag-pinned `npx … setup` command, because that command runs code fetched from GitHub and stays with the developer.
  - `scripts/sec-baseline.test.mjs` (new, 10 tests, added to `npm test`): current for LF and CRLF copies, outdated for changed, missing, and leftover files, missing folder, GitHub down, cache expiry and refresh, and the pinned command. Both mutants tried (ignoring leftover files, dropping CRLF tolerance) fail the suite.
  - `scripts/update-workspace.mjs`: prints the verdict at the end of `npm run update`. It never installs.
  - `.gitignore`: `/.scratch/work/_security/` is per-machine state.
- **Safety core**: unchanged. The GitHub reads are GETs that `gh-policy.mjs` already allows.
- **Rule Line Budgets**: `00-core` (31/75), `01-arch` (44/75), `02-triage` (26/75). No rule file changed.

## [2026-11-08] evolve | Add /security-scan, a wrapper around the company sec-baseline skill
- **Mode**: `feature`
- **Why**: Phase 2 of 3. The developer wants to run the company scanner from this workflow and fix its findings through the normal ticket path, with no admin rights for Docker or WSL yet, and without forking the company skill.
- **Layer 3 Files Updated**:
  - `.cursor/skills/security-scan/SKILL.md` (new, Tier Standard, Scout): Step 0 stops on anything but `current` from `scripts/sec-baseline.mjs status`. Step 1 records the scanned branch, `HEAD`, and `origin/dev`. Step 2 reads the installed company `SKILL.md` at run time and follows its steps 1 to 6, with Brompton answers for `deps` (a dashboard bot run answers no), the NVD key (the developer's own terminal), and runtime versions. Step 3 writes `.scratch/work/_security/<repo>.json`. Step 4 groups open P0/P1 findings into fix units. Step 5 opens chosen units as numeric `SEC-<n>` folders with `sec-baseline-findings.json` and a schema-valid `SECURITY` manifest at `REFINING`, then hands off to `/triage-bug SEC-<n> --advisory`.
  - `.cursor/skills/triage-bug/SKILL.md`: advisory mode takes `sec-baseline-findings.json` as its intake and uses the scanner's `scan --only` as the verification step.
  - `AGENTS.md` §1.1 and §6, and `.cursor/rules/00-core-colleague-and-safety.mdc` §1: `/security-scan` is listed, and the one product-repo write it causes (`<repo>/.sec-baseline/`, through the company CLI only) is named.
  - `README.md`, `USAGE_GUIDE.md` (new "Stage 2b (security)" section, cheat-sheet row, drawer count).
  - `dashboard/server.mjs`: `SKILL_CATALOG` entry, copy-only. It has no `SKILL_AGENT_PROFILE`, because the company scan needs the developer to answer its approval gate, which a headless bot run cannot do well.
- **Not verified yet**: a full scan through the skill. It waits on the developer updating the installed scanner, which Step 0 correctly refuses to skip.
- **Safety core**: unchanged. No guard, hook, or `gh-policy.mjs` rule changed.
- **Rule Line Budgets**: `00-core` (31/75), `01-arch` (44/75), `02-triage` (26/75).

## [2026-11-08] evolve | Add a read-only Security view and security rows in the bell
- **Mode**: `feature`
- **Why**: Phase 3 of 3. The developer wanted a place in the dashboard for security work: the latest scan of each repo, what the scan could not cover without admin rights, which findings already have a SEC ticket, and a warning when the company scanner is out of date.
- **Dashboard changes**:
  - `dashboard/security-baseline.mjs` (new): `GET /api/security` reads `<repo>/.sec-baseline/latest.json` and that run's `report.json` (a path in `latest.json` cannot leave `.sec-baseline/`), the `/security-scan` index in `.scratch/work/_security/<repo>.json` (used only when it names the same run), SEC tickets keyed by repo and finding ID (one ID can appear in two repos), and the local `origin/dev` to flag a scan that `dev` has moved past. Findings are cut down to what the view shows: `notes` and `instances` are never sent, and a secret finding keeps only its title, file, and line.
  - `dashboard/server.mjs`: the route, plus a scanner freshness check 2 s after start (`scripts/sec-baseline.mjs`, release lookup cached 6 h). A 60 s memo stops the cache write, which sits inside the watched `.scratch/work`, from re-triggering itself. `?refresh=1` re-reads GitHub.
  - `dashboard/public/security-view.js` and `security.css` (new), `index.html` (a "Security" item in the view menu, with a pill counting P0/P1). Each repo card shows the scan age and commit, P0 to P3 counts, which scanners ran, coverage gaps with the scanner's own reason, the open P0/P1 table with ticket links, and a copy button for `/security-scan <repo>`. It never starts a scan.
  - `dashboard/public/app.js`: the bell adds "sec-baseline outdated/missing/unknown" (copies the pinned update command) and "untracked P0 in <repo>" rows, both opening the Security view; the view switcher's alert dot also covers a flagged Security pill.
- **Tests**: `dashboard/security-baseline.test.mjs` (7 tests, added to `npm test`). Mutants that drop the secret redaction or the `.sec-baseline/` path guard both fail it. In the browser preview with the real 30 Oct reports, the view showed vsf (63 P1) and cornerstone (1 P0, 15 P1), integrations as never scanned, gaps for Dependency-Check and SonarQube, and the outdated banner. The bell showed both security rows, and "Open Security view" switched views. Checked in dark and light themes and at 375px with no sideways scroll. The browser check found two bugs, both fixed: a never-scanned repo with no index crashed the route, and long commands overflowed the bell and card buttons.
- **Safety core**: unchanged. The view only reads files and runs `git rev-parse` locally.
- **Rule Line Budgets**: `00-core` (31/75), `01-arch` (44/75), `02-triage` (26/75). No rule file changed.

## [2026-11-08] evolve | Security view: Fix details dialog with effort, blast radius, batches and a Jira draft
- **Mode**: `feature`
- **Why**: The developer wanted each P0/P1 fix on the Security view to show the suggested fix, a rough effort, affected areas, blast radius and a copy-ready Jira ticket, with fixes that ship together presented as one batch. Phase A of 2. Phase B, the Galaxy walk-through, is planned in `dashboard/galaxy-view-plan.md` Phase 6.
- **Research**: the scanner's `report.json` never says which top-level dependency pulls a package in. A lockfile walk of `brompton-vsf` at `81ca1423` showed that four of its P0 packages (pbkdf2, cipher-base, elliptic, sha.js) all arrive through `nuxt` → webpack 4 → `crypto-browserify`, that basic-ftp is CI only (`@lhci/cli`), and that babel-traverse is test only (`vue-jest`).
- **Layer 3 Files Updated**:
  - `scripts/sec-units.mjs` (new) with `scripts/sec-units.test.mjs` (9 tests, added to `npm test`): reads `yarn.lock` v1 or `package-lock.json` v2/v3 (including Lambda subfolders), `package.json` and source text. For each fix unit it records the chain to the `package.json` owner, where it runs, the fix mechanism (refresh, pin, major, direct bump, replace), the files that import the owner, a 0.5-step SP baseline and a templated Jira draft. It also builds `batches[]` for units that share a lockfile and owners and need no major bump. Agent wording under `agent` survives a re-run of the same scan only.
  - `.cursor/skills/security-scan/SKILL.md`: Step 3b runs the script, then the agent writes `agent.fix`, an optional `agent.effort` and a humanized `agent.jira` for P0 units and batches. The Step 4 table adds SP and batch, and a batch opens as one SEC ticket.
  - `.cursor/skills/humanizer/brompton-overrides.md`: scope row for the Step 3b Jira draft.
  - `dashboard/security-baseline.mjs` (+ test): passes `units` with SEC ticket links, `batches`, `assessedAt`, `unitKey` per finding, and `repoPath` for editor links.
  - `dashboard/public/security-fix-dialog.js` (new) with `dashboard/security-fix-dialog.test.mjs` (4 tests), `security-view.js` and `security.css`: a Fix units list per repo card (batches first, members nested), a Fix details link on each finding, and a full-screen native `<dialog>` with the suggested fix, members of the batch, blast radius and chains, affected areas grouped by folder with editor links, a Jira draft preview, effort, the advisories it closes and the next command. **Copy Jira ticket** reuses `jira-clipboard.js`, with a textarea fallback placed inside the dialog.
  - `USAGE_GUIDE.md`, `dashboard/galaxy-view-plan.md` (Phase 6 plan).
- **Verified**: in the browser preview with the 8 Nov scans, vsf shows 61 units and 6 batches, cornerstone 3 units, and integrations 4. The crypto batch dialog, the form-data unit dialog (40 affected files in 20 areas) and Jira copy all worked, with no console errors and no sideways scroll at 375px. The browser check found two bugs, both fixed: copy failed inside the modal until the fallback textarea moved into the dialog, and a batch claimed a saving equal to doing its fixes one by one.
- **Known limits**: the chain is only as good as the lockfile. "Runtime" is the cautious call when an owner such as `nuxt` both builds and serves. Affected files are an upper bound, because they import the owner rather than the vulnerable package. The agent wording (Step 3b) is not written for the current scans yet; the dialog shows the scan-facts baseline until the next `/security-scan`.
- **Safety core**: unchanged. The script and view only read product repos; Jira stays read-only (copy only). No guard, hook or `gh` policy changed.
- **Rule Line Budgets**: `00-core` (31/75), `01-arch` (44/75), `02-triage` (26/75). No rule file changed.

## [2026-11-08] evolve | Galaxy view: System | Workflow switch with a live map of the workflow
- **Mode**: `feature`
- **Why**: The developer wanted the Galaxy view to switch from the platform map to a map of this workspace's workflow, so a developer can see how a ticket moves through skills, subagents, artifacts and guards. Agreed in a grill: the map is derived from the Layer 3 files plus a thin hand-written layer, stars are lifecycle stages and stations, checklist steps are moons, and all four extras are wanted (tours and the guardrail layer now, ticket comets and run trajectories as phases W3 and W4).
- **Files**:
  - `scripts/workflow-galaxy-build.mjs` (new) with `scripts/workflow-galaxy-build.test.mjs` (18 tests, added to `npm test`, including one that fails on any problem in this workspace's map).
  - `.wiki/workflow.json` (new): 6 stages, 9 stations, `skillStages`, hooks, repos, dashboard services, and 30 hand-written edges cited by text. `.wiki/tours/workflow/` (new): 4 tours, 28 stops.
  - `dashboard/galaxy-route.mjs` and `server.mjs`: `GET /api/galaxy/workflow`, built on every request and read-only.
  - `dashboard/public/galaxy-view.js`, `galaxy-model.js`, `galaxy-panel.js` (helpers exported, `renderView` split out), `galaxy-workflow-panel.js` (new), `galaxy.css`.
  - `dashboard/galaxy-view-plan.md` (Workflow view section), `USAGE_GUIDE.md` (Galaxy paragraph), `.wiki/INDEX.md` (two rows).
- **Built map at `44fc71ef`**: 15 stars, 56 parts, 163 steps and checks, 94 lines (64 derived, 30 hand-written: 11 hand-offs, 11 delegations, 33 writes, 18 reads, 6 humanizer passes, 9 starts, 6 blocks), 0 problems.
- **Found while building**: no skill step names the `colleague-teacher` subagent, so nothing delegates to it. The map shows this as a warning on Health; whether `/teach-me` should delegate to it is a separate decision. All four hooks are wired in both `scripts/hooks/hooks.json` and `.claude/settings.json`. guard-shell blocked two heredocs whose text quoted the words of a git write, which is the known false positive from the Rule Watch proposal.
- **Verified** in the browser preview (port 4398): the switch toggles both ways and is remembered after a reload, the System map and its panel are unchanged, a skill shows its steps and grouped lines, a step shows its text and opens at its line, all 4 tours step through with the right line lit, and Health shows rule budgets. The switch sits at the right of the top bar because the dashboard robot covers the top-left corner.
- **Known limits**: derivation is lexical, so a step that writes an artifact without naming it next to a write verb gets no line. A change to the build script needs a dashboard restart; the data files do not.
- **Safety core**: unchanged. The build only reads files and runs `git rev-parse`. No guard, hook or `gh` policy changed.
- **Rule Line Budgets**: `00-core` (31/75), `01-arch` (44/75), `02-triage` (26/75). No rule file changed.

## [2026-11-09] evolve | Workflow galaxy: a readable overview with a road, captions and Journey, Data and Safety layers
- **Mode**: `feature`
- **Why**: the first Workflow map drew all 94 lines at once from a steep 3D angle, and no line joined the six stages in order, so a new developer could not read the workflow from the overview. A flat mockup (`.scratch/galaxy-mockups/workflow-overview.html`, git-ignored) was agreed first, then built with a 15° tilt at the developer's request.
- **Layer 3 Files Updated**: none of `AGENTS.md`, `.cursor/rules/`, `.cursor/skills/` or `.cursor/agents/`. Dashboard and wiki only.
- **Files**:
  - `.wiki/workflow.json`: `homeTilt` 15, `lanes`, a cited `road` of five stretches, stage captions (`command`, `produces`, `mode`), `fence` on Jira and Product repos, `short` labels on three loop edges, `layer: data` on the telemetry edge, two new `you` edges (you commit and open the PR; you paste into Jira), and a wider layout.
  - `scripts/workflow-galaxy-build.mjs`: emits `lanes`, `road`, `homeTilt`, captions and fences; marks hand-offs along the road `onRoad`; fails on a missing stretch, a caption for a skill in another stage, an unknown mode or an unknown layer. Tests 18 → 23.
  - `dashboard/public/galaxy-model.js`: `WORKFLOW_LAYERS`, a `layer` on each line kind, the `you` kind, `workflowEdgeLayer`, `initialWorkflowLayer`, `workflowBend`.
  - `dashboard/public/galaxy-view.js` and `galaxy.css`: top-down home angle with no auto-rotate, lanes, road tubes with glints, numbered stage labels, captions, Ship ring, loop arcs bent off the road with labels, fences, the layer switch with a per-layer legend, and a one-time tour prompt. The System map is unchanged.
  - `dashboard/galaxy-view-plan.md` (Phase W2.5), `USAGE_GUIDE.md` (Galaxy paragraph), `.wiki/INDEX.md` (`workflow.json` row).
- **Found while building**: no hand-written edge joined Orient to Refine; the road now cites the `/bearings` line that names `/refine-story` as a next command.
- **Verified** in the browser preview (port 4398, 1700×960): Journey shows the road, the four loops and their labels; Data shows the read, write and delegation bands with the road dimmed; Safety shows both fences and the you-do-it lines. Clicking Build flies in at the 3D angle with captions hidden, and Esc returns to the top-down overview. The Dashboard star was moved inward because the robot covered it.
- **Safety core**: unchanged. No guard, hook or `gh` policy changed.
- **Rule Line Budgets**: `00-core` (31/75), `01-arch` (44/75), `02-triage` (26/75). No rule file changed.

## [2026-11-09] evolve | A CLOSED stage for tickets Jira closed with no change
- **Mode**: `feature`
- **Why**: BS-3892 was archived in Jira on 2 Nov 2026 by Kamil Stepien, after Asitha Navaratne said the six indexing jobs are disabled and not in AWS. Its spec says to change nothing, but its stage stayed at `READY_FOR_TECH_SPEC`. The Galaxy ticket comets (W3, PR #41) flagged it as ahead of its stage. No stage meant "closed, no change": `READY_TO_IMPLEMENT` would offer `/implement-ticket`, and `DONE` would claim a review that never happened.
- **Rule**: `CLOSED` is set only from Jira's own record (archived, Won't Do, or resolved without delivery), never on the agent's judgement. It always comes with `closed` (`on`, `by`, `reason`). The Jira check keeps reading closed tickets, but a reopen that changes only the Jira status is not flagged, so `/sync-ticket` is run by hand on a reopen.
- **Layer 3 Files Updated**: `AGENTS.md` §5 (the `CLOSED` bullet), `.cursor/skills/sync-ticket`, `refine-story`, `triage-bug`, `technical-analysis` (Step 9) and `bearings` (mirrored to `.claude/skills/` by `scripts/setup-workspace.ps1`), `.scratch/work/_templates/manifest.schema.json` (enum and `closed`), and the `Status` line of `brief`, `bug-brief` and `advisory-brief` templates.
- **Dashboard**:
  - `dashboard/server.mjs`: a `CLOSED` next action ("Closed in Jira: no change", `/sync-ticket` as the secondary command). A closed prerequisite gets its own note in a dependent's guidance instead of "not yet finished".
  - `dashboard/public/app.js`, `index.html`, `styles.css`, `prs-model.js`, `security-view.js`:
    - the label and the stage filter option;
    - a neutral badge and a grey row dot;
    - closed tickets sort last;
    - a "Closed in Jira" note replaces the stepper.
  - `scripts/verify-workspace.mjs` fails a `CLOSED` manifest that lacks `closed.on`, `closed.by` or `closed.reason`.
  - `USAGE_GUIDE.md` ("Closed in Jira" bullet).
- **Ticket**: BS-3892's manifest was set to `CLOSED` in the working tree, uncommitted, at the developer's request.
- **Verified** in the dashboard preview: BS-3892 shows the closed note and the short next step, the stage filter lists it, and `npm test` passes, including `BS-3892: valid (CLOSED)`.
- **Safety core**: unchanged. No guard, hook or `gh` policy changed.
- **Rule Line Budgets**: `00-core` (31/75), `01-arch` (44/75), `02-triage` (26/75). No rule file changed.

## [2026-11-09] evolve | Call the security scanner sec-baseline in the dashboard
- **Mode**: `feature`
- **Why**: The developer asked for the Security tab to stop calling the scanner "Company scanner" and use its own name, `sec-baseline`, which the README and the `/security-scan` skill already use.
- **Layer 3 Files Updated**:
  - `dashboard/public/security-view.js`: the toolbar status, the "Re-check sec-baseline" button, the outdated, missing and unknown banners, the per-repo tag, and the tab badge tooltip.
  - `dashboard/public/app.js`: the three security rows in the notification bell.
- **Safety core**: unchanged. No guard, hook or `gh` policy changed.
- **Rule Line Budgets**: `00-core` (31/75), `01-arch` (44/75), `02-triage` (26/75). No rule file changed.

## [2026-11-09] query-fileback | backinstock (back-in-stock Lambdas)
- **Ticket**: SEC-1 (form-data 4.0.0 advisories, advisory mode).
- **Verified**: `brompton-integrations` `origin/dev` @ `a09f3b2b`.
- **Added**: [domain/back-in-stock.md](domain/back-in-stock.md): three Lambdas, triggers, outbound JSON-only HTTP, runtime `nodejs22.x`, lockfile v2 chain axios `1.6.4` to form-data `4.0.0`, CI workflows without `setup-node`, unit vs. integration test coverage of the HTTP client.
- **INDEX**: Layer 2C row added.

## [2026-11-09] evolve | DevOps ownership boundary: map, scout handoff rows, write guard, dashboard flags
- **Mode**: `feature`
- **Why**: A `/security-scan` of brompton-integrations opened SEC-4 (a fix entirely in `terraform/dev/cloudfront/cloudfront.tf`) and SEC-1 to SEC-3 (lockfiles on the Alokai npm mirror, shipped by DevOps-owned SAM workflows). DevOps asked to be asked before, not after. Proposal: `.scratch/work/_evolve/devops-ownership-proposal.md`.
- **Layer 3 Files Updated**:
  - New: `scripts/devops-ownership.json` (provisional map, `confirmedBy`/`confirmedOn` null), `scripts/devops-ownership.mjs` (+ test), `scripts/hooks/devops-scope.mjs` (+ test), `.wiki/invariants/devops-ownership.md`, `.scratch/work/_templates/devops-handoff.template.md`.
  - Guards: `scripts/hooks/guard-scope.mjs` denies DevOps-owned writes in every run mode (shared asks); `guard-shell.mjs` denies `terraform apply|destroy|import|state` and `sam deploy|delete|sync` (quoted text and data heredocs ignored); self-tests in `scripts/verify-workspace.mjs`.
  - Schema and templates: `manifest.schema.json` `devops` block and `artifacts.devopsHandoff`; DevOps Handoff section in the brief, bug-brief and advisory-brief templates and the Jira fence; `scripts/audit-prose-tells.mjs` scope.
  - Skills: `refine-story` Step 3b, `triage-bug` Step 4b, `technical-analysis` Step 4b, `sync-ticket` Step 5b, `implement-ticket` Gate 1c, `security-scan` Step 1b and Step 5; `humanizer/brompton-overrides.md` scope row. Subagents: `ba-refinement-analyst`, `blast-radius-auditor` (check 4b).
  - Rules and contract: `00-core` (DevOps bullet), `01-arch` (invariant 8), `AGENTS.md` §5.
  - Dashboard: DevOps chip on ticket cards and Security view units, bell rows "Needs DevOps sign-off" and "Tell DevOps", recommended action, `devops-scope` in the Galaxy guardrail layer (`.wiki/workflow.json`).
- **Safety core**: narrowed only. No Jira, product-git, workspace-git or `gh` rule was loosened.
- **Rule Line Budgets**: `00-core` (32/75), `01-arch` (45/75), `02-triage` (26/75).

## [2026-11-09] evolve | Resizable side panels in the dashboard Tickets and Documents views
- **Mode**: `feature`
- **Why**: The developer asked for the dashboard side panel to be resizable. The list on the left and the detail rail on the right were fixed at 288px and 300px.
- **Layer 3 Files Updated**:
  - New: `dashboard/public/pane-resize.js` adds a drag handle on each panel border. Widths are shared by both views, saved per browser in localStorage, limited to 220-560px (list) and 240-560px (rail), and never leave the document pane under 420px. Arrow keys resize a focused handle, and a double-click resets it.
  - `dashboard/public/styles.css`: the workbench grid columns read `--list-w` and `--rail-w`; the rail handle hides when the rail does (1280px and below).
  - `dashboard/public/index.html` loads the module. `dashboard/pane-resize.test.mjs` covers the clamp and the stored-width parser and runs from `scripts/verify-workspace.mjs`.
  - `USAGE_GUIDE.md`: one sentence in the Tickets View description.
- **Safety core**: unchanged. No guard, hook or `gh` policy changed.
- **Rule Line Budgets**: `00-core` (32/75), `01-arch` (45/75), `02-triage` (26/75). No rule file changed.

---

## [2026-11-09] sync | Auto-sync run (BS-1189, BS-3622, BS-3799, BS-3800, BS-3803, BS-3804)
- **Actor**: Auto-Sync lead with one `ticket-syncer` subagent per ticket (Scout Mode).
- **Result**: All six tickets synced. Every flag was chatter: status or assignee moves, QA Total SPs set to 2.5 on BS-3803 and BS-3804, and PR-status comments on BS-3622, BS-3799 and BS-3800. The Acceptance Criteria and Story Notes hash flags were re-render differences, since the Jira changelog shows no text edit and the live text matches each `brief.md`.
- **Documents edited**: none. Only each `manifest.json` baseline was reset through `jira-sync.mjs ack-local` and `check-contracts.mjs ack`.
- **Siblings edited**: none. **Wiki pages filed**: none.
- **Still open**: BS-3622 stays `BLOCKED_ON_PO` (PO question 1, Global in the dropdown, and the AC2 RED row). BS-3799 Dev Total SPs reads 1.5 in Jira against 1.0 in the brief, which the developer updates by hand.

## [2026-11-09] sync | Auto-sync run: BS-3813

- BS-3813 synced with no document edits. The only changes were a PR-status comment (PR #1818 approved, Trivy scan blocking) and timestamp-only edits to AC and Story Notes, whose content hashes did not change. Only `manifest.json` baselines were acked.
- Not checked: the parent epic Feature Descriptions hash differs while `parentEpicUpdated` is unchanged (2026-11-04). A real epic edit is not ruled out.
- No wiki pages were added or changed.

## [2026-11-10] sync | Auto-sync run (BS-1189, BS-3622, BS-3795, BS-3813)
- **Actor**: Auto-Sync lead with one `ticket-syncer` subagent per ticket (Scout Mode).
- **Result**: All four tickets synced. BS-1189 and BS-3622 were chatter (status, assignee and rank moves; AC and Story Notes hash flags were re-render differences), so only their `manifest.json` baselines were reset. BS-3795 gained a Bucket A entry in `brief.md` and a banner note in `jira-tech-analysis.md` for Asitha's 10 Nov comment (German subscription failure: Onfido returned `Deu` instead of `DE`, and the extra `state` field cleared earlier address fields). That is the developer's account, not checked against code. BS-3813 consumed the new BS-3811#C1 contract row: the bike-page test ride links have no click handler and no `pdp_block` element exists, so the spec, Jira fence, plan and brief were updated and the block rows and tests dropped. `pdp_block` stays in the `TestRideCtaSource` type.
- **Siblings edited**: none. **Wiki pages filed**: none.
- **Still open**: BS-3622 PO question 1 (Global in the dropdown) and its AC2 RED row. BS-3795 PO question 1 (Austria on the German checkout after v25.42.0) and the BUG1 RED row. BS-3813: Jira AC still lists `pdp_block` as a source value, treated as harmless, so Product may overturn it.

## [2026-11-10] lint | Wiki Health & Drift Check
- **Actor**: `/wiki-lint` (Scout Mode). **Verified Codebase**: `brompton-vsf` local `dev` @ `81ca1423`, `origin/dev` @ `dfd7c6d8` (two merges behind, read with `git show origin/dev:`); `brompton-cornerstone` `dev` = `origin/dev` @ `8f8f586d`; `brompton-integrations` `dev` = `origin/dev` @ `a09f3b2b`.
- **Structure**: no broken relative links, no orphan pages (`LOG.md` is not indexed by design), raw source present.
- **Graphify**: per-repo `built_at_commit` vsf `81ca1423` (one commit pair behind `origin/dev`), cornerstone `8f8f586d`, integrations `a09f3b2b` (both current). `graphify reflect` reflected 1 memory; no contested or stale lessons.
- 🟢 **Fresh**: `back-in-stock.md`, `devops-ownership.md`, `systems.json`, `tours/` (cited vsf `81ca1423` predates only the BS-3799/BS-3813 merges), `brompton-integrations.md` (only the SEO Node 22 change, already noted), `page-surfaces.md` and `cross-system-contracts.md` (no claim contradicted by the merged diffs found; line numbers not re-walked).
- 🟡 **Auto-updated**: `country-selector.md` rewritten on `81ca1423`+ (inline dialog dropdown, ten rows, no Global, no `SfBottomModal`). `runtime-versions.md` vsf rows to Node 22 (`36a39ac5`) and `seo` row to `nodejs22.x`. `book-a-test-ride.md` lint note for BS-3799 (`f7091394`) and BS-3813 (`dfd7c6d8`) merges. `ADR-002` records the BS-1461 merge (`524ef2c5`) and the dropped `findAStoreCopy.spec.ts`. `brompton-cornerstone.md` BS-1189 merge (`8f8f586d`) and a drift banner. INDEX rows updated.
- 🔴 **Needs a human**: (1) BS-3622 Global question is still open with Product while dev ships the no-Global list. (2) ADR-002 phrases are on dev with no Product confirmation and no unit lock. (3) `brompton-cornerstone.md` checkout.js country-compare citations drifted (`displayedCountryMatches`, shifted lines); needs `/extract-architecture` on the checkout slice. (4) BS-1461, BS-1189, BS-3799 and BS-3813 are merged but no manifest records `shippedTo`; run `/stow-knowledge` on each. (5) `find-a-store.md`, `book-a-test-ride.md` and `brompton-vsf.md` still cite `0a068e28` as their base; 94 files changed since, so a Tier B re-walk is due. (6) Local `brompton-vsf` checkout should be pulled to `dfd7c6d8`.

## [2026-11-10] stow | BS-1461, BS-1189, BS-3799 — shipped to dev
- **Pages Updated**: none beyond the same-day lint (ADR-002, `brompton-cornerstone.md` and `book-a-test-ride.md` already record each merge). `GLOSSARY.md` participating test ride store re-cited on `brompton-vsf` `origin/dev` @ `dfd7c6d8`.
- **Key Knowledge Compounded**: a read-only GitHub PR view confirmed all three PRs `MERGED` into `dev`. `shippedTo` set: BS-1461 `dev @ 524ef2c5 (vsf #1810)`, BS-1189 `dev @ 8f8f586d (cornerstone #188)`, BS-3799 `dev @ f7091394 (vsf #1816)`. The Jira check stops reading these tickets.

## [2026-11-10] stow | BS-3813 — Phase 1 test ride analytics builders shipped
- **Pages Updated**: `GLOSSARY.md` (new term: test ride page type), `cross-system-contracts.md` invariant 7 (the four test ride events carry no name, email or phone; only `test_ride_cta_click` is pushed, from `StoreFinderDetails.vue:147`), INDEX rows.
- **Key Knowledge Compounded**: vsf #1818 merged Phase 1 as `dfd7c6d8`. Manifest `implementationPhases.phase1` is `SHIPPED` with its own `shippedTo`; top-level `shippedTo` stays unset and `workflowStage` stays `READY_TO_IMPLEMENT`, because Phase 2 still waits on BS-3805 and BS-3807 to BS-3811 and the Jira check must keep reading the ticket. No ADR: nothing passed the admission test.
- **Graphify**: one `save-result` recorded on existing nodes and `reflect` re-run (2 useful memories). `graphify-sync` was not run, because it builds from the local checkout, which is still `81ca1423`; the new BS-3799/BS-3813 functions become nodes after the developer pulls `brompton-vsf` to `dfd7c6d8`.

## [2026-11-11] sync | Auto-sync run — BS-3800, BS-3803, BS-3804, BS-3805, BS-3811
- **Pages Updated**: none. No subagent reported wiki notes.
- **Key Knowledge Compounded**: all five tickets were Jira chatter (acceptance-criteria and Story Notes hashes moved with no text change after 9 Oct; only Story Points, sprint, rank, assignee and status edits). No ticket document was edited; only the Jira and sibling-contract baselines were reset. BS-3800 is now in code review (dev PR vsf #1821) but its `workflowStage` stays `READY_TO_IMPLEMENT`. Jira Story Points differ from the manifest Dev Total SPs on BS-3804 (7 vs 4) and BS-3805 (1.5 vs 2); left for the developer to compare.

## [2026-11-11] query-fileback | StoreFinderDetails address and BS-1516 ja-JP layout (BS-1400)
- **Actor**: `codebase-navigator` (Scout Mode).
- **Pages Updated**: `domain/find-a-store.md` (address sub-bullet under StoreFinderDetails), `INDEX.md` (find-a-store row).
- **Key Knowledge Compounded**: on `brompton-vsf` `origin/dev` @ `4b030475` the store details address joins four separate Randem fields (`street`, `city`, `zipCode`, `country`) in one span, omits `state`, and has no locale branch. The only ja-JP address layout is the BS-1516 template branch in `OrderSummaryAddressField.vue` (`52cd2a72`), not a reusable helper. No real Randem address sample exists in the repo.

## [2026-11-11] sync | Dashboard auto-sync: BS-1400, BS-3622, BS-3800, BS-3802, BS-3805, BS-3813
- **Actor**: auto-sync lead with `ticket-syncer` subagents (Scout Mode)
- **Result**: All six synced. The AC and Notes drift flags had no matching Jira edit in the changelog, so they were fingerprint artefacts. Only BS-3802 changed a document (a Bucket A note in `brief.md`). The other five had their baselines reset only.
- **Wiki pages changed**: none. No subagent reported wiki notes.
- **Follow-ups**: BS-3622 `brief.md` still shows `50. PR Issued/Code Review` while Jira shows `35. Defect`. BS-3800 code-state facts (`origin/dev` @ `724f0182`) go stale once PR 1821 merges.

## [2026-11-11] technical-analysis | BS-3801 — one settings group with BS-3812, picture under the sanitizer carve-out
- **Verified commit**: `brompton-vsf` `origin/dev` @ `5c262cf7` (local `HEAD` `ba97db51`). Edit targets unchanged since `0a068e28`; `useStoreFinder` lines moved with the junction-pinning removal.
- **Key Knowledge Compounded**: PageHero prints `headingText` as text and `marketingText` as `v-html` (`components/brompton/organisms/PageHero/PageHero.vue:33-36`). `sanitize-html` 2.11.0 escapes `&` to `&amp;` in text, so an image URL must not pass through `sanitizeHtmlValue` (`composables/useBloomreachVsfConfig/index.ts:10-19`). `helpers/getImageUrlFromBR.ts:9-32` reads an `ImageBR` whose `cdnImage` is a URL, a JSON array string, or `attributes.cdn_url`. `getTestRidePageType` (BS-3813) maps route `test-ride-request` to `'other'`.
- **Artifacts**: BS-3801 spec, Jira fence, plan, brief, and manifest rewritten to read copy through `BS-3812#C3` and add only `testRideConfig.heroImage`. New contract rows `BS-3801#C1` (page shell), `#C2` (route), `#C3` (picture). `BS-3812#C3` added to BS-3812's table, and its group-name coordination row marked resolved.
- **Open**: Siblings flagged for `/sync-ticket`: BS-3802, BS-3803, BS-3804, BS-3808, BS-3810, BS-3811, BS-3901. BS-3812 Section 4 still describes the loader loop and interface without the C3 key-type rule.

## [2026-11-11] sync | BS-3802 — BS-3801#C1 consumer, citations re-verified at `5c262cf7`
- **Verified commit**: `brompton-vsf` `origin/dev` @ `5c262cf7` (local `HEAD` `ba97db51`), `git diff 0a068e28 origin/dev` over every BS-3802 citation.
- **Key Knowledge Compounded**: `getFilteredStores` keeps the Test Rides branch at `helpers/index.ts:72-73`, the one-line bike filter at `:89-91`, and sorts by distance only at `:87`; `DEFAULT_JUNCTION_PRIORITY_RADIUS` is gone. `sf_results` is `useStoreFinder/index.ts:18` and the `getFilteredStores` call is `:45`. Since BS-1461, `StoreFinderForm.vue:71` and `StoreFinderContactFormField.vue:39` pass labels through `$t`; `lang/*.js` translates `All Bike Types` and `Not Sure` on six shops and holds no line label, so line names still print in English.
- **Pages Updated**: `invariants/cross-system-contracts.md` (bike-line flag citation), `domain/find-a-store.md` (Test Rides citation).
- **Artifacts**: BS-3802 spec, brief, Jira fence, plan, PO evidence, and manifest updated; `consumes` gains `BS-3801#C1`.
- **Open**: Junction-pinning removal leaves `domain/find-a-store.md:292-296`, `invariants/cross-system-contracts.md:69` and `:105`, `architecture/brompton-vsf.md:100`, and `decisions/ADR-001-nearest-store-order.md` describing code that no longer exists on `origin/dev`. Needs `/wiki-lint`. The Jira `ack` failed with "CLI result has trailing text after the collector output"; `jiraSync` was left unchanged and was not stale.

## [2026-11-11] lint | Wiki Health & Drift Check
- **Verified Codebase**: `brompton-vsf` `HEAD` `ba97db51`, `origin/dev` `5c262cf7`; `brompton-cornerstone` `HEAD` `8f8f586d`, `origin/dev` `273d9693`; `brompton-integrations` `HEAD` `a09f3b2b`, `origin/dev` `43eb1f18`. All read with `git show origin/dev:<path>` after `git fetch --all --prune`.
- **🟢 Fresh**: no orphan pages and no broken relative links. `page-surfaces.md` (`HeaderMenu.vue:13` unchanged; BS-3662 moved `toggleMobileMenu` at `:232` only), `country-selector.md`, `back-in-stock.md` (no cited source changed), `brompton-integrations.md`, `brompton-cornerstone.md` (only a workflow changed; its existing drift banner stands), `runtime-versions.md` vsf Dockerfile row (`FROM node:22` unchanged).
- **🟡 Auto-updated**: PR #1821 (`5c262cf7`, Removed junction pinning) deleted the All Stores Junction pin, the Junction-only sort, `storeJunctionPriorityRadius`, `DEFAULT_JUNCTION_PRIORITY_RADIUS`, and the `NUXT_ENV_DEFAULT_JUNCTION_PRIORITY_RADIUS` build argument; one distance sort now runs after every filter (`helpers/index.ts:87`). Healed `domain/find-a-store.md` (filter rules, radius trap section, BS-3800 order section, test table, `useStoreFinder/index.ts` and helper line cites), `invariants/cross-system-contracts.md` (Known Live Trap rewritten as a removed trap, list-order bullet, `helpers/index.ts:96-99`, `StoreFinderDetails.vue:126`), `architecture/brompton-vsf.md` trap 1, `decisions/ADR-001` implementation status and Invariant 6 consequence, `domain/book-a-test-ride.md` (`:72-73`, `StoreFinderDetails.vue:133-135`), `domain/GLOSSARY.md` (participating helper `:96-104`). BS-3813 added one `useContext` line to `StoreFinderDetails.vue`, so cites after `:122` moved down one. BS-3994 Trivy report-only jobs shifted `back_in_stock_on_merge.yaml` to `:79-110` and the vsf deploy block to `:84-180` (`devops-ownership.md`). `runtime-versions.md` cornerstone CI row now cites `pull_request_push_bigcommerce.yml:69` (`matrix.node: [16.x]`); the old `:57` was already a Teams secret line.
- **🔴 Needs a human decision**: (1) BS-3800 is `READY_TO_IMPLEMENT` with no `shippedTo`, and its spec (37 Junction mentions) and BS-3803's (19) plan edits to code that PR #1821 already removed. Whether #1821 is BS-3800's delivery, and who adds the `storeName` tie-break and the `Brompton Junction Store` row label (ADR-001 decisions 1 and 4), is for the developer. (2) Graphify graphs are behind: vsf built at `81ca1423`, cornerstone `8f8f586d`, integrations `a09f3b2b`; run `scripts/graphify-sync.ps1`. `graphify reflect` found 2 lessons, none contested or stale.


## [2026-11-12] sync | Auto-sync run: BS-3808, BS-3810, BS-3811, BS-3901
- **Actor**: auto-sync lead with `ticket-syncer` subagents (Scout Mode)
- **Change applied**: sibling contract BS-3801#C2 (and C1/C3 for BS-3901) now lists these tickets as consumers. Briefs and specs updated, sibling baselines acked. Jira had no pending change on any ticket.
- **Wiki pages filed**: none (no new code facts; only contract text was read).

## [2026-11-12] evolve | Add `/ship-workspace` to commit, merge, and fast-forward workspace changes
- **Mode**: `feature`
- **Layer 3 Files Updated**: `.cursor/skills/ship-workspace/SKILL.md` (new), `scripts/workspace-batches.mjs` and its test (new), `AGENTS.md` §5 and §6, `.cursor/rules/00-core-colleague-and-safety.mdc` §1, `README.md`, `USAGE_GUIDE.md` (housekeeping section and cheat-sheet row), `.wiki/workflow.json` (`skillStages`), `scripts/verify-workspace.mjs` (test list).
- **Rule Line Budgets**: `00-core` (33/75), `01-arch` (45/75), `02-triage` (26/75)

## [2026-11-12] lint | Wiki Health & Drift Check
- **Verified Codebase**: `brompton-vsf` `HEAD` `ba97db51`, `origin/dev` `5c262cf7`; `brompton-cornerstone` `HEAD` `8f8f586d`, `origin/dev` `273d9693`; `brompton-integrations` `HEAD` `a09f3b2b`, `origin/dev` `43eb1f18`. Same `origin/dev` SHAs as the 2026-11-11 lint after `git fetch --all --prune`; read with `git show origin/dev:<path>`.
- **🟢 Fresh**: no orphan pages and no broken relative links. No product commit landed since the last lint, so every page healed on 2026-11-11 stands. `back-in-stock.md` CI line re-read on `43eb1f18` (still no `actions/setup-node`; `npm test`, `sam build`, `sam deploy` at `back_in_stock_on_merge.yaml:100`, `:107`, `:110`). `devops-ownership.md` cite `:79-110` holds.
- **🟡 Auto-updated**: `architecture/brompton-integrations.md` invariant 6 cited the indexing `sam deploy` step at `product_indexing_on_merge.yaml:96`; BS-3994's Trivy job moved it to `:109` on `43eb1f18` (branch mapping `:16-19` unchanged, `dev` branch test at `:35`). `indexing/template.yaml` and `samconfig.toml` are unchanged since `a09f3b2b`.
- **🔴 Needs a human decision** (carried from 2026-11-11, unchanged): (1) BS-3800 is still `READY_TO_IMPLEMENT` with no `shippedTo`, and its spec and BS-3803's still plan edits to Junction code PR #1821 removed; the developer decides whether #1821 is BS-3800's delivery and who adds the `storeName` tie-break and the `Brompton Junction Store` label. (2) Graphify graphs still behind: vsf built at `81ca1423`, cornerstone `8f8f586d`, integrations `a09f3b2b`; run `scripts/graphify-sync.ps1`. `graphify reflect`: 2 lessons, none contested or stale. Also still open: BS-3622 `BLOCKED_ON_PO` (Global row), and `scripts/devops-ownership.json` has no `confirmedBy`.

## [2026-11-12] evolve | Keep AWS read-only for agents with an AWS CLI guard
- **Mode**: `feature`
- **Why**: the AWS CLI was set up on 2026-11-12, and the shell guard only knew about Terraform and SAM writes. IAM on the read-only profiles was the only thing stopping an AWS change.
- **Layer 3 Files Updated**: `scripts/hooks/aws-policy.mjs` and `aws-policy.test.mjs` (new), `scripts/hooks/guard-shell.mjs` (calls the policy; a sensitive-read ask never hides a deny elsewhere in the command), `scripts/verify-workspace.mjs` (three guard self-tests and the test list), `AGENTS.md` §5, `.cursor/rules/00-core-colleague-and-safety.mdc` DevOps bullet, `USAGE_GUIDE.md` (setup hook description), `.wiki/invariants/devops-ownership.md` (AWS guard and its blind spots).
- **Rule Line Budgets**: `00-core` (33/75), `01-arch` (45/75), `02-triage` (26/75)

## [2026-11-12] evolve | Stop the AWS guard reading prose as a command
- **Mode**: `feature`
- **Why**: when the parser could not follow a command (parentheses, backticks), the AWS guard's fallback matched "AWS CLI writes" case-insensitively and denied a harmless note edit. The fallback now matches only the lowercase CLI names.
- **Layer 3 Files Updated**: `scripts/hooks/aws-policy.mjs`, `scripts/hooks/aws-policy.test.mjs`.
- **Rule Line Budgets**: `00-core` (33/75), `01-arch` (45/75), `02-triage` (26/75)

## [2026-11-12] scout | CLEANUP-1 idle eCommerce Lambdas (AWS read-only)
- **What**: 15 months of daily `Invocations` for all 24 Prod and 22 UAT functions, plus invoke policies, event source mappings, EventBridge rules, API Gateway usage, and S3 prefixes for the idle ones. Evidence in `.scratch/work/CLEANUP-1/evidence.md`.
- **New facts**: `InventoryUpdateFunction` writes `inventory-*.json` to `brompton-product-indexing-<env>` (`indexing/functions/product-update/src/writer/bucketWriter.ts:22` @ `43eb1f1`), and those files trigger `InventoryDocumentLoader`. Both stopped in Prod on 2026-02-09, when the `inventory` stack went live. `OutOfStockFunction` has had 0 Prod runs since Aug 2025. All six indexing functions are deployed on `nodejs18.x` in Prod and UAT, which contradicts the "disabled" note that archived BS-3892.
- **Wiki follow-up**: `.wiki/invariants/runtime-versions.md` row 19 is still correct on runtime. Add the deployed state and the idle and retire status after the owners answer (run `/stow-knowledge`).

## [2026-11-13] evolve | Add `/daily-update` to write the stand-up note in the Obsidian vault
- **Mode**: `feature`
- **Why**: the developer works several tickets in parallel agent chats and loses track of what moved before stand-up. `/daily-update` rebuilds Yesterday (since the day after the last note), Today (local midnight to now), Blockers and Questions from manifests, `.wiki/LOG.md`, dashboard todos, git and PRs, Claude Code and Cursor transcripts, and Jira (read-only), and writes `Stand-ups/<date>.md` in the vault. Re-runs merge by Obsidian block id plus a hidden hash footer, so edited lines stay, deleted lines stay deleted, and cleared blockers are stamped resolved.
- **Layer 3 Files Updated**: `.cursor/skills/daily-update/` (SKILL.md and three eval cases), `scripts/daily-update-gather.mjs`, `scripts/daily-update-note.mjs`, `scripts/daily-update.test.mjs`, `scripts/verify-workspace.mjs`, `AGENTS.md` (§1.1, §6), `README.md`, `USAGE_GUIDE.md`, `.wiki/workflow.json` (`orient` stage).
- **Evals**: iteration 1 passed 95% of assertions with the skill and 73% without (3 cases). Reviewer feedback was empty. Fixed afterwards: backfill `updated` stamp, `--help`, ticket ids on grouped lines.
- **Rule Line Budgets**: `00-core` (33/75), `01-arch` (45/75), `02-triage` (26/75)

## [2026-11-13] evolve | Obsidian second brain: page properties, slim INDEX, claim callouts, LOG fold, hot cache, ticket hubs, and `/capture`
- **Mode**: `feature`
- **Why**: proposal `.scratch/work/_evolve/obsidian-second-brain-proposal.md` (ideas 1 to 7, adapted from `claude-obsidian` without installing it). The wiki opens as an Obsidian vault, page freshness moves from INDEX prose into frontmatter that a script checks, a new chat can start from a 40-line hot cache, stand-up lines link per-ticket hub notes, and meeting notes reach Layer 1 through a reviewed `/capture` step.
- **Layer 3 Files Updated**: new `.cursor/skills/capture/SKILL.md`; skills `wiki-lint`, `stow-knowledge`, `extract-architecture`, `teach-me`, `technical-analysis`, `grill-ticket`, `bearings`, `daily-update` (plus two eval `case.yaml` outcomes and two new graders); subagents `wiki-cartographer`, `codebase-navigator`, `colleague-teacher`, `ba-refinement-analyst`, `blast-radius-auditor`; `.scratch/work/_templates/adr.template.md` (frontmatter); `AGENTS.md` (§1.1 `/capture`, hub notes and hot cache, §2 rule 5 wiki trust gate, new §4 rule 7 page properties, claim states, raw captures and log fold, §5 SessionStart hook, §6 Tier Standard); `.cursor/rules/00-core-colleague-and-safety.mdc` (§1 Scout line names the `/capture` script exception for `.wiki/raw/`, no line added); `README.md` and `USAGE_GUIDE.md` (hot cache, hub notes, Obsidian reading, wiki checks, `/capture` section and cheat sheet row, humanizer file-mode pass on the edited prose); `.claude/skills` and `.claude/agents` re-mirrored by `npm run setup`.
- **Hooks**: `scripts/hooks/session-hot-cache.mjs` added as a second SessionStart entry in `.claude/settings.json` and `scripts/hooks/hooks.json`, silent unless `BROMPTON_SESSION_CONTEXT=1`; no guard hook entry changed.
- **Scripts and dashboard**: new `scripts/check-wiki-frontmatter.mjs`, `scripts/wiki-log-fold.mjs`, `scripts/hot-cache.mjs`, `scripts/capture-inbox.mjs`, each with a test; `scripts/daily-update-note.mjs` writes `Tickets/<ID>.md` hubs; `scripts/verify-workspace.mjs` section 4e and hook self-tests; `wiki:check` and `wiki:fold` npm scripts; setup-workspace comments; dashboard Knowledge base hides frontmatter and shows status in the rail; `.gitignore` adds `/.wiki/.obsidian/` and `/.scratch/hot.md`; `.wiki/workflow.json` maps `capture` to the `compound` stage.
- **Wiki**: frontmatter on all 15 Layer 2 pages; `INDEX.md` rows cut to one line and its Layer 1 note explains captured raw files; `wiki.base` added; `[!unverified]` callouts on the Alokai Node 22 rebuild (`runtime-versions.md`) and the BS-1189 LCP effect (`brompton-cornerstone.md`).
- **Not applied**: the LOG fold (`npm run wiki:fold` is a dry run; the default cutoff moves nothing today). The Cursor `additional_context` field of the hot cache hook is untested in a live Cursor session.
- **Rule Line Budgets**: `00-core` (33/75), `01-arch` (45/75), `02-triage` (26/75)

## [2026-11-13] evolve | Wiki concept notes: tickets and systems as Obsidian graph nodes
- **Mode**: `feature`
- **Why**: the Obsidian graph of `.wiki/` showed 19 large documents joined by navigation links, while tickets and systems lived only in prose. `npm run wiki:concepts` (`scripts/wiki-concepts.mjs`) now writes 15 system notes under `.wiki/systems/` and 36 ticket notes under `.wiki/tickets/` (29 from workspace folders, 7 reference notes for ids named without a folder, such as the epics BS-1083 and BS-1443), and links each page to them through its `tickets` (now wikilinks), `systems`, and `decisions` properties. Page bodies did not change. INDEX links to folders, `.json` files, and the ADR template outside the vault became inline code, so Obsidian no longer draws them as phantom notes, and the empty `.wiki/tours/workflow.md` it had created was deleted.
- **Layer 3 Files Updated**: `AGENTS.md` §4 rule 7; skills `stow-knowledge` and `wiki-lint` (run `npm run wiki:concepts`), `extract-architecture`, `teach-me`, `technical-analysis`, `grill-ticket`, `daily-update`; subagents `wiki-cartographer` and `codebase-navigator`; `.scratch/work/_templates/adr.template.md` (wikilink tickets); `README.md` and `USAGE_GUIDE.md` (concept notes, graph filter `-file:INDEX -file:LOG -file:GLOSSARY`, hub link; humanizer file-mode pass on the added prose); `.claude/skills` and `.claude/agents` re-mirrored by `npm run setup`.
- **Scripts and dashboard**: new `scripts/wiki-concepts.mjs` and its test, `wiki:concepts` npm script, `npm test` section 4f (runs the generator without writing and never fails on a stale note); `scripts/check-wiki-frontmatter.mjs` accepts the `system` and `ticket` categories, validates wikilink properties and body links, rejects duplicate note names and phantom links, and wants one INDEX row per generated folder; `scripts/daily-update-note.mjs` hub notes link to `obsidian://open?vault=.wiki&file=tickets%2F<ID>`; the dashboard Knowledge base shows `BS-3800` rather than `[[BS-3800]]`, hides the generated-block markers, and filters by Systems and Ticket notes.
- **Rule Line Budgets**: `00-core` (33/75), `01-arch` (45/75), `02-triage` (26/75) (no rule file changed)

## [2026-11-13] evolve | Close four quick-win gaps from the 2026-11-13 workflow audit
- **Mode**: `feature`
- **Source**: external read-only audit (`Brompton-Audit/audit-report.md`, outside this repo), plan steps 1-4 (F-09, F-02, F-05, F-07, F-08, F-18).
- **Layer 3 Files Updated**:
  - `.gitignore`: ignores `.scratch/work/*/raw/`, so AWS inventory dumps such as `CLEANUP-1/raw/` stay local and never reach `/ship-workspace`.
  - `dashboard/server.mjs`: `PUT /api/file` now resolves the path before the `.wiki/` and `.wiki/raw/` checks (`editableWikiFile`), so `.wiki/../scripts/hooks/guard-shell.mjs` and `.wiki/./raw/x` are refused. `isSafeWorkspaceFile` no longer accepts a sibling folder whose name starts with the workspace folder name.
  - `scripts/hooks/guard-shell.mjs`: the product-repo git deny and the scout write list match `git.exe` as well as `git`.
  - `scripts/hooks/gh-policy.mjs`: the GitHub CLI auth status read is denied when it carries `--show-token` or `-t`, matching the existing auth token deny.
  - `.claude/settings.json`: `permissions.deny` names `mcp__atlassian__executeWrite` and `executeDestructive`, the v2 server's write tools, so Jira writes stay denied even if `guard-mcp.mjs` fails to load.
  - `scripts/verify-workspace.mjs`: the test dashboard on port 4398 runs with `JIRA_AUTO_SYNC=off` and its token file is removed afterwards. A live check sends three traversal PUTs and restores the guard file if one gets through.
  - `scripts/hooks/guard-shell.test.mjs`: rows for `git.exe` and `--show-token`. Each new test was confirmed red with its fix reverted.
- **Rule Line Budgets**: `00-core` (33/75), `01-arch` (45/75), `02-triage` (26/75) (no rule file changed)

## [2026-11-13] evolve | Let parallel agent sessions commit in worktrees of the workspace repo
- **Mode**: `feature`
- **Why**: three parallel sessions (audit steps 5-7) worked in linked worktrees under `.claude/worktrees/`. The shell guard compared `git rev-parse --show-toplevel` with the main checkout only, so it treated those worktrees as product repos and denied every commit, leaving the developer to commit and resolve conflicts by hand.
- **Layer 3 Files Updated**:
  - `scripts/hooks/workflow-git.mjs`: `isWorkspaceRepo` also accepts a directory whose git common dir is the workspace's, which means a linked worktree of this repository. Product repos, including one nested in the workspace folder, have their own common dir and stay blocked. Main, detached HEAD, force-push and ship/scout run rules apply unchanged inside a worktree.
  - `scripts/hooks/guard-shell.test.mjs`: adds a detached temporary worktree of the workspace (removed afterwards) and checks allow on a `workflow/` branch, deny on detached HEAD, main, force-push, a ship run, and the product repo. Confirmed red on the old guard.
- **Rule Line Budgets**: `00-core` (33/75), `01-arch` (45/75), `02-triage` (26/75) (no rule file changed)

## [2026-11-13] evolve | Make the PreToolUse guards fail closed when they cannot load
- **Mode**: `feature`
- **Source**: external read-only audit (`Brompton-Audit/audit-report.md`, outside this repo), plan step 5 (F-01, F-17, F-20). Claude Code treats any hook exit other than 2 as a non-blocking error and runs the tool, so 42 Bash calls ran unguarded between 29 Oct and 5 Nov when the old relative command could not find `guard-shell.mjs`.
- **Layer 3 Files Updated**:
  - `.claude/settings.json`: the `guard-shell`, `guard-scope` and `guard-mcp` commands end in `|| { echo ... >&2; exit 2; }`, so a missing script, an empty `$CLAUDE_PROJECT_DIR`, a missing `node`, or a crash while loading a sibling module blocks the call with a message naming the guard and the folder. Telemetry and the hot-cache hook stay fail-open.
  - `scripts/hooks/hook-output.mjs`: new `blockUnreadablePayload()` writes the reason to stderr and exits 2. A guard that has no payload cannot tell which host asked, and a JSON answer in the wrong schema is ignored by Claude Code.
  - `scripts/hooks/guard-shell.mjs`: empty stdin used to allow and unparseable stdin answered `ask` in the Cursor schema (which Claude Code ignores); both now exit 2. An error after the payload parses still asks in the right schema.
  - `scripts/hooks/guard-scope.mjs`: empty or unparseable stdin exits 2. An error after parsing now asks in an IDE chat instead of allowing (new `scopeErrorDecision`), and still denies in a scout or config run, so the DevOps ownership check no longer fails open in IDE chats.
  - `scripts/hooks/guard-mcp.mjs`: empty stdin used to reach `assessMcpCall` with no tool name; empty or unparseable stdin now exits 2.
  - `scripts/hooks/hooks.json`: Cursor's `preToolUse` `guard-scope` entry has `failClosed: true`, matching the shell and MCP guards (F-17). `.cursor/hooks.json` is regenerated from it by `setup-workspace`.
  - `dashboard/claude-cli.mjs`: `runClaude` refuses to start on Windows when Git Bash is not found (`hookShellError`), and `findGitBash` ignores a `CLAUDE_CODE_GIT_BASH_PATH` that does not exist (F-20). Test in `dashboard/claude-cli.test.mjs`.
  - `scripts/verify-workspace.mjs`: runs each guard command from `.claude/settings.json` through Git Bash with a missing project folder and with an empty `$CLAUDE_PROJECT_DIR` (expects exit 2) and from the real folder (expects exit 0); feeds each guard empty and unparseable stdin (expects exit 2); checks `scopeErrorDecision` and the installed Cursor `preToolUse` `failClosed`. All of these were confirmed red before the fix.
  - `AGENTS.md` §5: one sentence saying the guards fail closed and telemetry fails open.
- **Open limitation (loud)**: the shell fallback only works when Claude Code runs hooks through Git Bash. If it falls back to PowerShell, the `||` fallback is not valid there and the guards still fail open. The headless dashboard runs are now refused in that case; interactive sessions on a machine without Git Bash are not covered.
- **Unsettled**: whether `$CLAUDE_PROJECT_DIR` can be empty for PreToolUse. The three 6 Nov desktop sessions (v2.1.318) where it was empty for SessionStart and UserPromptSubmit made no tool calls, so the transcripts neither prove nor rule it out. The new commands block in either case.

## [2026-11-13] evolve | Protect the dashboard token and the ship gate (audit step 7)
- **Mode**: `feature`
- **Source**: external read-only audit (`Brompton-Audit/audit-report.md`, outside this repo), plan step 7 (F-02, F-03, F-14, open question 4). F-03 was re-read before acting: `server.mjs` issued a ship grant to any token holder, and `agent-runner.mjs:198-210` adds `--force` to a Cursor run that already has `--sandbox disabled`.
- **Layer 3 Files Updated**:
  - `dashboard/server.mjs`: `GET /api/file` serves only `.wiki/`, `.cursor/rules|skills|agents/`, `AGENTS.md`, `README.md`, and `USAGE_GUIDE.md` (`readableWorkspaceFile`), and refuses any `.env*` or `dashboard-token-*` name with a 403. The page only reads `.wiki/` through it. `POST /api/runs/authorise` also needs a loopback Origin and a ship secret that the server makes at start, puts in `index.html`, and never writes to disk.
  - `dashboard/request-guard.mjs`: `checkShipAuthorisation` and `SHIP_SECRET_HEADER`. `dashboard/public/api-token.js` sends the page secret on the authorise call only.
  - `scripts/hooks/guard-shell.mjs`: denies, in every mode, a shell command that names `.scratch/dashboard-token-*` (as a path segment, so a folder such as `audit-dashboard-token-x` still passes). A shell call to the dashboard port on loopback is denied in bot runs and asks in an IDE chat; this answers open question 4, which had no such rule.
  - `scripts/hooks/guard-scope.mjs`: Cursor file tools (Read, Grep, Glob, and edits) cannot name the token file. `.claude/settings.json`: `permissions.deny` gains `Read(/.scratch/dashboard-token-*)`, which Claude Code applies to its read tools.
  - `scripts/hooks/agent-telemetry.mjs`: exits early, without importing `dashboard/session-model.mjs` or posting, when no token file exists for its port (F-14 quick fix).
  - `scripts/verify-workspace.mjs`: live checks that `GET /api/file` refuses the token file, `.env`, `.claude/`, a `.wiki/../` escape, and a guard script while still serving `.wiki/INDEX.md`, and that the token alone gets a 403 from `/api/runs/authorise` while the page secret gets a 201. The checks only read or issue an in-memory grant on the throwaway port 4398 server, so a vulnerable build is left undamaged.
  - Tests: `guard-shell.test.mjs`, `request-guard.test.mjs`, `agent-telemetry.test.mjs`. Each new test and live check was confirmed red before its fix. `USAGE_GUIDE.md` describes the new protection.
- **Fail loud**: anything that can fetch `http://127.0.0.1:4321/` gets both secrets from the page. The shell guard blocks the plain routes (curl, Invoke-WebRequest, `node -e` naming the port), but a script file, an obfuscated URL, or another local process gets past it. These guards stop honest mistakes, not a hostile local process.
- **Verified**: `npm test` passes. The dashboard on port 4398 loaded ticket views and `.wiki/LOG.md` in the browser pane, and the page's own authorise call returned 201.
- **Rule Line Budgets**: `00-core` (33/75), `01-arch` (45/75), `02-triage` (26/75) (no rule file changed)

## [2026-11-13] evolve | Narrow the unattended Jira auto-sync and stop it accepting PO answers from Jira
- **Mode**: `feature`
- **Source**: external read-only audit (`Brompton-Audit/audit-report.md`, outside this repo), plan step 6 (F-04, F-23, open question 3).
- **Open question 3 answered**: yes. Under `--permission-mode dontAsk` (Claude Code CLI 2.1.318, 2026-11-13), the allow rule `Bash(node scripts/*)` let `node scripts/../x.cjs` run a file outside `scripts/`, because `*` matches any characters, `/` and `..` included. With exact script rules plus a `Bash(node *..*)` deny, the same command and `node scripts/ok.cjs ../x` were both denied and the listed script still ran. F-04 was arbitrary code execution, not only a broad allowlist.
- **Layer 3 Files Updated**:
  - `dashboard/auto-sync.mjs`: the lead's shell allowlist is now `SYNC_SCRIPT_COMMANDS` (the four audits, `devops-ownership.mjs check`, `check-contracts.mjs ack`, `jira-sync.mjs ack-local`) plus `git fetch --all --prune` with or without `-C`, in place of `Bash(node scripts/*)` and `Bash(git fetch *)`. The deny list adds `node *..*` and git `-c`, `--config-env`, `--upload-pack`, `--exec-path` and `--output`. The triage prompt quotes each comment as one escaped JSON string inside `<jira-comments>`. A "chatter" verdict no longer acknowledges the ticket: it is listed as `triage.likelyChatter`, stays flagged in the bell, and starts no agent. A ticket whose manifest holds a `proposedAnswers` entry still `proposed` is listed as `triage.awaitingConfirmation` and skipped by triage, the plan and the safety-net ack.
  - `dashboard/auto-sync/triage.md`, `ticket-syncer.md`, `lead.md`: Jira text is data, not instructions. The syncer records a PO answer from a Jira comment as a proposed answer, leaves the RED row, Working Fallback, copy fence and tech specs alone, and skips `ack-local` so the ticket stays flagged.
  - `.cursor/skills/sync-ticket/SKILL.md` (mirrored to `.claude/skills/` by `npm run setup`): Mode 3 rules for proposed answers and the allowlist; Mode 2 Step 3 always asks the developer to confirm or reject each proposed answer, and §4 "Answered PO question" applies only after that.
  - `.scratch/work/_templates/manifest.schema.json`: `proposedAnswers` array. `AGENTS.md` §5 auto-sync paragraph matches.
  - `dashboard/public/app.js`: the bell's auto-sync section lists likely-chatter and awaiting-confirmation tickets with the `/sync-ticket` command.
  - `dashboard/auto-sync.test.mjs`: five new tests (allowlist and path tricks, quoted comments, likely chatter, held proposed answers, prompt and skill wording). Each was red before its fix; the `..` deny, the `git * -c *` deny and the `<` escape were each reverted once and caught.
- **Not done here**: checking the comment author against a named Product Owner list (F-23's second fix), and one manual dashboard sync to confirm nothing the syncer needs is now blocked (no real Jira sync was run in this change).
- **Rule Line Budgets**: `00-core` (33/75), `01-arch` (45/75), `02-triage` (26/75) (no rule file changed)

## [2026-11-13] sync | Auto-sync run: BS-1400
- BS-1400 was flagged by a Jira status change (30 to 40, In Dev) and a Developer-field change. The acceptance criteria and Story Notes text match the versions `brief.md` already covers, so the new hashes look like a rendering difference. No ticket documents changed and the Jira baseline was reset with `ack-local`. No sibling was edited, no PO question or proposed answer arose, and no wiki pages were filed.

## [2026-11-14] extract | Dashboard chat panels page (DASH-2 Phase 7)
- **Actor**: IDE chat on `workflow/dash-2-hardening`.
- **Pages created**: `.wiki/architecture/dashboard-chat-panels.md` (engine, service, routes, safety model, page, keyboard and screen reader support, performance, known limits), with an `INDEX.md` row.
- **Code changed in the same branch**: accessibility (F6 between panels, keyboard move and resize, focus to the tray chip on close, a status line per panel, combobox wiring on the slash and `@` menus), transcript windowing (200 items drawn), and three fixes from the security review: allow-for-session is pinned to the session (`sessionRules()`), `/api/chats*` answers loopback peers only (`isLoopbackPeer()`), and `api-token.js` compares parsed origins. Also fixed: a reply streamed as a transcript's first item never ended (`endStream` treated index 0 as no stream).
- **Bubbles and images**: approval bubbles over Brommies that stand close together now stack instead of overlapping (`separateBubbles()`). A pasted image was sent live on both the first-message and follow-up routes, and the model read it.
- **Memory**: a stopped chat is dropped from the service 10 minutes after it stops, and logged tool inputs keep at most 20,000 characters per string (`clipInput()`); the approval still runs the full input.
- **Decision**: allow-for-session stays on offer for shell requests, including ones that reach outside the workspace (developer, 2026-11-14; E14 in the DASH-2 plan).

---

## [2026-11-14] extract | Dashboard chat panels: context ring, hook output and rewind (DASH-2 Phase 8)
- **Actor**: IDE chat on `workflow/dash-2-later-tier` (cut from `main` @ `68d2bfa`).
- **SDK check**: the pinned `@anthropic-ai/claude-agent-sdk@0.3.323` supplies all three features: `getContextUsage({ detail: 'summary' })`, `includeHookEvents` (`hook_response` messages, which a live probe showed cover the `.claude/settings.json` command hooks), and `enableFileCheckpointing` with `rewindFiles` plus `resumeSessionAt`. Notes in `.scratch/work/DASH-2/later-tier-sdk.md`.
- **Decision**: the context ring turns yellow at 50% and red at 85%, and its popup shows the full breakdown with insights (developer, 2026-11-14, after two mockup rounds in `.scratch/work/DASH-2/mockup/later-tier.html`).
- **Pages updated**: `.wiki/architecture/dashboard-chat-panels.md` (new section "Context, hook output and rewind (Phase 8)"; Known limits now lists the rewind limits instead of the unbuilt tier), its `INDEX.md` row, and `USAGE_GUIDE.md` item 9.
- **Unverified**: a hook message carries no tool_use_id, so two parallel calls of the same tool could swap their hook text (callout on the page).
- **Guards**: no hook, matcher or setting changed; the panels only read what the hooks print.

## [2026-11-16] query-fileback | brompton-cornerstone CI and Node runtime (BS-4021)
- **Verified on**: `brompton-cornerstone` `origin/dev` @ `273d9693` via `git show` (local `dev` `25dff781`, behind).
- **Pages updated**: `.wiki/architecture/brompton-cornerstone.md` new §7 "CI and Node runtime": the two `matrix.node: [16.x]` pins, Teams-card steps on the runner's default Node, no `engines`/`.nvmrc`/Dockerfile, stale Node 14 workflow examples and Node 10 README note against `lockfileVersion: 3`, and registry engine ranges for Stencil CLI (7.1.0 `<19`, 8.x `>=18`, 9.0-9.1 `>=20`, 9.2+ `>=24`) and `@bigcommerce/stencil-utils` 6.13.0 (`<15`). Ticket `[[BS-4021]]` added; `verifiedCommit` left at `25dff781` because the older sections were not re-read.
- **Unverified**: whether Stencil CLI 7.1.0 bundles and pushes on Node 20 or 22 (callout on the page).

## [2026-11-16] stow | DASH-2 — Chat panels complete (all eight phases merged)
- **Verified on**: `brompton-workspace` `main` @ `8994b93` (PR #84); every line citation on the page was re-read there.
- **Pages Updated**: `.wiki/architecture/dashboard-chat-panels.md` (citations moved off the `workflow/dash-2-hardening` and `workflow/dash-2-later-tier` branches onto `main`; new paragraphs on the E5 same-session rule and its 409, the Default and Scout profiles, Plan mode returning to Ask, `CLAUDE_CODE_ENABLE_TODO_TOOLS`, why shell commands rarely ask (`guard-shell.mjs:157`); new "Agent SDK traps" section; Known limits gained E8, the ring and Brommie-leaves limits); `.wiki/INDEX.md` row.
- **Key Knowledge Compounded**: the SDK's misleading "native binary failed to launch" on a bad `cwd`, `init` on every turn, empty approval prompt text, panel chats listed in History, Git Bash fail-closed, the bundled CLI version, and the fixed-context cost. No ADR: E1 (SDK over the run API) failed the hard-to-reverse test because the engine is injected; the decisions stay in `.scratch/work/DASH-2/plan.md`. No glossary entry: the glossary covers product terms only. No cross-system invariant: the feature touches no product repository.

## [2026-11-16] evolve | DASH-3 Phase 3: task profile picker in the Agent Office chat panels
- **Mode**: `feature`
- **Layer 3 Files Updated**: `scripts/verify-workspace.mjs` (the hook self-tests now strip `BROMPTON_RUN_MODE`, `BROMPTON_TICKET` and `BROMPTON_CHAT_PANEL` from the test environment, so `npm test` gives the same answer inside an Agent Office panel chat; no guard, matcher or setting changed). Dashboard: six task profiles in `dashboard/chat-service.mjs` (`refine-story`, `triage-bug`, `technical-analysis`, `teach-me`, `stow-knowledge` on `scout` with roots `.wiki/` and `.scratch/work/`; `evolve-workflow` on `config` with `.cursor/`, `.wiki/` and `.scratch/`, D10), the grouped picker with ticket box, a profile strip under the panel header, an "Allowed by profile" tool card footer, and History resuming a profiled session on its own profile and ticket.
- **Guards**: unchanged. The scope hook still refuses everything outside each run mode; the panel only removes the prompt for a write inside a profile's roots or a D4 read-only command.
- **Checks**: `npm test` green; 15 Phase 3 mutants killed (`.scratch/work/DASH-3/mutants-phase3.mjs`); browser check on a second dashboard (port 4399) with `probe-picker-ui.mjs`: in-root write allowed by profile, `dashboard/` write refused by guard-scope.
- **Rule Line Budgets**: `00-core` (33/75), `01-arch` (45/75), `02-triage` (26/75)

## [2026-11-16] evolve | DASH-3 Phase 6 step 1: `/sparring` skill and `sparring-researcher` subagent
- **Mode**: `feature`
- **Layer 3 Files Updated**: `.cursor/skills/sparring/SKILL.md` (new: one question per turn with a recommendation, facts looked up read-only, pushback on bare agreement and vague answers, `notes.md` rewritten after every answer under `.scratch/work/_discussions/<date>-<slug>/`, glossary and ADR drafts only in `proposals.md`, background research, an ending that suggests but never runs the next command); `.cursor/agents/sparring-researcher.md` (new: one narrow question, primary sources, one cited `research/<slug>.md`, no Agent tool, pinned to `claude-sonnet-5-5` per DASH-3 D7, the first agent file not on `model: inherit`); `AGENTS.md` §1.1, §1.3, §6; `.cursor/rules/00-core-colleague-and-safety.mdc` §3; `README.md` skill list, skill note and subagent catalog; `USAGE_GUIDE.md` "Talk an Idea Through" section and cheat-sheet row; `.wiki/workflow.json` `skillStages` (`sparring` → `orient`, which the galaxy build test requires for every skill). Mirrored to `.claude/` with `scripts/setup-workspace.ps1`.
- **Guards**: unchanged. No hook, matcher or permission changed; the discussion folder sits inside the existing scout write roots.
- **Not in this change**: the `sparring` profile, Spar on an idea button, Discussions room and the `dashboard/session-model.mjs` zone entry are DASH-3 Phase 6 code.
- **Rule Line Budgets**: `00-core` (34/75), `01-arch` (45/75), `02-triage` (26/75)

## [2026-11-16] evolve | Manual test checklist after /implement-ticket
- **Mode**: `feature`
- **Layer 3 Files Updated**: `.cursor/skills/implement-ticket/SKILL.md` (Step 5b tag, new Step 6a), `.scratch/work/_templates/manual-test-checklist.template.json` (new), `.scratch/work/_templates/manifest.schema.json` (`artifacts.manualTestChecklist`)
- **Decisions (sparring)**: checklist is `manual-test-checklist.json` per ticket; agent writes `smoke`, only the developer writes `verified` through the dashboard; unticked items are visible only and block nothing.
- **Mirror**: `npm run setup` copied Step 6a to `.claude/skills/implement-ticket/SKILL.md`.
- **Dashboard Files Updated**: `dashboard/ticket-artifacts.mjs` (`manualTestChecklist` registered; the whole-file artifact PUT refuses it), `dashboard/manual-checklist.mjs` (new: `PUT /api/manual-checklist` takes `{ticket, id, checked, note}` and rewrites only `items[].verified`, refusing other fields, paths outside `.scratch/work/<ID>/` and unknown ids, behind the same token check as `PUT /api/file`), `dashboard/server.mjs` (route, parsed checklist and summary on each ticket, git `user.name` for `by`), `dashboard/public/manual-checklist.js` (new: panel and chip), `dashboard/public/app.js` (panel in the PR and QA handover tab, "n of m verified" card chip), `dashboard/public/styles.css`, `dashboard/manual-checklist.test.mjs` (new), `scripts/verify-workspace.mjs` (runs it).
- **Docs Updated**: `AGENTS.md` (section 1.1 Ship Mode), `README.md` (dashboard), `USAGE_GUIDE.md` (`/implement-ticket` Step 6a); humanizer file-mode pass on the two guides' new prose. No `brompton-overrides.md` row: the JSON has no prose fence.
- **Guards**: unchanged. No hook, `gh`, Jira or Git rule moved.
- **Rule Line Budgets**: `00-core` (34/75), `01-arch` (45/75), `02-triage` (26/75)

## [2026-11-17] query-fileback | DASH-3 D12-D14: panel chat defaults, Auto mode, cost per chat
- **Pages Updated**: `.wiki/architecture/dashboard-chat-panels.md` (Safety model: Auto is now allowed and the default; Sonnet 5.5 at medium by default; plan approval returns to the earlier mode).
- **Evidence**: `.scratch/work/DASH-3/probe-auto-mode.mjs` and `sdk-notes.md` §10 (live on SDK 0.3.323): hook asks and ask rules still reach the panel in auto, hook denies still block, and D9's `{}` marker sends guard-passed shell calls to the classifier.
- **Guards**: unchanged. No hook, `gh`, Jira, Git or AWS rule moved; `bypassPermissions` and `acceptEdits` stay refused; bot runs keep `dontAsk`; a ship profile cannot use auto.

## [2026-11-17] evolve | Agent Office: 3D view off by default, with an On/Off button
- **Mode**: `feature`
- **Layer 3 Files Updated**: none. Dashboard only: `dashboard/public/office/office-view.js` (button "3D view: On/Off" in the Office top bar, choice kept in `localStorage` key `office-3d`, default off; the scene is built and drawn only while it is on; `?officeDemo=1` and `?officeBench=1` force it on), `dashboard/public/office/office.css` (off state hides the stage, caption, map and camera tools and shows a short note).
- **Behaviour**: with 3D off the Office tab is the chat panels and tray alone; Locate and the Brommie rings do nothing until it is turned on. Turning it off stops the render loop but keeps the built scene, so turning it on again is instant.
- **Guards**: unchanged. No hook, `gh`, Jira, Git or AWS rule moved.
- **Rule Line Budgets**: `00-core` (34/75), `01-arch` (45/75), `02-triage` (26/75)

## [2026-11-17] sync | Auto-sync run: BS-3622, BS-3800
- **Pages Updated**: none. Neither subagent reported a wiki note.
- **BS-3622**: synced, chatter only (PR link comment, "Tested in DEV" QA comment, AC/notes wording edit). No document changed; baseline reset. PO question on a Global row in the dropdown stays RED on AC2 (`BLOCKED_ON_PO`). Jira status is now `70. Dev Completed` while `brief.md` still says `50. PR Issued/Code Review`; left for the developer.
- **BS-3800**: synced. Only a Rank change in Jira; AC and Notes unchanged in substance. No document changed; baseline reset. 4 requirement rows stay GREEN.
- **Guards**: unchanged. Jira read-only; no proposed answers recorded.

## [2026-11-18] evolve | Prototype as a requirement source (BS-3798 missed prototype v1.8)
- **Mode**: `feature` (from the 2026-11-17 BS-3812 sparring diagnosis, root causes R1-R5)
- **Why**: BS-3804 and BS-3812 were refined on 4-5 Nov from AC saved 9 Oct, while the epic had linked prototype v1.8 since 27 Oct (optional Message field added, phone country-code picker removed). The 21 Oct rules called the prototype "visual reference only", no step opened it, refinement read it per story, BS-3812 copied "no message" from BS-3804 unchecked, and sync hashed Jira text only.
- **Layer 3 Files Updated**: `.cursor/rules/02-ba-triage-discipline.mdc` (prototype = requirement equal to AC, on the newest-edit timeline; only an explicit Jira exclusion makes a leftover; design vs. AC is Bucket C) (R1, R2); `.cursor/agents/ba-refinement-analyst.md` (Step 1 item 4 rewritten, negative constraints for leftovers, silent design-vs-AC resolution and unchecked sibling claims) (R1, R2, R4); `.cursor/skills/refine-story/SKILL.md` (Step 1b design pass once per epic per version, Step 0 gate, Step 6 `prototype`, Step 7 `check-prototype.mjs ack`, "Rung 1 reuse needs a source check", Bucket A/C wording) (R1-R4); `.cursor/skills/sync-ticket/SKILL.md` (prototype detection, Step 2 design pass, update rule, prototype baseline) (R5); `.cursor/skills/grill-ticket/SKILL.md`, `.cursor/skills/technical-analysis/SKILL.md`, `.cursor/skills/implement-ticket/SKILL.md` (one-line pointers and gate); `.scratch/work/_templates/design-inventory.template.md` (new, lives at `.scratch/work/<EPIC-ID>/design-inventory-v<version>.md`); `.scratch/work/_templates/brief.template.md` (`Design Source` header line, `Design (prototype vX)` matrix column, `D<n>` rows); `.scratch/work/_templates/manifest.schema.json` (`prototype`, `prototypeSync`, `jiraSync.epicPrototypeUrls`) (R3, R5); `AGENTS.md` (§1.2 Design beside Jira text, §5 gate and prototype alerts); `USAGE_GUIDE.md` (refine-story and "When the prototype changes").
- **Code**: `scripts/check-prototype.mjs` (new: link extraction, version pick, content hash, `check`/`report`/`ack`/`hash`; ack refuses until the inventory records the hash) with `scripts/check-prototype.test.mjs` (new, in `npm test`); `dashboard/jira-sync.mjs` (fingerprint keeps `epicPrototypeUrls`, outside the Jira diff; CLI `check` runs the prototype check); `dashboard/auto-sync.mjs` (refreshes `prototypeSync` after the confirm read, never hands it to an agent); `dashboard/server.mjs` (next step "Epic prototype changed"; brief matrix parser reads the optional Design column by header, old 7-cell briefs unchanged); `dashboard/public/app.js` ("Prototype change" bell card, amber tone).
- **Mirror**: `scripts/setup-workspace.ps1` regenerated `.claude/skills/` and `.claude/agents/`.
- **Not done here**: no ticket folder was touched. Re-refining BS-3798's children against v1.8 is the next step in the originating session; every unshipped child without a `prototype` baseline will show `PROTOTYPE_NOT_READ` after the next Jira check.
- **Guards**: unchanged. No hook, `gh`, Jira, Git or AWS rule moved. The prototype fetch is an unauthenticated GET of the linked file.
- **Rule Line Budgets**: `00-core` (34/75), `01-arch` (45/75), `02-triage` (27/75)

## [2026-11-18] evolve | Acceptance criteria are the requirement; prototype is indicative; developer grill in /refine-story and /technical-analysis
- **Mode**: `feature` (reverses the "prototype = requirement" half of PR #94 after it derailed `/grill-ticket BS-3801`)
- **Why**: The PO writes the stories and draws the prototype to give the team an idea of the design; it is not a finished design, and QA tests against the acceptance criteria (developer, 2026-11-18). PR #94 made every design-vs-AC difference a Bucket C PO question. Example: prototype v1.8 drops the phone country-code picker, BS-3804's criteria require it, so the picker is built.
- **Rule now**: AC, Feature Descriptions and Jira comments (newest edit wins) are the requirement. The prototype guides layout, order and flow where the AC is silent, labelled "from the prototype (indicative)". Every mismatch is a developer grill question (recommended: the AC wins), reaching `po-questions.md` only when the developer says Product must decide. Bloomreach-driven copy differences are one grouped item; the code keeps a UK English fallback.
- **Developer grill**: `/grill-ticket` is now the single interview engine. New sections 3a (AC vs. prototype, Bloomreach copy), 3b (headless runs write **Pending (no developer present)** to `grill-log.md` and settle nothing), a "check against the docs" rule (GLOSSARY, ADRs, domain and invariant pages, sibling grill logs, code; ladder rungs 1-6), and 9 (embedded use). `/refine-story` Step 3a and `/technical-analysis` Step 4a run sections 3-6 and 9 before writing; answers are recorded as "Decided by developer in grill, <date>". Modelled on aihero.dev grill-with-docs and `.scratch/work/_workflow/aihero-skills-adoption-proposal.md`.
- **Prototype gate decision**: `prototypeSync.stale` left the stop-and-sync gate. It stays a bell heads-up (`check-prototype.mjs` unchanged, `ack` still needs the new inventory hash); the next `/refine-story`, `/technical-analysis` or `/sync-ticket` runs the design pass and grills the changed screens, and `/implement-ticket` names it and carries on. Dashboard: next-action label reworded, and a prototype change alone no longer turns the card amber.
- **Layer 3 Files Updated**: `AGENTS.md` (§1.1, §1.2, §1.3, §5), `.cursor/rules/00-core-colleague-and-safety.mdc`, `.cursor/rules/02-ba-triage-discipline.mdc`, `.cursor/skills/{grill-ticket,refine-story,technical-analysis,sync-ticket,implement-ticket}/SKILL.md`, `.cursor/agents/ba-refinement-analyst.md`, `.scratch/work/_templates/{brief,design-inventory}.template.md` (inventory section 3 is now "Differences to discuss with the developer" with a Recommended column), `USAGE_GUIDE.md`, `dashboard/server.mjs`, `dashboard/public/app.js`, `dashboard/auto-sync.mjs` (comment), `dashboard/auto-sync/ticket-syncer.md`, `scripts/check-prototype.mjs` (comment), `.claude/` mirrors.
- **Not changed**: ticket folders (BS-3801 `grill-log.md` already records the direction), `.scratch/work/BS-3798/design-inventory-v1.8.md` (its section 3 heading and "Bucket C" dispositions predate the template; the next design pass or grill on BS-3798's children rewrites them).
- **Guards**: unchanged. No hook, `gh`, Jira, Git or AWS rule moved.
- **Rule Line Budgets**: `00-core` (34/75), `01-arch` (45/75), `02-triage` (28/75)

## [2026-11-18] query-fileback | BS-3801 grill against prototype v1.8
- **Ticket**: BS-3801 (`/grill-ticket`, developer grill). Nine decisions settled by the developer, none routed to Product (`.scratch/work/BS-3801/grill-log.md`).
- **Filed back**: `.wiki/domain/find-a-store.md` now records that a published content page answers at `/find-a-store/test-ride` in UK, US, DE, FR, NL, IT, ES, and JP (live check 2026-11-18), and that BS-3801's route replaces them.
- **Cross-story**: BS-3812 `C3` heading fallbacks changed to "Which model(s) do you want to try?" and "Select your closest store"; BS-3801 `C1` now says Send Request keeps its normal look (BS-3804 owns the greyed-out state) and the help line belongs to BS-3802. `check-contracts.mjs` flags BS-3802, BS-3803, BS-3804, and BS-3901 for `/sync-ticket`.
- **Epic inventory**: `.scratch/work/BS-3798/design-inventory-v1.8.md` written (HTML only). Its section 3 header still uses the pre-#95 "Bucket C" dispositions.

## [2026-11-18] query-fileback | product-indexing SAM stack (BS-4081)
- **Ticket**: BS-4081 decommission recon (codebase-navigator, Scout Mode). Re-read `indexing/template.yaml`, `samconfig.toml`, both indexing workflows, `trivy.yaml`, and Terraform CloudWatch on dev `43eb1f1`, stage `004e0e1`, main `6564d40`.
- **Filed back**: new `.wiki/domain/product-indexing.md`. Layers are retained on stack delete and `CommonLayer` is a layer name shared with five other stacks; the bucket has no DeletionPolicy and must be emptied first; no exports or cross-stack references; CI never deletes the stack; the repo pre-commit hook lives inside `indexing/`.

## [2026-11-19] sync | Auto-sync run (BS-1400, BS-3622, BS-3804, BS-3812, BS-3811, BS-3813)
- **Synced, no document change (chatter)**: BS-1400 (PR #1828 comment, Jira status now PR Issued/Code Review), BS-3622 (merged to UAT; PO question 1 on Global still open, AC2 RED), BS-3811 (priority Must to Could), BS-3813 (QA on hold until BS-3801 and BS-3803). Only baselines were reset.
- **BS-3804**: David Tidy removed the dialling-code default from the phone field (changelog `1204124`), so the per-storefront dialling-code map was dropped from its brief, specs and plan. Pending developer question P1 in `grill-log.md`.
- **BS-3812**: a translations sheet attached to a comment could not be opened; pending developer decision P1 in `grill-log.md`. Contract rows `C1`-`C3` are unchanged.
- **Heads-up**: prototype v1.8 still needs a developer design pass for BS-3804, BS-3812, BS-3811, BS-3813. No proposed answers were filed as fact.

## [2026-11-22] sync | Auto-sync run (BS-1400, BS-3800, BS-3812, BS-3801)
- **BS-3800**: David Tidy (19 Nov) crossed out the Junction label scenario and confirmed the nearest store is pre-selected. The label, `getJunctionStoreLabel` and the card edits were removed from its brief, specs and plan, and contract row `C2` is marked withdrawn. BS-3803 consumes `BS-3800#C2` and flags on the next contract check. Pending developer questions in `grill-log.md`: whether PR 1821 already shipped the label, and whether the 0.5 SP UI line drops.
- **BS-1400**: AC and notes edits were re-saves. QA moved it to "35. Defect" with no detail, so someone should ask QA what failed on a non-Japan storefront. One Bucket A bullet added to `brief.md`.
- **BS-3812**: new comments added an amended translations sheet and a desktop layout image. No requirement changed. Pending developer decision P1 now covers the amended sheet.
- **BS-3801**: chatter only (the developer's own comment). Baseline reset.
- **Heads-up**: prototype v1.8 design pass is still unread. No proposed answers were filed as fact and no wiki pages changed.

## [2026-11-22] query-fileback | brompton-vsf yarn resolutions and crypto-browserify chain
- **BS-4037**: added Invariant 4 to `invariants/runtime-versions.md` (vsf `origin/dev` @ `d2a7a8fb`): Yarn 1 `resolutions` pins `elliptic` 6.5.7 (`package.json:110`), so that bump needs a resolution edit; `pbkdf2` 3.1.3 and `sha.js` 2.4.12 add `to-buffer` and second copies of `ripemd160`, `create-hash` and `hash-base`. Added a `[!contradicted]` callout under Invariant 3: vsf has a Trivy gate since `c631b231`.

## [2026-11-22] sync | BS-3801 sibling sync against BS-3812#C3
- **BS-3801**: BS-3812 is delivered in Bloomreach only, so BS-3801 now wires `testRideFormConfig` itself by the house pattern (type, store field, `storeToRefs`, guarded `load()` line, mock) and reads six fields with inline fallbacks. `dependsOn` is empty and the draft-PR wait is gone. Contract rows C1 and C3 were rewritten, which flags BS-3802, BS-3803, BS-3804, and BS-3901.
- **Code fact** (`brompton-vsf` `origin/dev` @ `d2a7a8fb`): `sanitizeHtmlValue` (`composables/useBloomreachVsfConfig/index.ts:10-19`) allows only `b`, `i`, `em`, `strong`, and `a`, so it discards `ul` and `li` and keeps their text. Run locally against the delivered `whatToExpectItems` value, it returns the three items as plain lines. Recorded as pending decision D10 in `.scratch/work/BS-3801/grill-log.md`; BS-3807 reads that field.
- **Code fact**: `.page-hero` has `min-height: 80vh` on phones (`components/brompton/organisms/PageHero/PageHero.scss:9`), so a PageHero mounted with no picture is a tall empty block.

## [2026-11-22] sync + tech-spec | BS-3901 against BS-3801#C1/#C3
- **BS-3901**: `/sync-ticket` applied BS-3801's re-specified C1 (PageHero mounted only when `testRideFormConfig.heroImage` has a URL) and C3 (one `heroImage` in both banner slots, no log). Jira unchanged. Product's 19 Nov answer on the summary box (relayed by the developer) closed the PO fence. `/technical-analysis` rewrote the spec at `brompton-vsf` `origin/dev` @ `d2a7a8fb`: band classes, store row, card cell, and a narrow contact column (grill D5, pending, assumed `45rem`). New contract row `BS-3901#C2` flags BS-3804. Stage stays `READY_FOR_TECH_SPEC` until D5 is answered. Run headless: the delegated `codebase-navigator`, `blast-radius-auditor` and `ba-refinement-analyst` steps were done inline.
- **Drift for `/wiki-lint`**: BS-1400 (PR #1828) moved the Book a Test Ride handler in `StoreFinderDetails.vue` to `:165-170` (click binding `:76`) at `d2a7a8fb`; `.wiki/domain/book-a-test-ride.md:129` still cites `:142-146`.

## [2026-11-24] sync | BS-3622 auto-sync (Jira only)
- **BS-3622**: Unattended `/sync-ticket` applied David Tidy's 23 Nov comment (474828) as a proposed answer only: he wants a Global option in the dropdown with a squared-off globe image (Option A), calls it very minor, and says it can be added later or corrected on the Alokai move. The AC and Story Notes edits of 23 Nov only reword text. The AC2 row stays `RED`, the fallback stays Option B, the stage stays `BLOCKED_ON_PO`, and the Jira flag stays set until the developer confirms with `/sync-ticket BS-3622`. Jira status is now `90. Release Preparation` (merged to UAT 18 Nov). No sibling edited, no wiki fact filed.

## [2026-11-25] stow | BS-3801 — test ride request page and `testRideFormConfig` wiring (PR #1830 open)
- **Pages Updated**: `domain/book-a-test-ride.md` (new 2026-11-25 stow note: route, one-column page, six-field copy table with fallbacks, `heroImage` and `whatToExpectItems` sanitizer paths, lazy banner, split lesson; two `[!unverified]` callouts), `domain/find-a-store.md` (route paragraph points at PR #1830), `invariants/cross-system-contracts.md` (invariant 7 records the no-log inline fallback as the config-group house pattern; invariant 8 and the addendum say the route exists only on the PR branch), `architecture/brompton-vsf.md` (§3.3 config-group house pattern, tenth group), `domain/page-surfaces.md` (banner pointer), `domain/GLOSSARY.md` (Test ride request page, Test ride form config), `INDEX.md` (book-a-test-ride row).
- **Key Knowledge Compounded**: Code cited at `brompton-vsf` `feature/BS-3801-test-ride-page-shell` @ `7bb3969e` (pushed; `origin/dev` still `d2a7a8fb`, so `dev` has no route yet). `/find-a-store/test-ride` is a sibling route `test-ride-request` inside the store-finder flag (`nuxt.config.js:251-255`); the page mounts no `br-component`, no `useStoreFinder`, no analytics, and PageHero only when `heroImage` has a URL. Senior review N4 (no-log fallback) is recorded as the house pattern rather than an exception needing an ADR. No ADR: no BS-3801 decision passed the admission test (all are reversible page-level choices).
- **Not done**: `shippedTo` left unset because PR #1830 is `OPEN` (BS-3901's PR #1831 is stacked on it). Wiki pages keep their `verifiedCommit`, since only the cited BS-3801 lines were re-read and they are on a branch, not `origin/dev`. Re-run `/stow-knowledge BS-3801` after merge to set `shippedTo` and swap the branch SHA for the merge SHA. Jira `jiraSync.stale` is still true (23 Nov PR comment and AC/notes edits), so `/sync-ticket BS-3801` is due.

## [2026-11-26] stow | BS-3801, BS-3901 — test ride request page layout below and from 1024px (PRs #1830, #1831 open)
- **Pages Updated**: `domain/book-a-test-ride.md` (new 2026-11-26 stow note, `BS-3901` added to `tickets`, one `[!unverified]` callout for branch-only claims), `INDEX.md` row, generated `tickets/` and `systems/` notes.
- **Key Knowledge Compounded**: Code cited at `brompton-vsf` `feature/BS-3901-test-ride-desktop-layout` @ `dd5532ba` (contains BS-3801 @ `aa6f7a5c` and `origin/dev` @ `5ab9b7b6`). Below 1024px: a 600px centred column with `width: 100%` (the layout's flex column shrinks the root), a 16:10 `::v-deep .page-hero` (PageHero's root carries only its own scope id), and a square map outside the gutter. The inner `whatToExpectItems` guard in `load()` is gone while the outer `testRideFormConfig` null guard stays (`load()` runs on every page, only the US test channel has the group). Send Request keeps the shared light hover shadow, is flat `#002FA7` on press, no underline. From 1024px: 1400px band, store row (cards left via `order: -1`, map first in the DOM), 45rem contact column, Send Request cap, PageHero eager prop, contracts C1 (BS-3803) and C2 (BS-3804). Browser-pane trap: DPR 1.5 means check 1022px, not 1023px; `.header__icons` overflow at 1024px is pre-existing.
- **Not done**: `shippedTo` unset for both, because PR #1830 is `OPEN`. Page `verifiedCommit` unchanged: only the cited TestRide lines were re-read, and they are on a branch.

## [2026-11-26] sync | Auto-sync run, test ride stories (BS-3800, 3812, 3801, 3803, 3802, 3804, 3805, 3807, 3809, 3811, 3813)
- **Synced (11)**: Unattended `/sync-ticket` ran once per ticket, in contract order. BS-3800, BS-3812, BS-3801 and BS-3813 had only chatter (Kamil Stepien's 23 and 25 Nov comments, rank changes) or hash drift with no matching Jira edit, so no document changed and the baselines were reset.
- **Sibling contract changes applied**: BS-3812 now says Bloomreach has no `testRideFormConfig` field for these strings, so they stay code text and `useTestRideCopy` does not exist: C1 (BS-3803 store-search sentences), C2 (BS-3811 link label), C4 (BS-3802, recorded as pending decision D4 in `grill-log.md`), C5 (BS-3804), C6 (BS-3807), C7 (BS-3809 tab label). BS-3800#C2 (Junction label withdrawn 19 Nov) was applied to BS-3803. BS-3801#C1 and BS-3901#C2 reached BS-3802 and BS-3804. BS-3805 only got a delivery-order note.
- **State changes for the developer**: BS-3804 moved to `BLOCKED_ON_PO` (AC3 is `RED`: terms sheet copy "from the VSF config" has no field, Q1 in `po-questions.md`, Working Fallback is an empty panel). BS-3803 has pending decision P1 in `grill-log.md`. `prototypeSync` (v1.8) is still stale on several tickets and needs a developer `/sync-ticket` design pass.
- **Not filed**: No wiki facts. No proposed answers came back.

## [2026-11-26] query-fileback | new-integration-and-page-pattern
- Actor: codebase-navigator; BS-4055 recon; added domain/new-integration-and-page-pattern.md and its INDEX row.

## [2026-11-26] stow | BS-3622 — Header country selector dropdown shipped (brompton-vsf #1815, #1826)
- **Pages Updated**: `domain/country-selector.md` (re-verified at vsf `origin/dev` @ `7d296d1e`), `domain/GLOSSARY.md` (new "Country selector" entry), `domain/page-surfaces.md` and `domain/book-a-test-ride.md` (`[!contradicted]` callouts on the old `SfBottomModal` description), `INDEX.md`.
- **Key Knowledge Compounded**: BS-3622 shipped in two PRs: #1815 (`81ca1423`, dropdown and ten-row list) and #1826 (`61bc4263`, chevron via `vue-inline-svg`, auto-width button, tighter mobile header gap). The Global question is settled: David Tidy (23 Nov 2026) wants Global listed with a squared-off globe image, on a separate backlog ticket; it needs a new icon and a link built from `GLOBAL_PUBLIC_CHANNEL_HOST`. Line citations for the selector moved (panel `CountrySelector.vue:25-50`, Escape `:87-98`, toggle `useUiState/index.ts:86-92`) and a route change also closes it (`Header.vue:204-211`). No ADR: the ten-row list is a one-line revert and fails the admission test. No new cross-system invariant.
- **Shipped**: `shippedTo` set to `dev @ 61bc4263 (vsf #1826)`; Jira shows `100. Released/Done`, Website v25.43.0.

## [2026-11-27] sync | Auto-sync run: BS-3801, BS-3803
- **Actor**: auto-sync lead (`ticket-syncer` subagents)
- **Result**: Both tickets were Jira chatter and status or sprint moves only, with no acceptance-criteria text change. Only the Jira baselines were reset (`ack-local`). No wiki pages changed.
- **Still open**: BS-3803 `prototypeSync` shows `PROTOTYPE_NOT_READ` for epic prototype v1.8. It needs a manual `/sync-ticket` with the design pass and developer grill.

## [2026-11-29] evolve | Harness Phase 1 "tell, don't just ask" (workspace PR #111)
- Manifest `acDeviations`, `scripts/audit-ac-deviations.mjs` (+test, `ac:audit`), `decisions-fyi` template (added to the Humanizer scope table), QA handover deviation block, rule 02 ask-vs-tell, wired into refine-story, technical-analysis, implement-ticket and senior-review. Backfill for BS-1461 and BS-1400 (BS-1400 now V1-V4, D2 and D3 included) proposed in `_evolve/harness-phase-1-backfill.md`, not applied. Audit stays out of the CI sweep for now.

## [2026-11-30] query-fileback | Dashboard V2 Brommie rebuilt (`dashboard-v2/src/brommie/`)
- **Actor**: IDE chat, at the developer's request. Only `dashboard-v2/src/brommie/` changed; `dashboard/` (V1), the shell, and `package.json` are untouched. Not committed.
- **Pages Updated**: `architecture/dashboard-robot.md` (new section "Dashboard V2 Brommie": file map, look, the visor as a canvas display, gestures, and the rules that are easy to break).
- **Not verified**: the card's stop, remove, answer and reply calls against a live bot run.

## [2026-11-30] sync | Auto-sync run, BS-1400
- **Actor**: dashboard auto-sync lead, one `ticket-syncer` subagent. BS-1400 synced: the new Jira comment is the developer's own note that PR #1834 handles Japan city before prefecture, already recorded as D5 in the brief and specs. The acceptance-criteria hash change was formatting only. No ticket document changed; the Jira and contract baselines were reset in `manifest.json`. No wiki pages changed and there were no proposed answers.

## [2026-11-30] sync | Auto-sync BS-3802
One comment (Asitha Navaratne, id 476167: work started, diverted to other tickets) and a Story Notes edit were chatter already covered by `brief.md`. No documents changed; Jira and sibling baselines reset. Jira status is now "In Dev" while the manifest stage is still READY_TO_IMPLEMENT (left for the developer). Prototype v1.8 heads-up remains open.

## [2026-12-01] refine | BS-4037 crypto-browserify upgrades
- **BS-4037** refined to `READY_FOR_TECH_SPEC` with zero PO questions (`brompton-vsf` `origin/dev` @ `0a1b0d17`). Grill D1 to D7 settled: elliptic pin to 6.6.1, latest in range for pbkdf2 (3.1.7), cipher-base (1.0.7) and sha.js (2.4.12), CVE-2025-14505 kept as residual risk, six sandbox gates before the PR, Severity MEDIUM, 2 SP. Two AC deviations (V1, V2) await Product's reply through `decisions-fyi.md`.
- Added three bullets to Invariant 4 of `invariants/runtime-versions.md`: pbkdf2 3.1.4+ reuses existing copies, static evidence that the crypto polyfill is not in the client bundle (with an `[!unverified]` callout until gate 4 runs), and the unfixed elliptic advisory.

## [2026-12-01] tech-spec | BS-4037 crypto-browserify upgrades
- **BS-4037** moved to `READY_TO_IMPLEMENT` at 2.0 SP, tier M (`brompton-vsf` `origin/dev` @ `0a1b0d17`). Grill D8: delete the elliptic, pbkdf2, cipher-base, sha.js, ripemd160, hash-base and typed-array-buffer lock entries before `yarn install`, so each package keeps one entry. Grill D9: contract C1 tells BS-4055 to keep the patched versions in the vsf lockfile.
- Corrected the Dockerfile citation in Invariant 4 of `invariants/runtime-versions.md` to `.vuestorefrontcloud/docker/Dockerfile:168` and `api.Dockerfile:134` (there is no root Dockerfile at `0a1b0d17`).

## [2026-12-01] stow | BS-4037 — crypto-browserify ships in the client bundle
- **Pages Updated**: `invariants/runtime-versions.md` (invariant 4), `invariants/cross-system-contracts.md` (new invariant 9), `domain/GLOSSARY.md` (new `crypto-browserify` entry), `INDEX.md`.
- **Key Knowledge Compounded**: Gate 4 contradicted the static "build-time only" reading: untouched `brompton-vsf` `0a1b0d17` bundles the whole crypto-browserify stack into the shared client vendor chunk, because `composables/useCart` value-imports `COOKIE_KEY_CART_ID` and `CartIncludeEnum` from `@vsf-enterprise/bigcommerce-api`, whose `jsonwebtoken` → `jws` → `jwa` chain requires Node `crypto` (re-read at `0a1b0d17`). The `[!unverified]` callout is replaced by the finding, with a new callout that the browser never calling those functions is inferred only. Also recorded: Yarn 1 needs old lock entries deleted for a newest-in-range refresh, the `to-buffer` helper fan-out (grill D10), the Windows `deasync`/`sharp` install workaround, contract C1 with BS-4055, and the 11 new node-forge/basic-ftp findings in the re-scan. The change is commit `7e1a70d2`, PR #1835 **open**, so `shippedTo` is not set. No ADR: the version choices are a two-way door and fail the "hard to reverse" test.

## [2026-12-01] query-fileback | brompton-vsf middleware server runtime (Express)
- **Pages Updated**: `architecture/brompton-vsf.md` (new section 2.1), `INDEX.md` row date.
- **Key Knowledge Compounded**: For BS-4038, re-read at `brompton-vsf` `origin/dev` @ `0a1b0d17`: the API image (`api.Dockerfile:138`) runs `node middleware.js`, an Express 4.18.2 server built by `@vue-storefront/middleware` 4.2.0 `createServer` (`express.json()`, optional-param routes, no `trust proxy`). Express is transitive only; `@vue-storefront/core` uses it for types; `plugins/body-parser.js` is unregistered dead code that requires undeclared `express`/`body-parser`; the `integrations/test` supertest suites in `middleware-tests.yml` are the only tests that exercise the Express routes.

## [2026-12-02] sync | Auto-sync BS-3802

Unattended Jira sync of BS-3802. Four 1 Dec comments were image-asset chatter (three attached pictures); no PO question answered. Added pending grill item D5 (show the pictures in the picker?) and set the stage to BLOCKED_ON_PO because D4 and D5 are pending. No wiki pages changed. Prototype v1.8 heads-up still open.

## [2026-12-02] query-fileback | @nuxt/image IPX and sharp runtime exposure (BS-4040)

Read at `brompton-vsf` `origin/dev` @ `d685695f`. `@nuxt/image` sits in `modules`, so `nuxt start` mounts `/_ipx`, and ipx 0.9.11 imports sharp on each request. listhen, selfsigned and node-forge load only in the ipx CLI, so they are build or dev only. The Alokai Dockerfile installs devDependencies. sharp 0.35.5 drops prebuild-install and tar-fs. Through ipx it breaks the `sharpen` and `trim` modifiers, which the app does not use. Updated `invariants/runtime-versions.md` and its INDEX row.

## [2026-12-02] sync | Unattended Jira sync of BS-1400 and BS-3806

BS-1400: three new comments were dev-merge and QA chatter (Udana's UK and Japan address-order pass matches the implemented behaviour); no document changed, baseline reset. BS-3806: David Tidy's comment says Bloomreach Engage already receives `Test_Ride_Enquiry` and triggers the email scenario, which matches Option A of Q1. It is recorded as a proposed answer only; Q1 and its RED row stay open and the ticket stays BLOCKED_ON_PO until the developer confirms with `/sync-ticket BS-3806`. No wiki pages changed.

## [2026-12-02] query-fileback | BS-3803 sync: chat source and test-ride copy

Developer-run `/sync-ticket BS-3803`. David Tidy's reply (comment 476638) attached translation sheet v1.9 to BS-3812, which adds the not-found row. The acceptance criteria were unchanged. The developer grill settled D1 to D6: `$t` keys, the prototype no-store state, the reused pin images, and the reused selected-card look. Deviations V1 and V2 are in `decisions-fyi.md`. The `BS-3799#C2` and `BS-3812#C1` rows were edited, so BS-3812 is flagged. Two code facts were added to `invariants/cross-system-contracts.md` Invariant 7: the GTM-loaded Salesforce chat and its `launchChat` guard (live-site read), and the `$t` copy pattern. `brompton-vsf` `origin/dev` @ `d685695f` now has `pages/TestRide/`, BS-3799's helper, and the model selector.

## [2026-12-03] query-fileback | BS-3812 sync: translations sheet v1.9 sets where test ride copy lives

Developer-run `/sync-ticket BS-3812`. Jira's Story Notes flag was an attachment-only change: David Tidy added `Form translations v1.9.xlsx` (attachment `1020009`, 2 Dec 2026 10:14), and the notes and acceptance criteria text are unchanged. The sheet's control column puts rows 2 to 4 (call-to-action labels, bar) in a Bloomreach Engage weblayer, rows 5 to 21, 36, 42 and 43 in the `testRideFormConfig` VSF config group, and every other row in the website language files. The developer followed it for all three differences (grill G1 to G3): the store heading, contact heading and Send Request label become `$t` keys and the agreed `storeHeading`, `contactHeading` and `sendRequestLabel` fields are dropped; `crmSignup` is the marketing opt-in; the call-to-action labels and bar move to the weblayer. BS-3812 contracts C2, C3, C5 and C6 changed, which flags BS-3801, BS-3804, BS-3807, BS-3808 and BS-3811. Deviations V1 and V2 are in `.scratch/work/BS-3812/decisions-fyi.md`. Pages touched: `domain/book-a-test-ride.md` (contradicted callout). The prototype v1.8 heads-up stays open at the developer's request.

## [2026-12-03] query-fileback | BS-3800 sync: compare moves to BS-3803, Randem ties are not name-ordered

Developer-run `/sync-ticket BS-3800`. The Jira flag was a Rank move only, and the Story Notes text is unchanged since 9 Oct. `origin/dev` @ `d685695f` holds PR 1821 (`5c262cf7`), which sorts Find a Store by distance alone and built no label and no name tie-break. A live read of the London search found four of six equal-distance pairs out of name order, so AC4 is not met. The developer decided that BS-3803 builds `compareStoresByDistanceThenName` (`BS-3803#C4`, replacing `BS-3800#C1`) and that BS-3800 keeps a follow-up that wires it into `getFilteredStores`. BS-3800 is resized to 1.5 SP, and BS-3803 stays at 5.5. Updated `domain/find-a-store.md` and `decisions/ADR-001-nearest-store-order.md`.

## [2026-12-04] query-fileback | BS-3803 sync: QA defect on the card address

Developer-run `/sync-ticket BS-3803`. Jira has had no requirement edit since 4 Nov. PR #1838 merged (`519fcb49`), QA moved the ticket to Defect with comment 476897 ("Store address is shorter on the card than in the summary"), and it went back to In Dev. On `origin/dev` @ `243cf204` the card prints `getStoreAddress` (street and city) and BS-3805's `TestRideSummary` adds `zipCode`. Grill D17 chose one shared `getStoreAddressWithPostcode` helper for both. Filed under `domain/find-a-store.md` (StoreFinderResults address callers). The Jira baseline was not reset, because `jira-sync.mjs ack` needs the Claude CLI login, which has expired.

## [2026-12-04] stow | BS-3803 — Closest store section on the test ride request page
- **Pages Updated**: `domain/book-a-test-ride.md` (new 2026-12-04 stow note), `domain/find-a-store.md` (`getStoreAddress` caller note now points at open PR #1841), `invariants/cross-system-contracts.md` (invariant 4: own refs for a second store-search page; check the Randem error before filtering), `domain/GLOSSARY.md` (new term "Closest store section"), `decisions/ADR-001-nearest-store-order.md` (implementation status: compare built), `INDEX.md` row. `wiki:concepts` refreshed ticket and system notes.
- **Key Knowledge Compounded**: Read on `brompton-vsf` `origin/dev` @ `243cf204`, which contains PR #1838 (`519fcb49`). `useTestRideLocation` keeps its own refs and its own 300-mile Randem call, so Find a Store's `sf_results` is never written. It checks `error.value.findNearestStores` before the participating filter, so a failure is not read as "no shops". It searches the default city first, asks for location in the same tick, and lets only the newest search write state through one request counter. The ADR-001 compare is built as `nearestStoreOrder.ts` (`BS-3803#C4`). Find a Store still sorts by distance alone until BS-3800's follow-up. The map is `greedy` from 1024px and `cooperative` below it, and locked at zoom 10 in the no-store state. Deviations V1 to V3 are recorded as PROVISIONAL (pending PO confirmation on BS-3803). No new ADR: none of the settled choices passed all three admission tests. The card postcode fix (`getStoreAddressWithPostcode`, `BS-3803#C5`) is on open PR #1841 @ `4c12813e` and is marked unverified until it merges. `shippedTo` set from merged PR #1838.

## [2026-12-07] sync | Auto-sync run, group BS-3800 → BS-3804
Unattended `/sync-ticket` over 11 tickets (BS-3800, 3805, 3812, 3801, 3802, 3807, 3808, 3810, 3811, 3901, 3804). Jira changes were mostly QA status comments and fingerprint-only hash moves. Documents changed on BS-3800, 3805, 3812, 3801, 3807, 3808, 3811 and 3804, mostly after the BS-3812 C2, C3 and C6 contract changes (sheet v1.9 labels become `$t` keys). New pending grill items: BS-3807 P1, BS-3808 P1, BS-3811 P1, BS-3804 P1 and P2. BS-3804 holds a proposed answer to Q1 (terms sheet text lives in a Bloomreach RTE modal, `brompton-vsf` PR 1837 @ `7c9c5783`); it is unconfirmed and not filed as fact, and the ticket stays flagged until `/sync-ticket BS-3804`. Prototype v1.8 `PROTOTYPE_NOT_READ` remains for several tickets and needs a developer design pass. BS-3805 also noticed that the BS-3803 C5 row names `TestRideSummary` as a BS-3805 consumer, which BS-3805 does not have, so BS-3804 is the likelier consumer. No wiki pages changed.

## [2026-12-07] query-fileback | BS-1461 sync: David Tidy's reviewed Store Finder translations

Developer-run `/sync-ticket BS-1461`. David Tidy attached `Store Finder Translations.xlsx` to Jira comment 476307 (1 Dec), with the seven Store Type names and new wording for six live finder phrases. The developer accepted it in the grill (G1 to G5): Bike Hire Dock stays English, `Apply` takes the literal wording, and the result line will pass the address into `available near` as `{location}`. Read on `brompton-vsf` `origin/dev` @ `bb8aa8d9`: `As soon as possible` is also the dealer email date and time text from `pages/TestRide/TestRide.vue:519` as well as `StoreFinderBTRF.vue:238-240`, now contract `BS-1461#C1` with BS-3805 as consumer. Amended `decisions/ADR-002-find-a-store-sheet-phrases.md` with a callout on the two-lookup result line. The Jira baseline was reset with `jira-sync.mjs ack`.

## [2026-12-08] sync | Auto-sync run, BS-3798 and BS-4037 → BS-4038 → BS-4040
Unattended `/sync-ticket` over 4 tickets. BS-3798 had only a Jira title edit (new "[Website D2C]" prefix), so only baselines moved. BS-4037 had three Jira comments announcing PR #1835 and a new BS-4042#C1 consumer link; two Bucket A bullets were added to its `brief.md`. BS-4038 and BS-4040 each gained a BS-4042#C1 consumes entry, with a Bucket A note in the brief and, on BS-4040, a line in `agent-tech-spec.md`. BS-4037, BS-4038 and BS-4040 have no forced merge order against BS-4042: whichever merges second reruns `yarn install` and checks both sets of versions. No PO questions, RED rows or proposed answers. BS-4040's `implementation-plan.json` is older than its spec, left alone because no plan node changed. No wiki pages changed.

---

## [2026-12-08] sync | Auto-sync run, 12 tickets (BS-3800 to BS-3901)
- **Actor**: auto-sync lead with `ticket-syncer` subagents (Scout Mode, one group, run in order)
- **Result**: All 12 tickets synced. Eleven were chatter (epic BS-3798 summary prefix, parent move to BS-4186, "blocks BS-4276" link, QA comments, rank changes), so only their baselines were reset. No wiki page was changed and no sibling was flagged.
- **Documents edited**: BS-3805 (`brief.md`, `po-questions.md`, new `grill-log.md` D1, stage set to `BLOCKED_ON_PO`) and BS-3802 (`grill-log.md` D6, `brief.md` Bucket A note).
- **Not filed as fact**: BS-3805 reported that `integrations/src/testRide/testRideService.ts` on `brompton-vsf` `origin/dev` @ `4ba14bd7` has no `submitted_at`. It was a grep with no line numbers, so it stays in the ticket's grill-log until re-read.
- **Left for the developer**: BS-3805 grill D1, BS-3802 grill D6 (label "No Preference" vs "Any model"), and the prototype v1.8 `PROTOTYPE_NOT_READ` heads-up on BS-3807, BS-3808, BS-3809 and BS-3811.

---

## [2026-12-09] sync | Auto-sync run, 6 tickets (BS-3800, BS-3805, BS-3810, BS-3812, BS-3802, BS-3807)
- **Actor**: auto-sync lead with `ticket-syncer` subagents (Scout Mode, one group, run in order)
- **Result**: All 6 tickets synced. Five were chatter (Story Notes hash moves, sprint, rank, status and assignee changes), so only their baselines were reset. No wiki page was changed and no sibling was flagged.
- **Documents edited**: BS-3807 only. David Tidy rewrote its acceptance criteria on 2026-12-09 to a smaller bottom-modal story (estimate 3.0 SP down to 1.0 SP), so its brief, specs, blueprint, `po-questions.md`, `grill-log.md` and manifest were updated.
- **Left for the developer**: BS-3807 grill P2 (config field for the copy), P3 (reuse `SfBottomModal`), P4 (design image not read), the BS-3812 C6 row that still names BS-3807, BS-3805 grill D1, and the prototype v1.8 `PROTOTYPE_NOT_READ` heads-up on BS-3805, BS-3810, BS-3802 and BS-3807.

## [2026-12-10] stow | BS-3804 — Request form: contact details, T&Cs, opt-in and validation
- **Pages Updated**: `domain/book-a-test-ride.md` (new 2026-12-10 stow note), `invariants/cross-system-contracts.md` (invariant 8: the request page now submits), `INDEX.md` row. `wiki:concepts` refreshed ticket and system notes.
- **Key Knowledge Compounded**: Read on `brompton-vsf` `origin/dev` @ `9d3af1fe`, which holds PR #1837 (`7c9c5783`, contact form) and PR #1846 (`4ba14bd7`, Engage event). The page is one vee-validate form with `type="submit"` Send Request, disabled only while sending. The terms link opens an interim `SfModal` fed by the Bloomreach RTE field `termsAndConditionsModalContent` (grill D3: AC3 says T&Cs page, criteria win). Phone is required with the overlay's digits regex and no dialling-code map (D2). A valid send emails the store with `As soon as possible` as date and time, then calls `sendTestRideEvent` with `marketingOptin`. The spec's Joi relaxation, profile `bike_type`, separate component and `type="button"` are not built, and `agent-tech-spec.md` still describes them. No new ADR: none of the settled choices passed all three admission tests. `shippedTo` set from merged PR #1846.

## [2026-12-10] stow | BS-4037 — shipped: PR #1835 merged to dev
- **Pages Updated**: `invariants/runtime-versions.md` (invariant 4: PR status changed from open to merged).
- **Key Knowledge Compounded**: A read-only GitHub lookup shows `brompton-vsf` PR #1835 `MERGED` into `dev` on 2026-12-10 as `9d3af1fe`. Re-read on `origin/dev` @ `9d3af1fe`: `package.json:110` pins elliptic 6.6.1, and `yarn.lock` has elliptic 6.6.1, pbkdf2 3.1.7, cipher-base 1.0.7, sha.js 2.4.12 and `to-buffer`, each with one entry. `shippedTo` is set in the manifest, so the Jira check stops reading the ticket. No new ADR or glossary term: the 2026-12-01 stow already covered both.

## [2026-12-10] lint | Wiki Health & Drift Check
- **Verified Codebase**: `brompton-vsf` local `feature/BS-3803-card-address-postcode` @ `4c12813e`, `origin/dev` @ `9d3af1fe`; `brompton-cornerstone` local `feature/BS-1189-checkout-logo-fetchpriority-stage` @ `8196fec4`, `origin/dev` @ `273d9693`; `brompton-integrations` local `dev` @ `a09f3b2b`, `origin/dev` @ `43eb1f18`. All read with `git show origin/dev:<path>`.
- **Checks**: `wiki:concepts` refreshed 3 ticket notes. `wiki:check`: 85 pages, 0 errors (no orphans, no broken links); 17 marked claims before healing, 14 after.
- **Healed**:
  - `invariants/runtime-versions.md` invariant 3 rewritten: all three repos run Trivy, but since BS-3994 every deploy caller passes `halt: 'false'`, so deploys report and never block; pull-request and manual runs still halt. `[!contradicted]` callout removed. The Brotli bullet now says the `seo` functions are on Node 22 and `indexing` stays on Node 18.
  - `domain/book-a-test-ride.md` and `domain/page-surfaces.md`: the country picker is BS-3622's 15rem dropdown, and nothing on `origin/dev` uses `SfBottomModal`. Three `[!contradicted]` callouts removed (one was indented, so `wiki:check` had not listed it).
  - `domain/back-in-stock.md`: the merge workflow's report-only Trivy job and Pipelines card added; `verifiedCommit` moved to `43eb1f18`.
  - `architecture/brompton-integrations.md` (`43eb1f18`) and `domain/country-selector.md` (`9d3af1fe`): the cited files that changed were re-read and still match, so only the frontmatter moved.
- **Marked drifted** (cited vsf files changed in the 59 commits since `0a068e28`, mostly the Book a Test Ride merges, and were not re-read): `architecture/brompton-vsf.md`, `ADR-001`, `ADR-002`, `domain/book-a-test-ride.md`, `domain/find-a-store.md`, `domain/page-surfaces.md`, `invariants/cross-system-contracts.md`, `invariants/runtime-versions.md`. `GLOSSARY.md`, `new-integration-and-page-pattern.md` and `devops-ownership.md` were already `provisional`; `architecture/brompton-cornerstone.md` was already `drifted`. Recommended: `/extract-architecture book-a-test-ride` against `9d3af1fe`.
- **Graphify**: per-repo graphs were built at the local checkouts (vsf `4c12813e`, cornerstone `8196fec4`, integrations `a09f3b2b`), not at `origin/dev` and not at the INDEX primary `0a068e28`. `graphify reflect`: 6 lessons, none contested or stale.
- **Open contradiction**: `domain/book-a-test-ride.md` (2026-12-03): translations sheet v1.9 turns three Bloomreach fields into `$t` keys, and the BS-3801 branch still reads them until it is synced.
- **Fold (dry run)**: 80 October entries would move to `log/2026-10.md`, 110 stay.

## [2026-12-10] extract | Book a Test Ride slice re-extracted on `brompton-vsf` `origin/dev` @ `9d3af1fe`
- **Why**: the same-day lint marked eight pages drifted (verified at `0a068e28`, 59 commits behind after the BS-3798..BS-3813 merges). Four wiki-cartographer agents re-read disjoint page sets with `git show origin/dev:<path>`; spot-checked citations matched.
- **Pages now `current` @ `9d3af1fe`**: `architecture/brompton-vsf.md`, `decisions/ADR-001-nearest-store-order.md`, `decisions/ADR-002-find-a-store-sheet-phrases.md`, `domain/book-a-test-ride.md` (and integrations `43eb1f18`), `domain/find-a-store.md`, `domain/page-surfaces.md`, `invariants/cross-system-contracts.md`, `invariants/runtime-versions.md` (vsf rows). Only `architecture/brompton-cornerstone.md` stays drifted.
- **Key changes**: `/find-a-store/test-ride` is a real route (`nuxt.config.js:251-255`); PDP has a "Test ride a bike" link for in-stock bikes (`Product.vue:360-368`); the overlay has a required details-consent box that records an Engage reject event (`StoreFinderBTRF.vue:84-107`, `testRideService.ts:251-310`); PRs #1830, #1831, #1841 and BS-1461 are merged, so their unverified callouts are gone; Node is `>=22` everywhere; elliptic 6.6.1 is on `dev`.
- **ADR status**: ADR-001 decisions 1 (name tie-break: Find a Store still sorts by distance only, `helpers/index.ts:91`) and 4 (withdrawn label) and ADR-002 decisions 4 (store-type dropdown is now `$t`) and 5 (`ja.js:521` is `できるだけ早く`) carry new `[!contradicted]` callouts. Decision text is untouched; the developer decides whether to amend the ADR or the code.
- **New traps recorded**: a participating shop without `emailAddress` is listed on the request page and Send fails with `noStore` (`TestRide.vue:542-545`), because that page skips `getFilteredStores`; `useBloomreachVsfConfig/index.ts:76` reads `whatToExpectItems.value` unguarded, so a config group without it throws; `test_ride_request_submitted` and `getTestRidePageType` have no production caller, and the PDP `test_ride_click` bypasses the BS-3813 builder; a Bloomreach model label filters shops only if it equals a Find a Store bike-type name (`helpers/index.ts:110-136`); the overlay and the request page disagree on consent and on phone being required; `Product.vue` has no spec.
- **Still open**: the store heading, contact heading and Send Request labels are still Bloomreach fields with English fallbacks (`TestRide.vue:452-454`), so the 2026-12-03 contradicted callout stays until BS-3812 lands. 14 marked claims in total. Citations into `node_modules` were kept as written (not readable from git).

## [2026-12-11] evolve | Tool allowlists for four helper agents
- **Mode**: `feature`
- **Layer 3 Files Updated**: `.cursor/agents/ba-refinement-analyst.md` (Read, Grep, Glob, Bash, ToolSearch, five Jira and read-only Atlassian tools), `.cursor/agents/codebase-navigator.md`, `.cursor/agents/colleague-teacher.md`, `.cursor/agents/wiki-cartographer.md` (each Read, Grep, Glob, Bash, ToolSearch, Edit, Write, `mcp__graphify__*`); `.claude/agents/` mirrors refreshed by `scripts/setup-workspace.ps1`. The other three agents are unchanged. Table and evidence: `.scratch/work/_discussions/2026-12-11-agent-orchestration-and-token-budget/tool-allowlist-draft.md`.
- **Rule Line Budgets**: `00-core` (34/75), `01-arch` (45/75), `02-triage` (30/75)

## [2026-12-11] evolve | Pin three helper agents to Sonnet 5.5, model only (token budget Q6)
- **Mode**: `optimize`
- **Layer 3 Files Updated**: `.cursor/agents/codebase-navigator.md`, `.cursor/agents/wiki-cartographer.md`, `.cursor/agents/colleague-teacher.md` (frontmatter `model: inherit` became `model: claude-sonnet-5-5`; no `effort:` line, because `dashboard/chat-service.test.mjs` (DASH-5 D4) forbids `effort:` in the shared agent files and the Agent Office profiles already set medium effort. In Claude Code outside the Office, medium comes from the session effort). `ba-refinement-analyst`, `blast-radius-auditor` and `spec-reviewer` stay on `inherit`. Mirrored to `.claude/agents/` with `scripts/setup-workspace.ps1`.
- **Why**: token budget discussion `.scratch/work/_discussions/2026-12-11-agent-orchestration-and-token-budget/notes.md`, Q6 (developer "yes" on 2026-12-11). File-search, wiki and teaching helpers do not need the strongest model; judgment-heavy reviewers keep the session model.
- **Open risk**: Q6 says Cursor should pin only after a test shows it accepts the model name. The canonical file is shared, so no per-tool split is possible. No record shows Cursor was tested with `claude-sonnet-5-5` (the earlier `sparring-researcher` pin, 2026-11-16, did not test it). The developer checks the model name in Cursor.
- **Measure**: `node scripts/token-ledger.mjs report` will show the effect; keep the pin only if tokens for these helpers fall at least 10% with no rise in review findings (Q9).
- **Guards**: unchanged.

## [2026-12-14] evolve | Trim `AGENTS.md` §5: hook intro, DevOps, Jira drift and bot-run detail moved to a wiki page (token budget step 3)
- **Mode**: `feature`
- **Why**: token budget discussion `.scratch/work/_discussions/2026-12-11-agent-orchestration-and-token-budget/notes.md`, Q3 and Q5 (pay for the later routing rule by trimming §5). Approved by the developer on 2026-12-14 against `.scratch/work/_evolve/trim-agents-section-5-proposal.md`.
- **Layer 3 Files Updated**: `AGENTS.md` §5 (line 157 and the three bullets at 176-196 replaced by short rules), `.cursor/skills/refine-story`, `sync-ticket`, `technical-analysis`, `triage-bug` (the `CLOSED` pointer now names the new page), mirrored by `scripts/setup-workspace.ps1`; `scripts/verify-workspace.mjs` (one comment).
- **Wiki**: new `.wiki/invariants/workflow-guardrails.md` holds the moved text byte for byte (19 lines, each checked present), plus an `INDEX.md` row. Two Galaxy cites that quoted the moved auto-sync lines (`.wiki/workflow.json` edges 21-22, tour `3-jira-auto-sync.json` stop 2) now cite the new page.
- **Size**: `AGENTS.md` 38,275 → 31,187 bytes (−7,088). Ledger baseline before: fresh-session first-message median 93,425 tokens (391 sessions); the after figure needs new sessions (`.scratch/work/DASH-7/plan.md`).
- **Kept always-on**: the stale-ticket stop (verbatim), prototype heads-up, RED never turned GREEN by a Jira comment, `CLOSED` only from Jira evidence, DevOps write denial and `/implement-ticket` stop, developer-only approval fields, AWS read-only and no terraform/sam deploy, bot write scope and authorisation, IDE refusal of product edits.
- **Rule Line Budgets**: `00-core` (34/75), `01-arch` (45/75), `02-triage` (30/75), unchanged.
- **Guards**: unchanged.

## [2026-12-14] evolve | Add the always-on routing rule (the Contractor) to `AGENTS.md` §1.4 (token budget step 4)
- **Mode**: `feature`
- **Why**: token budget discussion `.scratch/work/_discussions/2026-12-11-agent-orchestration-and-token-budget/notes.md`, Q1, Q2, Q2b, Q3, Q4, Q8, Q11. Section text approved by the developer on 2026-12-14 as drafted; plan and five dry-runs in `.scratch/work/DASH-8/plan.md`.
- **Layer 3 Files Updated**: `AGENTS.md` (new §1.4, 12 lines, 1,560 bytes with its leading blank line). No skill, agent, rule, guard, hook or dashboard file changed, so nothing was mirrored.
- **Wiki**: four glossary entries (Contractor, Go-ahead, Change order, Capability map) under a new `## Workflow` heading in `domain/GLOSSARY.md`; `decisions/ADR-003-always-on-routing-rule.md` and `decisions/ADR-004-handoffs-through-the-contractor.md`, each approved by the developer, with `INDEX.md` rows. Two proposed `_Avoid_` aliases were left out, "approval" and "escalation", because both are valid names elsewhere and the prose audit would flag them wrongly.
- **Size**: `AGENTS.md` 31,187 → 32,747 bytes (+1,560). Net since before step 3: 38,275 → 32,747 (−5,528).
- **Rule Line Budgets**: `00-core` (34/75), `01-arch` (45/75), `02-triage` (30/75), unchanged.
- **Guards**: unchanged. The rule only picks between existing skills; `/implement-ticket` still needs the developer's explicit invoke, and the §5 guards and stale-ticket stop are untouched.

## [2026-12-14] evolve | Plan first even when gated work is asked for by name
- **Mode**: `feature`
- **Why**: In a real run, "Implement ticket BS-4040" started the skill at once. The routing rule said gated work needs a short plan and a go-ahead, but did not say that naming the skill in the request does not skip the plan.
- **Layer 3 Files Updated**: `AGENTS.md` §1.4, one sentence: asking for gated work by name, in a command or in words, does not skip the plan; show it and wait for "go". Wording approved by the developer (the first draft's example was dropped because it named one ticket and one skill).
- **Size**: `AGENTS.md` 32,747 → 32,855 bytes (+108); §1.4 about 1,672 bytes, a little over the agreed 1.5 KB cap, accepted by the developer. Net since before the §5 trim: 38,275 → 32,855 (−5,420).
- **Rule Line Budgets**: `00-core` (34/75), `01-arch` (45/75), `02-triage` (30/75), unchanged.
- **Guards**: unchanged. `/implement-ticket` still needs the developer's explicit invoke.
- **Not done**: no skill changed, so no `.claude` mirror was needed. Real-use behaviour of the new sentence is not yet tried.

## [2026-12-14] stow | BS-4040 — sharp pinned to 0.35.6 under ipx, node-forge held at 1.4.4 (draft PR #1852, not shipped)
- **Pages Updated**: `invariants/runtime-versions.md` (invariant 4: the BS-4040 change bullet with lock lines from commit `47578e7d` (draft PR #1852), the "newest in range can move on the day" trap from grill D1a, and a pin-under-an-old-parent line in the implication), `invariants/cross-system-contracts.md` (new invariant 10: the header flag depends on sharp's Linux binary in the Alokai image), `domain/GLOSSARY.md` (new entry: IPX, the `/_ipx` image proxy), `domain/country-selector.md` (the flag is the sharp/ipx release check), `INDEX.md` (two rows).
- **Key Knowledge Compounded**: When a parent's range cannot reach a fix, only a Yarn `resolutions` pin moves the package (sharp under ipx `^0.30.7`). sharp 0.33+ installs its native binary from `@img/sharp-*` optional packages, so the lock must keep the Linux x64 entries and only a UAT check of the header flag proves the binary loads; Jest stubs `NuxtImg`. A lock refresh takes whatever was published that day (node-forge 1.4.5, hours old); a hand-written lock entry with the registry hash, checked by `yarn install --frozen-lockfile`, holds the reviewed version without a pin.
- **ADR test**: Not admitted. The pin and the hand-held lock entry are a two-way door (one revert restores both), so the decisions stay as domain and invariant notes.
- **Shipped**: No. `47578e7d` is pushed as draft PR brompton-vsf #1852 into `dev` (open, not merged on 2026-12-14), so `shippedTo` stays unset. Replace the local-commit citations with the merge SHA when it lands on `dev`.
- **Unverified**: the sharp 0.35.6 Linux binary loading in the Alokai image (callouts on both invariant pages).

## [2026-12-15] sync | Auto-Sync BS-4038, BS-4040, BS-4043, BS-4044
- **Tickets**: all four synced, no document needed a rewrite. BS-4038 and BS-4040 had only developer PR-status comments on Jira (PRs #1850 and #1852). All four acknowledged the reworded `BS-4042#C1` contract row (pin names now carry a `**/` prefix; versions and consumers unchanged; BS-4055 added as a consumer).
- **Files Changed**: BS-4044 `brief.md` (one Bucket A note); the four manifests (baseline resets only).
- **Pages Updated**: none. The subagents reported no wiki notes.

## [2026-12-15] stow | BS-4042 — brace-expansion and minimatch fixed in every lock copy, `**/` scoped pins (draft PR #1854, not shipped)
- **Pages Updated**: `invariants/runtime-versions.md` (invariant 4: four bullets on one lock copy per version range, the `**/parent/child` scoped-pin trap with lock lines from commit `e00d2ea8`, the two `minimatch` 9.x advisories only 11 fixes (V3), and `sec-baseline` now reading `integrations/package-lock.json` (V4); one `[!unverified]` callout on the old `webpack-bundle-analyzer/ws` pin), `domain/GLOSSARY.md` (new entry: Scoped resolutions pin), `INDEX.md` (runtime-versions row).
- **Key Knowledge Compounded**: A scan line names one version, but `yarn.lock` keeps one copy per parent range (7 here, not 2), so fix every copy at the newest version inside its own major. In Yarn 1 a bare `parent/child` resolution does nothing when the parent is nested; `**/parent/child` is needed, which the BS-4042 run proved when the bare pins left 3.0.8 and 9.0.1 in place.
- **Cross-system contracts**: no new invariant. The trap is inside one repository's tooling and no customer path loads either library; the `BS-4042#C1` row already carries the version floor for siblings.
- **ADR test**: Not admitted. Both pins and the lock refresh are a two-way door (reverting two files restores them), so the decisions stay as invariant notes.
- **Shipped**: No. `e00d2ea8` is pushed as draft PR brompton-vsf #1854 into `dev` (open, not merged on 2026-12-15), so `shippedTo` stays unset. Replace the branch-commit citations with the merge SHA when it lands.
- **Follow-up owed**: the `integrations/package-lock.json` ticket that V4 and `decisions-fyi.md` point 4 promise has not been raised.

## [2026-12-15] decision | DASH-9 — ADR-005 Brommie authored in Blender (refinement grill)
- **Pages Added**: `decisions/ADR-005-brommie-authored-in-blender.md`; `INDEX.md` (one row).
- **Source**: the 2026-12-15 sparring discussion's ADR draft (`proposals.md`), approved by the developer in the DASH-9 grill (G8) with the G1-G7 answers folded in (`.scratch/work/DASH-9/grill-log.md`).
- **Key Knowledge Compounded**: the V2 pose maths implies 17 loops and 4 one-shots, not the 13 activity names in the first plan; the fold is a 0..1 spring, so it becomes one scrubbed clip; the reading, searching and consulting ritual is a fixed 3.2 s clock that code-drawn packets follow (`dashboard-v2/src/brommie/model.ts`, `RobotMesh.tsx` @ workspace `21e3833`).
- **Not done**: no `.wiki/architecture/` page for the V2 Brommie yet; `architecture/dashboard-robot.md` still describes the old dashboard.

---

## [2026-12-16] sync | Auto-Sync run: BS-3807
- **Actor**: Auto-Sync lead (`ticket-syncer`)
- **Result**: BS-3807 synced. No requirement, PO question or contract changed; no sibling edited.
- **Change**: David Tidy failed UAT on 2026-12-15 (modal styled off the attached image, pop up instead of slide up, two close buttons). Recorded as pending developer decision P5 in `.scratch/work/BS-3807/grill-log.md`; stage stays `BLOCKED_ON_PO` pending P2-P5.
- **Wiki pages changed**: none.

## [2026-12-16] query-fileback | BS-4055 standalone-passport feasibility scan
- **Result**: Read-only scan of the three repos at origin/dev (vsf f3c56780, integrations 43eb1f1, cornerstone 273d9693): no Infor/ION/CSI/EDI/BDAM client, no Entra/MSAL, no standalone web app in code. Findings returned to the caller; no wiki page changed.

## [2026-12-16] stow | BS-4048 — picomatch 2.3.2 refresh, finding IDs span lockfiles
- **Pages Updated**: `invariants/runtime-versions.md` (four Invariant 4 bullets and one line added to the Windows install bullet), `domain/GLOSSARY.md` (new **Finding ID** entry), `INDEX.md` (runtime-versions row).
- **Key Knowledge Compounded**: a `sec-baseline` finding ID is keyed by package and advisory, so it stays open while any lockfile in the target, here `integrations/package-lock.json`, holds the old version (V2). The installed scanner has no `osv` scanner, so the AC1 command fails as written and `live` covers OSV. `picomatch` reaches only build, watcher and Jest tooling, so the smoke is a dev-watcher check (V1). The change is commit `9a0cb8fb` (`yarn.lock` +3/−3, no pin). Skipping the `vue-demi` and `sharp` repairs after a Windows `--ignore-scripts` install fails 100 Jest suites and the build.
- **Cross-system contracts**: none changed (one repository, one lockfile).
- **ADR test**: Not admitted. The lock refresh and the deferral of the integrations copy are two-way doors.
- **Shipped**: No. Draft PR brompton-vsf #1857 into `dev` is open (head `9a0cb8fb`), so `shippedTo` stays unset. Replace the branch-commit citation with the merge SHA when it lands.
- **Follow-up owed**: the BS-4042 V4 `integrations/package-lock.json` ticket, which now also has to fix the `picomatch` copy, has not been raised.

## [2026-12-17] decision | DASH-10 — ADR-006 Galaxy pieces from Blender, layout from data (refinement)
- **Pages Added**: `decisions/ADR-006-galaxy-pieces-from-blender-layout-from-data.md`; `INDEX.md` (one row).
- **Source**: D1-D6, settled one at a time in chat on 2026-12-17 (`.scratch/work/DASH-10/grill-log.md`); stage shapes from `.scratch/work/DASH-10/research/stage-shapes.md`.
- **Key Knowledge Compounded**: the V2 Galaxy draws each node as its own `Body` group (glow sprite, core sphere, hit mesh), not an instanced mesh, and it has no scene lights: every body uses the fake-light `BODY_FRAG` shader (`dashboard-v2/src/galaxy/Scene.tsx:483-505`, `:796-869` @ workspace `ab6b381`). Guardrail fences are DOM rings on the `jira` and `repos` stations in the Safety layer only.
- **Not done**: no `.wiki/architecture/` page for the V2 Galaxy.
