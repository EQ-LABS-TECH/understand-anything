# Repository graph generation and publication architecture

**Status:** Proposed architecture  
**Scope:** Portable repository analysis, graph generation, and publication  
**Decision confirmed:** Any user must be able to analyze their own repository. The feature must not be limited to the Understand Anything source repository.

## 1. Context and problem

Understand Anything currently generates a codebase knowledge graph from a local project and persists it in that project's data directory (`.ua/`, or the legacy `.understand-anything/` directory when it already exists). The graph is consumed by the dashboard and agent-facing capabilities.

A graph is a snapshot of a specific source revision. Treating a checked-in JSON file or a previously published graph as if it were always current creates a staleness problem: the graph may no longer represent the latest analyzed state of the repository.

The architecture must make graph generation an explicit, repeatable operation and make the provenance of every published graph verifiable.

## 2. Goals

- Allow any user to generate a graph for a repository they are authorized to access.
- Support manual generation from compatible AI coding tools and local development environments.
- Support manual and automatic generation through GitHub Actions.
- Analyze an exact source revision, identified by repository, branch, and commit SHA.
- Reuse the same Understand Anything analysis engine in every execution mode.
- Publish a new graph without making the previous valid graph unavailable when analysis or validation fails.
- Make the latest successfully published graph discoverable by the dashboard and agent integrations.
- Preserve enough provenance to identify how and from which source revision a graph was generated.
- Provide a path to retain and compare historical graph generations.

## 3. Non-goals

- Requiring users to host their repositories in the Understand Anything repository.
- Requiring GitHub Actions for local or AI-tool-driven manual analysis.
- Making the dashboard responsible for scanning source code or generating graphs.
- Introducing a centralized Understand Anything service that must receive users' source code or repository credentials.
- Replacing the current local project data directory or breaking its compatibility.
- Automatically analyzing every branch or every commit in every repository.

## 4. Architecture overview

The system is divided into source selection, execution, analysis, validation, publication, and consumption. The analyzer is independent of the trigger and storage provider.

```text
User / AI coding tool                         GitHub Actions
        |                                           |
        | manual request                            | push / workflow_dispatch
        |                                           | (optional schedule)
        +--------------------+----------------------+
                             |
                    Analysis request
             repository + ref + selected commit
                             |
                   Source acquisition
              local workspace or Git checkout
                             |
                 Understand Anything Core
                             |
                    Graph generation
             nodes, edges, layers, tours, metadata
                             |
                    Graph validation
                             |
                  Immutable generation
                             |
                   Publication adapter
                +------------+------------+
                |                         |
          Local project data       Remote graph storage
             (.ua/)             versioned generations
                |                         |
                +------------+------------+
                             |
                       latest pointer
                             |
                    Dashboard / MCP / AI
                  read-only graph consumers
```

The diagram describes logical components. It does not require a hosted service or a particular GitHub repository layout.

## 5. Source selection and analysis request

Every analysis request must resolve to an immutable source revision before analysis begins.

### 5.1 Required source identity

A generation records at least:

- Canonical repository identity (provider and owner/repository, or a local-repository identity when no remote exists).
- Requested branch or ref.
- Resolved commit SHA actually analyzed.
- Analysis start and completion timestamps.
- Understand Anything analyzer version.
- Graph schema version.
- Generation identifier.
- Execution mode and trigger source.

A branch name is mutable. The commit SHA is the authoritative identity of the analyzed source. If the branch advances while a job is running, the generation remains associated with the SHA checked out at job start.

### 5.2 Source acquisition

The analyzer operates on a filesystem snapshot. The source adapter supplies that snapshot:

- **Local/manual mode:** use the selected local repository or workspace. If a different GitHub repository is requested, acquire an authenticated checkout using credentials already available to the user's environment.
- **GitHub Actions mode:** check out the configured repository and exact event or dispatch revision before invoking the analyzer.

The source adapter must not pass credentials to the analyzer or persist them in the graph. Tokens must not appear in command output, logs, graph metadata, or generated artifacts.

Private repositories are supported only when the invoking user or workflow has appropriate access. Access must not be elevated by the plugin.

## 6. Execution modes

Both modes invoke the same analysis engine and graph validation rules.

### 6.1 Manual generation

Manual generation is initiated by the user, for example through an Understand Anything skill, command, MCP tool, or compatible AI coding tool.

The request should allow the user or calling tool to identify:

- Target repository or local workspace.
- Branch, tag, or commit to analyze; default to the current checked-out revision when appropriate.
- Full analysis or supported incremental analysis.
- Output destination: local project data or a configured publication destination.

The AI tool is an interface and orchestrator. It must not implement a second graph-generation engine. The analyzer should report progress, return a generation result, and expose validation errors in a machine-readable form where possible.

