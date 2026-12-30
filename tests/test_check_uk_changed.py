from __future__ import annotations

import importlib.util
import subprocess
import sys
from pathlib import Path

import pytest

REPO_ROOT = Path(__file__).resolve().parent.parent
SCRIPT = REPO_ROOT / "scripts" / "quality" / "check_uk_changed.py"


def _load_check_uk_changed():
    spec = importlib.util.spec_from_file_location("check_uk_changed_test", SCRIPT)
    assert spec is not None and spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    return module


check_uk_changed = _load_check_uk_changed()


def _run(paths: list[Path]) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        [sys.executable, str(SCRIPT)] + [str(path) for path in paths],
        text=True,
        capture_output=True,
        check=False,
        timeout=30,
    )


def test_check_uk_changed_reports_russicism(tmp_path: Path) -> None:
    path = tmp_path / "module.md"
    path.write_text(
        """# Переклад

Цей текст містить слово вообще, яке є відомим русизмом.
""",
        encoding="utf-8",
    )

    result = _run([path])
    assert result.returncode == 1
    assert "Possible Russicism" in result.stdout
    assert "вообще" in result.stdout


def test_check_uk_changed_reports_russian_only_character_position(tmp_path: Path) -> None:
    path = tmp_path / "module.md"
    path.write_text(
        """# Переклад

Тут є заборонена літера ы.
""",
        encoding="utf-8",
    )

    result = _run([path])
    assert result.returncode == 1
    assert "forbidden Russian-only character" in result.stdout
    assert f"{path}:3:" in result.stdout


def test_check_uk_changed_reports_uppercase_russian_only_character_position(
    tmp_path: Path,
) -> None:
    assert check_uk_changed.RUSSIAN_ONLY_CHARS_RE.search("ЫЁЪЭ") is not None
    path = tmp_path / "module.md"
    path.write_text(
        """# Переклад

Ы тут не має проходити.
""",
        encoding="utf-8",
    )

    result = _run([path])
    assert result.returncode == 1
    assert f"{path}:3:1: forbidden Russian-only character 'Ы'" in result.stdout


def test_check_uk_changed_clean_file_passes(tmp_path: Path) -> None:
    path = tmp_path / "module.md"
    path.write_text(
        """# Переклад

Цей текст виглядає чистим і не має відомих русизмів.
""",
        encoding="utf-8",
    )

    result = _run([path])
    assert result.returncode == 0
    assert result.stdout == ""


def test_zyavlyayetsya_typographic_apostrophe_not_flagged(tmp_path: Path) -> None:
    # «з’являється» (U+2019 apostrophe) is correct Ukrainian ("appears") and must
    # NOT trip the standalone «являється» bureaucratic-calque rule.
    path = tmp_path / "module.md"
    path.write_text(
        """# Переклад

Коли з’являється зв’язок, клієнт синхронізує дані з сервером.
""",
        encoding="utf-8",
    )

    result = _run([path])
    assert result.returncode == 0, result.stdout
    assert "являється" not in result.stdout


def test_normalno_is_contextual_not_a_failure(tmp_path: Path) -> None:
    # «нормально» is standard Ukrainian (VESUM adverb); it is advisory-only and
    # must never hard-fail the gate.
    path = tmp_path / "module.md"
    path.write_text(
        """# Переклад

Ваша версія може відрізнятися, і це нормально. Сервер може працювати нормально.
""",
        encoding="utf-8",
    )

    result = _run([path])
    assert result.returncode == 0, result.stdout


def test_standalone_yavlyayetsya_still_flagged(tmp_path: Path) -> None:
    # The genuine standalone bureaucratic calque «являється» (= "is") must still fail.
    path = tmp_path / "module.md"
    path.write_text(
        """# Переклад

Цей підхід являється найкращим рішенням для команди.
""",
        encoding="utf-8",
    )

    result = _run([path])
    assert result.returncode == 1
    assert "являється" in result.stdout


