# What Is the Cloud repairs for fix round 1

This repair answers the nine unsupported judgments and one contradicted judgment in the [round 1 verdict set](2026-12-06-zero-to-terminal-module-0.10-round1-source-verdicts.json) (SHA-256 `accc48acba880c22e031800ac267fcbc4054ee7f569a0799c4b24f67e187a070`). Census line numbers refer to the round 1 page; repair line numbers refer to the repaired page. The repair keeps the four learning outcomes, the six quiz questions, the provider snapshot and the exercise commands. The [standing diff exception](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627) covers the regenerated seed and proof.

Quotes below come from the retained captures the seed binds. Each quote is placed next to the part of the repair it states.

## Findings and repairs

| Round 1 claim and the verifier's judgment | Repair and the capture text that states it |
| --- | --- |
| Z10-009, line 31, UNSUPPORTED: no candidate mentions machine failure or unattended cost risk. | The learner's goal now describes provisioning and paying by use, without failure or unattended-cost wording (line 31). NIST rapid elasticity: “Capabilities can be elastically provisioned and released, in some cases automatically, to scale rapidly outward and inward commensurate with demand.” AWS Six advantages: “pay only when you consume computing resources, and pay only for how much you consume.” |
| Z10-022, line 110, UNSUPPORTED: no on-demand allocation of IP addresses or identities, nor the control-plane framing. | The sentence drops IP addresses, identities and the control-plane wording. It names the EC2 features that the EC2 concepts page lists (line 110). Self-service: NIST on-demand self-service, “A consumer can unilaterally provision computing capabilities, such as server time and network storage, as needed automatically without requiring human interaction with each service provider.” Engineering done in advance by the provider: AWS Six advantages, “Cloud computing lets you focus on your own customers, rather than on the heavy lifting of racking, stacking, and powering servers.”, and NIST resource pooling, “The provider’s computing resources are pooled to serve multiple consumers using a multi-tenant model”. EC2 concepts: “Virtual servers.”, “Persistent storage volumes for your data using Amazon Elastic Block Store (Amazon EBS).”, “A virtual firewall that allows you to specify the protocols, ports, and source IP ranges that can reach your instances”, “Secure login information for your instances.” and “Services to use with Amazon EC2”. |
| Z10-024, line 121, UNSUPPORTED: the source says “often” and does not state an outage, measuring, or that planning remains. | The paragraph now attributes AWS's statement in its own terms and drops “usually”, the outage sentence, “measure” and the planning clause (line 121). AWS Six advantages: “When you make a capacity decision prior to deploying an application, you often end up either sitting on expensive idle resources or dealing with limited capacity.” and “You can access as much or as little capacity as you need, and scale up and down as required with only a few minutes’ notice.” |
| Z10-044, line 206, UNSUPPORTED: neither candidate mentions virtual machines or Kubernetes components needing cloud IAM permissions. | The list of virtual machines, managed services and Kubernetes components is gone. The sentence names only the non-human identities that the two pages state (line 208). AWS IAM: “You use IAM to control who is authenticated (signed in) and authorized (has permissions) to use resources.” and “Authentication is provided by matching the sign-in credentials to a principal (an IAM user, AWS STS federated principal, IAM role, or application) trusted by the AWS account.” Microsoft Entra: “Microsoft Entra Workload ID is the identity and access management solution for workload identities — applications, services, and containers that require authentication and authorization policies.” The opener “that beginners often meet early” is now “to learn”. |
| Z10-048, line 252, UNSUPPORTED: no candidate says steady demand may favor owned infrastructure. | The owned-infrastructure comparison is removed. The commitment sentence follows the Google Cloud page (line 254): “When you purchase a commitment, you commit either to a minimum amount of resource usage or to a minimum spend amount for a specified term duration of one or three years.”, “you receive deeply discounted prices for your Compute Engine instances in return for your 1-year or 3-year commitments” and “These CUDs are ideal for predictable and steady-state resource usage.” |
| Z10-050, line 258, UNSUPPORTED: no candidate names logging volume, retry behavior or scaling thresholds as cost levers. | The sentence lists only items the two pricing pages charge for (line 260). EC2 On-Demand: “On-Demand Instances let you pay for compute capacity by the hour or second (minimum of 60 seconds) with no long-term commitments.” and, for the instance type, a fee stated as a share of “the On-Demand hourly rate for the selected instance type.” Amazon S3 pricing: “Amazon S3 cost components are storage pricing, request and data retrieval pricing, data transfer and transfer acceleration pricing”. |
| Z10-059, line 319, UNSUPPORTED: no candidate covers network exposure, cost decisions on managed clusters, or the shared-responsibility comparison. | Network exposure and the final architecture, security and cost sentence are removed. The shared-responsibility link is now a learner direction: “Compare that split with the shared responsibility model earlier in this module.” (line 321). The retained claim keeps what the verifier found supported. Production environment: “Managed control plane: Let the provider manage the scale and availability of the cluster's control plane, as well as handle patches and upgrades.” |
| Z10-063, line 341, UNSUPPORTED: no candidate says cloud is not automatically best, or that steady demand or efficient data centers make on-premises rational. | The opener is now a direction to weigh each workload, and the conditions are attributed to the two pages that state them (line 343). Google Cloud: “privately hosted in their own data centers, commonly known as” followed by the on-premises terms, and “They provide greater control, security, and management of data”. AWS Types of cloud computing: “On-premises deployment doesn’t provide many of the benefits of cloud computing but it is sometimes sought for its ability to provide dedicated resources.” The hybrid sentence keeps its candidate: “A hybrid deployment is a way to connect infrastructure and applications between cloud-based resources and existing resources that are not located in the cloud.” |
| Z10-070, line 372, UNSUPPORTED: the Azure page does not state hundreds of services, and no candidate says learning every service overwhelms. | The count moved into the dated provider snapshot as an attributed sentence (new claim Z10-090, line 204). The Overview of Amazon Web Services page states “Publication date: June 02, 2026” and “over 200 AWS services are available.” The Common Mistakes cell now points to that count without restating it: “A provider's catalog can be large, as the AWS count in the provider snapshot shows” (line 374). The Azure account candidate is dropped from this claim. |
| Z10-078, line 433, CONTRADICTED: `test ! -e cloud-notes.txt` runs `cat` in any directory that lacks the file, not only an empty workspace; candidates omit cat(1). | The sentence now states bash(1)'s conditions and adds cat(1) (line 435). The lab command is unchanged. The test: “-e file True if file exists.”, “! expr True if expr is false.” and “Unless otherwise specified, primaries that operate on files follow symbolic links and operate on the target of the link, rather than the link itself.” The list: “command2 is executed if, and only if, command1 returns an exit status of zero (success).” The redirection: “Redirection of output causes the file whose name results from the expansion of word to be opened for writing”, “If the file does not exist it is created” and “A failure to open or create a file causes the redirection to fail.” The here-document: “All of the lines read up to that point are then used as the standard input” and “the lines in the here-document are not expanded.” cat(1): “Concatenate FILE(s) to standard output.”, “With no FILE, or when FILE is -, read standard input.” and “Copy standard input to standard output.” |

