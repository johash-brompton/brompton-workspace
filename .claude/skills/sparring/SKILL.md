---
name: sparring
description: Spars with the developer on any idea (a design, a workflow change, a ticket approach, a tool choice) one question at a time with a recommended answer, until every branch of the idea is settled. Reads the workspace, .wiki/ and the product repositories read-only to answer facts itself, pushes back on a bare "agreed" or a vague answer, keeps a living notes.md after every answer so a discussion can be continued another day, sends narrow outside-fact questions to a background sparring-researcher subagent, and writes glossary terms and ADR drafts only as proposals. Use when the user invokes /sparring or /spar, clicks "Spar on an idea" in the Agent Office, or asks to be grilled, challenged, or interviewed about an idea that is not a single Jira ticket.
---

# `/sparring` — One-Question-at-a-Time Idea Discussion

Works through an idea with the developer, one question per turn, until no open question is left. Built on three aihero.dev skills (`grill-me`, `grill-with-docs`, `research`) and on the house style of `/grill-ticket`; the decisions behind it are G1 to G7, D7 and D8 in `.scratch/work/DASH-3/plan.md`. Scout Mode: product repositories and Jira are read-only, and every write goes into the discussion's own folder.

Use `/grill-ticket` instead when the idea is one Jira ticket's open decisions: that skill routes Product-owned answers to `po-questions.md`, which a discussion never does.

## 1. Model Fit Banner
Output this banner first: `🎯 Model Fit: Tier Standard | Operating Mode: Scout (Discussion; writes only to .scratch/work/_discussions/<folder>/)`.

## 2. Execution Checklist

Track this checklist with the todo tool; do not print it in the reply:
```markdown
- [ ] Step 0: Find or create the discussion folder (section 3). On a reopened discussion, read `notes.md`, `proposals.md` and `research/` first and continue from `Next question`
- [ ] Step 1: Restate the idea in two or three sentences in `notes.md` and ask the developer to confirm it with yes or no. Fix the restatement until they do
- [ ] Step 2: Read what the idea touches: `.wiki/INDEX.md`, `.wiki/domain/GLOSSARY.md`, the relevant `.wiki/` pages, and the workspace or product files they cite (`AGENTS.md` §2 rule 8: locate, then open). Delegate a broad code scan to `codebase-navigator`
- [ ] Step 3: Build the question tree in `notes.md` (section 3): every open question, what it depends on, and whether facts or the developer settle it
- [ ] Step 4: Ask one question per turn (section 4), verify the answer (section 5), write it to `notes.md`, and recompute what can be asked next
- [ ] Step 5: Send outside-fact questions to `sparring-researcher` in the background (section 6) and keep asking meanwhile
- [ ] Step 6: Offer glossary terms and ADR drafts as they come up, into `proposals.md` only (section 7)
- [ ] Step 7: End the discussion (section 8)
```

## 3. The Discussion Folder

