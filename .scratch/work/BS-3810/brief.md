# BS-3810 — Article: inline test ride card and scroll-triggered bar (Colleague Refinement Brief)

> **🎯 Model Fit**: `Tier Standard` | **Operating Mode**: `Scout (Read-Only Product Code & Jira)`
> **Status**: `BLOCKED_ON_PO` (`2` GREEN / `1` RED Requirements; synced with Jira 2026-11-04)
> **Jira**: [BS-3810](https://brompton.atlassian.net/browse/BS-3810) | **Parent Epic**: [BS-3798](https://brompton.atlassian.net/browse/BS-3798)
> **Verified Codebase**: `brompton-vsf` branch `dev` @ `0a068e28` (`2026-10-14`)

---

## 1. Plain-English Colleague Walkthrough (Zero Manual File-Hunting)

### 1.1 What the Ticket Asks For (Customer & Business Goal)

Someone reading a guide or a story should be able to start a test ride from inside the article, at the point they are most interested. Vue Storefront (the Alokai shop frontend this site runs on Nuxt 2) would show one inline card. The card's heading, body, and "Test ride a Brompton" button come from the shared test ride copy for that shop. That copy lives in the Bloomreach config document the website already loads per shop. Bloomreach is the content system. The website has 11 shops: Belgium, France, Germany, Global, Italy, Japan, Netherlands, Singapore, Spain, the United Kingdom, and the United States.

The story has three scenarios, all written by David Tidy at 11:44 on 9 Oct 2026 and not edited since (changelog `1179812`).

When the reader reaches roughly halfway through an article in a market with participating shops, the card is there. Tapping the button goes to `/find-a-store/test-ride`. After the reader scrolls past about 80% of the page, a sticky test ride bar appears and stays for the rest of that page view. Before that scroll point, the chat button floats on its own.

A note on the story, left in the Story Description when the acceptance criteria were split out at 11:44 (changelog `1179811`), asks developers to confirm whether the card is inserted by the website or placed by editors. Asitha Navaratne commented at 07:01 UK time on 13 Oct 2026 that the ticket needs clarification and that he believes the work is done in the content system. He copied David Tidy, Kamil Stepien, and Nicolas Duhem.

The parent feature's actively edited field is Feature Descriptions, last saved at 16:34 the same morning (changelog `1180106`). It still lists an inline card on articles, and a minimisable bar on the home page and on category pages. Twenty-five minutes later, [BS-3808](https://brompton.atlassian.net/browse/BS-3808) was rewritten from category pages to article pages, and its bar scenario says the bar shows when the article page loads (changelog `1180125`, 16:59). That later story and this one are both still active. The feature field was not updated after 16:34, so the child edit wins on category pages, and the article timing stays a conflict.

### 1.2 How the Website Works Today (Codebase Reality)

There is no inline test ride card and no bottom test ride bar. A blog post at `/blog/:article` (`nuxt.config.js:187-189`) prints the article as one HTML string. The related-article list sits under that string, outside it. A guide that is not the blog route, and the home page, both fall through to the catch-all page `pages/_.vue`, which renders whatever blocks the content system put in `dynamic-page-container`. Those blocks have no field that says "this page is a guide".

`/find-a-store/test-ride` is not a route. Store Finder is registered only as `/find-a-store` and `/find-a-store/stores/:id`, and only when the store finder flag is on (`nuxt.config.js:238-250`). [BS-3801](https://brompton.atlassian.net/browse/BS-3801) is the story that adds the test ride page. The button on this card is a link to that page.

The chat button is not a component in this repository. A script injected with the page can add it. Bloomreach Engage (the marketing system, still called Exponea in the code) can also inject a banner, and no page calls that banner when the reader changes route. Cookie consent and keyboard focus for a bottom bar belong to BS-3808. Shrinking the bar for the rest of the visit belongs to [BS-3809](https://brompton.atlassian.net/browse/BS-3809). The words belong to [BS-3812](https://brompton.atlassian.net/browse/BS-3812). Whether a whole market has a participating shop is already open on [BS-3799](https://brompton.atlassian.net/browse/BS-3799).

```mermaid
flowchart TD
  Reader["Reader opens a guide or a blog post"]
  Blog["Blog route /blog/:article"]
  Guide["Guide on the catch-all page"]
  Html["One HTML article body"]
  Blocks["Stack of content blocks, same renderer as the home page"]
  Card["Inline card, words from the shop copy"]
  Page["Test ride page added by BS-3801"]
  Scroll["Scroll past about 80 percent of the page"]
  Bar["Sticky bar added by BS-3808"]

  Reader --> Blog
  Reader --> Guide
  Blog --> Html
  Html --> Card
  Guide --> Blocks
  Blocks -->|"Editor places the block on the fallback"| Card
  Card --> Page
  Reader --> Scroll
  Scroll -->|"This story, while the bar timing is open"| Bar
```

#### Key Existing Code Snippets

The blog body is one HTML string. The related articles are a second content component underneath it.

```16:36:brompton-vsf/pages/BlogArticle.vue
        <div
          class="blog-article__content"
          v-html="getArticleContent(page)"
        />
      </template>
    </br-component>
    <SfDivider class="blog-article__divider" />
    <SfHeading
      class="blog-article__related__heading"
      :title="$t('Can\'t get enough?')"
      :description="$t('Take a look at the related articles below and choose your next read!')"
      :level="3"
    />
    <br-component component="blog-article-page-article-list-component">
```

```84:86:brompton-vsf/pages/BlogArticle.vue
    getArticleContent(page) {
      return page.getDocument().model.data.content.value;
    }
```

A guide and the home page share the block renderer. A new card on a guide is another block in that list. There is no halfway hook.

```1:9:brompton-vsf/components/cms/page/RenderContent.vue
<template>
  <div>
    <component
      v-for="(component, index) in content"
      :key="`${component.id}-${index}`"
      class="content-block"
      :is="mapping[component.contentType]"
      v-bind="component"
    />
```

---

## 2. How to Defend This in Refinement (Your 3-Minute Mental Model)

### 2.1 Your 30-Second Pitch to the Team
- **Point 1 (What already exists)**: A blog post already prints one HTML article, with the related-article list underneath it. A guide is a stack of content blocks on the same page type as the home page. The website has no inline test ride card, no bottom test ride bar, and no chat component of its own.
- **Point 2 (What we are changing surgically)**: The card needs no website code. David Tidy confirmed on 21 Oct 2026 that it is an HTML component an editor places in Bloomreach CMS, with the button linking to the test ride page. The website work left in this story is the bar after the 80% scroll, using the bar from the home-page story.
- **Point 3 (What is blocked or needs PO confirmation)**: The bar story shows that bar when an article opens. This story waits until the reader has scrolled about 80% of the page, and until then the chat button sits on its own. Until Product replies, the article bar waits for the 80% scroll.

### 2.2 Why This Design Is the Simplest Surgical Path (Ponytail Ladder)
- **What we reuse**: This story reuses the blog page, the content-block renderer, the test ride copy list from BS-3812, the bar from BS-3808, and the test ride route from BS-3801. Minimising the bar stays on BS-3809. The market-wide hide stays on BS-3799.
- **Alternative we rejected & why**: Inserting the card after the middle block of every content page. The home page uses that renderer, so the card would land on the home page. A marketing banner from Bloomreach Engage was named for the bar on BS-3808. BS-3809 already keeps the bar as a page component, because the visit memory and the tab words live on the website.
- **System invariants protected**: The card words follow the shop copy, with the UK English sentence when a shop leaves the field blank. The button carries no email, phone, or name into analytics. Category pages, the bike page, and the test ride page do not mount this article bar. All 11 shops share the behaviour. The article does not run a store search.

### 2.3 Likely Questions in Refinement & Your Ready Answers
1. **Q: *"Asitha said to do this in the CMS. What are we actually building?"***
   - **Your Answer**: Asitha wrote on 13 Oct 2026 that the ticket needs clarification and that he believes the work sits in the content system. The story note asks developers to confirm automatic insertion or editor placement.

     A blog post prints one HTML string (`BlogArticle.vue:16-19` and `:84-86`). The related articles are a separate block below it (`BlogArticle.vue:23-36`). A content block has nowhere to sit inside that string. A guide is a stack of blocks (`RenderContent.vue:2-8`), and the home page uses the same stack (`pages/_.vue:1-2`).

     David Tidy answered on 21 Oct 2026: "This should just be an HTML component in Bloomreach CMS." Editors place the card, so the website adds no automatic insertion and no guide marker. Kamil Stepien asked Asitha on 3 Nov whether that answered his question and no reply is recorded, so confirm with Asitha at refinement.
2. **Q: *"If I open an article, is the bar already there?"***
   - **Your Answer**: BS-3808, saved at 16:59 on 9 Oct 2026, shows the bar when the article opens. This story, saved at 11:44 and left as written, shows it after about 80% of the page has scrolled, keeps it there if the reader scrolls back up, and leaves the chat button on its own before that point.

     The website has no bottom bar today (`layouts/default.vue` has no `bottom: 0` bar). Until Product replies, the article follows this story. A visit that already minimised the bar on the home page shows the small tab only after that scroll point, which is the rule on BS-3809.

---

## 3. Requirements Feasibility & Blast-Radius Matrix

> **Epistemic Separation Rule**:
> - **Requested Behavior (Literal AC)**: Exact story wording.
> - **Current Codebase Reality**: Verified behavior at `0a068e28`.
> - **Working Fallback / Colleague Recommendation**: Provisional engineering approach until Product confirms.

| # | Requested Behavior (Literal AC) | Current Codebase Reality | Technical Feasibility | Blast Radius & Shared Callers | Working Fallback / Recommendation | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **AC1 Inline card** | Given I am reading an article in a market with participating stores, when I reach roughly 50% of the article, an inline card shows the heading, body copy, and "Test ride a Brompton" button from the VSF config. Written 11:44 on 9 Oct 2026, changelog `1179812`. The story note asks developers to confirm automatic insertion or editor placement. | Blog body is one HTML string (`BlogArticle.vue:16-19`, `:84-86`). Related articles sit outside it (`:23-36`). Guides and the home page share `pages/_.vue` and `RenderContent.vue:2-8`, which has no guide flag. Salesforce knowledge is also one HTML string (`SalesforceArticle.vue:6`). Its end-to-end spec is skipped (`salesforceArticle.spec.ts:6-18`). The card does not exist. Copy keys `inlineCardHeading`, `inlineCardBody`, and `ctaLabel` are named on BS-3812. Whole-market hide is open on BS-3799. | Feasible with no website code. An editor adds an HTML component in Bloomreach CMS (David Tidy, 21 Oct 2026, comment 469797). | None in the website. No blog split, no new block type, and no change to the block mapping. Salesforce HTML and its skipped spec stay untouched. | Editors place the card as a CMS HTML component with a link to the test ride page. The words come from the editor, not from the BS-3812 keys, which departs from AC1. Confirm with Asitha (Kamil asked 3 Nov, no reply). BS-3799 still owns the market-wide hide. | GREEN |
| **AC2 Card opens the form** | Given the inline card is showing, when I tap "Test ride a Brompton", I go to `/find-a-store/test-ride`. | That path is not registered. The catch-all would render a content page (`nuxt.config.js:232-234`). Store Finder stops at `/find-a-store/stores/:id` (`nuxt.config.js:238-250`). | Feasible as a normal link once BS-3801 adds the route. | The card button only. Store Finder overlay `StoreFinderBTRF` stays on the store page. | Link to `/find-a-store/test-ride`. Do not open the store-page overlay from the article. | `GREEN` |
| **AC3 Bar at 80% scroll** | Given I am reading an article, when I scroll past 80% of the page, the sticky test ride bar appears and stays for the rest of that page view, and before that point the chat button floats on its own. | No bottom bar. No article scroll-percentage listener. `StickyBanner.vue:132-140` watches scroll for the top content banner. No chat component. BS-3808, edited at 16:59, shows the bar when an article loads, with chat to its left. Feature Descriptions at 16:34 still says the bar is on the home page and category pages, which is the older text. | A scroll listener on the article page is feasible. It cannot also satisfy BS-3808's on-load scenario. "80% of the page" includes the related-article list on a blog post. "Stays for the rest of that page view" means it remains if the reader scrolls back up, until they leave the page. | The bar component from BS-3808, mounted from the layout only on article routes, after the scroll point. Category pages, the bike page, and the test ride page stay without it, per BS-3808. BS-3809 applies the minimised tab only after this gate. | Question 1. Until a reply, follow this story: hidden until `scrollY` passes 80% of `documentElement.scrollHeight`, then kept visible for that view. Chat stays an injected script, outside the bar. | `RED` |

---

## 4. 3-Bucket Scenario Triage Summary

### Bucket A — Straightforward & Settled (Silently Resolved — Do Not Ask PO)
- **Category pages do not get this bar**: BS-3808 changelog `1180125` at 16:59 on 9 Oct 2026 replaced "Home page or a PLP" with "Home page or an article page". Feature Descriptions still says "Home and PLPs" and was last saved at 16:34 (`1180106`), before that edit. Johash struck the category-page question on the epic comment on 13 Oct.
- **Halfway means the article, 80% means the page**: The card scenario says "roughly 50% of the article". The bar scenario says "80% of the page". On a blog post the related-article list is outside the HTML (`BlogArticle.vue:23-36`), so the card sits in the article and the bar uses the full document height. The card splits on a paragraph boundary during render, so the server HTML and the browser agree.
- **The bar stays if they scroll back up**: "Stays for the rest of that page view" is the scenario. Leaving the page drops it. BS-3809 may show the minimised tab instead of the full bar, and only after this story has allowed the bar on screen.
- **Copy, route, minimise, cookies, focus, and analytics have owners**: Words are BS-3812 (`inlineCardHeading`, `inlineCardBody`, `ctaLabel`). The destination page is BS-3801. Minimising is BS-3809. Cookie stacking, the external geo popup, and keyboard focus are BS-3808. Click events are BS-3813. This story does not push a dataLayer event and does not put email, phone, or name on one.
- **The test ride route is now a listed contract (BS-3801 C2, 2026-11-11)**: BS-3801 lists this story as a consumer of C2, the route `{ name: 'test-ride-request', path: '/find-a-store/test-ride' }` in `nuxt.config.js`. It is registered next to `store-finder` inside the store finder flag, so the card's button reaches the page only when Find a Store is on. With the flag off, the path falls through to the catch-all page. This story links to that path and does not register it. No acceptance criterion changes, so no row moves and no question is added.
- **Whole-market hide stays on BS-3799**: AC1's "market with participating stores" is the same gate as assumption A4, still in Feature Descriptions at 16:34. The search answers a 300-mile circle, which BS-3799 already asked about. Until that reply, this card and this bar stay visible. AC3 does not repeat the market clause. We still use the same visibility rule as the bar story, under that fallback.
- **Card placement is editor-owned (settled 2026-11-04)**: David Tidy, 21 Oct 2026 (`469797`): "This should just be an HTML component in Bloomreach CMS." This answers Asitha's 13 Oct clarification request (`468392`) and the story note on automatic versus editor placement. Kamil Stepien's 3 Nov nudge (`471725`) has no reply yet, so confirm with Asitha. Consequences: no blog split, no new block type, no guide marker. The editor writes the words in the HTML component, so the BS-3812 card keys (`inlineCardHeading`, `inlineCardBody`, `ctaLabel`) are not read by this card. That departs from AC1's "from the VSF config" wording. Working Fallback: treat the HTML component as the delivery, and mention the copy point to David at refinement.
- **Salesforce help snippets are not split**: The molecule prints one HTML string (`SalesforceArticle.vue:6`). The end-to-end spec is skipped because those pages are not used for MLP (`salesforceArticle.spec.ts:6-18`). An editor can place the guide card beside that block. We do not insert a card inside every knowledge snippet.
- **Chat is not ours to build**: No Vue chat component. "Floats on its own" means this bar is absent. The launcher stays a script beside the bar once the bar is allowed.

### Bucket B — Technical Feasibility Mismatches (Escalated in `po-questions.md`)
- None open. The former guide-versus-home-page question moved to Bucket A on 2026-11-04.

### Bucket C — True Business / Customer Contradictions (Escalated in `po-questions.md`)
- **When the bar appears on an article**: BS-3808 at 16:59 shows it on load. This story, unchanged since 11:44, shows it after 80% of the page and leaves chat alone before that. Question 1. The same decision is question 3 in `.scratch/work/BS-3798/po-questions.md`. Post it once.
