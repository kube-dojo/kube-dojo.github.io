# Daily Dojo stem and pair audit (DD-2)

Card #4424 (design #4417, sections 4.1, 4.2, 7 card 2 and 7a item 4). Base: `b53c1a503`, the registry as it stood
then: 28 packs, 145 units, 165 items. Written 2026-12-08T02:50Z.

This audit does two jobs before closed-book review (DD-3) and variant groups (DD-4) land:

1. **Stems (Q7a).** A review hides the unit's idea and worked example, so every stem must still make sense alone.
   Each stem was read, not pattern-scanned, against pack-spec Q7a and fixed where it failed.
2. **Pairs (Q9).** Every unit with two items is classified V, B or D by the idea sentence each item is answered
   from, so DD-4 and DD-5 know which pairs may rotate and how many variants to write.

The Kubernetes Basics 1.5 pack is not registered at the base (withdrawn since #4391; its rebuild is in flight), so
it is outside this audit. Its writer applies Q7a and adds its multi-item units to the classification below.

## 1. How a stem was judged

A stem **fails Q7a** when, with the idea and example hidden, either of these holds:

- it refers to the example, to "above" or to another item ("that cluster", "the previous question"); or
- it leans on a situation only the idea or example describes: it names something from that story as if the reader
  had seen it ("the pilot", "the missing library"), or its correct option or a distractor depends on a fact of the
  situation that the stem never states.

Knowing the rule the idea teaches is not hidden context. Recalling it is the point of a closed-book review.
A stem passes when its own words, read with its options, give every fact of the situation that the answer and the
distractors depend on.

## 2. Reading table

Every stem in the registry at the base was read against section 1 by the writer. The reviewer of record reads them
again. "Considered" lists the stems that came closest to failing, and why they pass.

| Pack | Stems | Failed | Considered and passed |
|---|---|---|---|
| ztt-module-0.1 | 4 | 0 | none |
| ztt-module-0.2 | 4 | 0 | `pick-the-interface-q1`: "three jobs" are the three options, all shown with the stem |
| ztt-module-0.3 | 4 | 0 | none |
| ztt-module-0.4 | 4 | 0 | none |
| ztt-module-0.5 | 4 | 0 | none |
| ztt-module-0.6 | 5 | 0 | none |
| ztt-module-0.7 | 4 | 0 | none |
| ztt-module-0.8 | 4 | 0 | none |
| ztt-module-0.9 | 8 | 0 | `refresh-then-upgrade-q1`: "the available upgrades" is general, and each option is a single command |
| ztt-module-0.10 | 4 | 0 | none |
| ztt-module-0.11 | 4 | 0 | none |
| cloud-native-101-module-1.1 | 6 | 1 | `image-and-settings-q1` failed (section 3) |
| cloud-native-101-module-1.2 | 7 | 0 | `follow-the-port-q1`: the notes it contrasts with are stated in the stem; `exited-container-evidence-q1`: "the app container" needs nothing from the example |
| cloud-native-101-module-1.3 | 6 | 0 | `who-operates-q1`: "this mode" in an option is the managed mode the stem names |
| cloud-native-101-module-1.4 | 7 | 0 | none |
| cloud-native-101-module-1.5 | 6 | 2 | `ask-the-owner-q1` and `way-back-q1` failed (section 3); `started-not-ready-q1` and `entry-beside-between-q1`: "preview" is only a name, and each stem states its whole situation |
| kubernetes-basics-module-1.1 | 8 | 1 | `nodes-for-the-test-q2` failed (section 3); `who-has-the-work-q2` defines both Pods it compares |
| kubernetes-basics-module-1.2 | 8 | 0 | `where-the-command-goes-q1`: "run in shop" reads as a namespace, and the options name the namespace the request read |
| kubernetes-basics-module-1.3 | 7 | 0 | none |
| kubernetes-basics-module-1.4 | 9 | 0 | `stuck-rollout-cause-q1`: "the new ReplicaSet" is the rollout's own, named in the stem |
| kubernetes-basics-module-1.6 | 8 | 0 | none |
| kubernetes-basics-module-1.7 | 8 | 0 | none |
| kubernetes-basics-module-1.8 | 7 | 0 | none |
| philosophy-dead-ends | 4 | 0 | `compose-production-q1`: "this setup" is the setup the same stem describes |
| git-deep-dive-internals | 5 | 0 | none |
| cka-module-2.1 | 8 | 0 | none |
| cka-module-2.2 | 6 | 0 | `history-before-undo-q1`: "the history list" is the Deployment's rollout history, not the example |
| cka-module-2.6 | 6 | 0 | `reserve-a-pool-q1`: "the database Pod" is introduced by the stem itself |
| **Total** | **165** | **4** | |
| kubernetes-basics-module-1.5 (rebuilt after the base, #4438) | 7 | 0 | `entry-point-for-the-caller-q1` said "the same cluster" before the lint ran and now says "both run inside one cluster"; `first-broken-link-q1`: "this evidence" is the labels, lookup and slices the stem lists; `short-name-own-namespace-q1` states the namespaces, DNS settings and Service type it depends on |
| philosophy-study-scope (new after the base, Philosophy & Design 1.3) | 4 | 0 | `task-not-title-q1` states that you have read only the title, which every option depends on; `work-takes-a-block-q1`: "the talk" is the optional talk the same stem introduces, and the stem gives both evenings and Tuesday's new use |
| git-deep-dive-interactive-rebasing (rebuilt after the base, Git Deep Dive 3) | 11 | 0 | `read-the-replay-plan-q2` names the plan it changes ("a plan that folds a label fix into a deployment commit") instead of pointing at the example; `split-at-an-edit-stop-q2` states that the paused commit had added the file; `move-off-a-squashed-base-q2` gives the history (D1 and D2, then P) and that the base's name is gone, which every option depends on |
| git-deep-dive-undo-recovery (rebuilt after the base, Git Deep Dive 4) | 10 | 0 | `branch-at-the-old-tip-q1` and `-q2` show the reflog lines in the item's own code block and state the reset you ran, which every option depends on, and `-q2` states the commit you made after the reset; `revert-a-shared-merge-q1` and `-q2` state that teammates based work on the branch, that the working tree is clean, what each parent shows and that the merge and the other commits named stay in the branch's history, and `-q2` states that the two later commits changed none of the files the merge touched; `where-a-restore-writes-q2` states that the file is gone from the index and working tree, that the deleting commit's first parent still has it and that app.yaml holds a staged edit; `pick-in-dependency-order-q1` and `-q2` state what each commit changes, that main lacks the file the earlier commit adds and that the working tree is clean |
| git-deep-dive-worktrees-stashing (new after the base, Git Deep Dive 5) | 10 | 0 | `match-the-cleanup-to-the-directory-q2` states that you moved the files yourself outside Git and found them intact, which the prune and lock distractors depend on; `recover-on-the-original-base-q2` names the entry (`stash@{1}`) and states that the current index and files need to stay unchanged; `check-the-hotfix-from-the-feature-checkout-q2` states that release.env holds the staged feature image and that the hotfix checkout holds a later uncommitted edit, which the cat distractor depends on; `each-checkout-has-its-own-index-q2` states that the feature branch has commits main lacks, which the cached-diff distractor depends on |
| git-deep-dive-troubleshooting (new after the base, Git Deep Dive 6) | 8 | 0 | `choose-the-classifier-status-q1` and `-q2` state that the classifier runs under git bisect run, that one revision cannot run the check and that the other revisions run it, which the abort distractor depends on; `trace-a-line-behind-an-edit-q1` and `-q2` give the line number every option selects and state that it is still that line, that the line was not copied from another file, that the later commit changed whitespace and nothing else and that no other commit changed the line's text; `find-a-changed-value-q1` and `-q2` state that the string occurs exactly once in all revisions (the literal count the count-query distractor depends on), the line form the pattern matches, that the change is a regular, non-merge commit and the only change to that line, that the file kept its name, and the branch or range searched; `check-a-commit-against-the-window-q1` and `-q2` state both dates in UTC, the window, and that the query lists the regular commit without date limits, so the date filter alone decides |
| git-deep-dive-remotes-prs (new after the base, Git Deep Dive 7) | 10 | 0 | `read-a-branch-tip` names the tracked branch and when the fetch or remote read happens; `check-your-fork-history` identifies the project and states the range, and the audit item binds the local and fork tips; `predict-a-review-push` gives the saved, current and rewritten tips and whether a fetch changed the local record; `stage-changes-for-review` states both hunks in order and the initially unstaged state; `read-a-release-signal` gives the convention and the message in the item itself |
| git-deep-dive-scale (new after the base, Git Deep Dive 8) | 10 | 0 | `read-the-cone-q1` and `-q2` list every top-level, parent and sibling file or directory the options name and state cone mode; `keep-the-commits-a-job-reads-q1` and `-q2` state what history the job reads, that the server supports clone filters and the download goal (`-q2` also that the remote stays reachable, which on-demand fetches need, and that old file contents should arrive when the scanner asks rather than up front); `track-before-the-first-archive-q1` and `-q2` state that the file was committed before the repository used Git LFS and that the team runs git lfs install and git lfs track and commits the rule (`-q2` also the deleting commit); `choose-submodule-or-subtree-q1` and `-q2` state what every clone or job must contain and whether the parent can carry the files (`-q2` also that the files are a subtree today and a teammate proposes a submodule); `pack-and-write-the-graph-q1` and `-q2` state default settings, the loose objects, the commit-graph state, that no one has run performance benchmarks and that the work should take no extra maintenance time |
| git-deep-dive-hooks-rerere (new after the base, Git Deep Dive 9) | 10 | 0 | `read-staged-content` distinguishes the three file versions and gives the hook's read; `check-the-final-message` states what the learner writes in the editor and that the check must be able to stop the commit; `read-a-replayed-resolution` states the successful replay and the unset option; `share-a-hooks-directory` states both candidate files and the setting that controls the lookup; `diagnose-a-quiet-hook` gives the event, lookup directory, file name and executable state |
| git-deep-dive-gitops-bridge (new after the base, Git Deep Dive 10) | 8 | 0 | `patch-the-one-environment-q1` and `-q2` state the base and what it sets, the three overlays that refer to it, which environment needs the setting and that none of the overlays sets its own value for that field (`-q2` also states production's existing replica patch and that dev and staging keep their limit), which the base distractor depends on; `fix-from-the-deployed-tag-q1` and `-q2` state the tag production tracks, that your team pushed it and others have seen it (the move distractor depends on it), what main carries besides the fix, that the fix does not depend on it (`-q2` also that v2.3.0 holds the patch the fix changes), and that production needs the fix but not that change (the main-tag distractor depends on it); `trust-the-verified-signature-q1` and `-q2` state the author line (of the commit, or of the commit the tag points to), that the commit or tag carries an SSH signature, that SSH signatures are verified against the allowed signers file and what that file lists; `start-at-the-tracked-revision-q1` and `-q2` state that the Argo CD application deploys the environment's Kustomize overlay and uses automated sync, what the live ConfigMap or Deployment still shows, and ask what you check first when following the path of intent |
| git-deep-dive-advanced-merging (new after the base, Git Deep Dive 2) | 8 | 0 | `predict-the-graph-after-a-merge-q1` and `-q2` state the branch you are on, a clean working tree, that the incoming branch gained commits and the current branch gained none since it was created from or branched with the other, and the exact command; `read-the-index-stages-q1` and `-q2` state the branch you are on, the branch you merge, that Git stopped on a text conflict and that git ls-files -u lists stages 1, 2 and 3 (q2 also gives each version's replica count, which every option's explanation names); `validate-a-two-file-resolution-q1` and `-q2` state which file conflicted, how each was resolved, the Secret the Deployment reads, the generator the Kustomization keeps and that no other file generates or defines that Secret; `audit-a-merge-resolution-q1` and `-q2` state that M is a two-parent merge, which file and hunk conflicted and which parent's version the resolver kept unchanged, the fact the dense combined diff distractor depends on |
| modern-devops-module-1.1 (new after the base, Modern DevOps 1.1) | 8 | 0 | `finish-the-interrupted-worker-q1` and `-q2` state that the job's create step makes a new worker each time it runs, that the crash left one production worker and how far the job got, that staging has a configured worker named preview, and that the goal is one worker in total, which the rerun and staging distractors depend on; `keep-a-confirmed-live-value-q1` and `-q2` state the file value, the live value and the record (an incident record, a later approved deployment) that shows the live value is intended to stay in this environment, and ask for a plan for the next apply, so applying the file as it is answers the question; `name-the-environment-difference-q1` and `-q2` state the repository layout (one shared module, a root for each environment with its own state) and what differs, in terms the lesson teaches; `read-readiness-from-status-q1` and `-q2` ask which read reports how many of the replicas are ready and state the replicas the file asks for and that the API accepted the change, with option labels that name each read without saying what it reports |
| modern-devops-module-1.2 (new after the base, Modern DevOps 1.2) | 8 | 0 | `hand-off-a-revision` states the application uses automated sync and where it reads its desired state; `separate-commit-access` names the working groups and the repository-level grant; `retire-a-managed-resource` identifies Argo CD, its automated-sync defaults and a revision that leaves the application with resources; `read-a-drift-preview` names the exact comparison, default diff tool and exit status |
| modern-devops-module-1.4 (new after the base, Modern DevOps 1.4) | 14 | 0 | `query-the-unnamed-event` states the series name and labels and that the event has no label there; `parent-span-and-trace` gives every SpanId, ParentSpanId and TraceId the options compare, including the empty parent and the log that carries a different trace id; `rate-before-the-sum` states the value that can fall, or the buckets and the sum, and for the query items states the restart and whether le is kept; `name-the-log-fields` lists the fields already present and the one that is absent, or the raw line with no field names; `budget-the-success-target` states the baseline target, what is high, and which success condition is being scored |
| modern-devops-module-1.5 (new after the base, Modern DevOps 1.5) | 10 | 0 | `follow-a-request` names the standard database supplied by the platform. `map-responsibilities` states what the platform already offers and what it lacks. `name-the-problem` locates each reported symptom in an application customers are using. `read-platform-measures` specifies the same team group, what they used during the trial, and the later use the measure needs to show. `pick-an-investment` gives the repeated deployment work and the goal that would justify the choice. |
| modern-devops-module-1.6 (new after the base, Modern DevOps 1.6) | 12 | 0 | `pin-the-image` states both stored names, that one has a digest and one does not, and that the registry then moves the tag. `read-a-build-level` states that the record is signed, that a hosted build platform generated it, and that it names the builder, the process and the inputs. `hostpath-under-baseline` states the Baseline policy, a false privileged field and a hostPath volume. `enforce-and-the-deployment` states enforce set to baseline, no exemption, and a Deployment template with privileged true. `base64-and-encryption` states the base64 value and the claim that the encoding is encryption. `cluster-admin-scope` states both binding kinds, the shared role name and the namespace. |
| philosophy-design-module-1.2 (new after the base, Philosophy & Design 1.2) | 8 | 0 | `what-the-method-changes-q2` states that kubectl scale set the desired count in the API, which its answer depends on; `make-a-live-change-last-q1` and `-q2` state the count the file declares; `trace-the-failure-to-its-template-q2` states that the replacement for a deleted Pod waits with the same error |
| philosophy-why-kubernetes-won (rebuilt after the base, Philosophy & Design 1.1) | 4 | 0 | `who-maintains-java-q1` states the JAR and who keeps Java updated on the machines, and leaves where each platform puts the runtime to the learner; `type-and-controller-q1`: "a report object" belongs to the resource type the same stem installs |

## 3. Rewritten stems

Only the stem text changed. Options, explanations, claim IDs and unit ids are unchanged, and no rewrite made an
option untrue. Each new stem is in the second person, states every fact its answer and distractors depend on, and
does not name the answer.

| Item | Before | After | Why it failed |
|---|---|---|---|
| `k8s-basics-1-1-r1-nodes-for-the-test-q2` | You deploy two replicas on that two-worker cluster, and both are Ready. Have you shown that they run on different workers? | You create a kind cluster with two workers and deploy two replicas to it, and both are Ready. Have you shown that they run on different workers? | "that two-worker cluster" points at item 1 and the example |
| `cn101-1-1-r2-image-and-settings-q1` | After you add the missing library to the image, the service starts on the test server but connects to the wrong database address. What do you change? | Your service fails on a test server because its image lacks a library. After you add that library to the image, the service starts there but connects to the wrong database address. What do you change? | "the missing library" and "the test server" come from the idea's story, which the review hides |
| `cn101-1-5-r1-ask-the-owner-q1` | During the pilot, catalog needs to know whether a particular preview is ready. How should catalog find out? | You have moved preview generation out of a monolith into its own preview service. The catalog service submits an image, and the preview service accepts the job and returns a status URL for it. How should catalog find out whether that preview is ready? | "the pilot" and "catalog" come from the idea, and the correct option uses a status URL the stem never mentioned |
| `cn101-1-5-r1-way-back-q1` | Previews pass the agreed wait limit, and the monolith can still take requests. What happens to new preview requests and to jobs already accepted? | Your team pilots a new preview service beside its monolith. A routing layer sends each new preview request to one or the other, and jobs the new service accepts wait in its worker’s queue. Before the pilot, the team agreed on the longest preview wait it would accept. Previews now take longer than that, while the monolith can still take requests. What should happen to new preview requests and to jobs already accepted? | "the agreed wait limit" and "the monolith" come from the idea, and the options depend on a routing layer and a worker queue the stem never mentioned |

In `ask-the-owner-q1` the stem now states the status URL because the correct option depends on it. It states the
acceptance just as plainly, which is what the second distractor relies on, so the learner still has to know which
of the two shows that the preview is ready. In `way-back-q1` the question now asks what *should* happen, because the
answer is the response the team planned before the pilot.

## 4. Pair classification (V, B, D)

Sentence numbers count the unit's `idea` from 1, splitting after each `.`, `!` or `?` followed by a space.

- **V**: both items are answered from the same sentence or sentences, in different situations.
- **B**: the items are answered from different sentences, and the idea states, in a sentence of its own, one choice
  whose branches those sentences are. Each item takes a different branch.
- **D**: the items are answered from different sentences, and no sentence of the idea frames them as branches of one
  choice.

B and D have the same consequence under R6: two groups, both items asked every review until each has its own variant,
and two variants to write. Moving a unit between B and D therefore changes no estimate. Only V rotates.

| Unit | Class | Section 4.2 | Item 1 is answered from | Item 2 is answered from |
|---|---|---|---|---|
| `ztt-0-9-r1-when-install-needs-sudo` | B | B, confirmed | S2, S4: APT needs root; plain `apt install` stops with an error | S5–S7: Homebrew installs without `sudo`; adding it is not harmless. Choice: S1 ("depends on the package manager") |
| `ztt-0-9-r1-refresh-then-upgrade` | D | B, corrected | S5–S6: `apt upgrade` never removes a package; `full-upgrade` can | S1–S2: refreshing is its own step, and upgrades work from what it downloaded. No sentence frames the two as one choice |
| `ztt-0-9-r1-which-htop` | B | B, confirmed | S5: `apt-cache policy` compares installed and candidate | S3: `command -v` reports what the shell runs. Choice: S2 ("pick the command that answers yours") |
| `cn101-1-2-r1-compose-or-kubernetes` | D | D, confirmed | S4: services call each other by service name; the host uses the published port | S5: replicas on a pool of machines with recovery are a job for Kubernetes |
| `cn101-1-4-r1-security-stage` | B | B, confirmed | S3: admission rejects a request before it is stored | S2: the image scanner checks the built image. Choice: S1 and S5 (match the problem to the point) |
| `k8s-basics-1-1-r1-who-has-the-work` | D | D, confirmed | S3, with S4: controllers create the Pod object; only node selection waits for the scheduler | S7–S8: a Pending Pod with a node is the kubelet's work, not the scheduler's |
| `k8s-basics-1-1-r1-nodes-for-the-test` | D | D, confirmed | S2–S4: one node serves the API; add workers to test placement | S5: extra nodes impose no placement rule, so check where each replica runs |
| `k8s-basics-1-1-r1-find-the-failing-layer` | B | B, confirmed | S3: Docker client without a server: check the Docker context and engine | S5: API answers, node `NotReady`: `kubectl describe node`. Choice: S2 (find the failing layer) |
| `k8s-basics-1-2-r1-where-the-command-goes` | D | B, corrected | S3–S4: with no flag, kubectl reads the context's namespace | S5: `--context` and `-n` name the target for one invocation (S3 for one distractor). No sentence frames the two as one choice |
| `k8s-basics-1-2-r1-next-check-by-symptom` | B | B, confirmed | S5: a restarted container: last state and `--previous` logs | S2: no node: the scheduler's reason (S6 for one distractor). Choice: S1 ("Different observations point to different first checks") |
| `k8s-basics-1-3-r1-running-is-not-ready` | V | V, confirmed | S3, S4: liveness restarts; readiness removes the Pod from new traffic | S4, S3: the same two sentences, applied to choosing the probe |
| `k8s-basics-1-4-r1-selector-matches-template` | D | D, confirmed | S5: the API rejects a selector that misses the template labels | S6–S7: the selector cannot change in place; plan a replacement |
| `k8s-basics-1-4-r1-scale-through-deployment` | D | B, corrected | S4–S5: the Deployment sets its ReplicaSet's count back | S2: scaling grows the same ReplicaSet and starts no revision. No sentence frames the two as one choice |
| `k8s-basics-1-4-r1-stuck-rollout-cause` | D | B, corrected | S5: no node: the scheduler's reason and requests against capacity | S8, with S2: correct the image or undo, since Kubernetes does not undo. Item 2 asks for the fix, not for a branch of the S5–S7 check map |
| `k8s-basics-1-6-r1-find-the-missing-input` | D | B, corrected | S2: references resolve in the Pod's own namespace | S4: `optional` lets the container start without the value. No sentence frames the two as one choice |
| `k8s-basics-1-6-r1-when-values-change` | D | D, confirmed | S3: a running container keeps its environment | S5: a `subPath` mount gets no updates; a replacement Pod does |
| `k8s-basics-1-7-r1-selectors-and-absent-keys` | D | new | S3–S4: requirements combine with AND; `notin` matches an absent key | S2, S5–S6: a Service uses every matching Pod; membership is not traffic share |
| `k8s-basics-1-7-r1-label-or-annotation` | D | new | S2, S4: label selectors read labels, so a key under annotations is missed | S6 (with S3, S5): a value needed only after finding the object is an annotation with a tool-owned prefix |
| `k8s-basics-1-7-r1-refused-at-admission` | D | new | S2–S4: a Pod over the quota is refused at create, after LimitRange defaults | S5: LimitRange defaults do not rewrite existing Pods |
| `k8s-basics-1-8-r1-version-kind-and-nesting` | D | new | S3, S5: discovery maps the pair before submission, so `v1` with `Deployment` fails there | S7 (S8 for one distractor): `image` belongs in a container entry of the template's spec |
| `gdd-3-r1-rewrite-what-nobody-depends-on` | D | new | S3: a reworded message and replayed descendants give each later commit a new identity | S6 (S7 for one distractor): with someone depending on the commits, merge to bring in upstream changes |
| `gdd-3-r1-read-the-replay-plan` | D | new | S3–S5: reword sets the message, fixup folds and discards its message, drop omits | S4: squash folds the same change but opens the combined message |
| `gdd-3-r1-split-at-an-edit-stop` | D | new | S7 (S3 for one distractor): commits made without the reset are appended after the original | S4–S5: the mixed reset leaves files in the working tree, added files untracked |
| `gdd-3-r1-decide-at-each-stop` | D | new | S4 (S3 for one distractor): the next commit can conflict on the same lines | S7 (S5–S6 for the distractors): abort on a wrong branch or range |
| `gdd-3-r1-move-off-a-squashed-base` | D | new | S4–S5 (S3 for one distractor): the three --onto roles select the commits after the old base | S6: the old upstream is the parent of the first dependent commit |
| `gdd-5-r1-each-checkout-has-its-own-index` | V | new (written with its variant) | S3, S5: each checkout has its own index, and the cached diff compares it with that checkout’s HEAD (the feature checkout) | S3, S5: the same sentences, applied to the new checkout |
| `gdd-5-r1-match-the-cleanup-to-the-directory` | V | new (written with its variant) | S4 (S6 for one distractor): files moved outside Git and still present: repair, not prune | S4 (S5 and S6 for the distractors): the same decision when a prune preview lists the moved checkout |
| `gdd-5-r1-recover-on-the-original-base` | V | new (written with its variant) | S4–S5 (S6 for one distractor): stash branch in a clean linked checkout, after a conflicting pop | S4–S5 (S6 for one distractor): the same sentences, for an older entry while the current checkout stays unchanged |
| `gdd-5-r1-smallest-boundary-that-fits` | V | new (written with its variant) | S5 (S3–S4 for the distractors): different values of one branch name need a separate clone | S5 (S3–S4 for the distractors): the same sentence when one task moves main and the other keeps it |
| `gdd-5-r1-check-the-hotfix-from-the-feature-checkout` | V | new (written with its variant) | S3 (S4 for one distractor): shared branch refs let git show read the hotfix file from the feature checkout | S3 (S4 for one distractor): the same check when the hotfix checkout holds a later uncommitted edit |
| `pd-1-2-r1-what-the-method-changes` | V | new (written with its variant) | S3 (S4 for one distractor): the ReplicaSet controller reconciles either Deployment | S3: the same sentence, for a command-made Deployment whose count a scale set |
| `pd-1-2-r1-predict-the-replacement` | V | new (written with its variant) | S3: the desired count stays and a new Pod replaces the deleted one | S3 (S4 in the feedback): the same sentence after a node loses power |
| `pd-1-2-r1-make-a-live-change-last` | V | new (written with its variant) | S2, S4: record the lasting count in the reviewed manifest before the next apply | S2, S4: the same sentences for a nightly apply after an outage |
| `pd-1-2-r1-trace-the-failure-to-its-template` | V | new (written with its variant) | S3-S4 (S5 for one distractor): follow owner references to the template | S3-S4: the same sentences for an image pull error |
| `gdd-4-r1-what-each-reset-mode-keeps` | V | new (written with its variant) | S3 (S4–S5 for the distractors): a soft reset leaves the index unchanged, so the commit's changes stay staged | S3 (S4–S5 for the distractors): the same sentence when two commits are combined into one |
| `gdd-4-r1-branch-at-the-old-tip` | V | new (written with its variant) | S3–S5: the entry just below the reset line names the old tip, and a branch there keeps it | S3–S5: the same sentences when a new commit follows the reset |
| `gdd-4-r1-revert-a-shared-merge` | V | new (written with its variant) | S2–S5: revert a shared merge with -m naming the previous tip | S2–S5: the same sentences when two commits follow the merge on another shared branch |
| `gdd-4-r1-where-a-restore-writes` | V | new (written with its variant) | S5 (S6 for one distractor): a restore without --staged leaves the index, which a commit records | S5 (S6 for one distractor): the same sentence for a deleted file restored from its deleting commit's parent beside a staged edit, predicting what the next commit records |
| `gdd-4-r1-pick-in-dependency-order` | V | new (written with its variant) | S2–S3: pick the commit that adds the file before the one that changes it | S2–S3: the same sentences for one fix that needs an earlier commit from a longer branch |
| `gdd-6-r1-choose-the-classifier-status` | V | new (written with its variant) | S2-S4: a revision that cannot run the test gets 125, skip | S2-S4: the same sentences when a build fails before the routing test |
| `gdd-6-r1-trace-a-line-behind-an-edit` | V | new (written with its variant) | S3 (S4 for the distractors): -w passes over a whitespace-only commit | S3 (S4 for the distractors): the same sentence for a formatter commit followed by edits to other lines |
| `gdd-6-r1-find-a-changed-value` | V | new (written with its variant) | S2-S3 (S4 for one distractor): -G selects a value change that keeps the count | S2-S3 (S4 for one distractor): the same sentences when only the new value is known, within a tag range |
| `gdd-6-r1-check-a-commit-against-the-window` | V | new (written with its variant) | S3: the committer date decides, so a commit committed after the window is left out | S3: the same sentence for a commit authored before the window and committed inside it |
| `gdd-7-r1-read-a-branch-tip` | V | new (written with its variant) | S5: the lookup reads the tip on origin | S5: the same lookup from a clone that has been offline |
| `gdd-7-r1-check-your-fork-history` | V | new (written with its variant) | S5: the range lists commits on local main absent from the fetched project | S5: the same range during an audit of a fork whose tip matches local main |
| `gdd-7-r1-predict-a-review-push` | V | new (written with its variant) | S5–S6: a saved value that differs from the remote tip leaves the branch unchanged after another push and a local fetch | S5–S6: the same comparison after the maintainer moves the branch to an older commit |
| `gdd-7-r1-stage-changes-for-review` | V | new (written with its variant) | S5: predict the staged hunk from the replies | S5: choose replies when the hunk you want comes second |
| `gdd-7-r1-read-a-release-signal` | V | new (written with its variant) | S3–S4: the marker signals a major change in a fix title | S3–S4: the same rule for a feat message with the marker in its footer |
| `gdd-2-r1-predict-the-graph-after-a-merge` | V | new (written with its variant) | S2-S3 and S5 (S4 for one distractor): a current tip that is an ancestor of the incoming tip fast-forwards with no merge commit | S2-S3 and S5 (S4 for one distractor): the same sentences for an automation job that brings deploy up to release |
| `gdd-2-r1-read-the-index-stages` | V | new (written with its variant) | S2-S3: stage 3 holds the incoming side, which :3: prints | S2-S3: the same sentences when the version is known by its replica count |
| `gdd-2-r1-validate-a-two-file-resolution` | V | new (written with its variant) | S4 (S2-S3 for the situation): rendering exposes a reference to a Secret nothing generates, and a schema check does not | S4: the same sentence when the generator was renamed on the incoming side and the Deployment merged cleanly |
| `gdd-2-r1-audit-a-merge-resolution` | V | new (written with its variant) | S5 (S2-S4 for the distractors): the remerge diff shows how a two-parent merge's conflict was resolved | S5 (S2-S4 for the distractors): the same sentences when the resolver kept the incoming side's version |
| `gdd-8-r1-read-the-cone` | V | new (written with its variant) | S3: cone mode includes the named directory, the files directly inside each parent and the top-level files | S3: the same sentence with two parent levels |
| `gdd-8-r1-keep-the-commits-a-job-reads` | V | new (written with its variant) | S5 with S2-S3 (S4 for one distractor): a job that reads history gets a blobless clone, not a depth-one clone | S5 with S2-S3 (S4): the same sentences when the job also reads old file contents |
| `gdd-8-r1-track-before-the-first-archive` | V | new (written with its variant) | S4 with S2 (S3 and S5 for the distractors): versions committed before a tracking rule stay ordinary blobs that a full clone transfers | S4 with S2 (S3): the same sentences when a later commit deleted the file |
| `gdd-8-r1-choose-submodule-or-subtree` | V | new (written with its variant) | S4 (S2-S3 for the distractors): a subtree for files every clone should contain | S4 (S2-S3): the same sentence when a teammate proposes switching a working subtree to a submodule |
| `gdd-8-r1-pack-and-write-the-graph` | V | new (written with its variant) | S2 (S3-S4 for the distractors): one git gc packs loose objects and writes the commit-graph | S2 (S3-S4): the same sentences when a commit-graph already exists |
| `gdd-9-r1-read-staged-content` | V | new (written with its variant) | S2–S4: the hook reads the staged text after a later edit and the stem gives the condition for rejection | S2–S4: identify the file state the hook reads when the text in the editor differs |
| `gdd-9-r1-check-the-final-message` | V | new (written with its variant) | S2–S3: select the hook that reads a message composed in the editor and can reject it | S2–S3: select the same hook when editing the suggested message for a resolved merge |
| `gdd-9-r1-read-a-replayed-resolution` | V | new (written with its variant) | S3–S4: predict the worktree and index states after a merge replay | S3–S4: predict those states after a replay during a paused rebase |
| `gdd-9-r1-share-a-hooks-directory` | V | new (written with its variant) | S2–S4: predict whether the shared file, local file, or both run | S2–S4: predict which rule controls a commit after someone edits the local file alone |
| `gdd-9-r1-diagnose-a-quiet-hook` | V | new (written with its variant) | S3–S4: predict what Git does with an installed file whose executable bit is unset | S3–S4: apply the same rule to tell whether a successful commit established that its message passed the check |
| `gdd-10-r1-patch-the-one-environment` | V | new (written with its variant) | S3 (S4 for the distractors): one environment's difference goes into a patch in its overlay | S3 (S4 for the distractors): the same sentences when the overlay already has a patch for another field |
| `gdd-10-r1-fix-from-the-deployed-tag` | V | new (written with its variant) | S4 (S2 for the answer's reason; S3 and S5 for the distractors): branch from the deployed tag, apply the fix and release it under a new tag | S4 (S2; S3 and S5): the same sentences when the fix is not written yet and you choose where to make it |
| `gdd-10-r1-trust-the-verified-signature` | V | new (written with its variant) | S3 and S5 (S2 and S4 for the distractors): a signature that git verify-commit accepts against the allowed signers file shows a trusted key signed | S3 and S5 (S2 and S4): the same sentences for a release tag checked with git tag -v |
| `gdd-10-r1-start-at-the-tracked-revision` | V | new (written with its variant) | S2 (S3 and S4 for the distractors): the path of intent starts with the tracked revision | S2 (S3 and S4): the same sentences when a new image was pushed to the registry |
| `md-1-1-r1-finish-the-interrupted-worker` | V | new (written with its variant) | S3 (S4 for one distractor): a retry checks the settings on the existing worker and applies the missing configuration | S3 (S4 for one distractor): the same sentence when two of three settings were attached |
| `md-1-1-r1-keep-a-confirmed-live-value` | V | new (written with its variant) | S3 (S4 for the distractors): an incident record shows the live value is intended to stay, so it goes into the declaration before the next apply | S3 (S4 for the distractors): the same sentences when a later approved deployment confirms the value for future deploys |
| `md-1-1-r1-name-the-environment-difference` | V | new (written with its variant) | S2-S3 (S5 for one distractor): a replica difference becomes an input each environment root passes to the shared module | S2-S3 (S5 for one distractor): the same sentences for a production-only extra connection source |
| `md-1-1-r1-read-readiness-from-status` | V | new (written with its variant) | S2 and S4: status carries the ready count, separate from the spec and the accepted apply | S2 and S4: the same sentences for a scale-up of an existing Deployment |
| `md-1-2-r1-separate-commit-access` | V | new (written with its variant) | S2–S4: choose a layout for two services with separate release responsibilities | S2–S4: apply the same grant rule when reevaluating an existing repository |
| `md-1-2-r1-hand-off-a-revision` | V | new (written with its variant) | S2–S3: identify the handoff the release job sends with automated sync | S2–S3: use the same handoff to decide which access the job needs |
| `md-1-2-r1-retire-a-managed-resource` | V | new (written with its variant) | S3–S4: automated pruning enables deletion of a retired Deployment | S3–S4: use the same rule for the old Deployment when a new one replaces it |
| `md-1-2-r1-read-a-drift-preview` | V | new (written with its variant) | S3: read exit status 1 as a difference from the live object before an incident repair | S3: classify the same exit status as a difference in a release job’s log |
| `md-1-5-r1-follow-a-request` | V | new (written with its variant) | S3: compare ways a portal form can deliver a standard database | S3: match a test database request path to self-service |
| `md-1-5-r1-map-responsibilities` | V | new (written with its variant) | S3: keep the common platform workflow while taking on a graph database | S3: set the same ownership boundary for a search team's specialized store |
| `md-1-5-r1-name-the-problem` | V | new (written with its variant) | S3: distinguish production diagnosis from platform and delivery work after checkout errors | S3: distinguish the same work after reports of slow search |
| `md-1-5-r1-read-platform-measures` | V | new (written with its variant) | S3: measure returning use after teams launch new services | S3: measure returning use of a test environment path |
| `md-1-5-r1-pick-an-investment` | V | new (written with its variant) | S3: focus an investment on repeated creation of deployment scripts | S3: focus an investment on repeated maintenance of delivery steps |
| `k8s-basics-1-5-r2-first-broken-link` | B | new (#4438) | S3: a selector that matches no Pods leaves the slices with no endpoints while DNS still resolves | S4, with S2: an unready selected Pod can appear with ready set to false, and ordinary routing uses the ready endpoints. Choice: S1–S2 (find the first broken link along the request's links) |

**Totals:** 20 multi-item units, all with two items: V 1, B 5, D 14. Against section 4.2, the 16 units still
registered keep their V-or-not status. Five B rows become D, because no sentence of their idea frames the two items
as branches of one choice. Section 4.2 also listed three Kubernetes Basics 1.5 units, which are not registered at
the base. The three Kubernetes Basics 1.7 units and the Kubernetes Basics 1.8 unit are new rows. The rebuilt
Kubernetes Basics 1.5 pack (#4438) adds one B row after the base; its other five units have one item each.

## 5. Giveaway census

Section 4.2's class F4: text shown between a unit's scored items. Today the player shows the first item's
explanations before the second item, so each row reads item 1's option explanations against item 2's answer.
R4 and R5 (DD-3) defer all of it in reviews, and section 8 of the design rules out explanation rewrites, so this
census records exposure and changes no content.

| Unit | Item 1 text shown before item 2 | Result | Section 4.2 |
|---|---|---|---|
| `ztt-0-9-r1-when-install-needs-sudo` | "Homebrew installs formulae into its own prefix without `sudo`" | answers item 2 | confirmed |
| `ztt-0-9-r1-refresh-then-upgrade` | "`apt update` only downloads package information from the configured sources. Installing the upgrades is a separate step." | answers item 2 | confirmed |
| `ztt-0-9-r1-which-htop` | "`command -v` reports what the shell would run for the name, such as a file path" | answers item 2 | confirmed |
| `cn101-1-4-r1-security-stage` | "The scanner checks the built image for known vulnerabilities" | answers item 2 | confirmed |
| `k8s-basics-1-1-r1-find-the-failing-layer` | "Node conditions need an API that answers and a node that exists." | answers item 2 | confirmed |
| `k8s-basics-1-2-r1-next-check-by-symptom` | "The scheduler's reason is the first check for a Pod with no node assignment and a scheduling event." | answers item 2 | confirmed |
| `k8s-basics-1-6-r1-find-the-missing-input` | "Optional lets the container start without the value, so the application would still lack the setting it needs." | answers item 2 | confirmed |
| `k8s-basics-1-1-r1-who-has-the-work` | "Selecting a node is the scheduler's job, so the Pod waits for an assignment." | hints | confirmed |
| `k8s-basics-1-2-r1-where-the-command-goes` | "Run the listing again with -n shop." gives the `-n` half of item 2's answer, not `--context` | hints | confirmed |
| `k8s-basics-1-4-r1-scale-through-deployment` | "A template change starts a rollout" implies that scaling starts no new revision | hints | confirmed |
| `k8s-basics-1-3-r1-running-is-not-ready` | "Readiness failure by itself leaves the existing container running, and the unready Pod is not an eligible backend" states the rule item 2 applies, as expected in a V unit | hints | corrected (absent) |
| `k8s-basics-1-4-r1-selector-matches-template` | "The selector has to match the Pod template labels." rules out item 2's template-label distractor, not its answer | hints | corrected (absent) |
| `k8s-basics-1-7-r1-label-or-annotation` | "Annotations do not participate in label selection." points away from a label, not to the tool-owned prefix | hints | new |
| `cn101-1-2-r1-compose-or-kubernetes` | Item 1's explanations cover Compose addresses only. The idea's S5 answers item 2 | idea answers item 2 | confirmed (reviewer's row) |
| `k8s-basics-1-1-r1-nodes-for-the-test` | nothing about checking placement | none | confirmed (absent) |
| `k8s-basics-1-4-r1-stuck-rollout-cause` | "An image pull failure belongs to a Pod that already has a node." says nothing about the fix | none | confirmed (absent) |
| `k8s-basics-1-6-r1-when-values-change` | "Eventual updates apply to files in an ordinary volume." does not cover `subPath` | none | confirmed (absent) |
| `k8s-basics-1-7-r1-selectors-and-absent-keys` | selector matching only | none | new |
| `k8s-basics-1-7-r1-refused-at-admission` | quota admission only | none | new |
| `k8s-basics-1-8-r1-version-kind-and-nesting` | discovery only | none | new |
| `k8s-basics-1-5-r2-first-broken-link` | "A selected Pod that is not ready can appear in the slices with ready set to false." states item 2's situation, not that ordinary routing uses the ready endpoints | hints | new (#4438) |

**Totals:** 7 answer item 2, 6 hint at it, 1 is answered by the idea, and 6 show nothing. Section 4.2's seven
direct rows all hold. Of its four hint rows, three hold and the fourth (`k8s-basics-1-5-r1-selector-and-ports`) is
not registered at the base. Two registered units it did not list also hint, and so does one new unit. The rebuilt
Kubernetes Basics 1.5 unit (#4438), added after the base, also hints.

## 6. Variant estimate

The estimate is one variant per single-item unit, plus one per item of each B or D unit, and none for a V unit. The
script below reads `src/data/daily/registry.ts` and every pack file it registers. It fails if a multi-item unit has
no class, or if a classified unit is no longer registered, so it cannot silently skip a pack.

**At `b53c1a503`: 163 variants.** That is 125 single-item units plus 2 items in each of 19 B or D units. It replaces
section 4.2's hand figure (158–164 at `87e071461`). That figure counted Kubernetes Basics 1.5, which is not
registered at this base, and did not count Kubernetes Basics 1.8, which is. When the Kubernetes Basics 1.5 rebuild
lands, add its multi-item units to `CLASS` and run the script again.

Output at `b53c1a503`:

```json
{"packs":28,"units":145,"items":165,"singleItemUnits":125,"multiItemUnits":20,"V":1,"B":5,"D":14,"variants":163}
```

**With the Kubernetes Basics 1.5 rebuild registered (#4438): 170 variants.** Its five single-item units and the two
items of its B unit add seven. Output with `k8s-basics-1-5-r2-first-broken-link` in `CLASS`, at that PR's pack head:

```json
{"packs":29,"units":151,"items":172,"singleItemUnits":130,"multiItemUnits":21,"V":1,"B":6,"D":14,"variants":170}
```

**With the Philosophy & Design 1.3 pack registered (`philosophy-study-scope`): 174 variants.** Its four units have
one item each, so none is classified and `CLASS` is unchanged. Output at that PR's pack head:

```json
{"packs":30,"units":155,"items":176,"singleItemUnits":134,"multiItemUnits":21,"V":1,"B":6,"D":14,"variants":174}
```

**With the rebuilt Philosophy & Design 1.1 pack registered (`philosophy-why-kubernetes-won`): 178 variants.** Its
four units have one item each, so `CLASS` is unchanged. Output at that PR's pack head:

```json
{"packs":31,"units":159,"items":180,"singleItemUnits":138,"multiItemUnits":21,"V":1,"B":6,"D":14,"variants":178}
```

**After the learner-voice revision of the Kubernetes Basics 1.1, 1.2 and 1.4 packs: still 178 variants.** Every
unit's text was rewritten, so the units got new ids (`r1` to `r2`; a retired id is never reused, pack-spec §3). Each
two-item unit keeps the same pair of questions answered from the same idea sentences, so its class carries over and
`CLASS` only changes the eight keys. The sections above keep the `r1` ids they audited at their base. Output at that
PR's pack head:

```json
{"packs":31,"units":159,"items":180,"singleItemUnits":138,"multiItemUnits":21,"V":1,"B":6,"D":14,"variants":178}
```

**With the rebuilt Git Deep Dive 3 pack registered (`git-deep-dive-interactive-rebasing`): 189 variants.** Its one
single-item unit adds one, and its five two-item units, all D (section 4), add two each. Output at that PR's pack head:

```json
{"packs":32,"units":165,"items":191,"singleItemUnits":139,"multiItemUnits":26,"V":1,"B":6,"D":19,"variants":189}
```

**With the Git Deep Dive 5 pack registered (`git-deep-dive-worktrees-stashing`): still 189 variants.** It is the first
pack written with its variants (pack-spec §3, Q9): each of its five units has one original item and one `variantOf` item
answered from the same idea sentences, so each unit is V (section 4) and adds no variant to write. Output at that PR's
pack head:

```json
{"packs":33,"units":170,"items":201,"singleItemUnits":139,"multiItemUnits":31,"V":6,"B":6,"D":19,"variants":189}
```

**With the Philosophy & Design 1.2 pack registered (`philosophy-design-module-1.2`): still 189 variants.** Its four
units each have one original item and one `variantOf` item answered from the same idea sentences, so each is V
(section 4) and adds no variant to write. Output at that PR's pack head:

```json
{"packs":34,"units":174,"items":209,"singleItemUnits":139,"multiItemUnits":35,"V":10,"B":6,"D":19,"variants":189}
```

**With the rebuilt Git Deep Dive 4 pack registered (`git-deep-dive-undo-recovery`): still 189 variants.** Its five
units each have one original item and one `variantOf` item answered from the same idea sentences, so each is V
(section 4) and adds no variant to write. Output at that PR's pack head:

```json
{"packs":35,"units":179,"items":219,"singleItemUnits":139,"multiItemUnits":40,"V":15,"B":6,"D":19,"variants":189}
```

**With the Git Deep Dive 6 pack registered (`git-deep-dive-troubleshooting`): 178 variants.** Its four units each
have one original item and one `variantOf` item answered from the same idea sentences, so each is V (section 4) and
adds no variant to write; the drop from 189 is the withdrawn Git Deep Dive 3 pack's eleven items, which leave the count
while it is withdrawn. The Git Deep Dive 3 pack (`git-deep-dive-interactive-rebasing`) was withdrawn by
#4515 while its lesson awaits re-acceptance, so its five `CLASS` keys are kept for its re-registration and the script's
stale-key check reports them; with that check reporting instead of throwing, the output at that PR's pack head is:

```json
{"packs":35,"units":177,"items":216,"singleItemUnits":138,"multiItemUnits":39,"V":19,"B":6,"D":14,"variants":178}
```

**With the Git Deep Dive 2 pack registered (`git-deep-dive-advanced-merging`): still 189 variants.** Its four
units each have one original item and one `variantOf` item answered from the same idea sentences, so each is V
(section 4) and adds no variant to write. The rise from 178 is the Git Deep Dive 3 pack's eleven items, which
returned with its re-registration (#4530), so its five `CLASS` keys are registered again and the stale-key check
passes without the exception the previous paragraph needed. Output at that PR's pack head:

```json
{"packs":37,"units":187,"items":235,"singleItemUnits":139,"multiItemUnits":48,"V":23,"B":6,"D":19,"variants":189}
```

**With the Modern DevOps 1.1 pack registered (`modern-devops-module-1.1`): still 189 variants.** Its four units each
have one original item and one `variantOf` item answered from the same idea sentences, so each is V (section 4) and
adds no variant to write. Output at that PR's pack head:

```json
{"packs":38,"units":191,"items":243,"singleItemUnits":139,"multiItemUnits":52,"V":27,"B":6,"D":19,"variants":189}
```

**With the Git Deep Dive 10 pack registered (`git-deep-dive-gitops-bridge`): still 189 variants.** Its four units
each have one original item and one `variantOf` item answered from the same idea sentences, so each is V (section 4)
and adds no variant to write. Output at that PR's pack head:

```json
{"packs":39,"units":195,"items":251,"singleItemUnits":139,"multiItemUnits":56,"V":31,"B":6,"D":19,"variants":189}
```

**With the Git Deep Dive 8 pack registered (`git-deep-dive-scale`): still 189 variants.** Its five units each have
one original item and one `variantOf` item answered from the same idea sentences, so each is V (section 4) and adds
no variant to write. Output at that PR's pack head:

```json
{"packs":40,"units":200,"items":261,"singleItemUnits":139,"multiItemUnits":61,"V":36,"B":6,"D":19,"variants":189}
```

**With the Git Deep Dive 7 pack registered (`git-deep-dive-remotes-prs`): still 189 variants.** Its five units
each have an original and a variant that tests the same idea. Output at that PR's pack head:

```json
{"packs":41,"units":205,"items":271,"singleItemUnits":139,"multiItemUnits":66,"V":41,"B":6,"D":19,"variants":189}
```

**With the Git Deep Dive 9 pack registered (`git-deep-dive-hooks-rerere`): still 189 variants.** Each new unit
has two items that test the same idea in different situations. The estimate records all five as V.

```json
{"packs":42,"units":210,"items":281,"singleItemUnits":139,"multiItemUnits":71,"V":46,"B":6,"D":19,"variants":189}
```

**With the Modern DevOps 1.2 pack registered (`modern-devops-module-1.2`): still 189 variants.** The four
new units each have a pair of scenarios that apply the same rule. The estimate records all four as V.

```json
{"packs":43,"units":214,"items":289,"singleItemUnits":139,"multiItemUnits":75,"V":50,"B":6,"D":19,"variants":189}
```

**With the Modern DevOps 1.5 pack registered (`modern-devops-module-1.5`): still 189 variants.** Each new unit
has two items that apply its rule in different situations. The estimate records all five as V.

```json
{"packs":44,"units":219,"items":299,"singleItemUnits":139,"multiItemUnits":80,"V":55,"B":6,"D":19,"variants":189}
```

Save the script outside the repository and run it from the repository root with
`node --experimental-strip-types variant-estimate.mjs`. Pack files import only types, so Node loads them directly.

```js
// Variant estimate for the Daily Dojo backfill (design #4417 §4.2, §7a item 4).
// Run from the repository root: node --experimental-strip-types variant-estimate.mjs
// One variant per single-item unit, plus one per item of each B or D unit; a V unit needs none.
// The class of each multi-item unit comes from the reading in docs/daily-dojo/stem-and-pair-audit.md.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const CLASS = {
  'ztt-0-9-r1-when-install-needs-sudo': 'B',
  'ztt-0-9-r1-refresh-then-upgrade': 'D',
  'ztt-0-9-r1-which-htop': 'B',
  'cn101-1-2-r1-compose-or-kubernetes': 'D',
  'cn101-1-4-r1-security-stage': 'B',
  'k8s-basics-1-1-r2-who-has-the-work': 'D',
  'k8s-basics-1-1-r2-nodes-for-the-test': 'D',
  'k8s-basics-1-1-r2-find-the-failing-layer': 'B',
  'k8s-basics-1-2-r2-where-the-command-goes': 'D',
  'k8s-basics-1-2-r2-next-check-by-symptom': 'B',
  'k8s-basics-1-3-r1-running-is-not-ready': 'V',
  'k8s-basics-1-4-r2-selector-matches-template': 'D',
  'k8s-basics-1-4-r2-scale-through-deployment': 'D',
  'k8s-basics-1-4-r2-stuck-rollout-cause': 'D',
  'k8s-basics-1-6-r1-find-the-missing-input': 'D',
  'k8s-basics-1-6-r1-when-values-change': 'D',
  'k8s-basics-1-7-r1-selectors-and-absent-keys': 'D',
  'k8s-basics-1-7-r1-label-or-annotation': 'D',
  'k8s-basics-1-7-r1-refused-at-admission': 'D',
  'k8s-basics-1-8-r1-version-kind-and-nesting': 'D',
  'k8s-basics-1-5-r2-first-broken-link': 'B',
  'gdd-3-r1-rewrite-what-nobody-depends-on': 'D',
  'gdd-3-r1-read-the-replay-plan': 'D',
  'gdd-3-r1-split-at-an-edit-stop': 'D',
  'gdd-3-r1-decide-at-each-stop': 'D',
  'gdd-3-r1-move-off-a-squashed-base': 'D',
  'gdd-5-r1-each-checkout-has-its-own-index': 'V',
  'gdd-5-r1-match-the-cleanup-to-the-directory': 'V',
  'gdd-5-r1-recover-on-the-original-base': 'V',
  'gdd-5-r1-smallest-boundary-that-fits': 'V',
  'gdd-5-r1-check-the-hotfix-from-the-feature-checkout': 'V',
  'pd-1-2-r1-what-the-method-changes': 'V',
  'pd-1-2-r1-predict-the-replacement': 'V',
  'pd-1-2-r1-make-a-live-change-last': 'V',
  'pd-1-2-r1-trace-the-failure-to-its-template': 'V',
  'gdd-4-r1-what-each-reset-mode-keeps': 'V',
  'gdd-4-r1-branch-at-the-old-tip': 'V',
  'gdd-4-r1-revert-a-shared-merge': 'V',
  'gdd-4-r1-where-a-restore-writes': 'V',
  'gdd-4-r1-pick-in-dependency-order': 'V',
  'gdd-6-r1-choose-the-classifier-status': 'V',
  'gdd-6-r1-trace-a-line-behind-an-edit': 'V',
  'gdd-6-r1-find-a-changed-value': 'V',
  'gdd-6-r1-check-a-commit-against-the-window': 'V',
  'gdd-7-r1-read-a-branch-tip': 'V',
  'gdd-7-r1-check-your-fork-history': 'V',
  'gdd-7-r1-predict-a-review-push': 'V',
  'gdd-7-r1-stage-changes-for-review': 'V',
  'gdd-7-r1-read-a-release-signal': 'V',
  'gdd-2-r1-predict-the-graph-after-a-merge': 'V',
  'gdd-2-r1-read-the-index-stages': 'V',
  'gdd-2-r1-validate-a-two-file-resolution': 'V',
  'gdd-2-r1-audit-a-merge-resolution': 'V',
  'md-1-1-r1-finish-the-interrupted-worker': 'V',
  'md-1-1-r1-keep-a-confirmed-live-value': 'V',
  'md-1-1-r1-name-the-environment-difference': 'V',
  'md-1-1-r1-read-readiness-from-status': 'V',
  'md-1-2-r1-hand-off-a-revision': 'V',
  'md-1-2-r1-separate-commit-access': 'V',
  'md-1-2-r1-retire-a-managed-resource': 'V',
  'md-1-2-r1-read-a-drift-preview': 'V',
  'md-1-5-r1-follow-a-request': 'V',
  'md-1-5-r1-map-responsibilities': 'V',
  'md-1-5-r1-name-the-problem': 'V',
  'md-1-5-r1-read-platform-measures': 'V',
  'md-1-5-r1-pick-an-investment': 'V',
  'gdd-8-r1-read-the-cone': 'V',
  'gdd-8-r1-keep-the-commits-a-job-reads': 'V',
  'gdd-8-r1-track-before-the-first-archive': 'V',
  'gdd-8-r1-choose-submodule-or-subtree': 'V',
  'gdd-8-r1-pack-and-write-the-graph': 'V',
  'gdd-9-r1-read-staged-content': 'V',
  'gdd-9-r1-check-the-final-message': 'V',
  'gdd-9-r1-read-a-replayed-resolution': 'V',
  'gdd-9-r1-share-a-hooks-directory': 'V',
  'gdd-9-r1-diagnose-a-quiet-hook': 'V',
  'gdd-10-r1-patch-the-one-environment': 'V',
  'gdd-10-r1-fix-from-the-deployed-tag': 'V',
  'gdd-10-r1-trust-the-verified-signature': 'V',
  'gdd-10-r1-start-at-the-tracked-revision': 'V',
};

const registry = readFileSync(resolve('src/data/daily/registry.ts'), 'utf8');
const exports = [...registry.matchAll(/^export \{ (\w+) \} from '\.\/([^']+)';$/gm)];
let packs = 0, units = 0, items = 0, single = 0, variants = 0;
const counts = { V: 0, B: 0, D: 0 };
const seen = new Set();
for (const [, name, file] of exports) {
  // Pack files import only types, so Node can load each one directly with type stripping.
  const pack = (await import(pathToFileURL(resolve('src/data/daily', `${file}.ts`)).href))[name];
  packs += 1;
  for (const unit of pack.units) {
    units += 1;
    items += unit.checks.length;
    if (unit.checks.length === 1) { single += 1; variants += 1; continue; }
    const cls = CLASS[unit.id];
    if (!cls) throw new Error(`unclassified multi-item unit ${unit.id}: read it and add its class`);
    seen.add(unit.id);
    counts[cls] += 1;
    if (cls !== 'V') variants += unit.checks.length;
  }
}
const stale = Object.keys(CLASS).filter((id) => !seen.has(id));
if (stale.length > 0) throw new Error(`classified units not in the registry: ${stale.join(', ')}`);
console.log(JSON.stringify({ packs, units, items, singleItemUnits: single, multiItemUnits: seen.size, ...counts, variants }));
```

## 7. The Q7a lint

`tests/daily-state.test.ts` gains one case, approved by claude-cto for this card: "every review stem stands alone with
the idea and example hidden". Its defect class is a review stem that depends on hidden context: the example, "above",
or another item. It flags "above", "the example", "previous question" and similar phrases, and a demonstrative such as
"that two-worker cluster" whose noun the stem has not introduced before it. The build-time pack validation in
`src/data/daily/packs.ts` was not used because that file is outside this card's paths (DD-1 is changing it).

On the base's pack data, before the rewrites, the case fails on exactly one stem:

```text
AssertionError: stems that refer to hidden context (pack-spec Q7a): expected [ Array(1) ] to deeply equal []
+   "k8s-basics-1-1-r1-nodes-for-the-test-q2: that two-worker cluster",
```

After the rewrites it passes, and its planted inputs pin the old stem as flagged. The lint is a backstop, not the
reading: none of the three CN101 stems in section 3 contains a phrase a pattern can find. Q7a's enforcement in the
pack spec therefore keeps the reading by the writer and the reviewer.
