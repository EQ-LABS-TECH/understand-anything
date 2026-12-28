#!/usr/bin/env python3
"""Regression tests for shared UA data-directory path validation."""

from __future__ import annotations

import shutil
import sys
import tempfile
import unittest
from pathlib import Path

from tests.skill.symlink_utils import symlink_or_skip

_SKILLS = Path(__file__).resolve().parents[3] / "skills"
sys.path.insert(0, str(_SKILLS))
from ua_data_path import resolve_ua_dir, resolve_ua_path, validate_ua_candidate  # noqa: E402


class TestUaDataPath(unittest.TestCase):
    def setUp(self) -> None:
        self.root = Path(tempfile.mkdtemp(prefix="ua-data-path-")).resolve()

    def tearDown(self) -> None:
        shutil.rmtree(self.root, ignore_errors=True)

    def test_prefers_existing_legacy_directory(self) -> None:
        legacy = self.root / ".understand-anything"
        legacy.mkdir()
        self.assertEqual(resolve_ua_dir(self.root), legacy)

    def test_rejects_traversal_outside_data_directory(self) -> None:
        with self.assertRaisesRegex(ValueError, "invalid relative path"):
            resolve_ua_path(self.root, "..", "outside.json")

    def test_rejects_embedded_parent_segments(self) -> None:
        with self.assertRaisesRegex(ValueError, "invalid relative path"):
            resolve_ua_path(self.root, "nested/../outside.json")

    def test_rejects_project_sibling_outside_data_directory(self) -> None:
        sibling = self.root / "config.json"
        with self.assertRaisesRegex(ValueError, "path escapes the UA data directory"):
            validate_ua_candidate(self.root, sibling)

    def test_rejects_absolute_path_outside_data_directory(self) -> None:
        outside = self.root.parent / "outside.json"
        with self.assertRaisesRegex(ValueError, "path escapes the UA data directory"):
            validate_ua_candidate(self.root, outside)

    def test_rejects_symlinked_data_directory(self) -> None:
        external = Path(tempfile.mkdtemp(prefix="ua-data-external-")).resolve()
        try:
            symlink_or_skip(self, external, self.root / ".ua", target_is_directory=True)
            with self.assertRaisesRegex(ValueError, "symbolic links are not allowed"):
                resolve_ua_dir(self.root)
        finally:
            shutil.rmtree(external, ignore_errors=True)

    def test_rejects_symlinked_nested_directory(self) -> None:
        data_dir = self.root / ".ua"
        data_dir.mkdir()
        external = Path(tempfile.mkdtemp(prefix="ua-intermediate-external-")).resolve()
        try:
            symlink_or_skip(self, external, data_dir / "intermediate", target_is_directory=True)
            with self.assertRaisesRegex(ValueError, "symbolic links are not allowed"):
                resolve_ua_path(self.root, "intermediate", "batch-1.json")
        finally:
            shutil.rmtree(external, ignore_errors=True)

    def test_rejects_symlinked_explicit_input_file(self) -> None:
        data_dir = self.root / ".ua"
        data_dir.mkdir()
        external = self.root.parent / f"{self.root.name}-external.json"
        external.write_text("{}", encoding="utf-8")
        try:
            symlink_or_skip(self, external, data_dir / "subdomain-knowledge-graph.json")
            with self.assertRaisesRegex(ValueError, "symbolic links are not allowed"):
                validate_ua_candidate(self.root, data_dir / "subdomain-knowledge-graph.json")
        finally:
            external.unlink(missing_ok=True)


if __name__ == "__main__":
    unittest.main()
