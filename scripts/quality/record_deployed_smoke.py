"""Record HTTP smoke evidence from the active GitHub Pages deployment only."""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import subprocess
import sys
import tarfile
import tempfile
import urllib.request
from html.parser import HTMLParser
from itertools import count
from pathlib import Path
from urllib.parse import urldefrag, urljoin
from zipfile import BadZipFile, ZipFile

import yaml

from scripts.quality.acceptance_guard import (
    DOCS,
    PILOT_PAGE,
    PILOT_PR,
    PILOT_REPOSITORY,
    PILOT_SMOKE,
    SHA_RE,
    Refusal,
    adoption_reference,
    canonical_json,
    committed_inputs,
    committed_rows,
    effective_deadline,
    landed_adoption_error,
    load_rebind,
    pending_spec,
    pilot_smoke_error,
    rebind_path,
    smoke_receipt_error,
    smoke_status,
    tree_entry,
    unique_json_object,
    unresolved_paths,
    utc_now,
    utc_timestamp,
    validate_landed_transition,
)
from scripts.quality.build_source_receipt import (
    ROOT,
    committed_page,
    digest,
    git,
    require,
    review_output,
    write_json,
)


def gh_json(*args: str) -> dict | list:
    return json.loads(subprocess.run(["gh", *args], capture_output=True, check=True, timeout=60).stdout)


def public_json(endpoint: str) -> dict | list:
    request = urllib.request.Request(
        f"https://api.github.com/{endpoint}",
        headers={"Accept": "application/vnd.github+json", "User-Agent": "KubeDojo-deployed-smoke"},
    )
    with urllib.request.urlopen(request, timeout=30) as response:
        return json.load(response)


def deployment_statuses(repository: str, deployment_id: int, *, public: bool) -> list:
    require(type(deployment_id) is int and deployment_id > 0, "pending_deployment_pages_id_invalid")
    endpoint = f"repos/{repository}/deployments/{deployment_id}/statuses"
    statuses = public_json(endpoint) if public else gh_json("api", endpoint)
    require(isinstance(statuses, list), "pending_deployment_pages_status_invalid")
    return statuses


def deployment_run_id(repository: str, status: dict) -> int:
    match = re.fullmatch(rf"https://github.com/{re.escape(repository)}/actions/runs/(\d+)(?:/job/\d+)?", status.get("log_url", ""))
    require(match is not None, "Pages deployment has no workflow run provenance")
    return int(match[1])


def deployment_status(repository: str, deployment: dict, *, historical: bool = False, public: bool = False) -> dict | None:
    statuses = deployment_statuses(repository, deployment["id"], public=public)
    if not statuses:
        return None
    status = next((s for s in statuses if s.get("state") == "success"), {}) if historical else statuses[0]
    if status.get("state") != "success":
        return None
    run_id = deployment_run_id(repository, status)
    run = gh_json("run", "view", str(run_id), "--repo", repository, "--json", "conclusion,headSha,status,url")
    require(run.get("conclusion") == "success" and run.get("status") == "completed", "Pages deployment run is not success")
    require(run.get("headSha") == deployment["sha"], "deployment run head mismatch")
    return {"id": deployment["id"], "environment_url": status["environment_url"], "run": run}


def active_deployment(repository: str, *, public: bool = False) -> dict:
    recent = 10 if public else 1
    endpoint = f"repos/{repository}/deployments?environment=github-pages&per_page={recent}"
    deployments = public_json(endpoint) if public else gh_json("api", endpoint)
    require(isinstance(deployments, list) and bool(deployments), "no Pages deployment")
    for candidate in deployments:
        if deployed := deployment_status(repository, candidate, public=public):
            return deployed
    raise ValueError("no active successful Pages deployment found" if public else "latest Pages deployment is not successful")


def live_html(url: str) -> bytes:
    request = urllib.request.Request(url, headers={"Cache-Control": "no-cache", "User-Agent": "KubeDojo-deployed-smoke"})
    with urllib.request.urlopen(request, timeout=30) as response:
        require(response.status == 200, "deployed page returned non-200")
        require(response.geturl() == url, "deployed page redirected to a different URL")
        require("text/html" in response.headers.get("Content-Type", ""), "deployed response is not HTML")
        return response.read()


class PageLinks(HTMLParser):
    """Find links from the main content and IDs that can be fragment targets."""

    def __init__(self, html: str) -> None:
        super().__init__()
        self.in_main = False
        self.links: set[str] = set()
        self.ids: set[str] = set()
        self.feed(html)
        self.close()

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        values = dict(attrs)
        if tag == "main":
            self.in_main = True
        if target := values.get("id"):
            self.ids.add(target)
        if self.in_main and tag == "a" and (href := values.get("href")):
            self.links.add(href)

    def handle_endtag(self, tag: str) -> None:
        if tag == "main":
            self.in_main = False


