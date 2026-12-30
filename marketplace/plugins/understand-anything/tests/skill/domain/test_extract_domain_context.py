#!/usr/bin/env python3
"""Regression tests for symlink boundaries in domain metadata extraction."""

from __future__ import annotations

import importlib.util
import shutil
import sys
import tempfile
import unittest
from pathlib import Path, PureWindowsPath
from typing import Any

from tests.skill.symlink_utils import symlink_or_skip

_HERE = Path(__file__).resolve().parent
_REPO_ROOT = _HERE.parent.parent.parent
_SCRIPT = _REPO_ROOT / "skills" / "understand-domain" / "extract-domain-context.py"


def _load() -> Any:
    spec = importlib.util.spec_from_file_location("extract_domain_context", _SCRIPT)
    if spec is None or spec.loader is None:
        raise RuntimeError("Could not load extract-domain-context.py")
    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    return module


edc = _load()


class TestMetadataSymlinkBoundaries(unittest.TestCase):
    def setUp(self) -> None:
        self.root = Path(tempfile.mkdtemp(prefix="ua-domain-symlink-")).resolve()
        self.external = self.root.parent / f"{self.root.name}-external.txt"
        self.external.write_text("PRIVATE OUTSIDE CONTENT", encoding="utf-8")

    def tearDown(self) -> None:
        shutil.rmtree(self.root, ignore_errors=True)
        self.external.unlink(missing_ok=True)

    def test_metadata_symlink_to_external_file_is_ignored(self) -> None:
        symlink_or_skip(self, self.external, self.root / "README.md")
        metadata = edc.extract_metadata(self.root)
        self.assertNotIn("README.md", metadata)
        self.assertNotIn("PRIVATE OUTSIDE CONTENT", str(metadata))

    def test_resolve_ua_dir_rejects_external_data_directory_links(self) -> None:
        external = Path(tempfile.mkdtemp(prefix="ua-domain-external-")).resolve()
        try:
            for name in (".ua", ".understand-anything"):
                link = self.root / name
                symlink_or_skip(self, external, link, target_is_directory=True)
                with self.subTest(name=name):
                    with self.assertRaisesRegex(ValueError, "symbolic links are not allowed"):
                        edc.resolve_ua_dir(self.root)
                link.unlink()
        finally:
            shutil.rmtree(external, ignore_errors=True)

    def test_resolve_ua_path_rejects_embedded_parent_segments(self) -> None:
        with self.assertRaisesRegex(ValueError, "invalid relative path"):
            edc.resolve_ua_path(self.root, "intermediate/../outside.json")

    def test_resolve_ua_path_rejects_linked_intermediate_directory(self) -> None:
        data_dir = self.root / ".ua"
        data_dir.mkdir()
        external = Path(tempfile.mkdtemp(prefix="ua-domain-intermediate-")).resolve()
        try:
            symlink_or_skip(
                self, external, data_dir / "intermediate", target_is_directory=True
            )
            with self.assertRaisesRegex(ValueError, "symbolic links are not allowed"):
                edc.resolve_ua_path(self.root, "intermediate", "domain-context.json")
        finally:
            shutil.rmtree(external, ignore_errors=True)

    def test_regular_metadata_file_inside_project_is_read(self) -> None:
        (self.root / "README.md").write_text("Project README", encoding="utf-8")
        metadata = edc.extract_metadata(self.root)
        self.assertEqual(metadata["README.md"], "Project README")

    def test_package_json_with_non_object_root_or_fields_does_not_abort_metadata(self) -> None:
        (self.root / "README.md").write_text("Readable project metadata", encoding="utf-8")
        cases = [
            "[]",
            "null",
            '"text"',
            '{"scripts": [], "dependencies": null, "devDependencies": "invalid"}',
        ]
        for content in cases:
            with self.subTest(content=content):
                (self.root / "package.json").write_text(content, encoding="utf-8")
                metadata = edc.extract_metadata(self.root)
                self.assertEqual(metadata["README.md"], "Readable project metadata")
                self.assertIn("package.json", metadata)
                if content.startswith("{"):
                    self.assertEqual(metadata["package.json"]["scripts"], [])
                    self.assertEqual(metadata["package.json"]["dependencies"], [])
                    self.assertEqual(metadata["package.json"]["devDependencies"], [])

    def test_gitignore_symlink_to_external_file_is_ignored(self) -> None:
        symlink_or_skip(self, self.external, self.root / ".gitignore")
        self.assertEqual(edc.parse_gitignore(self.root), [])


