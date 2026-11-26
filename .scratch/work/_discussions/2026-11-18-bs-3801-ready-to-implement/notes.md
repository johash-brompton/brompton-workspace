---
title: Is BS-3801 ready to implement?
status: done
created: 2026-11-18
lastTouched: 2026-11-18
sessions: []
openQuestions: 0
---

## Summary

**Answer: yes, BS-3801 can start now, after one documentation step.** Its own documents pass every check (grill D1-D9 settled, blueprint audit PASS, contracts clean, no DevOps paths, `origin/dev` @ `61bc4263` unchanged since the grill, Jira unchanged since the 11 Nov / 4 Nov baselines). The one blocker was BS-3812, which has no code yet and which the spec names as "Blocks implement".

Settled:
- **Q1 + Q4:** Build BS-3801 now as a **draft PR** against `dev`, with the six strings as page-local constants and no hero image. It stays a draft until BS-3812 is on `dev`, then the same branch gets the wiring (`text()`, `heroImage`, three specs) and merges once. QA tests AC1 once, after the wiring; the handover says so. BS-3802 and BS-3901 may branch from it. The developer tells the editors in eight markets before the release that carries it, and proposes the draft approach to the team and PO. Reason: no throwaway files in BS-3812's area, and nothing half-built reaches `dev` or a release.
- **Q5:** Run `/technical-analysis BS-3801` with that decision before `/implement-ticket`, so the spec drops the BS-3812 gate at `:122`/`:163`, describes the draft-then-wire plan, and the blueprint audit passes again.
- **Q2:** In that run, fix `BS-3812/agent-tech-spec.md:99` to say BS-3801 adds one `heroImage` (`ImageBR`, alt text inside).
- **Q3 (facts):** Jira unchanged; the dashboard collector check is broken by a code-fence parsing bug.

Open: none. Research files: none. Proposals: none.

## Idea

_Restatement not answered with yes/no; the developer went straight to Q1 (2026-11-18), so it is taken as the working frame and can be corrected._

The developer wants to know whether BS-3801 (the phone layout of the new `/find-a-store/test-ride` request page) can go into `/implement-ticket` now. "Ready" here means three things: the ticket documents are complete and agree with Jira, the sibling, the prototype and the code on `origin/dev`; nothing the build needs from another story is missing; and nothing outside the code (Jira freshness, editors, DevOps) blocks starting. The discussion ends with a yes, a no, or a yes-after-X.

## Open questions

| Q | Title | Depends on | Settled by |
|---|---|---|---|
| — | No open questions (2026-11-18) | | |

## Settled

### Q1 — Workaround to get BS-3801 to `dev` before BS-3812 (2026-11-18)

**Asked:** Is there a temporary workaround so BS-3801 reaches `dev` and is adjusted after BS-3812 lands? Went through stub vs page-only placeholders vs waiting.

**Developer's answers:** "we can drop the hero image from this phase, and we should add a note in the QA handoff. We can cherry pick and release if we want, so no worries there." / "By phase i meant the implementation phase for this specific ticket." / "take the recommended."

**Confirmed reading:** BS-3801 is built and merged to `dev` in two PRs. PR 1 (now): `TestRide.vue` with the six strings as page-local constants and no hero image, touching none of BS-3812's five files. PR 2 (after BS-3812 merges): swap the constants for `useTestRideCopy().text()`, add `heroImage` (type, `load()`, PageHero binding, three spec cases). The manifest stays `IMPLEMENTING`, not `DONE`, until PR 2 lands. `pr-and-qa-handover.md` tells QA that AC1's image and editable copy arrive in PR 2. The hero image stays in the epic's scope, so no PO question. Merging to `dev` early is acceptable because releases from `dev` are cherry-picked.

> **Amended by Q4 (2026-11-18):** not two merged PRs. One draft PR, kept as a draft until BS-3812 is on `dev`; the wiring is added to the same branch, then the PR is marked ready and merged once.

### Q5 — How the two-PR plan reaches BS-3801's documents (2026-11-18)

**Asked:** The spec says BS-3812 "Blocks implement" (`agent-tech-spec.md:122`) and Baseline Green confirms BS-3812 is on the branch (`:163`). How does Q1 reach the spec, blueprint, manifest and handover? Recommended: run `/technical-analysis BS-3801` with the Q1 decision.

**Developer's answer:** "take the recommended"

**Confirmed reading:** Before `/implement-ticket`, the developer runs `/technical-analysis BS-3801` with the Q1 decision. It rewrites `agent-tech-spec.md` and `implementation-plan.json` for PR 1 (page-local constants, no hero image, no BS-3812 gate at `:122`/`:163`), lists PR 2 as a deferred section, and must pass

> **Amended by Q4 (2026-11-18):** the run writes one draft PR with a "wiring after BS-3812" step instead of a second PR. The audit still applies.

_Original reading:_ `node scripts/audit-implementation-blueprint.mjs BS-3801`.

### Q2 — Stale line in BS-3812's spec (2026-11-18)

