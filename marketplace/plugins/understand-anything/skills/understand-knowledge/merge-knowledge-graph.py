#!/usr/bin/env python3
"""
Merge script for Karpathy-pattern knowledge graphs.

Combines the deterministic scan-manifest.json with LLM analysis batches
(analysis-batch-*.json) into a final assembled knowledge graph.

Handles: entity deduplication, edge normalization, layer building from
index.md categories, tour generation from index.md section ordering.

Usage:
    python merge-knowledge-graph.py <wiki-directory>

Output:
    Writes assembled-graph.json to <wiki-directory>/<ua-dir>/intermediate/, where
    <ua-dir> is `.ua/` (or legacy `.understand-anything/` when that directory
    already exists).
"""

import hashlib
import json
import os
import re
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any


def resolve_ua_dir(root: Path) -> Path:
    """Resolve the project data directory without following directory links."""
    root_resolved = root.resolve(strict=True)
    legacy = root_resolved / ".understand-anything"
    current = root_resolved / ".ua"
    candidate = legacy if legacy.exists() or legacy.is_symlink() else current

    if _is_directory_link(candidate):
        raise ValueError("Unsafe UA data path: symbolic links are not allowed")
    if candidate.exists():
        if not candidate.is_dir():
            raise ValueError("Unsafe UA data path: data path is not a directory")
        resolved = candidate.resolve(strict=True)
        try:
            resolved.relative_to(root_resolved)
        except ValueError as exc:
            raise ValueError("Unsafe UA data path: resolved path escapes the project root") from exc
    return candidate


def _is_directory_link(path: Path) -> bool:
    is_junction = getattr(path, "is_junction", None)
    return path.is_symlink() or (callable(is_junction) and is_junction())


def resolve_ua_path(root: Path, *parts: str) -> Path:
    """Resolve a path below the UA directory and reject links in every component."""
    base = resolve_ua_dir(root)
    if any(part in ("", ".", "..") or Path(part).is_absolute() for part in parts):
        raise ValueError("Unsafe UA data path: invalid relative path")
    candidate = base.joinpath(*parts)
    current = base
    for part in parts:
        current = current / part
        if _is_directory_link(current):
            raise ValueError("Unsafe UA data path: symbolic links are not allowed")
        if current.exists():
            resolved = current.resolve(strict=True)
            try:
                resolved.relative_to(base.resolve(strict=True))
            except ValueError as exc:
                raise ValueError("Unsafe UA data path: resolved path escapes the data directory") from exc
    return candidate


def sanitize_analysis_batch(
    batch: object,
) -> tuple[dict[str, Any] | None, int, int]:
    """Validate a batch and discard malformed entries without losing valid siblings."""
    if not isinstance(batch, dict):
        return None, 0, 0
    nodes = batch.get("nodes", [])
    edges = batch.get("edges", [])
    if not isinstance(nodes, list) or not isinstance(edges, list):
        return None, 0, 0

    valid_nodes = [
        node for node in nodes
        if isinstance(node, dict) and isinstance(node.get("id"), str) and node["id"]
    ]
    valid_edges = [
        edge for edge in edges
        if isinstance(edge, dict)
        and isinstance(edge.get("source"), str) and edge["source"]
        and isinstance(edge.get("target"), str) and edge["target"]
    ]
    sanitized = {**batch, "nodes": valid_nodes, "edges": valid_edges}
    return sanitized, len(nodes) - len(valid_nodes), len(edges) - len(valid_edges)


def is_valid_analysis_batch(batch: object) -> bool:
    """Return whether a batch has valid containers and only valid entries."""
    sanitized, dropped_nodes, dropped_edges = sanitize_analysis_batch(batch)
    return sanitized is not None and dropped_nodes == 0 and dropped_edges == 0


def _find_markdown_case_insensitive(parent: Path, name: str) -> Path:
    """Resolve a known markdown filename case-insensitively within one directory.

    Mirrors find_markdown_case_insensitive in parse-knowledge-base.py (the
    scripts are standalone, so the helper is duplicated): an exact match
    always wins; otherwise the first case-insensitive sibling is returned.
    """
    candidate = parent / name
    if candidate.is_file():
        return candidate
    if not parent.is_dir():
        return candidate
    wanted = name.lower()
    for child in sorted(parent.iterdir()):
        if child.is_file() and child.name.lower() == wanted:
            return child
    return candidate