def test_rahuvaty_counting_not_flagged(tmp_path: Path) -> None:
    # «рахувати» = "to count" (СУМ-11), standard Ukrainian. Only the "consider"
    # calque (conjugated «рахую, що…») is a russicism; the bare infinitive must
    # not hard-fail (#2080).
    path = tmp_path / "module.md"
    path.write_text(
        "# Переклад\n\nПравило змушує планувальник рахувати репліки на домен.\n",
        encoding="utf-8",
    )
    result = _run([path])
    assert result.returncode == 0, result.stdout
    assert "рахувати" not in result.stdout


def test_v_tsilomu_as_a_whole_not_flagged(tmp_path: Path) -> None:
    # «систему в цілому» = "the system as a whole"; r2u lists «у цілому» as an
    # accepted rendering of «в целом». Advisory, not a hard fail (#2080).
    path = tmp_path / "module.md"
    path.write_text(
        "# Переклад\n\nЗрілий дизайн розглядає систему в цілому, а не одну метрику.\n",
        encoding="utf-8",
    )
    result = _run([path])
    assert result.returncode == 0, result.stdout
    assert "в цілому" not in result.stdout


def test_tsej_samyj_this_same_not_flagged(tmp_path: Path) -> None:
    # «цей/ця/ці самий» = "this/these same" — correct Ukrainian, like «той самий».
    path = tmp_path / "module.md"
    path.write_text(
        "# Переклад\n\nЦей самий привілей слід переглядати та обмежувати.\n",
        encoding="utf-8",
    )
    result = _run([path])
    assert result.returncode == 0, result.stdout
    assert "самий" not in result.stdout


def test_bare_superlative_samyj_still_flagged(tmp_path: Path) -> None:
    # The genuine russicism: «самий» + adjective as a superlative intensifier
    # (= "the most …", calque of самый) must still fail — use най-.
    path = tmp_path / "module.md"
    path.write_text(
        "# Переклад\n\nЦе самий кращий варіант для команди.\n",
        encoding="utf-8",
    )
    result = _run([path])
    assert result.returncode == 1
    assert "самий" in result.stdout


def test_samyj_fp_guard_does_not_over_subtract(tmp_path: Path) -> None:
    # Regression for codex R1 P1 (#2081): the «самий» false-positive guard must
    # match only the literal token «самий», not сама/саме/самі — otherwise a legit
    # «ця сама …» over-subtracts and hides a genuine «самий кращий» russicism.
    path = tmp_path / "module.md"
    path.write_text(
        "# Переклад\n\nЦя сама політика безпечна. Це самий кращий варіант.\n",
        encoding="utf-8",
    )
    result = _run([path])
    assert result.returncode == 1, result.stdout
    assert "самий" in result.stdout


@pytest.fixture
def uk_git_repo(tmp_path: Path):
    def git(*args: str) -> None:
        subprocess.run(["git", *args], cwd=tmp_path, check=True, capture_output=True, timeout=30)

    git("init", "-q")
    git("config", "user.name", "Quality fixture")
    git("config", "user.email", "quality@example.invalid")
    directory = tmp_path / "src/content/docs/uk"
    directory.mkdir(parents=True)
    return git, directory / "lesson.md"


def _check_diff(repo: Path, base: str = "HEAD^") -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        [sys.executable, str(SCRIPT), "--base-ref", base],
        cwd=repo, capture_output=True, text=True, check=False, timeout=30,
    )


