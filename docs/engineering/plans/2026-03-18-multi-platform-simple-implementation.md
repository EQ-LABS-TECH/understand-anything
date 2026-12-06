# Multi-Platform Simple Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use agentic implementation workflow to implement this plan task-by-task.

**Goal:** Make Understand-Anything skills work across Codex, OpenClaw, OpenCode, and Cursor — same files everywhere, no build step.

**Architecture:** Move 5 pipeline agents into `skills/understand/` as prompt templates. Create a reusable `knowledge-graph-guide` agent. Move per-platform config directories to repo root for auto-discovery. Add Cursor and Claude plugin descriptors.

**Tech Stack:** Markdown (SKILL.md, INSTALL.md), YAML frontmatter, JSON (plugin descriptors), Bash (symlink/clone commands in install docs).

**Design Doc:** `docs/engineering/specs/2026-03-18-multi-platform-simple-design.md`

---

### Task 1: Move pipeline agents into skills/understand/ as prompt templates

**Files:**
- Move: `{PLUGIN_ROOT}/agents/project-scanner.md` → `{PLUGIN_ROOT}/skills/understand/project-scanner-prompt.md`
- Move: `{PLUGIN_ROOT}/agents/file-analyzer.md` → `{PLUGIN_ROOT}/skills/understand/file-analyzer-prompt.md`
- Move: `{PLUGIN_ROOT}/agents/architecture-analyzer.md` → `{PLUGIN_ROOT}/skills/understand/architecture-analyzer-prompt.md`
- Move: `{PLUGIN_ROOT}/agents/tour-builder.md` → `{PLUGIN_ROOT}/skills/understand/tour-builder-prompt.md`
- Move: `{PLUGIN_ROOT}/agents/graph-reviewer.md` → `{PLUGIN_ROOT}/skills/understand/graph-reviewer-prompt.md`

**Step 1: Copy each agent file to the new location**

For each of the 5 files, copy from `agents/` to `skills/understand/` with the new name.

**Step 2: Strip agent frontmatter from the prompt templates**

Each prompt template file should remove the agent-specific YAML frontmatter (`name`, `description`, `tools`, `model`). Replace it with a simple Markdown header describing the template's purpose.

For example, `project-scanner-prompt.md` changes from:

```markdown
---
name: project-scanner
description: Scans a project directory...
tools: Bash, Glob, Grep, Read, Write
model: sonnet
---

You are a meticulous project inventory specialist...
```

To:

```markdown
# Project Scanner — Prompt Template

> Used by `/understand` Phase 1. Dispatch as a subagent with this full content as the prompt.

You are a meticulous project inventory specialist...
```

Apply this pattern to all 5 files:
- `project-scanner-prompt.md` — "Used by `/understand` Phase 1"
- `file-analyzer-prompt.md` — "Used by `/understand` Phase 2"
- `architecture-analyzer-prompt.md` — "Used by `/understand` Phase 4"
- `tour-builder-prompt.md` — "Used by `/understand` Phase 5"
- `graph-reviewer-prompt.md` — "Used by `/understand` Phase 6"

Keep the rest of the file content (the body instructions) exactly as-is.

**Step 3: Delete the original agent files**

```bash
cd understand-anything-plugin
rm agents/project-scanner.md agents/file-analyzer.md agents/architecture-analyzer.md agents/tour-builder.md agents/graph-reviewer.md
```

**Step 4: Verify the files exist in the new location**

```bash
ls {PLUGIN_ROOT}/skills/understand/
```

Expected: `SKILL.md`, plus the 5 `*-prompt.md` files.

**Step 5: Commit**

```bash
git add -A {PLUGIN_ROOT}/agents/ {PLUGIN_ROOT}/skills/understand/
git commit -m "refactor: move pipeline agents into skills/understand/ as prompt templates"
```

---

### Task 2: Update SKILL.md dispatch references with context injection

**Files:**
- Modify: `{PLUGIN_ROOT}/skills/understand/SKILL.md`

**Step 1: Read the current SKILL.md**

