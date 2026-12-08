# Philosophy & Design 1.3 source verification round 1

The source receipt builder refused issuance with `material_omissions`. Claude Opus 5.5 supported 32 of 36 claims and found four unsupported. One guidance premise was unsupported. The whole-page census found five omissions. There were zero contradicted or unreadable judgments. [Combined verdicts](2026-12-08-philosophy-design-module-1.3-round1-source-verdicts.json)

## Frozen inputs

Preparation PR #4413 merged as `af8304691c3f066a85502ae7f4a4501ebd30c3f9`. The English lesson has Git blob `3f59519a050c1f97082472bbc12b697b07b4cf6a` and SHA-256 `0305ff741cfdd26ee2a0b6dc3b9226d1996595e0ff5b499e181a94bfa24fb0af`. The seed SHA-256 is `eb2c08704e287fed9779c4f7ba9fc27185d1caeec114161d3bb21251f5517c29`. It contains 36 claims, including 19 guidance claims, against 20 external captures and 10 Git snapshots. The runner verified all 20 raw captures with `verify_retained`. [Preparation PR](https://github.com/kube-dojo/kube-dojo.github.io/pull/4413) · [Canonical seed](../../citation-seeds/prerequisites-philosophy-design-module-1.3-what-we-dont-cover.json)

Main's builder at baseline `dcf582024e5674e34bf825d4622c5e3c59aaf19c` reproduced packet SHA-256 `6c3f160a9fbc45c1d059e73f81974c8efe194fa9351cd82d1ba1bc45b5437c5d`. Its three reduced packets each contained 12 claims and shared the unpublished Git pin `e4516dfd74c2d020899f12b902fa079c34a747ea`. Batch 1 checked the whole page for omitted material claims. GPT-6.2 Sol through Codex authored the seed and preparation. [Source receipt procedure](../source-receipt-procedure.md)

## Editorial, lab, and deployment

Gemini 4 Neon High approved the final page bytes with 35/40 for the lesson, 23/25 for practice and 19/19 guidance approvals. The final editorial reply SHA-256 is `88c95e889c802a33161fc4c751a993c1bac2d062f728b32fc17b101d13aa4bf2`. The separate guidance approval JSON has SHA-256 `503d223811955930139fec629cabe08dd9006993f0df060704b11b3ebb619c6c`. [Preparation record](2026-12-07-philosophy-design-module-1.3-source-repair.md)

The exact-page lab inventory returned zero executable blocks. The exercise at lines 135–189 is a study-plan activity with no code fence. The page's only fence is a Mermaid diagram. This supports the proposed `lab_execution: not_applicable` for the lead's decision. [Lab applicability check](2026-12-07-philosophy-design-module-1.3-source-repair.md#lab-applicability)

The deployed page matched the frozen digest and returned HTTP 200 on Pages run `47951366455` at `2026-12-08T00:26:37Z`. Five HTML checks passed on deployed head `af8304691c3f066a85502ae7f4a4501ebd30c3f9`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47951366455) · [Deployed smoke](2026-12-08-philosophy-design-module-1.3-round1-deployed-smoke.json)

## Validated batches

The native Claude Code stream attested `claude-opus-5-5` (Anthropic) for every batch. One batch ran at a time after a release admission hold deferred the initial launch. Each accepted reply passed the frozen packet, claim coverage and verbatim evidence checks.

| Batch | Run nonce | Supported | Unsupported | Omissions |
| --- | --- | ---: | ---: | ---: |
| 1 | `547d371868cb439aba44c36bef542b20` | 10 | 2 | 5 |
| 2 | `3b3a8dbb1bb04dc68cb329ee13996876` | 11 | 1 | 0 |
| 3 | `4c39c05490e94772bbf9b407b038b6f9` | 11 | 1 | 0 |

The combined verdicts have SHA-256 `20d90a681dc941816af8f98fed3b32a4a80c4614e924f256f395bff81cc64fe7`. The builder exited 1 with `retryable: false`. Receipt `check` has no candidate to evaluate.

## Finding classes

| Class | Meaning | Claims, premises, and omissions |
| --- | --- | --- |
| Planning estimates and hub consistency | The lesson's timing has no retained basis, and the hub lists a different range as though it came from the lesson header. | `PD13-G01` |
| Unlabelled advice and example framing | The verifier found classification or planning advice outside an explicit label, including statements about the examples outside the seed spans. | `PD13-G03`, `Omission 1`, `Omission 3`, `Omission 4`, `PD13-G19` |
| Learning outcomes outside the census | The verifier treated the statements about what the lesson enables as material claims and found no seed claims for them. | `Omission 2` |
| Technical premises in exercise examples | The fictional starter activities imply facts about plugin invocation, traffic encryption or routing that the census did not cover. | `Omission 5` |
| Encryption configuration and verification evidence | The sources describe Istio verification and Cilium's encryption capability. The Cilium configuration and verification procedure is missing from the capture. | `PD13-G07`, `PD13-G07.P2` |

