# Docker Fundamentals source verification fix round 2

The source receipt builder exited 1 with `verdict_flip`. CN12-027 and CN12-028 changed from `SUPPORTED` to `UNSUPPORTED` at unchanged claim digests. Source acceptance is pending an independent adjudication of both claims.

Gemini 4 Neon High through AGY verified the 29 reopened claims in three batches of 12, 12 and 5, with at most two batches running at once. The combined verdicts cover all 94 claims, with 65 judgments carried forward. The totals are 92 supported, two unsupported, zero contradicted and zero unreadable. Batch 1 checked changed-context lines 57–73 and 78–131 and reported zero omissions.

## Bound evidence

- The English lesson blob is `23e909722b1e834a7a1c01aa45366359d3e17f4f` and its SHA-256 is `d002e5a0be1ee95929f442a4b2c7bac1eee45a4cc3d6d1d8c04588542c3aa177`. The repair merged at `ab26bfd5b9f7ef3569efceaa003bf6ad30b51124`. [Repair #4328](https://github.com/kube-dojo/kube-dojo.github.io/pull/4328)
- The canonical seed SHA-256 is `20a1c38c4176e3c975a53e945efe6185bce2de6ff49ce7bf3d5c01596d91f0c6`. The prior verdict SHA-256 is `eb46be1fa014f4bd94b1dd76a60dea1fcc6b7eff98c3d9c100bf750a158d97cb`. [Canonical seed](../../citation-seeds/prerequisites-cloud-native-101-module-1.2-docker-fundamentals.json) [Prior verdicts](2026-12-07-cloud-native-101-module-1.2-fix1-source-verdicts.json)
- Main's builder reproduced packet SHA-256 `69814ea02a539633a12af7a90f10549b3e0edc64ad38ef9578ab5ca92a840cc3` from the merged inputs. The local pin `3d1f0a87fa237c311b276b2f92e1b54422b6ccd4` bound the three batches. The accepted replies passed the identity, packet and literal-quote checks. The first reply for batch 1 used an incorrect snapshot digest for CN12-029. The replacement passed the binding checks on the same packet. The 89 capture replays reproduced three redactions. [Combined verdicts, SHA-256 `f3137a1320eac8bf857557eef7a3052398ca7c0985698d4d7de5a436a0c7dd97`](2026-12-07-cloud-native-101-module-1.2-fix2-source-verdicts.json)
- The repair's independent editorial review scored the exact lesson 34/40 and the lab design 21/25. Its guidance record approved all nine advice claims at the lesson digest. The receipt command used that record with SHA-256 `19f7ce833cf99ff9c457e97912400693795931aa1902bbe2d512673791ab2320`. [Editorial evidence](https://github.com/kube-dojo/kube-dojo.github.io/pull/4328)
- The hosted lab passed 13/13 blocks and 62/62 statements at repair head `8b9f55d0c23cfdb9ed2ab12ef9edab983e015f73`. [Lab job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47757426781/job/146423867128)
- The live smoke returned HTTP 200 and matched all five strings at Pages head `c1dcaf7176940568ce2e5c34825348e1494fc2b6`. Its SHA-256 is `d6c9521b0ee201302a320c6b039dd8f50df8e50b5471eb47b82934e0fe8042b7`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47759820628) [Deployed smoke](2026-12-07-cloud-native-101-module-1.2-fix2-source-deployed-smoke.json)

## Negative verdicts

| Class | Meaning | Claims |
| --- | --- | --- |
| Unlabelled lesson advice | The retained candidates support the surrounding Docker behavior. The operational recommendation has no lesson advice label and lacks support from those candidates. | CN12-027, CN12-028 |

### CN12-027, line 88

> Candidate sources support that the docker client targets a daemon chosen by context and that 127.0.0.1 published ports are reachable only from the Docker host, but none prescribe 'Check the endpoint before changing Docker state.', which appears on line 88 as unlabelled lesson advice.

### CN12-028, line 90

> Candidate sources support docker run, separate docker create/start, stdout container ID output from docker create, and easy-to-remember --name identifiers, but none state or recommend 'Keep that ID for inspection and cleanup.', which appears on line 90 as unlabelled lesson advice.