# ---------------------------------------------------------------------------
# Canonical type sets (must match core/src/types.ts)
# ---------------------------------------------------------------------------

VALID_NODE_TYPES = {
    "article", "entity", "topic", "claim", "source",
    # Codebase types (for cross-compatibility)
    "file", "function", "class", "module", "concept",
    "config", "document", "service", "table", "endpoint",
    "pipeline", "schema", "resource", "domain", "flow", "step",
}

VALID_EDGE_TYPES = {
    "cites", "contradicts", "builds_on", "exemplifies",
    "categorized_under", "authored_by", "related", "similar_to",
    # Codebase types
    "imports", "exports", "contains", "inherits", "implements",
    "calls", "subscribes", "publishes", "middleware",
    "reads_from", "writes_to", "transforms", "validates",
    "depends_on", "tested_by", "configures",
    "deploys", "serves", "provisions", "triggers",
    "migrates", "documents", "routes", "defines_schema",
    "contains_flow", "flow_step", "cross_domain",
}

NODE_TYPE_ALIASES = {
    "note": "article", "page": "article", "wiki_page": "article",
    "person": "entity", "actor": "entity", "organization": "entity",
    "tag": "topic", "category": "topic", "theme": "topic",
    "assertion": "claim", "decision": "claim", "thesis": "claim",
    "reference": "source", "raw": "source", "paper": "source",
}

EDGE_TYPE_ALIASES = {
    "references": "cites", "cites_source": "cites",
    "conflicts_with": "contradicts", "disagrees_with": "contradicts",
    "refines": "builds_on", "elaborates": "builds_on",
    "illustrates": "exemplifies", "instance_of": "exemplifies", "example_of": "exemplifies",
    "belongs_to": "categorized_under", "tagged_with": "categorized_under",
    "written_by": "authored_by", "created_by": "authored_by",
    "relates_to": "related", "related_to": "related",
}


# ---------------------------------------------------------------------------
# Normalization
# ---------------------------------------------------------------------------

def normalize_node_type(t: str) -> str:
    t = t.lower().strip()
    return NODE_TYPE_ALIASES.get(t, t)


def normalize_edge_type(t: str) -> str:
    t = t.lower().strip()
    return EDGE_TYPE_ALIASES.get(t, t)


def normalize_entity_name(name: str) -> str:
    """Normalize entity names for deduplication."""
    return re.sub(r'\s+', ' ', name.strip().lower())


def build_claim_id(source_article_id: str, name: str) -> str:
    """Build a claim identity scoped to its unique source article ID."""
    slug = re.sub(r"[^a-z0-9]+", "-", name.strip().lower()).strip("-")
    if not slug:
        slug = hashlib.sha1(name.strip().encode("utf-8")).hexdigest()[:10]
    return f"claim:{source_article_id}:{slug}"


# ---------------------------------------------------------------------------
# Merge pipeline
# ---------------------------------------------------------------------------

def build_unambiguous_article_lookup(nodes: dict[str, dict]) -> dict[str, str]:
    """Map unique article basenames to IDs; never overwrite homonymous articles."""
    candidates: dict[str, set[str]] = {}
    for node_id in nodes:
        if node_id.startswith("article:"):
            bare = node_id.split("/", 1)[-1].rsplit("/", 1)[-1]
            candidates.setdefault(bare.casefold(), set()).add(node_id)
    return {bare: next(iter(ids)) for bare, ids in candidates.items() if len(ids) == 1}


def match_orphan_article(stem: str, node: dict, nodes: dict[str, dict], bare_to_article: dict[str, str]) -> str | None:
    """Resolve orphan ownership only from unique exact or delimiter-bounded matches."""
    exact = bare_to_article.get(stem.casefold())
    if exact:
        return exact
    suffix_matches = {aid for bare, aid in bare_to_article.items() if bare.endswith("-" + stem.casefold())}
    if len(suffix_matches) == 1:
        return next(iter(suffix_matches))
    if suffix_matches:
        return None
    node_name = (node.get("name") or "").casefold()
    if len(node_name) < 3:
        return None
    matches = set()
    for aid, article in nodes.items():
        if not aid.startswith("article:"):
            continue
        name = (article.get("name") or "").casefold()
        content = (article.get("knowledgeMeta", {}).get("content") or "").casefold()
        if node_name in name or node_name in content:
            matches.add(aid)
    return next(iter(matches)) if len(matches) == 1 else None