class TestPortablePathSerialization(unittest.TestCase):
    def test_posix_relative_path_normalizes_windows_separators(self) -> None:
        self.assertEqual(
            edc.posix_relative_path(
                PureWindowsPath(r"C:\repo\src\domain\orders.py"),
                PureWindowsPath(r"C:\repo"),
            ),
            "src/domain/orders.py",
        )

    def test_gitignore_supports_negation_component_boundaries_and_anchoring(self) -> None:
        root = Path(tempfile.mkdtemp(prefix="ua-domain-ignore-")).resolve()
        try:
            (root / ".gitignore").write_text(
                "*.generated.ts\n!important.generated.ts\nbuild/\n/root-only.ts\n",
                encoding="utf-8",
            )
            (root / "src").mkdir()
            (root / "build").mkdir()
            (root / "skip.generated.ts").write_text("", encoding="utf-8")
            (root / "important.generated.ts").write_text("", encoding="utf-8")
            (root / "root-only.ts").write_text("", encoding="utf-8")
            (root / "src" / "root-only.ts").write_text("", encoding="utf-8")
            (root / "src" / "building.ts").write_text("", encoding="utf-8")
            (root / "build" / "hidden.ts").write_text("", encoding="utf-8")
            paths = edc.scan_file_tree(root, edc.parse_gitignore(root))
            self.assertNotIn("skip.generated.ts", paths)
            self.assertIn("important.generated.ts", paths)
            self.assertNotIn("root-only.ts", paths)
            self.assertIn("src/root-only.ts", paths)
            self.assertIn("src/building.ts", paths)
            self.assertNotIn("build/hidden.ts", paths)
        finally:
            shutil.rmtree(root, ignore_errors=True)

    def test_gitignore_preserves_escaped_trailing_spaces(self) -> None:
        root = Path(tempfile.mkdtemp(prefix="ua-domain-escaped-space-")).resolve()
        try:
            (root / ".gitignore").write_text(r"foo\ " + "\n", encoding="utf-8")
            rules = edc.parse_gitignore(root)
            self.assertTrue(edc.is_ignored("foo ", rules))
            self.assertFalse(edc.is_ignored("foo", rules))
        finally:
            shutil.rmtree(root, ignore_errors=True)

    def test_gitignore_loads_nested_rules(self) -> None:
        root = Path(tempfile.mkdtemp(prefix="ua-domain-nested-ignore-")).resolve()
        try:
            nested = root / "src"
            nested.mkdir()
            (nested / ".gitignore").write_text(
                "*.secret.ts\n!keep.secret.ts\n",
                encoding="utf-8",
            )
            (nested / "drop.secret.ts").write_text("", encoding="utf-8")
            (nested / "keep.secret.ts").write_text("", encoding="utf-8")
            (nested / "visible.ts").write_text("", encoding="utf-8")
            paths = edc.scan_file_tree(root, edc.parse_gitignore(root))
            self.assertNotIn("src/drop.secret.ts", paths)
            self.assertIn("src/keep.secret.ts", paths)
            self.assertIn("src/visible.ts", paths)
        finally:
            shutil.rmtree(root, ignore_errors=True)

    def test_gitignore_double_star_matches_secrets_at_any_depth(self) -> None:
        root = Path(tempfile.mkdtemp(prefix="ua-domain-double-star-ignore-")).resolve()
        try:
            (root / ".gitignore").write_text("**/secrets/**\n", encoding="utf-8")
            (root / "secrets").mkdir()
            nested = root / "src" / "api" / "secrets" / "internal"
            nested.mkdir(parents=True)
            (root / "secrets" / "root.py").write_text("", encoding="utf-8")
            (nested / "keys.py").write_text("", encoding="utf-8")
            (root / "src" / "public.py").write_text("", encoding="utf-8")

            paths = edc.scan_file_tree(root, edc.parse_gitignore(root))

            self.assertNotIn("secrets/root.py", paths)
            self.assertNotIn("src/api/secrets/internal/keys.py", paths)
            self.assertIn("src/public.py", paths)
        finally:
            shutil.rmtree(root, ignore_errors=True)

    def test_gitignore_double_star_is_recursive_only_in_git_supported_positions(self) -> None:
        root = Path(tempfile.mkdtemp(prefix="ua-domain-double-star-positions-")).resolve()
        try:
            (root / ".gitignore").write_text(
                "a/**b/c.ts\nprefix**x/target.ts\nprefix**/recursive.ts\nnested/**/target.ts\n",
                encoding="utf-8",
            )
            for relative in (
                "a/xb/c.ts",
                "a/x/b/c.ts",
                "prefixxx/target.ts",
                "prefix/x/target.ts",
                "prefix/recursive.ts",
                "prefix/x/recursive.ts",
                "prefixx/recursive.ts",
                "nested/target.ts",
                "nested/x/y/target.ts",
                "nested/x/y/visible.ts",
            ):
                path = root / relative
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text("", encoding="utf-8")

            paths = edc.scan_file_tree(root, edc.parse_gitignore(root))

            self.assertNotIn("a/xb/c.ts", paths)
            self.assertIn("a/x/b/c.ts", paths)
            self.assertNotIn("prefixxx/target.ts", paths)
            self.assertIn("prefix/x/target.ts", paths)
            self.assertNotIn("prefix/recursive.ts", paths)
            self.assertNotIn("prefix/x/recursive.ts", paths)
            self.assertNotIn("prefixx/recursive.ts", paths)
            self.assertNotIn("nested/target.ts", paths)
            self.assertNotIn("nested/x/y/target.ts", paths)
            self.assertIn("nested/x/y/visible.ts", paths)
        finally:
            shutil.rmtree(root, ignore_errors=True)

    def test_gitignore_loads_rules_from_deep_nested_directories(self) -> None:
        root = Path(tempfile.mkdtemp(prefix="ua-domain-deep-ignore-")).resolve()
        try:
            nested = root / "src" / "api" / "handlers"
            nested.mkdir(parents=True)
            (nested / ".gitignore").write_text("*.secret.ts\n!keep.secret.ts\n", encoding="utf-8")
            (nested / "drop.secret.ts").write_text("", encoding="utf-8")
            (nested / "keep.secret.ts").write_text("", encoding="utf-8")
            (nested / "visible.ts").write_text("", encoding="utf-8")

            paths = edc.scan_file_tree(root, edc.parse_gitignore(root))

            self.assertNotIn("src/api/handlers/drop.secret.ts", paths)
            self.assertIn("src/api/handlers/keep.secret.ts", paths)
            self.assertIn("src/api/handlers/visible.ts", paths)
        finally:
            shutil.rmtree(root, ignore_errors=True)

    def test_understandignore_merges_ua_and_root_rules_with_negation(self) -> None:
        root = Path(tempfile.mkdtemp(prefix="ua-domain-understandignore-")).resolve()
        try:
            (root / ".ua").mkdir()
            (root / ".ua" / ".understandignore").write_text("src/generated/\n", encoding="utf-8")
            (root / ".understandignore").write_text(
                "src/private/**\n!src/private/keep.ts\n",
                encoding="utf-8",
            )
            private = root / "src" / "private"
            generated = root / "src" / "generated"
            private.mkdir(parents=True)
            generated.mkdir(parents=True)
            (private / "secret.ts").write_text("", encoding="utf-8")
            (private / "keep.ts").write_text("", encoding="utf-8")
            (generated / "output.ts").write_text("", encoding="utf-8")
            (root / "src" / "visible.ts").write_text("", encoding="utf-8")

            git_rules, user_rules = edc.parse_domain_ignore_rules(root)
            paths = edc.scan_file_tree(root, git_rules, understandignore_patterns=user_rules)

            self.assertNotIn("src/private/secret.ts", paths)
            self.assertIn("src/private/keep.ts", paths)
            self.assertNotIn("src/generated/output.ts", paths)
            self.assertIn("src/visible.ts", paths)
        finally:
            shutil.rmtree(root, ignore_errors=True)

    def test_understandignore_cannot_reinclude_gitignored_files(self) -> None:
        root = Path(tempfile.mkdtemp(prefix="ua-domain-ignore-precedence-")).resolve()
        try:
            (root / ".gitignore").write_text("private.ts\n", encoding="utf-8")
            (root / ".understandignore").write_text("!private.ts\n", encoding="utf-8")
            (root / "private.ts").write_text("", encoding="utf-8")
            (root / "visible.ts").write_text("", encoding="utf-8")

            git_rules, user_rules = edc.parse_domain_ignore_rules(root)
            paths = edc.scan_file_tree(root, git_rules, understandignore_patterns=user_rules)

            self.assertNotIn("private.ts", paths)
            self.assertIn("visible.ts", paths)
        finally:
            shutil.rmtree(root, ignore_errors=True)

    def test_legacy_understandignore_is_loaded(self) -> None:
        root = Path(tempfile.mkdtemp(prefix="ua-domain-legacy-understandignore-")).resolve()
        try:
            legacy = root / ".understand-anything"
            legacy.mkdir()
            (legacy / ".understandignore").write_text("src/private/\n", encoding="utf-8")
            private = root / "src" / "private"
            private.mkdir(parents=True)
            (private / "domain.ts").write_text("", encoding="utf-8")
            (root / "src" / "visible.ts").write_text("", encoding="utf-8")

            gitignore_patterns, understandignore_patterns = edc.parse_domain_ignore_rules(root)
            paths = edc.scan_file_tree(
                root,
                gitignore_patterns,
                understandignore_patterns=understandignore_patterns,
            )

            self.assertNotIn("src/private/domain.ts", paths)
            self.assertIn("src/visible.ts", paths)
        finally:
            shutil.rmtree(root, ignore_errors=True)

    def test_file_tree_uses_posix_paths(self) -> None:
        root = Path(tempfile.mkdtemp(prefix="ua-domain-paths-")).resolve()
        try:
            nested = root / "src" / "domain"
            nested.mkdir(parents=True)
            (nested / "orders.py").write_text("def create_order():\n    pass\n", encoding="utf-8")
            paths = edc.scan_file_tree(root, [])
            self.assertIn("src/domain/orders.py", paths)
            self.assertFalse(any("\\" in item for item in paths))
        finally:
            shutil.rmtree(root, ignore_errors=True)


