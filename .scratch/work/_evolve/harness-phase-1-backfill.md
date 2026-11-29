# Harness Phase 1: proposed `acDeviations` backfill for BS-1461 and BS-1400

**Status: proposal only. Nothing here has been applied.** No `.scratch/work/BS-*` folder was edited. Citations point at the main checkout (`C:/Users/johash.perera/Brompton Workspace/.scratch/work/...`), which holds newer uncommitted edits than this worktree.

Why: BS-1461 failed QA (Jira comment `473444`) because a developer scope decision narrowed AC1 and was recorded only as "a developer scope decision, not a Product confirmation". BS-1400 holds two decisions (D4, D5) with no Product trace on Jira. Both would have been blocked at `IN_REVIEW` by `scripts/audit-ac-deviations.mjs`.

Reading guide: `productConfirmation.ref` is `null` on every row below, because no Jira comment confirms any of them. A Teams message or a verbal yes does not count (rule 02). `riskAcceptedBy` stays `null`: only the developer sets it.

---

## BS-1461 (manifest stage today: `BLOCKED_ON_PO`, so unconfirmed rows are warnings, not errors)

```json
"acDeviations": [
  {
    "id": "V1",
    "ac": "AC1: \"Given a customer on Find a Store in Germany, when they view the copy, the copy is entirely in German.\" (AC2 to AC6 say the same for France, Spain, Italy, the Netherlands and Japan)",
    "built": "Only the phrases in the translation sheet are translated, plus the store-type dropdown once the reviewed wording arrives. Map, Grid, Store Details, the two service names (Test rides, Workshop and servicing), Brompton Bike Hire Dock and the article under the map stay in English.",
    "direction": "narrower",
    "decidedBy": "Developer (Johash), scope decision",
    "decidedOn": "2026-10-26",
    "productConfirmation": { "ref": null, "by": null, "on": null },
    "riskAcceptedBy": null
  },
  {
    "id": "V2",
    "ac": "AC1 to AC6: \"the copy is entirely in <language>\" (nine translation-sheet cells that an independent check found wrong: de 6, 7, 18; es 5, 18, 28; it 18, 28; nl 29)",
    "built": "The nine cells stay exactly as the translation sheet has them, even though an independent dictionary check cites them as wrong. The Dutch All Stores cell is the Dutch word for afternoon.",
    "direction": "different",
    "decidedBy": "Developer (Johash), decision of 12 November 2026",
    "decidedOn": "2026-11-12",
    "productConfirmation": { "ref": null, "by": null, "on": null },
    "riskAcceptedBy": null
  }
]
```

Sources (main checkout):
- V1: `.scratch/work/BS-1461/brief.md:110` (Point 3, scope decision of 26 Oct), `:123` (the answer, ends "a developer scope decision, not a Product confirmation"), `:157` (Settled Item 8), `:136` (AC1 row, the "Leave ... unchanged" fallback), `:165` (Bike Hire Dock and the two service names missing from the sheet). Also `po-questions.md:55-57` and `qa-store-type-diagnosis.md:12`.
- V2: `.scratch/work/BS-1461/brief.md:161` (Settled Item 11, "decided on 12 November 2026"), `:170` (the nine cells, "Default: leave them as the sheet has them"); `agent-tech-spec.md:131` (Question 3 row).
- Not a row: the store-type dropdown. QA failed it (`473444`) and the 12 Nov defect fix moves it onto this story (`brief.md:141`, `:169`). Once built it matches the AC, so it needs no deviation. If the fix ships before David Tidy's wording is confirmed in Jira, add it back as V3 (`narrower`).
- Open point: `brief.md:25` records David Tidy's Teams reply (12 Nov) as chat evidence only, so it cannot fill `ref`. If he repeats it as a Jira comment, put that comment id in V1's `ref`.

### Draft `decisions-fyi` for BS-1461 (copy-ready, unconfirmed rows V1 and V2)

````markdown
## Where we are building something different from the acceptance criteria (BS-1461)

While building BS-1461 we made two calls the acceptance criteria do not cover. We are listing them so nobody finds them for the first time in QA.

1. **AC1 to AC6: "the copy is entirely in the local language"**. We are translating the phrases in the translation sheet, and the store-type dropdown once the reviewed wording is in. Map, Grid, Store Details, the two service names, Brompton Bike Hire Dock and the article under the map stay in English. We chose this because the sheet does not cover those labels and the article is edited in the content system, not in the website.
2. **AC1 to AC6, nine sheet entries**. An independent dictionary check says nine entries in the sheet are wrong, for example the Dutch All Stores entry is the Dutch word for afternoon. We are using the sheet as written and not correcting them. We chose this so the sheet stays the single source of wording; correcting those nine is a separate question for you.

If that's wrong, please reply here by <date>; otherwise we build as described.
````

---

## BS-1400 (manifest stage today: `IN_REVIEW`, so every row below is an **error** until confirmed or risk-accepted)

