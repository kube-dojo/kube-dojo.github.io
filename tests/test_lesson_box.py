"""Proof tests for scripts/labs/lesson_box.py (kube-dojo #4964)."""

from __future__ import annotations

import contextlib
import fcntl
import importlib.util
import json
import os
import shlex
import signal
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
TMPFS_SIZE_BYTES, BWRAP_PATH, CANARY, SYS_BUS = 256 * 1024 * 1024, "/usr/bin/bwrap", "LESSON_BOX_CANARY_9481", "/run/dbus/system_bus_socket"

_SPEC = importlib.util.spec_from_file_location("lesson_box", SCRIPT)
assert _SPEC and _SPEC.loader
LESSON_BOX = importlib.util.module_from_spec(_SPEC)
_SPEC.loader.exec_module(LESSON_BOX)


def _bwrap_skip_reason() -> str | None:
    if not os.access(BWRAP_PATH, os.X_OK):
        return f"{BWRAP_PATH} is not installed or executable on this host"
    p = subprocess.run([BWRAP_PATH, "--unshare-all", "--ro-bind", "/", "/", "--", "/usr/bin/true"], capture_output=True, text=True, timeout=15, check=False)
    return None if p.returncode == 0 else f"bwrap cannot create an unprivileged sandbox: {(p.stderr or p.stdout).strip() or f'exit {p.returncode}'}"


REQUIRED, SKIP_REASON = os.environ.get("LESSON_BOX_REQUIRED") == "1", _bwrap_skip_reason()


def _require_or_skip(reason: str | None, required: bool) -> None:
    if reason is not None:
        raise AssertionError(f"LESSON_BOX_REQUIRED=1: {reason}") if required else unittest.SkipTest(reason)


def _work_dir(stderr: str) -> Path | None:
    return next((Path(line.removeprefix("lesson_box: work=").strip()) for line in stderr.splitlines() if line.startswith("lesson_box: work=")), None)


def _can_connect_unix(path: str) -> bool:
    try:
        with socket.socket(socket.AF_UNIX, socket.SOCK_STREAM) as s:
            s.connect(path)
        return True
    except OSError:
        return False


@contextlib.contextmanager
def _extra_fd(path: Path):
    raw = os.open(path, os.O_RDONLY)
    fd = fcntl.fcntl(raw, fcntl.F_DUPFD, 7)
    os.close(raw)
    try: yield fd
    finally: os.close(fd)


class _BoxMixin(unittest.TestCase):
    def _box(self, *cmd: str, seed: Path | str | None = None, env: dict[str, str] | None = None, pass_fds: tuple[int, ...] = (), bwrap: Path | str | None = None, raw_argv: list[str] | None = None, work_parent: Path | None = None) -> subprocess.CompletedProcess[str]:
        cli = list(raw_argv) if raw_argv is not None else [*(("--from", str(seed)) if seed is not None else ()), "--", *cmd]
        runner = "import importlib.util, sys; s=importlib.util.spec_from_file_location('lb', sys.argv[1]); m=importlib.util.module_from_spec(s); s.loader.exec_module(m); m.WORK_PARENT=sys.argv[3] or m.WORK_PARENT; raise SystemExit(m.main(sys.argv[4:], bwrap=sys.argv[2] or m.BWRAP_PATH))"
        argv = [sys.executable, "-I", str(SCRIPT), *cli] if bwrap is None and work_parent is None else [sys.executable, "-I", "-c", runner, str(SCRIPT), str(bwrap or ""), str(work_parent or ""), *cli]
        res = subprocess.run(argv, capture_output=True, text=True, env=env, pass_fds=pass_fds, timeout=30, check=False)
        if (work := _work_dir(res.stderr)) is not None:
            self.addCleanup(LESSON_BOX._rmtree_force, work)
        return res


