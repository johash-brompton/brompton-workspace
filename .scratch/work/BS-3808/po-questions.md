# `BS-3808` — Product Owner Questions (`po-questions.md`)

> **Dashboard Copy Block**: Copy **only** the fenced block below into Jira or Slack for the Product Owner. It contains zero internal variable names or file paths and includes only genuine Bucket B (Feasibility) and Bucket C (Contradiction) questions that could not be self-resolved via Rungs 1–6 of the Ponytail Ladder.

---

## Copy-Ready Block for Jira / Product Owner

````markdown
## Questions for Product (BS-3808)

I've reviewed the sticky test ride bar against the parent feature, the article story, and how the website works today. One point still describes two different moments for the customer on an article. Could you confirm which behaviour you want so we can build from one version?

### 1. When the test ride bar appears on an article

On the home page the bar is there when the page loads. On an article, two descriptions are still both active.

- **Option A (Bar after most of the article)**: While the reader is still in the article, they see chat on its own. The sticky Test ride a Brompton bar appears after they have scrolled most of the way through, and it stays for the rest of that page. The card part-way through the article still appears.
- **Option B (Bar as soon as the article loads)**: The sticky bar is there as soon as the article loads, with chat to the left of Test ride a Brompton. The card part-way through the article still appears.

**Why we need a decision**: The bar story says the bar is on the article when the page loads. The article story says it waits until the reader has scrolled most of the way, and that chat sits alone before then.

**Recommended fallback if we need to proceed before a decision**: Option A. The home page still gets the bar on load. On an article we follow the description written for that page. Category pages such as Bikes stay without this bar.
````

---

## Internal Engineering Evidence & Fallback Notes (Do Not Copy into Jira)

### Why Bucket A Items Were Filtered Out (Not Asked Above)

- **Category pages**: BS-3808 summary, user story, and scenario 1 rewritten at 16:58–16:59 on 9 Oct 2026 from PLPs to articles. Later than Feature Descriptions at 16:34, which still say Home and PLPs. Johash struck the PLP question on the BS-3798 comment on 13 Oct 2026.
- **Top banner**: "Top banner removed" scenario deleted at 15:37. Summary at 16:58 and the 16:34 feature line still say the bar replaces it. No Vue banner links to `/find-a-store/test-ride`. Unpublish the current test-ride strip in Bloomreach CMS or Engage in the same release. `StickyBanner.scss:1-11` is a generic top bar.
- **Weblayer**: Asitha, 13 Oct 2026 06:55, "A Bloomreach weblayer can be used for this." `app.html:6-15` can inject one. No Vue file calls `showWebLayer`. Build the bar in `layouts/default.vue` so BS-3809, the route exclusions, and the focus offset share one element.
- **Article URLs**: Home is path `/` (`pages/_.vue`). Articles are route `blog-article` (`nuxt.config.js:187-189`) and catch-all pages that render `vuestorefront:SalesforceArticle` (`RenderContent.vue:49`). Other catch-all URLs wait for the BS-3810 guide template and then share that page list.
- **Geo Locator**: `e2e/helpers/popupHandler.ts:26-28` closes `a[class*="closetext"]`. That node is not in Vue. Also disable the button while `isCountrySelectorModalOpen` is true (`useUiState/index.ts:8`), because `CountrySelector.vue` is an `SfBottomModal` at `z-index: 2`.
- **Chat**: No chat component. `window.embedded_svc` at `types/index.ts:112` is unused. Button at the trailing end, clear gap on the leading side. Absence of the bar on route `product` and on `/find-a-store/test-ride` leaves the injected control where it is.
- **Participating shops**: Assumption A4 and epic question 4 / BS-3799. Do not re-ask. Fallback remains: show the entry points in every market.
- **Minimise**: A6 and BS-3809. That brief already assumes Option A above.
- **27 Oct 2026**: Feature Descriptions changelog `1189218` at 09:19:48 UTC marks prototype 1.4 "DO NOT USE" and adds `https://bitmassive.github.io/mockups/online-booking-1.8.html#future/testride`. The scope bullet and assumptions A1, A4, A5, and A6 are unchanged. In that file the home tray shows on load, the article tray starts minimised and opens at scroll depth 0.8, the form has no tray, and the extra category-page list is empty. Changelog `1189229` at 09:25:42 UTC moves this story to Parking Lot, and changelog `1189231` at 09:26:09 UTC clears the Ready for Dev Refinement sprint. Question 1 stays open.

### Technical Mapping for Each Open Question

- **Question 1 Technical Impact**:
  - **If Option A is chosen**: Home (`path === '/'`) mounts the bar on load in `layouts/default.vue`. `pages/BlogArticle.vue` and `SalesforceArticle.vue` mount it after a scroll listener at about 80% of the document and hide it when the reader leaves. The halfway card stays in BS-3810. Route `category`, route `product`, and `/find-a-store/test-ride` do not mount it. BS-3809's session tab applies only while the bar is allowed to show.
  - **If Option B is chosen**: Home and those article templates mount the bar on load. The 80% scenario in BS-3810 is dropped. The halfway card still ships. BS-3809's "after 80%" note in its brief is updated to "whenever the article is showing the bar".
