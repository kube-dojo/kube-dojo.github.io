# Record source and deployment evidence

Use this after a reviewed revision has landed. Follow the existing
[evidence layers](evidence-and-acceptance.md) and
[review contract](../review-contract.md). These tools record evidence; the lead
still owns page acceptance. Run from the checkout containing the committed page.
Use its primary checkout's `.venv/bin/python` when working in a linked worktree.
All CLI options are available through `--help`.

## Compact source record for new English lessons (`kubedojo.source_acceptance.v2`)

New English curriculum lessons (`src/content/docs/<track>/.../module-*.md`,
excluding `uk/`, `ai-history/`, hubs, split pilots, and site pages) — including
CKAD 0.1 — use **one short record**, about a printed page, stored directly in
the lesson row's `source_acceptance` slot in
`docs/content-upgrade/page-reviews.json`. No new citation seed under
`docs/citation-seeds/`, no packet file, and no separate bulky verdict or
source-acceptance JSON file are required for this route.

The fresh independent reader still checks every fact against the official
documentation, and runnable exercises still execute on isolated equipment. Every
field below is required and validated fail-closed by
`scripts/quality/source_acceptance.py`:

- `schema`: `"kubedojo.source_acceptance.v2"`, `schema_version`: `2`.
- `page_digest`: exact `"sha256:<64 lowercase hex>"` digest of the committed lesson bytes.
- `version_taught`: non-empty string naming the version taught (e.g., exam pin and lab cluster version).
- `sources`: non-empty list of unique official HTTPS documentation URLs (no HTTP, credentials, `git-object://`, or encyclopedia URLs).
- `author`: `{"model": "<model-id>", "family": "<canonical-family>"}` whose model prefix matches the canonical family.
- `checks`: non-empty list of `{"model": "<model-id>", "checked": "<what this model checked>"}` with unique valid models, including an entry for `verification.reader.model`.
- `faults` and `repairs`: each must be explicitly `"none"` or a non-empty list of non-empty strings. Non-empty `faults` cannot pair with `repairs: "none"`.
- `verification`: `outcome` must be `"all_facts_verified"`, `fresh_reader` must be `true`, `reader` must be a valid `{"model", "family"}` outside the author's family, and `evidence_ref` must be a durable HTTPS link to the reader's verification record.
- `exercise`: must match the outer ledger row's `independent_statuses.lab_execution` (`"pass"` or `"not_applicable"`; partial, failed, pending, or missing checks never pass):
  - When `status` is `"pass"`: include hosted GitHub Actions `run_url` (`https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/<id>[/job/<id>]`), `proof_path` (`scripts/labs/proofs/<name>.json`), canonical `proof_sha256`, and a concise observed `result`. The validator verifies the proof file's exact bytes, `schema: "kubedojo-lab-proof/1"`, `page`, and `page_sha256` against the committed lesson.
  - When `status` is `"not_applicable"`: include a non-empty `justification`.

Independent editorial review, deployed smoke, and lead `acceptance_refs` stay
mandatory on the outer ledger row. `scripts/quality/acceptance_guard.py` guards
accepted compact `v2` lessons — including their bound `scripts/labs/proofs/`
files — against losses and silent re-stamps. Because legacy rebind records in
`docs/content-upgrade/rebinds/` require a citation seed, revising an already
accepted seedless `v2` lesson uses the documented authorized reopen path
(`docs/content-upgrade/reopened.json`) followed by fresh acceptance.

### Working compact example (illustrative; not a live ledger entry)

```json
{
  "schema": "kubedojo.source_acceptance.v2",
  "schema_version": 2,
  "page_digest": "sha256:fc5100b7836f59ff450cffcc34aae3ccf729caa43de88248d2b7f83827d9b1a7",
  "version_taught": "Kubernetes 1.35 (CKAD exam pin; kind v1.37.0 lab cluster)",
  "sources": [
    "https://v1-35.docs.kubernetes.io/docs/concepts/workloads/pods/",
    "https://v1-35.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/",
    "https://training.linuxfoundation.org/certification/certified-kubernetes-application-developer-ckad/"
  ],
  "author": {
    "model": "gpt-6.3-astra",
    "family": "openai"
  },
  "checks": [
    {
      "model": "gpt-6.3-astra",
      "checked": "Drafted CKAD 0.1 lesson and Hands-On Exercise blocks against Kubernetes 1.35 docs and LF CKAD objectives."
    },
    {
      "model": "gemini-4-neon-high",
      "checked": "Fresh reader verified every technical claim, manifest, command, quiz answer, and link against the listed official documentation."
    }
  ],
  "faults": [
    "Initial cleanup deleted the learner's practice directory instead of preserving user files."
  ],
  "repairs": [
    "Scoped cleanup to the disposable kind cluster and kubeconfig while leaving the learner's practice folder intact."
  ],
  "verification": {
    "outcome": "all_facts_verified",
    "fresh_reader": true,
    "reader": {
      "model": "gemini-4-neon-high",
      "family": "google"
    },
    "evidence_ref": "https://github.com/kube-dojo/kube-dojo.github.io/pull/5401#issuecomment-1234567890"
  },
  "exercise": {
    "status": "pass",
    "run_url": "https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/53286048107/job/165019768370",
    "proof_path": "scripts/labs/proofs/ckad-0.1-ckad-overview.json",
    "proof_sha256": "sha256:0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
    "result": "All 16 required blocks passed on isolated kind cluster, including wrong-answer diagnosis and cleanup preserving user files."
  }
}
```

For a conceptual lesson with no runnable commands (`lab_execution: "not_applicable"`), replace `"exercise"` with:

```json
{
  "status": "not_applicable",
  "justification": "Conceptual overview lesson with no runnable shell or cluster commands."
}
```

---

## Legacy citation-seed and per-claim verdict procedure (`kubedojo.source_acceptance.v1`)

> **Legacy records and non-lesson scope:** Sections 1–3 below govern existing
> `kubedojo.source_acceptance.v1` records, pages with citation seeds under
> `docs/citation-seeds/`, navigation hubs, AI History chapters, split-module
> pilots, and small corrections to existing `v1` records. Keep all existing
> longer records and seeds in place; they continue to be verified under these
> rules.

## 1. Author proposes claims; prepare the verifier packet

The page author proposes **all material claims**, including technical assertions
inside table descriptions. Each claim has an exact page quote, inclusive
one-based line span, kind and candidate sources. Internal assertions about titles,
links, lesson coverage, planning times and arithmetic use committed Git objects.
External assertions require captured upstream sources, not the page's own text.
An independent verifier must also inspect the full page for omitted claims.

Author proposal file shape:

```json
{
  "author": {
    "identity": "gpt-6.1-terra",
    "family": "openai",
    "evidence_ref": "docs/content-upgrade/page-reviews.json#work"
  },
  "claims": [{
    "claim_id": "C001",
    "claim_text": "exact quote from the committed page",
    "line_start": 7,
    "line_end": 7,
    "kind": "internal",
    "candidate_sources": [{"path": "src/content/docs/prerequisites/kubernetes-basics/index.md"}]
  }]
}
```

The lead confirms the author identity against the durable work evidence. The
current ledger has no structured author-family field, so the tool requires this
explicit evidence reference rather than guessing the family from prose.
For `external` claims, replace each candidate with `{"capture":"capture.json"}`.
Capture through the existing fetcher before preparing the seed:

