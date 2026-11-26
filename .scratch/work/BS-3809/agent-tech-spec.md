# BS-3809 — 9-Point AI-Agent Technical Spec (`agent-tech-spec.md`)

> **Audience**: AI agents (`/implement-ticket`, `/senior-review`) and developers who need exact file paths, line ranges, interfaces, and Red-Green verifier steps.
> **Not for Jira paste**: The Jira field copy lives in `jira-tech-analysis.md`.
> **Model Fit**: Tier Standard (single repo, no checkout, no new SSR state).

---

## 1. Executive Summary
- **Ticket**: `BS-3809` — Minimise the sticky test ride bar
- **Target Repository**: `brompton-vsf`
- **Verified Against**: branch `dev` @ `724f0182` (`origin/dev`, equal to local `HEAD`). The brief was verified at `0a068e28`; `git diff 0a068e28 origin/dev` on `app.html`, `layouts`, `composables/useExponeaStartup`, `stores/configStore.ts`, and `StickyBanner` is empty, so the brief's citations still hold.
- **Dev Total SPs**: `2.0` · **Complexity Tier**: `M`
- **Specification Basis**: Final Agreed Requirements (4 GREEN, 0 RED). One **Assumption** on the component name, see §5.
- **One-sentence outcome**: A visitor can shrink the sticky Test ride bar from BS-3808 into a small "Test ride" tab, tap the tab to restore it, and the choice survives page changes and reloads in the same browser tab but not the next visit.

---

## 2. System Invariants & Cross-System Contracts

1. **Jira state wins over the prototype**: Home and article pages only. Category pages do not mount the bar (BS-3809 AC edit `1180126`, BS-3808 edit `1180125`).
   - Evidence: `.scratch/work/BS-3809/brief.md` §4 Bucket A.
2. **Nuxt 2 server render cannot read the browser**: `sessionStorage` does not exist during SSR, so the flag is read in `onMounted` only. The first paint after a same-tab reload can show the full bar for a moment, then collapse. This is accepted in the brief.
   - Evidence: `` `brompton-vsf` @ `724f0182` `` — no `sessionStorage` anywhere in the repo (`rg sessionStorage` returns nothing); the cart's `localStorage` at `composables/useCart/index.ts:398-407` survives the next visit and must not be copied.
3. **Chat is a script-injected control**: no Vue chat component exists. The tab must not contain, hide, or move the launcher.
   - Evidence: `` `brompton-vsf` @ `724f0182` `` — `types/index.ts:112` declares `window.embedded_svc`, and nothing reads it.
4. **Tab text is code text**: the tab shows the constant "Test ride". BS-3812 contract C7 says Bloomreach has no tab label field and this story does not call `useTestRideCopy`. When a field appears, C7 names it and this story wires it then.
   - Evidence: `.scratch/work/BS-3812/agent-tech-spec.md` Cross-story contracts row C7.
5. **No analytics here**: minimise and restore events belong to BS-3813. No `dataLayer` push, and never PII (`01-brompton-architecture.mdc` rule 7).
6. **Other sticky bars stay as they are**: the content `StickyBanner` (top, `StickyBanner.scss:1-11`) and the bike page bar are different components. The `aria-pressed` toggle at `StickyBanner.vue:23` is not the pattern for this story.

---

## 3. Implementation Approach (Ponytail Minimalism Ladder)

| Rung | Finding |
| :--- | :--- |
| 1. History & Sibling Check | Settled: AC edit `1180126` (Home or article), BS-3810 owns the 80% scroll gate, BS-3812 C7 keeps the tab text as code text, BS-3813 owns events. |
| 2. Wiki → Graph → Code | No `sessionStorage`, no `TestRide*Bar` file, no `minimis*` identifier on `dev` @ `724f0182`. The bar file will exist only after BS-3808. |
| 3. Existing Composable / Service | No copy composable is used: the tab text is the constant "Test ride" (BS-3812 C7). No storage composable exists to reuse. |
| 4. Platform Native | Browser `sessionStorage` clears when the tab closes, which is exactly "next visit shows the full bar". A real `<button>` with `aria-expanded` gives the screen-reader state. |
| 5. Installed Package | None needed. Vue i18n is already installed for the one English label. |
| 6. Minimal Extension | One boolean ref and two handlers inside the BS-3808 bar component. No new module. |
| 7. New Logic | Only the flag read/write below, with a unit test. |

