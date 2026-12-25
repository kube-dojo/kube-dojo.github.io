"""The frozen list of old lint findings may only shrink (#4882).

ESLint itself fails on a finding that is not in the list and on a row that no
longer matches. It cannot see that a change added rows to the list, for example
with ``--suppress-all``; this test compares the list with the first parent commit.
"""

import json
import subprocess
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[1]
ESLINT_BASELINE = "scripts/quality/eslint_baseline.json"


def grown_rows(previous: dict, current: dict) -> list[str]:
    """Rows of ``current`` that freeze more findings than ``previous`` did."""
    return [
        f"{path}: {rule} {previous.get(path, {}).get(rule, {}).get('count', 0)} -> {row['count']}"
        for path, rules in sorted(current.items())
        for rule, row in sorted(rules.items())
        if row["count"] > previous.get(path, {}).get(rule, {}).get("count", 0)
    ]


def _git(*args: str) -> str:
    return subprocess.run(["git", *args], cwd=REPO_ROOT, capture_output=True, text=True, check=True).stdout


def test_eslint_list_does_not_hide_new_findings():
    """Catches a change that freezes its own new ESLint finding instead of fixing it."""
    current = json.loads((REPO_ROOT / ESLINT_BASELINE).read_text(encoding="utf-8"))
    # In CI the first parent of the merge commit is the base branch. Without that
    # parent (a depth-1 checkout) git fails here: unknown is not a pass.
    if not _git("ls-tree", "--name-only", "HEAD^1", "--", ESLINT_BASELINE).strip():
        return  # The change that introduces the list has nothing to compare with.
    assert grown_rows(json.loads(_git("show", f"HEAD^1:{ESLINT_BASELINE}")), current) == []


def test_grown_rows_reports_a_new_file_a_new_rule_and_a_higher_count():
    """Catches a comparison that lets one of the three ways of growing pass."""
    previous = {"a.ts": {"r1": {"count": 2}}, "b.ts": {"r1": {"count": 1}}}
    assert grown_rows(previous, {"a.ts": {"r1": {"count": 1}}}) == []
    current = {"a.ts": {"r1": {"count": 3}, "r2": {"count": 1}}, "c.ts": {"r1": {"count": 1}}}
    assert grown_rows(previous, current) == ["a.ts: r1 2 -> 3", "a.ts: r2 0 -> 1", "c.ts: r1 0 -> 1"]
