# Source preparation and lab repair for Zero to Terminal 0.10

- Baseline on `main` at `b31f0226fff67c45e6171163bc9c089f14349dfe`: blob `04685f5f969e3c89f594908edda1cc28240ec3c8`, SHA-256 `f3165aa4b56f54cb8a0452b8533af86235dbde453f2e82f5a7f2f98db1cf0b25`.
- Repaired page: blob `74925f76d4986ee73cb31db9ad47f98a278f53ff`, SHA-256 `8058dfc0d4b274644de69c0e876c7904a712bc4ead40f43948773fafb548bdce`. This includes the fixes from review rounds 1 to 3 on PR #4227 and from the final editorial call.
- The last content commits on the page are Codex Terra (OpenAI family) work from #3794 and #3821. This repair is by `claude-opus-5-5` (Anthropic family). Editorial calls are selected outside both families.
- The [baseline review](2026-12-05-zero-to-terminal-module-0.10-editorial-baseline.md) records the independent editorial diagnosis on `main` bytes. The [final editorial record](2026-12-05-zero-to-terminal-module-0.10-editorial-final.md) records the call at the approved head. This repair follows the approved repair-first order: one scoped PR repairs the page, proves its lab and freezes the canonical seed. The full source round runs after this PR lands.

## Findings and effects on the outcomes

| Finding | Disposition and learning outcome |
| --- | --- |
| ED1-M1. "Kubernetes v1.35 is the exam-pinned target" contradicts `docs/pins/kubernetes.yaml` (1.37), and Sources cited the v1.35 Deployments page. | Fixed. The sentence is cut; this page has no version-dependent command. The Deployment claim cites the unversioned Kubernetes page. No outcome depends on the cut sentence. |
| ED1-M2. The NIST PDF link returns 404 with the capitalized `Legacy` path. | Fixed. The capture tool cannot decode the PDF, so the page cites the NIST publication page and the NIST glossary entries, each of which quotes SP 800-145 directly. |
| ED1-M3. The AWS Free Tier link redirects to the billing guide's root page. | Fixed. The exercise and snapshot link `free-tier.html`, captured on 2026-12-05. |
| ED1-M4. The Azure FAQ link now opens an account-creation offer. | Fixed. The exercise and snapshot link the Microsoft Learn free-account article, which a learner can read without signing up. |
| ED1-M5. "Hybrid" was used without a definition. | Fixed. The NIST paragraph defines all four deployment models, and "When This Doesn't Apply" restates hybrid in plain words. |
| ED1-M6. The Microsoft-estate prediction duplicated quiz 3. | Fixed. The prediction and its reveal are cut. Quiz 3 keeps the decision, in vendor-neutral terms after review round 1. The Compare outcome keeps its assessment. |
| ED1-M7. The EBS and Elastic IP billing rule sat undated in a provider-neutral reveal. | Fixed. The reveal keeps the durable point (stopped VMs can leave charges) and points to a new snapshot row. That row records stopped-VM billing for all three providers, each linked to the provider's own page. |
| ED1-M8. The lab was a three-column transcription and scored 13/25. | Fixed. The exercise is now a decision under a labelled hypothetical: can a free offer cover a two-week demo, what can still cost money, and are the pages enough evidence to choose? Steps go from one page, to three pages with machine-type and region limits, to the decision. Two tiered hints and a model answer support the decision, a transfer step applies the reading to an object storage pricing page, and the checklist matches each step. `nano` stays for a person at a terminal. |
| ED1-M9. NIST characteristic names were shortened, and the service and deployment models were missing. | Fixed. The paragraph uses the publication's names and adds plain definitions of IaaS, PaaS and SaaS and the four deployment models. This strengthens the Explain outcome. |
| ED1-N1. "(unguided)" on a checkpoint that has a reveal. | Fixed. Dropped. |
| ED1-N2. Service names had no date. | Fixed. One dated provider snapshot holds the product names, the stopped-VM billing rules, the object storage pricing pages and the new-account offers. The four category blocks keep the concept and the analogy. Outside the snapshot, the page names the three providers as peers and the exercise names the three documentation pages it links. |
| ED1-N3. "Can be cheaper" about named smaller providers had no source. | Fixed. The named providers and the market comparison are cut. The evaluation criteria now apply to any provider, large or small. |
| ED1-N4. The track map named later topics before they are taught. | Fixed. The map ends at Module 0.11 with the next track's name. The prose names Cloud Native 101 and Kubernetes Basics. |
| ED1-N5. The AWS shared-responsibility link redirects. | Fixed. Sources cite the page that responds. |
| ED1-N6. The Google Cloud links redirect to the docs host. | Fixed. Every Google Cloud link uses `docs.cloud.google.com`. |
| ED1-N7. The checkpoint had no networking or database item. | Fixed. Items 5 (networking) and 6 (database) and their reveal lines are added. The Map outcome now practises all four core categories before the quiz. |
| Outcome map gap. The Diagnose outcome had no practice before quiz 5. | Fixed. A new prediction asks what Kubernetes does when a server fails and the remaining nodes are full. The reveal explains that a replacement stays unscheduled until capacity appears. |
| Repairer reading R1. Kubernetes history said "containerized workloads", "vendor-neutral", and that the name fits a ship-wheel logo. None of the three matched a source. | Fixed. The wording now follows kubernetes.io and the CNCF journey report: Google open-sourced it in 2014, building on production experience, and it became CNCF's first hosted project in 2016. The logo clause is cut. |
| Repairer reading R2. Free-tier terms and service names appeared as curriculum voice, against the durable-content rule. | Fixed. Moved into the dated snapshot. The notes template is provider-neutral. |
| Repairer reading R3 (omission census). Four statements no source supports: "one of the most repeated phrases", "the common joke says", "humans are poor schedulers", and "operators often move between layers". | Fixed. The first two became neutral framing. The scheduling opinion was replaced by what the scheduler and controllers do. The operator-habit statement became an instruction. |

