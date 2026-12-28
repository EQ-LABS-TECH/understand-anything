#!/usr/bin/env python3
"""
Deterministic parser for Karpathy-pattern LLM wikis.

Detects the three-layer pattern (raw sources + wiki markdown + schema),
extracts structure from markdown files, resolves wikilinks, and derives
categories from index.md section headings.

Usage:
    python parse-knowledge-base.py <wiki-directory>

Output:
    Writes scan-manifest.json to <wiki-directory>/<ua-dir>/intermediate/, where
    <ua-dir> is `.ua/` (or legacy `.understand-anything/` when that directory
    already exists).
"""

import json
import os
import re
import sys
from pathlib import Path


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


def is_safe_path(path: Path, root: Path, *, directory: bool = False) -> bool:
    """Reject symlinks and paths whose resolved target escapes the authorized root."""
    try:
        root_absolute = root.absolute()
        relative = path.absolute().relative_to(root_absolute)
        current = root_absolute
        for part in relative.parts:
            current = current / part
            if current.is_symlink():
                return False
        resolved_root = root.resolve(strict=True)
        resolved_path = path.resolve(strict=True)
        resolved_path.relative_to(resolved_root)
        return resolved_path.is_dir() if directory else resolved_path.is_file()
    except (OSError, ValueError):
        return False


def posix_relative_path(path: Path, root: Path) -> str:
    """Return a root-relative path with stable POSIX separators on every OS."""
    return path.relative_to(root).as_posix()


def iter_markdown_files(root: Path) -> list[Path]:
    """Enumerate safe Markdown files without assuming extension casing."""
    return sorted(
        (path for path in root.rglob("*") if path.suffix.casefold() == ".md" and is_safe_path(path, root)),
        key=lambda path: path.as_posix(),
    )


def normalize_wikilink_path(target: str, root_prefix: str | None = None) -> str:
    """Normalize an index target to a case-insensitive relative article path."""
    value = target.strip().replace("\\", "/")
    if value.casefold().endswith(".md"):
        value = value[:-3]
    if root_prefix and value.casefold().startswith(root_prefix.casefold() + "/"):
        value = value[len(root_prefix) + 1:]
    return value.strip("/").casefold()


def build_category_lookup(categories: list[dict], wiki_root: Path, root_prefix: str | None = None) -> tuple[dict[str, set[str]], dict[str, set[str]]]:
    """Index categories by full article path and by unique article basename."""
    basename_candidates: dict[str, set[str]] = {}
    for article in iter_markdown_files(wiki_root):
        stem = article.relative_to(wiki_root).with_suffix("").as_posix()
        basename_candidates.setdefault(article.stem.casefold(), set()).add(stem)
    unique_basenames = {name for name, candidates in basename_candidates.items() if len(candidates) == 1}
    path_lookup: dict[str, set[str]] = {}
    basename_lookup: dict[str, set[str]] = {}
    for category in categories:
        for target in category["articles"]:
            key = normalize_wikilink_path(target, root_prefix)
            if "/" in key:
                path_lookup.setdefault(key, set()).add(category["name"])
            elif key in unique_basenames:
                basename_lookup.setdefault(key, set()).add(category["name"])
    return path_lookup, basename_lookup


def resolve_article_categories(stem: str, basename: str, path_lookup: dict[str, set[str]], basename_lookup: dict[str, set[str]]) -> list[str]:
    """Prefer full paths; use basename only when the article basename is unique."""
    return sorted(path_lookup.get(stem.casefold()) or basename_lookup.get(basename.casefold(), set()))


def clear_analysis_batches(intermediate_dir: Path) -> int:
    """Remove prior-run analysis batches before agents write results for a new scan."""
    removed = 0
    if not intermediate_dir.is_dir():
        return removed
    for batch_file in intermediate_dir.glob("analysis-batch-*.json"):
        if batch_file.is_symlink() or batch_file.is_file():
            batch_file.unlink()
            removed += 1
    return removed

