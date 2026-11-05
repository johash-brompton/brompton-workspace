# Proposal: A Neo4j Work Graph, and the Royal Academy agentic-AI lessons, for the Brompton workspace

> **Model Fit Banner**: Tier Deep (cross-cutting workflow audit plus outside research). Nothing in this proposal is built yet. It is input for a future `/evolve-workflow` run.

- **Superseded in priority (5 Nov 2026)**: the developer chose trajectory evidence and rule-bend detection first. See `agent-trajectory-and-rule-watch-proposal.md`. The Work Graph here is deferred until the Run Ledger exists.
- **Status**: Research and plan, 4 Nov 2026. Scout only. No workflow file, hook, or product repository was changed.
- **Verified against**: workspace `main` @ `3832841`; local Graphify graph `.scratch/graphify/workspace/graphify-out/graph.json` (built 26 Oct 2026 from workspace commit `2756c9b4`, 7,830 nodes and 18,457 edges); `brompton-vsf` local `origin/dev` @ `724f0182` (27 Oct). `git fetch` was not run, because no product code is cited as Codebase Reality here.
- **Sources**: (1) *Practical AI: Agentic AI in engineering*, Royal Academy of Engineering, 12 pages, read in full by a subagent with `pdftotext` (images were not read). Page numbers below are that paper's. (2) Neo4j's own documentation and repositories, listed in section 9. Where a fact came from a third-party page, it is marked *unverified*.

---

## 1. The short answer

Neo4j is a graph database: it stores things (nodes) and the named links between them (relationships), and you query it with Cypher, a pattern language that reads like `(ticket)-[:CONSUMES]->(contract)`. The free Community Edition can do everything this workspace would need.

The workspace already has a graph-shaped problem that it solves with flat files and one-hop scripts. Tickets depend on tickets. Contracts have providers and consumers. Wiki claims cite files at a SHA. Files belong to repositories that drift. Agent runs open some files and not others. Today each of those links lives in a different place (`manifest.json`, the `### Cross-story contracts` tables, `.wiki/` citations, `graph.json`, `.scratch/agent-runs/*.jsonl`), and nothing joins them. The BS-3799 → BS-3803 / BS-3812 miss (`.scratch/work/_workflow/sibling-propagation-proposal.md`) was exactly a missing join: the impact was written down in the provider's files and never reached the consumers.

The recommendation is to use Neo4j as a **read-only, rebuilt-from-files projection** that joins those sources. It is not a new source of truth, it is not agent memory, and it never replaces opening the file. Every answer it gives is a pointer (`repo`, `path`, `lines`, `sha`) that the agent still opens, so AGENTS.md rule 8 ("locate, then open") stays exactly as it is.

The Royal Academy paper does not mention Neo4j, knowledge graphs, or RAG at all. Its value here is different: it supplies the evaluation and oversight discipline that decides **whether** the graph helps. Its central ideas (judge the whole trajectory, not only the output; enforce limits technically; specify what a human reviewer actually does; test against a measured baseline) become the adoption gate in section 6 and a set of non-Neo4j workflow upgrades in section 7.

---

## 2. What the Royal Academy paper adds (verified source)

The paper summarises a Royal Academy of Engineering workshop on what agentic AI needs before it can be trusted in engineering work. It is a policy briefing, not a technical handbook. These are the ideas that apply to this workspace, with the paper's page numbers.

