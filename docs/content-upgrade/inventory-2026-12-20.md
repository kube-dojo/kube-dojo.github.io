# English Curriculum Inventory (2026-12-20)

Generated for `#4775` AC-01 from commit `6b8d9584d` (`src/content/docs/`, excluding `uk/`).
Full row-level inventory: [`inventory-2026-12-20.csv`](inventory-2026-12-20.csv) (**1093** English pages).

## Snapshot Summary

- **Total English pages:** 1093 (`1090` `.md`, `3` `.mdx`)
- **Raw `git log -1` date range:** oldest `2026-03-25`, median `2026-11-30`, newest `2026-12-20`
- **Non-sweep content-change date range:** oldest `2026-03-25`, median `2026-07-03`, newest `2026-12-20`
- **Pages naming ≥1 tool from the extraction catalog:** 1041 / 1093
- **Pages naming ≥1 Kubernetes minor:** 455 / 1093 (428 pages mention a minor `< 1.36`)
- **Reference Kubernetes pins (`docs/pins/kubernetes.yaml`, 2026-12-20):** exam pin `1.37`; supported upstream minors `1.38`, `1.37`, `1.36`. Kubernetes `1.35` is outside the three-branch Release Radar window, with upstream EOL scheduled for `2027-02-28` (`src/content/docs/k8s/releases/v1.35.md`).

> **Why two date columns?** Over half of English pages have their raw `git log -1` commit inside a late-Nov/Dec 2026 mechanical sweep (quiz Markdown rendering `c96b38854`, Mermaid timeline conversion `cba91429a`, or dead-link fixes `ad09ecc93` / `79c1db5de`). Both the unmodified raw date (`last_changed_date`) and the latest non-sweep date (`last_non_sweep_date`) are reported so true content age is visible alongside exact git metadata.

## Per-Track Summary

Ordered by `#4775` AC-03 review priority (AI/ML Engineering and AI first, then Kubernetes, Platform, Cloud, Linux, On-Premises, Prerequisites, AI History, shared root).

| Track | Pages | Oldest (raw) | Median (raw) | Oldest (non-sweep) | Median (non-sweep) | K8s minors mentioned (pages) | Top 8 named tools (page count) |
| --- | ---: | --- | --- | --- | --- | --- | --- |
| `ai-ml-engineering` | 142 | 2026-04-13 | 2026-11-29 | 2026-04-13 | 2026-06-20 | 1.35 (16), 1.36 (1), 1.33 (1) | python (124), bash (74), kubernetes (61), numpy (57), pip (48), pytorch (44), openai (40), scikit-learn (39) |
| `ai` | 44 | 2026-04-18 | 2026-11-29 | 2026-04-18 | 2026-09-05 | 1.35 (17), 1.25 (1), 1.18 (1) | kubernetes (29), bash (26), openai (25), anthropic (20), python (19), kubectl (17), claude (10), git (10) |
| `k8s` | 271 | 2026-04-08 | 2026-11-30 | 2026-03-25 | 2026-09-11 | 1.35 (181), 1.37 (55), 1.36 (44), 1.24 (17) | kubernetes (255), kubectl (215), bash (201), nginx (137), kubelet (136), helm (90), docker (88), kind (79) |
| `platform` | 286 | 2026-04-08 | 2026-07-03 | 2026-03-29 | 2026-06-15 | 1.35 (75), 1.34 (7), 1.27 (2), 1.32 (2) | kubernetes (268), bash (214), kubectl (174), git (125), helm (119), prometheus (117), python (112), curl (103) |
| `cloud` | 104 | 2026-04-08 | 2026-11-30 | 2026-03-29 | 2026-09-22 | 1.35 (39), 1.34 (7), 1.30 (3), 1.32 (3) | bash (93), kubernetes (90), azure (71), aws (69), gcp (60), aks (59), gke (58), kubectl (58) |
| `linux` | 49 | 2026-03-25 | 2026-11-30 | 2026-03-25 | 2026-09-18 | 1.35 (32), 1.25 (1) | kubernetes (43), bash (40), kubectl (39), systemd (31), docker (22), kubelet (19), nginx (18), selinux (17) |
| `on-premises` | 67 | 2026-04-13 | 2026-11-29 | 2026-04-13 | 2026-06-11 | 1.35 (35), 1.34 (8), 1.30 (8), 1.31 (7) | kubernetes (66), bash (54), kubectl (52), etcd (39), kubelet (38), helm (38), kind (37), prometheus (34) |
| `prerequisites` | 51 | 2026-10-28 | 2026-12-07 | 2026-10-28 | 2026-12-07 | 1.37 (17), 1.35 (5), 1.36 (1), 1.24 (1) | kubernetes (42), bash (40), git (30), docker (26), kubectl (25), kind (18), nginx (18), kubelet (15) |
| `ai-history` | 74 | 2026-07-03 | 2026-12-07 | 2026-04-30 | 2026-05-01 | — | gpt (15), openai (15), claude (10), llama (9), anthropic (7), pytorch (6), cuda (6), tensorflow (6) |
| `shared-root` | 5 | 2026-09-05 | 2026-09-12 | 2026-09-05 | 2026-09-10 | 1.37 (1), 1.38 (1) | kubernetes (3), kubectl (2), helm (2), aws (1), eks (1), azure (1), aks (1), gcp (1) |

