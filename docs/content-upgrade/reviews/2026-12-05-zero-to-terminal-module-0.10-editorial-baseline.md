# Editorial baseline for Zero to Terminal 0.10

- The page on `main` at `b31f0226fff67c45e6171163bc9c089f14349dfe` had blob `04685f5f969e3c89f594908edda1cc28240ec3c8` and SHA-256 `f3165aa4b56f54cb8a0452b8533af86235dbde453f2e82f5a7f2f98db1cf0b25`. The branch head reviewed for this call was `6769301474336e76151cc3b51e849f816c3ae9c3`, with the same page bytes.
- Task `turn-kd-27-ztt10fix-ed1`, nonce `c3d746eb3ee44732a686272e9a9dbe09`, started `2026-12-05T17:18:25Z`, finished `2026-12-05T17:33:42Z` with status `done` (871 s).
- Grok 4.7 High (`grok-4.7-high`, resolved as `Grok 4.7 256K High`, xAI family, native Cursor agent, read-only) was selected by `closeout_cli resolve-reviewer` with the Anthropic family excluded as repairer and the OpenAI family excluded as the page's last content author (Codex Terra commits #3794 and #3821). The repair is by `claude-opus-5-5` (Anthropic).
- Editorial verdict `NEEDS_CHANGES`. Module 33/40 (numeric bar met, citation gate not met), lab 13/25 (every lab dimension below 4), nine material and seven non-material findings. See the [repair record](2026-12-05-zero-to-terminal-module-0.10-source-repair.md) for dispositions.
- The sealed reply SHA-256 is `16ec132a626dad61cd434597a5b6231822bbfcc938970695280baa1ba5746e88`. The copy below is byte-identical to the sealed reply.

## Verbatim reply

**Canonical Editorial Verdict:** NEEDS_CHANGES

The page teaches the four stated outcomes, and a numeric reading of D1–D8 clears the module bar. It is not review-passed. The curriculum pin, the NIST citation, and two lab links are wrong or no longer land on the documents the page names, and the hands-on exercise fails the lab bar.

## Pinning and provenance

