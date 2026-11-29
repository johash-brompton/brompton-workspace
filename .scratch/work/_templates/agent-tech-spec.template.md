# `<TICKET-ID>` — 9-Point AI-Agent Technical Spec (`agent-tech-spec.md`)

> **Audience**: AI agents (`/implement-ticket`, `/senior-review`) and developers who need exact file paths, line ranges, interfaces, and Red-Green verifier steps.
> **Not for Jira paste**: The Jira field copy lives in `jira-tech-analysis.md` (one section per system or file, with "Currently ..., so ..." pairs and modal change bullets).
> **Model Fit**: Prefer **Tier Standard** for single-repo stories; escalate if cross-repo, SSR hydration, or checkout/payment.

---

## 1. Executive Summary
- **Ticket**: `<TICKET-ID>` — `<Title>`
- **Target Repository**: `brompton-vsf` | `brompton-cornerstone` | `brompton-integrations`
- **Verified Against**: branch `dev` / `development` @ commit `<sha>`
- **Dev Total SPs**: `<X.X>` · **Complexity Tier**: `<S | M | L>`
- **Specification Basis**: `<Final Agreed Requirements | Working Fallback pending PO reply>`
- **One-sentence outcome**: <What ships for the customer or editor>

### AC deviations
Carried from the brief and `manifest.json` `acDeviations`. One line per item: `V<n>`, the AC line quoted, what this spec builds instead, and whether Product has confirmed it. Write `None. The build follows every acceptance criterion as written.` when the array is empty. Any new difference this spec introduces becomes a new `V<n>` row there and a line in `decisions-fyi.md`.

- `V1`: AC<k> says "<quote>". This spec builds <what>. <Confirmed by <name> in <Jira comment> | Not confirmed by Product.>

---

## 2. System Invariants & Cross-System Contracts
List every Brompton invariant this story must not violate. Cite repo, path, lines, and commit SHA.

1. **`<Invariant name>`**: <Plain-English rule>
   - Evidence: `` `<repo>` @ `<sha>` — `<path>:<lines>` ``
2. ...

---

## 3. Implementation Approach (Ponytail Minimalism Ladder)
Document which rungs settled the design before any new logic:

| Rung | Finding |
| :--- | :--- |
| 1. History & Sibling Check | <Settled by Epic/sibling edit or comment?> |
| 2. Wiki → Graph → Code | <Wiki page / Graphify node / file lines> |
| 3. Existing Composable / Service | <Reuse `useX` / `YService`?> |
| 4. Platform Native | <Nuxt 2 / Stencil / Lambda primitive?> |
| 5. Installed Package | <Existing dependency?> |
| 6. Minimal Extension | <Optional param / small helper? A new helper is a new export in the existing `helpers/index.ts`> |
| 7. New Logic (only if needed) | <Surgical new function + dedicated unit test, placed per `01-brompton-architecture.mdc` §3> |

**Chosen approach**: <Connected paragraph: cause → mechanism → customer effect>

---

## 4. Exact Files to Modify & Create
For each file: current responsibility, surgical change, exports/callers to preserve, and related `.spec.ts`.

A preserve list names functions, exports, and `ssrRef` keys. Name a whole file only when nothing in it may change. Adding a new export to `helpers/index.ts` is a Modify row, not a breach of the preserve list.

### Modify
| File | Change | Preserve |
| :--- | :--- | :--- |
| `` `<path>` `` | <What to add/change; cite current lines> | <Callers / tests> |

### Create (if any)
| File | Purpose | Follows |
| :--- | :--- | :--- |
| `` `<path>` `` | <Why needed; keep minimal> | <Existing sibling with the same layout, e.g. `` `composables/useCategory/helpers/index.ts` ``> |

### Leave these files unchanged
<Files where nothing may change, as backticked paths. A file in a Modify or Create row never goes here: the audit reports `PRESERVE_CONFLICT`. Name the functions and exports to keep in that row's Preserve cell instead.>

### Key contracts (interfaces, `ssrRef` keys, env mappings)
- `` `<symbol or key>` `` — `` `<path>:<lines>` ``

