# KubeDojo content upgrade: evidence and acceptance contract

## Scope and authority

This contract applies to every existing KubeDojo content page in `src/content/docs/`: English and Ukrainian hubs, modules, labs, and AI-history chapters. It governs the upgrade program; it does not replace `docs/quality-rubric.md`, `.claude/rules/durable-vendor-content.md`, or `docs/research/ai-history/TEAM_WORKFLOW.md`. Those documents remain binding. The 2026-09-04 audit is a planning baseline, not proof that any page is technically correct, deployed, or historically verified.

Facts, real incidents, quotations, metrics, dates, provider behavior, and causal claims require evidence. A teaching story may be fictional only when marked `Hypothetical scenario:`; a simulation must say what is simulated. Do not manufacture mysteries, clues, dialogue, motives, gamification, or “observed” output. Equations must be checked and their assumptions stated. Analogies must state where they stop matching the system. Discovery, prediction, and diagnosis are welcome learning activities, but the learner must not be misled about what is real.

## Record and status rules

Create one inventory record per page with canonical path, locale, page kind, source revision, owner, disposition, and evidence links. Every evidence layer below gets its own `pending`, `pass`, `fail`, `unknown`, or justified `not-applicable` status. A missing log, unavailable reviewer, stale source, or unrun lab is `unknown`, never `pass`. A directory name, frontmatter flag, green heuristic score, review request, or completion click never upgrades another layer.

Workflow labels such as `capacity_plan_anchored`, `prose_ready`, or `accepted` are evidence-backed states within their workflow; they are not substitutes for this record or for deployed and learner evidence.

Every page starts as **unreviewed**. Once the relevant review establishes a disposition, record exactly one of:

- **retain**: the current scope is supported by review evidence and no evidenced defect requires a change. Retain does not claim that untested layers passed.
- **revise**: a named factual, source, audience, structure, route, accessibility, translation, or lab defect requires a bounded correction. Record the finding and the changed behavior.
- **expand**: a specific missing outcome, transition, practice opportunity, or supported coverage layer is evidenced by the audit, review, or learner observation. Name the evidence and the intended learner change.

There is no quota of rewrites or expansions, and no page must add a mystery or gamification layer to pass. Do not rewrite to satisfy line counts, headings, or a word floor. A review-backed retain decision can coexist with an unrun lab, but that page is not fully accepted; disposition and layer acceptance remain separate. Learner research is required only to support claims about measured learner improvement, not as an invented gate for every technical correction.

## Independent evidence layers