## Kubernetes Minor Mentions Across All English Pages

Sorted by minor version (pages mentioning each minor; a single page may mention multiple minors):

| K8s minor | Pages | Status vs `docs/pins/kubernetes.yaml` (2026-12-20) |
| --- | ---: | --- |
| `1.16` | 6 | EOL / older than supported track |
| `1.17` | 1 | EOL / older than supported track |
| `1.18` | 1 | EOL / older than supported track |
| `1.19` | 8 | EOL / older than supported track |
| `1.20` | 6 | EOL / older than supported track |
| `1.21` | 13 | EOL / older than supported track |
| `1.22` | 4 | EOL / older than supported track |
| `1.23` | 6 | EOL / older than supported track |
| `1.24` | 25 | EOL / older than supported track |
| `1.25` | 15 | EOL / older than supported track |
| `1.26` | 9 | EOL / older than supported track |
| `1.27` | 8 | EOL / older than supported track |
| `1.28` | 7 | EOL / older than supported track |
| `1.29` | 19 | EOL / older than supported track |
| `1.30` | 25 | EOL / older than supported track |
| `1.31` | 15 | EOL / older than supported track |
| `1.32` | 11 | EOL / older than supported track |
| `1.33` | 23 | EOL / older than supported track |
| `1.34` | 33 | EOL / older than supported track |
| `1.35` | 400 | Outside Release Radar window; upstream EOL scheduled 2027-02-28 |
| `1.36` | 53 | Supported upstream |
| `1.37` | 73 | Supported upstream (exam pin) |
| `1.38` | 8 | Supported upstream |
| `1.39` | 1 | Future / planned minor (post-1.38) |
| `1.40` | 6 | Future / planned minor (post-1.38) |
| `1.43` | 6 | Future / planned minor (post-1.38) |

## Most-Named Tools Site-Wide (Top 25)

| Rank | Tool | Pages |
| ---: | --- | ---: |
| 1 | `kubernetes` | 859 |
| 2 | `bash` | 742 |
| 3 | `kubectl` | 605 |
| 4 | `python` | 348 |
| 5 | `git` | 341 |
| 6 | `nginx` | 321 |
| 7 | `docker` | 317 |
| 8 | `helm` | 314 |
| 9 | `curl` | 291 |
| 10 | `kubelet` | 288 |
| 11 | `aws` | 264 |
| 12 | `kind` | 256 |
| 13 | `prometheus` | 251 |
| 14 | `azure` | 218 |
| 15 | `etcd` | 202 |
| 16 | `gcp` | 197 |
| 17 | `s3` | 169 |
| 18 | `postgresql` | 159 |
| 19 | `terraform` | 158 |
| 20 | `grafana` | 125 |
| 21 | `argocd` | 124 |
| 22 | `eks` | 123 |
| 23 | `pip` | 123 |
| 24 | `cilium` | 121 |
| 25 | `redis` | 114 |

## Subtrack Breakdown (Count and Non-Sweep Age)

Useful for mapping to track issues (`#2278`–`#2287`, `#2290`, `#2300`, `#2542`).

