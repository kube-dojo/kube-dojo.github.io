# Your First Cluster source verification repair 2

This seed repair addresses the five unsupported claims and one unsupported premise from [fix round 1](2026-12-07-kubernetes-basics-module-1.1-fix1-round-record.md) under [#2278](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278). The lesson text and lab proof retain their previous bytes.

## Finding classes

| Class | Whole-lesson and seed census | Evidence added to the affected claims |
| --- | --- | --- |
| Published lesson metadata | Checked the whole page and claim inventory for the frontmatter, scenario route and labels. `KB11-001` and `KB11-086` cover the metadata fields. `KB11-005` covers the separate scenario activity description. | `KB11-001` binds the lab URL convention, the banner implementation and the prior author record for the `beginner` label. `KB11-086` binds the section hub, the next lesson and the pinned Starlight frontmatter reference. |
| Docker port and API endpoint | Checked Docker port calls, endpoint comparisons and kubeconfig selection throughout the page and seed. `KB11-051.P1` already binds the provider and kubeconfig code. `KB11-044.P2` was the outstanding mapping premise. | `KB11-044` now binds those same kind sources and the Kubernetes kubeconfig selection rules. The premise states the endpoint kubectl uses for the selected context in this lab when no server override is supplied. |
| CLI operands and option syntax | The page has one `docker port` invocation with a container ID at line 293 and one `rmdir --` invocation at line 382. Checked the equivalent port descriptions and the separate `rm --` invocations against their existing sources. | `KB11-050` binds Docker CLI operand handling and Moby's container lookup. `KB11-085` binds the POSIX `rmdir` utility and Utility Syntax Guideline 10. |

### Metadata

The scenario manifest gives `"time": "25 minutes"` and `"imageid": "kubernetes-kubeadm-1node"`. The repo's convention says the learner route is `https://killercoda.com/kubedojo/scenario/<id>`. The first repair record says, “The lesson declares the browser banner's beginner label in frontmatter.” The banner prints `{difficulty}` and sets its launch link to `{url}`. [Pinned scenario manifest](https://raw.githubusercontent.com/kube-dojo/kubedojo-labs/f2249ec193c76249e7b4bf1ec921484af938ae0e/prereq-k8s-1.1-first-cluster/index.json) · [URL convention](../../../agents_extensions/shared/skills/kubedojo-drive-epic/dual-repo.md#curriculum--labs-urls) · [First repair record](2026-12-07-kubernetes-basics-module-1.1-fix1-repair.md) · [Banner component](../../../src/components/LabBanner.astro)

The public lesson and scenario each returned HTTP 200 on 2026-12-07 at 13:55 UTC. The lesson rendered `K8s Cluster`, `beginner` and `25 min` and linked to the exact scenario URL. The scenario response title was “Your First Kubernetes Cluster | KubeDojo | Killercoda.” The evidence archive retains both response bodies and the smoke result. [Published lesson](https://kube-dojo.github.io/prerequisites/kubernetes-basics/module-1.1-first-cluster/) · [Hosted scenario](https://killercoda.com/kubedojo/scenario/prereq-k8s-1.1-first-cluster)

The committed lesson defines its literal frontmatter values. The hub lists 1.1 as `[Your First Cluster](module-1.1-first-cluster/)`, before 1.2, whose `sidebar.order` is 3. Starlight says `slug` overrides the page slug and “Lower numbers are displayed higher up in the link group.” [Section hub](../../../src/content/docs/prerequisites/kubernetes-basics/index.md) · [Pinned Starlight reference](https://raw.githubusercontent.com/withastro/starlight/62821331b95d55e9346ca34ebacc676d7be1f26b/docs/src/content/docs/reference/frontmatter.md)

### Endpoint and CLI syntax

- The kind Docker provider's `GetAPIServerEndpoint` reads `.HostIp` and `.HostPort` from `.NetworkSettings.Ports` in the local lab path. Its external kubeconfig code sets `server = "https://" + endpoint`. Kubectl's context selects the cluster and its server, subject to the `--server` override documented in the kubeconfig rules. [kind provider](https://raw.githubusercontent.com/kubernetes-sigs/kind/v0.33.0/pkg/cluster/internal/providers/docker/provider.go) · [kind kubeconfig](https://raw.githubusercontent.com/kubernetes-sigs/kind/v0.33.0/pkg/cluster/internal/kubeconfig/kubeconfig.go) · [Kubernetes kubeconfig rules](https://kubernetes.io/docs/concepts/configuration/organize-cluster-access-kubeconfig/)
- Docker CLI `port` assigns `opts.container = args[0]` and passes it to `ContainerInspect`. The Moby daemon's lookup explicitly accepts “A full container ID.” [Docker CLI](https://raw.githubusercontent.com/docker/cli/v29.3.0/cli/command/container/port.go) · [Moby lookup](https://raw.githubusercontent.com/moby/moby/docker-v29.3.0/daemon/container.go)
- POSIX `rmdir` conforms to the Utility Syntax Guidelines. Guideline 10 specifies `--` as “a delimiter indicating the end of options.” [POSIX rmdir](https://pubs.opengroup.org/onlinepubs/9799919799/utilities/rmdir.html) · [Utility Syntax Guidelines](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/V1_chap12.html#tag_12_02)

## Fix-round plan

| Input or output | SHA-256 |
| --- | --- |
| Lesson before and after | `9afc932edf54164e50472dabae1872b3f245f55a321a5fee48c2fb3e03686aee` |
| Lab proof before and after | `da66a7f72851e42a7540e000556ab79145cca5d786a9fcb5a8a325286d8684b2` |
| Parent seed | `85a5d43caa693716b402e331342b51ced6aca11c21644af66dc4762742524a77` |
| Prior verdicts | `b936eb2f9bfab0b4bb3ccc034e9044f28c0696aaadc44360ca28bd7052c0b6f9` |
| Repair seed | `be98cb7792cc9113ebdef913300ef6b470791a50cdc8d02a15ad96efb22c9abb` |
| Scratch packet | `6f6644171f9a0253bba6f0fefe2f8d2048bffab782ee57eb72bdedc95e59eaec` |

The main builder's `seed --parent-seed` and `packet --prior-verdicts` both exited 0. The packet has zero literal gaps and one existing waived link for the KubeDojo scenario. It carries 82 judgments and reopens `KB11-001`, `KB11-044`, `KB11-050`, `KB11-085` and `KB11-086` in one batch. `census_scope` is `changed` with an empty `changed_ranges` array. The next source verifier needs to judge those five claims and all premises of the reopened guidance claim. The lead owns that source round.

Forty of 41 guidance entries match their prior claims, premises and source snapshots. `KB11-044` has a narrower premise and new candidate bindings. The lesson quote and line span match the prior entry. The hosted lab proof passed all eight blocks on these lesson and proof bytes. [Lab run 47815432123](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47815432123/job/146616309597)