### Cross-story contracts
<Only when another story builds on something this story provides: a function, a copy key, a state rule, a route. Delete the heading when none does. This table is the one place the contract is written. A consumer spec cites `BS-XXXX#C1` and lists it in `manifest.consumes`; it does not restate the rule. `scripts/check-contracts.mjs` fingerprints the Provides and Contract cells, so any edit there flags every consumer.>

| ID | Provides | Consumers | Contract |
| :--- | :--- | :--- | :--- |
| C1 | <`symbol()` in `path`, or the copy key, or the rule> | <BS-XXXX, BS-YYYY> | <What a consumer may rely on: inputs, outputs, empty and error cases, who renders what> |

---

## 5. Technical Blockers & Story Dependencies
| Item | Status | Impact |
| :--- | :--- | :--- |
| <Upstream story / API / CMS schema> | <Open / Resolved / N/A> | <Blocks implement? Working Fallback?> |

---

## 6. Blast Radius & 11 Storefronts
- **Shared callers**: <List routes/components that import touched helpers>
- **Locking tests**: `` `<path>.spec.ts` `` — <what they assert today>
- **11 storefronts**: Belgium, France, Germany, Global, Italy, Japan, Netherlands, Singapore, Spain, United Kingdom, and United States (`types/storefront/index.ts`).
  - Write the shared behaviour in a sentence, then the differences that matter (usual city, language file, content fallback). Do not write "Same path on" followed by the country list. The country list above is the inventory the implementer must cover, not copy for the Jira field.
- **Env mapping trap**: <Any `NUXT_ENV_*` that must be listed in `nuxt.config.js` `env: {}`?>

---

## 7. CMS / Env / Config Dependencies
| Dependency | Owner action | Fallback if missing |
| :--- | :--- | :--- |
| <Bloomreach field / metafield / env> | <Who configures> | <Safe default> |

---

## 8. Security / PII / GDPR
- **PII touched?** Yes / No — <fields>
- **GTM / analytics**: <No raw or hashed email/phone/name in new `dataLayer` events>
- **Cookies / consent**: <Cookiebot implications or N/A>
- **Secrets**: <No credentials in client bundles>

---

## 9. Verifier Loop, Locking Tests & QA Smoke Plan

### Red-Green Verifier Loop (`/implement-ticket`)
1. **Baseline Green**: Run existing unit tests on untouched shared callers.
2. **Red**: Add/update the unit test for the new AC; confirm it fails.
3. **Green**: Implement the minimal change until tests and linters pass.
4. **Regression**: Re-run locking tests listed in §6.

> Test file naming and commands depend on the repository: `.spec.ts` in `brompton-vsf`, `.spec.js` in `brompton-cornerstone`, `.test.ts` per function folder in `brompton-integrations`. See the command matrix in `/implement-ticket`.

### Unit test cases to add or update

Each row is one behavior. The oracle comes from the acceptance criteria or the approved fallback. It does not come from the implementation this spec is about to ask for. Name the exact input, including a boundary value when the code compares one. Name the one changed line the test must fail on if that line is reverted or flipped.

| Spec file | Scenario and exact input | Oracle | Target mutant killed |
| :--- | :--- | :--- | :--- |
| `` `<path>.spec.ts` `` | <One behavior. Include the boundary value when the code compares one.> | <Expected result from the AC or the approved fallback> | <The line or binding this test fails on if reverted, for example a missing `:value`> |

### QA smoke (human)
The first items are one per acceptance-criteria line, each quoted verbatim (`source: ac`), so QA tests the literal criterion. The spec-derived items follow (`source: spec`).
- [ ] AC1 (`source: ac`): "<the acceptance criterion, verbatim>". <steps and expected result>
- [ ] AC2 (`source: ac`): "<verbatim>". <steps and expected result>
- [ ] Happy path (`source: spec`): <steps>
- [ ] Negative / edge: <steps>
- [ ] Untouched regression: <e.g. Find a Store without Test Ride filters>

### Postman (if API/payload changes)
- Update collection JSON under the repo or ship importable request JSON in `.scratch/work/<TICKET-ID>/`.
- Do not fire mutating requests against production.

---

## How to Defend This in Refinement
- **Why this approach**: <1–2 sentences>
- **Alternatives rejected**: <What we did not do and why>
- **Invariants protected**: <Bullet list tied to §2>
