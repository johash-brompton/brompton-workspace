# Prototype smoke for BS-3801 and BS-3901: step-by-step with handover prompts

Settled in `notes.md` (Q1 to Q7, 2026-11-25). The sparring chat runs nothing. Each **Session** step below is a new chat: paste the prompt as it stands. Each **You** step is yours.

Shared folder for every session: `.scratch/work/_discussions/2026-11-25-bs-3801-bs-3901-prototype-smoke/` (called "the discussion folder" below). Findings go in `smoke-findings.md` there.

---

## Step 1 (You): get ready for Pass A

1. `brompton-vsf` is on `feature/BS-3801-test-ride-page-shell` at `d43cbe18` (it is today; only `.nvmrc` untracked).
2. Make sure no other dev server is using port 3000 (for example `vsf-bs1400-channels`).

## Step 2 (Session): Pass A smoke, BS-3801, below 1024px

```text
Read-only browser smoke of /find-a-store/test-ride against prototype v1.8 for BS-3801 (Pass A). Scout Mode: do not edit any product file, run no git command that changes anything, and do not fix what you find. Write only to .scratch/work/_discussions/2026-11-25-bs-3801-bs-3901-prototype-smoke/smoke-findings.md (create it, section "## Pass A: BS-3801"). First read that folder's notes.md: Q2 to Q6 are the rules for this run, and its "Facts found" lists the prototype's scale and the settled decisions.

Setup:
- Confirm brompton-vsf is on feature/BS-3801-test-ride-page-shell (record the SHA; expected d43cbe18). If not, stop and tell me.
- Start the "vsf-channels" dev server from .claude/launch.json with the preview tools. Tab 1: http://us.localhost:3000/find-a-store/test-ride (US channel en-us-msf_dev, the only one with the testRideFormConfig group). heroImage is not in Bloomreach yet: set it in the browser store to the site's forest-landscape.jpg as .scratch/work/BS-3801/pr-and-qa-handover.md line 129 describes, so the banner shows.
- Tab 2: https://bitmassive.github.io/mockups/online-booking-1.8.html on the request form (#future/testride), with the panel toggle "Remove the form page's top image" unticked (decision D3 shows the banner).

Widths (same window width in both tabs): 320, 375, 390, 600, 768, 1023px.

In scope (Q5): banner; "Try a Brompton" heading and intro block, including its background (the prototype draws it on grey #F2F2F2); each section's top gap and h2; the map box size and aspect; Send Request; the gap under the site header and above the site footer. Out of scope: model cards, postcode search, store cards, contact fields, terms, notices, and the header and footer themselves.

What counts as a finding (Q3): (a) different order, alignment, column width or count, or breakpoint behaviour from the prototype (note: below 1024px the prototype keeps content in a centred column up to 600px wide, and below 390px it scales the whole page down); or (b) a spacing or size value that no settled decision covers and that differs from the prototype's design value x1.7 (390/230) by more than about 8px. Values set by D1 to D14 in .scratch/work/BS-3801/grill-log.md (fonts, weights and sizes D12; gaps 24/8/24/16/32px D14; Send Request colour and hover D11, D13; banner D3; header, search and footer kept D1, D2) are "decided": list them, do not report them as findings. Measure with computed styles and getBoundingClientRect, not by eye.

For each finding write one row: ID (A1, A2, ...), width, element, built value, prototype value (design px and x1.7), kind (broken = horizontal scroll, overlap, wrong order or column count; drift = everything else), and "needs decision: yes" when fixing it would change D1 to D14 or the BS-3801 acceptance criteria. Add one screenshot pair per width where you found something. End with a short "Decided, not findings" list and a one-line total. Stop the dev server when done. Then reply with the finding count and how many need a decision.
```

## Step 3 (You): read Pass A findings

Open `smoke-findings.md`. If Pass A has no findings, skip to Step 6.

## Step 4 (Session): fix Pass A findings in BS-3801

```text
/implement-ticket BS-3801 Review fix pass for the prototype smoke findings in .scratch/work/_discussions/2026-11-25-bs-3801-bs-3901-prototype-smoke/smoke-findings.md, section "Pass A". I authorise code changes on feature/BS-3801-test-ride-page-shell for these findings only (decision Q6 in that folder's notes.md: every finding, broken or drift, is fixed before #1830 leaves draft; nothing outside the Q5 scope).

Before any spec change, ask me one question per turn, with a recommendation, about every finding marked "needs decision: yes" (it would change D1 to D14 in .scratch/work/BS-3801/grill-log.md or the acceptance criteria). Record each answer in grill-log.md. A finding I decide against is left as it is and marked so in smoke-findings.md.

Then: spec first (agent-tech-spec.md), red-green loop, mutants, lint, and a browser re-check of every fixed finding at its width on vsf-channels (http://us.localhost:3000/find-a-store/test-ride, local heroImage as before). Mark each finding "fixed" or "left (decided)" in smoke-findings.md and update pr-and-qa-handover.md. Do not commit or push.
```