### Review round 1

The review of record on PR #4227 is task `turn-kd-27-ztt10fix-r1`, `gpt-6.2-sol` (OpenAI, Codex) at head `e048c73c81a8897076470aab6b9848f8290d6f9b`. It returned `CHANGES_REQUESTED` with seven P2 findings and was recorded on the PR. It confirmed the NIST paragraphs, the stopped-VM row, the Kubernetes history and the capacity reveal against their retained captures. It also confirmed the proof binding, the negative control and the packet hash.

| Finding | Disposition and learning outcome |
| --- | --- |
| F1. After a failed setup, the template block could overwrite a `cloud-notes.txt` in `HOME`. | Fixed. The template runs only after `test ! -e cloud-notes.txt` succeeds, and the setup note says to rerun the whole block with a new name and check `pwd`. A replay pasted both blocks into one Bash shell with the workspace already present and an existing `HOME/cloud-notes.txt`. At the round-1 head the notes were overwritten; at the fix head they were kept. |
| F2. Step 2 said time-limited offers start at sign-up, and the model answer treated the end of a free plan as billing. | Fixed. A time-limited offer starts at the event the page names: creating the account, or activating the service for AWS short-term trials. Learners also record whether an account closes, stops its resources or moves to paid prices when the offer ends. The model answer separates a closed or stopped free account from paid billing, as the AWS and Google Cloud pages state. |
| F3. Product names and an identity-service integration remained in undated prose (mapping practice, quiz 3, transfer link). | Fixed. The mapping practice reads names from the snapshot and checks them against its Job column. Quiz 3 asks about one vendor's identity system in neutral terms. The transfer step uses a new snapshot row of object storage pricing pages for all three providers. Map and Compare keep their practice and assessment. |
| F4. The weekend-scaling reveal and the reversible-or-sticky framework were outside every claim. | Fixed. Z10-089 covers the scaling reveal, with the EC2 Auto Scaling scaling methods and the Kubernetes workload autoscaling page as candidates. The framework now asks learners to list what a move would change and classify the choice by the answer, so it makes no causal claim to verify. |
| F5. The census categories summed to 359, not the stated 368. | Fixed. Nine heading fragments were counted in the structure row of the final run but not in the recorded table. The census below was recomputed at the fix head, and its categories sum to the uncovered total. |
| F6. The Azure SQL Database link relied on a redirect to the captured documentation view. | Fixed. The snapshot links the captured final URL with `?view=azuresql`. |
| F7. The opening defined any cloud service as rented, which excludes self-operated private clouds. | Fixed. The opening and the Explain outcome scope renting to public cloud and point ahead to private and hybrid clouds. |