def check_links(site: str, url: str, html: str, links: list[str], read_html=None) -> dict[str, bool]:
    hub = PageLinks(html)
    targets = {urljoin(url, href) for href in hub.links}
    loaded = {url: hub}
    for link in links:
        target = site + link
        require(target in targets, f"required link missing from hub content: {link}")
        route, fragment = urldefrag(target)
        if route not in loaded:
            loaded[route] = PageLinks((read_html or live_html)(route).decode("utf-8"))
        require(not fragment or fragment in loaded[route].ids, f"required anchor missing: {link}")
    return dict.fromkeys(links, True)


def live_pilot_inputs(root: Path, revision: str) -> dict:
    row = committed_rows(root, revision).get(PILOT_PAGE)
    require(smoke_status(row) == "pending", "pilot ledger is not pending deployment")
    return committed_inputs(root, revision, PILOT_PAGE, row)


def page_route(raw: bytes, page: str) -> str:
    text = raw.decode()
    frontmatter = yaml.safe_load(text.split("---", 2)[1]) if text.startswith("---\n") else {}
    route = (frontmatter or {}).get("slug")
    if not route:
        route = page.removeprefix(f"{DOCS}/").rsplit(".", 1)[0].removesuffix("/index")
        if route == "index":
            route = ""
    require(isinstance(route, str) and not any(c in route for c in (":", "?", "#", "\\")) and ".." not in route.split("/"), "invalid page route")
    return route.strip("/") + "/" if route.strip("/") else ""


def record(root: Path, page: str, checks: list[str], repository: str, *, pending_rebind: bool = False) -> dict:
    require(re.fullmatch(r"[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+", repository) is not None, "invalid repository")
    raw, _ = committed_page(root, page)
    if pending_rebind:
        require(repository == PILOT_REPOSITORY and page == f"{DOCS}/{PILOT_PAGE}", "pending rebind is only for the CN101 pilot")
        require(not checks, "pending rebind uses the checks in the reviewed record")
        rebind = load_rebind(root, "HEAD", PILOT_PAGE)
        spec = pending_spec(rebind)
        require(spec["pull_request"] == PILOT_PR, "manual pending rebind is only for the CN101 pilot")
        pr = gh_json("pr", "view", str(PILOT_PR), "--repo", repository, "--json", "state,baseRefName,mergeCommit,mergedAt")
        require(pr.get("state") == "MERGED" and pr.get("baseRefName") == "main", "pilot PR has not landed on main")
        merge_sha = pr["mergeCommit"]["oid"]
        require(SHA_RE.fullmatch(merge_sha) is not None, "invalid pilot merge SHA")
        merged_at = utc_timestamp(pr["mergedAt"])
        deadline = effective_deadline(spec, merged_at)
        require(merged_at <= utc_now() < deadline, "pending deployment expired or landing time invalid")
        require(load_rebind(root, merge_sha, PILOT_PAGE) == rebind, "pending record differs from the record at landing")
        for revision in ("HEAD", merge_sha):
            require(live_pilot_inputs(root, revision) == rebind["new"], "pending transition differs from the reviewed inputs")
        checks = spec["expect"]
    require(bool(checks) and all(isinstance(c, str) and bool(c.strip()) for c in checks), "at least one nonempty exact HTML check is required")
    deployed = active_deployment(repository)
    head = deployed["run"]["headSha"]
    require(re.fullmatch(r"[0-9a-f]{40,64}", head) is not None, "invalid deployment head")
    if pending_rebind:
        require(git(root, "merge-base", merge_sha, head).decode().strip() == merge_sha, "deployment predates or excludes the pilot landing")
        require(live_pilot_inputs(root, head) == rebind["new"], "deployed transition differs from the reviewed inputs")
    # Do not treat ancestry as proof: compare this path's actual committed bytes.
    deployed_raw = git(root, "show", f"{head}:{page}")
    require(digest(deployed_raw) == digest(raw), "deployed head page digest mismatch; fetch deployment commit if unavailable")
    site = gh_json("api", f"repos/{repository}/pages")["html_url"].rstrip("/") + "/"
    require(site.startswith("https://") and deployed["environment_url"].rstrip("/") + "/" == site, "Pages environment URL mismatch")
    url = site + page_route(raw, page)
    body = live_html(url)
    html = body.decode("utf-8")
    results = {check: check in html for check in checks}
    require(all(results.values()), "expected strings missing from live HTML")
    links = check_links(site, url, html, spec["links"]) if pending_rebind else {}
    require(active_deployment(repository) == deployed, "Pages deployment changed during smoke; retry against a stable deployment")
    retrieved = utc_now()
    value = {
        "page": page, "page_digest": digest(raw),
        "publication": {"http": {
            "url": url, "status": 200, "retrieved_at": retrieved.isoformat(),
            "html_sha256": hashlib.sha256(body).hexdigest(), "checks": results,
            "deployment": deployed["run"],
        }},
    }
    if pending_rebind:
        require(retrieved < deadline, "pending deployment expired during smoke")
        value.update(schema="kubedojo.pending_deployment_smoke.v1", transition=rebind["new"], landed={
            "pull_request": PILOT_PR, "merge_sha": merge_sha, "merged_at": merged_at.isoformat(),
        })
        value["publication"]["http"].update(links=links, deployment_id=deployed["id"], environment_url=site)
        if error := pilot_smoke_error(value, rebind, retrieved):
            raise ValueError(error)
    return value


