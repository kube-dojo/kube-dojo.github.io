# Philosophy & Design 1.1 source verification round 1

The source receipt builder refused issuance with `material_omissions`. Claude Opus 5.5 supported 130 of 135 claims, found four unsupported and contradicted one. Two guidance premises were unsupported. The whole-page census found three omissions. There were zero unreadable judgments. [Combined verdicts](2026-12-08-philosophy-design-module-1.1-round1-source-verdicts.json)

## Frozen inputs

Preparation PR #4411 merged as `a7ef14adbfb20bba11800013c888707134345ade`. The English lesson has Git blob `15a1c466a494879d5b8538bb037af8e7148adf8c` and SHA-256 `b65e49206973cd20a87ae370db4c868bc8eb80954a5c3ee62a8a75ddf3f647fe`. The seed SHA-256 is `9889e46097632ed7b608b3a4cd4a5c2ec6ca70b4a3bfd12d464ecafab8a6d333`. It contains 135 claims, including 23 guidance claims, against 51 external captures and six Git snapshots. The runner verified all 51 raw captures with `verify_retained`. [Preparation PR](https://github.com/kube-dojo/kube-dojo.github.io/pull/4411) · [Canonical seed](../../citation-seeds/prerequisites-philosophy-design-module-1.1-why-kubernetes-won.json)

Main's builder reproduced packet SHA-256 `3f92c3707ad3fa6a7c640d7b47f21afcfb0a10fc5304bf1c89e30839c462b43c`. Eleven reduced packets contain 12 claims each and the last contains three. They share unpublished Git pin `abfacd679ca4bfd37b699f2182c6746d396d6a57`. Batch 1 checked the whole page for omitted material claims. GPT-6.2 Sol through Codex authored the seed and preparation. [Source receipt procedure](../source-receipt-procedure.md)

## Editorial, lab, and deployment

Gemini 4 Neon High approved the final page bytes with 35/40 for the lesson, 22/25 for practice and 23/23 guidance approvals. The final editorial reply SHA-256 is `ae7aa7bfa0ad572fe91d3a76c77d1ab73851c7aeac7e716af9f1abef391506bf`. The separate guidance approval JSON has SHA-256 `cf7f44cb2060a729ab3ddcf4e6c432b58ae3b5560569ce3d81f6bc932892e219`. [Preparation record](2026-12-07-philosophy-design-module-1.1-source-repair.md)

The exact-page lab inventory returned zero executable blocks. The exercise at lines 260–305 is a written reflection with no code fence. The page has no shell or console fence. This supports the proposed `lab_execution: not_applicable` for the lead's decision. [Lab applicability check](2026-12-07-philosophy-design-module-1.1-source-repair.md#lab-applicability)

The deployed page matched the frozen digest and returned HTTP 200 on Pages run `47955417021` at `2026-12-08T00:50:56Z`. Five HTML checks passed on deployed head `a7ef14adbfb20bba11800013c888707134345ade`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47955417021) · [Deployed smoke](2026-12-08-philosophy-design-module-1.1-round1-deployed-smoke.json)

## Validated batches

The native Claude Code stream attested `claude-opus-5-5` (Anthropic) for every batch. Two batches initially overlapped. Host load crossed the brief threshold, so the remaining work ran one batch at a time. Each accepted reply passed the frozen packet, claim coverage and verbatim evidence checks.

| Batch | Run nonce | Supported | Unsupported | Contradicted | Omissions |
| --- | --- | ---: | ---: | ---: | ---: |
| 1 | `a468d5ab80a24288bad7c6e536aeedff` | 12 | 0 | 0 | 3 |
| 2 | `265f6e3c991f440aa84df6c927e30cc1` | 11 | 1 | 0 | 0 |
| 3 | `1e2d0fa5b4c54a578d4c5227964d4b02` | 9 | 2 | 1 | 0 |
| 4 | `d013190d767044c09c701f40d542ec63` | 12 | 0 | 0 | 0 |
| 5 | `fb1ddfc7820b4a45884de368f5410515` | 12 | 0 | 0 | 0 |
| 6 | `e286dfc24e544b0cad0988329c7d6cfc` | 12 | 0 | 0 | 0 |
| 7 | `bae2addf7f7241a2810e6d2b2bf9b699` | 12 | 0 | 0 | 0 |
| 8 | `14171bab958848c386611025d6740910` | 12 | 0 | 0 | 0 |
| 9 | `7ab4aa0270024c9da7485c19508775b9` | 12 | 0 | 0 | 0 |
| 10 | `4f2daac30ea04e3d8cadbf9fba522e68` | 12 | 0 | 0 | 0 |
| 11 | `0c431f0f54644a5b84fa166632f6726c` | 11 | 1 | 0 | 0 |
| 12 | `24194e594cfd46e3a9986b14fc8b2667` | 3 | 0 | 0 | 0 |

The first reply for batch 2 cited a reference outside the claim’s candidate list. The first reply for batch 8 added a guidance-only field to factual judgments. The runner rejected both replies and retained them in the round archive. The replacement replies passed validation on the same pin and verifier identity.

The combined verdicts have SHA-256 `ef4229deca3bae364d33b3548ee2a0247fe5667d8aab8dcc59cf23f575115db6`. The builder exited 1 with `retryable: false`. Receipt `check` has no candidate to evaluate.

## Finding classes

