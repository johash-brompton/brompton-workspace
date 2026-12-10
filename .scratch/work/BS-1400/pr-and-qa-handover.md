<!--
Dashboard parser contract: do not rename or renumber these headings or reorder these fences:
- `## 1.` (the branch and commit heading), followed by its three-backtick `text` fence
- `## 2.` (the pull request description heading), whose four-backtick `markdown` fence is the first in the file
- `## 3.` (the Jira QA handover heading), whose four-backtick `markdown` fence is the second in the file
- The dashboard finds these headings by their title text, so keep the three titles below byte-exact; this comment paraphrases them on purpose
-->
# `BS-1400`: Pull Request & QA Handover (`pr-and-qa-handover.md`)

> **Human-Controlled Git Rule**: Agents never run `git commit`, `git push`, or `gh pr create`. Use the copy-ready blocks below when you create your PR and hand the ticket over to QA.

> [!note] Japan city-first follow-up (2026-11-27)
> This handover replaces the 2026-11-23 one, whose two PRs (#1828 `d2a7a8fb` and the state-row fix `3460ed3c`) are already on `dev`. This third PR only swaps the order of row 2 on the Japan website. QA (Udana Rathnayaka) asked for it in Jira comment 475712 (`grill-log.md` D5). David Tidy confirmed it verbally at the 2026-11-26 stand-up, Japanese-script records included, so there is no Jira trace yet. Ask David for a one-line Jira comment.

**Where the code is:** worktree `brompton-vsf-bs1400`, new local branch `feature/BS-1400-japan-city-first`, cut from `origin/dev` @ `7d296d1e`. Two files are modified and nothing is committed. The old `feature/BS-1400-state-row` branch is already merged and was left alone. The main `brompton-vsf` clone (on `feature/BS-3901-test-ride-desktop-layout`, with a stray untracked `.nvmrc`) was not touched.

**Not changed on purpose:** order confirmation (`OrderSummaryAddressField.vue`, BS-1516) still shows the prefecture first, so the two pages differ on Japan.

**Stage promotion note:** unchanged from the earlier handover. The BS-1400 `stage` PR cherry-picks `d06bc739`, `3460ed3c` and this commit, and adds the `useContext` import plus `const context = useContext()` itself.

---

## 1. Suggested Branch & Commit Message

```text
Branch: feature/BS-1400-japan-city-first
Commit: fix(BS-1400): show the city before the prefecture on the Japan store page
```

---

## 2. Copy-Ready Pull Request Description

````markdown
## Summary (BS-1400)
- **Jira Ticket**: [https://brompton.atlassian.net/browse/BS-1400](https://brompton.atlassian.net/browse/BS-1400)
- **Parent Epic**: [https://brompton.atlassian.net/browse/BS-1443](https://brompton.atlassian.net/browse/BS-1443)
- **What Changed**:
  - Follow-up to #1828 and #1829. On the Japan website (`ja-JP`) the store page address now reads city before prefecture on its second row.
  - One line changes in `StoreFinderDetails.vue`: `[state, city]` becomes `[city, state]`. Postcode, street and country keep their rows, and a shop with no prefecture still shows the city alone.
  - `StoreFinderDetails.spec.ts` flips the two Japan cases that expected `Tokyo, Shibuya`.
  - Example, Blue Lug Kamiuma: row 2 was `東京都, 世田谷区` and is now `世田谷区, 東京都`.
  - Order confirmation (`OrderSummaryAddressField.vue`, BS-1516) is not touched and still shows the prefecture first.

## System Invariants & Shared Callers Verified
- [x] Untouched callers (`/find-a-store`, `StoreFinderResults`, `getStoreAddress`) verified unbroken.
- [x] Other storefronts verified unchanged: the change sits inside the `ja-JP` branch of `addressRows`.
- [x] Zero raw or hashed customer PII added to GTM `dataLayer`.

## Merge Danger
- **Door**: `Two-way`. A revert restores the prefecture-first order. No CMS, config, env, data, or external-system change ships with it.
- **Blast radius**: Only the store page on the Japan website. The Randem record is read, not changed, and the other ten storefronts take a different branch.

## Verifier Loop Results (Unit Tests & Linters)
- [x] Baseline: `StoreFinderDetails.spec.ts` 26/26 on `origin/dev` @ `7d296d1e` before any edit.
- [x] Red: after flipping the two Japan expectations, 2 failed and 24 passed. Green: 26/26 after the code change.
- [x] Mutation probe: swapping `[city, state]` back to `[state, city]` fails 2 tests and passes again when restored.
- [x] Lint: `eslint` on both touched files is clean.
- [x] Local browser smoke (Step 5b): `PASS` on `jp.localhost` (`ja-JP`) and `uk.localhost` (`en-GB`).
````

---

## 3. Copy-Ready Jira `@QA` Handover Comment

````markdown
### Ready for QA: BS-1400

**What was built:**
- On the Japan website, the shop page address now shows the city before the prefecture on its second row, as you asked in your comment of 26 Nov. The Product Owner confirmed it at stand-up, including Japanese-script records.
- Postcode, street and country stay where they were. A shop with no prefecture still shows the city alone. Other storefronts are unchanged.
- The order confirmation page still shows the prefecture first, on purpose, because it belongs to another story (BS-1516).

**Before and after, Blue Lug Kamiuma (Japan website, Japanese-script record):**

| Row | Before | After |
| :-- | :-- | :-- |
| 1 | `154-0011` | `154-0011` |
| 2 | `東京都, 世田谷区` | `世田谷区, 東京都` |
| 3 | `上馬2丁目38-5` | `上馬2丁目38-5` |
| 4 | `Japan` | `Japan` |

This is the opposite of native Japanese order (東京都世田谷区). It is the order you and the Product Owner asked for.

**Environment / Config / Bloomreach Dependencies:**
- None. No environment variable, CMS entry, or translation key is added.
- The prefecture and city come from Salesforce through Randem. 57 of 97 live Japan shops hold a prefecture, written in Japanese characters.

**Local browser smoke (dev machine):**
- `PASS`. URL `http://jp.localhost:3000/find-a-store/stores/5b03c0e5-5a01-4a8e-a22a-1afaf56338e8` (Toy Factory Tokyo, state `Tōkyō`, city `Machida`). Locale key `JP` (loads `ja-JP`). Seen: `194-8589` / `Machida, Tōkyō` / `3-chōme-4-1 Tsuruma,` / `Japan`. The trailing comma is in the dev Randem street value.
- `PASS`. URL `http://uk.localhost:3000/find-a-store` (the Covent Garden shop page, fetched from its store link). Locale key `GB` (loads `en-GB`). Seen: `69,` / `Long Acre,` / `London,` / `WC2E 9JS,` / `England,` / `United Kingdom`, unchanged.
- `SKIPPED`. A Japanese-script record: none of the Japan shops the dev Randem search returned holds a prefecture in Japanese characters, so Blue Lug Kamiuma was not seen on screen. The unit test covers the order, and live data holds the real record.

**How to Test (Step-by-Step Smoke Check):**
1. **Happy Path**: On the Japan site open a shop with a prefecture (dev: Toy Factory Tokyo). Row 2 reads city, then prefecture (`Machida, Tōkyō`).
2. **Japanese script**: On live or a Japan environment holding Japanese-script data, open Blue Lug Kamiuma. Row 2 reads `世田谷区, 東京都`.
3. **Edge Case / Empty Prefecture**: Open a Japan shop with no prefecture. Row 2 shows the city alone, with no stray comma.
4. **Regression Check (Untouched Flows)**: Open a UK or German shop. The rows still read street, city, postcode, state, country. Order confirmation on the Japan site still shows the prefecture first.
````

---

## Stage (UAT) promotion PR (2026-12-10)

Title follows the team's stage PR pattern (`[BS-XXXX] - <Jira summary> - Stage`, as in #1827, #1824, #1820). Branch `feature/BS-1400-stage`, base `stage`.

```text
Title: [BS-1400] - Change Address format on Store Page - Stage
Base:  stage   Head: feature/BS-1400-stage
```

````markdown
## Summary (BS-1400)
- **Jira Ticket**: [https://brompton.atlassian.net/browse/BS-1400](https://brompton.atlassian.net/browse/BS-1400)
- **Parent Epic**: [https://brompton.atlassian.net/browse/BS-1443](https://brompton.atlassian.net/browse/BS-1443)
- **What Changed**:
  - Promotes BS-1400 from `dev` to `stage` for UAT. QA (Udana Rathnayaka) passed it on DEV on 2026-12-02 and asked for the UAT merge.
  - Cherry-picks the three BS-1400 commits from `dev`, oldest first: `d06bc739` → `49aa1b02` (#1828), `3460ed3c` → `49f4dea4` (#1829), `52e00de4` → `947fb712` (#1834).
  - Store page address (`StoreFinderDetails.vue`) now renders one row per comma-separated part instead of one long line. Outside Japan the state shows after the postcode unless it repeats the city. On the Japan website (`ja-JP`) the order is postcode, city and prefecture, street, country.
  - Conflict resolved on `stage`: `stage` did not have `useContext` in this component, so the import and `const context = useContext()` are added here. The BS-1400 code is now identical to `dev`.
  - Not carried over: the `test_ride_cta_click` GTM event and its test, which belong to another ticket and are not on `stage` yet.
- **AC deviations**: None.

## System Invariants & Shared Callers Verified
- [x] Untouched callers (`/find-a-store`, `StoreFinderResults`, `getStoreAddress`) unchanged: only the three `StoreFinderDetails` files differ from `stage`.
- [x] Multi-market behavior: every storefront takes the comma-split rows; only `ja-JP` takes the Japanese order.
- [x] Zero raw or hashed customer PII added to GTM `dataLayer`.

## Merge Danger
- **Door**: `Two-way`. Reverting this PR restores the single-line address. No CMS, config, env, data, or external-system change ships with it.
- **Blast radius**: The individual store page (`/find-a-store/stores/:id`) on all 11 storefronts. The Randem store record is read, not changed.

## Verifier Loop Results (Unit Tests & Linters)
- [x] `StoreFinderDetails.spec.ts` 25/25 on `feature/BS-1400-stage` (26 on `dev`; the difference is the test-ride GTM test that is not on `stage`).
- [x] Diff against `origin/dev` for the three files shows only the test-ride GTM lines.
- [x] Lint: `eslint` on `components/brompton/molecules/StoreFinderDetails/` is clean.
- [x] Browser check: QA passed the same code on DEV on 2026-12-02 (GB and JP stores). It was not re-smoked locally on `stage`.
````