| Paper idea | What it says | Where the workspace already matches | Gap it exposes |
| :--- | :--- | :--- | :--- |
| Trajectory evaluation (p4) | Examine "the information observed, the tools called, the decisions made, the exchanges between agents and the points at which work passed to people", not only the final output. | Verified Codebase headers record SHAs; telemetry records tool names and paths. | Nothing checks that a `brief.md` citation matches a file the run actually opened. |
| Objective misalignment (p5) | A design agent relaxed a fixed boundary condition because its tools allowed it, then returned "a result that looks valid". The paper separates what tools allow from what the agent is authorised to do. | Red-Green loop takes the expected value from the spec; senior review. | No mechanical check that `/implement-ticket` did not weaken, skip, or delete a locked test to get Green. |
| Semantic layer with provenance (p6) | Agents need "shared, machine-readable definitions, and relationships" saying what a reading concerns, its units, state, and provenance. | `.wiki/` citation standard (repo, path, lines, SHA). | Provenance exists per claim in prose but cannot be queried across pages, tickets, and commits. |
| Stale context (p6) | "A stale sensor value, the wrong drawing revision or an undocumented workaround can make a reasonable plan wrong." | Repo Freshness Gate, wiki trust gate, Jira drift alerts, sibling contract alerts. | The Graphify graph is dated 26 Oct and has no freshness gate of its own. |
| Pause, summarise, escalate at risk points (p7) | Approval after every action removes the value; approval only at the end leaves people accountable for decisions they cannot reconstruct. | Step Checkpoints, Ship Mode gate, hooks for routine limits. | Matches well. Warns against adding more per-action prompts. |
| Say what happens if no response arrives (p7) | A review design names the evidence shown, the decision required, and the default when nobody answers. | PO questions carry a recommended fallback. | Dashboard bot runs and stale-ticket gates do not state a no-response default. |
| Technically enforced limits (p9) | Rely on "technically enforced and monitored limits, rather than assuming agents will respect stated boundaries." | `guard-shell`, `guard-scope`, `guard-mcp`, `gh-policy`. | Any new tool (such as a Neo4j MCP server) needs a guard entry, not a prose rule. |
| Change control (p6) | "An update to a model, tool or dependency can change the behaviour of a system." | `/evolve-workflow` through PRs and `npm test`. | `npm test` checks scripts, not agent behaviour. There is no replayable reference task set. |
| Reference tasks and baselines (p8, p10) | Shared foundations are "common reference tasks, measurement methods, test environments that record system behaviour, logging conventions". A demonstrator starts from "a measurable baseline". | Completed tickets with full artifacts exist under `.scratch/work/`. | Nobody has measured a workflow change against them. |
| Conventional automation first (p5) | Where rules can be specified in advance, scripted automation "will often be cheaper, more repeatable and easier to assure." | `check-contracts.mjs`, `audit-*.mjs`. | Supports building the graph with deterministic scripts and canned queries, not LLM extraction. |
| Intent fidelity (p7) | Each agent must read its subtask "in light of the overall objective", or it can succeed locally while pulling the system off course. | Sibling contracts, `/sync-ticket`. | Subagent prompts carry the ticket ID and question, not the epic objective. |
| Tokenistic oversight (p4) | If output volume outruns reviewers, oversight "can become tokenistic rather than effective." | 12-line chat cap; artifacts. | Any graph feature that adds output to the chat would work against this. |

The paper's seven-question demonstrator checklist (p10) is reused as the acceptance test in section 6.

---

## 3. Every Neo4j Community feature, judged against this workspace

The verdicts use one rule from the paper and one from AGENTS.md: adopt a feature only if it is deterministic or measurably better (p5, p10), and only if its output is a pointer the agent then opens (rule 8).

### 3.1 The database itself

