#!/usr/bin/env python3
"""Regression tests for symlink boundaries in domain metadata extraction."""

from __future__ import annotations

import importlib.util
import shutil
import sys
import tempfile
import unittest
from pathlib import Path
from typing import Any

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

    def _symlink_or_skip(self, link: Path) -> None:
        try:
            link.symlink_to(self.external)
        except (OSError, NotImplementedError) as exc:
            self.skipTest(f"symlink creation is unavailable: {exc}")

    def test_metadata_symlink_to_external_file_is_ignored(self) -> None:
        self._symlink_or_skip(self.root / "README.md")
        metadata = edc.extract_metadata(self.root)
        self.assertNotIn("README.md", metadata)
        self.assertNotIn("PRIVATE OUTSIDE CONTENT", str(metadata))

    def test_regular_metadata_file_inside_project_is_read(self) -> None:
        (self.root / "README.md").write_text("Project README", encoding="utf-8")
        metadata = edc.extract_metadata(self.root)
        self.assertEqual(metadata["README.md"], "Project README")

    def test_gitignore_symlink_to_external_file_is_ignored(self) -> None:
        self._symlink_or_skip(self.root / ".gitignore")
        self.assertEqual(edc.parse_gitignore(self.root), [])


if __name__ == "__main__":
    unittest.main()
