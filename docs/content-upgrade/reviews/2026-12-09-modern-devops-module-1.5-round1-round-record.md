# Modern DevOps 1.5 Platform Engineering Concepts source verification round 1

The source receipt refused with `claim_verdict`. First refusal: claim MD15-G001 is not SUPPORTED (UNSUPPORTED). Of 140 claims, 117 were supported, 23 unsupported and 0 contradicted. Of 154 judged guidance premises, 130 were supported, 24 unsupported and 0 contradicted. Batch 1 found 0 material omissions. [Combined verdicts](2026-12-09-modern-devops-module-1.5-round1-source-verdicts.json)

## Frozen inputs

The lesson and seed were prepared in [PR #4585](https://github.com/kube-dojo/kube-dojo.github.io/pull/4585) and landed at `20ded85af45028dfb300e7ad6d25be74fa9aba78`. Claude Opus 5.5 (Anthropic) wrote the lesson and the seed, taking over an earlier Grok draft. The 582-line lesson has Git blob `04bf248bc5be5620289368a00fc27a562995c4b8` and SHA-256 `72432d3a9e09e47542be86bf9e69d0965147cb0ef86ff834de9302c9686f79e9`. The canonical seed SHA-256 is `560d4ad3fb6d0b251cec231902c517b98fe22bf28af85056bb03ea41d793ad66`: 140 claims, 42 of them advice, and 14 sources, 6 of them upstream captures. Both are unchanged on main at `8ce9d6b98c34040cac9b65225ba9d45234637590`. [Lesson](../../../src/content/docs/prerequisites/modern-devops/module-1.5-platform-engineering.md) · [Canonical seed](../../citation-seeds/prerequisites-modern-devops-module-1.5-platform-engineering.json) · [Source repair record](2026-12-09-modern-devops-module-1.5-source-repair.md)

Main's `build_source_receipt packet` rebuilt the archived preparation packet byte for byte: both have SHA-256 `4443347787dd81a4323aeff01aa7014ad7d8ee29b80188dea949cb7506aea477`. The builder's twelve reduced packets (eleven of 12 claims and one of 8) match the preparation's batch plan and cover all 140 claims; batch 1 carried the whole-page census of the other 128. All batches used one unpublished pin, `d14eefacda2d173320cefe84721e238852243e0c`. The builder's `verify_retained` rebuilt all 6 external sources from the retained raw captures with their original metadata and matched the seed; no source carries a redaction. [Source receipt procedure](../source-receipt-procedure.md)

## Editorial, lab and deployment

Gemini 4 Neon High's editorial 4 (task `turn-kd-39-md15prep2-ed4`) approved these page bytes with 35/40 for the lesson, 23/25 for the exercise and 42 of 42 advice claims, with no material finding. The preparation archived its reply without committing it; this record commits it verbatim with its provenance. No guidance editorial record is built here: the receipt refuses on verdicts before guidance approval matters, and a repair changes the page digest any approval must name. [Editorial 4](2026-12-09-modern-devops-module-1.5-prep2-editorial-4.md)

The lesson has no hosted lab proof. The preparer recorded `lab_execution: not_applicable`, and the lead rules on it at acceptance. Main's `lab_proof.py inventory` on blob `04bf248b` still finds one block in `## Hands-On Exercise` (line 359): the YAML catalog entry under Task 4 at line 455, `run: skip`. The page has four fences, two `mermaid` (lines 45 and 268) and two `yaml` (lines 217 and 454), and no shell or console fence. No claim uses `lab_run` evidence and no judgment rests on observed exercise output.

The live lesson returned HTTP 200 at `2026-12-09T09:11:20.385980+00:00` from the active successful Pages deployment at head `aabafeba9ab27698901bc299a922405b3140ad32`, which serves the same lesson bytes. All 4 checks passed: the title, the hypothetical scenario's opening, the Task 4 heading and the next-module link. The HTML SHA-256 is `0d45ba3bd2e1be752b6e1959ae0297b3aa5720f6fb05b817ea3ffba64df6d019`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48263753259) · [Deployed smoke](2026-12-09-modern-devops-module-1.5-round1-deployed-smoke.json)

## Validated batches

All accepted replies came from GPT-6.2 Sol (OpenAI) on Codex at high effort, read-only, the one verifier identity of the round, as each dispatch record attests. OpenAI is outside the author's family. At most two batches ran at once, every launch went out below a 1-minute load of 16, and the inbox was drained before each launch. Every prompt said to read each snapshot digest from the packet field, to quote within one source line, to keep rationales to at most 80 words and to reply with the JSON object only. The runner checked the task ID, nonce, pin, attested model, sealed reply hash, packet binding and claim coverage, and every supplied citation, including those on negative judgments and premises: a candidate URI of that claim, its exact snapshot digest and a literal quote within one source line. Every batch passed on its first attempt; there is no rejected attempt.

| Batch | Task | Run nonce | Seconds | Supported | Unsupported | Contradicted | Omissions |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | `turn-kd-39-md15r1-b01a` | `720ec38bef3d4d0ea9ba7aa66c4a3558` | 189.511 | 12 | 0 | 0 | 0 |
| 2 | `turn-kd-39-md15r1-b02a` | `95e85d50a1f8491e80749dd7fa407a76` | 226.63 | 10 | 2 | 0 | 0 |
| 3 | `turn-kd-39-md15r1-b03a` | `b73e7eca38fc40ddaccf2a87b31bc9d7` | 305.17 | 9 | 3 | 0 | 0 |
| 4 | `turn-kd-39-md15r1-b04a` | `0ab4c06b030644c58d11a42ee6c01a53` | 165.986 | 12 | 0 | 0 | 0 |
| 5 | `turn-kd-39-md15r1-b05a` | `3d2e4b2eff764ff4ba698334cefe0c2e` | 296.483 | 9 | 3 | 0 | 0 |
| 6 | `turn-kd-39-md15r1-b06a` | `2c6393022b0f4c8193364497843dbc48` | 241.537 | 12 | 0 | 0 | 0 |
| 7 | `turn-kd-39-md15r1-b07a` | `d796cf5f4d55474393128533687d29d5` | 414.519 | 8 | 4 | 0 | 0 |
| 8 | `turn-kd-39-md15r1-b08a` | `07fd06b453364b06959bad0f1aed48a1` | 286.334 | 10 | 2 | 0 | 0 |
| 9 | `turn-kd-39-md15r1-b09a` | `ea25e2d1c9004738bbc3a0a4d10cdcb5` | 307.156 | 10 | 2 | 0 | 0 |
| 10 | `turn-kd-39-md15r1-b10a` | `5a72d70e1fe64833a17680450befb4bd` | 325.298 | 9 | 3 | 0 | 0 |
| 11 | `turn-kd-39-md15r1-b11a` | `7b24560783484e18bd2c7919f6757884` | 393.007 | 9 | 3 | 0 | 0 |
| 12 | `turn-kd-39-md15r1-b12a` | `ba8d77d02db64e76bacb581212391dca` | 272.867 | 7 | 1 | 0 | 0 |

The combined verdicts have SHA-256 `62fb0775d76506a5499dde349c191ba2264573ad06f24223c103b2e720200608`. `merge-batches` accepted the OpenAI verifier as independent of the Anthropic author. The verifier confirmed all 42 advice claims as advice (none reclassified as factual) and added 65 implied premises; all 24 unsupported premises are among those added ones, and every premise the author declared is supported.

## Receipt

`receipt`, given the 12 attempts and the retained captures, exited 1 with `{"status": "claim_verdict", "retryable": false, "detail": "claim MD15-G001 is not SUPPORTED (UNSUPPORTED)"}`. No receipt file was written, so there is no ledger `check` and no LEAD ACCEPT request in this round.

## Finding classes

| Class | Meaning | Members | Smallest fix |
| --- | --- | --- | --- |
| Advice outcome no source states | The advice promises an effect (what stays stable, what users can tell or plan, what a measure or charter change achieves) that its candidates do not state. | `MD15-G001`, `MD15-G001.I1`, `MD15-G002`, `MD15-G002.I1`, `MD15-G003`, `MD15-G003.I2`, `MD15-G005`, `MD15-G005.I1`, `MD15-G014`, `MD15-G014.I3`, `MD15-G024`, `MD15-G024.I6`, `MD15-G042`, `MD15-G042.I3` | Keep each plain recommendation and drop its unsourced effect clause, or bind a captured source that states the effect. |
| Repository review and catalog registration | Review of descriptor changes depends on repository rules, and a descriptor reaches the catalog only after it is registered; neither is in the candidates. | `MD15-G013`, `MD15-G013.I1`, `MD15-G013.I2`, `MD15-G025`, `MD15-G025.I1` | Say the change goes through review where the repository requires review, and that the entry appears once the catalog registers the descriptor; or bind sources for both. |
| Shared workflow update path | The advice says existing generated projects receive a central workflow fix without per-repository edits; no candidate says how a shared workflow reference resolves. | `MD15-G004`, `MD15-G004.I1`, `MD15-G033`, `MD15-G033.I4` | Bind the reusable-workflow reference documentation and state the condition (a branch reference picks up the fix, a pinned revision needs a bump), or drop the mechanism. |
| Premise outside the candidate's scope | The cited sources are right for the topic but do not state the specific capability, catalog field, applicability or responsibility split the advice relies on. | `MD15-G009`, `MD15-G009.I2`, `MD15-G017`, `MD15-G017.I1`, `MD15-G029`, `MD15-G029.I3`, `MD15-G031`, `MD15-G031.I2` | Bind the already-seeded Backstage descriptor format to the owner and link claims; limit the connection-details row to capabilities that have them; state the schema and data split as the exercise's assumption. |
| No external candidate | The claim cites only the lesson, or nothing, for an attribution or premise a seeded upstream source could support. | `MD15-G036`, `MD15-G036.I1`, `MD15-G038`, `MD15-G038.I1`, `MD15-G038.I2`, `MD15-C087` | Add the seeded white paper (portal definition, measurement groups, research methods) to these claims' candidates. |
| Work after release read as cost | The maturity model says most work falls after the initial release; the page says most of the cost or funding does. | `MD15-C042`, `MD15-C062` | Say "most of the work", as the model does, and drop the cost wording. |
| Scenario facts beyond the setup | The advice or question asserts facts about the fictional company or branch that the scenario does not establish. | `MD15-G011`, `MD15-G011.I1`, `MD15-G011.I2`, `MD15-G011.I3`, `MD15-G011.I4`, `MD15-G016`, `MD15-G016.I3`, `MD15-C066` | State the needed facts in the scenario setup, add a managed-service availability check to the low-demand branch, and reword Quiz 1 so it does not presuppose separate queues. |

The seven classes cover all 23 negative claims and all 24 negative premises. Four negatives are factual (`MD15-C042`, `MD15-C062`, `MD15-C066`, `MD15-C087`); the other 19 are advice claims, each failing on one or more added premises.

## Verifier findings

The blockquotes retain the verifier's rationales verbatim.

### MD15-G001, UNSUPPORTED

Advice outcome no source states. Page line 43.

> The glossary’s distinction between durable capabilities and changing implementations gives the naming advice a factual basis. The captured candidate leaves the claim about preserving all three user-facing elements unresolved.

### MD15-G001.I1, UNSUPPORTED

Advice outcome no source states. Added premise: The offering’s user-facing name, documentation, and request path can all stay the same when the provider changes.

> The glossary endorses provider abstractions. Whether an offering can retain all three user-facing elements across a provider change remains unverified.

### MD15-G002, UNSUPPORTED

Advice outcome no source states. Page line 72.

> The ownership split is supported. The source leaves unresolved whether an ownership note on the portal lets users distinguish request-path problems from identity-service problems.

### MD15-G002.I1, UNSUPPORTED

Advice outcome no source states. Added premise: Publishing the ownership split on the portal gives users enough information to tell whether a problem belongs to the request path or the identity service.

> The example establishes who manages each side. It leaves open what information users need to tell which side a problem belongs to.

### MD15-G003, UNSUPPORTED

Advice outcome no source states. Page line 102.

> The research methods and warning about mandates are supported. Mandates can prompt use. The captured example leaves open whether the reasons for earlier non-adoption remain unknown after usage rises.

### MD15-G003.I2, UNSUPPORTED

Advice outcome no source states. Added premise: Mandated usage can increase while the reasons teams previously avoided the path remain unidentified.

> The example identifies why teams struggle with the mandated tool. It gives no account of what the platform team knew about earlier avoidance after usage increased.

### MD15-G004, UNSUPPORTED

Shared workflow update path. Page line 110.

> The maturity model documents template drift. The proposed shared workflow's ability to deliver fixes to existing generated projects remains unverified.

### MD15-G004.I1, UNSUPPORTED

Shared workflow update path. Added premise: Existing generated projects can receive later fixes to shared delivery steps through a central workflow reference without merging the fix into each repository.

> The model gives a centralized infrastructure library as an example. The way generated repositories resolve a shared delivery workflow and which versions receive a fix are unverified.

### MD15-G005, UNSUPPORTED

Advice outcome no source states. Page line 123.

> The white paper supports automated fulfillment and prioritizing common use cases. Whether the proposed button label gives users enough information to plan around the wait remains unverified.

### MD15-G005.I1, UNSUPPORTED

Advice outcome no source states. Added premise: Labeling the ticket button as a request form helps users anticipate and plan for the manual fulfillment delay.

> The white paper includes a portal form in its self-service example. The effect of a request-form label on expectations about manual fulfillment is unverified.

### MD15-G009, UNSUPPORTED

Premise outside the candidate's scope. Page line 167.

> The labelled advice has support for its production-reliability, queued-handoff, and capability-discovery examples. The specific service-ownership example lacks support from this claim's candidates.

### MD15-G009.I2, UNSUPPORTED

Premise outside the candidate's scope. Added premise: Helping users find which team owns a service is a platform capability.

> The portal definition covers access to resources and services. The assigned candidates do not identify service-owner discovery as a platform capability.

### MD15-C042, UNSUPPORTED

Work after release read as cost. Page line 173.

> The model supports the post-release work breakdown and identifies out-of-date implementations at the first operations level (lines 348–358). The opening sentence reaches back to funding and time. The model establishes where most work falls and gives no breakdown showing that most of the combined cost falls after launch.

### MD15-G011, UNSUPPORTED

Scenario facts beyond the setup. Page line 187.

> Both source attributions are supported. Applying them to this fictional company and declaring all three signals absent requires details the setup does not establish.

### MD15-G011.I1, UNSUPPORTED

Scenario facts beyond the setup. Added premise: The hypothetical company has none of the three funding signals.

> The model describes manual fulfillment as a possible pattern. A shared pipeline and known service owners leave provisioning duplication, reliance on one expert, and manual waits unresolved in this scenario.

### MD15-G011.I2, UNSUPPORTED

Scenario facts beyond the setup. Added premise: The hypothetical company's wiki directs users to procedures for provisioning capabilities from providers.

> The white paper's example directs users to provider provisioning procedures. The scenario mentions a wiki of cloud procedures without establishing that it serves this purpose.

### MD15-G011.I3, UNSUPPORTED

Scenario facts beyond the setup. Added premise: The hypothetical company has yet to identify and document shared interface expectations.

> The model says when custom processes fit. The scenario leaves open whether the company already identified and documented shared interface expectations.

### MD15-G011.I4, UNSUPPORTED

Scenario facts beyond the setup. Added premise: The hypothetical company already uses managed services.

> Lines 116–117 identify managed providers as one possible implementation owner. The scenario leaves the company's use of managed services unspecified.

### MD15-G013, UNSUPPORTED

Repository review and catalog registration. Page line 246.

> Repository policy governs review. Catalog visibility requires ingestion in addition to file creation.

### MD15-G013.I1, UNSUPPORTED

Repository review and catalog registration. Added premise: Keeping the descriptor in the service repository puts ownership and dependency changes through the same review as code changes.

> The fields are defined here. Repository review rules are outside this source.

### MD15-G013.I2, UNSUPPORTED

Repository review and catalog registration. Added premise: Generating the descriptor in the first commit makes the entry available in the catalog from that commit.

> The example registers the descriptor separately after publishing.

### MD15-G014, UNSUPPORTED

Advice outcome no source states. Page lines 252–256.

> The white paper supports the measures and self-service definition. It leaves step-level diagnosis by request observation unverified.

### MD15-G014.I3, UNSUPPORTED

Advice outcome no source states. Added premise: Timing each fulfillment step or watching a request reveals where it waits.

> Observation only exposes visible steps. The paper names usage observation and gives no evidence that it exposes fulfillment waits.

### MD15-G016, UNSUPPORTED

Scenario facts beyond the setup. Page lines 266–278.

> The sources support the flow's general principles. The low-demand branch skips checking whether a managed service is available.

### MD15-G016.I3, UNSUPPORTED

Scenario facts beyond the setup. Added premise: A managed service is available on the low-demand branch.

> The wiki example assumes providers exist. Low demand does not establish availability.

### MD15-C062, UNSUPPORTED

Work after release read as cost. Page line 281.

> The diagram reflects the routing and investment principles. The model puts most work after release and supplies no breakdown of total capability cost.

### MD15-G017, UNSUPPORTED

Premise outside the candidate's scope. Page lines 291–295.

> The advice cells on lines 293–295 are explicitly labelled. The four supplied premises are supported. The final row assumes that connection details and a dashboard are applicable to every provisioned capability, which the cited guidance does not establish.

### MD15-G017.I1, UNSUPPORTED

Premise outside the candidate's scope. Added premise: Connection details and a dashboard are applicable to every capability a user provisions.

> The paper limits its advice to certain services as needed. Its database example leaves the applicability of both artifacts to other capabilities open.

### MD15-C066, UNSUPPORTED

Scenario facts beyond the setup. Page line 303.

> The lesson snapshot establishes the fictional exercise. The unlabelled question also presupposes that the two items should use separate queues. Its only candidate repeats that presupposition, and the feedback at line 307 permits separate labels as an alternative.

### MD15-G024, UNSUPPORTED

Advice outcome no source states. Page line 337.

> The captured sources distinguish usage, satisfaction, efficiency, and delivery measures and explain Goodhart's Law. They do not establish that turning portal visits into a target is easy.

### MD15-G024.I6, UNSUPPORTED

Advice outcome no source states. Added premise: A count of portal visits is easy to turn into a target.

> Goodhart's Law explains what happens when a measure becomes a target. The model gives no evidence about how readily portal visits become a target.

### MD15-G025, UNSUPPORTED

Repository review and catalog registration. Page line 345.

> The label marks a recommendation, but the stated review outcome depends on the repository workflow. The packet supplies no candidate for that premise.

### MD15-G025.I1, UNSUPPORTED

Repository review and catalog registration. Added premise: Keeping the descriptor beside the code puts changes to the service owner through code review.

> Putting a descriptor beside the code leaves review dependent on repository policy. There is no captured candidate documenting that policy.

### MD15-G029, UNSUPPORTED

Premise outside the candidate's scope. Page line 388.

> The discipline mapping follows the fictional waits and the CNCF descriptions. The sources establish that portals publish catalogs and leave the catalog’s owner and dashboard fields unverified.

### MD15-G029.I3, UNSUPPORTED

Premise outside the candidate's scope. Added premise: A service catalog can tell an on-call engineer both who owns the service and where its dashboard is.

> The paper lists catalog publishing. The eligible captures do not establish that the catalog entry can expose both ownership and a dashboard link.

### MD15-G031, UNSUPPORTED

Premise outside the candidate's scope. Page line 410.

> The paper supports the interface and server boundary and the graph-database example. The schema, query and data responsibilities need evidence or explicit framing as a choice for the fictional exercise.

### MD15-G031.I2, UNSUPPORTED

Premise outside the candidate's scope. Added premise: Using a provider-run database leaves responsibility for the application schema, queries, and data with the product team.

> Lines 201–208 distinguish configuring a service from operating it. They do not allocate responsibility for the application schema, queries, or data.

### MD15-G033, UNSUPPORTED

Shared workflow update path. Page line 432.

> The sources support the starting point, database response, escape hatch and template drift warning. They leave the proposed update mechanism for existing services unverified.

### MD15-G033.I4, UNSUPPORTED

Shared workflow update path. Added premise: Existing generated services can receive a centralized workflow fix through their references without a workflow edit in every repository.

> The paper describes a reusable workflow. Neither capture specifies how existing repositories resolve a changed shared reference, including whether they follow a maintained version or pin a revision.

### MD15-G036, UNSUPPORTED

No external candidate. Page line 491.

> The question about the four fictional waits is a design prompt. Its premise about what a portal is has no assigned candidate.

### MD15-G036.I1, UNSUPPORTED

No external candidate. Added premise: A portal is an interface to a platform's capabilities, and the platform also encompasses the capabilities it provides.

> The distinction is central to the exercise. The claim supplies no captured candidate to establish it.

### MD15-C087, UNSUPPORTED

No external candidate. Page lines 501–507.

> The exercise and hint are visible on the lesson page. The claim also attributes three measurement groups and a list of research methods to the white paper. Its sole assigned candidate is the lesson, which cannot verify those external attributions.

### MD15-G038, UNSUPPORTED

No external candidate. Page line 513.

> The advice relies on the limits of visit counts and a single survey for this exercise. No captured candidate is assigned.

### MD15-G038.I1, UNSUPPORTED

No external candidate. Added premise: Portal visits alone do not measure recurring use of the golden path or fulfillment of requests.

> The advice uses visits as an example of a measure insufficient for the slice's decisions. The claim has no candidates.

### MD15-G038.I2, UNSUPPORTED

No external candidate. Added premise: One satisfaction survey alone does not establish observed path usage or measured fulfillment time.

> The exercise also needs behavioral and fulfillment evidence. No candidate is assigned to establish what one survey can show.

### MD15-G042, UNSUPPORTED

Advice outcome no source states. Page line 550.

> The definitions support sorting the fictional group's duties by the problems they address. The premise about changing or documenting the charter to protect reliability work remains unsupported by the captured candidates.

### MD15-G042.I3, UNSUPPORTED

Advice outcome no source states. Added premise: Splitting the charter by discipline or explicitly recording the combined duties protects reliability work from being crowded out.

> The SRE entry defines the work. None of the captured glossaries establishes that changing or documenting the charter protects reliability capacity or priority.
## Disposition

The Prerequisites lead owns the repair. Source acceptance stays withheld until a fix round verifies the repaired claims and seed. The ledger check and LEAD ACCEPT request apply to a passing receipt.
