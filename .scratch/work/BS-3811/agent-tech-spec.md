# `BS-3811` — 9-Point AI-Agent Technical Spec (`agent-tech-spec.md`)

> **Audience**: AI agents (`/implement-ticket`, `/senior-review`) and developers who need exact file paths, line ranges, interfaces, and Red-Green verifier steps.
> **Not for Jira paste**: The Jira field copy lives in `jira-tech-analysis.md`.
> **🎯 Model Fit**: Tier Standard | **Operating Mode**: Scout (Read-Only Product Code)
> **Verified Codebase**: `brompton-vsf` `origin/dev` @ `dfd7c6d8` (`dfd7c6d8c3c7f30d4eeb4245bb9d464ce96f01cd`), local `HEAD` @ `81ca1423`, fetched 9 Nov 2026. `origin/dev` is four commits ahead (BS-3799 and BS-3813 merges). None of those commits touch a file cited here, and every file below was read with `git show origin/dev:<path>`.

---

## 1. Executive Summary
- **Ticket**: `BS-3811` — PDP: test ride block and link under Add to cart
- **Target Repository**: `brompton-vsf`
- **Verified Against**: branch `dev` @ commit `dfd7c6d8`
- **Dev Total SPs**: `2.5` · **Complexity Tier**: `M`
- **Specification Basis**: Final Agreed Requirements. The block scenario was struck on 21 Oct 2026, Product chose the Category field the same day, and the market hide was removed on BS-3799 on 3 Nov 2026 (see `brief.md` Bucket A). One layout choice on the phone sticky bar is recorded as an **Assumption** in section 5.
- **One-sentence outcome**: On every bike product page in every market, a shopper sees a "Test ride a Brompton" link under the purchase actions and in the product sticky bar, and the link opens `/find-a-store/test-ride` with the bike's line pre-selected through `?model=`.

