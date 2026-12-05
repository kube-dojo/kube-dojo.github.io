# Source preparation and lab repair for Zero to Terminal 0.10

- Baseline on `main` at `b31f0226fff67c45e6171163bc9c089f14349dfe`: blob `04685f5f969e3c89f594908edda1cc28240ec3c8`, SHA-256 `f3165aa4b56f54cb8a0452b8533af86235dbde453f2e82f5a7f2f98db1cf0b25`.
- Repaired page: blob `b5cb72c4744d139934452bccd19c0b94c0ecd0cf`, SHA-256 `0b78e558d4c9adfe75922805cc3e945aa11ac311ce5e307ab2b09ee0778c77a8`.
- The last content commits on the page are Codex Terra (OpenAI family) work from #3794 and #3821. This repair is by `claude-opus-5-5` (Anthropic family). Editorial calls are selected outside both families.
- The [baseline review](2026-12-05-zero-to-terminal-module-0.10-editorial-baseline.md) records the independent editorial diagnosis on `main` bytes. This repair follows the approved repair-first order: one scoped PR repairs the page, proves its lab and freezes the canonical seed. The full source round runs after this PR lands.

## Findings and effects on the outcomes

| Finding | Disposition and learning outcome |
| --- | --- |
| ED1-M1. "Kubernetes v1.35 is the exam-pinned target" contradicts `docs/pins/kubernetes.yaml` (1.37), and Sources cited the v1.35 Deployments page. | Fixed. The sentence is cut; this page has no version-dependent command. The Deployment claim cites the unversioned Kubernetes page. No outcome depends on the cut sentence. |
| ED1-M2. The NIST PDF link returns 404 with the capitalized `Legacy` path. | Fixed. The capture tool cannot decode the PDF, so the page cites the NIST publication page and the NIST glossary entries, each of which quotes SP 800-145 directly. |
| ED1-M3. The AWS Free Tier link redirects to the billing guide's root page. | Fixed. The exercise and snapshot link `free-tier.html`, captured on 2026-12-05. |
| ED1-M4. The Azure FAQ link now opens an account-creation offer. | Fixed. The exercise and snapshot link the Microsoft Learn free-account article, which a learner can read without signing up. |
| ED1-M5. "Hybrid" was used without a definition. | Fixed. The NIST paragraph defines all four deployment models, and "When This Doesn't Apply" restates hybrid in plain words. |
| ED1-M6. The Microsoft-estate prediction duplicated quiz 3. | Fixed. The prediction and its reveal are cut. Quiz 3 keeps the decision and now names the shared identity service. The Compare outcome keeps its assessment. |
| ED1-M7. The EBS and Elastic IP billing rule sat undated in a provider-neutral reveal. | Fixed. The reveal keeps the durable point (stopped VMs can leave charges) and points to a new snapshot row. That row records stopped-VM billing for all three providers, each linked to the provider's own page. |
| ED1-M8. The lab was a three-column transcription and scored 13/25. | Fixed. The exercise is now a decision under a labelled hypothetical: can a free offer cover a two-week demo, what can still cost money, and are the pages enough evidence to choose? Steps go from one page, to three pages with machine-type and region limits, to the decision. Two tiered hints and a model answer support the decision, a transfer step applies the reading to an object storage pricing page, and the checklist matches each step. `nano` stays for a person at a terminal. |
| ED1-M9. NIST characteristic names were shortened, and the service and deployment models were missing. | Fixed. The paragraph uses the publication's names and adds plain definitions of IaaS, PaaS and SaaS and the four deployment models. This strengthens the Explain outcome. |
| ED1-N1. "(unguided)" on a checkpoint that has a reveal. | Fixed. Dropped. |
| ED1-N2. Service names had no date. | Fixed. One dated provider snapshot holds every service name, the stopped-VM billing rules and the new-account offers. The four category blocks keep the concept and the analogy. |
| ED1-N3. "Can be cheaper" about named smaller providers had no source. | Fixed. The named providers and the market comparison are cut. The evaluation criteria now apply to any provider, large or small. |
| ED1-N4. The track map named later topics before they are taught. | Fixed. The map ends at Module 0.11 with the next track's name. The prose names Cloud Native 101 and Kubernetes Basics. |
| ED1-N5. The AWS shared-responsibility link redirects. | Fixed. Sources cite the page that responds. |
| ED1-N6. The Google Cloud links redirect to the docs host. | Fixed. Every Google Cloud link uses `docs.cloud.google.com`. |
| ED1-N7. The checkpoint had no networking or database item. | Fixed. Items 5 (networking) and 6 (database) and their reveal lines are added. The Map outcome now practises all four core categories before the quiz. |
| Outcome map gap. The Diagnose outcome had no practice before quiz 5. | Fixed. A new prediction asks what Kubernetes does when a server fails and the remaining nodes are full. The reveal explains that a replacement stays unscheduled until capacity appears. |
| Repairer reading R1. Kubernetes history said "containerized workloads", "vendor-neutral", and that the name fits a ship-wheel logo. None of the three matched a source. | Fixed. The wording now follows kubernetes.io and the CNCF journey report: Google open-sourced it in 2014, building on production experience, and it became CNCF's first hosted project in 2016. The logo clause is cut. |
| Repairer reading R2. Free-tier terms and service names appeared as curriculum voice, against the durable-content rule. | Fixed. Moved into the dated snapshot. The notes template is provider-neutral. |
| Repairer reading R3 (omission census). Four statements no source supports: "one of the most repeated phrases", "the common joke says", "humans are poor schedulers", and "operators often move between layers". | Fixed. The first two became neutral framing. The scheduling opinion was replaced by what the scheduler and controllers do. The operator-habit statement became an instruction. |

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

