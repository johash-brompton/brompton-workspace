<!--
Dashboard parser contract: do not rename or renumber these headings or reorder these fences:
- The first four-backtick `markdown` fence is the Product Owner copy block (the dashboard and `scripts/audit-po-questions.mjs` read it); keep it first and keep its four-backtick wrapper
- `**Option A (...)**` and `**Option B (...)**` labels inside that fence (`audit-po-questions.mjs` detects them)
-->
# `SEC-1`: Product Owner Questions (`po-questions.md`)

> **Dashboard Copy Block**: Copy **only** the fenced block below into Jira or Slack for the Product Owner.

---

## Copy-Ready Block for Jira / Product Owner

````markdown
No product decision is open on SEC-1. The remaining checks belong to engineering: whether our npm mirror serves the fixed version, and whether the tech lead wants this shipped alone or with SEC-2.
````

---

## Internal Engineering Evidence & Fallback Notes (Do Not Copy into Jira)

### Why Bucket A Items Were Filtered Out (Not Asked Above)
- **Exposure to CVE-2025-7783 and CVE-2026-12143**: Settled in code. Back-in-stock sends only JSON, and a search of its source finds no multipart use (`brompton-integrations` @ `a09f3b2b`, `BloomreachEngagementAPI.ts:29-49`, `backInStockRegistrationHandler.ts:14-34`).
- **Order against SEC-2**: An engineering sequencing choice for the tech lead, recorded as an **Open choice** in `jira-tech-analysis.md`. The default is to ship SEC-1 alone.

### Technical Mapping for Each Open Question
- None. The mirror check is verification step 1 in `brief.md` section 5.
