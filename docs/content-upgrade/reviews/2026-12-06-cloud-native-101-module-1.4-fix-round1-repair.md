# Cloud Native 101 Module 1.4 source repair

GPT-6.2 Sol (OpenAI, Codex) prepared this repair under [#2278](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278) and its [single-page diff exception](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627). The [first round](2026-12-06-cloud-native-101-module-1.4-round1-source-round.md) recorded 54 supported claims, 12 unsupported claims and zero omissions. The next independent source round will judge the repaired inventory.

The lesson remains 247 lines. Seven prose lines changed (25, 31, 38, 97, 111, 145 and 173). The changes retain checkout triage, catalogue and maturity evaluation, recovery and portability practice. The optional lab still has one required Bash statement at line 191. Its body digest is unchanged and its proof binds the new page digest.

## Claim census

The census searched the entire lesson for the five classes and cross-checked all 66 parent claims against the prior verdicts and candidate references. The changed-context omission census covered lines 23–62, 87–100, 105–112, 142–148 and 155–176. The changed examples set hypothetical conditions or ask learners for decisions. The new inventory retains the factual portions of the maturity exercises and has no uncovered material assertion identified by the author.

| Class | Members and dispositions |
|---|---|
| A. Documented behavior with a missing source | CN14-006 adds the Kubernetes CRI and controller references. CN14-041 keeps the Landscape lookup and asks learners to record their own check date and any status they find. CN14-012 and CN14-063 concern named listings or project pages with captured evidence. |
| B. Command behavior with a missing source | CN14-045 binds the GNU `rm` and `rmdir` manuals. CN14-046 binds the GNU `tr` and `grep` manuals. CN14-049 binds the Kubernetes static Pod overview and task alongside the existing kubeadm and table-printer evidence. CN14-043, 044, 047 and 048 already cover the installation, command flow, creation and listing. The lab proof is absent from every claim candidate list. |
| C. Advice or inference without a source | CN14-005, 032, 037 and 064 become scenario choices and questions. CN14-007 retains the supported catalogue and lifecycle facts and asks learners what evidence they would seek. Other practice and advice spans checked against the prior supported judgments include CN14-019–022, 026–031, 033–036, 038–040, 042 and 062–066, excluding the repaired IDs in those ranges. |
| D. Qualified wording | CN14-011 uses the TOC's Archived definition. CN14-008–010 and 012–018 retain the established lifecycle descriptions and the dated snapshot. All five statuses were checked against their CNCF project pages on 2026-12-06 UTC. |
| E. Sole candidate is the lesson | CN14-002 binds the time estimate to the earlier committed repair record. The complexity tag is an editorial label. CN14-013 records the visible snapshot label, with the five project statuses judged under CN14-014–018. It is the only remaining sole self-citation. CN14-001 also binds Astro configuration. |

| Prior negative | Repaired wording or source evidence |
|---|---|
| CN14-002 | The [earlier repair record](2026-12-06-cloud-native-101-module-1.4-source-repair.md) states “The lesson estimates 45–60 minutes after the cuts”. The proposal covers the planning estimate. |
| CN14-005 | “Which signal would show when requests started taking longer? What would you check to find out whether packets between Pods are arriving?” |
| CN14-006 | CRI documentation calls it “the main protocol for the communication between the kubelet and Container Runtime.” The controller reference says “Each controller tries to move the current cluster state closer to the desired state.” |
| CN14-007 | “For an entry without a listed status, what would you ask about support and production use?” |
| CN14-011 | “An inactive or low-activity project that the Technical Oversight Committee no longer supports or that CNCF no longer recommends for use.” |
| CN14-032 | “Who would own a test restore, and which test order would they read to check the result?” The case gives the managed-database choice for this release. |
| CN14-037 | “After a test restore, can you read the expected record?” |
| CN14-041 | “For each, record the date you checked and any status you found in CNCF's listings.” The surviving claim is the Landscape lookup. Ownership, compatibility and portability remain learner tasks. |
| CN14-045 | The manuals say “Remove (unlink) the FILE(s).” and “Remove the DIRECTORY(ies), if they are empty.” |
| CN14-046 | The manuals document the character classes “used in pairs to specify case conversion” and the grep options for fixed strings, whole-line matches and quiet exit on match. |
| CN14-049 | The static Pod guide says “The Pod names will be suffixed with the node hostname with a leading hyphen.” The task shows `kubectl get pods` listing a mirror Pod. |
| CN14-064 | “In this proposal, the team keeps its managed database and defers the new storage system.” The case requires restoring and reading the booking before signoff and asks which backup to use. |

## Packet

| Artifact | Before | After |
|---|---|---|
| Page blob | `192a1ad8127f7eea6425be312051d1bfb655dce0` | `da22e23e6e21cda489df0766c1156479531e9c66` |
| Page SHA-256 | `8dcc51a0c2c599e74b05aea16db59bef6e8107f7c9f60803a810e55bfb366b40` | `34066fb8d7cd194f3aa3a6822dd4be05b8c3818c2fa57490397d7d4496e021a3` |
| Seed SHA-256 | `af94f9125b8953b3c7e4df38c391b1d99faa04ff856a11c6e3b7425aeb2dfe12` | `45e7a95b8e8430a0790c38123687b9270fb01437972417de9d79d7d3b5a20518` |

The main-branch builder exited 0 with zero uncovered literals, zero uncovered links and zero waivers. The seed binds the prior seed as parent. The packet SHA-256 is `9d57e9b7fb5727a4af32e6a30f4f9a331c1c7e35bff8dd3c169a1b3d324fe66e`. Of the 66 prior claims, 28 supported verdicts carry, 34 reopen and four retired assertions now appear as questions or hypothetical choices. The existing builder produced batches of 12, 12 and 10. Batch 1 includes the changed-context omission census.

| Reopened claims | Builder reason |
|---|---|
| CN14-001, 013 | The lesson blob is a candidate for its own title, route and snapshot label. |
| CN14-003, 061 | The linked sibling blobs changed on main since round 1. Their displayed titles and routes still match. |
| CN14-002, 006, 045, 046, 049 | New or replacement candidate sources. |
| CN14-007, 011, 041 | Claim wording or span changed. |
| CN14-008, 009, 010, 012, 014, 015, 016, 017, 018, 019 | The maturity section and its nested snapshot inherit the edited context. |
| CN14-028, 029, 030, 031, 033 | The worked example contains the revised recovery row. |
| CN14-035, 036 | The common-mistakes table contains the revised recovery prompt. |
| CN14-042, 062, 063, 065, 066 | The edited storage answer shares the exercise's transfer block. |

The Ukrainian owner can reconcile English lines 25, 31, 38, 97, 111, 145 and 173. The hub owner still owns the mismatch between the lesson's 45–60 minute estimate and the hub's 100–130 minute entry. The next source round and its acceptance belong to the coordinating lane.