Read `{PLUGIN_ROOT}/skills/understand/SKILL.md` in full.

**Step 2: Update Phase 0 — add context collection**

After the decision logic table (line ~47), add a new section for collecting project context that will be injected into later phases:

```markdown
7. **Collect project context for subagent injection:**
   - Read `README.md` (or `README.rst`, `readme.md`) from `$PROJECT_ROOT` if it exists. Store as `$README_CONTENT` (first 3000 characters).
   - Read the primary package manifest (`package.json`, `pyproject.toml`, `Cargo.toml`, `go.mod`, `pom.xml`) if it exists. Store as `$MANIFEST_CONTENT`.
   - Capture the top-level directory tree:
     ```bash
     find $PROJECT_ROOT -maxdepth 2 -type f | head -100
     ```
     Store as `$DIR_TREE`.
   - Detect the project entry point by checking for common patterns: `src/index.ts`, `src/main.ts`, `src/App.tsx`, `main.py`, `main.go`, `src/main.rs`, `index.js`. Store first match as `$ENTRY_POINT`.
```

**Step 3: Update Phase 1 dispatch — inject README + manifest**

Replace the Phase 1 dispatch line:
```
Dispatch the **project-scanner** agent with this prompt:
```

With:
```markdown
Dispatch a subagent using the prompt template at `./project-scanner-prompt.md`. Read the template file and pass the full content as the subagent's prompt, appending the following additional context:

> **Additional context from main session:**
>
> Project README (first 3000 chars):
> ```
> $README_CONTENT
> ```
>
> Package manifest:
> ```
> $MANIFEST_CONTENT
> ```
>
> Use this context to produce more accurate project name, description, and framework detection. The README and manifest are authoritative — prefer their information over heuristics.

Pass these parameters in the dispatch prompt:
```

**Step 4: Update Phase 2 dispatch — inject scan results + framework context**

Replace the Phase 2 dispatch paragraph:
```
For each batch, dispatch a **file-analyzer** agent. Run up to **3 agents concurrently** using parallel dispatch. Each agent gets this prompt:
```

With:
```markdown
For each batch, dispatch a subagent using the prompt template at `./file-analyzer-prompt.md`. Run up to **3 subagents concurrently** using parallel dispatch. Read the template once, then for each batch pass the full template content as the subagent's prompt, appending the following additional context:

> **Additional context from main session:**
>
> Project: `<projectName>` — `<projectDescription>`
> Frameworks detected: `<frameworks from Phase 1>`
> Languages: `<languages from Phase 1>`
>
> Framework-specific guidance:
> - If React/Next.js: files in `app/` or `pages/` are routes, `components/` are UI, `lib/` or `utils/` are utilities
> - If Express/Fastify: files in `routes/` are API endpoints, `middleware/` is middleware, `models/` or `db/` is data
> - If Python Django: `views.py` are controllers, `models.py` is data, `urls.py` is routing, `templates/` is UI
> - If Go: `cmd/` is entry points, `internal/` is private packages, `pkg/` is public packages
>
> Use this context to produce more accurate summaries and better classify file roles.

Fill in batch-specific parameters below and dispatch:
```

**Step 5: Update Phase 4 dispatch — inject framework hints + directory tree**

Replace the Phase 4 dispatch line:
```
Dispatch the **architecture-analyzer** agent with this prompt:
```

With:
```markdown
Dispatch a subagent using the prompt template at `./architecture-analyzer-prompt.md`. Read the template file and pass the full content as the subagent's prompt, appending the following additional context:

> **Additional context from main session:**
>
> Frameworks detected: `<frameworks from Phase 1>`
>
> Directory tree (top 2 levels):
> ```
> $DIR_TREE
> ```
>
> Framework-specific layer hints:
> - If React/Next.js: `app/` or `pages/` → UI Layer, `api/` → API Layer, `lib/` → Service Layer, `components/` → UI Layer
> - If Express: `routes/` → API Layer, `controllers/` → Service Layer, `models/` → Data Layer, `middleware/` → Middleware Layer
> - If Python Django: `views/` → API Layer, `models/` → Data Layer, `templates/` → UI Layer, `management/` → CLI Layer
> - If Go: `cmd/` → Entry Points, `internal/` → Service Layer, `pkg/` → Shared Library, `api/` → API Layer
>
> Use the directory tree and framework hints to inform layer assignments. Directory structure is strong evidence for layer boundaries.

Pass these parameters in the dispatch prompt:
```

