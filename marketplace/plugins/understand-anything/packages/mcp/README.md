# @understand-anything/mcp

Stdio **MCP server** that exposes a project's Understand Anything
**knowledge graph** to any MCP-capable agent — Devin, Claude Code, Cursor, or a
custom client — without requiring a Claude Code plugin install.

The server is **read-only with respect to analysis**: it serves graphs that
already exist, it does not generate them. Graph generation ("ingestion") is the
LLM-agent pipeline described below.

```
┌────────────┐  stdio (JSON-RPC)  ┌──────────────────────────┐   reads   ┌──────────────────────────┐
│ MCP client │ ◄────────────────► │ understand-anything-mcp  │ ────────► │ <repo>/.ua/              │
│ (Devin, …) │                    │                          │           │   knowledge-graph.json   │
└────────────┘                    │                          │ ────────► │   meta.json, config.json │
                                  └──────────────────────────┘           └──────────────────────────┘
                                           │ spawns (understand_dashboard)
                                           ▼
                                  configured Viewer distribution → http://127.0.0.1:<port>/?token=…
```

---

## 1. Prerequisites

### Installed package (recommended)

The first public npm release will include the runtime dependencies: Core,
Skill and the standalone Viewer. After that release, no repository checkout,
pnpm workspace or separate Viewer download will be required.

```bash
# Available after the first public npm release
npx --yes @understand-anything/mcp
```

The executable is `understand-anything-mcp`. Register it in an MCP client with
`command: "npx"` and `args: ["--yes", "@understand-anything/mcp"]`.

### Workspace development

From `marketplace/plugins/understand-anything/`:

```bash
pnpm install --frozen-lockfile
pnpm --filter @understand-anything/core build
pnpm --filter @understand-anything/skill exec tsc
pnpm --filter understand-anything-viewer build:with-deps
```

- Installed MCP requires Node.js ≥ 22. Workspace development uses pnpm ≥ 10.
- The installed package resolves Viewer from its npm dependency by default.
- `UNDERSTAND_ANYTHING_VIEWER_DIR` is an optional override for custom or
  externally managed Viewer distributions.
- The sibling workspace path is only a development fallback.

---

## 2. Viewer runtime

MCP resolves Viewer from the `understand-anything-viewer` npm dependency
installed with the server. The optional `UNDERSTAND_ANYTHING_VIEWER_DIR`
environment variable overrides that dependency when an operator needs to pin
a separately managed distribution.

An override directory must contain:

- `bin/viewer.mjs`
- `dist/index.html`
- `bin/dist/staleness.js`

PowerShell:

```powershell
$env:UNDERSTAND_ANYTHING_VIEWER_DIR = "C:\tools\understand-anything-viewer"
```

When configuring the MCP server in a client instead of inheriting the launching
shell's environment, pass the same variable in that client's server definition:

```json
{
  "mcpServers": {
    "understand-anything": {
      "command": "npx",
      "args": ["--yes", "@understand-anything/mcp"],
      "env": {
        "UNDERSTAND_ANYTHING_VIEWER_DIR": "/opt/understand-anything-viewer"
      }
    }
  }
}

```

When the variable is not set, the installed npm dependency is used. The
sibling workspace path is retained only for development inside this repository.

---

## 3. Starting the server

The server speaks JSON-RPC over **stdio** and is normally **spawned by the
client** (section 4). To run it by hand for debugging:

```bash
node packages/mcp/bin/understand-anything-mcp.mjs
# [understand-anything-mcp] server ready on stdio   ← goes to stderr; stdout stays JSON-RPC-only
```

There are no CLI flags. Behavior is controlled per tool call:

- **Project resolution order** (every tool): `projectPath` argument →
  `DEVIN_PROJECT_DIR` env var → the server's working directory.
- Symlinked project paths (e.g. macOS `/tmp`) are canonicalized with
  `realpath` so git-relative paths line up.

---

## 4. Ingesting a repository

The MCP server consumes `.ua/knowledge-graph.json` (or the legacy
`.understand-anything/knowledge-graph.json`). Producing that file is the
`/understand` analysis pipeline — an LLM-agent workflow, not part of this
server.

**Option A — via a supported agent platform** (Claude Code, Cursor, Copilot, …):

```bash
# In the target repository, with the Understand Anything plugin installed:
/understand
```

This runs the multi-agent pipeline and writes `.ua/knowledge-graph.json`,
`meta.json`, and `config.json` into the target repo.

**Option A′ — inside Devin itself:** install the `understand-anything` plugin as a
Devin plugin (Devin loads it through its Claude-plugin compatibility). It ships
the same pipeline as `/understand-anything:understand` plus a post-commit hook
that keeps the graph fresh automatically — the graphs this server serves:

```bash
devin auth login
# Run from the repository root:
devin plugins install --local ./marketplace/plugins/understand-anything
```

