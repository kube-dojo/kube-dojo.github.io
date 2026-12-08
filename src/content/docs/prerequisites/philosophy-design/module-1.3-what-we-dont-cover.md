---
title: "Module 1.3: Plan Study Scope by Goal"
slug: prerequisites/philosophy-design/module-1.3-what-we-dont-cover
sidebar:
  order: 4
revision_pending: false
---
> **Complexity**: `[MEDIUM]` - Evaluate resources and plan practice
>
> **Time to Complete**: **Study advice.** Set aside 45–60 minutes. Allow about 15 minutes to read the lesson and answer the quiz, then 30–45 minutes to evaluate four resources and revise your calendar.
>
> **Prerequisites**: [Module 1.1: Why Kubernetes Won](../module-1.1-why-kubernetes-won/) and [Module 1.2: Declarative vs Imperative - The Philosophy](../module-1.2-declarative-vs-imperative/)

## Learning Outcomes

In this module, you will practise how to:

- **Evaluate** certification study materials by separating exam scope from post-exam specialization.
- **Compare** a resource's task and depth with the chosen exam's objectives, including named tools and interfaces.
- **Design** a time-boxed learning plan that protects core Kubernetes practice from scope creep.
- **Diagnose** scope creep when team pressure, curiosity, or production tooling pulls you away from the exam.
- **Apply** a written boundary to your calendar that retains required practice and gives unrelated depth a separate learning goal.

## Why This Module Matters

Hypothetical scenario: three engineers share a certification study plan. Their team uses a managed Kubernetes service, so they spend an evening reading a guide to provider networking. At the end, they can explain what to request from the provider. They still have no exercise for diagnosing why a Service sends traffic to none of their Pods. Both activities can matter to this team. Which one goes into the next available study block, and what result would show that it was worth the time?

<a id="what-we-deliberately-skip"></a>

## Plan Scope by Goal

**Study advice.** Choose one exam and open its published objectives before setting a study calendar. For each resource, write what it asks you to do, the objective it serves, and the result you could check. If the objective asks for an explanation, record the distinction you should be able to explain. If it asks for an implementation, plan a check that distinguishes a working result from a failed one. If you have only read the resource's title, mark the mapping uncertain and inspect the task before reserving time.

**Study advice for classifying resources.** Use the flowchart to pick a category and the table to decide what evidence to keep.

```mermaid
flowchart LR
    Topic[Activity in the resource] --> Match{Practises a named objective?}
    Match -->|Yes| Practice[Exam scope]
    Match -->|No| Context{Needed to explain a named task?}
    Context -->|Yes| Support[Supporting context]
    Context -->|No| Separate[Separate learning goal]
```

| Category | Study advice for your plan | What to check |
| --- | --- | --- |
| Exam scope | An activity that matches the action and depth of a named objective | A result you could explain, inspect or reproduce |
| Supporting context | The part of a resource that helps you reason about a named task | An explanation that lets you return to the task |
| Separate learning goal | An activity with its own purpose, such as a work obligation or post-exam specialization | A revisit condition, or its own deadline if work needs it now |

**Pause and predict.** Your team's provider guide depicts the route from an external load balancer to a Kubernetes Service. You have already marked Service troubleshooting for practice. When would the guide be supporting context, and when should it go into a separate work block?

<details>
<summary>Study advice for the provider guide</summary>

If the diagram helps you explain where to start when investigating the Service, use that part to support the troubleshooting block. If the guide walks you through your provider's onboarding process, record onboarding as a work goal. In either case, keep an activity that asks you to diagnose the Service and explain what check isolates the problem.
</details>

## Exam snapshot