REPORT_SCHEMA = "kubedojo.pending_deployment_report.v1"
REPORT_WORKFLOW = ".github/workflows/rebind-smoke-report.yml"
REPORT_ARTIFACT = "rebind-smoke-report"
# Trusted triggers: this workflow's and deploy.yml's own `on:` events.
REPORT_EVENTS = ("workflow_run", "schedule", "workflow_dispatch")
PAGES_EVENTS = frozenset({"push", "workflow_dispatch"})
# Pages runs, and so workflow_run reports, passed 100 a day on 2026-12-07; five
# pages of 100 cover a 24-hour guard window with headroom. Past them, fail closed.
REPORT_HISTORY_PAGES = 5
MAX_HTML_BYTES = 4 * 1024 * 1024
REPORT_ERRORS = (
    OSError, ValueError, KeyError, TypeError, AttributeError, Refusal,
    subprocess.SubprocessError, BadZipFile, tarfile.TarError, yaml.YAMLError,
)


def refusal_reason(exc: Exception) -> str:
    if isinstance(exc, Refusal):
        return exc.code
    return str(exc) if isinstance(exc, ValueError) else type(exc).__name__


def main_workflow_run(repository: str, run_id: int, workflow: str) -> dict:
    value = gh_json("api", f"repos/{repository}/actions/runs/{run_id}")
    require(
        value["id"] == run_id
        and value["path"] == workflow
        and value["head_branch"] == "main"
        and value["head_repository"]["full_name"] == repository,
        "pending_deployment_wrong_workflow_run",
    )
    return value


def pages_run(repository: str, run_id: int, deployed: dict) -> dict:
    value = main_workflow_run(repository, run_id, ".github/workflows/deploy.yml")
    require(
        value["head_sha"] == deployed["run"]["headSha"]
        and value["status"] == "completed"
        and value["conclusion"] == "success"
        and value["html_url"] == deployed["run"]["url"],
        "pending_deployment_wrong_pages_run",
    )
    return value


def artifact_html(repository: str, run_id: int, routes: set[str]) -> tuple[dict, dict[str, bytes]]:
    artifacts = gh_json("api", f"repos/{repository}/actions/runs/{run_id}/artifacts?name=github-pages")
    require(artifacts["total_count"] == 1, "pending_deployment_pages_artifact_missing_or_ambiguous")
    artifact = artifacts["artifacts"][0]
    require(artifact["name"] == "github-pages", "pending_deployment_pages_artifact_invalid")
    wanted = {f"{route}index.html": route for route in routes}
    bodies = {}
    with tempfile.TemporaryFile() as archive:
        download_artifact(repository, artifact, archive)
        with ZipFile(archive) as zipped, zipped.open("artifact.tar") as stream, tarfile.open(fileobj=stream, mode="r|*") as tar:
            for entry in tar:
                name = entry.name.removeprefix("./")
                if name in wanted:
                    route = wanted[name]
                    require(route not in bodies and entry.isfile() and entry.size <= MAX_HTML_BYTES,
                            "pending_deployment_pages_artifact_html_invalid")
                    with tar.extractfile(entry) as html:
                        bodies[route] = html.read()
    require(set(bodies) == routes, "pending_deployment_pages_artifact_route_missing")
    return {"id": artifact["id"], "digest": artifact["digest"]}, bodies