# ---------------------------------------------------------------------------
# Regex patterns
# ---------------------------------------------------------------------------
WIKILINK_RE = re.compile(r"\[\[([^\]|]+)(?:\|([^\]]+))?\]\]")
FRONTMATTER_RE = re.compile(r"^---\s*\n(.*?)\n---\s*\n", re.DOTALL)
CODE_BLOCK_RE = re.compile(r"```(\w*)")
HEADING_RE = re.compile(r"^(#{1,6})\s+(.+)$", re.MULTILINE)
INDEX_SECTION_RE = re.compile(r"^##\s+(.+)$", re.MULTILINE)

# Files that are part of wiki infrastructure, not content articles
INFRA_FILES = {"index.md", "log.md", "claude.md", "agents.md", "soul.md"}


def find_markdown_case_insensitive(parent: Path, name: str, root: Path | None = None) -> Path:
    """Resolve a known markdown filename case-insensitively within one directory.

    An exact match always wins (so `index.md` beats `Index.md` when both
    exist); otherwise the first case-insensitive sibling is returned. The
    unmatched candidate comes back as-is so callers can keep using
    `.is_file()` checks. Deliberately single-directory — no recursive fuzzy
    matching (see #342 non-goals).
    """
    candidate = parent / name
    allowed_root = root or parent
    if not is_safe_path(parent, allowed_root, directory=True):
        return candidate
    if is_safe_path(candidate, allowed_root):
        return candidate
    wanted = name.lower()
    for child in sorted(parent.iterdir()):
        if child.name.lower() == wanted and is_safe_path(child, allowed_root):
            return child
    return candidate

# ---------------------------------------------------------------------------
# Detection: is this a Karpathy-pattern wiki?
# ---------------------------------------------------------------------------

def detect_format(root: Path) -> dict:
    """Detect if directory follows the Karpathy LLM wiki three-layer pattern."""
    wiki_candidate = root / "wiki"
    wiki_candidate_safe = is_safe_path(wiki_candidate, root, directory=True)
    signals = {
        "has_index": is_safe_path(find_markdown_case_insensitive(root, "index.md", root), root)
        or (wiki_candidate_safe and is_safe_path(find_markdown_case_insensitive(wiki_candidate, "index.md", root), root)),
        "has_log": is_safe_path(find_markdown_case_insensitive(root, "log.md", root), root)
        or (wiki_candidate_safe and is_safe_path(find_markdown_case_insensitive(wiki_candidate, "log.md", root), root)),
        "has_raw": is_safe_path(root / "raw", root, directory=True),
        "has_schema": any(
            is_safe_path(root / f, root) or (wiki_candidate_safe and is_safe_path(wiki_candidate / f, root))
            for f in ["CLAUDE.md", "AGENTS.md"]
        ),
    }

    # Find the wiki root — could be the directory itself or a safe wiki/ subdirectory
    wiki_root = wiki_candidate if wiki_candidate_safe else root

    # Count only regular Markdown files whose resolved paths remain inside the wiki root
    md_files = [p for p in iter_markdown_files(wiki_root) if is_safe_path(p, wiki_root)]
    signals["md_count"] = len(md_files)
    signals["wiki_root"] = str(wiki_root)

    # Primary signal: has index.md + meaningful number of markdown files
    if signals["has_index"] and signals["md_count"] >= 3:
        signals["detected"] = True
        signals["format"] = "karpathy"
    else:
        signals["detected"] = False
        signals["format"] = "unknown"

    return signals


# ---------------------------------------------------------------------------
# Markdown extraction helpers
# ---------------------------------------------------------------------------

def extract_frontmatter(text: str) -> dict:
    """Extract YAML frontmatter as a simple key-value dict."""
    m = FRONTMATTER_RE.match(text)
    if not m:
        return {}
    fm = {}
    for line in m.group(1).split("\n"):
        if ":" in line:
            key, _, val = line.partition(":")
            fm[key.strip()] = val.strip().strip('"').strip("'")
    return fm


