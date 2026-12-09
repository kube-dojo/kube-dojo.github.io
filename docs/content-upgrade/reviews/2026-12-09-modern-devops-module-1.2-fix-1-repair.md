# Modern DevOps 1.2 fix-1 repair

Round 1 (#4564) reported 62 supported, 20 unsupported and 1 contradicted claim of 83, and 41 supported, 8 unsupported and 0 contradicted premises of 49. This repair keeps all 83 claim IDs. It adds a candidate where a manual states the sentence, and it changes the page only where no captured source can support the sentence as written.

## Digests

Page SHA-256 before `46770d951fb220a30f8a161bb0d813919dec17e4524aff257d6f7034510f1b53` (650 lines). Page SHA-256 after `3918bc54b187a0d7e5135e4910b31939d84063e75fb55dbcb4d7f4721f6b8897` (654 lines). Seed SHA-256 before `b9b9e3f9430f31887b330aad3f92ee4b8077d3dba637fb4c86e0b611dc6c208c`. Seed SHA-256 after `4d628b5407d4f73cd6b5e85156b465ee558a07bc5edc4fda1a51ffb4479c0a5c` (83 claims, 68 sources). Lab proof SHA-256 `d4f086f83745efc4894ae8d48312266a73e801b966d074ab1a20a40d86b156f5`; it rebinds `page_sha256` and leaves the six exercise blocks and their statements unchanged.

## Lineage

`lineage()` in `scripts/quality/build_source_receipt.py` sets `census_scope` to `"changed"` when the prior verdict set has `coverage_complete` true, the packet was not built with `--full-census`, and the guidance policy did not change; otherwise it sets `"page"`. Round 1 has `coverage_complete` true and zero omissions, and this seed keeps `author-guidance-v1`, so the builder set `census_scope` to `"changed"`. It did not force a page census.

The packet carries 20 claims and reopens 63: 44 `source_changed`, 18 `affected`, 1 `touched` (MD12-C017). Changed ranges are lines 23–30, 75–90, 129–215 and 254–651. Batch 1 owns the omission census for those ranges. The plan has six batches of at most 12 claims:

1. MD12-C004, C006, C007, C008, C009, C011, C012, C013, G001, C014, C015, C016
2. MD12-C017, C018, C019, C020, G002, C021, C023, C024, G005, C029, C062, C030
3. MD12-C031, C032, C033, C034, C035, C036, C038, G006, G007, G008, G009, G010
4. MD12-G011, C039, C041, C044, C045, C046, G015, C047, C048, C049, C050, G016
5. MD12-C051, C052, C053, C054, C055, C056, G017, C057, C058, G018, C059, C060
6. MD12-C063, C064, C065

The scratch packet exited 0 with no literal gap, no link gap and no waiver. The main-push lab run that proved the previous page bytes is not a citable `lab_run` here: its checkout is not this seed's page commit.

## Class dispositions

1. Snapshot scope (MD12-C008), page edit. Dated versions are named with the example that uses them. The exclusive "only in the dated snapshot" claim is removed.
2. Upstream example provenance (MD12-C014), page edit and seed. The combined automated block is labeled a lesson adaptation. `prune: true` and `selfHeal: true` stay bound to the separate samples on the automated sync page. The illustration caption (MD12-C034) says the same.
3. Ambiguous Argo CD source (MD12-C017), page edit. The HPA reorder sentence and the ignore samples name the diffing page.
4. Missing candidate (MD12-C016, C020, G018). C016 is a page edit plus the glossary: the glossary says actual state has moved away from desired state, not "a gap between the declaration you stored and the live object." C020 adds the Deployment concept page. G018 adds that page and the kubectl get reference, and states the image-read premise.
5. Diff suppression (MD12-G002, G007), page cut. The advice to leave `replicas` out of Git stays. The ignore-path alternative, and the premises that existed only for it, are removed.
6. Lab image scope (MD12-C044), page edit and seed. The lab mounts no custom configuration file. The images page supports the digest sentence.
7. Changelog capture (MD12-C045, C060), page edit and a new capture. The link is the raw v1.37 changelog pinned at tag v1.37.4, whose file contains the v1.37.3 client-binaries section. The file at tag v1.37.3 does not contain the string `v1.37.3`.
8. Git wrapper and shell behaviour (MD12-C046, C047, G015, C052, C055, G017, C064), seed. Git's `-C` option, Bash parameter scope, `$?`, and the utilities the scripts call are bound to the pinned manuals. The command list links the Git manual.
9. Docker context recovery (MD12-C046, G015), page edit and seed. Unsetting `DOCKER_HOST` and selecting a context are separate steps, matching the two refusals the setup script prints. `DOCKER_HOST` is the daemon socket. `docker context use` sets the default context for a new session. A context is not described as clearing `DOCKER_HOST`.
10. Version output and runtime identity (MD12-C047, G017, C057), seed, plus a page edit on G017. kind's version formatter, kubectl's `Client Version:` line, the v1.37.3 changelog entry, and the Engine API `Id` field are bound. G017 no longer says the info ID uniquely identifies a daemon. The 64-hex guard stays; the container list examples show 64-hex IDs.
11. Object UID (MD12-C048, C049, C052, C055), seed. ObjectMeta says the UID is the unique value for the object, is populated by the system, is read-only, and is not allowed to change on PUT.
12. kind cleanup flag (MD12-C057), seed. The pinned `kind delete cluster` command defines `--kubeconfig`. The cleanup command is unchanged.
13. Default kubectl diff (MD12-C064, and the same empty override in C051, C052 and C055), seed. An empty `KUBECTL_EXTERNAL_DIFF` fails the `!= ""` test and the program falls back to `diff`. The command is unchanged.

## Cuts and what the lesson still teaches

Removing the ignore-path alternative does not remove the supported advice to leave `replicas` out of Git when another controller should own the count. The exercise still shows a file, a preview and a live Deployment, including the UID read and the empty diff override. No exercise command changed.

## Editorial

Gemini 4 Neon High (Google, native AGY, high effort) approved the repaired page, seed and proof at unpublished pin `81d6a25da7684460415c0c04270835c892437cc4` on the local side branch `grok/turn-kd-38-md12fix1-ed1`. Dispatch `turn-kd-38-md12fix1-ed1` (nonce `f035b8c86d9543d3968917ab0561a584`) settled `done` at 2026-12-09T04:10:38Z and attested `gemini-4-neon-high`. `wait --reply` withheld the text with `review_not_of_parent_branch` because the pin is that side branch. The lead staged the sealed reply in this task's inputs. Its file SHA-256 is `991a47dfe855c09537b538ead66a77dd353d7bd1820016468700d1ef64af5c1d`, equal to the dispatch record's `result_sha256`.

The lesson scored 35/40 (D1–D8: 5, 4, 5, 4, 5, 4, 4, 4). The lab scored 22/25 (L1–L5: 4, 5, 4, 5, 4). Every dimension scored at least 4. The reviewer approved all 18 advice claims and named no material finding. The two nits are not taken: reordering the `DOCKER_HOST` sentence would reopen MD12-G015, and shortening the repeated Bash sentence in cleanup would reopen MD12-G017. The setup guard still refuses a set `DOCKER_HOST`, and cleanup stays true on its own. [Guidance editorial record](2026-12-09-modern-devops-module-1.2-fix-1-guidance-editorial.json)
