"""Offline defect cases for receipt production and deployed-smoke refusal."""

import base64
import copy
import io
import json
import os
import subprocess
import sys
from pathlib import Path
from unittest.mock import MagicMock
from zipfile import ZipFile

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from scripts.quality import build_source_receipt as builder
from scripts.quality import record_deployed_smoke as smoke
from scripts.quality import source_acceptance as acceptance
from scripts.quality.source_acceptance import (
    EDITORIAL_SCHEMA,
    evaluate_source_acceptance,
)

PAGE = "src/content/docs/prerequisites/pilot/index.md"


@pytest.fixture(autouse=True)
def no_network(monkeypatch):
    def refuse(*args, **kwargs):
        raise AssertionError("tests must not access the network")
    monkeypatch.setattr(smoke.urllib.request, "urlopen", refuse)


# Stand-in for the pinned TruffleHog CLI: it reports each configured (detector, match, raw) whose
# match occurs in a scanned file, and refuses to run with verification on.
FAKE_SCANNER = """
import json, os, sys
from pathlib import Path
args = sys.argv[1:]
if args == ["--version"]:
    print(os.environ.get("FAKE_SCANNER_VERSION", "trufflehog 3.99.0"))
    sys.exit(0)
if args[0] != "filesystem" or "--no-verification" not in args:
    sys.exit(9)
mode = os.environ.get("FAKE_SCANNER_MODE", "")
files = sorted(Path(args[1]).iterdir())
if mode == "exit_error":
    sys.stderr.write("".join(path.read_text() for path in files))
    sys.exit(1)
if mode == "unreadable_output":
    print("scanner banner")
for path in files:
    text = path.read_text(encoding="utf-8")
    for detector, match, raw in json.loads(os.environ.get("FAKE_SCANNER_FINDINGS", "[]")):
        if match in text:
            line = text[:text.index(match)].count("\\n") + 1
            print(json.dumps({"DetectorName": detector, "DecoderName": "PLAIN", "Raw": raw, "RawV2": "",
                              "SourceMetadata": {"Data": {"Filesystem": {"file": str(path), "line": line}}}}))
"""


@pytest.fixture(autouse=True)
def fake_scanner(tmp_path_factory, monkeypatch):
    """Point the seed builder at the stand-in scanner; returns a setter for its findings."""
    path = tmp_path_factory.mktemp("scanner") / "trufflehog"
    path.write_text(f"#!{sys.executable} -I\n{FAKE_SCANNER}")
    path.chmod(0o755)
    monkeypatch.setenv(builder.SCANNER_SETTING, str(path))
    monkeypatch.delenv("FAKE_SCANNER_MODE", raising=False)
    monkeypatch.delenv("FAKE_SCANNER_VERSION", raising=False)

    def report(*findings):
        monkeypatch.setenv("FAKE_SCANNER_FINDINGS", json.dumps([list(entry) for entry in findings]))
    report()
    return report


# Stand-in for the installed machinery release. Its interpreter runs the builder's own commands and catalog query
# against a stub dispatcher, which knows only the runs in FAKE_DISPATCHED, and a stub catalog.
FAKE_DISPATCHER = """
import json, os, sys
nonce, task = sys.argv[2].removeprefix("--run-nonce="), sys.argv[-1]
assert sys.argv[1:] == ["wait", "--run-nonce=" + nonce, "--timeout=15", "--", task]
record = json.load(open(os.environ["FAKE_DISPATCHED"])).get(task + " " + nonce)
if record is None:
    sys.exit(1)
print(json.dumps(record))
"""
FAKE_CATALOG = """
FAMILIES = {"gemini-verifier": "google", "claude-verifier": "anthropic", "claude-judge": "anthropic", "gpt-verifier": "openai",
            "gpt-judge": "openai", "gemini-judge": "google", "grok-verifier": "xai", "claude-worker": "anthropic",
            "claude-independent-run": "anthropic", "gemini-4-neon": "google", "gemini-4-carbon": "google",
            "gemini-helium": "google", "gpt-6.2-sol": "openai", "claude-opus-5-6": "anthropic"}
VARIANTS = {"gemini-4-neon-low": "gemini-4-neon", "gemini-4-neon-medium": "gemini-4-neon",
            "gemini-4-neon-high": "gemini-4-neon", "gemini-4-neon-xhigh": "gemini-4-neon",
            "gemini-4-carbon-high": "gemini-4-carbon", "gemini-helium-high": "gemini-helium"}
def load_model_catalog():
    return {"models": {model: {"family": family} for model, family in FAMILIES.items()}}
def resolve_catalog_model_id(model, catalog):
    name = model.split("/", 1)[-1] if isinstance(model, str) else ""
    canonical = VARIANTS.get(name, name)
    return canonical if canonical in FAMILIES else None
def runtime_model_matches_requested(model, executed, catalog):
    return model == executed or executed == "runtime:" + model
def activity_role_refusal(model, activity, catalog):
    assert activity == "review"
    return "holds no review role" if model == "claude-worker" else None
"""


def settle(run, **changes):
    """Record one run as the stand-in dispatcher settled it; a change to None leaves that field out."""
    store = Path(os.environ["FAKE_DISPATCHED"])
    settled = {key: run[key] for key in ("task_id", "run_nonce", "parent_task_id", "status", "model")}
    settled["result_sha256"] = builder.digest(run["result"].encode()).removeprefix("sha256:")
    runs = json.loads(store.read_text())
    record = {key: value for key, value in {**settled, **changes}.items() if value is not None}
    store.write_text(json.dumps({**runs, f"{run['task_id']} {run['run_nonce']}": record}))


@pytest.fixture(autouse=True)
def machinery(tmp_path_factory, monkeypatch):
    """Install the stand-in release."""
    root = tmp_path_factory.mktemp("machinery")
    (root / "lu_machinery/review").mkdir(parents=True)
    for name, text in {"__init__.py": "", "dispatch.py": FAKE_DISPATCHER, "review/__init__.py": "",
                       "review/model_catalog.py": FAKE_CATALOG}.items():
        (root / "lu_machinery" / name).write_text(text)
    runtime, store = root / "python", root / "dispatched.json"
    runtime.write_text(f"#!{sys.executable} -I\nimport runpy, sys\nsys.path.insert(0, {str(root)!r})\n"
                       "assert sys.argv[1] == '-I'\nmode, target = sys.argv[2:4]\nsys.argv = sys.argv[3:]\n"
                       "exec(target) if mode == '-c' else runpy.run_module(target, run_name='__main__', alter_sys=False)\n")
    runtime.chmod(0o755)
    store.write_text("{}")
    monkeypatch.setenv("LU_PYTHON", str(runtime))
    monkeypatch.setenv("FAKE_DISPATCHED", str(store))


@pytest.fixture
def bundle(tmp_path):
    def git(*args):
        return subprocess.run(["git", "-C", str(tmp_path), *args], check=True, capture_output=True).stdout.decode().strip()
    git("init", "-q")
    page = tmp_path / PAGE
    page.parent.mkdir(parents=True)
    page.write_text('---\ntitle: Pilot\n---\nThis hub has one module.\n')
    reviews = tmp_path / "docs/content-upgrade/reviews"
    reviews.mkdir(parents=True)
    ledger = reviews.parent / "page-reviews.json"
    ledger.write_text(json.dumps({"pages": [{"path": "prerequisites/pilot/index.md", "page_digest": builder.digest(page.read_bytes())}]}))
    git("add", "src", "docs")
    git("-c", "user.name=Fixture", "-c", "user.email=fixture@example.test", "commit", "-qm", "fixture")
    proposals = {
        "author": {"identity": "gpt-6.1-terra", "family": "openai", "evidence_ref": "work-record/pilot"},
        "claims": [{"claim_id": "C001", "claim_text": "This hub has one module.", "line_start": 4, "line_end": 4, "kind": "internal", "candidate_sources": [{"path": PAGE}]}],
    }
    seed = _reviewed_seed(tmp_path, PAGE, proposals)
    seed_path = tmp_path / "seed.json"
    builder.write_json(seed_path, seed)
    packet = builder.packet(tmp_path, seed_path)
    packet_path = tmp_path / "packet.json"
    builder.write_json(packet_path, packet)
    source = next(iter(packet["sources"].values()))
    verdicts = {
        "schema": builder.VERIFIER_SCHEMA,
        "page_digest": packet["page_digest"], "seed_digest": packet["seed_digest"],
        "packet_digest": builder.digest(packet_path.read_bytes()),
        "coverage_complete": True,
        "verifier": {"identity": "claude-independent-run", "family": "anthropic"},
        "run": {"identity": "fixture-verification", "status": "complete"},
        "claims": [{"claim_id": "C001", "verdict": "SUPPORTED", "source": {
            "retrieval_uri": source["retrieval_uri"], "snapshot_digest": source["snapshot_digest"],
            "quote": "This hub has one module.", "locator": "line 4",
        }, "rationale": "Fixture judgment only; not actual source evidence."}],
    }
    return tmp_path, seed_path, packet_path, verdicts, proposals


def run_receipt(bundle, verdicts=None):
    root, seed_path, packet_path, original, _ = bundle
    verdict_path = root / "verdicts.json"
    verdict_path.write_text(json.dumps(original if verdicts is None else verdicts))
    output = root / "docs/content-upgrade/reviews/receipt.json"
    args = ["--repo-root", str(root), "receipt", "--seed", str(seed_path), "--packet", str(packet_path), "--verdicts", str(verdict_path), "--output", str(output)]
    return args, output


LAB_PROOF = "scripts/labs/proofs/pilot.json"
LAB_API_RUN = "actions/runs/123/attempts/2"
LAB_API_ARTIFACT = "actions/artifacts/789"
LAB_API_JOBS = f"{LAB_API_RUN}/jobs?per_page=100"
REAL_LAB_API = builder.lab_api


@pytest.fixture
def lab_bundle(bundle, monkeypatch):
    root, seed_path, packet_path, verdicts, proposals = bundle
    proof = root / LAB_PROOF
    proof.parent.mkdir(parents=True)
    proof.write_text('{"schema":"kubedojo-lab-proof/1"}')
    subprocess.run(["git", "-C", str(root), "add", LAB_PROOF], check=True, timeout=15)
    subprocess.run(["git", "-C", str(root), "-c", "user.name=Fixture", "-c",
                    "user.email=fixture@example.test", "-c", "commit.gpgsign=false",
                    "commit", "-qm", "add lab proof"], check=True, timeout=15)
    sha = builder.git(root, "rev-parse", "HEAD").decode().strip()
    repo = {"full_name": acceptance.LAB_REPOSITORY}
    run = {"id": 123, "run_attempt": 2, "path": acceptance.LAB_WORKFLOW, "event": "push",
           "head_branch": "main", "head_sha": sha, "repository": repo, "head_repository": repo,
           "status": "completed", "conclusion": "success"}
    job = {"id": 456, "run_id": 123, "run_attempt": 2, "head_sha": sha, "name": "Lab proofs on kind",
           "runner_group_name": "GitHub Actions", "status": "completed", "conclusion": "success",
           "steps": [{"name": name, "conclusion": "success"}
                     for name in ("Run the lab proofs", "Upload lab observations")]}
    files = {
        acceptance.LAB_WORKFLOW: b"fixture workflow",
        "scripts/labs/lab_proof.py": b"fixture harness",
        LAB_PROOF: proof.read_bytes(), PAGE: (root / PAGE).read_bytes(),
    }
    api = {
        LAB_API_RUN: run, LAB_API_JOBS: {"total_count": 1, "jobs": [job]},
        "git/ref/heads/main": {"ref": "refs/heads/main", "object": {"sha": sha}},
        **{f"contents/{path}?ref={sha}": {"path": path, "type": "file", "encoding": "base64",
                                        "content": base64.b64encode(data).decode()} for path, data in files.items()},
    }
    monkeypatch.setattr(builder, "lab_api", api.__getitem__)
    index = {
        "schema": "kubedojo.lab_run.v1", "repository": acceptance.LAB_REPOSITORY,
        "workflow_path": acceptance.LAB_WORKFLOW, "workflow_revision": sha, "checkout": sha,
        "run_id": 123, "run_attempt": 2, "job_id": 456, "ref": "refs/heads/main", "event": "push",
        "proof": LAB_PROOF, "proof_sha256": builder.digest(proof.read_bytes())[7:],
        "page": PAGE, "page_sha256": builder.digest((root / PAGE).read_bytes())[7:],
        "blocks": {"1": "PASS"},
        "tools": {name: "fixture 1.0" for name in ("bash", "kind", "kubectl", "docker", "buildx", "compose", "git", "curl", "image")},
    }
    command = {"command": "printf 'one module\n'", "exit_status": 0}
    for label, body in (("stdout", "one module\n"), ("stderr", "other stream\n")):
        command[label] = {"text": body, "sha256": builder.digest(body.encode())[7:]}
    proposals["claims"][0].update(kind="lab_run", lab_observation="stdout", candidate_sources=[
        {"lab_run": {"artifact_id": 789, "proof": LAB_PROOF, "block": 1, "statement": 1}},
    ])

    def reseed():
        rows = {"b1s1": command}
        index["statements"] = {key: acceptance.canonical_digest(row)[7:] for key, row in rows.items()}
        manifest = f"{acceptance.canonical_digest(index)[7:]}  pilot/index.json\n"
        stream = io.BytesIO()
        with ZipFile(stream, "w") as archive:
            archive.writestr("manifest.sha256", manifest)
            for name, value in {"index": index, **rows}.items():
                archive.writestr(f"pilot/{name}.json", json.dumps(value, sort_keys=True, ensure_ascii=False, separators=(",", ":")))
        raw = stream.getvalue()
        api[LAB_API_ARTIFACT] = {"id": 789, "name": f"lab-run-v1-2-456-{builder.digest(manifest.encode())[7:]}",
                                 "expired": False, "size_in_bytes": len(raw), "digest": builder.digest(raw),
                                 "workflow_run": {"id": 123, "head_sha": sha}}
        monkeypatch.setattr(builder, "_download_lab_archive", lambda _: raw)
        return _reviewed_seed(root, PAGE, proposals)

    seed_path.write_text(json.dumps(reseed()))
    packet = builder.packet(root, seed_path)
    packet_path.write_text(json.dumps(packet))
    source = next(iter(packet["sources"].values()))
    verdicts.update(seed_digest=packet["seed_digest"], packet_digest=builder.digest(packet_path.read_bytes()))
    verdicts["claims"][0].update(lab_observation="stdout", source={
        "retrieval_uri": source["retrieval_uri"], "snapshot_digest": source["snapshot_digest"],
        "quote": "one module", "locator": "block 1 statement 1 stdout",
    })
    return root, seed_path, packet_path, verdicts, proposals, index, command, api, reseed


def test_lab_run_checkout_reachable_only_through_second_parent_is_refused(lab_bundle):
    root, seed_path, packet_path, verdicts, _, index, _, api, _ = lab_bundle
    checkout = index["checkout"]
    builder.git(root, "switch", "-c", "fixture-main", "HEAD^")
    _commit(root, {})
    builder.git(root, "-c", "user.name=Fixture", "-c", "user.email=fixture@example.test",
                "merge", "--no-ff", "-m", "merge lab checkout", checkout)
    revision = builder.git(root, "rev-parse", "HEAD").decode().strip()
    assert checkout in builder.git(root, "rev-list", revision).decode().splitlines()
    api["git/ref/heads/main"]["object"]["sha"] = revision
    with pytest.raises(builder.LabRunRefusal, match="outside the site's main first-parent history") as error:
        builder.receipt(root, seed_path, packet_path, verdicts)
    assert error.value.code == "lab_run_ineligible_ref"


@pytest.mark.parametrize(("field", "value", "reason"), [
    ("page_sha256", "0" * 64, "page_mismatch"), ("proof_sha256", "0" * 64, "proof_mismatch"),
    ("checkout", "0" * 40, "checkout_mismatch"),
])
def test_lab_run_evidence_with_mismatched_page_proof_or_checkout_is_refused(lab_bundle, field, value, reason):
    """A sealed observation cannot be reused for a different page, proof or checkout."""
    root, seed_path, packet_path, verdicts, _, index, _, _, reseed = lab_bundle
    original = builder.receipt(root, seed_path, packet_path, verdicts)
    assert builder.check(root, seed_path, original)["accepted"] is True
    index[field] = value
    with pytest.raises(acceptance.LabRunRefusal) as error:
        reseed()
    assert error.value.code == f"lab_run_{reason}"
    if field == "proof_sha256":
        (root / LAB_PROOF).write_text("{}")
    else:
        payload = json.loads(seed_path.read_bytes())
        payload["lab_runs"]["789"]["proofs"][LAB_PROOF][field] = value
        seed_path.write_text(json.dumps(payload))
    for command in (lambda: builder.receipt(root, seed_path, packet_path, verdicts),
                    lambda: builder.check(root, seed_path, original)):
        with pytest.raises(acceptance.LabRunRefusal) as error:
            command()
        assert error.value.code == f"lab_run_{reason}"


@pytest.mark.parametrize(("status", "exit_status", "reason"), [
    ("SKIPPED", 0, "statement_skipped"), ("NOT RUN", 0, "statement_skipped"),
    ("FAIL", 0, "statement_failed"), ("PASS", None, "statement_failed"),
])
def test_lab_run_evidence_for_skipped_or_failed_statement_is_refused(lab_bundle, status, exit_status, reason):
    """A statement is not evidence if its block was skipped or failed, or if it has no exit status."""
    _, _, _, _, _, index, command, _, reseed = lab_bundle
    index["blocks"]["1"] = status
    command["exit_status"] = exit_status
    with pytest.raises(acceptance.LabRunRefusal) as error:
        reseed()
    assert error.value.code == f"lab_run_{reason}"


def test_lab_run_output_of_a_declared_failure_in_a_passed_block_is_accepted(lab_bundle):
    """The recorded output of an intended failure must not be refused for its exit status."""
    _, _, _, _, _, _, command, _, reseed = lab_bundle
    command["exit_status"] = 7
    payload = reseed()
    uri, source = next(iter(payload["sources"].items()))
    view = acceptance.lab_source_view(uri, source, payload, "sha256:" + payload["page_sha256"])
    assert view["text"] == "one module\n"
    assert view["observation"]["exit_status"] == 7


@pytest.mark.parametrize("exit_status", [0, 7])
def test_lab_run_failed_verification_statement_is_refused(lab_bundle, exit_status):
    """A verify line that exited nonzero proves nothing, even in a block recorded as passed."""
    _, _, _, _, _, _, command, _, reseed = lab_bundle
    command["exit_status"] = exit_status
    payload = reseed()
    uri, source = next(iter(payload["sources"].items()))
    uri = uri.replace("/b1s1/stdout", "/b1v1/state")
    source["retrieval_uri"] = uri
    source["lab_run"].update(statement="b1v1", scope="state")
    run = payload["lab_runs"]["789"]
    index = run["proofs"][LAB_PROOF]
    index["statements"]["b1v1"] = index["statements"].pop("b1s1")
    run["manifest"] = f"{acceptance.canonical_digest(index)[7:]}  pilot/index.json\n"

    def view():
        return acceptance.lab_source_view(uri, source, payload, "sha256:" + payload["page_sha256"])

    if exit_status == 0:
        assert view()["text"] == command["command"]
        return
    with pytest.raises(acceptance.LabRunRefusal) as error:
        view()
    assert error.value.code == "lab_run_statement_failed"


