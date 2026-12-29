#!/usr/bin/env python3
"""
test_parse_knowledge_base.py — Tests for title-case infra file detection and
article-root-prefixed wiki links in the Karpathy wiki parser (issue #342).

Run from the repo root:
    python -m unittest tests.skill.knowledge.test_parse_knowledge_base -v
"""

from __future__ import annotations

import importlib.util
import json
import shutil
import sys
import tempfile
import unittest
from pathlib import Path, PureWindowsPath
from typing import Any

from tests.skill.symlink_utils import symlink_or_skip


# ── Module loaders ────────────────────────────────────────────────────────
# The scripts have hyphens in their names, so we cannot `import` them
# directly. Load them via importlib so we can call module-level helpers.

_HERE = Path(__file__).resolve().parent
_REPO_ROOT = _HERE.parent.parent.parent
_SKILL_DIR = _REPO_ROOT / "skills" / "understand-knowledge"


def _load(script: str, alias: str) -> Any:
    spec = importlib.util.spec_from_file_location(alias, _SKILL_DIR / script)
    if spec is None or spec.loader is None:
        raise RuntimeError(f"Could not load {script}")
    module = importlib.util.module_from_spec(spec)
    sys.modules[alias] = module
    spec.loader.exec_module(module)
    return module


pkb = _load("parse-knowledge-base.py", "parse_knowledge_base")
mkg = _load("merge-knowledge-graph.py", "merge_knowledge_graph")


def _fs_is_case_sensitive(tmp: Path) -> bool:
    probe = tmp / "CaseProbe.md"
    probe.write_text("x", encoding="utf-8")
    try:
        return not (tmp / "caseprobe.md").is_file()
    finally:
        probe.unlink()


