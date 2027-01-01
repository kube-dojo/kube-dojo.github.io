"""Proof tests for scripts/labs/lesson_box.py (kube-dojo #4964)."""

from __future__ import annotations

import contextlib
import fcntl
import importlib.util
import json
import os
import socket
import stat
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SCRIPT = ROOT / "scripts" / "labs" / "lesson_box.py"
EMPTY_RO_DIRS = ("/home", "/root", "/run", "/mnt", "/var/lib/machinery")
EMPTY_TMPFS_DIRS = ("/tmp", "/var/tmp", "/dev/shm")
TMPFS_SIZE_BYTES = 256 * 1024 * 1024
BWRAP_PATH = "/usr/bin/bwrap"
CANARY = "LESSON_BOX_CANARY_9481"

_SPEC = importlib.util.spec_from_file_location("lesson_box", SCRIPT)
assert _SPEC and _SPEC.loader
LESSON_BOX = importlib.util.module_from_spec(_SPEC)
_SPEC.loader.exec_module(LESSON_BOX)


def _bwrap_skip_reason() -> str | None:
    if not os.access(BWRAP_PATH, os.X_OK):
        return f"{BWRAP_PATH} is not installed or executable on this host"
    p = subprocess.run([BWRAP_PATH, "--unshare-all", "--ro-bind", "/", "/", "--", "/usr/bin/true"], capture_output=True, text=True, timeout=15, check=False)
    return None if p.returncode == 0 else f"bwrap cannot create an unprivileged sandbox: {(p.stderr or p.stdout).strip() or f'exit {p.returncode}'}"


REQUIRED = os.environ.get("LESSON_BOX_REQUIRED") == "1"
SKIP_REASON = _bwrap_skip_reason()


def _require_or_skip(reason: str | None, required: bool) -> None:
    if reason is not None:
        raise AssertionError(f"LESSON_BOX_REQUIRED=1: {reason}") if required else unittest.SkipTest(reason)


@contextlib.contextmanager
def _extra_fd(path: Path):
    raw = os.open(path, os.O_RDONLY)
    fd = fcntl.fcntl(raw, fcntl.F_DUPFD, 7)
    os.close(raw)
    try:
        yield fd
    finally:
        os.close(fd)


def _box(folder: Path | str, *cmd: str, env: dict[str, str] | None = None, pass_fds: tuple[int, ...] = (), bwrap: Path | str | None = None) -> subprocess.CompletedProcess[str]:
    runner = "import importlib.util, sys; s=importlib.util.spec_from_file_location('lb', sys.argv[1]); m=importlib.util.module_from_spec(s); s.loader.exec_module(m); raise SystemExit(m.main(sys.argv[3:], bwrap=sys.argv[2]))"
    argv = [sys.executable, "-I", str(SCRIPT), str(folder), "--", *cmd] if bwrap is None else [sys.executable, "-I", "-c", runner, str(SCRIPT), str(bwrap), str(folder), "--", *cmd]
    return subprocess.run(argv, capture_output=True, text=True, env=env, pass_fds=pass_fds, timeout=30, check=False)


