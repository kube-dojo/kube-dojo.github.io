"""Record HTTP smoke evidence from the active GitHub Pages deployment only."""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import subprocess
import urllib.request
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urldefrag, urljoin

import yaml

from scripts.quality.acceptance_guard import (
    DOCS,
    LEDGER,
    PILOT_PAGE,
    PILOT_PR,
    PILOT_REPOSITORY,
    PILOT_SEED,
    PILOT_SMOKE,
    SHA_RE,
    Refusal,
    effective_deadline,
    load_rebind,
    parse_ledger_rows,
    pending_spec,
    pilot_smoke_error,
    smoke_status,
    unique_json_object,
    utc_now,
    utc_timestamp,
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
    return json.loads(subprocess.run(["gh", *args], capture_output=True, check=True).stdout)


def active_deployment(repository: str) -> dict:
    deployments = gh_json("api", f"repos/{repository}/deployments?environment=github-pages&per_page=1")
    require(isinstance(deployments, list) and bool(deployments), "no Pages deployment")
    deployment = deployments[0]
    statuses = gh_json("api", f"repos/{repository}/deployments/{deployment['id']}/statuses")
    require(isinstance(statuses, list) and bool(statuses) and statuses[0].get("state") == "success", "latest Pages deployment is not successful")
    match = re.fullmatch(rf"https://github.com/{re.escape(repository)}/actions/runs/(\d+)(?:/job/\d+)?", statuses[0].get("log_url", ""))
    require(match is not None, "Pages deployment has no workflow run provenance")
    run = gh_json("run", "view", match[1], "--repo", repository, "--json", "conclusion,headSha,status,url")
    require(run.get("conclusion") == "success" and run.get("status") == "completed", "Pages deployment run is not success")
    require(run.get("headSha") == deployment["sha"], "deployment run head mismatch")
    return {"id": deployment["id"], "environment_url": statuses[0]["environment_url"], "run": run}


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


def check_links(site: str, url: str, html: str, links: list[str]) -> dict[str, bool]:
    hub = PageLinks(html)
    targets = {urljoin(url, href) for href in hub.links}
    loaded = {url: hub}
    for link in links:
        target = site + link
        require(target in targets, f"required link missing from hub content: {link}")
        route, fragment = urldefrag(target)
        if route not in loaded:
            loaded[route] = PageLinks(live_html(route).decode("utf-8"))
        require(not fragment or fragment in loaded[route].ids, f"required anchor missing: {link}")
    return dict.fromkeys(links, True)


def live_pilot_inputs(root: Path, revision: str) -> dict:
    row = parse_ledger_rows(json.loads(
        git(root, "show", f"{revision}:{LEDGER}"), object_pairs_hook=unique_json_object
    )).get(PILOT_PAGE)
    require(smoke_status(row) == "pending", "pilot ledger is not pending deployment")
    return {
        "page": digest(git(root, "show", f"{revision}:{DOCS}/{PILOT_PAGE}")).removeprefix("sha256:"),
        "seed": digest(git(root, "show", f"{revision}:{PILOT_SEED}")).removeprefix("sha256:"),
        "ledger_row": row.digest,
    }


def record(root: Path, page: str, checks: list[str], repository: str, *, pending_rebind: bool = False) -> dict:
    require(re.fullmatch(r"[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+", repository) is not None, "invalid repository")
    raw, _ = committed_page(root, page)
    if pending_rebind:
        require(repository == PILOT_REPOSITORY and page == f"{DOCS}/{PILOT_PAGE}", "pending rebind is only for the CN101 pilot")
        require(not checks, "pending rebind uses the checks in the reviewed record")
        rebind = load_rebind(root, "HEAD", PILOT_PAGE)
        spec = pending_spec(rebind)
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
    text = raw.decode()
    frontmatter = yaml.safe_load(text.split("---", 2)[1]) if text.startswith("---\n") else {}
    route = (frontmatter or {}).get("slug")
    if not route:
        route = page.removeprefix("src/content/docs/").rsplit(".", 1)[0]
        route = route.removesuffix("/index")
        if route == "index":
            route = ""
    require(isinstance(route, str) and not any(c in route for c in (":", "?", "#", "\\")) and ".." not in route.split("/"), "invalid page route")
    url = site + route.strip("/") + ("/" if route.strip("/") else "")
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


def main(argv: list[str] | None = None) -> int:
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