The page grew from 7,361 to 8,178 words by `wc -w`. The additions are the NIST service and deployment models, the dated snapshot, two checkpoint items, the Kubernetes capacity prediction and the decision-based exercise with hints. The time estimate stays at 80–100 minutes.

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

The [proof](../../../scripts/labs/proofs/ztt-0.10-what-is-the-cloud.json) binds the repaired page at SHA-256 `0b78e558d4c9adfe75922805cc3e945aa11ac311ce5e307ab2b09ee0778c77a8`. Its own SHA-256 is `6b16a2f85b0ebd95291c7a81f4fef3712ce59753e84cdf4df50aa7a61ecc09a2`. The proof covers four blocks: three are required and one is skipped with a reason.

| Block | Line | Decision and checks |
| --- | ---: | --- |
| 1 | 425 | Required. The workspace chain without the editor. `verify`: the working directory is `kubedojo-cloud-notes` and it holds only `.` and `..`. `expect_output`: the `pwd` path and the two entries. |
| 2 | 435 | Required. The quoted here-document writes the 27-line template. `verify`: the file exists, its first and last lines match the template, and it has 27 lines. |
| 3 | 469 | Skip. "The GNU nano session needs a terminal. Block 2 writes the template, and the entries a learner types from the provider pages cannot be scripted." |
| 4 | 511 | Required. `cat cloud-notes.txt`. `expect_output`: the template head and its last line. |

A local run of the shared harness, in a scratch `HOME` with bash 5.3.9, passed all three statements. A negative control first created `kubedojo-cloud-notes`. The proof then failed at block 1, page line 425, with exit 1, and blocks 2 and 4 were reported as not run. The PR's **Lab proofs on kind** job is the hosted execution evidence; its run ID is recorded on the pull request.

Not executed: Steps 2 to 5 read live provider pages and record a learner's own judgment, so a machine cannot check them. The exercise creates no account, credential, CLI login or paid resource anywhere.

## Candidate-source coverage

The [canonical seed](../../citation-seeds/prerequisites-zero-to-terminal-module-0.10-what-is-the-cloud.json) replaces the schema-2 seed of 11 claims, which described an older page. It has SHA-256 `5411207b01d75798e5fe5af2a0861f742e4dc206942d34f400b0232b2c612a22`. It binds 87 claims and 82 sources: 16 Git objects and 66 retained raw upstream captures, all fetched on 2026-12-05. TruffleHog 3.99.0, the Fleet-pinned scanner, made no redaction. The capture hosts are csrc.nist.gov (13), kubernetes.io (11), docs.aws.amazon.com (11), learn.microsoft.com (8), cloud.google.com (6), aws.amazon.com (4), manpages.debian.org (4), docs.cloud.google.com (3), opentelemetry.io (2), www.cncf.io (2), azure.microsoft.com (1) and www.nano-editor.org (1). The first source round is planned for 8 batches: seven of 12 claims and one of 3.

`build_source_receipt packet` from this branch, which equals MAIN's builder, exits 0 on the seed with no `candidate_coverage_gap`. The scratch packet has SHA-256 `adae8672ed7405ddacecb26f2929e679b2175549e88722df70ac743c8280da79`. No coverage waiver is needed.

### Literal table

The claims state no checked code literal. The page has no `--` option, no field path or JSON key pair, and no `kubectl`, `kind` or `bash` command. Its inline code (`&&`, `mkdir`, `pwd`, `ls -a`, `nano`, `cloud-notes.txt`, `NOTES`) is outside the literal classes, and the lab proof executes the commands.

### Link table

All four fragment-only links (`#when-this-doesnt-apply` in Z10-015, `#provider-snapshot-as-of-december-2026` in Z10-018, Z10-029 and Z10-085) stay on the page; those claims also name the page itself as a candidate. The Sources list is outside every claim span.