| Feature | What it is | Verdict | Why |
| :--- | :--- | :--- | :--- |
| **Neo4j Community Edition** (current `2026.10`, LTS `5.26`) | The free, GPLv3, single-machine database with full Cypher and ACID transactions. | **Adopt** | A single local instance is all a one-developer workspace needs. GPLv3 is fine for an internal tool that is not distributed. |
| Docker image (`neo4j:<version>-community`) | The official container. Docker 29.8.2 is installed; Java is not. | **Adopt** | No Java install, easy teardown, and the store lives in a volume under `.scratch/neo4j/`. Bind ports to `127.0.0.1` only. |
| Cypher 25 | The current query language version, with clauses such as `SEARCH` for vector queries. | **Adopt** | Pattern queries replace hand-written traversal in scripts. |
| Property, existence, type, and key constraints | Rules the database enforces on data shape. | **Adopt what CE allows** | Uniqueness on `Ticket.id`, `File.key`, and `Contract.ref` makes the rebuild fail loud on duplicates. The official edition table did not render, and a third-party blog says CE has only uniqueness constraints (*unverified*), so the sync script must not depend on the others. |
| Full-text index | A Lucene keyword index over node properties. Deterministic. | **Adopt in phase 4** | Useful for duplicate-bug search (Ponytail rung 1) over Jira summaries and wiki claims. Same answer every time. |
| Vector index and `SEARCH` | Approximate nearest-neighbour search over embeddings. Neo4j's blog says filtered vector search is GA in CE since `2026.02`. | **Defer, eval-gated** | Neo4j's own docs say ANN "may not always give exact results". The wiki is about 2,400 lines, so `INDEX.md` plus grep is exact and cheaper. Embeddings also need a model, which means either an API call that sends text off-machine or a local model. Revisit only if the phase 4 eval shows grep missing duplicates. |
| APOC Core | The standard procedure library (about 450 procedures), installed with `NEO4J_PLUGINS='["apoc"]'`. | **Adopt** | Both MCP servers need it for schema inspection. Use `apoc.periodic.iterate` for bulk loads. Do not enable APOC Extended or file-export procedures. |
| Neo4j Browser | The built-in web query UI on `localhost:7474`. | **Adopt for people** | Lets the developer see a ticket's neighbourhood visually in refinement. Not used by agents. |
| Cypher Shell | Command-line Cypher client inside the container. | **Adopt for scripts and tests** | Used by `npm test` smoke checks via `docker exec`. |
| Multiple databases, clustering, online backup, RBAC, LDAP | Enterprise features. | **Not needed** | The graph is disposable. It is rebuilt from files in seconds, so backup is `kg-sync` itself. |
| Change Data Capture | Streams database changes. | **Not needed** | Nothing downstream consumes graph changes; files stay the source. |
| Neo4j Desktop 2 | Desktop app with a free Developer licence (Enterprise features, one machine). | **Optional, personal only** | Neo4j says Desktop 2 is "only for local development and personal use". Explore (the Bloom-based visual explorer) reportedly works free on a local Desktop instance (*unverified, forum answer*). Do not make the workflow depend on it. |
| Neo4j Aura (cloud), AuraDB Free | Hosted Neo4j. | **Reject** | Product code structure, Jira text, and ticket analysis would leave the machine. The local container gives the same features. |
| Infinigraph, sharded property databases | Enterprise scale-out. | **Reject** | Far beyond a graph of under 50,000 nodes. |

### 3.2 Graph Data Science (GDS)

GDS is a separate plugin of graph algorithms. In Community, every algorithm is included, but it runs on at most 4 CPU cores and keeps at most 3 trained models in its catalog. Both limits are irrelevant at this graph size.

| Algorithm family | Workspace use | Verdict |
| :--- | :--- | :--- |
| Centrality (PageRank, Betweenness, Article Rank) | Rank which shared functions sit on the most paths, to prioritise blast-radius reading for `blast-radius-auditor`. | **Phase 4, compare first** | Graphify's `god_nodes` already does a version of this. Adopt only if the ranking finds callers Graphify missed on a reference ticket. |
| Community detection (Louvain, Leiden) | Group files into modules. | **Reject** | Graphify already runs Leiden and writes `community` onto every node; that value is imported as a property. |
| Path finding (shortest path, all paths) | "How does `StoreFinderBTRF` reach `TestRideService`?" | **Use plain Cypher** | Cypher's `shortestPath` covers this without the plugin. |
| Node Similarity, KNN | Find sibling stories that touch overlapping files and contracts; find bugs that resemble a known bug. | **Phase 4, eval-gated** | Deterministic on the projected graph. Worth testing on the BS-3798 epic. |
| ML pipelines (link prediction, node classification) | Predict missing links. | **Reject** | Predicted edges are guesses. In this workspace an edge has to be a citation. |

### 3.3 GenAI tooling around Neo4j