The product page does not search for shops, ask for location, or push a new analytics event. The request page and the model field belong to BS-3801 and BS-3802, and this story merges after both. The link text is fixed code text, because BS-3812 found no Bloomreach field for it (BS-3812#C2, 22 Nov 2026).

```mermaid
flowchart LR
    Data["BigCommerce product: Category field, name, BRAND__Text"]
    Helper["getTestRideLink (useProduct helpers)"]
    Match["matchModelLineFromText (BS-3802#C1)"]
    Copy["Code text: Test ride a Brompton (BS-3812#C2)"]
    Page["Product.vue test ride link"]
    Bar["ProductStickyBar test ride link"]
    Form["/find-a-store/test-ride?model=C%20Line (BS-3801)"]
    Data --> Helper
    Match --> Helper
    Helper --> Page
    Copy --> Page
    Page -->|"testRideCta prop"| Bar
    Page -->|"BrLink navigates"| Form
    Bar -->|"BrLink navigates"| Form
```

---

## 2. System Invariants & Cross-System Contracts

1. **The product page never creates `useStoreFinder`**: Creating it runs the default-city Randem search and writes `sf_results`, which Find a Store reuses. This story adds no shop search to the product page.
   - Evidence: `brompton-vsf` @ `dfd7c6d8` — `composables/useStoreFinder/index.ts:24-25`, `:63-76`
2. **The sticky bar's scroll trigger is the first `.product__store-finder-cta`**: `document.querySelector(elementSelector)` returns the first match and the bar shows once `scrollY` passes that element's bottom edge. The new link uses its own class and sits below the store links, so the trigger does not move.
   - Evidence: `brompton-vsf` @ `dfd7c6d8` — `pages/Product/Product.vue:6`, `:288`, `:353`; `components/brompton/molecules/ProductStickyBar/ProductStickyBar.vue:270-287`
3. **Custom fields match by exact, case-sensitive name**: `findCustomField` compares `customField.name === name`. `BRAND__Text` holds upper-case values such as `C LINE`, so line matching must ignore case (BS-3802#C1 does).
   - Evidence: `brompton-vsf` @ `dfd7c6d8` — `composables/useProduct/helpers/index.ts:220-225`; `tests/__mocks__/product/product.mock.ts:1417-1419`
4. **`productCategory` is not the Category custom field**: It is the name of the product's last channel category and already feeds JobRad. The new value needs a separate name.
   - Evidence: `brompton-vsf` @ `dfd7c6d8` — `pages/Product/Product.vue:818-821`, `:379`
5. **URLs carry no market prefix**: `nuxt-i18n` runs with `strategy: 'no_prefix'` and `BrLink` passes a string straight to `nuxt-link`, so `/find-a-store/test-ride?model=...` is correct on all 11 storefronts without `localePath`.
   - Evidence: `brompton-vsf` @ `dfd7c6d8` — `i18n.config.ts:4`; `components/brompton/atoms/BrLink/BrLink.vue:2-13`, `:43-48`
6. **The finder routes exist only when Find a Store is built in**: `nuxt.config.js` registers `/find-a-store` and its children only when `NUXT_ENV_STORE_FINDER_ENABLED === 'true'` at build time. BS-3801 adds `/find-a-store/test-ride` inside the same block. The existing Find your nearest store links carry the same dependency, and this story does not add a separate guard.
   - Evidence: `brompton-vsf` @ `dfd7c6d8` — `nuxt.config.js:230-234`, `:238-251`
7. **No PII in analytics**: `storeFinderClickHandler` pushes `{ event: 'store_finder_click' }` only, and sticky-bar CTAs push `{ event: 'pdp_stickybar_click', click_name }`. The new links push nothing in this story.
   - Evidence: `brompton-vsf` @ `dfd7c6d8` — `pages/Product/Product.vue:1006`; `ProductStickyBar.vue:261-263`

---

## 3. Implementation Approach (Ponytail Minimalism Ladder)

| Rung | Finding |
| :--- | :--- |
| 1. History & Sibling Check | Block struck 21 Oct 2026 (changelog `1186454`), Category chosen the same day, market hide removed on BS-3799 on 3 Nov 2026. BS-3802 owns the `model` query and the matcher. BS-3812#C2 says Bloomreach has no label field, so the text stays code text in this story and `useTestRideCopy` is not called. BS-3813 owns the `pdp_link` click event. |
| 2. Wiki → Graph → Code | Delegated recon re-read every cited file at `dfd7c6d8`. No `.wiki/` claim is used without a re-read. |
| 3. Existing Composable / Service | Reuse `findCustomField`, `customFieldsMapper`, `getProductParentCategory` (already imported on the page), `BrLink`, and the sticky bar's `CTA` shape. Reuse `matchModelLineFromText` (BS-3802#C1). The link text is one constant in `Product.vue`, per BS-3812#C2. |
| 4. Platform Native | A plain computed on the `useAsync` product, which already includes custom fields (`Product.vue:626-631`), so the link renders in the server HTML with no hydration difference. No `ssrRef`. |
| 5. Installed Package | None needed. |
| 6. Minimal Extension | One mapper key, one optional sticky-bar prop, and one pure helper exported from `composables/useProduct/helpers/index.ts`. |
| 7. New Logic (only if needed) | `getTestRideLink` decides whether a link shows and which `model` it carries. It is pure and unit-tested in the existing `helpers.spec.ts`. |

**Chosen approach**: The product data reaches the page through `useAsync` with custom fields included. A new computed passes the Category custom field, the product name, and `BRAND__Text` into `getTestRideLink`, together with the page's existing bike check (parent category slug contains `bikes`). The helper asks BS-3802's matcher for a line, trying Category first, then the name, then the brand text, and builds `/find-a-store/test-ride?model=<label>`. A bike with no matched line gets the bare path, so the form opens on Any model. A non-bike gets a link only when its Category itself names a line; otherwise it gets `null` and no link renders. The page renders one `BrLink` after the payment widgets, inside the CTA container, so it covers the in-stock, out-of-stock, back-in-stock, and subscription branches with one element. The same text and link go to the sticky bar as one `testRideCta` prop.

---

## 4. Exact Files to Modify & Create

### Modify
| File | Change | Preserve |
| :--- | :--- | :--- |
| `helpers/customFieldsMapper.ts` | Add `category: 'Category'` after `productBadgeBackgroundColor` (file is lines 1-15). | Every existing key; `ProductCard.vue` and `SearchProductCard.vue` read keys by name. |
| `composables/useProduct/helpers/index.ts` | Add the exported `getTestRideLink` after `findCustomField` (`:220-225`). Import `matchModelLineFromText` from BS-3802 and `ATTRIBUTE_META_CONFIG` from `~/composables/useStoreFinder/types`. | `findCustomField` and every existing export. |
| `pages/Product/Product.vue` | Import `getTestRideLink` in the `~/composables/useProduct/helpers` block (`:520-537`). Add `isBikeProduct`, `testRideLink`, and `testRideCta` computeds after `brandText` (`:802`) and return `testRideCta` (`:1110-1182`). Render a `BrLink` with class `product__test-ride-link` after the payment-widget `</template>` in line 382, before the container `</div>` in line 383. Pass `:test-ride-cta="testRideCta"` to `ProductStickyBar` (`:5-34`). | `storeFinderClickHandler` and `store_finder_click` (`:1006`); the `v-if` / `v-else-if` / `v-else` chain at `:287-349`; both `product__store-finder-cta` links (`:287-293`, `:351-358`); the `element-selector` binding (`:6`); `productCategory` and `jobRadEnabled` (`:818-821`, `:879-884`). |
| `pages/Product/Product.scss` | Add `&__test-ride-link` next to `&__store-finder-cta` (`:352-367`), copying the `--secondary` spacing. | `&__store-finder-cta` rules. |
| `components/brompton/molecules/ProductStickyBar/ProductStickyBar.vue` | Add prop `testRideCta` (`{ text: string; link: string }`, default `null`) to the props at `:197-238`. On desktop render a `BrLink` with class `product-sticky-bar__test-ride-link` after the primary CTA (`:108-126`) inside `__right-container`. On a phone render the same link in place of the product name (`:14-16`) when `testRideCta` is set. No `@link-click` on either link. | `primaryCta`, `secondaryCta`, `trackClickEvent` (`:261-263`), the scroll listener (`:270-291`), the menu buttons and their `aria-label`s (`:18-55`). |
| `components/brompton/molecules/ProductStickyBar/ProductStickyBar.scss` | Style `__test-ride-link` for both widths inside the fixed bar height (`:8`, `:16`). | Existing secondary-button `margin-left:auto` (`:129-131`). |
| `components/brompton/molecules/ProductStickyBar/ProductStickyBar.spec.ts` | Add the cases in section 9. | All 20 existing tests (`:79`-`:259`). |
| `tests/unit/composables/useProduct/helpers.spec.ts` | Add a `describe('getTestRideLink')` block with the cases in section 9, mocking BS-3802's module only if its real matcher is not yet merged. | Every existing `describe` block. |

### Create (if any)
None. The helper is a new export in an existing `helpers/index.ts`, and its tests join the existing `helpers.spec.ts`.

### Leave these files unchanged
`composables/useStoreFinder/index.ts`, `composables/useStoreFinder/helpers/index.ts`, `composables/useGTM/events/index.ts`, `nuxt.config.js`, `lang/en.js`, `components/brompton/atoms/BrLink/BrLink.vue`.

### Key contracts (interfaces, `ssrRef` keys, env mappings)
- `findCustomField(product, name)` — `composables/useProduct/helpers/index.ts:220-225`
- `ATTRIBUTE_META_CONFIG` — `composables/useStoreFinder/types/index.ts:39-53` (nine line labels plus two service entries; the matcher returns line keys only)
- `CTA` type — `ProductStickyBar.vue:192`
- `BrLink` internal-link check — `BrLink.vue:43` (a string starting with `/` uses `nuxt-link`)
- `sf_results` — not written by this story
- Consumed: `BS-3802#C1` (`matchModelLineFromText` and the `model` query), `BS-3812#C2` (no `testRideFormConfig` label field, so the text is code text here)

Proposed helper (`composables/useProduct/helpers/index.ts`):

```ts
import { matchModelLineFromText } from '~/composables/useTestRideModel/modelInterest';
import { ATTRIBUTE_META_CONFIG } from '~/composables/useStoreFinder/types';

export const getTestRideLink = (
  texts: { category?: string; name?: string; brandText?: string },
  isBike: boolean
): string | null => {
  const fromCategory = matchModelLineFromText(texts.category ?? '');
  const line = fromCategory ?? (isBike
    ? matchModelLineFromText(texts.name ?? '') ?? matchModelLineFromText(texts.brandText ?? '')
    : null);
  if (!line && !isBike) return null;
  if (!line) return '/find-a-store/test-ride';
  const label = ATTRIBUTE_META_CONFIG[line as keyof typeof ATTRIBUTE_META_CONFIG].label;
  return `/find-a-store/test-ride?model=${encodeURIComponent(label)}`;
};
```

Proposed page wiring (`pages/Product/Product.vue`, after line 802):

```ts
const TEST_RIDE_CTA_TEXT = 'Test ride a Brompton'; // BS-3812#C2: no CMS field for this label yet
const isBikeProduct = computed(() => Boolean(getProductParentCategory(product.value)?.slug?.includes('bikes')));
const testRideLink = computed(() => getTestRideLink({
  category: findCustomField(product.value, customFieldsMapper.category)?.value,
  name: product.value?.name,
  brandText: brandText.value
}, isBikeProduct.value));
const testRideCta = computed(() => (
  testRideLink.value ? { text: TEST_RIDE_CTA_TEXT, link: testRideLink.value } : null
));
```

Proposed page template (`pages/Product/Product.vue`, between lines 382 and 383):

```vue
<BrLink
  v-if="testRideCta"
  class="button button--secondary product__test-ride-link"
  :link="testRideCta.link"
>
  {{ testRideCta.text }}
</BrLink>
```

### Cross-story contracts

| ID | Provides | Consumers | Contract |
| :--- | :--- | :--- | :--- |
| C1 | The bike-page test ride links: a `BrLink` with class `product__test-ride-link` in `pages/Product/Product.vue` and a `BrLink` with class `product-sticky-bar__test-ride-link` in `ProductStickyBar.vue`, both fed by the `testRideCta` computed (`{ text, link }` or `null`) | BS-3813 | Both links render only when `testRideCta` is not null and carry no `@link-click` handler, so the analytics story adds the handler on each. There is no test ride block on the bike page, so no element exists for a `pdp_block` source. The links never push `store_finder_click` or `pdp_stickybar_click`. |

---

## 5. Technical Blockers & Story Dependencies
| Item | Status | Impact |
| :--- | :--- | :--- |
| BS-3801#C2 route `/find-a-store/test-ride` | Open (unshipped, `READY_TO_IMPLEMENT`) | Without it the link lands on the catch-all `pages/_.vue` (`nuxt.config.js:230-234`). Merge after BS-3801. |
| BS-3802#C1 `matchModelLineFromText` | Open (unshipped) | The helper does not compile without it. Merge after BS-3802. |
| BS-3812#C2 no CTA label field | Settled 22 Nov 2026, row reworded 3 Dec 2026 (sheet v1.9 puts labels in a Bloomreach Engage weblayer; still no `testRideFormConfig` field, so the code text stands; weblayer question pending in `grill-log.md` P1) | Bloomreach has no `testRideFormConfig` property for the label, so "Test ride a Brompton" stays code text in this story and it no longer waits for BS-3812. When a field appears, BS-3812's row names it and this story wires it by the house pattern. |
| Category custom field key | Assumption | No mock or mapper holds a field named `Category`. The spec assumes the BigCommerce key is exactly `Category`. Before coding, the developer reads one live bike's `custom_fields` and corrects the mapper value if the key differs. If no bike has it, the name and `BRAND__Text` fallback still gives the line, so the link still works. |
| Phone sticky bar layout | Assumption | The phone bar is one fixed-height flex row holding the logo, the name, and the secondary button (`ProductStickyBar.scss:8`, `:16`, `:129-131`). The spec swaps the product name for the test ride link on a phone so the height stays the same; the name is already in the page heading. David Tidy can ask for a different layout at story review. |
| BS-3813 `pdp_link` event | Does not block | BS-3813 wires its click handler on the C1 links later. Its spec still lists a `pdp_block` source from this story, and the C1 row flags that sibling. |
| Randem availability API (David Tidy, 21 Oct 2026) | Not in scope | No API exists. The links show in every market (BS-3799 decision). |

---

## 6. Blast Radius & 11 Storefronts
- **Shared callers**: `ProductStickyBar` is mounted only from `Product.vue:5-34`, so the new optional prop affects no other caller. `customFieldsMapper` is also read by `ProductCard.vue:105,125-144` and `SearchProductCard.vue:96,116-134`; an added key changes neither. `findCustomField` is called only from `Product.vue:798-812`. The `product__store-finder-cta` class appears only at `Product.vue:288`, `:353`, and `Product.scss:352-367`.
- **Locking tests**: `ProductStickyBar.spec.ts` has 20 tests. The scroll test at `:146-156` finds `[aria-label="Product details"]`, and the CTA tests select `.product-sticky-bar__primary-button` and `.product-sticky-bar__secondary-button` (`:193`, `:234`, `:264`), so the new link uses neither that label nor those classes. `tests/unit/composables/useProduct/helpers.spec.ts` keeps its existing blocks. `Product.vue` has no spec and the repository has no snapshot tests.
- **11 storefronts**: Belgium, France, Germany, Global, Italy, Japan, Netherlands, Singapore, Spain, United Kingdom, and United States (`types/storefront/index.ts`).
  - Every storefront shows the link on bike pages with the same path, because URLs carry no market prefix. The text is the same English code text "Test ride a Brompton" in every market, because no Bloomreach label field exists (BS-3812#C2). The purchase area differs by market only in which branch renders: the out-of-stock store link depends on the per-market category metafield (`Product.vue:889-893`), and the payment-widget order and JobRad (in practice Germany) come from channel metafields (`:879-886`). The new link sits after all of them, so its position is the same in every branch. Global has commerce switched off, and the link still renders there because the bike check reads categories, not cart state.
- **Env mapping trap**: None added. `NUXT_ENV_STORE_FINDER_ENABLED` is read only by `nuxt.config.js:238` at build time.

---

## 7. CMS / Env / Config Dependencies
| Dependency | Owner action | Fallback if missing |
| :--- | :--- | :--- |
| BigCommerce `Category` custom field on bike products | Merchandising keeps the line name in it (Product decision, 21 Oct 2026) | Name, then `BRAND__Text`; a bike with no match opens the form on Any model. |
| Bloomreach label field for the link | None exists (BS-3812#C2) | Code text "Test ride a Brompton" in `Product.vue`. |
| `NUXT_ENV_STORE_FINDER_ENABLED` | Unchanged | The link shares the same build dependency as Find your nearest store. |

---

## 8. Security / PII / GDPR
- **PII touched?** No. The helper reads product custom fields and the product name.
- **GTM / analytics**: No new `dataLayer` push. The links carry no `@link-click`, so neither `store_finder_click` nor `pdp_stickybar_click` fires on them. BS-3813's `buildTestRideCtaClickEvent` (`composables/useGTM/events/index.ts:312-320`) carries no PII when that story wires it.
- **Cookies / consent**: None. The product page asks for no location.
- **Secrets**: None. No new endpoint or environment variable.

---

## 9. Verifier Loop, Locking Tests & QA Smoke Plan

### Red-Green Verifier Loop (`/implement-ticket`)
1. **Baseline Green**: `yarn jest components/brompton/molecules/ProductStickyBar tests/unit/composables/useProduct` on the branch with BS-3801 and BS-3802 merged.
2. **Red**: Add one case at a time from the table below and confirm it fails.
3. **Green**: Implement the minimal change until tests and linters pass.
4. **Regression**: Re-run the 20 sticky-bar tests, `helpers.spec.ts`, `ProductCard.spec.ts`, and `SearchProductCard.spec.ts`.

### Unit test cases to add or update

| Spec file | Scenario and exact input | Oracle | Target mutant killed |
| :--- | :--- | :--- | :--- |
| `tests/unit/composables/useProduct/helpers.spec.ts` | `getTestRideLink({ category: 'C Line' }, false)` | `'/find-a-store/test-ride?model=C%20Line'` (AC4: Category is the source and pre-selects C Line) | Dropping the `fromCategory` lookup. |
| `tests/unit/composables/useProduct/helpers.spec.ts` | `getTestRideLink({ category: 'Electric P Line', name: 'Mocked C Line Explore' }, true)` | `'/find-a-store/test-ride?model=Electric%20P%20Line'` (Category wins) | Swapping the order so the name is tried first. |
| `tests/unit/composables/useProduct/helpers.spec.ts` | `getTestRideLink({ name: 'Mocked C Line Explore' }, true)` | `'/find-a-store/test-ride?model=C%20Line'` (approved fallback when Category is absent) | Removing the name fallback. |
| `tests/unit/composables/useProduct/helpers.spec.ts` | `getTestRideLink({ name: 'Brompton folding bike', brandText: 'P LINE' }, true)` | `'/find-a-store/test-ride?model=P%20Line'` | Removing the `brandText` fallback. |
| `tests/unit/composables/useProduct/helpers.spec.ts` | `getTestRideLink({ category: 'Accessories', name: 'C Line front bag' }, false)` | `null` (accessories get no link) | Removing the `isBike ?` gate on the name fallback. |
| `tests/unit/composables/useProduct/helpers.spec.ts` | `getTestRideLink({ name: 'Renewed bike' }, true)` | `'/find-a-store/test-ride'` (form opens on Any model) | Returning `null` for every unmatched product. |
| `components/brompton/molecules/ProductStickyBar/ProductStickyBar.spec.ts` | Mount with `testRideCta: { text: 'Test ride a Brompton', link: '/find-a-store/test-ride?model=C%20Line' }` | `.product-sticky-bar__test-ride-link` renders as `a` with that `href` and text (AC2) | Removing the `v-if="testRideCta"` link or the `:link` binding. |
| `components/brompton/molecules/ProductStickyBar/ProductStickyBar.spec.ts` | Mount with the default props (`testRideCta` absent) | No `.product-sticky-bar__test-ride-link`, and `.product-sticky-bar__name` renders | Rendering the link without the `v-if`. |
| `components/brompton/molecules/ProductStickyBar/ProductStickyBar.spec.ts` | Mount with the `testRideCta` above | `.product-sticky-bar__name` does not render (Assumption: the link replaces the name on a phone) | Dropping the `v-else` on the name. |
| `components/brompton/molecules/ProductStickyBar/ProductStickyBar.spec.ts` | Mount with the `testRideCta` above and click the link | `dataLayerPush` is not called (no new event in this story) | Adding `@link-click="trackClickEvent(...)"` to the new link. |

### QA smoke (human)
- [ ] Happy path: on a C Line bike page, the "Test ride a Brompton" link sits below the payment widgets. Clicking it opens `/find-a-store/test-ride?model=C%20Line` with C Line pre-selected.
- [ ] Negative / edge: an out-of-stock bike with the store-finder treatment, a back-in-stock bike, and a subscription bike each show the link under their purchase actions. An accessory shows no link.
- [ ] Sticky bar: scroll past the store link at 1440px and at 375px. Desktop shows the link beside the primary button. A phone shows the link in place of the product name and the bar height does not change.
- [ ] Untouched regression: Find your nearest store still opens `/find-a-store` and pushes `store_finder_click`. The sticky bar still appears at the same scroll point.

### Postman (if API/payload changes)
- Not applicable. No endpoint or payload changes.

---

## How to Defend This in Refinement
- **Why this approach**: The product page already holds the product data from its server render. One pure helper turns the Category field into a line and a URL, and one link after the payment widgets covers every purchase branch without touching the existing chain or the sticky bar's scroll trigger.
- **Alternatives rejected**: Asitha's analysis searched shops from the product page with *useStoreFinder*. That would run the default-city search and overwrite the list Find a Store shows, and with the market hide removed there is nothing for it to decide. A link in each purchase branch would mean three copies and a broken `v-if` chain, so one element after the widgets replaces them. A fourth item in the phone sticky bar would overflow its fixed height, so the link takes the name's place there.
- **Invariants protected**: The product page writes no `sf_results` (§2.1). The sticky bar's trigger stays the first store link (§2.2). URLs stay prefix-free (§2.5). No PII and no new analytics event (§2.7).
