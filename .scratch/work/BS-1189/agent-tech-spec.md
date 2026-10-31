# `BS-1189` — 9-Point AI-Agent Technical Spec (`agent-tech-spec.md`)

> **Audience**: AI agents (`/implement-ticket`, `/senior-review`) and developers who need exact file paths, line ranges, interfaces, and Red-Green verifier steps.
> **Not for Jira paste**: The Jira field copy lives in `jira-tech-analysis.md` (one section per system or file, with "Currently ..., so ..." pairs and modal change bullets).
> **Model Fit**: Tier Standard. Single repository, no checkout state machine, no payment code.

---

## 1. Executive Summary
- **Ticket**: `BS-1189` — `Checkout Performance: Add high fetch priority to logo`
- **Target Repository**: `brompton-cornerstone`
- **Verified Against**: branch `dev` @ commit `50f418e12f79cf0da73579dc8670d25169745761` (local `HEAD` equals `origin/dev` after `git fetch --all --prune` on 29 October 2026)
- **Dev Total SPs**: `1.0` · **Complexity Tier**: `S`
- **Specification Basis**: Working Fallback approved by the developer on 29 October 2026. The Jira acceptance criterion still reads "the LCP is under 2.5s".
- **One-sentence outcome**: The browser downloads the checkout header logo at High priority, and the story records a measured before-and-after Largest Contentful Paint (LCP, the time until the largest item in the first screen has painted) on the dev store.

---

## 2. System Invariants & Cross-System Contracts

1. **BigCommerce owns the logo file and its URL.** BigCommerce, the hosted commerce platform that renders checkout, passes the logo URL to the theme as `checkout.header_image`. The theme only decides how the `<img>` tag is written, so this story changes markup and never the asset.
   - Evidence: `brompton-cornerstone` @ `50f418e1` — `templates/pages/checkout.html:58-59`
2. **Stores without a header image keep the text logo.** The `{{ else }}` branch prints the store name in `span.header-logo-text`, and it must still render.
   - Evidence: `brompton-cornerstone` @ `50f418e1` — `templates/pages/checkout.html:60-62`
3. **The checkout head is partly platform-injected.** `{{{ checkout.checkout_head }}}` and `{{{ head.scripts }}}` carry BigCommerce Script Manager entries and checkout scripts that the repository cannot see, and Google Tag Manager loads from the layout head. Their cost to LCP is outside this story.
   - Evidence: `brompton-cornerstone` @ `50f418e1` — `templates/pages/checkout.html:3,48`, `templates/layout/checkout.html:4-11`
4. **No theme code addresses the logo.** A repository-wide `git grep` for `logoImage`, `checkoutHeader-logo`, and `fetchpriority` at `origin/dev` returns only `templates/pages/checkout.html:59`, so adding an attribute cannot break a selector.
   - Evidence: `brompton-cornerstone` @ `50f418e1` — `git grep -nE "logoImage|checkoutHeader-logo|fetchpriority|fetchPriority" origin/dev`
5. **A merge deploys the theme.** A push to `dev`, `stage`, or `main` runs `npx grunt check`, `npx stencil bundle`, and `stencil push -a -d -c 1` against that environment's store, which is how the "after" runs reach the dev store without a browser override.
   - Evidence: `brompton-cornerstone` @ `50f418e1` — `.github/workflows/pull_request_push_bigcommerce.yml:11-17,88-100`

---

## 3. Implementation Approach (Ponytail Minimalism Ladder)

| Rung | Finding |
| :--- | :--- |
| 1. History & Sibling Check | The Story Description (1 July 2025) and the Technical Analysis expanded by a teammate on 1 September 2026 both point at the checkout header logo. The measured-improvement acceptance was settled on 29 October 2026 (`brief.md` §5, `po-questions.md` resolved record). |
| 2. Wiki → Graph → Code | `.wiki/architecture/brompton-cornerstone.md` records the BS-1189 boundary at `25dff781`. The cited lines are unchanged at `50f418e1` and were re-read in `templates/pages/checkout.html:52-66`. Graphify does not see Stencil Handlebars templates, so the file was opened directly. |
| 3. Existing Composable / Service | None applies. No theme JavaScript touches the logo (§2 item 4). |
| 4. Platform Native | The HTML attribute `fetchpriority="high"` is the browser's own priority hint. Browsers that do not know it ignore it. |
| 5. Installed Package | Jest 27 with `jsdom` (`package.json`, `jest.config.js`) can parse the template as HTML for a temporary Red/Green check. No package is added. |
| 6. Minimal Extension | One attribute on line 59, plus one temporary spec file that is deleted before handover. |
| 7. New Logic (only if needed) | Not needed. |

