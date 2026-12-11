# Modern DevOps hub candidate

The candidate brings the Modern DevOps hub back in line with its six module headers. It is held: the hub on main is accepted, so this pull request is not landed here. Landing waits on a reviewed pending rebind record.

Refs #2278, #4099

## Census

Every factual hub statement was compared with the module title and header on the branch. Those module blobs are unchanged on origin/main `ea2988f2371834d14e5002abe8d4a3ba4a15337f`. The Module 1.3 row and every statement about Module 1.3 are untouched. No Module 1.3 residual.

| ID | Statement | Source read | Disposition |
| --- | --- | --- | --- |
| MDH001 | Title "Modern DevOps" | Prerequisites index section name | Kept |
| MDH002 | Six module names in the opening sentence | The six module title lines | Restated. Round 3 refused "This section connects infrastructure, delivery, observation, platform, and security practices." The lead kept an opening sentence and required the modules' own names. Round 5 supported it. |
| MDH003 | "It is for learners who have begun working with Git and Kubernetes." | Module 1.1 and 1.2 prerequisites | Narrowed. Round 2 refused "and want to explore how those practices fit together." That clause is gone. |
| MDH004 | Start with basic command-line skills, Git Basics, and Kubernetes Basics, including YAML for Kubernetes | Module 1.1 prerequisites line | Changed. The old line said "command-line and Git basics and enough YAML to read indentation" and did not name Kubernetes Basics. |
| MDH005 | If the command line and Git are new, use Zero to Terminal, especially Git Basics | Zero to Terminal index (command line; Git Basics row) and the Git Basics title | Changed. Round 4 refused "If these are new" because "these" also covered Kubernetes Basics and YAML. The lead required the sentence to name only what Zero to Terminal covers. YAML stays on the Kubernetes Basics phrase. Round 5 supported it. |
| MDH006 | The prerequisites route recommends Git Deep Dive before this section | Prerequisites index recommendation before Modern DevOps | Kept |
| MDH007 | Review Kubernetes Basics for deployments, Services, and manifests | Prerequisites index line before Modern DevOps | Kept |
| MDH008 | GitOps also lists Kubernetes Basics as preparation | Module 1.2 prerequisites. "also" points at the review sentence before it. The old word "fundamentals" is gone. | Changed to the header's name "Kubernetes Basics" |
| MDH009 | Observability lists Kubernetes Basics and Module 1.1 | Module 1.4 prerequisites | Changed. The old sentence added distributed-systems and API knowledge and named From Monolith to Microservices. Module 1.4 lists only Kubernetes Basics and Module 1.1. |
| MDH010 | Foundation route starts with 1.1–1.3 in order: IaC, GitOps, then CI/CD | Module 1.2 requires 1.1. Module 1.3 requires 1.1 and 1.2. Module 1.4 does not require 1.2 or 1.3. | Changed from "1.1–1.4 in order" |
| MDH011 | The same Observability sentence on the route line | Module 1.4 prerequisites | Added so the route states the header. Same fact as MDH009. |
| MDH012 | GitOps and CI/CD list earlier modules as prerequisites | Module 1.2 and 1.3 prerequisite lines | Kept. This is the statement about Module 1.3 and it was not edited. |
| MDH013 | Check each module's own prerequisites and exercise setup before starting | Module 1.2 and 1.3 prerequisite lines and Hands-On Setup headings | Kept |
| MDH014 | 1.5 after 1.1–1.4, then 1.6 after 1.1–1.5 | Module 1.5 and 1.6 prerequisite lines | Kept |
| MDH015 | "You can return to a later topic for reference, but review its listed prerequisites first." | No module header states that permission | Removed. Round 1 unsupported. The sentence is not in the candidate. |
| MDH016 | Module 1.1 row: title, link, 100–130 min, declarative and imperative workflows and configuration drift | Module 1.1 title, time, and outcomes | Kept |
| MDH017 | Module 1.2 row: title, link, 80–110 min, Git-based desired state and reconciliation | Module 1.2 title, time, and body | Kept |
| MDH018 | Module 1.3 row: title, link, 100–130 min, integration, delivery, and deployment | Module 1.3 title, time, and outcomes | Kept. Not edited. |
| MDH019 | Module 1.4 row: title, link, 70–100 min, metrics, logs, traces, and service objectives | Module 1.4 title, time, and outcomes | Kept |
| MDH020 | Module 1.5 row: title, link, 80–110 min, an internal platform boundary, a golden path, and how to measure a platform | Module 1.5 title, time, and outcomes. The header does not say "operating models". | Changed |
| MDH021 | Module 1.6 row: title, link, 80–110 min, security checks across delivery and runtime | Module 1.6 title, time, and outcomes | Kept |
| MDH022 | Planning estimates, aggregate 510–690 minutes (about 8 hours 30 minutes–11 hours 30 minutes) | The six time lines. Lows sum to 510 and highs to 690. | Kept. Module 1.5's time line says "long-form read + design exercise", not "planning estimate". Rounds 1–5 still supported the aggregate sentence. |
| MDH023 | Next step opens Module 1.1, or returns to the prerequisites hub | Module 1.1 title and the prerequisites index | Kept |
| sidebar | `order: 0` | Unclaimed frontmatter | Kept. Round 5 batch 1 returned an empty omissions array. |

