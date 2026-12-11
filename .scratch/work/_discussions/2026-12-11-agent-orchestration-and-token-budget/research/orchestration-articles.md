# AI agent orchestration: research crawl (2026-12-11)

Method: each page was fetched once with WebFetch and summarised by a small model. All bullets below are paraphrased. Where a pattern or claim is not on the page, it is marked as absent. Fetch status is per page.

## Article 1: JetBrains, AI agent orchestration architecture

URL: https://www.jetbrains.com/pages/ai-agents/architecture/ai-agent-orchestration/
Fetch: worked (usable content).

- Frames orchestration by control style: centralized, distributed, or hierarchical.
- Centralized: one orchestrator owns routing, state and scheduling. Easy to debug, but a bottleneck and single point of failure.
- Distributed: agents coordinate through shared queues, brokers and state stores, and pull work on their own. Suits large parallel workloads, harder to debug.
- Hierarchical: top-level orchestrators delegate to sub-orchestrators and specialists. Balances control and specialisation, adds overhead at each layer boundary.
- Orchestrator duties listed: planning and decomposition into a dependency-aware task queue, routing by capability, load and permissions, and state tracking (task queue, intermediate outputs, execution history).
- Tool access is described via MCP for resource access, with A2A mentioned as an emerging peer protocol.
- Guardrails named: retry limits, confidence thresholds, timeouts, stop conditions, per-role permissions, and schema checks at handoffs.
- Human-in-the-loop means escalating to a person once retries or fallbacks fail.
- Observability means structured logs with correlation IDs and per-task traces.
- Governance (approved models, usage rules, cost visibility) sits at the coordination layer.
- Patterns named as such: none of supervisor, sequential, parallel, handoff or planner-executor. Sequential and parallel execution appear as task shapes; a planner/supervisor/executor arrangement appears inside the hierarchical example.

## Article 2: Databricks, AI agent orchestration

URL: https://www.databricks.com/blog/ai-agent-orchestration
Fetch: worked (full article).

- Enterprise-oriented. Offers five or six control styles: centralized, distributed/decentralized, hierarchical, hybrid, federated, emergent, plus group chat.
- Centralized: strong audit and governance, but one failure point and a throughput ceiling.
- Distributed: agents coordinate directly, which helps resilience and scaling, but needs a conflict rule (voting, priority, or timestamps).
- Hybrid: central control for sensitive work, distributed execution for low-risk, high-volume work.
- Routing includes input/output contracts between agents. Sequential agents with strict hand-off order are mentioned.
- State is split into shared context versus each agent's private memory, with checkpoints so a workflow can resume after failure.
- Tool access: least-privilege credentials per agent, and encrypted inter-agent traffic.
- Guardrails: policy-as-code for permissions, execution limits and retry policies with escalation paths.
- Human approval gates are for high-risk actions (large payments, irreversible data changes, customer messages), with role-based approvers and periodic governance reviews.
- Observability: immutable decision traces, and per-agent metrics on latency, success and escalation rate.
- Patterns named as such: none of supervisor, sequential, parallel, handoff or planner-executor. Group chat is cited as a Microsoft Agent Framework pattern with a moderator agent.

## Article 3: IBM, AI agent orchestration

URL: https://www.ibm.com/think/topics/ai-agent-orchestration
Fetch: worked (usable content).

- Four control styles: centralized, decentralized, hierarchical and federated. The page says real systems often mix them.
- Centralized: one orchestrator directs tasks and makes final calls.
- Decentralized: no controller; agents decide independently or reach group consensus.
- Federated: independent parties collaborate without pooling data or ceding control of their systems.
- Routing picks the best agent using live data, load balancing and rules.
- Orchestrator needs a shared knowledge base and real-time context, plus API integrations for external systems.
- Workflow coordination means splitting tasks, sequencing them and managing dependencies.
- Human-in-the-loop means people tune strategies, retrain models and adjust rules over time.
- Guardrails are not listed as an orchestrator component. Security controls (encryption, access control) appear only in the challenges section.
- Patterns named as such: none of supervisor, sequential, parallel, handoff or planner-executor.

## Article 4: GitHub, what is AI agent orchestration

URL: https://github.com/resources/articles/what-is-ai-agent-orchestration
Fetch: worked (usable content).

- Three named patterns, with one note: sequential, concurrent, group chat, handoff and magentic (orchestrator plans dynamically and calls in agents as needed).
- Sequential: fixed order. Simple and auditable, slower.
- Concurrent: independent agents in parallel. Faster, harder to debug, needs resource care.
- Group chat: agents share one conversation to reach an answer. Good for exploration, unpredictable, can loop expensively.
- Handoff: control passes agent to agent like a relay. Clear accountability and approval points, but fragile if a handoff fails.
- Magentic: dynamic planning, pulls in only the agents a task needs. Flexible and cost-efficient, complex to build.
- Orchestrator is a control plane that decides which agents run, when, under what conditions, and how failures are handled.
- A state store tracks completed tasks, per-agent context and resumption after failure.
- A policy engine holds rules as code in version control (for example, require approval or signed commits).
- Guardrails are hard limits that block high-risk actions such as deleting repos or exposing secrets.
- Routing and tool access are not separate components on this page; tool access is handled through per-agent least privilege.
- Patterns named as such: sequential, concurrent, group chat, handoff, magentic. Supervisor and planner-executor are not named as such.

---

## Synthesis

### (a) Orchestration patterns named

Pattern names differ across the four pages. None of the pages uses the terms supervisor or planner-executor as headings; those map onto the closest named pattern below.

