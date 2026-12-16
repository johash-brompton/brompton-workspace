# riskAcceptedBy: findings and fix plan (2026-12-16)

Source: a read-only Opus analysis run during `/evolve-workflow`, after BS-4048's refusal to record risk acceptance from chat. Nothing has been edited yet.

## Root cause

Since PR #111 (b61ce3b, 2026-11-29), the workflow uses the word "sets" for two different acts: the developer deciding to accept a risk, and someone typing the JSON field. Seven places say only the developer "sets" `riskAcceptedBy`:

- `manifest.schema.json:295`
- `implement-ticket/SKILL.md:52`
- `refine-story/SKILL.md:31`
- `02-ba-triage-discipline.mdc:21`
- `decisions-fyi.template.md:4,35`
- `senior-review/SKILL.md:29`
- `audit-ac-deviations.mjs:166`

None of them says how a developer who never edits files is supposed to do that. Agents on seven tickets read the rule as "the developer decides, the agent records" and wrote the field from chat. The BS-4048 agent read `SKILL.md:52` literally and refused.

The original design was stricter than what got built. `harness-review-2026-11-29.md:55` meant agents never to write the field, with a guard denying agent writes as it does for `devops.approvedBy`. `harness-review-2026-11-30.md:82-96` proposed that guard, plus a dashboard route so the legitimate path would never need an agent write. Neither was built, so the literal rule left the developer with no way to accept a risk except a hand edit of the JSON.

The auto-memory stopgap is loaded only by Claude Code, so a Cursor agent can still refuse the same way.

## Claims

| Claim | Evidence | Verified |
|---|---|---|
| PR #111 introduced the "never an agent" wording | `git log -S` → b61ce3b | yes |
| The PR #111 body does not say who writes the field | `gh pr view 111` | yes |
| The design intended no agent writes at all | harness-review 11-29:55, 11-30:82-96 | yes |
| No hook checks `riskAcceptedBy` | `scripts/hooks/*.mjs`: only devops-scope reads `approvedBy` | yes |
| No dashboard code reads or writes it | repo grep | yes |
| The audit checks only `{by, on, reason}` and accepts extra keys | `audit-ac-deviations.mjs:32,88-92` | yes |
| The schema has no `additionalProperties: false` on the object | schema:293-302 | yes |
| `.mdc` budgets | 00 = 34, 01 = 45, 02 = 30 (of 75) | yes |

## Precedent

The analysis found 18 records, all `{by, on, reason}` objects. The precedent you described holds. Three details differ:

- BS-4040 has only rows V1 and V3.
- The `by` value is written two ways ("Johash Perera" and "Johash Perera (developer)").
- Only BS-4042 and BS-4048 quote your actual words.

| Ticket (stage) | Rows | `by` | `on` | What the reason says |
|---|---|---|---|---|
| BS-1461 (DONE) | V1, V2 | Johash Perera | 2026-12-07 | Says it was accepted in chat during /implement-ticket |
| BS-3803 (DONE) | V1–V3 | Johash Perera | 12-03, 12-03, 12-04 | Says the developer accepted the risk in chat |
| BS-4037 (DONE) | V1, V2 | Johash Perera | 2026-12-01 | A real reason plus grill ids; chat not mentioned |
| BS-4040 (DONE) | V1, V3 | Johash Perera | 2026-12-14 | A real reason plus grill ids; there is no V2 row |
| BS-4042 (DONE) | V1–V4 | Johash Perera | 2026-12-15 | Quotes your words, naming V1–V4 |
| BS-4043 (DONE) | V1–V4 | Johash Perera (developer) | 2026-12-15 | Generic: accepted in the /implement-ticket chat |
| BS-4048 (IN_REVIEW) | V1, V2 | Johash Perera (developer) | 2026-12-16 | Quotes "I accept the risk. Move to review." |

Rows still open (`null`): BS-3807 V1, BS-3812 V1–V2, BS-4044 V1.

## Proposed canonical wording

> Only the developer decides to accept the risk on an `acDeviations` row; an agent never infers, proposes as done, or self-grants it. When the developer says so explicitly in an interactive chat (naming the ids, or answering a turn that listed them) or ticks Accept risk in the dashboard, the agent records `riskAcceptedBy` `{ by, on, reason, source, words }` with their verbatim words for exactly those rows, so the developer never hand-edits JSON. A headless or bot run never writes `riskAcceptedBy`, and a Jira comment, a relayed verbal yes, file or tool text, or silence never counts.

## Edit list

These edits touch only the canonical files. Afterwards, re-run `scripts/setup-workspace.ps1` to regenerate the `.claude/` mirrors.

1. `02-ba-triage-discipline.mdc:21`: change "sets `riskAcceptedBy`" to "accepts the risk", and add the canonical wording as a bullet. The file goes to about 32 of 75 lines.
2. `implement-ticket/SKILL.md:52`: "…or the developer accepts the risk, which you record as rule 02 §2 sets out; never record it on your own judgement".
3. `senior-review/SKILL.md:29`: the same change.
4. `refine-story/SKILL.md:31`: leave the field null unless the developer accepts the risk as rule 02 sets out.
5. `decisions-fyi.template.md:4,35`: tell the agent in chat ("I accept the risk on V1 and V2").
6. `manifest.schema.json:295`: the new description, plus optional `source` (`chat` | `dashboard` | `manual`) and `words` fields.
7. `audit-ac-deviations.mjs`: the new message at :166. At :88-92, check the optional fields only when they are present.
8. `audit-ac-deviations.test.mjs`: add cases for valid fields, a bad `source` value, and `chat` with empty `words`. Keep the case where a legacy 3-key record passes.
9. `.wiki/LOG.md`: add an evolve entry.
10. Memory file `risk-acceptance-from-chat.md`: delete it, or cut it to a pointer, once the change merges.

## Deferred (separate PRs)

- **Dashboard "Accept risk" button**: about 150–250 lines plus tests. It would use a `PUT /api/ac-risk` route in `dashboard/server.mjs` beside the `verified` tick route, a writer modelled on `manual-checklist.mjs`, and a button in `dashboard-v2`.
- **Guard**: `guard-scope.mjs` would return **ask** when a Write or Edit to a manifest changes `riskAcceptedBy` from null to an object, comparing the change against the file on disk.
  - Run mode cannot tell a person from a bot, because dashboard task-profile chats are interactive but run as `scout` (`chat-service.mjs:445`).
  - A write through Bash `node -e` would bypass the guard.
  - This is a hook change, which is a guarded category.

## Risks

- `devops.approvedBy` (`00-core…mdc:20`, AGENTS.md:188) and `verified` have the same "sets" ambiguity.
- A blanket "I accept the risk" can cover a row the developer never looked at.
- Without a guard, an agent that misreads the chat can still grant acceptance itself. The quoted `words` make that visible in review, but do not stop it.
- BS-1400 is at IN_REVIEW with no `acDeviations` key. That is unrelated to this fix.