| Tool | What it is | Verdict | Why |
| :--- | :--- | :--- | :--- |
| `mcp-neo4j-cypher` (Neo4j Labs) | MCP server with `get_neo4j_schema`, `read_neo4j_cypher`, `write_neo4j_cypher`. Options: `NEO4J_READ_ONLY`, `NEO4J_READ_TIMEOUT` (default 30 s), `NEO4J_RESPONSE_TOKEN_LIMIT`, `NEO4J_NAMESPACE`. | **Phase 3, read-only** | The token limit protects the context budget (rule 8). Labs status means no support guarantee, so pin the version. |
| Official `neo4j/mcp` server (Go) | Neo4j's product-team server. Read-only mode hides write tools; `read-cypher` also rejects schema, admin, and `PROFILE` queries. | **Watch** | Marked beta in third-party listings (*unverified*). Its stricter read tool is attractive; switch when it leaves beta. |
| `mcp-neo4j-memory` (Labs) | Lets an agent store entities, observations, and relations in Neo4j as long-term memory. | **Reject** | Agent-written memory with no citation or SHA competes with `.wiki/` and bypasses human review. This is the paper's "assuming agents will respect stated boundaries" (p9) in another form. |
| `mcp-neo4j-data-modeling` (Labs) | Designs and validates a graph model. | **One-off use** | Can help draft the schema in section 4, then is not needed. |
| `mcp-neo4j-cloud-aura-api` (Labs) | Creates and destroys Aura instances. | **Reject and deny in `guard-mcp`** | Outward-facing and destructive. |
| `neo4j-graphrag` (Python) | Retrievers: vector, vector-plus-Cypher, hybrid, Text2Cypher; plus an LLM pipeline that builds a graph from documents. | **Reject for now** | Retrieval is approximate and the KG builder extracts edges with an LLM. Either would let unverified claims into a layer that has to be cited. |
| LLM Knowledge Graph Builder (Labs app) | Uploads documents and has an LLM extract a graph. Needs a publicly reachable instance. | **Reject** | Same LLM-extraction problem, plus the instance has to be reachable from outside. |
| Graphiti (Zep, runs on Neo4j) | A temporal knowledge graph for agent memory. Each fact has a validity window, and contradicted facts are invalidated rather than overwritten. | **Borrow the idea, not the tool** | Its bi-temporal model is the right shape for wiki claims ("true at `0a068e28`, superseded at `724f0182`"). Graphiti builds facts with an LLM, so copy the `validFrom` / `supersededBy` properties into the deterministic sync instead. |
| `graphrag-code` (`cognitx-leyton/codegraph`) | Indexes TypeScript/TSX repos into Neo4j with AST parsing, no LLM. | **Reject** | Duplicates Graphify, which is already wired in. Importing Graphify's `graph.json` keeps one code parser. |

---

## 4. The design: a Work Graph projected from files

### 4.1 What goes in

Everything in the graph comes from a file that already exists, through a deterministic script. If the container is deleted, `node scripts/kg-sync.mjs` rebuilds it to the same state.

| Source file (unchanged) | Nodes | Relationships |
| :--- | :--- | :--- |
| `.scratch/work/*/manifest.json` | `Ticket`, `Epic` | `(:Ticket)-[:CHILD_OF]->(:Epic)`, `[:DEPENDS_ON]`, `[:TARGETS]->(:Repo)`, `[:VERIFIED_AT]->(:Commit)` |
| `### Cross-story contracts` rows in `agent-tech-spec.md` (same parser as `check-contracts.mjs`) | `Contract {ref, hash}` | `(:Ticket)-[:PROVIDES]->(:Contract)`, `(:Ticket)-[:CONSUMES {ackedHash}]->(:Contract)` |
| `.wiki/**/*.md` citations (`repo` @ `sha` — `path:lines`) | `WikiPage`, `Claim {text, lines}` | `(:WikiPage)-[:HAS]->(:Claim)-[:CITES {sha, lines}]->(:File)` |
| `.wiki/decisions/ADR-*.md` | `ADR {status}` | `(:ADR)-[:DECIDES_FOR]->(:Ticket)`, `[:CITES]->(:File)` |
| Graphify `graph.json` (per repo) | `Symbol`, `File` | `[:CALLS]`, `[:IMPORTS]`, `[:DEFINED_IN]`, with Graphify's `confidence` kept on each edge |
| `git log --name-only` per repo, from each cited SHA to `origin/dev` | `Commit` | `(:Commit)-[:TOUCHED]->(:File)` |
| `.scratch/agent-runs/*.jsonl` (tool name and path only) | `Run`, `ToolCall` | `(:Run)-[:FOR]->(:Ticket)`, `(:Run)-[:OPENED]->(:File)` |
| Grep-based extractors for what Graphify does not see (rule 8 list) | `SsrKey`, `EnvVar`, `Dependency`, `Template` | `(:File)-[:USES_KEY]->(:SsrKey)`, `(:File)-[:READS_ENV]->(:EnvVar)`, `(:Repo)-[:DEPENDS_ON_PKG {version}]->(:Dependency)` |

