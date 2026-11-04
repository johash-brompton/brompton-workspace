# Proposal: Sibling Contract Propagation (why BS-3799's changes never reached BS-3803 and BS-3812)

- **Status**: Built on 2026-11-04 through `/evolve-workflow` (branch `workflow/sibling-contracts`). Section 3.6 (epic-to-child mapping) and the un-cited keyword audit from section 5 were left out to keep the change small.
- **Verified against**: workspace `main` @ `a162c41` plus the uncommitted BS-3799 artifacts of 4 Nov 22:37; `brompton-vsf` `origin/dev` @ `724f0182`. Jira was not read live in this session. Jira facts come from the `jiraSync` baselines in the local manifests.

---

## 1. What happened on BS-3799 (Codebase Reality of the workspace)

BS-3799 adds `getParticipatingTestRideStores`, the helper that keeps only the nearby shops where Book a Test Ride is switched on. Two siblings sit on top of it. BS-3803 builds the request form that calls the helper and shows the "no stores" message. BS-3812 owns the Bloomreach config (the CMS document that holds the storefront's editable copy) that supplies that message's words.

BS-3799's requirements changed twice after the siblings were specced on 21–23 Oct:

| Date | Change on BS-3799 | Where the workflow recorded the sibling impact | What reached the sibling |
| :--- | :--- | :--- | :--- |
| 22–23 Oct | David Tidy's AC edit replaced the 600-mile expanded search with a fixed message for an empty 300-mile search. | `.wiki/LOG.md:520`: "BS-3803 and BS-3812 still cite the superseded note and need `/sync-ticket`." | Nothing. `BS-3803/po-questions.md:19` still points at the superseded 600-mile note. |
| 3 Nov | Kamil Stepien removed AC4 (the whole-market hide). SPs went from 1.5 to 1.0. The scenario 5 sentence became "within 300 miles". | `BS-3799/agent-tech-spec.md:122-123`, rows marked "Cross-story follow-up": BS-3812's default must change, and both siblings "need their own `/sync-ticket`". | Nothing. `BS-3812/agent-tech-spec.md:86` and `brief.md:121` still default `notAvailableMessage` to "Test rides are not available in this market.", the wording from the removed AC4. |
| 4 Nov | Implementation, senior review, rework, second review. The helper lives on the unpushed branch `feature/BS-3799-participating-test-ride-stores` @ `0d0c3677`. | `BS-3799/sync-audit-2026-11-04.md` gaps 7–8. | Nothing. `BS-3803/agent-tech-spec.md:79,104` still says the helper "is not on this branch" and tells the implementer to add it. `BS-3803/implementation-plan.json:89` still says BS-3799 supplies the message, which contradicts BS-3799's own spec (`agent-tech-spec.md:90`: the copy comes from BS-3812). |

So the workflow **noticed** the sibling impact both times. It wrote the impact down inside BS-3799's files and the log, then stopped. BS-3803 and BS-3812 last changed on 21–28 Oct. Both now show `jiraSync.stale: true`, but for unrelated reasons (an epic edit and Kamil's "we need fields" comment). Their pending-change lists carry no mention of BS-3799.

If BS-3803 were implemented today from its own spec, the agent would re-create the helper that BS-3799 already wrote, and the two branches would collide on merge. If BS-3812 were implemented, it would ship the wrong default sentence.

---

## 2. Root causes

### RC1. Dependencies only point one way
`manifest.dependsOn` answers "what must be built before me?" Two things read it: `/implement-ticket` gate 4 (`.cursor/skills/implement-ticket/SKILL.md:29`) and `unmetDependencies` in `dashboard/server.mjs:351-361`. Nothing answers the reverse question: **"who depends on me?"** When BS-3799 changes, no step in any skill or script lists its consumers.

BS-3812 is not linked at all. BS-3799 has `dependsOn: []`, BS-3812 has `dependsOn: []`, and their relation (BS-3799's scenario 5 needs BS-3812's sentence) exists only as prose. `requirementDelta.pairedStories: ["BS-3803", "BS-3812"]` in BS-3799's manifest is the closest thing to a link. It is not in `manifest.schema.json`, and no skill or script reads it.

### RC2. The only change detector watches Jira, and a sibling's Jira text does not change
`dashboard/jira-sync.mjs` fingerprints each ticket's own Jira fields and comments plus the parent epic. When David struck AC4 on BS-3799, BS-3803's and BS-3812's Jira text stayed the same, so neither got a pending change for it. A contract change between two stories is a workspace event, not a Jira event, so no Jira check can ever detect it.

### RC3. "Fail Loud" was satisfied with a sentence, not an action
`AGENTS.md` rule 7 says to state a limitation loudly. Both syncs did that: they wrote the gap into the ticket that changed. Nobody reads that ticket when they start work on BS-3803. No skill turns a "Cross-story follow-up" row into a flag on the other ticket. `/sync-ticket` §4 mentions siblings only for prose repetition ("compare it with sibling analyses", `SKILL.md:41`).

