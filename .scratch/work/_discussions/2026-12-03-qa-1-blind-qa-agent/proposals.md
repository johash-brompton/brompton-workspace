# Proposals: QA-1 blind QA agent

Glossary terms and ADR drafts waiting for the developer's approval. Nothing here is in `.wiki/` yet.

## Glossary terms (for `.wiki/domain/GLOSSARY.md`)

- **Blind tester** (`qa-tester`): the QA subagent that tests a merged ticket on dev knowing only `qa-brief.md` and the site: no brief, spec, deviations, checklist or wiki. _Avoid_: "QA reviewer" (the reviewers in `/senior-review` read the spec), "black-box agent".
- **QA preflight**: the lead's checks before the blind tester launches (dev deploy includes the merge commit; every listed dev host loads without a wall). A failure stops the run with no report. _Avoid_: "smoke" (that is `/implement-ticket` Step 5b on localhost).

## ADR draft

**Title**: Post-merge QA uses a blind tester on deployed dev, reconciled by an informed lead.

**Decision**: The QA run's tester sees only the Jira story and environment facts, never the workflow's notes or `acDeviations`, and tests only on deployed dev hosts after a fail-loud preflight. An informed lead labels its findings afterwards. The run reports and gates nothing.

**Alternative it beat**: a tester given the spec and deviations (less noise, but it re-runs the developer's own checks), and a local-server fallback (reach without the deployed build).

**From**: Q1, Q3, Q5 in `notes.md`.