def download_artifact(repository: str, artifact: dict, archive) -> None:
    require(
        artifact["expired"] is False and type(artifact["id"]) is int and artifact["id"] > 0
        and re.fullmatch(r"sha256:[0-9a-f]{64}", artifact["digest"]),
        "pending_deployment_artifact_metadata_invalid",
    )
    subprocess.run(
        ["gh", "api", f"repos/{repository}/actions/artifacts/{artifact['id']}/zip"],
        stdout=archive, stderr=subprocess.PIPE, check=True, timeout=180,
    )
    archive.seek(0)
    actual = hashlib.file_digest(archive, "sha256").hexdigest()
    require(f"sha256:{actual}" == artifact["digest"], "pending_deployment_artifact_digest_mismatch")


def main_first_parents(root: Path, revision: str) -> set[str]:
    """Commits that were tips of trusted main; a run's short ref name alone proves nothing."""
    return set(git(root, "rev-list", "--first-parent", revision).decode().splitlines())


def previous_reports(root: Path, revision: str, repository: str, reporter_id: int, merged_at) -> list:
    """Fetch at most one snapshot from bounded pages of this workflow's trusted main runs."""
    # Server-filtered pages per trusted trigger, so runs of any other event
    # (a fork pull request, a tag push) never reach the checks below.
    eligible = []
    for event in REPORT_EVENTS:
        runs: dict = {}
        for page in range(1, REPORT_HISTORY_PAGES + 1):
            history = gh_json(
                "api", f"repos/{repository}/actions/workflows/rebind-smoke-report.yml/runs"
                f"?branch=main&event={event}&status=completed&per_page=100&page={page}",
            )
            listed = history["workflow_runs"]
            require(isinstance(listed, list) and len(listed) <= 100, "pending_deployment_report_run_list_invalid")
            # A run created between page reads shifts older runs one place later, so
            # a page can repeat a run from the page before; count each run once.
            runs.update((run["id"], run) for run in listed)
            # GitHub lists runs newest-created first. When the list is cut off and every
            # listed run was created after the landing, an unlisted run may also have
            # been, and may hold a newer report than any listed run.
            created = [utc_timestamp(run["created_at"]) for run in runs.values()]
            complete = history["total_count"] <= len(runs) or bool(created and min(created) < merged_at)
            if complete or len(listed) < 100:
                break
        require(complete, "pending_deployment_previous_report_history_incomplete")
        eligible.extend((utc_timestamp(run["updated_at"]), run) for run in runs.values())
    eligible = [(stamp, run) for stamp, run in eligible if stamp >= merged_at and run["id"] != reporter_id]
    main_history = main_first_parents(root, revision)
    for _, run in sorted(eligible, key=lambda pair: (pair[0], pair[1]["id"]), reverse=True):
        run_id = run["id"]
        head = run["head_sha"]
        require(
            type(run_id) is int and run_id > 0
            and run["path"] == REPORT_WORKFLOW and run["head_branch"] == "main"
            and run["head_repository"]["full_name"] == repository
            and run["event"] in REPORT_EVENTS and run["status"] == "completed"
            and isinstance(head, str) and SHA_RE.fullmatch(head) is not None,
            "pending_deployment_report_workflow_invalid",
        )
        # A dispatch from a tag named main also reports head_branch "main".
        if head not in main_history:
            continue
        artifacts = gh_json(
            "api", f"repos/{repository}/actions/runs/{run_id}/artifacts?name={REPORT_ARTIFACT}",
        )["artifacts"]
        require(isinstance(artifacts, list) and len(artifacts) <= 1, "pending_deployment_report_artifact_ambiguous")
        if not artifacts or artifacts[0]["expired"] or utc_timestamp(artifacts[0]["created_at"]) < merged_at:
            continue
        artifact = artifacts[0]
        require(artifact["name"] == REPORT_ARTIFACT, "pending_deployment_report_artifact_identity_invalid")
        with tempfile.TemporaryFile() as archive:
            download_artifact(repository, artifact, archive)
            with ZipFile(archive) as zipped:
                value = json.loads(zipped.read("rebind-smoke-report.json"), object_pairs_hook=unique_json_object)
        require(
            isinstance(value, dict) and value.get("schema") == REPORT_SCHEMA
            and value.get("reconciled") is True and isinstance(value.get("records"), list),
            "pending_deployment_report_records_invalid",
        )
        return value["records"]
    return []


