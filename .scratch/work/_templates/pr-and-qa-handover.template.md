<!--
Dashboard parser contract: do not rename or renumber these headings or reorder these fences:
- `## 1.` (the branch and commit heading), followed by its three-backtick `text` fence
- `## 2.` (the pull request description heading), whose four-backtick `markdown` fence is the first in the file
- `## 3.` (the Jira QA handover heading), whose four-backtick `markdown` fence is the second in the file
- The dashboard finds these headings by their title text, so keep the three titles below byte-exact; this comment paraphrases them on purpose
-->
# `<TICKET-ID>`: Pull Request & QA Handover (`pr-and-qa-handover.md`)

> **Human-Controlled Git Rule**: Agents never run `git commit`, `git push`, or `gh pr create`. Use the copy-ready blocks below when you create your PR and hand the ticket over to QA.

---

## 1. Suggested Branch & Commit Message

```text
Branch: feature/<TICKET-ID>-<short-kebab-slug>
Commit: feat(<TICKET-ID>): <concise summary of surgical change>
```

---

## 2. Copy-Ready Pull Request Description

````markdown
## Summary (<TICKET-ID>)
- **Jira Ticket**: [https://brompton.atlassian.net/browse/<TICKET-ID>](https://brompton.atlassian.net/browse/<TICKET-ID>)
- **Parent Epic**: [https://brompton.atlassian.net/browse/<EPIC-ID>](https://brompton.atlassian.net/browse/<EPIC-ID>)
- **What Changed**:
  - ...
- **AC deviations**: <None, or the ids (V1, V2) listed with their Product status in the QA comment below. Fill from manifest.json acDeviations.>

## System Invariants & Shared Callers Verified
- [ ] Untouched callers (`/find-a-store`, `StoreFinderDetails.vue`, etc.) verified unbroken.
- [ ] Multi-market behavior checked across all 11 storefronts (`storefronts.config.ts`).
- [ ] Zero raw or hashed customer PII added to GTM `dataLayer`.

## Merge Danger
- **Door**: `<Two-way | One-way>`. <What undoing this takes: a revert alone (two-way), or a revert plus a data, CMS, config, env, or external-system change that a revert does not undo (one-way), and which one.>
- **Blast radius**: <The shared callers, storefronts, and external systems this change reaches, from `agent-tech-spec.md` section 6.>

## Verifier Loop Results (Unit Tests & Linters)
- [ ] Baseline locking tests passed: `<list spec files>`
- [ ] New unit tests added & passing: `<list spec files>`
- [ ] Linter & TypeScript checks passed.
- [ ] Local browser smoke (Step 5b): `<PASS, FAIL, or SKIPPED>` (`<locale keys and URLs, or the skip reason>`)
````

---

## 3. Copy-Ready Jira `@QA` Handover Comment

````markdown
### Ready for QA: <TICKET-ID>

**Where this build differs from the acceptance criteria (please test against this):**
<One bullet per manifest.json acDeviations item, or the None line. Delete this note.>
- V<n>: AC<k> says "<quote>". Built: <what>. Agreed by <name> in <Jira comment link> | NOT CONFIRMED BY PRODUCT.
None. The build follows every acceptance criterion as written.

**What was built:**
- ...

**Environment / Config / Bloomreach Dependencies:**
- ...

**Local browser smoke (dev machine):**
- `<PASS, FAIL, or SKIPPED>`. URL `<http://localhost:3000/...>`. Locale key `<DE>` (loads `<de-DE>`). Seen: `<what was on the page, or why this check was skipped or left for a person (no browser on this run, payment, financing, or a dealer email that sends)>`.

**How to Test (Step-by-Step Smoke Check):**
1. **Happy Path**: ...
2. **Edge Case / Tie-Break / Empty State**: ...
3. **Regression Check (Untouched Flows)**: Verify `/find-a-store` and individual shop pages (`/find-a-store/stores/:id`) behave as before.
4. **Multi-Market / Cloudflare Note**: ...
````