def mask_markdown_nonsemantic(text: str) -> str:
    """Mask fenced/inline code and HTML comments while preserving offsets and newlines."""
    chars = list(text)

    def mask_range(start: int, end: int) -> None:
        for index in range(start, end):
            if chars[index] not in "\r\n":
                chars[index] = " "

    offset = 0
    in_fence = False
    fence_char = ""
    fence_length = 0
    in_comment = False

    for line in text.splitlines(keepends=True):
        content = line.rstrip("\r\n")

        if in_fence:
            closing = re.match(
                rf"^ {{0,3}}{re.escape(fence_char)}{{{fence_length},}}[ \t]*$",
                content,
            )
            mask_range(offset, offset + len(content))
            if closing:
                in_fence = False
                fence_char = ""
                fence_length = 0
            offset += len(line)
            continue

        if not in_comment:
            opening = re.match(r"^ {0,3}(\x60{3,}|~{3,})", content)
            if opening:
                fence_char = opening.group(1)[0]
                fence_length = len(opening.group(1))
                in_fence = True
                mask_range(offset, offset + len(content))
                offset += len(line)
                continue

        cursor = 0
        while cursor < len(content):
            if in_comment:
                close = content.find("-->", cursor)
                if close < 0:
                    mask_range(offset + cursor, offset + len(content))
                    cursor = len(content)
                else:
                    mask_range(offset + cursor, offset + close + 3)
                    cursor = close + 3
                    in_comment = False
                continue

            if content.startswith("<!--", cursor):
                close = content.find("-->", cursor + 4)
                if close < 0:
                    mask_range(offset + cursor, offset + len(content))
                    in_comment = True
                    cursor = len(content)
                else:
                    mask_range(offset + cursor, offset + close + 3)
                    cursor = close + 3
                continue

            if content[cursor] == "\x60":
                run_end = cursor
                while run_end < len(content) and content[run_end] == "\x60":
                    run_end += 1
                run_length = run_end - cursor
                marker = "\x60" * run_length
                search = run_end
                closing_start = -1
                while search < len(content):
                    candidate = content.find(marker, search)
                    if candidate < 0:
                        break
                    before = candidate > 0 and content[candidate - 1] == "\x60"
                    after_index = candidate + run_length
                    after = after_index < len(content) and content[after_index] == "\x60"
                    if not before and not after:
                        closing_start = candidate
                        break
                    search = candidate + run_length
                if closing_start >= 0:
                    mask_range(offset + cursor, offset + closing_start + run_length)
                    cursor = closing_start + run_length
                else:
                    cursor = run_end
                continue

            cursor += 1

        offset += len(line)

    return "".join(chars)


def extract_wikilinks(text: str) -> list[dict]:
    """Extract visible [[target]] links, excluding code and HTML comments."""
    masked = mask_markdown_nonsemantic(text)
    links = []
    for match in WIKILINK_RE.finditer(masked):
        target = text[match.start(1):match.end(1)].strip()
        display = (
            text[match.start(2):match.end(2)].strip()
            if match.group(2)
            else None
        )
        links.append({"target": target, "display": display})
    return links


def extract_headings(text: str) -> list[dict]:
    """Extract visible Markdown headings, excluding code and HTML comments."""
    masked = mask_markdown_nonsemantic(text)
    return [
        {
            "level": len(match.group(1)),
            "text": text[match.start(2):match.end(2)].strip(),
        }
        for match in HEADING_RE.finditer(masked)
    ]


def extract_code_blocks(text: str) -> list[str]:
    """Extract languages from fenced code blocks."""
    return [m.group(1) for m in CODE_BLOCK_RE.finditer(text) if m.group(1)]


