#!/usr/bin/env python3
"""Run a lesson command inside an unprivileged bubblewrap sandbox.

Usage: scripts/labs/lesson_box.py [--from FOLDER] -- COMMAND [ARG...]
Makes a fresh mode-0700 folder under /tmp, optionally copies plain files and
dirs from FOLDER into it, and binds only that fresh folder as /work.
"""

from __future__ import annotations

import contextlib
import os
import shutil
import stat
import sys
import tempfile
from pathlib import Path

USAGE = "scripts/labs/lesson_box.py [--from FOLDER] -- COMMAND [ARG...]"
BWRAP_PATH, WORK_PARENT = "/usr/bin/bwrap", "/tmp"
BWRAP_ENV = {"PATH": "/usr/sbin:/usr/bin", "LANG": "C.UTF-8", "TERM": "xterm"}
ETC_RO = ("/etc/alternatives", "/etc/ld.so.cache", "/etc/localtime", "/etc/nsswitch.conf", "/etc/passwd", "/etc/group")
EMPTY_RO_DIRS = ("/home", "/root", "/run", "/mnt", "/var/lib/machinery")
EMPTY_TMPFS_DIRS = ("/tmp", "/var/tmp", "/dev/shm")
TMPFS_SIZE_BYTES = 256 * 1024 * 1024


def _check_mode(rel: str, mode: int) -> None:
    for pred, kind in ((stat.S_ISLNK, "link"), (stat.S_ISSOCK, "socket"), (stat.S_ISFIFO, "pipe"), (stat.S_ISBLK, "device"), (stat.S_ISCHR, "device")):
        if pred(mode):
            raise ValueError(f"--from contains {kind}: {rel}")
    if not (stat.S_ISDIR(mode) or stat.S_ISREG(mode)):
        raise ValueError(f"--from contains unsupported entry: {rel}")


def _copy_dir(src_fd: int, dst: Path, dst_id: tuple[int, int], prefix: str = "") -> None:
    for name in sorted(os.listdir(src_fd)):
        rel, st = f"{prefix}{name}", os.lstat(name, dir_fd=src_fd)
        if (st.st_dev, st.st_ino) == dst_id:
            raise ValueError(f"--from cannot contain the work folder: {rel}")
        _check_mode(rel, st.st_mode)
        target = dst / name
        if stat.S_ISDIR(st.st_mode):
            child_fd = os.open(name, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW, dir_fd=src_fd)
            try:
                target.mkdir(mode=0o700)
                _copy_dir(child_fd, target, dst_id, f"{rel}/")
                target.chmod(stat.S_IMODE(st.st_mode) & 0o777)
            finally:
                os.close(child_fd)
            continue
        with os.fdopen(os.open(name, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK, dir_fd=src_fd), "rb") as src_f:
            fst = os.fstat(src_f.fileno())
            _check_mode(rel, fst.st_mode)
            if not stat.S_ISREG(fst.st_mode):
                raise ValueError(f"--from entry is not a plain file: {rel}")
            with target.open("wb") as dst_f:
                while buf := src_f.read(65536):
                    if buf.count(0) != len(buf):
                        dst_f.write(buf)
                    else:
                        dst_f.seek(len(buf), os.SEEK_CUR)
                dst_f.truncate(dst_f.tell())
                os.fchmod(dst_f.fileno(), stat.S_IMODE(fst.st_mode) & 0o777)


