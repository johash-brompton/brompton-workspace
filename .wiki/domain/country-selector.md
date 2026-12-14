---
category: domain
repos:
  - brompton-vsf
verifiedCommit:
  - brompton-vsf@9d3af1fe
verifiedOn: 2026-12-10
status: current
tickets:
  - "[[BS-3622]]"
  - "[[BS-4040]]"
---
# Header Country (Storefront) Selector

> **Verified Commit**: `brompton-vsf` `origin/dev` @ `7d296d1e` (`2026-11-26`, `/stow-knowledge BS-3622`). BS-3622 shipped in two pull requests, both merged to `dev`: `81ca1423` (brompton-vsf #1815, 5 Nov 2026) replaced the full-screen modal with a dropdown and cut the list to ten rows, and `61bc4263` (brompton-vsf #1826, 17 Nov 2026) added the downward chevron. Jira shows the story `100. Released/Done` in Website v25.43.0 on 25 Nov 2026. The superseded description (63-row `SfBottomModal` list on `724f0182`) is in the git history of this page.

## How it works

The header flag button is `CountrySelector` (`components/brompton/organisms/CountrySelector/CountrySelector.vue`, rendered at `Header.vue:38`). The button shows `/icons/flags/<storefront-name>.webp` followed by a downward chevron, an `InlineSvg` of `static/icons/chevron-down.svg` marked `aria-hidden` (`CountrySelector.vue:11-22`). `vue-inline-svg` was already a dependency (`package.json:88`). To fit the chevron, the button changed from a fixed `--brom-spacer-base` width to an `inline-flex` row of automatic width (`CountrySelector.scss:4-25`), and on mobile the header's right-hand icon group tightened its gap to `--brom-spacer-xs` (`Header.scss:87`).

The flag is a `<nuxt-img>` at 24×24 (`CountrySelector.vue:11-16`, re-read on `origin/dev` @ `f3c56780` on `2026-12-14`), so the server resizes it through the IPX image proxy and its native library sharp on every page of every storefront. If sharp fails to load on the server, the flag breaks on all markets at once while the page still renders, and Jest cannot catch it because `jest.setup.js:19` stubs `NuxtImg` as a plain `<img />`. That makes the header flag the release check for any sharp or ipx upgrade (BS-4040; [cross-system-contracts.md](../invariants/cross-system-contracts.md) invariant 10).

Clicking the button calls `useUiState.toggleCountrySelectorModal` (`composables/useUiState/index.ts:86-92`), which closes the mobile menu and the search dropdown before it flips the open flag, and pushes the GTM header click `country picker` (`CountrySelector.vue:77-80`). The list is an inline panel, `div#country-selector-panel` with `role="dialog"`, rendered only while `isCountrySelectorModalOpen` is true (`CountrySelector.vue:25-50`). It sits absolutely under the button, 15rem wide, at `z-index: 2` (`CountrySelector.scss:28-37`). The button carries `aria-controls`, `aria-haspopup="dialog"` and `aria-expanded` (`:6-8`).

Four kinds of event close it through `closeCountrySelectorModal` (`useUiState/index.ts:30-32`): a click outside the component (`v-click-outside`, `CountrySelector.vue:2`), the Escape key (`:87-98`), a route change (`Header.vue:204-211`), and opening the mobile menu, cart, wishlist or search dropdown (`useUiState/index.ts:34-54`).

Rows come from `assets/storefronts/index.ts:3-14`, a hardcoded `availableStorefronts` array of ten entries (`code`, `label`, `iso`) linking to `https://<code>.brompton.com/`: United Kingdom (`www`), United States, Germany, France, Spain, Italy, Belgium, Netherlands, Japan and Singapore. Each row shows `/icons/storefronts/<iso>.svg`, and `static/icons/storefronts/` now holds only those ten files. The comment at `assets/storefronts/index.ts:1-2` says the deleted icons can be restored from `0c3f0f53`.

Only 11 storefronts are real channels (`types/storefront/index.ts:1-12`). Global has `eCommDisabled: true` (`storefronts.config.ts:184` and `:192`), so the ten rows are the shopping storefronts and the list has no Global row.

## Tests

`CountrySelector.spec.ts` mocks `vue-inline-svg` and checks three things: the active flag renders (`:38`), the chevron sits inside the button (`:44`), and the list renders only after opening (`:50-52`). `e2e/spec/header-footer/country-selector.spec.ts:13` is still `test.skip`, and its page object looks for the old modal title, so it needs updating when the test is revived.

## Global row (settled, follow-up ticket)

BS-3622 asked for "only the current storefronts that are available", which left open whether Global counts. The developer shipped the ten shopping storefronts. David Tidy, the reporter, commented on 23 Nov 2026 (Jira comment 474828) that Global should be listed too, with a squared-off globe image, called it very minor, and said he would raise a separate backlog ticket. The developer confirmed that reading in `/sync-ticket` on 26 Nov 2026, so BS-3622 itself needs no change.

Until that follow-up ships, a visitor on the Global site sees the Global flag in the header with no matching row in the dropdown. The follow-up adds one row to `assets/storefronts/index.ts`, a Global icon (none exists under `static/icons/storefronts/`; `/icons/flags/global.webp` is the header-button flag only), and a row assertion in `CountrySelector.spec.ts`. The Global link cannot copy the `<code>.brompton.com` pattern from a literal, because the host comes from the `GLOBAL_PUBLIC_CHANNEL_HOST` environment variable (`storefronts.config.ts:178-181`).

> [!unverified] The public Global host name and the follow-up ticket number were not seen; the backlog ticket had not been found in Jira by 26 Nov 2026 (2026-11-26)
