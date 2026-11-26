<!--
Dashboard parser contract: do not rename or renumber these headings or reorder these fences.
-->
# `BS-1189`: Pull Request & QA Handover (`pr-and-qa-handover.md`)

> **Human-Controlled Git Rule**: Agents never run `git commit`, `git push`, or `gh pr create`. Use the copy-ready blocks below when you create your PR and hand the ticket over to QA.

---

## 1. Suggested Branch & Commit Message

```text
Branch: feature/BS-1189-checkout-logo-fetchpriority
Commit: feat(BS-1189): add fetchpriority high to checkout header logo
```

---

## 2. Copy-Ready Pull Request Description

````markdown
## Summary (BS-1189)
- **Jira Ticket**: [https://brompton.atlassian.net/browse/BS-1189](https://brompton.atlassian.net/browse/BS-1189)
- **Parent Epic**: [https://brompton.atlassian.net/browse/BS-1083](https://brompton.atlassian.net/browse/BS-1083)
- **What Changed**:
  - `templates/pages/checkout.html` line 59: the checkout header logo `<img id="logoImage">` now has `fetchpriority="high"`. Nothing else changed.
  - The text logo branch for stores with no header image is untouched.

## System Invariants & Shared Callers Verified
- [x] No theme JavaScript or SCSS selects `#logoImage` or `.checkoutHeader-logo`; the `{{ else }}` text logo branch is unchanged.
- [x] Stencil theme, so the 11 `brompton-vsf` storefronts do not apply; every channel using this template gets the hint only when it has a header image.
- [x] Zero PII or `dataLayer` changes.

## Verifier Loop Results (Unit Tests & Linters)
- [x] Baseline: full Jest run, 13 suites and 116 tests, green before the edit and after it.
- [x] Temporary spec `checkout-header-logo.spec.js`: Red (`null` instead of `high`), then Green. Removing the attribute is the Red state, so the mutant is killed. The spec was deleted before handover, as the tech spec decided.
- [x] ESLint on the `grunt/eslint.js` target passes with only `linebreak-style` switched off. `npx grunt check` as written still fails on 9800 CRLF errors from the Windows checkout (`core.autocrlf=true`), on the untouched baseline too. This change touches no JavaScript.
- [x] `stencil bundle --name bundle` (via `npx -p @bigcommerce/stencil-cli`) finished and wrote `bundle.zip`.
- [ ] Local browser smoke (Step 5b): SKIPPED (the proof is on the BigCommerce dev store checkout, which cannot run locally).
````

---

## 3. Copy-Ready Jira `@QA` Handover Comment

````markdown
### Ready for QA: BS-1189

**What was built:**
- The checkout header logo now carries `fetchpriority="high"`, so the browser downloads it earlier. The logo looks the same.

**Environment / Config / Bloomreach Dependencies:**
- None. BigCommerce still supplies the logo file. A merge to `dev` deploys the theme to the dev store.

**Local browser smoke (dev machine):**
- `SKIPPED`. The checkout runs on the BigCommerce dev store, not on a local server, so nothing on screen was checked on this machine.

**How to Test (Step-by-Step Smoke Check):**
1. **Happy Path**: After the deploy, open the dev store checkout. Confirm the rendered HTML shows `fetchpriority="high"` on `img#logoImage` and DevTools Network shows the logo request at High priority.
2. **Measurement**: Record seven throttled mobile Performance runs before and after, under the conditions in `lcp-measurement-plan.md` §3. Confirm the LCP element is `img#logoImage`, then write both medians into §5.2.
3. **Regression Check (Untouched Flows)**: The logo still links to the home page and looks the same on mobile and desktop. A channel without a header image still shows the store name as text.
4. **Note**: The Jira criterion "LCP is under 2.5s" needs a human edit to match the measured before-and-after acceptance.
````

---

## 4. Copy-Ready Staging Release PR (base `stage`)

Matches the team's earlier stage PRs (#189, #179, #176, #172): a short description, the Jira link, and a screenshot when one helps.

```text
Branch: feature/BS-1189-checkout-logo-fetchpriority-stage  (cut from origin/stage)
Cherry-pick: 8f8f586daba0e2a358149722e82b5335d0156a94
Title: [BS-1189] - Add fetchpriority high to checkout header logo - Stage
```

````markdown
### Description

This PR releases BS-1189 to stage. It adds `fetchpriority="high"` to the checkout header logo (`img#logoImage` in `templates/pages/checkout.html`), so the browser downloads the logo earlier. That logo is the checkout's Largest Contentful Paint element. The logo looks the same, and stores without a header image still show the store name as text.

It is a cherry-pick of #188, which was merged to `dev` and passed QA on the dev store. Nothing else from `dev` is included.

### JIRA

https://brompton.atlassian.net/browse/BS-1189

### Screenshot

<!-- Optional: DevTools Elements or Network panel from the dev store showing fetchpriority="high" / High priority on the logo -->
````