### RC4. Each contract is written three times, with no owner
The scenario 5 message is described in BS-3799's spec (`agent-tech-spec.md:87-90`, "Contract ... consumed by BS-3803"), in BS-3803's spec and plan (`:104`, `implementation-plan.json:89`), and in BS-3812's copy table (`agent-tech-spec.md:86`). The three copies drifted apart, and they now disagree about who supplies the message. Nothing marks one copy as the source and the others as references.

### RC5. "DONE" means "review passed locally" but is treated as "shipped"
- `jira-sync.mjs:666` drops `DONE` tickets from scheduled checks. BS-3799 reached `DONE` on 4 Nov with an unpushed branch. David Tidy's two epic comments that morning (the model-filter question) can still change its list, so its Jira drift still needs watching.
- `unmetDependencies` (`server.mjs:355`) counts `IN_REVIEW`/`DONE` as built, so the dashboard shows BS-3803 as unblocked. The helper is not on `dev` and not on any pushed branch.

### Contributing (already fixed): why BS-3799 itself took so many loops
Most of the repeated implement and review rounds on BS-3799 came from defects that later PRs fixed. They are listed here so the sibling gap is not blamed for them:

| Loop on BS-3799 | Cause | Fixed by |
| :--- | :--- | :--- |
| Dashboard showed 0 tickets after implement | PowerShell wrote the manifest with a BOM | #8 |
| Review blocker had no route back to implement | `/senior-review` left `IN_REVIEW` with no findings file | #9 |
| Helper shipped as a loose root file, then moved | Spec preserve list named `helpers/index.ts` as a whole file | #10 |
| Moved helper still conflicted with spec; old review stayed `PASSED` | No preserve-conflict check, no rework gate | #11 |
| **Siblings never updated** | **RC1–RC5 above** | **Not fixed. This proposal.** |

---

## 3. Proposed fix (Colleague Recommendation, not yet agreed)

The design copies the Jira drift mechanism that already works: a fingerprint, a `stale` flag, a pending-change list, a gate in every skill, and a bell in the dashboard. The difference is that the fingerprint covers **a sibling's contract section**, not a Jira field. Detection is pull-based. A script recomputes it, so no skill can forget to send it.

```mermaid
flowchart LR
  A["BS-3799 agent-tech-spec.md<br/>§ Cross-story contracts<br/>C1 helper · C2 empty-list message"] -->|"hash of each row"| B["scripts/check-contracts.mjs"]
  C["BS-3803 manifest.consumes<br/>BS-3799#C1 @ hash a1<br/>BS-3799#C2 @ hash b7"] --> B
  D["BS-3812 manifest.consumes<br/>BS-3799#C2 @ hash b7"] --> B
  B -->|"hash differs"| E["consumer manifest<br/>siblingSync.stale = true<br/>pendingChanges: SIBLING_CONTRACT_CHANGED"]
  E --> F["Dashboard bell<br/>+ gates in refine / tech / implement"]
  F --> G["/sync-ticket BS-3803<br/>reads BS-3799 C1–C2, updates docs,<br/>acks new hashes"]
```

### 3.1 One owner per contract (fixes RC4)
`/technical-analysis` writes a **Cross-story contracts** table in the provider's `agent-tech-spec.md`. The provider is the ticket that builds the thing. Each row gets a stable ID:

| ID | Provides | Consumers | Contract |
| :--- | :--- | :--- | :--- |
| `C1` | `getParticipatingTestRideStores(stores)` in `useStoreFinder/helpers/index.ts` | BS-3803 | Returns nearby stores where `checkTestRidesAvailableAtStore` is true. No sort. `[]` for null input. |
| `C2` | Empty-participating-list rule | BS-3803, BS-3812 | Show the message when Randem succeeded and C1 returns `[]`. The words come from BS-3812's `notAvailableMessage`, default "No stores offer test rides within 300 miles…". |

Consumer specs cite `BS-3799#C2` and do not restate it. An audit rule fails a consumer spec that names a provider ticket next to a contract keyword without an ID.

### 3.2 Two-way links in the manifest (fixes RC1)
- Add a `consumes` array to the schema: `[{ "contract": "BS-3799#C2", "hash": "b7…", "ackedAt": "2026-11-04" }]`. It replaces the ad-hoc `pairedStories`.
- `dependsOn` stays as it is (build order). `consumes` is wider: BS-3812 consumes `C2` without depending on BS-3799 to build.
- `scripts/check-contracts.mjs` derives the reverse view ("BS-3799 is consumed by BS-3803, BS-3812") on demand. Nobody maintains it by hand.

### 3.3 Detection: `siblingSync` (fixes RC2)
`node scripts/check-contracts.mjs [BS-XXXX]` hashes each provider row and compares it with each consumer's `consumes[].hash`. On a mismatch it writes to the **consumer** manifest:

```json
"siblingSync": {
  "stale": true,
  "pendingChanges": [{
    "type": "SIBLING_CONTRACT_CHANGED",
    "from": "BS-3799",
    "contract": "C2",
    "timestamp": "2026-11-03",
    "summary": "BS-3799 C2 changed: message default is now the 300-mile sentence; AC4 market hide removed.",
    "recommendedTargets": ["agent-tech-spec.md", "implementation-plan.json", "brief.md"]
  }]
}
```

It runs at four points: at the end of every skill that edits a spec (as one step), when the dashboard loads, at the Jira check slots, and in `npm test` as a report. Writing only under `.scratch/work/` keeps it legal in Scout Mode.

### 3.4 Gates and the fan-out step in the skills (fixes RC3)
- **`/refine-story`, `/technical-analysis`, `/implement-ticket`**: the existing Jira Drift Gate (`implement-ticket` 1b) also stops on `siblingSync.stale`. It sends the user to `/sync-ticket <consumer>`.
- **`/sync-ticket`** handles both kinds of pending change. For `SIBLING_CONTRACT_CHANGED` it reads the provider's current contract rows instead of Jira and runs the same surgical update rules. Then `node scripts/check-contracts.mjs ack <consumer>` stores the new hashes.
- **New `/sync-ticket` Step 6b (fan-out)**: after the ticket's own update, run `check-contracts.mjs` and print the consumers it flagged. The checkpoint asks one question: "Sync BS-3803 and BS-3812 now in this session?" On yes, run them one after the other. On no, the flags stay and the dashboard shows them.
- **`/implement-ticket` Step 6**: when the built code differs from a contract row (BS-3799 dropped the `!!item?.locationInformation &&` guard), update the row. The hash change then flags the consumers. This also covers changes that come from code, not from Jira.
- **Rule text**: one line in `AGENTS.md` rule 7: "A cross-ticket impact is reported by a contract row and a pending change on the other ticket, never by a sentence in this ticket alone."

### 3.5 "Done" versus "on dev" (fixes RC5)
- Add `shippedTo` to the manifest (for example `"dev @ <sha>"`, set by hand or by `/stow-knowledge` after merge).
- `listCheckableTicketIds` skips a ticket only when `shippedTo` is set, not when it reaches `DONE`.
- `unmetDependencies` returns a third state: built locally but not on `dev`. The dashboard shows it amber ("BS-3799 is reviewed but not pushed"), and gate 4 in `/implement-ticket` names the branch to cut from.

### 3.6 Epic edits (small follow-up)
Today an epic edit gives every child the same generic `EPIC_UPDATED` change with all five documents as targets. That alert fires on every child, so people stop reading it. Two small steps: set a baseline for BS-3798 (it reports `NO_BASELINE`), and have `/sync-ticket <epic>` list which children's contract rows cite the changed epic text. A full epic-to-child mapping can wait.

---

## 4. Decisions for you

1. **Pull-based hashes (recommended) or push-based writes?** Hashes cannot be forgotten. Push-based writes from each skill are simpler to build, but they repeat RC3 the first time a skill skips the step.
2. **Fan-out in the same session, or flag only?** I recommend asking at the checkpoint. Running three syncs without asking would make one Jira reply cost three tickets' worth of context.
3. **Who sets `shippedTo`?** Options: you by hand after merge; `/stow-knowledge` from `gh pr view` (a read the guard already allows); or the dashboard polling merged PRs. I recommend `/stow-knowledge`.

---

## 5. Rollout if approved (`/evolve-workflow`)

1. **Schema + script** (one PR): `consumes`, `siblingSync`, `shippedTo` in `manifest.schema.json`. Add `scripts/check-contracts.mjs` with `check` and `ack`, and tests that cover a planted hash change, a missing contract ID, and an un-cited contract keyword. Mutants must fail.
2. **Skills** (same PR, mirrored by `setup-workspace.ps1`): the contracts table in `technical-analysis` §4 and the template, gates in refine, tech, and implement, Step 6b in `sync-ticket`, the contract-row update in `implement-ticket` Step 6, and the one line in `AGENTS.md` rule 7.
3. **Dashboard** (second PR): `siblingSync` rows in the bell beside Jira rows, the `jira-sync.mjs:666` filter change, and the third `unmetDependencies` state.
4. **Backfill BS-3798 family**: write contract tables for the providers (BS-3799, BS-3812, BS-3801, BS-3800) and `consumes` for their consumers, run the check, then `/sync-ticket BS-3803` and `/sync-ticket BS-3812`. They should flag at once: they are the acceptance test for this proposal.

---

## 6. Limits (Fail Loud)

- The check only sees contracts that someone wrote down as rows. An unwritten assumption shared by two stories stays invisible. The un-cited keyword audit in step 1 narrows this gap but does not close it.
- Hashing a row catches every edit, wording fixes included. That will cause some false alarms. `/sync-ticket` treats a wording-only change like Jira chatter: no document edit, just an ack.
- Jira was not read live for this diagnosis. David Tidy's 4 Nov epic comments about model filtering may add a third consumer (BS-3802) to `C1`. Someone with `brompton.atlassian.net` access needs to read them first.
