# `BS-1461`: Decisions for Product to Know About (`decisions-fyi.md`)

> **Copy block**: Copy **only** the fenced block below into Jira. It tells Product where the build will differ from the acceptance criteria as written. It asks for nothing except a reply if we got it wrong.

---

## Copy-Ready Block for Jira

````markdown
## Where we are building something different from the acceptance criteria (BS-1461)

Thanks for the reviewed translations, David. The Store Type dropdown and the corrected finder phrases go in as your file has them. Two points still differ from "the copy is entirely in the local language" on the six shops, so they are listed here before QA finds them.

1. **AC1 to AC6: "the copy is entirely in German" (and French, Italian, Japanese, Dutch, Spanish)**. A few labels stay in English because the translation sheet has no line for them: the Map, Grid and Store Details labels, the country list, the article under the map, and the marketing tick box (those two come from the content system). We kept to the sheet so nobody had to invent wording.
2. **AC1 to AC6, the same line**. Your file has no row for "Brompton Bike Hire Dock", which appears in the Store Type dropdown where bike hire is switched on, or for "Workshop and servicing" and "Test rides" on the store details. These three stay in English, because we did not want to make up wording you had not checked.

If that's wrong, please reply here by 14 December 2026; otherwise we build as described.
````

---

## Internal Notes (Do Not Copy into Jira)

### Where each item comes from
- **V1**: manifest.json `acDeviations` V1. Decided by the developer on 2026-10-26 (scope decision recorded in `brief.md` section 2.3 question 2 and `agent-tech-spec.md` section 5). It was never told to Product before this sync. The store-type list left V1 on 2026-11-12 after QA defect `473444`.
- **V2**: manifest.json `acDeviations` V2. Decided by the developer on 2026-12-04 (`grill-log.md` G2, the default of old PO question 3, which was never posted).

### After Product replies
- Silence is not confirmation. Paste the Jira comment id or link of Product's reply into `acDeviations[].productConfirmation.ref` with the name and date, or set `riskAcceptedBy` yourself (developer only) if the ticket must move on without a reply.
