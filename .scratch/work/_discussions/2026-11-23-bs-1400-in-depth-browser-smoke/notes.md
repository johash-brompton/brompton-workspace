---
title: In-depth browser smoke of the BS-1400 state-row fix before commit and merge
status: done
created: 2026-11-23
lastTouched: 2026-11-23
sessions: []
openQuestions: 0
---

## Summary

**Idea (final, v3):** before the developer commits and merges the BS-1400 state-row fix (grill-log D1-D4, uncommitted in `brompton-vsf-bs1400` on `feature/BS-1400-state-row` @ `d2a7a8fb`), run a QA-style browser smoke locally on all channels, comparing each shop's Randem record with the rendered address rows; after the merge, confirm a subset on deployed dev.

**Settled (8):**
- **Q1** Local first (same Randem dev API as the V3 Dev dashboard, fact 12), short dev confirmation after merge.
- **Q2** All 11 channels (US, SG, UK, FR, DE, ES, IT, BE, NL, Global, JP) at 1440px; Global needs a `GLOBAL_CHANNEL_HOST` launch mapping first; a channel without shops is recorded as "no shops".
- **Q3** Four-part pass rule from D1-D4: dashboard values equal API values; non-JP row order and split rules; JP order; server rows equal hydrated rows with no console error. Odd but rule-following data passes with a note.
- **Q4** Per channel: automated sweep of every loaded shop (parts 2-4) plus up to 4 picked shops for the full rule.
- **Q5** Oddities are PASS plus a data note, collected into an "Expected data oddities" list in the QA handover; nothing to Product for this PR.
- **Q6** Results in a new `.scratch/work/BS-1400/browser-smoke.md`; refresh `smoke` on the 6 checklist items; add `all-channels-field-check`; only the developer ticks `verified`.
- **Q8** Dashboard read through the Claude in Chrome extension in the developer's browser, in its own tab, read-only.
- **Q7** After merge: wait for a green "Deploy to VSF Cloud" run on the merge commit, re-check ~8 picked shops on UK, US, DE, JP, record with the deployed SHA.

**Left open:** none. **Outside this discussion:** David's D2 answer is still only in Teams and the Jira Technical Analysis field shows the old "zip/city" order (`grill-log.md:27-31`); the developer updates Jira before handing back to QA.

**Before the run:** `.claude/launch.json` `vsf-bs1400-channels` maps only UK, US, DE, JP; it needs the other 7 channel hosts, including a Global host.

**Research files:** none.

## Idea

**v3 (current, 2026-11-23, after Q1).** Before the merge, run the full smoke locally on the `brompton-vsf-bs1400` server, which reads the same Randem dev API as the Randem Retail V3 Dev dashboard: every storefront channel, and for each chosen shop compare the Randem `GET /location/{id}` fields with the rendered address rows (right value, right field, right order for the market). After the developer merges and dev is deployed, re-open a few of the same shops on deployed dev to confirm the build.

_Draft restatement v2 (superseded by v3). v1 (below) was corrected on 2026-11-23: the developer's answer was "These plus, additional channels need to be verified. And we need to check each response as well, whether we are showing the correct data and the correct field. I want this approach because the QA do the testing using the fields shown in Randem Retail V3 Dev dashboard and the live dev site."_

**v2.** Before the developer commits and merges the uncommitted BS-1400 fix (grill-log D1-D4), we run a browser smoke that tests it the way QA will. For every storefront channel, not only GB, DE and JP, we open shop pages on the local `brompton-vsf-bs1400` server, read the Randem `GET /location/{id}` response the page received, and check field by field that each address row shows the right value from the right field (`street`, `city`, `zipCode`, `state`, `country`) in the right order for that market. QA checks the same thing by comparing the Randem Retail V3 Dev dashboard with the deployed dev site, so the shops we pick and the field values we record should be ones QA can look up there. The deployed dev site still runs `d2a7a8fb` without the fix, so it serves only as the "before" picture and as proof that local and dev read the same Randem data.

**v1.** The BS-1400 defect fix (grill-log D1-D4: show `state` after the postcode outside Japan, skip it when it repeats the city) sits uncommitted in the `brompton-vsf-bs1400` worktree on `feature/BS-1400-state-row`, on top of `origin/dev` @ `d2a7a8fb`. `/implement-ticket` already ran an agent browser smoke (all 6 checklist items PASS on GB, DE and JP at 375px and 1440px) and `/senior-review` passed it. Before the developer commits, pushes and merges it themselves, they want a deeper browser smoke run together in this session, so that the three checklist items they have not yet ticked (`state-row-happy-path`, `state-repeats-city`, `empty-field`) and anything the first smoke did not cover are seen working on real dev data. This discussion decides what "in-depth" covers and how it is run; the smoke itself is a read-only browser run against the `vsf-bs1400-channels` dev server.

## Open questions

| Q | Title | Depends on | Settled by |
| :--- | :--- | :--- | :--- |

## Settled