### Review round 2

Round 2 is task `turn-kd-27-ztt10fix-r2`, `gpt-6.2-sol`, at head `c73ca93c549a5dcec11822d435ea88c1472306c7`. It found F1, F3, F5, F6 and F7 resolved and returned `CHANGES_REQUESTED`, which was recorded on the PR, with four P2 findings.

| Finding | Disposition and learning outcome |
| --- | --- |
| F2 (open). The paid-plan answer ignored remaining credits, which AWS applies before paid prices. | Fixed. On a paid account, only usage that free allowances and remaining credits do not cover is charged at pay-as-you-go prices. Z10-083 quotes the new answer. |
| F4 (open). The weekend-scaling reveal asserted load-balancer, network and database bottlenecks and latency checks that its candidates do not cover. | Fixed. The prompt asks for one resource and a scale-down signal. The reveal now says only what the autoscaling pages state: scale out with more copies or machines, scale on a schedule or measured CPU or memory use, and decide to scale back down on measurements rather than on the clock. Z10-089 quotes it. The bottleneck point is cut; quiz 2 and the cost section keep the measure-first habit. |
| F8. The mapping practice allowed snapshot rows without a category answer. | Fixed. Learners pick from the first four rows, whose Job column names compute, storage, networking or database. |
| F9. Quiz 3 still asserted that reusing identity systems reduces friction, with no claim. | Fixed. The answer asks learners to check identity compatibility and compare the administration work, then weigh other requirements. The answer now makes no factual claim. |

### Review round 3

Round 3 is task `turn-kd-27-ztt10fix-r3`, `grok-4.7-high` (xAI, Cursor), at head `bf1a6f943166299d3849a8270a23c296eb1c40be`. The resolver selected Gemini Neon, which this turn's routing ruling skips, so Grok was the next eligible seat. It found F1 to F3 and F5 to F9 resolved. It returned `CHANGES_REQUESTED`, recorded on the PR, because F4 was still open.

| Finding | Disposition and learning outcome |
| --- | --- |
| F4 (open). The reveal's last sentence, that a schedule can add capacity when traffic does not arrive or remove it while users wait, is not in Z10-089's captures. | Fixed. That sentence is cut. The reveal now ends with what the node-autoscaling page states: utilization-based autoscaling creates copies in response to load and removes them once the load decreases, so falling utilization is the signal to scale back down. Z10-089 quotes the new text. Compare keeps the prediction and its scale-down signal. |

### Final editorial call

After the round-4 APPROVE at `9086f7b477fb4e173fdcc714d18b47d1ab3c1ee6`, the final-revision editorial call (task `turn-kd-27-ztt10fix-ed2`, `grok-4.7-high`) read the same head. It found all sixteen baseline findings resolved and scored module 33/40 and lab 21/25, both meeting the numeric bars. It returned `NEEDS_CHANGES` with one material finding.

| Finding | Disposition and learning outcome |
| --- | --- |
| ED2-M1. The snapshot labelled the Azure and Google Cloud credits as USD, which their captures do not say. | Fixed. The Azure cell reads "\$200 credit in the account's billing currency" and the Google Cloud cell "a \$300 Welcome credit", as captured; the AWS cell keeps "USD 100". Both dollar signs are escaped because the site renders inline math. Z10-042 quotes the new row. The exercise's comparison with the snapshot now uses the captured currency wording. |

### Material cuts and their effect on the stated outcomes

