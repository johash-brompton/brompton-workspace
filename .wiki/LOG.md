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
