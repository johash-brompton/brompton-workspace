---
title: BS-3801 remove allowedTags and allowedAttributes
status: done
created: 2026-11-26
lastTouched: 2026-11-26
sessions: []
openQuestions: 0
---

## Summary

SindujanK asked to remove `allowedTags` and `allowedAttributes` from BS-3801's `sanitizeHtml` call on `testRideFormConfig.whatToExpectItems.value`, because Product fills the field with the Bloomreach rich text editor. Settled:
- **Q1**: Keep the call and delete only its options, so the sanitize-html 2.11.0 defaults apply. These still keep `ul`, `li` and `a href target` and still strip `<script>`. `sanitizeHtmlValue` stays unchanged. This supersedes grill D10's explicit list, which was added on 22 Nov 2026 only to keep `ul`/`li` for BS-3807.
- **Q2**: L3 wraps its input in `<p>` and expects the `<p>` to be kept, so reverting the change fails a test. This locks the package defaults.
- **Q3**: Update the documents first (grill D15 in `grill-log.md` (D11-D14 are taken) superseding D10 and crediting SindujanK; then the BS-3801 spec, brief, plan, Jira analysis, handover, PR body and review N8; then BS-3812's C3/C6), then run `/implement-ticket BS-3801` for the code and L3.

Open: none. One unverified reason: whether the rich text editor wraps text in `<p>`. No research files were used, and there are no proposals.

## Idea

In BS-3801, the `testRideFormConfig` loader line in `composables/useBloomreachVsfConfig/index.ts` sanitizes `whatToExpectItems.value` with its own `sanitizeHtml` call that passes `allowedTags` and `allowedAttributes`. SindujanK asked for those two options to be removed, because Product fills the field with the Bloomreach rich text editor. The call stays and falls back to sanitize-html's defaults. This replaces grill D10's explicit list.

## Open questions

| Q | Title | Depends on | Settled by |
| :--- | :--- | :--- | :--- |
| Q1 | What replaces the explicit allow-list | — | Settled |
| Q2 | Should L3 lock the switch to defaults with a tag only the defaults keep (`<p>`) | Q1 | Settled |
| Q3 | How the superseded D10 wording reaches the ticket documents | Q1, Q2 | Settled |

## Settled

### Q1 — What replaces the explicit allow-list (2026-11-26)
- Asked: remove both options and accept the package defaults, extend a shared helper, or drop the call?
- Developer's answer: "Since Product will be using the bloomreach rich text editor, we don't need to add the allowed tags or allowed attributes. This was requested by SindujanK." Then "Yes." to the reading below.
- Confirmed reading: keep the `sanitizeHtml` call on `whatToExpectItems.value` and delete only its options object, so sanitize-html 2.11.0 defaults apply (`ul`, `li`, `a href target` kept, `<script>` stripped). `sanitizeHtmlValue` stays unchanged. The existing L3 assertion still passes. This supersedes BS-3801 grill D10's explicit list (22 Nov 2026). Requested by SindujanK.

### Q2 — Lock the change with a test (2026-11-26)
- Asked: should L3 add a `<p>`, which the defaults keep and the old list strips, so reverting the change fails a test?
- Developer's answer: "Yes." (to the recommendation)
- Confirmed reading: L3's input wraps its content in `<p>`, and its expected value keeps the `<p>`. The test then fails if the explicit allow-list returns. Accepted trade-off: L3 now locks the sanitize-html defaults, so an upgrade that narrows them fails L3 and needs a look.
> [!unverified] The claim that the Bloomreach rich text editor wraps text in `<p>` was given as a reason, not checked against a live document (2026-11-26).

### Q3 — How the change reaches documents and code (2026-11-26)
- Asked: update the documents first, then run `/implement-ticket BS-3801`?
- Developer's answer: "Yes."
- Confirmed reading: add grill D15 superseding D10 (D11-D14 are taken) (credited to SindujanK). Update `agent-tech-spec.md` (code snippet, L3 row, D10 rows), `brief.md`, `implementation-plan.json`, `jira-tech-analysis.md`, `pr-and-qa-handover.md`, `pr-body-1830.md`, `review-findings.md` N8, and `.scratch/work/BS-3812/agent-tech-spec.md` C3/C6. Only then change the code and L3 through `/implement-ticket BS-3801`.

## Facts found

- **Why the allow-list was added (grill D10, 22 Nov 2026)**: `/sync-ticket` raised that the shared `sanitizeHtmlValue` keeps only `b`, `i`, `em`, `strong`, `a` (with `href`, `target`), so the three "What to expect" items would reach BS-3807 as plain lines with `ul`/`li` stripped. The developer answered "Keep list tags". The confirmed reading added one extra `sanitizeHtml` call with the same rules plus `ul` and `li`. Source: `.scratch/work/BS-3801/grill-log.md:43`, `brief.md:187`, `agent-tech-spec.md:395`.
- Shared helper: `brompton-vsf` @ `dd5532ba` (working tree, branch `feature/BS-3901-test-ride-desktop-layout`): `composables/useBloomreachVsfConfig/index.ts:10-19`.
- BS-3801 call: same file `:72-83`.
- sanitize-html 2.11.0 defaults: about 70 tags including `h1`-`h6`, `div`, `p`, `span`, `ul`/`ol`/`li` and tables; `a` with `href`, `name`, `target`; no `img`. Source: `node_modules/sanitize-html/index.js:808-828`, `:873-878`.
- L3 today: `tests/unit/composables/useBloomreachVsfConfig/load.spec.ts:88-99`, input `<script>…<ul><li>…<a href target>`. Every tag it uses is in both the old list and the defaults, so reverting the change would not fail any test (no mutant kill, `AGENTS.md` §2 rule 4).
- Documents that state D10's explicit list: in BS-3801, `agent-tech-spec.md`, `brief.md`, `grill-log.md`, `implementation-plan.json`, `jira-tech-analysis.md`, `pr-and-qa-handover.md`, `pr-body-1830.md`, `review-findings.md` (N8), and `dev-drift-1833.md`; also `.scratch/work/BS-3812/agent-tech-spec.md` (C3/C6).

## Next question

None. The discussion is done.