**Chosen approach**: The BS-3808 bar component gets a `minimised` ref that starts `false` so server HTML and first client render agree. On mount it reads `sessionStorage`; when the key equals `1` it flips to the tab. A minimise button on the full bar sets the flag and writes `1`. The tab is a button that clears the flag and removes the key. The chat launcher is outside the component, so collapsing the bar leaves it floating where its script put it. On an article, BS-3810 still decides when the component renders at all, so a minimised visit shows the tab only after that gate opens. The next browser visit has an empty `sessionStorage` and shows the full bar.

```ts
const MINIMISED_KEY = 'testRideBarMinimised';
const minimised = ref(false);

const readMinimised = (): boolean => {
  try {
    return window.sessionStorage.getItem(MINIMISED_KEY) === '1';
  } catch {
    return false;
  }
};

const setMinimised = (value: boolean): void => {
  minimised.value = value;
  try {
    if (value) {
      window.sessionStorage.setItem(MINIMISED_KEY, '1');
    } else {
      window.sessionStorage.removeItem(MINIMISED_KEY);
    }
  } catch {
    // storage blocked: the choice lasts for this page view only
  }
};

onMounted(() => {
  minimised.value = readMinimised();
});
```

---

## 4. Exact Files to Modify & Create

> The bar file is created by BS-3808 and is not on `dev` yet. `` `components/brompton/molecules/TestRideStickyBar/TestRideStickyBar.vue` `` is a **working name**; use whatever path BS-3808 merges.

### Modify
| File | Change | Preserve |
| :--- | :--- | :--- |
| `` `components/brompton/molecules/TestRideStickyBar/TestRideStickyBar.vue` `` | Add the `minimised` ref and handlers from §3, a minimise `<button type="button" aria-expanded="true">` inside the full bar, and a `v-else` tab `<button type="button" aria-expanded="false">` with the constant "Test ride" as visible text. | The "Test ride a Brompton" link to `/find-a-store/test-ride`, BS-3808 route rules (absent on `product`, category pages, and `/find-a-store/test-ride`), the cookie banner and Geo Locator stacking, and BS-3810's scroll gate. |
| `` `components/brompton/molecules/TestRideStickyBar/TestRideStickyBar.scss` `` | Add a compact tab state and a minimise-button style, using the same fixed-bottom position and stacking level as the bar. | The full-bar layout and the offset BS-3808 adds for WCAG 2.2 SC 2.4.11. |
| `` `lang/en.js` `` | Add `"Minimise test ride": "Minimise test ride"` (flat keys, 525 lines today). | Other locale files. `i18n.config.ts` sets `fallbackLocale: 'en-GB'`, and `en.js` is the `en-GB` file (`i18n.config.ts:18,43`). |

### Create (if any)
| File | Purpose |
| :--- | :--- |
| `` `components/brompton/molecules/TestRideStickyBar/TestRideStickyBar.spec.ts` `` | Extends the spec BS-3808 creates; if none exists, create it with the cases in §9. |

### Key contracts
- `testRideBarMinimised` — `sessionStorage` key, value `'1'` only. Never `localStorage`.
- Tab text — constant "Test ride" in the component (BS-3812 C7). No `useTestRideCopy` call.
- No new `ssrRef`, no new `process.env`, no `nuxt.config.js` change.

---

## 5. Technical Blockers & Story Dependencies
| Item | Status | Impact |
| :--- | :--- | :--- |
| BS-3808 (the bar) | Open, unmerged | Hard dependency. No file to edit until it lands. |
| BS-3812 (contract C7) | Open, unmerged | Not a blocker. C7 keeps the tab text as the code constant "Test ride"; no `useTestRideCopy` call here. |
| BS-3810 (80% scroll gate on articles) | Open | Not a blocker. This story only supplies the flag. |
| BS-3813 (events) | Open | Not a blocker. No `dataLayer` push here. |
| **Assumption** | Component name `TestRideStickyBar` | If BS-3808 chooses another name, only the paths in §4 change. |
| Asitha's weblayer check | Settled | Engage can show a weblayer (`app.html:6-15`), but no Vue file calls `showWebLayer`/`reloadWebLayers` and the tab text lives in website copy. Build on the Vue bar. |

---

## 6. Blast Radius & 11 Storefronts
- **Shared callers**: the bar is mounted from `layouts/default.vue` (BS-3808) and appears on every page the route rule allows. Nothing else imports it. `lang/en.js` is read by every `$t` call; adding one key is additive.
- **Locking tests**: `StickyBanner.spec.ts` (content banner) and the bike page `ProductStickyBar` spec stay untouched. No layout test exists (`rg` on `tests`), so run the BS-3808 bar spec as the baseline.
- **11 storefronts**: Belgium, France, Germany, Global, Italy, Japan, Netherlands, Singapore, Spain, United Kingdom, and United States (`types/storefront/index.ts`).
  - Every market shares the same flag and the same button. The tab text is the same English "Test ride" constant on every market until a Bloomreach field exists. The minimise button's screen-reader name is English on every market until its translations are added, because only `lang/en.js` gains the key.