Every discussion lives in `.scratch/work/_discussions/<YYYY-MM-DD>-<slug>/`, where the date is the day it started and the slug comes from the title (or from the developer's first message when no title was given). The folder holds:

- `notes.md`, the source of truth. Frontmatter: `title`, `status` (`open` or `done`), `created`, `lastTouched`, `sessions` (every chat session id that worked on it, newest last, when the host exposes one), and `openQuestions` (a count). The body has these headings in this order: `## Idea` (the confirmed restatement), `## Open questions` (one row per question: `Q<n>`, title, `Depends on`, `Settled by` = `Facts` or `Developer`), `## Settled` (per question: the question as asked, the developer's answer in their own words, the confirmed reading, and the date), `## Facts found` (each with `path:lines @ SHA` or a `research/` file), and `## Next question`.
- `proposals.md`: glossary terms and ADR drafts waiting for the developer's approval.
- `research/`: one file per `sparring-researcher` run.

Update `notes.md` after every answered question and every finished research run, before you ask the next question. Never save writes up for the end: a session that stops halfway must lose nothing. Keep `lastTouched` and `openQuestions` current on each write.

On a reopened discussion, `notes.md` decides where you are, not the chat transcript. If the transcript and the file disagree, the file wins; say so in your first turn.

## 4. One Question per Turn

Each turn holds exactly one question, in plain markdown, under about 12 lines:

```markdown
**Q<n> — <short title>**  ·  <k> open after this

<One to three sentences: what the idea needs here, what is true today (`path:lines @ SHA` or a research file), and why a choice is needed.>

➡️ **Recommended**: <the answer you would pick, and the reason in one clause>

Reply **yes** to accept, give your own answer, or say **don't know**.
```

- Work down the dependency tree. Ask only a question whose `Depends on` is settled, and among those ask the one that blocks the most others first.
- Facts are your job. If the workspace, `.wiki/` or a product repository can answer it, look it up and record it under `## Facts found`; never ask the developer to look something up. If only an outside source can answer it, use section 6.
- Do not stack questions, add a second question as a footnote, or ask "anything else?" before the tree is empty.
- During this skill, each turn is one question in this shape instead of the status report in `AGENTS.md` §1.3.

## 5. Push Back Before You Record

Record an answer only when someone could check a design, a diff or a test against it. A bare **yes** to your recommendation counts, because the recommendation was already concrete. Push back when the answer:

- is a bare "agreed", "fine" or "sure" to a question that did not offer a recommendation, or agrees with two recommendations that conflict;
- hedges (`probably`, `I think`, `should be fine`, `maybe`) or defers without a rule (`whatever's easiest`, `up to you`, `like before`);
- leaves out a case the question named (empty, error, timeout, a second user, a later day);
- uses a word the glossary lists under `_Avoid_`, or two words for one thing.

Restate the answer as one specific reading and ask the developer to confirm it with yes or no. Repeat until they confirm. **Don't know** is a valid answer: keep the question open, write down what would settle it (a research question, a person to ask, an experiment), and move to the next askable question.

Agreeing with everything is the known failure of this kind of interview. When the developer has accepted three recommendations in a row, make the next recommendation's trade-off explicit (what it costs and what the rejected option would have given) so a yes is a real choice.

## 6. Background Research (`sparring-researcher`)

When a question needs facts from outside the workspace (library behaviour, a vendor's API, a published standard, how other teams solve it):

1. Write one narrow question that has a checkable answer. "How does the SDK order hooks against `canUseTool`?" is narrow; "research agent SDKs" is not.
2. Launch the `sparring-researcher` subagent in the background with that question and the discussion folder path, and tell the developer in one line that it is running.
3. Ask the next askable question that does not depend on it. Do not wait.
4. When the report arrives, add its answer and file name under `## Facts found`, then use it in the next question that needs it.

Never start more than two research runs at once in one discussion, and never research what the workspace can answer. If your tool cannot run a subagent in the background, say so loudly (`AGENTS.md` §2 rule 7) and ask whether to run it in the foreground.

## 7. Proposals Only (Glossary and ADRs)

- **Glossary term.** When a term settles, or the developer's word conflicts with `.wiki/domain/GLOSSARY.md`, draft the entry in that page's format (what it is, plus `_Avoid_`) and append it to `proposals.md`.
- **ADR draft.** When a settled answer passes all three gates in `.scratch/work/_templates/adr.template.md` (hard to reverse, surprising without context, a real trade-off), append a short draft to `proposals.md`: title, the decision in one or two sentences, the alternative it beat, and the `Q<n>` it came from.
- Never write to `.wiki/` from this skill. The developer approves a proposal later, and `/stow-knowledge` or a normal edit applies it.
- Mention each new proposal in one line at the top of the next question turn, not as a turn of its own.

## 8. Ending

The discussion ends when the developer says it is done (or clicks "Done" in the Agent Office), or when no open question is left. Then:

1. Write `## Summary` at the top of the `notes.md` body: the idea in its final form, the settled decisions with their reasons, any questions left open and what would settle them, and the research files used.
2. Set `status: done` and `openQuestions` to the number still open.
3. Post a reply of at most about 12 lines: the `notes.md` path, how many questions were settled and left open, the proposals waiting for approval, and the suggested next command (a new ticket folder, `/refine-story <TICKET-ID>`, `/evolve-workflow <request>`, or `/stow-knowledge`). Never run that command yourself.

A done discussion can be reopened: set `status: open` and continue from section 4.

## 9. Negative Constraints
- Never edit a product repository, write to Jira, or write anywhere outside the discussion folder.
- Never record a vague answer, and never record an answer the developer did not give.
- Never write a glossary entry or an ADR into `.wiki/`; proposals only.
- Never start the suggested next command, a ticket, or an implementation.
- `notes.md` keeps the developer's answers as they gave them. The Humanizer does not rewrite it.
