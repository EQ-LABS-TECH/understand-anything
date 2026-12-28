"""Shared helpers for tests that require filesystem symlink support."""

from __future__ import annotations

import errno
import unittest
from pathlib import Path


_UNSUPPORTED_ERRNOS = {
    errno.EACCES,
    errno.EPERM,
    getattr(errno, "ENOSYS", -1),
    getattr(errno, "ENOTSUP", -1),
    getattr(errno, "EOPNOTSUPP", -1),
}
_UNSUPPORTED_WINERRORS = {50, 1314}


def _symlink_skip_reason(exc: OSError) -> str:
    """Return a concise capability error without leaking temporary paths."""
    winerror = getattr(exc, "winerror", None)
    if winerror is not None:
        return f"WinError {winerror}"
    if exc.errno is not None:
        return f"errno {exc.errno}"
    return "unsupported by this environment"


def symlink_or_skip(
    test_case: unittest.TestCase,
    target: str | Path,
    link: str | Path,
    *,
    target_is_directory: bool = False,
) -> None:
    """Create a symlink, skipping only when the host cannot provide that capability."""
    try:
        Path(link).symlink_to(target, target_is_directory=target_is_directory)
    except NotImplementedError:
        test_case.skipTest("symlink creation is unsupported by this platform")
    except OSError as exc:
        if exc.errno in _UNSUPPORTED_ERRNOS or getattr(exc, "winerror", None) in _UNSUPPORTED_WINERRORS:
            test_case.skipTest(
                f"symlink creation unavailable on this environment ({_symlink_skip_reason(exc)})"
            )
        raise