| Pattern | One-line definition | Source(s) | When it fits |
|---|---|---|---|
| Centralized / supervisor | One orchestrator assigns tasks, sequences them and makes final calls. | JetBrains, Databricks, IBM | Auditable, governed work where one owner should decide. Watch for a bottleneck. |
| Hierarchical | Higher-level orchestrators delegate to sub-orchestrators and specialists, then consolidate results. | JetBrains, Databricks | Large tasks with clear subdomains. Adds overhead at each layer. |
| Distributed / decentralized | Agents coordinate through a shared queue or directly, with no controller; conflicts need a rule. | JetBrains, Databricks, IBM | High-volume parallel work where a single controller would bottleneck. Harder to debug. |
| Sequential | Agents run in a fixed order, each feeding the next. | GitHub, Databricks | Stages that depend on each other, such as refine then design then build. Simple, slower. |
| Concurrent / parallel | Independent agents run at the same time. | GitHub, JetBrains | Independent subtasks. Faster, needs resource and conflict control. |
| Handoff | Control passes from one agent to the next, like a relay. | GitHub | Clear ownership and approval points. Fragile if a handoff drops context. |
| Magentic / planner-executor | An orchestrator plans dynamically and calls in only the agents a task needs. | GitHub, JetBrains (planner/executor inside hierarchical example) | Varied tasks where most agents are idle most of the time. Flexible and cheaper, but complex to build and debug. |
| Group chat | Agents share a conversation, coordinated by a moderator. | GitHub, Databricks | Exploratory problems. Outcomes are unpredictable and can loop expensively. |
| Federated | Independent systems collaborate without pooling data or control. | IBM, Databricks | Cross-organisation work with sensitive data. Not relevant to a single repo workflow. |
| Emergent | Coordination develops from repeated interaction. | Databricks | Described as experimental. Not advised for production gating. |

### (b) Components an orchestrator needs

Components named across the pages, with the page(s) that name them:

- Routing: assign each task to an agent by capability, load and permissions, with input/output contracts (JetBrains, Databricks, IBM, GitHub).
- State and memory: a task queue plus shared context, kept apart from each agent's private memory, with checkpoints so work can resume after failure (JetBrains, Databricks, GitHub).
- Tool access: least-privilege credentials per agent; MCP named as the resource protocol (JetBrains, Databricks).
- Guardrails: retry limits, timeouts, execution and call-depth caps, stop conditions, schema checks at handoffs, and hard blocks on high-risk actions (JetBrains, Databricks, GitHub). IBM does not list guardrails as a component.
- Human-in-the-loop: approval gates for high-risk actions, escalation after failed retries, and periodic human tuning (JetBrains, Databricks, IBM, GitHub).
- Observability: structured logs, correlation IDs, per-task traces, and per-agent metrics on latency, success and escalation rate (JetBrains, Databricks, IBM, GitHub).
- Policy and governance: rules held as code in version control; approved-model lists; cost visibility across teams (Databricks, GitHub, JetBrains).
- Cost controls: token caps, budget-aware scheduling, usage alerts (GitHub only; Databricks mentions execution limits).

### (c) Failure modes and risks named

- Silent failure: partial results or bad state move downstream with no error (JetBrains, Databricks).
- Single point of failure and bottleneck in centralized designs (all four pages).
- Deadlocks and race conditions when agents wait on each other or touch the same files; watchdog timeouts suggested as the fix (JetBrains, Databricks, GitHub).
- Duplicate or conflicting work when task ownership is unclear (JetBrains, IBM, GitHub).
- Lost context or incompatible formats at handoffs, and orphaned tasks (JetBrains, GitHub).
- Infinite retry loops and runaway executions, including agents calling each other in loops (JetBrains, Databricks, GitHub).
- Excessive permissions, broad shared credentials, and sensitive data flowing between agents (JetBrains, Databricks, IBM, GitHub).
- Shared-model correlated failure: agents on one foundation model share its flaws; mixing models is suggested (Databricks, IBM).
- Context drift as agents diverge from their starting conditions (Databricks).
- Locally reasonable but globally harmful decisions without human oversight (GitHub).
- Governance gaps: insufficient logs leave regulated teams unable to prove compliance (GitHub, Databricks).
- Complexity creep: the orchestration layer becomes hard to run and debug (GitHub, IBM).
- Vendor lock-in to one model provider or proprietary agent format (Databricks).

### (d) Statements about cost, latency and token use

- Latency: each coordination layer and sequential dependency adds to end-to-end time. Hierarchical adds the most overhead; distributed reduces bottlenecks for parallel work (JetBrains, qualitative only).
- Speed claims, unsourced: Databricks states multi-agent systems finish tasks about 35% faster than single-agent setups, and about 30% efficiency gain from specialised agents. The page gives no source or method. Treat as marketing until checked.
- Cost: agents consume tokens, compute and API credits, and costs can climb quickly under endless retries (GitHub, Databricks).
- Mitigations named: caps on retries (escalate to a human after a few failures), token caps, execution time and call-depth caps, real-time usage alerts, and cost-aware scheduling (GitHub, Databricks).
- Pattern cost notes: magentic can cut cost by running only the agents a task needs; group chat gets expensive when unbounded; sequential and handoff are slower; concurrent is faster (GitHub).
- IBM makes no cost or latency claim for orchestration. Its sidebar cost-saving figure concerns a model product and is not evidence about orchestration.
- No page gives token counts or per-run figures for an orchestrator.

### Fetch status

- JetBrains: worked.
- Databricks: worked.
- IBM: worked.
- GitHub: worked.
- No page failed. Note that all content came through a summarising fetch, so exact wording was not checked against the live page.
