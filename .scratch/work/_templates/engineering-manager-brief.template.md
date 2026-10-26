# `<TICKET-ID>` — Engineering Manager Brief (`engineering-manager-brief.md`)

> **Audience**: The engineering manager in the Technical Analysis meeting. The brief explains how we will build the ticket, which files change, and how we keep everything else working.
> **Source of truth**: `agent-tech-spec.md` is canonical. This brief is a projection of that spec and `manifest.json`. Never investigate the code again to write it, and never add a file, test, or claim that the agent spec does not contain.
> **Dashboard**: The Tech Spec tab opens this brief first. `Present` shows the fenced block full width for screen sharing, and `Copy Manager Brief` copies it.
> **Audit**: Run `node scripts/audit-manager-brief.mjs <TICKET-ID>` after every change. It checks metadata, the file list, headings, the diagram, open decisions, placeholders, line-number dumps, and customer data.

Fill the fence from the agent spec using this map. Keep the headings exactly as written.

| Brief section | Comes from |
| :--- | :--- |
| Metadata bullets | `manifest.json` (`ticketId`, `targetRepositories`, `verifiedCommit`, `devStoryPoints`) and agent spec section 1 (Specification Basis) |
| At a glance | Agent spec section 1 (One-sentence outcome) |
| How we will build it | Agent spec section 3 (Chosen approach) |
| Solution flow | Agent spec sections 3 and 4 |
| Files we will touch | Agent spec section 4 (Modify and Create tables) |
| How we contain the change | Agent spec sections 2 and 6 |
| How we prove it is safe | Agent spec section 9 |
| Dependencies, risks, and open decisions | Agent spec sections 5 and 7, plus `openPoQuestionsCount` and `requirementsSummary.red` |
| Likely manager questions | Agent spec `How to Defend This in Refinement` |

Rules for the fence:
- Write for a manager who knows the platform but has not read the ticket. Every sentence has a subject, a verb, and an outcome.
- Keep Jira requirements, verified code facts, and our recommendation in separate bullets. Label a recommendation or Working Fallback as one.
- List every file from agent spec section 4 by its repository-relative path. Do not cite line numbers anywhere in the fence.
- The diagram has three to six nodes. Use plain labels, no styling.
- Tier S may drop `Dependencies, risks, and open decisions` only when nothing is open and nothing external is involved. Tier M and L keep every section.
- For a bug, the approach says Probable cause, its Confidence, and the Next Verification Step until that step has passed.
- Never write customer email, phone, or name values, hashed or raw, and never write a credential.

---

## Copy-Ready Engineering Manager Brief

````markdown
# Engineering Manager Brief — <TICKET-ID>: <Title>

- **Ticket**: `<TICKET-ID>`
- **Target Repositories**: `<brompton-vsf | brompton-cornerstone | brompton-integrations>`
- **Verified Against**: `dev` @ `<short-sha>`
- **Dev Total SPs**: `<X.X> SP`
- **Complexity Tier**: `<S | M | L>`
- **Specification Basis**: <Final Agreed Requirements | Working Fallback pending PO reply on Question #>

## At a glance
<Two sentences. What the customer or editor gets, and the size of the change in plain words.>

## How we will build it
- **Approach**: <One or two sentences naming what we reuse and the one thing we add or change.>
- **Why this is the smallest safe change**: <One sentence naming the existing composable, service, or page we build on.>

## Solution flow
```mermaid
flowchart LR
  entryPoint["<Where the customer starts>"] --> changedPart["<What we change>"]
  changedPart --> reusedPart["<What we reuse unchanged>"]
  reusedPart --> outcome["<What the customer sees>"]
```

## Files we will touch
| Change | File | What changes |
| :--- | :--- | :--- |
| Modify | `<repo-relative path>` | <One sentence: what the file does today and what we change.> |
| Create | `<repo-relative path>` | <One sentence: why the file is needed.> |

## How we contain the change
- **Stays as it is**: <The shared pages, callers, and flows that keep today's behaviour, and why they are not affected.>
- **Guard**: <How the change is isolated, for example an optional parameter or a page-only branch.>
- **Markets**: <The shared behaviour across the 11 shops, then any market that differs.>

## How we prove it is safe
- **Before we change anything**: <The existing tests we run first to prove a green baseline.>
- **New tests**: <The behaviour each new test locks, in plain words.>
- **Regression checks**: <The locking tests that must stay green after the change.>
- **Manual check**: <The QA smoke check and the result to expect.>

## Dependencies, risks, and open decisions
- **Open decisions**: <The open Product question and the Working Fallback, or the decision that settles the story.>
- **Dependencies**: <CMS, API, configuration, or sibling stories this work needs.>
- **Main risk**: <The largest regression risk and how the tests above cover it.>

## Likely manager questions
- **Why this approach?** <Answer in one or two sentences.>
- **Why these files?** <Answer in one or two sentences.>
- **What could break?** <Answer in one or two sentences.>
- **What did we reject?** <The alternative and why.>
````