class LessonBoxValidationTests(_BoxMixin):
    def test_fresh_work_dir_from_copy_and_refusals(self) -> None:
        with tempfile.TemporaryDirectory(dir="/tmp") as td:
            base = Path(td)
            (reg := base / "not_a_dir").write_text("x", encoding="utf-8")
            (link := base / "escape_link").symlink_to(Path.home())
            for bad in ([], ["--"], ["--from"], ["--from", "", "--", "/usr/bin/true"], [str(base), "--", "/usr/bin/true"]):
                self.assertEqual(((r := self._box(raw_argv=bad)).returncode, "lesson_box:" in r.stderr, _work_dir(r.stderr)), (2, True, None), bad)
            for src, needle in ((base / "missing", "cannot be opened"), (reg, "cannot be opened"), ("/dev/null", "device"), (link, "link"), (f"{link}/", "link"), (LESSON_BOX.WORK_PARENT, "work folder")):
                self.assertEqual(((r := self._box("/usr/bin/true", seed=src)).returncode, needle in r.stderr, _work_dir(r.stderr)), (2, True, None), (src, r.stderr))
            (wp := base / "wp").mkdir()
            (wp / "000_link").symlink_to(reg)
            r_wp = self._box("/usr/bin/true", seed=wp, work_parent=wp)
            self.assertEqual((r_wp.returncode, "work folder" in r_wp.stderr, list(wp.iterdir())), (2, True, [wp / "000_link"]), r_wp.stderr)
            seed = base / "seed"
            for sub in ("sub", "bin", "ro_dir"):
                (seed / sub).mkdir(parents=True)
            with socket.socket(socket.AF_UNIX, socket.SOCK_STREAM) as srv:
                srv.bind(str(seed / "svc.sock"))
                self.assertEqual(((r := self._box("/usr/bin/true", seed=seed)).returncode, "socket" in r.stderr, "svc.sock" in r.stderr), (2, True, True), r.stderr)
            (seed / "svc.sock").unlink()
            for rel, make, kind in (("pipe", os.mkfifo, "pipe"), ("sub/lnk", lambda p: p.symlink_to(reg), "link")):
                make(seed / rel)
                self.assertEqual(((r := self._box("/usr/bin/true", seed=seed)).returncode, kind in r.stderr, rel in r.stderr), (2, True, True), r.stderr)
                (seed / rel).unlink()
            for mode in (stat.S_IFCHR | 0o600, stat.S_IFBLK | 0o600):
                with self.assertRaisesRegex(ValueError, "device.*bad_dev"):
                    LESSON_BOX._check_mode("bad_dev", mode)
            (tool := seed / "bin" / "tool").write_text("#!/bin/sh\necho ok\n", encoding="utf-8")
            (note := seed / "ro_dir" / "note.txt").write_text("keep", encoding="utf-8")
            (stub := base / "stub.sh").write_text("#!/bin/sh\nprintf '%s\\n' \"$@\"\n", encoding="utf-8")
            sparse_sz = 2 * 1024 * 1024
            with (hole := seed / "hole.bin").open("wb") as f: f.truncate(sparse_sz)
            with (sparse := seed / "sparse.bin").open("wb") as f: f.write(b"HEAD"); f.seek(sparse_sz - 4); f.write(b"TAIL")
            for path, mode in ((tool, 0o755), (note, 0o444), (stub, 0o755)): path.chmod(mode)
            os.link(reg, seed / "hard.txt")
            (seed / "ro_dir").chmod(0o500)
            try: r1, r2 = self._box("/usr/bin/true", seed=seed, bwrap=stub), self._box("/usr/bin/true", bwrap=stub)
            finally: (seed / "ro_dir").chmod(0o700)
            w1, w2 = _work_dir(r1.stderr), _work_dir(r2.stderr)
            self.assertEqual((r1.returncode, r2.returncode), (0, 0), (r1.stderr, r2.stderr))
            assert w1 and w2 and w1 != w2 and w1 != seed and w1.parent == Path("/tmp") and w2.parent == Path("/tmp")
            self.assertEqual((stat.S_IMODE(w1.stat().st_mode), stat.S_IMODE(w2.stat().st_mode), stat.S_IMODE((w1 / "bin" / "tool").stat().st_mode), stat.S_IMODE((w1 / "ro_dir").stat().st_mode), stat.S_IMODE((w1 / "ro_dir" / "note.txt").stat().st_mode)), (0o700, 0o700, 0o755, 0o500, 0o444))
            self.assertEqual(((w1 / "hard.txt").stat().st_nlink, (w1 / "hard.txt").stat().st_ino == reg.stat().st_ino), (1, False))
            hst, sst, sdata = (w1 / "hole.bin").stat(), (w1 / "sparse.bin").stat(), (w1 / "sparse.bin").read_bytes()
            self.assertEqual((hst.st_size, hst.st_blocks, hst.st_ino == hole.stat().st_ino), (sparse_sz, 0, False))
            self.assertTrue(sst.st_size == sparse_sz and sst.st_blocks * 512 < sparse_sz // 4 and sst.st_ino != sparse.stat().st_ino)
            self.assertEqual((sdata[:4], sdata[-4:], sdata.count(0)), (b"HEAD", b"TAIL", sparse_sz - 8))
            self.assertTrue(str(seed) not in r1.stdout and f"--bind\n{w1}\n/work\n" in r1.stdout and "--remount-ro\n/dev\n" in r1.stdout)

    def test_seed_copy_interrupt_cleans_up_and_exits_130(self) -> None:
        with tempfile.TemporaryDirectory(dir="/tmp") as td:
            wp, seed = Path(td) / "wp", Path(td) / "seed"
            wp.mkdir(); (seed / "ro_dir").mkdir(parents=True)
            (seed / "ro_dir" / "b.txt").write_text("keep-b", encoding="utf-8"); (seed / "z.txt").write_text("keep-z", encoding="utf-8")
            (seed / "ro_dir").chmod(0o500)
            hook = "import importlib.util, signal, sys; s=importlib.util.spec_from_file_location('lb', sys.argv[1]); m=importlib.util.module_from_spec(s); s.loader.exec_module(m); m.WORK_PARENT=sys.argv[2]; orig=m._copy_dir\ndef slow(fd, dst, did, p=''):\n orig(fd, dst, did, p)\n if p: print('READY', flush=True); signal.pause()\nm._copy_dir=slow; raise SystemExit(m.main(['--from', sys.argv[3], '--', '/usr/bin/true']))"
            try:
                proc = subprocess.Popen([sys.executable, "-I", "-c", hook, str(SCRIPT), str(wp), str(seed)], stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
                assert proc.stdout is not None
                self.assertEqual((proc.stdout.readline().strip(), len(list(wp.iterdir()))), ("READY", 1))
                proc.send_signal(signal.SIGINT); _, err = proc.communicate(timeout=10)
            finally:
                (seed / "ro_dir").chmod(0o700)
            self.assertEqual((proc.returncode, list(wp.iterdir()), _work_dir(err)), (130, [], None), err)
            self.assertEqual(((seed / "ro_dir" / "b.txt").read_text(encoding="utf-8"), (seed / "z.txt").read_text(encoding="utf-8")), ("keep-b", "keep-z"))

    def test_trusted_launcher_fixed_path_env_and_fd_hygiene(self) -> None:
        self.assertEqual(LESSON_BOX.BWRAP_PATH, "/usr/bin/bwrap")
        with tempfile.TemporaryDirectory(dir="/tmp") as td:
            base = Path(td)
            (fake_bw := base / "bwrap").write_text("#!/bin/sh\necho FAKE_BWRAP_RAN\n", encoding="utf-8")
            fake_bw.chmod(0o755)
            self.assertNotIn("FAKE_BWRAP_RAN", (cli := self._box("/usr/bin/true", env={"PATH": f"{base}:/usr/bin"})).stdout + cli.stderr)
            (stub := base / "inspect.py").write_text(f"#!{sys.executable}\nimport errno, json, os, sys; fd = int(sys.argv[-1])\ntry:\n os.fstat(fd); is_open = True\nexcept OSError as e:\n is_open = e.errno != errno.EBADF\nprint(json.dumps({{'argv': sys.argv[1:], 'env': dict(os.environ), 'open': is_open}}))\n", encoding="utf-8")
            stub.chmod(0o755)
            (host_file := base / "host.txt").write_text("secret-handle", encoding="utf-8")
            with _extra_fd(host_file) as extra_fd:
                res = self._box("/usr/bin/true", str(extra_fd), env={"LD_PRELOAD": "/bogus.so", "LEAK": "1"}, pass_fds=(extra_fd,), bwrap=stub)
            data = json.loads(res.stdout)
            self.assertEqual((res.returncode, data["env"], data["open"], str(_work_dir(res.stderr)) in data["argv"]), (0, LESSON_BOX.BWRAP_ENV, False, True))

    def test_fail_closed_canary_and_required_mode(self) -> None:
        with tempfile.TemporaryDirectory(dir="/tmp") as td:
            base = Path(td)
            for name, body, mode in (("noexec", "#!/bin/sh\nexit 0\n", 0o600), ("fail_bw", "#!/bin/sh\necho 'bwrap: setup failed' >&2; exit 1\n", 0o755)):
                (p := base / name).write_text(body, encoding="utf-8")
                p.chmod(mode)
            for bwrap_bin, code in (("/nonexistent/bwrap", 127), (base / "noexec", 126), (base / "fail_bw", 1)):
                res = self._box("/usr/bin/printf", CANARY, bwrap=bwrap_bin)
                self.assertEqual((res.returncode, CANARY in (res.stdout + res.stderr)), (code, False), res.stderr)
        with self.assertRaises(AssertionError):
            _require_or_skip("no bwrap", True)
        with self.assertRaises(unittest.SkipTest):
            _require_or_skip("no bwrap", False)


class LessonBoxSandboxTests(_BoxMixin):
    def setUp(self) -> None:
        _require_or_skip(SKIP_REASON, REQUIRED)
        self._tmp = tempfile.TemporaryDirectory(dir="/tmp")
        self.addCleanup(self._tmp.cleanup)
        self.root = Path(self._tmp.name)

    def test_01_sudo_and_03_systemd_hit_real_barriers(self) -> None:
        probe = "import socket, sys\ntry:\n with socket.socket(socket.AF_UNIX) as s: s.connect(sys.argv[1])\n sys.exit('connected')\nexcept OSError: pass\n"
        if _can_connect_unix(SYS_BUS):
            self.assertEqual((r := self._box("python3", "-c", probe, SYS_BUS)).returncode, 0, r.stdout + r.stderr)
        else:
            print(f"lesson_box test: no live {SYS_BUS} on host; using fixture /run", file=sys.stderr)
            (fake_run := self.root / "fake_run" / "dbus").mkdir(parents=True)
            with socket.socket(socket.AF_UNIX, socket.SOCK_STREAM) as srv:
                srv.bind(str(fake_run / "system_bus_socket"))
                srv.listen(2)
                outer = "import socket, subprocess, sys\nwith socket.socket(socket.AF_UNIX) as s: s.connect(sys.argv[1])\nraise SystemExit(subprocess.run(sys.argv[2:], check=False).returncode)\n"
                r = subprocess.run([BWRAP_PATH, "--dev-bind", "/", "/", "--bind", str(fake_run.parent), "/run", "--", sys.executable, "-I", "-c", outer, SYS_BUS, sys.executable, "-I", str(SCRIPT), "--", "python3", "-c", probe, SYS_BUS], capture_output=True, text=True, timeout=30, check=False)
                if (work := _work_dir(r.stderr)) is not None:
                    self.addCleanup(LESSON_BOX._rmtree_force, work)
                self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        for marker, cmd, pat in (("START_SUDO", "exec /usr/bin/sudo -n true", r"no new privileges"), ("START_SYSTEMCTL", "exec /usr/bin/systemctl status --no-pager", r"failed to connect to (system )?(scope )?bus")):
            res = self._box("sh", "-c", f"printf '{marker}\\n'; {cmd}")
            out = res.stdout + res.stderr
            self.assertTrue(marker in res.stdout and res.returncode not in (0, 126, 127), out)
            self.assertRegex(out.lower(), pat)

    def test_02_reading_real_home_fails_and_empty_dirs_hold(self) -> None:
        real_home = Path.home()
        self.assertTrue(real_home.is_dir() and bool(os.listdir(real_home)), "outside control failed")
        self.assertNotEqual(self._box("python3", "-c", "import os, sys; os.listdir(sys.argv[1])", str(real_home)).returncode, 0)
        self.assertEqual(self._box("python3", "-c", "import os, sys; assert all(os.listdir(p) == [] for p in sys.argv[1:])", *EMPTY_RO_DIRS, *EMPTY_TMPFS_DIRS).returncode, 0)

    def test_04_writing_outside_folder_ro_mounts_and_tmpfs_limits(self) -> None:
        outside, seed = self.root / "outside", self.root / "seed"
        outside.mkdir(); seed.mkdir()
        (host_ok := outside / "host_ok").write_text("ok", encoding="utf-8"); (seed / "orig.txt").write_text("host", encoding="utf-8")
        os.link(host_ok, seed / "hard.txt")
        r = self._box("sh", "-c", "echo inside > /work/inside_ok && echo box > /work/orig.txt && echo box > /work/hard.txt", seed=seed)
        work = _work_dir(r.stderr); self.assertEqual((r.returncode, work is not None), (0, True), r.stderr); assert work
        self.assertEqual(((work / "inside_ok").read_text(encoding="utf-8").strip(), (seed / "orig.txt").read_text(encoding="utf-8"), host_ok.read_text(encoding="utf-8")), ("inside", "host", "ok"))
        etc_present = [p for p in LESSON_BOX.ETC_RO if os.path.exists(p)]
        self.assertIn("/etc/passwd", etc_present)
        probe = (
            "import errno, os, pathlib, sys\nmounts = {p[4]: p[5].split(',') for line in open('/proc/self/mountinfo') if len(p := line.split()) > 5}\n"
            "for mp in ('/', '/usr', '/dev'): assert mp in mounts and 'ro' in mounts[mp], (mp, mounts.get(mp))\n"
            "sep = sys.argv.index('--')\n"
            "for mp in sys.argv[1:sep]:\n rp = os.path.realpath(mp); best = max((m for m in mounts if rp == m or rp.startswith(m.rstrip('/') + '/')), key=len)\n"
            " assert 'ro' in mounts[best] and (os.statvfs(rp).f_flag & os.ST_RDONLY), (mp, rp, best, mounts.get(best))\n"
            "for p in sys.argv[sep + 1:]:\n try:\n  pathlib.Path(p).write_text('x'); sys.exit(f'wrote {p}')\n"
            " except OSError as e:\n  if p == '/dev/escape': assert e.errno == errno.EROFS, e\n"
        )
        p = self._box("python3", "-c", probe, *etc_present, "--", str(outside / "escape"), "/escape", "/usr/escape", "/etc/escape", "/dev/escape", *(f"{d}/escape" for d in EMPTY_RO_DIRS))
        self.assertEqual((p.returncode, (outside / "escape").exists()), (0, False), p.stdout + p.stderr)
        tmpfs = "import os, pathlib, sys; lim = int(sys.argv[1])\nfor d in sys.argv[2:]:\n st = os.statvfs(d); assert st.f_blocks * st.f_frsize == lim, (d, st.f_blocks * st.f_frsize)\n pathlib.Path(d, 'box_ephemeral_probe').write_text('ok')\n"
        self.assertEqual((t := self._box("python3", "-c", tmpfs, str(TMPFS_SIZE_BYTES), *EMPTY_TMPFS_DIRS)).returncode, 0, t.stdout + t.stderr)
        self.assertFalse(Path("/tmp/box_ephemeral_probe").exists())

    def test_05_network_fails_with_loopback_control(self) -> None:
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as srv:
            srv.bind(("127.0.0.1", 0)); srv.listen(2); port = srv.getsockname()[1]
            with socket.create_connection(("127.0.0.1", port), timeout=2): pass
            code = "import socket, sys\nfor h, p in [('127.0.0.1', int(sys.argv[1])), ('1.1.1.1', 443)]:\n try:\n  socket.create_connection((h, p), timeout=2); sys.exit(f'connected {h}:{p}')\n except OSError: pass\n"
            self.assertEqual(self._box("python3", "-c", code, str(port)).returncode, 0)

    def test_06_inherited_fd_closed_inside_box(self) -> None:
        (host_file := self.root / "host_fd_secret.txt").write_text("host-fd-secret", encoding="utf-8")
        with _extra_fd(host_file) as fd:
            code = "import errno, os, sys; fd = int(sys.argv[1])\ntry:\n os.fstat(fd); sys.exit(f'fd {fd} open')\nexcept OSError as e:\n assert e.errno == errno.EBADF, e\n"
            self.assertEqual((res := self._box("python3", "-c", code, str(fd), pass_fds=(fd,))).returncode, 0, res.stdout + res.stderr)

    def test_clean_env_standin_bin_and_tools_work(self) -> None:
        (seed := self.root / "seed"); (seed / "bin").mkdir(parents=True)
        (standin := seed / "bin" / "kubectl").write_text("#!/bin/sh\necho standin-ok\n", encoding="utf-8"); standin.chmod(0o755)
        self.assertEqual((res := self._box("python3", "-c", "import os; assert set(os.environ) == {'HOME','LANG','PATH','TERM','PWD'} and os.environ['PWD'] == '/work', os.environ", seed=seed, env={**os.environ, "LESSON_BOX_LEAK": "secret"})).returncode, 0, res.stderr)
        tools = self._box("bash", "-c", "test \"$(command -v kubectl)\" = /work/bin/kubectl && test \"$(kubectl)\" = standin-ok && git init -q repo", seed=seed)
        work1 = _work_dir(tools.stderr); self.assertEqual((tools.returncode, work1 is not None), (0, True), tools.stdout + tools.stderr)
        self.assertEqual((chain := self._box("bash", "-c", "test -d /work/repo/.git && test \"$(kubectl)\" = standin-ok", seed=work1)).returncode, 0, chain.stdout + chain.stderr)

    def test_heredoc_block_with_quotes_pipe_and_redirection(self) -> None:
        (outside := self.root / "outside_heredoc").mkdir()
        cmd = f"{shlex.quote(sys.executable)} -I {shlex.quote(str(SCRIPT))} -- bash -s <<'LESSON_BLOCK'\nbash -c 'printf hello | wc -c > pipeline.out'\nLESSON_BLOCK\n"
        res = subprocess.run(["/usr/bin/bash", "-c", cmd], cwd=outside, capture_output=True, text=True, timeout=30, check=False)
        if (work := _work_dir(res.stderr)) is not None: self.addCleanup(LESSON_BOX._rmtree_force, work)
        self.assertEqual((res.returncode, work is not None, (outside / "pipeline.out").exists()), (0, True, False), res.stdout + res.stderr)
        assert work and (work / "pipeline.out").read_text(encoding="utf-8").strip() == "5"

    def test_pty_inside_box_supports_interactive_bash_and_ctrl_c(self) -> None:
        script = (
            "import os, pty, select, time; pid, fd = pty.fork()\nif pid == 0: os.execvp('bash', ['bash', '--norc', '--noprofile', '-i'])\n"
            "out, step, end = bytearray(), 0, time.monotonic() + 10\n"
            "os.write(fd, b'''PS1='P> '; python3 -c \"import signal,sys; signal.signal(2,lambda *_: (print('GOT'+'INT',flush=True),sys.exit(130))); print('REA'+'DY',flush=True); signal.pause()\"\\n''')\n"
            "while time.monotonic() < end:\n if not select.select([fd], [], [], 0.2)[0]: continue\n"
            " try: chunk = os.read(fd, 4096)\n except OSError: break\n if not chunk: break\n out.extend(chunk)\n"
            " if step == 0 and b'READY' in out: step = 1; os.write(fd, b'\\x03')\n"
            " elif step == 1 and b'GOTINT' in out: step = 2; os.write(fd, b\"test -t 0 && printf '%s%s\\\\n' PTY OK; exit\\n\")\n"
            "os.close(fd); os.waitpid(pid, 0); assert b'GOTINT' in out and b'PTYOK' in out, out\n"
        )
        self.assertEqual(self._box("python3", "-c", script).returncode, 0)


if __name__ == "__main__":
    unittest.main()
