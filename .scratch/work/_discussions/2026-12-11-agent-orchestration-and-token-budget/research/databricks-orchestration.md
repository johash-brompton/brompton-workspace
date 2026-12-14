---
question: What does the Databricks page "AI Agent Orchestration" say about patterns, orchestrator components, failure modes, and cost/latency/token figures?
answeredOn: 2026-12-11
confidence: medium
---

## Answer
The page (vendor guide, "AI Agent Orchestration: A Guide for Enterprise Systems") names six patterns, lists the parts of an orchestrator, and lists failure modes. It gives no dollar, token or latency numbers. Its only figures are 35% faster, 30% efficiency and 75% hybrid adoption, and none has a cited source. Caveat: the page was read through one WebFetch call, which returns a model-processed digest, not raw text, so wording is paraphrased and I could not independently confirm each count of occurrences.

## Evidence
- Orchestration is defined as coordinating specialised agents through a shared layer that manages state, communication and execution flow — databricks.com/blog/ai-agent-orchestration, fetched 2026-12-11.
- Six patterns, the page's own definitions:
  - Centralized: one controlling orchestrator manages all tasks; strong for regulated workflows; risks are single point of failure and bottleneck.
  - Decentralized: agents talk directly with no central controller; resilient and scalable; risk is conflicting task claims (remedies: voting, priority rules, timestamps).
  - Hierarchical: a supervising agent delegates subtasks to subordinates and consolidates results.
  - Hybrid: described alongside hierarchical, but the text uses federated-style wording, so the two blur.
  - Federated: independent systems collaborate without pooling raw data; privacy-constrained, cross-organisation.
  - Emergent: coordination develops from repeated interactions, not fixed rules; page calls it experimental, sandbox only.
  - Group chat is mentioned under platform selection, outside the six-pattern list: agents share a thread, a moderator agent manages turn-taking.
  - Page advises choosing by risk tolerance and piloting one centralized workflow first.
- Orchestrator components named: task assignment and sequencing; shared state/context and memory persistence; checkpoints to resume after failure; input/output contracts per agent; retry policies and fallback agents; escalation paths to humans; watchdogs for stalled tasks; execution limits (max time or call depth); queue-based autoscaling; immutable timestamped traces and per-agent metrics; role-based access and approval gates; policy-as-code; containerised agents; least-privilege credentials.
- Failure modes and risks named: single point of failure; bottleneck; conflicting or contradictory outputs; deadlocks; silent stalls without retry policy; runaway cost from looping agents or indefinite retries (qualitative only); shared-model failure cascading; context drift; automation drift or overlap; vendor lock-in; broad shared credentials; cross-org data exposure; downstream breakage when an agent's output format changes.
- Human-in-the-loop: approval gates for high-risk actions (examples: financial transactions above a threshold, irreversible changes, customer-facing communications); role-based approver access; audit trails; periodic governance reviews; a human owner for each agent's lifecycle; escalation of failures to humans.
- Numbers, each with context and source status:
  - 35%: multi-agent systems finish tasks 35% faster than single-agent ones; appears in the summary, introduction and the "why enterprises need it" section. No source or citation given.
  - 30%: organisations "report" a 30% efficiency increase when specialised agents handle defined portions of workflows; appears once. No source given.
  - 75%: 75% of enterprises use hybrid orchestration; appears in summary and the hybrid section. No source given.
  - Both earlier-summary numbers (35% faster, 30% efficiency) do exist on the page, but as unsourced vendor assertions.
  - No token counts, dollar costs, latency values, timeouts or benchmark results. Cost and latency appear only as qualitative concerns (runaway cost; success criteria such as latency and escalation rate).
- Use-case examples (customer service, procurement, supply chain) carry no metrics.
- Success criteria the page suggests defining per agent: accuracy, latency, escalation rates; ROI measured against a baseline.

## Unknowns and follow-ups
- Exact page wording and the precise occurrence count of each number: unknown (digest, not raw text). To settle: re-fetch the raw HTML with curl and grep for "35%", "30%", "75%".
- The page says nothing about token budgets or how orchestration reduces token use; it argues for speed and governance, not token cost. Any token-saving claim needs another source.
- The page is enterprise and compliance oriented; its relevance to a single developer's skill/subagent workflow is the lead's judgement call.