**Asked:** `BS-3812/agent-tech-spec.md:99` says BS-3801 adds two fields (`heroImage`, `heroImageAltText`); since 11 Nov it adds one. Explained again simply on request. Recommended: fix the sentence during `/technical-analysis BS-3801`.

**Developer's answer:** "yes"

**Confirmed reading:** The `/technical-analysis BS-3801` run also changes `BS-3812/agent-tech-spec.md:99` to say BS-3801 adds one optional `heroImage` (`ImageBR`, alt text in `imageAlt`). The "do not add" instruction to BS-3812 stays.

### Q3 — Jira freshness with a failing check (settled by facts, 2026-11-18)

The collector check failed twice today. Read directly through the Atlassian MCP (read-only): BS-3801 `updated` 2026-11-11T07:41:40.656Z and BS-3798 `updated` 2026-11-04T08:48:22.575Z, both equal to the manifest's `jiraSync` baseline, so no edit or comment since the last sync. BS-3801 Jira status: "30. Ready for Dev", assignee the developer. Not asked; no developer decision needed.

### Q4 — Editors and release exposure (2026-11-18)

**Asked:** Who tells the editors in the eight markets, and before which step? Recommended: the developer, before cherry-picking PR 1, with a "Before release" line in the handover; alternative: release only with the full form.

**Developer's answers:** "We can keep the PR as a draft so the development goes on safely. I think it's a safer alternative. I can suggest this to the team and PO." / "yes" (to the restated reading).

**Confirmed reading:** BS-3801 opens as a draft PR against `dev` with `TestRide.vue` holding page-local constants and no hero image. It stays a draft until BS-3812 is on `dev`; then the same branch gets the wiring commits (`text()`, `heroImage`, three specs), the PR is marked ready, and it merges as one PR. QA tests all of AC1 once. BS-3802 and BS-3901 may branch from `feature/BS-3801-*` meanwhile. The developer tells the editors before the release that carries it. The developer proposes the draft approach to the team and PO; nothing goes into `po-questions.md`. Amends Q1 and Q5.

## Facts found

