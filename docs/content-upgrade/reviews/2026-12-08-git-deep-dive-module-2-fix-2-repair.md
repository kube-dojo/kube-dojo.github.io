# Git Deep Dive 2 fix-2 repair

This repair resolves every negative of the Git Deep Dive 2 source fix round 1 for the English lesson [Advanced Merging](../../../src/content/docs/prerequisites/git-deep-dive/module-2-advanced-merging.md). Fix round 1 refused the receipt with `material_omissions`: 16 unsupported claims, 4 contradicted claims, 12 negative guidance premises and 9 omissions, 41 negatives in 6 classes. [Fix round 1 record](2026-12-08-git-deep-dive-module-2-fix-round-1-record.md) · [Fix round 1 verdicts](2026-12-08-git-deep-dive-module-2-fix-round-1-source-verdicts.json)

## Author

Claude Opus 5.5 (`claude-opus-5-5`, Anthropic) authored this repair in dispatch task `turn-kd-36-gdd2fix2` under issue #2278; its commits carry `X-Agent: claude/turn-kd-36-gdd2fix2`. The same model and family prepared the page, wrote the fix-1 repair and authored the parent seed, so the seed's author family stays Anthropic. The fix round 1 verifier (GPT-6.2 Sol, OpenAI) and the editorial reviewer (Gemini 4 Neon High, Google) are both outside that family.

## Inputs

| Input | Value |
| --- | --- |
| Parent page | blob `47b70f2386a452cd3fc999a4c2eef9ec3c67ddc3`, SHA-256 `02fb345403699233373a6430dd481eb193cc0ad1b881d902ceda0bb601efbc99`, 961 lines |
| Parent seed | SHA-256 `3d1e919714661124f07f9f1fa6da36e54425efdf8345e9d221c5f972ff654423`, 229 claims, 35 guidance, 83 sources |
| Prior verdict set | SHA-256 `200c4015c110704775b980d151ee31a4202cd8f009c3d2e18cc483fbea4512a4` |

## Method

The fix-1 lesson binds this repair: every advice label is a target for implied premises. So each advice claim's premises were listed before any edit, and an edit was made only where the wording itself was the defect. The order of preference was a seed-only fix (a candidate or premise that states the fact), a narrower sentence, and a cut. No new advice label was added. The first page block (frontmatter and introduction) is byte-identical, and the page keeps 961 lines, so the lab proof's block lines and statement digests are unchanged.

External sources reuse the retained fix-round-1 captures, byte for byte, so a claim whose wording and candidates did not change keeps its source binding. Two new upstream captures, both on `kubernetes.io`:

| Capture | What it adds |
| --- | --- |
| [kubectl apply reference](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_apply/) | "If server strategy, submit server-side request without persisting the resource." |
| [Good practices for Kubernetes Secrets](https://kubernetes.io/docs/concepts/security/secrets-good-practices/) | A Secret manifest shared or checked in to a source repository "is available to everyone who can read the manifest." |

## Finding classes and dispositions

| Class (fix round 1) | Member | Disposition |
| --- | --- | --- |
| Implied premise of labelled advice without a source | GDD2-066 (I3) | Seed only. New premise P4 cites the kubectl apply reference: a server dry run does not persist the resource. |
| | GDD2-093 (P4) | The bullet is narrowed to GitHub flow's own tip, "Make a separate branch for each set of unrelated changes", with its stated outcome (easier review feedback). The deployment approval and recovery clause is cut. One premise, quoted from the GitHub flow page. |
| | GDD2-107 (I4) | "or policy-as-code" is cut from the table's Use When cell, so the rendering, schema and server checks apply to Kubernetes YAML, Helm output and Kustomize overlays only. |
| | GDD2-128 (I1) | Seed only. `merge-ort.c` at commit `a018953` is added: a modify/delete conflict keeps the modified stage as the result and reports "Version %s of %s left in tree". The seed now declares the claim as guidance (review F1 below), with that premise as P1. |
| | GDD2-209 (P4) | "Validate syntax and behavior separately." is cut from step 4. |
| | GDD2-213 (P5) | Seed only. kubeconform's `main.go` (stdin when the only file argument is `-`) and the 1.37.0 strict Deployment and Secret schemas are added, with premises P4 and P5. |
| | GDD2-216 (P3) | The second sentence (short-lived branches simplify integration; maintenance branches; no ranking) is cut. |
| | GDD2-219 (P2) | The editor shortcut is replaced by `git checkout --ours`, whose whole-file scope the checkout manual states. |
| | GDD2-223 (P4) | ", and every route still goes through the required review" is cut. |
| Census: implied advice premise | Omission 2 | "messages or" is cut; the advice now covers strategy names only, which the 2.50 synonym change supports. |
| | Omission 5 | Seed only. GDD2-212 gains premise P2, quoted from the Secrets good-practices page. |
| | Omission 7 | Seed only. GDD2-214 gains premise P3, quoted from git-rerere: rerere leaves the index alone, so the final sanity checks with `git diff` and `git add` remain. |
| | Omission 8 | Resolved with GDD2-093: the "small so the change stays focused" reason is gone. |
| Census: unseeded statement | Omission 1 | The graph-reading sentence on line 35 is cut. |
| | Omission 3 | "Identifying the merge inputs is separate from choosing how Git combines them." is cut; GDD2-035 now reads "A merge strategy governs how Git combines the changes." and also cites `merge-strategies.adoc`. |
| | Omission 4 | The unlabelled "inspect the index and decide" sentence on line 162 is cut. |
| | Omission 6 | GDD2-063 now states the rewrite: Kustomize "replaces a Deployment's reference to the generator's name with the generated name". The Kustomize task page states this for generated ConfigMaps and says generated Secrets are used the same way. |
| | Omission 9 | "but the history alone does not establish the command or the intent" is cut. The remaining first clause is seeded as new claim GDD2-231 (git-checkout and git-merge). |
| Tool behaviour stated more absolutely than its source | GDD2-115 (I3) | The decision table's column is "Validation" and its lead sentence says "the validation to run on the result", so a clean merge's commit no longer precedes its validation. |
| | GDD2-167 | "maps of strings" becomes "accepts string or null values ... and does not compare the two maps". |
| | GDD2-221 (P1) | Seed only. Premise P1 no longer says Git stops only on text hunks; it says a merge without conflicts is recorded in a new commit. |
| | GDD2-228 (P2) | Seed only. Premise P2 states string or null values and no comparison rule. |
| Lesson prose with a part no candidate states | GDD2-013 | Seed only. The other linked files at commit `a018953` are added: `git-merge-octopus.sh`, `config/rerere.adoc`, `config/gc.adoc` and `RelNotes/2.50.0.adoc`. |
| | GDD2-027 | "and vary with the repository" is cut. |
| | GDD2-051 | The staging-limits sentences on line 180 are cut, and the claim is removed. Validation before staging stays taught as labelled advice on line 283 and in Task 4. |
| Exercise step, hint or prerequisite beyond its candidates | GDD2-140 | The hint says `UU` marks an unmerged path both sides modified (the git-status definition); git-show (plain blob contents) is added. |
| | GDD2-158 | Seed only. Bash (output redirection), the 1.37.0 strict Deployment schema and the ConfigMap concept page (`envFrom` and `configMapRef`) are added. |
| | GDD2-162 | Seed only. `git-merge-octopus.sh` at `a018953` is added: it allows only the last head a hand-resolvable conflict and exits 1 after it. |
| | GDD2-227 | Seed only. The lesson page itself is added for the blocks' commands, variables and directory, which the claim describes. This is a factual claim about the page's own blocks, not a guidance premise. |

## Class census

Each class was checked over the whole page and seed, not only its listed members.

| Class | Census result |
| --- | --- |
| Advice without a visible label | Line 162 is cut (Omission 4). Line 182's "commit or stash unrelated changes" is restated as the merge manual's own warning (GDD2-052). Line 390's GitOps instruction is restated as a fact about the controller (GDD2-096). Line 168's unclaimed "validation must establish" sentence is cut. The other imperatives are command how-tos, lab directions or the Common Mistakes fix column, all with supported claims. |
| Labelled advice premises | All guidance claims were rechecked. The members above gained premises or were narrowed. No label was added, and none was moved. |
| Claims sharing a line with an advice label | 35 seeded-factual claims sat on a labelled line. The fix round 1 verifier judged four of them as advice: GDD2-109, 112, 125 and 128. The seed now declares those four as guidance (review F1 below). The editorial also decided the other 31 as contingent advice. |
| Technical premises inside hypothetical examples | Line 184 (Omission 5) and line 283 (Omission 6) are fixed. Lines 291, 392 and 424 rest on supported claims (GDD2-065, 098 and 108). |
| Two-tool conjunctive premises | GDD2-213 now sources both tools in its pipeline: Kustomize and kubeconform, including standard input. GDD2-066 sources kubeconform and kubectl separately. |
| Lab commands and fields without a candidate | GDD2-158, 162 and 227 above. The 15 blocks did not change. |

## Cuts and the lesson outcomes

| Cut | Outcome still taught by |
| --- | --- |
| Line 35 graph-reading sentence; line 154 input/strategy sentence | Outcome 2 (choose and explain merges): the fast-forward, three-way and merge-base sections and the decision framework. |
| Line 162 index sentence; step 4's separate validation; line 168's validation sentence; line 180's staging limits | Outcome 3 (resolve and validate): the labelled render-and-validate advice on line 283, the layered validation pattern and Task 4. |
| "messages or" on line 37 | Outcome 5 (installed version and strategy names): unchanged. |
| GitHub flow deployment approval and recovery clause; the short-lived-branch sentence on line 392 | Outcome 4 (evaluate branching models): the three model sections, the worked decision and Quiz 5. |
| "policy-as-code" in the patterns table | Outcome 3: layered validation for Kubernetes manifests. |
| The review-route clause in Quiz 1; the history-intent clause in Quiz 4 | Outcomes 1 and 5: the quiz answers keep the diagnosis and the parent and remerge comparison. |

## Reseed

The seed was rebuilt with main's builder from the parent seed above (`--parent-seed`), with the 78 retained captures plus the two new ones.

| Output | Value |
| --- | --- |
| Page | blob `8bdb854b2fd027d77779ac04d02beeb43c679188`, SHA-256 `59b112442f815263a9aeb8fc4cb10ac604708f49889ae696fcdd616810e2c66e`, 961 lines |
| Seed | SHA-256 `2f14d1191f5a650a47b1caff7019cba3352dc46654545566d3253c73cc684982`, 229 claims, 39 guidance, 86 sources |
| Lab proof | SHA-256 `b098823d6c267bb40af63fa54b562298eb29c600a879fd25d27f9fa86e2bf18f` (page digest rebound only) |

A scratch packet from main's builder (`--prior-seed` the parent seed, `--prior-verdicts` the fix round 1 set, `--full-census`) exited 0. Its SHA-256 is `23eb1b3812b2930ac47bebc69245f2eb6e191f575be925d10d556bb4419d743f`, and it has no candidate coverage gap and no waiver. It carries 86 judgments and re-verifies 143 claims: 104 `affected`, 23 `touched`, 10 `source_changed`, 4 `claim_class_changed` (GDD2-109, 112, 125 and 128), 1 `prior_disputed` (GDD2-101, adjudicated in fix round 1) and 1 `added` (GDD2-231). GDD2-051 is removed. The census scope is `page`.

### Fix round 2 batch plan

The builder's plan is fixed: claim order, at most 12 claims per batch, 12 batches. Batch 1 owns the whole-page census, which covers every changed line.

| Batch | Claims |
| --- | --- |
| 1 | GDD2-012 to GDD2-024 |
| 2 | GDD2-025 to GDD2-036 |
| 3 | GDD2-037 to GDD2-048 |
| 4 | GDD2-049 to GDD2-061 |
| 5 | GDD2-062 to GDD2-092 |
| 6 | GDD2-093 to GDD2-106 |
| 7 | GDD2-107 to GDD2-126 |
| 8 | GDD2-127 to GDD2-144 |
| 9 | GDD2-145 to GDD2-156 |
| 10 | GDD2-157 to GDD2-206 |
| 11 | GDD2-207 to GDD2-219 |
| 12 | GDD2-220 to GDD2-231 (11 claims) |

## Review round 1 fix

Review round 1 (Gemini 4 Neon High, task `turn-kd-36-gdd2fix2-rv1`, head `8a278a2e`) requested changes for one P2 finding, F1. The builder's `guidance_bindings` requires the editorial record to name exactly the claims the verifier judges as advice. The fix round 1 verifier had judged four seeded-factual claims as advice (GDD2-109, 112, 125 and 128), so a 35-claim record would refuse the receipt with `guidance_editorial_claim_mismatch`. The seed now declares those four as guidance, with the premises the fix round 1 verifier listed. GDD2-128's first premise is the one this repair sources from `merge-ort.c`. A second editorial call decided all 39 guidance claims. It also gave contingent advice decisions on the other 31 factual claims that share a line with an advice label. If the fix round 2 verifier judges a different set as advice, the record PR can write an editorial record that names exactly that set from approved decisions, or report the mismatch. The page and lab proof are unchanged.

## Editorial

Gemini 4 Neon High (Google) on AGY made two read-only calls on the page bytes above. The route attested `gemini-4-neon-high` both times.

| Call | Task, run nonce | Pinned head | Reply SHA-256 | Result |
| --- | --- | --- | --- | --- |
| 1 | `turn-kd-36-gdd2fix2-ed1`, `c55de0fee0f0449786258a29feb10d43` | `5fdd0c60b258276ea0788a80c6d716a26619d8dd` | `fb95d841b8ed4c6200a44e64aacac2510c061bd658a3827774a1d8b20a1bf18d` | APPROVE; 35 of 35 then-seeded guidance claims approved |
| 2 (review F1) | `turn-kd-36-gdd2fix2-ed2`, `1f3341de661c4386b5bbd51982c2e079` | `717b2d9e4d9c41ad3782545485f628ce03089f74` | `cba0b96340b51e1cb56a688b65117a68a054854ca0b26a8977e97ddbfb1a4699` | APPROVE; 39 of 39 guidance claims and 31 of 31 contingent advice decisions approved |

Both calls scored D 37/40 (D1 5, D2 5, D3 5, D4 4, D5 5, D6 5, D7 4, D8 4) and L 22/25 (L1 4, L2 5, L3 5, L4 4, L5 4), with every score at least 4. Neither call found a material finding. The 31 contingent claims are GDD2-013, 036, 037, 039, 047, 048, 049, 058, 059, 063, 065, 071, 072, 077, 078, 086, 088, 098, 103, 104, 105, 108, 110, 111, 113, 127, 130, 131, 132, 167 and 229. The three nits carry from the fix-1 editorial and stay as they are:

- **Advice-label density in lines 407-447.** The labels mark each advice sentence for the source verifier, so merging them would hide that boundary.
- **The GitFlow Tradeoff bullet's form.** Adding an advice bullet would add an advice claim with new implied premises.
- **An unsupported `kc_platform` still downloads before the digest check refuses it.** The block still fails closed, and the lab blocks stay unchanged so the proof's statement digests hold.

The [guidance editorial record](2026-12-08-git-deep-dive-module-2-fix-2-guidance-editorial.json) comes from call 2. It binds the page digest and names the 39 seeded guidance claim IDs.

## Lab

No lab block changed; the proof's `page_sha256` is rebound to the new page digest. Main-push run `48019053279` binds the parent bytes only. Fix round 2 may cite only a successful main-push **Lab proofs on kind** run on the landed page and proof bytes.
