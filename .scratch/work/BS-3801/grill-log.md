# BS-3801 — Grill Log

> **Ticket**: [BS-3801](https://brompton.atlassian.net/browse/BS-3801) (phone layout of `/find-a-store/test-ride`) | **Epic**: BS-3798
> **Started**: 2026-11-18 | **Jira check**: 2026-11-18, not stale; sibling contracts unchanged
> **Verified Codebase**: `brompton-vsf` `origin/dev` @ `61bc4263` (local `HEAD` `d06bc739`). No commit since the brief's `5c262cf7` touches `nuxt.config.js`, `pages/`, `types/bloomreach/VueStorefrontConfigBR.ts`, `components/brompton/organisms/PageHero/`, or `composables/useBloomreachVsfConfig/`.
> **Design source**: prototype v1.8, `https://bitmassive.github.io/mockups/online-booking-1.8.html`, content hash `5b1cc6954a9d8be1`, linked on the epic 2026-10-27 09:19 UTC. Read from the fetched HTML (`pageTestRide()` and the designer's `notes()`); the epic inventory `.scratch/work/BS-3798/design-inventory-v1.8.md` was written on 2026-11-18 (HTML only, no browser; 12 screens, 29 design-vs-criteria rows). It labels the nav/search/chat row "Leftover": Jira deleted the hide line, but the design still hides them.

Why this grill exists: the brief was refined before the prototype counted as a requirement source. Its Bucket A items settled several design-vs-criteria differences on timestamps alone. Under the current rule a design-vs-criteria disagreement is a Product decision, so those are reopened here.

## Open decisions

Rebuilt 2026-11-18 under PR #95 (prototype is indicative; every criteria-vs-prototype difference is a developer decision, default "the criteria win"; Bloomreach copy is one grouped item). Rows come from `.scratch/work/BS-3798/design-inventory-v1.8.md` section 3 (lines 260-268). That file's section 3 header still reads "Bucket C (ask the PO, the default)" from before PR #95.

| ID | Decision | Depends on | Owner |
| :--- | :--- | :--- | :--- |
| — | No open decisions (2026-11-18) | | |

**Live evidence for D8 (2026-11-18, public GET of `https://<market>.brompton.com/find-a-store/test-ride`, read by the catch-all `pages/_.vue`):** a published content page answers in UK (`Test ride a Brompton Bike | Brompton UK`), US (`Test ride | Brompton USA`), DE, FR, NL, IT, ES and JP, each with its own translated title. The developer's US screenshot shows "Take a test ride", three paragraphs, an "Ideal if you:" list, a FIND A STORE button, a hero photo, and more content below. `au`, `ca` and `ch` returned only the generic site title. The brief (section 1.2, Q5 in 2.3) predicted this but could not confirm it; it said to tell editors before release.

Dropped: the no-participating-stores layout (BS-3799 owns that state; this story's Given is a market with stores).

Not asked here (another story owns it): map, cards and "Showing locations near" (BS-3803); contact fields, message, tick boxes (BS-3804); desktop nudge (BS-3901); chat on this page (BS-3808).

Fix at hand-off (inconsistencies in this story's own files, from the analyst check on 2026-11-18): `po-questions.md` still names `testRidePageConfig`, `heroImageAltText`, and PageHero `headingText`/`marketingText`, and brief AC1 says the heading goes "onto the banner"; the brief (line 182) and the spec use BS-3812's `testRideConfig`, `ImageBR.imageAlt`, and heading text under the banner. Brief line 9 ("prototype not opened"), Bucket C "None", and `openPoQuestionsCount: 0` go out of date once D1-D4 are routed. The manifest has no `prototype` baseline.

## Settled decisions

**Developer direction, 2026-11-18 (applies to every decision below):** "PO is not a UI designer. He writes the stories and creates a prototype for us to get an idea on the design. And the prototype does not mean it's the fine tuned finalized design." QA tests against the acceptance criteria. Example given: v1.8 has no phone country code picker, but the criteria require one, so the country code is built. Confirmed reading: where the criteria and the prototype disagree, the criteria win, and the prototype is not raised with Product. This conflicts with `.cursor/rules/02-ba-triage-discipline.mdc:13` ("Prototype = requirement"), which needs `/evolve-workflow`.

- **D1 (search box on the page)**: settled by that direction. Asked as Q1 several times; the question was framed as a Product conflict, which the developer rejected. Reading: keep the site header and search, as the 9 Oct 14:14 criteria edit leaves them. No PO question. Recorded here, 2026-11-18.

- **D3 (top image)**: Asked as Q2: "build the banner as the criteria say?" Answer: "yes." Confirmed reading: the page opens with the existing `PageHero` organism showing `testRideConfig.heroImage` in its phone slot, then "Try a Brompton" and the intro under it, as the 27 Oct 09:21 criteria say; the v1.8 `noHero` default is not followed. Matches brief AC1 and Bucket A "The hero is the existing banner, fed from config" (needs the reason updated to "developer decided"). 2026-11-18.
- **D2 (bottom of the page)**: Asked as Q3: "keep the normal site footer?" Answer: "yes." Confirmed reading: the page content ends on the Send Request button (no Bloomreach content area under it), and the full site footer from `layouts/default.vue` still renders below; the v1.8 "© Brompton 2026" line is not built. Matches brief Bucket A "The page ends after the form". 2026-11-18.
- **D4 (wording, grouped Bloomreach copy)**: Asked as Q4, then revised after the developer asked for more detail. Answer to the revised recommendation: "yes." Confirmed reading: prototype wording is editor content in `testRideConfig`. UK English fallbacks: `formIntro` = the criteria's "Submit this form and the store will contact you to schedule an appointment."; `modelSectionHeading` = "Which model(s) do you want to try?" (was "Models"); `storeSectionHeading` = "Select your closest store" (was "Closest store"); `contactSectionHeading` = "Your contact details"; `sendRequestLabel` = "Send Request". The help line "Select all that interest you." belongs to BS-3802's model picker. To apply at hand-off: edit BS-3812's C3 contract row and catalogue (`.scratch/work/BS-3812/agent-tech-spec.md:67-68,145`), run `node scripts/check-contracts.mjs`, and note the help line for BS-3802. 2026-11-18.
- **D5 (Send Request look)**: Asked as Q5: "render a normal-looking button that does nothing; BS-3804 decides the greyed-out look?" Answer: "yes." Confirmed reading: BS-3801 renders `type="button"` Send Request (id `test-ride-submit`) in its normal enabled style, with no click behaviour; the v1.8 disabled look until first name, last name, email, phone and terms are filled is left to BS-3804 with its AC2 error handling. Note for BS-3804 at hand-off. 2026-11-18.
- **D8 (live content pages at the address)**: Asked as Q6 with a recommended PO heads-up. Answer: "Yes. The new test ride page will replace this. No need to ask the PO." Confirmed reading: registering `/find-a-store/test-ride` replaces the published Bloomreach content pages in UK, US, DE, FR, NL, IT, ES and JP; nothing from them is carried over, and no PO question is raised. Developer scope, not a Product confirmation. The brief's Q5 answer gets the 8-market evidence. 2026-11-18.
- **D9 (browser tab title)**: Asked as Q7. Answer: "yes." Confirmed reading: `pages/TestRide/TestRide.vue` sets `head()` `title` to BS-3812's `text('formHeading')` (fallback "Try a Brompton"), so the layout's `titleTemplate` (`layouts/default.vue:216` @ `61bc4263`) yields "Try a Brompton | Brompton UK" per market; no meta description. Pattern: `pages/Login/Login.vue:125-128`. Needs a spec row and a unit test assertion. 2026-11-18.
- **D6 (page address)**: Asked as Q8. Answer: "yes." Confirmed reading: one route `{ name: 'test-ride-request', path: '/find-a-store/test-ride' }` (contract C2); no `/schedule-test-ride` alias or redirect. 2026-11-18.
- **D7 (already-requested and rescheduling notices)**: Asked as Q9. Answer: "yes." Confirmed reading: BS-3801 builds neither v1.8 notice (`v18.html:2522-2523`); the epic's out-of-scope list drops remembered requests and rescheduling. 2026-11-18.

## Routed to Product

_None yet._