def latest_successful_pages_run(root: Path, revision: str, repository: str) -> int | None:
    """Return the newest successful Pages workflow run that built a trusted main commit."""
    runs = gh_json(
        "api", f"repos/{repository}/actions/workflows/deploy.yml/runs?branch=main&status=success&per_page=20",
    )["workflow_runs"]
    require(isinstance(runs, list) and len(runs) <= 20, "pending_deployment_pages_run_list_invalid")
    main_history = main_first_parents(root, revision)
    for run in runs:
        require(
            run["path"] == ".github/workflows/deploy.yml" and run["status"] == "completed"
            and run["conclusion"] == "success" and run["head_branch"] == "main"
            and type(run["id"]) is int and run["id"] > 0,
            "pending_deployment_wrong_pages_run",
        )
        # Skip a fork pull request, a tag named main, or any other untrusted run.
        if (run["head_repository"]["full_name"] == repository and run["event"] in PAGES_EVENTS
                and run["head_sha"] in main_history):
            return run["id"]
    require(not runs, "pending_deployment_pages_run_not_on_main")
    return None


def successful_deployments(repository: str, merged_at, reported: set[int]):
    """Find Pages success statuses within the landing window, newest first."""
    last_created = None
    for page in count(1):
        deployments = public_json(f"repos/{repository}/deployments?environment=github-pages&ref=main&per_page=100&page={page}")
        require(isinstance(deployments, list), "pending_deployment_pages_deployments_invalid")
        for deployed in deployments:
            created = utc_timestamp(deployed["created_at"])
            require(last_created is None or created <= last_created, "pending_deployment_pages_deployments_out_of_order")
            last_created = created
            if deployed["id"] not in reported:
                reported.add(deployed["id"])
                statuses = deployment_statuses(repository, deployed["id"], public=True)
                success = next((item for item in statuses if item.get("state") == "success"), None)
                if success and utc_timestamp(success["created_at"]) >= merged_at:
                    yield deployed, success, statuses[0]["state"] != "success"
            # The Pages workflow serializes every deployment. At most the
            # most recent pre-landing deployment can finish inside the window.
            if created < merged_at:
                return
        if len(deployments) < 100:
            return


def reviewed_landing(root: Path, path: str, repository: str, revision: str, rebind: dict, spec: dict) -> dict:
    number = spec["pull_request"]
    pr = public_json(f"repos/{repository}/pulls/{number}")
    require(pr["merged"] is True and pr["base"]["ref"] == "main", "pending_deployment_pr_not_landed")
    merge_sha = pr["merge_commit_sha"]
    require(SHA_RE.fullmatch(merge_sha) is not None, "pending_deployment_merge_sha_invalid")
    require(git(root, "merge-base", merge_sha, revision).decode().strip() == merge_sha,
            "pending_deployment_landing_not_in_main")
    record_path = rebind_path(path)
    require(tree_entry(root, merge_sha, record_path) == tree_entry(root, revision, record_path),
            "pending_deployment_record_changed_after_landing")
    validate_landed_transition(root, merge_sha, rebind)
    return {"pull_request": number, "merge_sha": merge_sha, "merged_at": pr["merged_at"]}


def check_render(site: str, route: str, spec: dict, read_html) -> dict:
    url = site + route
    raw = read_html(url)
    html = raw.decode("utf-8")
    checks = {check: check in html for check in spec["expect"]}
    require(all(checks.values()), "pending_deployment_expected_strings_missing")
    return {
        "url": url, "html_sha256": hashlib.sha256(raw).hexdigest(),
        "checks": checks, "links": check_links(site, url, html, spec["links"], read_html),
    }


