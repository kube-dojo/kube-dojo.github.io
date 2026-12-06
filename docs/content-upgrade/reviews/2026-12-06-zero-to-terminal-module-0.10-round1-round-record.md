# ZTT 0.10 source verification round 1

The source receipt builder refused a receipt for **What is the Cloud?**. Eight independent batches recorded 77 supported claims, 9 unsupported claims, 1 contradicted claims, 0 unreadable judgments, and 0 omissions. [Combined verdicts](2026-12-06-zero-to-terminal-module-0.10-round1-source-verdicts.json)

## Frozen inputs

- [Repair PR #4227](https://github.com/kube-dojo/kube-dojo.github.io/pull/4227) merged at `e0ab8ff9d4c838c420ab83bc939d153db4607cbf`. The [lesson](../../../src/content/docs/prerequisites/zero-to-terminal/module-0.10-what-is-the-cloud.md) has blob `74925f76d4986ee73cb31db9ad47f98a278f53ff` and SHA-256 `8058dfc0d4b274644de69c0e876c7904a712bc4ead40f43948773fafb548bdce`.
- The [seed](../../citation-seeds/prerequisites-zero-to-terminal-module-0.10-what-is-the-cloud.json) has SHA-256 `41b56848ac3da3b1d48f9892e378e51f2252b82d64d2a0b64404c31244530ea3`. It binds 87 claims and 86 source snapshots. All 70 retained web captures were re-derived.
- Main reproduced the staged repair packet byte for byte with zero literal gaps, zero link gaps, and zero waivers. Packet SHA-256 is `45f207a0132843f53b55c17b1038ade759108b2c0c41f9c54da7861201c9b2ff`. The first batch checked the whole page for omitted material claims.

## Independent batches

All eight batches ran with separately attested Gemini 4 Neon High (Google) on AGY, using one verifier identity and one batch in flight. They read the unpushed packet pin `deee06428155da5804991f68abeab72ac0f8b3e9` directly above main baseline `a15739f9441bb2e7451ea695fd0cde5b04754537`. Account identity is not exposed by the route's receipt.

| Batch | Run nonce | Provider seconds | Supported | Unsupported | Contradicted | Omissions |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | `39beacd245344b29ad4c96307deded9c` | 567.453 | 11 | 1 | 0 | 0 |
| 2 | `413230ee853446b2b32daf537dc472b0` | 623.165 | 10 | 2 | 0 | 0 |
| 3 | `0fd88100a8854d9e81f8e46d23d13bc1` | 622.963 | 12 | 0 | 0 | 0 |
| 4 | `14438201bc294255a7e59e8a4fb87445` | 477.374 | 10 | 2 | 0 | 0 |
| 5 | `1da319653559434195f9ab35a0eaaf80` | 588.190 | 10 | 2 | 0 | 0 |
| 6 | `dc0f5d02faea4ec6a32b4072c9c453c5` | 489.066 | 10 | 2 | 0 | 0 |
| 7 | `db7487dc480142aba4c4a0f19b662166` | 477.342 | 11 | 0 | 1 | 0 |
| 8 | `e212afe198d54adb9094e07b9083c957` | 268.108 | 3 | 0 | 0 | 0 |

## Negative judgments

### Z10-009 at lesson lines 31

UNSUPPORTED. Failure and cost evidence.

> The three candidates support automatic elastic provisioning, release, and scaling (rapid_elasticity, AWS Six Advantages) and metered pay-per-use consumption (measured_service, AWS Six Advantages), but none of them mentions machine failure ("fail") or unattended cost accumulation risk.

### Z10-022 at lesson lines 110

UNSUPPORTED. Control-plane resource evidence.

> None of the three candidate sources supports on-demand allocation of IP addresses or identities (nor the control-plane framing): EC2 Concepts covers virtual servers, EBS volumes, security-group firewall rules (filtering IP ranges rather than allocating IP addresses), SSH login key pairs (not cloud identities), and related services; NIST On-demand Self-service covers server time and network storage; AWS Six Advantages covers pre-built infrastructure and fast availability.

### Z10-024 at lesson lines 121

UNSUPPORTED. Capacity-planning scope and qualification.

> The sole candidate (AWS Six Advantages) states that pre-deployment capacity decisions "often" end with expensive idle resources or "dealing with limited capacity" and that cloud lets you access as much or as little capacity as needed and scale up and down. It does not support strengthening "often" to "usually", the categorical assertion that too little hardware "turns a successful launch into an outage", the ability to "measure" usage, or the claim that cloud "does not remove planning" (the source instead states "these problems go away").

### Z10-044 at lesson lines 206

UNSUPPORTED. Workload identity evidence.

> AWS IAM and Microsoft Entra confirm that IAM controls authentication and resource authorization for human users and some non-human workloads (applications, services, containers, GitHub Actions automation), but neither candidate mentions virtual machines or Kubernetes components needing cloud IAM permissions.

### Z10-048 at lesson lines 252

UNSUPPORTED. Owned-infrastructure cost comparison.

> EC2 pricing, EC2 stop/start, and Google Cloud CUD docs support varying/changing rates and billing units, storage and outbound transfer charges, post-stop charges, and committed-use discounts for steady usage, but none of the four candidates supports that steady demand may favor owned infrastructure depending on the full cost.

### Z10-050 at lesson lines 258

UNSUPPORTED. Operational cost controls.

> Frozen AWS EC2 On-Demand and S3 pricing pages support storage classes, data-transfer paths, and instance-hour/request charges, but neither supports logging volume, retry behavior, or scaling thresholds as cost levers.

### Z10-059 at lesson lines 319

UNSUPPORTED. Managed Kubernetes responsibility.

> Production Environment and Cluster Architecture support managed control planes (scale, availability, patches, upgrades), separation from cloud provider APIs, and user decisions on workloads, RBAC permissions, and node capacity, but neither supports deciding acceptable network exposure, cost decisions on managed clusters, or the shared-responsibility model comparison.

### Z10-063 at lesson lines 341

UNSUPPORTED. Deployment-model tradeoff evidence.

> The candidates confirm private/on-premises clouds give greater data control or dedicated resources (Google Cloud; AWS Types) and define hybrid deployment as connecting cloud and non-cloud resources (AWS Types), but none support that cloud is not automatically best or that steady demand without capacity-guessing risk or already-efficient data centers make on-premises a rational choice (AWS Six Advantages instead argues cloud yields lower variable cost via economies of scale and removes data-center operation).

### Z10-070 at lesson lines 372

UNSUPPORTED. Provider catalog size and learning claim.

> AWS Overview confirms 'over 200 AWS services are available', but the Azure account candidate only cites 20+ 12-month free services, 65+ always-free services, and an unquantified 'full catalog of services' without stating Azure lists hundreds of services. Thus the candidates do not substantiate the plural claim that large providers list hundreds of services, nor that trying to learn every service at once overwhelms the core mental model.

### Z10-078 at lesson lines 433

CONTRADICTED. Shell guard behavior.

> bash(1) defines -e file as true if file exists, ! expr as true if expr is false, and command1 && command2 as executing command2 if and only if command1 returns 0. That contradicts the claim that && lets cat write the template only into an empty workspace: test ! -e cloud-notes.txt succeeds and runs cat in any non-empty directory that lacks cloud-notes.txt. Candidates also omit cat(1) documentation for copying stdin to stdout.

The combined verdict SHA-256 is `accc48acba880c22e031800ac267fcbc4054ee7f569a0799c4b24f67e187a070`. The builder refused the receipt with `claim_verdict`. The negative judgments remain open for the repair owner under #2278.

## Evidence at the lesson bytes

- Final editorial confirmation at the landed lesson bytes returned APPROVE, 33/40 for the lesson and 21/25 for the lab, with zero findings. [Final-bytes editorial confirmation](https://github.com/kube-dojo/kube-dojo.github.io/pull/4227#issuecomment-7444511430)
- The hosted lab passed all three required statements. Interactive nano and the live-provider reading tasks have the limits recorded on #4227. The main lab passed on the repair merge. Proof SHA-256 is `cc9f406b05f85543ae68516f2d20f705521cff734007781ea64a8f7a2853ab41`. [Lab evidence](https://github.com/kube-dojo/kube-dojo.github.io/pull/4227#issuecomment-7444391945) · [Main lab](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47563346490/job/145809421485)
- The [repair Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47563346491) completed successfully. The canonical smoke matched the same lesson bytes on the active Pages deployment, returned HTTP 200, and found all five expected strings. Smoke SHA-256 is `9e197e72aad10200037af279c5b4cbc29635da215674a3a8c0f307e1c3b0f297`. [Active Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47607078203) · [Smoke record](2026-12-06-zero-to-terminal-module-0.10-round1-deployed-smoke.json)
- The module verifier found no command-output arithmetic problems. Direct HTTP checks returned 200 for 47 of 48 lesson URLs. The nano manual timed out on recheck. Its retained source capture re-derived successfully.