| Claim | Cited link | Candidate it identifies |
| --- | --- | --- |
| Z10-004 | `/prerequisites/zero-to-terminal/module-0.9-software-and-packages/` | `src/content/docs/prerequisites/zero-to-terminal/module-0.9-software-and-packages.md` |
| Z10-004 | `/prerequisites/zero-to-terminal/module-0.1-what-is-a-computer/` | `src/content/docs/prerequisites/zero-to-terminal/module-0.1-what-is-a-computer.md` |
| Z10-037 | `https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/concepts.html` | same URL |
| Z10-037 | `https://learn.microsoft.com/en-us/azure/virtual-machines/overview` | same URL |
| Z10-037 | `https://docs.cloud.google.com/compute/docs/instances` | `https://cloud.google.com/compute/docs/instances`, final URL |
| Z10-038 | `https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html` | same URL |
| Z10-038 | `https://learn.microsoft.com/en-us/azure/storage/blobs/storage-blobs-overview` | same URL |
| Z10-038 | `https://docs.cloud.google.com/storage/docs/introduction` | `https://cloud.google.com/storage/docs/introduction`, final URL |
| Z10-039 | `https://docs.aws.amazon.com/vpc/latest/userguide/what-is-amazon-vpc.html` | same URL |
| Z10-039 | `https://learn.microsoft.com/en-us/azure/virtual-network/virtual-networks-overview` | same URL |
| Z10-039 | `https://docs.cloud.google.com/vpc/docs/overview` | `https://cloud.google.com/vpc/docs/overview`, final URL |
| Z10-040 | `https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/Welcome.html` | same URL |
| Z10-040 | `https://learn.microsoft.com/en-us/azure/azure-sql/database/sql-database-paas-overview` | same URL |
| Z10-040 | `https://docs.cloud.google.com/sql/docs/introduction` | `https://cloud.google.com/sql/docs/introduction`, final URL |
| Z10-041 | `https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/how-ec2-instance-stop-start-works.html` | same URL |
| Z10-041 | `https://learn.microsoft.com/en-us/azure/virtual-machines/states-billing` | same URL |
| Z10-041 | `https://docs.cloud.google.com/compute/docs/instances/stop-start-instance` | same URL |
| Z10-042 | `https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier.html` | same URL |
| Z10-042 | `https://learn.microsoft.com/en-us/azure/cost-management-billing/manage/create-free-services` | same URL |
| Z10-042 | `https://docs.cloud.google.com/free/docs/free-cloud-features` | same URL |
| Z10-080 | `https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier.html` | same URL |
| Z10-082 | `https://docs.cloud.google.com/free/docs/free-cloud-features` | same URL |
| Z10-082 | `https://learn.microsoft.com/en-us/azure/cost-management-billing/manage/create-free-services` | same URL |
| Z10-084 | `https://aws.amazon.com/s3/pricing/` | same URL |
| Z10-086 | `../module-0.11-your-first-server/` | `src/content/docs/prerequisites/zero-to-terminal/module-0.11-your-first-server.md` |

Site-about-itself claims: Z10-001 to Z10-003 (title, slug, sidebar order, complexity and time) and the arithmetic in Z10-021 and Z10-047 cite the page itself; the verifier judges whether that citation is enough. Z10-002 also cites the neighbouring pages' orders, and Z10-078 and Z10-085 cite the lab proof.

## Omission census

The final page was read line by line, every character outside code fences included. A script then split each prose line into sentences and listed each fenced line whole, giving 585 pieces. 217 lie inside a claim quote. Each of the other 368 was given a non-claim category, and each category was checked by reading the pieces again.

| Category | Pieces |
| --- | ---: |
| Structure: frontmatter key, heading, table rule, reveal wrapper or list number | 84 |
| Learner instruction or advice that asserts no behavior | 62 |
| Analogy or metaphor, including the kitchen blocks | 46 |
| Prediction prompt, checkpoint item or quiz question | 35 |
| Lab command or template text, executed by the lab proof | 29 |
| Assessment answer that applies categories the page teaches | 28 |
| Labelled synthetic dialogue | 17 |
| Sources list, track map label or navigation | 15 |
| Framing or transition with no factual content | 12 |
| Labelled hypothetical scenario or fictional rate | 12 |
| Common Mistakes cause or fix | 6 |
| Success criterion | 6 |
| Learning outcome | 4 |
| Dated snapshot label or table header | 3 |

The first census pass found 19 material statements outside every claim. Four were cut or reworded (R3 above). Fourteen claims were extended to cover a statement in the same paragraph: Z10-001, 018, 025, 027, 032, 053, 057, 059, 060, 063, 064, 072, 075 and 083. Z10-087 was added for the paragraph on manual placement. Every material statement on the final page now lies inside a claim. The verifier's batch-1 census remains the independent check.

## Ukrainian mirror

`src/content/docs/uk/prerequisites/zero-to-terminal/module-0.10-what-is-the-cloud.md` is now stale against this page. The Ukrainian lane owns its update; this PR does not edit it.
