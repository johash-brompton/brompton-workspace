# `BS-3809` — Product Owner Questions (`po-questions.md`)

> **Dashboard Copy Block**: Copy **only** the fenced block below into Jira or Slack for the Product Owner. It contains zero internal variable names or file paths and includes only genuine Bucket B (Feasibility) and Bucket C (Contradiction) questions that could not be self-resolved via Rungs 1–6 of the Ponytail Ladder.

---

## Copy-Ready Block for Jira / Product Owner

````markdown
No product decision is open on BS-3809. On an article, the minimised tab appears at the same scroll point as the full bar, which follows the open question on BS-3808.
````

---

## Internal Engineering Evidence & Fallback Notes (Do Not Copy into Jira)

### Why Bucket A Items Were Filtered Out (Not Asked Above)

- **Article pages, not category pages**: David Tidy, 9 Oct 2026 16:59, changelog `1180126`, replaced "PLP" with "article page". [BS-3808](https://brompton.atlassian.net/browse/BS-3808) changelog `1180125` at 16:58 did the same. Feature Descriptions still says "Home and PLPs" and was last saved at 16:34, changelog `1180106`.
- **Epic edit of 27 Oct 2026**: Changelog `1189218` replaced prototype 1.4 with 1.8 and removed A2, A3, and A7. A6 is unchanged. Jira status moves on 3 Nov 2026 change no requirement.
- **Close versus minimise**: Asitha Navaratne, 13 Oct 2026 06:59, asked for designs including a close button. The four scenarios require a tab and a restore. Assumption A6 in Feature Descriptions matches that.
- **Weblayer**: Technical Analysis on 13 Oct 2026 says to verify a weblayer as mentioned on BS-3808. `app.html:6-15` sets `non_personalized_weblayers: true` and the snippet can call `_preInitialize` before `exponea.start()`. `composables/useExponeaStartup/index.ts:9-18` delays `start` until Cookiebot marketing consent when `configRequireMarketingConsentForExponeaSdkInitialization` is true (`stores/configStore.ts:35-37`). The live metafield value per market was not read. No Vue file calls `showWebLayer` or `reloadWebLayers`. Copy key `minimisedTabLabel` is already on [BS-3812](https://brompton.atlassian.net/browse/BS-3812).
- **Next visit**: The scenario says the full bar returns. `brompton-vsf` has no `sessionStorage`. `localStorage` at `composables/useCart/index.ts:398-407` would keep the tab across visits. Use `sessionStorage`. Server render cannot read it, so a reload in the same tab can flash the full bar, then collapse.
- **Article timing**: [BS-3810](https://brompton.atlassian.net/browse/BS-3810) shows the bar after about 80% scroll and leaves chat alone before that. The session flag applies when the bar is allowed on screen.
- **Events**: [BS-3813](https://brompton.atlassian.net/browse/BS-3813) owns the minimise and restore dataLayer event. This story does not push it.

### Technical Mapping for Each Open Question

- **No open question.** Implementation when `/implement` or `/tech-spec` runs:
  - **Depends on [BS-3808](https://brompton.atlassian.net/browse/BS-3808)**: add the control to that bar. Do not edit `components/brompton/molecules/StickyBanner/StickyBanner.vue` or `ProductStickyBar`. `StickyBanner.spec.ts` stays green.
  - **State**: `sessionStorage` key `testRideBarMinimised`. Value `1` when minimised. Remove the key on restore. Read it in `onMounted` because `process.client` is required. Do not write `localStorage`.
  - **Article gate**: if the bar from BS-3808 and BS-3810 is hidden before 80% scroll, leave it hidden. When it becomes visible, render the tab if the key is set, otherwise the full bar.
  - **Control**: one `<button type="button">` with `aria-expanded`. Expanded accessible name `Minimise test ride`. Collapsed accessible name is `minimisedTabLabel`, default `Test ride`. Visible minimise treatment can be an icon.
  - **Chat**: do not wrap or restack an injected launcher. The tab is part of the bar, not of the chat node.
  - **Tests**: a component spec for collapse, restore, the session key surviving a remount, an empty key showing the full bar, and `aria-expanded` in both states. No analytics assertion. That belongs to BS-3813.