def report_smoke(root: Path, path: str, repository: str, revision: str, row, rebind: dict,
                 spec: dict, landed: dict, deadline, run_id: int | None, reporter_id: int | None,
                 *, deployment_id: int | None = None) -> dict:
    require(committed_inputs(root, revision, path, row) == rebind["new"], "pending_deployment_transition_changed")
    deployed = active_deployment(repository, public=True)
    actual_run = int(deployed["run"]["url"].rsplit("/", 1)[-1])
    require((run_id is None or actual_run == run_id) and (deployment_id is None or deployed["id"] == deployment_id),
            "pending_deployment_superseded_pages_run")
    run = pages_run(repository, actual_run, deployed)
    head = run["head_sha"]
    require(SHA_RE.fullmatch(head) is not None, "pending_deployment_deployed_head_invalid")
    merge_sha = landed["merge_sha"]
    require(git(root, "merge-base", merge_sha, head).decode().strip() == merge_sha,
            "pending_deployment_deploy_predates_landing")
    deployed_row = committed_rows(root, head).get(path)
    require(smoke_status(deployed_row) == "pending"
            and committed_inputs(root, head, path, deployed_row) == rebind["new"]
            and tree_entry(root, head, rebind_path(path)) == tree_entry(root, revision, rebind_path(path)),
            "pending_deployment_deployed_transition_mismatch")
    site = f"https://{repository.split('/')[1]}/"
    require(deployed["environment_url"].rstrip("/") + "/" == site,
            "pending_deployment_pages_environment_mismatch")
    route = page_route(git(root, "show", f"{head}:{DOCS}/{path}"), f"{DOCS}/{path}")
    routes = {route, *(urldefrag(link)[0] for link in spec["links"])}
    artifact, bodies = artifact_html(repository, actual_run, routes)
    checked = {}

    def verified_live_html(url: str) -> bytes:
        relative = url.removeprefix(site)
        expected = bodies[relative]
        body = live_html(url)
        require(body == expected, f"pending_deployment_served_html_mismatch: {relative}")
        checked[relative] = hashlib.sha256(expected).hexdigest()
        return body

    result = check_render(site, route, spec, verified_live_html)
    require(active_deployment(repository, public=True) == deployed, "pending_deployment_superseded_during_smoke")
    retrieved = utc_now()
    require(retrieved < deadline, "pending_deployment_overdue")
    receipt = {
        "schema": "kubedojo.pending_deployment_smoke.v2",
        "page": f"{DOCS}/{path}",
        "page_digest": f"sha256:{rebind['new']['page']}",
        "transition": rebind["new"],
        "record_sha256": hashlib.sha256(git(root, "show", f"{revision}:{rebind_path(path)}")).hexdigest(),
        "reporter_run_id": reporter_id,
        "landed": landed,
        "effective_deadline": deadline.isoformat(),
        "publication": {"http": {
            **result,
            "status": 200,
            "retrieved_at": retrieved.isoformat(),
            "environment_url": site,
            "deployment_id": deployed["id"],
            "deployment": {**deployed["run"], "id": actual_run, "completed_at": run["updated_at"]},
            "served_revision": head,
            "pages_artifact": artifact,
            "served_html_sha256": checked,
        }},
    }
    if reporter_id is not None and (path, spec["pull_request"]) != (PILOT_PAGE, PILOT_PR):
        require(smoke_receipt_error(receipt, rebind, receipt["record_sha256"], retrieved) is None,
                "pending_deployment_report_receipt_invalid")
    return receipt


SUPERSEDED = "pending_deployment_superseded_before_verification"


def pass_report(item: dict, receipt: dict) -> dict:
    return {**item, "status": "pass", "receipt": receipt, "receipt_sha256": digest(canonical_json(receipt) + b"\n")}


def reconcile_deployments(
    root: Path, revision: str, repository: str, row, rebind: dict, spec: dict, landed: dict,
    deadline, reporter_id: int, previous: list, item: dict,
) -> list[dict]:
    path = item["path"]
    transition = {
        "landing_sha": landed["merge_sha"],
        "record_sha256": hashlib.sha256(git(root, "show", f"{revision}:{rebind_path(path)}")).hexdigest(),
    }
    item = {**item, **transition}
    reported = {
        outcome["deployment_id"]: outcome
        for outcome in previous
        if outcome.get("path") == path and all(outcome.get(key) == value for key, value in transition.items())
        and type(outcome.get("deployment_id")) is int
        and (outcome["status"] == "pass" or outcome.get("reason") == SUPERSEDED)
    }
    results = list(reported.values())
    for outcome in results:
        if outcome["status"] == "pass":
            receipt = outcome["receipt"]
            require(
                receipt["publication"]["http"]["deployment_id"] == outcome["deployment_id"]
                and digest(canonical_json(receipt) + b"\n") == outcome["receipt_sha256"],
                "pending_deployment_prior_receipt_digest_mismatch",
            )
    try:
        for deployed, success, inactive in successful_deployments(
            repository, utc_timestamp(landed["merged_at"]), set(reported),
        ):
            outcome = {**item, "deployment_id": deployed["id"]}
            try:
                run_id = deployment_run_id(repository, success)
                run = main_workflow_run(repository, run_id, ".github/workflows/deploy.yml")
                if run["status"] != "completed":
                    continue
                outcome["pages_run_id"] = run_id
                require(run["conclusion"] == "success" and run["head_sha"] == deployed["sha"],
                        "pending_deployment_wrong_pages_run")
                outcome["deployed_revision"] = deployed["sha"]
                require(not inactive, SUPERSEDED)
                require(utc_now() < deadline, "pending_deployment_overdue")
                receipt = report_smoke(root, path, repository, revision, row, rebind, spec, landed,
                                       deadline, run_id, reporter_id, deployment_id=deployed["id"])
                outcome = pass_report(outcome, receipt)
            except REPORT_ERRORS as exc:
                reason = refusal_reason(exc)
                if reason in {"pending_deployment_superseded_pages_run", "pending_deployment_superseded_during_smoke"}:
                    reason = SUPERSEDED
                outcome.update(status="overdue" if reason == "pending_deployment_overdue" else "failure", reason=reason)
            results.append(outcome)
    except REPORT_ERRORS as exc:
        results.append({**item, "reason": refusal_reason(exc)})
    if utc_now() >= deadline:
        results.append({**item, "status": "overdue", "reason": "pending_deployment_overdue"})
    elif not results:
        results.append({**item, "reason": "pending_deployment_no_qualifying_pages_deployment"})
    return results


