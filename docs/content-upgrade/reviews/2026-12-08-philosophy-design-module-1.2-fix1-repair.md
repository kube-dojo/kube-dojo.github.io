# Declarative vs Imperative source repair, fix round 1

This repair addresses the [round-one refusal](2026-12-08-philosophy-design-module-1.2-round1-round-record.md) under [#2278](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278). The lesson follows Kubernetes Origins and Orchestration Tradeoffs and assumes basic Bash, containers and kubectl. Its worked Deployment and ConfigMap examples teach how to compare command-first and manifest-first workflows, predict workload reconciliation and diagnose drift or competing field managers. The repair preserves those outcomes, practice and quiz. Production rollout and application tests are outside the disposable lab.

## Frozen bytes and replay

| Artifact | Before SHA-256 | After SHA-256 |
| --- | --- | --- |
| Lesson | `38149ebb9c32ab0b0fe999a4fd88476304022af941805f20f76dd256aaba9fcd` | `596c58def01d3dbabb92dcb2eb3f8995f8c5bc863c68ac9045e4dd49da622df9` |
| Seed | `083e81a044b65095981b6b6788307f5476e16afe5c59b5dcc981b7650ddc39b8` | `81c2564064c4e5ba14aed8f16dc5a3cbf767ec983de0a6bd461fd53aa60f6d22` |
| Lab proof | `b8f26f57c9b74fe520763222ebd6fbb40e52f46ca6581bf5d8edb7ab0d2935b1` | `b5a2c870315a502742af0f179235047b91eee9abab082c69cb60feda1eabb089` |

GPT-6.2 Sol (OpenAI, Codex) prepared the candidate. The revised lesson blob is `c94b8273fd0c77b0cc01b20c6e8cde24ec01b8f2`. The seed binds the parent and the packet uses the round-one verdict set at SHA-256 `d1458a73aeabede281ccc655b163c26a8e784139a916ae14d44e4451bf3d23f4`. Main's builder emitted the scratch packet at SHA-256 `b855053821f9ee60ad6d351fd8a7840a78bcce9205b3924c48d4670616752c09` with 137 claims, 29 labelled guidance entries, zero literal gaps, zero link gaps and zero waivers. The seed retains 94 upstream captures and eight Git sources. The raw-capture replay checked all 94 captures and re-derived four redaction spans using TruffleHog 3.99.0. All 65 declared guidance premises have literal external evidence that passed `validate_positive_evidence`. The author replay SHA-256 is `1c901b81e7c0dd85e633f61fe00a0d1ed5d27724685754d22c17fcec6174668d`.

The packet carries 39 claims and reopens 98. The planned batches hold 12 claims each in batches 1–8 and two in batch 9. Batch 1 owns the whole-page census because the prior set reported omissions. Its context includes affected lines 116–127, 136–147, 231–510. This is the author-side seed and packet repair. The independent source verifier will judge the reopened claims after landing.

## Round-one findings and whole-page census

| Class | Round-one finding | Repair and wider census |
| --- | --- | --- |
| Unlabelled operational guidance | Omissions 1–4 | Labelled the rollout/application check (PD12-135), ownership diagnosis (PD12-136), readiness check (PD12-088) and manifest review (PD12-137). All 29 visible advice spans have guidance rows. Exercise prompts and instructions are scoped to the lab. |
| Deployment field placement | Omission 5 | Replaced the incorrect PD12-034.P2 premise. Replicas and selector belong to the Deployment spec. P4 binds the Pod template's labels and image separately. Cross-checked the example manifest, Deployment and ReplicaSet explanation, field-selection hint and transfer answer. |
| Apply failure and diagnostic detail | PD12-027, PD12-029, PD12-106, PD12-110 | Added API authorization, REST error and v1.37 apply-conflict implementation captures. Checked the imperative trap, quiz and transfer for the same ownership distinction. Task 4 describes the example conflict and retained mode as an expectation. |
| Pod events | PD12-035, PD12-035.P1 | Split the log and event premises and added the Kubernetes scheduler-event example. Bound that example also in PD12-039, PD12-040, PD12-042, PD12-085 and PD12-113. |
| Exercise-specific output or state | PD12-069, PD12-092, PD12-115 | Bound the namespace output expectation to the v1.37 create command and name printer. Described the actual index-zero JSONPath read in the worked solution. Bound the cleanup expectation to the script and utility semantics. The hosted proof separately checks the observations. |
| kind engine binding | PD12-070, PD12-070.P2 | Added kind quick start and the Docker provider create/delete implementation. The premises distinguish provisioning and removal. Checked the setup and cleanup guard paths. |
| Docker context default | PD12-071 | Added the Docker CLI's zero-argument inspect branch and current-context precedence. |
| kind context naming | PD12-072 | Reused the kind context constructor already bound to PD12-069 and PD12-075. |
| Container identity inspection | PD12-075, PD12-115, PD12-117 | Used Docker's container-inspect response type and ID source, with the Engine's generator and hexadecimal encoding for the Setup format check. Checked both the Setup and Cleanup inspect invocations. |
| Shell utility semantics | PD12-090, PD12-102, PD12-115, PD12-117, PD12-118 | Attached POSIX grep, sleep, sed, regex, mv, rm, rmdir and option-terminator evidence across replacement, edit and cleanup. The same census found grep and tr in Setup (PD12-073 through PD12-075). |
| Unified diff direction | PD12-099 | Bound kubectl's LIVE/MERGED operand order and POSIX unified-format signs. Scoped the prediction to kubectl's default diff program. |

The author census covered synthetic checkout, creation-method, scale-drift, missing-Pod, outage diagnosis, node-loss, misspelled-name, competing-writer and transfer examples at their existing claim IDs. Scenario facts are stipulated inputs. Technical explanations in their answers and advice use upstream candidates. The two-tool premise census checked kubectl logs/events, Docker/kind, rollout/readiness, and the command combinations in each lab block against the relevant captures. PD12-085 retains the lesson blob as the target of an internal section link. Its factual premises, like every other guidance premise, replay against sources outside the lesson.

## Local evidence

The proof binds nine executable blocks and 42 learner statements. Task 1 prints the Deployment UID before reapply. Task 2 prints the existing Pod name and UID rows before deletion. Both proof blocks check their new output. The other seven block digests and all 23 state checks are unchanged. The lab-binding check passed. The hosted lab proof belongs to the final PR head and the post-merge push supplies the landing evidence.

On the revised bytes, the pipeline suite passed 166 tests, the lab harness suite passed six tests and the site-health check reported zero errors and four unrelated warnings. A Bash check confirmed the exact new Pod snapshot statement prints all three sample name/UID rows. The local module verifier passed its structural checks and flagged all 14 URL fetches because its interpreter lacks `requests`. The canonical source fetcher separately returned HTTP 200 on all 14 links in the unchanged Sources section.

## Independent editorial

Gemini 4 Neon High (Google, native AGY) reviewed the first repair pin `c660ebd3601781a5aab5b9231be28d10f41bc36b`. It returned NEEDS_CHANGES with 36/40 for the lesson, 21/25 for the lab and 29/29 guidance approvals. L3 scored 3 because learners could see the post-change UIDs only. PD12-ED-01 was the hidden Deployment UID before reapply. PD12-ED-02 was the hidden list of Pod names and UIDs before deletion. The reply SHA-256 is `c2ffedf918091c567b56b7c80f923a237ff7fa39305c0659be58473e7b99f02a`.

The second review returned APPROVE on pin `56d36ba3eb850ca63ea1876c4ac6a2a63d72dd67` with these lesson, seed and proof bytes. D1–D8 were 5, 4, 5, 4, 5, 4, 4, 5 (36/40). L1–L5 were 4, 5, 5, 4, 5 (23/25). Both visibility findings are resolved. It approved each of the 29 guidance entries with zero remaining findings. The native stream attested `gemini-4-neon-high` for `turn-kd-35-pd12fix1-ed2`, nonce `d80a56bf195744fe96980eea1f8c51e7`, completed at 03:39:57 UTC on 2026-12-08. The reply SHA-256 is `50af056e6c39cd96880c3bcc78cfe3cf6f286c31d6b55b76aa525d02de73c7e2`. The guidance record SHA-256 is `dfbac21f23a06863e3f6738f91d71ecae9b8b385ed0a1f3de6ef6f872a253130`.

Approved guidance IDs: PD12-008, PD12-023, PD12-026, PD12-032, PD12-034, PD12-035, PD12-036, PD12-037, PD12-040, PD12-041, PD12-042, PD12-043, PD12-044, PD12-045, PD12-049, PD12-050, PD12-051, PD12-052, PD12-056, PD12-062, PD12-066, PD12-070, PD12-085, PD12-088, PD12-111, PD12-113, PD12-135, PD12-136, PD12-137.
