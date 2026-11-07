<!--
Dashboard parser contract: do not rename or renumber these headings or reorder these fences:
- `## 1.` (everything above it is the preamble), `## 2.`, `## 3.`, `## 4.`, and an optional `## 5.` for trailing sections
- `### 2.1`, `### 2.2`, `### 2.3` inside section 2
- `N. **Q:` question lines and the `- **Your Answer**:` prefix inside `### 2.3`
- The section 3 matrix: a header row, a separator row, then rows of at least 7 `|` cells with `GREEN` or `RED` in the Status cell
- `### Bucket A`, `### Bucket B`, `### Bucket C`, in this order, inside section 4, each holding `- ` bullets (a lone `- None` bullet counts as zero)
-->
# BS-3622: Change Storefront selector (Colleague Refinement Brief)

> **🎯 Model Fit**: `Tier Standard` | **Operating Mode**: `Scout (Read-Only Product Code & Jira)`
> **Status**: `BLOCKED_ON_PO` (2 GREEN / 1 RED Requirements)
> **Jira**: [`BS-3622`](https://brompton.atlassian.net/browse/BS-3622) | **Parent Epic**: none on the ticket
> **Verified Codebase**: `brompton-vsf` branch `spike/node-22.23.4-vsf` @ `724f0182`, equal to `origin/dev` @ `724f0182` (`2026-10-27`). The selector files last changed on `2024-05-24` (`f1bfafac`) and `assets/storefronts/index.ts` on `2024-02-01` (`0c3f0f53`), so nothing has drifted.

> **Process note**: Jira now shows BS-3622 as `50. PR Issued/Code Review` (since 4 Nov 2026), 4 SP, Dev Total SPs 2.5, with a Technical Analysis written on 15 Sep 2026. This brief is a late refinement pass. The one open point below has been open since Asitha's comment of 15 Sep 2026. On 4 Nov 2026 Asitha stopped waiting and built the list below without Global, so the open question now decides whether the pull request needs a Global row added.

---

## 1. Plain-English Colleague Walkthrough

### 1.1 What the Ticket Asks For (Customer & Business Goal)
Today a visitor who clicks the small flag in the header gets a full-screen takeover listing 63 countries. Most of those countries just send the visitor to the Global site. David Tidy wants this replaced for legal reasons by a small dropdown that lists only the storefronts Brompton actually sells through. A downward arrow beside the flag shows that the flag is clickable. Choosing a row takes the visitor to that country's storefront. The v2 mockups (uploaded 9 Sep 2026, arrow on the right of the flag) are the visual reference.

The story never says which storefronts count as "active". That is the only real gap.

### 1.2 How the Website Works Today (Codebase Reality)
The header renders `CountrySelector` (`Header.vue:38`). The component shows a flag button named after the current storefront, for example `/icons/flags/germany.webp`. Clicking the button calls `toggleCountrySelectorModal` from `useUiState` and sends a GTM header click event. The list itself sits inside a Storefront UI `SfBottomModal`, which is the full-screen takeover on desktop (`--bottom-modal-height: 100vh`). A `watch` adds or removes the `no-scroll` class on `<body>` to freeze the page behind the modal.

The rows come from a hardcoded array in `assets/storefronts/index.ts`. It holds 63 entries. Each row links to `https://<code>.brompton.com/`. A `customFlags` array makes Hong Kong, Macao and Taiwan draw a circled text badge instead of an SVG flag.

Only 11 storefronts exist as real channels in the code (`types/storefront/index.ts:1-12`): Belgium, France, Germany, Global, Italy, Japan, Netherlands, Singapore, Spain, United Kingdom and United States. Global is configured with `eCommDisabled: true` (`storefronts.config.ts:184`), so it is a brochure site and has no shop. The array has no Global row at all. Gibraltar, Guernsey, Jersey and the UK share the `www` host.

```mermaid
flowchart LR
    A["Header.vue renders CountrySelector"] --> B["Flag button click"]
    B --> C["useUiState.toggleCountrySelectorModal"]
    C --> D["SfBottomModal full screen"]
    D --> E["63 rows from assets/storefronts/index.ts"]
    E --> F["Anchor to https://code.brompton.com/"]
```

#### Key Existing Code Snippets
```vue
// brompton-vsf/components/brompton/organisms/CountrySelector/CountrySelector.vue:16-30
<SfBottomModal
  class="country-selector-modal"
  :is-open="isCountrySelectorModalOpen"
  @click:close="toggleCountrySelectorModal"
>
  ...
  <a
    v-for="storefront in availableStorefronts"
    :key="storefront.iso"
    :href="`https://${storefront.code}.brompton.com/`"
  >
```

```typescript
// brompton-vsf/composables/useUiState/index.ts:79-84
const isCountrySelectorModalOpen = computed(() => state.isCountrySelectorModalOpen);
const toggleCountrySelectorModal = () => {
  if (state.isMobileMenuOpen) toggleMobileMenu();
  if (state.isSearchDropdownOpen) hideSearchDropdown();
  state.isCountrySelectorModalOpen = !state.isCountrySelectorModalOpen;
};
```

---

## 2. How to Defend This in Refinement

### 2.1 Your 30-Second Pitch to the Team
- **Point 1 (What already exists)**: The flag button, the open/close state in `useUiState`, the row markup, the link pattern, and 62 SVG flags already exist. Only the container changes from a modal to a dropdown.
- **Point 2 (What we are changing surgically)**: Swap `SfBottomModal` for a positioned panel in `CountrySelector.vue`, add the arrow, drop the `watch` and `customFlags`, and shrink `availableStorefronts`. Everything else stays.
- **Point 3 (What is blocked or needs PO confirmation)**: Product must confirm the list. The code has 11 storefronts, but Global has no shop and no row today. Asitha asked on 15 Sep 2026 and David Tidy has not replied. On 4 Nov 2026 Asitha went ahead with the 10 shopping storefronts and no Global row.

### 2.2 Why This Design Is the Simplest Surgical Path (Ponytail Ladder)
- **What we reuse**: `useUiState.toggleCountrySelectorModal`, the existing GTM click event, the existing anchors and flag SVGs, and the `v-click-outside` directive already used in `Header.vue:2`.
- **Alternative we rejected & why**: Deriving the list from `storefronts.config.ts`. That file is keyed by environment hosts and has no display label, subdomain code or ISO code, so it would need new fields for no gain. A trimmed hardcoded array is smaller.
- **System invariants protected**: The 11-storefront rule (every change must make sense on all 11 markets), and the `useUiState` guard that closes the mobile menu and search when the selector opens.

### 2.3 Likely Questions in Refinement & Your Ready Answers
1. **Q: *"Which countries stay in the list?"***
   - **Your Answer**: *"The code has 11 storefronts. I have asked Product whether Global belongs in the list. The developer's pull request currently ships the 10 shopping storefronts with no Global row. Unless Product says otherwise, a visitor on the Global site has no way back to it from the dropdown, so the answer decides whether the pull request needs one more row."*
2. **Q: *"Do the e2e tests break?"***
   - **Your Answer**: *"The Jest spec asserts one row per array entry and the circled badges for Hong Kong, Macao and Taiwan, so the badge test goes. The Playwright test `country-selector.spec.ts` is already `test.skip`, but its page objects look for the modal title and need an update when the test is revived."*
3. **Q: *"Does the dropdown work on mobile and with the menu open?"***
   - **Your Answer**: *"Opening it already closes the mobile menu and search through `useUiState`. The ticket allows the list to scroll only on very small phones, so use a max-height with overflow instead of a fixed height."*

---

## 3. Requirements Feasibility & Blast-Radius Matrix

> **Epistemic Separation Rule**:
> - **Requested Behavior (Literal AC)**: Exact story wording.
> - **Current Codebase Reality**: Verified behavior at `724f0182`.
> - **Working Fallback / Colleague Recommendation**: Provisional engineering approach until Product confirms.

| # | Requested Behavior (Literal AC) | Current Codebase Reality | Technical Feasibility | Blast Radius & Shared Callers | Working Fallback / Recommendation | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **AC1** | "When they view the header they can see a flag with a downward facing arrow beside it" (v2 mockup: arrow on the right) | Flag only, no arrow (`CountrySelector.vue:3-14`) | Add an icon inside the existing `SfButton`; the button is fixed at `--brom-spacer-base` width in `CountrySelector.scss`, so widen it | `Header.vue:38` only; header spacing on all 11 storefronts and the mobile header | Add the arrow to the right of the flag and widen the button | `GREEN` |
| **AC2** | "a finite list of only the current storefronts that are available with their name and flag", not scrolling unless a small mobile screen needs it | 63-entry array inside a full-screen modal (`assets/storefronts/index.ts`) | Easy once the list is known; 62 SVG flags exist under `icons/storefronts`, none named for Global | `availableStorefronts` is imported only by `CountrySelector.vue` and its spec; no other caller found | Show Belgium, France, Germany, Italy, Japan, Netherlands, Singapore, Spain, United Kingdom and United States (the list Asitha chose on 4 Nov 2026). Add a Global row only if Product asks for one | `RED` |
| **AC3** | "When they click the flag or country name in the drop down then they are taken to that country specific storefront" | Each row is an anchor to `https://<code>.brompton.com/` (UK uses `www`) | Already works; keep the anchors | Link hosts must still match live channel hosts, including the UK `www` host | Keep the existing `code` values for the kept rows | `GREEN` |

---

## 4. 3-Bucket Scenario Triage Summary

### Bucket A: Straightforward & Settled
- **Sync 7 Nov 2026 (Jira comments of 4 Nov)**: Asitha Navaratne, the developer and not the Product Owner, wrote that he is proceeding with the current active channels: UK, US, Singapore, France, Germany, Italy, Spain, Netherlands, Belgium and Japan. That is the ten shopping storefronts and leaves out Global. Kamil Stepien said a pull request would follow within minutes, and the ticket moved to `50. PR Issued/Code Review`. David Tidy has not replied, so this is a developer assumption and the Global row stays `RED`.
- **Arrow position**: The Technical Analysis says "beside" and the 9 Sep 2026 10:12 comment says V2 mockups put the arrow on the right, so use the right.
- **Blue hover highlight**: Only the Technical Analysis (15 Sep 2026) and the story proposal text mention it, so treat it as a styling detail for the mockup. It is not a question for Product.
- **Remove Hong Kong, Macao and Taiwan badges**: The Technical Analysis (15 Sep 2026) says these are not storefronts, and none of the 11 channels covers them (`types/storefront/index.ts`).
- **Replace the modal, remove the `watch`**: Technical Analysis (15 Sep 2026) and the code agree; a dropdown does not need to freeze body scroll.
- **Dropdown stays hidden until the flag is clicked**: AC2 and the Technical Analysis agree.

### Bucket B: Technical Feasibility Mismatches (Escalated in `po-questions.md`)
- **Which storefronts are "active"**: The story assumes a known list. The code holds 11 real storefronts, Global among them with the shop switched off, and no Global row exists in the current array. Fallback: the 10 shopping storefronts Asitha listed on 4 Nov 2026, with a Global row added only if Product confirms.

### Bucket C: True Business / Customer Contradictions (Escalated in `po-questions.md`)
- **None**: The AC and the Technical Analysis do not conflict. The list is a gap, not a contradiction.

---

## 5. Internal Notes (Fail Loud)

- **Mockups not inspected**: The two v2 JPEGs are Jira attachments behind login. I did not view them, so the arrow position, row spacing and highlight colour come from comments only. Check them before building.
- **Global row needs an icon and a link**: `static/icons/storefronts/` has no `global.svg`, and `/icons/flags/global.webp` exists only for the header button. The Global host is an environment variable (`GLOBAL_PUBLIC_CHANNEL_HOST`), not a literal, so the link target must be confirmed with the team.
- **Typo to fix while editing**: `New Zeland` in `assets/storefronts/index.ts` disappears with the trim.
- **Locking tests**: `CountrySelector.spec.ts` (row count, Hong Kong, Macao and Taiwan badge test) and `e2e/helpers/page-objects/country-selector.ts` (modal title locator).
