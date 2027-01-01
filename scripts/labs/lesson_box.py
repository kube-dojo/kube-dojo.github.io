#!/usr/bin/env python3
"""Run a lesson command inside an unprivileged bubblewrap sandbox.

Usage: scripts/labs/lesson_box.py FOLDER -- COMMAND [ARG...]
Binds only FOLDER (caller-owned mode-0700 dir under /tmp or /var/tmp, free of
sockets, FIFOs, devices, hard links and nested mounts) as /work via its open fd.
"""

from __future__ import annotations

import os
import stat
import sys
from pathlib import Path

USAGE = "scripts/labs/lesson_box.py FOLDER -- COMMAND [ARG...]"
BWRAP_PATH = "/usr/bin/bwrap"
BWRAP_ENV = {"PATH": "/usr/sbin:/usr/bin", "LANG": "C.UTF-8", "TERM": "xterm"}
ALLOWED_ROOTS = ("/tmp", "/var/tmp")
ETC_RO = ("/etc/alternatives", "/etc/ld.so.cache", "/etc/localtime", "/etc/nsswitch.conf", "/etc/passwd", "/etc/group")
EMPTY_RO_DIRS = ("/home", "/root", "/run", "/mnt", "/var/lib/machinery")
EMPTY_TMPFS_DIRS = ("/tmp", "/var/tmp", "/dev/shm")
TMPFS_SIZE_BYTES = 256 * 1024 * 1024
WORK_FD = 3


def _check_folder_stat(folder: str, st: os.stat_result) -> None:
    if not stat.S_ISDIR(st.st_mode) or st.st_nlink == 0:
        raise ValueError(f"folder is not a live directory: {folder!r}")
    if st.st_uid != (uid := os.getuid()):
        raise ValueError(f"folder must belong to uid {uid} (got {st.st_uid}): {folder!r}")
    if (mode := stat.S_IMODE(st.st_mode)) != 0o700:
        raise ValueError(f"folder must be mode 0700 (got {mode:04o}): {folder!r}")


def _check_entry(rel: str, st: os.stat_result, root_dev: int) -> None:
    if st.st_dev != root_dev:
        raise ValueError(f"work folder contains mount on another filesystem: {rel}")
    mode = st.st_mode
    for pred, kind in ((stat.S_ISSOCK, "socket"), (stat.S_ISFIFO, "FIFO"), (stat.S_ISBLK, "device"), (stat.S_ISCHR, "device")):
        if pred(mode):
            raise ValueError(f"work folder contains {kind}: {rel}")
    if stat.S_ISREG(mode) and st.st_nlink > 1:
        raise ValueError(f"work folder contains hard-linked file ({st.st_nlink} links): {rel}")
    if not (stat.S_ISDIR(mode) or stat.S_ISREG(mode) or stat.S_ISLNK(mode)):
        raise ValueError(f"work folder contains unsupported entry: {rel}")


def open_work_folder(folder: str) -> int:
    """Open FOLDER once without following a final symlink and validate its contents."""
    cleaned = folder.rstrip("/") or "/"
    try:
        dir_fd = os.open(cleaned, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
    except OSError as exc:
        raise ValueError(f"folder cannot be opened as a real directory: {folder!r} ({exc.strerror})") from exc
    try:
        st = os.fstat(dir_fd)
        _check_folder_stat(folder, st)
        real = Path(os.readlink(f"/proc/self/fd/{dir_fd}"))
        roots = tuple(Path(root).resolve() for root in ALLOWED_ROOTS)
        if not any(real != root and real.is_relative_to(root) for root in roots):
            raise ValueError(f"folder must lie under /tmp or /var/tmp (resolved to {real})")

        def _walk_err(exc: OSError) -> None:
            raise ValueError(f"cannot inspect work folder entry: {exc}") from exc

        for dirpath, dirnames, filenames, cur_fd in os.fwalk(".", topdown=True, follow_symlinks=False, onerror=_walk_err, dir_fd=dir_fd):
            prefix = "" if dirpath == "." else f"{dirpath.removeprefix('./')}/"
            for name in (*dirnames, *filenames):
                rel = f"{prefix}{name}"
                try:
                    entry_st = os.lstat(name, dir_fd=cur_fd)
                except OSError as exc:
                    raise ValueError(f"cannot inspect work folder entry {rel}: {exc}") from exc
                _check_entry(rel, entry_st, st.st_dev)
    except Exception:
        os.close(dir_fd)
        raise
    return dir_fd


def prepare_fds(dir_fd: int) -> int:
    """Move dir_fd to WORK_FD (inheritable) and close every other fd above 2."""
    if dir_fd != WORK_FD:
        os.dup2(dir_fd, WORK_FD)
        os.close(dir_fd)
    os.set_inheritable(WORK_FD, True)
    try:
        open_fds = [int(name) for name in os.listdir("/proc/self/fd")]
    except OSError:
        open_fds = list(range(3, min(os.sysconf("SC_OPEN_MAX"), 65536)))
    for fd in open_fds:
        if fd > 2 and fd != WORK_FD:
            try:
                os.close(fd)
            except OSError:
                pass
    return WORK_FD


def build_bwrap_cmd(work_fd: int, command: list[str], bwrap: str = BWRAP_PATH) -> list[str]:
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
        args.extend(["--size", str(TMPFS_SIZE_BYTES), "--tmpfs", path])
    args.extend([
        "--bind-fd", str(work_fd), "/work", "--remount-ro", "/", "--chdir", "/work",
        "--unshare-all", "--die-with-parent", "--new-session", "--cap-drop", "ALL", "--clearenv",
        "--setenv", "PATH", "/work/bin:/usr/sbin:/usr/bin", "--setenv", "HOME", "/work",
        "--setenv", "LANG", "C.UTF-8", "--setenv", "TERM", "xterm", "--", *command,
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


def main(argv: list[str] | None = None, *, bwrap: str = BWRAP_PATH) -> int:
    args = sys.argv[1:] if argv is None else argv
    if args in (["-h"], ["--help"]):
        print(f"usage: {USAGE}")
        return 0
    try:
        folder_arg, command = parse_args(args)
        dir_fd = open_work_folder(folder_arg)
    except ValueError as exc:
        print(f"lesson_box: {exc}", file=sys.stderr)
        return 2
    if not os.path.exists(bwrap):
        os.close(dir_fd)
        print(f"lesson_box: {bwrap} not found; refusing to run unlocked", file=sys.stderr)
        return 127
    work_fd = prepare_fds(dir_fd)
    try:
        os.execve(bwrap, build_bwrap_cmd(work_fd, command, bwrap), BWRAP_ENV)
    except OSError as exc:
        os.close(work_fd)
        print(f"lesson_box: failed to start {bwrap}: {exc}", file=sys.stderr)
        return 127 if isinstance(exc, FileNotFoundError) else 126


if __name__ == "__main__":
    raise SystemExit(main())
