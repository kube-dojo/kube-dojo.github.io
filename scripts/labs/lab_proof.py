#!/usr/bin/env python3
"""Prove a KubeDojo lab: run a page's hands-on blocks and check every statement.

A proof file (JSON, schema kubedojo-lab-proof/1) binds one page by its SHA-256
and lists every fenced block of the page's lab section with its digest. The
runner refuses to start when the page, the block inventory or the statement
split differs from the proof, or when a required block cannot run.

Each required bash block is split into top-level statements, the commands a
learner's shell runs one after another: separated by newlines, by `;` or by
`&`. Bash's own parser decides the split (`bash -n` on each candidate prefix),
so the runner has no Bash grammar of its own, and the statements together are
the block's exact bytes. All statements of all blocks run in ONE Bash process,
in page order, so variables, functions, aliases and the working directory carry
over as they do for a learner. The runner records the exit status of every
statement. A non-zero status fails the block unless the proof marks that
statement as an expected failure, which must then exit non-zero AND print the
text the proof names. That catches the two shapes errexit and ERR traps miss:
a failed `&&` list (`false && echo unreachable`) and a failure followed by a
later successful command (`false; echo later-pass`).

A status can still be masked INSIDE one statement: a function body, an if
branch, a `{ ...; }` group or a pipeline reports only its last command. The
proof covers those critical operations explicitly: `expect_output` texts the
block must print and `verify` commands that run after the block in a subshell
of the lab shell and must exit 0.

A block can also declare `preconditions`: commands that run in a subshell of
the lab shell just BEFORE the block's first statement and must exit 0, or the
block fails without running. They pin the starting state the block's claim
depends on, for example that a package is absent before the block that
installs it, so an idempotent install cannot pass on a machine that already
has the package.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import shlex
import shutil
import signal
import subprocess
import sys
import time
from dataclasses import dataclass, field
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from extract_lab_blocks import SECTION, Fence, fenced_blocks

SCHEMA = "kubedojo-lab-proof/1"
ROOT = Path(__file__).resolve().parents[2]
MAX_TIMEOUT = 3600
_HEX64 = re.compile(r"[0-9a-f]{64}")
_TOP_KEYS = {"schema", "page", "page_sha256", "section", "timeout_seconds", "blocks"}
_BLOCK_KEYS = {
    "n",
    "heading",
    "line",
    "lang",
    "sha256",
    "statements",
    "run",
    "reason",
    "expect_failures",
    "expect_output",
    "verify",
    "preconditions",
}
_EXPECTATIONS = ("expect_failures", "expect_output", "verify", "preconditions")


class ProofError(Exception):
    """The proof does not bind to the page, or a required block cannot run (exit 2)."""


# ---------------------------------------------------------------------------
# Statement split: Bash's parser decides where a top-level statement ends.


def _bash() -> str:
    bash = shutil.which("bash")
    if bash is None:
        raise ProofError("bash not found on PATH")
    return bash


def _parse(text: str) -> subprocess.CompletedProcess[bytes]:
    # -n reads and parses without executing. A minimal environment keeps
    # BASH_ENV and the caller's locale out of the parse.
    return subprocess.run(
        [_bash(), "--noprofile", "--norc", "-n"],
        input=text.encode(),
        capture_output=True,
        check=False,
        env={"PATH": os.environ.get("PATH", ""), "LC_ALL": "C"},
    )


def _complete(text: str) -> bool:
    """True when TEXT parses as complete commands with no pending here-document."""
    result = _parse(text)
    # A here-document cut off by end of input parses with exit 0 and a warning.
    return result.returncode == 0 and not result.stderr


def _escaped(text: str, i: int) -> bool:
    n = 0
    while i - n - 1 >= 0 and text[i - n - 1] == "\\":
        n += 1
    return n % 2 == 1


def _separator(text: str, start: int, i: int) -> bool:
    """True when text[i] (a newline, ; or &) ends a top-level statement."""
    char = text[i]
    if _escaped(text, i):
        return False  # backslash-newline continues the line; \; and \& are words
    before, after = text[i - 1 : i], text[i + 1 : i + 2]
    if char == ";" and (after in (";", "&") or before == ";"):
        return False  # ;; ;& ;;& end case items
    if char == "&" and (after in ("&", ">") or before in ("&", "|", "<", ">")):
        return False  # && &> >& <& |&
    prefix = text[start:i]
    if not _complete(prefix):
        return False  # inside quotes, $( ), a compound command or a here-document
    # An unmatched quote after the prefix parses only when the prefix ends in
    # a comment, where ; and & are plain text. A newline always ends a comment.
    return char == "\n" or not _complete(prefix + " '")


def _has_code(text: str) -> bool:
    return any(
        s and not s.startswith("#")
        for s in (line.strip() for line in text.splitlines())
    )


def split_statements(text: str) -> list[str]:
    """Partition TEXT into top-level statements; "".join(result) == TEXT."""
    pieces: list[str] = []
    start = 0
    for i, char in enumerate(text):
        if char in "\n;&" and _separator(text, start, i):
            pieces.append(text[start : i + 1])
            start = i + 1
    if start < len(text):
        tail = text[start:]
        if _has_code(tail) and not _complete(tail):
            message = _parse(tail).stderr.decode(errors="replace").strip()
            raise ProofError(
                f"bash cannot parse the block from offset {start}: {message}"
            )
        pieces.append(tail)
    statements: list[str] = []
    carry = ""
    for piece in pieces:  # blank and comment-only pieces join the next statement
        carry += piece
        if _has_code(carry):
            statements.append(carry)
            carry = ""
    if not statements:
        raise ProofError("the block has no command")
    statements[-1] += carry
    if "".join(statements) != text:
        raise ProofError("internal error: statements do not reproduce the block")
    return statements


# ---------------------------------------------------------------------------
# Proof file and page binding.


@dataclass
class Block:
    n: int
    fence: Fence
    spec: dict
    statements: list[str] = field(default_factory=list)

    @property
    def text(self) -> str:
        return "".join(self.fence.body)

    def line_of(self, s: int) -> int:
        """Page line where statement s (1-based) has its first non-blank character."""
        before = "".join(self.statements[: s - 1])
        stmt = self.statements[s - 1]
        lead = len(stmt) - len(stmt.lstrip())
        return self.fence.first + (before + stmt[:lead]).count("\n")


@dataclass
class Proof:
    path: Path
    sha256: str
    page_rel: str
    page_sha256: str
    timeout: int
    blocks: list[Block]


def _sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def _strings(value: object, what: str) -> list[str]:
    if (
        not isinstance(value, list)
        or not value
        or not all(isinstance(v, str) and v.strip() for v in value)
    ):
        raise ProofError(f"{what} must be a non-empty list of non-empty strings")
    return value


def _validate_block(spec: object, n: int) -> dict:
    if not isinstance(spec, dict):
        raise ProofError(f"block {n}: must be an object")
    unknown = set(spec) - _BLOCK_KEYS
    if unknown:
        raise ProofError(f"block {n}: unknown keys {sorted(unknown)}")
    for key, kind in (
        ("n", int),
        ("heading", str),
        ("line", int),
        ("lang", str),
        ("sha256", str),
        ("run", str),
    ):
        if not isinstance(spec.get(key), kind) or isinstance(spec.get(key), bool):
            raise ProofError(f"block {n}: '{key}' must be a {kind.__name__}")
    if spec["n"] != n:
        raise ProofError(
            f"block {n}: 'n' is {spec['n']}; blocks must be numbered 1, 2, ... in page order"
        )
    if not _HEX64.fullmatch(spec["sha256"]):
        raise ProofError(f"block {n}: 'sha256' must be 64 lowercase hex digits")
    if spec["run"] == "skip":
        if not isinstance(spec.get("reason"), str) or not spec["reason"].strip():
            raise ProofError(f"block {n}: a skipped block needs a non-empty 'reason'")
        extra = [k for k in ("statements", *_EXPECTATIONS) if k in spec]
        if extra:
            raise ProofError(f"block {n}: a skipped block cannot carry {extra}")
        return spec
    if spec["run"] != "required":
        raise ProofError(
            f"block {n}: 'run' must be 'required' or 'skip', not {spec['run']!r}"
        )
    if "reason" in spec:
        raise ProofError(f"block {n}: 'reason' belongs to skipped blocks only")
    if spec["lang"] != "bash":
        raise ProofError(
            f"block {n}: unsupported required block: a ```{spec['lang'] or '(none)'} "
            "block cannot run; only bash blocks can be required"
        )
    count = spec.get("statements")
    if not isinstance(count, int) or isinstance(count, bool) or count < 1:
        raise ProofError(
            f"block {n}: a required block needs 'statements', a positive integer"
        )
    if "expect_output" in spec:
        _strings(spec["expect_output"], f"block {n}: 'expect_output'")
    for key, label in (("preconditions", "precondition"), ("verify", "verify")):
        if key in spec:
            for command in _strings(spec[key], f"block {n}: '{key}'"):
                if not _complete(command):
                    raise ProofError(
                        f"block {n}: {label} command does not parse: {command}"
                    )
    failures = spec.get("expect_failures", [])
    if "expect_failures" in spec and (not isinstance(failures, list) or not failures):
        raise ProofError(f"block {n}: 'expect_failures' must be a non-empty list")
    seen: set[int] = set()
    for item in failures:
        if not isinstance(item, dict) or set(item) != {"statement", "output"}:
            raise ProofError(
                f"block {n}: each expected failure is {{'statement': N, 'output': [...]}}"
            )
        s = item["statement"]
        if (
            not isinstance(s, int)
            or isinstance(s, bool)
            or not 1 <= s <= count
            or s in seen
        ):
            raise ProofError(
                f"block {n}: expected failure statement {s!r} is not a distinct "
                f"statement number from 1 to {count}"
            )
        seen.add(s)
        _strings(
            item["output"], f"block {n}: expected failure of statement {s}: 'output'"
        )
    return spec


def load_proof(path: Path, root: Path) -> Proof:
    """Validate PATH and bind it to its page; raise ProofError with the reason."""
    try:
        raw = path.read_bytes()
        data = json.loads(raw)
    except (OSError, ValueError) as exc:
        raise ProofError(f"cannot read proof {path}: {exc}") from exc
    if not isinstance(data, dict) or set(data) != _TOP_KEYS:
        raise ProofError(f"proof keys must be exactly {sorted(_TOP_KEYS)}")
    if data["schema"] != SCHEMA:
        raise ProofError(f"schema must be {SCHEMA!r}")
    page_rel, section, timeout = data["page"], data["section"], data["timeout_seconds"]
    if (
        not isinstance(page_rel, str)
        or Path(page_rel).is_absolute()
        or ".." in Path(page_rel).parts
    ):
        raise ProofError("'page' must be a path relative to the repository root")
    if not isinstance(section, str) or not section.startswith("## "):
        raise ProofError("'section' must be a '## ' heading")
    if (
        not isinstance(timeout, int)
        or isinstance(timeout, bool)
        or not 1 <= timeout <= MAX_TIMEOUT
    ):
        raise ProofError(
            f"'timeout_seconds' must be an integer from 1 to {MAX_TIMEOUT}"
        )
    if not isinstance(data["page_sha256"], str) or not _HEX64.fullmatch(
        data["page_sha256"]
    ):
        raise ProofError("'page_sha256' must be 64 lowercase hex digits")
    if not isinstance(data["blocks"], list) or not data["blocks"]:
        raise ProofError("'blocks' must be a non-empty list")
    specs = [_validate_block(spec, n) for n, spec in enumerate(data["blocks"], start=1)]

    page = root / page_rel
    try:
        page_bytes = page.read_bytes()
        fences = fenced_blocks(
            page_bytes.decode("utf-8").splitlines(keepends=True), section
        )
    except (OSError, UnicodeDecodeError, ValueError) as exc:
        raise ProofError(f"cannot read the lab section of {page_rel}: {exc}") from exc
    actual = _sha256(page_bytes)
    if actual != data["page_sha256"]:
        raise ProofError(
            f"{page_rel} has SHA-256 {actual}; the proof binds {data['page_sha256']}. "
            "Regenerate the inventory and review every block again."
        )
    blocks: list[Block] = []
    for n in range(1, max(len(specs), len(fences)) + 1):
        spec = specs[n - 1] if n <= len(specs) else None
        fence = fences[n - 1] if n <= len(fences) else None
        if fence is None:
            raise ProofError(
                f"block {n} ({spec['heading']!r}, line {spec['line']}) is missing: "
                f"the page has {len(fences)} fenced blocks in {section!r}"
            )
        if spec is None:
            raise ProofError(
                f"the page has a block {n} ({fence.heading!r}, line {fence.first}) "
                "that the proof does not list"
            )
        got = {
            "heading": fence.heading,
            "line": fence.first,
            "lang": fence.lang,
            "sha256": _sha256("".join(fence.body).encode()),
        }
        diff = [
            f"{k} {spec[k]!r} != page {v!r}" for k, v in got.items() if spec[k] != v
        ]
        if diff:
            raise ProofError(f"block {n} does not match the page: {'; '.join(diff)}")
        block = Block(n, fence, spec)
        if spec["run"] == "required":
            try:
                block.statements = split_statements(block.text)
            except ProofError as exc:
                raise ProofError(
                    f"block {n} (line {fence.first}): unsupported required block: {exc}"
                ) from exc
            if len(block.statements) != spec["statements"]:
                raise ProofError(
                    f"block {n}: bash splits it into {len(block.statements)} statements; "
                    f"the proof says {spec['statements']}"
                )
        blocks.append(block)
    return Proof(path, _sha256(raw), page_rel, actual, timeout, blocks)


def inventory(page: Path, root: Path, section: str) -> dict:
    """Return a proof skeleton for PAGE. Skipped blocks still need a reason."""
    page_bytes = page.read_bytes()
    fences = fenced_blocks(
        page_bytes.decode("utf-8").splitlines(keepends=True), section
    )
    blocks = []
    for n, fence in enumerate(fences, start=1):
        spec: dict = {
            "n": n,
            "heading": fence.heading,
            "line": fence.first,
            "lang": fence.lang,
            "sha256": _sha256("".join(fence.body).encode()),
        }
        try:
            statements = (
                split_statements("".join(fence.body)) if fence.lang == "bash" else []
            )
        except ProofError as exc:
            print(
                f"block {n} (line {fence.first}): unsupported: {exc}", file=sys.stderr
            )
            statements = []
        if statements:
            spec.update(statements=len(statements), run="required")
            block = Block(n, fence, spec, statements)
            for s, stmt in enumerate(statements, start=1):
                first = stmt.strip().splitlines()[0][:100]
                print(
                    f"block {n} statement {s} (line {block.line_of(s)}): {first}",
                    file=sys.stderr,
                )
        else:
            spec.update(run="skip", reason="")
        blocks.append(spec)
    try:
        rel = page.resolve().relative_to(root.resolve()).as_posix()
    except ValueError as exc:
        raise ProofError(f"{page} is outside the repository root {root}") from exc
    return {
        "schema": SCHEMA,
        "page": rel,
        "page_sha256": _sha256(page_bytes),
        "section": section,
        "timeout_seconds": 600,
        "blocks": blocks,
    }


# ---------------------------------------------------------------------------
# Run: one generated Bash script holds every statement verbatim.

_PRELUDE = r"""# Generated by scripts/labs/lab_proof.py from {proof}; do not edit.
__lp_results={results}
__lp_out={out}
__lp_stop=0
__lp_rc=0
# Plain exec: with a command word in front, the redirections would last for
# that command only.
exec 7>&1 8>&2
shopt -s expand_aliases
__lp_begin() {{  # block statement page-line
  if (( __lp_stop )); then builtin printf 'S\t%s\t%s\n' "$1" "$2" >>"$__lp_results"; return 1; fi
  builtin printf '::group::Block %s, statement %s (page line %s)\n' "$1" "$2" "$3"
  builtin printf '%s\n' "$(<"$__lp_out/b$1s$2.sh")"
  builtin printf -- '--- output\n'
  builtin printf 'B\t%s\t%s\n' "$1" "$2" >>"$__lp_results"
  exec >"$__lp_out/b$1s$2.stdout" 2>"$__lp_out/b$1s$2.stderr"
}}
__lp_restore() {{ return "$__lp_rc"; }}
__lp_end() {{  # status block statement expected(pass|fail)
  __lp_rc=$1
  exec 1>&7 2>&8
  builtin printf '%s\n' "$(<"$__lp_out/b$2s$3.stdout")"
  builtin printf '%s\n' "$(<"$__lp_out/b$2s$3.stderr")" >&2
  builtin printf -- '--- exit %s\n::endgroup::\n' "$1"
  builtin printf 'E\t%s\t%s\t%s\n' "$2" "$3" "$1" >>"$__lp_results"
  if [[ $4 == pass && $1 != 0 || $4 == fail && $1 == 0 ]]; then __lp_stop=1; fi
}}
__lp_check() {{  # row(P|V) file-tag(p|v) label block index command
  if (( __lp_stop )); then return 0; fi
  builtin printf '::group::Block %s, %s %s\n%s\n--- output\n' "$4" "$3" "$5" "$6"
  ( builtin eval "$6" ) </dev/null >"$__lp_out/b$4$2$5.stdout" 2>"$__lp_out/b$4$2$5.stderr"
  builtin set -- "$1" "$2" "$4" "$5" "$?"
  builtin printf '%s\n' "$(<"$__lp_out/b$3$2$4.stdout")"
  builtin printf '%s\n' "$(<"$__lp_out/b$3$2$4.stderr")" >&2
  builtin printf -- '--- exit %s\n::endgroup::\n' "$5"
  builtin printf '%s\t%s\t%s\t%s\n' "$1" "$3" "$4" "$5" >>"$__lp_results"
  if [[ $5 != 0 ]]; then __lp_stop=1; fi
}}
"""


def write_script(proof: Proof, work: Path) -> Path:
    out = work / "out"
    out.mkdir(parents=True)
    parts = [
        _PRELUDE.format(
            proof=proof.path.name,
            results=shlex.quote(str(work / "results.tsv")),
            out=shlex.quote(str(out)),
        )
    ]
    for block in proof.blocks:
        if block.spec["run"] != "required":
            continue
        failing = {f["statement"] for f in block.spec.get("expect_failures", [])}
        for i, command in enumerate(block.spec.get("preconditions", []), start=1):
            parts.append(
                f"__lp_check P p precondition {block.n} {i} {shlex.quote(command)}\n"
            )
        for s, stmt in enumerate(block.statements, start=1):
            (out / f"b{block.n}s{s}.sh").write_text(stmt, encoding="utf-8")
            expected = "fail" if s in failing else "pass"
            body = stmt if stmt.endswith("\n") else stmt + "\n"
            parts.append(
                f"if __lp_begin {block.n} {s} {block.line_of(s)}; then __lp_restore\n"
                f'{body}__lp_end "$?" {block.n} {s} {expected}\nfi\n'
            )
        for i, command in enumerate(block.spec.get("verify", []), start=1):
            parts.append(
                f"__lp_check V v verify {block.n} {i} {shlex.quote(command)}\n"
            )
    parts.append(
        "if (( ! __lp_stop )); then builtin printf 'D\\n' >>\"$__lp_results\"; fi\n"
    )
    script = work / "run.sh"
    script.write_text("".join(parts), encoding="utf-8")
    return script


def execute(script: Path, work: Path, timeout: int) -> tuple[int | None, bool]:
    """Run SCRIPT in a fresh Bash; return (exit status, timed out)."""
    cwd = work / "cwd"
    cwd.mkdir()
    # Bash reads these from the environment and would change the lab shell.
    env = {
        k: v
        for k, v in os.environ.items()
        if k not in ("BASH_ENV", "ENV", "SHELLOPTS", "BASHOPTS")
    }
    sys.stdout.flush()
    proc = subprocess.Popen(
        [_bash(), "--noprofile", "--norc", str(script)],
        stdin=subprocess.DEVNULL,
        cwd=cwd,
        env=env,
        start_new_session=True,
    )
    timed_out = False
    try:
        rc: int | None = proc.wait(timeout=timeout)
    except subprocess.TimeoutExpired:
        timed_out = True
        _signal_group(proc.pid, signal.SIGTERM)
        try:
            rc = proc.wait(timeout=10)
        except subprocess.TimeoutExpired:
            _signal_group(proc.pid, signal.SIGKILL)
            rc = proc.wait()
    _signal_group(proc.pid, signal.SIGTERM)  # background jobs the lab left running
    return rc, timed_out


def _signal_group(pgid: int, sig: int) -> None:
    try:
        os.killpg(pgid, sig)
    except OSError:  # the group is already gone
        pass


@dataclass
class BlockResult:
    block: Block
    status: str  # PASS, FAIL, NOT RUN, SKIPPED
    detail: str
    ran: int = 0


def _read_streams(out: Path, statement: str) -> dict[str, str]:
    return {stream: (out / f"{statement}.{stream}").read_bytes().decode("utf-8", errors="replace")
            for stream in ("stdout", "stderr")}


def judge(proof: Proof, work: Path, timed_out: bool) -> tuple[list[BlockResult], bool, dict[str, int]]:
    """Compare the recorded rows with the proof; return per-block results and overall pass."""
    begun: set[tuple[int, int]] = set()
    ended: dict[tuple[int, int], int] = {}
    verified: dict[tuple[int, int], int] = {}
    held: dict[tuple[int, int], int] = {}
    done = False
    results_file = work / "results.tsv"
    rows = (
        results_file.read_text(encoding="utf-8").splitlines()
        if results_file.exists()
        else []
    )
    for row in rows:
        f = row.split("\t")
        if f[0] == "B":
            begun.add((int(f[1]), int(f[2])))
        elif f[0] == "E":
            ended[(int(f[1]), int(f[2]))] = int(f[3])
        elif f[0] == "V":
            verified[(int(f[1]), int(f[2]))] = int(f[3])
        elif f[0] == "P":
            held[(int(f[1]), int(f[2]))] = int(f[3])
        elif f[0] == "D":
            done = True
    out = work / "out"
    results: list[BlockResult] = []
    failed = False
    for block in proof.blocks:
        if block.spec["run"] != "required":
            results.append(BlockResult(block, "SKIPPED", block.spec["reason"]))
            continue
        expected = {
            f["statement"]: f["output"] for f in block.spec.get("expect_failures", [])
        }
        problem = ""
        ran = 0
        runnable = len(block.statements)  # 0 when a precondition did not hold
        for i, command in enumerate(block.spec.get("preconditions", []), start=1):
            rc = held.get((block.n, i))
            if rc is None:
                if not failed:
                    problem = f"precondition {i} has no exit status: " + (
                        f"the run hit its {proof.timeout}s timeout"
                        if timed_out
                        else "the lab shell exited"
                    )
                runnable = 0
                break
            if rc != 0:
                problem = (
                    f"precondition {i} exited {rc}, so the block did not run: {command}"
                )
                runnable = 0
                break
        for s in range(1, runnable + 1):
            key = (block.n, s)
            where = f"statement {s} (page line {block.line_of(s)})"
            if key not in ended:
                if key in begun:
                    problem = f"{where} never finished: " + (
                        f"the run hit its {proof.timeout}s timeout"
                        if timed_out
                        else "the lab shell exited"
                    )
                elif not failed:
                    problem = f"{where} never started: the lab shell stopped before it"
                break
            ran += 1
            rc = ended[key]
            text = "".join(_read_streams(out, f"b{block.n}s{s}").values())
            if s in expected:
                if rc == 0:
                    problem = f"{where} was expected to fail but exited 0"
                    break
                missing = [t for t in expected[s] if t not in text]
                if missing:
                    problem = f"{where} failed (exit {rc}) without the expected text {missing}"
                    break
            elif rc != 0:
                first = block.statements[s - 1].strip().splitlines()[0]
                problem = f"{where} exited {rc}: {first}"
                break
        if not problem and ran == len(block.statements):
            printed = "".join(
                "".join(_read_streams(out, f"b{block.n}s{s}").values())
                for s in range(1, ran + 1)
            )
            missing = [
                t for t in block.spec.get("expect_output", []) if t not in printed
            ]
            if missing:
                problem = f"the block did not print {missing}"
            for i, command in enumerate(block.spec.get("verify", []), start=1):
                if problem:
                    break
                rc = verified.get((block.n, i))
                if rc is None:
                    problem = f"verify {i} never ran: {command}"
                elif rc != 0:
                    problem = f"verify {i} exited {rc}: {command}"
        if problem:
            failed = True
            results.append(BlockResult(block, "FAIL", problem, ran))
        elif ran == len(block.statements):
            results.append(BlockResult(block, "PASS", "", ran))
        else:
            results.append(
                BlockResult(block, "NOT RUN", "an earlier block failed", ran)
            )
    if not failed and not done:
        failed = True
        results.append(
            BlockResult(
                proof.blocks[-1], "FAIL", "the run did not reach its end marker"
            )
        )
    statuses = {f"b{b}s{s}": rc for (b, s), rc in ended.items()}
    statuses.update({f"b{b}v{v}": rc for (b, v), rc in verified.items()})
    return results, not failed, statuses


def _md(text: str) -> str:
    return text.replace("|", "\\|").replace("\n", " ")


def summary(
    proof: Proof, results: list[BlockResult], passed: bool, rc: int | None, seconds: int
) -> str:
    required = [b for b in proof.blocks if b.spec["run"] == "required"]
    total = sum(len(b.statements) for b in required)
    ran = sum(r.ran for r in results if r.status in ("PASS", "FAIL", "NOT RUN"))
    first_fail = next((r for r in results if r.status == "FAIL"), None)
    verdict = (
        "PASS"
        if passed
        else f"FAIL: block {first_fail.block.n}: {first_fail.detail}"
        if first_fail
        else "FAIL"
    )
    bash_version = subprocess.run(
        [_bash(), "--version"], capture_output=True, text=True, check=False
    ).stdout.splitlines()[0]
    lines = [
        f"## Lab proof: {proof.path.name}",
        "",
        "| Field | Value |",
        "| --- | --- |",
        f"| Result | **{_md(verdict)}** |",
        f"| Page | `{proof.page_rel}` |",
        f"| Page SHA-256 | `{proof.page_sha256}` |",
        f"| Proof SHA-256 | `{proof.sha256}` |",
        f"| Blocks | {len(proof.blocks)} ({len(required)} required, {len(proof.blocks) - len(required)} skipped) |",
        f"| Statements finished | {ran} of {total} |",
        f"| Lab shell exit | {rc} |",
        f"| bash | {_md(bash_version)} |",
        f"| Run time | {seconds}s |",
        "",
        "| Block | Heading | Page line | Statements | Result | Detail |",
        "| --- | --- | --- | --- | --- | --- |",
    ]
    for r in results:
        count = len(r.block.statements) if r.block.spec["run"] == "required" else "-"
        lines.append(
            f"| {r.block.n} | {_md(r.block.fence.heading)} | {r.block.fence.first} | "
            f"{r.ran if count != '-' else '-'}/{count} | {r.status} | {_md(r.detail)} |"
        )
    return "\n".join(lines) + "\n"


def write_record(
    proof: Proof, work: Path, context: dict, results: list[BlockResult], statuses: dict[str, int]
) -> None:
    record = work / "record"
    record.mkdir()
    rows = {}
    for result in results:
        block = result.block
        for kind, commands in (("s", block.statements), ("v", block.spec.get("verify", []))):
            for index, command in enumerate(commands, start=1):
                key = f"b{block.n}{kind}{index}"
                if key not in statuses:
                    continue
                streams = _read_streams(work / "out", key)
                row = {
                    "command": command, "exit_status": statuses[key],
                    **{stream: {"text": text, "sha256": _sha256(text.encode())}
                       for stream, text in streams.items()},
                }
                raw = json.dumps(row, sort_keys=True, ensure_ascii=False, separators=(",", ":")).encode()
                (record / f"{key}.json").write_bytes(raw)
                rows[key] = _sha256(raw)
    index = {
        "schema": "kubedojo.lab_run.v1", **context,
        "proof": proof.path.as_posix(), "proof_sha256": proof.sha256,
        "page": proof.page_rel, "page_sha256": proof.page_sha256,
        "blocks": {str(result.block.n): result.status for result in results},
        "statements": rows,
    }
    (record / "index.json").write_text(
        json.dumps(index, sort_keys=True, ensure_ascii=False, separators=(",", ":")), encoding="utf-8"
    )


def run(proof: Proof, work: Path, record_context: dict | None = None) -> int:
    if work.exists() and any(work.iterdir()):
        raise ProofError(f"work directory {work} is not empty")
    work.mkdir(parents=True, exist_ok=True)
    script = write_script(proof, work)
    started = time.monotonic()
    rc, timed_out = execute(script, work, proof.timeout)
    results, passed, statuses = judge(proof, work, timed_out)
    if record_context is not None:
        write_record(proof, work, record_context, results, statuses)
    text = summary(proof, results, passed, rc, int(time.monotonic() - started))
    (work / "summary.md").write_text(text, encoding="utf-8")
    print(text)
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as handle:
            handle.write(text + "\n")
    for r in results:
        if r.status == "FAIL":
            print(
                f"::error title=Lab proof failed: {proof.path.name}::block {r.block.n} "
                f"({r.block.fence.heading}, page line {r.block.fence.first}): {r.detail}"
            )
    return 0 if passed else 1


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description=(
            "Prove a lab: run a page's hands-on bash blocks in one shell and fail on any failed statement.\n"
            "Use it for every lab proof instead of a temporary per-task workflow; it does not edit pages."
        ),
        epilog=(
            "Examples:\n"
            "  python3 -I scripts/labs/lab_proof.py inventory \\\n"
            "    src/content/docs/k8s/cka/part2-workloads-scheduling/module-2.2-deployments.md \\\n"
            "    > scripts/labs/proofs/cka-2.2-deployments.json\n"
            "  python3 -I scripts/labs/lab_proof.py check scripts/labs/proofs/cka-2.2-deployments.json\n"
            '  python3 -I scripts/labs/lab_proof.py run scripts/labs/fixtures/positive.json "$(mktemp -d)/run"\n\n'
            "Outputs: inventory prints a proof skeleton (JSON) on stdout and every statement on\n"
            "  stderr; check prints the bound blocks; run writes run.sh, results.tsv, out/ and\n"
            "  summary.md under WORK_DIR, prints the summary, and appends it to\n"
            "  $GITHUB_STEP_SUMMARY when that is set.\n"
            "Exit codes: 0 proof bound (check) or every required block passed (run); 1 a\n"
            "  required block failed, never finished or never ran; 2 the proof does not bind\n"
            "  to the page (digest, block inventory, statement split), a required block is\n"
            "  unsupported, the proof is invalid, or the work directory is not empty.\n"
            "Related: docs/labs/README.md, .github/workflows/lab-pilot.yml, kube-dojo #4155."
        ),
        formatter_class=argparse.RawDescriptionHelpFormatter,
    )
    parser.add_argument(
        "--root",
        type=Path,
        default=ROOT,
        help=f"repository root that proof page paths are relative to (default: {ROOT.name}, this checkout)",
    )
    sub = parser.add_subparsers(dest="command", required=True)
    inv = sub.add_parser("inventory", help="print a proof skeleton for a page")
    inv.add_argument(
        "page", type=Path, help="page Markdown file inside the repository root"
    )
    inv.add_argument(
        "--section", default=SECTION, help=f"lab section heading (default: {SECTION!r})"
    )
    chk = sub.add_parser(
        "check", help="bind a proof to its page without running anything"
    )
    chk.add_argument(
        "proof",
        type=Path,
        help="proof JSON, e.g. scripts/labs/proofs/cka-2.2-deployments.json",
    )
    run_p = sub.add_parser(
        "run", help="bind a proof, run its required blocks and judge every statement"
    )
    run_p.add_argument(
        "proof", type=Path, help="proof JSON, e.g. scripts/labs/fixtures/positive.json"
    )
    run_p.add_argument(
        "work_dir", type=Path, help="new or empty directory for the run's files"
    )
    run_p.add_argument("--record-context", type=Path, help="Write work_dir/record with hosted run metadata from this JSON file")
    args = parser.parse_args(argv)
    try:
        if args.command == "inventory":
            json.dump(
                inventory(args.page, args.root, args.section), sys.stdout, indent=2
            )
            sys.stdout.write("\n")
            return 0
        proof = load_proof(args.proof, args.root)
        if args.command == "check":
            for b in proof.blocks:
                count = (
                    f"{len(b.statements)} statements"
                    if b.statements
                    else f"skip: {b.spec['reason']}"
                )
                print(
                    f"block {b.n}\tline {b.fence.first}\t{b.fence.lang or '-'}\t{b.fence.heading}\t{count}"
                )
            print(f"{args.proof}: bound to {proof.page_rel} ({proof.page_sha256})")
            return 0
        context = None
        if args.record_context is not None:
            context = json.loads(args.record_context.read_bytes())
            if not isinstance(context, dict):
                raise ProofError("record context must be a JSON object")
        return run(proof, args.work_dir, context)
    except (ProofError, OSError, UnicodeDecodeError, ValueError) as exc:
        print(f"lab_proof: {exc}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())
