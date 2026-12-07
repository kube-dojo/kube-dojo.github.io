# Cloud Native 101 hub fix round

The fix resolves CN024 from the [prior source round](2026-12-07-cn101-hub-rebind-round-record.md). At line 23, the hub points learners to the Kubernetes Basics setup for Docker and kind and to Module 1.3's tool snapshot for kubectl. Module 1.3 uses kind v0.33.0 and requires kubectl v1.37.x for its v1.37.0 cluster. The Kubernetes Basics setup uses the same kind release and pins kubectl v1.35.0 for its own exercise. Kubernetes supports kubectl within one minor version of the API server. [Kubernetes version skew policy](https://kubernetes.io/releases/version-skew-policy/#kubectl).

## Link census

| Hub line | Destination | Disposition |
| --- | --- | --- |
| 17 | Cloud Native 101 Module 1.1 | Module title and overview link. The exercise uses a disposable Linux machine with Docker set up. |
| 18 | Cloud Native 101 Module 1.2 | Module title and overview link. The module gives its Docker installation requirements. |
| 19 | Cloud Native 101 Module 1.3 | Module title and overview link. The module specifies the exercise versions. |
| 20 | Cloud Native 101 Module 1.4 | Module title and overview link. Its optional exercise reuses the kind v0.33.0 setup. |
| 21 | Cloud Native 101 Module 1.5 | Module title and overview link. Its design exercise needs no cluster. |
| 23 | Kubernetes Basics Module 1.1 platform setup | Scoped the link to Docker and kind. |
| 23 | Cloud Native 101 Module 1.3, `#where-kubernetes-runs` | Added the link to the section containing the exercise's kubectl version. |
| 23 | Kubernetes Basics hub | Next section in the learner route. |

The candidate differs from [#4315](https://github.com/kube-dojo/kube-dojo.github.io/pull/4315) at line 23 only. The hub's local Astro Markdown render matched the twelve planned smoke markers. All eight destinations and both fragment IDs resolved on the existing site.

## Source and editorial evidence

| Input | Exact revision or SHA-256 |
| --- | --- |
| Content PR starting head | `40c69b37fab37a8d2e75987d60cacfa8568e7e7a` |
| Local candidate pin | `b9e44ef894ef5a16fa871cecf31f7ca39740eacf` |
| Hub page | `866ab98fd0f75dc5cf9b60c66049e4a64762cd948394b479ad272cd1c9792c6b` |
| Seed | `36121a46d7476cc6e8d369250b6e0a26703ce3f5d18255a8df54acce3a7997ce` |
| Packet | `dcfc7f7e71b5feab9505dd956195e28acfafdfde810025aab6c41f4adb161229` |
| Parent seed | `94d0736abbc2722a0ab17764d0331bc1c6b783cd8ed6b7a92b0802f535222114` |
| Parent verdict set | `424c2b1a8ba51469902d3225a6ce8f810b205569ab3ace3a8b51a145c452b9e2` |
| Canonical source receipt | `30df1605b07acf0e2506def7bdd821c05aaeb6c1a79b7e8f0d98f33e19f703fe` |
| Stored source receipt file | `4fd6c518ee7d9a0cb41f242d765585e5deb7809e8bb0a01f17f90cda7917e5d4` |
| Canonical pending ledger row | `08ba6df95f7f732d26ea99485be6cf516f87542c9c14467c05f25c03b9d273df` |

The receipt builder accepted the parent lineage. Gemini 4 Neon High on AGY re-verified 18 claims in two batches. The [combined verdicts](2026-12-07-cn101-hubfix-source-verdicts.json) carry eight additional judgments from the parent and support all 26 claims. The round found zero omissions and zero verdict flips. The builder's `check` returned `accepted: true` for the [source receipt](2026-12-07-cn101-hubfix-source-acceptance.json) with the retained raw captures.

The [independent editorial review](2026-12-07-cn101-hubfix-editorial-review.json) scored the pinned hub 34/40 with each dimension at least 4/5. It found zero mandatory fixes and three optional notes about introduction repetition, the Module 1.2 description, and the placement and scope of setup and time guidance. The candidate kept the reviewed wording.

## Lead acceptance

The stream driver for `epic:13636` granted LEAD ACCEPT for the exact page, seed, canonical receipt and pending row above in Fleet Comms decision `message_cf2de33481c248fb9bda24187c92baf7`, recorded at 2026-12-07T05:39:27Z. The lead confirmed that lab execution is inapplicable because the hub has no hands-on exercise. Each module carries its own lab. The [pilot rebind record](../rebinds/prerequisites/cloud-native-101/index.md.json) is the base prerequisite for #4315. The pending row withholds acceptance until the pilot executor records smoke from the actual deployment.
