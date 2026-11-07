# Comment triage (no tools)

Each ticket below was refined earlier. Its only Jira changes since then are the comments listed. Decide, per ticket, whether a full document sync is needed.

- `chatter`: the comments change nothing in the requirements, acceptance criteria, open Product Owner questions, or technical approach. Examples: PR or review status, "approved", "deployed", thanks, scheduling, a question to a person that does not answer an open PO question.
- `sync`: a comment answers or reopens a PO question, adds, drops or changes a requirement or scope, reports a defect in the agreed behaviour, or changes a technical decision. When unsure, choose `sync`.

{{TICKETS}}

Output only this JSON, one entry per ticket, reason under 15 words:

{"BS-1234":{"decision":"chatter","reason":"PR approval only"}}
