# Ukrainian pages: state and what to translate first (2026-12-24)

For #2291, step 1 of the decision of 2026-12-24. Nothing was translated for this list.

**Result, 2026-12-25: all 51 pages are written again from the English of that day.** Gemini 4 Neon
wrote them, one page per task; each page was compared with the English by `check_uk_page.py`, checked
with the Ukrainian dictionaries, and read whole and approved by GPT-6.2 Sol before it was merged. Pull
requests #4968, #4969, #4970, #4972, #4976, #4977, #4978, #4979, #4980, #4981 and #4982. The words are in
[uk-words.md](uk-words.md), with the faults the reader found most often.

| Route | Pages | Cost |
|---|---:|---:|
| Gemini API credit | 20 | 41.89 USD, 1.25 to 3.08 per page, about 2.09 on average |
| AGY subscription | 31 | no API cost |
| One run that stopped at the output limit | 0 | 1.43 USD |

The rest of this page describes the state **before** that work.

**Every one of the 51 Fundamentals pages has a Ukrainian page, and all 51 are outdated.**
The old board called all of them current, because it only compared the length of the two pages.

The live view is the Translation page of the local monitor (`/uk`, data at `/api/uk/board`). It
shows each English page as missing, stale (outdated) or current, with the reason.

| All English pages | Current | Outdated | Missing |
|---:|---:|---:|---:|
| 1,107 | 211 | 351 | 545 |

## When a page counts as outdated

The English page of today is compared with the English version the translation was made from
(`en_commit` in the Ukrainian page). Without a usable `en_commit`, the English page on the day the
Ukrainian page was added is used. The page is outdated when one of these is true:

- something inside a code block changed (comments and diagram colours do not count),
- a percentage or a version in the text changed,
- more than 15 words of text were added or removed, about one sentence.

A Ukrainian page with less than 60% of the English words is named incomplete in its reason. Nine
pages are current and incomplete: their English did not change, but the Ukrainian page is much shorter.

Typos, dates, reading times, link targets, formatting and moved text do not count. If Git cannot
show the earlier English version, or the page names another English page as its source, the state is
unknown, never current.

Limits: a change of up to 15 words that turns the meaning around, for example a new "not", still
counts as current. A new chapter number in a label can make a page outdated without need. The rule
says nothing about how good the Ukrainian is.

## Checked with ten real pages

The English change of each page was read in Git and compared with the answer of the rule.

| Page | What changed in English | Rule |
|---|---|---|
| `k8s/extending/module-1.4-kubebuilder.md` | only formatting of code words | current |
| `k8s/pca/module-1.1-promql-deep-dive.md` | only formatting of code words | current |
| `k8s/cba/module-1.2-backstage-plugin-development.md` | only diagram colours | current |
| `ai-ml-engineering/prerequisites/module-1.3-reproducible-python-cuda-rocm-environments.md` | links, and a note that a person is invented | current |
| `k8s/cks/part0-environment/module-0.4-exam-strategy.md` | a reworded difficulty label and a link | current |
| `k8s/kcna/part4-application-delivery/module-4.3-release-strategies.md` | exam weights, for example 46% to 44% | outdated |
| `k8s/otca/module-1.2-otel-collector-advanced.md` | collector version 0.98.0 to 0.160.0 in the examples | outdated |
| `k8s/cks/part4-microservice-vulnerabilities/index.md` | a new lesson in the list | outdated |
| `k8s/kcna/part2-container-orchestration/module-2.4-configuration.md` | a new rule for key names since Kubernetes 1.30 | outdated |
| `prerequisites/git-deep-dive/index.md` | new introduction and new lesson times | outdated |

The first version of the rule ignored numbers in the text and called the exam weights page current.
Percentages and versions were added because of it.

## Translate these ten first

Reason for the order: most visitors to the English page from 2026-09-25 to 2026-12-24 (site counter,
read only). Together 38,730 English words, code included. The numbers are small, so places with nearly
the same count can swap. The English of all ten is accepted.

| # | Page | Visitors | English words | Added or removed in English since the translation |
|---:|---|---:|---:|---|
| 1 | `index` | 99 | 807 | 447 words, 21 in code or figures |
| 2 | `zero-to-terminal/module-0.1-what-is-a-computer` | 32 | 7,698 | 3266 words, 278 in code or figures |
| 3 | `kubernetes-basics/module-1.5-services` | 29 | 5,712 | 4795 words, 1101 in code or figures |
| 4 | `kubernetes-basics/module-1.7-namespaces-labels` | 29 | 4,843 | 4960 words, 1252 in code or figures |
| 5 | `kubernetes-basics/module-1.8-yaml-kubernetes` | 27 | 4,106 | 5378 words, 993 in code or figures |
| 6 | `kubernetes-basics/module-1.1-first-cluster` | 25 | 4,016 | 5939 words, 952 in code or figures |
| 7 | `zero-to-terminal/index` | 24 | 918 | 542 words, 29 in code or figures |
| 8 | `cloud-native-101/module-1.3-what-is-kubernetes` | 23 | 3,063 | 5546 words, 562 in code or figures |
| 9 | `cloud-native-101/module-1.1-what-are-containers` | 20 | 2,531 | 5527 words, 625 in code or figures |
| 10 | `zero-to-terminal/module-0.2-what-is-a-terminal` | 19 | 5,036 | 4430 words, 148 in code or figures |

## All Fundamentals pages

51 pages, 255,959 English words, code included. A dash means fewer than 6 visitors.