@pytest.mark.parametrize(
    ("before", "after", "finding", "status"),
    [
        ("вообще ы\nа漢б\nЗаголовок\n", "вообще ы\nа漢б\nНовий заголовок\n",
         "MOJIBAKE", 0),
        ("Заголовок\n", "Заголовок\nвообще\n", "Possible Russicism", 1),
        ("Заголовок\n", "Заголовок\nа漢б\n", "MOJIBAKE", 1),
        ("вообще тут\n", "вообще там\n", "Possible Russicism", 1),
        ("ы тут\n", "ы там\n", "forbidden Russian-only character", 1),
        (None, "вообще\n", "Possible Russicism", 1),
        ("## Інше\n\n## Повтор\n", "## Повтор\n\n## Повтор\n", "DUPLICATE_HEADING", 1),
        ("Цей\nсамий приклад.\nСтаре.\n", "Цей\nсамий приклад.\nНове.\n", "", 0),
    ],
    ids=["old-findings-listed", "new-russicism", "new-structural-fault", "old-fault-edited",
         "russian-character-edited", "new-file", "first-heading-edited", "wrapped-allowance"],
)
def test_changed_line_verdicts(tmp_path, uk_git_repo, before, after, finding, status) -> None:
    git, page = uk_git_repo
    if before is not None:
        page.write_text(before, encoding="utf-8")
        git("add", ".")
    git("commit", "-qm", "base", "--allow-empty")
    page.write_text(after, encoding="utf-8")
    git("add", ".")
    git("commit", "-qm", "candidate")

    result = _check_diff(tmp_path)
    assert result.returncode == status, result.stdout + result.stderr
    if finding:
        assert finding in result.stdout
    else:
        assert "Possible Russicism" not in result.stdout
    if status == 0 and finding:
        assert all(
            any("INFO" in line and marker in line for line in result.stdout.splitlines())
            for marker in ("Possible Russicism", "forbidden Russian-only character", "MOJIBAKE")
        )


@pytest.mark.parametrize("edit", [False, True], ids=["unchanged", "with-edits"])
def test_rename_checks_edits_only(tmp_path, uk_git_repo, edit) -> None:
    git, page = uk_git_repo
    text = "вообще\n" + "Цей рядок залишається в перекладі.\n" * 10
    page.write_text(text, encoding="utf-8")
    git("add", ".")
    git("commit", "-qm", "base")
    destination = page.with_name("перейменована сторінка.md")
    git("mv", str(page), str(destination))
    if edit:
        destination.write_text(text + "а漢б\n", encoding="utf-8")
        git("add", ".")
    git("commit", "-qm", "rename")

    result = _check_diff(tmp_path)
    assert result.returncode == int(edit), result.stdout + result.stderr
    if edit:
        assert "MOJIBAKE" in result.stdout
        assert any("INFO" in line and "вообще" in line for line in result.stdout.splitlines())
    else:
        assert "Possible Russicism" not in result.stdout


def test_rename_with_reordered_lines_checks_moved_fault(tmp_path, uk_git_repo) -> None:
    git, page = uk_git_repo
    lines = "перший\nдругий\nтретій\nчетвертий\nп’ятий\nшостий\n"
    page.write_text("вообще\n" + lines, encoding="utf-8")
    git("add", ".")
    git("commit", "-qm", "base")
    destination = page.with_name("reordered.md")
    git("mv", str(page), str(destination))
    destination.write_text(lines + "вообще\n", encoding="utf-8")
    git("add", ".")
    git("commit", "-qm", "rename and reorder")

    result = _check_diff(tmp_path)
    assert result.returncode == 1, result.stdout + result.stderr
    assert "Possible Russicism" in result.stdout


def test_rename_into_ukrainian_scope_checks_new_page(tmp_path, uk_git_repo) -> None:
    git, page = uk_git_repo
    source = page.parent.parent / "outside-uk.md"
    source.write_text("вообще\n", encoding="utf-8")
    git("add", ".")
    git("commit", "-qm", "base")
    git("mv", str(source), str(page))
    git("commit", "-qm", "move into Ukrainian docs")

    result = _check_diff(tmp_path)
    assert result.returncode == 1, result.stdout + result.stderr
    assert "Possible Russicism" in result.stdout


@pytest.mark.parametrize(
    ("base", "reason"),
    [("unavailable-base", "unavailable-base"), ("", "requires a Git revision")],
    ids=["missing-ref", "empty-ref"],
)
def test_missing_base_fails_with_reason(tmp_path, uk_git_repo, base, reason) -> None:
    git, _ = uk_git_repo
    git("commit", "-qm", "candidate", "--allow-empty")

    result = _check_diff(tmp_path, base)
    assert result.returncode != 0
    assert reason in result.stderr
    assert "unrecognized arguments" not in result.stderr