@pytest.mark.parametrize(("endpoint", "field", "value", "reason"), [
    (LAB_API_RUN, "id", 321, "unverified"),
    (LAB_API_RUN, "run_attempt", 5, "unverified"),
    (LAB_API_JOBS, "total_count", 31, "unverified"),
    (LAB_API_ARTIFACT, "name", "replacement", "unverified"),
    (LAB_API_ARTIFACT, "expired", True, "artifact_expired"),
])
def test_lab_run_evidence_not_verified_against_run_and_job_is_refused(lab_bundle, endpoint, field, value, reason):
    """Even matching local copies are refused when the run, job or seal is unverified."""
    root, seed_path, packet_path, verdicts, _, _, _, api, _ = lab_bundle
    receipt = builder.receipt(root, seed_path, packet_path, verdicts)
    api[endpoint][field] = value
    with pytest.raises(acceptance.LabRunRefusal) as error:
        builder.receipt(root, seed_path, packet_path, verdicts)
    assert error.value.code == f"lab_run_{reason}"
    assert builder.check(root, seed_path, receipt)["reasons"] == [f"lab_run_{reason}"]
    # The acceptance guard replays the already-issued bindings without querying GitHub.
    assert acceptance.bind_source_acceptance(
        receipt, page_bytes=(root / PAGE).read_bytes(), seed_bytes=seed_path.read_bytes(),
    )["accepted"] is True


@pytest.mark.parametrize("name", [
    "Lab proofs on kind (shard 1 of 1)", "Lab proofs on kind (shard 4 of 4)",
    "Lab proofs on kind (shard 2 of 12)",
])
def test_lab_run_evidence_from_shard_job_is_accepted(lab_bundle, name):
    """Defect class: a valid shard job name (shard i of N, 1 <= i <= N) is refused, so no sharded record verifies."""
    root, seed_path, packet_path, verdicts, _, _, _, api, _ = lab_bundle
    api[LAB_API_JOBS]["jobs"][0]["name"] = name
    receipt = builder.receipt(root, seed_path, packet_path, verdicts)
    assert builder.check(root, seed_path, receipt)["accepted"] is True


@pytest.mark.parametrize("name", [
    "Lab proofs on kind (shard 0 of 4)", "Lab proofs on kind (shard 5 of 4)",
    "Lab proofs on kind (shard 1 of 0)", "Lab proofs on kind (shard 01 of 4)",
    "Lab proofs on kind (shard 1 of 04)", "Lab proofs on kind (shard -1 of 4)",
    "Lab proofs on kind (shard ١ of 4)", "Lab proofs on kind (shard 1 of 4) ",
    "Lab proofs on kind (shard 1 of 4)\n", "Lab proofs on kind (shard 1 of 4) extra",
    "Lab proofs on kind (shard 1)", "lab proofs on kind (shard 1 of 4)",
    "Lab proofs on kind ", "Lab proofs on kind evil", "Other job (shard 1 of 4)", None,
])
def test_lab_run_evidence_from_lookalike_job_name_is_refused(lab_bundle, name):
    """Only the exact legacy job name or an anchored shard i of N with 1 <= i <= N binds a lab record."""
    root, seed_path, packet_path, verdicts, _, _, _, api, _ = lab_bundle
    api[LAB_API_JOBS]["jobs"][0]["name"] = name
    with pytest.raises(acceptance.LabRunRefusal) as error:
        builder.receipt(root, seed_path, packet_path, verdicts)
    assert error.value.code == "lab_run_unverified"


def test_lab_run_evidence_whose_job_is_not_listed_for_the_attempt_is_refused(lab_bundle):
    """A complete job listing that lacks the recorded job ID (another shard's job only) is refused."""
    root, seed_path, packet_path, verdicts, _, _, _, api, _ = lab_bundle
    api[LAB_API_JOBS]["jobs"][0]["id"] = 457
    with pytest.raises(acceptance.LabRunRefusal) as error:
        builder.receipt(root, seed_path, packet_path, verdicts)
    assert error.value.code == "lab_run_unverified"


def _lab_zip(members: dict[str, str]) -> bytes:
    stream = io.BytesIO()
    with ZipFile(stream, "w") as archive:
        for name, body in members.items():
            archive.writestr(name, body)
    return stream.getvalue()


def _serve_lab_archive(monkeypatch, api, raw: bytes, manifest: str) -> None:
    api[LAB_API_ARTIFACT].update(digest=builder.digest(raw), size_in_bytes=len(raw),
                                 name=f"lab-run-v1-2-456-{builder.digest(manifest.encode())[7:]}")
    monkeypatch.setattr(builder, "_download_lab_archive", lambda _: raw)


def test_lab_run_cited_from_a_shard_artifact_without_the_proof_is_refused(lab_bundle, monkeypatch):
    """A shard artifact that holds other proofs' records cannot stand in for the missing proof's records."""
    root, _, _, _, proposals, _, _, api, _ = lab_bundle
    manifest = f"{'0' * 64}  other/index.json\n"
    _serve_lab_archive(monkeypatch, api, _lab_zip({"manifest.sha256": manifest, "other/index.json": "{}"}), manifest)
    with pytest.raises(acceptance.LabRunRefusal) as error:
        builder.seed(root, PAGE, proposals)
    assert error.value.code == "lab_run_statement_mismatch"


def test_lab_run_whose_page_digest_is_missing_from_the_shard_manifest_is_refused(lab_bundle, monkeypatch):
    """The proof's record is in the archive but the sealed manifest does not name its digest."""
    root, seed_path, _, _, proposals, index, command, api, _ = lab_bundle
    manifest = f"{'0' * 64}  other/index.json\n"
    rows = {name: json.dumps(value, sort_keys=True, ensure_ascii=False, separators=(",", ":"))
            for name, value in (("pilot/index.json", index), ("pilot/b1s1.json", command))}
    raw = _lab_zip({"manifest.sha256": manifest, **rows})
    _serve_lab_archive(monkeypatch, api, raw, manifest)
    with pytest.raises(acceptance.LabRunRefusal) as error:
        seed_path.write_text(json.dumps(_reviewed_seed(root, PAGE, proposals)))
        builder.packet(root, seed_path)
    assert error.value.code == "lab_run_proof_mismatch"


@pytest.mark.parametrize("status", [404, 410])
def test_lab_run_whose_shard_artifact_is_gone_is_refused(lab_bundle, monkeypatch, status):
    """Defect class: GitHub's HTTP 404/410 for a removed shard artifact is not reported as a missing artifact."""
    root, seed_path, packet_path, verdicts, _, _, _, api, _ = lab_bundle
    real_run = subprocess.run

    def run(command, *args, **kwargs):
        if command[:2] == ["gh", "api"]:
            raise subprocess.CalledProcessError(1, command, stderr=f"gh: Not Found (HTTP {status})".encode())
        return real_run(command, *args, **kwargs)

    def lookup(path):
        # The real lookup turns the gh failure for the artifact into the refusal under test.
        return REAL_LAB_API(path) if path == LAB_API_ARTIFACT else api[path]

    monkeypatch.setattr(builder.subprocess, "run", run)
    monkeypatch.setattr(builder, "lab_api", lookup)
    with pytest.raises(acceptance.LabRunRefusal) as error:
        builder.receipt(root, seed_path, packet_path, verdicts)
    assert error.value.code == "lab_run_artifact_missing"


@pytest.mark.parametrize(("defect", "reason"), [
    ("state", "verification_statement_required"), ("other stream", "quote_mismatch"),
    ("other locator", "statement_mismatch"), ("generalized", "scope_mismatch"),
])
def test_state_claim_without_recorded_verification_statement_is_refused(lab_bundle, defect, reason):
    """A verdict cannot turn a command's exit status or another stream into the claimed evidence."""
    root, seed_path, packet_path, verdicts, proposals, _, _, _, reseed = lab_bundle
    receipt = builder.receipt(root, seed_path, packet_path, verdicts)
    if defect == "state":
        proposals["claims"][0]["lab_observation"] = "state"
        with pytest.raises(acceptance.LabRunRefusal) as error:
            reseed()
        assert error.value.code == "lab_run_verification_statement_required"
        payload = json.loads(seed_path.read_bytes())
        uri, source = next(iter(payload["sources"].items()))
        ref = uri.removesuffix("/stdout") + "/state"
        source["lab_run"]["scope"] = "state"
        payload["sources"] = {ref: {**source, "retrieval_uri": ref}}
        payload["claims"][0].update(lab_observation="state", candidate_source_refs=[ref])
        seed_path.write_text(json.dumps(payload))
    elif defect == "other stream":
        verdicts["claims"][0]["source"]["quote"] = "other stream"
    elif defect == "other locator":
        verdicts["claims"][0]["source"]["locator"] = "block 1 statement 2 stdout"
    else:
        verdicts["claims"][0]["lab_observation"] = "general"
    receipt["claims"] = verdicts["claims"]
    for command in (lambda: builder.receipt(root, seed_path, packet_path, verdicts),
                    lambda: builder.check(root, seed_path, receipt)):
        with pytest.raises(acceptance.LabRunRefusal) as error:
            command()
        assert error.value.code == f"lab_run_{reason}"


@pytest.mark.parametrize("proof_path", [LAB_PROOF, "copied-proof.json"])
def test_seed_refuses_lab_proof_spec_as_candidate(bundle, proof_path):
    """A proof JSON lists expected results and cannot enter a new evidence inventory."""
    root, _, _, _, proposals = bundle
    path = root / proof_path
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text('\ufeff{"schema":"kubedojo-lab-proof/1"}', encoding="utf-8")
    builder.git(root, "add", proof_path)
    builder.git(root, "-c", "user.name=Fixture", "-c", "user.email=fixture@example.test",
                "commit", "-qm", "add proof specification")
    proposals["claims"][0].update(kind="internal", candidate_sources=[{"path": proof_path}])
    with pytest.raises(acceptance.LabRunRefusal) as error:
        builder.seed(root, PAGE, proposals)
    assert error.value.code == "lab_run_proof_spec_candidate"


def test_supported_independent_output_writes_validator_accepted_receipt(bundle):
    root, seed_path, packet_path, verdicts, _ = bundle
    batch = builder.batch_packet(packet_path, "fixture-parent", 1)
    reply = {
        "schema": builder.BATCH_SCHEMA,
        **{key: batch[key] for key in ("page_digest", "seed_digest", "packet_digest", "parent_task", "batch")},
        "claims": verdicts["claims"],
        "omissions": [],
    }
    run = {
        "task_id": "fixture-child",
        "run_nonce": "fixture-child-nonce",
        "parent_task_id": "fixture-parent",
        "model": verdicts["verifier"]["identity"],
        "status": "done",
        "result": json.dumps(reply),
        "started_at": "2026-12-04T05:00:00+00:00",
        "finished_at": "2026-12-04T05:07:30+00:00",
        "duration_s": 450.0,
    }
    settle(run)
    attempt = root / "attempt.json"
    attempt.write_text(json.dumps({"batch": 1, "family": "anthropic", "dispatch": run}))
    output = root / "docs/content-upgrade/reviews/receipt.json"
    args = [
        "--repo-root", str(root), "receipt", "--seed", str(seed_path),
        "--packet", str(packet_path), "--parent-task", "fixture-parent",
        "--attempt", str(attempt), "--output", str(output),
    ]
    assert builder.main(args) == 0
    receipt = json.loads(output.read_bytes())
    assert receipt["run"] == {
        "identity": "fixture-parent",
        "status": "complete",
        "batches": [{
            "batch": 1, "task": "fixture-child", "run_nonce": "fixture-child-nonce",
            "timing": {"started_at": "2026-12-04T05:00:00+00:00", "finished_at": "2026-12-04T05:07:30+00:00", "duration_s": 450.0},
            "verifier": {"identity": verdicts["verifier"]["identity"], "family": "anthropic"},
            "claim_ids": ["C001"],
        }],
    }
    assert evaluate_source_acceptance(receipt, page_digest=verdicts["page_digest"], seed_digest=verdicts["seed_digest"], seed_claim_ids=["C001"]) == {
        "schema": "kubedojo.source_acceptance.v1", "accepted": True, "reasons": [],
    }
    ledger = root / "docs/content-upgrade/page-reviews.json"
    before = ledger.read_bytes()
    assert builder.check(root, seed_path, receipt)["accepted"] is True
    assert ledger.read_bytes() == before
    assert receipt["claims"] == verdicts["claims"]


@pytest.mark.parametrize("family", ["openai", "codex", "unknown", "", "invented"])
def test_equal_alias_or_unknown_verifier_family_refuses_without_file(bundle, family):
    verdicts = copy.deepcopy(bundle[3])
    verdicts["verifier"]["family"] = family
    args, output = run_receipt(bundle, verdicts)
    with pytest.raises(SystemExit) as error:
        builder.main(args)
    assert error.value.code == 1
    assert not output.exists()


@pytest.mark.parametrize("verdict", ["UNSUPPORTED", "CONTRADICTED", "UNREADABLE"])
def test_negative_claim_verdict_refuses_without_partial_receipt(bundle, verdict):
    verdicts = copy.deepcopy(bundle[3])
    verdicts["claims"][0]["verdict"] = verdict
    args, output = run_receipt(bundle, verdicts)
    with pytest.raises(SystemExit) as error:
        builder.main(args)
    assert error.value.code == 1
    assert not output.exists()


def test_missing_claim_id_refuses_without_receipt(bundle):
    verdicts = copy.deepcopy(bundle[3])
    verdicts["claims"] = []
    args, output = run_receipt(bundle, verdicts)
    with pytest.raises(SystemExit) as error:
        builder.main(args)
    assert error.value.code == 1
    assert not output.exists()


@pytest.mark.parametrize("changed", ["page", "seed", "packet"])
def test_stale_page_seed_or_packet_bytes_refuse_without_receipt(bundle, changed):
    root, seed_path, packet_path, _, _ = bundle
    args, output = run_receipt(bundle)
    path = {"page": root / PAGE, "seed": seed_path, "packet": packet_path}[changed]
    path.write_bytes(path.read_bytes() + b"\n")
    with pytest.raises(SystemExit) as error:
        builder.main(args)
    assert error.value.code == 1
    assert not output.exists()


@pytest.mark.parametrize("defect", ["missing_quote", "wrong_source_digest", "uncaptured_additional_source", "omitted_material", "partial_run"])
def test_incomplete_or_unbound_verifier_evidence_refuses(bundle, defect):
    verdicts = copy.deepcopy(bundle[3])
    if defect == "missing_quote":
        verdicts["claims"][0]["source"]["quote"] = "Absent from source"
    elif defect == "wrong_source_digest":
        verdicts["claims"][0]["source"]["snapshot_digest"] = "sha256:" + "0" * 64
    elif defect == "uncaptured_additional_source":
        extra = copy.deepcopy(verdicts["claims"][0]["source"])
        extra["retrieval_uri"] = "git-object://" + "0" * 40
        verdicts["claims"][0]["additional_sources"] = [extra]
    elif defect == "omitted_material":
        verdicts["coverage_complete"] = False
    else:
        verdicts["run"]["status"] = "partial"
    args, output = run_receipt(bundle, verdicts)
    with pytest.raises(SystemExit):
        builder.main(args)
    assert not output.exists()


def test_internal_snapshot_uses_committed_object_bytes_and_bad_span_refuses(bundle):
    root, seed_path, _, _, proposals = bundle
    data = json.loads(seed_path.read_bytes())
    source = next(iter(data["sources"].values()))
    assert source["snapshot_digest"] == builder.digest((root / PAGE).read_bytes())
    blob = builder.git(root, "rev-parse", f"HEAD:{PAGE}").decode().strip()
    assert source["retrieval_uri"] == f"git-object://{blob}"
    proposals["claims"][0]["claim_text"] = "Not on page"
    with pytest.raises(ValueError, match="span"):
        builder.seed(root, PAGE, proposals)


def test_external_capture_uses_existing_fetcher_and_detects_snapshot_tampering(monkeypatch):
    raw = b"<html><p>Kubernetes source text</p></html>"
    fetch = MagicMock(return_value=({"status": 200, "truncated": False, "final_url": "https://kubernetes.io/docs/", "content_type": "text/html"}, raw))
    monkeypatch.setattr(builder.fetch_citation, "_fetch_once", fetch)
    captured = builder.capture("https://kubernetes.io/docs/")
    fetch.assert_called_once()
    assert captured["snapshot_digest"] == builder.digest(raw)
    assert builder.validate_capture(captured) == "Kubernetes source text"
    captured["text"] = "Invented source text"
    with pytest.raises(ValueError, match="differs"):
        builder.validate_capture(captured)


def test_off_allowlist_capture_requests_grant_before_fetch(monkeypatch):
    fetch = MagicMock()
    monkeypatch.setattr(builder.fetch_citation, "_fetch_once", fetch)
    with pytest.raises(ValueError, match="grant request"):
        builder.capture("https://untrusted.invalid/source")
    fetch.assert_not_called()


@pytest.fixture
def external_bundle(bundle, monkeypatch):
    root, seed_path, packet_path, verdicts, proposals = bundle
    raw = b"<html><nav>Site navigation</nav><main><h1>Source</h1><p>This hub has one module.</p></main><footer>Site footer</footer></html>"
    monkeypatch.setattr(builder.fetch_citation, "_fetch_once", MagicMock(return_value=(
        {"status": 200, "truncated": False, "final_url": "https://kubernetes.io/docs/", "content_type": "text/html"}, raw,
    )))
    captured = builder.capture("https://kubernetes.io/docs/")
    capture_file = root / "capture.json"
    builder.write_json(capture_file, captured)
    proposals["claims"][0].update(kind="external", candidate_sources=[{"capture": str(capture_file)}])
    captures_dir = root / "verifier-evidence"
    data = _reviewed_seed(root, PAGE, proposals, captures_dir)
    seed_path.write_text(json.dumps(data))
    packet = builder.packet(root, seed_path)
    packet_path.write_text(json.dumps(packet))
    verdicts.update(seed_digest=packet["seed_digest"], packet_digest=builder.digest(packet_path.read_bytes()))
    source = next(iter(packet["sources"].values()))
    verdicts["claims"][0]["source"].update(retrieval_uri=source["retrieval_uri"], snapshot_digest=source["snapshot_digest"])
    return bundle, captures_dir, captured


def test_committable_seed_excludes_raw_bytes_and_navigation_but_retains_full_main(external_bundle):
    bundle, captures_dir, captured = external_bundle
    root, seed_path, packet_path, verdicts, _ = bundle
    assert "body_base64" not in seed_path.read_text()
    source = next(iter(json.loads(seed_path.read_bytes())["sources"].values()))
    assert source["text"] == "Source\nThis hub has one module."
    assert source["text_extraction"] == "html-main-v1"
    assert {key: source[key] for key in builder.EXTERNAL_FIELDS} == {key: captured[key] for key in builder.EXTERNAL_FIELDS}
    retained = builder.read_json(builder.capture_path(captures_dir, source))
    assert retained == captured
    assert "body_base64" not in packet_path.read_text()
    receipt = builder.receipt(root, seed_path, packet_path, verdicts, captures_dir)
    assert builder.check(root, seed_path, receipt)["accepted"] is True
    assert "requires retained capture" in builder.check(root, seed_path, receipt)["raw_byte_verification"]


