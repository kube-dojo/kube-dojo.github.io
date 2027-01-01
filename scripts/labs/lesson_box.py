#!/usr/bin/env python3
"""Run a lesson command inside an unprivileged bubblewrap sandbox.

Usage: scripts/labs/lesson_box.py FOLDER -- COMMAND [ARG...]

Only FOLDER (which must lie under /tmp or /var/tmp) is bound read-write as
/work. System paths are read-only; /home, /root, /run, /tmp, /var/tmp,
/var/lib/machinery and /mnt are empty; network, capabilities, host processes
and host environment are removed. Fails closed if bwrap cannot lock.
"""

from __future__ import annotations

import os
import shutil
import sys
from pathlib import Path

USAGE = "scripts/labs/lesson_box.py FOLDER -- COMMAND [ARG...]"
ALLOWED_ROOTS = ("/tmp", "/var/tmp")
ETC_RO = (
    "/etc/alternatives",
    "/etc/ld.so.cache",
    "/etc/localtime",
    "/etc/nsswitch.conf",
    "/etc/passwd",
    "/etc/group",
)
EMPTY_RO_DIRS = ("/home", "/root", "/run", "/mnt", "/var/lib/machinery")
EMPTY_TMPFS_DIRS = ("/tmp", "/var/tmp")


def resolve_folder(folder: str) -> Path:
    """Resolve FOLDER and require a real directory strictly under /tmp or /var/tmp."""
    raw = Path(folder)
    try:
        resolved = raw.resolve(strict=True)
    except OSError as exc:
        raise ValueError(f"folder does not exist or cannot be resolved: {folder!r}") from exc
    if not resolved.is_dir():
        raise ValueError(f"folder is not a directory: {folder!r}")
    roots = tuple(Path(root).resolve() for root in ALLOWED_ROOTS)
    if not any(resolved != root and resolved.is_relative_to(root) for root in roots):
        raise ValueError(
            f"folder must lie under /tmp or /var/tmp (resolved to {resolved})"
        )
    return resolved


def build_bwrap_cmd(folder: Path, command: list[str], bwrap: str) -> list[str]:
    """Assemble the locked-down bwrap command line."""
    args: list[str] = [bwrap, "--ro-bind", "/usr", "/usr"]
    for name in ("bin", "sbin", "lib", "lib64"):
        if os.path.exists(f"/usr/{name}"):
            args.extend(["--symlink", f"usr/{name}", f"/{name}"])
    for path in ETC_RO:
        args.extend(["--ro-bind-try", path, path])
    args.extend(["--proc", "/proc", "--dev", "/dev"])
    for path in EMPTY_RO_DIRS:
        args.extend(["--dir", path])
    for path in EMPTY_TMPFS_DIRS:
        args.extend(["--tmpfs", path])
    args.extend([
        "--bind", str(folder), "/work",
        "--remount-ro", "/",
        "--chdir", "/work",
        "--unshare-all",
        "--die-with-parent",
        "--new-session",
        "--cap-drop", "ALL",
        "--clearenv",
        "--setenv", "PATH", "/work/bin:/usr/sbin:/usr/bin",
        "--setenv", "HOME", "/work",
        "--setenv", "LANG", "C.UTF-8",
        "--setenv", "TERM", "xterm",
        "--",
        *command,
    ])
    return args


def parse_args(argv: list[str]) -> tuple[str, list[str]]:
    if len(argv) < 2 or argv[0].startswith("-"):
        raise ValueError(f"usage: {USAGE}")
    folder, rest = argv[0], argv[1:]
    if rest[0] == "--":
        rest = rest[1:]
    if not rest:
        raise ValueError(f"usage: {USAGE}")
    return folder, rest


def main(argv: list[str] | None = None) -> int:
    args = sys.argv[1:] if argv is None else argv
    if args in (["-h"], ["--help"]):
        print(f"usage: {USAGE}")
        return 0
    try:
        folder_arg, command = parse_args(args)
        folder = resolve_folder(folder_arg)
    except ValueError as exc:
        print(f"lesson_box: {exc}", file=sys.stderr)
        return 2
    bwrap = shutil.which("bwrap")
    if not bwrap:
        print("lesson_box: bwrap not found; refusing to run unlocked", file=sys.stderr)
        return 127
    cmd = build_bwrap_cmd(folder, command, bwrap)
    try:
        os.execv(bwrap, cmd)
    except OSError as exc:
        print(f"lesson_box: failed to start bwrap: {exc}", file=sys.stderr)
        return 126


if __name__ == "__main__":
    raise SystemExit(main())
