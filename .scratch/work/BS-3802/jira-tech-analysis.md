# `BS-3802` — Size-Adaptive Jira Technical Analysis (`jira-tech-analysis.md`)

> **🎯 Model Fit**: Tier Standard | **Operating Mode**: Scout (Read-Only Product Code)
> **Audience**: Product Owner, Delivery Lead, QA, Developers, and optionally HoSE (Three Amigos).
> **Dashboard Copy Block**: Copy the fenced block below into the Jira **Technical Analysis** field (`customfield_11167`).
> **Complexity Tier**: **M** — `2.5` Dev Total SPs (single repository, form control on the request page).
> **AI Agent Detail**: The full 9-Point implementation spec lives in `agent-tech-spec.md` (not pasted into Jira).

---

## Copy-Ready Block for Jira `Technical Analysis` Field

````markdown
# Technical Analysis — BS-3802: Request form: choose model(s) of interest

- **Target Repository**: `brompton-vsf`
- **Verified Against**: `dev` @ `0a068e28`
- **Complexity Tier**: M — Standard Three-Amigos Spec
- **Dev Total SPs**: `2.5 SP` (~2.5 tracked developer days; `1 SP` ≈ 4 hours coding, unit tests, story testing, and PR)
- **Specification Basis**: Working Fallback pending PO reply on Question 1

---

## 1. What the customer sees today, and what changes

- **Today**: A customer who wants a test ride opens a shop from Find a Store and fills in the Book a Test Ride form on that shop. The form asks for one bike line, taken from the ranges that shop is listed as selling, and the last choice is Not Sure. Find a Store has a separate Bike Type list. It starts on All Bike Types and keeps shops for one line at a time. The bike page sends the customer to Find a Store without naming a line. The request page at `/find-a-store/test-ride` is not on the site yet.
- **After this story**: BS-3801 creates that request page. This story fills the Model(s) section. The field opens on Any model. Opening it shows two groups. Pedal is T Line, C Line, P Line, G Line, and A Line. Electric is Electric T Line, Electric C Line, Electric P Line, and Electric G Line. The names the customer picks appear in the field in that group order, so C Line stays ahead of Electric C Line. Choosing Any model clears the specific lines. Choosing a line clears Any model. Clearing the last chosen line returns the field to Any model. When the address carries one of those nine names, that line is already selected and the customer can add more. A missing or unknown name leaves the field on Any model. The shops in the Closest store section stay as they were, and every line in the two groups stays clickable. Renewed bikes are absent from the list.
- **Open assumption**: Product has not chosen what a model choice does to the shop list. One reading keeps every participating shop on the list and leaves every line clickable. The other shortens the list to shops listed as selling every chosen line, and greys out a line the chosen shop is not listed as selling. If Product does not reply before planning, we build the first reading. The field keeps the chosen names, or the words Any model, so the email to the shop can include them.

## 2. Content, admin, and external systems

- This story does not add a content field, an environment variable, or a new call to the dealer directory. Bloomreach (the content system editors use for market copy) already supplies the Model(s) heading from the request page. The nine line names, and the words Any model, are fixed English, in the same way Find a Store shows All Bike Types and A Line in English on every regional shop. When a market has not filled that heading, the page shows Model(s). The line names stay English on every shop.
- The control does not look up whether a demo bike is in the shop today. Until Product replies, choosing a line leaves the shop list unchanged.

## 3. Where the work lands

- **`brompton-vsf` / Model(s) section**: We add the model control inside the Model(s) section on the request page (`pages/TestRide/TestRide.vue`, which BS-3801 creates and which is not in the site code today). The control stores the chosen labels, or Any model.
- **`brompton-vsf` / bike page**: This story reads `model` on the web address. BS-3811 owns the Test ride a Brompton link on the bike page and writes that name. A matcher in this story turns a product name into one of the nine lines, and Electric C Line wins over C Line, so the bike page and this form share one match.

## 4. What stays as it is, and what QA should try

- **Stays as it is**: Find a Store's Bike Type list still starts on All Bike Types and still keeps shops for one line at a time, in today's order. Book a Test Ride on a shop page still asks for one line and still ends with Not Sure. A model choice on the request page leaves the Find a Store shop list on its own search.
- **What QA should try**:
  - Open the request page from Find a Store, or type the address with no model on it, and confirm the field shows Any model.
  - Open the list and confirm Pedal shows T Line, C Line, P Line, G Line, and A Line, while Electric shows Electric T Line, Electric C Line, Electric P Line, and Electric G Line. Renewed and Electric A Line should be absent.
  - Choose Electric C Line and then C Line. The field then shows C Line followed by Electric C Line, and Any model is cleared.
  - Choose Any model and confirm the specific lines clear and the field reads Any model.
  - Clear the last chosen line, and the field returns to Any model.
  - Once BS-3811 sends the name, open the request page from a C Line bike page. C Line arrives selected and P Line can be added.
  - Load the request page with `model` set to a name outside the nine lines, and the field falls back to Any model.
  - After choosing C Line, look at the Closest store section. The same shops remain and every line in both groups stays clickable.
  - On the Japan shop, the model list shows Any model and the line names in English.
  - On a shop page, Book a Test Ride still offers one line and ends with Not Sure.
  - On Find a Store, setting Bike Type to A Line still keeps only shops for that one line.

## 5. Estimated effort

- **Dev Total SPs**: `2.5 SP` (~2.5 tracked developer days)
- **Why this size**: Base `2.0` covers the model control, the rules for Any model and the chosen lines, the name match, and the unit tests. UI and browser SDKs `0.5` covers the grouped list and the names in the closed field. Content and external systems `0.0` because this story adds no content field and no dealer call. Server render and shared-page risk `0.0` because the choice lives on this page and Find a Store's shared shop list stays untouched. The finished comparison is `BS-3431 (2.0 SP — logic for list page component display)`. This story is half a point higher because the customer opens a grouped list. `BS-3801 (3.0 SP — request-page shell)` is the page this section fills, and it is not the sizing comparison.
````

---

## Dev Total SPs Calculation & Benchmark Breakdown (Do Not Paste into Jira)

| Factor | Value (SP) | Evidence |
| :--- | :--- | :--- |
| Base Scope (`baseScopeSp`) | `2.0` | New model control, selection rules, query read, product-name matcher, and unit tests. The page file belongs to BS-3801. Two to four files of moderate logic. |
| UI / Styling / SDK (`uiAndSdkSp`) | `0.5` | Grouped checkbox list and the closed field that shows the chosen names. No map and no Places SDK. |
| CMS / External (`cmsAndExternalSp`) | `0.0` | No Bloomreach field, no environment variable, and no Randem call. Line names stay the English strings Find a Store already prints. |
| SSR / Blast Radius (`ssrAndBlastRadiusSp`) | `0.0` | The choice is local state on the request page, read from the address. `getFilteredStores`, `sf_results`, and the Book a Test Ride overlay stay untouched. |
| **Total → Tier** | **`2.5` → `M`** | `2.0–3.5` selects Tier M. Single repository, so no frontier-model escalation. |

- **Why this size**: The work is a form control with selection rules and a name match, plus a grouped list the customer opens. It does not add a content field or touch the shared shop list, so those two factors stay at zero.
- **Sizing comparisons**: `BS-3431 (2.0 SP — logic for list page component display)`. `BS-3801 (3.0 SP — request-page shell)` is the page this section fills. It has not shipped, and it is not the sizing comparison.
- **AI Agent Spec**: `.scratch/work/BS-3802/agent-tech-spec.md`
