# Modern DevOps 1.3 source verification, fix round 1

The source receipt refused with `verdict_flip`. The 289 claims returned 286 S / 2 U / 1 C. Guidance premises returned 31 S / 0 U / 1 C. The verifier reported 0 material omissions in the changed ranges. [Combined verdicts](2026-12-09-modern-devops-module-1.3-fix-round-1-source-verdicts.json)

## Frozen inputs

[PR #4623](https://github.com/kube-dojo/kube-dojo.github.io/pull/4623) merged at `684d2a1a36a407e5db48b9af8c3853b4e96afa70`. GPT-6.2 Sol (OpenAI) authored the repair and canonical seed. The 620-line lesson has Git blob `bc7fe5a87aac2b35b7039675cee39b63b565ee55` and SHA-256 `7c0d92a9fa36bb10dab80e681eeee8e5aa2a89ceba3c430fc014a50b63f53be5`. The [seed](../../citation-seeds/prerequisites-modern-devops-module-1.3-cicd-pipelines.json) has SHA-256 `92cc5f47cbd0711a9c28946ea8cbf01ec8baee5802bc7918c41985a3a2c50722` and binds 28 candidates. [Lesson](../../../src/content/docs/prerequisites/modern-devops/module-1.3-cicd-pipelines.md) · [Repair record](2026-12-09-modern-devops-module-1.3-fix-1-repair.md)

The builder on the repair merge reproduced the reviewed scratch packet byte for byte (`bbb3d58c014df28f313e97d391bdfb8724eec304f64a14c2d26d2e4e568cfc23`). It used parent seed `sha256:19fa943710358169b01cda3d28fe1e64df606417c6d6f9117af538e205feff40` and [round-one verdicts](2026-12-09-modern-devops-module-1.3-round1-source-verdicts.json) `sha256:7cfa05bb006a7f1e17ac42bfd93bcea98be090430528bac8567b23cc3bc64a6d`. The packet carried 44 judgments, reopened 245 and retired 17 claim IDs. Batch 1 checked lines 31–83, 100–251 and 258–593 for omitted material claims. All 21 batches used unpublished pin `b94fd955258e2f5cea7ee083c74649dd16a80d0a`.

Of the 56 inherited negative claims and premises, 52 now have supported judgments. The repair retired three claim IDs (`MD13-C025`, `MD13-C051`, `MD13-C177`) and removed one obsolete premise (`MD13-G003.P4`). The findings below concern other claims or premises.

| Lineage reason | Reopened claims |
| --- | ---: |
| `added` | 15 |
| `affected` | 101 |
| `claim_class_changed` | 2 |
| `guidance_label_changed` | 3 |
| `source_changed` | 68 |
| `touched` | 56 |

## Editorial, hosted execution and publication

[Claude Opus 5.5's editorial](2026-12-09-modern-devops-module-1.3-fix-1-editorial.md) approved 34/40 for the lesson, 22/25 for the exercise and nine of nine advice claims. The [guidance record](2026-12-09-modern-devops-module-1.3-fix-1-guidance-editorial.json) binds the page and has SHA-256 `e60844af2858efc70763f881d65d567b9e702fab1b957cbeb9819d2bda3a346b`. The editorial reviewer and source verifier are both Anthropic. Both are outside the seed author's OpenAI family.

The hosted lab completed all 18 statements in 6 blocks on the repair merge. Its artifact `16327574889` has digest `sha256:b3c3ae56fcd764b71679b25c66201be862a034fffff6514c51ea8650b83590fd` and sealed manifest SHA-256 `c01a533ae78bbfa6bc674797d8a7f320051cf43f03eb706edfe170fb9c14fa93`. The proof SHA-256 is `8d3fce28dccbd77b4ba6744955e8e0c0bc9aaf1f62f59e928c804122fa6a3016`. The runtime observations below are bound to that artifact. The seed contains learner instructions and conditional expectations and has zero `lab_run` claims. [Main-push proof](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48390793769/job/148613742818)

| Observed output or state | Locator | Statement digest |
| --- | --- | --- |
| workspace path | block 1 statement 1 stdout | `sha256:59725a09f76438e6080c640709656f12baf3f848dd70101c336daa94754ed5f3` |
| current working directory matches the workspace | block 1 verify 3 state | `sha256:9ef93cdd828a2d33b56f44a64102d52c571d4689c9a7ca54c897080835527800` |
| the original v1 file exists | block 1 verify 5 state | `sha256:c9ac7a0cff4f1dcec65d1184798cd549b15e6473084d35150d102545fb8e8b8d` |
| the promoted directory is empty | block 1 verify 6 state | `sha256:7dff7a500161d37a0faf5ae03c66069f0408a4639516e70396f15665efeba08d` |
| stored digest marker (`stored digest`) | block 2 statement 5 stdout | `sha256:af925c463f4eaf037f0644cb3be69354378f996bc27b98e83b5b54619faded3c` |
| recorded original checksum | block 2 statement 6 stdout | `sha256:9f09d0d573c0fb66c8ca850ad21dc5469e8e92cd9ebc0b8c210e052ebb9fa82c` |
| saved file is byte-identical to the original | block 2 verify 5 state | `sha256:45e2e655b6cdf76f89dc93ce448df7c9486a5205211909138b3431d9f8960063` |
| promotion pointer is absent after storing | block 2 verify 6 state | `sha256:0f42c73d1de15b16503f7b8083d7d663a131dc125f3a7e372bb0679e3e0ad8a1` |
| copy refusal (`promotion refused`) | block 3 statement 4 stdout | `sha256:178e672343c208435395e90f687ed46c02a9b523ad37210aeb88d38f097ccccf` |
| working checksum differs from the saved checksum | block 3 verify 1 state | `sha256:812a4ff4514f82842ae4daf4d05ff04793de85fb16eba6af1bfcdf8cac1dc889` |
| no changed copy in promoted | block 3 verify 2 state | `sha256:b348c12e59214088a5601c605c8359c37f54eefba7712c25e1986fffb83285aa` |
| stored v1 content remains exact | block 3 verify 4 state | `sha256:42b4ed7599e0c4bb1520c5b69fc84424765441e30e0a0539ababea3ff84ed87d` |
| promotion marker (`promoted stored bytes`) | block 4 statement 1 stdout | `sha256:01a2cbf2d07e623d6276888c3c3917356dd20f2678a57440aad6e7d0dd67d174` |
| promoted bytes equal the stored file | block 4 verify 3 state | `sha256:8e8973b18f22d29ad4a9b8f4febd7500b6d0de614aba1b6817c7600bd3597bb5` |
| promotion pointer matches the saved checksum | block 4 verify 4 state | `sha256:f40da01d5f95527d578995cccebb1e94522b9e7aaba5479c7a328d65cd5b44b4` |
| restore marker (`bytes restored`) | block 5 statement 5 stdout | `sha256:960e891288d04f0fb29327e37145aa49ebb177620f404e07ab0e2d714b26ff14` |
| restored bytes equal the stored file | block 5 verify 3 state | `sha256:8e8973b18f22d29ad4a9b8f4febd7500b6d0de614aba1b6817c7600bd3597bb5` |
| restored pointer matches the saved checksum | block 5 verify 4 state | `sha256:f40da01d5f95527d578995cccebb1e94522b9e7aaba5479c7a328d65cd5b44b4` |
| cleanup marker (`workspace removed`) | block 6 statement 1 stdout | `sha256:b610326f53bc6a01f874bb3dbb668c2d39600e01df731cdc3902db95a4279023` |
| workspace directory is absent | block 6 verify 1 state | `sha256:2c28091ae185300620c5917e95d03a7a100d71b3b104f42956f63f3bf9540c9b` |

The active Pages deployment returned HTTP 200 and passed all 6 HTML checks at `2026-12-09T20:01:35.430188+00:00`. The served HTML has SHA-256 `b04d9a6cf9be37dcce7fea01028ba67e38f45c3e854267bab18280a2cbf83316`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48390793771) · [Deployed smoke](2026-12-09-modern-devops-module-1.3-fix-round-1-deployed-smoke.json)

## Validated source batches

Every source batch used attested Claude Opus 5.5 in read-only Claude Code at high effort. The runner verified the exact task, nonce, pin, reply digest, claim denominator and packet bindings. It checked the candidate URI, digest and literal single-line quote of each supplied source, including citations on negative claims and premises. The inherited archive lacked the named validator script. The runner rebuilt the candidate check using the current builder, reproduced the archived rejection for C025, and accepted the archived replacement for that batch.

| Batch | Task | Nonce | Seconds | S / U / C | Omissions |
| ---: | --- | --- | ---: | --- | ---: |
| 1 | `turn-kd-41-md13fix1-b01a` | `deee794163494ac9b153acee242b3038` | 241.796 | 10 S / 2 U / 0 C | 0 |
| 2 | `turn-kd-41-md13fix1-b02a` | `855f8baabef24f9eafece88a48e7fa8e` | 250.621 | 12 S / 0 U / 0 C | 0 |
| 3 | `turn-kd-41-md13fix1-b03a` | `64f1e30f4518429fa4bed423b9dae7c5` | 169.785 | 11 S / 0 U / 1 C | 0 |
| 4 | `turn-kd-41-md13fix1-b04a` | `3bfcfa912ff74048bcdf8061ebaeff11` | 230.406 | 12 S / 0 U / 0 C | 0 |
| 5 | `turn-kd-41-md13fix1-b05a` | `f864d384652541b0805ff0063d89d800` | 245.402 | 12 S / 0 U / 0 C | 0 |
| 6 | `turn-kd-41-md13fix1-b06a` | `60f8d1c452e448c6a8cfe2bca6b596c2` | 219.958 | 12 S / 0 U / 0 C | 0 |
| 7 | `turn-kd-41-md13fix1-b07a` | `30fc2b613bab48caaaebc71d9132ea6c` | 216.573 | 12 S / 0 U / 0 C | 0 |
| 8 | `turn-kd-41-md13fix1-b08a` | `1ba4cce77e084310b2efac54c53dd24b` | 301.957 | 12 S / 0 U / 0 C | 0 |
| 9 | `turn-kd-41-md13fix1-b09a` | `fee136ac0bcb4538a21df098193cb230` | 191.649 | 12 S / 0 U / 0 C | 0 |
| 10 | `turn-kd-41-md13fix1-b10a` | `d4cecb13750c4d50bd9be9f1186b16ac` | 239.814 | 12 S / 0 U / 0 C | 0 |
| 11 | `turn-kd-41-md13fix1-b11a` | `a2767f9f664d4f95882fc064ec8255e6` | 181.75 | 12 S / 0 U / 0 C | 0 |
| 12 | `turn-kd-41-md13fix1-b12a` | `fd76f83a0a494da3bb1ab62f18962cfb` | 221.417 | 12 S / 0 U / 0 C | 0 |
| 13 | `turn-kd-41-md13fix1-b13a` | `17fcafd3bc65417d8edba374697c1b00` | 184.171 | 12 S / 0 U / 0 C | 0 |
| 14 | `turn-kd-41-md13fix1-b14a` | `c648056fb4104988944f51e49cbbc019` | 239.74 | 12 S / 0 U / 0 C | 0 |
| 15 | `turn-kd-41-md13fix1-b15a` | `fbee1af334c6490fbafefc2d8e6a59df` | 134.661 | 12 S / 0 U / 0 C | 0 |
| 16 | `turn-kd-41-md13fix1-b16a` | `f36e6c689e0a4708934765409384f48f` | 215.184 | 12 S / 0 U / 0 C | 0 |
| 17 | `turn-kd-41-md13fix1-b17a` | `c0bbaaedf2cf431d9f7d147a888bc180` | 152.865 | 12 S / 0 U / 0 C | 0 |
| 18 | `turn-kd-41-md13fix1-b18a` | `2a92d079b2184ddaae1f893e55671c14` | 144.723 | 12 S / 0 U / 0 C | 0 |
| 19 | `turn-kd-41-md13fix1-b19a` | `1a56359b4728461ea57d3405ba1c743b` | 204.27 | 12 S / 0 U / 0 C | 0 |
| 20 | `turn-kd-41-md13fix1-b20a` | `942d0359313f40ceae4eaeba1ea5d9c0` | 199.677 | 12 S / 0 U / 0 C | 0 |
| 21 | `turn-kd-41-md13fix1-b21a` | `76d5f885af284891ad753f2730b5d530` | 195.368 | 5 S / 0 U / 0 C | 0 |

### Attempt and adjudication dispositions

- All 21 source replies validated on their first attempt. Two earlier wait clients reached their time limit and resumed successfully on the original nonces.

| Claim | Prior | Fix-round judgment | Disposition |
| --- | --- | --- | --- |
| `MD13-C030` | SUPPORTED | UNSUPPORTED | Open. The lead assigned this claim to fix round 2 on a changed claim digest. |

The blind packet SHA-256 was `8647c9cfbdd7c11d0e09ee90410fc71d423d178ea9fb5fa55ea5073366ccc7ac`. It held one claim and excluded the earlier verdicts. The launch dry run exited 2 before a verifier started.

```sh
env -u CLAUDE_CONFIG_DIR timeout 600 "$LU_PYTHON" -I -m lu_machinery.dispatch dispatch \
  --repo kube-dojo --agent grok --model grok-4.7 --effort high --mode read-only \
  --worktree --server main --branch codex/turn-kd-41-md13fix1 \
  --pinned-head 8b8b120b16e5af6078ff5e878d9ede8b9516f9f8 \
  --task-id turn-kd-41-md13fix1-adj-c030 \
  --prompt-file "$LU_TASK_SCRATCH/round1/adjudication-prompt.md" \
  --research-role quality --research-task-family source-verification --research-track prerequisites \
  --research-owned-path src/content/docs/prerequisites/modern-devops/module-1.3-cicd-pipelines.md \
  --hard-timeout 900 --dry-run
```

> dispatcher: grok_formal_review_off: the catalog does not admit native Grok to formal review (review_scheduler.endpoints.grok.formal_review_eligible)

On 2026-12-09 at 20:54:05 UTC the lead authorized publishing this refusal with the flip open. Fix round 2 will address the C030 evidence gap and re-verify the changed claim digest.

## Receipt replay

The unchanged `receipt` command exited 1. Its diagnostic was `claims ['MD13-C030'] changed verdict at an unchanged claim digest; record a second-family adjudication`. The fresh `origin/main` replay returned the same refusal and the same combined verdict bytes.

The unchanged `check` command given the negative judgments exited 1 at `claim_verdict` before reading the ledger. Its diagnostic was `claim MD13-C015 is not SUPPORTED (UNSUPPORTED)`. C015 and G001, including G001.I1, prevent acceptance independently of the flip.

The independent raw-capture replay verified all 21 external captures. The live ledger has zero matching page rows. The positive overlay and contradicted control require a valid source receipt. The ledger bytes were preserved.

## Finding classes

| Class | Members | Smallest fix |
| --- | --- | --- |
| Exercise scope and named userland | `MD13-C015` | Split the cross-module references and the OpenGitOps principle from the local exercise scope. Bind the requirements and commands to their exact committed spans and relevant manuals. |
| Structural label treated as a claim | `MD13-C030` | Replace the summary-only claim with the expanded block’s material distinction between a manual copy and automated deployment. Bind the rewritten claim to the exact scenario and the continuous delivery and deployment definitions, then re-verify the new claim digest. |
| Product choice with overlapping criteria | `MD13-G001`, `MD13-G001.I1` | Separate the documented product features from the selection advice. Base the choice on an explicit repository integration or execution requirement that can distinguish the products. |

## Verifier findings

The rationales below retain the verifier’s wording.

### MD13-C015, UNSUPPORTED

Exercise scope and named userland. Page lines 29–29. Lineage reason `source_changed`.

> Principle 3, Module 1.2 teaching the principles (its 'The Four Principles' section) and Module 1.1 covering declarative configuration are supported. But the claim also asserts what this lesson's exercise does: Bash with named GNU long options, and no CI product install, registry push or Deployment. Only this page's snapshot could show that, and it is not among C015's candidates. No candidate supports those exercise-scope sentences or the userland sentence.

### MD13-C030, UNSUPPORTED

Structural label treated as a claim. Page lines 50–50. Lineage reason `affected`.

> The only candidate is the author's repair record. It repeats the summary text at a stale 'Line 57' and names itself as the evidence. That is circular, and matching text is not support. It does not show what the details block contains. That would need the page snapshot, which is not a C030 candidate.

### MD13-G001, CONTRADICTED

Product choice with overlapping criteria. Page lines 122–122. Lineage reason `touched`.

> Line 122 is labelled lesson advice. Author premises P1-P4 are each supported by their pinned candidates. The implied premise I1, that the named run shapes distinguish the products, is contradicted: GitLab's own page says its runners run on physical or virtual machines and run jobs in containers, the shape the advice assigns to GitHub Actions. The rule needs a discriminating criterion or a scoped rewording.

### MD13-G001.I1, CONTRADICTED

Product choice with overlapping criteria. Page lines 122–122. Lineage reason `touched`.

> The advice maps 'jobs on a virtual-machine runner or in a container' to GitHub Actions and a different shape to GitLab CI, but the GitLab candidate says GitLab runners run on physical machines or virtual instances (line 128) and run jobs in a container. The decision rule therefore does not discriminate between these products.