```sh
.venv/bin/python -m scripts.quality.build_source_receipt capture \
  https://kubernetes.io/docs/concepts/workloads/pods/ \
  --output docs/content-upgrade/reviews/kb-pods-capture.json
```

Use `kind: "mixed"` when one claim needs both committed repository evidence and
captured upstream support, such as sibling pages' `sidebar.order` values plus
the Starlight documentation defining their meaning. Supply at least one
`{"path": ...}` and one `{"capture": ...}` candidate. Each uses the same snapshot
and capture checks as its respective source kind; the verifier cites its chosen
`source` and any `additional_sources` in the existing verdict format.

For explicitly labelled lesson advice, set `claim_class` to `"author_guidance"`.
List every material factual premise in `premises`, an object keyed by stable
premise ID. Include evidence for each premise in the claim's usual
`candidate_sources`. When the advice rests on no material factual premise,
`premises` can be empty and `candidate_sources` can be an empty array.
Guidance seeds retain exact Git blob text for internal
candidates so the acceptance guard can replay citations from archived bytes.
An omitted class and older factual `claim_class` values use the ordinary
factual rules.

Capture uses `scripts.fetch_citation._fetch_once` and its text extractor. It
retains the raw response bytes as base64, their SHA-256, extracted text, URL and
retrieval date. The snapshot digest covers **raw response bytes**, not extracted
text. Off-allowlist domains require a grant request; do not widen the allowlist.
Git snapshots hash exact blob bytes. Seeds use the existing `claims[].claim_id`
and schema-version-2 shape, with extra binding and candidate-source fields.

Commit the canonical seed and the decision file described below. Each external source retains its retrieval URI,
final URL, retrieval date, content type, raw-byte snapshot digest, capture method
and extracted `text`. HTML with a `<main>` region keeps that entire region's
text, excluding site navigation. Other inputs keep the full extracted text.
There is no character cutoff. `text_extraction` records `html-main-v1` or
`full-v1`, with `+redact-v1` when example credentials were redacted (below).
The verifier reads and quotes this retained text.

### Example credentials in captured text

Upstream pages often show example credentials, such as a proxy URL with a user
and password or a registry token. The Fleet secret scan rejects them in any
committed file. So `seed` scans every captured text with TruffleHog
`SCANNER_VERSION` (3.99.0), the version the Fleet scan pins, with the Fleet
scan's detectors and result classes. Verification stays off, so no candidate
value leaves the machine. Set `KUBEDOJO_TRUFFLEHOG` to that binary (default:
`trufflehog` on `PATH`); any other version is refused. Download the release
archive and check it against `TRUFFLEHOG_LINUX_AMD64_SHA256` in the Fleet
workflow that `.github/workflows/security.yml` pins. When that pin moves to
another TruffleHog version, change `SCANNER_VERSION` to match.

```sh
v=3.99.0
curl -fsSL -o "$LU_TASK_SCRATCH/trufflehog.tar.gz" \
  "https://github.com/trufflesecurity/trufflehog/releases/download/v$v/trufflehog_${v}_linux_amd64.tar.gz"
# compare sha256sum against the Fleet workflow, then:
tar -xzf "$LU_TASK_SCRATCH/trufflehog.tar.gz" -C "$LU_TASK_SCRATCH" trufflehog
export KUBEDOJO_TRUFFLEHOG="$LU_TASK_SCRATCH/trufflehog"
```

Every literal occurrence of a reported value in that text becomes
`[redacted:<detector>]`; overlapping spans merge into one marker naming each
detector. The source records `redactions`: the scanner, and one span per
marker (`detector`, `offset`, `length`, in Unicode code points of the extracted
text). Its `text_extraction` becomes `html-main-v1+redact-v1` or
`full-v1+redact-v1`. Sources without findings keep the earlier labels, so
existing seeds stay valid and need no scanner.

Before writing, `seed` scans the exact bytes it is about to write, and each
redacted text on its own. Any remaining finding refuses the seed. The refusal
names the detector and the field, such as `sources[3].retrieval_uri` or
`claims[12].claim_text`, never the value. A missing or different scanner, a
scanner error or unreadable scanner output also refuses. Only captured text is
redacted: for a finding in a URL, claim or author record, choose another source
or URL, or reword. A reported value that is not literal text, and that no
other span removes, is refused too.

A marker is not upstream text: a verifier quote must lie within one unredacted
stretch, never across a marker. `receipt`, and `check` with `--captures-dir`,
re-extract the text from the retained raw capture, rerun the pinned scanner and
require exactly the recorded spans and text. A recorded redaction the scanner
does not report, such as an edited span over ordinary evidence, is refused;
seed offsets alone never authorize an edit. A redaction changes neither the
snapshot digest nor any claim digest, so it sends no claim back to
verification.

The Kubernetes Basics pilot measured 243,426 seed bytes, down from 7,791,841,
and 827,533 packet bytes for 29 claims and 19 sources, including ten external
captures. Its retained external text is 217,317 bytes. This measures that pilot,
not a size ceiling for other pages; no source text is silently truncated.

Raw bytes stay in the original capture and in a separate verifier evidence
directory supplied as `--captures-dir`. Neither captures nor packets are
committed. The seed command validates the capture's raw digest and full text,
then retains a capture file keyed by URI and snapshot digest in that directory.
Keep this directory with the packet and verifier run. The receipt command
requires it for external sources and rechecks raw bytes, extraction and all
source metadata against the seed. Older captures from the same tool lack
`status` and `truncated` fields because their producer checked these before
writing. New captures record both; non-200 or truncated captures are refused.

```sh
.venv/bin/python -m scripts.quality.build_source_receipt seed \
  --page src/content/docs/prerequisites/kubernetes-basics/index.md \
  --claims claims.json --captures-dir evidence/kb-captures \
  --output evidence/draft-seed.json
.venv/bin/python -m scripts.quality.build_source_receipt coverage \
  --seed evidence/draft-seed.json
```

### Decide every uncovered line

The builder now supplies the line and candidate checks, so the coordinator
no longer needs to send these rules to each worker. Run `coverage` on the
draft and again on the final seed. It verifies the committed lesson's digest
and claim spans and prints JSON without writing files, fetching sources or
starting a verifier. Line numbers start at 1.

- `fenced` counts non-blank lines inside backtick and tilde fences, including
  comments, output and exercise solutions. It lists every uncovered line.
- `page` includes those lines and all other non-blank lines, including
  frontmatter fields and headings. It excludes frontmatter delimiters, fence
  markers and table separator rows outside code. Each line counts once even
  when several inclusive claim spans cover it.
- `seeded_not_candidate` lists the claim, retained capture URI, matching
  source line numbers and waiver status. For each match, add the capture
  to that claim's candidates or record a reason as described below.

For each number in the draft's `page.uncovered`, add a claim and name its
ID, or explain why the line makes no assertion. For example, if line 7
states a fact and line 8 is a heading, the review file would contain

```json
{
  "page_digest": "sha256:<copy the report's page_digest hex digits>",
  "decisions": [
    {"line": 7, "claim_id": "C001"},
    {"line": 8, "reason": "Heading that introduces the exercise"}
  ]
}
```