- **Stage and documents.** `.scratch/work/BS-3801/manifest.json`: `workflowStage: READY_TO_IMPLEMENT`, 3 GREEN / 0 RED, `openPoQuestionsCount: 0`, `jiraSync.stale: false`, `siblingSync.stale: false`, `prototypeSync.stale: false`, `dependsOn: ["BS-3812"]`, `implementationOrder: 4`, consumes `BS-3812#C3` acked 2026-11-17.
- **Grill complete.** `.scratch/work/BS-3801/grill-log.md`: nine decisions (D1-D9) settled 2026-11-18, none routed to Product, no open decisions.
- **Hand-off fixes applied.** The "Fix at hand-off" list in `grill-log.md:24` is done: `po-questions.md` no longer names `testRidePageConfig`/`heroImageAltText` as fields; the spec carries the D9 tab title row (`agent-tech-spec.md:93`, test at `:178`); BS-3812's C3 catalogue carries the D4 wording (`BS-3812/agent-tech-spec.md:67-68,145`); the manifest has a `prototype` baseline; BS-3804 and BS-3802 files mention `test-ride-submit` and the help line.
- **Checks pass (2026-11-18).** `node scripts/audit-implementation-blueprint.mjs BS-3801`: PASS, 0 errors, 0 warnings. `node scripts/check-contracts.mjs`: 17 contracts, 0 errors; the only sibling change is SEC-2, unrelated.
- **No code drift.** `brompton-vsf` `origin/dev` @ `61bc4263` after `git fetch --all --prune` (local `HEAD` `0a068e28`). `git log 61bc4263..origin/dev` is empty, so the grill's verified commit is current.
- **DevOps.** `node scripts/devops-ownership.mjs check brompton-vsf <spec files>`: no matches, `devops: null`.
- **BS-3812 is not built.** BS-3812 manifest: `READY_TO_IMPLEMENT`, `implementationOrder: 1`, no `shippedTo`. `git branch -a` in `brompton-vsf` shows no branch for BS-3812, BS-3801 or BS-3798. BS-3801's spec needs BS-3812's `VueStorefrontTestRideConfigBR` interface, `load()` assignment and `useTestRideCopy().text()` (`BS-3801/agent-tech-spec.md:53,58,71`).
- **Stale line in BS-3812.** `BS-3812/agent-tech-spec.md:99`: "Do not add `heroImage` or `heroImageAltText`. BS-3801 adds those two fields on this same interface." Contradicts `:145` and `:156` (one `heroImage` `ImageBR`) and `BS-3801/agent-tech-spec.md:58,71`.
- **Jira check failed today.** `node dashboard/jira-sync.mjs check BS-3801` (2026-11-18): 0 checked, error "CLI result is not the collector JSON" (the reply came back inside a ```json fence); last reply saved to `.scratch/work/_jira-check-last-failure.txt`. Last good check: `lastCheckedAt 2026-11-17T22:14:05Z`, not stale; the grill log also records a 2026-11-18 check, not stale.
- **Editors.** `po-questions.md` and `brief.md` say "Tell the content editors before release" (grill D8: UK, US, DE, FR, NL, IT, ES, JP pages are replaced).

- **No gate hides the route on `dev`.** The only gate is `NUXT_ENV_STORE_FINDER_ENABLED`, read at build time and already `true` wherever Find a Store is on (`BS-3801/agent-tech-spec.md:70,113,137,148`). So once BS-3801 is on `dev`, the next release replaces the live Bloomreach pages in eight markets (grill D8) with whatever the page shows then. Today that is an empty shell: three empty sections and a Send Request button that does nothing (D5); BS-3802, BS-3803 and BS-3804 fill it later.
- **What a stub would duplicate.** BS-3812 (3.5 SP, `brompton-vsf` only) creates `VueStorefrontTestRideConfigBR`, the `testRideConfig` load in `stores/bloomreachVsfConfig.ts`, and `useTestRideCopy().text()` with a 20+ key catalogue (`BS-3812/agent-tech-spec.md:60-71`). BS-3801 edits the same interface and the same `load()` (`BS-3801/agent-tech-spec.md:58,71`). A stub in BS-3801 would write those files first and BS-3812 would then rewrite them.
- **Gating it would cost a DevOps handoff.** A new `NUXT_ENV_*` flag to hide the route is a shared DevOps row (`scripts/devops-ownership.json:155`, rule `new-env-var`: set in Alokai cloud and the Dockerfile `ARG` list).
- **What BS-3801 needs from BS-3812 (developer asked for the list, 2026-11-18).** From `BS-3812/agent-tech-spec.md:108-117`: the `VueStorefrontTestRideConfigBR` interface and optional `testRideConfig` on `VueStorefrontConfigBR`; `testRideConfig` state (null) in `stores/bloomreachVsfConfig.ts`; the sanitized `testRideConfig` assignment after line 69 of `composables/useBloomreachVsfConfig/index.ts`; `useTestRideCopy` re-exported from `composables/index.ts`; `composables/useTestRideCopy/index.ts` with `text()`, `TEST_RIDE_COPY_DEFAULTS` and `resetLoggedTestRideCopyKeys()`. BS-3801 uses them at `BS-3801/agent-tech-spec.md:71-72,84-86,93,163,176`.
- **BS-3801's own spec already blocks on BS-3812.** `BS-3801/agent-tech-spec.md:122`: "BS-3812 copy group and reader | Blocks implement | … Start this branch from a `dev` that contains BS-3812." `:163` Baseline Green: "Confirm BS-3812 is on the branch". A branch cut from BS-3812's unmerged branch meets `:163` but not the letter of `:122`.
- **Page-only placeholders (developer's follow-up, 2026-11-18).** If BS-3801 keeps its six strings as constants inside `pages/TestRide/TestRide.vue` and leaves the hero image out, it touches none of BS-3812's five files, so there is no merge conflict. Wiring them later means: swap the constants for `text()`, add `heroImage` to the type, copy it in `load()`, bind it to PageHero, and add three spec cases (`BS-3801/agent-tech-spec.md:71-72,93,172-176`).
- **What placeholders cannot meet.** BS-3801 AC1 (`brief.md:164`): hero image (standard Bloomreach Hero banner), heading and intro "from the VSF config". With placeholders, AC1 fails QA until the wiring is done, so the ticket cannot pass QA on `dev` in that state.
- **Who waits on BS-3801.** `dependsOn` includes BS-3801 for BS-3802 (order 5), BS-3803 (6), BS-3804 (7) and BS-3901 (4); BS-3803 and BS-3804 also depend on BS-3812 (manifests, 2026-11-18). The page shell (contract C1) is what BS-3802 and BS-3901 need first.
- **Developer, 2026-11-18 (answer to Q1, not yet confirmed):** "we can drop the hero image from this phase, and we should add a note in the QA handoff. We can cherry pick and release if we want, so no worries there." Fact taken from it: releases from `dev` are cherry-picked, so a merge to `dev` does not by itself put the route live. Pushed back on "drop … from this phase": AC1 names the hero image, so dropping it from the epic would be a Product scope change, while deferring it until the BS-3812 wiring is a developer call.
- **Developer clarification, 2026-11-18:** "By phase i meant the implementation phase for this specific ticket." So the image is not dropped from the epic; no Product scope change. Still to confirm: the image and wiring land in a second BS-3801 PR (not another ticket), and `DONE` waits for it.
- **Jira collector bug (2026-11-18).** `node dashboard/jira-sync.mjs check BS-3801` failed twice: the CLI reply arrived wrapped in a ```json fence and the parser rejects it (`.scratch/work/_jira-check-last-failure.txt`). Workflow bug, outside this discussion.
- **Developer, 2026-11-18 (answer to Q4, not yet confirmed):** "We can keep the PR as a draft so the development goes on safely. I think it's a safer alternative. I can suggest this to the team and PO." This amends Q1 ("merged to `dev` in two PRs") and Q5 (PR 2 as a deferred section). Restated as one reading for yes/no.

## Next question

Q4 restated as one draft-PR reading that amends Q1 and Q5; awaiting yes/no.