@pytest.mark.parametrize("primary", ["internal", "external"])
def test_mixed_claim_builds_seed_packet_and_unchanged_receipt(external_bundle, primary):
    bundle, captures_dir, captured = external_bundle
    root, seed_path, packet_path, verdicts, proposals = bundle
    proposals["claims"][0].update(kind="mixed", candidate_sources=[
        {"path": PAGE}, {"capture": str(root / "capture.json")},
    ])
    data = _reviewed_seed(root, PAGE, proposals, captures_dir)
    seed_path.write_text(json.dumps(data))
    packet = builder.packet(root, seed_path)
    packet_path.write_text(json.dumps(packet))
    blob = builder.git(root, "rev-parse", f"HEAD:{PAGE}").decode().strip()
    refs = [f"git-object://{blob}", captured["retrieval_uri"]]
    assert data["claims"][0]["kind"] == "mixed"
    assert data["claims"][0]["candidate_source_refs"] == refs
    assert packet["claims"] == data["claims"]
    assert packet["sources"][refs[0]]["text"] == (root / PAGE).read_text()
    assert data["sources"][refs[0]]["snapshot_digest"] == builder.digest((root / PAGE).read_bytes())
    assert data["sources"][refs[1]] == builder.compact_source(captured)
    assert builder.read_json(builder.capture_path(captures_dir, data["sources"][refs[1]])) == captured
    verdicts.update(seed_digest=packet["seed_digest"], packet_digest=builder.digest(packet_path.read_bytes()))
    selected = [{
        "retrieval_uri": uri, "snapshot_digest": packet["sources"][uri]["snapshot_digest"],
        "quote": "This hub has one module.", "locator": "source text",
    } for uri in refs]
    if primary == "external":
        selected.reverse()
    verdicts["claims"][0].update(source=selected[0], additional_sources=selected[1:])
    receipt = builder.receipt(root, seed_path, packet_path, verdicts, captures_dir)
    assert receipt["claims"] == verdicts["claims"]
    assert receipt["schema"] == "kubedojo.source_acceptance.v1"
    assert builder.check(root, seed_path, receipt)["accepted"] is True


@pytest.mark.parametrize("kind", ["internal", "external"])
def test_mixed_claim_requires_both_source_kinds_in_seed_and_packet(external_bundle, kind):
    bundle, captures_dir, _ = external_bundle
    root, seed_path, _, _, proposals = bundle
    candidate = {"path": PAGE} if kind == "internal" else {"capture": str(root / "capture.json")}
    proposals["claims"][0].update(kind="mixed", candidate_sources=[candidate])
    with pytest.raises(ValueError, match="mixed claim requires both"):
        builder.seed(root, PAGE, proposals, captures_dir)
    proposals["claims"][0]["kind"] = kind
    data = _reviewed_seed(root, PAGE, proposals, captures_dir)
    data["claims"][0]["kind"] = "mixed"
    seed_path.write_text(json.dumps(data))
    with pytest.raises(ValueError, match="mixed claim requires both"):
        builder.packet(root, seed_path)


@pytest.mark.parametrize("candidate", [None, {}, {"url": "https://kubernetes.io/docs/"},
                                      {"path": PAGE, "capture": "capture.json"},
                                      {"path": PAGE, "extra": True}])
def test_mixed_claim_refuses_other_candidate_shapes(bundle, candidate):
    root, _, _, _, proposals = bundle
    proposals["claims"][0].update(kind="mixed", candidate_sources=[candidate])
    with pytest.raises(ValueError, match="candidate must contain exactly"):
        builder.seed(root, PAGE, proposals)


@pytest.mark.parametrize("fixture,wrong_kind", [("bundle", "external"), ("external_bundle", "internal")])
def test_legacy_claim_kind_still_validates_and_refuses_mismatched_sources(request, fixture, wrong_kind):
    value = request.getfixturevalue(fixture)
    bundle = value[0] if fixture == "external_bundle" else value
    root, seed_path, packet_path, _, proposals = bundle
    assert builder.packet(root, seed_path) == builder.read_json(packet_path)
    data = builder.read_json(seed_path)
    data["claims"][0]["kind"] = wrong_kind
    seed_path.write_text(json.dumps(data))
    with pytest.raises(ValueError, match="source kind mismatch"):
        builder.packet(root, seed_path)
    proposals["claims"][0]["kind"] = wrong_kind
    with pytest.raises(ValueError, match="source kind mismatch"):
        builder.seed(root, PAGE, proposals)


@pytest.mark.parametrize("defect", ["raw_bytes", "text", "status", "truncated", "missing_capture", "missing_directory"])
def test_receipt_reverifies_retained_capture_before_accepting(external_bundle, defect, capsys):
    bundle, captures_dir, captured = external_bundle
    _, seed_path, _, verdicts, _ = bundle
    source = next(iter(builder.read_json(seed_path)["sources"].values()))
    retained = builder.capture_path(captures_dir, source)
    if defect == "raw_bytes":
        captured["body_base64"] = base64.b64encode(b"tampered raw response").decode()
    elif defect == "text":
        captured["text"] = "Invented text"
    elif defect == "status":
        captured["status"] = 503
    elif defect == "truncated":
        captured["truncated"] = True
    elif defect == "missing_capture":
        retained.unlink()
    else:
        captures_dir = None
    if defect not in {"missing_capture", "missing_directory"}:
        retained.write_text(json.dumps(captured))
    args, output = run_receipt(bundle, verdicts)
    if captures_dir is not None:
        args += ["--captures-dir", str(captures_dir)]
    with pytest.raises(SystemExit) as error:
        builder.main(args)
    assert error.value.code == 1
    if defect == "raw_bytes":
        assert "source snapshot digest is stale" in capsys.readouterr().err
    assert not output.exists()


@pytest.mark.parametrize("defect", ["quote", "source_digest", "missing_claim", "family", "negative"])
def test_compact_check_preserves_source_and_judgment_refusals(external_bundle, defect):
    bundle, captures_dir, _ = external_bundle
    root, seed_path, packet_path, verdicts, _ = bundle
    receipt = builder.receipt(root, seed_path, packet_path, verdicts, captures_dir)
    if defect == "quote":
        receipt["claims"][0]["source"]["quote"] = "Site navigation"
    elif defect == "source_digest":
        receipt["claims"][0]["source"]["snapshot_digest"] = builder.digest(b"other")
    elif defect == "missing_claim":
        receipt["claims"] = []
    elif defect == "family":
        receipt["verifier"]["family"] = "codex"
    else:
        receipt["claims"][0]["verdict"] = "UNSUPPORTED"
    with pytest.raises(ValueError):
        builder.check(root, seed_path, receipt)


def test_legacy_embedded_capture_seed_requires_regeneration(external_bundle):
    bundle, _, captured = external_bundle
    root, seed_path, _, _, _ = bundle
    data = builder.read_json(seed_path)
    data["sources"][captured["retrieval_uri"]] = captured
    seed_path.write_text(json.dumps(data))
    with pytest.raises(ValueError, match="legacy seed contains body_base64; regenerate"):
        builder.packet(root, seed_path)


@pytest.mark.parametrize("content_type,raw,expected", [
    ("text/plain", b"Complete plain text", "Complete plain text"),
    ("text/html", b"<html><p>Complete HTML without main</p></html>", "Complete HTML without main"),
])
def test_compact_text_falls_back_to_full_extraction(monkeypatch, content_type, raw, expected):
    monkeypatch.setattr(builder.fetch_citation, "_fetch_once", MagicMock(return_value=(
        {"status": 200, "truncated": False, "final_url": "https://kubernetes.io/docs/", "content_type": content_type}, raw,
    )))
    compact = builder.compact_source(builder.capture("https://kubernetes.io/docs/"))
    assert compact["text"] == expected
    assert compact["text_extraction"] == "full-v1"


@pytest.mark.parametrize(
    "status,truncated,error,expected",
    [(503, False, "http_503", "http_503"), (200, True, None, "failed or truncated")],
)
def test_capture_refuses_non_200_or_truncated_response(monkeypatch, status, truncated, error, expected):
    monkeypatch.setattr(builder.fetch_citation, "_fetch_once", MagicMock(return_value=(
        {"status": status, "truncated": truncated, "error": error}, b"unusable capture",
    )))
    with pytest.raises(ValueError, match=expected):
        builder.capture("https://kubernetes.io/docs/")


# Seed-time redaction of credential-shaped upstream examples (#4169).
def _example_credentials():
    """Synthetic credential-shaped values for the census detector families, assembled at runtime."""
    user, word = "fixture" + "user", "Zq7r" + "Tx9v" + "Lm2K"
    return {
        "URI": "http" + "://" + user + ":" + word + "@proxy.example.test:3128",
        "JDBC": "jdbc" + ":mysql://" + user + ":" + word + "@db.example.test:3306/app",
        "Docker": base64.b64encode((user + ":" + word).encode()).decode(),
        "Dockerhub": "dckr" + "_pat_" + "A1b2C3d4E5f6" + "G7h8I9j0K1l2M3n",
    }


def _apply(text, spans):
    parts, cursor = [], 0
    for span in spans:
        parts += [text[cursor:span["offset"]], f"[redacted:{span['detector']}]"]
        cursor = span["offset"] + span["length"]
    return "".join(parts) + text[cursor:]


def _example_capture(root, proposals, monkeypatch, content_type, url="https://kubernetes.io/docs/"):
    """Capture one page holding every family on its own line; return the seed command and the values."""
    values = _example_credentials()
    lines = ["This hub has one module.", f"Proxy example: {values['URI']} for clients.",
             f"Database URL {values['JDBC']} in config.", f"Registry auth {values['Docker']} and token {values['Dockerhub']} end here."]
    raw = ("<html><nav>Site navigation</nav><main>" + "".join(f"<p>{line}</p>" for line in lines) + "</main></html>"
           if content_type == "text/html" else "\n".join(lines) + "\n").encode()
    monkeypatch.setattr(builder.fetch_citation, "_fetch_once", MagicMock(return_value=(
        {"status": 200, "truncated": False, "final_url": url, "content_type": content_type}, raw)))
    builder.write_json(root / "capture.json", builder.capture(url))
    proposals["claims"][0].update(kind="external", candidate_sources=[{"capture": str(root / "capture.json")}])
    (root / "claims.json").write_text(json.dumps(proposals))
    command = ["--repo-root", str(root), "seed", "--page", PAGE, "--claims", str(root / "claims.json"),
               "--dispositions", str(root / builder.REVIEW_DIR / f"{builder.digest((root / PAGE).read_bytes())[7:]}.json"),
               "--captures-dir", str(root / "verifier-evidence"), "--output", str(root / "redacted-seed.json")]
    return command, values


def _redacted_seed(bundle, report, monkeypatch, content_type, findings=True):
    root, _, _, verdicts, proposals = bundle
    command, values = _example_capture(root, proposals, monkeypatch, content_type)
    if findings:
        # Postgres stands for a detector whose reported value is not literal text; the JDBC span covers its match.
        report(*[(name, value, value) for name, value in values.items()], ("Postgres", values["JDBC"], "postgres" + "://normalized"))
    assert builder.main(command) == 0
    seed_path, packet_path = root / "redacted-seed.json", root / "redacted-packet.json"
    builder.write_json(packet_path, builder.packet(root, seed_path))
    packet = builder.read_json(packet_path)
    source = next(iter(packet["sources"].values()))
    verdicts.update(seed_digest=packet["seed_digest"], packet_digest=builder.digest(packet_path.read_bytes()))
    verdicts["claims"][0]["source"].update(retrieval_uri=source["retrieval_uri"], snapshot_digest=source["snapshot_digest"])
    return root, seed_path, packet_path, verdicts, root / "verifier-evidence", builder.read_json(root / "capture.json"), values


@pytest.mark.parametrize("content_type", ["text/html", "text/plain"])
def test_seed_redacts_example_credentials_and_receipt_rederives_them_from_raw_capture(bundle, fake_scanner, monkeypatch, content_type):
    """Defect class: a credential-shaped upstream example reaching a seed, or redacted seed text that the
    receipt cannot re-derive from the raw capture, or a verifier quote that crosses a redaction."""
    root, seed_path, packet_path, verdicts, captures_dir, captured, values = _redacted_seed(bundle, fake_scanner, monkeypatch, content_type)
    assert not any(value in seed_path.read_text() for value in values.values())
    original = builder.compact_source(captured)
    source = next(iter(builder.read_json(seed_path)["sources"].values()))
    assert source["text_extraction"] == {"text/html": "html-main-v1", "text/plain": "full-v1"}[content_type] + "+redact-v1"
    spans = source["redactions"]["spans"]
    assert source["redactions"]["scanner"] == "trufflehog 3.99.0"
    assert [span["detector"] for span in spans] == ["URI", "JDBC", "Docker", "Dockerhub"]
    assert [original["text"][span["offset"]:span["offset"] + span["length"]] for span in spans] == [values[span["detector"]] for span in spans]
    assert source["text"] == _apply(original["text"], spans)
    batch = builder.batch_packet(packet_path, "fixture-parent", 1)
    assert "without including or crossing any [redacted:<detector>] marker" in batch["instructions"]
    receipt = builder.receipt(root, seed_path, packet_path, verdicts, captures_dir)
    assert builder.check(root, seed_path, receipt, captures_dir)["accepted"] is True
    with pytest.raises(ValueError, match="pass --captures-dir"):
        builder.check(root, seed_path, receipt)
    verdicts["claims"][0]["source"]["quote"] = "Proxy example: [redacted:URI] for"
    with pytest.raises(builder.BatchRefusal, match="unredacted stretch"):
        builder.receipt(root, seed_path, packet_path, verdicts, captures_dir)


@pytest.mark.parametrize("content_type", ["text/html", "text/plain"])
@pytest.mark.parametrize("base", ["clean", "redacted"])
def test_forged_in_bounds_redaction_with_matching_edited_seed_text_is_refused(bundle, fake_scanner, monkeypatch, content_type, base):
    """Defect class: forged in-bounds redaction over ordinary evidence with matching edited seed text is refused."""
    root, seed_path, packet_path, verdicts, captures_dir, captured, _ = _redacted_seed(
        bundle, fake_scanner, monkeypatch, content_type, findings=base == "redacted")
    data = builder.read_json(seed_path)
    source = next(iter(data["sources"].values()))
    original = builder.compact_source(captured)["text"]
    forged = {"detector": "URI", "offset": original.index("one module"), "length": len("one module")}
    spans = sorted([*source.get("redactions", {}).get("spans", []), forged], key=lambda span: span["offset"])
    source.update(text=_apply(original, spans), text_extraction=source["text_extraction"].removesuffix("+redact-v1") + "+redact-v1",
                  redactions={"scanner": "trufflehog 3.99.0", "spans": spans})
    seed_path.unlink()
    builder.write_json(seed_path, data)
    packet_path.unlink()
    builder.write_json(packet_path, builder.packet(root, seed_path))
    verdicts.update(seed_digest=builder.digest(seed_path.read_bytes()), packet_digest=builder.digest(packet_path.read_bytes()))
    verdicts["claims"][0]["source"]["quote"] = "This hub has"
    for verify in (lambda: builder.receipt(root, seed_path, packet_path, verdicts, captures_dir),
                   lambda: builder.check(root, seed_path, verdicts, captures_dir)):
        with pytest.raises(ValueError, match="seed redactions differ from their re-derivation"):
            verify()


@pytest.mark.parametrize("field", ["claim_text", "url", "evidence_ref"])
def test_seed_refuses_finding_outside_captured_text_naming_field_not_value(bundle, fake_scanner, monkeypatch, capsys, field):
    """Defect class: a credential-shaped value in a claim, URL or author record reaching a seed, or a refusal echoing it."""
    root, _, _, _, proposals = bundle
    flagged = {"claim_text": "has one module", "url": "rotate-" + "06" + "3f9a2c", "evidence_ref": "ghp" + "_example" + "9Qk2"}[field]
    if field == "evidence_ref":
        proposals["author"]["evidence_ref"] = "work-record/" + flagged
    command, _ = _example_capture(root, proposals, monkeypatch, "text/plain",
                                  url="https://kubernetes.io/docs/" + (flagged + "/" if field == "url" else ""))
    if field == "claim_text":
        proposals["claims"][0].update(kind="internal", candidate_sources=[{"path": PAGE}])
        (root / "claims.json").write_text(json.dumps(proposals))
    fake_scanner(("CloudflareApiToken", flagged, flagged))
    with pytest.raises(SystemExit) as error:
        builder.main(command)
    assert error.value.code == 1
    err = capsys.readouterr().err
    expected = {"claim_text": "claims[0].claim_text", "url": "sources[0].retrieval_uri", "evidence_ref": "author.evidence_ref"}[field]
    assert f"CloudflareApiToken in {expected}" in err and flagged not in err
    assert not (root / "redacted-seed.json").exists()


@pytest.mark.parametrize("failure", ["missing", "wrong_version", "exit_error", "unreadable_output", "ambiguous"])
def test_seed_refuses_on_scanner_failure_or_unredactable_finding(bundle, fake_scanner, monkeypatch, capsys, failure):
    """Defect class: a seed written although the pinned scanner did not run cleanly, or with a finding it could not redact."""
    root, _, _, _, proposals = bundle
    command, values = _example_capture(root, proposals, monkeypatch, "text/html")
    if failure == "missing":
        monkeypatch.setenv(builder.SCANNER_SETTING, str(root / "absent-scanner"))
    elif failure == "wrong_version":
        monkeypatch.setenv("FAKE_SCANNER_VERSION", "trufflehog 3.100.1")
    elif failure == "ambiguous":
        fake_scanner(("Postgres", values["JDBC"], "postgres" + "://normalized"))
    else:
        monkeypatch.setenv("FAKE_SCANNER_MODE", failure)
    with pytest.raises(SystemExit) as error:
        builder.main(command)
    assert error.value.code == 1
    err = capsys.readouterr().err
    assert {"missing": "secret scanner not found", "wrong_version": "must be trufflehog 3.99.0",
            "exit_error": "exited 1; its output is withheld", "unreadable_output": "unreadable finding",
            "ambiguous": "Postgres in sources[0].text"}[failure] in err
    assert not any(value in err for value in values.values())
    assert not (root / "redacted-seed.json").exists()


def test_unredacted_extraction_labels_stay_readable_without_a_scanner(external_bundle, monkeypatch):
    """Defect class: a migration break, where seeds with the earlier extraction labels need a reseed or a scanner."""
    bundle, captures_dir, _ = external_bundle
    root, seed_path, packet_path, verdicts, _ = bundle
    monkeypatch.setenv(builder.SCANNER_SETTING, str(root / "absent-scanner"))
    assert next(iter(builder.read_json(seed_path)["sources"].values()))["text_extraction"] == "html-main-v1"
    assert builder.packet(root, seed_path) == builder.read_json(packet_path)
    receipt = builder.receipt(root, seed_path, packet_path, verdicts, captures_dir)
    assert builder.check(root, seed_path, receipt)["accepted"] is True
    assert builder.check(root, seed_path, receipt, captures_dir)["raw_byte_verification"].startswith("performed")


@pytest.fixture
def deployed(bundle, monkeypatch):
    root = bundle[0]
    head = builder.git(root, "rev-parse", "HEAD").decode().strip()
    state = {"head": head, "conclusion": "success", "state": "success"}
    def gh(*args):
        if args[0] == "run":
            return {"headSha": state["head"], "conclusion": state["conclusion"], "status": "completed", "url": "https://github.com/fixture/site/actions/runs/123"}
        endpoint = args[1]
        if "deployments?" in endpoint:
            return [{"id": 1, "sha": state["head"]}]
        if endpoint.endswith("statuses"):
            return [{"state": state["state"], "log_url": "https://github.com/fixture/site/actions/runs/123/job/4", "environment_url": "https://fixture.github.io/"}]
        if endpoint.endswith("pages"):
            return {"html_url": "https://fixture.github.io/"}
        raise AssertionError(args)
    monkeypatch.setattr(smoke, "gh_json", gh)
    response = MagicMock()
    response.__enter__.return_value = response
    response.status = 200
    response.geturl.return_value = "https://fixture.github.io/prerequisites/pilot/"
    response.headers = {"Content-Type": "text/html"}
    response.read.return_value = b"<html>Pilot</html>"
    monkeypatch.setattr(smoke.urllib.request, "urlopen", MagicMock(return_value=response))
    return root, state, response