**Chosen approach**: The browser finds the logo while parsing the checkout HTML, but it queues the image at Medium priority behind scripts and stylesheets. Adding `fetchpriority="high"` to that tag tells the browser to start the download earlier. In the 29 October Lighthouse comparison the logo request rose from Medium to High and finished about 180 ms sooner, while LCP moved only 8 ms in the simulated mobile result, because render-blocking scripts and styles still hold back the first paint (`lcp-measurement-plan.md` §5.1). The customer sees the same logo, and the story is accepted on the measured difference.

---

## 4. Exact Files to Modify & Create

### Modify
| File | Change | Preserve |
| :--- | :--- | :--- |
| `templates/pages/checkout.html` | Add `fetchpriority="high"` to the `<img id="logoImage">` tag on line 59. | `alt`, `class`, `id`, and `src` on line 59, the text logo branch on lines 60-62, and the head partial on lines 1-50. |

### Create (temporary, deleted after verification)
| File | Purpose |
| :--- | :--- |
| `assets/js/test-unit/theme/checkout-header-logo.spec.js` | Scaffold for the Red and Green steps only. It reads the checkout template into the Jest DOM and checks the attribute. On 30 October 2026 the developer decided a permanent test of one attribute is low value, so this file is deleted once Green, the mutation check, and the regression run have passed. It is not part of the final diff. ESLint skips `*.spec.js` (`grunt/eslint.js`), so only Jest runs it. |

Current code at `50f418e1`:

```html
                {{#if checkout.header_image}}
                    <img alt="{{settings.store_logo.title}}" class="checkoutHeader-logo" id="logoImage" src="{{ checkout.header_image }}"/>
                {{ else }}
                    <span class="header-logo-text">{{settings.store_logo.title}}</span>
                {{/if}}
```

Proposed line 59:

```html
                    <img alt="{{settings.store_logo.title}}" class="checkoutHeader-logo" id="logoImage" fetchpriority="high" src="{{ checkout.header_image }}"/>
```

Proposed temporary logo spec (one case: the text logo case passes before the edit, so it can never be a Red step):

```javascript
import fs from 'fs';
import path from 'path';

const templatePath = path.resolve(__dirname, '../../../../templates/pages/checkout.html');

function parseCheckoutTemplate() {
    const container = document.createElement('div');
    container.innerHTML = fs.readFileSync(templatePath, 'utf8');

    return container;
}

describe('Checkout header logo', () => {
    it('asks the browser to fetch the checkout logo with high priority', () => {
        const logo = parseCheckoutTemplate().querySelector('img#logoImage');

        expect(logo.getAttribute('fetchpriority')).toBe('high');
    });
});
```

### Key contracts (interfaces, `ssrRef` keys, env mappings)
- `checkout.header_image` — BigCommerce checkout context value, read at `templates/pages/checkout.html:58-59`
- `settings.store_logo.title` — store name used for `alt` and the text logo, `templates/pages/checkout.html:59,61`
- `check` Grunt alias = `eslint`, `run:jest`, `stylelint` — `grunt/aliases.yml`

---

## 5. Technical Blockers & Story Dependencies
| Item | Status | Impact |
| :--- | :--- | :--- |
| Acceptance criterion "LCP is under 2.5s" | Resolved by Working Fallback (29 October 2026) | The story ships on a measured before-and-after result. The Jira wording still needs a human edit, because agents cannot edit Jira. |
| Local `node_modules` in `brompton-cornerstone` | Open (environment) | Not installed in this workspace, so `npm ci` has to run before `npx jest` or `npx grunt check` can prove the Red and Green steps. |
| Jira drift check on 29 October 2026 | Not run | The dashboard check failed because its Cursor CLI has no Atlassian login, and this session's Atlassian connection was not granted the Brompton site. The brief's Jira read from earlier the same day is the latest. |
| Sibling stories | N/A | `manifest.dependsOn` is empty. |

---

## 6. Blast Radius & 11 Storefronts
- **Shared callers**: None. `templates/pages/checkout.html` is the checkout page template only, and the storefront header logo uses `templates/components/common/store-logo.html` instead. No JavaScript or SCSS selects `#logoImage` or `.checkoutHeader-logo` (§2 item 4).
- **Locking tests**: No existing test covers this template, and none is added permanently. The temporary spec proves Red and Green, then is deleted. The attribute and the text logo branch are then protected by code review and the dev-store check of the rendered HTML.
- **11 storefronts**: The 11 storefront list lives in `brompton-vsf` and does not apply to this Stencil theme. Every BigCommerce channel on a store renders checkout through this one template. Channels with a header image get the hint, and a channel without one keeps the text logo exactly as today. The channel list itself was not checked in this repository.
- **Env mapping trap**: None. No `NUXT_ENV_*` value or theme setting is read.