Commit the JSON directly under `docs/content-upgrade/reviews/` with the
review records. Use a new filename for each revision. Pass that file to
`seed` with the updated proposals. When every line was covered initially,
omit `--dispositions`. The seed records `line_dispositions` with the filename
and digest, or null when no file was supplied.

```sh
.venv/bin/python -m scripts.quality.build_source_receipt seed \
  --page src/content/docs/prerequisites/kubernetes-basics/index.md \
  --claims claims.json --captures-dir evidence/kb-captures \
  --dispositions docs/content-upgrade/reviews/kb-lines.json \
  --output docs/citation-seeds/prerequisites-kubernetes-basics-index.json
.venv/bin/python -m scripts.quality.build_source_receipt coverage \
  --seed docs/citation-seeds/prerequisites-kubernetes-basics-index.json
.venv/bin/python -m scripts.quality.build_source_receipt packet \
  --seed docs/citation-seeds/prerequisites-kubernetes-basics-index.json \
  --output docs/content-upgrade/reviews/kb-packet.json
```

The final report's `covered_before` excludes lines recorded as newly claimed.
`covered_after` counts all lines in claim spans. The `claimed` and
`non_assertive` counts come from the decisions. Lines with reasons remain
in `uncovered`. An empty `undisposed` means every remaining gap has a reason.
The builder checks the committed bytes, page digest, unique line numbers
and actual claim spans. A missing decision stops `packet` with
`undisposed_lines`. The independent census still checks for material
omissions, including assertions the author classified as non-assertive.

Seeds predating this step lack the `line_dispositions` key. For an accepted
lesson, use `coverage` alone. It marks the report `legacy` and leaves the
existing seed and receipt valid. New packets require decisions. For a fix
round, repeat the step on the revised page and keep `--parent-seed`.

### Observations from a hosted lab

Use `kind: "lab_run"` for a factual claim about one hosted execution.
Declare `lab_observation` as `stdout`, `stderr`, or `state`. Split an
assertion about the observed result from a general claim about the tool.
Use upstream evidence for general semantics. A proof specification lists
what should happen and is ineligible as a candidate, including through an
external capture or a copy of the JSON.

Use the **Lab proofs on kind** workflow on the exact `main` commit you will
seed. Fetch the site repository's main history so the builder can check that
the tested commit is on the first-parent history of GitHub's main tip. Choose
the run triggered by a push to `main`, or dispatch the workflow
on `main` with no control selected. The proofs run in parallel shard jobs
(**Lab proofs on kind (shard 1 of 4)** and so on). Each shard reports the
tested checkout and the proofs it ran, and uploads one `lab-run-v1-...`
artifact with their records. Use the artifact of the shard that ran your
page's proof, from a run attempt in which every shard succeeded: an artifact
names its attempt, and the receipt builder refuses it unless that attempt's
conclusion is `success`. After **Re-run failed jobs**, the artifacts of the
shards that passed the first time still name the failed attempt and stay
ineligible, so recover a failed run with **Re-run all jobs**, which gives
every proof a new artifact in the new attempt. Pull request artifacts demonstrate
the record format and are ineligible as source evidence. Get the numeric ID
from the run's artifact link. An authenticated `gh` downloads the ZIP during
`seed`. You can inspect the proof's `index.json` in the archive to find the
block and statement numbers. `b4s5.json` is block 4, statement 5.
`b5v1.json` is block 5, verification statement 1. Indexes contain the
repository, event, ref, workflow path and revision, run, attempt and job IDs, tested
checkout, tool versions, proof and page SHA-256 digests, block status and
statement digests. Each statement record has the command, exit status, and
separate retained stdout and stderr with their SHA-256 digests. The runner
decodes text as UTF-8 and replaces invalid bytes.

For example, the CN101 Docker Fundamentals lab expects `Hello, Docker!`
after a host request. Copy the exact words and line span from the page into
the proposal, set `kind: "lab_run"` and `lab_observation: "stdout"`, and
use this candidate shape with the ID of your workflow artifact.

```json
{
  "lab_run": {
    "artifact_id": 123456,
    "proof": "scripts/labs/proofs/cn101-1.2-docker-fundamentals.json",
    "block": 4,
    "statement": 5
  }
}
```

Run `seed`, `packet`, and the ordinary verifier steps. The packet gives
the verifier the statement's evidence, locator, digest and run bindings.
For a `SUPPORTED` verdict, the verifier confirms the observation scope in
`lab_observation`, copies the candidate URI and digest into `source`, and
uses the recorded locator, here `block 4 statement 5 stdout`. It quotes
`Hello, Docker!` only if those words occur in the recorded stdout and
explains how the recorded request demonstrates the limited claim. For a
cleanup claim select `state` and the verification statement by its
one-based index in that block. Quote the full verification command and
explain what its successful execution verifies.

A lab can run a statement that fails on purpose to show an error. You can cite
its recorded stdout or stderr when its block passed: the harness passes a block
only if the proof declares the failure under `expect_failures` and the output
holds the declared text. A verification statement must exit 0.

The ZIP digest checks the download during seeding. The artifact name seals
the manifest digest and identifies the attempt and job. The manifest binds
each proof index, and each index binds its statement records. `receipt` and
`check` use authenticated `gh` to verify the exact run, attempt, job,
artifact and committed producer files. The receipt stores the verified
identities and digests. Source acceptance and the CI acceptance guard match
those stored bindings to the seed and judgment offline. The verifier reads
the observation in its packet. To build or check a receipt after the artifact
expires, use a fresh eligible run of the committed inputs.

| Refusal | Meaning |
| --- | --- |
| `lab_run_proof_spec_candidate` | A new seed cited a proof specification file. |
| `lab_run_bindings_missing`, `lab_run_bindings_invalid` | The seed, statement, or receipt lacks the required bindings. |
| `lab_run_ineligible_ref` | The workflow ran on a pull request or another ref outside `main`. |
| `lab_run_artifact_missing`, `lab_run_artifact_expired`, `lab_run_unverified` | GitHub could not establish the hosted record for the exact run attempt and job, or the download did not match. Use a retained record from an approved producer. |
| `lab_run_page_mismatch`, `lab_run_proof_mismatch`, `lab_run_checkout_mismatch` | The evidence describes different page bytes, proof bytes or tested revision. Reseed from the matching run. |
| `lab_run_statement_mismatch`, `lab_run_statement_skipped`, `lab_run_statement_failed` | The selected statement, locator or digest differs, the block did not run, or the execution failed. |
| `lab_run_scope_mismatch`, `lab_run_quote_mismatch`, `lab_run_verification_statement_required` | The scope changed, the quote is outside that statement's selected stream, or a state claim lacks a verification statement. |

### Candidate coverage check

For every claim, including carried claims, the builder compares the retained
HTTPS capture lines with the claim's text lines, sentences separated by
punctuation and a space, and guidance premises. For a paraphrased clause,
include its exact upstream line in the proposal's `stating_lines` array.
The builder skips structural lines such as braces, empty mapping keys,
shell control words and here-document terminators when deriving clauses.
Explicit entries are compared as supplied and stay out of verifier batches.
The comparison preserves case, punctuation and whitespace and requires a
whole line. A match flags a candidate for review. The verifier decides support.
Add the capture alongside the existing candidates or record a
`coverage_waivers` entry with `kind` set to `capture`, `literal` set to the
exact retrieval URI, the `claim_id` and a reason. An unresolved match
stops the packet with `candidate_coverage_gap`.