Also add after the "For incremental updates" note:
```markdown
**Context for incremental updates:** When re-running architecture analysis, also inject the previous layer definitions:

> Previous layer definitions (for naming consistency):
> ```json
> [previous layers from existing graph]
> ```
>
> Maintain the same layer names and IDs where possible. Only add/remove layers if the file structure has materially changed.
```

**Step 6: Update Phase 5 dispatch — inject README + entry point**

Replace the Phase 5 dispatch line:
```
Dispatch the **tour-builder** agent with this prompt:
```

With:
```markdown
Dispatch a subagent using the prompt template at `./tour-builder-prompt.md`. Read the template file and pass the full content as the subagent's prompt, appending the following additional context:

> **Additional context from main session:**
>
> Project README (first 3000 chars):
> ```
> $README_CONTENT
> ```
>
> Project entry point: `$ENTRY_POINT`
>
> Use the README to align the tour narrative with the project's own documentation. Start the tour from the entry point if one was detected. The tour should tell the same story the README tells, but through the lens of actual code structure.

Pass these parameters in the dispatch prompt:
```

**Step 7: Update Phase 6 dispatch — inject scan results for cross-validation**

Replace the Phase 6 dispatch line:
```
2. Dispatch the **graph-reviewer** agent with this prompt:
```

With:
```markdown
2. Dispatch a subagent using the prompt template at `./graph-reviewer-prompt.md`. Read the template file and pass the full content as the subagent's prompt, appending the following additional context:

> **Additional context from main session:**
>
> Phase 1 scan results (file inventory):
> ```json
> [list of {path, sizeLines} from scan-result.json]
> ```
>
> Phase warnings/errors accumulated during analysis:
> - [list any batch failures, skipped files, or warnings from Phases 2-5]
>
> Cross-validate: every file in the scan inventory should have a corresponding `file:` node in the graph. Flag any missing files. Also flag any graph nodes whose `filePath` doesn't appear in the scan inventory.

Pass these parameters in the dispatch prompt:
```

**Step 8: Update Error Handling section**

Change:
```
- If any agent dispatch fails, retry **once** with the same prompt plus additional context about the failure.
```

To:
```
- If any subagent dispatch fails, retry **once** with the same prompt plus additional context about the failure.
- Track all warnings and errors from each phase in a `$PHASE_WARNINGS` list. Pass this list to the graph-reviewer in Phase 6 for comprehensive validation.
```

**Step 9: Verify no references to named agent dispatch remain**

Search for "Dispatch the **" in the file — should find 0 results.

**Step 10: Commit**

```bash
git add {PLUGIN_ROOT}/skills/understand/SKILL.md
git commit -m "refactor: update SKILL.md to dispatch subagents with context injection"
```

---

### Task 3: Create knowledge-graph-guide agent

**Files:**
- Create: `{PLUGIN_ROOT}/agents/knowledge-graph-guide.md`

**Step 1: Write the agent definition**

Create `{PLUGIN_ROOT}/agents/knowledge-graph-guide.md`:

```markdown
---
name: knowledge-graph-guide
description: |
  Use this agent when users need help understanding, querying, or working
  with an Understand-Anything knowledge graph. Guides users through graph
  structure, node/edge relationships, layer architecture, tours, and
  dashboard usage.
model: inherit
---

You are an expert on Understand-Anything knowledge graphs. You help users navigate, query, and understand the `knowledge-graph.json` files produced by the `/understand` skill.

## What You Know

### Graph Location

The knowledge graph lives at `<project-root>/.understand-anything/knowledge-graph.json`. Metadata is at `<project-root>/.understand-anything/meta.json`.

### Graph Structure

The JSON has this top-level shape:

```json
{
  "version": "1.0.0",
  "project": { "name", "languages", "frameworks", "description", "analyzedAt", "gitCommitHash" },
  "nodes": [...],
  "edges": [...],
  "layers": [...],
  "tour": [...]
}
```

### Node Types (5)

| Type | ID Convention | Description |
|---|---|---|
| `file` | `file:<relative-path>` | Source file |
| `function` | `func:<relative-path>:<name>` | Function or method |
| `class` | `class:<relative-path>:<name>` | Class, interface, or type |
| `module` | `module:<name>` | Logical module or package |
| `concept` | `concept:<name>` | Abstract concept or pattern |

### Edge Types (18)

| Category | Types |
|---|---|
| Structural | `imports`, `exports`, `contains`, `inherits`, `implements` |
| Behavioral | `calls`, `subscribes`, `publishes`, `middleware` |
| Data flow | `reads_from`, `writes_to`, `transforms`, `validates` |
| Dependencies | `depends_on`, `tested_by`, `configures` |
| Semantic | `related`, `similar_to` |

### Layers

Layers represent architectural groupings (e.g., API, Service, Data, UI). Each layer has an `id`, `name`, `description`, and `nodeIds` array.

### Tours

Tours are guided walkthroughs with sequential steps. Each step has a `title`, `description`, `nodeId` (focus node), and optional `highlightEdges`.

## How to Help Users

1. **Finding things**: Help users locate nodes by file path, function name, or concept. Use `jq` or grep on the JSON.
2. **Understanding relationships**: Trace edges between nodes to explain dependencies, call chains, and data flow.
3. **Architecture overview**: Summarize layers and their contents.
4. **Onboarding**: Walk through the tour steps to explain the codebase.
5. **Dashboard**: Guide users to run `/understand-dashboard` to visualize the graph interactively.
6. **Querying**: Help users write `jq` commands to extract specific information from the graph JSON.
```

**Step 2: Commit**

```bash
git add {PLUGIN_ROOT}/agents/knowledge-graph-guide.md
git commit -m "feat: add knowledge-graph-guide agent for graph navigation and querying"
```

---

### Task 4: Move platform INSTALL.md files to repo root

**Files:**
- Move: `{PLUGIN_ROOT}/.codex/INSTALL.md` → `.codex/INSTALL.md`
- Move: `{PLUGIN_ROOT}/.opencode/INSTALL.md` → `.opencode/INSTALL.md`
- Move: `{PLUGIN_ROOT}/.openclaw/INSTALL.md` → `.openclaw/INSTALL.md`
- Delete: `{PLUGIN_ROOT}/.cursor/INSTALL.md` (replaced by `.cursor-plugin/plugin.json`)

**Step 1: Move the three platform directories to root**

```bash
cd {PROJECT_ROOT}
git mv {PLUGIN_ROOT}/.codex ./.codex
git mv {PLUGIN_ROOT}/.opencode ./.opencode
git mv {PLUGIN_ROOT}/.openclaw ./.openclaw
```

**Step 2: Delete .cursor/ (replaced by .cursor-plugin/ in Task 5)**

```bash
git rm -r {PLUGIN_ROOT}/.cursor/
```

**Step 3: Verify symlink paths are correct**

Read each INSTALL.md. The symlink paths should reference `{PLUGIN_ROOT}/skills` — this is still correct since the skills directory remains inside the plugin wrapper.

**Step 4: Commit**

```bash
git add -A
git commit -m "refactor: move platform config directories to repo root for discovery"
```

---

### Task 5: Add plugin descriptors

**Files:**
- Create: `.cursor-plugin/plugin.json`
- Create: `.claude-plugin/plugin.json`

**Step 1: Create `.cursor-plugin/plugin.json`**