def report_pending(root: Path, revision: str, repository: str, run_id: int | None, reporter_id: int | None,
                   *, scheduled: bool = False) -> dict:
    rows = committed_rows(root, revision)
    report = {"schema": REPORT_SCHEMA, "revision": revision, "pages_run_id": run_id, "records": []}
    unresolved = unresolved_paths(root, revision, rows)
    trustworthy_snapshot = True
    for path in sorted(unresolved):
        item = {"path": path, "status": "failure"}
        try:
            rebind = load_rebind(root, revision, path)
            spec = pending_spec(rebind)
            item["lead"] = spec["lead"]
            if smoke_status(rows[path]) == "fail":
                report["records"].append({**item, "reason": "pending_deployment_awaiting_reviewed_recovery"})
                continue
            landed = reviewed_landing(root, path, repository, revision, rebind, spec)
            merged = utc_timestamp(landed["merged_at"])
            deadline = effective_deadline(spec, merged)
            item["effective_deadline"] = deadline.isoformat()
            require(merged <= utc_now(), "pending_deployment_landing_in_future")
            if scheduled:
                try:
                    previous = previous_reports(root, revision, repository, reporter_id, merged)
                except REPORT_ERRORS as exc:
                    item["history_error"] = refusal_reason(exc)
                    reason = "pending_deployment_overdue" if utc_now() >= deadline else "pending_deployment_previous_report_unavailable"
                    raise ValueError(reason) from exc
                report["records"].extend(reconcile_deployments(
                    root, revision, repository, rows[path], rebind, spec, landed,
                    deadline, reporter_id, previous, item,
                ))
                continue
            require(utc_now() < deadline, "pending_deployment_overdue")
            receipt = report_smoke(root, path, repository, revision, rows[path], rebind, spec,
                                   landed, deadline, run_id, reporter_id)
            item = pass_report(item, receipt)
        except REPORT_ERRORS as exc:
            trustworthy_snapshot = False
            reason = refusal_reason(exc)
            item.update(status="overdue" if reason == "pending_deployment_overdue" else "failure", reason=reason)
        report["records"].append(item)
    for path, row in sorted(rows.items()):
        ref = adoption_reference(row.entry) if smoke_status(row) == "pass" else None
        if ref and (reason := landed_adoption_error(root, revision, path, ref)):
            item = {"path": path, "status": "failure", "reason": reason}
            try:
                item["lead"] = pending_spec(load_rebind(root, revision, path))["lead"]
            except REPORT_ERRORS:
                pass
            report["records"].append(item)
    if scheduled:
        report["reconciled"] = trustworthy_snapshot
        try:
            report["pages_run_id"] = latest_successful_pages_run(root, revision, repository)
        except REPORT_ERRORS as exc:
            report["records"].append({"status": "failure", "reason": refusal_reason(exc)})
    return report


def replay_pilot(root: Path, repository: str, run_id: int) -> dict:
    receipt = json.loads(git(root, "show", f"HEAD:{PILOT_SMOKE}"), object_pairs_hook=unique_json_object)
    landed = receipt["landed"]
    http = receipt["publication"]["http"]
    revision = landed["merge_sha"]
    record = load_rebind(root, revision, PILOT_PAGE)
    spec = pending_spec(record)
    recorded_landing = reviewed_landing(root, PILOT_PAGE, repository, revision, record, spec)
    recorded_landing["merged_at"] = utc_timestamp(recorded_landing["merged_at"]).isoformat()
    require(recorded_landing == landed, "pending_deployment_historical_landing_mismatch")
    require(http["deployment"]["url"].endswith(f"/{run_id}"), "pending_deployment_historical_wrong_pages_run")
    deployed = deployment_status(
        repository, public_json(f"repos/{repository}/deployments/{http['deployment_id']}"), historical=True, public=True,
    )
    require(deployed is not None, "pending_deployment_historical_deployment_mismatch")
    pages_run(repository, run_id, deployed)
    require(deployed["run"] == http["deployment"] and deployed["environment_url"] == http["environment_url"],
            "pending_deployment_historical_deployment_mismatch")
    site = http["environment_url"]
    route = http["url"].removeprefix(site)
    artifact, bodies = artifact_html(repository, run_id, {route, *(urldefrag(link)[0] for link in spec["links"])})
    rendered = check_render(site, route, spec, lambda url: bodies[url.removeprefix(site)])
    require(all(value == http[key] for key, value in rendered.items()), "pending_deployment_historical_html_mismatch")
    if error := pilot_smoke_error(receipt, record, utc_timestamp(http["retrieved_at"])):
        raise ValueError(error)
    return {"status": "pass", "historical": True, "path": PILOT_PAGE, "pages_run_id": run_id,
            "served_revision": deployed["run"]["headSha"], "pages_artifact": artifact, **rendered}