def copy_seed(src: str, dst: Path) -> None:
    """Copy plain files and directories from src into dst, refusing special entries."""
    if not src:
        raise ValueError("--from path must not be empty")
    cleaned = src.rstrip("/") or "/"
    try:
        _check_mode(src, os.lstat(cleaned).st_mode)
        root_fd = os.open(cleaned, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
    except OSError as exc:
        raise ValueError(f"--from cannot be opened as a directory: {src!r} ({exc.strerror})") from exc
    try:
        src_real, dst_real = Path(cleaned).resolve(), dst.resolve()
        dst_st, par_st, root_st = os.stat(dst_real), os.stat(dst_real.parent), os.fstat(root_fd)
        dst_id = (dst_st.st_dev, dst_st.st_ino)
        if dst_real == src_real or src_real in dst_real.parents or (root_st.st_dev, root_st.st_ino) in (dst_id, (par_st.st_dev, par_st.st_ino)):
            raise ValueError(f"--from cannot contain the work folder: {src!r}")
        _copy_dir(root_fd, dst, dst_id)
    except OSError as exc:
        raise ValueError(f"--from copy failed: {exc}") from exc
    finally:
        os.close(root_fd)


def _rmtree_force(path: Path) -> None:
    with contextlib.suppress(OSError):
        os.chmod(path, 0o700)
    for root, dirs, _ in os.walk(path):
        for name in dirs:
            with contextlib.suppress(OSError):
                os.chmod(os.path.join(root, name), 0o700)
    shutil.rmtree(path, ignore_errors=True)


def close_extra_fds() -> None:
    """Close every open file descriptor above stderr before execing bwrap."""
    try:
        fds = [int(name) for name in os.listdir("/proc/self/fd")]
    except OSError:
        fds = list(range(3, min(os.sysconf("SC_OPEN_MAX"), 65536)))
    for fd in fds:
        if fd > 2:
            with contextlib.suppress(OSError):
                os.close(fd)


def build_bwrap_cmd(work: Path, command: list[str], bwrap: str = BWRAP_PATH) -> list[str]:
    """Assemble the locked-down bwrap command line."""
    return [
        bwrap, "--ro-bind", "/usr", "/usr",
        *(x for n in ("bin", "sbin", "lib", "lib64") if os.path.exists(f"/usr/{n}") for x in ("--symlink", f"usr/{n}", f"/{n}")),
        *(x for p in ETC_RO for x in ("--ro-bind-try", p, p)),
        "--proc", "/proc", "--dev", "/dev",
        *(x for p in EMPTY_RO_DIRS for x in ("--dir", p)),
        *(x for p in EMPTY_TMPFS_DIRS for x in ("--size", str(TMPFS_SIZE_BYTES), "--tmpfs", p)),
        "--bind", str(work), "/work", "--remount-ro", "/dev", "--remount-ro", "/", "--chdir", "/work",
        "--unshare-all", "--die-with-parent", "--new-session", "--cap-drop", "ALL", "--clearenv",
        "--setenv", "PATH", "/work/bin:/usr/sbin:/usr/bin", "--setenv", "HOME", "/work",
        "--setenv", "LANG", "C.UTF-8", "--setenv", "TERM", "xterm", "--", *command,
    ]


def parse_args(argv: list[str]) -> tuple[str | None, list[str]]:
    src = argv[1] if len(argv) >= 2 and argv[0] == "--from" else None
    rest = argv[2:] if src is not None else argv
    if not rest or rest[0] != "--" or len(rest) < 2:
        raise ValueError(f"usage: {USAGE}")
    return src, rest[1:]


def _fail(msg: str, code: int, work: Path | None = None) -> int:
    if work is not None:
        _rmtree_force(work)
    print(f"lesson_box: {msg}", file=sys.stderr)
    return code


def main(argv: list[str] | None = None, *, bwrap: str = BWRAP_PATH) -> int:
    args = sys.argv[1:] if argv is None else argv
    if args in (["-h"], ["--help"]):
        print(f"usage: {USAGE}")
        return 0
    work: Path | None = None
    try:
        seed, command = parse_args(args)
        work = Path(tempfile.mkdtemp(prefix="lesson-box-", dir=WORK_PARENT))
        if seed is not None:
            copy_seed(seed, work)
        if not os.path.exists(bwrap):
            return _fail(f"{bwrap} not found; refusing to run unlocked", 127, work)
        if not os.path.isfile(bwrap) or not os.access(bwrap, os.X_OK):
            return _fail(f"{bwrap} is not executable; refusing to run unlocked", 126, work)
        close_extra_fds()
    except ValueError as exc:
        return _fail(str(exc), 2, work)
    except KeyboardInterrupt:
        return _fail("interrupted", 130, work)
    print(f"lesson_box: work={work}", file=sys.stderr, flush=True)
    try:
        os.execve(bwrap, build_bwrap_cmd(work, command, bwrap), BWRAP_ENV)
    except OSError as exc:
        return _fail(f"failed to start {bwrap}: {exc}", 127 if isinstance(exc, FileNotFoundError) else 126, work)


if __name__ == "__main__":
    raise SystemExit(main())
