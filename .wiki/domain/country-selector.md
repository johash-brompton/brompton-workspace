# Header Country (Storefront) Selector

> **Verified Commit**: `brompton-vsf` `origin/dev` @ `724f0182` (`2026-10-31`). Raised by BS-3622.

The header flag button is `CountrySelector` (`components/brompton/organisms/CountrySelector/CountrySelector.vue`, rendered at `Header.vue:38`). It shows `/icons/flags/<storefront-name>.webp` and calls `useUiState.toggleCountrySelectorModal` (`composables/useUiState/index.ts:80-84`), which also closes the mobile menu and search dropdown. The list sits in a Storefront UI `SfBottomModal` (full height on desktop) with a `watch` that toggles `no-scroll` on `<body>` (`CountrySelector.vue:81-85`).

Rows come from `assets/storefronts/index.ts`, a hardcoded array of 63 entries linking to `https://<code>.brompton.com/`. The UK, Gibraltar, Guernsey and Jersey use the `www` code. Hong Kong, Macao and Taiwan render as text badges through `customFlags`. There is no Global row.

Only 11 storefronts are real channels (`types/storefront/index.ts:1-12`). Global has `eCommDisabled: true` (`storefronts.config.ts:184`).

`CountrySelector.spec.ts` asserts one row per array entry and the badge rows. `e2e/spec/header-footer/country-selector.spec.ts` is `test.skip` and its page object looks for the modal title.

Open question (BS-3622, 2026-10-31): which storefronts the new dropdown lists, and whether Global is one. Not answered by Product as of this date.