| Class | Meaning | Claims, premises, and omissions |
| --- | --- | --- |
| Unlabelled assessment and exercise advice | The whole-page census found advice in rollout feedback and two hints without a guidance label or a claim. Some advice also relies on implied operational premises. | `Omission 1`, `Omission 2`, `Omission 3` |
| Currency of platform documentation | The advice assumes that platform capabilities and status may change after the lesson's snapshot. The claim has no assigned source for that premise. | `PD11-021`, `PD11-021.PD11-021-P1` |
| Unscheduled Pod phase | The candidates establish that the Pod stays unscheduled when no node fits. They do not establish the asserted Pending phase for this case. | `PD11-031`, `PD11-031.P2` |
| Historical source attribution and scope | The retained history leaves part of the influence attribution unsupported. The cited post lists four examples where the lesson says it gives two. | `PD11-032`, `PD11-033` |
| Managed-service historical naming | The linked history establishes GKE but does not support the earlier product name used in the source-list label. | `PD11-125` |

## Verifier rationales

### PD11-021, UNSUPPORTED

Currency of platform documentation.

> Line 70 explicitly labels the sentence as the lesson's advice, so the class is author_guidance. The seed declares no premises. The advice implicitly rests on a material factual premise: platform capabilities and project status change after the page's dated snapshot, so current upstream documentation can differ from the lesson. The claim's candidate_source_refs list is empty, so no claim-local evidence establishes that premise. The page's Mesos retirement evidence belongs to other claims and is not eligible here. With the premise unresolved, the guidance cannot be accepted.

### PD11-021.PD11-021-P1, UNSUPPORTED

Currency of platform documentation.

> Implied factual premise added by the verifier. PD11-021 has no candidate_source_refs, so no claim-local captured source shows that these platforms' documented capabilities or status change after the snapshot. References assigned to other claims (for example the Attic page) are ineligible.

### PD11-031, UNSUPPORTED

Unscheduled Pod phase.

> Advice is explicitly labelled "**Lesson advice.**" at line 105. P1, P3 and implied P4 are supported, but P2 is not: the claim's own candidates (Deployment, scheduler, Pods, declarative-config) support only that a Pod with no suitable node "remains unscheduled"; none of them contains "Pending" or links unschedulable Pods to the Pending phase, which the advice relies on. The ReplicaSet page that makes that link is not a candidate for this claim. An unresolved premise blocks support.

### PD11-031.P2, UNSUPPORTED

Unscheduled Pod phase.

> Scheduler page says the Pod "remains unscheduled until the scheduler is able to place it" when no node is suitable, but no candidate for this claim names the Pending phase or ties unscheduled Pods to it (0 occurrences of "Pending" in the Deployment, scheduler, Pods and declarative-config snapshots).

### PD11-032, UNSUPPORTED

Historical source attribution and scope.

> Borg abstract supports a cluster manager running jobs with machine sharing; Omega abstract supports parallel schedulers with shared state; the 10-years post traces Kubernetes to Google engineers familiar with Borg and Omega. Gap: the final sentence is not established. The Borg, Omega, and Kubernetes record contains only "Lessons learned from three container management systems over a decade."; it does not say the lessons were carried into Kubernetes, and no candidate states that its authors worked on those systems.

### PD11-033, CONTRADICTED

Historical source attribution and scope.

> The page says the account "gives two examples", but the 2015 post explicitly lists four features drawn from Borg (Pods, Services, Labels, IP-per-Pod). The log-collector, co-scheduling and label examples are supported, but the post never mentions separate teams grouping the same Pods; it describes users tagging Pods with several labels.

### PD11-125, UNSUPPORTED

Managed-service historical naming.

> Source-list label identifying the link as the Kubernetes project's history of 'Google Container Engine'. Factual identification claim. The candidate is a kubernetes.io blog history (May 17, 2019) that covers the managed service's launch only as 'The November 2014 alpha launch of Google Cloud's Google Kubernetes Engine (GKE) introduced managed Kubernetes.' The string 'Google Container Engine' does not occur anywhere in the captured text, and nothing in it says that GKE was previously called Google Container Engine. The candidate supports a history of GKE, but not the product name used in the label. Evidence gap: the 'Google Container Engine' identification and the earlier name.

### Omission 1, OMISSION

Unlabelled assessment and exercise advice.

> Lines 50-50: unseeded assessment feedback in the rollout-coordination answer ('If two people make changes using separate notes, they may start different versions after the same failure. A shared record of the intended version gives them a way to resolve the conflict.'). It is unlabelled advice with an implied operational premise that no seed claim or census entry (PD11-013 at line 43 covers only the Deployment record) covers.

### Omission 2, OMISSION

Unlabelled assessment and exercise advice.

> Lines 271-271: unseeded, unlabelled advice in the recovery-dependency hint ('Write the failure as a sequence ... Clients must reach it. Assign an owner to each step for both options.'), with an implied factual premise that host-loss recovery decomposes into detection, replacement elsewhere and client reachability. No 'Lesson advice' label and no seed claim covers it.

### Omission 3, OMISSION

Unlabelled assessment and exercise advice.

> Lines 277-277: unseeded, unlabelled advice in the evidence-separation hint ('Begin with “The source describes …” ... say what you would measure to check it.'). It prescribes how learners should separate source evidence from inference, but carries no 'Lesson advice' label and no seed claim covers it.
