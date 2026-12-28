"""Secure path resolution for Understand Anything project data directories."""

from __future__ import annotations

import os
from pathlib import Path, PureWindowsPath


def _is_path_link(path: Path) -> bool:
    is_junction = getattr(path, "is_junction", None)
    return path.is_symlink() or (callable(is_junction) and is_junction())


def resolve_ua_dir(root: Path) -> Path:
    """Select the legacy or current UA directory without following links."""
    project_root = root.resolve(strict=True)
    legacy = project_root / ".understand-anything"
    current = project_root / ".ua"

    if _is_path_link(legacy):
        raise ValueError("Unsafe UA data path: symbolic links are not allowed")
    if legacy.exists():
        if not legacy.is_dir():
            raise ValueError("Unsafe UA data path: legacy data path is not a directory")
        candidate = legacy
    else:
        if _is_path_link(current):
            raise ValueError("Unsafe UA data path: symbolic links are not allowed")
        if current.exists() and not current.is_dir():
            raise ValueError("Unsafe UA data path: data path is not a directory")
        candidate = current

    if candidate.exists():
        resolved = candidate.resolve(strict=True)
        try:
            resolved.relative_to(project_root)
        except ValueError as exc:
            raise ValueError("Unsafe UA data path: resolved path escapes the project root") from exc
    return candidate


def resolve_ua_path(root: Path, *parts: str) -> Path:
    """Resolve a relative path under the selected UA directory; reject links."""
    if any(
        not isinstance(part, str)
        or part in ("", ".", "..")
        or Path(part).is_absolute()
        or PureWindowsPath(part).is_absolute()
    for part in parts):
        raise ValueError("Unsafe UA data path: invalid relative path")

    base = resolve_ua_dir(root)
    candidate = base.joinpath(*parts)
    current = base
    for part in parts:
        current = current / part
        if _is_path_link(current):
            raise ValueError("Unsafe UA data path: symbolic links are not allowed")
        if current.exists():
            resolved = current.resolve(strict=True)
            try:
                resolved.relative_to(base.resolve(strict=True))
            except ValueError as exc:
                raise ValueError("Unsafe UA data path: resolved path escapes the data directory") from exc
    return candidate


def validate_ua_candidate(root: Path, candidate: Path) -> Path:
    """Validate an explicit candidate path and require it to stay under UA data."""
    base = resolve_ua_dir(root)
    raw = candidate if candidate.is_absolute() else base / candidate
    absolute = Path(os.path.abspath(raw))
    try:
        relative = absolute.relative_to(base.absolute())
    except ValueError as exc:
        raise ValueError("Unsafe UA data path: path escapes the UA data directory") from exc

    current = base
    for part in relative.parts:
        current = current / part
        if _is_path_link(current):
            raise ValueError("Unsafe UA data path: symbolic links are not allowed")
        if current.exists():
            resolved = current.resolve(strict=True)
            try:
                resolved.relative_to(base.resolve(strict=True))
            except ValueError as exc:
                raise ValueError("Unsafe UA data path: resolved path escapes the data directory") from exc
    return absolute