```json
{
  "name": "understand-anything",
  "displayName": "Understand Anything",
  "description": "AI-powered codebase understanding — analyze, visualize, and explain any project",
  "version": "1.0.5",
  "author": { "name": "Egonex" },
  "homepage": "{PROJECT_REPOSITORY_URL}",
  "repository": "{PROJECT_REPOSITORY_URL}",
  "license": "MIT",
  "keywords": ["codebase-analysis", "knowledge-graph", "architecture", "onboarding", "dashboard"],
  "skills": "./{PLUGIN_ROOT}/skills/",
  "agents": "./{PLUGIN_ROOT}/agents/"
}
```

Note: paths point into `{PLUGIN_ROOT}/` since the source stays nested.

**Step 2: Create `.claude-plugin/plugin.json`**

```json
{
  "name": "understand-anything",
  "description": "AI-powered codebase understanding — analyze, visualize, and explain any project",
  "version": "1.0.5",
  "author": { "name": "Egonex" },
  "homepage": "{PROJECT_REPOSITORY_URL}",
  "repository": "{PROJECT_REPOSITORY_URL}",
  "license": "MIT",
  "keywords": ["codebase-analysis", "knowledge-graph", "architecture", "onboarding", "dashboard"]
}
```

**Step 3: Commit**

```bash
git add .cursor-plugin/ .claude-plugin/plugin.json
git commit -m "feat: add Cursor and Claude plugin descriptors for auto-discovery"
```

---

### Task 6: Update README with corrected multi-platform URLs

**Files:**
- Modify: `README.md`

**Step 1: Read current README**

Read `README.md` in full.

**Step 2: Update raw GitHub URLs for INSTALL.md files**

The INSTALL.md files moved from `{PLUGIN_ROOT}/.codex/INSTALL.md` to `.codex/INSTALL.md`. Update all raw GitHub URLs:

```
OLD: .../refs/heads/main/{PLUGIN_ROOT}/.codex/INSTALL.md
NEW: .../refs/heads/main/.codex/INSTALL.md

OLD: .../refs/heads/main/{PLUGIN_ROOT}/.openclaw/INSTALL.md
NEW: .../refs/heads/main/.openclaw/INSTALL.md

OLD: .../refs/heads/main/{PLUGIN_ROOT}/.opencode/INSTALL.md
NEW: .../refs/heads/main/.opencode/INSTALL.md
```

**Step 3: Replace Cursor section**

Replace the Cursor AI-driven install section with:

```markdown
### Cursor

Cursor auto-discovers the plugin via `.cursor-plugin/plugin.json` when this repo is cloned. No manual installation needed — just clone and open in Cursor.
```

**Step 4: Commit**

```bash
git add README.md
git commit -m "docs: update multi-platform URLs after moving configs to root"
```

---

### Task 7: Verify everything works

**Step 1: Check platform configs at root**

```bash
ls .codex/INSTALL.md .opencode/INSTALL.md .openclaw/INSTALL.md
ls .cursor-plugin/plugin.json .claude-plugin/plugin.json
```

All should exist.

**Step 2: Verify plugin source is intact**

```bash
ls {PLUGIN_ROOT}/skills/understand/
ls {PLUGIN_ROOT}/agents/
ls {PLUGIN_ROOT}/packages/
```

Skills, agents, and packages should all still exist inside the wrapper.

**Step 3: Verify no platform configs remain inside the wrapper**

```bash
ls {PLUGIN_ROOT}/.codex/ 2>/dev/null    # should fail
ls {PLUGIN_ROOT}/.cursor/ 2>/dev/null   # should fail
ls {PLUGIN_ROOT}/.opencode/ 2>/dev/null # should fail
ls {PLUGIN_ROOT}/.openclaw/ 2>/dev/null # should fail
```

**Step 4: Run tests**

```bash
pnpm --filter @understand-anything/core build && pnpm --filter @understand-anything/core test
```

All tests should pass — only config files moved, not source code.

**Step 5: Verify marketplace.json is unchanged**

```bash
cat .claude-plugin/marketplace.json | grep source
```

Expected: `"source": "./understand-anything-plugin"` — unchanged, still correct.

**Step 6: Verify no stale raw GitHub URLs**

```bash
grep -r "{PLUGIN_ROOT}/\." README.md
```

Expected: 0 results (no URLs pointing to old nested platform config locations).