Manual generation can also be initiated through GitHub Actions using `workflow_dispatch`. This is a remote execution path, not a requirement for local manual analysis.

### 6.2 Automatic generation

A repository may opt into an automation workflow. The workflow must be configured per target repository and must not assume the source repository is the Understand Anything repository.

Supported triggers:

1. `push` to the configured official branch.
2. `workflow_dispatch` for an explicitly requested run.
3. Optional `schedule` for repositories that need periodic reconciliation.

The workflow must not analyze every branch by default. The configured official branch represents the version the repository owner wants published as the current graph.

For push events, the workflow analyzes the event's exact commit SHA. For manual dispatch, it resolves the selected ref to a SHA and records both values.

### 6.3 Existing local auto-update behavior

The current `/understand --auto-update` option configures local automatic graph updates on commit. This is distinct from remote GitHub Actions automation:

- Local auto-update is scoped to the local checkout and its hooks.
- GitHub Actions automation is scoped to a configured remote repository and branch.

The two mechanisms may coexist, but their settings and execution status must not be conflated.

## 7. Graph generation and validation

The existing Understand Anything Core remains the sole graph-generation engine.

The analysis result contains the graph's nodes, edges, layers, tours, and project metadata. Before publication, the system must validate at least:

- Graph schema and required metadata.
- Node and edge structure and references.
- Internal consistency of layers and tours.
- Repository identity and analyzed commit SHA.
- Analyzer and graph schema versions.
- Completeness of the generated output.

A failed analysis or validation must produce a failed generation record or diagnostic result, not a new current graph.

## 8. Publication and storage

Publication is separated from analysis through a storage adapter. The analyzer should not know whether its result is written to the local project directory, a Git-backed store, or another supported backend.

### 8.1 Local publication

For local/manual execution, preserve the existing project data convention:

- `.ua/knowledge-graph.json` is the current graph location for new projects.
- `.understand-anything/knowledge-graph.json` remains supported when a project already uses the legacy directory.

Write to a temporary file, validate the completed output, and replace the current graph only after validation succeeds. Preserve the previous valid graph on failure.

### 8.2 Remote publication

Remote publication must provide a stable way to retrieve the latest graph without requiring the dashboard to run analysis.

The recommended GitHub-first implementation is a dedicated, configurable graph-storage ref (for example, a separate branch) that is distinct from the source branch. It stores:

- An immutable generation identified by repository and commit SHA (or a unique generation ID).
- A small `latest` manifest/pointer identifying the current successfully published generation.
- Provenance metadata for each generation.

The storage ref name and layout are configuration, not hard-coded assumptions. The source branch must not be polluted with generated graph commits unless the repository owner explicitly chooses that mode.

GitHub Actions artifacts may additionally be emitted for download and diagnostics. They should not be the only durable storage mechanism for a dashboard that must reliably retrieve the latest graph: artifact retention and access policies can vary.

A future storage adapter may target object storage or another artifact service without changing the analyzer or graph schema.

### 8.3 Atomic update rule

Publication follows a two-phase rule:

1. Write the candidate graph and metadata under a new immutable generation identifier.
2. Validate that the generation is complete and readable.
3. Update the `latest` pointer as the final publication operation.

The pointer update must be conditional on the expected previous value or protected by an equivalent concurrency mechanism. If analysis, validation, or generation upload fails, the pointer remains unchanged and the previous valid graph stays available.

Concurrent runs for the same repository and official branch must be serialized or use compare-and-swap semantics. A slower run for an older commit must not replace a newer successful generation. Before updating `latest`, compare the candidate commit with the configured branch head and apply a documented stale-run policy.

## 9. Dashboard and agent consumers

The dashboard is a read-only consumer of published graph data.

It must not:

- Clone or scan the source repository.
- Invoke the analysis engine.
- Hold repository write credentials.
- Update the `latest` pointer.

A graph resolver obtains the latest manifest and loads the referenced immutable generation. It should expose provenance (repository, branch, commit SHA, generation time, analyzer version) to the UI.

The same read contract can be used by MCP tools and AI integrations. A consumer may read a local graph or a remotely published graph, but it must not silently treat a stale local copy as the latest remote generation.

If the latest generation cannot be retrieved, consumers should report the retrieval failure and, where available, identify the last locally cached generation and its commit SHA.

## 10. Security model

- Repository access is granted by the repository owner through the user's existing GitHub authentication or workflow permissions.
- GitHub Actions uses the minimum required permissions. Source checkout generally requires read access; publishing to a graph-storage ref requires narrowly scoped contents write access.
- Do not request write access to the source branch when publishing to a separate storage ref.
- Do not store personal access tokens, GitHub App private keys, or other credentials in graph files, artifacts, logs, or committed configuration.
- Private repository contents and graphs inherit the repository owner's access restrictions. Do not publish a private repository's graph to a public destination by default.
- Treat repository content and generated graph text as untrusted input when rendered in dashboards or passed to AI tools.
- Avoid running untrusted repository scripts as part of source acquisition or graph generation unless a separately reviewed feature explicitly requires it.
- Apply concurrency controls and restrict who can invoke workflows that publish graphs.
- Document that workflow permissions and secrets must be configured by the repository owner; installation must not silently create credentials.