```json
"acDeviations": [
  {
    "id": "V1",
    "ac": "AC2: \"the address fields are displayed on separate rows after each comma\"",
    "built": "Outside Japan the state row is left out when the state is the same as the city (ignoring case and spaces), so London shops do not print London twice. This hides the row on 65 of 339 UK shops, 22 of 190 German shops and 4 of 44 US shops.",
    "direction": "narrower",
    "decidedBy": "Developer (Johash), grill decision D4, during /implement-ticket",
    "decidedOn": "2026-11-23",
    "productConfirmation": { "ref": null, "by": null, "on": null },
    "riskAcceptedBy": null
  },
  {
    "id": "V2",
    "ac": "AC3: \"the format matches the JP specific layout when in Japan\" (Technical Analysis table: zip, state/city, street, building name, country)",
    "built": "On the Japan website the second row of the shop page shows the city before the prefecture. Postcode, street and country keep their rows. Order confirmation (BS-1516) still shows the prefecture first.",
    "direction": "different",
    "decidedBy": "QA asked (Jira comment 475712); developer settled it in a sparring discussion, decision D5",
    "decidedOn": "2026-11-26",
    "productConfirmation": { "ref": null, "by": "David Tidy (verbal, stand-up)", "on": "2026-11-26" },
    "riskAcceptedBy": null
  }
]
```

Sources (main checkout):
- V1: `.scratch/work/BS-1400/grill-log.md:25` (D4); AC2 text at `brief.md:140`; counts from `live-data-check.md` ("State row check for the defect fix").
- V2: `.scratch/work/BS-1400/grill-log.md:27` (D5 header and QA request), `:28-29` (scope, "The confirmation was verbal. It has no Jira comment and no acceptance-criteria edit"), `:40` (follow-up: ask David for a one-line Jira comment), `:49` ("Answered, no Jira trace"); AC3 and the Technical Analysis order at `brief.md:141-142`.
- Both rows keep `ref: null`. The audit counts only a Jira reference. The quickest way to clear V2 is the one-line Jira comment grill-log.md:40 already asks for: put its comment id in `ref`.
- V3 and V4 (added 2026-11-29, the developer's call: record D2 and D3 as rows): D2 (David Tidy, Teams, 2026-11-20, `grill-log.md:19`) and D3 (`:20`) rest on chat answers, not Jira (`grill-log.md:41` says so for David's answer). Both rows keep `ref: null` until David's Teams answer is pasted as a Jira comment (the follow-up at `grill-log.md:41`).

```json
  {
    "id": "V3",
    "ac": "Technical Analysis table (non-Japan): street, then \"zip/city\" on one row, then state, then country",
    "built": "City and postcode are on separate rows, city first, then postcode.",
    "direction": "different",
    "decidedBy": "David Tidy (Teams, answering Asitha Navaratne), grill decision D2",
    "decidedOn": "2026-11-20",
    "productConfirmation": { "ref": null, "by": "David Tidy (Teams)", "on": "2026-11-20" },
    "riskAcceptedBy": null
  },
  {
    "id": "V4",
    "ac": "AC2: \"the address fields are displayed on separate rows after each comma\" (with R5: map individual fields incl. state for every market)",
    "built": "Outside Japan the rows are street, city, postcode, state, country, each field split at its commas, with state skipped when empty. State is shown outside Japan, which the shop page never did before.",
    "direction": "broader",
    "decidedBy": "Developer (Johash), grill decision D3, after D1 (Asitha Navaratne, Teams) and D2",
    "decidedOn": "2026-11-22",
    "productConfirmation": { "ref": null, "by": null, "on": null },
    "riskAcceptedBy": null
  }
```

Add to the BS-1400 `decisions-fyi` fence:

````markdown
3. **Technical Analysis address order outside Japan**. City and postcode are on separate rows, city first, as you answered Asitha on Teams on 20 November. We are asking for a written yes here because that answer is not on the ticket.
4. **"The address fields are displayed on separate rows after each comma"**. Outside Japan we now also show the state or county row when the shop has one, after the postcode, as agreed with Asitha. The shop page did not show it before.
````

### Draft `decisions-fyi` for BS-1400 (copy-ready, unconfirmed rows V1 and V2)

````markdown
## Where we are building something different from the acceptance criteria (BS-1400)

While fixing the shop page address we made two calls the acceptance criteria do not spell out. We are listing them so nobody finds them for the first time in QA.

1. **"The address fields are displayed on separate rows after each comma"**. When a shop's state is the same as its city, such as London in London, we show the city once and leave the state row out. We chose this because showing both prints the city twice. About one UK shop in five, one German shop in nine and one US shop in eleven has this.
2. **"The format matches the JP specific layout when in Japan"**. On the Japan website the second address row shows the city before the prefecture, as QA asked and as you agreed at stand-up on 26 November. Order confirmation still shows the prefecture first, so the two pages differ on purpose. We are asking for a written yes here because the stand-up agreement is not on the ticket.

If that's wrong, please reply here by <date>; otherwise we build as described.
````