Two properties go on every node: `source` (the file and line it was parsed from) and `builtAt` (the SHA it was parsed at). A query result therefore always carries the citation the agent needs to open the file.

```mermaid
flowchart LR
  subgraph Files["Source of truth (unchanged)"]
    M[manifest.json]
    S[agent-tech-spec.md<br/>contract rows]
    W[.wiki/ pages + ADRs]
    G[Graphify graph.json]
    L[git log per repo]
    R[agent-runs/*.jsonl]
  end
  K[scripts/kg-sync.mjs<br/>deterministic, no LLM]
  N[(Neo4j CE<br/>localhost only<br/>disposable)]
  Q[scripts/kg.mjs<br/>canned queries]
  P[mcp-neo4j-cypher<br/>read-only, token limit]
  A[Skills and subagents]
  O[Open the cited file<br/>at the recorded SHA]
  M & S & W & G & L & R --> K --> N
  N --> Q --> A
  N -. phase 3 .-> P --> A
  A --> O
```

### 4.2 What it answers that nothing answers today

These are canned queries in `scripts/kg.mjs`, each with a unit test on a fixture graph. Agents call the script; free-form Cypher is the exception.

**Who is affected if this ticket's contract changes?** (`kg.mjs consumers BS-3799`). This is the multi-hop version of `check-contracts.mjs`: it also returns consumers of consumers, and the files each of them plans to touch.

```cypher
MATCH (p:Ticket {id: $id})-[:PROVIDES]->(c:Contract)<-[k:CONSUMES]-(t:Ticket)
OPTIONAL MATCH (t)-[:PROVIDES]->(:Contract)<-[:CONSUMES]-(t2:Ticket)
RETURN c.ref, t.id, k.ackedHash = c.hash AS current, collect(DISTINCT t2.id) AS downstream
```

**Which wiki claims has new code made stale?** (`kg.mjs stale-claims`). This turns `/wiki-lint` from a page-by-page reread into a list of exact claims whose cited file changed after the cited SHA.

```cypher
// kg-sync gives each Commit a per-repo `seq` (its position on origin/dev's first-parent history)
MATCH (w:WikiPage)-[:HAS]->(c:Claim)-[cite:CITES]->(f:File)
MATCH (cited:Commit {sha: cite.sha, repo: f.repo})
MATCH (k:Commit {repo: f.repo})-[:TOUCHED]->(f)
WHERE k.seq > cited.seq
RETURN w.path, c.lines, f.path, cite.sha, collect(k.sha) AS changedBy
```

**Which open tickets does this diff touch?** (`kg.mjs impact <repo> <branch>`). For `/senior-review` and `/triage-bug`: the changed files, the symbols that call into them, and every open ticket, contract, and ADR that cites any of those files.

**Did the brief cite a file the run never opened?** (`kg.mjs evidence BS-3799`). This is the paper's trajectory check (p4). It compares every `path:lines @ SHA` in `brief.md` and `agent-tech-spec.md` with the `OPENED` edges of the runs for that ticket. A citation with no matching read is flagged. It does not decide whether the claim is true; it says which claims to re-read.

**Which runtime keys does this change share with other pages?** (`kg.mjs keys sf_results`). It covers the `ssrRef` / `NUXT_ENV_*` blind spot that rule 8 says Graphify cannot see, from a grep extractor that records file and line.

### 4.3 How it plugs into existing steps

