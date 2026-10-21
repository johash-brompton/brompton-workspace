# `<TICKET-ID>` — Product Owner Questions (`po-questions.md`)

> **Dashboard Copy Block**: Copy **only** the fenced block below into Jira or Slack for the Product Owner. It contains zero internal variable names or file paths and includes only genuine Bucket B (Feasibility) and Bucket C (Contradiction) questions that could not be self-resolved via Rungs 1–6 of the Ponytail Ladder.

---

## Copy-Ready Block for Jira / Product Owner

> **When no question is open** (`openPoQuestionsCount` is 0), replace the whole fenced block below with one or two sentences: no product decision is open on `<TICKET-ID>`, plus any dependency that is not Product's (for example Legal copy or an Engage template edit). Do not restate the acceptance criteria to the Product Owner.

````markdown
## Questions for Product (<TICKET-ID>)

I've reviewed <TICKET-ID> against the parent feature, the prototype, and how the website works today. <N> point(s) still describe different outcomes for the customer. Could you confirm which behaviour you want so we can build from one version?

### 1. <Plain-English Question Title Focused on Customer Experience>

- **Option A (<Short Label>)**: <What the customer sees and which ticket/note states this>.
- **Option B (<Short Label>)**: <What the customer sees and which ticket/comment/constraint supports this>.

**Why we need a decision**: <1–2 plain-English sentences explaining the conflict or what the website's current store/content data can provide today>.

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
