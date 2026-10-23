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
- **Dev Total SPs**: `3.5 SP` (~`3.5` tracked developer days; `1 SP` ≈ 4 hours coding, unit tests, story testing, and PR)
- **Specification Basis**: Final Agreed Requirements. No Working Fallback is waiting on a Product reply.

---

## 1. What the customer sees today, and what changes
- **Today**: On a store page, Book a Test Ride opens a panel on that same page. The field labels on that panel come from the website's translation files. The marketing tick is the one sentence that already comes from the market's site settings. Bloomreach is the content system editors use to change those settings for each market, and the document is `vue-storefront/config`. Vue Storefront, also called Alokai, is the website. The request page, the sticky test ride bar, the card inside an article, and the confirmation panel are later stories.
- **After this story**: An editor can change the new journey's sentences for one market in that document, and the change goes out without a code release. The sentences cover the button (the story's example is "Test ride a Brompton"), the bar, the card heading and body, the request-page heading, intro, and section headings, the field labels and their errors, the Send Request label, the terms text, the three What to expect lines (photo ID, a card, and a security hold), the confirmation wording, the availability note, the message shown when test rides are unavailable in that market, and the subject line of the acknowledgement email. The other stories draw those screens and read this group. When a market leaves a sentence blank, the customer sees the UK English wording shipped with the website, and the site writes that key name to the error log.
- **Open assumption**: There is no open assumption. The acceptance criteria saved on 9 October 2026 are the build. The field list posted on 15 October was checked against those criteria and the sibling stories.

## 2. Content, admin, and external systems
- Editors add one group of test ride sentences on each market's `vue-storefront/config` document. A filled sentence is what the customer sees on the new screens. A blank sentence shows the UK English wording shipped in the website, and the error log records the key name with no customer name, email, or phone.
- Legal publishes the terms panel, including the security-hold clause and the privacy policy link. Until that text is in the document, the panel is empty and the empty value is logged. When the checkbox label itself is blank, the label shows "I agree to the test ride terms and conditions".
- Registration, checkout login, and the current Book a Test Ride panel keep sharing the marketing tick sentence they already use.
- Bloomreach Engage, the system that sends the shop and customer emails, keeps the email layout. The acknowledgement subject is the email line this group holds. BS-3805 and BS-3806 send those emails.
- BS-3801 places the hero image on this same group. The sentences in this story are what that page reads for the heading, the intro, and the three section headings.
- The loader keeps requesting the current market's document during the first server render of the normal page layout. Each regional shop has its own document. A blank sentence shows the shipped UK English wording on that shop, including a shop such as France, until an editor fills it in. Global has its own document as well, so a blank sentence there is that same shipped wording.

## 3. Where the work lands
- **`brompton-vsf` / site settings**: The settings type, the in-memory store the pages already read, and the loader gain this group. The loader still copies the header, product, registration, and checkout sections the way it does today. A market document that omits the group leaves those sections as they are.
- **`brompton-vsf` / wording for the new test ride screens**: The reader returns the market sentence when it contains text, and the shipped UK English sentence when the value is blank. It writes the blank key to the error log once for that running page. The request page, the bar, the card, and the confirmation panel call this reader when those stories are built.
- **`brompton-vsf` / Book a Test Ride on a store page**: That panel keeps the translation files for its field labels, including Preferred Date and Time and Send Message. Date, time, and the free-text message stay on that panel.

## 4. What stays as it is, and what QA should try
- **Stays as it is**: The header logo and menu, product delivery text, checkout login, and registration keep the sentences they read today. Find a Store search is unchanged. Book a Test Ride on a store page keeps its current labels in each language the translation files already provide.
- **What QA should try**:
  - On a United Kingdom store page, open Book a Test Ride and confirm the labels are still First Name, Last Name, Phone Number, Email Address, Bike Type, Preferred Date and Time, and Message, with Send Message as the button, and the marketing tick still shows the sentence from the existing site settings.
  - On the French shop, open that same panel and confirm the field labels are still French, while the marketing tick still matches the French settings sentence.
  - Run the test ride copy unit test with the button label set to a filled sentence and the form heading left blank. The filled sentence comes back, the heading resolves to "Try a Brompton", and the error log names the blank key with no customer name, email, or phone in that line.
  - In that same unit test, leave the terms text empty. The result is an empty string and a log line for that key. A blank checkbox label resolves to "I agree to the test ride terms and conditions".

## 5. Estimated effort
- **Dev Total SPs**: `3.5 SP` (~`3.5` tracked developer days)
- **Why this size**: Base 2.0 covers the settings type, the store field, the loader assignment, the reader, and the unit tests. UI and browser SDKs are 0.0, which covers the screens the sibling stories draw. Content and external systems are 1.0, which covers the large sentence catalogue on the existing Bloomreach document. Server render and shared-page risk is 0.5, which covers the loader that runs for every normal page, so a market document that omits the group leaves the header and checkout sentences as they are.
````

---

## Dev Total SPs Calculation & Benchmark Breakdown (Do Not Paste into Jira)

> Brompton rule: **`1.0 SP` ≈ 1 developer day ≈ 4 hours** of tracked coding, unit tests, story testing, and PR creation. Sprint capacity ≈ **9 SP** per developer per 2-week sprint.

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
