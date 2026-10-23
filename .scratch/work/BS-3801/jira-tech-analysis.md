# `BS-3801` — Size-Adaptive Jira Technical Analysis (`jira-tech-analysis.md`)

> **🎯 Model Fit**: Tier Standard | **Operating Mode**: Scout (Read-Only Product Code)
> **Audience**: Product Owner, Delivery Lead, QA, Developers (Three Amigos).
> **Dashboard Copy Block**: Copy the fenced block below into the Jira **Technical Analysis** field (`customfield_11167`).
> **Complexity Tier**: **M** (Standard Three-Amigos Spec), `3.0` Dev Total SPs.
> **AI Agent Detail**: The full 9-Point implementation spec lives in `agent-tech-spec.md` (not pasted into Jira).

---

## Copy-Ready Block for Jira `Technical Analysis` Field

````markdown
# Technical Analysis — BS-3801: Request page: /find-a-store/test-ride layout and intro

- **Target Repository**: `brompton-vsf`
- **Verified Against**: `dev` @ `0a068e28`
- **Complexity Tier**: M — Standard Three-Amigos Spec
- **Dev Total SPs**: `3.0 SP` (~`3.0` tracked developer days; `1 SP` ≈ 4 hours coding, unit tests, story testing, and PR)
- **Specification Basis**: Final Agreed Requirements (acceptance criteria as saved on 21 October 2026). No Working Fallback is waiting on a Product reply. The desktop and mobile split is agreed but not yet created.

---

## 1. What the customer sees today, and what changes
- **Today**: Opening `/find-a-store/test-ride` reaches the site's catch-all page. That catch-all shows a Bloomreach page when editors have published one at that address, and a page-not-found error when they have not. Bloomreach is the content system editors use to publish pages and sentences for each market without a code release. On a store page, Book a Test Ride opens a panel on that same page. The store list on Find a Store links through to the store page.
- **After this story**: In a market that has participating stores, `/find-a-store/test-ride` shows a hero image, a heading, and a short intro, then three empty sections in this order: the model section, the Closest store section (with an empty map area that BS-3803 fills), and the contact details section. The page ends after the form, so the hire, subscription, and frequently asked questions content does not appear on it, and the site footer follows as on every page. The site header stays on the page. The page shows no sticky bar and no booking tray. A test-ride action on a store page or on Find a Store keeps the screen it uses today.
- **Open assumption**: Asitha confirmed on 21 October that this ticket will be split into desktop and mobile, and that desktop designs will be provided. Until the second ticket exists, we assume BS-3801 keeps the address, the settings group, the page shell, and the mobile layout, and the new ticket takes the desktop layout once its designs arrive.

## 2. Content, admin, and external systems
- Editors add one optional group, `testRidePageConfig`, on each market's Bloomreach site settings (`vue-storefront/config`). The group holds the hero image, the image's alt text, the heading, the intro, and the three section headings. This story adds the hero image because the acceptance criteria say the image comes from these settings. BS-3812 catalogues the heading, the intro, and the section headings, and this story places the image field beside those sentences.
- When a market has not filled a sentence in, the page shows the UK English wording quoted in the acceptance criteria: the heading "Try a Brompton" and the intro "Submit this form and the store will contact you to schedule an appointment." The section headings fall back to "Model(s)", "Closest store", and "Contact details". The page draws no hero image when the image field is empty, because the website has no default picture. The page writes each missing sentence once to the error log, and that log line contains no customer data.
- The new page replaces anything editors may have published in Bloomreach at `/find-a-store/test-ride`, because the page shows nothing after the form. Editors should hear about that before release.
- This story adds no environment variable, no call to Randem Retail (the dealer directory Find a Store already uses), and no change to checkout or to the integration services.

## 3. Where the work lands
- **`brompton-vsf` / the test ride request page**: A new page draws the hero, the heading, the intro, the three empty sections, and the empty map area inside Closest store, and it ends there. The page reads its wording from the Bloomreach settings the site layout already loads.
- **`brompton-vsf` / the address list**: The address `/find-a-store/test-ride` is registered beside Find a Store, and only while Find a Store itself is switched on. It is its own page. A page placed inside Find a Store would still show today's store search, because Find a Store has no slot for a nested page.
- **`brompton-vsf` / Bloomreach settings loading**: The settings type, the settings store, and the loader each gain the optional group. The loader keeps today's behaviour for every existing page. The UK English sentences live on the new page only, so a missing test-ride sentence leaves product pages, checkout, and bike registration as they are.
- **`brompton-vsf` / Find a Store search and map**: The new page leaves both of them on Find a Store. The search keeps its results in a value shared with Find a Store, and a second search would replace the list a customer sees after they return to Find a Store. A click on a Find a Store pin opens a store page, so this page draws its own empty map area and waits for the next story to fill it.