## Source rounds

The author is grok-4.7 (xai). Each batch was claude-opus-5-5, read-only, pinned to the branch head. Rounds 1–5 are fresh seeds. No parent verdict was carried.

| Round | Claims | Result |
| --- | --- | --- |
| 1 | 23 | Replies used `judgments` instead of `claims`, so they were not merged. MDH015 was unsupported. That sentence was removed. |
| 2 | 22 | 21 supported, MDH003 unsupported, omissions empty. The audience clause was removed. |
| 3 | 22 | 21 supported, MDH002 unsupported, omissions empty. The lead did not allow deleting the opening sentence. |
| 4 | 22 | 21 supported, MDH005 unsupported, omissions empty. The lead granted one referent fix and round 5. |
| 5 | 22 | 22 supported, omissions empty, on page `f83973c8290c9ea48b4c4dbe9ec7a949c52891d2454552c45a1e54d066682443` |

Round 5 tasks were `turn-kd-43-mdhub-r5b1` nonce `0e795c9cc89b44a7bdbd82bb5ec552f0` and `turn-kd-43-mdhub-r5b2` nonce `71ff9057782f402c8653fe1bbfbd378a`, pinned to `76af0d633751ea39fd51be4f4d3552ef32527853`.

## Editorial

One editorial by claude-opus-5-5, the same model as the source verifier. The record says so. It is not a source verdict and not an approval of the source receipt. Pinned to `7c5e1aae1442d212c53e196bc7900153137a59da` at the final page bytes. L1–L5 do not apply.

| Round | Verdict | Scores | Mandatory fix |
| --- | --- | --- | --- |
| [1](2026-12-10-modern-devops-hub-editorial-round-1.json) | APPROVE_WITH_NITS | D1 4, D2 4, D3 4, D4 4, D5 5, D6 4, D7 4, D8 4; total 33 | none |

The three optional notes were not applied, so the reviewed bytes stand: the Observability sentence appears on both line 11 and line 15, some links repeat inside line 11, and line 15 does not add a separate placement clause for Module 1.4. Applying them would change the page and void the passing receipt. Another source round was not granted.

## Digests

| Input | SHA-256 |
| --- | --- |
| Hub page | `f83973c8290c9ea48b4c4dbe9ec7a949c52891d2454552c45a1e54d066682443` |
| Seed | `0348b1ee28e0b1f0ea51bc3bf43d6cd2729f138caca75412aab661d93f58daf4` |
| Packet, round 5 (not committed) | `c5d05f2f9f1a53fe4978fd3cac14579c4969533843e13fe244a0b25df85c0847` |
| [Round 5 verdicts](2026-12-10-modern-devops-hub-round-5-source-verdicts.json) | `770f479f67c446160d9efb312b5592efd23087a8b7120c7e3a57fe77618f9fa6` |
| [Source receipt](2026-12-10-modern-devops-hub-round-5-source-acceptance.json) | `cb43bc2279b2be2239f7ea3f527c48c2b6372c9586cbb1066dc0d41a3f143cf8` |
| [Editorial round 1](2026-12-10-modern-devops-hub-editorial-round-1.json) | `5a9d9eee8622cbbe8beae9c6b0b4287ebc69399602c707e7e3cbfcd506e1c546` |

`build_source_receipt check` returned `accepted: true`, `reasons: []`, live ledger digest `sha256:83a8870c62972c655bd457afc2d40739814cd05a9e07438877082bf407ccfd11`. Raw-byte capture verification was not performed: every candidate is an internal git blob, and there is no external capture. A copy of the receipt with MDH005 set to CONTRADICTED was refused with `claim_verdict` (`claim MDH005 is not SUPPORTED (CONTRADICTED)`).

An in-memory copy of the ledger row with `deployed_smoke: pending`, the other layers unchanged, and `lab_execution: not_applicable` is current against the candidate page and is not accepted while smoke must pass. `smoke_only_pending` is true. Acceptance is withheld until a later adoption.

## Residuals

- This pull request is not landed. The pending rebind record, the landing row, and deployed-smoke adoption are the next steps of the same route. Owner: this worker, after lead acceptance.
- The three editorial notes above stay unapplied. Owner: the KubeDojo stream driver for epic:13636, if a later round is ordered.
