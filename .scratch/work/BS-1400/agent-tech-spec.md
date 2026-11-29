# `BS-1400` — 9-Point AI-Agent Technical Spec (`agent-tech-spec.md`)

> **Audience**: AI agents (`/implement-ticket`, `/senior-review`) and developers who need exact file paths, line ranges, interfaces, and Red-Green verifier steps.
> **Not for Jira paste**: The Jira field copy lives in `jira-tech-analysis.md`.
> **Model Fit**: Tier Standard. Single repository, no checkout, no shared helper change.

---

## 1. Executive Summary
- **Ticket**: `BS-1400` — `Change Address format on Store Page`
- **Target Repository**: `brompton-vsf`
- **Verified Against**: branch `dev` @ commit `7d296d1e` for the Japan row at `StoreFinderDetails.vue:143-144` (re-read 2026-11-26 with `git show origin/dev:<path>`); the rest of this spec was read at `5c262cf7` (local `HEAD` `ba97db51` is behind; files read with `git show origin/dev:<path>`; `5c262cf7` only changes the `getFilteredStores` sort in `helpers/index.ts` below the cited `getStoreAddress` lines 5-13, and no cited component or page file differs from `4b030475`)
- **Dev Total SPs**: `1.5` · **Complexity Tier**: `S`
- **Specification Basis**: Final Agreed Requirements (acceptance criteria and mock-ups by David Tidy, 2026-11-04), amended on 2026-11-20 by `grill-log.md` D1-D3: outside Japan `state` follows the postcode when present (Asitha Navaratne), and city precedes the postcode on its own row (David Tidy). The Japan trigger is a stated **Assumption** recorded in `po-questions.md`, not an open question.
- **Follow-up after the PR #1828 merge (`d2a7a8fb`)**: the only code change is the non-Japan field list at `StoreFinderDetails.vue:147`, from `[street, city, zipCode, country]` to `[street, city, zipCode, state, country]`, plus the spec rows in §9. `grill-log.md` D4 (2026-11-23) adds one guard: outside Japan the state is left out when it matches the city ignoring case and surrounding spaces (`const stateRepeatsCity = (state || '').trim().toLowerCase() === (city || '').trim().toLowerCase();`, then `stateRepeatsCity ? '' : state` in the list), because live data holds state = city on 65 UK, 22 German and 4 US shops (`live-data-check.md`).
- **Follow-up 2026-11-26 (QA comment 475712, `grill-log.md` D5)**: on the Japan website (`ja-JP`) only, row 2 of the shop page address reads "city, prefecture" instead of "prefecture, city". The only code change is `StoreFinderDetails.vue:144` (@ `7d296d1e`, `origin/dev`), from `[state, city]` to `[city, state]`, plus the two Japan rows in §9. Postcode stays first, street and country do not move, an empty prefecture still leaves the city alone, and every other storefront is unchanged. Order confirmation (`OrderSummaryAddressField.vue:11,25`, BS-1516) is out of scope and keeps prefecture first on purpose. David Tidy (PO) confirmed it verbally at the 2026-11-26 stand-up, Japanese-script records included; there is no Jira trace.
- **One-sentence outcome**: On the shop page the address breaks onto a new row after every comma, matching the five-row Covent Garden mock-up, and on the Japan website it reads postcode, city and prefecture, street, country (city before prefecture, by QA's request of 2026-11-26).

---

## 2. System Invariants & Cross-System Contracts

1. **The Randem record is displayed, never reshaped**: `StoreFinderDetails` receives the raw Randem Retail record (Randem is the dealer API that supplies Find a Store's shops) and the test ride form reads `selectedStore.country` from the same object, so the new rows must come from a computed and must not mutate `props.selectedStore`.
   - Evidence: `brompton-vsf` @ `5c262cf7` — `pages/StoreFinder/StoreFinder.vue:37,79-80`, `components/brompton/molecules/StoreFinderBTRF/StoreFinderBTRF.vue:219,222`
2. **Result cards and map popup keep street-and-city text**: `getStoreAddress` feeds the cards and the map marker popup, and its spec locks that string.
   - Evidence: `brompton-vsf` @ `5c262cf7` — `composables/useStoreFinder/helpers/index.ts:5-13`, `StoreFinderResults.vue:16`, `StoreFinderMap.vue:109`, `tests/unit/composables/useStoreFinder/helpers.spec.ts:6-9`
3. **Japan address layout is keyed on the `ja-JP` locale**: BS-1516 set this precedent on order confirmation and reads it once from `useContext().i18n.locale`.
   - Evidence: `brompton-vsf` @ `5c262cf7` — `components/brompton/molecules/OrderSummaryAddressField/OrderSummaryAddressField.vue:3,9-17,79-87`, `types/storefront/index.ts:22` (`JP = 'ja-JP'`)
4. **The locale is identical on server and browser**: the shop page is server-rendered on a direct visit through `useAsync`, and `plugins/i18n-locale-loader.js:2-6` sets the locale from the storefront config on both sides, so a locale-dependent computed does not cause a hydration mismatch.
   - Evidence: `brompton-vsf` @ `5c262cf7` — `StoreFinder.vue:147`, `composables/useCustomSSRRef/index.ts:16-19`, `pages/StoreFinder/StoreFinderUtils.ts:41`
5. **Test ride analytics on this panel stay intact**: BS-3813 (`00907fa3`) added the second `dataLayerPush` in `bookTestRideClickHandler`, and the spec asserts `storefront: 'Spain'` from the `useContext` mock.
   - Evidence: `brompton-vsf` @ `5c262cf7` — `StoreFinderDetails.vue:143-148`, `StoreFinderDetails.spec.ts:163-182`

---

## 3. Implementation Approach (Ponytail Minimalism Ladder)

| Rung | Finding |
| :--- | :--- |
| 1. History & Sibling Check | BS-1516 (`52cd2a72`) defines the Japan address order and the `ja-JP` check. BS-3813 already edited this component and added `const context = useContext()` at line 123. |
| 2. Wiki → Graph → Code | `.wiki/domain/find-a-store.md:173` points at the address line. Graphify `affected` returns only `index.ts`, the spec, and `StoreFinder.vue`. Files opened at `5c262cf7`. |
| 3. Existing Composable / Service | `useContext().i18n.locale`, already used by `OrderSummaryAddressField.vue:80-82` and `StoreFinder.vue:124`. The existing `context` constant is reused. |
| 4. Platform Native | A Vue `computed` and `v-for` render the rows. |
| 5. Installed Package | None needed. `Array.prototype.flatMap` is available (`tsconfig.json` target `ES2020`) and already used in `composables/useCategory/helpers/index.ts`. |
| 6. Minimal Extension | One computed in the component, one SCSS rule. No helper export, because no second caller exists. |
| 7. New Logic (only if needed) | None beyond the computed. |

**Chosen approach**: The address is glued together in the template, not in Randem, so the fix stays in `StoreFinderDetails`. A computed called `addressRows` turns the four displayed fields into a list. Outside Japan it splits every field at its commas, which is what turns the Covent Garden street value `69 Long Acre, Covent Garden` into two rows and gives the five rows in the mock-up. On the Japan website it returns postcode, city and prefecture, street, and country. Order confirmation (BS-1516) shows prefecture first, and the shop page now deliberately differs (`grill-log.md` D5). The template renders one block-level span per row inside the existing span, so the pin stays centred on the whole address as it is in the mock-up and the QA selector on the wrapper keeps working.

---

## 4. Exact Files to Modify & Create

### Modify
| File | Change | Preserve |
| :--- | :--- | :--- |
| `components/brompton/molecules/StoreFinderDetails/StoreFinderDetails.vue` | Replace the text of the span at line 11 with `v-for` rows over `addressRows`. Add the `addressRows` computed after the `services` computed (line 131) and return it in the object at line 159. | `data-testid="store-details-address"` (line 9), the `InlineSvg` pin (line 10), `context` (line 123), `bookTestRideClickHandler` with both pushes (lines 143-148), every other computed and handler, `onUnmounted`. |
| `components/brompton/molecules/StoreFinderDetails/StoreFinderDetails.scss` | Add `&__address-row { display: block; }` inside `.store-details`, after the `&__section-item` block that closes at line 38. | `&__section-item` rules (lines 17-38), including `> svg` centring and `> span` font size. |
| `components/brompton/molecules/StoreFinderDetails/StoreFinderDetails.spec.ts` | Add `mockI18n` to the `useContext` mock (lines 8-20), reset it in `beforeEach` (lines 36-38), and replace the address test (lines 41-52) with the four cases in §9. | All other `it` blocks (lines 54-268) and the `storefront: 'Spain'` value they rely on. |

Proposed template, replacing lines 9-12:

```vue
<div class="store-details__section-item" data-testid="store-details-address">
  <InlineSvg :src="require('~/static/icons/map-marker.svg')" />
  <span>
    <span
      v-for="(row, index) in addressRows"
      :key="index"
      class="store-details__address-row"
      data-testid="store-details-address-row"
    >{{ row }}</span>
  </span>
</div>
```

Proposed computed, added after the `services` computed:

```ts
const addressRows = computed(() => {
  const { street, city, state, zipCode, country } = props.selectedStore;

  if (context.i18n.locale === 'ja-JP') {
    return [zipCode, [city, state].filter(Boolean).join(', '), street, country].filter(Boolean);
  }

  const parts = [street, city, zipCode, state, country]
    .flatMap((field) => (field || '').split(','))
    .map((part) => part.trim())
    .filter(Boolean);

  return parts.map((part, index) => (index < parts.length - 1 ? `${part},` : part));
});
```

Proposed SCSS rule:

```scss
&__address-row {
  display: block;
}
```

Proposed spec mock, replacing lines 8-20:

```ts
const mockI18n = { locale: 'en-GB' };

jest.mock('@nuxtjs/composition-api', () => {
  const actual = jest.requireActual('@nuxtjs/composition-api');
  return {
    ...actual,
    useContext: jest.fn(() => ({
      i18n: mockI18n,
      $bigcommerce: {
        config: {
          storefrontConfig: { name: 'Spain' }
        }
      }
    }))
  };
});
```

### Create (if any)
None.

### Leave these files unchanged
- `composables/useStoreFinder/helpers/index.ts`
- `tests/unit/composables/useStoreFinder/helpers.spec.ts`
- `components/brompton/molecules/OrderSummaryAddressField/OrderSummaryAddressField.vue`
- `components/brompton/molecules/StoreFinderMap/StoreFinderMap.vue`
- `components/brompton/molecules/StoreFinderResults/StoreFinderResults.vue`
- `pages/StoreFinder/StoreFinder.vue`

### Key contracts (interfaces, `ssrRef` keys, env mappings)
- `RandemLocationInformation.street | city | state | zipCode | country` — `composables/useRandem/types/index.ts:52-56` (all `string`, no building field)
- `useContext().i18n.locale` — `OrderSummaryAddressField.vue:80-82`, `StoreFinder.vue:124`
- `data-testid="store-details-address"` — `StoreFinderDetails.vue:9` (kept), new `data-testid="store-details-address-row"`

---

## 5. Technical Blockers & Story Dependencies
| Item | Status | Impact |
| :--- | :--- | :--- |
| Jira status "Refinement Blocked" | Out of date | David's 2026-11-04 edits answer Asitha's three questions. A person moves the status; it does not block coding. |
| Real Randem address sample | Open (verification, not a blocker) | No real address is in the repository (`tests/__mocks__/randem/nearest-stores.mock.ts:15-19` placeholders). Before the PR, read the `GET /location/{id}` response on one UK Junction and one Japanese shop page on dev and record `street`, `state`, and `city`. The design gives the mock-up result whether or not `street` holds a comma. |
| Japan row order (D5) | Confirmed verbally by David Tidy, 2026-11-26 | No Jira trace. If challenged, ask David for a one-line Jira comment. |
| Japan trigger | **Assumption** | The `ja-JP` locale, as BS-1516. Switching to `selectedStore.country` changes only the condition. |
| BS-3813 (2.0 SP — test ride analytics events) | Already on `dev` for this file (`00907fa3`) | Same component and spec. This story must keep the second push and the `storefront: 'Spain'` assertion. No contract row needed. |

---

## 6. Blast Radius & 11 Storefronts
- **Shared callers**: `StoreFinderDetails` is rendered only by `pages/StoreFinder/StoreFinder.vue:37` on the *store-finder-details* route (`nuxt.config.js:243-249`). Nothing reads its rendered address. No Playwright test selects `store-details-address` (`e2e/helpers/page-objects/storeFinder.ts:28-30,91-93` waits only for the directions button).
- **Locking tests**: `StoreFinderDetails.spec.ts` (18 `it` blocks, all share the `useContext` mock, so the mock change affects every one); `tests/unit/composables/useStoreFinder/helpers.spec.ts` (`getStoreAddress` returns `street, city`); `StoreFinderResults.spec.ts`; `pages/StoreFinder/StoreFinderUtils.spec.ts`.
- **11 storefronts**: Belgium, France, Germany, Global, Italy, Japan, Netherlands, Singapore, Spain, United Kingdom, and United States (`types/storefront/index.ts:1-13`).
  - Ten storefronts render the comma rows; Global uses the `en-GB` locale (`storefronts.config.ts:180,188`), so it renders them too. Japan alone renders the Japan layout, because it is the only storefront mapped to `ja-JP` (`storefronts.config.ts:194-196,205-206`). Localhost falls back to the US locale unless `LOCALHOST_ISO_CODE` is set, so testing the Japan layout locally needs `LOCALHOST_ISO_CODE=JP`.
  - On the Japan website the map marker popup still shows `street, city` from `getStoreAddress`, so its order differs from the new address block. This is accepted: the acceptance criteria name only the shop page.
- **Env mapping trap**: None. No `process.env` read is added.

---

## 7. CMS / Env / Config Dependencies
| Dependency | Owner action | Fallback if missing |
| :--- | :--- | :--- |
| Randem address fields | None. Salesforce already fills them through Randem. | An empty field produces no row and no stray comma. |
| Copy keys | None. The address is data, not copy. | Not applicable. |

---

## 8. Security / PII / GDPR
- **PII touched?** No. The address is the shop's public business address from Randem.
- **GTM / analytics**: No new `dataLayer` event. The existing pushes carry fixed CTA labels and the website URL (`StoreFinderDetails.vue:140,146-147,150-152`); none carries the address.
- **Cookies / consent**: Not applicable.
- **Secrets**: None.

---

## 9. Verifier Loop, Locking Tests & QA Smoke Plan

### Red-Green Verifier Loop (`/implement-ticket`)
1. **Baseline Green**: run `yarn test StoreFinderDetails helpers.spec StoreFinderResults StoreFinderUtils` and confirm all pass on the branch before any edit.
2. **Red**: add `mockI18n` to the spec mock first and confirm the 17 untouched tests still pass. Then replace the address test with the four cases below and confirm each fails against the current single-span template.
3. **Green**: add `addressRows`, the template rows, and the SCSS rule until the spec and ESLint pass.
4. **Regression**: rerun the locking tests in §6.

### Unit test cases to add or update

| Spec file | Scenario and exact input | Oracle | Target mutant killed |
| :--- | :--- | :--- | :--- |
| `components/brompton/molecules/StoreFinderDetails/StoreFinderDetails.spec.ts` | Locale `en-GB`. `street` `69 Long Acre, Covent Garden`, `city` `London`, `state` `Greater London`, `zipCode` `WC2E 9JS`, `country` `United Kingdom`. Read the text of every `[data-testid="store-details-address-row"]`. | Exactly `['69 Long Acre,', 'Covent Garden,', 'London,', 'WC2E 9JS,', 'Greater London,', 'United Kingdom']` (AC2, and `grill-log.md` D3: state after the postcode). | Removing `.split(',')`, removing the trailing-comma ternary, removing `state` from the non-Japan list, or moving it before `zipCode`. |
| same | Locale `en-GB`. Same input with `state` `''`. | Exactly `['69 Long Acre,', 'Covent Garden,', 'London,', 'WC2E 9JS,', 'United Kingdom']` (`grill-log.md` D1: empty state skipped). | Removing `.filter(Boolean)` after the trim (a lone `,` row). |
| same | Locale `en-GB`. `street` `1 Farringdon St, St Pauls`, `city` `London`, `state` `London`, `zipCode` `EC4M 7LD`, `country` `United Kingdom`. | Exactly `['1 Farringdon St,', 'St Pauls,', 'London,', 'EC4M 7LD,', 'United Kingdom']` (`grill-log.md` D4: state equal to city is left out). | Flipping `===` in `stateRepeatsCity`, or always passing `state`. |
| same | Locale `en-GB`. `street` `66 2nd Avenue`, `city` `NEW YORK ` (trailing space), `state` ` New York` (leading space), `zipCode` `10003`, `country` `United States`. | Exactly `['66 2nd Avenue,', 'NEW YORK,', '10003,', 'United States']` (D4: match ignores case and surrounding spaces). | Removing either `.trim()` or either `.toLowerCase()` in `stateRepeatsCity`. |
| same | Locale `en-GB`. `street` `1 Long Acre`, `city` `''`, `zipCode` `WC2E 9LX`, `country` `United Kingdom`. | Exactly `['1 Long Acre,', 'WC2E 9LX,', 'United Kingdom']` (brief R8: skip empty parts). | Removing `.filter(Boolean)` after the trim (blank row with a lone comma). |
| same | Locale `ja-JP`. `zipCode` `150-0001`, `state` `Tokyo`, `city` `Shibuya`, `street` `1-2-3 Jingumae, Shibuya-ku`, `country` `Japan`. | Exactly `['150-0001', 'Shibuya, Tokyo', '1-2-3 Jingumae, Shibuya-ku', 'Japan']` (AC3 with the city-before-prefecture order of `grill-log.md` D5, no building row). | Flipping or removing the `'ja-JP'` condition, or splitting `street` in the Japan branch. |
| same | Locale `ja-JP`. Same input with `state` `''`. | Second row is exactly `Shibuya` and there are four rows. | Removing `.filter(Boolean)` before the `join(', ')`. |

### QA smoke (human)
- [ ] Happy path: on the UK dev site open Brompton Junction Covent Garden from Find a Store; the rows read street, city, postcode, state (`England` on dev, `Greater London` on live), country, and the pin sits centred beside them. Record the `GET /location/{id}` response fields in the PR.
- [ ] Japan: on the Japan dev site (or localhost with `LOCALHOST_ISO_CODE=JP`) open a Japanese shop; rows read postcode, city and prefecture, street, country (for Blue Lug Kamiuma: `154-0011` / `世田谷区, 東京都` / `上馬2丁目38-5` / `Japan`). Record the response fields.
- [ ] Negative / edge: a shop with no postcode shows no blank row or doubled comma.
- [ ] Untouched regression: the result cards and map popup still show `street, city`; Book a test ride still opens the form and fires both GTM events.
- [ ] Layout: check at 375px and desktop width that the rows stack and the font size matches the phone row.

### Postman (if API/payload changes)
- Not applicable. No request or payload changes.

---

## How to Defend This in Refinement
- **Why this approach**: The address arrives from Randem already split into fields, and our own template joins them on one line. Changing that one template and adding one computed is the whole fix, so no Salesforce or Randem work is needed.
- **Alternatives rejected**: One row per field would give four rows, because Covent Garden's street value already holds a comma, while the mock-up shows five. A helper shared with order confirmation would join Randem shops and BigCommerce orders, two records with different field names, for a single caller, and BS-1516 already shipped the order side.
- **Invariants protected**:
  - The Randem record is read, not changed, so the test ride form still sends the same country (§2.1).
  - `getStoreAddress` and its spec are untouched, so cards and map popups look the same (§2.2).
  - Japan detection uses the same `ja-JP` check as order confirmation and renders identically on server and browser (§2.3, §2.4). Only the field order differs from BS-1516, on purpose (`grill-log.md` D5).
  - Both GTM pushes from BS-3813 and their test stay as they are (§2.5).