## 4. What stays as it is, and what QA should try
- **Stays as it is**: Find a Store and each store page keep their search, their map, and the Book a Test Ride panel. The header stays on the new page. The search box stays visible on the shops that sell online, and it stays hidden on Global, where that shop has commerce switched off. The page collects no name, email, or phone, and it sends no new analytics event.
- **What QA should try**:
  - With Find a Store switched on, open `/find-a-store/test-ride` on the UK shop and confirm the hero, the heading, the intro, and the three empty sections appear in the order model, Closest store, contact details.
  - Scroll past the contact details section and confirm only the site footer follows, with no hire, subscription, or frequently asked questions content.
  - Open the same address on France while that market's settings group is still empty, and confirm the UK English sentences appear and the hero image is absent.
  - On the new page, look for a product sticky bar and a booking panel, and confirm both are absent.
  - From Find a Store, open a store page, press Book a Test Ride, and confirm the panel still opens on that store page.
  - Open `/find-a-store` and confirm the search, the result list, and the map behave as they do today.
  - Switch Find a Store off in a test environment, open `/find-a-store/test-ride`, and confirm this new page is absent.

## 5. Estimated effort
- **Dev Total SPs**: `3.0 SP` (~`3.0` tracked developer days)
- **Why this size**: Base `2.5` (one new page, one address, the settings type, the settings store, the loader, and unit tests) + UI and browser SDKs `0.0` (a single column and an empty map area, with the map itself left to the next story) + content and external systems `0.5` (the new optional Bloomreach group and its missing-field handling) + server render and shared-page risk `0.0` (the page leaves the shared Find a Store results alone). The closest finished comparison is BS-3662 (2.5 SP — converting Login from a popup into its own page). This story sits half a point higher because of the new settings group. The 3.0 covers the whole page, so the desktop and mobile split will divide it, and the desktop ticket gets its own estimate once its designs are attached.
````

---

## Dev Total SPs Calculation & Benchmark Breakdown (Do Not Paste into Jira)

> Brompton rule: **`1.0 SP` ≈ 1 developer day ≈ 4 hours** of tracked coding, unit tests, story testing, and PR creation.

| Factor | Value (SP) | Evidence |
| :--- | :--- | :--- |
| Base Scope (`baseScopeSp`) | `2.5` | New page shell, sibling route, settings type, store, and loader, plus two spec files. This is the new-page-shell band. |
| UI / Styling / SDK (`uiAndSdkSp`) | `0.0` | One responsive column and an empty map box. The Maps work belongs to BS-3803 (3.5+ base — closest-store map slice). |
| CMS / External (`cmsAndExternalSp`) | `0.5` | One new optional Bloomreach group with UK English fallbacks for every field. The pre-coding check of the `/find-a-store/test-ride` content page was dropped when A3 was withdrawn on 21 Oct, which did not move the score below the 0.5 step. |
| SSR / Blast Radius (`ssrAndBlastRadiusSp`) | `0.0` | The page never calls `useStoreFinder()`, so the shared `sf_results` value stays on Find a Store. |
| **Total → Tier** | **`3.0` → `M`** | |

- **Why this size**: The story is one new routed page with a small settings group. That sits just above a plain page conversion. The extra half point is the Bloomreach group, because the page reads a group that does not exist yet and has to handle every missing field.
- **Sizing comparisons**:
  - `BS-3662 (2.5 SP — Convert Login from popup to dedicated page: a new page, a new route above the catch-all, and a header change)`. Same page-and-route shape. BS-3801 adds the optional settings group, so it is half a point higher.
  - `BS-3679 (2.5 SP — Convert Account Creation from popup to dedicated page: the same page-and-route shape as BS-3662)`.
- **Desktop and mobile split (21 Oct, not yet created)**: The 3.0 SP is the whole page. Recheck it when the second ticket appears. If BS-3801 keeps the shell plus mobile, it is likely to land near 2.5 SP, and the desktop ticket is sized from its designs.
- **Siblings this page shell serves (sizing context, and these stories have not shipped)**: BS-3802 fills the model section, BS-3803 fills Closest store and the map, and BS-3804 fills contact details.
- **AI Agent Spec**: `.scratch/work/BS-3801/agent-tech-spec.md`