Scratch probes ran the page's guard and template command (bash 5.3) in six directories:

- A fresh directory: exit 0, and the first line is `Cloud Offer Notes`.
- An existing `cloud-notes.txt`: exit 1, and the file is unchanged.
- A directory that is not empty but lacks the file: exit 0, and the file is written. This is the round 1 verifier's counterexample.
- A dangling symbolic link named `cloud-notes.txt`: exit 0, and the link's target is written.
- A symbolic link to an existing file: exit 1, and that file is unchanged.
- A directory without write permission: exit 1, Bash reports `Permission denied`, and no file exists.

## Class census

### C1: prevalence, universality, comparison and advice presented as fact

Run over the whole round 1 page with the words usually, often, typically, most, many, every, all, always, never, only, best, better, cheaper, rational, automatically, hundreds, common, steady, owned, outage, overwhelm, nobody, easiest and guarantee. The same pass looked for stated preferences such as predictable or long-term needs favoring owned hardware.

| Members (round 1 lines) | Disposition |
| --- | --- |
| Negatives Z10-009 (31), Z10-024 (121), Z10-044 (206, including the unclaimed opener “that beginners often meet early”), Z10-048 (252), Z10-050 (258), Z10-059 (319), Z10-063 (341), Z10-070 (372) | Qualified or attributed as listed above. |
| Line 143, unclaimed: “The best way to demystify cloud services” | Rewritten as a learner direction: “Map each cloud service below back to the ordinary computer parts you already understand.” This changes claim Z10-031's line (reason `touched`). |
| Line 321, unclaimed: “abstraction is useful but never free” | Replaced with “an abstraction hides layers without removing them” and added to claim Z10-060. That claim already states “Under the abstraction, real CPU, memory, disk, network routes, load balancers, and credentials still exist.” |
| Line 370, unclaimed: “steady workloads and forgotten resources can cost more than expected” | The steady-workload clause is dropped. The cell now says “running instances and retained resources such as disks can continue to incur charges”, which is new claim Z10-091. EC2 On-Demand: “On-Demand Instances let you pay for compute capacity by the hour or second”. EC2 stop and start: “Charges are incurred to store Amazon EBS storage volumes.” and “Note that when the instance is stopped, you are charged for the associated Elastic IP addresses.” |
| Line 382, unclaimed: “Buying hardware may still make sense for predictable long-term needs” | Removed. Quiz answer 1 keeps claim Z10-072 unchanged. |
| Line 412, unclaimed: “Some steady or specialized workloads may be better on owned infrastructure” | Rewritten as the question the constructive challenge asks: whether a steady or specialized workload would fit better on owned infrastructure once the full cost is compared, and who owns security, backups and costs after the move. |
| Claims SUPPORTED in round 1 that hold class words: Z10-006 (29), Z10-010 (39), Z10-014 (47), Z10-015 (63), Z10-018 (85), Z10-025 (123), Z10-033 (157), Z10-042 (202), Z10-046 (238), Z10-047 (245), Z10-049 (256), Z10-052 (272), Z10-053 (280), Z10-054 (285), Z10-057 (314), Z10-064 (343), Z10-073 (388), Z10-075 (406), Z10-077 (423), Z10-081 (477), Z10-083 (502) | Kept unchanged on their round 1 judgments. Z10-010, Z10-014, Z10-081 and Z10-083 are carried. The rest are re-verified in fix round 1 because their context or a bound source changed (lists below). |
| Unclaimed text that asserts no fact: the outcome at 23; hypothetical or exercise scenarios at 27, 215–219, 254 and 404; the analogy at 49 and 186; questions or directions at 80, 221, 256, 392, 423 (second sentence), 477 (first sentence), 481 and 490; the example sequence offered as one option at 233; the heading at 365; template and checklist lines at 442, 447, 452 and 519 | Kept. |
| Unclaimed explanatory sentences, pre-existing and unchanged: 129 (“Cloud literacy means asking where each responsibility sits”), 258 (“Cost visibility is a technical practice, not only an accounting practice”), 260 (“A production database may need to stay available” and “Cloud platforms make it easy to create those resources, so the cleanup rule must be designed before the environment exists”), 298 (“The important mental shift”), 317 (“Kubernetes becomes easier to place”), 349 (both sentences), the Why It Happens cells at 369, 371, 374 and 375, 388 (“The risk is that resources can remain running, scale too far, or move data in expensive ways if nobody sets controls”), 394, 400, and 412 (second sentence, “Cloud can be the right choice for speed, elasticity, and managed services”) | Kept unchanged as owned follow-ups for claude-cto (policy section 4). These sentences assert explanations, causes or tendencies. The PR does not introduce, expose or worsen them, and the round 1 whole-page omission census recorded none of them. Fix round 1 re-censuses the changed ranges that contain them. |