def extract_first_paragraph(text: str) -> str:
    """Extract the first non-empty paragraph after frontmatter and H1."""
    # Strip frontmatter
    stripped = FRONTMATTER_RE.sub("", text).strip()
    if not stripped:
        return ""
    lines = stripped.split("\n")

    def _collect_paragraph(start_lines: list[str]) -> str:
        """Collect the first paragraph from the given lines."""
        para: list[str] = []
        for s_raw in start_lines:
            s = s_raw.strip()
            if not s and not para:
                continue  # Skip leading blank lines
            if not s and para:
                break  # End of paragraph
            if s.startswith(">"):
                continue  # Skip blockquotes
            if re.match(r"^[-*_]{3,}\s*$", s):
                continue  # Skip horizontal rules
            if s.startswith("#"):
                if para:
                    break  # End paragraph at next heading
                continue  # Skip headings before paragraph
            para.append(s)
        return " ".join(para)

    # Try: find first paragraph after H1
    for i, line in enumerate(lines):
        if line.strip().startswith("# "):
            result = _collect_paragraph(lines[i + 1:])
            if result:
                if len(result) > 200:
                    return result[:197] + "..."
                return result

    # Fallback: no H1 found, take first paragraph from start
    result = _collect_paragraph(lines)
    if len(result) > 200:
        result = result[:197] + "..."
    return result or ""


def extract_h1(text: str) -> str:
    """Extract the first H1 heading."""
    for heading in extract_headings(text):
        if heading["level"] == 1:
            # Strip trailing wiki-style decorations like " — subtitle"
            return heading["text"]
    return ""


# ---------------------------------------------------------------------------
# Index.md parsing — categories come from section headings
# ---------------------------------------------------------------------------

def parse_index(index_path: Path, root: Path | None = None) -> list[dict]:
    """Parse index.md to extract categories from ## headings and their wikilinks."""
    if not is_safe_path(index_path, root or index_path.parent):
        return []
    text = index_path.read_text(encoding="utf-8", errors="replace")
    categories = []
    current_category = None
    masked_text = mask_markdown_nonsemantic(text)

    for original_line, masked_line in zip(text.splitlines(), masked_text.splitlines()):
        # Detect only visible ## section headings, not examples in code/comments.
        sec_match = re.match(r"^##\s+(.+)$", masked_line)
        if sec_match:
            current_category = {
                "name": original_line[sec_match.start(1):sec_match.end(1)].strip(),
                "articles": [],
            }
            categories.append(current_category)
            continue

        if current_category:
            for match in WIKILINK_RE.finditer(masked_line):
                current_category["articles"].append(
                    original_line[match.start(1):match.end(1)].strip()
                )

    return categories


# ---------------------------------------------------------------------------
# Log.md parsing — extract operation timeline
# ---------------------------------------------------------------------------

def parse_log(log_path: Path, root: Path | None = None) -> list[dict]:
    """Parse log.md to extract chronological entries."""
    if not is_safe_path(log_path, root or log_path.parent):
        return []
    text = log_path.read_text(encoding="utf-8", errors="replace")
    entries = []
    log_entry_re = re.compile(
        r"^##\s+\[(\d{4}-\d{2}-\d{2})\]\s+(\w+)\s*\|\s*(.+)$", re.MULTILINE
    )
    for m in log_entry_re.finditer(text):
        entries.append({
            "date": m.group(1),
            "operation": m.group(2),
            "title": m.group(3).strip(),
        })
    return entries


# ---------------------------------------------------------------------------
# Main pipeline
# ---------------------------------------------------------------------------

