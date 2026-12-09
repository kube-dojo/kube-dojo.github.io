# Modern DevOps 1.1 source fix round 1

The source receipt refused with `claim_verdict`. Of 131 claims, 129 were supported, 2 unsupported and 0 contradicted. Of 93 advice premises, 92 were supported, 1 unsupported and 0 contradicted. The census reported zero omissions. [Combined verdicts](2026-12-09-modern-devops-1.1-fix-round-1-source-verdicts.json)

## Frozen inputs

The repair merged as `1cc710d9471e428cba2b6d62df5b6f625fa5839d`. The English lesson has Git blob `ddb3ea7b3a8706f81728174e3ad9682de8bcaf82` and SHA-256 `d8f13b1ebd74e2d978e482719f6a52b83b4a80da5e131c0361b3f1d1c26c06f2`. The canonical seed SHA-256 is `d4df949b24340a0b384476b77caec6111975b837632f90a4a9041045ade60d59`. GPT-6.2 Sol (OpenAI) prepared and repaired the page and seed. [Repair PR #4549](https://github.com/kube-dojo/kube-dojo.github.io/pull/4549) · [Repair record](2026-12-09-modern-devops-1.1-fix-1-repair.md) · [Canonical seed](../../citation-seeds/prerequisites-modern-devops-module-1.1-infrastructure-as-code.json)

The packet rebuilt byte-for-byte from the merged repair with SHA-256 `8b26fa53b21a02fab181a225c753fab7b82f98cc33b28ea80af6f2a243ab6522`. It binds 131 claims, 24 guidance claims with 59 declared premises and 99 candidate sources, including 92 upstream captures. The parent seed SHA-256 is `c3b66d34dc227972a093a30f821c4908f168072bc09d35329fc34f785a8b19d8` and the prior verdict set SHA-256 is `c55a10d618eb15ff56e67fb35425eccf0e493cbb9f235899c03eb410108db4e8`. The builder carries 46 claims and re-verifies 85. Of those, 71 have changed source bindings and 14 have changed context. The prior set marked its coverage complete, so batch 1's census covers the changed ranges 23–30, 52–76, 104–115, 306–374 and 441–447. The packet builder found zero literal gaps, zero link gaps and zero waivers. [Prior verdicts](2026-12-08-modern-devops-1.1-round1-source-verdicts.json)

## Independent editorial, lab and deployment

Gemini 4 Neon High approved the final page at 35/40 for the lesson and 21/25 for the lab. Every dimension scored at least 4. The guidance record binds the final page and has SHA-256 `d6740fa747fc8eb74315fd95c45c45ee2edb12ad9856d2ec52deef7d1abd849d`. It approves all 24 labelled advice claims. [Guidance editorial](2026-12-09-modern-devops-1.1-fix-1-guidance-editorial.json)

The main-push lab job passed at the repair merge. Its artifact `16234184409` has SHA-256 `67068fd783b6d46dae8ab8c25bbac5d28752603fc70133386a20c7ef927c1198`, and the index binds the final page SHA-256 and proof SHA-256 `239cb33a9798d4089fbfc53ce7041fb3ffa1cda376d73f982159fdaf0de93a20`. All five blocks, 32 exercise statements and ten verification statements passed. Setup statement 4 printed `Client Version: v1.37.3`. The seed binds the version to the pinned release and version-printer sources. The runtime evidence comes from the hosted artifact. [Main-push lab run 48196723548, job 147938329353](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48196723548/job/147938329353)

Pages deployed the repair merge. The live lesson returned HTTP 200 on 2026-12-09 at 00:42:08 UTC, with all five exact HTML checks passing. The smoke record SHA-256 is `3a40b90d6d7e7b1228816051872ad341e0b582f51af88f797cc9aa26ca0dabf0`. [Pages run 48196723378](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48196723378) · [Deployed smoke](2026-12-09-modern-devops-1.1-fix-round-1-deployed-smoke.json)

## Validated batches

Claude Opus 5.5 (Anthropic, native Claude, high effort) supplied the eight accepted batch replies. They shared unpublished Git pin `153b6cbf6fbe410c436d832885d7b6f332921f82`, whose parent is the repair merge. The runner verified task and model attestation, packet and reply digests, assigned claims, candidate references, and the locator and literal quote of every selected citation. Three earlier attempts cited a Git object or upstream candidate outside the assigned claim's sources and were excluded.

| Batch | Task | Run nonce | Supported | Unsupported | Contradicted | Omissions |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| 1 | `turn-kd-38-md11fix1-b01b` | `d7c3b4c83d1247939706b68b168886f0` | 12 | 0 | 0 | 0 |
| 2 | `turn-kd-38-md11fix1-b02a` | `b36a5eb5886d4f76a188d22aaa4da347` | 11 | 1 | 0 | 0 |
| 3 | `turn-kd-38-md11fix1-b03c` | `7245b1a2409945bb8e58c0bebd97b983` | 12 | 0 | 0 | 0 |
| 4 | `turn-kd-38-md11fix1-b04a` | `fd0d38588575412e864f7c79d28cbdbc` | 12 | 0 | 0 | 0 |
| 5 | `turn-kd-38-md11fix1-b05a` | `d04878a934c2425793eaf453cfe52b8d` | 11 | 1 | 0 | 0 |
| 6 | `turn-kd-38-md11fix1-b06a` | `e065350e150f4179b180bbaeef22a1ac` | 12 | 0 | 0 | 0 |
| 7 | `turn-kd-38-md11fix1-b07a` | `0b367950aafe4ffd9d46b8a73a31c9d9` | 12 | 0 | 0 | 0 |
| 8 | `turn-kd-38-md11fix1-b08a` | `d55421ae6dba4ed7ba88da0926f4a3a8` | 1 | 0 | 0 | 0 |

The final combined verdicts have SHA-256 `a04044da402e5bd4176d14dbecb65219ec3830c3075a101c4f935e0440aed79c`.

## Verdict flip

`MD11-G004` changed from SUPPORTED to UNSUPPORTED at the unchanged digest `sha256:f49f6b5abfa1dbef70c5b93f1b69adcff0dfdc469ca5894e716c5154fb42089f`. Gemini 4 Neon High (Google, native AGY) judged it blind in dispatch `turn-kd-38-md11fix1-adj004` with run nonce `75555e91032446b4b0af7ce2640ec0f3` and decided `UNSUPPORTED`. The adjudicator was independent of the author and both source rounds.

The Opus batch gave this rationale.

> Label confirmed at line 75. P1-P3 and the import-identity and state-write premises are supported. The premise behind restricting state access, that state files hold sensitive values, has no support in this claim's candidates (plan, locking, import). The captured manage-sensitive-data snapshot, seeded only for C024, would support it; add it as a G004 candidate and re-verify.

`MD11-G004.I2` was UNSUPPORTED.

> None of G004's candidates (plan, locking, import) says state holds sensitive values; the plan page covers only saved plan files. Support exists in the manage-sensitive-data snapshot, which is not a G004 candidate.

## Finding classes

| Class | Claim or premise | Evidence needed |
| --- | --- | --- |
| Sensitive values in state | `MD11-G004`, `MD11-G004.I1` | Add the existing manage-sensitive-data capture to the advice row for the state-file premise. |
| kind-generated node name | `MD11-C063` | Add the pinned [ControlPlaneRole declaration](https://raw.githubusercontent.com/kubernetes-sigs/kind/v0.33.0/pkg/internal/apis/config/types.go) at line 120 to the claim's candidates. |

## Verifier findings

The rationales below reproduce the final judgments verbatim.

### MD11-G004, UNSUPPORTED

> Line 75 is explicitly labelled as lesson advice and gives prescriptive recommendations. Declared premises P1-P3 and implied premises I2-I3 are supported by the captured Terraform plan, state locking, and import docs. However, 'Restrict state and plan access' also relies on omitted material premise I1 (state files can contain sensitive values, stated on line 73), which none of the three captured candidate sources support. Because I1 is unresolved, the guidance claim is UNSUPPORTED.

`MD11-G004.I1` (UNSUPPORTED)

> The advice 'Restrict state and plan access' (motivated by line 73) depends on state files also containing sensitive values, not only saved plans. The captured plan doc only covers sensitive data in saved plan files, while the captured locking and import docs never address sensitive data in state or restricting state access. No captured candidate supports this premise.

### MD11-C063, UNSUPPORTED

> The ID half is supported: docker inspect --type container with a Go template returns the container's Id, generated as a 64-character lowercase hex string; kubectl create namespace is documented. But the inspected name "$IAC_CLUSTER-control-plane" rests on kind naming nodes clusterName-role with the default ControlPlaneRole, and no candidate for this claim shows that ControlPlaneRole's string value is "control-plane". That literal link is missing.

## Receipt disposition

The receipt command exited 1 with `claim_verdict`.

> claim MD11-G004 is not SUPPORTED (UNSUPPORTED)

No receipt was written, so there is no candidate for the direct or in-memory ledger `check`. The Prerequisites lead owns the remaining source evidence and any subsequent ledger approval.