Before any verifier batch is spent, `packet` checks both the links in each
claim's page span and the code literals the claim states. A cited link must
identify one of that claim's candidate sources. A code literal must occur in
at least one of those sources. The literal check reads inline code spans and
fenced code lines. The table shows what it extracts.

| Literal | Example in the claim | Literal checked |
| --- | --- | --- |
| flag (`LITERAL_PATTERNS`) | `--to-revision=2` | `--to-revision` |
| field path (`LITERAL_PATTERNS`) | `.spec.template.spec.containers[0].image` | `spec.template` (first two fields of a leading-dot or `metadata`/`spec`/`status` path) |
| JSON key pair (`JSON_KEY`) | `{"spec":{"strategy":{"type":"Recreate"},"template":{...}}}` | `spec.strategy`, `spec.template` (every key whose object or array value sits under another key, whatever the key order; an object in an array belongs to the array's key) |
| command (`COVERAGE_PROGRAMS`) | `kubectl rollout undo deployment/web` | `kubectl rollout undo` (`kubectl`, `kind` or `bash` and its subcommand, plus the next word when a TYPE/NAME argument follows) |

Commands are read with the standard library's shell lexer (`shlex`), so a
quoted string is one token: a program named inside a string or an argument,
or after `#`, runs nothing. A command starts at the beginning of a line or code
span and after `;`, `&`, `|`, `(` or `)`, behind a `$ ` prompt, `SHELL_KEYWORDS`
(such as `if`, `!`, `do`) and variable assignments. After a `COMMAND_RUNNERS`
word (such as `sudo`, `watch`, `xargs`, `env`, `timeout`, `time`), its options,
one operand per option, numbers and `{}` are skipped up to the command it runs.
`$(...)` and backtick substitutions are read as commands unless they sit in
single quotes. A backslash continues a line. A here-document body is data, not
commands. A line the lexer cannot split, such as an open quote continued on the
next line, states no command literal: the check then misses a literal rather
than refuse one that is not there. A shell alias or function the page defines
to run one of those programs, such as `dlab() { command kubectl ... "$@"; }`,
counts as that program (`WRAPPER_PATTERN`).

Matching ignores case and collapses whitespace, in each source's text between
redaction markers. Schema sources declare fields instead of spelling dotted
paths, so a source also covers a field path or JSON key pair when it declares
the last field (`FIELD_DECLARATIONS`): a Go struct JSON tag such as
`json:"template,omitempty"` or an API-reference entry such as
`template (PodTemplateSpec)`. Prose that only names the field does not count.
A source that contains the literal is not evidence of support; the verifier
still judges every claim. A candidate that is the page itself contains every
literal the claim states, so the check passes that claim; the verifier judges
whether the citation is circular.

The link check reads Markdown destinations, bare HTTP(S) URLs and site-relative
paths outside code. A bare site-relative path uses the site's trailing slash,
as in `/prerequisites/`. Inside a Markdown link, either form works. For a captured
source, the check compares the requested and final URLs. It ignores fragments
and compares the host without regard to case. The URL
path and query still have to match. For a Git candidate under `src/content/docs/`,
it compares the site's route for the committed candidate, including its `slug`
when set. Relative paths resolve from the citing page's route. A fragment-only
link stays on the citing page. The check compares recorded identities without
opening the links.

A gap refuses the packet with `candidate_coverage_gap` (not retryable). Its
`detail` names each claim, its missing literals or link targets, and its
candidates. Add the cited source or a source containing the literal and
reseed. When the evidence needs an exception, record a waiver in the proposals
file. For a code literal, use the existing fields.

```json
"coverage_waivers": [{
  "claim_id": "C035",
  "literal": "status.readyreplicas",
  "reason": "readyReplicas is a DeploymentStatus field in the deployment-v1 reference, which lists fields without dotted paths."
}]
```

For a cited link, set `"kind": "link"` and put the target as printed in the
refusal in `literal`. Give the reason that the listed candidates suffice for
the claim.

`seed` copies the waivers into the seed and `packet` into the packet record;
verifier batches never see them. Each waiver needs a claim ID, the literal or
target as the refusal names it, and a reason. A waiver that names no current
gap, an unknown claim, or a repeated entry is refused. Omit `coverage_waivers` when
nothing is waived. In a fix round (section 3) the literal and link checks
apply only to claims bound for a new batch. Run `packet` after the final
`seed`. The page and any decision file must already be committed. `receipt`
rechecks the line decisions and retained captures for new seeds. Earlier
packets remain receivable under their original checks.

Outputs must be new files. Keep earlier attempts and negative verdicts. After a
page or seed change, prepare a new packet and obtain a new recorded verdict;
a fix round may carry unchanged verdicts forward only through section 3.
The packet includes full page text, claim spans and captured source text. Use
the independent verifier selected for the page. The author and builder cannot
supply the verifier's judgments.

Legacy seeds containing `body_base64` are refused with a regeneration message.
Regenerate the seed and packet from retained proposals and captures, then get
new verdicts bound to their new digests. The `kubedojo.source_verdicts.v1`
schema and receipt schema are unchanged. A previous packet or verdict cannot
be reused after seed bytes change, except as a carried verdict with the rebind
proof of section 3.

## 2. Dispatch the batches and build the receipt

Run the following from the active parent task. Use its own dispatcher task ID
and its pinned branch and commit. Keep packet, prompt, and reply files in the
task's evidence directory. Every batch includes full page context and the
candidate sources for at most 12 claims. Batch 1 also carries the census of
every claim, its own included, for the omission check.

For `--pinned-head`, use the parent task's own branch and a commit on that
branch. If it has no commits beyond the base, make an empty commit with the
same tree as the base and pin that commit. A pin at the base tip can settle
without a readable verifier reply, and a branch with no commits of its own
can be refused as an empty review range.

```sh
: "${LEARN_UKRAINIAN_DISPATCH_TASK_ID:?run from the active parent dispatch}"
parent_task="$LEARN_UKRAINIAN_DISPATCH_TASK_ID"
.venv/bin/python -m scripts.quality.build_source_receipt batch \
  --packet "$packet" --parent-task "$parent_task" --batch "$batch" \
  --output "$batch_packet"

"$LU_PYTHON" -m lu_machinery.dispatch dispatch --repo kube-dojo \
  --agent "$verifier_agent" --model "$verifier_model" --effort high \
  --mode read-only --worktree --branch "$parent_branch" --pinned-head "$parent_head" \
  --task-id "$child_task" --prompt-file "$batch_prompt" "${input_args[@]}"

wait_status=0
"$LU_PYTHON" -m lu_machinery.dispatch wait "$child_task" \
  --run-nonce "$child_nonce" --reply > "$wait_record" || wait_status=$?
jq -en --argjson batch "$batch" --arg family "$verifier_family" \
  --slurpfile dispatch "$wait_record" \
  'select($dispatch | length == 1) |
   {batch: $batch, family: $family, dispatch: $dispatch[0]}' > "$attempt_record"
```

The child inherits `LEARN_UKRAINIAN_DISPATCH_TASK_ID` as its parent
binding. Take the child nonce from the dispatch response. The prompt must
identify the batch packet through the selected route's admitted read-only file
access. In Bash, set `input_args=()` for a native verifier with authorized local
read access. For AGY, set `input_args=(--input "$batch_packet")` and point the prompt at
`/agy-inputs/0`. Use the selected verifier's catalog family in the attempt
record. Do not copy model-provided identity or status into dispatch metadata.
The builder checks the origin of every batch and adjudication through
`LU_PYTHON`. It reads the run's own record again with `dispatch wait` and looks
the model up in the release's catalog. The attempt must match that record in
task, nonce, status, model and reply digest, and in parent when the record names
one. The model must be the one the provider reported, hold a review role and
belong to the named family. Codex reports no model, so for a Codex run the check
uses the model the dispatcher launched.
Keep the wait record when the child settles unsuccessfully as well. If the
wait client itself times out, resume waiting on the same child and nonce.

The verifier replies with one JSON object. The schema name is
`kubedojo.source_verdict_batch.v1`. Copy `page_digest`, `seed_digest`,
`packet_digest`, `parent_task`, and integer `batch` from the batch packet.
Include a `claims` array with exactly one judgment per selected claim, using
the judgment shape below. Include an `omissions` array in every reply. In
batch 1, use it for omitted material statements with page locators, or return
an empty array after checking the whole page. All other batches return an empty
array. Supply a rationale even for a negative verdict. Use contextual quotes
and concise rationales so each reply fits within 24 KiB of UTF-8. Quote from
one unredacted stretch of the capture. Leave out redaction markers and keep
each quote on one side of any marker.

Repeat for every batch through `batch_count`. Pass one saved attempt per batch
to `merge-batches` to retain the complete page-wide verdict, including negative
judgments and omissions. For receipt creation, pass the same repeated
`--attempt "$attempt_record"` options and `--parent-task "$parent_task"` in place
of `--verdicts`. Keep earlier attempt files. If the builder reports
`reply_unreadable`, `provider_exit`, `reply_too_long`, `claim_coverage` or
another retryable evidence error, correct the reported cause and replace only
the affected batch's input to the merge. A genuine omission, contradiction or
unsupported claim requires editorial or source work and a new packet if the
page or seed changes.

Run the local module verifier before dispatch. It reports line-level arithmetic
problems in recognized command output, including current procps `free` memory
and swap totals, `top` CPU percentages, and GNU `df` utilization. Fix the
example before the source review. Display rounding is allowed.
[procps free](https://github.com/procps-ng/procps/blob/master/man/free.1),
[procps top](https://gitlab.com/procps-ng/procps/-/blob/master/man/top.1),
[GNU df](https://www.gnu.org/software/coreutils/faq/coreutils-faq.html).

The merged verdict uses the page-wide format below. Its run is identified by
the parent task. Each `run.batches` entry records the batch number, child task
ID and nonce, verifier identity and family, the batch's claim IDs and `timing`
(`started_at`, `finished_at`, `duration_s` copied from the wait record; `null`
means the record lacked it and the time is unknown, not zero).
Previously recorded page-wide verdicts can still use `--verdicts`.

### Run a mixed round

The batches of one round can go to verifiers of several families, so they can
run at the same time. Everything else stays: one parent task, one packet and one
successful reply per batch.

1. Choose verifiers the catalog admits for review, none from the author's
   family. For an `openai` author that can be `gemini-4-neon-high` and
   `claude-opus-5-6`.
2. Create all batch packets from the same `$packet`. Give each batch to one
   verifier. Batch 1's verifier also takes the page's omission census.
3. Dispatch and wait for each batch as above, with that batch's own
   `verifier_agent`, `verifier_model` and `verifier_family`.
4. Pass every `--attempt` to `merge-batches` and to `receipt`. No option is
   needed: the builder sees that the verifiers differ.

```sh
.venv/bin/python -m scripts.quality.build_source_receipt receipt \
  --seed "$seed" --packet "$packet" --captures-dir "$captures" \
  --parent-task "$parent_task" --attempt "$google_attempt_1" \
  --attempt "$anthropic_attempt_2" --attempt "$google_attempt_3" --output "$receipt"
```

A mixed verdict set or receipt has `run.format: "kubedojo.mixed_round.v1"` and
no top-level `verifier`: each `run.batches` entry names the judge of its claims.
`receipt`, `check`, source acceptance and the next fix round all check that
every batch is there once with its own task and nonce, that each claim has one
judge, and that each judge's family fits its model and differs from the
author's. `receipt` and `check` also compare the batches with the batch plan.

One negative judgment still blocks the page, whichever family gave it; another
family's support does not outvote it. `--verdicts` refuses a mixed set with
`mixed_verdicts`, because only the attempt files let the builder prove each
batch's origin again. Receipts and verdict sets with one verifier keep their
format and stay readable.

### Resume a round after a handoff

Keep the original page packet, each completed attempt with its exact reply
text, and the original target commit and prompt digests recorded at launch.
Freeze those digests from the dispatched prompt bytes, independently of the
wait records. Pass only ordinary batches from predecessor turns for adoption.
Dispatch missing batches and any adjudications from the active turn as usual.

Pass the active turn's `--parent-task` and the saved `--attempt` files to either
`merge-batches` or `receipt`, with `--resume-batches "$resume_bindings"`.
The JSON file supplies the active turn's dispatcher run nonce, the round's epic
stream and original pinned checkout, and one original prompt SHA-256 per
predecessor batch task being reused. Use lowercase hex without a `sha256:` prefix.

```json
{
  "adopting_run_nonce": "0123456789abcdef0123456789abcdef",
  "stream": "epic:123",
  "target_sha": "1111111111111111111111111111111111111111",
  "prompt_sha256": {
    "original-batch-01": "2222222222222222222222222222222222222222222222222222222222222222"
  }
}
```

Set `LU_PYTHON` to the installed machinery interpreter with the read-only
`lu_machinery.dispatcher.lineage` verifier. It must prove the original parent
and each handoff against the dispatcher store. The builder hashes the exact
UTF-8 reply it ingests, checks the reply's original parent, and saves the proof
under `run.batches[].dispatch_lineage` in the verdict and receipt. Preserve
reply whitespace and line endings. On `lineage_refused`, check the retained
bindings and handoff evidence before deciding whether a new batch is needed.
Ordinary same-turn attempts still use the procedure above and need no entry in
the prompt map. Reused and new batches can have different verifiers, as in any
mixed round.

Refusal codes keep route and admission failures apart from verdicts. A merged
record holds only settled, valid replies; a failed attempt never enters it and
stays in its own attempt file.

| Class | Codes | Next step |
| --- | --- | --- |
| Seed (at `packet`) | `candidate_coverage_gap` | add the cited source, a candidate containing the literal, or a waiver, then reseed (section 1) |
| Seed (at `packet`) | `undisposed_lines` | run `coverage`, decide each missing line, commit the review file and reseed (section 1) |
| Route or admission | `provider_exit`, `dispatch_timeout`, `dispatch_rate_limited`, `dispatch_cancelled`, `dispatch_crashed`, `dispatch_no_deliverable`, `invalid_dispatch_status`, `invalid_dispatch_binding` | rerun that batch |
| Reply or batch evidence | `reply_unreadable`, `reply_too_long`, `invalid_reply_binding`, `invalid_reply_schema`, `claim_coverage`, `invalid_batch`, `missing_batches`, `invalid_claim_evidence` | correct the cause, rerun that batch |
| Origin | `provenance_refused` | the attempt differs from the dispatcher's record or the catalog, or `LU_PYTHON` cannot answer: correct the attempt file, or rerun the batch with a model that may review |
| Mixed round | `run_batches_invalid`, `reviewer_not_independent`, `mixed_verdicts` | rebuild from the original attempt files; never edit a merged record |
| Handoff | `lineage_refused` | check the original launch bindings, retained reply and verified handoff |
| Verdict | `claim_verdict` (`UNREADABLE` is retryable), `material_omissions`, `verdict_flip`, `invalid_adjudication` | editorial or source work, or adjudication (section 3) |

```json
{
  "schema": "kubedojo.source_verdicts.v1",
  "page_digest": "sha256:<64 lowercase hex digits>",
  "seed_digest": "sha256:<64 lowercase hex digits>",
  "packet_digest": "sha256:<SHA-256 of exact packet file bytes>",
  "coverage_complete": true,
  "verifier": {"identity": "independent-verifier-task", "family": "anthropic"},
  "run": {"identity": "recorded-run-id", "status": "complete"},
  "claims": [{
    "claim_id": "C001",
    "verdict": "SUPPORTED",
    "source": {
      "retrieval_uri": "git-object://<blob SHA from packet>",
      "snapshot_digest": "sha256:<snapshot SHA-256 from packet>",
      "quote": "exact contextual source quote",
      "locator": "source lines or section"
    },
    "rationale": "Why the source supports the entire claim in context."
  }]
}
```

Every shown field is required. Digests, identities, claim IDs, quotes, locators
and rationales are nonempty strings; `coverage_complete` is boolean and `claims`
is a nonempty array with exactly one entry per seed claim ID. Verdict is one of
`SUPPORTED`, `UNSUPPORTED`, `CONTRADICTED`, `UNREADABLE`. A positive source must
be one of that claim's captured candidates, with matching digest and a literal
quote within one unredacted stretch. Supported canonical families are `openai`, `anthropic`, `google`, `xai`,
`meta`, `deepseek`; known harness aliases normalize to their family. Unknown or
equal author/verifier families block. The run must be complete and its identity
must refer to the retained verifier run; a family label alone is not attestation.
For claims requiring several sources, an optional `additional_sources` array
uses the same shape and binding checks as `source`.

### Worked example for lesson advice

The Cloud Native 101 migration lesson puts advice about probes under
`What to check` in the Common mistakes table. Include this entry in the author
proposal after capturing the [Kubernetes probes documentation](https://kubernetes.io/docs/concepts/workloads/pods/probes/).

```json
{
  "claim_id": "G02",
  "claim_class": "author_guidance",
  "claim_text": "Use readiness for traffic eligibility and reserve liveness for a condition a restart could fix.",
  "line_start": 125,
  "line_end": 125,
  "kind": "external",
  "candidate_sources": [{"capture": "probes-capture.json"}],
  "premises": {"P1": "Readiness checks traffic eligibility."}
}
```

Batch 1 checks the census for unlabelled advice and factual assertions hidden
inside advice, along with other omissions. Copy `guidance_policy` from the
packet into each batch reply and into any separately recorded page-wide
verdict. The current version is `author-guidance-v1`. Judge the class
independently. A claim reclassified as `factual` uses that `verifier_class`
and ordinary factual evidence. Use `verifier_class: "author_guidance"` only
after confirming the page labels the sentence as lesson advice.

The G02 judgment includes `"advice_label": {"text": "What to check", "line": 120}`
and a `premises` array with two judgments. Each uses the factual verdict,
rationale, `source` and optional `additional_sources` fields. Replace
`claim_id` with `premise_id` and include `premise_text`.

| Premise ID | Exact premise text | Evidence quote and locator |
| --- | --- | --- |
| `P1` | Readiness checks traffic eligibility. | “Readiness probes determine when a container is ready to accept traffic.” In “Readiness probe”. |
| `I1` | Liveness can trigger a restart. | “Liveness probes determine when to restart a container.” In “Liveness probe”. |

Keep the author's exact premise IDs and text. Give implied premises and
other material assertions the verifier finds new IDs and their own judgments.
Use `premises: []` only after finding no material factual premises. Every
premise needs a supported verdict and literal quote, locator and digest from
a captured candidate outside the lesson. If a necessary source was never
captured, add it to the seed and verify again. The top-level verdict records
the outcome of the label and premise review. The editor decides whether to
teach the advice.

Supply `--editorial "$editorial_record"` to `receipt` for verifier-confirmed
guidance. The reviewer must be from a different family than the page author.
The lead confirms the reviewer against the retained evidence. List the exact
claim IDs the reviewer approved for the exact page digest.

```json
{
  "schema": "kubedojo.source_editorial.v1",
  "page_digest": "sha256:<from the packet>",
  "reviewer": {
    "identity": "editorial-review-task",
    "family": "anthropic",
    "evidence_ref": "review record for this page revision"
  },
  "approved_claim_ids": ["G02"]
}
```

The receipt keeps the editorial record. Each `guidance` entry binds both
classes, the policy version and the judgment digest, which covers the advice
label and premise evidence. An approved guidance entry also binds the
editorial record digest. Both digests use SHA-256 over compact, key-sorted
UTF-8 JSON. A guidance claim reclassified as factual binds the class decision
and factual evidence. It requires no editorial approval. The receipt checker
and downstream acceptance rebuild these bindings using the seed, page,
judgments and embedded approval.

```sh
.venv/bin/python -m scripts.quality.build_source_receipt receipt \
  --seed docs/citation-seeds/prerequisites-kubernetes-basics-index.json \
  --packet docs/content-upgrade/reviews/kb-packet.json \
  --captures-dir evidence/kb-captures \
  --verdicts docs/content-upgrade/reviews/kb-verdicts.json \
  --output docs/content-upgrade/reviews/kb-source-acceptance.json
.venv/bin/python -m scripts.quality.build_source_receipt check \
  --seed docs/citation-seeds/prerequisites-kubernetes-basics-index.json \
  --receipt docs/content-upgrade/reviews/kb-source-acceptance.json \
  --captures-dir evidence/kb-captures
```

Missing claims, omissions, negative/unreadable judgments, incomplete runs or stale
page/seed/packet/source bindings refuse receipt creation. Unsupported or
contradicted claims require a page fix or the page stays unaccepted. `check`
overlays the candidate on a temporary copy of the live ledger, runs `bind_page`,
and reports acceptance/reasons plus the ledger digest without editing it.
It also checks claim spans, source references and digests, independent family,
positive judgments and literal quotes against retained seed text or exact Git
blob bytes. Without a capture directory its output explicitly says that it
does **not** reverify external raw bytes; that requires the retained captures
and a receipt rebuild. A seed with redacted text needs `--captures-dir`: `check`
then rebuilds every external source from its raw capture and re-derives the
redactions, as `receipt` does. Neither a digest nor a matching quote establishes
semantic support without the independent verifier's recorded judgment.

## 3. Fix round: re-verify only what changed

Use this when a complete, independent verdict set already exists for the page
and a fix changed the page, its claims or its sources. The prior set must be a
`merge-batches` output committed under `docs/content-upgrade/reviews/`, such as
the record of a failed round. Untouched verdicts carry forward; only the claims
listed below go to new batches. A seed that declares a parent always needs that
parent's verdict set: `packet` and `receipt` refuse without `--prior-verdicts`.
If the parent inventory has no complete verdict set, reseed without
`--parent-seed` and verify the page fully as in section 2. A prior set that
still holds an unadjudicated verdict flip is refused as a parent; adjudicate it
first.

The seed is the frozen claim inventory and its SHA-256 is the inventory digest.
A fix-round seed records `parent`: the previous seed's digest and page digest.
Each claim's digest covers its exact wording, page span text, kind, scope (its
Markdown heading path) and every candidate source's identity (repository path
or retrieval URI) with its snapshot digest. Line numbers are not part of it, so
moving a claim does not change it. Claim IDs are stable: keep an ID for the same
claim and use a new ID for a new claim.

`packet` compares the new inventory with its parent and the prior verdicts:

| Reason | Claim | Result |
| --- | --- | --- |
| `added` | ID absent from the parent inventory | new batch |
| `source_changed` | a candidate source identity or snapshot changed | new batch |
| `touched` | wording, span text, kind or scope changed | new batch |
| `prior_not_independent` | prior judge shares the current author's family | new batch |
| `prior_unreadable` | prior verdict was `UNREADABLE` | new batch |
| `claim_class_changed` | the author class changed | new batch |
| `guidance_policy_changed` | the guidance policy version changed, started or ended | new batch |
| `prior_disputed` | a negative verdict, negative premise or adjudication in a guidance fix round | new batch |
| `guidance_label_changed` | the recorded advice label no longer matches its page line | new batch |
| `affected` | claim unchanged, but its context changed | new batch |
| `requested` | named with `--reverify` | new batch |
| carried | none of the above | prior judgment and rebind proof |

A block runs from one Markdown heading to the next heading of any level,
outside code fences; the first block holds the frontmatter and page
introduction. A line's context is its own block, the block of every enclosing
heading and the first block. A line's context changed when the line diff
inserts, replaces or deletes a line in any of those blocks; a deletion counts
for the blocks on both sides of it. So an edit to the introduction or to the
prose under a heading reaches every claim nested beneath it. Pass
`--reverify CLAIM_ID` for any unchanged claim a fix could affect from outside
its context, such as a changed definition or exercise elsewhere on the page.
When uncertain, request it. A claim that cites the page itself is
`source_changed` after any page edit, because its source snapshot changed.

A claim removed from the inventory is refused while its exact text is still on
the page, unless a current claim's text contains it. A validated removal counts
as an inventory change, even when the page is unchanged.

The guidance fix-round rules apply when either inventory contains guidance,
including removal of the final guidance claim. Re-verify claims across a
class or policy change and send prior negative or adjudicated claims back
to a verifier. A version change also restores the whole-page census.
If both inventories are guidance-free, the existing fix-round rules apply
and a carried negative verdict still refuses the receipt. The receipt's
lineage binds the policy transition and the current guidance judgments.
Editorial approval always names the current page digest, including when
the source verdict carries forward.

Batch 1 always runs. With `census_scope: "changed"`, `changed_ranges` lists
every line whose context changed, including surviving text next to a deletion,
and the omission census covers those lines; the prior complete run already
censused the rest. That holds only when the census was independent of the
current author. `packet` follows the parent sets' recorded digests back to the
last whole-page census and reads each batch 1 verifier. If one of them has the
author's family, or a parent set is missing from `docs/content-upgrade/reviews/`,
the whole page is censused again. If the prior set reported omissions, or `packet` gets
`--full-census` because a change could alter text outside its context, the
scope is `"page"` and the whole page is censused again. Verifier batches never
see prior judgments.

The builder checks each carried verdict's proof on every receipt: prior verdict
file digest, prior run, the judging task and nonce (`judged_by`), prior and
current claim digests and prior and current page digests. Any mismatch is
refused. Each carried judge and each new batch verifier must come from outside
the author's family; carried judges are recorded per claim in
`lineage.carried[].judged_by`, new ones in `run.batches`. Prior sets recorded
before per-batch claim IDs existed are mapped to their batches in seed order,
and the builder refuses the carry unless that membership matches the parent
seed.

A **verdict flip** is a re-verified claim whose claim digest is unchanged and
whose verdict changed between `SUPPORTED` and `UNSUPPORTED` or `CONTRADICTED`
in either direction. The receipt refuses it with `verdict_flip`
(non-retryable) until an adjudication decides that claim. The adjudicator must
come from a family other than the author's and the flipping verifier's; in a
mixed round that is the verifier of the batch that judged the claim. It
judges the claim without seeing either earlier verdict, and its verdict replaces
the batch verdict. A negative decision still fails the page.

Run from the active parent dispatch, with the variables of section 2. Use the
parent's own branch and pin its tree-equal commit if the branch would otherwise
have an empty review range. Apply the same quote rule to adjudications.

```sh
: "${LEARN_UKRAINIAN_DISPATCH_TASK_ID:?run from the active parent dispatch}"
parent_task="$LEARN_UKRAINIAN_DISPATCH_TASK_ID"
seed=docs/citation-seeds/<page key>.json
prior_verdicts=docs/content-upgrade/reviews/<prior merged verdicts>.json
prior_seed="$LU_TASK_SCRATCH/prior-seed.json"

# 1. Inventory. Save the parent seed whose SHA-256 equals the prior set's
#    seed_digest, commit the page fix, then reseed with --parent-seed.
git show "<commit holding that seed>:$seed" > "$prior_seed"
test "sha256:$(sha256sum < "$prior_seed" | cut -d' ' -f1)" = \
  "$(jq -r .seed_digest "$prior_verdicts")"
git rm -q "$seed"   # outputs must be new files
.venv/bin/python -m scripts.quality.build_source_receipt seed \
  --page "$page" --claims claims.json --captures-dir "$captures" \
  --parent-seed "$prior_seed" --dispositions "$dispositions" --output "$seed"

# 2. Diff: the packet records what is carried and what is re-verified.
.venv/bin/python -m scripts.quality.build_source_receipt packet \
  --seed "$seed" --prior-seed "$prior_seed" --prior-verdicts "$prior_verdicts" \
  --output "$packet"   # add --reverify CLAIM_ID per uncertain claim, --full-census if unsure
jq '.lineage | {census_scope, changed_ranges, removed_claim_ids, reverified,
  carried: [.carried[].claim_id]}' "$packet"

# 3. Reduced batches: dispatch batches 1..batch_count exactly as in section 2.
.venv/bin/python -m scripts.quality.build_source_receipt batch \
  --packet "$packet" --parent-task "$parent_task" --batch 1 --output "$batch_packet"
jq .batch_count "$batch_packet"

# 4. Combine new and carried verdicts (keeps negatives and the lineage record).
.venv/bin/python -m scripts.quality.build_source_receipt merge-batches \
  --packet "$packet" --parent-task "$parent_task" \
  --attempt "$attempt_1" --output "$merged"

# 5. Receipt: the builder rebuilds the lineage and checks every proof. A
#    verdict_flip refusal names the claims that need adjudication in "detail".
.venv/bin/python -m scripts.quality.build_source_receipt receipt \
  --seed "$seed" --packet "$packet" --captures-dir "$captures" \
  --prior-seed "$prior_seed" --prior-verdicts "$prior_verdicts" \
  --parent-task "$parent_task" --attempt "$attempt_1" --output "$receipt"

# 6. Only after verdict_flip: one adjudication per named claim, then repeat
#    step 4 into a new output file and step 5 with the adjudication attempts.
.venv/bin/python -m scripts.quality.build_source_receipt batch \
  --packet "$packet" --parent-task "$parent_task" --adjudicate "$claim_id" \
  --output "$adjudication_packet"
jq -en --arg claim "$claim_id" --arg family "$adjudicator_family" \
  --slurpfile dispatch "$adjudication_wait_record" \
  'select($dispatch | length == 1) |
   {adjudicate: $claim, family: $family, dispatch: $dispatch[0]}' > "$adjudication_attempt"
.venv/bin/python -m scripts.quality.build_source_receipt merge-batches \
  --packet "$packet" --parent-task "$parent_task" --attempt "$attempt_1" \
  --attempt "$adjudication_attempt" --output "$merged_adjudicated"
.venv/bin/python -m scripts.quality.build_source_receipt receipt \
  --seed "$seed" --packet "$packet" --captures-dir "$captures" \
  --prior-seed "$prior_seed" --prior-verdicts "$prior_verdicts" \
  --parent-task "$parent_task" --attempt "$attempt_1" \
  --attempt "$adjudication_attempt" --output "$receipt"
```

Pass one `--attempt` per batch in every merge and receipt, and one more per
adjudication after step 6. Dispatch the adjudication exactly like a batch, with
the adjudication packet as its input. Its reply uses the batch schema with
`batch: 0`, the copied `adjudicate` claim ID, exactly one judgment and an empty
`omissions` array. Commit the latest combined verdicts next to the receipt or
the failure record: the next fix round uses them as its prior set. The receipt keeps
the schema of section 2 and adds a `lineage` record (parent digests, census
scope and changed ranges, removed IDs, re-verified claims with reasons, carried
proofs and adjudications). A seed without `parent` keeps the full verification
of section 2.

Reuse the prior round's retained capture files in `claims.json` and keep the
same captures directory; the receipt rechecks every external source. Recapture
only a source the fix needs to change. A new capture whose raw bytes differ,
which dynamic pages often produce, is a new snapshot and sends every claim that
cites it back to verification. A reseed can redact text that a parent verdict
quoted (section 1); the receipt then refuses that carried verdict with
`invalid_claim_evidence` naming the claim. Pass `--reverify` for each such
claim when building the packet.

### Small correction of an accepted lesson

To fix a wrong command or narrow defect in an already accepted lesson without
re-capturing every unchanged source, pass `--accepted-base <base-ref>` (never
`HEAD`) and `--allowed-lines <ranges>` to `seed`, and `--accepted-base <base-ref>`
to `packet`, `receipt` and `check`.

1. **Line comparison:** `seed`, `packet`, `receipt` and `check` compare the
   committed lesson line by line against `<base-ref>`. Any edit outside
   `--allowed-lines` — including formatting edits — or any heading or
   frontmatter change refuses with `correction_scope_exceeded` naming the line.
2. **Base binding:** earlier verdicts come from `<base-ref>`'s accepted
   `source_acceptance` receipt in `page-reviews.json`; an optional
   `--prior-verdicts` file must be committed unchanged at `<base-ref>` and match
   that receipt.
3. **Kept sources and dependent claims:** in `claims.json`, carried-only
   external sources may use `{"kept": "<uri>"}` verbatim from the base seed.
   Every source in the seed must be cited by at least one current claim, and
   every source cited by any re-verified claim — including dependent claims
   named with `--reverify CLAIM_ID` — is read again from `--captures-dir`.
4. **Independent check:** `check --accepted-base <base-ref>` rebuilds the
   lineage, diff check and kept/re-read source split itself, verifies every
   re-read source against `--captures-dir` and checks any `--reverify` claims.
   New or wholly rewritten lessons omit `--accepted-base` and run the full check.

## 4. Lead records live deployed smoke, then adopts the evidence

Fetch the deployed commit if it is not already local. After Pages succeeds:

```sh
.venv/bin/python -m scripts.quality.record_deployed_smoke \
  --page src/content/docs/prerequisites/kubernetes-basics/index.md \
  --expect 'Kubernetes Basics' --expect 'module-1.1-first-cluster/' \
  --output docs/content-upgrade/reviews/kb-deployed-smoke.json
```

The recorder checks the latest successful Pages deployment and its workflow run,
compares the page bytes at its head, derives the live route, requires HTTP 200
and every exact HTML string, and rechecks deployment identity after retrieval.
Missing objects, non-successful deployments, mismatches and failed checks refuse
the record. It uses no local build evidence.

The lead's separate data PR embeds the receipt as `source_acceptance`, records
`technical_source` and `deployed_smoke` only when justified, and links both named
review artifacts and the independent verifier run in acceptance refs. The seed
must be adopted at the canonical filename used above. The lead alone decides
`lab_execution: not_applicable` and puts its page-specific justification in lead
acceptance refs. Neither tool edits `page-reviews.json`, assigns lab status,
publishes pages or grants whole-page acceptance.

For the [CN101 pending-deployment pilot](evidence-and-acceptance.md#pilot-for-pending-deployed-smoke-on-4315),
fetch the merge and deployment commits and start from the committed pending row
on `main` in the adoption worktree. Run the recorder against the reviewed checks
in the rebind record.

```sh
.venv/bin/python -m scripts.quality.record_deployed_smoke \
  --page src/content/docs/prerequisites/cloud-native-101/index.md \
  --pending-rebind \
  --output docs/content-upgrade/reviews/cn101-pilot-deployed-smoke.json
```

The recorder checks that GitHub reports #4315 merged to `main` and that the
active Pages deployment includes that merge and contains the exact reviewed
page, seed and pending row. It checks the hub's exact text, locates each reviewed
link in the main content, fetches every linked route, and checks fragment IDs
in the destination HTML. It rechecks Pages deployment identity before writing
the receipt. On refusal, save the named failure and follow the pilot's recovery
steps. Smoke for a reviewed fix or revert uses the regular `--expect` command on
its committed bytes, with a new named output and the relevant link and anchor checks.
Retire the failed pilot record while acceptance is still withheld. To restore
acceptance after recovery, use a separate reviewed data PR with the new live receipt.

In the separate adoption PR, commit the named receipt. In the exact pending
ledger row, change `independent_statuses.deployed_smoke` to `pass` and append
`docs/content-upgrade/reviews/cn101-pilot-deployed-smoke.json#sha256:<sha256>` to
`evidence_refs`, using the SHA-256 of the committed receipt bytes. Keep the
reviewer references, lead acceptance references and source evidence from the
pending row. The independent reviewer checks the receipt's Pages deployment
and workflow run against GitHub and verifies the reviewed links and anchors.
Land the adoption PR within the pilot deadline. The guard checks the receipt and
row transition on the merge candidate and reports the hub's acceptance gain.

A page with a runnable lab proves it through the shared lab-proof harness, never
through a temporary per-task workflow file. The author adds or updates the
page's proof file under `scripts/labs/proofs/`, and a **Lab proofs on kind**
shard job runs it on the pull request ([lab proofs](../labs/README.md)). The lab
evidence cites that run ID with the page SHA-256 and the proof SHA-256 from the
run summary, and it applies only while the page keeps that SHA-256.