def build_name_to_stem_map(wiki_root: Path) -> dict[str, str]:
    """Build exact and unambiguous case-insensitive wikilink lookup keys."""
    name_map: dict[str, str] = {}
    full_path_candidates: dict[str, set[str]] = {}
    basename_candidates: dict[str, set[str]] = {}

    for md_file in sorted(iter_markdown_files(wiki_root), key=lambda path: path.as_posix()):
        if not is_safe_path(md_file, wiki_root):
            continue
        rel = md_file.relative_to(wiki_root)
        stem = rel.with_suffix("").as_posix()
        basename = md_file.stem

        # Exact-prefixed keys preserve case-sensitive lookup without colliding
        # with the normalized keys used by existing callers.
        name_map[f"@exact:{stem}"] = stem
        full_path_candidates.setdefault(stem.casefold(), set()).add(stem)
        basename_candidates.setdefault(basename.casefold(), set()).add(stem)

    for key, candidates in full_path_candidates.items():
        if len(candidates) == 1:
            name_map[key] = next(iter(candidates))

    for key, candidates in basename_candidates.items():
        if len(candidates) == 1 and key not in name_map:
            name_map[key] = next(iter(candidates))

    return name_map


def resolve_wikilink(
    target: str,
    name_map: dict[str, str],
    node_ids: set[str] | None = None,
    root_prefix: str | None = None,
) -> str | None:
    """Resolve exact-case links first, then unambiguous case-insensitive links."""
    raw_key = target.strip()
    if raw_key.startswith("-"):
        return None

    exact_keys = [raw_key]
    if root_prefix and raw_key.casefold().startswith(root_prefix.casefold() + "/"):
        exact_keys.append(raw_key[len(root_prefix) + 1:])

    def resolve(stem: str | None) -> str | None:
        if not stem:
            return None
        candidate = f"article:{stem}"
        if node_ids is not None and candidate not in node_ids:
            return None
        return candidate

    for key in exact_keys:
        resolved = resolve(name_map.get(f"@exact:{key}"))
        if resolved:
            return resolved

    normalized_keys = [key.casefold() for key in exact_keys]
    for key in normalized_keys:
        resolved = resolve(name_map.get(key))
        if resolved:
            return resolved

    # Resolve suffixes only when exactly one article matches. Ignore exact
    # lookup keys here; their stems are already represented by normalized keys
    # unless a case collision made that lookup intentionally ambiguous.
    for key in normalized_keys:
        candidates = {
            stored_stem
            for stored_key, stored_stem in name_map.items()
            if not stored_key.startswith("@exact:") and stored_key.endswith("/" + key)
        }
        if len(candidates) == 1:
            resolved = resolve(next(iter(candidates)))
            if resolved:
                return resolved
    return None

