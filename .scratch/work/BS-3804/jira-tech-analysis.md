# BS-3804 — Size-Adaptive Jira Technical Analysis (`jira-tech-analysis.md`)

> **Audience**: Product Owner, Delivery Lead, QA, Developers (Three Amigos).
> **Dashboard Copy Block**: Copy the fenced block below into the Jira **Technical Analysis** field (`customfield_11167`).
> **Complexity Tier**: `L` — Dev Total SPs `4.0` (new form section, a shared server-validation change, and an Engage profile field).
> **AI Agent Detail**: The full 9-Point implementation spec lives in `agent-tech-spec.md` (not pasted into Jira).

---

## Copy-Ready Block for Jira `Technical Analysis` Field

````markdown
# Technical Analysis — BS-3804: Request form — contact details, T&Cs, opt-in and validation

- **Target Repository**: `brompton-vsf` (the headless storefront, also called Alokai or Vue Storefront, that renders the customer's pages)
- **Verified Against**: `dev` @ `0a068e28`
- **Complexity Tier**: `L Deep Feature Breakdown`
- **Dev Total SPs**: `4.0 SP` (~4 tracked developer days; `1 SP` ≈ 4 hours coding, unit tests, story testing, and PR)
- **Specification Basis**: Final Agreed Requirements

---

## 1. What the customer sees today, and what changes

- **Today**: A customer who wants a test ride does it in a small pop-up over a shop's page. That pop-up asks for a first name, last name, an optional phone, an email, one bike from a dropdown, a preferred date and time, an optional message, and a marketing tick. It has no terms tick and no terms panel, and the phone box does not start with a country dialling code. The Send button stays greyed out until every field is valid, so a customer can never press Send on a form with a mistake in it.
- **After this story**: The new test-ride request page (the page that BS-3801 builds) gains its own "Your contact details" section. The customer fills in a first name, a last name, an email, and a phone that already starts with the dialling code for the shop they are on. They must tick a required terms and conditions box, and they may tick an optional marketing box. The terms link opens a panel with the legal wording. When they press Send Request with anything missing or wrong, or with terms unticked, the page marks every problem, jumps to the first one, and does not send. When the request does go through, the bikes they chose are written onto their customer profile, and a ticked marketing box records their consent for their market.
- **Open assumption**: There is no open assumption. David Tidy's acceptance criteria, last saved at 16:53 UK on 9 Oct 2026, and the later Feature Descriptions on the parent epic agree. The only outside dependency is Legal's terms wording, which lands through BS-3812.

## 2. How the journey runs

1. The customer reaches the request page after choosing their bikes (owned by BS-3802) and their shop (owned by BS-3803). The new contact section shows four empty fields, a phone box pre-filled with the shop's dialling code, an unticked required terms box, and an unticked optional marketing box.
2. The customer clicks a field, and the browser offers details it already remembers, because each input carries a standard autofill hint.
3. The customer opens the terms link, and a panel slides up with the legal wording that market editors maintain in Bloomreach, the content system. Until Legal publishes that wording, the panel opens empty and the tick still works.
4. The customer presses Send Request. If a field is empty or invalid, or the terms box is unticked, the page highlights each problem, scrolls up to the first one so it sits below the header, and sends nothing.
5. When every field is valid and the terms box is ticked, the request goes out through the same send path the shop pop-up already uses. The chosen bikes are written onto the customer's profile as one comma-separated line, and a ticked marketing box records consent for the shop's market.

## 3. Content, admin, and external systems

- **Bloomreach content (the market-copy system)**: The field labels, the single phone error, and the terms-panel wording all come from the config keys that BS-3812 reserves. A market editor fills these in per storefront. When a market has not filled the terms wording in, the panel opens empty, the missing key is logged, and the customer can still tick the box and send.
- **Bloomreach Engage (the customer-profile and campaign-email system)**: A successful request writes the chosen bikes onto the customer's profile as a single value such as `C Line, Electric C Line`, and a ticked marketing box records consent for the shop's market the same way the pop-up does today. An unticked box still records only critical-updates consent, which this story does not change.

## 4. Where the work lands

- **`brompton-vsf` / the "Your contact details" section of the test-ride request page**: A new section on the BS-3801 page holds the four fields, the phone box with its dialling-code default, the required terms box, the optional marketing box, and the Send Request button. The button stays pressable when the form is wrong, marks every problem, and scrolls to the first one using the page's existing header-aware scroll helper.
- **`brompton-vsf` / the terms panel**: The terms link opens the site's existing dialog component and shows the market's legal wording from config.
- **`brompton-vsf` / the shared test-ride send service**: The server check learns to accept an empty preferred date and time, so the new form (which has no date) can send. The shop pop-up still sends both, so its journey is unchanged. The customer-profile update gains the chosen-bikes value.

## 5. Limits, markets, and stories we depend on

- **What the platform cannot do**: The website cannot pull a live dialling code from a phone library, because the storefront ships no such package. Instead the eleven dialling codes come from a fixed map keyed to the country each storefront already stores as its default search centre, so every market starts the phone box with the right code and the customer can change it.
- **The 11 regional shops**: Every storefront shows the same contact section and the same validation, and each one starts the phone box with its own dialling code. The starting codes are Belgium +32, France +33, Germany +49, Italy +39, Japan +81, Netherlands +31, Singapore +65, Spain +34, United States +1, and +44 for both the United Kingdom and Global, because Global's default search centre is Great Britain. Labels and the phone error read each market's own Bloomreach copy, and a market that has not published its terms wording opens an empty panel.
- **Stories that must land first**: BS-3801 builds the request page and keeps the shop pop-up as it is, so this section has somewhere to live. BS-3802 owns the bike control and the comma-separated string this section sends to the profile. BS-3803 owns the chosen shop. BS-3812 owns the copy keys, including the terms wording. This story does not wait on BS-3805, which later writes the submission time into the shop email, and it does not add the new analytics event, which BS-3813 owns.

## 6. What stays as it is, and what QA should try

- **Stays as it is**: The shop-page test-ride pop-up keeps its current fields, including the preferred date and time, its optional phone, and its greyed-out Send button. Account registration keeps its own terms label and its autofill-off behaviour. The shop search and the shop list are untouched.
- **What QA should try**:
  - On the UK shop, open the request page and confirm the phone box starts with +44 and the contact fields are empty.
  - On the Germany shop, open the request page and confirm the phone box starts with +49.
  - Press Send Request with the terms box unticked and confirm the page highlights the terms box, scrolls to the first problem, and sends nothing.
  - Leave the email blank or type an invalid email, press Send Request, and confirm it is highlighted and nothing is sent.
  - Fill every field correctly, tick terms, and send; confirm the request goes through with no preferred date entered.
  - Choose two bike lines, send, and confirm the customer profile records both bikes as one comma-separated line.
  - Tick the marketing box, send, and confirm marketing consent is recorded for that market.
  - Open the terms link and confirm the panel shows the market's legal wording, or opens empty where Legal has not published it yet.
  - Click into a contact field and confirm the browser offers remembered details.
  - Open the shop-page test-ride pop-up and confirm it still works exactly as before, including its date and time fields.

## 7. Estimated effort

- **Dev Total SPs**: `4.0 SP` (~4 tracked developer days)
- **Why this size**: Base `2.5` (a new multi-field form section plus a small server-validation change and a profile field, across three to five files) + UI and browser SDKs `0.5` (the terms panel, the scroll-to-first-error behaviour, and the phone field with its dialling-code prefix) + content and external systems `0.5` (reading the BS-3812 copy keys and writing the chosen bikes onto the Engage profile) + server render and shared-page risk `0.5` (the shared send service also serves the shop pop-up, so the change is isolated so that pop-up keeps working).
- **Whether to split**: Keep this as one story. The form section, its validation, and the server change that lets a date-free request send are one journey, and splitting them would leave a form that cannot submit.
````

---

## Dev Total SPs Calculation & Benchmark Breakdown (Do Not Paste into Jira)

> Brompton rule: **`1.0 SP` ≈ 1 developer day ≈ 4 hours** of tracked coding, unit tests, story testing, and PR creation. Sprint capacity ≈ **9 SP** per developer per 2-week sprint.

| Factor | Value (SP) | Evidence |
| :--- | :--- | :--- |
| Base Scope (`baseScopeSp`) | `2.5` | New "Your contact details" section component on the BS-3801 page, plus a small Joi schema change and a profile-property addition in `integrations/src/testRide/testRideService.ts`, plus a fixed dialling-code map. Three to five files with moderate validation and send logic. |
| UI / Styling / SDK (`uiAndSdkSp`) | `0.5` | Terms panel via the existing `SfModal`, scroll-to-first-error via `getElementScrollPosition` (`helpers/ui-helpers.ts:31-38`), validation states, and the phone field with a dialling-code prefix. No Maps/Places SDK. |
| CMS / External (`cmsAndExternalSp`) | `0.5` | Reads the BS-3812 Bloomreach config keys (labels, phone error, `termsSheetBody`) and adds `bike_type` to the Engage customer-profile command (`testRideService.ts:124-129`). |
| SSR / Blast Radius (`ssrAndBlastRadiusSp`) | `0.5` | The shared `testRideService.ts` Joi schema and profile command also serve the shop-page overlay; the Joi change (`testRideDate`/`testRideTime` allow empty) must leave the overlay's success path unchanged. |
| **Total → Tier** | **`4.0` → `L`** | |

- **Why this size**: This is a full contact section with required and optional fields, a dialling-code default per market, a terms panel, send-time validation that scrolls to the first error, and two shared-service changes (a relaxed server check and a new profile field). The work spans a new component, the page it lives on, the market-copy config, and the shared test-ride send service, which pushes it to the 4.0 band and Tier L even though it is a single repository.
- **Sizing comparisons**: `BS-3813 (1.0 SP — single new analytics event, no form)` is deliberately smaller and shows how much the contact fields, validation, and server change add on top. `BS-3801 (2.5-class SP — builds the request page shell this section drops into)` is the sibling page shell this story fills, named only to place the work, not as the size anchor. `BS-3429 (5.5 SP — Store Finder Google Maps and marker vertical slice)` sits above this one because it added a browser mapping SDK, which this story does not.
- **AI Agent Spec**: `.scratch/work/BS-3804/agent-tech-spec.md`