### C2: mechanisms that the cloud or provider is said to perform

Run over every sentence with allocate, on demand, the provider has, maintains, operates, handles, manages, may or can, for you, on behalf, managed service, database, cluster or Kubernetes, integrations, and may need permissions.

| Members (round 1 lines) | Disposition |
| --- | --- |
| Z10-022 (110), Z10-044 (206), Z10-059 (319) | Repaired as listed above. |
| Provider and service mechanisms: Z10-006 (29), Z10-014 (47), Z10-016 (76), Z10-018 (85), Z10-020 (92), Z10-026 (125), Z10-027 (127), Z10-028 (129), Z10-029 (133), Z10-030 (137), Z10-032 (145), Z10-033 (157), Z10-035 (168), Z10-036 (179), Z10-041 (200), Z10-049 (256), Z10-051 (260, the storage reclaim policy), Z10-064 (343), Z10-066 (347), Z10-071 (373) | Kept on their round 1 SUPPORTED judgments. Z10-014, Z10-016 and Z10-030 are carried; the rest are re-verified in fix round 1. |
| Kubernetes mechanisms: Z10-052 (272), Z10-055 (298), Z10-056 (306), Z10-057 (314), Z10-058 (317), Z10-060 (321), Z10-075 (406), Z10-087 (287) | Kept on their round 1 SUPPORTED judgments against the Kubernetes captures, all re-verified in fix round 1. Z10-060 also holds the replaced line 321 opener. |
| Unclaimed: 33 (direction), 69 and 184 (analogy labels), 355 (direction) | Kept; they assert no fact. |
| Unclaimed: 374 (the lock-in row, close to Z10-066's “it can create dependencies on provider behavior, pricing, limits, and features”), 394, 400 and 412 (second sentence) | Kept unchanged as owned follow-ups, listed with C1 above. |

### C3: shell-command explanations

| Member | Disposition |
| --- | --- |
| Z10-078 (433): the template guard, `&&`, `cat`, the redirection and the here-document | Repaired as listed above, with cat(1) added as a candidate. |
| Z10-078 (433): the expected `pwd` and `ls -a` output in the same span | Kept. The claim keeps its pwd(1), ls(1) and lab proof candidates, and the proof checks both outputs. Re-verified with the claim. |
| Z10-077 (423): `&&` in the setup block and `mkdir` failing on a taken name | Kept on its round 1 SUPPORTED judgment from bash(1) and mkdir(1). Re-verified in fix round 1 (`affected`). |
| Z10-079 (467): the nano save and exit keys | Kept on its round 1 SUPPORTED judgment. Re-verified in fix round 1 (`affected`). |
| Z10-085 (515): `cat cloud-notes.txt` prints `Cloud Offer Notes` first | Kept on its round 1 SUPPORTED judgment. Re-verified because the lab proof and page blobs changed (`source_changed`). |

The Sources list now names the Types of cloud computing page, Google Cloud's What is cloud computing page, Microsoft Entra and cat(1). No claim lies in that section.

## Fix-round packet

- The page moved from blob `74925f76d4986ee73cb31db9ad47f98a278f53ff`, SHA-256 `8058dfc0d4b274644de69c0e876c7904a712bc4ead40f43948773fafb548bdce`, to blob `2db77f00ecd1e945376ae5f5512cbf019dbc1ea4`, SHA-256 `1138b59d9159394ee2a2ec9899c479b7222e1edad17c55d819e59ca91d6455ed`.
- The [seed](../../citation-seeds/prerequisites-zero-to-terminal-module-0.10-what-is-the-cloud.json) records parent seed `41b56848ac3da3b1d48f9892e378e51f2252b82d64d2a0b64404c31244530ea3` and parent page `8058dfc0d4b274644de69c0e876c7904a712bc4ead40f43948773fafb548bdce`. It binds 89 claims and 86 source snapshots. Its `page_commit` is the repair branch commit that holds the page and proof. No tool reads that field.
- One capture was added (cat(1), manpages.debian.org). The Azure account page left the seed because Z10-070 no longer cites it. Every other external snapshot is the round 1 capture.
- The builder rebound these internal sources at the seed's commit. The page and lab proof changed in this repair. Four sibling pages changed on main after the parent seed: module 0.7 in #4239, module 0.8 in #4259, module 0.9 in #4256 and module 0.11 in #4250.
- The packet used the committed prior verdicts above. It has 6 changed ranges (lines 25–34, 88–130, 141–354, 367–416, 423–474 and 528–542), census scope `changed`, no removed claims, no requested re-verifications, 71 re-verified claims and 18 carried claims. Both the coverage check and a census with the page and lab proof removed from every claim's candidates found 0 literal gaps and 0 link gaps.

### Re-verified claims and reasons

| Reason | Claims |
| --- | --- |
| `added` | Z10-090 (provider snapshot count) and Z10-091 (retained-resource charges in Common Mistakes) |
| `touched` (claim text or its line changed) | Z10-009, Z10-024, Z10-044, Z10-048, Z10-050, Z10-059 and Z10-060 (repaired text); Z10-007 (shares line 31 with Z10-009); Z10-031 (line 143 opener rewritten as a direction); Z10-072 (line 382 sentence removed) |
| `source_changed` | Z10-022 and Z10-063 (new candidates); Z10-070 (candidates changed); Z10-078 (cat(1) added, lab proof rebound); Z10-001, 002, 003, 015, 018, 021, 029, 047, 053, 062 and 085 (page or lab proof blob); Z10-004, 008, 035 and 086 (sibling pages rebound on main) |
| `affected` (an edit in the claim's own or enclosing block) | Z10-006, 019, 020, 023, 025, 026, 027, 028, 032, 033, 034, 036, 037, 038, 039, 040, 041, 042, 045, 046, 049, 051, 052, 054, 055, 056, 057, 058, 061, 064, 065, 066, 071, 073, 075, 077, 079, 087, 088 and 089 |

All 18 carried claims keep their round 1 SUPPORTED verdicts.

### Batch plan

| Batch | Claims |
| ---: | --- |
| 1 | Z10-001, 002, 003, 004, 006, 007, 008, 009, 015, 018, 019, 020 |
| 2 | Z10-021, 022, 023, 024, 025, 026, 027, 028, 029, 031, 032, 033 |
| 3 | Z10-034, 035, 036, 037, 038, 039, 040, 041, 042, 044, 045, 046 |
| 4 | Z10-047, 048, 049, 050, 051, 052, 053, 054, 055, 056, 057, 058 |
| 5 | Z10-059, 060, 061, 062, 063, 064, 065, 066, 070, 071, 072, 073 |
| 6 | Z10-075, 077, 078, 079, 085, 086, 087, 088, 089, 090, 091 |

Batch 1 also runs the omission census over the changed ranges.

## Lab proof

The [proof](../../../scripts/labs/proofs/ztt-0.10-what-is-the-cloud.json) is rebound to the repaired page. Its page digest changed, and its four block lines moved down by two because of the snapshot sentence. The proof SHA-256 is `af185280a2eb54f05d085106e6adc6b790e20f8184ad7b42e7421fd46405585a`. `lab_proof.py check` bound all four blocks. A local `lab_proof.py run` with a scratch `HOME` finished 3 of 3 required statements, with block 3 (nano) skipped as before. The PR's hosted lab run is the execution evidence.