## Verifier rationales

### PD13-G01, UNSUPPORTED

Planning estimates and hub consistency.

> Class: line 10 is labelled a "planning estimate", not the lesson's advice, so it is a factual estimate. The claim has no candidate source, so nothing supports 45-60 minutes or the 15/30-45 split. Conflicting packet evidence: index.md (a PD13-001 candidate) lists "80–110 min" for Module 1.3 and says its times are "planning estimates copied from the four module headers". That index is derivative, so it shows an inconsistency rather than establishing the true duration.

### PD13-G03, UNSUPPORTED

Unlabelled advice and example framing.

> Class: no advice label covers lines 43-47. The "Study advice." run-in label at line 32 heads a separate paragraph, the mermaid diagram intervenes, and the table header (line 43) has no advice label. As factual content, the table states classification rules (exam scope = matches action and depth of a named objective; separate goal needs a revisit condition or deadline) with no candidate source in the packet, so it has no evidence.

### PD13-G07, UNSUPPORTED

Encryption configuration and verification evidence.

> Line 65's third cell sits in the column labelled 'Study advice for selecting practice' (line 61), so it is labelled guidance. P1 is supported by the CKS outline. P2 is only half-supported: the Istio mTLS migration task configures STRICT mutual TLS and verifies encrypted traffic, but the Cilium capture is a README feature summary that says encryption exists. It has no configuration or verification procedure. The unresolved declared premise blocks support for the advice as written.

### PD13-G07.P2, UNSUPPORTED

Encryption configuration and verification evidence.

> Istio part supported: the mtls-migration task says it 'shows how to ensure your workloads only communicate using mutual TLS' and gives a tcpdump check to verify that traffic is encrypted. Cilium part unsupported: the only encryption text in the Cilium README capture is the feature statement 'Transparent encryption secures traffic between workloads using IPsec, WireGuard, or ztunnel.' The capture has no steps for configuring or verifying encryption, so the conjunctive premise is not established by the retained evidence.

### PD13-G19, UNSUPPORTED

Unlabelled advice and example framing.

> Line 186 sits in a reveal summarized as 'Check a sample calendar and compare your decisions' (line 184). Neither that summary nor the surrounding block calls it study advice, hint or lesson advice. Line 115's label covers only the Quiz reveals. I therefore judge it as factual. The candidates support its factual parts: CKAD names 'Use the Helm package manager to deploy existing packages' and 'Demonstrate basic understanding of NetworkPolicies'. helm upgrade documents overriding values with '--set'. The NetworkPolicy concept page says policies 'allow you to specify how a' pod is allowed to communicate. However, most of the line is a prescriptive schedule: block 1 reserves time, block 2 repeats the task with a changed value, if a deadline takes block 1 move the deployment, if both blocks are lost record an open gap, and keep chart authoring on a separate list. No candidate source states any of that, and the page does not label it as advice. As a factual claim, the line remains unsupported.

### Omission 1, OMISSION

Unlabelled advice and example framing.

> Lines 34-41: the mermaid decision flowchart (activity -> "Practises a named objective?" -> Exam scope; else "Needed to explain a named task?" -> Supporting context or Separate learning goal) is unlabelled classification advice. No seed or census claim covers it; PD13-G03 covers only table lines 45-47.

### Omission 2, OMISSION

Learning outcomes outside the census.

> Lines 16-22: the Learning Outcomes assert what the module enables (e.g. line 18 evaluating materials by separating exam scope from specialization; line 20 a time-boxed plan that "protects core Kubernetes practice from scope creep"). These are material curricular claims with no seed claim.

### Omission 3, OMISSION

Unlabelled advice and example framing.

> Line 82: "These illustrative commands show how to distinguish three resource tasks by the question each answers. Use the descriptions when planning your practice." This is unlabelled advice plus a framing claim about lines 86-88 that PD13-008..011 do not cover.

### Omission 4, OMISSION

Unlabelled advice and example framing.

> Line 137: unlabelled advice "If you select a real resource, inspect its exercise before classifying it." and the assertion that the starter-backlog resources are fictional. No seed claim.

### Omission 5, OMISSION

Technical premises in exercise examples.

> Line 143: the starter-backlog activity embeds an implied technical premise: a networking plugin acts "when a Pod joins the network", and an interface has a defined role there (CNI plugin invocation during Pod network setup). Lines 147-148 likewise imply that Pod-to-Pod encryption can be verified and that a mesh routes requests. No seed or census claim covers these.
