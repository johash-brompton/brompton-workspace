# `<TICKET-ID>` — Pull Request & QA Handover (`pr-and-qa-handover.md`)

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

## System Invariants & Shared Callers Verified
- [ ] Untouched callers (`/find-a-store`, `StoreFinderDetails.vue`, etc.) verified unbroken.
- [ ] Multi-market behavior checked across all 11 storefronts (`storefronts.config.ts`).
- [ ] Zero raw or hashed customer PII added to GTM `dataLayer`.

## Verifier Loop Results (Unit Tests & Linters)
- [ ] Baseline locking tests passed: `<list spec files>`
- [ ] New unit tests added & passing: `<list spec files>`
- [ ] Linter & TypeScript checks passed.
````

---

## 3. Copy-Ready Jira `@QA` Handover Comment

````markdown
### Ready for QA — <TICKET-ID>

**What was built:**
- ...

**Environment / Config / Bloomreach Dependencies:**
- ...

**How to Test (Step-by-Step Smoke Check):**
1. **Happy Path**: ...
2. **Edge Case / Tie-Break / Empty State**: ...
3. **Regression Check (Untouched Flows)**: Verify `/find-a-store` and individual shop pages (`/find-a-store/stores/:id`) behave as before.
4. **Multi-Market / Cloudflare Note**: ...
````