**Option B — check freshness later:** re-run `/understand` (incremental by
default). Every MCP tool reports graph freshness against the current git state
(`fresh` / `dirty` / `stale` / `unknown`) so clients know when context may be
out of date.

**Without a graph**, all tools fail gracefully:

```
Error: No knowledge graph found at /path/to/repo/.ua/knowledge-graph.json.
Run Understand Anything's /understand analysis on this project first, then call this tool again.
```

> Deterministic helpers (`scan-project.mjs`, `extract-structure.mjs`, …) only
> produce pipeline intermediates — they are **not** a substitute for
> `/understand`'s LLM summaries, layers, and tours.

---

## 5. Connecting a client

All MCP clients register the published executable. Prefer `npx --yes
@understand-anything/mcp` (command `npx`, args
`["--yes", "@understand-anything/mcp"]`). A source-checkout path is only for
local development.

### Devin

`.devin/config.json` (committed, team-wide) or `.devin/config.local.json`
(personal, gitignored) at the project root:

```json
{
  "mcpServers": {
    "understand-anything": {
      "command": "npx",
      "args": ["--yes", "@understand-anything/mcp"]
    }
  }
}
```

Or via the CLI (`-s project` writes the same file):

```bash
devin mcp add -s project understand-anything -- npx --yes @understand-anything/mcp
devin mcp list   # verify
```

Tools appear to the agent as
`mcp__understand-anything__understand_status`, etc.

### Claude Code

```bash
claude mcp add understand-anything -- npx --yes @understand-anything/mcp
```

### Cursor / generic clients

Any client accepting standard `mcpServers` JSON:

```json
{
  "mcpServers": {
    "understand-anything": {
      "command": "npx",
      "args": ["--yes", "@understand-anything/mcp"]
    }
  }
}
```

---

## 6. Tool reference

All tools return markdown (or JSON-ish text) in a single `text` content item.
`projectPath` es opcional para las herramientas de grafos locales (véase el orden de resolución en §2). Las herramientas remotas reciben el repositorio GitHub como `owner/name`.

**Acceso a grafos remotos:** los repositorios públicos no requieren token. Para repositorios privados, configura `UA_GRAPH_READ_TOKEN` en el entorno del proceso MCP con permiso de lectura de contenidos del repositorio. El token no se acepta como argumento de las herramientas ni se guarda en los grafos o manifiestos.

| Tool | Parameters | Returns |
|---|---|---|
| `understand_status` | `projectPath?` | Graph presence, project metadata, node/edge counts, **freshness** vs git, config |
| `understand_search` | `projectPath?`, **`query`** (required), `limit?` (1–50, default 15) | Fuzzy-matched nodes expanded 1 hop, with layers and relationships (markdown) |
| `understand_explain` | `projectPath?`, **`path`** (required, `src/auth.ts` or `src/auth.ts:login`) | Deep-dive: summary, complexity, layer, children, connections, relationships |
| `understand_diff` | `projectPath?`, `staged?`, `base?` (git ref) | Impact analysis of changes: changed components, downstream blast radius, affected layers, risk assessment. Default scope = working tree + staged + untracked |
| `understand_onboard` | `projectPath?` | Standalone onboarding guide (overview, layers, concepts, tour, file map, hotspots) |
| `understand_dashboard` | `projectPath?`, `port?` (default: OS-assigned) | Inicia el dashboard local y devuelve su URL protegida por token |
| `understand_history` | `projectPath?` | Lista las generaciones inmutables del proyecto local y sus metadatos de procedencia |
| `understand_compare_generations` | `projectPath?`, `from`, `to` | Compara dos generaciones locales e informa nodos y aristas agregados, eliminados y modificados |
| `understand_remote_search` | `repository`, `branch?`, `query`, `limit?` | Busca contexto en el último grafo publicado en una rama GitHub |
| `understand_remote_history` | `repository`, `branch?` | Lista las generaciones inmutables publicadas en GitHub |
| `understand_remote_compare_generations` | `repository`, `branch?`, `from`, `to` | Compara dos generaciones publicadas en GitHub |
| `understand_remote_dashboard` | `repository`, `branch?`, `port?` | Descarga una instantánea publicada y abre un dashboard local de solo lectura |