| Cut | Outcome effect |
| --- | --- |
| Exam-pin sentence and v1.35 Sources link | None. No outcome or command depended on them. |
| Microsoft-estate prediction and reveal | Compare stays assessed by quiz 3 and quiz 6. |
| Named smaller providers and "can be cheaper" | Compare keeps the provider evaluation criteria. |
| "Vendor-neutral", ship-wheel logo, "Check the version on a real cluster" | None. These were unsourced trivia. |
| Track map beyond Module 0.11 | None. It was navigation. The next-track prose remains. |
| Three-provider transcription template | Map is still practised by the checkpoint and the snapshot mapping test. The lab now practises a Compare decision and a transfer reading. |
| Opinions found by the census (R3) | None. Each was replaced by sourced or instructional text. |
| Round 1: product-named mapping examples, the identity-service detail in quiz 3, the reversible-or-sticky examples, and the in-prose pricing link | Map keeps its practice through the snapshot. Compare keeps quiz 3, the framework and the transfer step. |
| Round 2: the bottleneck examples in the weekend-scaling reveal and the asserted identity benefit in quiz 3 | Compare keeps the scaling prediction with a sourced scale-down signal, and quiz 3 keeps the provider-fit decision as a check learners perform. |

The page grew from 7,361 to 8,396 words by `wc -w`. The additions are the NIST service and deployment models, the dated snapshot, two checkpoint items, the Kubernetes capacity prediction and the decision-based exercise with hints. The time estimate stays at 80–100 minutes.

## Lab proof

### Lab diagnosis on main

`scripts/labs/lab_proof.py inventory` on the baseline bytes found three fenced blocks in `## Hands-On Exercise` and two Bash statements.

| Block | Line | Language | Decision and expected observation |
| --- | ---: | --- | --- |
| 1 | 461 | bash | One `&&` chain. `cd ~`, create `kubedojo-cloud-notes`, enter it, print the working directory, list the empty directory and open `nano cloud-notes.txt`. The chain ends in an interactive editor, which the harness cannot run with stdin closed. The workspace steps can run offline. |
| 2 | 472 | text | Notes template to type into the editor. Not a command. |
| 3 | 500 | bash | `cat cloud-notes.txt`. It needs the file that block 1's editor session saves, so it cannot pass while block 1 is skipped. |

Steps 1 and 2 read live provider pages in a browser. They need no account but they do need the live pages, so a machine cannot check what a learner records there. The editorial reviewer ran the line-461 chain with a temporary `HOME` and stdin closed: `nano` printed "Standard input is not a terminal" and the chain exited 1, and `cat` then failed with "No such file or directory".

### Repaired exercise

The [proof](../../../scripts/labs/proofs/ztt-0.10-what-is-the-cloud.json) binds the repaired page at SHA-256 `8058dfc0d4b274644de69c0e876c7904a712bc4ead40f43948773fafb548bdce`. Its own SHA-256 is `cc9f406b05f85543ae68516f2d20f705521cff734007781ea64a8f7a2853ab41`. The proof covers four blocks: three are required and one is skipped with a reason.

| Block | Line | Decision and checks |
| --- | ---: | --- |
| 1 | 426 | Required. The workspace chain without the editor. `verify`: the working directory is `kubedojo-cloud-notes` and it holds only `.` and `..`. `expect_output`: the `pwd` path and the two entries. |
| 2 | 436 | Required. `test ! -e cloud-notes.txt` guards the quoted here-document, which writes the 27-line template only when no notes file exists. `verify`: the file exists, its first and last lines match the template, and it has 27 lines. |
| 3 | 470 | Skip. "The GNU nano session needs a terminal. Block 2 writes the template, and the entries a learner types from the provider pages cannot be scripted." |
| 4 | 512 | Required. `cat cloud-notes.txt`. `expect_output`: the template head and its last line. |

A local run of the shared harness, in a scratch `HOME` with bash 5.3.9, passed all three statements. In a negative control, `kubedojo-cloud-notes` already existed. The proof failed at block 1, page line 426, with exit 1, and blocks 2 and 4 were reported as not run. The F1 replay above covers the learner who pastes the template after that failure. The PR's **Lab proofs on kind** job is the hosted execution evidence. Its run ID, with the page and proof SHA-256 from the run summary, is recorded on the pull request.