| Track | Subtrack | Pages | Oldest (non-sweep) | Median (non-sweep) | Newest (non-sweep) |
| --- | --- | ---: | --- | --- | --- |
| `ai-ml-engineering` | `(root)` | 1 | 2026-07-03 | 2026-07-03 | 2026-07-03 |
| `ai-ml-engineering` | `ai-ml-engineering/advanced-genai` | 13 | 2026-06-09 | 2026-06-20 | 2026-10-23 |
| `ai-ml-engineering` | `ai-ml-engineering/ai-infrastructure` | 9 | 2026-05-21 | 2026-06-20 | 2026-10-23 |
| `ai-ml-engineering` | `ai-ml-engineering/ai-native-development` | 10 | 2026-05-29 | 2026-06-19 | 2026-10-23 |
| `ai-ml-engineering` | `ai-ml-engineering/bridges` | 3 | 2026-04-26 | 2026-04-26 | 2026-05-29 |
| `ai-ml-engineering` | `ai-ml-engineering/deep-learning` | 28 | 2026-06-05 | 2026-06-19 | 2026-10-23 |
| `ai-ml-engineering` | `ai-ml-engineering/frameworks-agents` | 11 | 2026-04-13 | 2026-06-08 | 2026-10-23 |
| `ai-ml-engineering` | `ai-ml-engineering/generative-ai` | 7 | 2026-04-13 | 2026-07-03 | 2026-09-11 |
| `ai-ml-engineering` | `ai-ml-engineering/history` | 2 | 2026-07-03 | 2026-07-03 | 2026-10-23 |
| `ai-ml-engineering` | `ai-ml-engineering/machine-learning` | 20 | 2026-05-01 | 2026-05-01 | 2026-07-03 |
| `ai-ml-engineering` | `ai-ml-engineering/mlops` | 13 | 2026-04-17 | 2026-09-11 | 2026-11-02 |
| `ai-ml-engineering` | `ai-ml-engineering/multimodal-ai` | 5 | 2026-06-10 | 2026-06-10 | 2026-09-11 |
| `ai-ml-engineering` | `ai-ml-engineering/prerequisites` | 5 | 2026-04-17 | 2026-09-10 | 2026-09-11 |
| `ai-ml-engineering` | `ai-ml-engineering/reinforcement-learning` | 3 | 2026-06-20 | 2026-07-03 | 2026-09-11 |
| `ai-ml-engineering` | `ai-ml-engineering/synthesis-apps` | 5 | 2026-06-07 | 2026-06-20 | 2026-12-17 |
| `ai-ml-engineering` | `ai-ml-engineering/vector-rag` | 7 | 2026-04-17 | 2026-09-11 | 2026-10-23 |
| `ai` | `(root)` | 1 | 2026-05-29 | 2026-05-29 | 2026-05-29 |
| `ai` | `ai/ai-building` | 5 | 2026-04-18 | 2026-05-29 | 2026-09-05 |
| `ai` | `ai/ai-engineering-foundations` | 13 | 2026-05-26 | 2026-06-18 | 2026-11-24 |
| `ai` | `ai/ai-for-kubernetes-platform-work` | 5 | 2026-04-18 | 2026-09-05 | 2026-12-17 |
| `ai` | `ai/ai-native-work` | 5 | 2026-05-26 | 2026-09-11 | 2026-09-11 |
| `ai` | `ai/foundations` | 7 | 2026-07-03 | 2026-09-11 | 2026-09-11 |
| `ai` | `ai/open-models-local-inference` | 8 | 2026-04-18 | 2026-09-11 | 2026-09-11 |
| `k8s` | `(root)` | 1 | 2026-12-20 | 2026-12-20 | 2026-12-20 |
| `k8s` | `k8s/bridges` | 3 | 2026-04-26 | 2026-09-27 | 2026-09-27 |
| `k8s` | `k8s/capa` | 3 | 2026-04-13 | 2026-06-02 | 2026-06-02 |
| `k8s` | `k8s/cba` | 4 | 2026-04-14 | 2026-06-02 | 2026-10-23 |
| `k8s` | `k8s/cca` | 2 | 2026-04-13 | 2026-04-13 | 2026-09-10 |
| `k8s` | `k8s/cgoa` | 6 | 2026-04-16 | 2026-09-11 | 2026-09-11 |
| `k8s` | `k8s/cka` | 55 | 2026-03-25 | 2026-12-17 | 2026-12-18 |
| `k8s` | `k8s/ckad` | 39 | 2026-03-27 | 2026-11-28 | 2026-12-18 |
| `k8s` | `k8s/cks` | 39 | 2026-03-27 | 2026-06-01 | 2026-12-17 |
| `k8s` | `k8s/cnpa` | 6 | 2026-04-16 | 2026-09-11 | 2026-09-11 |
| `k8s` | `k8s/cnpe` | 6 | 2026-06-02 | 2026-09-11 | 2026-12-17 |
| `k8s` | `k8s/extending` | 9 | 2026-03-27 | 2026-06-02 | 2026-09-11 |
| `k8s` | `k8s/finops` | 3 | 2026-06-03 | 2026-06-03 | 2026-09-11 |
| `k8s` | `k8s/ica` | 5 | 2026-04-14 | 2026-06-02 | 2026-06-02 |
| `k8s` | `k8s/kca` | 3 | 2026-04-13 | 2026-06-02 | 2026-06-02 |
| `k8s` | `k8s/kcna` | 34 | 2026-06-01 | 2026-09-17 | 2026-12-17 |
| `k8s` | `k8s/kcsa` | 34 | 2026-03-25 | 2026-06-02 | 2026-11-28 |
| `k8s` | `k8s/lfcs` | 6 | 2026-07-03 | 2026-09-11 | 2026-09-27 |
| `k8s` | `k8s/otca` | 3 | 2026-03-29 | 2026-06-02 | 2026-09-15 |
| `k8s` | `k8s/pca` | 3 | 2026-04-14 | 2026-06-02 | 2026-06-02 |
| `k8s` | `k8s/releases` | 7 | 2026-12-20 | 2026-12-20 | 2026-12-20 |
| `platform` | `(root)` | 1 | 2026-04-26 | 2026-04-26 | 2026-04-26 |
| `platform` | `platform/disciplines` | 107 | 2026-03-29 | 2026-06-15 | 2026-12-17 |
| `platform` | `platform/foundations` | 48 | 2026-04-13 | 2026-07-03 | 2026-12-03 |
| `platform` | `platform/toolkits` | 130 | 2026-03-29 | 2026-06-17 | 2026-12-17 |
| `cloud` | `(root)` | 2 | 2026-07-03 | 2026-07-03 | 2026-10-23 |
| `cloud` | `cloud/advanced-operations` | 11 | 2026-04-13 | 2026-10-23 | 2026-10-23 |
| `cloud` | `cloud/aks-deep-dive` | 6 | 2026-07-03 | 2026-09-20 | 2026-10-23 |
| `cloud` | `cloud/architecture-patterns` | 5 | 2026-07-03 | 2026-10-23 | 2026-10-23 |
| `cloud` | `cloud/aws-essentials` | 14 | 2026-07-03 | 2026-10-23 | 2026-10-23 |
| `cloud` | `cloud/azure-essentials` | 18 | 2026-05-19 | 2026-09-20 | 2026-10-23 |
| `cloud` | `cloud/eks-deep-dive` | 6 | 2026-07-03 | 2026-10-23 | 2026-10-23 |
| `cloud` | `cloud/enterprise-hybrid` | 12 | 2026-05-18 | 2026-09-22 | 2026-10-23 |
| `cloud` | `cloud/gcp-essentials` | 13 | 2026-03-29 | 2026-09-20 | 2026-10-23 |
| `cloud` | `cloud/gke-deep-dive` | 6 | 2026-07-03 | 2026-10-23 | 2026-10-23 |
| `cloud` | `cloud/managed-services` | 11 | 2026-04-13 | 2026-09-20 | 2026-10-23 |
| `linux` | `(root)` | 1 | 2026-09-14 | 2026-09-14 | 2026-09-14 |
| `linux` | `linux/foundations` | 22 | 2026-03-25 | 2026-09-18 | 2026-12-18 |
| `linux` | `linux/operations` | 20 | 2026-09-14 | 2026-09-18 | 2026-10-25 |
| `linux` | `linux/security` | 6 | 2026-03-25 | 2026-09-18 | 2026-10-23 |
| `on-premises` | `(root)` | 1 | 2026-07-03 | 2026-07-03 | 2026-07-03 |
| `on-premises` | `on-premises/ai-ml-infrastructure` | 7 | 2026-05-14 | 2026-07-03 | 2026-12-17 |
| `on-premises` | `on-premises/multi-cluster` | 12 | 2026-05-24 | 2026-06-11 | 2026-09-11 |
| `on-premises` | `on-premises/networking` | 7 | 2026-04-14 | 2026-06-10 | 2026-09-15 |
| `on-premises` | `on-premises/operations` | 10 | 2026-06-11 | 2026-07-03 | 2026-10-23 |
| `on-premises` | `on-premises/planning` | 6 | 2026-04-14 | 2026-06-11 | 2026-10-23 |
| `on-premises` | `on-premises/provisioning` | 5 | 2026-04-14 | 2026-06-10 | 2026-06-11 |
| `on-premises` | `on-premises/resilience` | 4 | 2026-06-11 | 2026-07-03 | 2026-10-23 |
| `on-premises` | `on-premises/security` | 9 | 2026-04-13 | 2026-06-11 | 2026-10-23 |
| `on-premises` | `on-premises/storage` | 6 | 2026-04-17 | 2026-06-11 | 2026-07-03 |
| `prerequisites` | `(root)` | 1 | 2026-12-08 | 2026-12-08 | 2026-12-08 |
| `prerequisites` | `prerequisites/cloud-native-101` | 6 | 2026-12-06 | 2026-12-07 | 2026-12-07 |
| `prerequisites` | `prerequisites/git-deep-dive` | 11 | 2026-10-28 | 2026-12-08 | 2026-12-09 |
| `prerequisites` | `prerequisites/kubernetes-basics` | 9 | 2026-12-07 | 2026-12-07 | 2026-12-08 |
| `prerequisites` | `prerequisites/modern-devops` | 7 | 2026-12-09 | 2026-12-09 | 2026-12-10 |
| `prerequisites` | `prerequisites/philosophy-design` | 5 | 2026-12-04 | 2026-12-08 | 2026-12-08 |
| `prerequisites` | `prerequisites/zero-to-terminal` | 12 | 2026-11-03 | 2026-12-05 | 2026-12-07 |
| `ai-history` | `(root)` | 74 | 2026-04-30 | 2026-05-01 | 2026-12-07 |
| `shared-root` | `(root)` | 5 | 2026-09-05 | 2026-09-10 | 2026-12-20 |

