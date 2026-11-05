<!--
Dashboard parser contract: do not rename or renumber these headings or reorder these fences:
- `## 1.` (the branch and commit heading), followed by its three-backtick `text` fence
- `## 2.` (the pull request description heading), whose four-backtick `markdown` fence is the first in the file
- `## 3.` (the Jira QA handover heading), whose four-backtick `markdown` fence is the second in the file
- The dashboard finds these headings by their title text, so keep the three titles below byte-exact; this comment paraphrases them on purpose
-->
# `BS-3813`: Pull Request & QA Handover (`pr-and-qa-handover.md`) — Phase 1 only

> **Human-Controlled Git Rule**: Agents never run `git commit`, `git push`, or `gh pr create`. Use the copy-ready blocks below when you create your PR and hand the ticket over to QA.

> **Scope**: Phase 1 from `jira-tech-analysis-phase1-builders.md`. Phase 2 (sticky bar, article card, PDP link, PDP block, request page pushes, bar impression guard) is not built and waits on BS-3805, BS-3807, BS-3808, BS-3809, BS-3810, BS-3811. `manifest.json` `workflowStage` stays `READY_TO_IMPLEMENT` because the story as a whole is not finished.
>
> **Codebase Reality**: branch cut from `brompton-vsf` `origin/dev` @ `81ca1423` (the analysis was written at `524ef2c5`; `dev` moved). Re-read of `composables/useGTM/events/index.ts` (`buildCtaClickEvent`), `composables/useGTM/helpers/index.ts` (end of file) and `StoreFinderDetails.vue` (`bookTestRideClickHandler`) at that SHA showed the same structure, so the plan applied unchanged.

---

## 1. Suggested Branch & Commit Message

```text
Branch: feature/BS-3813-test-ride-analytics-builders
Commit: feat(BS-3813): add test ride analytics event builders, page-type helper and store panel push
```

---

## 2. Copy-Ready Pull Request Description

````markdown
## Summary (BS-3813, Phase 1)
- **Jira Ticket**: [https://brompton.atlassian.net/browse/BS-3813](https://brompton.atlassian.net/browse/BS-3813)
- **Parent Epic**: [https://brompton.atlassian.net/browse/BS-3798](https://brompton.atlassian.net/browse/BS-3798)
- **What Changed**:
  - Four new event builders in `composables/useGTM/events/index.ts` produce the `test_ride_cta_click`, `test_ride_bar_impression`, `test_ride_bar_action` and `test_ride_request_submitted` payloads, none of which carries personal data.
  - A new `getTestRidePageType` helper in `composables/useGTM/helpers/index.ts` maps a route name and path to `home`, `article`, `product`, `store_finder` or `other`.
  - Clicking Book a Test Ride on a shop page now pushes `test_ride_cta_click` right after the existing `cta_click`, tagged with the storefront name.
  - Phase 2 (the pushes in the sticky bar, article card, PDP link, PDP block and request page) is not in this PR.

## System Invariants & Shared Callers Verified
- [x] Untouched callers (`/find-a-store`, `StoreFinderDetails.vue`, etc.) verified unbroken: the 17 existing `StoreFinderDetails` tests still pass; `buildCtaClickEvent` and the existing `cta_click` push are unchanged.
- [x] Multi-market behavior checked across all 11 storefronts (`storefronts.config.ts`): the storefront name comes from `storefrontConfig.name`, with no per-market branch.
- [x] Zero raw or hashed customer PII added to GTM `dataLayer`.

## Verifier Loop Results (Unit Tests & Linters)
- [x] Baseline locking tests passed: `tests/unit/composables/useGTM/helpers.spec.ts`, `components/brompton/molecules/StoreFinderDetails/StoreFinderDetails.spec.ts` (33 tests).
- [x] New unit tests added & passing: `tests/unit/composables/useGTM/events.spec.ts` (new), `tests/unit/composables/useGTM/helpers.spec.ts`, `StoreFinderDetails.spec.ts` (46 tests across the three suites).
- [x] Linter & TypeScript checks passed (`eslint --max-warnings 0` on the touched folders; ts-jest compiled the specs).
- [x] Mutation probe: 9 one-token mutants (flipped `path === '/'`, dropped `store-finder-details` branch, renamed `blog-article`, hard-coded `action`, `store_id` taken from `models`, dropped `storefront`, hard-coded `source`, deleted the new push, wrong `page_type` on the new push) were each killed by a test.
- [ ] Local browser smoke (Step 5b): `SKIPPED` (`yarn dev` ran with `LOCALHOST_ISO_CODE=ES` and `/find-a-store` loaded in Spanish, but the local Randem call returned no shops, so no shop panel or Book a Test Ride button could be opened. Jest covers the dataLayer call, and the Google Tag Manager mapping is checked in Phase 2).
````

---

## 3. Copy-Ready Jira `@QA` Handover Comment

````markdown
### Ready for QA: BS-3813 (Phase 1 only)

**What was built:**
- The building blocks for four new analytics events (CTA click, bar impression, bar minimise or restore, request submitted), with no name, email, phone or hash in any of them.
- One live change: Book a Test Ride on a shop page sends `test_ride_cta_click` with `source: store_finder`, `page_type: store_finder` and the storefront name, in addition to the existing `cta_click`.
- The other surfaces (sticky bar, article card, bike page link and block, request page) are Phase 2 and send nothing yet.

**Environment / Config / Bloomreach Dependencies:**
- None. The Google Tag Manager container mapping for the new event names is outside the repository and is not covered in Phase 1.

**Local browser smoke (dev machine):**
- `SKIPPED`. URL `http://localhost:3000/find-a-store`. Locale key `ES` (loads `es-ES`). Seen: the page rendered in Spanish and, after pressing Buscar, showed the no-shops message, because the local Randem lookup returned nothing. No shop panel was reachable, so the new push was not clicked in a browser. Please run How to Test on a dev environment that has shop data.

**How to Test (Step-by-Step Smoke Check):**
1. **Happy Path**: Open a shop page that offers test rides, open the browser console and type `dataLayer`, then click Book a Test Ride. Two new entries appear in order: `cta_click` (`book test ride`), then `test_ride_cta_click` with `store_finder`, `store_finder` and the shop's market name.
2. **Edge Case / Tie-Break / Empty State**: Click Contact the store, Get directions and the phone link. Only the original `cta_click` entries appear, with no `test_ride_cta_click`.
3. **Regression Check (Untouched Flows)**: Verify `/find-a-store` and individual shop pages (`/find-a-store/stores/:id`) behave as before, and that the Book a Test Ride form still opens.
4. **Multi-Market / Cloudflare Note**: The storefront value is the market name from the channel config. Check one non-US market to see its own name in the event.
````