| Page | State | Visitors | English words | Ukrainian words |
|---|---|---:|---:|---:|
| `index` | outdated | 99 | 807 | 1,111 |
| `zero-to-terminal/module-0.1-what-is-a-computer` | outdated | 32 | 7,698 | 7,858 |
| `kubernetes-basics/module-1.5-services` | outdated | 29 | 5,712 | 7,623 |
| `kubernetes-basics/module-1.7-namespaces-labels` | outdated | 29 | 4,843 | 8,242 |
| `kubernetes-basics/module-1.8-yaml-kubernetes` | outdated | 27 | 4,106 | 8,190 |
| `kubernetes-basics/module-1.1-first-cluster` | outdated | 25 | 4,016 | 8,337 |
| `zero-to-terminal/index` | outdated | 24 | 918 | 766 |
| `cloud-native-101/module-1.3-what-is-kubernetes` | outdated | 23 | 3,063 | 7,947 |
| `cloud-native-101/module-1.1-what-are-containers` | outdated | 20 | 2,531 | 7,367 |
| `zero-to-terminal/module-0.2-what-is-a-terminal` | outdated | 19 | 5,036 | 7,593 |
| `kubernetes-basics/index` | outdated | 17 | 397 | 286 |
| `cloud-native-101/index` | outdated | 15 | 369 | 286 |
| `kubernetes-basics/module-1.2-kubectl-basics` | outdated | 15 | 4,330 | 11,385 |
| `zero-to-terminal/module-0.6-git-basics` | outdated | 15 | 8,218 | 8,179 |
| `zero-to-terminal/module-0.7-what-is-networking` | outdated | 15 | 6,424 | 7,857 |
| `git-deep-dive/module-7-remotes-prs` | outdated | 14 | 6,118 | 8,539 |
| `kubernetes-basics/module-1.3-pods` | outdated | 13 | 6,453 | 8,130 |
| `modern-devops/module-1.3-cicd-pipelines` | outdated | 13 | 6,572 | 8,876 |
| `zero-to-terminal/module-0.3-first-commands` | outdated | 13 | 7,314 | 7,504 |
| `cloud-native-101/module-1.2-docker-fundamentals` | outdated | 12 | 3,776 | 8,828 |
| `git-deep-dive/module-8-scale` | outdated | 12 | 6,470 | 7,987 |
| `modern-devops/module-1.1-infrastructure-as-code` | outdated | 12 | 3,992 | 9,375 |
| `cloud-native-101/module-1.4-cloud-native-ecosystem` | outdated | 11 | 2,842 | 8,529 |
| `git-deep-dive/module-1-git-internals` | outdated | 11 | 10,404 | 9,045 |
| `kubernetes-basics/module-1.4-deployments` | outdated | 11 | 4,080 | 8,242 |
| `philosophy-design/module-1.2-declarative-vs-imperative` | outdated | 11 | 4,553 | 7,531 |
| `zero-to-terminal/module-0.5-editing-files` | outdated | 11 | 5,954 | 7,075 |
| `zero-to-terminal/module-0.4-files-and-directories` | outdated | 10 | 5,011 | 8,551 |
| `cloud-native-101/module-1.5-monolith-to-microservices` | outdated | 9 | 3,516 | 8,013 |
| `git-deep-dive/module-2-advanced-merging` | outdated | 9 | 7,952 | 8,965 |
| `modern-devops/module-1.2-gitops` | outdated | 9 | 7,032 | 8,583 |
| `philosophy-design/module-1.1-why-kubernetes-won` | outdated | 9 | 3,918 | 7,227 |
| `modern-devops/index` | outdated | 8 | 355 | 236 |
| `modern-devops/module-1.6-devsecops` | outdated | 8 | 9,612 | 9,078 |
| `philosophy-design/index` | outdated | 8 | 324 | 207 |
| `zero-to-terminal/module-0.11-your-first-server` | outdated | 8 | 3,443 | 7,368 |
| `git-deep-dive/index` | outdated | 7 | 413 | 375 |
| `git-deep-dive/module-5-worktrees-stashing` | outdated | 7 | 3,081 | 7,219 |
| `git-deep-dive/module-9-hooks-rerere` | outdated | 7 | 8,730 | 9,141 |
| `kubernetes-basics/module-1.6-configmaps-secrets` | outdated | 7 | 4,867 | 8,264 |
| `modern-devops/module-1.5-platform-engineering` | outdated | 7 | 9,245 | 7,575 |
| `philosophy-design/module-1.4-dead-ends` | outdated | 7 | 6,534 | 7,634 |
| `zero-to-terminal/module-0.10-what-is-the-cloud` | outdated | 7 | 8,418 | 7,539 |
| `zero-to-terminal/module-0.8-servers-and-ssh` | outdated | 7 | 7,801 | 7,557 |
| `git-deep-dive/module-3-interactive-rebasing` | outdated | 6 | 4,867 | 8,177 |
| `git-deep-dive/module-10-gitops-bridge` | outdated | – | 6,241 | 7,322 |
| `git-deep-dive/module-4-undo-recovery` | outdated | – | 5,745 | 7,986 |
| `git-deep-dive/module-6-troubleshooting` | outdated | – | 4,757 | 8,457 |
| `modern-devops/module-1.4-observability` | outdated | – | 6,920 | 8,210 |
| `philosophy-design/module-1.3-what-we-dont-cover` | outdated | – | 2,667 | 7,408 |
| `zero-to-terminal/module-0.9-software-and-packages` | outdated | – | 7,514 | 7,425 |

The visitor numbers are a copy in `uk-reader-numbers.json`. To renew them, replace the counts and the
two dates there; the view then uses the new order.
