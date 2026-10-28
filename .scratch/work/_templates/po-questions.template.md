<!--
Dashboard parser contract: do not rename or renumber these headings or reorder these fences:
- The first four-backtick `markdown` fence is the Product Owner copy block (the dashboard and `scripts/audit-po-questions.mjs` read it); keep it first and keep its four-backtick wrapper
- `**Option A (...)**` and `**Option B (...)**` labels inside that fence (`audit-po-questions.mjs` detects them)
-->
# `<TICKET-ID>`: Product Owner Questions (`po-questions.md`)

> **Dashboard Copy Block**: Copy **only** the fenced block below into Jira or Slack for the Product Owner. It contains zero internal variable names or file paths and includes only genuine Bucket B (Feasibility) and Bucket C (Contradiction) questions that could not be self-resolved via Rungs 1 to 6 of the Ponytail Ladder.

---

## Copy-Ready Block for Jira / Product Owner

> **When no question is open** (`openPoQuestionsCount` is 0), replace the whole fenced block below with one or two sentences of plain prose. The first sentence says no product decision is open on `<TICKET-ID>`. A second sentence may name a dependency that is not Product's, such as Legal copy, an Engage template edit, Google Tag Manager, or another ticket. Do not add a heading, a list, options, or an optional confirmation comment. Do not restate the acceptance criteria to the Product Owner. Save the count in `manifest.json`, then `node scripts/audit-po-questions.mjs <TICKET-ID>` fails the file when this shape is missed.

````markdown
## Questions for Product (<TICKET-ID>)

I've reviewed <TICKET-ID> against the parent feature, the prototype, and how the website works today. <N> point(s) still describe different outcomes for the customer. Could you confirm which behaviour you want so we can build from one version?

### 1. <Plain-English Question Title Focused on Customer Experience>

- **Option A (<Short Label>)**: <What the customer sees and which ticket/note states this>.
- **Option B (<Short Label>)**: <What the customer sees and which ticket/comment/constraint supports this>.

**Why we need a decision**: <1 or 2 plain-English sentences explaining the conflict or what the website's current store/content data can provide today>.

**Recommended fallback if we need to proceed before a decision**: <Clear, low-risk fallback behavior>.
````

---

## Internal Engineering Evidence & Fallback Notes (Do Not Copy into Jira)

### Why Bucket A Items Were Filtered Out (Not Asked Above)
- **<Item Name>**: Settled by `<Jira timestamp / comment / code proof>`.

### Technical Mapping for Each Open Question
- **Question 1 Technical Impact**:
  - **If Option A is chosen**: Touch `<files/functions>`, impact on locking tests `<spec files>`.
  - **If Option B (Fallback) is chosen**: Touch `<files/functions>`, impact on locking tests `<spec files>`.