@pytest.mark.parametrize("defect", ["non_200", "deploy_head_mismatch", "failed_run", "missing_string", "redirect"])
def test_smoke_refuses_non_200_head_mismatch_failed_run_or_html_mismatch(deployed, monkeypatch, defect):
    root, state, response = deployed
    if defect == "non_200":
        response.status = 503
    elif defect == "deploy_head_mismatch":
        original = smoke.git
        monkeypatch.setattr(smoke, "git", lambda *args: b"Different deployed page" if args[1] == "show" else original(*args))
    elif defect == "failed_run":
        state["conclusion"] = "failure"
    elif defect == "missing_string":
        response.read.return_value = b"<html>Other page</html>"
    else:
        response.geturl.return_value = "https://fixture.github.io/"
    output = root / "docs/content-upgrade/reviews/smoke.json"
    with pytest.raises(SystemExit) as error:
        smoke.main(["--repo-root", str(root), "--repository", "fixture/site", "--page", PAGE, "--expect", "Pilot", "--output", str(output)])
    assert error.value.code == 1
    assert not output.exists()


def test_smoke_records_exact_html_and_successful_live_deployment(deployed):
    root, state, _ = deployed
    value = smoke.record(root, PAGE, ["Pilot"], "fixture/site")
    http = value["publication"]["http"]
    assert http["checks"] == {"Pilot": True}
    assert http["status"] == 200
    assert http["html_sha256"] == builder.digest(b"<html>Pilot</html>").removeprefix("sha256:")
    assert http["deployment"]["headSha"] == state["head"]
    assert value["page_digest"] == builder.digest((root / PAGE).read_bytes())


# Fix-round lineage (#4098): carry untouched verdicts with rebind proofs, re-verify the rest.
PARENT = "fixture-fix-round"
FACTS = {"A": "docs/facts-alpha.md", "B": "docs/facts-beta.md"}
CLAIMS = {
    "A1": "Alpha has one module.", "A2": "Alpha listens on port 80.",
    "B1": "Beta has two modules.", "B2": "Beta needs 2 + 2 = 4 CPUs.",
}
PAGE_V1 = (
    "---\ntitle: Pilot\n---\nPilot introduction.\n## Alpha\n" + "\n".join(CLAIMS[c] for c in ("A1", "A2"))
    + "\n## Beta\nBeta applies to version 1.\n### Beta defaults\n" + "\n".join(CLAIMS[c] for c in ("B1", "B2")) + "\n"
)


def _commit(root, files, message="fixture"):
    for path, text in files.items():
        (root / path).parent.mkdir(parents=True, exist_ok=True)
        (root / path).write_text(text)
    builder.git(root, "add", *files)
    builder.git(root, "-c", "user.name=Fixture", "-c", "user.email=fixture@example.test", "commit", "-qm", message, "--allow-empty")


def _reviewed_seed(root, page, proposals, captures_dir=None, parent_seed=None):
    """Commit decisions for the fixture's framing text, independently of the builder's line inventory."""
    raw = (root / page).read_bytes()
    covered = {n for c in proposals["claims"] for n in range(c["line_start"], c["line_end"] + 1)}
    decisions = [
        {"line": n, "reason": "Fixture framing for a test of another receipt rule."}
        for n, line in enumerate(raw.decode().splitlines(), 1)
        if n not in covered and line.strip() and line.strip() != "---" and not line.startswith("```")
    ]
    page_digest = builder.digest(raw)
    path = builder.REVIEW_DIR / f"{page_digest[7:]}.json"
    record = json.dumps({"page_digest": page_digest, "decisions": decisions})
    if not (root / path).exists() or (root / path).read_text() != record:
        _commit(root, {path: record})
    return builder.seed(root, page, proposals, captures_dir, parent_seed, dispositions=root / path)


def _proposals(page_text, texts):
    lines = page_text.splitlines()
    claims = []
    for cid, text in texts.items():
        line = next(index for index, value in enumerate(lines, 1) if text in value)
        claims.append({"claim_id": cid, "claim_text": text, "line_start": line, "line_end": line, "kind": "internal",
                       "candidate_sources": [{"path": FACTS[cid[0]]}]})
    return {"author": {"identity": "gpt-6.1-terra", "family": "openai", "evidence_ref": "work-record/pilot"}, "claims": claims}


def _row(packet, claim, verdict):
    source = packet["sources"][claim["candidate_source_refs"][0]]
    return {"claim_id": claim["claim_id"], "verdict": verdict, "source": {
        "retrieval_uri": source["retrieval_uri"], "snapshot_digest": source["snapshot_digest"],
        "quote": source["text"].splitlines()[0], "locator": "line 1",
    }, "rationale": "Fixture judgment only; not actual source evidence."}


@pytest.fixture
def guidance_bundle(bundle):
    root = bundle[0]
    text = "Lesson advice: Start with Alpha because Alpha has one module."
    _commit(root, {PAGE: f"---\ntitle: Pilot\n---\n{text}\n", FACTS["A"]: "Alpha has one module.\n"})
    proposals = _proposals(text, {"A1": text})
    proposal = proposals["claims"][0]
    proposal.update(line_start=4, line_end=4, claim_class="author_guidance", premises={"P1": "Alpha has one module."})
    seed_path = root / "guidance-seed.json"
    builder.write_json(seed_path, _reviewed_seed(root, PAGE, proposals))
    packet_path = root / "guidance-packet.json"
    packet = builder.packet(root, seed_path)
    builder.write_json(packet_path, packet)
    source = _row(packet, packet["claims"][0], "SUPPORTED")["source"]
    row = {
        "claim_id": "A1", "verdict": "SUPPORTED", "verifier_class": "author_guidance",
        "advice_label": {"text": "Lesson advice:", "line": 4}, "rationale": "The advice is labelled.",
        "premises": [{"premise_id": "P1", "premise_text": "Alpha has one module.", "verdict": "SUPPORTED",
                      "source": source, "rationale": "The inventory counts one module."}],
    }
    attempt = _attempt(packet_path, {}, claims=[row])
    verdicts = builder.merge_batches(packet_path, PARENT, [attempt])
    editorial = {
        "schema": EDITORIAL_SCHEMA, "page_digest": packet["page_digest"], "approved_claim_ids": ["A1"],
        "reviewer": {"identity": "independent-editor", "family": "anthropic", "evidence_ref": "fixture/approval"},
    }
    return root, seed_path, packet_path, verdicts, editorial


@pytest.mark.parametrize(("problem", "reason"), [
    ("UNSUPPORTED", "guidance_premise_verdict"), ("CONTRADICTED", "guidance_premise_verdict"),
    ("UNREADABLE", "guidance_premise_verdict"), ("missing", "guidance_premises_missing"),
    ("missing-source", "guidance_premise_evidence"), ("invented-quote", "guidance_premise_evidence"),
    ("rewritten", "guidance_premise_mismatch"), ("unlabelled", "guidance_label_unconfirmed"),
])
def test_guidance_claim_with_unsupported_premise_is_refused(guidance_bundle, problem, reason):
    root, seed_path, packet_path, verdicts, editorial = guidance_bundle
    valid = builder.receipt(root, seed_path, packet_path, verdicts, editorial=editorial)
    assert builder.check(root, seed_path, valid)["accepted"] is True
    row = verdicts["claims"][0]
    premise = row["premises"][0]
    if problem == "missing":
        row["premises"] = []
    elif problem == "missing-source":
        del premise["source"]
    elif problem == "invented-quote":
        premise["source"]["quote"] = "Alpha has three modules."
    elif problem == "rewritten":
        premise["premise_text"] = "Beta has one module."
    elif problem == "unlabelled":
        del row["advice_label"]
    else:
        premise["verdict"] = problem
    with pytest.raises(builder.GuidanceRefusal) as error:
        builder.receipt(root, seed_path, packet_path, verdicts, editorial=editorial)
    assert error.value.code == reason
    assert builder.check(root, seed_path, {**valid, "claims": [row]})["reasons"] == [reason]


def test_guidance_claim_with_verifier_added_implied_premise_unsupported_is_refused(guidance_bundle):
    root, seed_path, packet_path, verdicts, editorial = guidance_bundle
    verdicts["claims"][0]["premises"].append({
        "premise_id": "I1", "premise_text": "Alpha is the only project with one module.",
        "verdict": "UNSUPPORTED", "rationale": "The comparison does not appear in the source.",
    })
    with pytest.raises(builder.GuidanceRefusal, match="claim A1 premise I1 is not SUPPORTED"):
        builder.receipt(root, seed_path, packet_path, verdicts, editorial=editorial)


def test_guidance_claim_reclassified_factual_needs_factual_evidence(guidance_bundle):
    root, seed_path, packet_path, verdicts, _ = guidance_bundle
    packet = builder.read_json(packet_path)
    row = _row(packet, packet["claims"][0], "SUPPORTED")
    verdicts["claims"] = [row]
    with pytest.raises(builder.GuidanceRefusal, match="explicit valid verifier class"):
        builder.receipt(root, seed_path, packet_path, verdicts)
    row["verifier_class"] = "factual"
    result = builder.receipt(root, seed_path, packet_path, verdicts)
    assert result["guidance"]["A1"]["verifier_class"] == "factual"
    assert builder.check(root, seed_path, result)["accepted"] is True
    del row["source"]
    with pytest.raises(builder.BatchRefusal) as error:
        builder.receipt(root, seed_path, packet_path, verdicts)
    assert error.value.code == "invalid_claim_evidence"


@pytest.mark.parametrize(("problem", "reason"), [
    ("missing", "guidance_editorial_missing"), ("claim", "guidance_editorial_claim_mismatch"),
    ("digest", "guidance_editorial_stale"), ("same-family", "guidance_editorial_not_independent"),
])
def test_guidance_claim_without_editorial_approval_for_claim_and_digest_is_refused(guidance_bundle, problem, reason):
    root, seed_path, packet_path, verdicts, editorial = guidance_bundle
    valid = builder.receipt(root, seed_path, packet_path, verdicts, editorial=editorial)
    assert builder.check(root, seed_path, valid)["accepted"] is True
    if problem == "missing":
        editorial = None
    elif problem == "claim":
        editorial = {**editorial, "approved_claim_ids": ["A2"]}
    elif problem == "digest":
        editorial = {**editorial, "page_digest": "sha256:" + "0" * 64}
    else:
        editorial = {**editorial, "reviewer": {**editorial["reviewer"], "family": "gpt"}}
    with pytest.raises(builder.GuidanceRefusal) as error:
        builder.receipt(root, seed_path, packet_path, verdicts, editorial=editorial)
    assert error.value.code == reason
    assert builder.check(root, seed_path, {**valid, "editorial": editorial})["reasons"] == [reason]


@pytest.fixture
def lineage_repo(tmp_path):
    """A committed v1 page, its seed and a committed merged prior verdict set in the legacy batch shape."""
    builder.git(tmp_path, "init", "-q")
    facts = {path: "\n".join(CLAIMS[c] for c in CLAIMS if c[0] == key) + "\n" for key, path in FACTS.items()}
    _commit(tmp_path, {PAGE: PAGE_V1, **facts})
    (tmp_path / "docs/content-upgrade/reviews").mkdir(parents=True)
    prior_seed = tmp_path / "seed-v1.json"
    builder.write_json(prior_seed, _reviewed_seed(tmp_path, PAGE, _proposals(PAGE_V1, CLAIMS)))

    def record_prior(verdicts=None, **changes):
        packet = builder.packet(tmp_path, prior_seed)
        prior = {
            "schema": builder.VERIFIER_SCHEMA, "page_digest": packet["page_digest"], "seed_digest": packet["seed_digest"],
            "packet_digest": "sha256:" + "1" * 64, "coverage_complete": True, "omissions": [],
            "verifier": {"identity": "gemini-verifier", "family": "google"},
            "run": {"identity": "prior-run", "status": "complete", "batches": [{"task": "prior-b01", "run_nonce": "prior-n01"}]},
            "claims": [_row(packet, claim, (verdicts or {}).get(claim["claim_id"], "SUPPORTED")) for claim in packet["claims"]],
            **changes,
        }
        _commit(tmp_path, {"docs/content-upgrade/reviews/prior-verdicts.json": json.dumps(prior)})
        return tmp_path / "docs/content-upgrade/reviews/prior-verdicts.json"

    def fix(page_text, *, prior_verdicts, texts=None, facts_changes=None, reverify=(), proposals=None):
        _commit(tmp_path, {PAGE: page_text, **(facts_changes or {})})
        seed_path = tmp_path / "seed-v2.json"
        for stale in (seed_path, tmp_path / "packet-v2.json"):
            stale.unlink(missing_ok=True)
        builder.write_json(seed_path, _reviewed_seed(
            tmp_path, PAGE, proposals or _proposals(page_text, texts or CLAIMS), parent_seed=prior_seed))
        packet_path = tmp_path / "packet-v2.json"
        builder.write_json(packet_path, builder.packet(tmp_path, seed_path, prior_seed, prior_verdicts, list(reverify)))
        return seed_path, packet_path

    return tmp_path, prior_seed, record_prior, fix


MODELS = {"google": "gemini-verifier", "anthropic": "claude-verifier", "openai": "gpt-verifier", "xai": "grok-verifier"}


def _attempt(packet_path, verdicts, *, family="google", model=None, batch=1, adjudicate=None, omissions=(), claims=None):
    selected = builder.batch_packet(packet_path, PARENT, batch, adjudicate)
    reply = {
        "schema": builder.BATCH_SCHEMA,
        **{key: selected[key] for key in ("page_digest", "seed_digest", "packet_digest", "parent_task", "batch")},
        "claims": claims if claims is not None else [_row(selected, claim, verdicts.get(claim["claim_id"], "SUPPORTED")) for claim in selected["claims"]],
        "omissions": list(omissions),
    }
    key = {"adjudicate": adjudicate} if adjudicate else {"batch": batch}
    if adjudicate:
        reply["adjudicate"] = adjudicate
    if "guidance_policy" in selected:
        reply["guidance_policy"] = selected["guidance_policy"]
    task = f"{PARENT}-{adjudicate or batch}-{family}"
    # Two replies for the same batch are two runs, so each gets its own nonce.
    nonce = f"{task}-{builder.digest(json.dumps(reply).encode())[7:15]}"
    run = {
        "task_id": task, "run_nonce": nonce, "parent_task_id": PARENT, "model": model or MODELS[family],
        "status": "done", "result": json.dumps(reply), "started_at": "2026-12-04T05:00:00+00:00",
        "finished_at": "2026-12-04T05:06:00+00:00", "duration_s": 360.0,
    }
    settle(run)
    return {**key, "family": family, "dispatch": run}


ADOPTING = "fixture-successor"
ORIGINAL_NONCE = "1" * 32
ADOPTING_NONCE = "2" * 32


@pytest.fixture
def resume_evidence(monkeypatch):
    actual_run = subprocess.run
    launches = {}
    calls = []
    resume = {"adopting_run_nonce": ADOPTING_NONCE, "stream": "epic:42", "target_sha": "a" * 40, "prompt_sha256": {}}

    def verify(command, **kwargs):
        if command[1:4] != ["-I", "-m", "lu_machinery.dispatcher.lineage"]:
            return actual_run(command, **kwargs)
        args = dict(zip(command[4::2], command[5::2], strict=True))
        task = args.pop("--task-id")
        calls.append(task)
        launch = launches[task]
        for flag, reason in (
            ("stream", "stream_binding_mismatch"), ("repository", "repository_binding_mismatch"),
            ("target-sha", "target_sha_mismatch"), ("prompt-sha256", "prompt_digest_mismatch"),
            ("result-sha256", "result_digest_mismatch"),
        ):
            if launch[flag] != args[f"--{flag}"]:
                return subprocess.CompletedProcess(command, 1, b"", f"lineage_refused: {reason}\n".encode())
        assert args["--run-nonce"] == launch["run-nonce"]
        assert (args["--adopting-turn"], args["--adopting-run-nonce"]) == (ADOPTING, ADOPTING_NONCE)
        original = {"task_id": PARENT, "run_nonce": ORIGINAL_NONCE}
        adopting = {"task_id": ADOPTING, "run_nonce": ADOPTING_NONCE}
        proof = {
            "schema": "lu.dispatch.lineage-proof.v1", "child": {"task_id": task, "run_nonce": launch["run-nonce"]},
            "original_parent": original, "adopting_turn": adopting,
            **{flag.replace("-", "_"): launch[flag] for flag in ("stream", "repository", "target-sha", "prompt-sha256", "result-sha256")},
            "handoffs": [{"predecessor": original, "successor": adopting, "receipt_id": "c" * 64}],
        }
        return subprocess.CompletedProcess(command, 0, json.dumps(proof).encode(), b"")

    def retain(attempt):
        record = attempt["dispatch"]
        record.update(run_nonce=f"{attempt['batch']:032x}", parent_run_nonce=ORIGINAL_NONCE,
                      result=record["result"] + "\r\n")
        settle(record)
        task = record["task_id"]
        resume["prompt_sha256"][task] = builder.digest(f"Prompt for {task}\n".encode()).removeprefix("sha256:")
        launch = {
            "run-nonce": record["run_nonce"], "stream": resume["stream"], "repository": "kube-dojo/kube-dojo.github.io",
            "target-sha": resume["target_sha"], "prompt-sha256": resume["prompt_sha256"][task],
            "result-sha256": builder.digest(record["result"].encode()).removeprefix("sha256:"),
        }
        launches[task] = launch
        return launch

    monkeypatch.setattr(subprocess, "run", verify)
    return resume, retain, calls


def test_resume_round_reuses_six_proven_batches_in_both_cli_entrypoints(tmp_path, resume_evidence, capsys):
    """Detect divergent ingestion, missing handoff proofs, unnecessary same-turn checks and a swapped model."""
    builder.git(tmp_path, "init", "-q")
    claims = {f"A{i:03}": f"Alpha record {i:03}." for i in range(1, 145)}
    facts = "\n".join(claims.values()) + "\n"
    page = "---\ntitle: Fixture\n---\n" + facts
    _commit(tmp_path, {PAGE: page, FACTS["A"]: facts})
    seed_path = tmp_path / "seed.json"
    packet_path = tmp_path / "packet.json"
    builder.write_json(seed_path, _reviewed_seed(tmp_path, PAGE, _proposals(page, claims)))
    builder.write_json(packet_path, builder.packet(tmp_path, seed_path))
    resume, retain, calls = resume_evidence
    attempt_args = []
    for batch in range(1, 13):
        attempt = _attempt(packet_path, {}, batch=batch)
        if batch <= 6:
            retain(attempt)
        else:
            record = attempt["dispatch"]
            reply = json.loads(record["result"])
            record.update(parent_task_id=ADOPTING, result=json.dumps({**reply, "parent_task": ADOPTING}))
            settle(record)
        path = tmp_path / f"attempt-{batch}.json"
        builder.write_json(path, attempt)
        attempt_args.extend(("--attempt", str(path)))
    bindings = tmp_path / "resume.json"
    builder.write_json(bindings, resume)
    common = ["--packet", str(packet_path), "--parent-task", ADOPTING, "--resume-batches", str(bindings), *attempt_args]
    reviews = tmp_path / builder.REVIEW_DIR
    merged, receipt = reviews / "merged.json", reviews / "receipt.json"

    assert builder.main(["--repo-root", str(tmp_path), "merge-batches", *common, "--output", str(merged)]) == 0
    assert builder.main(["--repo-root", str(tmp_path), "receipt", "--seed", str(seed_path), *common, "--output", str(receipt)]) == 0
    run = builder.read_json(receipt)["run"]
    assert run == builder.read_json(merged)["run"]
    assert run["identity"] == ADOPTING
    assert len({batch["task"] for batch in run["batches"]}) == 12
    assert builder.read_json(receipt)["coverage"]["reviewed_claim_ids"] == list(claims)
    for batch in run["batches"][:6]:
        proof = batch["dispatch_lineage"]
        assert proof["original_parent"] == {"task_id": PARENT, "run_nonce": ORIGINAL_NONCE}
        assert proof["adopting_turn"] == {"task_id": ADOPTING, "run_nonce": ADOPTING_NONCE}
        assert [link["receipt_id"] for link in proof["handoffs"]] == ["c" * 64]
    assert all("dispatch_lineage" not in batch for batch in run["batches"][6:])
    assert calls == list(resume["prompt_sha256"]) * 2
    attempt["dispatch"]["model"] = "gemini-judge"
    path.write_text(json.dumps(attempt))
    with pytest.raises(SystemExit) as refused:
        builder.main(["--repo-root", str(tmp_path), "merge-batches", *common, "--output", str(reviews / "mixed.json")])
    assert refused.value.code == 1
    assert "batch 12 differs from the dispatcher's record in model" in capsys.readouterr().err


