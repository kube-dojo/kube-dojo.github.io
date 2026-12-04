import type { DailyPack } from './types';

export const PHILOSOPHY_DEAD_ENDS_PACK: DailyPack = {
  id: "philosophy-dead-ends",
  title: "Technology Radar Decisions",
  subtitle: "Practice evaluating support, runtime compatibility, and ownership before proposing a migration.",
  parentModulePath: "/prerequisites/philosophy-design/module-1.4-dead-ends/",
  parentModuleTitle: "Module 1.4: Dead Ends - Technologies We Skip",
  labId: "Practice in the module",
  labUrl: "/prerequisites/philosophy-design/module-1.4-dead-ends/#hands-on-exercise-technology-radar-audit",
  units: [
    {
      id: "philosophy-dead-ends-support-and-fit",
      number: 1,
      title: "Separate project status from deployment fit",
      estimatedMinutes: 3,
      reviewMinutes: 1,
      idea: "A platform recommendation needs evidence about project support and about the deployment’s requirements. An architectural feature list explains how components divide responsibility. A support policy and a recovery drill answer different questions about the specific system you run.",
      workedExample: {
        title: "An internal worker service",
        language: "text",
        code: "The current orchestrator replaces a lost process in a local drill. Its support life is unclear. The replacement candidate offers a scheduler and controllers, but the team has never tested restoring the worker there.",
        takeaway: "The existing drill gives one observed recovery result. Collect maintained-release evidence and test the proposed replacement on the same failure before recommending a move."
      },
      checks: [
        {
          id: "philosophy-dead-ends-support-and-fit-q1",
          prompt: "What is the next defensible step before committing to a migration?",
          options: [
            {
              id: "a",
              label: "Verify support for the installed release and compare both options on a required recovery path.",
              correct: true,
              explanation: "You can then distinguish a support deadline from an unmet operational requirement."
            },
            {
              id: "b",
              label: "Choose whichever option has the longer list of platform components.",
              correct: false,
              explanation: "Component count cannot establish support or that a tested workload recovers within its required window."
            }
          ]
        }
      ],
      parentAnchor: "diagnose-orchestration-dead-ends",
      parentSectionTitle: "Diagnose Orchestration Dead Ends",
      labId: "Practice in the module",
      labUrl: "/prerequisites/philosophy-design/module-1.4-dead-ends/#hands-on-exercise-technology-radar-audit",
      sources: [
        {
          title: "Kubernetes components",
          url: "https://kubernetes.io/docs/concepts/overview/components/"
        }
      ]
    },
    {
      id: "philosophy-dead-ends-image-and-runtime",
      number: 2,
      title: "Check the container runtime boundary",
      estimatedMinutes: 3,
      reviewMinutes: 1,
      idea: "An image build produces the artifact the node will pull. The kubelet talks to a container runtime through the Container Runtime Interface. Evaluate these parts separately: the node’s integration can change while the image build remains usable after compatibility tests.",
      workedExample: {
        title: "Nodes are moving to containerd",
        language: "text",
        code: "Build: application image produced from the existing Dockerfile. Target: nodes configured with a containerd CRI endpoint. Check: pull from the intended registry, start a representative workload, and verify its health.",
        takeaway: "Record the actual node runtime and the workload result. A successful build alone leaves registry access and runtime compatibility untested."
      },
      checks: [
        {
          id: "philosophy-dead-ends-image-and-runtime-q1",
          prompt: "What would justify changing the build pipeline?",
          options: [
            {
              id: "b",
              label: "The kubelet uses a different CRI runtime from the image builder.",
              correct: false,
              explanation: "The builder and the runtime have different jobs. The runtime change alone does not establish a build defect."
            },
            {
              id: "a",
              label: "A representative image test exposed a build-dependent incompatibility on the target nodes.",
              correct: true,
              explanation: "That names an observed problem at the artifact boundary and gives a check that a repair can rerun."
            }
          ]
        }
      ],
      parentAnchor: "separate-docker-images-from-the-kubernetes-runtime",
      parentSectionTitle: "Separate Docker Images From the Kubernetes Runtime",
      labId: "Practice in the module",
      labUrl: "/prerequisites/philosophy-design/module-1.4-dead-ends/#hands-on-exercise-technology-radar-audit",
      sources: [
        {
          title: "Kubernetes container runtimes",
          url: "https://kubernetes.io/docs/setup/production-environment/container-runtimes/"
        }
      ]
    },
    {
      id: "philosophy-dead-ends-owner-and-observation",
      number: 3,
      title: "Assign owners for intended state",
      estimatedMinutes: 3,
      reviewMinutes: 1,
      idea: "Write down who controls host configuration, who records the workload specification, and which controller observes and changes runtime state. When several writers believe they own the same field, a seemingly successful change can disappear when another writer reconciles.",
      workedExample: {
        title: "A replica setting keeps returning",
        language: "text",
        code: "A maintenance script submits two replicas. A reviewed deployment manifest still specifies three. A controller managing Pods is following the current Deployment specification. The operators see the replica count alternate after each automation run.",
        takeaway: "Compare both writers and decide who is authorized to change the desired replica field. Inspect the result after the chosen writer and workload controller have each acted."
      },
      checks: [
        {
          id: "philosophy-dead-ends-owner-and-observation-q1",
          prompt: "What should the team change first?",
          options: [
            {
              id: "a",
              label: "Agree on the writer of the desired replica field and update its reviewed declaration.",
              correct: true,
              explanation: "That resolves competing intent before asking the workload controller to converge on a stable value."
            },
            {
              id: "b",
              label: "Delete a running Pod whenever the count goes back to three.",
              correct: false,
              explanation: "The controller can replace deleted Pods to meet the current declaration, leaving both writers in conflict."
            }
          ]
        }
      ],
      parentAnchor: "define-configuration-and-workload-ownership",
      parentSectionTitle: "Define Configuration and Workload Ownership",
      labId: "Practice in the module",
      labUrl: "/prerequisites/philosophy-design/module-1.4-dead-ends/#hands-on-exercise-technology-radar-audit",
      sources: [
        {
          title: "Kubernetes controllers",
          url: "https://kubernetes.io/docs/concepts/architecture/controller/"
        }
      ]
    }
  ]
};
