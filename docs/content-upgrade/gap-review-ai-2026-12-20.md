# Gap and obsolescence review: AI/ML Engineering and AI (2026-12-20)

Part of [#4775](https://github.com/kube-dojo/kube-dojo.github.io/issues/4775), AC-02 and AC-03. It feeds the track issues #2287 (AI/ML Engineering) and #2286 (AI). Research only: no page was changed.

## Result

The concept teaching in both tracks holds up. The volatile layer does not: 71 of the 161 module pages carry a dated snapshot, almost all from June 2026, and much of what those snapshots describe has since been retired, archived or renamed.

Do these first:

1. **Repair what fails for a learner today** (B1-B5): calls to shut-down OpenAI and Anthropic models, and four labs that fail as written on a current setup.
2. **Rewrite the MCP page** (B6). The current specification removed the handshake and protocol sessions that the page and its lab teach, and deprecated sampling for new implementations.
3. **Remove dead frameworks from decision tables** (B7-B9): AutoGen, Text Generation Inference (TGI) and Katib.
4. **Add three missing subjects** (A1-A3): Agent Skills, agent security, and Kubernetes-native LLM serving.
5. **Merge before upgrading** (section C). Six merges remove pages that would otherwise be upgraded twice.

## Scope and method

- **Pages:** 37 modules in `ai` and 124 in `ai-ml-engineering` (186 pages with hubs), at commit `138146e73`. The AC-01 inventory was not merged, so the list was built from the source tree. Paths below are relative to `src/content/docs/`.
- **Page side:** every module was searched for model names, tools, version pins, image tags, beta APIs and dated snapshots. The passages behind each finding were then read. This was not a line-by-line review of all 161 modules, so page-level errors outside these themes can remain.
- **Source side:** official documentation, release notes and repository status, all read on 2026-12-20. `[S1]` and similar refer to the [sources](#sources), which give the URL and the source's own date.
- **"Missing"** means that a text search of both tracks found no teaching of the topic, or only the part named in the "today" column. After the first review round, every row was searched again with synonyms. Coverage in other tracks is stated where it exists.
- **Labs were not run end to end.** Each lab finding says how it was established.

**Impact scale.** *High*: the learner hits an error, or learns something that is now wrong or unsafe to choose. *Medium*: the learner lacks something current practice expects. *Low*: dated detail with little effect on the outcome.

## A. Important topics missing

Ranked by learner impact. IDs are stable labels, so A7 comes last after the review lowered it.

| ID | Topic | Impact | What the tracks have today | Why it matters now | Smallest useful change |
|---|---|---|---|---|---|
| A1 | **Agent Skills** (`SKILL.md`): writing, testing and trusting them | High | `ai/ai-engineering-foundations` 2.4 teaches when to load skills, as a way to save context. No page names the open format or teaches how to write, test or vet a skill | An open format that agents load on demand [S1]; now an Agentic AI Foundation project next to MCP and AGENTS.md [S2] | One new module in `ai-native-development` (number 1.6 is free), with one skill built and evaluated. Link to 2.4 for loading |
| A2 | **Securing agents**: the agentic risk list, MCP authorization, agent identity, limiting injection damage by design | High | Prompt injection, least privilege and sandboxing are well covered. `frameworks-agents` 1.8 gives OAuth-based MCP authorization one paragraph. No page covers the OWASP agentic list, Protected Resource Metadata or agent identity. Platform DevSecOps 4.7 covers only malicious agent configuration files | OWASP published a separate Top 10 for agentic applications [S3]. MCP requires OAuth 2.1 and Protected Resource Metadata for protected servers [S4]. NIST runs an agent standards initiative with identity as a theme [S5] | One new module in `frameworks-agents` that builds on the existing injection and sandbox lessons; the authorization part can share a lab with B6 |
| A3 | **Kubernetes-native LLM serving**: inference-aware routing, multi-host serving, prefill/decode split as an operated system | High | vLLM as a plain Deployment. `ai-infrastructure` 1.3 and 1.7 explain disaggregation, cache-aware routing and NVIDIA Dynamo as ideas. No page on the whole site mentions the Gateway API Inference Extension, llm-d, LeaderWorkerSet or `LLMInferenceService` | Official Kubernetes project for routing to self-hosted models [S6]; llm-d is a CNCF sandbox project [S7]; KServe has a dedicated LLM resource [S8]; LeaderWorkerSet is the multi-host API [S9] | One new module in `ai-infrastructure` after 1.7. `synthesis-apps` 3.1 then links to it |
| A4 | **Evaluating agents in practice**: repeated trials, trace grading, checking the final state of the environment | High | `advanced-genai` 1.6 teaches the principles well (trace, starting state, negative controls). `synthesis-apps` 3.3 names task success and tool correctness, but its suite scores single responses. No lab grades a multi-step run | Current guidance separates trial, transcript and outcome, and combines code, model and human graders [S10] | A lab section in `synthesis-apps` 3.3, not a new page |
| A5 | **Dynamic Resource Allocation (DRA), native gang scheduling and AI conformance** | Medium | `mlops` 1.5 already explains gang scheduling with Volcano and quota with Kueue. `mlops` 1.4 teaches GPUs only as `nvidia.com/gpu` through the device plugin. Platform 1.2 and On-Premises 9.1 cover DRA | DRA has been stable since Kubernetes 1.35 [S11]. Native gang scheduling is beta and off by default [S13]. The AI Conformance checklist for 1.37 requires that at least one gang-scheduling solution works, for example Kueue or Volcano. Its DRA recommendations are separate, under accelerators and networking [S12] | One section in `mlops` 1.4 on DRA, the native scheduling option and the checklist, with links to `mlops` 1.5, Platform and On-Premises |
| A6 | **Agent-to-agent protocol (A2A)** | Medium | No mention. `frameworks-agents` 1.7 teaches inter-agent messages with no standard | Version 1.0 is released [S14]; accepted into the Agentic AI Foundation in August 2026 [S15]; complements MCP [S16] | One section in `frameworks-agents` 1.7 |
| A8 | **Mixture-of-experts models: how they work** | Medium | `ai-infrastructure` 1.7 uses them as a reason to choose an engine. No page explains the architecture, including `deep-learning` | Current open releases use it, for example `Qwen4-35B-A3B` [S18]; Transformers ships a dedicated experts interface [S19]. It changes memory and serving arithmetic | One section in `deep-learning` 1.10, reused by `ai-infrastructure` 1.6 and 1.7 |
| A9 | **Distillation and synthetic data for language models** | Medium | Distillation is taught for self-supervised vision (`deep-learning` 1.8) and as an extraction attack (`advanced-genai` 1.7). Synthetic training data for language models has no dedicated teaching | TRL has a stable `DistillationTrainer` for on-policy distillation [S20] | One module in `advanced-genai` |
| A10 | **Multi-vector and visual document retrieval** | Medium | Layout-aware PDF parsing is named in `vector-rag` 1.2, and `multimodal-ai` 1.2 separates OCR from parsing. No page covers ColBERT-style late interaction or retrieval over page images | Vector databases document multi-vector search for late-interaction models [S21]; Transformers ships ColPali for page images [S22]; Docling is an active parsing project that the parsing lesson could use [S23] | One section in `vector-rag` 1.3 |
| A11 | **Foundation models for time series and tables** | Medium | `machine-learning` 1.12 has none; AIOps mentions one model as a fact | Chronos-3 [S24] and TimesFM 3.0 [S25] forecast without training. TabPFN-3.5 does this for tables, but its weights are non-commercial [S26] | A baseline comparison in `machine-learning` 1.12 and a short note in 1.6, with the licence limit stated |
| A12 | **EU AI Act timetable** | Medium | Four pages mention the Act; none gives dates | The Act has applied since 2 August 2026 with exceptions. High-risk use cases moved to 2 December 2027 and product-embedded systems to 2 August 2028 [S27] | A dated table in `advanced-genai` 1.8; the other pages link to it |
| A13 | **Flow matching** in image generation | Low | `advanced-genai` 1.3 teaches noise prediction and names diffusion transformers, not flow matching | Diffusers provides a flow-matching scheduler introduced with Stable Diffusion 3 [S28] | One section in `advanced-genai` 1.3 |
| A7 | **A deployed AI gateway as a platform component** | Low | Routing, fallback, cost estimates and validation are taught with a lab in `generative-ai` 1.1. `ai-infrastructure` 1.1 adds retry policy and per-tenant budgets, and `ai/foundations` 1.5 adds policy. What is missing is an existing open-source gateway in operation: custody of provider keys, and control of MCP tools as well as models | Agent Router (formerly Envoy AI Gateway) and agentgateway are both foundation projects [S2] [S17] | A short section in `ai-infrastructure` 1.1 that links to the existing lab |

Considered and not recommended as new pages now: on-device inference (LiteRT, ExecuTorch), promptable segmentation (SAM 3), and robotics models. They are real fields, but outside the routes the two track hubs promise. A pointer is enough.

## B. Obsolete, superseded or wrong

### Fails for the learner today

| ID | Pages | What is wrong | Evidence | Fix |
|---|---|---|---|---|
| B1 | `ai/ai-building` 1.2 (lines 71-100, 561); `ai/ai-engineering-foundations` 1.4 (154, 606-709); `ai-ml-engineering/ai-native-development` 1.5 (163, 231, 251, 357); `multimodal-ai` 1.1 (662); `ai/ai-native-work` 1.3 (51-54) | Commands and configurations use models that no longer answer. `gpt-5` and `gpt-5-mini` shut down on 2026-12-11, `o1-preview` in July 2025, and `claude-sonnet-4-20250514` on 2026-06-15 | [S29] [S30] | Put the model in one variable per page, teach the capability tier, and name a current model only in the snapshot |
| B2 | `ai-ml-engineering/mlops` 1.5, Exercise 1 (line 967) | The KServe lab cannot reach Ready. It applies only `kserve.yaml` v0.12.0. That file contains cert-manager resources, defaults to Serverless (Knative) mode, and leaves the scikit-learn runtime to a second file. The lab installs none of these | Release files inspected, not run on a cluster [S31]. The current release is v0.21.0 [S32] | Rewrite on the current release in Standard mode, following the upstream guide |
| B3 | `ai-ml-engineering/mlops` 1.8, Exercise 1 (line 1718) | `pip install apache-airflow==2.8.0` fails on Python 3.12 and newer. Airflow 2 reached end of life on 2026-04-22. All examples use the old import paths | `pip download` for Python 3.12 found no matching distribution [S33]; end of life [S34]; new import paths [S35] | Move the lab and examples to Airflow 3 |
| B4 | `ai-ml-engineering/advanced-genai` 1.10 (682, 863, 877) | `trl>=0.8` now installs 1.20.0. Its `SFTConfig` has no `max_seq_length` and its `SFTTrainer` has no `tokenizer` argument, so the training script stops with an error. Module 1.1 already uses the correct names | `pip download` resolved 1.20.0; arguments checked in the source [S36] | Pin the version; use `max_length` and `processing_class` |
| B5 | `ai-ml-engineering/advanced-genai` 1.2 (447 onward); same pins in 1.9 (96-99) | The pins are described as tested, but `bitsandbytes==0.41.1` is below the 0.41.3 that Transformers 4.53.3 needs to save a 4-bit model. Step 5 saves one. Without CUDA, anything below 0.43.1 is refused | Read in the Transformers 4.53.3 source, not run on a GPU [S37] | Move to a current, really tested set and remove the "verified" claim until then |

### Teaches something that is no longer true

| ID | Pages | What is wrong | Evidence | Fix | Impact |
|---|---|---|---|---|---|
| B6 | `frameworks-agents` 1.8 (whole page and lab) | Teaches revision `2025-11-25` as the latest. Revision `2026-07-28` removed the `initialize` handshake and protocol sessions, added `server/discover`, and deprecated sampling, roots and logging. A learning outcome and two quiz answers depend on the removed parts | [S38] [S39] | Rewrite the lifecycle, primitives, lab and quiz. Keep one short box on older servers | High |
| B7 | `frameworks-agents` 1.10 (whole AutoGen section, lab, quiz 3 and 5), 1.5, 1.7 | Presents AutoGen as a framework to select. Microsoft archived it on 2026-11-20, with no security fixes, and points to Microsoft Agent Framework. The lab installs it. It also attributes `max_consecutive_auto_reply` to the 0.4+ AutoGen that the page teaches; see the note below | [S40] | Replace with Microsoft Agent Framework in the tables; move AutoGen to one line of history | High |
| B8 | `ai-infrastructure` 1.7 (19, 87, 106, 236, 315, 340), 1.8; `ai/open-models-local-inference` 1.5, 1.6 | Recommends TGI as a "good Hugging Face-native production default". The repository was archived on 2026-03-21, and its documentation recommends vLLM and SGLang | [S41] | Remove TGI from the decision tree and tables; one sentence on migration | High |
| B9 | `mlops` 1.5 (110-112, 304-385, 928) | Teaches Katib and the per-framework training operators. Katib is deprecated. Its successor `OptimizationJob` is alpha and runs only random search. `TrainJob` replaces `PyTorchJob`, `TFJob` and `MPIJob` | [S42] [S43] | Teach `TrainJob`. For tuning, present Ray Tune or Optuna, and note the alpha successor | High |
| B10 | `ai-native-development` 1.3 (110, 423, 456), 1.1 (127-128, 145) | States, and tests in a quiz, that Claude Code does not read `AGENTS.md`. It has done so since v2.1.277 (2026-09-18) when no `CLAUDE.md` exists | [S44] [S45] | Correct the text, table and quiz answer | High |
| B11 | `multimodal-ai` 1.1 (135, 393-482, 561-680, 1319) | `gpt-4o-realtime-preview`, the model page it cites, shut down on 2026-05-07. `tts-1` shuts down on 2027-01-06 and `whisper-1` on 2027-02-26 | [S29] | Rebuild the section around the live-session pattern, with models in the snapshot | High |
| B12 | `ai-native-development` 1.5 (310-312, 374, 505, 579), 1.1 | Presents Gemini CLI as a general choice. Since 2026-06-18, free, Google AI Pro and Google AI Ultra users have been moved to Antigravity CLI. Gemini CLI remains for organisations with Code Assist Standard or Enterprise or Code Assist for GitHub, and for existing paid API or Vertex keys | [S46] | Teach Antigravity CLI for individual accounts, and list the access routes that still use Gemini CLI | High |
| B13 | `advanced-genai` 1.7 (88-101, 1030), `ai/ai-engineering-foundations` 1.3 and six more pages | Uses the 2025 OWASP LLM list as current. The 2026 edition is out and the numbers moved: Supply Chain was LLM03 and is now LLM04 | [S47] [S48] | Update the red-team table first, then references. Cite risk names, not only numbers | Medium |
| B14 | `multimodal-ai` 1.3 (140, 404) | Describes the Sora API as scheduled to close. It closed on 2026-09-24 | [S29] | Remove the row; use it as the example of why adapters matter | Medium |
| B15 | `ai/ai-engineering-foundations` 1.1 (58, 725), 1.4 (245-247); `ai/ai-building` 1.4 (663); `ai/ai-native-work` 1.3 (481) | Says prompt objects "are scheduled to" shut down. They did on 2026-11-30, together with OpenAI's Evals API, whose guide three pages still cite | [S29] | Change to past tense; replace the Evals links | Medium |
| B16 | `ai-infrastructure` 1.1 (49-56, 171) | Platform names and products moved on. Bedrock Agents Classic has been closed to new customers since 2026-07-30, Vertex AI became Gemini Enterprise Agent Platform, and Azure AI Foundry is now Microsoft Foundry | [S49] [S50] [S51] | Refresh both tables | Medium |
| B17 | `ai-native-development` 1.4 (61, 130, 164-170, 453), 1.1 | Windsurf is now Devin Desktop. Cursor's documentation address now leads to the Grok Build documentation | [S52] [S53] | Refresh names and links as part of merge C2 | Medium |
| B18 | `ai-native-development` 1.2 and 1.5 (Aider as the main worked example: 118 mentions) | Aider is not archived, but its last PyPI release is from 2026-02-12 and its last commit from 2026-05-22. A core lab depends on it | [S54] | Rotate the worked example to an active open-source harness | Medium |
| B19 | `synthesis-apps` 3.4 (387-392, 1036, 1125); `frameworks-agents` 1.10 (207, 286) | The cost exercise prices `gpt-4o`, which shuts down on 2027-01-14. The GenAI conventions moved to their own repository and the cited page is no longer maintained | [S29] [S55] | Use a neutral price table; update the link and attribute check | Medium |
| B20 | `vector-rag` 1.3 (GraphRAG section, 688) | Does not say that Microsoft's GraphRAG project is now largely in maintenance mode | [S56] | Keep the concept; add the status and a lighter alternative | Medium |
| B21 | `frameworks-agents` 1.4 | Does not say that the company's main focus moved from the framework to document parsing | [S57] | One status note | Low |
| B22 | `ai-infrastructure` 1.2 (537, 620-624, 686, 925) | Amazon DevOps Guru stopped taking new customers on 2026-10-29 and ends on 2027-09-30. The OpenTelemetry profiles signal is now Alpha, not "in development" | [S58] [S59] | Remove the product; correct the signal status and quiz | Low |
| B23 | `advanced-genai` 1.6 (62, 76), `ai-native-development` 1.5 (578) | Treats SWE-bench scores as current evidence. OpenAI stopped reporting SWE-bench Verified because of contamination | [S60] | Turn it into the worked example of benchmark contamination | Low |
| B24 | `ai-native-development` 1.5 (505) | The "Rosetta framework" link leads to Prompt Fundamentals, not to the tools landscape page | Read in the page source | Correct the link | Low |

**Note on B7.** The page's lab comment calls `max_consecutive_auto_reply` "AutoGen's reply cap". The page teaches the 0.4+ AgentChat API, where the page's own example uses `max_turns`. The older name should be confirmed against the 0.2 documentation if any AutoGen text is kept.

**Pins that are old but not broken.** vLLM 0.22.1 (now 0.35.0), PEFT 0.18.1 (now 0.22.0), MLflow 2.17.2 and 3.13.0 (now 3.18.2), Ray 2.9.0 (now 2.61.0), Qdrant 1.12.5 (now 1.20.4) and scikit-learn 1.9.0 (now 1.10.0) [S61]. Refresh them when a page is upgraded; they do not need separate cards. Pages that target Kubernetes 1.35 should move to a supported minor. Upstream supports 1.36 to 1.38 [S62].

## C. Pages to merge or drop

Every merge needs redirects, hub updates and a sidebar check. The "Keep" column names teaching that the target page lacks today. It is a minimum: before a page is removed, its card lists every outcome and exercise with a destination. The order reflects how much learner time and upgrade work it saves.

| ID | Proposal | Reason | Keep |
|---|---|---|---|
| C1 | Merge `frameworks-agents` 1.10 into 1.5, 1.6 and 1.7, then drop it | It repeats the supervisor, group-chat and framework-comparison material of 1.5 and 1.7. One of its four framework sections is about an archived project (B7) | Letta's memory model (to 1.6). Event-driven messaging compared with group chat, loops and deadlocks, the Kubernetes deployment scenario with its heartbeat, and the code-review lab without AutoGen (to 1.7) |
| C2 | Merge `ai-native-development` 1.4 and 1.9 into 1.1 and 1.5 | Four pages compare largely the same tools, and the comparisons age fastest | From 1.4: the IDE permission gates and the three IDE exercises (parallel delegation, offline local model, browser test comparison), in 1.1 or a compact IDE practice page. From 1.9: context control, the debugging example, cost-aware routing and the multi-tool lab |
| C3 | Merge `advanced-genai` 1.9 (DoRA, PiSSA) into 1.2 (LoRA) | Both teach adapter choice with the same stack and the same broken pins (B5), and 1.2 already defers to 1.9 for the variants | The DoRA magnitude and direction simulation. The PiSSA pipeline, including SVD initialisation, the rule that a PiSSA adapter needs its matching residual base, and the check after merging |
| C4 | Split `mlops` 1.5 by destination | It is a tour of Kubeflow, KServe, Ray and Triton. Platform toolkits already have a full page for Kubeflow (9.1), Ray Serve (9.5) and KServe (9.8). Two of its tools need rewriting anyway (B2, B9) | A short "which platform component, when" page with the gang-scheduling section. Ray Train and Ray Tune have no page in Platform, so they stay or get one. Triton batching and ensembles go to `mlops` 1.9 |
| C5 | Merge `ai-infrastructure` 1.4 into `ai/open-models-local-inference` 1.6 | Both choose between Ollama, llama.cpp and vLLM for a learner. The AI hub's own boundary rule puts runtime choice in the AI track | The eight-step lab (the target has only a design exercise), the debugging section, and SGLang, which the target does not mention |
| C6 | Merge `generative-ai` 1.5 into 1.4, and its database half into `vector-rag` 1.1 | Half of it teaches vector indexes and Qdrant, which `vector-rag` 1.1 owns. `machine-learning` 1.10 owns PCA, t-SNE and UMAP | The embedding visualisation example with a link to 1.10, the vector-arithmetic task, the explanation of high-dimensional distance (to 1.4), and the FAISS scaling task (to `vector-rag` 1.1) |

**Trim, do not merge:**

- `mlops` 1.9: TorchServe is correctly marked as legacy, and the repository was archived on 2025-08-07 [S61]. The handler code can go.
- `mlops` 1.7 and `ai-infrastructure` 1.2 overlap with Platform pages (DVC 5.7, Great Expectations 5.8, AIOps 6.1 to 6.6). Decide this together with the Platform review (#4775, next track), so that the same content is not cut twice.
- `history` 1.1 overlaps with the 73-chapter AI history book. Keep it only as a short appendix.

**Keep apart:** `generative-ai` 1.6 and `advanced-genai` 1.12 look similar, but one is about using reasoning models and the other about training them.

## Suggested order of cards

1. B1 to B5: one repair card per page, no restructuring.
2. B6 together with the authorization part of A2.
3. C1 with B7; C4 with B2 and B9; C3 with B5. Doing the merge and the fix together avoids writing the text twice.
4. B8, B10, B11 and B12.
5. New modules A1, A2 and A3, then the A4 lab.
6. Remaining Medium items, handled when each page is upgraded.

If B5 cannot wait for C3, correct the pins first.

**Cause worth fixing once.** Most section B findings have a published shutdown or archive date. A scheduled check of named models and repositories against the vendor deprecation pages and the GitHub archive flag would have caught B1, B7, B8, B11, B14 and B15 without a review. This is a proposal for the CTO, not part of this report's scope.

## Sources

All read on 2026-12-20. The date in brackets is the source's own date for the cited fact; "undated" means the page shows none.

- **S1** Agent Skills overview: <https://agentskills.io/home> (undated)
- **S2** Agentic AI Foundation, projects: <https://aaif.io/projects> (undated)
- **S3** OWASP Top 10 for Agentic Applications for 2026: <https://genai.owasp.org/resource/owasp-top-10-for-agentic-applications-for-2026/> (2025-12-09)
- **S4** MCP authorization specification: <https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization> (2026-07-28)
- **S5** NIST agent standards initiative: <https://www.nist.gov/caisi/ai-agent-standards-initiative> (announced February 2026)
- **S6** Gateway API Inference Extension: <https://gateway-api-inference-extension.sigs.k8s.io/> (undated; release v1.6.2, 2026-09-17)
- **S7** llm-d: <https://github.com/llm-d/llm-d> (release v1.1.0, 2026-12-07)
- **S8** KServe, choosing a deployment mode: <https://kserve.github.io/website/docs/admin-guide/overview>; `LLMInferenceService`: <https://kserve.github.io/website/docs/model-serving/generative-inference/llmisvc/llmisvc-overview> (undated)
- **S9** LeaderWorkerSet: <https://lws.sigs.k8s.io/docs/overview/> (undated; release v1.1.0, 2026-12-04)
- **S10** Anthropic, Demystifying evals for AI agents: <https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents> (2026-01-09)
- **S11** Kubernetes, Dynamic Resource Allocation: <https://kubernetes.io/docs/concepts/scheduling-eviction/dynamic-resource-allocation/> (stable since v1.35)
- **S12** CNCF Kubernetes AI Conformance checklist: <https://github.com/cncf/k8s-ai-conformance/blob/main/docs/AIConformance-1.37.yaml> (for v1.37)
- **S13** Kubernetes, Gang Scheduling: <https://kubernetes.io/docs/concepts/scheduling-eviction/gang-scheduling/> (beta since v1.37)
- **S14** A2A releases: <https://github.com/a2aproject/A2A/releases> (v1.0.1, 2026-05-28)
- **S15** A2A blog, joining the Agentic AI Foundation: <https://a2a-protocol.org/latest/blog/> (2026-08-27)
- **S16** A2A and MCP: <https://a2a-protocol.org/latest/topics/a2a-and-mcp/> (undated)
- **S17** Agent Router, formerly Envoy AI Gateway: <https://theagentrouter.ai/docs/> (undated; version 1.3)
- **S18** Qwen4-35B-A3B: <https://huggingface.co/Qwen/Qwen4-35B-A3B> (created 2026-12-03)
- **S19** Transformers, experts interface: <https://huggingface.co/docs/transformers/experts_interface> (undated)
- **S20** TRL, Distillation Trainer: <https://huggingface.co/docs/trl/distillation_trainer> (v1.20.0, 2026-12-09)
- **S21** Qdrant, multivectors: <https://qdrant.tech/documentation/manage-data/vectors/> (undated)
- **S22** Transformers, ColPali: <https://huggingface.co/docs/transformers/model_doc/colpali> (undated)
- **S23** Docling: <https://github.com/docling-project/docling> (last push 2026-12-20)
- **S24** Chronos-3: <https://github.com/amazon-science/chronos-forecasting> (2026-12-06)
- **S25** TimesFM 3.0: <https://github.com/google-research/timesfm> (September 2026)
- **S26** TabPFN versions and licences: <https://github.com/PriorLabs/TabPFN> (last push 2026-12-18)
- **S27** European Commission, AI Act: <https://digital-strategy.ec.europa.eu/en/policies/regulatory-framework-ai> (amendment in force 2026-07-27)
- **S28** Diffusers, flow-matching scheduler: <https://huggingface.co/docs/diffusers/api/schedulers/flow_match_euler_discrete> (undated)
- **S29** OpenAI API deprecations: <https://developers.openai.com/api/docs/deprecations> (a date per row, as cited in the text)
- **S30** Anthropic model deprecations: <https://platform.claude.com/docs/en/about-claude/model-deprecations> (a date per row)
- **S31** KServe v0.12.0 release files: <https://github.com/kserve/kserve/releases/tag/v0.12.0> (2024-02-25)
- **S32** KServe v0.21.0: <https://github.com/kserve/kserve/releases/tag/v0.21.0> (2026-09-25)
- **S33** Apache Airflow 2.8.0 on PyPI, requires Python below 3.12: <https://pypi.org/project/apache-airflow/2.8.0/>
- **S34** Airflow version life cycle: <https://github.com/apache/airflow#version-life-cycle> (Airflow 2 end of life 2026-04-22)
- **S35** Upgrading to Airflow 3: <https://airflow.apache.org/docs/apache-airflow/stable/installation/upgrading_to_airflow3.html> (version 3.4.1, 2026-12-14)
- **S36** TRL v1.20.0 trainer and config: <https://github.com/huggingface/trl/tree/v1.20.0/trl/trainer> (2026-12-09)
- **S37** Transformers v4.53.3, 4-bit quantizer: <https://github.com/huggingface/transformers/blob/v4.53.3/src/transformers/quantizers/quantizer_bnb_4bit.py>
- **S38** MCP changelog: <https://modelcontextprotocol.io/specification/2026-07-28/changelog> (2026-07-28)
- **S39** MCP deprecated features: <https://modelcontextprotocol.io/specification/2026-07-28/deprecated> (2026-07-28)
- **S40** AutoGen archive notice: <https://github.com/microsoft/autogen> (archived 2026-11-20)
- **S41** TGI notice: <https://github.com/huggingface/text-generation-inference> (archived 2026-03-21) and <https://huggingface.co/docs/text-generation-inference/en/index>
- **S42** Katib deprecation: <https://github.com/kubeflow/katib> (announced 2026-11-06); migration limits: <https://trainer.kubeflow.org/en/latest/operator-guides/katib-migration.html>
- **S43** Kubeflow Trainer v2 migration: <https://trainer.kubeflow.org/en/latest/operator-guides/migration.html> (undated; release v2.4.0, 2026-11-06)
- **S44** Claude Code, project instructions: <https://code.claude.com/docs/en/memory> (undated)
- **S45** Claude Code v2.1.277: <https://github.com/anthropics/claude-code/releases/tag/v2.1.277> (2026-09-18)
- **S46** Gemini CLI status notice: <https://github.com/google-gemini/gemini-cli> (change effective 2026-06-18)
- **S47** OWASP, 2026 Top 10 for LLM Applications announced: <https://genai.owasp.org/2026/09/01/owasp-genai-security-project-unveils-2026-top-10-for-llm-applications-new-agent-control-standard-and-sponsors-as-community-tops-30000-members/> (2026-09-01)
- **S48** OWASP LLM04:2026 Supply Chain: <https://genai.owasp.org/llm2026/llm042026-supply-chain/> (2026 edition)
- **S49** Amazon Bedrock Agents Classic maintenance mode: <https://docs.aws.amazon.com/bedrock/latest/userguide/agents-classic-maintenance-mode.html> (2026-07-30)
- **S50** Google Cloud release notes, Vertex AI naming changes: <https://docs.cloud.google.com/gemini-enterprise-agent-platform/release-notes> (2026-04-22)
- **S51** Microsoft Foundry: <https://learn.microsoft.com/en-us/azure/foundry/what-is-foundry> (undated)
- **S52** Devin Desktop changelog, "Windsurf is now Devin Desktop": <https://docs.devin.ai/desktop/changelog> (June 2026)
- **S53** Cursor documentation, redirects to Grok Build: <https://docs.cursor.com/> (redirect observed 2026-12-20)
- **S54** Aider on PyPI: <https://pypi.org/project/aider-chat/> (0.86.2, 2026-02-12); commits: <https://github.com/Aider-AI/aider/commits/main> (2026-05-22)
- **S55** OpenTelemetry GenAI conventions, moved: <https://opentelemetry.io/docs/specs/semconv/gen-ai/>; new home: <https://github.com/open-telemetry/semantic-conventions-genai> (v0.1.0, 2026-11-21)
- **S56** GraphRAG notice: <https://github.com/microsoft/graphrag> (2026-08-14)
- **S57** LlamaIndex notice: <https://github.com/run-llama/llama_index> (README last changed 2026-09-29)
- **S58** Amazon DevOps Guru end of support: <https://docs.aws.amazon.com/devops-guru/latest/userguide/devops-guru-end-of-support.html> (2026-10-29 and 2027-09-30)
- **S59** OpenTelemetry profiles: <https://opentelemetry.io/docs/concepts/signals/profiles/> (Alpha, 2026-03-23)
- **S60** OpenAI, Why we no longer evaluate SWE-bench Verified: <https://openai.com/index/why-we-no-longer-evaluate-swe-bench-verified/> (2026-02-23)
- **S61** Latest releases and archive flags, read through the GitHub API and PyPI: [vLLM](https://github.com/vllm-project/vllm/releases), [PEFT](https://github.com/huggingface/peft/releases), [MLflow](https://github.com/mlflow/mlflow/releases), [Ray](https://github.com/ray-project/ray/releases), [Qdrant](https://github.com/qdrant/qdrant/releases), [scikit-learn](https://pypi.org/project/scikit-learn/), [TorchServe](https://github.com/pytorch/serve)
- **S62** Kubernetes releases: <https://kubernetes.io/releases/> (1.38.0, 2026-12-16)
