"""Proof tests for scripts/labs/lesson_box.py (kube-dojo #4964)."""

from __future__ import annotations

import os
import shutil
import socket
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SCRIPT = ROOT / "scripts" / "labs" / "lesson_box.py"
EMPTY_DIRS = ("/home", "/root", "/run", "/tmp", "/var/tmp", "/var/lib/machinery", "/mnt")


def _bwrap_skip_reason() -> str | None:
    bwrap = shutil.which("bwrap")
    if not bwrap:
        return "bwrap is not installed on this host"
    probe = subprocess.run(
        [bwrap, "--unshare-all", "--ro-bind", "/", "/", "--", "/usr/bin/true"],
        capture_output=True, text=True, timeout=15, check=False,
    )
    if probe.returncode != 0:
        msg = (probe.stderr or probe.stdout).strip() or f"exit {probe.returncode}"
        return f"bwrap cannot create an unprivileged sandbox on this host: {msg}"
    return None


SKIP_REASON = _bwrap_skip_reason()


def _box(folder: Path | str, *cmd: str, env: dict[str, str] | None = None) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        [sys.executable, "-I", str(SCRIPT), str(folder), "--", *cmd],
        capture_output=True, text=True, env=env, timeout=30, check=False,
    )


class LessonBoxValidationTests(unittest.TestCase):
    def test_rejects_invalid_and_escaped_folders(self) -> None:
        with tempfile.TemporaryDirectory(dir="/tmp") as td:
            base = Path(td)
            (reg_file := base / "not_a_dir").write_text("x", encoding="utf-8")
            (link_out := base / "escape_link").symlink_to(Path.home())
            for bad in ("/", "/tmp", "/var/tmp", str(ROOT), str(base / "missing"), str(reg_file), str(link_out)):
                res = _box(bad, "/usr/bin/true")
                self.assertEqual(res.returncode, 2, (bad, res.stdout, res.stderr))
                self.assertIn("lesson_box:", res.stderr)

    def test_missing_bwrap_fails_closed_and_runs_nothing(self) -> None:
        with tempfile.TemporaryDirectory(dir="/tmp") as td:
            res = _box(td, "/usr/bin/touch", "/work/ran", env={"PATH": ""})
            self.assertEqual(res.returncode, 127, res.stderr)
            self.assertIn("bwrap", res.stderr)
            self.assertFalse((Path(td) / "ran").exists())


