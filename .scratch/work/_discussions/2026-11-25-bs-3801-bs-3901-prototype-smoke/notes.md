---
title: Browser smoke of BS-3801 and BS-3901 spacing and responsiveness against prototype v1.8
status: done
created: 2026-11-25
lastTouched: 2026-11-25
sessions: []
openQuestions: 0
---

## Summary

**Final idea**: one optional browser smoke of `/find-a-store/test-ride` against prototype v1.8 before #1830 and #1831 leave draft, BS-3801 below 1024px, BS-3901 from 1024px, with every finding fixed before its PR leaves draft.

**Decisions**
- **Q2**: Pass A on BS-3801 @ `d43cbe18`; Pass B on BS-3901's tip after the merge, starting with a 1023px re-check of the store row. Handover at 1023/1024px.
- **Q3**: compare layout, order, alignment, breakpoint behaviour and spacing rhythm; D1-D14 win over prototype pixels; an uncovered value is a finding past about 8px after the 1.7x scale.
- **Q5**: only the shell these two PRs render; sibling content out.
- **Q4**: Pass A 320/375/390/600/768/1023px; Pass B 1023 (store row), 1024/1280/1480/1920px.
- **Q6**: fix all findings now (developer overrode the drift-to-follow-up recommendation); a finding that would change D1-D14 or the criteria is asked first.
- **Q7**: this chat runs nothing; new sessions from `handover-prompts.md`.

**Likely findings flagged in advance** (from the prototype file, not yet measured): no 600px centred column below 1024px; the heading and intro sit on grey `#F2F2F2` in the prototype; gutter 16px vs about 24px scaled.

**Left open**: none. **Research files**: none; facts from the workspace, `brompton-vsf` git, and the public prototype v1.8 file.

## Idea