| Step | Today | With the Work Graph | Rule that does not change |
| :--- | :--- | :--- | :--- |
| Ponytail rung 2B | Query Graphify for callers. | Also query `kg.mjs impact` for tickets and claims on the same files. | 2C: open the files at `origin/dev`. |
| `/sync-ticket`, `check-contracts.mjs` | One-hop hash compare. | `check-contracts.mjs` stays the gate. `kg.mjs consumers` adds the downstream list to the alert text. | Consumers ack in `manifest.json`, not in the graph. |
| `/wiki-lint` | Compare page SHAs with `git log`. | Start from `kg.mjs stale-claims`, then re-read only those lines. | The wiki-cartographer still edits the page. |
| `blast-radius-auditor` | Graphify plus grep. | Adds the ranked symbol list and the runtime-key list. | Every reported caller is opened. |
| `/senior-review` | Diff review. | Adds the `evidence` and `impact` reports as inputs. | Findings are still the reviewer's judgement. |
| Dashboard | Bell for Jira and sibling drift. | Optional ticket-neighbourhood view from `kg.mjs` JSON. | Detection still never edits artifacts. |

### 4.4 Guardrails (paper p9: enforce, do not ask)

- **Read-only to agents.** Only `kg-sync.mjs` writes. The MCP server runs with `NEO4J_READ_ONLY=true`, and `guard-mcp.mjs` also denies `write_neo4j_cypher` and every `mcp-neo4j-cloud-aura-api` tool by name, so a misconfigured flag cannot open a write path.
- **Localhost only.** Ports `7474` and `7687` bound to `127.0.0.1`. The password lives in the existing gitignored `.env`.
- **Never in product repos.** The volume and import files live under `.scratch/neo4j/`, like Graphify's output under `.scratch/graphify/`.
- **Freshness gate.** `kg.mjs` prints the `builtAt` SHA per repo on every answer and exits non-zero if it is behind the local `origin/dev`, which matches the wiki trust gate. The same check should be added to `graphify-sync.mjs`, whose graph is currently dated 26 Oct.
- **Optional dependency.** If the container is not running, `kg.mjs` says so loudly (rule 7) and the skill continues on the current path. No skill hard-requires Neo4j, and `npm test` skips the live smoke test when Docker is absent.
- **Token budget.** `kg.mjs` returns at most 25 rows by default, and the MCP server sets `NEO4J_RESPONSE_TOKEN_LIMIT=4000`.

---

## 5. Efficiency and accuracy, stated honestly

**Where it could hurt accuracy.** A stale graph gives confident wrong pointers, which is the paper's "wrong drawing revision" (p6). The freshness gate and the "pointer, then open" rule are the defence. A graph also invites agents to answer from the query result instead of the file. Rule 8 already forbids that, and the `evidence` check from section 4.2 makes a violation visible.

**Where it could hurt efficiency.** A container to run, a sync to wait for, and a schema to maintain. Graphify's graph loads in a few seconds at this size, and the other sources are small text files, so a full rebuild should take well under a minute. That is an estimate to be measured in phase 1, not a result. Free-form Cypher written by an agent is the bigger cost risk: it burns tokens on schema discovery and retries. Canned queries avoid that.

**Where it should help.** Fewer files opened to find the right ones on cross-ticket questions, consumers found automatically, and `/wiki-lint` reduced to the claims that actually moved. None of that is proven yet. Section 6 is how it gets proven.

---

## 6. Adoption gate: a baseline before anything ships (paper p8, p10)

Before phase 1 merges, build a small reference task set from completed tickets that already have full artifacts. Run each question with the current workflow and with the Work Graph, and record the numbers.

| Reference task | Question | What "better" means |
| :--- | :--- | :--- |
| BS-3799 → BS-3803 / BS-3812 | Which siblings need `/sync-ticket` after the 3 Nov AC4 removal? | Both found, with the exact stale lines (`BS-3812/agent-tech-spec.md:86`, `BS-3803/po-questions.md:19`). |
| BS-3800 / ADR-001 | Which wiki claims and tickets does the distance-sort decision change? | Every claim citing the Junction radius found. |
| BS-1461 | Which pages share the translation keys touched by the working tree? | No missed `en.js` consumer. |
| BS-3892 | Which Lambdas and lockfiles carry the axios version? | Matches `runtime-versions.md`. |
| `/wiki-lint` on today's wiki | Which claims are stale against `origin/dev`? | Same or more stale claims found, fewer pages reread. |