@pytest.mark.parametrize(("case", "code", "detail"), [
    ("stream", "lineage_refused", "stream_binding_mismatch"),
    ("repository", "lineage_refused", "repository_binding_mismatch"),
    ("target-sha", "lineage_refused", "target_sha_mismatch"),
    ("prompt-sha256", "lineage_refused", "prompt_digest_mismatch"),
    ("reply_bytes", "lineage_refused", "result_digest_mismatch"),
    ("wrong_reply_parent", "invalid_reply_binding", "binding mismatch"),
    ("wrong_record_parent", "lineage_refused", "proof does not match the retained parent"),
    ("no_proof", "invalid_dispatch_binding", "requires its parent"),
])
def test_resume_round_refuses_unproven_predecessor_evidence(bundle, resume_evidence, case, code, detail):
    _, _, packet_path, _, _ = bundle
    resume, retain, _ = resume_evidence
    attempt = _attempt(packet_path, {})
    record = attempt["dispatch"]
    if case == "wrong_reply_parent":
        record["result"] = json.dumps({**json.loads(record["result"]), "parent_task": ADOPTING})
    launch = retain(attempt)
    if case in ("stream", "repository", "target-sha", "prompt-sha256"):
        launch[case] = "different"
    elif case == "reply_bytes":
        record["result"] += "\n"
    elif case == "wrong_record_parent":
        record["parent_task_id"] = ADOPTING
    elif case == "no_proof":
        resume = None
    with pytest.raises(builder.BatchRefusal, match=detail) as refused:
        builder.merge_batches(packet_path, ADOPTING, [attempt], resume=resume)
    assert refused.value.code == code


def _reasons(packet_path):
    lineage = builder.read_json(packet_path)["lineage"]
    return {entry["claim_id"]: entry["reason"] for entry in lineage["reverified"]}, [p["claim_id"] for p in lineage["carried"]]


@pytest.mark.parametrize("change", ["class", "policy", "dispute", "remove-last-guidance"])
def test_fix_round_reverifies_class_or_policy_change_and_prior_disputed_claims(lineage_repo, change):
    root, prior_seed, _, fix = lineage_repo
    proposals = _proposals(PAGE_V1, CLAIMS)
    proposals["claims"][0].update(claim_class="author_guidance", premises={})
    prior = _reviewed_seed(root, PAGE, proposals)
    if change == "policy":
        prior["guidance_policy"] = "author-guidance-older"
    prior_seed.unlink()
    builder.write_json(prior_seed, prior)
    rows = [{"claim_id": cid, "verdict": "UNSUPPORTED" if cid == "B1" else "SUPPORTED"} for cid in CLAIMS]
    rows[0].update(verifier_class="author_guidance", advice_label={"text": "## Alpha", "line": 5}, premises=[])
    verdicts = {
        "schema": builder.VERIFIER_SCHEMA, "page_digest": "sha256:" + prior["page_sha256"],
        "seed_digest": builder.digest(prior_seed.read_bytes()), "guidance_policy": prior["guidance_policy"],
        "coverage_complete": True, "verifier": {"identity": "fixture-verifier", "family": "google"},
        "run": {"identity": "fixture-prior", "status": "complete", "batches": [{
            "task": "b01", "run_nonce": "nonce", "claim_ids": list(CLAIMS),
            "verifier": {"identity": "fixture-verifier", "family": "google"},
        }]}, "claims": rows,
        "lineage": {"carried": [], "reverified": [], "adjudications": [{
            "claim_id": "B2", "decision": {"judged_by": {
                "identity": "fixture-adjudicator", "family": "anthropic", "task": "adj", "run_nonce": "nonce",
            }},
        }]},
    }
    record = "docs/content-upgrade/reviews/guidance-prior.json"
    _commit(root, {record: json.dumps(verdicts)})
    if change in {"class", "remove-last-guidance"}:
        proposals = _proposals(PAGE_V1, CLAIMS)
    if change == "class":
        proposals["claims"][1].update(claim_class="author_guidance", premises={})
    _, packet_path = fix(PAGE_V1, proposals=proposals, prior_verdicts=root / record)
    reasons, carried = _reasons(packet_path)
    if change in {"policy", "remove-last-guidance"}:
        expected = dict.fromkeys(CLAIMS, "guidance_policy_changed")
        if change == "remove-last-guidance":
            expected["A1"] = "claim_class_changed"
        assert reasons == expected and carried == []
    elif change == "class":
        assert reasons == {"A1": "claim_class_changed", "A2": "claim_class_changed",
                           "B1": "prior_disputed", "B2": "prior_disputed"}
        assert carried == []
    else:
        assert reasons == {"B1": "prior_disputed", "B2": "prior_disputed"}
        assert carried == ["A1", "A2"]


def test_fix_round_carries_untouched_verdicts_with_checked_rebind_proof(lineage_repo):
    """Defect class: a fix round re-verifying untouched claims, or carrying a verdict without a checkable proof."""
    root, prior_seed, record_prior, fix = lineage_repo
    prior_verdicts = record_prior()
    page = PAGE_V1.replace(CLAIMS["B2"], "Beta needs four CPUs.")
    seed_path, packet_path = fix(page, prior_verdicts=prior_verdicts, texts={**CLAIMS, "B2": "Beta needs four CPUs."})
    assert _reasons(packet_path) == ({"B1": "affected", "B2": "touched"}, ["A1", "A2"])
    selected = builder.batch_packet(packet_path, PARENT, 1)
    assert [c["claim_id"] for c in selected["claims"]] == ["B1", "B2"] and selected["batch_count"] == 1
    assert (selected["census_scope"], selected["changed_ranges"]) == ("changed", [{"line_start": 10, "line_end": 12}])
    assert "lineage" not in selected and "prior-b01" not in json.dumps(selected)
    attempt = root / "attempt.json"
    attempt.write_text(json.dumps(_attempt(packet_path, {}, family="anthropic", model="claude-verifier")))
    output = root / "docs/content-upgrade/reviews/fix-receipt.json"
    assert builder.main([
        "--repo-root", str(root), "receipt", "--seed", str(seed_path), "--packet", str(packet_path),
        "--prior-seed", str(prior_seed), "--prior-verdicts", str(prior_verdicts),
        "--parent-task", PARENT, "--attempt", str(attempt), "--output", str(output),
    ]) == 0
    receipt = builder.read_json(output)
    proof = receipt["lineage"]["carried"][0]
    prior_digest = builder.digest(prior_verdicts.read_bytes())
    assert proof["prior_verdicts_digest"] == prior_digest and proof["prior_claim_digest"] == proof["claim_digest"]
    assert (proof["prior_page_digest"], proof["page_digest"]) == ("sha256:" + builder.read_json(prior_seed)["page_sha256"], receipt["page_digest"])
    assert proof["judged_by"] == {"identity": "gemini-verifier", "family": "google", "run": "prior-run", "task": "prior-b01", "run_nonce": "prior-n01"}
    assert receipt["run"]["batches"][0]["verifier"]["family"] == "anthropic"
    assert receipt["claims"][:2] == builder.read_json(prior_verdicts)["claims"][:2]
    seed_ids = [c["claim_id"] for c in builder.read_json(seed_path)["claims"]]
    assert evaluate_source_acceptance(receipt, page_digest=receipt["page_digest"], seed_digest=receipt["seed_digest"], seed_claim_ids=seed_ids)["accepted"]
    receipt["lineage"]["carried"][0]["judged_by"]["family"] = "openai"
    assert evaluate_source_acceptance(receipt, page_digest=receipt["page_digest"], seed_digest=receipt["seed_digest"], seed_claim_ids=seed_ids)["reasons"] == ["reviewer_not_independent"]


def test_census_lists_the_claims_its_own_batch_judges(lineage_repo):
    """Defect class: a census without the batch's own claims, so the verifier reports covered text as omitted."""
    _, _, record_prior, fix = lineage_repo
    texts = {**CLAIMS, "B2": "Beta needs four CPUs."}
    _, packet_path = fix(PAGE_V1.replace(CLAIMS["B2"], texts["B2"]), prior_verdicts=record_prior(), texts=texts)
    selected = builder.batch_packet(packet_path, PARENT, 1)
    assert [c["claim_id"] for c in selected["claims"]] == ["B1", "B2"]
    assert {c["claim_id"]: c["claim_text"] for c in selected["census"]} == texts


@pytest.mark.parametrize("defect", ["parent_seed", "prior_binding", "carried_row", "carry_proof", "packet_lineage"])
def test_carry_refuses_any_rebind_digest_mismatch(lineage_repo, defect):
    """Defect class: a carried verdict rebound to an inventory, verdict set, row or proof it does not match."""
    root, prior_seed, record_prior, fix = lineage_repo
    if defect == "prior_binding":
        with pytest.raises(ValueError, match="not bound to the parent inventory"):
            fix(PAGE_V1 + "Closing note.\n", prior_verdicts=record_prior(seed_digest="sha256:" + "2" * 64))
        return
    prior_verdicts = record_prior()
    seed_path, packet_path = fix(PAGE_V1 + "Closing note.\n", prior_verdicts=prior_verdicts)
    if defect == "parent_seed":
        other = root / "other-seed.json"
        other.write_bytes(prior_seed.read_bytes() + b"\n")
        with pytest.raises(ValueError, match="prior seed digest does not match"):
            builder.packet(root, seed_path, other, prior_verdicts)
        return
    verdicts = builder.merge_batches(packet_path, PARENT, [_attempt(packet_path, {}, family="anthropic")])
    if defect == "carried_row":
        verdicts["claims"][0]["rationale"] = "Rewritten after the prior run."
        match = "differs from its prior verdict"
    elif defect == "carry_proof":
        verdicts["lineage"]["carried"][0]["prior_claim_digest"] = "sha256:" + "3" * 64
        match = "differ from the rebuilt lineage"
    else:
        data = builder.read_json(packet_path)
        data["lineage"]["carried"] = data["lineage"]["carried"][1:]
        packet_path.write_text(json.dumps(data))
        match = "packet is stale"
    with pytest.raises(ValueError, match=match):
        builder.receipt(root, seed_path, packet_path, verdicts, None, prior_seed, prior_verdicts)


@pytest.mark.parametrize("change", ["touched", "affected", "ancestor", "requested"])
def test_touched_affected_or_requested_claim_is_forced_into_new_batch(lineage_repo, change):
    """Defect class: carrying a claim whose wording, own section, enclosing section or flagged context changed."""
    _, _, record_prior, fix = lineage_repo
    prior_verdicts = record_prior()
    if change == "touched":
        page, texts = PAGE_V1.replace(CLAIMS["A1"], "Alpha has exactly one module."), {**CLAIMS, "A1": "Alpha has exactly one module."}
        expected = ({"A1": "touched", "A2": "affected"}, ["B1", "B2"])
    elif change == "affected":
        page, texts = PAGE_V1.replace(CLAIMS["A2"], CLAIMS["A2"] + "\nAlpha is deprecated."), CLAIMS
        expected = ({"A1": "affected", "A2": "affected"}, ["B1", "B2"])
    elif change == "ancestor":
        page, texts = PAGE_V1.replace("version 1.", "version 2."), CLAIMS
        expected = ({"B1": "affected", "B2": "affected"}, ["A1", "A2"])
    else:
        page, texts = PAGE_V1 + "Closing note.\n", CLAIMS
        expected = ({"A1": "requested", "B1": "affected", "B2": "affected"}, ["A2"])
    _, packet_path = fix(page, prior_verdicts=prior_verdicts, texts=texts, reverify=["A1"] if change == "requested" else ())
    assert _reasons(packet_path) == expected
    assert [c["claim_id"] for c in builder.batch_packet(packet_path, PARENT, 1)["claims"]] == sorted(expected[0])


def test_source_snapshot_change_forces_claims_into_new_batch(lineage_repo):
    """Defect class: carrying a verdict after its candidate source bytes changed."""
    _, _, record_prior, fix = lineage_repo
    prior_verdicts = record_prior()
    _, packet_path = fix(PAGE_V1 + "Closing note.\n", prior_verdicts=prior_verdicts,
                         facts_changes={FACTS["B"]: "Beta has two modules.\nBeta needs 4 CPUs.\n"})
    assert _reasons(packet_path) == ({"B1": "source_changed", "B2": "source_changed"}, ["A1", "A2"])


def test_verdict_flip_refused_until_second_family_adjudication_decides(lineage_repo):
    """Defect class: a random negative at unchanged claim inputs accepted, or overruled by a non-independent judge."""
    root, prior_seed, record_prior, fix = lineage_repo
    prior_verdicts = record_prior()
    page = PAGE_V1.replace(CLAIMS["B2"], "Beta needs four CPUs.")
    seed_path, packet_path = fix(page, prior_verdicts=prior_verdicts, texts={**CLAIMS, "B2": "Beta needs four CPUs."})
    flipped = _attempt(packet_path, {"B1": "UNSUPPORTED"})
    with pytest.raises(builder.BatchRefusal) as error:
        builder.receipt(root, seed_path, packet_path, builder.merge_batches(packet_path, PARENT, [flipped]), None, prior_seed, prior_verdicts)
    assert (error.value.code, error.value.retryable) == ("verdict_flip", False)
    with pytest.raises(ValueError, match="--prior-verdicts"):
        builder.packet(root, seed_path, prior_seed, None)
    _commit(root, {"docs/content-upgrade/reviews/unadjudicated.json": json.dumps(builder.merge_batches(packet_path, PARENT, [flipped]))})
    page3 = page.replace("Pilot introduction.", "Pilot introduction, revised.")
    _commit(root, {PAGE: page3})
    seed3 = root / "seed-v3.json"
    builder.write_json(seed3, builder.seed(root, PAGE, _proposals(page3, {**CLAIMS, "B2": "Beta needs four CPUs."}), parent_seed=seed_path))
    with pytest.raises(ValueError, match=r"unadjudicated verdict flips \['B1'\]"):
        builder.packet(root, seed3, seed_path, root / "docs/content-upgrade/reviews/unadjudicated.json")
    _commit(root, {PAGE: page})
    for family in ("google", "openai"):
        with pytest.raises(builder.BatchRefusal, match="family"):
            builder.merge_batches(packet_path, PARENT, [flipped, _attempt(packet_path, {}, family=family, adjudicate="B1")])
    with pytest.raises(builder.BatchRefusal, match="no verdict flip"):
        builder.merge_batches(packet_path, PARENT, [_attempt(packet_path, {}), _attempt(packet_path, {}, family="anthropic", adjudicate="B1")])
    with pytest.raises(ValueError, match="independent prior verdict"):
        builder.batch_packet(packet_path, PARENT, None, "B2")
    for decision, accepted in (("SUPPORTED", True), ("UNSUPPORTED", False)):
        adjudication = _attempt(packet_path, {"B1": decision}, family="anthropic", model="claude-judge", adjudicate="B1")
        verdicts = builder.merge_batches(packet_path, PARENT, [flipped, adjudication])
        assert verdicts["lineage"]["adjudications"][0]["decision"]["judged_by"]["family"] == "anthropic"
        if accepted:
            receipt = builder.receipt(root, seed_path, packet_path, verdicts, None, prior_seed, prior_verdicts)
            assert receipt["lineage"]["adjudications"][0]["flipped"]["verdict"] == "UNSUPPORTED"
        else:
            with pytest.raises(builder.BatchRefusal) as error:
                builder.receipt(root, seed_path, packet_path, verdicts, None, prior_seed, prior_verdicts)
            assert error.value.code == "claim_verdict"


@pytest.mark.parametrize("seeded", ["omitted_claim", "false_claim", "wrong_locator", "wrong_arithmetic", "mismatched_digest_and_parent", "unsupported_promotion"])
def test_card_seeded_defects_are_refused_in_a_fix_round(lineage_repo, seeded):
    """Defect classes from #4098 Verify: each seeded defect must be refused by the fix-round engine."""
    root, prior_seed, record_prior, fix = lineage_repo
    if seeded == "mismatched_digest_and_parent":
        with pytest.raises(ValueError, match="not bound to the parent inventory"):
            fix(PAGE_V1 + "Closing note.\n", prior_verdicts=record_prior(page_digest="sha256:" + "4" * 64))
        return
    if seeded == "omitted_claim":
        proposals = _proposals(PAGE_V1, CLAIMS)
        proposals["claims"].insert(2, {**proposals["claims"][0], "claim_id": "A3"})
        prior_seed.unlink()
        builder.write_json(prior_seed, _reviewed_seed(root, PAGE, proposals))
        prior_verdicts = record_prior()
        with pytest.raises(ValueError, match="removed claim A2 is still on the page"):
            fix(PAGE_V1 + "Closing note.\n", prior_verdicts=prior_verdicts, texts={c: t for c, t in CLAIMS.items() if c != "A2"})
        _, packet_path = fix(PAGE_V1, prior_verdicts=prior_verdicts)
        recorded = builder.read_json(packet_path)["lineage"]
        assert (recorded["removed_claim_ids"], recorded["reverified"], recorded["changed_ranges"]) == (["A3"], [], [])
        seed_path, packet_path = fix(PAGE_V1.replace("Beta applies to version 1.\n", ""), prior_verdicts=prior_verdicts)
        assert builder.read_json(packet_path)["lineage"]["changed_ranges"] == [{"line_start": 8, "line_end": 11}]
        assert builder.packet(root, seed_path, prior_seed, prior_verdicts, [], True)["lineage"]["census_scope"] == "page"
        census = _attempt(packet_path, {}, family="anthropic", omissions=["line 10 now asserts Beta has two modules unqualified"])
        with pytest.raises(builder.BatchRefusal) as omitted:
            builder.receipt(root, seed_path, packet_path, builder.merge_batches(packet_path, PARENT, [census]), None, prior_seed, prior_verdicts)
        assert (omitted.value.code, omitted.value.retryable) == ("material_omissions", False)
        return
    prior_verdicts = record_prior({"A1": "UNSUPPORTED"} if seeded == "unsupported_promotion" else None)
    if seeded == "wrong_locator":
        proposals = _proposals(PAGE_V1, CLAIMS)
        proposals["claims"][3]["line_start"] = proposals["claims"][3]["line_end"] = 8
        with pytest.raises(ValueError, match="span"):
            fix(PAGE_V1 + "Closing note.\n", prior_verdicts=prior_verdicts, proposals=proposals)
        return
    if seeded == "unsupported_promotion":
        seed_path, packet_path = fix(PAGE_V1 + "Closing note.\n", prior_verdicts=prior_verdicts)
        verdicts = builder.merge_batches(packet_path, PARENT, [_attempt(packet_path, {}, family="anthropic")])
        with pytest.raises(builder.BatchRefusal) as carried:
            builder.receipt(root, seed_path, packet_path, verdicts, None, prior_seed, prior_verdicts)
        assert (carried.value.code, carried.value.retryable) == ("claim_verdict", False)
        verdicts["claims"][0]["verdict"] = "SUPPORTED"
        with pytest.raises(ValueError, match="differs from its prior verdict"):
            builder.receipt(root, seed_path, packet_path, verdicts, None, prior_seed, prior_verdicts)
        (root / "packet-v2.json").unlink()
        builder.write_json(packet_path, builder.packet(root, seed_path, prior_seed, prior_verdicts, ["A1"]))
        verdicts = builder.merge_batches(packet_path, PARENT, [_attempt(packet_path, {}, family="anthropic")])
        with pytest.raises(builder.BatchRefusal) as promoted:
            builder.receipt(root, seed_path, packet_path, verdicts, None, prior_seed, prior_verdicts)
        assert (promoted.value.code, promoted.value.retryable) == ("verdict_flip", False)
        return
    text = "Beta needs 2 + 2 = 5 CPUs." if seeded == "wrong_arithmetic" else "Beta needs nine CPUs."
    seed_path, packet_path = fix(PAGE_V1.replace(CLAIMS["B2"], text), prior_verdicts=prior_verdicts, texts={**CLAIMS, "B2": text})
    verdict = "CONTRADICTED" if seeded == "wrong_arithmetic" else "UNSUPPORTED"
    verdicts = builder.merge_batches(packet_path, PARENT, [_attempt(packet_path, {"B2": verdict}, family="anthropic")])
    with pytest.raises(builder.BatchRefusal) as error:
        builder.receipt(root, seed_path, packet_path, verdicts, None, prior_seed, prior_verdicts)
    assert (error.value.code, error.value.retryable) == ("claim_verdict", False)