class TestFindMarkdownCaseInsensitive(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = Path(tempfile.mkdtemp(prefix="ua-pkb-"))

    def tearDown(self) -> None:
        shutil.rmtree(self.tmp, ignore_errors=True)

    def test_title_case_file_is_found(self) -> None:
        (self.tmp / "Index.md").write_text("# Wiki", encoding="utf-8")
        found = pkb.find_markdown_case_insensitive(self.tmp, "index.md")
        self.assertTrue(found.is_file())
        self.assertEqual(found.name.lower(), "index.md")

    def test_exact_lowercase_wins_when_both_exist(self) -> None:
        if not _fs_is_case_sensitive(self.tmp):
            self.skipTest("filesystem is case-insensitive; both casings collide")
        (self.tmp / "Index.md").write_text("# Title", encoding="utf-8")
        (self.tmp / "index.md").write_text("# lower", encoding="utf-8")
        found = pkb.find_markdown_case_insensitive(self.tmp, "index.md")
        self.assertEqual(found.name, "index.md")

    def test_missing_parent_returns_candidate(self) -> None:
        found = pkb.find_markdown_case_insensitive(self.tmp / "nope", "index.md")
        self.assertFalse(found.is_file())

    def test_merge_script_helper_matches(self) -> None:
        (self.tmp / "Index.md").write_text("# Wiki", encoding="utf-8")
        found = mkg._find_markdown_case_insensitive(self.tmp, "index.md")
        self.assertTrue(found.is_file())


class TestUaDataPathBoundaries(unittest.TestCase):
    def setUp(self) -> None:
        self.root = Path(tempfile.mkdtemp(prefix="ua-knowledge-root-")).resolve()
        self.external = Path(tempfile.mkdtemp(prefix="ua-knowledge-external-")).resolve()

    def tearDown(self) -> None:
        shutil.rmtree(self.root, ignore_errors=True)
        shutil.rmtree(self.external, ignore_errors=True)

    def test_resolvers_reject_external_data_directory_links(self) -> None:
        for name in (".ua", ".understand-anything"):
            link = self.root / name
            symlink_or_skip(self, self.external, link, target_is_directory=True)
            with self.subTest(name=name):
                for module in (pkb, mkg):
                    with self.assertRaisesRegex(ValueError, "symbolic links are not allowed"):
                        module.resolve_ua_dir(self.root)
            link.unlink()

    def test_resolvers_reject_external_intermediate_links(self) -> None:
        data_dir = self.root / ".ua"
        data_dir.mkdir()
        intermediate_link = data_dir / "intermediate"
        symlink_or_skip(self, self.external, intermediate_link, target_is_directory=True)
        for module in (pkb, mkg):
            with self.subTest(module=module.__name__):
                with self.assertRaisesRegex(ValueError, "symbolic links are not allowed"):
                    module.resolve_ua_path(self.root, "intermediate", "scan-manifest.json")


class TestTitleCaseWiki(unittest.TestCase):
    """A wiki using Index.md / Log.md must parse the same as index.md / log.md."""

    def setUp(self) -> None:
        self.tmp = Path(tempfile.mkdtemp(prefix="ua-pkb-wiki-"))
        wiki = self.tmp / "wiki"
        (wiki / "concepts").mkdir(parents=True)
        (wiki / "projects").mkdir(parents=True)
        (wiki / "Index.md").write_text(
            "# Hermes\n\n## Concepts\n\n- [[wiki/concepts/Index]]\n\n"
            "## Projects\n\n- [[wiki/projects/Personal Wiki Second Brain]]\n",
            encoding="utf-8",
        )
        (wiki / "Log.md").write_text(
            "# Log\n\n## [2026-05-01] CREATE | Seeded wiki\n", encoding="utf-8"
        )
        (wiki / "concepts" / "Index.md").write_text(
            "# Concepts Index\n\nOverview of concepts.\n", encoding="utf-8"
        )
        (wiki / "projects" / "Personal Wiki Second Brain.md").write_text(
            "# Personal Wiki Second Brain\n\nPilot project.\n", encoding="utf-8"
        )

    def tearDown(self) -> None:
        shutil.rmtree(self.tmp, ignore_errors=True)

    def test_detect_format_sees_title_case_infra(self) -> None:
        signals = pkb.detect_format(self.tmp)
        self.assertTrue(signals["has_index"])
        self.assertTrue(signals["has_log"])
        self.assertTrue(signals["detected"])

    def test_title_case_root_infra_is_not_an_article(self) -> None:
        manifest = pkb.parse_wiki(self.tmp)
        article_ids = {n["id"] for n in manifest["nodes"] if n["type"] == "article"}
        self.assertNotIn("article:Index", article_ids)
        self.assertNotIn("article:Log", article_ids)
        # Nested Index.md IS content
        self.assertIn("article:concepts/Index", article_ids)

    def test_root_prefixed_category_links_resolve(self) -> None:
        """[[wiki/concepts/Index]] must map to article:concepts/Index when
        wiki/ is the detected article root (the #342 pilot saw every node
        land in "Other" because this lookup missed)."""
        manifest = pkb.parse_wiki(self.tmp)
        cat_edges = {
            (e["source"], e["target"])
            for e in manifest["edges"]
            if e["type"] == "categorized_under"
        }
        self.assertIn(("article:concepts/Index", "topic:concepts"), cat_edges)
        self.assertIn(
            ("article:projects/Personal Wiki Second Brain", "topic:projects"),
            cat_edges,
        )
        by_id = {n["id"]: n for n in manifest["nodes"]}
        self.assertEqual(
            by_id["article:concepts/Index"]["knowledgeMeta"].get("category"),
            "Concepts",
        )

    def test_links_outside_article_root_stay_unresolved(self) -> None:
        """maps/*, SCHEMA etc. must not be forced into article layers."""
        wiki = self.tmp / "wiki"
        (wiki / "concepts" / "Index.md").write_text(
            "# Concepts Index\n\nSee [[maps/overview]] and [[SCHEMA]].\n",
            encoding="utf-8",
        )
        manifest = pkb.parse_wiki(self.tmp)
        related = {
            e["target"] for e in manifest["edges"] if e["source"] == "article:concepts/Index"
        }
        self.assertNotIn("article:maps/overview", related)
        self.assertTrue(any("maps/overview" in w for w in manifest["warnings"]))


class TestLowercaseWikiStillWorks(unittest.TestCase):
    """Regression guard: the original all-lowercase layout keeps parsing."""

    def setUp(self) -> None:
        self.tmp = Path(tempfile.mkdtemp(prefix="ua-pkb-lower-"))
        (self.tmp / "concepts").mkdir(parents=True)
        (self.tmp / "index.md").write_text(
            "# Wiki\n\n## Concepts\n\n- [[concepts/attention]]\n", encoding="utf-8"
        )
        (self.tmp / "log.md").write_text("# Log\n", encoding="utf-8")
        (self.tmp / "concepts" / "attention.md").write_text(
            "# Attention\n\nAll you need.\n", encoding="utf-8"
        )
        (self.tmp / "concepts" / "transformer.md").write_text(
            "# Transformer\n\nSee [[attention]].\n", encoding="utf-8"
        )

    def tearDown(self) -> None:
        shutil.rmtree(self.tmp, ignore_errors=True)

    def test_lowercase_layout_parses_with_categories_and_edges(self) -> None:
        signals = pkb.detect_format(self.tmp)
        self.assertTrue(signals["detected"])
        manifest = pkb.parse_wiki(self.tmp)
        by_id = {n["id"]: n for n in manifest["nodes"]}
        self.assertIn("article:concepts/attention", by_id)
        self.assertEqual(
            by_id["article:concepts/attention"]["knowledgeMeta"].get("category"),
            "Concepts",
        )
        edge_keys = {(e["source"], e["target"], e["type"]) for e in manifest["edges"]}
        self.assertIn(
            ("article:concepts/transformer", "article:concepts/attention", "related"),
            edge_keys,
        )


class TestSymlinkBoundaries(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = Path(tempfile.mkdtemp(prefix="ua-pkb-symlink-"))
        self.wiki = self.tmp / "wiki"
        self.wiki.mkdir()
        (self.wiki / "index.md").write_text("# Wiki\n\n## Articles\n", encoding="utf-8")
        (self.wiki / "log.md").write_text("# Log\n", encoding="utf-8")
        (self.wiki / "normal.md").write_text("# Normal\n\nAllowed article.\n", encoding="utf-8")
        self.external = self.tmp.parent / f"{self.tmp.name}-external.md"
        self.external.write_text("# Secret\n\nExternal content.\n", encoding="utf-8")

    def tearDown(self) -> None:
        shutil.rmtree(self.tmp, ignore_errors=True)
        self.external.unlink(missing_ok=True)

    def test_external_markdown_symlink_is_not_indexed_or_read(self) -> None:
        symlink_or_skip(self, self.external, self.wiki / "secret.md")
        manifest = pkb.parse_wiki(self.tmp)
        article_ids = {node["id"] for node in manifest["nodes"] if node["type"] == "article"}
        self.assertIn("article:normal", article_ids)
        self.assertNotIn("article:secret", article_ids)
        self.assertNotIn("External content.", str(manifest))

    def test_external_raw_symlink_is_not_added_as_source(self) -> None:
        raw = self.tmp / "raw"
        raw.mkdir()
        symlink_or_skip(self, self.external, raw / "secret.md")
        manifest = pkb.parse_wiki(self.tmp)
        source_paths = {node.get("filePath") for node in manifest["nodes"] if node["type"] == "source"}
        self.assertNotIn("raw/secret.md", source_paths)

    def test_external_wiki_directory_symlink_is_not_selected(self) -> None:
        external_dir = self.tmp.parent / f"{self.tmp.name}-external-wiki"
        external_dir.mkdir()
        try:
            (external_dir / "index.md").write_text("# External\n", encoding="utf-8")
            (external_dir / "one.md").write_text("# One\n", encoding="utf-8")
            (external_dir / "two.md").write_text("# Two\n", encoding="utf-8")
            shutil.rmtree(self.wiki)
            symlink_or_skip(self, external_dir, self.tmp / "wiki", target_is_directory=True)
            self.assertFalse(pkb.detect_format(self.tmp)["detected"])
        finally:
            shutil.rmtree(external_dir, ignore_errors=True)


class TestMarkdownSemanticExtraction(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = Path(tempfile.mkdtemp(prefix="ua-pkb-markdown-"))

    def tearDown(self) -> None:
        shutil.rmtree(self.tmp, ignore_errors=True)

    def test_wikilinks_ignore_fenced_inline_and_html_comment_content(self) -> None:
        text = (
            "Visible [[Keep]]\n"
            "```markdown\n[[Fenced]]\n## Hidden fence\n```\n"
            "~~~text\n[[Tilde]]\n## Hidden tilde\n~~~\n"
            "Inline `[[Inline]]` and `<!-- [[InlineComment]] -->` plus <!-- [[Comment]] -->\n"
        )
        self.assertEqual([item["target"] for item in pkb.extract_wikilinks(text)], ["Keep"])

    def test_headings_ignore_fenced_and_commented_content(self) -> None:
        text = (
            "# Visible\n"
            "```md\n## Hidden fence\n```\n"
            "<!--\n## Hidden comment\n-->\n"
            "## Also visible\n"
        )
        self.assertEqual(
            [(item["level"], item["text"]) for item in pkb.extract_headings(text)],
            [(1, "Visible"), (2, "Also visible")],
        )

    def test_index_ignores_fake_categories_and_links_in_examples(self) -> None:
        index = self.tmp / "index.md"
        index.write_text(
            "## Concepts\n- [[Real Page]]\n"
            "```markdown\n## Fake category\n- [[Fake Page]]\n```\n"
            "`[[Inline Page]]`\n<!-- ## Hidden comment\n[[Comment Page]] -->\n",
            encoding="utf-8",
        )
        self.assertEqual(
            pkb.parse_index(index, self.tmp),
            [{"name": "Concepts", "articles": ["Real Page"]}],
        )

    def test_ambiguous_suffix_does_not_resolve_arbitrarily(self) -> None:
        name_map = {
            "concepts/index": "concepts/index",
            "projects/index": "projects/index",
        }
        node_ids = {"article:concepts/index", "article:projects/index"}
        self.assertIsNone(pkb.resolve_wikilink("Index", name_map, node_ids))
        self.assertEqual(
            pkb.resolve_wikilink("concepts/Index", name_map, node_ids),
            "article:concepts/index",
        )

    def test_case_distinct_full_paths_resolve_only_by_exact_case(self) -> None:
        if not _fs_is_case_sensitive(self.tmp):
            self.skipTest("filesystem is case-insensitive; case-distinct paths cannot coexist")
        wiki = self.tmp / "wiki"
        (wiki / "guides").mkdir(parents=True)
        (wiki / "guides" / "API.md").write_text("# Uppercase API\n", encoding="utf-8")
        (wiki / "guides" / "api.md").write_text("# Lowercase api\n", encoding="utf-8")

        name_map = pkb.build_name_to_stem_map(wiki)
        node_ids = {"article:guides/API", "article:guides/api"}
        self.assertEqual(
            pkb.resolve_wikilink("guides/API", name_map, node_ids),
            "article:guides/API",
        )
        self.assertEqual(
            pkb.resolve_wikilink("guides/api", name_map, node_ids),
            "article:guides/api",
        )
        self.assertIsNone(
            pkb.resolve_wikilink("GUIDES/Api", name_map, node_ids),
        )

    def test_raw_source_ids_and_file_paths_use_posix_separators(self) -> None:
        wiki = self.tmp / "wiki"
        wiki.mkdir()
        (wiki / "index.md").write_text("# Wiki\n\n## Sources\n", encoding="utf-8")
        (wiki / "log.md").write_text("# Log\n", encoding="utf-8")
        (wiki / "article.md").write_text("# Article\n\nBody.\n", encoding="utf-8")
        raw = self.tmp / "raw" / "references" / "security"
        raw.mkdir(parents=True)
        (raw / "policy.pdf").write_bytes(b"%PDF")
        manifest = pkb.parse_wiki(self.tmp)
        source = next(node for node in manifest["nodes"] if node["type"] == "source")
        article = next(node for node in manifest["nodes"] if node["type"] == "article")
        self.assertEqual(source["id"], "source:references/security/policy")
        self.assertEqual(source["filePath"], "raw/references/security/policy.pdf")
        self.assertEqual(article["filePath"], "article.md")

    def test_clear_analysis_batches_removes_only_previous_batch_files(self) -> None:
        intermediate = self.tmp / ".ua" / "intermediate"
        intermediate.mkdir(parents=True)
        (intermediate / "analysis-batch-1.json").write_text("{}", encoding="utf-8")
        (intermediate / "analysis-batch-old.json").write_text("{}", encoding="utf-8")
        (intermediate / "scan-manifest.json").write_text("{}", encoding="utf-8")
        (intermediate / "notes.txt").write_text("keep", encoding="utf-8")
        self.assertEqual(pkb.clear_analysis_batches(intermediate), 2)
        self.assertTrue((intermediate / "scan-manifest.json").is_file())
        self.assertTrue((intermediate / "notes.txt").is_file())
        self.assertEqual(list(intermediate.glob("analysis-batch-*.json")), [])

    def test_posix_relative_path_normalizes_windows_separators(self) -> None:
        self.assertEqual(
            pkb.posix_relative_path(
                PureWindowsPath(r"C:\wiki\raw\references\policy.pdf"),
                PureWindowsPath(r"C:\wiki"),
            ),
            "raw/references/policy.pdf",
        )


class TestAnalysisBatchValidation(unittest.TestCase):
    def test_sanitizes_invalid_entries_without_dropping_valid_siblings(self) -> None:
        batch = {
            "nodes": [
                {"id": "entity:customer", "type": "entity"},
                None,
                "invalid",
                {"type": "entity"},
            ],
            "edges": [
                {"source": "entity:customer", "target": "claim:uses", "type": "related"},
                None,
                42,
                {"source": "entity:customer"},
            ],
        }
        sanitized, dropped_nodes, dropped_edges = mkg.sanitize_analysis_batch(batch)
        self.assertEqual(sanitized["nodes"], [batch["nodes"][0]])
        self.assertEqual(sanitized["edges"], [batch["edges"][0]])
        self.assertEqual(dropped_nodes, 3)
        self.assertEqual(dropped_edges, 3)

    def test_rejects_non_object_roots_and_malformed_collections(self) -> None:
        self.assertFalse(mkg.is_valid_analysis_batch(None))
        self.assertFalse(mkg.is_valid_analysis_batch([]))
        self.assertFalse(mkg.is_valid_analysis_batch({"nodes": {}}))
        self.assertFalse(mkg.is_valid_analysis_batch({"nodes": [None]}))
        self.assertFalse(mkg.is_valid_analysis_batch({"nodes": [{}]}))
        self.assertFalse(mkg.is_valid_analysis_batch({"edges": "invalid"}))
        self.assertFalse(mkg.is_valid_analysis_batch({"edges": [{"source": "a"}]}))

    def test_accepts_empty_and_valid_batches(self) -> None:
        self.assertTrue(mkg.is_valid_analysis_batch({}))
        self.assertTrue(mkg.is_valid_analysis_batch({
            "nodes": [{"id": "entity:customer", "type": "entity"}],
            "edges": [{"source": "entity:customer", "target": "claim:uses", "type": "related"}],
        }))


class TestClaimIdentity(unittest.TestCase):
    def test_claim_ids_are_scoped_to_source_article_and_edges_are_remapped(self) -> None:
        root = Path(tempfile.mkdtemp(prefix="ua-claim-identity-")).resolve()
        try:
            intermediate = root / ".ua" / "intermediate"
            intermediate.mkdir(parents=True)
            article_one = "article:guides/one"
            article_two = "article:guides/two"
            manifest = {
                "nodes": [
                    {"id": article_one, "type": "article", "name": "Shared title", "summary": "", "tags": [], "complexity": "simple"},
                    {"id": article_two, "type": "article", "name": "Shared title", "summary": "", "tags": [], "complexity": "simple"},
                ],
                "edges": [],
                "categories": [],
            }
            (intermediate / "scan-manifest.json").write_text(
                json.dumps(manifest), encoding="utf-8"
            )
            batch = {
                "nodes": [
                    {
                        "id": "claim:shared-title:decision",
                        "sourceArticleId": article_one,
                        "type": "claim",
                        "name": "Decision",
                        "summary": "First article decision.",
                        "tags": ["claim"],
                        "complexity": "simple",
                    },
                    {
                        "id": "claim:shared-title:decision-2",
                        "sourceArticleId": article_two,
                        "type": "claim",
                        "name": "Decision",
                        "summary": "Second article decision.",
                        "tags": ["claim"],
                        "complexity": "simple",
                    },
                ],
                "edges": [
                    {"source": article_one, "target": "claim:shared-title:decision", "type": "related"},
                    {"source": article_two, "target": "claim:shared-title:decision-2", "type": "related"},
                ],
            }
            (intermediate / "analysis-batch-1.json").write_text(
                json.dumps(batch), encoding="utf-8"
            )

            graph = mkg.merge(root)
            claim_nodes = [node for node in graph["nodes"] if node["type"] == "claim"]
            claim_ids = {node["id"] for node in claim_nodes}
            expected_one = mkg.build_claim_id(article_one, "Decision")
            expected_two = mkg.build_claim_id(article_two, "Decision")
            self.assertEqual(claim_ids, {expected_one, expected_two})
            self.assertNotEqual(
                mkg.build_claim_id(article_one, "決定"),
                mkg.build_claim_id(article_one, "承認"),
            )
            self.assertTrue(all("sourceArticleId" not in node for node in claim_nodes))
            edge_targets = {edge["target"] for edge in graph["edges"]}
            self.assertEqual(edge_targets, {expected_one, expected_two})
        finally:
            shutil.rmtree(root, ignore_errors=True)


if __name__ == "__main__":
    unittest.main()


class TestCaseInsensitiveMarkdownEnumeration(unittest.TestCase):
    def test_uppercase_markdown_extensions_are_enumerated(self) -> None:
        with tempfile.TemporaryDirectory(prefix="ua-pkb-ext-") as directory:
            root = Path(directory)
            if not _fs_is_case_sensitive(root):
                self.skipTest("filesystem is case-insensitive; uppercase extensions cannot be distinguished")
            wiki = root / "wiki"
            wiki.mkdir()
            for name in ("Index.MD", "Log.MD", "Article.MD"):
                (wiki / name).write_text(f"# {name}", encoding="utf-8")
            self.assertEqual([p.name for p in pkb.iter_markdown_files(wiki)], ["Article.MD", "Index.MD", "Log.MD"])
            self.assertEqual(pkb.detect_format(root)["md_count"], 3)


class TestCategoryResolution(unittest.TestCase):
    def test_full_paths_win_and_ambiguous_basenames_are_not_guessed(self) -> None:
        with tempfile.TemporaryDirectory(prefix="ua-category-") as directory:
            wiki = Path(directory)
            (wiki / "decisions").mkdir()
            (wiki / "guides").mkdir()
            (wiki / "decisions" / "index.md").write_text("# Decisions", encoding="utf-8")
            (wiki / "guides" / "index.md").write_text("# Guides", encoding="utf-8")
            categories = [{"name": "Decisions", "articles": ["decisions/index"]}, {"name": "Guides", "articles": ["guides/index"]}, {"name": "Ambiguous", "articles": ["index"]}]
            path_lookup, basename_lookup = pkb.build_category_lookup(categories, wiki)
            self.assertEqual(pkb.resolve_article_categories("decisions/index", "index", path_lookup, basename_lookup), ["Decisions"])
            self.assertEqual(pkb.resolve_article_categories("guides/index", "index", path_lookup, basename_lookup), ["Guides"])
            self.assertEqual(basename_lookup, {})


class TestOrphanArticleResolution(unittest.TestCase):
    def test_duplicate_basenames_are_not_overwritten(self) -> None:
        nodes = {"article:decisions/index": {"type": "article"}, "article:guides/index": {"type": "article"}}
        self.assertEqual(mkg.build_unambiguous_article_lookup(nodes), {})

    def test_substring_matches_do_not_assign_unrelated_orphans(self) -> None:
        nodes = {"article:api": {"type": "article", "name": "API guide", "knowledgeMeta": {"content": "HTTP"}}, "entity:rapid": {"type": "entity", "name": "Rapid"}}
        lookup = mkg.build_unambiguous_article_lookup(nodes)
        self.assertIsNone(mkg.match_orphan_article("rapid", nodes["entity:rapid"], nodes, lookup))

    def test_unique_delimiter_bounded_suffix_can_resolve(self) -> None:
        nodes = {"article:guides/segment-brain": {"type": "article", "name": "Brain segment"}, "entity:brain": {"type": "entity", "name": "Brain"}}
        lookup = mkg.build_unambiguous_article_lookup(nodes)
        self.assertEqual(mkg.match_orphan_article("brain", nodes["entity:brain"], nodes, lookup), "article:guides/segment-brain")