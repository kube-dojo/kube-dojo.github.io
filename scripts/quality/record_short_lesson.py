"""Record verified steps and judged findings for a published short lesson.

Checks every proof against its source (Git commits/blobs, closing review JSON
and PR verdict comment, hosted kind lab run and bound proof file, GitHub Pages
deployment run and public-look comment, and the judged-findings record), then
updates both docs/content-upgrade/page-reviews.json and
docs/content-upgrade/sweep-state.json. Refuses in plain words if any proof is
missing, stale, or mismatched.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import subprocess
import sys
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

DEFAULT_REPO = "kube-dojo/kube-dojo.github.io"
DOCS_PREFIX = "src/content/docs/"
PROOFS_DIR = Path("scripts/labs/proofs")
PAGE_REVIEWS_REL = Path("docs/content-upgrade/page-reviews.json")
SWEEP_STATE_REL = Path("docs/content-upgrade/sweep-state.json")
REVIEWS_DIR_REL = Path("docs/content-upgrade/reviews")
FINDINGS_SCHEMA = "kubedojo.short_lesson_findings.v1"

PRIORITIES = ("P1", "P2", "P3")
VALID_OLD_VERDICTS = frozenset({"repaired", "gone_with_passage", "never_right", "still_there"})
FAMILY_TO_COMPANY = {
    "google": "Google",
    "gemini": "Google",
    "openai": "OpenAI",
    "codex": "OpenAI",
    "gpt": "OpenAI",
    "anthropic": "Anthropic",
    "claude": "Anthropic",
    "xai": "xAI",
    "grok": "xAI",
}

_SHA_RE = re.compile(r"^[0-9a-f]{7,40}$")
_FULL_SHA_RE = re.compile(r"^[0-9a-f]{40}$")
_SHA256_RE = re.compile(r"^[0-9a-f]{64}$")
_RUN_URL_RE = re.compile(r"/actions/runs/(\d+)(?:/job/(\d+))?/?$")
_COMMENT_URL_RE = re.compile(r"#issuecomment-(\d+)$")
_CF_VERDICT_RE = re.compile(r"<!--\s*cf-verdict\s+v1\s+([^>]+?)\s*-->")
_URL_RE = re.compile(r"https?://\S+")
_GOOD_TO_LEARN_RE = re.compile(r"(?m)^GOOD TO LEARN FROM\b")
_HEAD_MENTION_RE = re.compile(r"\bat\s+(?:exact\s+)?head\s+([0-9a-f]{40})\b")
_PAGE_SHA_MENTION_RE = re.compile(r"page_sha256[^\n]*?\b([0-9a-f]{64})\b")


class ProofError(ValueError):
    """Raised when a required proof is missing, stale, or inconsistent."""


def _sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def _parse_utc(raw: str, label: str) -> datetime:
    text = raw.strip()
    if not text:
        raise ProofError(f"{label} is empty.")
    normalized = text[:-1] + "+00:00" if text.endswith("Z") else text
    try:
        dt = datetime.fromisoformat(normalized)
    except ValueError as exc:
        raise ProofError(f"{label} is not a valid ISO date or UTC timestamp: {raw!r}") from exc
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=UTC)
    return dt.astimezone(UTC)


def _format_sweep_ts(dt: datetime) -> str:
    return dt.astimezone(UTC).strftime("%Y-%m-%dT%H:%MZ")


def normalize_page_path(page: str) -> str:
    raw = page.strip().replace("\\", "/")
    if raw.startswith(DOCS_PREFIX):
        raw = raw.removeprefix(DOCS_PREFIX)
    if not raw or raw.startswith("/") or ".." in Path(raw).parts or not raw.endswith((".md", ".mdx")):
        raise ProofError(f"Page path must be a Markdown file under {DOCS_PREFIX}: {page!r}")
    return raw


def parse_run_ref(raw: str, label: str) -> tuple[int, int | None]:
    text = raw.strip()
    if text.isdigit() and int(text) > 0:
        return int(text), None
    match = _RUN_URL_RE.search(text)
    if match:
        run_id = int(match.group(1))
        job_id = int(match.group(2)) if match.group(2) else None
        if run_id > 0 and (job_id is None or job_id > 0):
            return run_id, job_id
    raise ProofError(f"{label} must be a positive run ID or GitHub Actions run/job URL: {raw!r}")


def parse_comment_id(url: str) -> int:
    text = url.strip()
    match = _COMMENT_URL_RE.search(text)
    if not match or not text.startswith("https://github.com/"):
        raise ProofError(f"Public-page look reference must be a GitHub #issuecomment-<id> URL: {url!r}")
    return int(match.group(1))


def parse_look_sizes(raw: str) -> list[int]:
    parts = [part.strip() for part in raw.split(",") if part.strip()]
    if not parts:
        raise ProofError("Look sizes must list at least one viewport width in pixels (for example: 1440,390).")
    sizes: list[int] = []
    for part in parts:
        if not part.isdigit() or int(part) <= 0:
            raise ProofError(f"Look size must be a positive integer pixel width: {part!r}")
        val = int(part)
        if val not in sizes:
            sizes.append(val)
    return sizes


def _git(repo_root: Path, *args: str) -> bytes:
    proc = subprocess.run(
        ["git", "-C", str(repo_root), *args],
        capture_output=True,
        check=False,
    )
    if proc.returncode != 0:
        err = proc.stderr.decode("utf-8", "replace").strip()
        raise ProofError(f"Git command failed ({' '.join(args[:2])}): {err or 'unknown error'}")
    return proc.stdout


def _git_is_ancestor(repo_root: Path, ancestor: str, descendant: str) -> bool:
    proc = subprocess.run(
        ["git", "-C", str(repo_root), "merge-base", "--is-ancestor", ancestor, descendant],
        capture_output=True,
        check=False,
    )
    return proc.returncode == 0


def _git_blob(repo_root: Path, commit: str, rel_path: str) -> bytes | None:
    proc = subprocess.run(
        ["git", "-C", str(repo_root), "cat-file", "blob", f"{commit}:{rel_path}"],
        capture_output=True,
        check=False,
    )
    return proc.stdout if proc.returncode == 0 else None


class GitHubClient:
    """Thin wrapper around the gh CLI for verifiable GitHub API reads."""

    def __init__(self, repo: str = DEFAULT_REPO) -> None:
        self.repo = repo

    def _run_gh(self, *args: str, raw: bool = False) -> Any:
        proc = subprocess.run(["gh", *args], capture_output=True, check=False, timeout=60)
        if proc.returncode != 0:
            err = proc.stderr.decode("utf-8", "replace").strip()
            raise ProofError(f"GitHub lookup failed (gh {' '.join(args[:3])}): {err or 'command failed'}")
        if raw:
            return proc.stdout
        try:
            return json.loads(proc.stdout.decode("utf-8"))
        except ValueError as exc:
            raise ProofError(f"GitHub returned invalid JSON for gh {' '.join(args[:3])}.") from exc

    def get_pr(self, pr_number: int) -> dict[str, Any]:
        return self._run_gh(
            "pr",
            "view",
            str(pr_number),
            "--repo",
            self.repo,
            "--json",
            "number,state,title,url,mergeCommit,commits,comments",
        )

    def get_run(self, run_id: int) -> dict[str, Any]:
        return self._run_gh("api", f"repos/{self.repo}/actions/runs/{run_id}")

    def get_run_jobs(self, run_id: int) -> list[dict[str, Any]]:
        data = self._run_gh("api", f"repos/{self.repo}/actions/runs/{run_id}/jobs")
        jobs = data.get("jobs") if isinstance(data, dict) else None
        if not isinstance(jobs, list):
            raise ProofError(f"GitHub Actions run {run_id} did not return a jobs list.")
        return jobs

    def get_issue_comment(self, comment_id: int) -> dict[str, Any]:
        return self._run_gh("api", f"repos/{self.repo}/issues/comments/{comment_id}")

    def get_blob(self, commit: str, rel_path: str) -> bytes:
        return self._run_gh(
            "api",
            f"repos/{self.repo}/contents/{rel_path}?ref={commit}",
            "-H",
            "Accept: application/vnd.github.raw+json",
            raw=True,
        )


def _blob_bytes(repo_root: Path, gh: GitHubClient, commit: str, rel_path: str, label: str) -> bytes:
    local = _git_blob(repo_root, commit, rel_path)
    if local is not None:
        return local
    try:
        return gh.get_blob(commit, rel_path)
    except ProofError as exc:
        raise ProofError(f"Could not read {label} ({rel_path}) at commit {commit}: {exc}") from exc


def _parse_cf_verdicts(comments: list[dict[str, Any]]) -> list[dict[str, Any]]:
    parsed: list[dict[str, Any]] = []
    for comment in comments:
        body = comment.get("body") if isinstance(comment, dict) else None
        if not isinstance(body, str):
            continue
        match = _CF_VERDICT_RE.search(body)
        if not match:
            continue
        fields: dict[str, str] = {}
        for token in match.group(1).split():
            if "=" in token:
                k, v = token.split("=", 1)
                fields[k.strip()] = v.strip()
        if "VERDICT: APPROVED" in body:
            fields.setdefault("body_verdict", "APPROVED")
        parsed.append(
            {
                "fields": fields,
                "body": body,
                "url": comment.get("url") or comment.get("html_url") or "",
                "created_at": comment.get("createdAt") or comment.get("created_at") or "",
            }
        )
    return parsed


def _extract_route(page_text: str, rel: str) -> str:
    lines = page_text.splitlines()
    if lines and lines[0].strip() == "---":
        for line in lines[1:]:
            if line.strip() == "---":
                break
            m = re.match(r"""^slug:\s*["']?([^"'\s]+)["']?\s*$""", line.strip())
            if m:
                return m.group(1).strip("/")
    return Path(rel).with_suffix("").as_posix().removesuffix("/index")


def _find_lab_proof(repo_root: Path, doc_path: str) -> tuple[str, dict[str, Any], bytes]:
    proofs_dir = repo_root / PROOFS_DIR
    if not proofs_dir.is_dir():
        raise ProofError(f"Lab proofs directory is missing: {PROOFS_DIR}")
    matches: list[tuple[str, dict[str, Any], bytes]] = []
    for candidate in sorted(proofs_dir.glob("*.json")):
        raw = candidate.read_bytes()
        try:
            spec = json.loads(raw.decode("utf-8"))
        except (UnicodeDecodeError, ValueError):
            continue
        if isinstance(spec, dict) and spec.get("schema") == "kubedojo-lab-proof/1" and spec.get("page") == doc_path:
            matches.append((f"{PROOFS_DIR.as_posix()}/{candidate.name}", spec, raw))
    if not matches:
        raise ProofError(f"No lab proof file under {PROOFS_DIR} binds {doc_path}.")
    if len(matches) > 1:
        names = ", ".join(m[0] for m in matches)
        raise ProofError(f"Multiple lab proof files bind {doc_path}: {names}")
    return matches[0]


def verify_page_and_merge(
    repo_root: Path,
    gh: GitHubClient,
    rel: str,
    pr_number: int,
    merge_commit_arg: str,
) -> dict[str, Any]:
    if not _SHA_RE.fullmatch(merge_commit_arg.strip()):
        raise ProofError(f"Merge commit is not a valid hex SHA: {merge_commit_arg!r}")
    merge_sha = _git(repo_root, "rev-parse", "--verify", f"{merge_commit_arg.strip()}^{{commit}}").decode().strip()
    pr = gh.get_pr(pr_number)
    if pr.get("state") != "MERGED":
        raise ProofError(f"Pull request #{pr_number} is not merged (state: {pr.get('state')!r}).")
    pr_merge_oid = (pr.get("mergeCommit") or {}).get("oid")
    if pr_merge_oid != merge_sha:
        raise ProofError(
            f"Merge commit {merge_sha} does not match pull request #{pr_number}'s merge commit {pr_merge_oid!r}."
        )
    doc_path = f"{DOCS_PREFIX}{rel}"
    merged_bytes = _git_blob(repo_root, merge_sha, doc_path)
    if merged_bytes is None:
        raise ProofError(f"Page {doc_path} does not exist at merge commit {merge_sha}.")
    disk_path = repo_root / doc_path
    if not disk_path.is_file():
        raise ProofError(f"Page {doc_path} is missing from the current checkout.")
    disk_bytes = disk_path.read_bytes()
    merged_sha256 = _sha256(merged_bytes)
    disk_sha256 = _sha256(disk_bytes)
    if disk_sha256 != merged_sha256:
        raise ProofError(
            f"Current checkout bytes for {doc_path} ({disk_sha256}) differ from merge commit {merge_sha} ({merged_sha256})."
        )
    route = _extract_route(merged_bytes.decode("utf-8", "replace"), rel)
    return {
        "rel": rel,
        "doc_path": doc_path,
        "route": route,
        "pr": pr,
        "merge_sha": merge_sha,
        "page_sha256": merged_sha256,
        "page_digest": f"sha256:{merged_sha256}",
    }


def verify_closing_review(
    repo_root: Path,
    gh: GitHubClient,
    page_info: dict[str, Any],
    closing_review_path: Path,
) -> dict[str, Any]:
    if not closing_review_path.is_file():
        raise ProofError(f"Closing review file not found: {closing_review_path}")
    try:
        review = json.loads(closing_review_path.read_text(encoding="utf-8"))
    except (OSError, UnicodeDecodeError, ValueError) as exc:
        raise ProofError(f"Closing review file is not valid JSON: {closing_review_path}") from exc
    if not isinstance(review, dict) or review.get("schema_version") != "code-review-findings.v1":
        raise ProofError(f"Closing review {closing_review_path} does not have schema_version 'code-review-findings.v1'.")
    overall = review.get("overall")
    if not isinstance(overall, dict) or overall.get("review_complete") is not True:
        raise ProofError(f"Closing review {closing_review_path} is not marked review_complete: true.")
    if overall.get("correctness") != "correct":
        raise ProofError(
            f"Closing review {closing_review_path} does not have overall.correctness == 'correct' "
            f"(got {overall.get('correctness')!r})."
        )
    explanation = overall.get("explanation")
    if not isinstance(explanation, str) or not _GOOD_TO_LEARN_RE.search(explanation):
        raise ProofError("Closing review explanation does not state 'GOOD TO LEARN FROM'.")
    raw_findings = review.get("findings")
    if not isinstance(raw_findings, list):
        raise ProofError("Closing review JSON is missing a 'findings' list.")
    for item in raw_findings:
        if isinstance(item, dict) and item.get("priority") == "P1":
            raise ProofError(f"Closing review has an open P1 finding ({item.get('id') or 'unnamed'}).")

    pr_comments = page_info["pr"].get("comments") or []
    verdicts = _parse_cf_verdicts(pr_comments)
    task_hint = closing_review_path.stem
    matching = [
        v
        for v in verdicts
        if v["fields"].get("task") == task_hint
        or (v["fields"].get("sha") and v["fields"]["sha"] in explanation)
    ]
    if not matching:
        raise ProofError(
            f"Pull request #{page_info['pr']['number']} has no review verdict comment matching "
            f"closing review {closing_review_path.name} (neither task ID nor reviewed commit SHA matched)."
        )
    approved = [
        v
        for v in matching
        if v["fields"].get("verdict") == "APPROVED" and "VERDICT: APPROVED" in v["body"]
    ]
    if not approved:
        raise ProofError(
            f"Pull request #{page_info['pr']['number']} has no APPROVED closing review comment for {closing_review_path.name}."
        )
    chosen = approved[-1]
    fields = chosen["fields"]
    reviewed_head = fields.get("sha", "")
    if not _FULL_SHA_RE.fullmatch(reviewed_head):
        raise ProofError(f"Closing review comment lacks a valid 40-character reviewed commit SHA: {reviewed_head!r}")

    mentioned_head = _HEAD_MENTION_RE.search(explanation)
    if mentioned_head and mentioned_head.group(1) != reviewed_head:
        raise ProofError(
            f"Closing review file names head {mentioned_head.group(1)}, "
            f"which differs from the PR verdict comment head {reviewed_head}."
        )
    mentioned_page_sha = _PAGE_SHA_MENTION_RE.search(explanation)
    if mentioned_page_sha and mentioned_page_sha.group(1) != page_info["page_sha256"]:
        raise ProofError(
            f"Closing review file names page SHA-256 {mentioned_page_sha.group(1)}, "
            f"which differs from the merged page SHA-256 {page_info['page_sha256']}."
        )

    reviewed_bytes = _blob_bytes(repo_root, gh, reviewed_head, page_info["doc_path"], "reviewed page")
    reviewed_sha256 = _sha256(reviewed_bytes)
    if reviewed_sha256 != page_info["page_sha256"]:
        raise ProofError(
            f"Merged page SHA-256 ({page_info['page_sha256']}) does not match "
            f"the page bytes the closing review read at {reviewed_head} ({reviewed_sha256})."
        )

    created_at = chosen["created_at"] or fields.get("started") or ""
    reviewed_dt = _parse_utc(created_at, "Closing review timestamp")
    family = fields.get("family", "").lower()
    if family not in FAMILY_TO_COMPANY:
        raise ProofError(f"Closing review comment has unrecognized reviewer family: {family!r}")
    return {
        "task": fields.get("task") or task_hint,
        "model": fields.get("model") or "unknown",
        "family": family,
        "company": FAMILY_TO_COMPANY[family],
        "review_mode": fields.get("review_mode") or "review",
        "reviewed_head": reviewed_head,
        "comment_url": chosen["url"],
        "reviewed_at": reviewed_dt,
        "findings": raw_findings,
    }


def verify_lab_run(
    repo_root: Path,
    gh: GitHubClient,
    page_info: dict[str, Any],
    lab_run_arg: str,
) -> dict[str, Any]:
    run_id, job_id = parse_run_ref(lab_run_arg, "Lab run")
    proof_rel, proof_spec, proof_bytes = _find_lab_proof(repo_root, page_info["doc_path"])
    if proof_spec.get("page_sha256") != page_info["page_sha256"]:
        raise ProofError(
            f"Lab proof {proof_rel} binds page SHA-256 {proof_spec.get('page_sha256')}, "
            f"not the merged page SHA-256 {page_info['page_sha256']}."
        )
    merged_proof_bytes = _git_blob(repo_root, page_info["merge_sha"], proof_rel)
    if merged_proof_bytes is None or _sha256(merged_proof_bytes) != _sha256(proof_bytes):
        raise ProofError(f"Lab proof {proof_rel} in the checkout differs from merge commit {page_info['merge_sha']}.")
    proof_sha256 = _sha256(proof_bytes)

    run = gh.get_run(run_id)
    if run.get("status") != "completed" or run.get("conclusion") != "success":
        raise ProofError(
            f"Hosted lab run {run_id} is not green (status={run.get('status')!r}, conclusion={run.get('conclusion')!r})."
        )
    run_head = run.get("head_sha") or ""
    if not _FULL_SHA_RE.fullmatch(run_head):
        raise ProofError(f"Hosted lab run {run_id} has invalid head_sha: {run_head!r}")

    run_page_bytes = _blob_bytes(repo_root, gh, run_head, page_info["doc_path"], "lab-run page")
    if _sha256(run_page_bytes) != page_info["page_sha256"]:
        raise ProofError(
            f"Hosted lab run {run_id} ran at {run_head} on different lesson text "
            f"({_sha256(run_page_bytes)} != {page_info['page_sha256']})."
        )
    run_proof_bytes = _blob_bytes(repo_root, gh, run_head, proof_rel, "lab-run proof")
    if _sha256(run_proof_bytes) != proof_sha256:
        raise ProofError(
            f"Hosted lab run {run_id} ran at {run_head} on a different lab proof file "
            f"({_sha256(run_proof_bytes)} != {proof_sha256})."
        )

    jobs = gh.get_run_jobs(run_id)
    passing_lab_jobs = [
        job
        for job in jobs
        if isinstance(job, dict)
        and str(job.get("name", "")).startswith("Lab proofs on kind")
        and job.get("status") == "completed"
        and job.get("conclusion") == "success"
    ]
    if not passing_lab_jobs:
        raise ProofError(f"Hosted lab run {run_id} has no passing 'Lab proofs on kind' job.")
    if job_id is not None:
        chosen_job = next((j for j in passing_lab_jobs if j.get("id") == job_id), None)
        if chosen_job is None:
            raise ProofError(f"Job {job_id} in lab run {run_id} is missing or did not pass.")
    else:
        chosen_job = passing_lab_jobs[0]
    required_blocks = sum(1 for b in proof_spec.get("blocks", []) if isinstance(b, dict) and b.get("run") == "required")
    return {
        "run_id": run_id,
        "run_url": run.get("html_url") or f"https://github.com/{gh.repo}/actions/runs/{run_id}",
        "job_url": chosen_job.get("html_url") or f"https://github.com/{gh.repo}/actions/runs/{run_id}/job/{chosen_job['id']}",
        "head_sha": run_head,
        "proof_rel": proof_rel,
        "required_blocks": required_blocks,
    }


def verify_public_look(
    repo_root: Path,
    gh: GitHubClient,
    page_info: dict[str, Any],
    *,
    look_date: str,
    look_sizes_arg: str,
    deploy_run_arg: str,
    look_ref: str,
) -> dict[str, Any]:
    sizes = parse_look_sizes(look_sizes_arg)
    look_dt = _parse_utc(look_date, "Look date")
    deploy_run_id, _ = parse_run_ref(deploy_run_arg, "Deployment run")
    comment_id = parse_comment_id(look_ref)

    deploy = gh.get_run(deploy_run_id)
    if deploy.get("status") != "completed" or deploy.get("conclusion") != "success":
        raise ProofError(
            f"Deployment run {deploy_run_id} is not green "
            f"(status={deploy.get('status')!r}, conclusion={deploy.get('conclusion')!r})."
        )
    if deploy.get("name") != "Deploy to GitHub Pages" and deploy.get("path") != ".github/workflows/deploy.yml":
        raise ProofError(
            f"Run {deploy_run_id} is not a 'Deploy to GitHub Pages' run (got {deploy.get('name')!r})."
        )
    deploy_head = deploy.get("head_sha") or ""
    if not _FULL_SHA_RE.fullmatch(deploy_head):
        raise ProofError(f"Deployment run {deploy_run_id} has invalid head_sha: {deploy_head!r}")
    if not _git_is_ancestor(repo_root, page_info["merge_sha"], deploy_head):
        raise ProofError(
            f"Deployment run {deploy_run_id} ({deploy_head}) does not include merge commit {page_info['merge_sha']}."
        )
    deploy_bytes = _blob_bytes(repo_root, gh, deploy_head, page_info["doc_path"], "deployed page")
    if _sha256(deploy_bytes) != page_info["page_sha256"]:
        raise ProofError(
            f"Deployment run {deploy_run_id} served different bytes for {page_info['doc_path']} "
            f"({_sha256(deploy_bytes)} != {page_info['page_sha256']})."
        )

    deploy_done_raw = deploy.get("updated_at") or deploy.get("created_at") or ""
    deploy_done = _parse_utc(deploy_done_raw, "Deployment completion timestamp")
    date_only = len(look_date.strip()) == 10
    if (date_only and look_dt.date() < deploy_done.date()) or (not date_only and look_dt < deploy_done):
        raise ProofError(
            f"Public-page look date ({look_date}) is earlier than deployment run {deploy_run_id} ({deploy_done_raw})."
        )

    comment = gh.get_issue_comment(comment_id)
    body = comment.get("body") if isinstance(comment, dict) else None
    if not isinstance(body, str) or not body.strip():
        raise ProofError(f"Public-page look comment {look_ref} could not be read or is empty.")
    route = page_info["route"]
    pr_tag = f"#{page_info['pr']['number']}"
    short_merge = page_info["merge_sha"][:9]
    if route not in body and pr_tag not in body and short_merge not in body:
        raise ProofError(
            f"Public-page look comment {look_ref} does not mention {route}, {pr_tag}, or {short_merge}."
        )
    for width in sizes:
        if not re.search(rf"\b{width}\b", body):
            raise ProofError(
                f"Public-page look comment {look_ref} does not mention viewport width {width} px."
            )
    return {
        "date": look_date.strip(),
        "sizes": sizes,
        "deploy_run_id": deploy_run_id,
        "deploy_url": deploy.get("html_url") or f"https://github.com/{gh.repo}/actions/runs/{deploy_run_id}",
        "look_ref": look_ref.strip(),
    }


def verify_findings(
    repo_root: Path,
    page_info: dict[str, Any],
    review_info: dict[str, Any],
    findings_path: Path,
    prior_sweep_entry: dict[str, Any] | None,
) -> dict[str, Any]:
    resolved_root = repo_root.resolve()
    resolved_findings = findings_path.resolve()
    try:
        rel_findings = resolved_findings.relative_to(resolved_root).as_posix()
    except ValueError as exc:
        raise ProofError(f"Findings record must live inside the repository under {REVIEWS_DIR_REL}: {findings_path}") from exc
    if not rel_findings.startswith(REVIEWS_DIR_REL.as_posix() + "/"):
        raise ProofError(f"Findings record must live under {REVIEWS_DIR_REL}/: {rel_findings}")
    if not resolved_findings.is_file():
        raise ProofError(f"Findings record not found: {findings_path}")
    try:
        data = json.loads(resolved_findings.read_text(encoding="utf-8"))
    except (OSError, UnicodeDecodeError, ValueError) as exc:
        raise ProofError(f"Findings record is not valid JSON: {findings_path}") from exc
    if not isinstance(data, dict) or data.get("schema") != FINDINGS_SCHEMA:
        raise ProofError(f"Findings record {rel_findings} must have schema {FINDINGS_SCHEMA!r}.")
    if data.get("path") != page_info["rel"]:
        raise ProofError(f"Findings record path {data.get('path')!r} does not match page {page_info['rel']!r}.")
    if data.get("page_digest") != page_info["page_digest"]:
        raise ProofError(
            f"Findings record page_digest ({data.get('page_digest')!r}) does not match merged page ({page_info['page_digest']})."
        )
    if data.get("pull_request") != page_info["pr"]["number"]:
        raise ProofError(
            f"Findings record pull_request ({data.get('pull_request')!r}) does not match PR #{page_info['pr']['number']}."
        )
    if data.get("merge_commit") != page_info["merge_sha"]:
        raise ProofError(
            f"Findings record merge_commit ({data.get('merge_commit')!r}) does not match {page_info['merge_sha']}."
        )

    old_findings = data.get("old_findings")
    unfound = data.get("unfound_old_findings")
    closing_open = data.get("closing_review_findings")
    if not isinstance(old_findings, list) or not isinstance(unfound, dict) or not isinstance(closing_open, list):
        raise ProofError("Findings record must contain lists old_findings/closing_review_findings and object unfound_old_findings.")

    judged_repaired = dict.fromkeys(PRIORITIES, 0)
    judged_refuted = dict.fromkeys(PRIORITIES, 0)
    judged_still_there = dict.fromkeys(PRIORITIES, 0)
    judged_total = dict.fromkeys(PRIORITIES, 0)

    for idx, item in enumerate(old_findings):
        if not isinstance(item, dict):
            raise ProofError(f"old_findings[{idx}] must be an object.")
        prio = item.get("priority")
        verdict = item.get("verdict")
        evidence = item.get("evidence")
        if prio not in PRIORITIES:
            raise ProofError(f"old_findings[{idx}] has invalid priority: {prio!r}")
        if verdict not in VALID_OLD_VERDICTS:
            raise ProofError(f"old_findings[{idx}] has invalid verdict: {verdict!r}")
        if not isinstance(evidence, str) or not evidence.strip():
            raise ProofError(f"old_findings[{idx}] is missing evidence text.")
        if verdict == "never_right" and not _URL_RE.search(evidence):
            raise ProofError(f"old_findings[{idx}] has verdict 'never_right' without a source address (URL) in evidence.")
        judged_total[prio] += 1
        if verdict in {"repaired", "gone_with_passage"}:
            judged_repaired[prio] += 1
        elif verdict == "never_right":
            judged_refuted[prio] += 1
        else:
            judged_still_there[prio] += 1

    unfound_counts: dict[str, int] = {}
    for prio in PRIORITIES:
        val = unfound.get(prio)
        if type(val) is not int or val < 0:
            raise ProofError(f"unfound_old_findings.{prio} must be a non-negative integer.")
        unfound_counts[prio] = val
    if sum(unfound_counts.values()) > 0:
        note = unfound.get("note")
        if not isinstance(note, str) or not note.strip():
            raise ProofError("unfound_old_findings has non-zero counts without a note explaining where they were searched.")

    if prior_sweep_entry is not None:
        pf = prior_sweep_entry["findings"]
        for prio in PRIORITIES:
            prior_pending = pf["not_judged"][prio] + pf["open"][prio]
            accounted = judged_total[prio] + unfound_counts[prio]
            if accounted != prior_pending:
                raise ProofError(
                    f"Findings record does not account for prior sweep-state.json {prio} count: "
                    f"expected {prior_pending} (not_judged+open), got {judged_total[prio]} judged + {unfound_counts[prio]} unfound."
                )
        base_repaired = dict(pf["repaired"])
        base_refuted = dict(pf["refuted"])
    else:
        base_repaired = dict.fromkeys(PRIORITIES, 0)
        base_refuted = dict.fromkeys(PRIORITIES, 0)

    closing_open_counts = dict.fromkeys(PRIORITIES, 0)
    recorded_closing_pairs: set[tuple[str, str]] = set()
    for idx, item in enumerate(closing_open):
        if not isinstance(item, dict):
            raise ProofError(f"closing_review_findings[{idx}] must be an object.")
        prio = item.get("priority")
        cid = item.get("id")
        if prio not in PRIORITIES or prio == "P1":
            raise ProofError(f"closing_review_findings[{idx}] has invalid priority {prio!r}.")
        if item.get("status") != "open":
            raise ProofError(f"closing_review_findings[{idx}] must have status 'open'.")
        if not isinstance(cid, str) or not cid.strip():
            raise ProofError(f"closing_review_findings[{idx}] is missing id.")
        if not isinstance(item.get("location"), str) or not item["location"].strip():
            raise ProofError(f"closing_review_findings[{idx}] is missing location.")
        closing_open_counts[prio] += 1
        recorded_closing_pairs.add((cid, prio))

    expected_closing_pairs = {
        (str(f.get("id")), str(f.get("priority")))
        for f in review_info["findings"]
        if isinstance(f, dict) and f.get("priority") in {"P2", "P3"}
    }
    if expected_closing_pairs != recorded_closing_pairs:
        raise ProofError(
            f"closing_review_findings {sorted(recorded_closing_pairs)} do not match "
            f"the closing review's findings {sorted(expected_closing_pairs)}."
        )

    sweep_findings = {
        "not_judged": unfound_counts,
        "open": {p: judged_still_there[p] + closing_open_counts[p] for p in PRIORITIES},
        "refuted": {p: base_refuted[p] + judged_refuted[p] for p in PRIORITIES},
        "repaired": {p: base_repaired[p] + judged_repaired[p] for p in PRIORITIES},
    }
    return {
        "rel_path": rel_findings,
        "sweep_findings": sweep_findings,
        "judged_counts": {
            "repaired_or_gone": dict(judged_repaired),
            "never_right": dict(judged_refuted),
            "still_there": dict(judged_still_there),
            "unfound": unfound_counts,
            "closing_open": closing_open_counts,
        },
    }


def _format_page_row(row: dict[str, Any]) -> str:
    raw = json.dumps(row, indent=2, ensure_ascii=False)
    return "\n".join(f"    {line}" for line in raw.splitlines())


def splice_page_reviews_json(raw_text: str, row: dict[str, Any]) -> str:
    """Update or append one row in page-reviews.json without reformatting unrelated rows."""
    decoder = json.JSONDecoder()
    pos = 0
    length = len(raw_text)

    def skip_ws(i: int) -> int:
        while i < length and raw_text[i] in " \t\r\n":
            i += 1
        return i

    pos = skip_ws(pos)
    if pos >= length or raw_text[pos] != "{":
        raise ProofError("page-reviews.json does not start with a JSON object.")
    pos += 1
    pages_open = -1
    pages_close = -1
    elements: list[tuple[int, int, Any]] = []

    while pos < length:
        pos = skip_ws(pos)
        if raw_text[pos] == "}":
            break
        key, pos = decoder.raw_decode(raw_text, pos)
        pos = skip_ws(pos)
        if raw_text[pos] != ":":
            raise ProofError("Malformed page-reviews.json near key colon.")
        pos = skip_ws(pos + 1)
        if key == "pages":
            if raw_text[pos] != "[":
                raise ProofError("page-reviews.json 'pages' field must be a JSON array.")
            pages_open = pos
            pos += 1
            while pos < length:
                pos = skip_ws(pos)
                if raw_text[pos] == "]":
                    pages_close = pos
                    pos += 1
                    break
                elem_start = pos
                elem_val, elem_end = decoder.raw_decode(raw_text, pos)
                elements.append((elem_start, elem_end, elem_val))
                pos = skip_ws(elem_end)
                if raw_text[pos] == ",":
                    pos += 1
                elif raw_text[pos] == "]":
                    pages_close = pos
                    pos += 1
                    break
                else:
                    raise ProofError("Malformed page-reviews.json inside 'pages' array.")
        else:
            _, pos = decoder.raw_decode(raw_text, pos)
        pos = skip_ws(pos)
        if pos < length and raw_text[pos] == ",":
            pos += 1
        elif pos < length and raw_text[pos] == "}":
            break

    if pages_open < 0 or pages_close < 0:
        raise ProofError("page-reviews.json is missing a 'pages' array.")

    target_path = row["path"]
    formatted = _format_page_row(row)
    for start, end, existing in elements:
        if isinstance(existing, dict) and existing.get("path") == target_path:
            if existing.get("acceptance_refs") and existing.get("independent_statuses", {}).get("technical_source") == "pass":
                raise ProofError(
                    f"Refusing to overwrite already-accepted page {target_path} in page-reviews.json."
                )
            updated = raw_text[:start] + formatted.lstrip() + raw_text[end:]
            json.loads(updated)
            return updated

    if elements:
        last_end = elements[-1][1]
        updated = raw_text[:last_end] + ",\n" + formatted + raw_text[last_end:]
    else:
        updated = raw_text[: pages_open + 1] + "\n" + formatted + "\n  " + raw_text[pages_close:]
    json.loads(updated)
    return updated


def update_sweep_state_data(
    sweep_data: dict[str, Any],
    *,
    rel: str,
    sweep_findings: dict[str, dict[str, int]],
    lab_run_url: str,
    read_at: datetime,
    read_by: list[str],
    pr_number: int,
) -> dict[str, Any]:
    if not isinstance(sweep_data, dict) or sweep_data.get("schema") != "kubedojo.sweep.v1":
        raise ProofError("sweep-state.json does not have schema 'kubedojo.sweep.v1'.")
    pages = sweep_data.get("pages")
    if not isinstance(pages, list):
        raise ProofError("sweep-state.json is missing a 'pages' list.")

    existing = next((p for p in pages if isinstance(p, dict) and p.get("path") == rel), None)
    repairs: list[str] = list(existing.get("repairs", [])) if isinstance(existing, dict) else []
    pr_tag = f"#{pr_number}"
    if pr_tag not in repairs:
        repairs.append(pr_tag)

    new_entry = {
        "findings": sweep_findings,
        "lab_run": lab_run_url,
        "path": rel,
        "read_at": _format_sweep_ts(read_at),
        "read_by": sorted(set(read_by)),
        "repairs": repairs,
    }
    new_pages = [p for p in pages if not (isinstance(p, dict) and p.get("path") == rel)]
    new_pages.append(new_entry)
    new_pages.sort(key=lambda item: item["path"])

    prev_updated = sweep_data.get("updated_at")
    new_updated = _format_sweep_ts(read_at)
    if isinstance(prev_updated, str):
        try:
            if _parse_utc(prev_updated, "sweep updated_at") > read_at:
                new_updated = prev_updated
        except ProofError:
            pass

    return {**sweep_data, "pages": new_pages, "updated_at": new_updated}


def record_short_lesson(
    *,
    repo_root: Path,
    page: str,
    pr_number: int,
    merge_commit: str,
    closing_review: Path,
    lab_run: str,
    look_date: str,
    look_sizes: str,
    deploy_run: str,
    look_ref: str,
    findings: Path,
    extra_review_refs: list[str] | None = None,
    read_by: list[str] | None = None,
    repo: str = DEFAULT_REPO,
    gh: GitHubClient | None = None,
    dry_run: bool = False,
) -> dict[str, Any]:
    client = gh or GitHubClient(repo=repo)
    rel = normalize_page_path(page)
    page_info = verify_page_and_merge(repo_root, client, rel, pr_number, merge_commit)
    review_info = verify_closing_review(repo_root, client, page_info, closing_review)
    lab_info = verify_lab_run(repo_root, client, page_info, lab_run)
    look_info = verify_public_look(
        repo_root,
        client,
        page_info,
        look_date=look_date,
        look_sizes_arg=look_sizes,
        deploy_run_arg=deploy_run,
        look_ref=look_ref,
    )

    sweep_path = repo_root / SWEEP_STATE_REL
    if not sweep_path.is_file():
        raise ProofError(f"Sweep state file not found: {sweep_path}")
    sweep_data = json.loads(sweep_path.read_text(encoding="utf-8"))
    prior_sweep = next(
        (p for p in sweep_data.get("pages", []) if isinstance(p, dict) and p.get("path") == rel),
        None,
    )
    findings_info = verify_findings(repo_root, page_info, review_info, findings, prior_sweep)

    page_reviews_path = repo_root / PAGE_REVIEWS_REL
    if not page_reviews_path.is_file():
        raise ProofError(f"Page reviews ledger not found: {page_reviews_path}")
    page_reviews_raw = page_reviews_path.read_text(encoding="utf-8")

    reviewer_refs = [
        review_info["comment_url"],
        (
            f"Closing review {review_info['task']} by {review_info['model']} "
            f"({review_info['family']}, {review_info['review_mode']}) at {review_info['reviewed_head']}: "
            "APPROVED, GOOD TO LEARN FROM (exact merged page bytes)."
        ),
        *(ref.strip() for ref in (extra_review_refs or []) if ref.strip()),
    ]
    sizes_text = " and ".join(str(s) for s in look_info["sizes"])
    evidence_refs = [
        f"https://github.com/{client.repo}/blob/{page_info['merge_sha']}/{page_info['doc_path']}",
        f"https://github.com/{client.repo}/pull/{pr_number}",
        f"{lab_info['job_url']} ({lab_info['proof_rel']}, {lab_info['required_blocks']} required blocks passed at {lab_info['head_sha']})",
        look_info["deploy_url"],
        f"{look_info['look_ref']} (opened on {look_info['date']} at {sizes_text} px after deploy run {look_info['deploy_run_id']})",
        findings_info["rel_path"],
        "technical_source is unknown: no kubedojo.source_acceptance.v1 receipt exists for this text; no final acceptance is recorded.",
    ]
    page_row = {
        "path": rel,
        "page_digest": page_info["page_digest"],
        "disposition": "retain",
        "reviewer_refs": reviewer_refs,
        "evidence_refs": evidence_refs,
        "independent_statuses": {
            "page_presence": "pass",
            "structural_checks": "pass",
            "technical_source": "unknown",
            "editorial_review": "pass",
            "lab_execution": "pass",
            "deployed_smoke": "pass",
        },
    }

    companies = [review_info["company"]]
    if isinstance(prior_sweep, dict) and isinstance(prior_sweep.get("read_by"), list):
        companies.extend(str(c) for c in prior_sweep["read_by"] if isinstance(c, str) and c.strip())
    if read_by:
        companies.extend(c.strip() for c in read_by if c.strip())

    updated_page_reviews = splice_page_reviews_json(page_reviews_raw, page_row)
    updated_sweep = update_sweep_state_data(
        sweep_data,
        rel=rel,
        sweep_findings=findings_info["sweep_findings"],
        lab_run_url=lab_info["run_url"],
        read_at=review_info["reviewed_at"],
        read_by=companies,
        pr_number=pr_number,
    )

    if not dry_run:
        page_reviews_path.write_text(updated_page_reviews, encoding="utf-8")
        sweep_path.write_text(
            json.dumps(updated_sweep, indent=1, sort_keys=True, ensure_ascii=False) + "\n",
            encoding="utf-8",
        )

    return {
        "path": rel,
        "page_digest": page_info["page_digest"],
        "merge_commit": page_info["merge_sha"],
        "page_row": page_row,
        "sweep_entry": next(p for p in updated_sweep["pages"] if p["path"] == rel),
        "dry_run": dry_run,
    }


def build_parser() -> argparse.ArgumentParser:
    example = (
        "Example:\n"
        "  .venv/bin/python scripts/quality/record_short_lesson.py \\\n"
        "    --page src/content/docs/k8s/cka/part3-services-networking/module-3.2-endpoints.md \\\n"
        "    --pr 5295 \\\n"
        "    --merge-commit 4f986818d \\\n"
        "    --closing-review /path/to/kd-l51-cka32s-final2.result \\\n"
        "    --lab-run https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/53269432536/job/164966505298 \\\n"
        "    --look-date 2027-01-02 \\\n"
        "    --look-sizes 1440,390 \\\n"
        "    --deploy-run 53273492589 \\\n"
        "    --look-ref https://github.com/kube-dojo/kube-dojo.github.io/issues/4964#issuecomment-8303037270 \\\n"
        "    --findings docs/content-upgrade/reviews/2027-01-02-cka-module-3.2-findings.json"
    )
    parser = argparse.ArgumentParser(
        prog=".venv/bin/python scripts/quality/record_short_lesson.py",
        description="Verify proofs for a published short lesson and record them in page-reviews.json and sweep-state.json.",
        epilog=example,
        formatter_class=argparse.RawDescriptionHelpFormatter,
    )
    parser.add_argument("--page", required=True, help="Lesson path under src/content/docs/ (with or without that prefix).")
    parser.add_argument("--pr", required=True, type=int, help="Merged pull request number.")
    parser.add_argument("--merge-commit", required=True, help="Merge commit SHA on main.")
    parser.add_argument("--closing-review", required=True, type=Path, help="Path to the closing review .result JSON file.")
    parser.add_argument("--lab-run", required=True, help="Hosted kind lab Actions run ID or run/job URL.")
    parser.add_argument("--look-date", required=True, help="UTC ISO date or timestamp of the public-page look.")
    parser.add_argument("--look-sizes", required=True, help="Comma-separated viewport widths checked (e.g. 1440,390).")
    parser.add_argument("--deploy-run", required=True, help="GitHub Pages deployment Actions run ID or URL.")
    parser.add_argument("--look-ref", required=True, help="GitHub issue comment URL recording the public-page look.")
    parser.add_argument("--findings", required=True, type=Path, help="Path to the judged-findings JSON under docs/content-upgrade/reviews/.")
    parser.add_argument("--extra-review-ref", action="append", default=[], help="Optional extra review reference (repeatable).")
    parser.add_argument("--read-by", action="append", default=[], help="Optional additional reader company name (repeatable).")
    parser.add_argument("--repo", default=DEFAULT_REPO, help=f"GitHub repository slug (default: {DEFAULT_REPO}).")
    parser.add_argument(
        "--repo-root",
        type=Path,
        default=Path(__file__).resolve().parents[2],
        help="Repository root directory.",
    )
    parser.add_argument("--dry-run", action="store_true", help="Validate all proofs without modifying files.")
    return parser


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    try:
        result = record_short_lesson(
            repo_root=args.repo_root,
            page=args.page,
            pr_number=args.pr,
            merge_commit=args.merge_commit,
            closing_review=args.closing_review,
            lab_run=args.lab_run,
            look_date=args.look_date,
            look_sizes=args.look_sizes,
            deploy_run=args.deploy_run,
            look_ref=args.look_ref,
            findings=args.findings,
            extra_review_refs=args.extra_review_ref,
            read_by=args.read_by,
            repo=args.repo,
            dry_run=args.dry_run,
        )
    except ProofError as exc:
        print(f"Refused: {exc}", file=sys.stderr)
        return 2
    action = "Checked (dry-run)" if result["dry_run"] else "Recorded"
    print(f"{action} {result['path']} ({result['page_digest']})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