MIXED_CLAIMS = {f"A{i:03}": f"Alpha record {i:03}." for i in range(1, 6)}
MIXED_PAGE = "---\ntitle: Fixture\n---\n" + "\n".join(MIXED_CLAIMS.values()) + "\n\n## Closing\n\nClosing note.\n"
ROUND = ("google", "anthropic", "google")


@pytest.fixture
def mixed_round(tmp_path, monkeypatch):
    """A committed five-claim page by an openai author; at two claims a batch, a round needs three batches."""
    monkeypatch.setattr(builder, "MAX_BATCH_CLAIMS", 2)
    builder.git(tmp_path, "init", "-q")
    ledger = {"pages": [{"path": PAGE.removeprefix("src/content/docs/"), "page_digest": builder.digest(MIXED_PAGE.encode())}]}
    _commit(tmp_path, {PAGE: MIXED_PAGE, FACTS["A"]: "\n".join(MIXED_CLAIMS.values()) + "\n",
                       "docs/content-upgrade/page-reviews.json": json.dumps(ledger)})
    seed_path, packet_path = tmp_path / "seed.json", tmp_path / "packet.json"
    builder.write_json(seed_path, _reviewed_seed(tmp_path, PAGE, _proposals(MIXED_PAGE, MIXED_CLAIMS)))
    builder.write_json(packet_path, builder.packet(tmp_path, seed_path))
    (tmp_path / builder.REVIEW_DIR).mkdir(parents=True, exist_ok=True)
    return tmp_path, seed_path, packet_path


def _round(packet_path, families=ROUND, **changes):
    return [_attempt(packet_path, {}, family=family, batch=batch, **changes) for batch, family in enumerate(families, 1)]


def _receipt_args(root, seed_path, packet_path, attempts):
    args = ["--repo-root", str(root), "receipt", "--seed", str(seed_path), "--packet", str(packet_path), "--parent-task", PARENT]
    for number, attempt in enumerate(attempts):
        path = root / f"attempt-{number}.json"
        path.write_text(json.dumps(attempt))
        args += ["--attempt", str(path)]
    output = root / builder.REVIEW_DIR / "mixed-receipt.json"
    return [*args, "--output", str(output)], output


def _accept(root, seed_path, receipt):
    return acceptance.bind_source_acceptance(receipt, page_bytes=MIXED_PAGE.encode(), seed_bytes=seed_path.read_bytes())


def test_mixed_round_passes_from_builder_to_acceptance_with_each_batch_naming_its_judge(mixed_round, capsys):
    """Defect class: a mixed round refused, or batch 1's verifier recorded as the judge of every batch."""
    root, seed_path, packet_path = mixed_round
    args, output = _receipt_args(root, seed_path, packet_path, _round(packet_path))
    assert builder.main(args) == 0
    receipt = builder.read_json(output)
    assert receipt["run"]["format"] == acceptance.MIXED_ROUND and "verifier" not in receipt
    assert [(b["verifier"], b["task"], len(b["claim_ids"])) for b in receipt["run"]["batches"]] == [
        ({"identity": MODELS[family], "family": family}, f"{PARENT}-{batch}-{family}", count)
        for batch, (family, count) in enumerate(zip(ROUND, (2, 2, 1)), 1)]
    assert _accept(root, seed_path, receipt)["accepted"]
    capsys.readouterr()
    assert builder.main(["--repo-root", str(root), "check", "--seed", str(seed_path), "--receipt", str(output)]) == 0
    assert json.loads(capsys.readouterr().out)["accepted"]


@pytest.mark.parametrize(("defect", "code", "detail"), [
    ("wrong_family", "provenance_refused", "batch 2 names family google, but 'claude-verifier' belongs to anthropic"),
    ("author_family", "invalid_dispatch_binding", "batch 2 verifier matches the author's family"),
    ("author_family_disguised", "provenance_refused", "batch 2 names family anthropic, but 'gpt-verifier' belongs to openai"),
    ("unqualified_model", "provenance_refused", "batch 2: holds no review role"),
    ("unknown_model", "provenance_refused", "not in the model catalog"),
    ("missing_batch", "missing_batches", r"missing batches: \[2\]"),
    ("duplicate_batch", "invalid_batch", "unexpected or duplicate batch 1"),
    ("same_task_twice", "invalid_dispatch_binding", "unique task and nonce"),
    ("model_differs_from_record", "provenance_refused", "batch 2 differs from the dispatcher's record in model"),
    ("reply_differs_from_record", "provenance_refused", "batch 2 differs from the dispatcher's record in result_sha256"),
    ("parent_differs_from_record", "provenance_refused", "batch 2 differs from the dispatcher's record in parent_task_id"),
    ("record_without_parent", "provenance_refused", "batch 2 differs from the dispatcher's record in parent_task_id"),
    ("executed_other_model", "provenance_refused", "batch 2 ran 'gemini-verifier', not the dispatched model"),
    ("unattested_model", "provenance_refused", "could not attest the executed model"),
    ("unrecorded_run", "provenance_refused", "no settled record"),
    ("no_machinery", "provenance_refused", "LU_PYTHON must name"),
])
def test_mixed_round_batch_without_a_proven_independent_origin_is_refused(mixed_round, monkeypatch, defect, code, detail):
    """Defect class: a batch admitted on the attempt file's word about who judged it."""
    _, _, packet_path = mixed_round
    attempts = _round(packet_path)
    attempt = attempts[1]
    run = attempt["dispatch"]
    if defect == "wrong_family":
        attempt["family"] = "google"
    elif defect.startswith("author_family"):
        attempts[1] = _attempt(packet_path, {}, family="openai", batch=2)
        if defect == "author_family_disguised":
            attempts[1]["family"] = "anthropic"
    elif defect in ("unqualified_model", "unknown_model"):
        run["model"] = "claude-worker" if defect == "unqualified_model" else "claude-unlisted"
        settle(run)
    elif defect == "missing_batch":
        del attempts[1]
    elif defect == "duplicate_batch":
        attempts.append(_attempt(packet_path, {}, family="xai", batch=1))
    elif defect == "same_task_twice":
        run["task_id"] = attempts[0]["dispatch"]["task_id"]
    elif defect == "model_differs_from_record":
        run["model"], attempt["family"] = "gemini-verifier", "google"
    elif defect == "reply_differs_from_record":
        run["result"] += " "
    elif defect == "parent_differs_from_record":
        settle(run, parent_task_id="another-turn")
    elif defect == "record_without_parent":  # a full record leaves the parent out when the run had none
        settle(run, schema_version=2, parent_task_id=None)
    elif defect == "executed_other_model":
        settle(run, resolved_model="gemini-verifier", resolved_model_known=True)
    elif defect == "unattested_model":
        settle(run, resolved_model="unknown", resolved_model_known=False)
    elif defect == "unrecorded_run":
        run["run_nonce"] = "another-run"
    else:
        monkeypatch.delenv("LU_PYTHON")
    with pytest.raises(builder.BatchRefusal, match=detail) as refused:
        builder.merge_batches(packet_path, PARENT, attempts)
    assert refused.value.code == code


def test_mixed_round_accepts_a_relayed_record_that_names_no_parent(mixed_round):
    """Defect class: a placed worker's honest batch refused because the relay's short record leaves the parent out."""
    _, _, packet_path = mixed_round
    attempts = _round(packet_path)
    settle(attempts[1]["dispatch"], parent_task_id=None)
    assert builder.merge_batches(packet_path, PARENT, attempts)["run"]["format"] == acceptance.MIXED_ROUND


def test_mixed_round_accepts_a_model_the_provider_attests_under_its_runtime_name(mixed_round):
    """Defect class: an honest batch refused because the provider reports the model's runtime name."""
    _, _, packet_path = mixed_round
    attempts = _round(packet_path)
    settle(attempts[1]["dispatch"], resolved_model="runtime:claude-verifier", resolved_model_known=True)
    assert builder.merge_batches(packet_path, PARENT, attempts)["run"]["batches"][1]["verifier"]["family"] == "anthropic"


@pytest.mark.parametrize(("defect", "reason"), [
    ("author_family", "reviewer_not_independent"),
    ("unknown_family", "reviewer_not_independent"),
    ("mislabelled_family", "run_batches_invalid"),
    ("missing_batch", "run_batches_invalid"),
    ("repeated_batch", "run_batches_invalid"),
    ("moved_claim_twice", "run_batches_invalid"),
    ("shared_task", "run_batches_invalid"),
    ("summary_verifier", "run_batches_invalid"),
    ("format_removed", "run_batches_invalid"),
    ("unknown_format", "run_batches_invalid"),
    ("malformed_batch", "run_batches_invalid"),
])
def test_edited_mixed_receipt_is_refused_by_check_and_acceptance(mixed_round, defect, reason):
    """Defect class: a misbound or same-family batch of a stored mixed receipt that adoption does not notice."""
    root, seed_path, packet_path = mixed_round
    args, output = _receipt_args(root, seed_path, packet_path, _round(packet_path))
    assert builder.main(args) == 0
    receipt = builder.read_json(output)
    batches = receipt["run"]["batches"]
    if defect == "author_family":
        batches[1]["verifier"] = {"identity": "gpt-verifier", "family": "codex"}
    elif defect == "unknown_family":
        batches[1]["verifier"] = {"identity": "mystery", "family": "mystery"}
    elif defect == "mislabelled_family":
        batches[1]["verifier"]["family"] = "google"
    elif defect == "missing_batch":
        del batches[2]
    elif defect == "repeated_batch":
        batches.append({**batches[2], "task": "again", "run_nonce": "again-nonce"})
    elif defect == "moved_claim_twice":
        batches[1]["claim_ids"].append(batches[0]["claim_ids"][0])
    elif defect == "shared_task":
        batches[1]["task"] = batches[0]["task"]
    elif defect == "summary_verifier":
        receipt["verifier"] = batches[0]["verifier"]
    elif defect == "format_removed":
        receipt["verifier"] = batches[0]["verifier"]
        del receipt["run"]["format"]
    elif defect == "unknown_format":
        receipt["run"]["format"] = "kubedojo.mixed_round.v2"
    else:
        del batches[1]["run_nonce"]
    assert _accept(root, seed_path, receipt)["reasons"] == [reason]
    with pytest.raises(acceptance.RoundRefusal) as refused:
        builder.check(root, seed_path, receipt)
    assert refused.value.code == reason


def test_check_refuses_a_mixed_receipt_whose_batches_leave_the_batch_plan(mixed_round):
    """Defect class: a claim credited to another batch's verifier while every claim still appears once."""
    root, seed_path, packet_path = mixed_round
    args, output = _receipt_args(root, seed_path, packet_path, _round(packet_path))
    assert builder.main(args) == 0
    receipt = builder.read_json(output)
    first, second = (batch["claim_ids"] for batch in receipt["run"]["batches"][:2])
    first[0], second[0] = second[0], first[0]
    with pytest.raises(acceptance.RoundRefusal, match="batch plan"):
        builder.check(root, seed_path, receipt)


def test_mixed_verdicts_are_refused_through_the_recorded_verdicts_path(mixed_round, capsys):
    """Defect class: a hand-edited mixed verdict file accepted without proving its batches' origins again."""
    root, seed_path, packet_path = mixed_round
    merged = builder.merge_batches(packet_path, PARENT, _round(packet_path))
    hidden = copy.deepcopy(merged)
    hidden["verifier"] = merged["run"]["batches"][0]["verifier"]
    del hidden["run"]["format"]
    for number, verdicts in enumerate((merged, hidden)):
        path = root / f"verdicts-{number}.json"
        path.write_text(json.dumps(verdicts))
        output = root / builder.REVIEW_DIR / "from-verdicts.json"
        with pytest.raises(SystemExit) as refused:
            builder.main(["--repo-root", str(root), "receipt", "--seed", str(seed_path), "--packet", str(packet_path),
                          "--verdicts", str(path), "--output", str(output)])
        assert refused.value.code == 1 and not output.exists()
        assert json.loads(capsys.readouterr().err)["status"] == "mixed_verdicts"


@pytest.mark.parametrize(("change", "code"), [("negative", "claim_verdict"), ("omission", "material_omissions")])
def test_mixed_round_keeps_negative_judgments_and_census_omissions_blocking(mixed_round, change, code):
    """Defect class: a second family's support or a clean later batch outvoting one batch's negative finding."""
    root, seed_path, packet_path = mixed_round
    attempts = _round(packet_path)
    if change == "negative":
        attempts[1] = _attempt(packet_path, {"A003": "UNSUPPORTED"}, family="anthropic", batch=2)
    else:
        attempts[0] = _attempt(packet_path, {}, batch=1, omissions=["line 4 asserts more"])
    with pytest.raises(builder.BatchRefusal) as refused:
        builder.receipt(root, seed_path, packet_path, builder.merge_batches(packet_path, PARENT, attempts))
    assert refused.value.code == code


def _next_round(root, seed_path, merged, page, texts, *, author="openai", name="mixed-prior.json", reverify=()):
    """Commit ``merged`` as the prior set, fix the page and return the new seed, packet and prior set."""
    prior = root / builder.REVIEW_DIR / name
    _commit(root, {str(prior.relative_to(root)): json.dumps(merged), PAGE: page})
    proposals = _proposals(page, texts)
    proposals["author"].update(identity=f"{author}-author", family=author)
    new_seed, packet_path = root / f"seed-{name}", root / f"packet-{name}"
    builder.write_json(new_seed, _reviewed_seed(root, PAGE, proposals, parent_seed=seed_path))
    builder.write_json(packet_path, builder.packet(root, new_seed, seed_path, prior, list(reverify)))
    return new_seed, packet_path, prior