- **Env mapping trap**: none. No new `NUXT_ENV_*`.

---

## 7. CMS / Env / Config Dependencies
| Dependency | Owner action | Fallback if missing |
| :--- | :--- | :--- |
| Bloomreach tab label field | None exists (BS-3812 C7); Asitha would add one | "Test ride" constant in the component; no logger call |
| Translations of "Minimise test ride" | Translation owners, optional | English via Vue i18n fallback |

---

## 8. Security / PII / GDPR
- **PII touched?** No. The stored value is the literal `1`.
- **GTM / analytics**: no event here (BS-3813).
- **Cookies / consent**: `sessionStorage` holds a UI preference and is cleared when the tab closes. Cookiebot classification of it as strictly necessary/preference is a question for the privacy owner; the value has no identifier. Does not wait for marketing consent.
- **Secrets**: none.

---

## 9. Verifier Loop, Locking Tests & QA Smoke Plan

### Red-Green Verifier Loop (`/implement-ticket`)
1. **Baseline Green**: run the BS-3808 bar spec and `StickyBanner.spec.ts`.
2. **Red**: add the cases below, run ReadLints on the spec, then Jest; each must fail first.
3. **Green**: implement §3 until tests and linters pass.
4. **Regression**: re-run the baseline specs. The jest environment is `jsdom` (`jest.config.js:34`), so `sessionStorage` is available.

### Unit test cases to add or update

| Spec file | Scenario and exact input | Oracle | Target mutant killed |
| :--- | :--- | :--- | :--- |
| `components/brompton/molecules/TestRideStickyBar/TestRideStickyBar.spec.ts` | Mount with `sessionStorage` empty. | Full bar and its link render; no tab. | `minimised` initial value flipped to `true`. |
| same | Click the minimise button. | Tab shows "Test ride"; full bar gone; `sessionStorage.getItem('testRideBarMinimised')` is `'1'`. | Missing `setItem` in `setMinimised`. |
| same | Mount with `sessionStorage` key set to `'1'`. | Tab renders after mount; full bar absent. | Missing `readMinimised()` in `onMounted`. |
| same | Mount with key set to `'0'`. | Full bar renders. | `=== '1'` changed to a truthy check. |
| same | Minimised, click the tab. | Full bar returns; key removed. | Missing `removeItem`. |
| same | Full bar state: read the minimise button. | `aria-expanded="true"`, accessible name "Minimise test ride". | Wrong `aria-expanded` value or missing `aria-label`. |
| same | Tab state: read the tab button. | `aria-expanded="false"`, visible text equals "Test ride". | Wrong or missing tab text. |
| same | `getItem` throws `SecurityError`, then click minimise. | No exception; tab still shows for this view. | Removed `try/catch`. |
| same | Set `localStorage` key `testRideBarMinimised` to `'1'`, leave `sessionStorage` empty. | Full bar renders. | Using `localStorage` instead of `sessionStorage`. |

### QA smoke (human)
- [ ] Home page: minimise, see the tab and chat still floating; tap the tab, see the full bar.
- [ ] Minimise on Home, open an article in the same tab; the tab shows once BS-3810's scroll gate opens, and nothing shows before it.
- [ ] Reload the same tab: full bar may flash, then tab. Open a new window: full bar.
- [ ] Keyboard: Tab to the minimise button, press Enter, then focus the tab; screen reader reads expanded/collapsed.
- [ ] Untouched: category page, bike page, and `/find-a-store/test-ride` still show no bar; the top content banner is unchanged.
- [ ] Manual: with the tab showing, focused controls near the page bottom are not hidden (BS-3808 offset follows the tab height).

### Postman
- N/A. No API or payload change.

---

## How to Defend This in Refinement
- **Why this approach**: The state is one yes/no value that must forget itself at the end of the visit, which is what `sessionStorage` does. It lives in the bar so nothing else changes.
- **Alternatives rejected**: A Bloomreach Engage weblayer (not called anywhere in Vue, outside the copy file and tests); `localStorage` (would remember across visits, against the feature rule); a Pinia store (nothing else reads the flag).
- **Invariants protected**: §2.1 pages, §2.2 SSR-safe read, §2.3 chat untouched, §2.4 market copy, §2.5 no analytics here.
