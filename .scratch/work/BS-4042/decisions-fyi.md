<!--
Written by /refine-story (Step 4) and kept current by /technical-analysis and /implement-ticket.
Contract: the first four-backtick `markdown` fence is the copy-ready Jira comment, in plain English, with no file paths, variable names, or dev notes (the same rule as po-questions.md). Everything below the fence is internal.
This is a "tell", not a question: telling Product is required, a reply is not. Silence does NOT clear the gate; only a Jira comment from Product pasted by the developer into productConfirmation.ref, or the developer's own riskAcceptedBy, does.
Delete the file when every deviation is confirmed or risk-accepted.
-->
# `BS-4042`: Decisions for Product to Know About (`decisions-fyi.md`)

> **Copy block**: Copy **only** the fenced block below into Jira as a comment. It records two places where the build differs from the ticket text and that the developer has accepted them. It asks Product for nothing.

---

## Copy-Ready Block for Jira

````markdown
## Accepted differences from the ticket text (BS-4042)

Four points in this upgrade differ from what the ticket spells out. All four were settled during refinement and I have accepted them as the developer owning this security fix. They are written down here so nobody finds them for the first time in QA or in a later scan.

1. **Problem: "brace-expansion 1.1.11 → 1.1.20"**. The project holds two copies of this library, not one, and the build upgrades both to the newest releases that fit (1.1.22 and 2.1.8). A security advisory published after the ticket was written is fixed only from 1.1.21, so stopping at 1.1.20 would fail the re-scan.
2. **Problem: "minimatch 3.0.8 → 3.1.4"**. The project holds five copies of this library, and the same advisories apply to all of them, so the build upgrades every copy to the newest release that fits (3.1.5, 5.1.9 and 9.0.9). Two further advisories on the 9.x copies are fixed only in a much newer major version. The re-scan still lists them, as point 3 explains.
3. **"The scan lists every brace-expansion and minimatch finding as fixed"**. Two medium-severity advisories on the newest 9.x copy of minimatch stay open after the upgrade, because only version 11 of the library fixes them. Moving to version 11 is a jump of two major versions under the tools that use this copy (the lint and test tools and a file-search helper), so it was not forced. I am accepting this as a known risk.
4. **"The scan lists every brace-expansion and minimatch finding as fixed"**. The newer scan also checks a second, separate lockfile that belongs to the website's API layer, and it finds the same two libraries there at old versions (11 findings). The earlier scan did not report that file, and refinement left it out of this ticket on purpose. It will be raised as its own ticket.
````

---

## Internal Notes (Do Not Copy into Jira)

### Where each item comes from
- **V1**: manifest.json `acDeviations` V1. Decided by the developer on `2026-12-07` (`grill-log.md` D1).
- **V2**: manifest.json `acDeviations` V2. Decided by the developer on `2026-12-07` (`grill-log.md` D1, D2).
- **V3**: manifest.json `acDeviations` V3. Decided by the developer on `2026-12-07` (`grill-log.md` D2); written by `/implement-ticket` on 2026-12-14 because re-scan `20261214T104745Z` still lists CVE-2026-118764 and CVE-2026-140006 on `minimatch` 9.0.9.
- **V4**: manifest.json `acDeviations` V4. Decided by the developer on `2026-12-07` (`grill-log.md` D6); written by `/implement-ticket` on 2026-12-14 because the same re-scan lists 11 findings on `integrations/package-lock.json`, which the 2026-11-08 scan did not report.

### Status
- V1, V2, V3 and V4 are risk-accepted by the developer (2026-12-15, in chat). V4's follow-up ticket for `integrations/package-lock.json` is still to be raised, and it also covers that lockfile's `picomatch` 2.3.1 copy (BS-4048 `grill-log.md` D1). This is a security task and was never routed to Product (`grill-log.md` "Routed to Product: None"). The developer records `riskAcceptedBy` once they accept each one, or points `productConfirmation.ref` at a Jira comment.
- Point 3 says "I am accepting this as a known risk": post it only once the developer has set V3 `riskAcceptedBy`. Point 4 promises a new ticket: the developer raises it in Jira before posting (the agent cannot create Jira tickets).