Not executed: Steps 2 to 5 read live provider pages and record a learner's own judgment, so a machine cannot check them. The exercise creates no account, credential, CLI login or paid resource anywhere.

## Candidate-source coverage

The [canonical seed](../../citation-seeds/prerequisites-zero-to-terminal-module-0.10-what-is-the-cloud.json) replaces the schema-2 seed of 11 claims, which described an older page. It has SHA-256 `41b56848ac3da3b1d48f9892e378e51f2252b82d64d2a0b64404c31244530ea3`. It binds 87 claims and 86 sources: 16 Git objects and 70 retained raw upstream captures, all fetched on 2026-12-05. TruffleHog 3.99.0, the Fleet-pinned scanner, made no redaction. The capture hosts are csrc.nist.gov (13), kubernetes.io (12), docs.aws.amazon.com (12), learn.microsoft.com (8), cloud.google.com (6), aws.amazon.com (4), docs.cloud.google.com (4), manpages.debian.org (4), opentelemetry.io (2), www.cncf.io (2), azure.microsoft.com (2) and www.nano-editor.org (1). The first source round is planned for 8 batches: seven of 12 claims and one of 3.

`build_source_receipt packet` from this branch, whose builder is identical to MAIN's, exits 0 on the seed with no `candidate_coverage_gap`. The scratch packet has SHA-256 `45f207a0132843f53b55c17b1038ade759108b2c0c41f9c54da7861201c9b2ff`. No coverage waiver is needed.

### Literal table

The claims state no checked code literal. The page has no `--` option, no field path or JSON key pair, and no `kubectl`, `kind` or `bash` command. Its inline code (`&&`, `test ! -e`, `mkdir`, `pwd`, `ls -a`, `nano`, `cloud-notes.txt`, `NOTES`) is outside the literal classes, and the lab proof executes the commands.

### Link table

All four fragment-only links (`#when-this-doesnt-apply` in Z10-015, `#provider-snapshot-as-of-december-2026` in Z10-018, Z10-029 and Z10-085) stay on the page. Those claims also name the page itself as a candidate. The Sources list is outside every claim span. Where the page links a final URL after a redirect, the check matches it against the capture's recorded final URL.

| Claim | Cited link | Candidate it identifies |
| --- | --- | --- |
| Z10-004 | `/prerequisites/zero-to-terminal/module-0.9-software-and-packages/` | `src/content/docs/prerequisites/zero-to-terminal/module-0.9-software-and-packages.md` |
| Z10-004 | `/prerequisites/zero-to-terminal/module-0.1-what-is-a-computer/` | `src/content/docs/prerequisites/zero-to-terminal/module-0.1-what-is-a-computer.md` |
| Z10-037 | `https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/concepts.html` | same URL |
| Z10-037 | `https://learn.microsoft.com/en-us/azure/virtual-machines/overview` | same URL |
| Z10-037 | `https://docs.cloud.google.com/compute/docs/instances` | `https://cloud.google.com/compute/docs/instances` (captured; the page links its final URL) |
| Z10-038 | `https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html` | same URL |
| Z10-038 | `https://learn.microsoft.com/en-us/azure/storage/blobs/storage-blobs-overview` | same URL |
| Z10-038 | `https://docs.cloud.google.com/storage/docs/introduction` | `https://cloud.google.com/storage/docs/introduction` (captured; the page links its final URL) |
| Z10-039 | `https://docs.aws.amazon.com/vpc/latest/userguide/what-is-amazon-vpc.html` | same URL |
| Z10-039 | `https://learn.microsoft.com/en-us/azure/virtual-network/virtual-networks-overview` | same URL |
| Z10-039 | `https://docs.cloud.google.com/vpc/docs/overview` | `https://cloud.google.com/vpc/docs/overview` (captured; the page links its final URL) |
| Z10-040 | `https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/Welcome.html` | same URL |
| Z10-040 | `https://learn.microsoft.com/en-us/azure/azure-sql/database/sql-database-paas-overview?view=azuresql` | `https://learn.microsoft.com/en-us/azure/azure-sql/database/sql-database-paas-overview` (captured; the page links its final URL) |
| Z10-040 | `https://docs.cloud.google.com/sql/docs/introduction` | `https://cloud.google.com/sql/docs/introduction` (captured; the page links its final URL) |
| Z10-041 | `https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/how-ec2-instance-stop-start-works.html` | same URL |
| Z10-041 | `https://learn.microsoft.com/en-us/azure/virtual-machines/states-billing` | same URL |
| Z10-041 | `https://docs.cloud.google.com/compute/docs/instances/stop-start-instance` | same URL |
| Z10-042 | `https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier.html` | same URL |
| Z10-042 | `https://learn.microsoft.com/en-us/azure/cost-management-billing/manage/create-free-services` | same URL |
| Z10-042 | `https://docs.cloud.google.com/free/docs/free-cloud-features` | same URL |
| Z10-080 | `https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier.html` | same URL |
| Z10-082 | `https://docs.cloud.google.com/free/docs/free-cloud-features` | same URL |
| Z10-082 | `https://learn.microsoft.com/en-us/azure/cost-management-billing/manage/create-free-services` | same URL |
| Z10-086 | `../module-0.11-your-first-server/` | `src/content/docs/prerequisites/zero-to-terminal/module-0.11-your-first-server.md` |
| Z10-088 | `https://aws.amazon.com/s3/pricing/` | same URL |
| Z10-088 | `https://azure.microsoft.com/en-us/pricing/details/storage/blobs/` | same URL |
| Z10-088 | `https://cloud.google.com/storage/pricing` | `https://docs.cloud.google.com/storage/pricing` (captured; the page links its final URL) |

