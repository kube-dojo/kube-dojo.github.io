# ZTT 0.7 repair for source fix round 2

[Fix round 1](2026-12-05-zero-to-terminal-module-0.7-fix1-round-record.md) recorded 184 supported judgments and one unsupported claim, N07-184. The verifier wrote, “It explains what a server is ('Servers Are Computers With a Job') and how to connect remotely (the SSH sections). It does not teach 'where servers live'.” The [complete verdict set](2026-12-05-zero-to-terminal-module-0.7-fix1-round-source-verdicts.json) landed in [#4237](https://github.com/kube-dojo/kube-dojo.github.io/pull/4237).

## Learner-facing change

The repair replaces only line 721 of [What is Networking?](../../../src/content/docs/prerequisites/zero-to-terminal/module-0.7-what-is-networking.md).

```markdown
**Next Module**: [Module 0.8: Servers and SSH](../module-0.8-servers-and-ssh/) - Learn what a server is and how to connect to one remotely with SSH.
```

N07-184 cites Module 0.8 at `git-object://912bc5e2add6593ee73515ac0270bcc3fd0b9265` from main `1c28b8fdc756899d9dca2bf9f1bd3709d512a2b1`. Under “Servers Are Computers With a Job,” the page says, “A server is a computer that provides data, resources, or services to other computers.” Its outcomes include “a basic SSH connection using the correct `username@host` syntax.” The author matched both excerpts to the pinned source.

## Source packet

- Previous page blob `6c5af883901f537358939f8c2c8e68fbe1ebd8c9`, SHA-256 `ee7d00c64859aa9d9ba61beaf5fb034699f9b6431908f026d7ee522e3e123ef0`. Revised blob `a71b904b0b4e766e299c2dce00a81dc18a600434`, SHA-256 `0f893d2c49113a00f0056b6475fbf37308eb07c2e71a028d85bd16bdd1c0acaa`.
- The [new seed](../../citation-seeds/prerequisites-zero-to-terminal-module-0.7-what-is-networking.json) SHA-256 is `5bd99fb380d0f5547ed9ed9a908941d52a44eb452e4f257a6a5252d09172cf15`. The parent seed SHA-256 is `14fa7ad54b14d5152f4c352c897b75770a6bf30372114b105516a30828d95938`. The prior verdict SHA-256 is `a8dd2f3ba52370ab785a25fe7af9ba1e9f83824583021daba49bc14e5487377c`.
- Main's builder blob `3fe45b1ff8c2e156003c27f5cef0b8050e742184` exited 0. The scratch packet SHA-256 is `a67198c91650f04300c15a565e8b4bc17426ca0452bb7a090e5dd1ee328a37ae`. It has 185 claims, 54 retained web captures, eight Git snapshots, zero literal gaps, zero link gaps and zero waivers.
- The packet carries 167 supported judgments and zero negatives. It schedules 18 claims for re-verification. N07-184 is `touched`. The 17 `source_changed` claims retain their wording and cite the revised page or its rebound lab proof. The builder marks zero claims `affected` and limits the omission census to lines 719–721.

| Batch | Claims scheduled for re-verification |
| --- | --- |
| 1 | N07-001, N07-002, N07-003, N07-185, N07-004, N07-005, N07-007, N07-008, N07-009, N07-010, N07-079, N07-186 |
| 2 | N07-139, N07-140, N07-142, N07-144, N07-145, N07-184 |

## Renewed evidence

The [lab proof](../../../scripts/labs/proofs/ztt-0.7-what-is-networking.json) SHA-256 is `5e74d9e4da4ae143e921b3ded25ed2bdea70b462e56a3e14b8f97f0538812df0`. The binding check passed, and a local run with a disposable home passed 12 of 12 required statements. The PR supplies the hosted lab job and the exact-head editorial verdict. The release smoke note follows publication and binds the deployed page and link to the merged bytes.

Fix round 2 will judge the 18 scheduled claims and run the omission census before the page can be accepted.