def report_command(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(description="Report unresolved pending deployment rebinds without writing repository data.")
    parser.add_argument("--repo-root", type=Path, default=ROOT)
    parser.add_argument("--revision", default="HEAD")
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument("--deployment-run", type=int)
    modes.add_argument("--scheduled", action="store_true")
    parser.add_argument("--historical-pilot", action="store_true")
    parser.add_argument("--output", type=Path)
    args = parser.parse_args(argv)
    if args.historical_pilot and not args.deployment_run:
        parser.error("--historical-pilot requires --deployment-run")
    root = args.repo_root.resolve()
    try:
        if args.historical_pilot:
            report = replay_pilot(root, PILOT_REPOSITORY, args.deployment_run)
        else:
            require(args.revision == "HEAD" or SHA_RE.fullmatch(args.revision), "pending_deployment_report_revision_invalid")
            revision = git(root, "rev-parse", args.revision).decode().strip()
            reporter_id = os.environ.get("GITHUB_RUN_ID")
            if args.scheduled:
                require(reporter_id and re.fullmatch(r"[1-9][0-9]*", reporter_id), "pending_deployment_reporter_run_id_missing")
                # A rerun keeps its original place in the creation-ordered run list,
                # which a later run may not read back to, so it never publishes a
                # complete report. Recovery dispatches a new run on main instead.
                require(os.environ.get("GITHUB_RUN_ATTEMPT") == "1", "pending_deployment_report_rerun_refused")
            report = report_pending(root, revision, PILOT_REPOSITORY, args.deployment_run,
                                    int(reporter_id) if reporter_id else None, scheduled=args.scheduled)
    except REPORT_ERRORS as exc:
        report = {"schema": REPORT_SCHEMA, "records": [{"status": "failure", "reason": refusal_reason(exc)}]}
    if args.output:
        output = args.output.resolve()
        if output.is_relative_to(root):
            parser.error("report output must be outside the repository")
        with output.open("xb") as stream:
            stream.write(canonical_json(report) + b"\n")
    records = report.get("records")
    if records == []:
        print("No unresolved pending records")
    else:
        print(json.dumps(report, ensure_ascii=False))
    return int(any(item["status"] != "pass" for item in (records or [])))


def main(argv: list[str] | None = None) -> int:
    argv = sys.argv[1:] if argv is None else argv
    if argv[:1] == ["report"]:
        return report_command(argv[1:])
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--repo-root", type=Path, default=ROOT)
    parser.add_argument("--repository", default=PILOT_REPOSITORY)
    parser.add_argument("--page", required=True, help="Committed src/content/docs page; route comes from slug or file path")
    checks = parser.add_mutually_exclusive_group(required=True)
    checks.add_argument("--expect", action="append", help="Exact string required in live HTML; repeat for each check")
    checks.add_argument("--pending-rebind", action="store_true", help="Use the reviewed CN101 pilot checks and bind evidence to its landing")
    parser.add_argument("--output", type=Path, required=True, help="New named JSON under docs/content-upgrade/reviews/")
    args = parser.parse_args(argv)
    try:
        root = args.repo_root.resolve()
        output = review_output(root, args.output)
        if args.pending_rebind:
            require(output == root / PILOT_SMOKE, f"pending rebind output must be {PILOT_SMOKE}")
        value = record(root, args.page, args.expect or [], args.repository, pending_rebind=args.pending_rebind)
        write_json(output, value)
        print(json.dumps(value["publication"]["http"]))
        return 0
    except (OSError, ValueError, KeyError, TypeError, AttributeError, Refusal, subprocess.SubprocessError) as exc:
        action = "\nKeep acceptance withheld and route reviewed recovery to the pilot lead." if args.pending_rebind else ""
        parser.exit(1, f"refused: {exc}{action}\n")


if __name__ == "__main__":
    raise SystemExit(main())
