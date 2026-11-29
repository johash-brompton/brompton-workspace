<!--
Dashboard parser contract: do not rename or renumber these headings or reorder these fences:
- The first four-backtick `markdown` fence is the Product Owner copy block (the dashboard and `scripts/audit-po-questions.mjs` read it); keep it first and keep its four-backtick wrapper
- `**Option A (...)**` and `**Option B (...)**` labels inside that fence (`audit-po-questions.mjs` detects them)
-->
# `BS-1400`: Product Owner Questions (`po-questions.md`)

> **Dashboard Copy Block**: Copy **only** the fenced block below into Jira or Slack for the Product Owner. It contains zero internal variable names or file paths and includes only genuine Bucket B (Feasibility) and Bucket C (Contradiction) questions that could not be self-resolved via Rungs 1 to 6 of the Ponytail Ladder.

---

## Copy-Ready Block for Jira / Product Owner

````markdown
No product decision is open on BS-1400, because David Tidy confirmed on 20 Nov that city and postcode sit on separate rows with city first.
````

---

## Internal Engineering Evidence & Fallback Notes (Do Not Copy into Jira)

### Why Bucket A Items Were Filtered Out (Not Asked Above)
- **Refinement Blocked status**: Asitha's three asks (2026-08-13 comment) are answered by David's AC edit at 2026-11-04T10:40:45Z and the two attachments at 10:44Z. Move the Jira status by hand.
- **Single concatenated Randem field**: Contradicted by `RandemLocationInformation` (`brompton-vsf` @ `4b030475`, `composables/useRandem/types/index.ts:52-56`) and the template join at `StoreFinderDetails.vue:11`.
- **Rows per comma vs per field**: Literal AC plus the five-row "future" mock-up settle it as split at every comma.
- **Japan trigger**: Precedent BS-1516 (`52cd2a72`) uses `i18n.locale === 'ja-JP'` (`OrderSummaryAddressField.vue:80-82`).
- **Japanese order and missing building name**: BS-1516 order minus `buildingName`, which Randem does not provide. Amended 2026-11-26 (`grill-log.md` D5): city comes before prefecture on the shop page, as QA asked in Jira comment 475712. David Tidy confirmed this verbally at stand-up, Japanese-script records included; there is no Jira trace, so no Product question is open and order confirmation keeps prefecture first.
- **State outside Japan (corrected 2026-11-22)**: First filtered out on the grounds that the one-shop mock-up showed no county. That reading was wrong and never confirmed. Settled in `grill-log.md`: state shown after the postcode when present (Asitha Navaratne, author of the TA table, 2026-11-20), and city before postcode on separate rows (asked by Asitha, answered by David Tidy in Teams, 2026-11-20).
- **Shared helper with order confirmation**: Already delivered by BS-1516 on a different data shape.

### Defaults we will use unless Product says otherwise (not a question)
- The Japanese layout appears whenever the visitor is on the Japan website. A visitor on another storefront who opens a Japanese shop sees the standard comma rows. Switching to "the shop's country is Japan" is a one-line condition change on `selectedStore.country`, so it can be reversed cheaply if David prefers it.
- Outside Japan the rows are `street`, `city`, `zipCode`, `state`, `country`, each split at its commas, and an empty `state` is skipped (`grill-log.md` D3).

### Technical Mapping for Each Open Question
- None open. Planned change for `/technical-analysis`: `components/brompton/molecules/StoreFinderDetails/StoreFinderDetails.vue` (computed `addressRows` from `selectedStore` and `i18n.locale`, template rows inside `data-testid="store-details-address"`) and a rewrite of `StoreFinderDetails.spec.ts:40-51` with cases for the UK five-row mock-up string, the `ja-JP` order, an empty-field skip, and (since 2026-11-20) `state` after the postcode outside Japan, skipped when empty. `getStoreAddress` and `tests/unit/composables/useStoreFinder/helpers.spec.ts` stay untouched.
- **Next Verification Step**: read the `GET /location/{id}` response in the browser Network tab on one UK Junction shop page and one Japanese shop page, and record the `street`, `city`, `state`, `zipCode`, and `country` values in `agent-tech-spec.md`.
