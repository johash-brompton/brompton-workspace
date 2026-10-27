# `BS-3812` — Size-Adaptive Jira Technical Analysis (`jira-tech-analysis.md`)

> **🎯 Model Fit**: Tier Standard | **Operating Mode**: Scout (Read-Only Product Code)
> **Audience**: Product Owner, Delivery Lead, QA, Developers (Three Amigos).
> **Dashboard Copy Block**: Copy the fenced block below into the Jira **Technical Analysis** field (`customfield_11167`).
> **Complexity Tier**: **M** (Standard Three-Amigos Spec), `3.5` Dev Total SPs.
> **AI Agent Detail**: The full 9-Point implementation spec lives in `agent-tech-spec.md` (not pasted into Jira).

---

## Copy-Ready Block for Jira `Technical Analysis` Field

````markdown
# Technical Analysis — BS-3812: Test ride copy controlled in the VSF config file in Bloomreach

- **Target Repository**: `brompton-vsf`
- **Verified Against**: `dev` @ `0a068e28`
- **Complexity Tier**: M — Standard Three-Amigos Spec
- **Dev Total SPs**: `3.5 SP`
- **Specification Basis**: Final Agreed Requirements. No Working Fallback is waiting on a Product reply.

---

## 1. What the customer sees today, and what changes
- **Today**: On a store page, Book a Test Ride opens a panel whose field labels come from the website's translation files. Its marketing tick already comes from settings that editors manage for each market. The request page and its supporting bar, article card, and confirmation panel belong to later stories.
- **After this story**: Editors can change the new test-ride journey's wording for one market without a code release. The settings cover calls to action, page and section headings, form labels and errors, terms, preparation advice, confirmation and availability messages, and the acknowledgement email subject. The stories that draw those screens read this shared group. If an editor leaves a sentence blank, the customer sees the shipped UK English wording and the site logs the missing key without customer details.
- **Open assumption**: The acceptance criteria saved on 9 October 2026 and the field list posted on 15 October agree on the wording this story supplies.

## 2. Content, admin, and external systems
- Editors add one group of test-ride sentences to each market's site settings. A filled sentence is what the customer sees on the new screens. A blank sentence shows the shipped UK English wording, and the error log records the key without a customer name, email, or phone.
- Legal publishes the terms panel, including the security-hold clause and the privacy policy link. Until that text is in the document, the panel is empty and the empty value is logged. When the checkbox label itself is blank, the label shows "I agree to the test ride terms and conditions".
- Registration, checkout login, and the current Book a Test Ride panel keep sharing the marketing tick sentence they already use.
- Bloomreach Engage, the system that sends the shop and customer emails, keeps the email layout. The acknowledgement subject is the email line this group holds. BS-3805 and BS-3806 send those emails.
- BS-3801 places the hero image on this same group. The sentences in this story are what that page reads for the heading, the intro, and the three section headings.
- The loader keeps requesting the current market's document during the first server render of the normal page layout. Each regional shop has its own document. A blank sentence shows the shipped UK English wording on that shop, including a shop such as France, until an editor fills it in. Global has its own document as well, so a blank sentence there is that same shipped wording.

## 3. Where the work lands
- **Site settings**: The settings loaded for each market gain the new test-ride wording group. A market that omits the group still loads the existing header, product, registration, and checkout wording.
- **New test-ride screens**: Each screen receives the market sentence when editors provide one and the shipped UK English sentence when they do not. The site logs a missing key once for that page without customer details.
- **Book a Test Ride on a store page**: The existing panel keeps its translated field labels, including Preferred Date and Time and Send Message. Date, time, and the free-text message remain part of that panel.

## 4. What stays as it is, and what QA should try
- **Stays as it is**: The header logo and menu, product delivery text, checkout login, and registration keep the sentences they read today. Find a Store search is unchanged. Book a Test Ride on a store page keeps its current labels in each language the translation files already provide.
- **What QA should try**:
  - On a United Kingdom store page, open Book a Test Ride and confirm the existing field labels and Send Message button remain. The marketing tick should still show the sentence from that market's site settings.
  - On the French shop, open that same panel and confirm the field labels are still French, while the marketing tick still matches the French settings sentence.
  - Review the automated copy checks with the button label filled and the form heading blank. The filled sentence returns unchanged, the heading resolves to "Try a Brompton", and the log names the missing key without customer details.
  - Leave the terms text empty in the automated check. The result stays empty and the key is logged, while a blank checkbox label resolves to "I agree to the test ride terms and conditions".

## 5. Estimated effort
- **Dev Total SPs**: `3.5 SP`
- **Why this size**: The estimate covers the shared settings loader, the wording reader and fallbacks, the large market-managed sentence group, and automated regression checks for existing site wording.
````

---

## Dev Total SPs Calculation & Benchmark Breakdown (Do Not Paste into Jira)

> Brompton rule: **`1.0 SP` ≈ 4 hours** of tracked coding, unit tests, story testing, and PR creation. Sprint capacity ≈ **9 SP** per developer per 2-week sprint.

| Factor | Value (SP) | Evidence |
| :--- | :--- | :--- |
| Base Scope (`baseScopeSp`) | `2.0` | Settings type, Pinia field, guarded assignment inside the existing loader, one reader with UK English constants, and two Jest specs. That is a few files of moderate logic, short of a new page shell. |
| UI / Styling / SDK (`uiAndSdkSp`) | `0.0` | No new screen, stylesheet, map, or browser SDK. Sibling stories draw the bar, card, form, and confirmation. |
| CMS / External (`cmsAndExternalSp`) | `1.0` | One large sentence catalogue on the existing Bloomreach document `vue-storefront/config`. No new API and no Engage template edit. |
| SSR / Blast Radius (`ssrAndBlastRadiusSp`) | `0.5` | `load()` runs inside `useAsync` on the default layout for every normal page. A missing group must not disturb header, product, registration, or checkout login. |
| **Total → Tier** | **`3.5` → `M`** | |

- **Why this size**: The work is the sentence catalogue and a reader in front of the settings the site already loads. The screens that display the sentences belong to the sibling stories. The extra half point is the shared loader, which leaves the header and checkout sentences in place when the document omits the group.
- **Sizing comparisons**: `BS-3431 (2.0 SP — logic for list page component display)` is the nearer finished shape for a contained logic change, and this story is larger because of the sentence catalogue and the shared loader. `BS-3801 (3.0 SP — test-ride request page shell)` is the page that reads this group, and it is named only to show which screen consumes the heading, the intro, and the section headings.
- **AI Agent Spec**: `.scratch/work/BS-3812/agent-tech-spec.md`