| Layer | What must be shown | Passing evidence and boundary |
|---|---|---|
| **Page presence** | The intended page and route exist. | A reproducible inventory (`rg --files` or equivalent), canonical path, frontmatter, and resolved source links. An exact EN/UK counterpart proves presence only; it proves neither fidelity nor freshness. |
| **Structural checks** | The source is parseable and follows repository conventions. | Deterministic checker/build output covering frontmatter, sidebar/order, headings, links, MDX/code fences, complexity marker, and accessible assets as applicable. A structural pass says nothing about truth, pedagogy, deployment, or runnable behavior. |
| **Technical and source verification** | Claims and examples are correct for their stated scope. | New English curriculum lessons (`module-*.md`, excluding `uk/`, `ai-history/`, hubs, split pilots, and site pages) may use one compact `kubedojo.source_acceptance.v2` record in `docs/content-upgrade/page-reviews.json` (exact page digest, version taught, official HTTPS source links, per-model checks, faults and repairs, fresh independent cross-family `all_facts_verified` outcome with evidence link, and bound hosted exercise proof or justified `not_applicable`; see [`source-receipt-procedure.md`](source-receipt-procedure.md#compact-source-record-for-new-english-lessons-kubedojosource_acceptancev2)). Existing `v1` records, hubs, chapters, and split pilots keep the legacy citation-seed and per-claim verdict record with page/section/figure/URL anchors, dates for volatile claims, and checked command/version assumptions. The rubric citation gate applies before a module can receive a 4/5 or 5/5; every real war story has an explicit citation or `Source:` line. Vendor facts live in dated snapshots/Rosetta tables and are web/browser-rechecked against current upstream documentation. A source list alone is insufficient. Record equation checks, analogy limits, and whether outputs are illustrative or actually observed. |
| **Editorial review** | The page teaches its stated outcomes at the target complexity. | A fresh review using the current module/lab rubric, including per-dimension floors and applicable sum thresholds, with text-level findings and a disposition. The reviewer must be independent of the author’s model family. Use the live catalog, routing, health, and quota signals; an unavailable family is an evidence gap. Do not close on a green heuristic or metadata readiness score. |
| **Lab execution** | A lab works and tests understanding. | From a clean, documented environment, record setup, exact commands, environment/fixture or provider identity, stdout/stderr, expected-versus-observed results, failure injection where promised, hints, and reset/cleanup. Validate behavior and reasoning, not object existence. Fixture-backed execution proves fixture behavior only; label provider simulations and never imply a real provider call. An unrun or partially run lab remains unverified. |
| **Translation fidelity** | The Ukrainian page serves the same learner and intent as its English source. | Pin both source revisions. A bilingual reviewer checks outcomes, terminology, prose meaning, commands/paths, diagrams, quiz explanations, lab steps, and fallback links. Record unresolved drift and intentional English fallback. File-count parity is presence evidence, not translation acceptance. |
| **Deployed smoke** | Published pages match the reviewed source and function for readers. | Record build commit, deployment environment, URL, timestamp, and smoke results for representative EN, UK, book, route, link, asset, and lab surfaces. A local source check or successful build does not prove deployment; an unreachable or mismatched deployment is `unknown`/`fail`. |
| **Learner data** | The claimed learner improvement is real and bounded. | With consent and privacy-safe records, report route/page revision, cohort and sample size, time to first success, setup failures, hint use, unfamiliar transfer, delayed explanation/recall, and confusion/boredom observations. Page views and completion clicks are not mastery. Small qualitative pilots support findings to test, not population effect sizes. |

## Closure sequence

For a choose-one-path exercise, execute the declared applicable learner path,
including its required verification and cleanup. Other supported OS/shell branches
may remain source-checked and explicitly unexecuted; do not claim observed behavior
there. A branch essential to the stated outcome still needs applicable execution.
A desktop-inspection tool restriction does not itself create a requirement for a
separate GUI demonstration. Missing evidence of an actual required action remains
unknown. Do not replace required exercise execution with source links alone.

For each wave, freeze the inventory and dispositions, run structural checks, verify technical/source claims, obtain independent editorial review, execute applicable labs, review translations, and then perform deployed smoke. Attach the evidence packet: inventory, command/checker logs, claim matrix, review verdicts, lab receipts, translation report, and deployment record. Add learner evidence when claiming an improvement in completion, understanding, transfer, or retention. Close only when every applicable layer is `pass` and no material finding is unresolved; otherwise retain the explicit status and blocker. A page’s content acceptance must not be represented as deployment or learner success.

## Acceptance guard

The required check "Unit tests (pytest)" runs `scripts/quality/acceptance_guard.py`
on every pull request (#4099). The step takes the guard from the base commit,
so a pull request cannot weaken it. Both trees are extracted from exact committed
bytes. The base tree's builder (`scripts/quality/content_coverage.py` and its
imports) evaluates the base and GitHub's merge candidate. The guard compares the
whole English accepted set, not only the touched pages, and fails when:

- a base-accepted path is no longer accepted (a **loss**). The CN101 pilot
  below can defer deployed smoke for one exact transition. A page listed with
  its exact base text hash in `docs/content-upgrade/reopened.json` in the base
  tree is reported as **REOPENED** instead of failing. An unlisted ledger-only
  reset such as #3797 fails on every removed path.
- a base-accepted path still reports accepted, but its page bytes, citation-seed
  bytes or ledger row changed (a **re-stamp**). The guard reports **REBOUND**
  when the base has an independently reviewed rebind record for that exact
  transition. A missing or mismatched record fails the re-stamp.
- a change under `scripts/quality` makes the candidate builder drop an
  acceptance on the unchanged base data (a **builder reclassification**).

The guard reports, but does not fail on, acceptance gains and receipts that
newly turn `stale` on pages that are not accepted. Bulk presentation pull
requests therefore stay mergeable and still show their evidence cost. When the
ledger, content, seed, split registry, pilot files and `scripts/quality` trees
are identical, a no-op fast path passes. A missing commit, a failed extraction or an unusable base inventory
is a refusal (exit 2), never a pass. The first run without a guard at the base
uses the candidate copy and says so.

The step summary is the report. It shows the base and candidate SHAs, the
accepted counts and one line per gain, loss, re-stamp, rebound, reopened page,
builder reclassification and newly stale receipt, with the changed inputs (`page`, `seed`,
`ledger_row`) and the builder's reasons. Run it locally with
`.venv/bin/python -I -B scripts/quality/acceptance_guard.py --base <sha> --head <sha>`.

### Reopen accepted pages

When the owner authorizes revising already-accepted English pages, list them in
`docs/content-upgrade/reopened.json` (`schema`: `kubedojo.acceptance_reopened.v1`).
Each entry under `pages` records three fields: the page's docs-relative `path`,
the 64-character lowercase hex SHA-256 of its accepted base bytes (`page_sha256`),
and the GitHub `order` link authorizing the reopening.

The guard reads this file from the base tree to decide which pages may reopen,
and checks the candidate's list for its form only, so a pull request can neither
open a page for itself nor land a malformed list. A listed page whose
accepted base text matches `page_sha256` may become not accepted in the
candidate and is reported as **REOPENED** with its order link. Unlisted pages,
listed pages whose base hash differs, re-stamps without a base rebind record,
and builder changes that drop acceptances still fail; a missing file preserves
normal behavior, and any malformed file or missing field in either list is a
refusal (exit 2).

### Rebind a page acceptance

> **Legacy seeded `v1` records only:** Rebind records under
> `docs/content-upgrade/rebinds/` require a committed citation seed (`old.seed`
> and `new.seed`) and remain for legacy `kubedojo.source_acceptance.v1` pages.
> Accepted seedless compact `v2` English lessons are still guarded against
> losses, proof-file drift (`scripts/labs/proofs/`), and silent re-stamps; to
> revise one, use the documented [authorized reopen](#reopen-accepted-pages)
> flow (`docs/content-upgrade/reopened.json`) followed by fresh acceptance.

1. The content PR author prepares the final page bytes, citation seed and ledger
   row for the prospective merge candidate. The builder must accept this row
   with its current embedded `source_acceptance` receipt. The receipt's author
   family identifies the page author family for the rebind check. Use the
   canonical families from the source-acceptance procedure, such as `openai`,
   `anthropic`, or `google`. The guard resolves supported aliases before it
   checks independence and rejects unrecognized families.
2. The author drafts a record for the exact transition and links the old and new
   inputs in its record PR. An independent reviewer outside the page author
   family checks the surviving claims, evidence scope and receipt against those
   inputs, then records an `APPROVE` verdict for the digest of that receipt. The
   author records the review's identity, family and durable reference in the
   record. The record PR follows normal review and landing gates.
3. Merge the record PR first. The content PR then lands with the page, seed if
   changed, and the reviewed ledger row. CI reads the record from the content
   PR's actual base commit. If either side's inputs drift, review and land an
   updated record before retrying. Any loss of builder acceptance still fails.

Store one UTF-8 JSON record per page at
`docs/content-upgrade/rebinds/<page-relative-path>.json`, where the path is
relative to `src/content/docs` and retains its `.md` or `.mdx` extension.
Use the full page-relative path in `path`. The `<sha256>` placeholders below
stand for 64 lowercase hexadecimal characters without a `sha256:` prefix.

```json
{
  "schema": "kubedojo.acceptance_rebind.v1",
  "path": "prerequisites/cloud-native-101/index.md",
  "old": { "page": "<sha256>", "seed": "<sha256>", "ledger_row": "<sha256>" },
  "new": { "page": "<sha256>", "seed": "<sha256>", "ledger_row": "<sha256>" },
  "review": {
    "identity": "<reviewer identity>",
    "family": "<reviewer family>",
    "reference": "<durable review reference>",
    "verdict": "APPROVE",
    "receipt_sha256": "<sha256>"
  }
}
```

Hash the exact committed page and seed bytes. For `ledger_row`, hash the single
page object from `page-reviews.json`. When `pages` is an object keyed by path,
set the row's `path` to that key before hashing. For `receipt_sha256`, hash the
row's embedded `source_acceptance` object. Serialize both objects as UTF-8 JSON
with sorted keys, unescaped non-ASCII characters, comma and colon separators
without spaces, and no trailing newline. In Python this is
`json.dumps(value, sort_keys=True, ensure_ascii=False, separators=(",", ":")).encode("utf-8")`.

### Admit one pending deployment rebind

Assign the owning stream's driver as lead. The lead's successor takes over
through the stream handoff. Admit at most one unresolved pending page across
the program. An overdue page or a failed page whose record is still present
occupies the slot. The admission stop leaves reporting and reviewed recovery
available. Use the ordinary reviewed rebind route for seed-only or ledger-only
changes. Pending rebinds exclude split overviews, lessons, and supporting pages.

Prepare the page's exact candidate row with `independent_statuses.deployed_smoke` set to
`pending` and every other applicable layer passing. Retain the source receipt
and lead acceptance references for those exact page and seed bytes. Hash the
pending row as `new.ledger_row`. Add a `pending_deployment` object to the
record and include it in the independent review. The example uses the CN101
pilot's PR and deadline.

```json
{
  "pull_request": 4315,
  "lead": "KubeDojo stream driver for epic:13636",
  "deadline": "2026-12-08T18:00:00Z",
  "expect": ["<exact HTML text from the changed hub content>"],
  "links": [
    "prerequisites/cloud-native-101/module-1.1-what-are-containers/",
    "prerequisites/cloud-native-101/module-1.2-docker-fundamentals/",
    "prerequisites/cloud-native-101/module-1.3-what-is-kubernetes/",
    "prerequisites/cloud-native-101/module-1.4-cloud-native-ecosystem/",
    "prerequisites/cloud-native-101/module-1.5-monolith-to-microservices/",
    "prerequisites/kubernetes-basics/module-1.1-first-cluster/#set-up-the-tools-for-your-platform",
    "prerequisites/kubernetes-basics/"
  ]
}
```

Use reviewed text from the changed HTML in `expect`. List the affected
destinations and anchors in `links`. Use paths relative to the published site
root, with a trailing slash before each fragment. Record an absolute UTC
deadline. Once the PR lands, the effective deadline is the earlier of that
deadline and GitHub's merge timestamp plus 24 hours.

Merge the independently reviewed record first. Then land the exact page,
seed, and pending row in the PR named by the record. The guard reports
**PENDING DEPLOYMENT**. Coverage withholds acceptance until a separate reviewed
PR adopts the passing smoke receipt.

### Find the report and adopt passing evidence

The **Pending rebind smoke report** workflow runs after each **Deploy to
GitHub Pages** run on `main` completes, as a `workflow_run` event. Its job
skips a Pages run that did not succeed. GitHub can delay or drop scheduled
runs, so the schedule every 15 minutes, at minutes 13, 28, 43, and 58 UTC
each hour, is only a backstop. If neither trigger produced a report after a
deployment, dispatch the workflow on `main` by hand. Each event starts the
same job: it checks out `refs/heads/main` and reads nothing from the Pages
run that triggered it, so a trigger only decides when the reporter runs.
Runs share one job-level concurrency group, so at most one waits; the newest
waiting run replaces an older one and still checks every deployment.
It reads unresolved records from `main` and checks each successful Pages
deployment since the corresponding rebind landed. The workflow resumes from
the previous report artifact and checks the deployment history across missed
runs. Each superseded deployment that lacked live verification gets a failure
with its own deployment ID.

For the active qualifying deployment, the workflow checks the landing and
the recorded transition. It compares live HTML for the page and its linked
routes with HTML from the same Pages run's verified artifact. The workflow
checks the deadline even when Pages has no qualifying deployment.

The run publishes a `rebind-smoke-report` artifact for a complete
reconciliation and a job summary with the report digest. If the run could
not complete the reconciliation, it uploads `rebind-smoke-report-incomplete`
when a report exists. The next run looks for a complete snapshot in three
bounded lists of this repository's completed runs of this workflow on `main`,
one each for `workflow_run`, `schedule` and `workflow_dispatch`. Each list
reads up to five pages of 100 runs, newest first, because a busy day can
have more than 100 Pages runs. It ignores a run whose
commit is not in `main`'s first-parent history, because a dispatch from a tag
named `main` also shows the branch name `main`. If any list is cut off
before it reaches a run created before the landing, the run fails without
reusing any snapshot. A rerun keeps its original place in those lists, so a
rerun of a reporter run fails with `pending_deployment_report_rerun_refused`
and uploads no complete report. To recover, dispatch a new run on `main`.
The report job checks that the dispatched ref is `refs/heads/main`. GitHub
runs the workflow file from the dispatched ref, so that check is a convenience
and proves nothing about a run. A failed or overdue record gives the lead and
reason in the summary and fails the run.
The owning stream and the CTO can track failures and missing runs in
Actions or with these commands. The last one is the manual fallback.

```bash
gh run list --workflow rebind-smoke-report.yml --limit 10
gh run list --workflow rebind-smoke-report.yml --event workflow_run --limit 5
gh run list --workflow rebind-smoke-report.yml --event schedule --limit 5
gh workflow run rebind-smoke-report.yml --ref main
```

Check the latest successful Pages run against the ID in the next report. The
report selects the newest successful Pages run of a commit in `main`'s
first-parent history.
Escalate a missing report or deployment ID to the CTO. An empty
successful report says **No unresolved pending records** and gives the selected
Pages run ID.

For adoption, verify the reporter run on GitHub and download its artifact
into scratch space. Confirm the receipt came from the expected workflow and
the run's event is `workflow_run`, `schedule` or `workflow_dispatch`. Do not
trust the branch
name the run shows. Set `run` to the reporter run ID and confirm that its
commit is in `main`'s first-parent history:

```bash
head_sha=$(gh run view "$run" --json headSha --jq .headSha)
git fetch origin main
git rev-list --first-parent origin/main | grep -qx "$head_sha" && echo trusted-main
```

Check the receipt's deployment ID, successful
Pages run, served revision, record digest, and effective deadline. Confirm
that Pages still identifies the deployment as active. Use the recorded
`receipt_sha256` to verify the exact bytes you place at
`docs/content-upgrade/reviews/rebind-smoke/<page-path>/<landing-pr>.json`.
Set `page` to the ledger path and `deployment` to the active deployment ID.
Set `report` to the downloaded report and `receipt` to a new scratch file.
Extract the receipt and compare the hash.

```bash
jq -cS --arg page "$page" --argjson deployment "$deployment" \
  '.records[] | select(.path == $page and .deployment_id == $deployment and .status == "pass") | .receipt' \
  "$report" > "$receipt"
sha256sum "$receipt"
```

In the separate adoption PR, set only `deployed_smoke` to `pass` and
append `<receipt-path>#sha256:<digest>` to `evidence_refs`. Have the
resolver-selected independent reviewer verify the Actions artifact and the
exact adoption head before landing. CI checks the stored bindings offline.
After landing, coverage checks the first-parent adoption commit and its
GitHub-written committer timestamp. If the actual base already held
another unresolved page, or the adoption timestamp reached the deadline,
coverage withholds acceptance and the reporter flags the record. Branch
protection can still accept a merge whose earlier CI passed.

If smoke fails or the deadline expires, record the failure or expiry in a
reviewed PR and set `deployed_smoke` to `fail`. Keep acceptance withheld
through the fix or revert. Retire the failed record in a reviewed recovery
PR and check the recovery's live deployment before proposing a separate
acceptance PR. Escalate expiry or failed recovery to the CTO.

## Word-floor harmonization

The verifier no longer rejects on length (#3744). Length diagnostics and the AI-history `4k-7k`/natural-range labels are planning information, not acceptance gates; acceptance follows [`docs/review-contract.md`](../review-contract.md): concise material passes when nothing the learner needs is missing, and long material with padding does not. Expand only when verified evidence and learner need support it; document a naturally shorter page rather than padding it. Explicit caps approved separately still apply.
