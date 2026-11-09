<!--
Written by /technical-analysis (or /triage-bug --advisory) when manifest.json devops.handoff is true:
every file the fix changes is owned by DevOps (.wiki/invariants/devops-ownership.md). It replaces
agent-tech-spec.md and implementation-plan.json for this ticket. The first ```` fence is the
copy-ready message; npm run prose:audit humanizes it like the Product Owner fence.
-->
# `<TICKET-ID>`: `<Title>` (DevOps Handoff)

> 🎯 Model Fit: Tier Standard | Operating Mode: Scout
> **Ownership map**: provisional (no `confirmedBy` yet) | confirmed by `<name>` on `<YYYY-MM-DD>`
> **Verified Codebase**: `<repo>` `origin/dev` @ `<sha>` (local `HEAD` @ `<sha>`)

## Copy-ready message for DevOps

````markdown
Hi <name>, before anything changes: <ticket> needs a change in <repo-relative path>, which your team owns.

What and why: <One or two sentences: the finding or requirement, and the risk if nothing changes.>

Proposed change: <The exact edit, for example "set viewer_protocol_policy to redirect-to-https on the default and ordered cache behaviours", with file and line at origin/dev.>

How to check it: <The command or console check that proves it, for example "sec-baseline scan --only trivy --target brompton-integrations" lists SB-xxxx as fixed, or "terraform plan" shows one in-place update.>

Would you rather make this change yourselves, or are you happy for me to raise the PR for your review?
````

## Evidence

- **Finding or requirement**: <IDs, advisory links, or the Jira acceptance criterion.>
- **Codebase reality**: `<path>:<lines>` @ `<sha>`, with the current value quoted.
- **Blast radius**: <Which environments and services the file controls, from the Terraform stack or workflow.>

## Recording the answer

When DevOps replies, set `devops.askedOn` (the day you sent the message) and, if they approve you making the change, `devops.approvedBy` and `devops.approvedOn` in `manifest.json`. Then run `/technical-analysis <TICKET-ID>` to write the spec. If DevOps makes the change themselves, re-run the scan or check above and record the result here.