def merge(root: Path) -> dict:
    intermediate = resolve_ua_path(root, "intermediate")
    manifest_path = resolve_ua_path(root, "intermediate", "scan-manifest.json")

    if not manifest_path.is_file():
        print(f"Error: {manifest_path} not found. Run parse-knowledge-base.py first.",
              file=sys.stderr)
        sys.exit(1)

    # Load scan manifest (deterministic base)
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    nodes = {n["id"]: n for n in manifest["nodes"]}
    article_ids = {
        node_id for node_id, node in nodes.items()
        if node.get("type") == "article"
    }
    edges = list(manifest["edges"])

    report = {"base_nodes": len(nodes), "base_edges": len(edges),
              "batches": 0, "new_entities": 0, "new_claims": 0,
              "new_edges": 0, "deduped_entities": 0, "dropped_edges": 0}

    # Load analysis batches
    batch_files = sorted(resolve_ua_path(root, "intermediate", path.name) for path in intermediate.glob("analysis-batch-*.json"))
    entity_name_map: dict[str, str] = {}  # normalized_name → entity_id
    dedup_remap: dict[str, str] = {}  # duplicate_id → canonical_id

    for bf in batch_files:
        report["batches"] += 1
        try:
            batch = json.loads(bf.read_text(encoding="utf-8"))
        except (json.JSONDecodeError, OSError) as e:
            print(f"[merge] Warning: Failed to load {bf.name}: {e}", file=sys.stderr)
            continue

        sanitized, dropped_nodes, dropped_edges = sanitize_analysis_batch(batch)
        if sanitized is None:
            print(
                f"[merge] Warning: Skipping {bf.name}: expected an object with nodes/edges arrays.",
                file=sys.stderr,
            )
            continue
        batch = sanitized
        if dropped_nodes or dropped_edges:
            print(
                f"[merge] Warning: {bf.name}: skipped {dropped_nodes} invalid nodes and "
                f"{dropped_edges} invalid edges; continuing with valid entries.",
                file=sys.stderr,
            )

        # Process new nodes from LLM analysis
        for node in batch.get("nodes", []):
            node_type = normalize_node_type(node.get("type", ""))
            if node_type not in VALID_NODE_TYPES:
                print(f"[merge] Warning: Unknown node type '{node.get('type')}' — skipping",
                      file=sys.stderr)
                continue

            node["type"] = node_type
            original_node_id = node.get("id", "")

            if node_type == "claim":
                source_article_id = node.pop("sourceArticleId", None)
                claim_name = node.get("name", "")
                if not isinstance(source_article_id, str) or source_article_id not in article_ids or not isinstance(claim_name, str) or not claim_name.strip():
                    print(
                        f"[merge] Warning: Skipping claim {original_node_id!r}: sourceArticleId must reference an existing article and name must be non-empty.",
                        file=sys.stderr,
                    )
                    continue
                node_id = build_claim_id(source_article_id, claim_name)
                if original_node_id and original_node_id != node_id:
                    dedup_remap[original_node_id] = node_id
                if node_id in nodes:
                    print(f"[merge] Warning: Duplicate claim for {source_article_id}: {claim_name!r} — skipping", file=sys.stderr)
                    continue
                node["id"] = node_id
            else:
                node_id = original_node_id

            # Entity deduplication — track remapping for edge fixup
            if node_type == "entity":
                norm_name = normalize_entity_name(node.get("name", ""))
                if norm_name in entity_name_map:
                    # Map duplicate ID → canonical ID for edge remapping
                    dedup_remap[node_id] = entity_name_map[norm_name]
                    report["deduped_entities"] += 1
                    continue
                entity_name_map[norm_name] = node_id
                report["new_entities"] += 1
            elif node_type == "claim":
                report["new_claims"] += 1

            # Ensure required fields
            node.setdefault("summary", node.get("name", ""))
            node.setdefault("tags", [])
            node.setdefault("complexity", "simple")

            nodes[node_id] = node

        # Process new edges from LLM analysis
        for edge in batch.get("edges", []):
            edge_type = normalize_edge_type(edge.get("type", ""))
            if edge_type not in VALID_EDGE_TYPES:
                print(f"[merge] Warning: Unknown edge type '{edge.get('type')}' — "
                      f"mapped to 'related'", file=sys.stderr)
                edge_type = "related"

            edge["type"] = edge_type
            edge.setdefault("direction", "forward")
            edge.setdefault("weight", 0.5)

            # Remap deduped entity IDs, then validate source/target exist
            src = dedup_remap.get(edge.get("source", ""), edge.get("source", ""))
            tgt = dedup_remap.get(edge.get("target", ""), edge.get("target", ""))
            edge["source"] = src
            edge["target"] = tgt
            if src in nodes and tgt in nodes:
                edges.append(edge)
                report["new_edges"] += 1
            else:
                report["dropped_edges"] += 1

    # --- Deduplicate edges ---
    seen: set[tuple[str, str, str]] = set()
    final_edges = []
    for edge in edges:
        key = (edge["source"], edge["target"], edge["type"])
        if key not in seen:
            seen.add(key)
            final_edges.append(edge)

    # --- Build article→layer map from categories ---
    categories = manifest.get("categories", [])
    article_layer_map: dict[str, str] = {}  # article_id → layer_id
    layer_members: dict[str, list[str]] = {}  # layer_id → [node_ids]

    for cat in categories:
        cat_name = cat["name"]
        cat_slug = cat_name.lower().replace(" ", "-")
        layer_id = f"layer:{cat_slug}"
        topic_id = f"topic:{cat_slug}"
        members = [e["source"] for e in final_edges
                   if e["type"] == "categorized_under" and e["target"] == topic_id]
        if topic_id in nodes:
            members.append(topic_id)
        layer_members[layer_id] = members
        for mid in members:
            article_layer_map[mid] = layer_id

    # --- Assign entity/claim nodes to their parent article's layer ---
    # Step 1: Build entity/claim → article mapping from edges
    child_to_article: dict[str, str] = {}
    for edge in final_edges:
        src_type = nodes.get(edge["source"], {}).get("type", "")
        tgt_type = nodes.get(edge["target"], {}).get("type", "")
        # If an article connects to an entity/claim, map the child to the article
        if src_type == "article" and tgt_type in ("entity", "claim"):
            child_to_article.setdefault(edge["target"], edge["source"])
        elif tgt_type == "article" and src_type in ("entity", "claim"):
            child_to_article.setdefault(edge["source"], edge["target"])

    # Step 2: For orphan entities/claims, try to match by ID prefix
    # Build a reverse lookup: bare article name → full article ID
    # e.g., "concept-aaak-compression" → "article:concepts/concept-aaak-compression"
    bare_to_article = build_unambiguous_article_lookup(nodes)

    for nid, node in nodes.items():
        if node["type"] in ("entity", "claim") and nid not in child_to_article:
            # e.g., "claim:concept-aaak-compression:not-zero-loss" → stem "concept-aaak-compression"
            # e.g., "entity:brain" → stem "brain"
            raw = nid.split(":", 1)[1] if ":" in nid else nid  # "concept-aaak-compression:not-zero-loss"
            stem = raw.split(":")[0]  # "concept-aaak-compression"

            matched_article = match_orphan_article(stem, node, nodes, bare_to_article)
            if matched_article:
                child_to_article[nid] = matched_article

    # Step 3: Place children into their parent article's layer
    for child_id, article_id in child_to_article.items():
        layer_id = article_layer_map.get(article_id)
        if layer_id and layer_id in layer_members:
            layer_members[layer_id].append(child_id)
            article_layer_map[child_id] = layer_id

    # --- Build layers ---
    layers = []
    for cat in categories:
        cat_name = cat["name"]
        cat_slug = cat_name.lower().replace(" ", "-")
        layer_id = f"layer:{cat_slug}"
        members = list(dict.fromkeys(layer_members.get(layer_id, [])))  # Deduplicate preserving order
        layers.append({
            "id": layer_id,
            "name": cat_name,
            "description": f"{cat_name} ({len(members)} nodes)",
            "nodeIds": members,
        })

    # Assign uncategorized nodes to an "Other" layer
    categorized_ids = set()
    for layer in layers:
        categorized_ids.update(layer["nodeIds"])
    uncategorized = [nid for nid in nodes if nid not in categorized_ids]
    if uncategorized:
        layers.append({
            "id": "layer:other",
            "name": "Other",
            "description": f"Uncategorized nodes ({len(uncategorized)})",
            "nodeIds": uncategorized,
        })

    # --- Build tour from index.md category ordering ---
    tour = []
    for i, cat in enumerate(categories):
        cat_slug = cat["name"].lower().replace(" ", "-")
        topic_id = f"topic:{cat_slug}"
        # Pick representative articles (up to 3 per category)
        members = [e["source"] for e in final_edges
                   if e["type"] == "categorized_under" and e["target"] == topic_id][:3]
        if not members and topic_id in nodes:
            members = [topic_id]
        if members:
            tour.append({
                "order": i + 1,
                "title": cat["name"],
                "description": f"Explore the {cat['name']} section ({cat['count']} articles)",
                "nodeIds": members,
            })

    # --- Detect project name ---
    project_name = root.name
    # Try to find a better name from index.md H1 (case-insensitively —
    # Index.md is a reasonable convention; exact lowercase wins if both exist)
    index_path = _find_markdown_case_insensitive(root / "wiki", "index.md")
    if not index_path.is_file():
        index_path = _find_markdown_case_insensitive(root, "index.md")
    if index_path.is_file():
        text = index_path.read_text(encoding="utf-8", errors="replace")
        h1_match = re.search(r"^#\s+(.+)$", text, re.MULTILINE)
        if h1_match:
            project_name = h1_match.group(1).strip()

    # --- Assemble final graph ---
    graph = {
        "version": "1.0.0",
        "kind": "knowledge",
        "project": {
            "name": project_name,
            "languages": ["markdown"],
            "frameworks": ["karpathy-wiki"],
            "description": f"Knowledge graph for {project_name}",
            "analyzedAt": datetime.now(timezone.utc).isoformat(),
            "gitCommitHash": "",
        },
        "nodes": list(nodes.values()),
        "edges": final_edges,
        "layers": layers,
        "tour": tour,
    }

    # Try to get git commit hash
    try:
        import subprocess
        result = subprocess.run(
            ["git", "rev-parse", "HEAD"],
            capture_output=True, text=True, cwd=str(root), timeout=5
        )
        if result.returncode == 0:
            graph["project"]["gitCommitHash"] = result.stdout.strip()
    except (OSError, subprocess.TimeoutExpired):
        pass

    # Write output
    out_path = resolve_ua_path(root, "intermediate", "assembled-graph.json")
    out_path.write_text(json.dumps(graph, indent=2), encoding="utf-8")

    # Report
    print(f"[merge] Input: {report['base_nodes']} scan nodes, "
          f"{report['base_edges']} scan edges, {report['batches']} analysis batches",
          file=sys.stderr)
    print(f"[merge] Added: {report['new_entities']} entities, "
          f"{report['new_claims']} claims, {report['new_edges']} edges "
          f"({report['deduped_entities']} deduped entities, "
          f"{report['dropped_edges']} dropped dangling edges)", file=sys.stderr)
    print(f"[merge] Output: {len(graph['nodes'])} nodes, {len(final_edges)} edges, "
          f"{len(layers)} layers, {len(tour)} tour steps", file=sys.stderr)
    print(f"[merge] Written: {out_path}", file=sys.stderr)

    return graph


def main():
    if len(sys.argv) < 2:
        print("Usage: merge-knowledge-graph.py <wiki-directory>", file=sys.stderr)
        sys.exit(1)

    root = Path(sys.argv[1]).resolve()
    if not root.is_dir():
        print(f"Error: {root} is not a directory", file=sys.stderr)
        sys.exit(1)

    merge(root)


if __name__ == "__main__":
    main()