@unittest.skipIf(SKIP_REASON is not None, SKIP_REASON or "")
class LessonBoxSandboxTests(unittest.TestCase):
    def setUp(self) -> None:
        self._tmp = tempfile.TemporaryDirectory(dir="/tmp")
        self.root = Path(self._tmp.name)
        self.work = self.root / "work"
        self.work.mkdir()

    def tearDown(self) -> None:
        self._tmp.cleanup()

    def test_01_sudo_fails_inside_box(self) -> None:
        res = _box(self.work, "sh", "-c", "test -x /usr/bin/sudo && exec sudo -n true")
        self.assertNotIn(res.returncode, (0, 127), res.stdout + res.stderr)
        self.assertTrue((res.stderr + res.stdout).strip())

    def test_02_reading_real_home_fails_and_empty_dirs_hold(self) -> None:
        real_home = Path.home()
        self.assertTrue(real_home.is_dir() and bool(os.listdir(real_home)), "outside control failed")
        res = _box(self.work, "python3", "-c", "import os, sys; os.listdir(sys.argv[1])", str(real_home))
        self.assertNotEqual(res.returncode, 0, res.stdout)
        check = _box(self.work, "python3", "-c", "import os, sys; assert all(os.listdir(p) == [] for p in sys.argv[1:])", *EMPTY_DIRS)
        self.assertEqual(check.returncode, 0, check.stderr)

    def test_03_systemd_fails_inside_box(self) -> None:
        res = _box(self.work, "sh", "-c", "test -x /usr/bin/systemctl && exec systemctl status --no-pager")
        self.assertNotIn(res.returncode, (0, 127), res.stdout + res.stderr)
        self.assertTrue((res.stderr + res.stdout).strip())

    def test_04_writing_outside_folder_fails_with_controls(self) -> None:
        (outside := self.root / "outside").mkdir()
        (outside / "host_ok").write_text("ok", encoding="utf-8")
        ok = _box(self.work, "sh", "-c", "echo inside > /work/inside_ok")
        self.assertEqual(ok.returncode, 0, ok.stderr)
        self.assertEqual((self.work / "inside_ok").read_text(encoding="utf-8").strip(), "inside")
        targets = [str(outside / "escape"), "/escape", "/usr/escape", "/etc/escape", *(f"{d}/escape" for d in EMPTY_DIRS if "tmp" not in d)]
        probe = "import pathlib, sys\nfor p in sys.argv[1:]:\n try:\n  pathlib.Path(p).write_text('x'); sys.exit(f'wrote {p}')\n except OSError: pass\n"
        res = _box(self.work, "python3", "-c", probe, *targets)
        self.assertEqual(res.returncode, 0, res.stdout + res.stderr)
        self.assertFalse((outside / "escape").exists())

    def test_05_network_fails_with_loopback_control(self) -> None:
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as srv:
            srv.bind(("127.0.0.1", 0))
            srv.listen(2)
            port = srv.getsockname()[1]
            with socket.create_connection(("127.0.0.1", port), timeout=2):
                pass
            code = "import socket, sys\nfor h, p in [('127.0.0.1', int(sys.argv[1])), ('1.1.1.1', 443)]:\n try:\n  socket.create_connection((h, p), timeout=2); sys.exit(f'connected {h}:{p}')\n except OSError: pass\n"
            res = _box(self.work, "python3", "-c", code, str(port))
            self.assertEqual(res.returncode, 0, res.stdout + res.stderr)

    def test_clean_env_standin_bin_and_tools_work(self) -> None:
        (self.work / "bin").mkdir()
        (standin := self.work / "bin" / "kubectl").write_text("#!/bin/sh\necho standin-ok\n", encoding="utf-8")
        standin.chmod(0o755)
        env = {**os.environ, "LESSON_BOX_LEAK": "secret"}
        res = _box(self.work, "python3", "-c", "import os; assert set(os.environ) - {'PWD'} == {'HOME','LANG','PATH','TERM'}, os.environ", env=env)
        self.assertEqual(res.returncode, 0, res.stderr)
        tools = _box(self.work, "bash", "-c", "test \"$(command -v kubectl)\" = /work/bin/kubectl && test \"$(kubectl)\" = standin-ok && git init -q repo")
        self.assertEqual(tools.returncode, 0, tools.stdout + tools.stderr)

    def test_pty_inside_box_supports_interactive_bash_and_ctrl_c(self) -> None:
        script = (
            "import os, pty, select, time\n"
            "pid, fd = pty.fork()\n"
            "if pid == 0: os.execvp('bash', ['bash', '--norc', '--noprofile', '-i'])\n"
            "out = bytearray(); step = 0; end = time.monotonic() + 10\n"
            "cmd = b'''PS1='P> '; python3 -c \"import signal,sys; signal.signal(2,lambda *_: (print('GOT'+'INT',flush=True),sys.exit(130))); print('REA'+'DY',flush=True); signal.pause()\"\\n'''\n"
            "os.write(fd, cmd)\n"
            "while time.monotonic() < end:\n"
            " if not select.select([fd], [], [], 0.2)[0]: continue\n"
            " try: chunk = os.read(fd, 4096)\n"
            " except OSError: break\n"
            " if not chunk: break\n"
            " out.extend(chunk)\n"
            " if step == 0 and b'READY' in out: step = 1; os.write(fd, b'\\x03')\n"
            " elif step == 1 and b'GOTINT' in out: step = 2; os.write(fd, b\"test -t 0 && printf '%s%s\\\\n' PTY OK; exit\\n\")\n"
            "os.close(fd); os.waitpid(pid, 0)\n"
            "assert b'GOTINT' in out and b'PTYOK' in out, out\n"
        )
        res = _box(self.work, "python3", "-c", script)
        self.assertEqual(res.returncode, 0, res.stdout + res.stderr)


if __name__ == "__main__":
    unittest.main()