**Q1 — Test before or after the merge to dev** (2026-11-23). Asked: smoke only on deployed dev after merging, or locally first; recommended a full local pass before the merge plus a short confirmation on dev after it, since local already reads the Randem dev API (fact 12). Developer's answer: "Local first, dev confirm". Confirmed reading: the full all-channel, field-by-field pass runs locally before any commit; after the developer merges and dev deploys, a short pass re-opens a subset of the same shops on deployed dev.

**Q2 — Which channels the local pass opens** (2026-11-23). Asked: which of the 11 channels in `storefronts.config.ts` to open; recommended all 11 at 1440px, adding a `GLOBAL_CHANNEL_HOST` (e.g. `global.localhost:3000`) to a launch config first, and recording "no shops" rather than a failure for a channel without Randem shops. Developer's answer: "Yes, all 11". Confirmed reading: US, SG, UK, FR, DE, ES, IT, BE, NL, Global and JP are each opened at 1440px on the local `brompton-vsf-bs1400` server; Global gets a host mapping before the run; a channel with no Randem shops is recorded as "no shops".

**Q3 — Pass rule per shop** (2026-11-23). Asked: what a shop must satisfy to pass; recommended a four-part rule taken from D1-D4, not from `addressRows`, with the trade-off that a dashboard/API mismatch fails a correctly rendered shop. Developer's answer: "Yes". Confirmed reading: a shop passes only when (1) the page's Randem `GET /location/{id}` `street`, `city`, `zipCode`, `state`, `country` equal the Randem V3 Dev dashboard values for that shop ID; (2) outside JP the rows equal street, city, postcode, state, country, each field split at commas, trimmed, empty parts dropped, state dropped when it equals city ignoring case and surrounding spaces, every row but the last ending in `,`; (3) on JP the rows equal postcode / "state, city" / street / country with empty parts dropped; (4) server-HTML rows equal hydrated rows and the console shows no error. Odd-looking data that follows the rule (e.g. state `UK`) passes with a data note.

**Q4 — Which shops per channel** (2026-11-23). Asked: which shops each channel checks; recommended two layers, with the cost of up to ~44 manual dashboard comparisons stated. Developer's answer: "Yes". Confirmed reading: per channel, (a) an automated sweep applies rule parts 2-4 to every shop that channel's Find a Store page loads; (b) up to 4 picked shops get the full rule including part 1 (dashboard match): state different from city, state equal to city, empty state, comma inside a field, plus the earlier anchors (Covent Garden, Mortimer Street, Hamburg, Toy Factory Tokyo) where they exist on that channel. A missing shape is recorded as "none in dev data".

**Q5 — How data-driven oddities are reported** (2026-11-23). Asked: how shops that follow the rule but look wrong are reported; recommended a pass with a data note plus an "Expected data oddities" list in the QA handover, nothing to Product before the merge, cost stated (state `UK` keeps showing until Salesforce is cleaned). Developer's answer: "Yes". Confirmed reading: each such shop is recorded as PASS with a data note (shop ID, channel, field, Randem value, rendered rows); after the run the handover gets an "Expected data oddities" list for QA; no PO question and no code guard is added for this PR.

**Q6 — Where results are recorded** (2026-11-23). Asked: where the smoke results go; recommended a new `browser-smoke.md` plus checklist updates, cost stated (one more file; rejected alternative: appending to `live-data-check.md`, which would mix dev and production data). Developer's answer: "Yes". Confirmed reading: the run writes `.scratch/work/BS-1400/browser-smoke.md` (one section per channel: sweep counts, then a picked-shop table with shop ID, URL, the five Randem values, rendered rows, verdict, data note), refreshes the `smoke` result of the 6 existing items in `manual-test-checklist.json`, and adds an item `all-channels-field-check` pointing to the new file; only the developer ticks `verified`.

**Q8 — Who reads the Randem V3 Dev dashboard** (2026-11-23). First asked with the in-app browser; re-asked after fact 14 (no OMS account), then the developer reported "I have access now" and asked to use the Claude in Chrome extension because the dashboard is open in Edge (fact 15). Developer's answer to the restated reading: "Yes". Confirmed reading: during the run the agent opens "Randem Retail V3 - Dev" through the Claude in Chrome extension in the developer's connected browser, in the extension's own tab; the developer signs in there if asked; the agent reads only `street`, `city`, `zipCode`, `state`, `country` per picked shop ID and never edits, saves or exports. Store pages stay in the in-app browser against the local server; both value sets go side by side in `browser-smoke.md`.

**Q7 — Dev confirmation pass after the merge** (2026-11-23). Asked: how the post-merge dev check runs; recommended waiting for a green "Deploy to VSF Cloud" run on the merge commit, then re-checking about 8 picked shops on UK, US, DE, JP against rule parts 2-4, cost stated (SG, FR, ES, IT, BE, NL, Global checked locally only; full re-run ~30 more minutes). Developer's answer: "Yes". Confirmed reading: after the developer merges, the agent watches the deploy run read-only (`gh run view`); once green, it re-opens the picked shops of UK, US, DE and JP on deployed dev, applies rule parts 2-4, and records them with the deployed SHA in a "Dev confirmation" section of `browser-smoke.md`.

## Facts found