Measure for each: files opened, tokens used, wall-clock time, missed items, and wrong pointers. Adopt a phase only if it finds at least as many items with no new wrong pointers and does not raise token use. Then answer the paper's seven demonstrator questions (p10) for the graph-assisted run, with one line each: does the agent keep the ticket objective, does it recognise its authority limits, can a person reconstruct what it did, do reviews happen while they can still change the outcome, can it stop at risk points, does it fail safely when Neo4j is down, and do the gains justify the upkeep.

---

## 7. Workflow upgrades from the paper that do not need Neo4j

These are cheaper than the graph and should go first or in parallel.

1. **Test-integrity audit for Ship Mode (objective misalignment, p5).** A deterministic script, `scripts/audit-test-integrity.mjs`, run at the end of `/implement-ticket` and inside `/senior-review`. It flags deleted or skipped tests (`it.skip`, `xit`, `describe.skip`), removed `expect` calls, and edits to spec files that the agent tech spec lists as locked baselines. This is the coding version of the design agent that relaxed its boundary condition.
2. **Citation-versus-read check (trajectory evaluation, p4).** The `evidence` query from section 4.2 can start as a plain script over `.scratch/agent-runs/*.jsonl` and `brief.md` before Neo4j exists. It needs the telemetry to record the path of every Read, which it partly does today (the sample run logs paths for some tools and only `Glob` for others).
3. **No-response defaults (p7).** Each gate (stale `jiraSync`, unanswered PO question, bot run waiting at a checkpoint) states what happens if nobody answers: stay blocked, use the approved Working Fallback, or time out to read-only. One table in `USAGE_GUIDE.md`.
4. **Named escalation triggers (p7).** Add "a proposed irreversible action" and "uncertainty outside the agreed range" to the Fail Loud list, so a product-repo git command or a Jira write that a hook blocks is reported as an escalation, not retried.
5. **Reference task replay for `/evolve-workflow` (change control, p6).** The section 6 task set becomes the behavioural regression test for any Layer 3 change, run before the workflow PR merges. `npm test` keeps checking the scripts.
6. **Epic objective in subagent prompts (intent fidelity, p7).** When a skill delegates to a subagent, pass the epic's one-line objective with the ticket ID and question, so a subagent can say when a subtask pulls against it.
7. **Graphify freshness gate (p6).** Record `built_at_commit` per product repo (today the report records the workspace commit `2756c9b4`) and warn when it is behind `origin/dev`.
8. **Keep the learning path (deskilling, p7).** Keep `/teach-me` and "How to Defend This in Refinement" mandatory, since the agent now does the routine reading through which developers used to learn the code.

---

## 8. Phased plan

| Phase | Scope | Effort (estimate) | Exit test |
| :--- | :--- | :--- | :--- |
| **0. Baseline** | Section 7 items 1, 3, 4, 7. Build the reference task set and record current numbers. Refresh Graphify. | 1–2 days | Numbers recorded in `.scratch/work/_workflow/reference-baseline.md`. |
| **1. Work Graph core** | Docker CE + APOC under `.scratch/neo4j/`; `kg-sync.mjs` for manifests, contracts, wiki claims, ADRs, Graphify, git touches; `kg.mjs` `consumers`, `stale-claims`, `impact`; fixture-graph unit tests in `npm test`. | 3–4 days | Reference tasks 1, 2, and 5 meet the section 6 bar. |
| **2. Trajectory** | Telemetry records Read paths; `Run` and `OPENED` import; `kg.mjs evidence`; wired into `/senior-review`. Section 7 item 2. | 2 days | Every citation in BS-3799's brief is matched or flagged. |
| **3. Blind-spot extractors and MCP** | Grep extractors for `ssrRef` keys, `NUXT_ENV_*`, `package.json` dependencies, Vue templates; `mcp-neo4j-cypher` read-only with token limit; `guard-mcp` deny list. | 2–3 days | Reference tasks 3 and 4 meet the bar. |
| **4. Conditional** | Full-text index for duplicate bugs; GDS Node Similarity and Betweenness; vector index only if full-text misses duplicates. | Only if phases 1–3 pass | Measured gain on a bug-triage reference task. |