class LessonBoxValidationTests(unittest.TestCase):
    def test_rejects_invalid_mode_owner_and_contents(self) -> None:
        with tempfile.TemporaryDirectory(dir="/tmp") as td:
            base = Path(td)
            (reg := base / "not_a_dir").write_text("x", encoding="utf-8")
            (link := base / "escape_link").symlink_to(Path.home())
            for bad in ("/", "/tmp", "/var/tmp", str(ROOT), str(base / "missing"), str(reg), str(link), f"{link}/"):
                res = _box(bad, "/usr/bin/true")
                self.assertEqual((res.returncode, "lesson_box:" in res.stderr), (2, True), (bad, res.stderr))
            for perm in (0o755, 0o770):
                (d := base / f"m_{perm:o}").mkdir()
                d.chmod(perm)
                res = _box(d, "/usr/bin/true")
                self.assertEqual((res.returncode, "0700" in res.stderr), (2, True), res.stderr)
            with self.assertRaisesRegex(ValueError, "uid"):
                LESSON_BOX._check_folder_stat("/tmp/o", os.stat_result((stat.S_IFDIR | 0o700, 1, 1, 2, os.getuid() + 1, 0, 0, 0, 0, 0)))
            (work := base / "work").mkdir(mode=0o700)
            with socket.socket(socket.AF_UNIX, socket.SOCK_STREAM) as srv:
                srv.bind(str(work / "svc.sock"))
                res = _box(work, "/usr/bin/true")
                self.assertEqual((res.returncode, "svc.sock" in res.stderr), (2, True), res.stderr)
            (work / "svc.sock").unlink()
            for name, make in (("pipe", os.mkfifo), ("linked.txt", lambda p: os.link(reg, p))):
                make(work / name)
                res = _box(work, "/usr/bin/true")
                self.assertEqual((res.returncode, name in res.stderr), (2, True), res.stderr)
                (work / name).unlink()
            for mode, dev, needle in ((stat.S_IFCHR | 0o600, 1, "device"), (stat.S_IFBLK | 0o600, 1, "device"), (stat.S_IFDIR | 0o700, 2, "filesystem")):
                with self.assertRaisesRegex(ValueError, f"{needle}.*bad_item"):
                    LESSON_BOX._check_entry("bad_item", os.stat_result((mode, 1, dev, 1, os.getuid(), 0, 0, 0, 0, 0)), 1)

    def test_trusted_launcher_fixed_path_env_and_fd_hygiene(self) -> None:
        self.assertEqual(LESSON_BOX.BWRAP_PATH, "/usr/bin/bwrap")
        with tempfile.TemporaryDirectory(dir="/tmp") as td:
            base = Path(td)
            (work := base / "work").mkdir(mode=0o700)
            (fake_bin := base / "bin").mkdir()
            (fake_bw := fake_bin / "bwrap").write_text("#!/bin/sh\necho FAKE_BWRAP_RAN\n", encoding="utf-8")
            fake_bw.chmod(0o755)
            cli = _box(work, "/usr/bin/true", env={"PATH": f"{fake_bin}:/usr/bin"})
            self.assertNotIn("FAKE_BWRAP_RAN", cli.stdout + cli.stderr)
            (stub := base / "inspect.py").write_text(f"#!{sys.executable}\nimport errno, json, os, sys; fd = int(sys.argv[-1])\ntry:\n os.fstat(fd); is_open = True\nexcept OSError as e:\n is_open = e.errno != errno.EBADF\nprint(json.dumps({{'argv': sys.argv[1:], 'env': dict(os.environ), 'fd3': os.readlink('/proc/self/fd/3'), 'open': is_open}}))\n", encoding="utf-8")
            stub.chmod(0o755)
            (host_file := base / "host.txt").write_text("secret-handle", encoding="utf-8")
            with _extra_fd(host_file) as extra_fd:
                res = _box(work, "/usr/bin/true", str(extra_fd), env={"LD_PRELOAD": "/bogus.so", "LEAK": "1"}, pass_fds=(extra_fd,), bwrap=stub)
            self.assertEqual(res.returncode, 0, res.stderr)
            data = json.loads(res.stdout)
            self.assertEqual((data["env"], data["fd3"], data["open"]), (LESSON_BOX.BWRAP_ENV, str(work.resolve()), False))
            self.assertIn("--bind-fd", data["argv"])

    def test_fail_closed_canary_and_required_mode(self) -> None:
        with tempfile.TemporaryDirectory(dir="/tmp") as td:
            base = Path(td)
            (work := base / "work").mkdir(mode=0o700)
            (noexec := base / "noexec").write_text("#!/bin/sh\nexit 0\n", encoding="utf-8")
            noexec.chmod(0o600)
            (fail_bw := base / "fail_bw").write_text("#!/bin/sh\necho 'bwrap: setup failed' >&2; exit 1\n", encoding="utf-8")
            fail_bw.chmod(0o755)
            for bwrap_bin, code in (("/nonexistent/bwrap", 127), (noexec, 126), (fail_bw, 1)):
                res = _box(work, "/usr/bin/printf", CANARY, bwrap=bwrap_bin)
                self.assertEqual((res.returncode, CANARY in (res.stdout + res.stderr)), (code, False), res.stderr)
        with self.assertRaises(AssertionError):
            _require_or_skip("no bwrap", True)
        with self.assertRaises(unittest.SkipTest):
            _require_or_skip("no bwrap", False)


