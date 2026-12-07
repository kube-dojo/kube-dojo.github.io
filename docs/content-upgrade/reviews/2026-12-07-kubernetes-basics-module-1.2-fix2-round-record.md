# Kubernetes Basics 1.2 source verification, fix round 2

The source receipt builder refused the repaired English **kubectl Basics** lesson with `claim_verdict` on `KB12-060`. The final set has 111 supported claims, one unsupported claim, zero contradicted or unreadable claims, and zero omissions. The one verdict flip was adjudicated. The combined verdicts have SHA-256 `06e5c426d9c5a12fd0933aee16cddf6a5a1327807d729bcd5f0f6da48dcc7aee`. A receipt file is required for `check`. [Combined verdicts](2026-12-07-kubernetes-basics-module-1.2-fix2-source-verdicts.json)

## Frozen inputs

The lesson has Git blob `f92d346eb888514684828752a99f8586e95ef5ab` and SHA-256 `59fce8867389eba84c4736487c2b4196ffe9715fd98e29bc91949bdb1e5daa51` at repair merge `277cf169185d30c7e0d7d285234cc501b72cd596`. The canonical seed has SHA-256 `5cd0d86b85658e3ea3d1dabe8982267ac54d41e13f89ac746c2ee98ddc04c27f` and binds 112 claims and 124 snapshots. The runner rebuilt 115 upstream snapshots from retained raw captures and reproduced one redaction with TruffleHog 3.99.0. [Repair PR #4359](https://github.com/kube-dojo/kube-dojo.github.io/pull/4359) · [Canonical seed](../../citation-seeds/prerequisites-kubernetes-basics-module-1.2-kubectl-basics.json)

The main builder reproduced packet SHA-256 `28e12a57a212e88408060018c464ee37eab667dcef5a1808300f35ea2f8e65ea`. The packet carries 78 supported judgments and reopens 34 claims. Batch 1 checked lines 207–261 for material omissions. The three reduced packets share unpublished pin `06ccc6965edb056c2237e9e2ed0d5f5f0b608aab`. [Fix-round-1 record](2026-12-07-kubernetes-basics-module-1.2-fix1-round-record.md) · [Source receipt procedure](../source-receipt-procedure.md)

## Validated batches

Gemini 4 Neon High provided all three source replies through AGY. Concurrency peaked at two batches. The counts cover the reopened claims before adjudication.

| Batch | Run nonce | Supported | Unsupported | Contradicted | Unreadable | Omissions |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | `c76a3eae58264a01998f007f1a45dd95` | 11 | 1 | 0 | 0 | 0 |
| 2 | `c9225f0df6204bdebabe837dc8bd4077` | 11 | 1 | 0 | 0 | 0 |
| 3 | `ee74247d5b314d928cdd84011b5643f2` | 10 | 0 | 0 | 0 | 0 |

## Verdict flip

The first receipt attempt returned `verdict_flip` for `KB12-012`. The fix-round-1 judgment was supported and the new batch judged the unchanged claim unsupported. Claude Opus 5.5 adjudicated this one claim through Claude Code using a blind packet at unpublished pin `06bcbd25985a1817e6a72b113fe54a60118deb08`. Run nonce `69937a48d08d4ed2be2ab8891ec3310e` records a supported decision. The adjudicator treated credential expiry as a fact stated by the hypothetical scenario and verified the authentication rejection and credential selection premises against the candidates.

### KB12-012, batch rationale

> Line 54 is labelled '**Lesson advice.**' (author_guidance). P2 and implied premise V1 are supported, but P1 is UNSUPPORTED by KB12-012's two candidates: neither mentions credential expiration (needed for 'Expired ... credentials' and 'Refresh the authorized credential' in L47/L54; claims.go is attached to KB12-010, not KB12-012). An unresolved premise blocks acceptance.

### KB12-012.P1, batch rationale

> controlling-access supports rejecting unauthenticated/invalid requests with HTTP 401 at Authentication before reads, but neither controlling-access nor organize-cluster-access-kubeconfig documents credential expiration.

## Finding classes

| Class | Missing evidence | Related claims |
| --- | --- | --- |
| Expired credential and read failure | The batch verifier identified a gap in its candidates about credential expiry. The blind decision verified the premises needed for the advice in the stated scenario. | `KB12-010` and `KB12-011` supported. `KB12-012` and `KB12-012.P1` supported after adjudication. |
| Control-plane container identity | The candidate set needs to establish the default kind control-plane name and Docker's returned container ID field for the setup observation. | `KB12-058`, `KB12-061`, and `KB12-097` supported. `KB12-060` unsupported. |

### KB12-060, UNSUPPORTED

Control-plane container identity, page line 253.

> Retained sources support client/server version output (kubectl version), booting v1.37.0 via kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5, printing LAB_CLUSTER/LAB_DIR, and reading the Docker daemon ID via docker info --format '{{.ID}}'. However, for 'keeps the ... control-plane container ID in this terminal for cleanup' (obtained in lab_setup via docker inspect --type container --format '{{.Id}}' "$LAB_CLUSTER-control-plane"), neither the kind v0.33.0 release notes nor createcluster.go establishes that kind names the control-plane container '<cluster>-control-plane', and the docker inspect reference does not document a container JSON '.Id' field.

## Editorial, lab, and deployment evidence

Gemini 4 Neon High reviewed the exact lesson bytes at `bae77491b13da5753e528b580c091ebc987874b4` and approved with nits. The module scored 36/40 and the lab scored 21/25. The retained editorial reply has SHA-256 `df52e61c4d60c6707da45a3c0e37161763eb2d0f6700c7ba88d6a6b0ebb98bf9`. The guidance record approves all 31 guidance IDs for the exact lesson digest and has SHA-256 `76b4b1782da2b6ffefe04e805e5960c8e850294650947e1b1830943319a449c9`. The repair's binding preserves all 31 guidance IDs, quotes, labels and spans after revising the factual premises of `KB12-055`. [Editorial evidence in repair PR #4359](https://github.com/kube-dojo/kube-dojo.github.io/pull/4359)

The lab workflow succeeded on the push to `main` at `277cf169185d30c7e0d7d285234cc501b72cd596`. The sealed index binds the same lesson digest and proof SHA-256 `efc7fdab757e51f5dfdaa86e7871dbe5b5457badcb78e14bf92456296b858335`. All 49 statement digests matched, including the expected timeout for the failure exercise. The lab run supplies hosted execution evidence alongside the seed's Git and upstream snapshots. [Main lab run and job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47848144393/job/146729357863)

The deployed lesson returned HTTP 200 and passed all six HTML checks at `2026-12-07T15:46:27Z`, including the revised Docker setup advice. The smoke record binds the lesson digest to Pages head `cba91429acf6b7635fee5cd64802dce05d7fc940` and has SHA-256 `98dafe56863c799fee430614b9c8de6768a3fffda0c9cbcd14d071cd97dc0a7b`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47854376942) · [Smoke record](2026-12-07-kubernetes-basics-module-1.2-fix2-deployed-smoke.json)
