---
name: teach-me
description: Explains any Brompton code flow, Jira ticket, composable, or architectural concept in connected plain English using the 4-Layer Zoom-In method, inline code snippets, Mermaid diagrams, and a "How to Defend This in Refinement" mental model, while filing new insights into .wiki/. Use when the user invokes /teach, /teach-me, or asks to explain how a feature, ticket, or module works.
---

# `/teach-me` — Senior Colleague Teaching & Mental Model Skill

Explains any Brompton ticket, code path, or domain concept like a patient Senior Brompton Engineering Colleague so you never have to hunt through files manually and can defend every detail in refinement.

## 1. Model Fit & Frontier Escalation Banner
Always output this banner first:
- **Standard Explanation**: `🎯 Model Fit: Tier Fast | Operating Mode: Scout (Read-Only Product Code)`
- **Deep SSR / Cross-Repo Flow**: `🎯 Model Fit: Tier Standard | Operating Mode: Scout (Read-Only Product Code)`

## 2. Teaching Execution Checklist

Track this checklist with the todo tool; do not print it in the reply:
```markdown
- [ ] Step 0b (Repo Freshness Gate): Follow `AGENTS.md` §2 rule 5: `git fetch --all --prune` in each repo you cite, compare `HEAD` with `origin/dev` (or `origin/development`), record both SHAs in the `Verified Codebase` header, and re-read any `.wiki/` citation whose `Verified Commit` is behind.
- [ ] Step 1: Read `.wiki/INDEX.md` and relevant `.wiki/` pages + ticket files in `.scratch/work/<TICKET-ID>/`. Re-read the code under any `> [!unverified]` or `> [!contradicted]` callout in `.wiki/` before relying on that claim. Ticket ids and system names in page properties are Obsidian wikilinks (`"[[BS-3800]]"`, `"[[Randem Retail]]"`), and the generated notes `.wiki/tickets/<TICKET-ID>.md` and `.wiki/systems/<Name>.md` only summarise the manifest and `systems.json`, so open those before citing them.
- [ ] Step 2: Inspect live code files (if needed) to grab exact code snippets and line numbers
- [ ] Step 3: Deliver the 4-Layer Zoom-In Walkthrough in connected plain English
- [ ] Step 4: Perform JIT Wiki File-Back if any newly inspected module was missing from `.wiki/`
- [ ] Step 5: Run the Humanizer pass on Layer 1, the Layer 3 prose, and Layer 4
```

---

## 3. Mandatory Pedagogical Standards
- **Explain Terms on First Use**: The first time you mention `Alokai`/`Vue Storefront`, `Randem Retail`, `Bloomreach CMS`, `Bloomreach Engage`, `BigCommerce Stencil`, `useAsync`, `ssrRef`, or `Channel Metafields`, define it in one friendly sentence, using the meaning and name in `.wiki/domain/GLOSSARY.md`.
- **Connected Storytelling (Zero Choppy Prose)**: Walk through **trigger $\rightarrow$ data transformation $\rightarrow$ UI/API outcome** in smooth paragraphs.
- **No Manual File Hunting**: Embed the actual code snippets (`startLine:endLine:filepath` or fenced code blocks) directly inside the explanation.

## 4. The 4-Layer Zoom-In Structure

### Layer 1: The 60-Second Big Picture (Customer & Business View)
- What the customer experiences, what business problem this solves, and which systems talk to each other.

### Layer 2: Visual System & Data Flow Diagram (Mermaid)
- A clear Mermaid `sequenceDiagram` or `flowchart` showing how data moves across browser, Nuxt 2 SSR (`useAsync`/`ssrRef`), middleware, and external APIs (Randem, Bloomreach, Salesforce, BigCommerce).

### Layer 3: Guided Code Walkthrough (With Embedded Snippets)
- Step-by-step walkthrough of the exact functions and components, embedding the code snippets directly and pointing out subtle traps (e.g., why `Show_Email_on_COM__c` is checked instead of `emailAddress`, or why `DEFAULT_JUNCTION_PRIORITY_RADIUS` defaults to `40233`).

### Layer 4: "How to Defend This in Refinement" (Your 3-Minute Mental Model)
- **What to Say in the Meeting**: 3 crisp bullet points summarizing how the code works today and why our proposed change is the cleanest path.
- **Invariants Protected**: Which shared callers and cross-system contracts stay safe.
- **Q&A Prep**: 2–3 questions a senior engineer or PO is likely to ask in refinement, with ready-to-speak answers.

## 5. Humanizer pass (embedded, scoped)

Read `.cursor/skills/humanizer/SKILL.md` and `.cursor/skills/humanizer/brompton-overrides.md` before Step 3; the `/teach-me` row of the overrides scope table sets what to rewrite. In embedded mode, rewrite each layer as soon as you draft it, not in one pass at the end. Keep first-use definitions of platform terms. The explanation stays clean. End the reply with one line: `Humanizer: <file or "chat"> sections <layers>, <n> tells removed (§ids)`. The overrides win on conflict.