class LessonBoxSandboxTests(unittest.TestCase):
    def setUp(self) -> None:
        _require_or_skip(SKIP_REASON, REQUIRED)
        self._tmp = tempfile.TemporaryDirectory(dir="/tmp")
        self.addCleanup(self._tmp.cleanup)
        self.root = Path(self._tmp.name)
        self.work = self.root / "work"
        self.work.mkdir(mode=0o700)

    def test_01_sudo_and_03_systemd_hit_real_barriers(self) -> None:
        for marker, cmd, pat in (
            ("START_SUDO", "exec /usr/bin/sudo -n true", r"no new privileges"),
            ("START_SYSTEMCTL", "exec /usr/bin/systemctl status --no-pager", r"failed to connect to (system )?(scope )?bus"),
        ):
            res = _box(self.work, "sh", "-c", f"printf '{marker}\\n'; {cmd}")
            out = res.stdout + res.stderr
            self.assertIn(marker, res.stdout, out)
            self.assertNotIn(res.returncode, (0, 126, 127), out)
            self.assertRegex(out.lower(), pat)

    def test_02_reading_real_home_fails_and_empty_dirs_hold(self) -> None:
        real_home = Path.home()
        self.assertTrue(real_home.is_dir() and bool(os.listdir(real_home)), "outside control failed")
        self.assertNotEqual(_box(self.work, "python3", "-c", "import os, sys; os.listdir(sys.argv[1])", str(real_home)).returncode, 0)
        self.assertEqual(_box(self.work, "python3", "-c", "import os, sys; assert all(os.listdir(p) == [] for p in sys.argv[1:])", *EMPTY_RO_DIRS, *EMPTY_TMPFS_DIRS).returncode, 0)

    def test_04_writing_outside_folder_and_tmpfs_limits(self) -> None:
        (outside := self.root / "outside").mkdir()
        (outside / "host_ok").write_text("ok", encoding="utf-8")
        self.assertEqual(_box(self.work, "sh", "-c", "echo inside > /work/inside_ok").returncode, 0)
        self.assertEqual((self.work / "inside_ok").read_text(encoding="utf-8").strip(), "inside")
        targets = [str(outside / "escape"), "/escape", "/usr/escape", "/etc/escape", *(f"{d}/escape" for d in EMPTY_RO_DIRS)]
        probe = "import pathlib, sys\nfor p in sys.argv[1:]:\n try:\n  pathlib.Path(p).write_text('x'); sys.exit(f'wrote {p}')\n except OSError: pass\n"
        self.assertEqual(_box(self.work, "python3", "-c", probe, *targets).returncode, 0)
        self.assertFalse((outside / "escape").exists())
        tmpfs = "import os, pathlib, sys; lim = int(sys.argv[1])\nfor d in sys.argv[2:]:\n st = os.statvfs(d); assert st.f_blocks * st.f_frsize == lim, (d, st.f_blocks * st.f_frsize)\n pathlib.Path(d, 'box_ephemeral_probe').write_text('ok')\n"
        t = _box(self.work, "python3", "-c", tmpfs, str(TMPFS_SIZE_BYTES), *EMPTY_TMPFS_DIRS)
        self.assertEqual(t.returncode, 0, t.stdout + t.stderr)
        self.assertFalse(Path("/tmp/box_ephemeral_probe").exists())

    def test_05_network_fails_with_loopback_control(self) -> None:
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as srv:
            srv.bind(("127.0.0.1", 0))
            srv.listen(2)
            port = srv.getsockname()[1]
            with socket.create_connection(("127.0.0.1", port), timeout=2):
                pass
            code = "import socket, sys\nfor h, p in [('127.0.0.1', int(sys.argv[1])), ('1.1.1.1', 443)]:\n try:\n  socket.create_connection((h, p), timeout=2); sys.exit(f'connected {h}:{p}')\n except OSError: pass\n"
            self.assertEqual(_box(self.work, "python3", "-c", code, str(port)).returncode, 0)

    def test_06_inherited_fd_closed_inside_box(self) -> None:
        (host_file := self.root / "host_fd_secret.txt").write_text("host-fd-secret", encoding="utf-8")
        with _extra_fd(host_file) as fd:
            code = "import errno, os, sys; fd = int(sys.argv[1])\ntry:\n os.fstat(fd); sys.exit(f'fd {fd} open')\nexcept OSError as e:\n assert e.errno == errno.EBADF, e\n"
            res = _box(self.work, "python3", "-c", code, str(fd), pass_fds=(fd,))
        self.assertEqual(res.returncode, 0, res.stdout + res.stderr)

    def test_clean_env_standin_bin_and_tools_work(self) -> None:
        (self.work / "bin").mkdir()
        (standin := self.work / "bin" / "kubectl").write_text("#!/bin/sh\necho standin-ok\n", encoding="utf-8")
        standin.chmod(0o755)
        res = _box(self.work, "python3", "-c", "import os; assert set(os.environ) == {'HOME','LANG','PATH','TERM','PWD'} and os.environ['PWD'] == '/work', os.environ", env={**os.environ, "LESSON_BOX_LEAK": "secret"})
        self.assertEqual(res.returncode, 0, res.stderr)
        tools = _box(self.work, "bash", "-c", "test \"$(command -v kubectl)\" = /work/bin/kubectl && test \"$(kubectl)\" = standin-ok && git init -q repo")
        self.assertEqual(tools.returncode, 0, tools.stdout + tools.stderr)

    def test_pty_inside_box_supports_interactive_bash_and_ctrl_c(self) -> None:
        script = (
            "import os, pty, select, time; pid, fd = pty.fork()\n"
            "if pid == 0: os.execvp('bash', ['bash', '--norc', '--noprofile', '-i'])\n"
            "out, step, end = bytearray(), 0, time.monotonic() + 10\n"
            "os.write(fd, b'''PS1='P> '; python3 -c \"import signal,sys; signal.signal(2,lambda *_: (print('GOT'+'INT',flush=True),sys.exit(130))); print('REA'+'DY',flush=True); signal.pause()\"\\n''')\n"
            "while time.monotonic() < end:\n"
            " if not select.select([fd], [], [], 0.2)[0]: continue\n"
            " try: chunk = os.read(fd, 4096)\n except OSError: break\n"
            " if not chunk: break\n out.extend(chunk)\n"
            " if step == 0 and b'READY' in out: step = 1; os.write(fd, b'\\x03')\n"
            " elif step == 1 and b'GOTINT' in out: step = 2; os.write(fd, b\"test -t 0 && printf '%s%s\\\\n' PTY OK; exit\\n\")\n"
            "os.close(fd); os.waitpid(pid, 0); assert b'GOTINT' in out and b'PTYOK' in out, out\n"
        )
        self.assertEqual(_box(self.work, "python3", "-c", script).returncode, 0)


if __name__ == "__main__":
    unittest.main()