## Methodology and Caveats

- **Page enumeration:** All `.md` and `.mdx` files under `src/content/docs/` excluding `src/content/docs/uk/`. Count matches `scripts/quality/content_inventory.py` (`locale == "en"`).
- **Titles:** Parsed from YAML frontmatter `title:` (falling back to regex / first H1 if YAML parsing fails). All 1,093 pages had a frontmatter `title`.
- **Dates:** Computed from full non-shallow git history (`git log --format=... --name-only -- src/content/docs`). For even-sized groups, median uses the lower-middle ISO date so every median is an actual date in the set. Note: `git log --name-only` without `--follow` tracks each path's commit history at its current path; pages created by moves/renames reflect the move commit as their earliest entry if not otherwise touched.
- **Excluded mechanical sweeps for `last_non_sweep_date` (15 commits):**
  - `cba91429a` (2026-12-07 — Convert remaining Mermaid timelines (#2290) (#4360))
  - `c96b38854` (2026-11-30 — render quiz summaries/answers as Markdown (#2280) (#3980))
  - `79c1db5de` (2026-11-29 — point dead external lesson links at live pages (#3952) (#3959))
  - `ad09ecc93` (2026-11-29 — fix internal links that 404 on the built site (#3952) (#3955))
  - `3d2b13112` (2026-07-03 — normalize complexity markers to backticked-tier form)
  - `38858c08f` (2026-05-30 — remove leaked source-H1 from 87 k8s modules (#1667))
  - `afd2ad370` (2026-05-30 — remove leaked source-H1 from 61 modules (#1668))
  - `567f65ee0` (2026-05-30 — remove leaked source-H1 from 27 linux modules (#1666))
  - `c9d233c3a` (2026-04-26 — set revision_pending banner on 383 modules (#388))
  - `8c1b21586` (2026-04-13 — remove stale phase and part labels (#230))
  - `47bf257c3` (2026-04-08 — set all section index pages to sidebar order 0)
  - `a4a4935b2` (2026-03-30 — fix 728 broken sibling links + 41 trailing-slash slugs)
  - `9da37a1d6` (2026-03-29 — flatten Platform sidebar + fix 476 broken relative links)
  - `5100dcbac` (2026-03-25 — sidebar labels on index pages only)
  - `ff4da3149` (2026-03-25 — Starlight migration broken links and slugs)
- **Tool and version extraction:** Deterministic regex catalog with URLs and HTML comments stripped, frontmatter restricted to `title`/`description`/`tags`/`topics`/`keywords`, and negative lookbehinds for non-Kubernetes tools (e.g., Go, Istio, Envoy, Terraform, Cilium, Helm) before standalone `v1.xx` matches. Treat tool/version lists as high-signal heuristic inventory for `#4775` AC-02 gap review, not a semantic proof of every dependency or claim on a page.
- **Known limitations:**
  - Container image tags for `kindest/node` and `vllm/vllm-openai` are attributed to `kubernetes` and `vllm` respectively (not `kind` or `openai`).
  - Explicit Python pin syntax (`package==version`, `>=`, `<=`, `~=`) is captured for cataloged packages including `transformers`, `peft`, `trl`, and `dvc`.
  - Uncataloged niche tools, proprietary product names, or prose-only version references without the tool name adjacent may be missed.
  - Historical/comparison mentions of older Kubernetes minors (e.g., Release Radar history, deprecation timelines, or migration notes) are counted alongside stale instructions; AC-02 must inspect each flagged page in context.
  - Some `last_non_sweep_date` values still reflect bulk content backfills (e.g., learning-outcome or citation passes in April 2026); the commit list above intentionally keeps content-adding commits.