(Confirmed by developer, "Yes", 2026-11-25.) Before BS-3801 (#1830) and BS-3901 (#1831) leave draft, run one optional browser smoke of `/find-a-store/test-ride` that compares spacing and responsive behaviour with the epic's prototype v1.8 (`https://bitmassive.github.io/mockups/online-booking-1.8.html`, inventory `.scratch/work/BS-3798/design-inventory-v1.8.md`). BS-3801 owns the page below 1024px, so every mobile-width view of the prototype is checked against BS-3801's branch first; BS-3901 owns 1024px and up, so its pass starts at the breakpoint where BS-3801's pass stopped and continues upward. The aim is to catch spacing and layout drift now, so it does not come back as later bugs; it does not block the merge.

## Open questions

| Q | Title | Depends on | Settled by |
|---|---|---|---|

## Settled

### Q1: Confirm the idea (2026-11-25)
- **Asked**: the restatement in `## Idea`.
- **Answer, in the developer's words**: "Yes"
- **Confirmed reading**: the `## Idea` paragraph.

### Q2: Which branch tip each pass runs on (2026-11-25)
- **Asked**: mobile pass on BS-3801 at `d43cbe18` (what #1830 ships); then BS-3901's tip with a 1023px re-check only, because BS-3901 changes the store row below 1024px; then upward from 1024px. Handover at the 1023/1024px edge.
- **Answer, in the developer's words**: "Yes"
- **Confirmed reading**: pass A runs on `feature/BS-3801-test-ride-page-shell` @ `d43cbe18` (or its pushed successor) for every width below 1024px. Pass B runs on `feature/BS-3901-test-ride-desktop-layout` @ `1d4a19bb` (or its tip after BS-3801's latest commit is merged in), starts with a 1023px re-check of the store row, then covers 1024px and up.

### Q3: What "matches the prototype" means (2026-11-25)
- **Asked**: compare layout, order, alignment, the 1024px switch and spacing rhythm; settled decisions D1-D14 win over prototype pixels; a value no decision covers is a finding only when it differs by more than about 8px after the 1.7x scale; each finding records both numbers. Trade-off stated: subtler drift (the 16px vs ~24px gutter) is weighed one by one and settled values are not re-checked; a strict 1.7x comparison would catch more but reopen D12 and D14.
- **Answer, in the developer's words**: "Yes"
- **Confirmed reading**: a finding is (a) a different order, alignment, column count or breakpoint behaviour from the prototype, or (b) a spacing or size value not covered by D1-D14 that differs from the prototype value x1.7 by more than about 8px. Values covered by D1-D14 are listed as "decided" and are not findings. Each finding records the width, the element, the built value and the scaled prototype value.

### Q5: Which page parts are in scope (2026-11-25)
- **Asked**: only what these two PRs render (banner, heading and intro block, each section's top gap and heading, map box size, BS-3901's card cell, Send Request, gap under the header and above the footer); sibling content (model cards, postcode search, store cards, contact fields, terms, desktop summary) out. Trade-off stated: we will not see how empty sections look once filled; noting sibling spacing now would give BS-3802 to BS-3804 a head start but judges markup that does not exist. Example in scope: the prototype's grey `#F2F2F2` heading-and-intro block vs our plain `div`.
- **Answer, in the developer's words**: "Yes"
- **Confirmed reading**: in scope are banner, h1 + intro block (including its background), each `test-ride__section` top gap and h2, `test-ride__map` size, BS-3901's card cell, Send Request, and the gaps under the site header and above the site footer. Sibling content is out; the header and footer themselves are out except those two gaps.

### Q4: Which window widths each pass covers (2026-11-25)
- **Asked**: Pass A (BS-3801) 320, 375, 390, 600, 768, 1023px; Pass B (BS-3901) 1023 re-check, then 1024, 1280, 1480, 1920px. Trade-off stated: about ten side-by-side comparisons; the leaner 375/768/1024/1480 set halves the work but misses the sub-390 shrink and the exact 1.7x width.
- **Answer, in the developer's words**: "Yes"
- **Confirmed reading**: Pass A at 320, 375, 390, 600, 768 and 1023px on BS-3801; Pass B at 1023 (store row only), 1024, 1280, 1480 and 1920px on BS-3901. Built page and prototype each opened at the same window width.

### Q6: What happens to a finding (2026-11-25)
- **Asked**: log every finding in `smoke-findings.md`; fix only "broken" ones (horizontal scroll, overlap, wrong order or column count) in the owning PR; "drift" goes to one follow-up polish ticket. Trade-off stated: drift reaches `dev` for a while; fixing everything costs a fix pass and re-review on both PRs.
- **Answer, in the developer's words**: "Fix all now", then "yes" to the restated reading.
- **Confirmed reading**: every finding, broken or drift, is fixed before its PR leaves draft. Pass A findings: one review fix pass with `/implement-ticket BS-3801` (spec first), then `/senior-review BS-3801`; the developer merges BS-3801's branch into BS-3901's. Pass B findings: `/implement-ticket BS-3901`, then `/senior-review BS-3901`. D1-D14 and the acceptance criteria still win: a finding that would change one goes back to the developer as a grill question, not an automatic fix. No polish ticket; nothing outside the Q5 scope is fixed.

### Q7: How the run happens (2026-11-25)
- **Asked**: this chat runs both passes read-only after Q7 (vsf-channels, US channel, local heroImage, prototype top image on), developer switches branches between passes.
- **Answer, in the developer's words**: "This is the sparring chat. This chat does not do anything. Give me the step by step guidance with the handover prompts. So I can run them through new sessions."
- **Confirmed reading**: this chat runs nothing. Each pass, fix pass and review runs in a new session the developer starts, from copy-ready prompts in `handover-prompts.md`; the developer does every git and GitHub step. Run setup inside the prompts follows the recommendation (vsf-channels, `us.localhost:3000`, local `heroImage`, prototype top image on, findings in `smoke-findings.md`).

## Facts found

- Both manifests baseline prototype v1.8, content hash `5b1cc6954a9d8be1`, inventory `.scratch/work/BS-3798/design-inventory-v1.8.md` (`BS-3801/manifest.json:87-94`, `BS-3901/manifest.json:104-111`).
- BS-3801 smoke so far ran at 375px and 1280px only (plus 800px for the button colour): `BS-3801/pr-and-qa-handover.md:92,125-132`. Gutter 16px below 1024px, 32px from 1024px; form one column at every width (`:68,111`).
- BS-3901 smoke ran at 1023, 1024, 1280 and 1600px on `localhost:3000` (`GB`), hero skipped (`BS-3901/pr-and-qa-handover.md:58`). Band capped at 1400px content, contact 45rem (`:39-41`).
- Plan from today's status discussion: BS-3801's branch is merged into BS-3901's (`_discussions/2026-11-25-bs-3801-bs-3901-status/notes.md`, Q5).

- `brompton-vsf` is on `feature/BS-3801-test-ride-page-shell` @ `d43cbe18` (loader refactor, Asitha's comment), one commit ahead of `origin/feature/BS-3801-test-ride-page-shell` @ `be19b298`; only `.nvmrc` untracked. `feature/BS-3901-test-ride-desktop-layout` @ `1d4a19bb` (= origin) merged BS-3801 at `be19b298`, so it lacks `d43cbe18`. `d43cbe18` changes no styles.
- BS-3901 also changes the page below 1024px: the store section gets a row with the map box above an empty card cell (`BS-3901/pr-and-qa-handover.md:40,74`).
- Prototype v1.8 (public file, fetched 2026-11-25, 394,289 bytes): one breakpoint, phone layout below 1024px and desktop from 1024px (`@media (max-width:1023.98px)` / `(min-width:1024px)`); also 760px and 768px rules for the tray only. Its own comment: "the prototype's 230px-wide design shown 390px wide"; "Sizes are design px (the page is drawn at about 1.7x)". Below 1024px the content keeps the phone layout "in a centred column (--col)". Phone form CSS in design px: `.bk-intro .txt{padding:12px 14px 14px}`, `h1 17px`, `p 10px`, `.bk-sec{padding:18px 14px 4px}`, `h2 13px Bilo 700 left`, map `aspect-ratio:1/1`; `#bkloc` padding-top 28px (38px from 1024px), `#bkrider` 32px (42px). Desktop form area up to 1400px (`--form`).
- Scale: 390 / 230 = about 1.70. Prototype phone values scaled: gutter 14 → ~24px (built: 16px below 1024px, 32px from 1024px, from the 23 Nov review fix pass); section top padding 18 → ~31px (built: 24px under each section, D14); h1 17 → ~29px (built 32px Slab 400, D12); h2 13 bold → ~22px bold (built 22px Bilo 400, D12); intro 10 → ~17px (built 18px).
- Already-settled design departures for BS-3801 (`BS-3801/grill-log.md:28-50`): D1 keep header and search, D2 keep site footer, D3 banner shown, D5 Send Request enabled look, D11 blue `#002FA7`, D12 brand toolkit fonts and weights, D13 no hover change, D14 spacer tokens (24/8/24/16/32px).
- Prototype sizing script (v1.8 file, `fit()` near line 3335): `PHONE_W=390, DESIGN_W=230, COL=600, WIDE=960, FORM=1400`; zoom = min(390, window) / 230, so below 390px the whole page shrinks (320px → 1.39x). Below 1024px content sits in a centred column up to 600px wide (`--col`). From 1024px the form area is min(1400, window - 80) wide (cap reached at a 1480px window), desktop edge 40px, card-to-map gap 28px.
- A product change after a `PASSED` review removes `seniorReview` and sets the stage back to `IN_REVIEW` (`BS-3801/pr-and-qa-handover.md:156`), so any fix in #1830/#1831 means another `/senior-review`.
- Inventory 1.9 (desktop) was read from the stylesheet only, not seen in a browser (`design-inventory-v1.8.md:172-181`).

## Next question

None. Discussion done; start with Step 1 of `handover-prompts.md`.
