---
question: What does the GitHub page "What is AI agent orchestration" say about patterns, components, failure modes, and cost/latency/token statements?
answeredOn: 2026-12-11
confidence: medium
---

## Answer
The page (dated April 22, 2026) is a conceptual overview, not a benchmark. It names five patterns (sequential, concurrent, group chat, handoff, magentic) and seven components (orchestrator, agents, state store, policy engine, guardrails, observability, cost controls). It names six risks. It gives no measured cost, latency or token figure and cites no external source for any claim. Token caps are named as a control, with no value.

## Evidence
- Patterns, page's own definitions (paraphrased):
  - Sequential: agents run in strict order. Simple and predictable, slower, no parallelism.
  - Concurrent: agents run at once on independent tasks. Fast and scalable, harder to debug, can overload without resource management.
  - Group chat: agents share context and negotiate. Suits exploratory work and incident response. Unpredictable, risks endless expensive loops.
  - Handoff: control passes along a chain. Clear accountability and approval gates, slower, fragile if a handoff fails.
  - Magentic: the orchestrator plans dynamically from goals and constraints, with no fixed sequence. Described as flexible and cost-efficient, but complex and hard to debug.
- Models (centralized, decentralized, federated): centralized risks a single point of failure or bottleneck. Decentralized is harder to govern and audit and needs consensus. Federated risks policy conflicts and needs explicit cross-repo contracts.
- Components: orchestrator (control plane: which agents run, when, failure handling), agents, state store (completed tasks, per-agent context, resume after failure), policy engine (rules as code, e.g. approvals, signed commits), guardrails (hard limits on high-risk actions), observability (logs, metrics, traces), cost controls (limits on spending and usage).
- Six-step lifecycle: task intake, agent selection, context sharing, execution with checkpoints, human-in-the-loop approvals, completion and logging.
- Six listed challenges: coordination complexity (deadlocks, race conditions); runaway costs from endless retries; security gaps from broad permissions; governance failures needing audit proof; excessive autonomy; complexity creep in the orchestrator itself. Unorchestrated agents may comment on the same lines or cause merge conflicts.
- Cost and tokens (all uncited):
  - Without limits, costs can spiral. A misconfigured agent could run up thousands of dollars before anyone notices. No sourced figure.
  - Example only: stop a failing agent after three attempts and escalate to a human. It is illustrative, not a recommended value.
  - Mentions execution limits and token caps, with no values.
  - Advice without numbers: set execution caps and retry limits, monitor token use in real time, alert above a cost threshold, use cost-aware scheduling.
- Latency, qualitative only: sequential is slower, handoff slower than concurrent, concurrent fast. An example says sequential security scanning would take hours, with no measurement.
- Scale figures are illustrative scenario numbers, uncited: hundreds of contributors, dozens of daily PRs, hundreds of repositories, dozens of agents. "Waste hours" on flaky tests is a magentic example, uncited.
- Microsoft Agent Framework is described as in public preview as of April 2026.
- Page structure: body read in full, not truncated. It ends with a stray "You can't perform that action at this time." line.

## Unknowns and follow-ups
- Whether orchestration reduces token use: the page makes no quantified claim. Only a qualitative "cost-efficient" label on magentic, and cost controls as a component.
- Method note: this was read through a fetch tool that summarises the page with a model, not raw HTML. Exact wording and the FAQ and tools-section contents were not independently verified. Re-reading the raw page would settle this.
- The tools and frameworks section and the FAQ were not itemised here; follow-up if needed.