def parse_wiki(root: Path) -> dict:
    """Parse a Karpathy-pattern wiki and produce the scan manifest."""
    detection = detect_format(root)
    if not detection["detected"]:
        print(json.dumps({"error": "Not a Karpathy-pattern wiki", "detection": detection}),
              file=sys.stderr)
        sys.exit(1)

    wiki_root = Path(detection["wiki_root"])
    raw_root = root / "raw"

    # Build name resolution map
    name_map = build_name_to_stem_map(wiki_root)

    # Find index.md and log.md (case-insensitively — Index.md/Log.md are a
    # reasonable convention on case-sensitive filesystems)
    index_path = find_markdown_case_insensitive(wiki_root, "index.md", root)
    if not is_safe_path(index_path, root):
        index_path = find_markdown_case_insensitive(root, "index.md", root)
    log_path = find_markdown_case_insensitive(wiki_root, "log.md", root)
    if not is_safe_path(log_path, root):
        log_path = find_markdown_case_insensitive(root, "log.md", root)

    # Parse index for categories
    categories = parse_index(index_path, root)
    log_entries = parse_log(log_path, root)

    # Article ids are relative to wiki_root, but a root index.md commonly
    # links with the article-root prefix included ([[wiki/concepts/Index]]).
    # Register/resolve such targets both as written and prefix-stripped.
    root_prefix = wiki_root.name.lower() if wiki_root != root else None

    # Resolve full paths first; ambiguous basenames are deliberately ignored.
    category_path_lookup, category_basename_lookup = build_category_lookup(categories, wiki_root, root_prefix)

    # --- Pre-compute article IDs (for edge resolution validation) ---
    # Only skip infra files at the wiki root level, not in subdirectories
    # (e.g., wiki/index.md is infra, but wiki/concepts/index.md is content)
    article_ids: set[str] = set()
    for md_file in sorted(iter_markdown_files(wiki_root)):
        if not is_safe_path(md_file, wiki_root):
            continue
        rel = md_file.relative_to(wiki_root)
        stem = rel.with_suffix("").as_posix()
        # Only filter infra files at root level (no parent directory)
        if rel.parent == Path(".") and rel.name.lower() in INFRA_FILES:
            continue
        article_ids.add(f"article:{stem}")

    # --- Build article nodes ---
    nodes = []
    edges = []
    warnings = []
    stats = {"articles": 0, "sources": 0, "topics": 0, "wikilinks": 0, "unresolved": 0}

    for md_file in sorted(iter_markdown_files(wiki_root)):
        if not is_safe_path(md_file, wiki_root):
            continue
        rel = md_file.relative_to(wiki_root)
        stem = rel.with_suffix("").as_posix()
        basename = md_file.stem

        # Skip infrastructure files only at wiki root level
        if rel.parent == Path(".") and rel.name.lower() in INFRA_FILES:
            continue

        text = md_file.read_text(encoding="utf-8", errors="replace")
        h1 = extract_h1(text)
        frontmatter = extract_frontmatter(text)
        wikilinks = extract_wikilinks(text)
        headings = extract_headings(text)
        code_langs = extract_code_blocks(text)
        summary = extract_first_paragraph(text)
        line_count = text.count("\n") + 1
        word_count = len(text.split())

        category_names = resolve_article_categories(stem, basename, category_path_lookup, category_basename_lookup)
        category = category_names[0] if len(category_names) == 1 else ""

        # Derive tags (deduplicated)
        tag_set: set[str] = set()
        tag_set.update(name.lower() for name in category_names)
        if rel.parent != Path("."):
            tag_set.add(rel.parent.as_posix())
        fm_tags = frontmatter.get("tags", "")
        if fm_tags:
            tag_set.update(t.strip() for t in fm_tags.split(",") if t.strip())
        tags = sorted(tag_set)

        # Complexity from wikilink density
        wl_count = len(wikilinks)
        if wl_count > 15:
            complexity = "complex"
        elif wl_count > 5:
            complexity = "moderate"
        else:
            complexity = "simple"

        node_id = f"article:{stem}"
        nodes.append({
            "id": node_id,
            "type": "article",
            "name": h1 or basename,
            "filePath": rel.as_posix(),
            "summary": summary or f"Wiki article: {h1 or basename}",
            "tags": tags,
            "complexity": complexity,
            "knowledgeMeta": {
                "wikilinks": [wl["target"] for wl in wikilinks],
                **({"category": category} if category else {}),
                **({"categories": category_names} if category_names else {}),
                "content": text[:3000],  # First 3000 chars for LLM analysis
            },
        })
        stats["articles"] += 1
        stats["wikilinks"] += wl_count

        # Build edges from wikilinks (resolve against known article IDs)
        for wl in wikilinks:
            target_id = resolve_wikilink(wl["target"], name_map, article_ids, root_prefix)
            if target_id and target_id != node_id:
                edges.append({
                    "source": node_id,
                    "target": target_id,
                    "type": "related",
                    "direction": "forward",
                    "weight": 0.7,
                })
            elif not target_id:
                warnings.append(f"Unresolved wikilink: [[{wl['target']}]] in {rel}")
                stats["unresolved"] += 1

    # --- Build topic nodes from index.md categories ---
    for cat in categories:
        topic_id = f"topic:{cat['name'].lower().replace(' ', '-')}"
        nodes.append({
            "id": topic_id,
            "type": "topic",
            "name": cat["name"],
            "summary": f"Category from index: {cat['name']} ({len(cat['articles'])} articles)",
            "tags": ["category"],
            "complexity": "simple",
        })
        stats["topics"] += 1

        # categorized_under edges (only resolve to known article nodes)
        for article_target in cat["articles"]:
            article_id = resolve_wikilink(article_target, name_map, article_ids, root_prefix)
            if article_id:
                edges.append({
                    "source": article_id,
                    "target": topic_id,
                    "type": "categorized_under",
                    "direction": "forward",
                    "weight": 0.6,
                })

    # --- Build source nodes from raw/ ---
    if is_safe_path(raw_root, root, directory=True):
        for raw_file in sorted(raw_root.rglob("*")):
            if is_safe_path(raw_file, raw_root) and not raw_file.name.startswith("."):
                rel_raw = raw_file.relative_to(root)
                ext = raw_file.suffix.lower()
                size_kb = raw_file.stat().st_size / 1024
                source_id = f"source:{raw_file.relative_to(raw_root).with_suffix('').as_posix()}"
                nodes.append({
                    "id": source_id,
                    "type": "source",
                    "name": raw_file.name,
                    "filePath": rel_raw.as_posix(),
                    "summary": f"Raw source ({ext or 'unknown'}, {size_kb:.0f} KB)",
                    "tags": ["raw", ext.lstrip(".") or "unknown"],
                    "complexity": "simple",
                })
                stats["sources"] += 1

    # --- Compute backlinks ---
    backlink_map: dict[str, list[str]] = {}
    for edge in edges:
        if edge["type"] == "related":
            target = edge["target"]
            source = edge["source"]
            backlink_map.setdefault(target, []).append(source)
    for node in nodes:
        if node["type"] == "article" and "knowledgeMeta" in node:
            bl = backlink_map.get(node["id"], [])
            node["knowledgeMeta"]["backlinks"] = bl

    # --- Deduplicate edges ---
    seen_edges: set[tuple[str, str, str]] = set()
    deduped_edges = []
    for edge in edges:
        key = (edge["source"], edge["target"], edge["type"])
        if key not in seen_edges:
            seen_edges.add(key)
            deduped_edges.append(edge)

    return {
        "format": "karpathy",
        "stats": stats,
        "categories": [{"name": c["name"], "count": len(c["articles"])} for c in categories],
        "logEntries": len(log_entries),
        "nodes": nodes,
        "edges": deduped_edges,
        "warnings": warnings[:50],  # Cap warnings
    }


def main():
    if len(sys.argv) < 2:
        print("Usage: parse-knowledge-base.py <wiki-directory>", file=sys.stderr)
        sys.exit(1)

    root = Path(sys.argv[1]).resolve()
    if not root.is_dir():
        print(f"Error: {root} is not a directory", file=sys.stderr)
        sys.exit(1)

    manifest = parse_wiki(root)

    # Write output
    out_dir = resolve_ua_path(root, "intermediate")
    out_dir.mkdir(parents=True, exist_ok=True)
    out_dir = resolve_ua_path(root, "intermediate")
    out_path = resolve_ua_path(root, "intermediate", "scan-manifest.json")
    out_path.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    removed_batches = clear_analysis_batches(out_dir)
    if removed_batches:
        print(f"[parse] Removed {removed_batches} stale analysis batch(es) from the previous scan.", file=sys.stderr)

    # Report to stderr
    s = manifest["stats"]
    print(f"[parse] Karpathy wiki: {s['articles']} articles, {s['sources']} sources, "
          f"{s['topics']} topics, {s['wikilinks']} wikilinks "
          f"({s['unresolved']} unresolved)", file=sys.stderr)
    print(f"[parse] Output: {out_path}", file=sys.stderr)


if __name__ == "__main__":
    main()