def test_fix_round_after_a_mixed_round_carries_each_claims_actual_judge(mixed_round):
    """Defect class: a carried claim credited to batch 1's verifier, or trusted after its judge became the author's family."""
    root, seed_path, packet_path = mixed_round
    merged = builder.merge_batches(packet_path, PARENT, _round(packet_path))
    page = MIXED_PAGE.replace("Closing note.", "Closing note, revised.")
    new_seed, new_packet, prior = _next_round(root, seed_path, merged, page, MIXED_CLAIMS)
    lineage = builder.read_json(new_packet)["lineage"]
    judges = {proof["claim_id"]: proof["judged_by"]["family"] for proof in lineage["carried"]}
    assert judges == {cid: ROUND[index // 2] for index, cid in enumerate(MIXED_CLAIMS)}
    assert lineage["census_scope"] == "changed"
    verdicts = builder.merge_batches(new_packet, PARENT, [_attempt(new_packet, {}, family="xai")])
    receipt = builder.receipt(root, new_seed, new_packet, verdicts, None, seed_path, prior)
    assert acceptance.bind_source_acceptance(receipt, page_bytes=page.encode(), seed_bytes=new_seed.read_bytes())["accepted"]
    # The second family now authors the page: its own judgments go back to a verifier, the other family's stay.
    _, by_judge, _ = _next_round(root, seed_path, merged, page, MIXED_CLAIMS, author="anthropic", name="by-judge.json")
    reasons, carried = _reasons(by_judge)
    assert reasons == dict.fromkeys(list(MIXED_CLAIMS)[2:4], "prior_not_independent") and len(carried) == 3


@pytest.mark.parametrize(("defect", "reason"), [
    ("carried_judge_of_aliased_author_family", "reviewer_not_independent"), ("no_batches", "run_batches_invalid"),
])
def test_edited_mixed_fix_round_receipt_is_refused(mixed_round, defect, reason):
    """Defect class: a carried judge of the author's family hidden by a family alias, or a round without its census batch."""
    root, seed_path, packet_path = mixed_round
    merged = builder.merge_batches(packet_path, PARENT, _round(packet_path))
    page = MIXED_PAGE.replace("Closing note.", "Closing note, revised.")
    new_seed, new_packet, prior = _next_round(root, seed_path, merged, page, MIXED_CLAIMS, reverify=("A001", "A002", "A003"))
    verdicts = builder.merge_batches(new_packet, PARENT, _round(new_packet, ("google", "anthropic")))
    receipt = builder.receipt(root, new_seed, new_packet, verdicts, None, seed_path, prior)
    bound = {"page_bytes": page.encode(), "seed_bytes": new_seed.read_bytes()}
    assert acceptance.bind_source_acceptance(receipt, **bound)["accepted"]
    lineage = receipt["lineage"]
    if defect == "no_batches":
        lineage["carried"] += [{**lineage["carried"][0], "claim_id": row["claim_id"]} for row in lineage["reverified"]]
        lineage["reverified"], receipt["run"]["batches"] = [], []
    else:
        receipt["author"]["family"] = "codex"
        lineage["carried"][0]["judged_by"].update(identity="gpt-verifier", family="openai")
    assert acceptance.bind_source_acceptance(receipt, **bound)["reasons"] == [reason]


def test_prior_census_without_proven_independence_is_taken_again(mixed_round):
    """Defect class: unchanged text left uncensused although the author's own family censused it, or may have.

    Stored case: cloud-native-101 module 1.1 fix 4, two rounds after its author's family took the census.
    """
    root, seed_path, packet_path = mixed_round
    merged = builder.merge_batches(packet_path, PARENT, _round(packet_path))
    page = MIXED_PAGE.replace("Closing note.", "Closing note, revised.")
    scopes = {}
    for author in ("openai", "anthropic", "google"):
        _, new_packet, _ = _next_round(root, seed_path, merged, page, MIXED_CLAIMS, author=author, name=f"{author}.json")
        scopes[author] = builder.read_json(new_packet)["lineage"]["census_scope"]
    assert scopes == {"openai": "changed", "anthropic": "changed", "google": "page"}
    # After a changed-text census the parent set still names who censused the rest of the page.
    seed2, packet2, _ = _next_round(root, seed_path, merged, page, MIXED_CLAIMS, name="second.json")
    second = builder.merge_batches(packet2, PARENT, [_attempt(packet2, {}, family="xai")])
    for author, scope in (("openai", "changed"), ("anthropic", "changed"), ("google", "page"), ("openai", "page")):
        name = f"third-{author}-{scope}.json"
        if (author, scope) == ("openai", "page"):  # the parent set is gone, so its census is unproven
            for path in (root / builder.REVIEW_DIR).glob("*.json"):
                if builder.digest(path.read_bytes()) == second["lineage"]["prior_verdicts_digest"]:
                    path.unlink()
        _, packet3, _ = _next_round(root, seed2, second, page + "More.\n", MIXED_CLAIMS, author=author, name=name)
        assert builder.read_json(packet3)["lineage"]["census_scope"] == scope, name


def test_mixed_fix_round_flip_needs_a_family_other_than_that_batchs_verifier(mixed_round):
    """Defect class: a flip adjudicated by the flipping batch's own family because batch 1 has another one."""
    root, seed_path, packet_path = mixed_round
    merged = builder.merge_batches(packet_path, PARENT, _round(packet_path, ("google",) * 3))
    page = MIXED_PAGE.replace("title: Fixture", "title: Fixture, revised")
    new_seed, new_packet, prior = _next_round(root, seed_path, merged, page, MIXED_CLAIMS)
    fresh = _round(new_packet)
    fresh[1] = _attempt(new_packet, {"A003": "UNSUPPORTED"}, family="anthropic", batch=2)
    with pytest.raises(builder.BatchRefusal) as same_family:
        builder.merge_batches(new_packet, PARENT, [*fresh, _attempt(new_packet, {}, family="anthropic", model="claude-judge", adjudicate="A003")])
    assert same_family.value.code == "invalid_adjudication"
    verdicts = builder.merge_batches(new_packet, PARENT, [*fresh, _attempt(new_packet, {}, model="gemini-judge", adjudicate="A003")])
    receipt = builder.receipt(root, new_seed, new_packet, verdicts, None, seed_path, prior)
    bound = {"page_bytes": page.encode(), "seed_bytes": new_seed.read_bytes()}
    assert acceptance.bind_source_acceptance(receipt, **bound)["accepted"]
    record = receipt["lineage"]["adjudications"][0]
    assert (record["flipped"]["judged_by"]["family"], record["decision"]["judged_by"]["family"]) == ("anthropic", "google")
    for judge, reason in (("decision", "reviewer_not_independent"), ("flipped", "run_batches_invalid")):
        edited = copy.deepcopy(receipt)
        by = {"decision": {"identity": "claude-judge", "family": "anthropic"}, "flipped": {"identity": "gemini-verifier", "family": "google"}}
        edited["lineage"]["adjudications"][0][judge]["judged_by"].update(by[judge])
        assert acceptance.bind_source_acceptance(edited, **bound)["reasons"] == [reason]


# Candidate coverage (#4177): a claim's code literals must occur in at least one candidate source.
COVERAGE_PAGE = (
    "---\ntitle: Pilot\n---\n"
    "Roll back with `kubectl rollout undo deployment/web --to-revision=2`.\n"
    "Watch `.status.readyReplicas` until it matches.\n"
    "\n```bash\n"
    "web() {\n"
    "  command kubectl --namespace demo \"$@\"\n"
    "}\n"
    "web patch deployment web -p '{\"spec\":{\"strategy\":{\"type\":\"RollingUpdate\",\"rollingUpdate\":{\"maxSurge\":1}},"
    "\"template\":{\"metadata\":{\"annotations\":{\"note\":\"now\"}}}}}'  # restart\n"
    "echo \"web needs kind delete cluster (kubectl status); see | kind\" && unset -f web\n"
    "kubectl rollout \\\n"
    "  history deployment/web\n"
    "cat <<'EOF' > notes.txt\n"
    "kind delete cluster\n"
    "EOF\n"
    "```\n\n"
    "kubectl reads the rollout history from ReplicaSets.\n"
)
# Each literal the page's code states, as the facts file spells it: case and spacing differ, and two
# fields are only declared (a Go JSON tag, an API-reference entry) instead of spelled as dotted paths.
COVERAGE_FACTS = {
    "kubectl rollout undo": "KUBECTL ROLLOUT   UNDO", "--to-revision": "--to-revision",
    "status.readyreplicas": 'ReadyReplicas int32 `json:"readyReplicas,omitempty"`', "--namespace": "--namespace",
    "kubectl patch": "kubectl patch", "spec.strategy": "spec.strategy", "strategy.rollingupdate": "strategy.rollingUpdate",
    "spec.template": "spec.template", "template.metadata": "template.metadata",
    "metadata.annotations": "annotations (map[string]string)", "kubectl rollout history": "kubectl rollout history",
}
# Prose that names the fields without declaring them covers nothing.
COVERAGE_DECOY = "Prose mentions readyReplicas and annotations (such as notes) without declaring them."
COVERAGE_CLAIMS = {"L1": (4, 4), "L2": (5, 5), "L3": (8, 17), "L4": (20, 20)}
# Held-out shell probes (CTO order for #4177): command literals a code line states, page wrappers lab/lk/k included.
COVERAGE_PROGRAMS = {"kubectl": "kubectl", "kind": "kind", "bash": "bash", "lab": "kubectl", "lk": "kubectl", "k": "kubectl"}
COMMAND_PROBES = [
    ('echo "Docker reported no daemon ID; this lab needs it (kubectl status)"', []),
    ("echo 'see (kubectl get pods); then | kind delete cluster'", []),
    ("printf '%s\\n' \"a | kubectl get pods; b\"", []),
    ('printf "(kind create cluster)\\n"', []),
    ("find . -print0 | xargs -0 -I{} kubectl get -f {}", ["kubectl get"]),
    ("xargs -I {} kubectl delete pod {}", ["kubectl delete"]),
    ("watch -n 5 kubectl get pods", ["kubectl get"]),
    ("sudo -u x kubectl get nodes", ["kubectl get"]),
    ("env A=b kubectl get pods", ["kubectl get"]),
    ("timeout 10s kubectl wait --for=condition=Ready pod/web", ["kubectl wait"]),
    ("time kubectl apply -f web.yaml", ["kubectl apply"]),
    ("sudo apt-get install -y kubectl kubeadm", []),
    ("out=$(kubectl get pods -o name)", ["kubectl get"]),
    ('echo "pods: $(kubectl get pods)"', ["kubectl get"]),
    ('echo "client `kubectl version`"', ["kubectl version"]),
    ("echo '$(kubectl get pods) and `kind get clusters`'", []),
    ('echo "unterminated (kubectl get pods', []),
    ("kubectl get pods -o 'jsonpath={.items", []),
    ("kubectl get pods  # then kind delete cluster", ["kubectl get"]),
    ("# kubectl delete namespace demo", []),
    ("echo 'this lab needs jq'", []),
    ("unset -f lk lh web_check", []),
    ('raise ValueError("k must be positive")', []),
    ("lab rollout status deployment/web", ["kubectl rollout status"]),
    ("k get pods -A", ["kubectl get"]),
    ("if ! kubectl get ns demo; then kubectl create ns demo; fi", ["kubectl get", "kubectl create"]),
    ("kubectl get pods 2>&1 | grep Running && kind get clusters", ["kubectl get", "kind get"]),
]
# Held-out JSON probes: every parent and object or array child, whatever the key order, arrays of objects included.
JSON_PROBES = [
    ('{"spec":{"strategy":{"type":"RollingUpdate","rollingUpdate":{"maxSurge":1}},"template":{"spec":{}}}}',
     [("spec", "strategy"), ("strategy", "rollingUpdate"), ("spec", "template"), ("template", "spec")]),
    (('{"spec":{"containers":[{"name":"web","resources":{"limits":{"cpu":"1"}}},'
      '{"name":"side","env":[{"name":"A","valueFrom":{"fieldRef":{}}}]}]}}'),
     [("spec", "containers"), ("containers", "resources"), ("resources", "limits"),
      ("containers", "env"), ("env", "valueFrom"), ("valueFrom", "fieldRef")]),
    ('"{\\"metadata\\":{\\"annotations\\":{\\"a\\":\\"b\\"}},\\"spec\\":{\\"template\\":{\\"spec\\":{}}}}"',
     [("metadata", "annotations"), ("spec", "template"), ("template", "spec")]),
    ('{"spec":{"progressDeadlineSeconds":600}}', []),
]


def _coverage_repo(root, missing=()):
    """Commit the page and a facts file lacking the `missing` literals in a new repository; return proposals."""
    root.mkdir()
    builder.git(root, "init", "-q")
    facts = [f"{spelled} is documented here." for literal, spelled in COVERAGE_FACTS.items() if literal not in missing]
    _commit(root, {PAGE: COVERAGE_PAGE, "docs/facts.md": "\n".join([*facts, COVERAGE_DECOY]) + "\n"})
    lines = COVERAGE_PAGE.splitlines()
    return {"author": {"identity": "gpt-6.1-terra", "family": "openai", "evidence_ref": "work-record/pilot"}, "claims": [
        {"claim_id": cid, "claim_text": "\n".join(lines[start - 1:end]), "line_start": start, "line_end": end,
         "kind": "internal", "candidate_sources": [{"path": "docs/facts.md"}]}
        for cid, (start, end) in COVERAGE_CLAIMS.items()
    ]}


def _coverage_seed(root, missing=(), waivers=None):
    proposals = _coverage_repo(root, missing)
    if waivers is not None:
        proposals["coverage_waivers"] = waivers
    seed_path = root / "seed.json"
    builder.write_json(seed_path, _reviewed_seed(root, PAGE, proposals))
    return seed_path


@pytest.mark.parametrize("claim,literal", [
    ("L1", "--to-revision"), ("L1", "kubectl rollout undo"), ("L2", "status.readyreplicas"),
    ("L3", "metadata.annotations"), ("L3", "kubectl patch"), ("L3", "strategy.rollingupdate"),
    ("L3", "spec.template"), ("L3", "kubectl rollout history"),
])
def test_candidate_coverage_gap_is_refused_before_any_verifier_batch(tmp_path, capsys, claim, literal):
    """Defect class: a claim whose stated flag, field path, patch path or command no candidate contains or
    declares reaches a verifier batch. Prose words, shell comments, here-document bodies and program names in
    a string or an argument are not literals; a continued line, a JSON key after its siblings and a command
    behind a runner are; prose that names a field does not declare it; the complete source passes. The
    held-out probes pin the shell and JSON readers."""
    for line, expected in COMMAND_PROBES:
        assert builder.shell_commands(line, COVERAGE_PROGRAMS) == expected, line
    for text, expected in JSON_PROBES:
        assert builder.json_pairs(text) == expected, text
    root = tmp_path / "gap"
    seed_path = _coverage_seed(root, missing=[literal])
    with pytest.raises(builder.BatchRefusal) as refused:
        builder.packet(root, seed_path)
    assert (refused.value.code, refused.value.retryable) == ("candidate_coverage_gap", False)
    assert f"claim {claim}: no candidate contains {literal!r} (candidates: docs/facts.md)" in str(refused.value)
    assert str(refused.value).count("claim ") == 1
    output = root / "packet.json"
    with pytest.raises(SystemExit):
        builder.main(["--repo-root", str(root), "packet", "--seed", str(seed_path), "--output", str(output)])
    assert json.loads(capsys.readouterr().err)["status"] == "candidate_coverage_gap" and not output.exists()
    complete = tmp_path / "complete"
    seed_path = _coverage_seed(complete)
    assert builder.main(["--repo-root", str(complete), "packet", "--seed", str(seed_path), "--output", str(complete / "packet.json")]) == 0
    assert "coverage_waivers" not in builder.read_json(complete / "packet.json")


def test_cited_link_target_missing_from_candidate_sources_reaches_the_verifier(external_bundle, monkeypatch, capsys):
    (root, seed_path, packet_path, _, proposals), captures_dir, _ = external_bundle
    requested = "https://kubernetes.io/docs/Guide"
    final = "https://kubernetes.io/docs/Guide/?edition=1"
    site = " ../handbook/#setup "
    bare_site = "/prerequisites/handbook/"
    relative_site = "../handbook/"
    handbook = "src/content/docs/prerequisites/handbook-file.md"
    _commit(root, {
        PAGE: f"---\ntitle: Pilot\n---\nRead the [guide](<{requested}#intro>).\n"
              f"See {final}, [the handbook](<{site}>) and `https://example.test/command`.\n"
              f"See {bare_site} or {relative_site}. A host file lives at /etc/hosts.\n",
        handbook: "---\ntitle: Handbook\nslug: prerequisites/handbook\n---\nSetup instructions.\n",
    })
    monkeypatch.setattr(builder.fetch_citation, "_fetch_once", MagicMock(return_value=(
        {"status": 200, "truncated": False, "final_url": final, "content_type": "text/plain"}, b"Guide text",
    )))
    capture = root / "guide.json"
    builder.write_json(capture, builder.capture(requested))
    covered = [{"path": handbook}, {"capture": str(capture)}]
    proposals["claims"] = [
        {"claim_id": "C001", "claim_text": "Read the", "line_start": 4, "line_end": 6,
         "kind": "mixed", "candidate_sources": [{"path": PAGE}, {"capture": str(root / "capture.json")}]},
        {"claim_id": "C002", "claim_text": "A host file lives", "line_start": 6, "line_end": 6,
         "kind": "mixed", "candidate_sources": covered},
    ]
    seed_path.write_text(json.dumps(_reviewed_seed(root, PAGE, proposals, captures_dir)))
    packet_path.unlink()
    argv = ["--repo-root", str(root), "packet", "--seed", str(seed_path), "--output", str(packet_path)]
    with pytest.raises(SystemExit) as refused:
        builder.main(argv)
    assert refused.value.code == 1
    result = json.loads(capsys.readouterr().err)
    assert (result["status"], result["retryable"]) == ("candidate_coverage_gap", False)
    assert "claim C001" in result["detail"] and "claim C002" not in result["detail"]
    targets = (f"{requested}#intro", final, site, bare_site, relative_site)
    for target in targets:
        assert f"link {target!r}" in result["detail"]
    assert f"candidates: {PAGE}, https://kubernetes.io/docs/" in result["detail"]
    assert not packet_path.exists()

    waivers = [{"claim_id": "C001", "kind": "link", "literal": target, "reason": "Fixture exception."}
               for target in targets]
    proposals["coverage_waivers"] = waivers
    seed_path.write_text(json.dumps(_reviewed_seed(root, PAGE, proposals, captures_dir)))
    assert builder.read_json(seed_path)["coverage_waivers"] == waivers
    assert builder.main(argv) == 0
    assert builder.read_json(packet_path)["coverage_waivers"] == waivers
    assert "coverage_waivers" not in builder.batch_packet(packet_path, PARENT, 1)

    proposals["claims"][0]["candidate_sources"] = covered
    seed_path.write_text(json.dumps(_reviewed_seed(root, PAGE, proposals, captures_dir)))
    with pytest.raises(ValueError, match="name no coverage gap"):
        builder.packet(root, seed_path)
    del proposals["coverage_waivers"]
    packet_path.unlink()
    seed_path.write_text(json.dumps(_reviewed_seed(root, PAGE, proposals, captures_dir)))
    assert builder.main(argv) == 0
    assert "coverage_waivers" not in builder.read_json(packet_path)


def test_coverage_waiver_is_recorded_in_seed_and_packet_but_not_in_verifier_batches(tmp_path):
    """Defect classes: an unrecorded waiver, a waiver shown to the verifier, and a stale or malformed waiver."""
    waiver = {"claim_id": "L1", "literal": "--TO-REVISION", "reason": "Fixture: the flag is documented in a source not captured here."}
    seed_path = _coverage_seed(tmp_path / "waived", missing=["--to-revision"], waivers=[waiver])
    assert builder.read_json(seed_path)["coverage_waivers"] == [waiver]
    current = builder.packet(tmp_path / "waived", seed_path)
    assert current["coverage_waivers"] == [waiver]
    packet_path = tmp_path / "packet.json"
    builder.write_json(packet_path, current)
    assert "coverage_waivers" not in builder.batch_packet(packet_path, PARENT, 1)
    for index, stale in enumerate(([{**waiver, "literal": "kubectl patch", "claim_id": "L3"}], [waiver, {**waiver, "claim_id": "L4"}])):
        root = tmp_path / f"stale-{index}"
        with pytest.raises(ValueError, match="name no coverage gap"):
            builder.packet(root, _coverage_seed(root, missing=["--to-revision"], waivers=stale))
    proposals = _coverage_repo(tmp_path / "malformed", missing=["--to-revision"])
    for malformed in ([], [{**waiver, "reason": " "}], [{**waiver, "claim_id": "L9"}], [waiver, {**waiver, "literal": "--to-revision"}]):
        with pytest.raises(ValueError, match="coverage"):
            builder.seed(tmp_path / "malformed", PAGE, {**proposals, "coverage_waivers": malformed})


def test_fully_covered_legacy_seed_packet_replays_at_receipt(bundle):
    """Building a packet on an older seed must not add fields that vanish at receipt replay."""
    root, seed_path, packet_path, verdicts, _ = bundle
    legacy = builder.read_json(seed_path)
    del legacy["line_dispositions"]
    legacy["claims"][0]["line_start"] = 2
    seed_path.write_text(json.dumps(legacy))
    packet = builder.packet(root, seed_path)
    packet_path.write_text(json.dumps(packet))
    verdicts.update(seed_digest=packet["seed_digest"], packet_digest=builder.digest(packet_path.read_bytes()))
    assert builder.receipt(root, seed_path, packet_path, verdicts)["claims"] == verdicts["claims"]


def test_receipt_accepts_a_packet_built_before_the_coverage_check(tmp_path):
    """Defect class: the packet-time check invalidates an in-flight round whose packet predates it."""
    root = tmp_path / "round"
    seed_path = _coverage_seed(root, missing=["--to-revision"])
    legacy = builder.read_json(seed_path)
    del legacy["line_dispositions"]
    seed_path.write_text(json.dumps(legacy))
    packet_path = root / "packet.json"
    builder.write_json(packet_path, builder.packet(root, seed_path, check_coverage=False))
    current = builder.read_json(packet_path)
    assert "line_coverage" not in current
    assert builder.read_coverage(root, seed_path)["legacy"] is True
    verdicts = {
        "schema": builder.VERIFIER_SCHEMA, "page_digest": current["page_digest"], "seed_digest": current["seed_digest"],
        "packet_digest": builder.digest(packet_path.read_bytes()), "coverage_complete": True,
        "verifier": {"identity": "claude-independent-run", "family": "anthropic"},
        "run": {"identity": "fixture-verification", "status": "complete"},
        "claims": [_row(current, claim, "SUPPORTED") for claim in current["claims"]],
    }
    assert [row["claim_id"] for row in builder.receipt(root, seed_path, packet_path, verdicts)["claims"]] == list(COVERAGE_CLAIMS)


def test_fix_round_refuses_only_claims_bound_for_a_verifier_batch(tmp_path):
    """Defect class: a fix round refuses a carried claim that no verifier batch will judge."""
    root = tmp_path / "fix"
    current = builder.packet(root, _coverage_seed(root, missing=["--to-revision"]), check_coverage=False)
    current["lineage"] = {"reverified": [{"claim_id": "L2", "reason": "touched"}]}
    builder.refuse_coverage_gaps(current)
    current["lineage"]["reverified"].append({"claim_id": "L1", "reason": "source_changed"})
    with pytest.raises(builder.BatchRefusal, match="claim L1"):
        builder.refuse_coverage_gaps(current)


def test_same_company_lesson_round_from_seed_to_receipt_editorial_and_adjudication(tmp_path, monkeypatch):
    """Fresh Gemini 4 Neon workers can verify, adjudicate and editorially approve a Neon lesson under owner-2027-01-02."""
    monkeypatch.setattr(builder, "MAX_BATCH_CLAIMS", 2)
    lesson = "src/content/docs/k8s/cka/module-2.1-pods.md"
    builder.git(tmp_path, "init", "-q")
    page_text = "---\ntitle: Same Company Lesson\n---\nLesson advice: Alpha record 001.\nAlpha record 002.\nAlpha record 003.\n"
    facts_text = "Alpha record 001.\nAlpha record 002.\nAlpha record 003.\n"
    ledger = {"pages": [{"path": lesson.removeprefix("src/content/docs/"), "page_digest": builder.digest(page_text.encode())}]}
    _commit(
        tmp_path,
        {lesson: page_text, FACTS["A"]: facts_text, "docs/content-upgrade/page-reviews.json": json.dumps(ledger)},
        message="feat: write lesson\n\nX-Agent: agy/writer-task-1",
    )
    (tmp_path / builder.REVIEW_DIR).mkdir(parents=True, exist_ok=True)
    writers = [{"task": "writer-task-1", "run_nonce": "writer-nonce-1"}]
    proposals = {
        "same_company_rule": acceptance.SAME_COMPANY_RULE,
        "writer_tasks": writers,
        "author": {"identity": "gemini-4-neon-high", "family": "google", "evidence_ref": "work-record/same-company"},
        "claims": [
            {"claim_id": "G1", "claim_class": "author_guidance", "claim_text": "Lesson advice: Alpha record 001.",
             "line_start": 4, "line_end": 4, "kind": "internal", "candidate_sources": [{"path": FACTS["A"]}],
             "premises": {"P1": "Alpha record 001."}},
            {"claim_id": "A2", "claim_text": "Alpha record 002.", "line_start": 5, "line_end": 5,
             "kind": "internal", "candidate_sources": [{"path": FACTS["A"]}]},
            {"claim_id": "A3", "claim_text": "Alpha record 003.", "line_start": 6, "line_end": 6,
             "kind": "internal", "candidate_sources": [{"path": FACTS["A"]}]},
        ],
    }
    seed_path, packet_path = tmp_path / "sc-seed.json", tmp_path / "sc-packet.json"
    builder.write_json(seed_path, _reviewed_seed(tmp_path, lesson, proposals))
    pkt = builder.packet(tmp_path, seed_path)
    builder.write_json(packet_path, pkt)

    # Fresh Gemini 4 Neon workers verify batch 1 (with guidance) and batch 2.
    src_a = next(iter(pkt["sources"].values()))
    g1_row = {
        "claim_id": "G1", "verdict": "SUPPORTED", "verifier_class": "author_guidance",
        "advice_label": {"text": "Lesson advice:", "line": 4}, "rationale": "Labelled advice.",
        "premises": [{"premise_id": "P1", "premise_text": "Alpha record 001.", "verdict": "SUPPORTED",
                      "source": {"retrieval_uri": src_a["retrieval_uri"], "snapshot_digest": src_a["snapshot_digest"],
                                 "quote": "Alpha record 001.", "locator": "line 1"}, "rationale": "Supported."}],
    }
    b1_a2 = _row(pkt, pkt["claims"][1], "SUPPORTED")
    b1_a2["verifier_class"] = "factual"
    b2_a3 = _row(pkt, pkt["claims"][2], "SUPPORTED")
    b2_a3["verifier_class"] = "factual"
    a1 = _attempt(packet_path, {}, family="google", model="gemini-4-neon-high", batch=1, claims=[g1_row, b1_a2])
    a2 = _attempt(packet_path, {}, family="google", model="gemini-4-neon-high", batch=2, claims=[b2_a3])
    merged = builder.merge_batches(packet_path, PARENT, [a1, a2])
    editorial = {
        "schema": EDITORIAL_SCHEMA, "page_digest": pkt["page_digest"], "approved_claim_ids": ["G1"],
        "reviewer": {"identity": "gemini-4-neon-high", "family": "google", "evidence_ref": "dispatch:ed-1",
                     "task": "ed-task-1", "run_nonce": "ed-nonce-1"},
    }
    ed_bytes = json.dumps(editorial, sort_keys=True, ensure_ascii=False, separators=(",", ":")).encode()
    settle({
        "task_id": "ed-task-1", "run_nonce": "ed-nonce-1", "parent_task_id": PARENT,
        "status": "done", "model": "gemini-4-neon-high", "result": ed_bytes.decode(),
    })
    rec = builder.receipt(tmp_path, seed_path, packet_path, merged, editorial=editorial, editorial_raw=ed_bytes)
    assert builder.check(tmp_path, seed_path, rec)["accepted"] is True

    # Non-Neon Google model (e.g. gemini-4-carbon-high) is refused for same-company verification.
    carbon_a2 = _attempt(packet_path, {}, family="google", model="gemini-4-carbon-high", batch=2, claims=[b2_a3])
    with pytest.raises(builder.BatchRefusal) as cexc:
        builder.merge_batches(packet_path, PARENT, [a1, carbon_a2])
    assert cexc.value.code == "invalid_dispatch_binding"

    # Writer itself (same task or same nonce) is refused for both source batch and editorial review.
    for bad_task, bad_nonce in (("writer-task-1", "fresh-nonce"), ("fresh-task", "writer-nonce-1")):
        self_a = copy.deepcopy(a2)
        self_a["dispatch"].update(task_id=bad_task, run_nonce=bad_nonce)
        settle(self_a["dispatch"])
        with pytest.raises(builder.BatchRefusal) as exc:
            builder.merge_batches(packet_path, PARENT, [a1, self_a])
        assert exc.value.code == "invalid_dispatch_binding"
        bad_ed = copy.deepcopy(editorial)
        bad_ed["reviewer"].update(task=bad_task, run_nonce=bad_nonce)
        with pytest.raises(builder.GuidanceRefusal) as gexc:
            builder.receipt(tmp_path, seed_path, packet_path, merged, editorial=bad_ed)
        assert gexc.value.code == "guidance_editorial_not_independent"

    # False model name (differs from dispatcher record, or wrong model in catalog) is refused as today.
    bad_model = copy.deepcopy(a2)
    settle(bad_model["dispatch"], model="gemini-4-carbon-high")
    with pytest.raises(builder.BatchRefusal) as mexc:
        builder.merge_batches(packet_path, PARENT, [a1, bad_model])
    assert mexc.value.code == "provenance_refused"
    settle(a2["dispatch"])

    # Without the field, same-company is refused as today.
    no_field = copy.deepcopy(pkt)
    del no_field["same_company_rule"], no_field["writer_tasks"]
    no_field_path = tmp_path / "no-field-packet.json"
    builder.write_json(no_field_path, no_field)
    nf_a1 = _attempt(no_field_path, {}, family="google", model="gemini-4-neon-high", batch=1, claims=[g1_row, b1_a2])
    nf_a2 = _attempt(no_field_path, {}, family="google", model="gemini-4-neon-high", batch=2, claims=[b2_a3])
    with pytest.raises(builder.BatchRefusal) as nfexc:
        builder.merge_batches(no_field_path, PARENT, [nf_a1, nf_a2])
    assert nfexc.value.code == "invalid_dispatch_binding"

    # Unknown writer task, non-lesson path (site page or hub), or symlink is refused at seed.
    for bad_proposals, bad_page in (
        ({**proposals, "writer_tasks": [{"task": "unknown", "run_nonce": "writer-nonce-1"}]}, lesson),
        ({**proposals, "writer_tasks": []}, lesson),
        (proposals, "src/content/docs/status.mdx"),
        (proposals, "src/content/docs/prerequisites/index.md"),
    ):
        if bad_page != lesson:
            _commit(tmp_path, {bad_page: page_text}, message="feat: other\n\nX-Agent: agy/writer-task-1")
        with pytest.raises(ValueError):
            builder.seed(tmp_path, bad_page, bad_proposals)
    sym = tmp_path / "src/content/docs/k8s/cka/module-9.9-link.md"
    sym.symlink_to("module-2.1-pods.md")
    builder.git(tmp_path, "add", str(sym.relative_to(tmp_path)))
    builder.git(tmp_path, "-c", "user.name=Fixture", "-c", "user.email=fixture@example.test",
                "commit", "-qm", "feat: link\n\nX-Agent: agy/writer-task-1")
    with pytest.raises(ValueError):
        builder.seed(tmp_path, "src/content/docs/k8s/cka/module-9.9-link.md", proposals)

    # Fix round: verdict flip adjudicated by a fresh third Neon worker passes; prior/flipped/writer refused.
    prior_path = tmp_path / builder.REVIEW_DIR / "sc-prior.json"
    _commit(
        tmp_path,
        {str(prior_path.relative_to(tmp_path)): json.dumps(merged),
         lesson: page_text.replace("title: Same Company Lesson", "title: Same Company Lesson v2")},
        message="fix: revise lesson\n\nX-Agent: agy/writer-task-2",
    )
    fix_props = copy.deepcopy(proposals)
    fix_props["writer_tasks"] = [*writers, {"task": "writer-task-2", "run_nonce": "writer-nonce-2"}]
    fix_seed, fix_packet = tmp_path / "sc-fix-seed.json", tmp_path / "sc-fix-packet.json"
    builder.write_json(fix_seed, _reviewed_seed(tmp_path, lesson, fix_props, parent_seed=seed_path))
    fix_pkt = builder.packet(tmp_path, fix_seed, seed_path, prior_path)
    builder.write_json(fix_packet, fix_pkt)
    flip_a1 = _attempt(fix_packet, {}, family="google", model="gemini-4-neon-high", batch=1, claims=[g1_row, b1_a2])
    flip_a2 = _attempt(fix_packet, {"A3": "UNSUPPORTED"}, family="google", model="gemini-4-neon-high", batch=2,
                       claims=[{**b2_a3, "verdict": "UNSUPPORTED"}])
    adj_ok = _attempt(fix_packet, {}, family="google", model="gemini-4-neon-medium", adjudicate="A3", claims=[b2_a3])
    adj_merged = builder.merge_batches(fix_packet, PARENT, [flip_a1, flip_a2, adj_ok])
    fix_ed = {**editorial, "page_digest": fix_pkt["page_digest"]}
    fix_ed_bytes = json.dumps(fix_ed, sort_keys=True, ensure_ascii=False, separators=(",", ":")).encode()
    settle({
        "task_id": "ed-task-1", "run_nonce": "ed-nonce-1", "parent_task_id": PARENT,
        "status": "done", "model": "gemini-4-neon-high", "result": fix_ed_bytes.decode(),
    })
    fix_rec = builder.receipt(
        tmp_path, fix_seed, fix_packet, adj_merged, None, seed_path, prior_path,
        editorial=fix_ed, editorial_raw=fix_ed_bytes,
    )
    assert builder.check(tmp_path, fix_seed, fix_rec)["accepted"] is True

    # Reusing the prior verifier or flipping verifier as adjudicator is refused.
    for reused_task, reused_nonce in (
        (a2["dispatch"]["task_id"], a2["dispatch"]["run_nonce"]),
        (flip_a2["dispatch"]["task_id"], "fresh-adj-nonce"),
    ):
        bad_adj = copy.deepcopy(adj_ok)
        bad_adj["dispatch"].update(task_id=reused_task, run_nonce=reused_nonce)
        settle(bad_adj["dispatch"])
        with pytest.raises(builder.BatchRefusal) as aexc:
            builder.merge_batches(fix_packet, PARENT, [flip_a1, flip_a2, bad_adj])
        assert aexc.value.code in ("invalid_adjudication", "invalid_dispatch_binding")

    # prove_rebind_review proves a dispatcher-settled rebind review and refuses tampered digests.
    rel = lesson.removeprefix("src/content/docs/")
    page_sha = fix_rec["page_digest"].removeprefix("sha256:")
    rec_sha = acceptance.canonical_digest(fix_rec).removeprefix("sha256:")
    rebind_record = {
        "schema": "kubedojo.acceptance_rebind.v1",
        "path": rel,
        "same_company_rule": acceptance.SAME_COMPANY_RULE,
        "writer_tasks": fix_props["writer_tasks"],
        "old": {"page": "0" * 64, "seed": "0" * 64, "ledger_row": "0" * 64},
        "new": {"page": page_sha, "seed": "1" * 64, "ledger_row": "2" * 64},
        "review": {
            "identity": "gemini-4-neon-high", "family": "google", "reference": "dispatch:rebind-1",
            "verdict": "APPROVE", "receipt_sha256": rec_sha, "page_sha256": page_sha,
            "task": "rebind-task-1", "run_nonce": "rebind-nonce-1",
        },
    }
    rebind_reply = json.dumps({
        "verdict": "APPROVE", "path": rel, "receipt_sha256": rec_sha, "page_sha256": page_sha,
    })
    rebind_dispatch = {
        "task_id": "rebind-task-1", "run_nonce": "rebind-nonce-1", "parent_task_id": PARENT,
        "status": "done", "model": "gemini-4-neon-high", "result": rebind_reply,
    }
    settle(rebind_dispatch)
    proven = builder.prove_rebind_review(tmp_path, rebind_record, fix_rec, {"dispatch": rebind_dispatch})
    assert proven["proven"] is True
    bad_reply = copy.deepcopy(rebind_dispatch)
    bad_reply["result"] = json.dumps({"verdict": "APPROVE", "path": rel, "receipt_sha256": rec_sha, "page_sha256": "9" * 64})
    settle(bad_reply)
    with pytest.raises(builder.BatchRefusal) as rexc:
        builder.prove_rebind_review(tmp_path, rebind_record, fix_rec, {"dispatch": bad_reply})
    assert rexc.value.code == "provenance_refused"


def test_same_company_refuses_omitted_git_writer_task_and_unattributed_commit(tmp_path):
    """Finding 1 (writer-task-omission): seed refuses omitting a git X-Agent task or undeclared unattributed commit."""
    lesson = "src/content/docs/k8s/cka/module-2.1-pods.md"
    builder.git(tmp_path, "init", "-q")
    page_text = "---\ntitle: Pods\n---\nAlpha record 001.\n"
    facts_text = "Alpha record 001.\n"
    for rel, text in ((lesson, page_text), (FACTS["A"], facts_text)):
        p = tmp_path / rel
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(text)
    builder.git(tmp_path, "add", "-A")
    builder.git(
        tmp_path, "-c", "user.name=t", "-c", "user.email=t@test",
        "commit", "-q", "-m", "feat: write pods\n\nX-Agent: agy/kd-real-writer",
    )
    proposals = {
        "same_company_rule": acceptance.SAME_COMPANY_RULE,
        "writer_tasks": [{"task": "kd-other-writer", "run_nonce": "nonce-other"}],
        "author": {"identity": "gemini-4-neon-high", "family": "google", "evidence_ref": "work-record/pods"},
        "claims": [{"claim_id": "A1", "claim_text": "Alpha record 001.", "line_start": 4, "line_end": 4,
                    "kind": "internal", "candidate_sources": [{"path": FACTS["A"]}]}],
    }
    # Omitting kd-real-writer from writer_tasks must fail.
    with pytest.raises(ValueError, match="kd-real-writer"):
        builder.seed(tmp_path, lesson, proposals)

    # A commit without X-Agent refuses the rule unless openly declared in unattributed_writer_commits.
    (tmp_path / lesson).write_text("---\ntitle: Pods\n---\nAlpha record 001.\nExtra line.\n")
    builder.git(tmp_path, "add", lesson)
    builder.git(tmp_path, "-c", "user.name=t", "-c", "user.email=t@test", "commit", "-q", "-m", "manual tweak")
    unattr_sha = builder.git(tmp_path, "rev-parse", "HEAD").decode().strip()
    with_real = {**proposals, "writer_tasks": [{"task": "kd-real-writer", "run_nonce": "nonce-real"}]}
    with pytest.raises(ValueError, match="unattributed_writer_commits"):
        builder.seed(tmp_path, lesson, with_real)
    declared = {**with_real, "unattributed_writer_commits": [{"commit": unattr_sha, "family": "google"}]}
    seeded = builder.seed(tmp_path, lesson, declared)
    assert seeded["unattributed_writer_commits"] == [{"commit": unattr_sha, "family": "google"}]


def test_same_company_refuses_saved_verdicts_and_unattested_editorial(tmp_path, capsys):
    """Finding 4 (unattested-reviewer): same-company refuses --verdicts and unattested editorial approvals."""
    lesson = "src/content/docs/k8s/cka/module-2.1-pods.md"
    builder.git(tmp_path, "init", "-q")
    page_text = "---\ntitle: Pods\n---\nLesson advice: Alpha record 001.\n"
    facts_text = "Alpha record 001.\n"
    ledger = {"pages": [{"path": lesson.removeprefix("src/content/docs/"), "page_digest": builder.digest(page_text.encode())}]}
    for rel, text in ((lesson, page_text), (FACTS["A"], facts_text), ("docs/content-upgrade/page-reviews.json", json.dumps(ledger))):
        p = tmp_path / rel
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(text)
    builder.git(tmp_path, "add", "-A")
    builder.git(
        tmp_path, "-c", "user.name=t", "-c", "user.email=t@test",
        "commit", "-q", "-m", "feat: write pods\n\nX-Agent: agy/writer-task-1",
    )
    (tmp_path / builder.REVIEW_DIR).mkdir(parents=True, exist_ok=True)
    proposals = {
        "same_company_rule": acceptance.SAME_COMPANY_RULE,
        "writer_tasks": [{"task": "writer-task-1", "run_nonce": "writer-nonce-1"}],
        "author": {"identity": "gemini-4-neon-high", "family": "google", "evidence_ref": "work-record/pods"},
        "claims": [{"claim_id": "G1", "claim_class": "author_guidance", "claim_text": "Lesson advice: Alpha record 001.",
                    "line_start": 4, "line_end": 4, "kind": "internal", "candidate_sources": [{"path": FACTS["A"]}],
                    "premises": {"P1": "Alpha record 001."}}],
    }
    seed_path, packet_path = tmp_path / "seed.json", tmp_path / "packet.json"
    builder.write_json(seed_path, _reviewed_seed(tmp_path, lesson, proposals))
    pkt = builder.packet(tmp_path, seed_path)
    builder.write_json(packet_path, pkt)
    src_a = next(iter(pkt["sources"].values()))
    g1_row = {
        "claim_id": "G1", "verdict": "SUPPORTED", "verifier_class": "author_guidance",
        "advice_label": {"text": "Lesson advice:", "line": 4}, "rationale": "Labelled advice.",
        "premises": [{"premise_id": "P1", "premise_text": "Alpha record 001.", "verdict": "SUPPORTED",
                      "source": {"retrieval_uri": src_a["retrieval_uri"], "snapshot_digest": src_a["snapshot_digest"],
                                 "quote": "Alpha record 001.", "locator": "line 1"}, "rationale": "Supported."}],
    }
    a1 = _attempt(packet_path, {}, family="google", model="gemini-4-neon-high", batch=1, claims=[g1_row])
    merged = builder.merge_batches(packet_path, PARENT, [a1])
    verdicts_path = tmp_path / "saved-verdicts.json"
    builder.write_json(verdicts_path, merged)
    editorial = {
        "schema": EDITORIAL_SCHEMA, "page_digest": pkt["page_digest"], "approved_claim_ids": ["G1"],
        "reviewer": {"identity": "gemini-4-neon-high", "family": "google", "evidence_ref": "dispatch:ed-1",
                     "task": "ed-unattested", "run_nonce": "ed-nonce-unattested"},
    }
    editorial_path = tmp_path / "ed.json"
    builder.write_json(editorial_path, editorial)
    output = tmp_path / builder.REVIEW_DIR / "out.json"
    # 1. Saved --verdicts must be refused under same_company_rule.
    with pytest.raises(SystemExit) as refused:
        builder.main(["--repo-root", str(tmp_path), "receipt", "--seed", str(seed_path), "--packet", str(packet_path),
                      "--verdicts", str(verdicts_path), "--editorial", str(editorial_path), "--output", str(output)])
    assert refused.value.code == 1 and json.loads(capsys.readouterr().err)["status"] == "unattested_verdicts"

    # 2. Unattested editorial approval (not in dispatcher) must be refused.
    with pytest.raises(builder.BatchRefusal) as ed_refused:
        builder.receipt(tmp_path, seed_path, packet_path, merged, editorial=editorial)
    assert ed_refused.value.code == "provenance_refused"