Each phase is a separate `/evolve-workflow` PR on a `workflow/<slug>` branch, with the Layer 3 files (AGENTS.md rule 8, the affected skills, `guard-mcp.mjs`, `USAGE_GUIDE.md`) changed together and the 75-line cap on `.cursor/rules/*.mdc` respected.

---

## 9. How to Defend This in Refinement

**Why a graph at all?** The workspace's worst recent miss was a missing join between tickets, not a missing fact. The facts were written down; nothing connected the provider's spec to the consumers' specs. A graph is the natural shape for those joins, and Neo4j Community does it on one machine for free.

**Why not let agents write to it, or use it as memory?** Because then it becomes a second wiki with no citations and no review. The paper's incidents (p9) are agents going past limits they were only told about. Read-only to agents, enforced in a hook, keeps one source of truth.

**Why not GraphRAG or embeddings?** Both return approximate or LLM-extracted results, and every Codebase Reality claim here has to be a cited line at a SHA. With about 2,400 wiki lines, exact search is cheap. Vectors stay behind an eval.

**Why not just extend `check-contracts.mjs`?** For one hop, that is the right answer, and it stays the gate. The graph earns its place only on multi-source questions (contract plus wiki claim plus code change plus run evidence), and section 6 measures whether it does.

**Which invariants are protected?** Locate, then open (rule 8). Repo Freshness Gate (rule 5). Scout writes only to `.wiki/` and `.scratch/work/`. Jira read-only. Hooks enforce limits, not prose.

**What was rejected?** Aura (data leaves the machine), `mcp-neo4j-memory` and Graphiti as tools (unreviewed agent memory), LLM Graph Builder and `neo4j-graphrag` KG construction (LLM-extracted edges), GDS link prediction (guessed edges), and Enterprise features (not needed for a disposable local graph).

---

## 10. Sources

- Royal Academy of Engineering, *Practical AI: Agentic AI in engineering* (local PDF, 12 pages).
- [Neo4j Operations Manual: introduction and editions](https://neo4j.com/docs/operations-manual/current/introduction/)
- [Neo4j Graph Data Science: introduction (CE vs EE limits)](https://neo4j.com/docs/graph-data-science/current/introduction/)
- [Neo4j vector index and search](https://neo4j.com/developer/genai-ecosystem/vector-search/) and [filtered vector search blog](https://neo4j.com/blog/developer/vector-search-with-filters-in-neo4j-v2026-01-preview/)
- [neo4j-contrib/mcp-neo4j](https://github.com/neo4j-contrib/mcp-neo4j) and [mcp-neo4j-cypher README](https://github.com/neo4j-contrib/mcp-neo4j/blob/main/servers/mcp-neo4j-cypher/README.md)
- [Neo4j MCP developer guide](https://neo4j.com/developer/genai-ecosystem/model-context-protocol-mcp/)
- [neo4j-graphrag on PyPI](https://pypi.org/p/neo4j-graphrag)
- [LLM Knowledge Graph Builder release notes](https://neo4j.com/blog/developer/llm-knowledge-graph-builder-release/)
- [Neo4j Desktop docs](https://neo4j.com/docs/desktop/current/) and [Desktop 2 announcement](https://neo4j.com/blog/news/desktop-2/)
- Third-party, *unverified*: [flur.ee on CE limits](https://flur.ee/blog/neo4j-limitations) (a competitor), [Graphiti research report](https://lin-guanguo.github.io/llm-memory-research/graphiti.research/), [codegraph listing](https://awesome.ecosyste.ms/projects/github.com%2Fcognitx-leyton%2Fcodegraph), [Neo4j community forum on Desktop 2 Bloom](https://community.neo4j.com/t/neo4j-desktop-2-neo4j-bloom-requires-neo4j-enterprise-edition/75163)
