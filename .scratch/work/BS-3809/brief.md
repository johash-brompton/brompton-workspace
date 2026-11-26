# BS-3809 — Minimise the sticky test ride bar (Colleague Refinement Brief)

> **🎯 Model Fit**: `Tier Standard` | **Operating Mode**: `Scout (Read-Only Product Code & Jira)`
> **Status**: `READY_FOR_TECH_SPEC` (4 GREEN / 0 RED Requirements)
> **Jira**: [BS-3809](https://brompton.atlassian.net/browse/BS-3809) | **Parent Epic**: [BS-3798](https://brompton.atlassian.net/browse/BS-3798)
> **Verified Codebase**: `brompton-vsf` branch `dev` @ `0a068e28` (`2026-10-21`)

---

## 1. Plain-English Colleague Walkthrough (Zero Manual File-Hunting)

### 1.1 What the Ticket Asks For (Customer & Business Goal)

A visitor who does not want the Test ride a Brompton bar taking up the screen can shrink it. The bar collapses into a small tab labelled Test ride. The chat button stays in its floating position. Tapping the tab shows the full bar again. If they move to another home page or article in the same visit, the bar stays minimised. The next visit shows the full bar again. Someone using a keyboard or a screen reader gets a name for the control and hears whether it is expanded or collapsed.

This is assumption A6 on [BS-3798](https://brompton.atlassian.net/browse/BS-3798). Feature Descriptions, saved by David Tidy at 16:34 UK time on 9 Oct 2026, still says the minimised bar collapses to a small tab, chat stays floating, and the bar stays minimised for the session. The same field still says the bar sits on Home and category pages (PLPs). The child story is more specific and newer. David Tidy edited this story's acceptance criteria at 16:59 UK time on 9 Oct 2026 (changelog `1180126`) and changed "Home page or PLP" to "Home page or article page". [BS-3808](https://brompton.atlassian.net/browse/BS-3808) received the same page change one minute earlier. The struck-through note on the epic, updated 13 Oct 2026, already drops category pages from the bar.

[BS-3810](https://brompton.atlassian.net/browse/BS-3810) owns when an article is allowed to show the bar: after the reader has scrolled past about 80% of the page. Until then, that story says the chat button floats on its own. This story owns the collapsed state. When the article is allowed to show the bar, a visit that already minimised it shows the tab.

The tab words are the fixed code text "Test ride". [BS-3812](https://brompton.atlassian.net/browse/BS-3812) confirmed on 22 Nov 2026 (contract C7) that Bloomreach has no tab label field, so this story does not call `useTestRideCopy`. The click and impression events, including minimise and restore, belong to [BS-3813](https://brompton.atlassian.net/browse/BS-3813). This story only changes the bar, so any analytics event waits for that story.

Asitha Navaratne wrote in Technical Analysis on 13 Oct 2026 that this needs a check against a weblayer, the banner a marketing tool can inject, because [BS-3808](https://brompton.atlassian.net/browse/BS-3808) named that route. The same afternoon he asked David Tidy, Kamil Stepien, and Nicolas Duhem for designs, including whether there is a close button. The acceptance criteria already answer that. The control minimises to a tab the visitor can open again. It does not remove the bar for good.

### 1.2 How the Website Works Today (Codebase Reality)

There is no bottom Test ride bar, and no control that collapses one. The sticky banner the content system can place is fixed to the top of the page, under the header. It has no minimise button. The existing product sticky bar is only on the bike page and is also fixed to the top.

Bloomreach Engage (the marketing system, called Exponea in the code) is already on every page. Its script can show a weblayer, which is a banner the script injects into the page. The site turns on non-personalised weblayers, so that script prepares them before anyone calls start. The layout then starts the script after the page has mounted. On a market whose BigCommerce channel setting asks for it, start waits until the visitor accepts marketing cookies in Cookiebot, the cookie dialog. No Vue file asks the script to show or reload a weblayer. A search of `brompton-vsf` on this commit finds no `sessionStorage`. The cart's priority memory uses `localStorage`, which is still there on the next visit.

There is no chat component in the repository. Cookiebot and any chat launcher arrive from a script the page or the tag manager injects. The top banner and the country picker both use the same stacking level, and nothing in the layout coordinates them with a chat button.

```mermaid
flowchart TD
    subgraph today [What the page does today]
        Snippet["Engage script in app.html prepares non-personalised weblayers"]
        Start["Layout calls exponea.start after mount, or after marketing consent when the market asks"]
        Top["Content sticky banner stays fixed under the header"]
        Snippet --> Start
        Start --> Top
    end
    subgraph thisStory [What this story adds once BS-3808 has a bar]
        Full["Full bar on Home, and on an article after the 80 percent scroll"]
        Flag["sessionStorage remembers minimised for this tab"]
        Tab["Small Test ride tab, chat launcher left where its script put it"]
        Full -->|"Minimise"| Flag --> Tab
        Tab -->|"Tap tab"| Full
    end
```

#### Key Existing Code Snippets

The marketing script is the long line in `app.html:6`. It lists `showWebLayer` and `reloadWebLayers`, and it calls `_preInitialize` when non-personalised weblayers are on. The readable part of that tag is the page config:

```7:15:brompton-vsf/app.html
          target: "https://api.uk.exponea.com",
          token: "{{ process.env.NUXT_ENV_EXPONEA_TRACKING_TOKEN }}",
          experimental: {
              non_personalized_weblayers: true
          },
          track: {
              visits: true,
          },
      });
```

Start itself can wait for marketing consent. The true/false value is a channel metafield loaded into the config store. This refinement did not read the live value for each of the 11 markets.

```9:18:brompton-vsf/composables/useExponeaStartup/index.ts
  if (process.client) {
    if (requireConsent) {
      window.addEventListener('CookiebotOnAccept', () => {
        if (window.Cookiebot?.consent?.marketing) {
          initializeExponeaSDK();
        }
      });
    } else {
      initializeExponeaSDK();
    }
  }
```

```35:37:brompton-vsf/stores/configStore.ts
    requireMarketingConsentForExponeaSdkInitialization: (state): boolean => {
      return Boolean(state.data?.configRequireMarketingConsentForExponeaSdkInitialization);
    }
```

The content sticky banner is a top bar. Its menu toggle announces a pressed state, which is a different announcement from expanded and collapsed. Leave this component alone.

```1:11:brompton-vsf/components/brompton/molecules/StickyBanner/StickyBanner.scss
.sticky-banner {
  --sticky-banner-z-index: 2;
  --sticky-banner-color: var(--c-black);

  color: var(--sticky-banner-color);
  background-color: var(--sticky-banner-background-color);
  position: fixed;
  top: var(--header-height);
  left: 0;
  right: 0;
  z-index: var(--sticky-banner-z-index);
```

---

## 2. How to Defend This in Refinement (Your 3-Minute Mental Model)

### 2.1 Your 30-Second Pitch to the Team
- **Point 1 (What already exists)**: Every page already loads the Bloomreach Engage script, and that script can inject a marketing banner before or after cookie consent depending on the market setting. The website has no bottom Test ride bar, no collapse control, and no memory that clears when the visit ends.
- **Point 2 (What we are changing surgically)**: On the bar from BS-3808, a button shrinks it to a Test ride tab and a tap on the tab opens it again. The browser keeps that choice in session storage for this tab only. The tab words come from the same per-market copy list as the rest of the bar. The article still waits until the reader has scrolled most of the way down before any of this appears.
- **Point 3 (What is blocked or needs PO confirmation)**: Product can leave this story as written. Asitha's weblayer check is answered from the page shell. The marketing script can show a banner. Nothing in the website reloads that banner when the visitor changes page, and the Test ride tab sentence lives in the website copy. The designs he asked for are covered by the acceptance criteria: a minimise control and a Test ride tab, with chat left floating.

### 2.2 Why This Design Is the Simplest Surgical Path (Ponytail Ladder)
- **What we reuse**: This story reuses the bar BS-3808 adds, a fixed "Test ride" code text for the tab (BS-3812 contract C7), and the browser session storage that empties when the tab closes. The content sticky banner and the bike-page sticky bar stay as they are.
- **Alternative we rejected & why**: A Bloomreach Engage weblayer, which Asitha named on BS-3808 and asked us to verify here. The script can show one, including a non-personalised one before `exponea.start()`. Nothing in the website shows or reloads a weblayer when the visitor moves between pages, and the tab sentence lives in the website copy document. A weblayer authored in Engage would sit outside that document and outside the unit tests.
- **System invariants protected**: Chat stays a script-injected control, with no personal data on this button. Category pages, the bike page, and `/find-a-store/test-ride` still do not mount the bar. The next visit shows the full bar, which matches the feature rule against remembering a request across visits. All 11 storefronts share the behaviour. The tab words follow the market copy, with UK English "Test ride" when a market leaves the field blank.

### 2.3 Likely Questions in Refinement & Your Ready Answers
1. **Q: *"Asitha said to check a weblayer. Why are we building this in the website?"***
   - **Your Answer**: The HTML shell already loads the Engage script and can prepare a non-personalised weblayer before start (`app.html:6-15`). Start may still wait for marketing cookies when that market's channel setting is on (`useExponeaStartup/index.ts:9-18`). No Vue file calls `showWebLayer` or `reloadWebLayers`, and the repo has no `sessionStorage`. The tab has to survive a move from the home page to an article and then show the full bar on the next visit. That state belongs on the bar component, reading session storage when it mounts. Engage would also miss the `minimisedTabLabel` string in the website copy.
2. **Q: *"If I minimise on the home page and open an article, do I see the tab straight away?"***
   - **Your Answer**: BS-3810 shows the article bar only after the reader passes about 80% of the page, and until then the chat button floats on its own. This story remembers the minimised choice for the visit. When the article is allowed to show the bar, it shows the tab. Before that scroll point the article looks the same as it does for someone who never minimised. On the home page the tab is there as soon as the bar is, because BS-3808 shows the home bar on load.

---

## 3. Requirements Feasibility & Blast-Radius Matrix

> **Epistemic Separation Rule**:
> - **Requested Behavior (Literal AC)**: Exact story wording.
> - **Current Codebase Reality**: Verified behavior at `0a068e28`.
> - **Working Fallback / Colleague Recommendation**: Provisional engineering approach until Product confirms.

| # | Requested Behavior (Literal AC) | Current Codebase Reality | Technical Feasibility | Blast Radius & Shared Callers | Working Fallback / Recommendation | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **AC1 Minimise** | Given the sticky bar is showing, when the visitor taps minimise, the bar collapses into a small "Test ride" tab and the chat button stays visible in its floating position. | No bottom bar exists. The content sticky banner is fixed to the top and has no collapse (`StickyBanner.scss:1-11`). No chat component exists. Engage can inject a weblayer (`app.html:6-15`) and no Vue file calls `showWebLayer`. | Feasible on the bar from BS-3808. | The new bar only. `StickyBanner.spec.ts` and the bike-page `ProductStickyBar` stay untouched. | A button on the bar sets a minimised flag. The tab shows the fixed code text "Test ride" (BS-3812 C7). The chat node is not inside the bar, so collapsing the bar does not move it. | `GREEN` |
| **AC2 Restore** | Given the bar is minimised, when the visitor taps the tab, the full bar is shown again. | No tab exists. | Feasible. | Same component. | The tab is a button that clears the minimised flag for the current view and writes that back to session storage. | `GREEN` |
| **AC3 Session** | Given the visitor minimised the bar, when they move to another home page or article page in the same session, the bar stays minimised, and it shows in full again on the next visit. Edited at 16:59 on 9 Oct 2026 from "PLP" to "article page". | No `sessionStorage` in `brompton-vsf`. `localStorage` in `useCart/index.ts:398-407` survives the next visit. BS-3810 shows the article bar only after about 80% scroll. | Feasible in the browser. Session storage is not readable during server render, so the first paint after a reload in the same tab can show the full bar for a moment, then collapse. | Layout-level bar state. Category pages, the bike page, and the request page do not mount it (BS-3808). | Key such as `testRideBarMinimised=1` in `sessionStorage`. Read it on mount. Do not use `localStorage`. On an article, apply the flag only once BS-3810 has allowed the bar on screen. | `GREEN` |
| **AC4 Accessible control** | When a screen reader or keyboard reaches the minimise control, it has an accessible name and announces its expanded or collapsed state. | The content banner's menu trigger uses `aria-pressed` (`StickyBanner.vue:23`). That component is a different bar. | Feasible with a real `<button>`. | New control only. | `aria-expanded` on the same button in both states. Expanded name "Minimise test ride". Collapsed name is the visible tab text. | `GREEN` |

---

## 4. 3-Bucket Scenario Triage Summary

### Bucket A — Straightforward & Settled (Silently Resolved — Do Not Ask PO)
- **Sibling contract BS-3812#C7 (22 Nov 2026)**: BS-3812 lists this story as a consumer of C7, which says Bloomreach has no `testRideFormConfig` tab label field, so "Test ride" stays code text here and this story does not call `useTestRideCopy`. This replaces the earlier plan to read `minimisedTabLabel`. It matches the acceptance criteria ("Test ride" tab), so no PO question.
- **Home and articles, not category pages**: David Tidy, 9 Oct 2026 16:59, changelog `1180126`, replaced "Home page or PLP" with "Home page or article page". BS-3808's matching edit is changelog `1180125` at 16:58. Feature Descriptions still says "Home and PLPs" and was last saved at 16:34 (changelog `1180106`), before those child edits. The epic comment updated 13 Oct 2026 strikes through the category-page question.
- **Sync 7 Nov 2026 (no requirement change)**: Kamil Stepien moved this story to Dev Refinement on 3 Nov 2026 (status, sprint, and rank edits only). The story text and comments are unchanged since 9 Oct and 21 Oct. David Tidy edited the epic Feature Descriptions on 27 Oct 2026 (changelog `1189218`). He marked prototype 1.4 as "DO NOT USE", added prototype 1.8 (`online-booking-1.8.html#future/testride`), and dropped assumptions A2, A3, and A7. Assumption A6 is word for word the same, so every row in section 3 still holds. The 1.8 prototype may hold the designs Asitha asked for on 13 Oct, and nobody has compared it with this story yet.
- **Minimise, not a permanent close**: The four scenarios require a tab and a restore. Asitha's comment at 06:59 UK time on 13 Oct 2026 asks for designs "i.e. close button etc." The acceptance criteria are the design for behaviour. An icon-only minimise button is fine when the accessible name is present.
- **Weblayer is not the build**: Technical Analysis on 13 Oct 2026 asks to verify a weblayer. `app.html:6-15` can prepare a non-personalised weblayer before start. `useExponeaStartup/index.ts:9-18` may delay `start` until marketing consent. No application code calls `showWebLayer` or `reloadWebLayers`. The tab label is website copy (`minimisedTabLabel` on BS-3812). The feature text says the work is built in Alokai, the Vue Storefront website. Put the control on the Vue bar.
- **Next visit shows the full bar**: The scenario says so. Feature Descriptions lists "Remembering a request across visits" as out of scope for the request itself. `localStorage` would keep the tab on the next visit. `sessionStorage` clears when the tab closes. The first paint after a reload in the same tab can flash the full bar, because session storage is only available in the browser.
- **Article scroll gate stays with BS-3810**: "The bar stays minimised" is the state. BS-3810 decides when an article may show the bar. Before 80% scroll, chat floats alone. After that, a minimised session shows the tab.
- **Analytics stay with BS-3813**: That story fires an event when the visitor minimises or restores. This story only changes the flag. Do not add a dataLayer push here.
- **Chat has no Vue owner**: There is no chat component. Keep the launcher outside the bar so collapsing the bar does not hide it. Do not invent a chat vendor.

### Bucket B — Technical Feasibility Mismatches (Escalated in `po-questions.md`)
- None. The four scenarios fit the browser once BS-3808 has a bar. The weblayer limit is an engineering choice, recorded above, and does not change what the customer is promised.

### Bucket C — True Business / Customer Contradictions (Escalated in `po-questions.md`)
- None. The 16:59 article-page edit, assumption A6, and the BS-3810 scroll gate describe one visit: remember minimised, and show the tab only on a page that is allowed to show the bar.