Independent editorial diagnosis only. It is not the review of record and not acceptance. Reviewer: Grok 4.7, xAI, Cursor agent session. The last two commits that touch the page are `4aff09835` (#3821) and `88d7fba96` (#3794), git author `krisztiankoos`. The repair record attributes those commits to Codex Terra (OpenAI). The assigned repairer is Claude Opus (Anthropic). This reading is outside both families.

Commands run at Sat Dec 5 05:19:48 PM UTC 2026, from this checkout:

```text
6769301474336e76151cc3b51e849f816c3ae9c3
04685f5f969e3c89f594908edda1cc28240ec3c8
f3165aa4b56f54cb8a0452b8533af86235dbde453f2e82f5a7f2f98db1cf0b25  src/content/docs/prerequisites/zero-to-terminal/module-0.10-what-is-the-cloud.md
```

`git diff --stat b31f0226fff67c45e6171163bc9c089f14349dfe HEAD` for that page is empty. `wc -l` reports 537 lines. The whole page was read.

Also read: `docs/quality-rubric.md`, `docs/review-contract.md`, `docs/rubric-profiles/prerequisites.yaml` (weights only), `agents_extensions/claude/rules/durable-vendor-content.md`, `agents_extensions/claude/rules/module-quality.md`, `docs/pins/kubernetes.yaml`, the 2026-11-02 whole-page review, the 2026-12-05 lab-diagnosis note, and the openings of modules 0.1, 0.5, 0.8, 0.9, and 0.11. `gh issue view 2278` at Sat Dec 5 05:32:10 PM UTC 2026: state OPEN, 74 comments, title “[Content upgrade T01] Upgrade every Prerequisites section and beginner route”.

Lab, Sat Dec 5 05:24:33 PM UTC 2026: the line-461 chain was run with `HOME` set to a fresh temporary directory and stdin closed. `mkdir`, `pwd`, and `ls -a` ran. `nano` is installed, printed a new-file banner, then `Standard input is not a terminal`, and the chain exited 1. `cat cloud-notes.txt` then exited 1: `No such file or directory`. No cloud account was created.

Pass bars, from `docs/quality-rubric.md`: every D1–D8 score is at least 4 and the total is at least 33/40. A row of all 4s (32) fails. Any dimension at 3 or below fails. Every L1–L5 score is at least 4 and the total is at least 21/25. The citation gate must pass before a 4 or a 5 counts as review-passed.

The 2026-11-02 second call scored this same page digest as passing, using lab labels that are not L1–L5 in the rubric (objective clarity, executability, verification, safety, alignment). Those labels are set aside here. On these bytes, the classification reveal they asked for is present, and the long repeated cost lists they flagged are trimmed. Those two items stay closed. The undefined “hybrid” note and the v1.35 sentence are re-opened below.

Limits: many Sources links were not opened. The CNCF journey-report body was not extracted. A request to the v1.37 versioned docs host returned no HTTP status. The Linode homepage returned 403; that error page still says Linode and Akamai. `nano` was not completed, and the notes template was not typed.

## Outcome map

| Stated outcome (lines 20–23) | Teaching | Practice | Assessment | Transfer | Gap |
|---|---|---|---|---|---|
| Explain cloud as rented compute, storage, and networking | Lines 27–41 and the kitchen comparison, lines 45–74 | Opening sentence at line 33, with no reveal | Quiz 1, lines 399–402 | Quiz 1 uses a this-week demo | The lab never asks for that explanation |
| Compare cloud with on-premises and judge tradeoffs for a new workload | Lines 59–127 and 358–376 | Idle-charge prompt, lines 78–84; weekend-scale prompt, lines 266–272 | Quiz 2 and quiz 6 | Quiz 6 challenges a “move everything” slogan; line 376 separates reversible and sticky choices | The lab compares free-tier pages, which is a different decision |
| Map compute, storage, networking, and database to computer parts | Lines 151–212, plus identity and observability | Checkpoint, lines 218–237, then one mapping line in the lab template | Quiz 4, lines 416–419 | Quiz 4 is a new four-part workload | The checkpoint items are storage, compute, identity, identity. Networking and database are left to the quiz |
| Diagnose why Kubernetes helps when an application must run across many servers | Lines 274–317, including the two control planes at line 315 | Worked dialogues only | Quiz 5, lines 422–426 | Line 317: a Deployment name still sits on real CPU, disk, and routes | No practice item before the quiz, and the lab never mentions Kubernetes |

## Scores

Module bar: all dimensions at least 4, and at least 33/40. Numeric reading: **33/40, passes the arithmetic bar.** The citation gate does not pass, so those 4s and the 5 are not review-passed.

| Dimension | Score | Evidence |
|---|---|---|
| D1 Learning Outcomes | 4 | Four action verbs. Compare and diagnose are analysis-level. Explain is understanding-level. The body covers each outcome. The lab does not. |
| D2 Scaffolding | 4 | Order is rent, tradeoff, providers, parts, cost, Kubernetes, limits. Lines 12 and 279–284 point at 0.1, 0.3, 0.5, 0.8, and 0.9. `nano` matches module 0.5. Line 315 separates the two control planes. Line 374 uses “hybrid” with no definition. |
| D3 Active Learning | 4 | Four in-body predictions, a classification checkpoint, and scenario quizzes. One prediction repeats quiz 3. |
| D4 Real-World Connection | 5 | Tradeoffs run through the page: lead time, idle hardware, forgotten test environments, shared responsibility, sticky versus reversible choices. Scenarios and dialogues are labeled hypothetical or synthetic. The $0.01 figures are labeled fictional. |
| D5 Assessment Alignment | 4 | Quizzes 1–6 ask for a judgment and explain why. The checkpoint reveal gives a reason. The lab is a prescribed transcription, scored under L1–L5. |
| D6 Cognitive Load | 4 | Sections are bounded, the mapping examples come before the checkpoint, and the worst repeated cost lists are gone. The page is still a long beginner read, with a track map of later names at lines 321–356. |
| D7 Engagement | 4 | The Friday-demo opening and the failure stories are specific. The kitchen analogy is repeated often enough that this is not a 5 under the rubric’s “without relying on analogies” bar. |
| D8 Practitioner Depth (`[MEDIUM]`) | 4 | Anti-patterns at lines 368–370, a reversible-versus-sticky guide at line 376, and honest limits on Kubernetes at lines 277 and 315. A learner can explain a choice. A full design-review defense of provider selection is beyond this page. |
| **Total** | **33/40** | One 5 is required and is present on D4. |

Lab bar: all dimensions at least 4, and at least 21/25. **13/25, fails. Every lab dimension is below 4.**

| Dimension | Score | Evidence |
|---|---|---|
| L1 Scenario-Based Design | 3 | Lines 436–444 name the goal, then prescribe three URLs, three fields, and a fill-in template. |
| L2 Progressive Difficulty | 2 | Open, copy, paste into `nano`, then `cat`. Step 3 is slightly harder reading. There is no easy, medium, and hard curve. |
| L3 Understanding Over Memorization | 3 | Criterion 5 asks why a free-tier page is not a permanent price. The only command check, `cat`, confirms that a file exists. |
| L4 Hint and Feedback Quality | 2 | The template is the answer form. Line 503 says confusion is useful. There is no tiered hint. |
| L5 Transfer Potential | 3 | Line 503 says the same care applies to real cloud work. The lab does not ask the learner to do that second task. |
| **Total** | **13/25** | Fail. |

Prediction and transfer clauses, for a page with zero cards:

| Clause | Result | Evidence |
|---|---|---|
| 1. Heading and outcome line | Pass | No card section. Cards are optional. |
| 2. Distinct decision | Fail | Lines 143–149 and quiz 3, lines 410–413, are the same Microsoft-estate decision. |
| 3. Prompt before reveal | Pass | Each prompt is before its `<details>`. Summaries say “Check your prediction”. |
| 4. Count and placement | Pass | Zero cards, inside the 0–4 limit. |
| 5. Transition copy | Pass | No sentence whose only job is to disclaim the next section. |

A non-interactive Bash process can run `cd`, `mkdir`, `pwd`, and `ls` in the line-461 chain, and then stops at `nano`. The line-472 block is text for an editor. The line-500 `cat` needs a saved file. Steps 1 and 2 need a browser. A person at a terminal, which is what module 0.5 trains, can finish the editor step. Replacing `nano` is not the repair.

## Material findings

**ED1-M1.** Lines 382 and 520. Verbatim: “Kubernetes v1.35 is the exam-pinned target for this curriculum.” The Sources entry is “Kubernetes v1.35 Deployments” at `https://v1-35.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/`. `docs/pins/kubernetes.yaml` says `exam_pin.kubernetes_minor: "1.37"` with `verified_date: "2026-11-28"`. The v1.35 Deployments URL returned HTTP 200. The unversioned Deployments URL, `https://kubernetes.io/docs/concepts/workloads/controllers/deployment/`, also returned HTTP 200. This page has no command that depends on a minor. `module-quality.md` says “1.35+” for exam-pinned cert content, which does not make 1.35 the pin. Smallest repair: delete the v1.35 sentence and point the Deployments source at the unversioned Kubernetes docs page. Modules 0.1 and 0.9 still say 1.35; that is outside this page.

**ED1-M2.** Line 523. Verbatim URL: `https://nvlpubs.nist.gov/nistpubs/Legacy/SP/nistspecialpublication800-145.pdf`. At Sat Dec 5 05:26:04 PM UTC 2026 that URL returned HTTP 404. The same path with lowercase `legacy` returned HTTP 200 and `content-type: application/pdf`. `pdftotext` on page 1 reads “Special Publication 800-145” and “The NIST Definition of Cloud Computing”. `https://csrc.nist.gov/pubs/sp/800/145/final` returned HTTP 200. Smallest repair: cite the lowercase PDF URL that returned the publication.

**ED1-M3.** Lines 442 and 526. Verbatim: “AWS Free Tier documentation” at `https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/billing-free-tier.html`. A GET at Sat Dec 5 05:29:11 PM UTC 2026 ended on `https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/` (HTTP 200, 2375 bytes, title “AWS Billing”, body text “AWS Billing”). The free-tier article was not in that response. `https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier.html` stayed on that URL, HTTP 200, title “Explore AWS services with AWS Free Tier - AWS Billing”. Smallest repair: point the lab and the Sources entry at that `free-tier.html` document.

**ED1-M4.** Lines 444 and 528. Verbatim: “Azure Free Account FAQ” at `https://azure.microsoft.com/en-us/free/free-account-faq/`. That URL returns HTTP 301 to `https://azure.microsoft.com/en-us/pricing/purchase-options/azure-account?icid=azurefaq`, title “Create Your Azure Free Account Or Pay As You Go | Microsoft Azure”. The fetched text does mention always-free and 12-month offers and contains an FAQ heading. The page the learner is sent to is an account-creation offer. The exercise forbids payment details and account signup. `https://learn.microsoft.com/en-us/azure/cost-management-billing/manage/create-free-services` returned HTTP 200, title “Create free services with Azure free account - Microsoft Cost Management | Microsoft Learn”. Smallest repair: link to that Learn article and keep the no-signup sentence beside the link.

**ED1-M5.** Line 374. Verbatim: “As the earlier tradeoffs show, cloud, on-premises, and hybrid models fit different workloads.” The earlier tradeoffs are cloud versus on-premises. “Hybrid” is never defined. Smallest repair: define it in that sentence as keeping some systems on premises while using cloud capacity for burst or temporary work, or delete “and hybrid”. A gloss under ED1-M9 can supply the same definition.

**ED1-M6.** Lines 143–149 and 410–413. Prompt: “if an enterprise already uses Microsoft identity, Windows administration, and Office services heavily, which provider would probably receive an early evaluation, and what would still need to be checked before deciding?” Quiz 3: “Your company already uses Microsoft identity systems and Windows administration heavily. Does that automatically mean Azure is the correct provider for every new workload?” Same decision, same conclusion: Azure gets a serious look, and the workload can still point elsewhere. The prediction-card rule says to retire that duplicate. Smallest repair: delete the in-body prompt and its reveal, and keep quiz 3.

**ED1-M7.** Line 83. Verbatim: “Stopping a VM does not stop all billing: AWS documents continuing EBS storage and associated Elastic IP charges while an EC2 instance is stopped.” The AWS stop/start page, fetched Sat Dec 5 05:30:18 PM UTC 2026, still says charges are incurred to store Amazon EBS volumes when an instance is stopped, and “when the instance is stopped, you are charged for the associated Elastic IP addresses.” The sentence is current and sourced. It is also a vendor billing rule in the lesson voice, with no date, used as the answer to a provider-neutral prompt. Product billing belongs in one dated snapshot. Smallest repair: leave the durable sentence already in that reveal (inventory what remains and check the provider; stopping one VM does not mean zero cost) and move the EBS and Elastic IP sentence into a single “as of 2026-12” note, or delete it.

**ED1-M8.** Lines 434–510. The lab fails L1–L5, as scored above. Success criteria allow one provider and one condition. Steps 1 and 2 ask for three providers and three categories. `cat` does not check the mapping or the eligibility note. Smallest repair: one decision in place of the three-column transcription. Give a short-lived demo that needs compute and object storage. The learner classifies each live offer as trial credit, time-limited, or always-free, and decides whether the page is enough evidence to choose a provider. Add one transfer step that repeats that reading on another public pricing or free-offer page. Align the checklist with that decision. Keep the no-account rule. Use the replacement URLs in ED1-M3 and ED1-M4. Keep `nano` for a person at a terminal.

**ED1-M9.** Line 41. Verbatim: “NIST describes cloud computing through on-demand self-service, network access, pooled resources, rapid elasticity, and measured service.” SP 800-145’s characteristic names are on-demand self-service, broad network access, resource pooling, rapid elasticity, and measured service. Line 380 uses those names. Line 41 shortens two of them. The publication also defines three service models and four deployment models. This page never teaches the service models. It names private cloud at line 41 and public cloud at line 131, then uses “hybrid” at line 374. Smallest repair: one sentence at line 41 that uses the publication’s characteristic names, names infrastructure, platform, and software service models in plain words, and names private, community, public, and hybrid deployment. That also gives ED1-M5 a definition to point at.

## Non-material findings

**ED1-N1.** Line 218. Heading: “Classification checkpoint (unguided)”. A reveal follows at line 229. Smallest repair: drop “(unguided)”.

**ED1-N2.** Lines 160–207. EC2, S3, VPC, RDS, and the Azure and Google names are examples, and line 131 says names change. The blocks have no `as of YYYY-MM` date. Smallest repair: one dated label above the four mappings.

**ED1-N3.** Line 137. Verbatim: “DigitalOcean, Linode under Akamai, Hetzner, OVHcloud, and regional providers can be cheaper, simpler, closer to particular users, or better aligned with a team’s needs.” “Can be cheaper” has no source. The Linode homepage fetch returned 403 and the error page still says Linode and Akamai, so the name is not contradicted. Smallest repair: “compare cost, simplicity, locality, and fit” and keep the evaluation criteria in the next sentence.

**ED1-N4.** Lines 321–356. The map names containers, Docker, kubectl, Pods, Deployments, Services, GitOps, DevSecOps, and MLOps before those terms are taught. Module 0.11 is the correct next step at lines 327–328. Smallest repair: end the map at module 0.11.

**ED1-N5.** Line 529. The AWS shared-responsibility whitepaper URL redirects to `https://aws.amazon.com/compliance/shared-responsibility-model/`. That page describes EC2 as infrastructure and says the customer still has responsibilities. Smallest repair: cite the URL that responded.

**ED1-N6.** Line 443. The Google Cloud free-program URL redirects to `https://docs.cloud.google.com/free/docs/free-cloud-features` (HTTP 200), and the fetched text distinguishes the free trial from the Free Tier. Smallest repair: cite the docs host directly.

**ED1-N7.** Lines 222–225. The checkpoint never asks for networking or a database. Quiz 4 does. Smallest repair: add one networking item and one database item to the checkpoint, with one line each in the reveal.

## Source needs

| Statement | Line | Primary source |
|---|---|---|
| Five characteristics and private cloud on or off premises | 41, 380 | NIST SP 800-145. The cited URL 404s. The lowercase PDF was verified this turn and is that publication. |
| Stopped EC2: EBS storage charges and associated Elastic IP charges continue | 83 | AWS “How EC2 instance stop and start works”, fetched this turn. Both sentences are present. Move the claim per ED1-M7. |
| AWS secures underlying infrastructure; customer duties vary by service | 125 | The cited whitepaper URL redirects to the AWS shared-responsibility page, which supports the EC2 example. Azure and Google shared-responsibility URLs in Sources were not opened. |
| Kubernetes is from Greek for helmsman; K8s counts eight letters; Google open-sourced it in 2014 from experience running production workloads | 289, 381 | `https://kubernetes.io/docs/concepts/overview/`, fetched this turn: “helmsman or pilot”, eight letters, “Google open sourced the Kubernetes project in 2014”, “production workloads at scale”. The page’s “containerized” is narrower than that sentence. |
| “Vendor-neutral” under CNCF | 289 | Not in the Kubernetes overview text fetched this turn. Suggested source: the CNCF Kubernetes project page or charter. The journey-report URL returned HTTP 200; its body was not extracted. |
| Service names EC2, S3, VPC, RDS, Azure VM, Blob Storage, Virtual Network, Azure SQL Database, Compute Engine, Cloud Storage, Cloud SQL | 160–207 | The provider doc URLs in Sources were not opened this turn. |
| Smaller providers “can be cheaper” | 137 | No primary source known. |
| Free-tier structure for the lab | 442–444 | AWS: use `free-tier.html`, verified. Google: docs host, verified. Azure: the FAQ URL now opens an account-creation page; the Learn article above returned HTTP 200. Do not copy prices or quotas into the lesson. |
| Exam pin v1.35 | 382 | Contradicted by `docs/pins/kubernetes.yaml` (`1.37`, verified_date 2026-11-28). Linux Foundation pages were not fetched this turn. |
| Fictional $0.01 arithmetic and the “about 2 months” / “about 2 minutes” dialogues | 92–116, 246–256 | Labeled synthetic or hypothetical. No external source required. |

## What must change before a source round

One repair pass has to make the citations true and give the lab a decision a learner can finish without an account. Delete the v1.35 pin sentence and use the unversioned Kubernetes Deployments URL. Point NIST at the lowercase SP 800-145 PDF, and gloss that publication’s characteristics, service models, and deployment models in one sentence so “hybrid” is defined. Point the AWS lab link at `free-tier.html` and the Azure lab link at the Microsoft Learn free-services article, with the no-signup rule kept beside both. Take the EBS and Elastic IP sentence out of the undated reveal. Delete the Microsoft-provider prediction that quiz 3 already assesses. Replace the three-provider transcription with one free-offer judgment and one transfer reading, and make the checklist match that judgment. After that, a source round can check the remaining provider-doc URLs and the CNCF wording for “vendor-neutral”. Issue 2278 remains open.