1. Fix diff is 3 lines in `StoreFinderDetails.vue:147-149` (`stateRepeatsCity` check, `state` added between `zipCode` and `country`) plus 36 spec lines, uncommitted in `brompton-vsf-bs1400` @ HEAD `d2a7a8fb` = `origin/dev` (`git diff`, 2026-11-23).
2. `manual-test-checklist.json`: 6 items, all `smoke: PASS`; developer-verified: `japan-order`, `regression-cards-and-test-ride`, `layout-widths`; not yet verified: `state-row-happy-path`, `state-repeats-city`, `empty-field`.
3. `manifest.json` `implementation.browserSmoke`: "PASS (GB, DE, JP; 375px and 1440px; live data check 573 shops)".
4. `.claude/launch.json` has `vsf-bs1400-channels` serving the worktree on `uk.`, `us.`, `de.`, `jp.localhost:3000`.

5. `live-data-check.md` (2026-11-17) compared the logic against production records (UK 339, JP 97 shops), not against Randem V3 Dev; it notes local and production Randem datasets differ (shop IDs and records).
6. `.claude/launch.json` `vsf-channels` defines all 11 channel hosts (US, UK, SG, FR, DE, ES, IT, BE, NL, JP plus localhost); `vsf-bs1400-channels` defines only UK, US, DE, JP.

7. Jest `StoreFinderDetails.spec.ts` in the worktree: 26/26 pass (run 2026-11-23, this session), including empty state, state = city, case/space-insensitive match, Japan order.
8. `manifest.json` `seniorReview`: PASSED 2026-11-23, 0 blockers. The 2026-11-17 `.trim()` survivor (B1) was accepted by the developer and stays untested (`review-findings.md:69`).
9. Decisions D1-D4 in `grill-log.md:16-25`. D2 (city before postcode) exists only in Teams; follow-ups say paste it to Jira and replace the Jira Technical Analysis field, which still shows the old "zip/city" order (`grill-log.md:27-31`).
10. Known data-driven outputs that are correct per D1-D4 but may look wrong to QA (`pr-and-qa-handover.md:19-21`, `live-data-check.md:37-51`): state `UK` above `United Kingdom` (4 live UK shops); street already holding city/postcode repeats parts; dev Covent Garden reads `69,` / `Long Acre,` / … / `England,` while live reads `69 Long Acre,` / … / `Greater London,`.
11. Local browser smoke covered GB, DE, JP only. The live check ran the `addressRows` logic on loaded records (UK, DE, US, JP), not a rendered page of the fix. FR, ES, IT, BE, NL, SG were not opened. The code's only market branch is the `ja-JP` locale.

12. The worktree's `.env` points `NUXT_ENV_RANDEM_RETAIL_API_URL` at `https://dev-api.randemretail.online/public/api` (checked 2026-11-23, key redacted). The local server therefore reads the same Randem dev dataset the Randem Retail V3 Dev dashboard shows; local vs deployed dev differs in build and deployment, not in shop data.
13. `brompton-vsf-bs1400/storefronts.config.ts` (226 lines, worktree @ `d2a7a8fb`) defines 11 channels: US, SG, UK, FR, DE, ES, IT, BE, NL, GLOBAL, JP (plus a localhost fallback to the default channel). `.claude/launch.json` `vsf-channels` maps 10 hosts; GLOBAL has no `*_CHANNEL_HOST` there.
14. Developer's screenshot (2026-11-23): the Randem Retail V3 Dev dashboard is an app inside the BigCommerce admin of the dev store (`store-wmpait84a1.mybigcommerce.com/manage/app/41831`, Apps > "Randem Retail V3 - Dev"). It opens a Randem OMS login and shows "No OMS account found for this BigCommerce user. Please contact your system administrator." The developer currently has no OMS account, so neither the developer nor the agent can read dashboard values yet. Update the same day: developer reports "I have access now."
15. Developer has the dashboard open in Edge and asked to use the Claude in Chrome extension. `list_connected_browsers` (2026-11-23): one connected browser, "Browser 1", Windows, this computer, in use. The extension acts only in a tab group it creates; it cannot see or drive the developer's existing tab, but its tabs share that browser profile's sign-in.
16. `brompton-vsf` `.github/workflows/deploy-vue-storefront-cloud.yml:1-22` @ `d2a7a8fb`: a push to `dev` runs "Deploy to VSF Cloud" to instance `dev`, target `m1em9wzi`; the deployed URL pattern is `https://brompton-<target>.europe-west1.gcp.storefrontcloud.io` (`:423`). A green run of that workflow on the merge commit is the signal that the fix is live on dev.

**Developer proposal (2026-11-23):** "What if we do the test after this is merged to dev and do the testing on dev against Randem Detail V3 Dev?" Agent's recommendation in reply: run the full all-channel, field-by-field pass locally before the merge (same Randem dev data, per fact 12), then a short confirmation pass on deployed dev after the merge. Waiting for the developer's choice; this decides restatement v3.

**Confidence assessment (agent, 2026-11-23, asked by the developer):** high that the code does what D1-D4 say; medium that QA passes it on the first try, because the remaining risks are data shapes and Jira text QA may read, not code.

## Next question

None. Discussion done.
