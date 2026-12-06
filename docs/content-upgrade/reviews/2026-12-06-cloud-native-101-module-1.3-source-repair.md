# Cloud Native 101 1.3 source preparation (#2278)

## Baseline

The English page at main `84ffb11127c3ce67716cae5b5a25a740bad8faed` has Git blob `4c7168d4e4ad7d15695c7c5873e764095336f9e6` and SHA-256 `1f06c2ec50a31a25a35cafe46d0fa6258205f912a0167d193a9874b731c19bd9`. It has 671 lines. The November whole-page review supplies diagnostic leads. [Standing #2278 repair allowance](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627)

This module serves readers who can explain container packaging and recognize a basic Docker image or container command. The repair preserves four goals: choosing when orchestration is warranted, tracing control plane and node symptoms, predicting reconciliation, and comparing production responsibilities. The practice path uses a disposable, local cluster. Production setup and cloud account provisioning are outside the exercise.

## Baseline lab inventory

`lab_proof.py inventory` found eight Bash blocks and 16 statements in the exercise section. This pass parsed the blocks without executing them. The current workflow installs kind and kubectl and runs each proof in its own shell. The page starts by assuming a selected cluster and later assumes a separately exported context. Its setup and cleanup are conditional, so their exit status alone cannot prove the intended mutations took place.

| Block | First statement line | Expected observation and repair scope |
| --- | ---: | --- |
| 1 | 490 | Client and server version. Tie the server query to this exercise's cluster. |
| 2 | 500 | Node names and readiness. Interpret the known environment using the setup, not the name. |
| 3 | 514 | System Pods. Tie a named observation to a component's role. |
| 4 | 528 | Namespaces. Distinguish organization from access policy. |
| 5 | 544 | Successful creation of a standalone Pod in the disposable environment. Remove the dependency on an exported preexisting context. |
| 6 | 569 | The Pod's node assignment, container state and events. |
| 7 | 581 | Standalone Pod deletion completes and the Pod stays absent. Compare it to the result for a replicated workload. |
| 8 | 594 | Exercise resources are removed from the same environment. Verify cleanup explicitly. |
