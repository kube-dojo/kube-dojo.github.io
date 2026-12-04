import type { DailyPack } from './types';

export const PHILOSOPHY_WHY_KUBERNETES_WON_PACK: DailyPack = {
  id: "philosophy-why-kubernetes-won",
  title: "Why Kubernetes Won",
  subtitle: "Practice separating orchestration capabilities from adoption claims.",
  parentModulePath: "/prerequisites/philosophy-design/module-1.1-why-kubernetes-won/",
  parentModuleTitle: "Module 1.1: Why Kubernetes Won",
  labId: "Practice in the module",
  labUrl: "/prerequisites/philosophy-design/module-1.1-why-kubernetes-won/#hands-on-exercise-orchestration-architecture-reflection",
  units: [
    {
      id: "philosophy-why-kubernetes-won-packaging-and-placement",
      number: 1,
      title: "Identify the missing operations",
      estimatedMinutes: 3,
      reviewMinutes: 1,
      idea: "A container image gives each machine the same application artifact. A distributed deployment still needs a way to place workloads, replace failed instances, and control rollout. Identify which of those operations is missing before comparing tools.",
      workedExample: {
        title: "Three copies on one host",
        language: "text",
        code: "Initial state: three healthy copies on host A. Host A powers off. Host B is healthy and has capacity.",
        takeaway: "An image is available for a replacement. A placement decision, a replacement action, and a way to direct traffic to the new instance still have to happen."
      },
      checks: [
        {
          id: "philosophy-why-kubernetes-won-packaging-and-placement-q1",
          prompt: "The team moves the image to a shared registry. What test best checks the unresolved requirement?",
          options: [
            {
              id: "a",
              label: "Power off a worker and observe replacement and routing on a healthy worker.",
              correct: true,
              explanation: "That tests how the system restores service after host loss, the gap the registry alone leaves open."
            },
            {
              id: "b",
              label: "Pull the same image twice and compare the digests.",
              correct: false,
              explanation: "That verifies artifact identity. It leaves detection, placement and routing untested."
            }
          ]
        }
      ],
      parentAnchor: "the-problem-containers-solved-packaging-not-operations",
      parentSectionTitle: "The Problem: Containers Solved Packaging, Not Operations",
      labId: "Practice in the module",
      labUrl: "/prerequisites/philosophy-design/module-1.1-why-kubernetes-won/#hands-on-exercise-orchestration-architecture-reflection",
      sources: [
        {
          title: "Kubernetes components",
          url: "https://kubernetes.io/docs/concepts/overview/components/"
        }
      ]
    },
    {
      id: "philosophy-why-kubernetes-won-desired-and-current",
      number: 2,
      title: "Compare requested and observed state",
      estimatedMinutes: 3,
      reviewMinutes: 1,
      idea: "A controller compares an object’s desired state with what actually exists and makes changes within its responsibility. A Deployment can continue to request three replicas when fewer are available. Inspect the controller’s observations before deciding what operator action is needed.",
      workedExample: {
        title: "One replacement stays Pending",
        language: "text",
        code: "Deployment specification: 3 replicas. Status: 2 available. Replacement Pod: Pending because no feasible node has capacity.",
        takeaway: "The request is still in effect. The available count exposes a gap, and the Pod’s scheduling evidence identifies a dependency the Deployment cannot create by repeating its request."
      },
      checks: [
        {
          id: "philosophy-why-kubernetes-won-desired-and-current-q1",
          prompt: "Which check would distinguish an absent request from a failed attempt to satisfy it?",
          options: [
            {
              id: "b",
              label: "Resubmit the same manifest until the available count changes.",
              correct: false,
              explanation: "Resubmission does not identify or remove the capacity condition keeping the replacement Pending."
            },
            {
              id: "a",
              label: "Compare the replica specification, observed status and the replacement Pod’s events.",
              correct: true,
              explanation: "Those show the intent, the result, and the reported scheduling obstacle as distinct facts."
            }
          ]
        }
      ],
      parentAnchor: "the-declarative-model-changed-the-job",
      parentSectionTitle: "The Declarative Model Changed the Job",
      labId: "Practice in the module",
      labUrl: "/prerequisites/philosophy-design/module-1.1-why-kubernetes-won/#hands-on-exercise-orchestration-architecture-reflection",
      sources: [
        {
          title: "Kubernetes controllers",
          url: "https://kubernetes.io/docs/concepts/architecture/controller/"
        }
      ]
    },
    {
      id: "philosophy-why-kubernetes-won-tool-choice",
      number: 3,
      title: "Set a threshold for adopting orchestration",
      estimatedMinutes: 3,
      reviewMinutes: 1,
      idea: "Compare tool choices against operating requirements you can verify. A team that needs rescheduling across hosts and a shared deployment API faces different work from a team that can tolerate manual recovery on one host. Include the cost of operating the tooling in the decision.",
      workedExample: {
        title: "A small internal dashboard",
        language: "text",
        code: "One stateless dashboard, one host, documented manual recovery, and a four-hour recovery tolerance. A separate service is being planned and would require automatic replacement across hosts.",
        takeaway: "Test the current dashboard’s recovery procedure before expanding its platform. Evaluate the new service against the stronger requirement it actually has."
      },
      checks: [
        {
          id: "philosophy-why-kubernetes-won-tool-choice-q1",
          prompt: "What would make automatic multi-host orchestration a stronger choice in this case?",
          options: [
            {
              id: "a",
              label: "A confirmed recovery requirement the current process repeatedly misses, with capacity to operate the alternative.",
              correct: true,
              explanation: "That ties a documented gap and a feasible response to the proposed change."
            },
            {
              id: "b",
              label: "A report that another company adopted Kubernetes successfully.",
              correct: false,
              explanation: "The report describes another organization’s situation. It cannot establish this team’s recovery target or operating capacity."
            }
          ]
        }
      ],
      parentAnchor: "decision-framework",
      parentSectionTitle: "Decision Framework",
      labId: "Practice in the module",
      labUrl: "/prerequisites/philosophy-design/module-1.1-why-kubernetes-won/#hands-on-exercise-orchestration-architecture-reflection",
      sources: [
        {
          title: "Kubernetes components",
          url: "https://kubernetes.io/docs/concepts/overview/components/"
        }
      ]
    }
  ]
};
