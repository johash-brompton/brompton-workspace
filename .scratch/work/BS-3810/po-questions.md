# BS-3810 — Product Owner Questions (`po-questions.md`)

> **Dashboard Copy Block**: Copy **only** the fenced block below into Jira or Slack for the Product Owner. It contains zero internal variable names or file paths and includes only genuine Bucket B (Feasibility) and Bucket C (Contradiction) questions that could not be self-resolved via Rungs 1–6 of the Ponytail Ladder.

---

## Copy-Ready Block for Jira / Product Owner

````markdown
## Questions for Product (BS-3810)

I've reviewed BS-3810 against the parent feature, the later edit on the bar story, and how articles are published today. One point still describes different outcomes for the customer. Could you confirm which behaviour you want so we can build from one version?

### 1. When the test ride bar appears on an article

- **Option A (After most of the page)**: On the home page the bar is there when the page opens. On an article, the card sits about halfway down the article, and the sticky bar appears after the reader has scrolled most of the way down the page. It then stays for the rest of that page, including if they scroll back up. Before that, the chat button sits on its own.
- **Option B (As soon as the article opens)**: On the home page and on an article, the sticky bar is there when the page opens, with the chat button beside it. The halfway card still appears in the article.

**Why we need a decision**: The bar story, updated later the same day, says the bar shows when an article opens. This story says the bar appears only after the reader has scrolled most of the way down the page, and that the chat button sits on its own before then. Category pages such as Bikes are already out of the later bar story, so this question is only about articles.

**Recommended fallback if we need to proceed before a decision**: Option A. This story is the one written for the article, and it was left unchanged. The home page still gets the bar when the page opens. Category pages stay without the bar.
````

---

## Internal Engineering Evidence & Fallback Notes (Do Not Copy into Jira)

### Answered by Jira (removed from the fence on 2026-11-04 sync)
- **Former question 2, how the halfway card gets onto a guide**: David Tidy (21 Oct 2026, comment `469797`): "This should just be an HTML component in Bloomreach CMS." Decision: editors place the card as a CMS HTML component. No automatic insertion, no guide-versus-home-page rule, no new mapped block. Kamil Stepien asked Asitha Navaratne on 3 Nov 2026 (`471725`) whether that answered his question. No reply is recorded yet, so confirm with Asitha at refinement.

### Why Bucket A Items Were Filtered Out (Not Asked Above)
- **Category pages**: BS-3808 changelog `1180125` at 16:59 on 9 Oct 2026 moved the bar from PLPs to article pages. Feature Descriptions at 16:34 (`1180106`) is older and still says Home and PLPs. The epic comment strikes the category-page question.
- **Article halfway versus page 80%**: Literal wording. Blog related articles are outside the HTML (`BlogArticle.vue:23-36`). The bar uses document `scrollHeight`.
- **Bar remains after scroll-up**: "Stays for the rest of that page view." BS-3809 shows the tab only after this gate has passed.
- **Owned elsewhere**: Copy BS-3812. Route BS-3801. Minimise BS-3809. Cookie, geo popup, and focus BS-3808. Analytics BS-3813, with no PII on the new events. Market-wide hide BS-3799. Until that reply, show the bar.
- **Chat**: No Vue chat component. Absence of our bar is what "floats on its own" means.

### Technical Mapping for the Open Question
- **Question 1 Technical Impact**:
  - **If Option A is chosen**: Home mounts the BS-3808 bar on load from `layouts/default.vue`. Article routes (`/blog/:article` and guide pages) mount the same bar after `scrollY / scrollHeight >= 0.8`, then keep it for that view. `StickyBanner` scroll logic stays the top banner. BS-3809 reads `sessionStorage` only once this gate is open.
  - **If Option B is chosen**: Home and article pages mount the bar on load. Drop the 80% scenario. Chat placement beside the bar stays with BS-3808.
- **Same decision elsewhere**: Question 1 matches question 3 in `.scratch/work/BS-3798/po-questions.md`. Post it once.