---

## 7. CMS / Env / Config Dependencies
| Dependency | Owner action | Fallback if missing |
| :--- | :--- | :--- |
| BigCommerce checkout header image | None. The image already exists on each environment's store. | The text logo renders, and the hint has nothing to apply to. |
| Dev store guest checkout for the measurement | The developer runs a guest checkout with a work email and one low-cost item, as `lcp-measurement-plan.md` §2 describes. | Use the stage store for both variants. Do not compare runs across different stores. |

---

## 8. Security / PII / GDPR
- **PII touched?** No. The change adds a markup attribute. The measurement uses the developer's own work email at the guest step and stops before shipping, billing, and payment.
- **GTM / analytics**: No `dataLayer` event is added or changed. The Google Tag Manager snippet in `templates/layout/checkout.html:4-11` is untouched.
- **Cookies / consent**: N/A.
- **Secrets**: None. No credential reaches the client bundle.

---

## 9. Verifier Loop, Locking Tests & QA Smoke Plan

### Red-Green Verifier Loop (`/implement-ticket`)
1. **Baseline Green**: In `brompton-cornerstone`, run `npm ci`, then `npx grunt check`. It must pass before any edit.
2. **Red**: Add the temporary logo spec and run `npx jest assets/js/test-unit/theme/checkout-header-logo.spec.js`. The case fails with `null` instead of `high`.
3. **Green**: Add the attribute on line 59. The case passes, then `npx grunt check` and `npx stencil bundle --name bundle` pass.
4. **Mutation**: Remove the attribute again and confirm the case fails, then restore it.
5. **Regression**: Re-run `npx grunt check` for the full Jest suite.
6. **Clean up**: Delete `assets/js/test-unit/theme/checkout-header-logo.spec.js`. Confirm `git status` shows only `templates/pages/checkout.html` as changed, and `npx grunt check` still passes. The spec is never committed.

### Temporary test case (deleted in step 6, not committed)

| Spec file | Scenario and exact input | Oracle | Target mutant killed |
| :--- | :--- | :--- | :--- |
| `assets/js/test-unit/theme/checkout-header-logo.spec.js` | Parse `templates/pages/checkout.html` and read `img#logoImage`. | `getAttribute('fetchpriority')` equals `high`, from the Story Description's "high fetch priority" on the checkout header logo. | Removing `fetchpriority="high"` from line 59. |

The earlier second case (`span.header-logo-text` exists) was dropped on 30 October 2026. It passes before the edit, so it proves nothing about this change, and the text logo branch is untouched.

### QA smoke (human)
- [ ] Before the merge to `dev`, record seven throttled mobile Performance runs on the dev store checkout under `lcp-measurement-plan.md` §3 conditions, and confirm the LCP element is `img#logoImage`.
- [ ] After the deploy, confirm the rendered checkout HTML shows `fetchpriority="high"` on the logo and DevTools Network shows the logo request at High priority.
- [ ] Record seven runs under the same conditions, then write both medians into `lcp-measurement-plan.md` §5.2.
- [ ] Negative / edge: if the LCP element is no longer `img#logoImage`, stop and re-refine (`lcp-measurement-plan.md` §6).
- [ ] Untouched regression: the checkout logo still links to the home page and looks the same on mobile and desktop.

### Postman (if API/payload changes)
- N/A. No API or payload changes.

---

## How to Defend This in Refinement
- **Why this approach**: The logo is already in the first HTML the browser reads, so one attribute is enough to move its download up the queue. The 29 October comparison showed that the request priority rose from Medium to High and the logo arrived sooner, and the attribute costs nothing in browsers that ignore it.
- **Alternatives rejected**: Shrinking the logo saves almost nothing, because it is a 1 KiB PNG that BigCommerce serves. A Google Fonts preconnect was left out, because the Lighthouse report found no origin worth preconnecting. Fixed `width` and `height` could distort the logo when someone changes it in the BigCommerce admin. The real LCP cost is the render delay from Google Tag Manager tags, Script Manager entries, and the fonts stylesheet, and that belongs in its own story under BS-1083.
- **Invariants protected**:
  - BigCommerce keeps owning the logo file and URL (§2 item 1).
  - Stores without a header image still show the text logo (§2 item 2).
  - Checkout scripts, the head partial, and the checkout state machine stay untouched (§2 items 3 and 4).