**Checked 2026-12-07.** The [Linux Foundation exam environment FAQ](https://docs.linuxfoundation.org/tc-docs/certification/faq-cka-ckad-cks#what-application-version-is-running-in-the-exam-environment) listed Kubernetes 1.37 for CKA, CKAD and CKS. Recheck the FAQ for the environment and the [CNCF curriculum repository](https://github.com/cncf/curriculum) for the current outline before choosing practice. The examples below use the [pinned CNCF curricula](https://github.com/cncf/curriculum/tree/f5ab45e0ed85cb38a23252a71eb05891e513da66) and the corresponding Linux Foundation exam outlines.

| Exam outline | Example objective and depth | Study advice for selecting practice |
| --- | --- | --- |
| [Certified Kubernetes Administrator (CKA)](https://training.linuxfoundation.org/certification/certified-kubernetes-administrator-cka/) | Cluster Architecture, Installation & Configuration includes configuring a highly available control plane, using Helm and Kustomize to install cluster components, and understanding extension interfaces such as the Container Network Interface (CNI). Helm installs packages. Kustomize adapts manifests. CNI defines how networking plugins connect containers to a network. | An activity that explains where the Container Network Interface (CNI) fits serves a different purpose from writing a plugin. Configuring an available control plane calls for a check of availability under a stated failure. |
| [Certified Kubernetes Application Developer (CKAD)](https://training.linuxfoundation.org/certification/certified-kubernetes-application-developer-ckad/) | Application Deployment includes using Helm to deploy existing packages. Services and Networking includes basic understanding of NetworkPolicies, which describe allowed connections to and from Pods. | An existing-package deployment and chart authoring ask for different work. A traffic-policy exercise can check whether you can explain which connections to allow. |
| [Certified Kubernetes Security Specialist (CKS)](https://training.linuxfoundation.org/certification/certified-kubernetes-security-specialist/) | Minimize Microservice Vulnerabilities names Cilium and Istio in its Pod-to-Pod encryption objective. | For the Istio part of this objective, choose a task that configures mutual TLS and checks traffic encryption. Give a general routing tutorial its own goal. |

**Study advice.** Keep the named tool or interface at the depth the objective specifies. An exam objective and a work activity can share a tool while requiring different evidence. When the outline gives an action such as *understand*, *use* or *implement*, keep the verb in your own notes so you can explain why a resource fits.

## Turn a bookmark into a practice block

Hypothetical scenario: you have two half-hour sessions for the application-deployment objective in the snapshot. One bookmark is a lab that deploys an existing Helm package. Another is a course on writing charts. The lab asks you to change a supplied setting and verify that the application responds accordingly. The chart course has a chapter on deployments, but you have only read the table of contents.

| Resource task | Worked study advice | Evidence or next action |
| --- | --- | --- |
| Deploy the existing package and change a supplied setting | Exam scope | Record the setting, the change in application behavior you expect and how you would check it. |
| Explain how the setting reaches the workload | Supporting context if the explanation helps you diagnose the lab | Explain where you would inspect the value if the application still behaved as before. |
| Write a new chart from scratch | Separate learning goal | Revisit when your team needs a chart or if inspection finds a relevant deployment exercise. |
| Deployment chapter, task unknown | Inspect before classifying | Read the actual exercise. Check whether it deploys an existing package and asks for a result you can verify. |

**Study advice.** Build a weekly plan around the checks. In a 30-minute Monday block, use up to 5 minutes to trace the setting through the workload, then reserve the rest for deploying the package and checking the result. In Wednesday's 30-minute block, diagnose a failed check or repeat the exercise. Keep Friday's 30-minute block for another named objective or to recover displaced practice. If work takes Monday, put the deployment first on Wednesday and record which follow-up will move. Each block has a stopping point you can carry into the revised calendar.

**Study advice.** Use the question each illustrative command answers to decide which task belongs in a practice block.

| Illustrative command | Question it answers |
| --- | --- |
| `kubectl version --client` | Which version of the client am I using? |
| `kubectl get pods --all-namespaces` | Which Pods does the list show across namespaces? |
| `kubectl auth can-i list pods --all-namespaces` | Does the current identity have authorization to list Pods across namespaces? |

The first checks the client. The second requests a list from the API server. The third checks authorization for the request. Notice how setup, inspection and permission checks produce different evidence.

## When work takes a study block

Hypothetical scenario: a team needs a provider incident runbook by Wednesday. An engineer has reserved Tuesday evening for Service troubleshooting and Thursday evening for an optional provider architecture talk. Tuesday is the only time the engineer can pair with the colleague who knows the incident procedure.

**Pause and predict.** Move one session to make room for the runbook. What evidence should the engineer carry into the new study block, and when should the optional talk return to the plan?

<details>
<summary>Study advice for the lost block</summary>

Use Tuesday for the runbook and put the Service exercise in the Thursday block. Move the expected troubleshooting evidence with it, for example which symptom you would reproduce and which check would distinguish a bad selection from a bad port. Keep the talk in a separate list and revisit when the team expects to change its provider design. If Thursday is also lost, mark the exam practice as an open gap and find the next available block.
</details>

**Study advice.** Write a boundary that names the displaced activity, the reason for the change and a condition for revisiting it. For example, “I’m moving Service troubleshooting to Thursday to finish the incident runbook with my teammate. I’ll return to the provider architecture talk when we start the network redesign.”

## Related lessons

- [Module 5.1: EKS Architecture & Control Plane](/cloud/eks-deep-dive/module-5.1-eks-architecture/)
- [Module 5.2: Service Mesh](/platform/toolkits/infrastructure-networking/networking/module-5.2-service-mesh/)
- [Module 3.7: CNI & Cluster Networking](/k8s/cka/part3-services-networking/module-3.7-cni/)
- [Module 8.5: Disaster Recovery: RTO/RPO for Kubernetes](/cloud/advanced-operations/module-8.5-disaster-recovery/)

## Quiz

Compare your answers with the study advice in the reveals.

<details>
<summary>A resource title includes a tool named in your exam objective. What would let you reserve a practice block for it?</summary>

Find the actual task and compare its action and depth with the published objective. For example, a chart-authoring course can use the same tool as an existing-package deployment lab while asking you to do different work. If the resource only overlaps by tool name, inspect the exercises before treating it as coverage.
</details>

<details>
<summary>Your plan assigns a single-control-plane lab to an availability objective. What evidence is missing?</summary>

The plan needs an environment where you can test whether the cluster API stays usable under a stated failure. A successful response from a healthy single control plane only checks the starting condition. Choose an exercise that suits the availability task and write which unavailable component the check would account for.
</details>

<details>
<summary>You set aside time for a policy drill but spent it watching a networking internals talk. What would you write in your tracker?</summary>

Record the policy task and its planned result as an open gap, then assign it a new block. Give the talk a purpose of its own if it helps a work responsibility or explains a decision in the drill. That prevents a completed viewing from being counted as completed policy practice.
</details>

## Hands-On Exercise: Audit Your Study Materials

**Fictional exercise premise.** A study group has three 30-minute blocks next week. The starter backlog lists fictional resources for the group to classify.

On paper or in a document, make a short decision record and a calendar for one certification. Use bookmarks you already have, tasks from the worked example, or the starter backlog. Classify the activities and plan their checks in your record.

**Study advice.** If you select a real resource, inspect its exercise before classifying it.

### Starter backlog

| Resource | Activity described |
| --- | --- |
| Networking interface explainer | Draw where a CNI plugin fits in setting up Pod networking and explain the role of the interface. |
| Plugin authoring guide | A tutorial on writing a new networking plugin. |
| Control-plane exercise | Plan how to check the cluster API while one control-plane instance is unavailable. |
| Traffic policy worksheet | Predict which Pods can connect from a set of allowed connections and compare with supplied results. |
| Encryption exercise | A lab that configures mutual TLS in Istio and checks whether traffic between workloads is encrypted. |
| Mesh routing tour | Trace how an Istio routing rule matches a request and chooses its destination. |
| Workplace onboarding guide | Document who is responsible for a managed networking change and how to ask for it. |

### Tasks

1. **Start with one resource.** Choose an exam. Write the curriculum revision and section, the resource task and the expected evidence. Explain where the task matches the objective or where the match is uncertain.
2. **Compare the work.** Add three more resources. Classify the tasks as exam scope, supporting context or a separate learning goal. For one advanced topic, identify the named exam task it could displace and explain the tradeoff.
3. **Make a calendar.** Fit named tasks and checks into the three study blocks. Record any objective you cannot fit as an open gap. Give each deferred activity a reason and a revisit condition.
4. **Respond to pressure.** Imagine that a teammate needs your first block for an urgent work task. Update your calendar. Record the displaced practice and where it goes, then write the one-sentence boundary you would send to your study group.

<details>
<summary>Hint 1: Compare the verbs</summary>

A task that asks you to explain where an interface fits can serve an understanding objective. A guide to authoring an implementation may require extra depth. Start by writing the verb in each task.
</details>

<details>
<summary>Hint 2: Make each block checkable</summary>

Start the calendar with the objective and expected evidence columns. If a block says “study networking,” replace it with an activity, a symptom or question, and what you would inspect to answer it.
</details>

<details>
<summary>Hint 3: Recover from a lost block</summary>

If the revised calendar has no room for a displaced task, keep the task and its intended check in your gap list. Add the date or event that would make you schedule it.
</details>

### Success Criteria

- [ ] You evaluated four study materials and recorded their scope, chosen depth and expected evidence, including one uncertainty or condition that could change a decision.
- [ ] At least two decisions compare the described activity with an exact published objective. Your calendar retains named tool or interface practice where the selected objective specifies it.
- [ ] Your calendar identifies what each protected block would produce or check. It distinguishes extra specialization from the practice it could displace.
- [ ] You diagnosed scope creep under team pressure. Your revised calendar and boundary identify the displaced activity, its disposition and a condition for revisiting deferred work.

<details>
<summary>Study advice from a sample calendar</summary>

A resource that deploys an existing package can serve the application-deployment objective in the snapshot. The expected evidence is the application responding differently after a documented setting change. In the new calendar, block 1 reserves time for that activity and check. Block 2 repeats the task with a supplied value changed and explains what to inspect if the result differs. Block 3 uses the policy task in the snapshot. Write which traffic should be allowed and how you would check an allowed connection and a blocked one. If a work deadline takes block 1, move the initial deployment to block 2 and schedule the repeat when time returns. If both early blocks are lost, record the deployment and its expected check as an open gap. A chart-authoring tour can stay in a separate list until the team needs a chart.
</details>

**Transfer.** Pick a resource you initially deferred. Change the goal to a current work responsibility. Reclassify the same resource for that goal, write a result you would check, and say which part of your certification plan still needs a separate block.

## Sources

- Kubernetes command references: [kubectl version](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_version/), [kubectl get](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_get/), and [kubectl auth can-i](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_auth/kubectl_auth_can-i/)

## Next Module

[Module 1.4: Dead Ends - Technologies We Skip](../module-1.4-dead-ends/)
