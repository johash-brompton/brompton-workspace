---
category: domain
repos:
  - brompton-vsf
verifiedCommit:
  - brompton-vsf@dfd7c6d8
verifiedOn: 2026-11-10
status: current
tickets:
  - "[[BS-3622]]"
---
# Header Country (Storefront) Selector

> **Verified Commit**: `brompton-vsf` `origin/dev` @ `dfd7c6d8` (`2026-11-10`, `/wiki-lint`). The dropdown landed in `81ca1423` (`Changed country selector to a dropdown (#1815)`, 5 Nov 2026); later commits do not touch these files. Raised by BS-3622. Superseded 2026-10-31 description (63-row `SfBottomModal` list on `724f0182`) is in git history of this page.

The header flag button is `CountrySelector` (`components/brompton/organisms/CountrySelector/CountrySelector.vue`, rendered at `Header.vue:38`). It shows `/icons/flags/<storefront-name>.webp` and calls `useUiState.toggleCountrySelectorModal` (`composables/useUiState/index.ts:87-92`), which also closes the mobile menu and search dropdown. The list is no longer a Storefront UI `SfBottomModal`. It is an inline panel, `div#country-selector-panel` with `role="dialog"`, rendered only while `isCountrySelectorModalOpen` is true (`CountrySelector.vue:19-44`). A click outside the component (`v-click-outside`, `:2`) or the Escape key (`:79-90`) closes it through `closeCountrySelectorModal` (`useUiState/index.ts:30-32`). The button carries `aria-controls`, `aria-haspopup="dialog"` and `aria-expanded` (`:6-8`). Opening it pushes the GTM header click `country picker`.

Rows come from `assets/storefronts/index.ts:3-14`, a hardcoded `availableStorefronts` array of ten entries (`code`, `label`, `iso`) linking to `https://<code>.brompton.com/`: United Kingdom (`www`), United States, Germany, France, Spain, Italy, Belgium, Netherlands, Japan and Singapore. Each row shows `/icons/storefronts/<iso>.svg`; the other country icons were deleted in the same commit. There is no Global row.

Only 11 storefronts are real channels (`types/storefront/index.ts:1-12`). Global has `eCommDisabled: true` (`storefronts.config.ts:184`), so the ten rows are the shopping storefronts.

`CountrySelector.spec.ts` checks that the active flag renders (`:32`) and that the list renders when opened (`:38`). `e2e/spec/header-footer/country-selector.spec.ts:13` is still `test.skip`.

Open question (BS-3622, raised 2026-10-31, still open 2026-11-10): whether Global belongs in the dropdown. The merged code ships the recommended fallback (Option B, ten shopping storefronts only), so a visitor on the Global site sees a flag with no matching row. Product has not confirmed it (`.scratch/work/BS-3622/po-questions.md` question 1).