## Step 5 (You): commit and push BS-3801

Commit the fix pass (with `d43cbe18`, which is not pushed yet) and push `feature/BS-3801-test-ride-page-shell`. #1830 updates in place.

## Step 6 (Session): review BS-3801

```text
/senior-review BS-3801
```

If the review asks for changes, run the fix it names, then this review again.

## Step 7 (You): bring BS-3801 into BS-3901 and switch

1. Merge `feature/BS-3801-test-ride-page-shell` into `feature/BS-3901-test-ride-desktop-layout` (no force-push; status discussion Q5), resolve conflicts, push.
2. Check out `feature/BS-3901-test-ride-desktop-layout` in `brompton-vsf`.
3. If the dashboard bell flags BS-3901 (contract or Jira), run `/sync-ticket BS-3901` in its own session first.

## Step 8 (Session): Pass B smoke, BS-3901, from 1024px

```text
Read-only browser smoke of /find-a-store/test-ride against prototype v1.8 for BS-3901 (Pass B). Scout Mode: do not edit any product file, run no git command that changes anything, and do not fix what you find. Write only to .scratch/work/_discussions/2026-11-25-bs-3801-bs-3901-prototype-smoke/smoke-findings.md, new section "## Pass B: BS-3901" (leave Pass A as it is). First read that folder's notes.md (Q2 to Q6 are the rules) and the Pass A section, so you do not repeat its findings.

Setup:
- Confirm brompton-vsf is on feature/BS-3901-test-ride-desktop-layout and record the SHA. If not, stop and tell me.
- Start "vsf-channels" from .claude/launch.json. Tab 1: http://us.localhost:3000/find-a-store/test-ride with the local heroImage value as in .scratch/work/BS-3801/pr-and-qa-handover.md line 129. Tab 2: https://bitmassive.github.io/mockups/online-booking-1.8.html on the request form, "Remove the form page's top image" unticked.

Widths: 1023px first, store row only (BS-3901 added the map box above an empty card cell below 1024px; compare with the prototype's map-then-cards order); then 1024, 1280, 1480 and 1920px.

In scope (Q5): banner; heading and intro block with its background; the centred band (content cap 1400px plus BS-3801's 32px gutter; the prototype's form area is min(1400, window - 80) with a 40px edge, cap reached at 1480px); each section's top gap (prototype from 1024px: store section 38, contact 42 design px) and h2; the store row (equal halves, 2rem gap in ours vs the prototype's 28px card-to-map gap, which side the map is on, map height); the 45rem contact column and Send Request width; the gap under the header and above the footer. Out of scope: card contents, contact fields, and the prototype's "Your test ride request" summary aside (a Bucket C item for BS-3901, not built).

Findings rule, row format, "needs decision" flag and the "Decided, not findings" list are the same as Pass A. Settled decisions are D1 to D14 in .scratch/work/BS-3801/grill-log.md and the decisions in .scratch/work/BS-3901/grill-log.md (for example D5 contact 45rem, D7 Send Request width). Measure with computed styles and getBoundingClientRect. Number findings B1, B2, ... Stop the dev server when done, then reply with the count and how many need a decision.
```

## Step 9 (Session): fix Pass B findings in BS-3901 (skip if none)

```text
/implement-ticket BS-3901 Review fix pass for the prototype smoke findings in .scratch/work/_discussions/2026-11-25-bs-3801-bs-3901-prototype-smoke/smoke-findings.md, section "Pass B". I authorise code changes on feature/BS-3901-test-ride-desktop-layout for these findings only (decision Q6 in that folder's notes.md). If a finding is in a rule BS-3801 owns below 1024px, stop and tell me instead of changing it here.

Before any spec change, ask me one question per turn, with a recommendation, about every finding marked "needs decision: yes" (it would change a decision in .scratch/work/BS-3901/grill-log.md or BS-3801's D1 to D14, or the acceptance criteria). Record answers in BS-3901's grill-log.md. Then spec first, red-green loop, mutants, lint, and a browser re-check of each fixed finding at its width. Mark each finding "fixed" or "left (decided)" in smoke-findings.md and update pr-and-qa-handover.md. Do not commit or push.
```

## Step 10 (You): commit and push BS-3901

## Step 11 (Session): review BS-3901

```text
/senior-review BS-3901
```

## Step 12 (You): take #1830 and #1831 out of draft

#1830 first. Its PR text keeps the "Do not promote to prod until BS-3804 makes Send Request work" line (status discussion Q7).