Site-about-itself claims: Z10-001 to Z10-003 (title, slug, sidebar order, complexity and time) and the arithmetic in Z10-021 and Z10-047 cite the page itself; the verifier judges whether that citation is enough. Z10-002 also cites the neighbouring pages' orders, and Z10-078 and Z10-085 cite the lab proof.

## Omission census

The final page was read line by line, every character outside code fences included. A script then split each prose line into sentences and listed each fenced line whole, giving 590 pieces at the final bytes. 224 lie inside a claim quote. Each of the other 366 was given a non-claim category, and each category was checked by reading the pieces again. The rows below sum to 366.

| Category | Pieces |
| --- | ---: |
| Structure: frontmatter key, heading, table rule, reveal wrapper or list number | 93 |
| Learner instruction or advice that asserts no behavior | 62 |
| Analogy or metaphor, including the kitchen blocks | 46 |
| Prediction prompt, checkpoint item or quiz question | 35 |
| Lab command or template text, executed by the lab proof | 29 |
| Assessment answer that applies categories the page teaches | 25 |
| Labelled synthetic dialogue | 17 |
| Sources list, track map label or navigation | 16 |
| Framing or transition with no factual content | 12 |
| Labelled hypothetical scenario or fictional rate | 12 |
| Common Mistakes cause or fix | 6 |
| Success criterion | 6 |
| Learning outcome | 4 |
| Dated snapshot label or table header | 3 |

The first census pass found 19 material statements outside every claim. Four were cut or reworded (R3 above). Fourteen claims were extended to cover a statement in the same paragraph: Z10-001, 018, 025, 027, 032, 053, 057, 059, 060, 063, 064, 072, 075 and 083. Z10-087 was added for the paragraph on manual placement. Review round 1 found two more (F4). Z10-089 now covers the weekend-scaling reveal, and the reversible-or-sticky framework became a question to answer. The same round removed Z10-043 and Z10-074 when the product-named mapping examples and the identity-service detail became instructions and vendor-neutral reasoning, and added Z10-088 for the pricing row. Round 2 requoted Z10-083 and Z10-089 to the corrected text, round 3 requoted Z10-089 again, and the ED2-M1 fix requoted Z10-042. Every material statement on the page now lies inside a claim. The verifier's batch-1 census remains the independent check.

## Ukrainian mirror

`src/content/docs/uk/prerequisites/zero-to-terminal/module-0.10-what-is-the-cloud.md` is now stale against this page. The Ukrainian lane owns its update; this PR does not edit it.