## 11. Traceability and history

Every successful generation is immutable and records:

| Field | Purpose |
|---|---|
| Repository identity | Identifies the analyzed source |
| Requested ref | Records the selected branch/tag/ref |
| Commit SHA | Identifies the exact source snapshot |
| Generation ID | Uniquely identifies this graph output |
| Generated timestamp | Records when analysis completed |
| Analyzer version | Identifies the implementation that generated it |
| Graph schema version | Identifies the serialized graph contract |
| Trigger / execution mode | Distinguishes manual, push, dispatch, and schedule |
| Result status | Distinguishes successful and failed generations |

The latest pointer references one successful generation. Historical generations remain addressable independently of that pointer.

Retention is configurable and must not delete the generation currently referenced by `latest`. Failed generations may retain diagnostics without being exposed as current graphs.

## 12. Delivery stages

### Stage 1 — Manual generation and safe local publication

- Formalize the analysis request and source-revision metadata.
- Reuse the current Core analysis pipeline.
- Make local graph replacement atomic: validate first, then replace.
- Expose a manual entry point through the existing skill and supported agent interfaces.
- Ensure the dashboard reads the resulting graph without performing analysis.

### Stage 2 — GitHub Actions automation

- Provide a reusable workflow or a workflow template that repository owners can add to their own repositories.
- Support push to the configured official branch and `workflow_dispatch`.
- Add optional scheduled execution.
- Check out and analyze the exact requested commit.
- Publish to a separate configurable graph-storage ref.
- Add least-privilege permissions, concurrency control, and safe `latest` pointer updates.

### Stage 3 — History and graph comparison

- Retain immutable graph generations.
- Add graph-history discovery and retention configuration.
- Compare two generations using their graph schema and commit provenance.
- Expose added, removed, and changed nodes/edges and relevant metadata in the dashboard and agent tools.

## 13. Acceptance criteria

- A user can generate a graph for a repository other than the Understand Anything repository.
- A compatible AI tool can invoke manual analysis against the current workspace without requiring GitHub Actions.
- The same analyzer implementation is used by local/manual and GitHub Actions execution.
- A workflow can be configured for a repository owner's selected official branch.
- Push events analyze the event commit SHA; manual dispatch records the resolved commit SHA.
- A graph records repository, branch/ref, commit SHA, generation time, analyzer version, and schema version.
- A failed analysis or validation never replaces the last valid graph.
- Concurrent or out-of-order runs cannot move `latest` backwards to an older source commit.
- The dashboard consumes the latest published graph and does not analyze source code.
- Private repository credentials are never written to graph output or logs.
- Historical generations can be retrieved independently of the current `latest` pointer.

## 14. Decisions still required before implementation

These items do not block documenting the architecture, but they must be settled before the corresponding implementation stage:

1. **GitHub integration form:** reusable workflow, copyable workflow template, or both. The recommended initial path is a copyable workflow template with a reusable workflow where GitHub's permission model permits it.
2. **Remote graph storage:** confirm a dedicated Git branch as the initial durable backend, including its name, access model, and retention policy.
3. **Manual remote target selection:** decide whether the first manual AI-tool interface accepts only a local workspace or also accepts a GitHub repository/ref and performs an authenticated checkout.
4. **Dashboard retrieval:** decide how a dashboard obtains a private graph (local file, authenticated GitHub access, or another authorized delivery mechanism). Public graphs can use a public read endpoint.
5. **Branch-head race policy:** define whether a successful run is rejected as stale, or whether the workflow automatically queues a new run when the official branch advances during analysis.
6. **History retention:** define default retention and whether graph history is retained indefinitely or pruned by count/age.

These are implementation choices, not reasons to restrict the feature to a single repository or AI platform.

## 15. Compatibility with the current implementation

The architecture extends the current local analysis flow rather than replacing it:

- The current `/understand` skill already resolves a target project directory, reads its Git commit, and writes the graph to the project's data directory.
- The current `--auto-update` option configures local commit-triggered updates; it is not a substitute for GitHub Actions.
- The current dashboard consumes generated graph data and remains separate from repository analysis.
- The current MCP package exposes graph-oriented capabilities to MCP-compatible agents; the manual analysis entry point and remote graph resolver should be added through explicit contracts rather than duplicating analysis logic.

Implementation must verify the current package APIs and workflow contracts before selecting exact modules, file paths, or command names. This specification defines the target behavior, not an assertion that remote publication or historical graph storage already exists.