class TestDomainScannerDeterminismAndEntryPoints(unittest.TestCase):
    def setUp(self) -> None:
        self.root = Path(tempfile.mkdtemp(prefix="ua-domain-entry-points-")).resolve()

    def tearDown(self) -> None:
        shutil.rmtree(self.root, ignore_errors=True)

    def _write(self, relative: str, content: str) -> None:
        path = self.root / relative
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(content, encoding="utf-8")

    def test_proto_files_are_scanned_and_grpc_pattern_is_proto_only(self) -> None:
        proto = 'syntax = "proto3";\nservice Orders {\n  rpc GetOrder (Request) returns (Response);\n}\n'
        self._write("proto/orders.proto", proto)
        self._write("src/example.ts", proto)

        paths = edc.scan_file_tree(self.root, [])
        points = edc.detect_entry_points(self.root, paths)
        grpc = [point for point in points if point["description"] == "gRPC service"]

        self.assertIn("proto/orders.proto", paths)
        self.assertEqual([point["file"] for point in grpc], ["proto/orders.proto"])
        self.assertEqual(grpc[0]["match"], "service Orders {")

    def test_common_test_directories_and_language_suffixes_are_excluded(self) -> None:
        route = "app.get('/test-only', handler);\\n"
        self._write("src/routes.ts", route)
        self._write("tests/routes.ts", route)
        self._write("src/test/java/Routes.java", route)
        self._write("internal/api/server_test.go", route)

        paths = edc.scan_file_tree(self.root, [])
        points = edc.detect_entry_points(self.root, paths)

        self.assertEqual([point["file"] for point in points], ["src/routes.ts"])

    def test_case_distinct_names_have_total_deterministic_order(self) -> None:
        if sys.platform == "win32":
            self.skipTest("case-distinct filenames cannot coexist on case-insensitive Windows filesystems")
        self._write("API.py", "def upper():\\n    pass\\n")
        self._write("api.py", "def lower():\\n    pass\\n")

        paths = edc.scan_file_tree(self.root, [])
        signatures = edc.extract_file_signatures(self.root, ["api.py", "API.py"])

        self.assertEqual(paths, ["API.py", "api.py"])
        self.assertEqual([item["file"] for item in signatures], ["API.py", "api.py"])


if __name__ == "__main__":
    unittest.main()