Recommended agent flow (encoded in the server's `instructions`):

1. `understand_status` — confirm a graph exists and is fresh.
2. `understand_search` / `understand_explain` / `understand_diff` /
   `understand_onboard` — pull focused context.
3. `understand_dashboard` — cuando el usuario solicita la interfaz del grafo local.
4. `understand_history` / `understand_compare_generations` — para revisar snapshots locales.
5. `understand_remote_search` / `understand_remote_history` /
   `understand_remote_compare_generations` — para consultar generaciones publicadas.
6. `understand_remote_dashboard` — para abrir una instantánea remota en un dashboard local.
   Los repositorios privados requieren `UA_GRAPH_READ_TOKEN` en el entorno del servidor MCP.

---

## 7. Examples

### 6.1 Server registration (Devin project config)

```json
// .devin/config.json
{
  "mcpServers": {
    "understand-anything": {
      "command": "node",
      "args": [
        "/home/alice/understand-anything/marketplace/plugins/understand-anything/packages/mcp/bin/understand-anything-mcp.mjs"
      ]
    }
  }
}
```

### 6.2 Agent interaction (what to ask the client)

```
"Check the understand-anything status for this repo."
→ calls understand_status → reports graph at .ua/knowledge-graph.json, 248 nodes, freshness: fresh

"Use the knowledge graph to explain how authentication works."
→ calls understand_search { query: "authentication flow" }
→ calls understand_explain { path: "src/auth/login.ts" } (for the top hit)

"What does my current diff affect?"
→ calls understand_diff {} → changed components, downstream impact, risk notes

"Open the graph dashboard."
→ calls understand_dashboard {}
→ Dashboard is running at http://127.0.0.1:55291/?token=448e5fe9…
```

### 6.3 Raw JSON-RPC over stdio

Requests are newline-delimited JSON-RPC 2.0 on the server's stdin:

```jsonc
→ {"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"my-client","version":"0.1.0"}}}
← {"jsonrpc":"2.0","id":1,"result":{"protocolVersion":"2025-06-18","capabilities":{…},"serverInfo":{"name":"understand-anything","version":"2.9.7"}}}

→ {"jsonrpc":"2.0","method":"notifications/initialized"}
→ {"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}
← {… twelve tools: local status/search/explain/diff/onboard/dashboard/history/compare and remote search/history/compare/dashboard …}

→ {"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"understand_search","arguments":{"projectPath":"/home/alice/my-app","query":"payment flow","limit":10}}}
← {"jsonrpc":"2.0","id":3,"result":{"content":[{"type":"text","text":"# Project: my-app\n…## Code Components\n### chargeCard (function)…"}]}}
```

Tool errors arrive with `isError: true` in the result (not as JSON-RPC errors):

```jsonc
← {"jsonrpc":"2.0","id":4,"result":{"isError":true,"content":[{"type":"text","text":"Error: No knowledge graph found at /repo/.ua/knowledge-graph.json.…"}]}}
```

### 6.4 Minimal Node.js client

```js
// client.mjs — spawn the server, list tools, search a repo
import { spawn } from "node:child_process";

const PROJECT = "/home/alice/my-app";

const child = spawn("npx", ["--yes", "@understand-anything/mcp"], {
  stdio: ["pipe", "pipe", "inherit"],
});
let buf = "";
const pending = new Map();
let nextId = 1;

child.stdout.on("data", (chunk) => {
  buf += chunk;
  let i;
  while ((i = buf.indexOf("\n")) >= 0) {
    const line = buf.slice(0, i).trim();
    buf = buf.slice(i + 1);
    if (!line) continue;
    const msg = JSON.parse(line);
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id)(msg);
      pending.delete(msg.id);
    }
  }
});

const rpc = (method, params) =>
  new Promise((resolve) => {
    const id = nextId++;
    pending.set(id, resolve);
    child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n");
  });

await rpc("initialize", {
  protocolVersion: "2025-06-18",
  capabilities: {},
  clientInfo: { name: "demo", version: "0.1.0" },
});
child.stdin.write(
  JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }) + "\n",
);

const { result: tools } = await rpc("tools/list", {});
console.log("tools:", tools.tools.map((t) => t.name).join(", "));

const { result } = await rpc("tools/call", {
  name: "understand_search",
  arguments: { projectPath: PROJECT, query: "payment flow" },
});
console.log(result.content[0].text);

child.kill();
```

Run: `node client.mjs`

---

## 8. Operational notes

- **One server process per client session.** The dashboard tool keeps the
  spawned viewer alive across calls within that session (URL reuse keyed by
  project + port) and stops it when the client disconnects or the server is
  signalled.
- **stdout is sacred.** The server never writes anything but JSON-RPC to
  stdout; diagnostics go to stderr (`[understand-anything-mcp] …`).
- **Dashboard security** mirrors the viewer: binds to `127.0.0.1`, requires
  the one-time `?token=`, and only serves source files listed in the graph
  (≤ 1 MB, no binaries).
- **Monorepos**: pass the subdirectory as `projectPath`; `understand_diff`
  scopes git to that directory and reports tracked and untracked changes
  relative to it, ignoring changes elsewhere in the repository.
- **Non-ASCII paths** are read from NUL-delimited git output (`-z`), so they
  match graph nodes verbatim regardless of `core.quotePath`.
