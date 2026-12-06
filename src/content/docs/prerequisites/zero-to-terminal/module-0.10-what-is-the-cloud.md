---
title: "Module 0.10: What is the Cloud?"
slug: prerequisites/zero-to-terminal/module-0.10-what-is-the-cloud
sidebar:
  order: 11
revision_pending: false
---
> **Complexity**: `[MEDIUM]` - Long-form conceptual read; concepts that click into place
>
> **Time to Complete**: 80–100 minutes (long-form beginner read)
>
> **Prerequisites**: [Module 0.9 - Software and Packages](/prerequisites/zero-to-terminal/module-0.9-software-and-packages/); [Module 0.1 - What is a Computer?](/prerequisites/zero-to-terminal/module-0.1-what-is-a-computer/) for the hardware vocabulary this module maps cloud services onto

---

## What You'll Be Able to Do

After this module, you will be able to make practical infrastructure comparisons instead of treating "cloud" as a buzzword:

- **Explain** public cloud computing as rented compute, storage, and networking capacity, and how private and hybrid clouds differ, rather than treating the cloud as a vague place where data goes.
- **Compare** cloud computing with on-premises infrastructure and evaluate which tradeoffs matter for a new workload.
- **Map** compute, storage, networking, and database services back to the computer parts you already learned in Module 0.1.
- **Diagnose** why Kubernetes is useful when an application must run across many cloud servers instead of one hand-managed machine.

## Why This Module Matters

Hypothetical scenario: your small team has a demo on Friday, and the app needs a server, a place for uploaded files, a public URL, and a database before the customer can try it. If every part must be purchased, shipped, installed, wired, cooled, and patched by your organization, the demo becomes a hardware project before it becomes a software project. If those same building blocks can be rented from a cloud provider, the team can make a technical decision about capacity today, observe real usage tomorrow, and change direction before the hardware purchase would have arrived.

"The cloud" is a vague phrase until you connect it to physical reality. There is no mist, no floating data, and no magical second internet where software lives without machines. A public cloud service runs on hardware, software, networking, and facilities that the provider operates; the difference is that you rent the useful slice of that system instead of owning every layer yourself. Later in this module you will also meet private clouds, which an organization can run for itself.

Kubernetes is a framework for running distributed systems resiliently, so it enters the story once a team has more than one machine to manage. In earlier modules you learned what a computer is, how a terminal sends commands, how files and scripts work, and how SSH reaches a server across the network. Cloud computing is the bridge from "I can operate one remote machine" to "I can reason about many machines that are provisioned and released as demand changes, and that I pay for by how much I use."

> **Pause and predict**: Before reading further, write a one-sentence explanation of the cloud in your own words. After the module, compare that sentence with the model of rented compute, storage, networking, and managed services, and notice which parts became more concrete.

## The Cloud Is Rented Infrastructure, Not Weather

A joke you may hear says that the cloud is "just someone else's computer." It is memorable because it punctures the mystery, and it is useful because it keeps you from treating cloud services as magic. At the same time, the joke is incomplete in the same way that calling a hotel "someone else's bed" is incomplete. The bed is real, but the hotel also provides cleaning, locks, fire alarms, plumbing, front-desk systems, booking software, staff, and a business model that lets you use a room for one night without buying a building.

With a public cloud, you rent infrastructure from a provider instead of buying and operating every physical layer yourself. You still decide what capacity and services you need, where data belongs, and what security boundaries matter. Billing and responsibilities depend on the service and its terms.

The US National Institute of Standards and Technology (NIST) defines cloud computing in Special Publication 800-145. It lists five essential characteristics: on-demand self-service, broad network access, resource pooling, rapid elasticity, and measured service.

NIST also names three service models. With infrastructure as a service (IaaS), you provision processing, storage, and networks and run your own software, including operating systems. With platform as a service (PaaS), you deploy your own applications onto the provider's platform and do not manage the servers or operating systems underneath. With software as a service (SaaS), you use the provider's applications, for example web-based email.

Finally, NIST names four deployment models. A public cloud is open to the general public and runs on the provider's premises. A private cloud is for one organization, and a community cloud is for a group of organizations with shared concerns; either may exist on or off premises. A hybrid cloud binds two or more of those distinct infrastructures together, for example to move load between them. Cloud is broader than renting from a public provider.

The most important hidden ingredient is the control plane. A traditional server room might require a ticket, a person with physical access, and a checklist before anything changes. A cloud provider exposes its infrastructure through a web console, a command-line tool, and APIs, so creating a server, attaching storage, adding a firewall rule, or deleting a test environment can be automated and repeated. Once infrastructure is programmable, teams can treat operations as a design problem rather than a collection of one-off manual tasks.

The kitchen analogy is a practical way to keep the tradeoff honest. If you own a restaurant building, you control the kitchen layout, the ovens, the power, and every maintenance decision, but you also carry the upfront cost and the risk of being wrong about demand. If you rent a commercial kitchen, you give up some control, but you can start faster, use shared facilities, and pay in a way that follows actual usage. Neither choice is morally better; each choice fits a different business shape.

```
- Buy a building                        ($$$$$)
- Install commercial ovens, fridges     ($$$$$)
- Set up plumbing and electrical        ($$$$)
- Hire maintenance staff                ($$$)
- Fix things when they break            (ongoing cost)
- If you get MORE customers:
    Build an extension (takes months)
- If you get FEWER customers:
    You still pay for the empty kitchen
```

That first option is similar to traditional on-premises infrastructure, often shortened to "on-prem." A company buys or leases physical space, installs equipment, connects the network, and builds internal processes for operating the machines. When the power supply fails, the network switch misbehaves, the disk fills, or the cooling system struggles, the organization must fix the problem itself or pay a specialist to do so. A beginner should not hear "on-prem" as outdated; hear it as an ownership model with strong control and strong responsibility. The section [When This Doesn't Apply](#when-this-doesnt-apply) covers when that model is the better fit.

```
- Walk in and start cooking             (pay hourly)
- Ovens, fridges already there          (included)
- Plumbing, electrical already done     (included)
- Maintenance handled by the landlord   (included)
- If you get MORE customers:
    Rent a bigger kitchen (takes minutes)
- If you get FEWER customers:
    Downsize to a smaller kitchen, pay less
```

That second option is the cloud model. The provider has already built the data centers and control systems, so you request capacity through a web console, a command-line tool, an API, or an infrastructure-as-code workflow. You can request, measure, resize, automate, and release resources as needs change. Whether charges go down depends on each resource's billing rules and on what remains allocated, not merely on whether a virtual machine (VM) is running.

Renting also lets a team create a small environment, test an idea, and delete the environment before committing to a bigger design. Pair that freedom with account boundaries, access reviews, and cleanup expectations.

Pause and predict: if a test environment is used only during business hours, which model makes it easier to reduce idle compute charges at night, and what must the team check about retained resources so that the savings actually happen? Commit to an answer in your own words before opening the reveal.

<details>
<summary>Check your prediction</summary>

The rented cloud model can reduce idle compute charges when stopping is supported. Stopping a VM does not stop all billing: disks and reserved addresses that stay attached can still be charged, and each provider documents its own rules (the [provider snapshot](#provider-snapshot-as-of-december-2026) later in this module lists three). Inventory resources and check provider rules and billing afterward; stopping or deleting one VM does not guarantee zero cost.
</details>

## Build Versus Rent: The Operational Tradeoff

Buying infrastructure means spending money and estimating capacity before you know how the servers will be used. Providers such as AWS present cloud computing as the alternative: you pay for what you consume instead of investing in data centers and servers up front. Three problems explain the difference.

The first problem is lead time. Physical servers are not created by a command; someone must approve a budget, order equipment, wait for shipping, rack the machines, cable them, install operating systems, configure networking, apply updates, and connect monitoring. A cloud provider has already pooled that capacity and offers it through self-service interfaces, so a new server can be ready in minutes rather than weeks.

Synthetic dialogue; actual procurement times vary:

```
Company: "We need 10 servers for our new project."
IT department: "OK. We need to:
  - Get budget approval (2 weeks)
  - Order the hardware (4 weeks)
  - Ship it to our data center (1 week)
  - Rack and cable it (3 days)
  - Install the OS (1 day)
  - Configure networking (2 days)
  Total: about 2 months."

Company: "But we need to launch next week..."
```

The contrast is not that cloud providers skip engineering. They did the engineering earlier and offer the result through self-service interfaces, so you provision what you need as you need it. In Amazon EC2, for example, that means virtual servers, persistent storage volumes, security groups that act as virtual firewalls, and key pairs for secure login, plus related services.

Synthetic dialogue; availability and provisioning time vary:

```
Engineer: "We need 10 servers."
*types a command*
Cloud: "Here are your 10 servers. They're ready now."
Time elapsed: about 2 minutes.
```

The second problem is capacity guessing. AWS puts it this way: when you make a capacity decision before deploying an application, you often end up either sitting on expensive idle resources or dealing with limited capacity. With cloud computing, AWS says, you can access as much or as little capacity as you need and scale up and down as required with only a few minutes' notice.

Hypothetical scenario: a small game launches with a modest audience estimate, then a popular streamer features it unexpectedly on a Saturday. A team locked to fixed on-premises capacity may have no fast way to add machines, so players experience errors while the team waits for procurement or tries risky emergency changes. A team using cloud capacity still has application limits to solve, but it can usually add compute, storage throughput, or network capacity faster than it could acquire new physical hardware.

The third problem is maintenance. Servers need power, cooling, physical security, network redundancy, replacement parts, firmware updates, operating-system patching, backup planning, and failure procedures. Cloud does not make those responsibilities vanish; it moves the racking, powering, and hardware work to the provider and leaves you with a different set of responsibilities. You still own application design, identity configuration, data protection choices, access policies, cost controls, and the decision to use managed services wisely.

Cloud providers describe this split as a shared responsibility model. AWS states that it is responsible for protecting the infrastructure that runs its services, while the customer's responsibility is determined by the services the customer selects. Microsoft Azure and Google Cloud publish their own versions of the model. Accounts, permissions, data protection, backups, and application settings still need your attention, so check the actual service terms rather than assuming the provider operates your application correctly.

The shared-responsibility idea also explains why cloud skills are more than clicking buttons in a console. If a storage bucket is public when it should be private, the provider did not necessarily fail; the customer may have configured access incorrectly. If a database has no usable backup, the managed service may still be functioning exactly as configured. Cloud literacy means asking where each responsibility sits, how you would prove it is handled, and what evidence would alert you before a mistake becomes an outage or exposure.

## Cloud providers and the services they sell

Amazon Web Services (AWS), Microsoft Azure, and Google Cloud are examples of public cloud providers. Each sells compute, object storage, networking, and managed database services, under different product names and with different interfaces. You do not need to choose one today; the goal is to recognize the same service categories behind different labels. Product names and offers change, so this module keeps them in one dated [provider snapshot](#provider-snapshot-as-of-december-2026) and teaches the categories instead.

The beginner trap is to treat provider choice like a brand identity instead of an engineering decision. First learn the categories, then evaluate any provider, large or small, on workload shape, budget, compliance needs, operational skill, support model, and the services your team can run responsibly.

Portability deserves a careful, realistic definition here. Basic concepts transfer well: compute runs code, storage keeps data, networking connects systems, identity controls access, and observability tells you what is happening. Exact services may not transfer cleanly; compare APIs, limits, pricing, database features, load-balancer behavior, and account structures before moving. Kubernetes can reduce some differences for application deployment, but a cluster still gets its cloud load balancers and storage through provider-specific integrations, so those choices remain provider-specific.

Provider-neutral thinking keeps your mental model from becoming a product catalog. When you see a new service name, ask what job it performs before asking whether it is impressive. Does it run code, store data, connect systems, protect access, observe behavior, or automate operations? That habit lets you learn one provider deeply without becoming helpless in another provider's documentation, and the same discipline of mapping names to responsibilities applies when you read Kubernetes documentation.

## Mapping Cloud Services to Computer Parts

Map each cloud service below back to the ordinary computer parts you already understand. A virtual machine is still a computer from the software's point of view: it has CPU capacity, memory, storage, a network interface, an operating system, and processes. Object storage is still a place to store bytes, but you reach the objects through API requests instead of a filesystem mounted inside one laptop.

Compute is the cloud category for running code on rented processing capacity. When you create a VM or instance, you choose an instance type or size, which sets its balance of CPU, memory, storage, and network capacity, and sometimes adds specialized hardware such as GPUs. You can install software on it, SSH into it, run a web server, or attach it to automation. The provider maintains the physical hardware, but you still maintain the VM itself: configuring it, patching it, and installing the software that runs on it, unless you choose a more managed compute service.

```
"I need a computer that runs 24/7."

Cloud service: Virtual Machine (VM) / Instance

Kitchen analogy: Renting a cooking station.
  You choose the size (small burner or industrial oven)
  with billing determined by the provider's current terms.
```

Storage is the cloud category for keeping data after a process stops. Object storage is common for images, backups, logs, static website assets, exports, and large files because it is durable, API-driven, and separated from any one server. Block storage and file storage also exist, but object storage is the easiest beginner mental model: you put named objects into a bucket or container, set access rules, and pay for stored data plus requests and data transfer.

```
"I need to store files, images, backups."

Cloud service: Object Storage

Kitchen analogy: Renting pantry shelves.
  Storage, requests, and transfer may have separate charges.
```

Networking is the cloud category for connecting resources safely. A virtual network lets you decide which machines can talk privately, which traffic can come from the internet, which ports are exposed, and where load balancers route requests. The terminology varies, but the concept is familiar from earlier modules: computers need addresses, routes, and rules so traffic reaches the right service without exposing everything to everyone.

```
"My servers need to talk to each other and to the internet."

Cloud service: Virtual Networks, Load Balancers

Kitchen analogy: Renting the delivery drivers and route planning.
  Your kitchens need roads between them and routes to customers.
```

You can run a database yourself on a virtual machine or use a managed database. Depending on the service and configuration, the provider may handle tasks such as backups, patching, and monitoring. You still need to choose settings, access controls, retention, and cost boundaries.

```
"I need to store and query structured data."

Cloud service: Managed Databases

Kitchen analogy: A managed filing system for all your recipes,
  orders, and inventory. Someone else maintains the filing cabinets.
```

### Provider snapshot (as of December 2026)

> **Snapshot as of 2026-12. Product names and free offers change; check the provider's current documentation before relying on any cell.**

| Job | AWS | Microsoft Azure | Google Cloud |
| --- | --- | --- | --- |
| Virtual machines (compute) | [Amazon EC2](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/concepts.html) | [Azure Virtual Machines](https://learn.microsoft.com/en-us/azure/virtual-machines/overview) | [Compute Engine](https://docs.cloud.google.com/compute/docs/instances) |
| Object storage | [Amazon S3](https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html) | [Azure Blob Storage](https://learn.microsoft.com/en-us/azure/storage/blobs/storage-blobs-overview) | [Cloud Storage](https://docs.cloud.google.com/storage/docs/introduction) |
| Virtual network | [Amazon VPC](https://docs.aws.amazon.com/vpc/latest/userguide/what-is-amazon-vpc.html) | [Azure Virtual Network](https://learn.microsoft.com/en-us/azure/virtual-network/virtual-networks-overview) | [Virtual Private Cloud (VPC)](https://docs.cloud.google.com/vpc/docs/overview) |
| Managed relational database | [Amazon RDS](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/Welcome.html) | [Azure SQL Database](https://learn.microsoft.com/en-us/azure/azure-sql/database/sql-database-paas-overview?view=azuresql) | [Cloud SQL](https://docs.cloud.google.com/sql/docs/introduction) |
| Still billed after you stop a VM | [EC2 stop and start](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/how-ec2-instance-stop-start-works.html): storage for EBS volumes and associated Elastic IP addresses | [VM states and billing](https://learn.microsoft.com/en-us/azure/virtual-machines/states-billing): a stopped VM that is still allocated is billed; a deallocated VM is not, but disks and networking continue to incur charges | [Stop and start a VM](https://docs.cloud.google.com/compute/docs/instances/stop-start-instance): disks, disk snapshots, and external IP addresses that remain attached |
| Object storage pricing | [Amazon S3 pricing](https://aws.amazon.com/s3/pricing/) | [Azure Blob Storage pricing](https://azure.microsoft.com/en-us/pricing/details/storage/blobs/) | [Cloud Storage pricing](https://cloud.google.com/storage/pricing) |
| Offers for new accounts | [AWS Free Tier](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier.html): USD 100 in credits for new customers after creating an account, with up to USD 100 more for completing activities; a Free account plan that ends after six months or when the credits are used up; over 30 always-free services with monthly limits | [Azure free account](https://learn.microsoft.com/en-us/azure/cost-management-billing/manage/create-free-services): \$200 credit in the account's billing currency for the first 30 days, lost if unused; limited quantities of some services for 12 months; a set of always-free services | [Google Cloud Free Program](https://docs.cloud.google.com/free/docs/free-cloud-features): a \$300 Welcome credit to spend over 90 days; Free Tier usage of select products up to monthly limits |

For a sense of scale, the [Overview of Amazon Web Services](https://docs.aws.amazon.com/whitepapers/latest/aws-overview/introduction.html) whitepaper, published June 2026, says over 200 AWS services are available.

Before you move on, test the mapping instead of memorizing product names. Pick any product name from the first four rows of the snapshot and, before you read its Job column, say which category it belongs to: compute, storage, networking, or database. Then check your answer against the Job column. If you can perform that mapping, you can learn new cloud services without being overwhelmed by branding.

There is one more category to learn: identity and access management. It does not map neatly to a single laptop part because it answers a different question: who is signed in, and what are they allowed to do with which resources? People are not the only ones who need permissions: AWS IAM can authenticate an application as a principal, and Microsoft Entra Workload ID manages identities for applications, services, and containers. Treat identity as the lock-and-key system for the rented building. A powerful server with careless permissions is not a strong architecture; it is an expensive way to create risk.

Observability is another supporting category that becomes important as soon as a system has users. Systems emit signals such as logs, metrics, and traces: a log is a timestamped message from a service or component, a metric is a measurement of a service captured at runtime, and a trace records the path of one request through several services. These signals do not replace compute, storage, or networking, but they make those resources operable. A cloud system you cannot observe is like a rented kitchen with no thermometers, receipts, or inspection records.

### Classification checkpoint

For each workload, name the cloud service category you would reach for first: compute, storage, networking, database, identity, or observability. Write your answers in a scratch note before checking the reveal.

1. A photo-sharing app must keep millions of uploaded images available even if any single server dies, and the images are fetched through URLs rather than through one machine's filesystem.
2. A data team needs two hundred machines for a three-hour processing job every night, then nothing until the next night.
3. Customers can reach your website, but every login attempt fails with "permission denied" even for users who typed the correct password.
4. A contractor who left the project two weeks ago can still delete production file uploads because nothing ever revoked the access.
5. Your web servers are running and healthy, but requests from the internet never reach them, while machines inside the same private network can connect.
6. An online shop must record every order and later look up orders by customer and date.

Now the failure story. On a Monday morning, customers report that the site is down. Using only the categories above, write the sequence of checks you would walk through: which category tells you whether users can reach the system at all, which tells you whether the application code is running, which tells you whether stored data is intact, which tells you whether an automated system did something it was not allowed to do, and which tells you what actually happened overnight. There is no single correct ordering, but a useful sequence moves from what users observe toward the layer where the evidence lives.

<details>
<summary>Check your classifications</summary>

1. **Storage:** The images need a place to persist independently of one server.
2. **Compute:** The job needs machines to run its processing work.
3. **Identity:** Correct passwords followed by permission errors suggest checking authorization first; application or database faults may also need investigation.
4. **Identity:** The contractor's access needs to be revoked.
5. **Networking:** The servers work, so check the rules and routes that decide which traffic may come from the internet.
6. **Database:** Orders are structured records that must be stored and queried.

One outage sequence is networking (reachability), compute (running application), storage (data), identity (permissions), then observability (logs and other evidence). The evidence may lead you to revisit an earlier layer.
</details>

## Pay-As-You-Go Changes the Budget and the Failure Mode

Cloud pricing is often usage-based: you pay for capacity while you use it instead of buying the maximum expected capacity upfront. This makes experiments cheaper and scaling faster, but it also creates a new operational risk. A server left running, a large disk kept after a test, a storage bucket that keeps growing, or a data transfer pattern nobody noticed can all become real bills.

```
Example:
  Assume a fictional server rate of $0.01/hour
  Running it 24/7 for a month: $0.01 x 24 x 30 = $7.20

  Need it only 8 hours a day for testing?
  $0.01 x 8 x 22 workdays = $1.76/month

  Need 100 servers for 2 hours for a big processing job?
  $0.01 x 100 x 2 = $2.00
```

The numbers are hypothetical, not a provider price quote. Actual rates and billing units depend on the service and can change; check the provider's pricing page, including storage and outbound data transfer. Stopping compute may leave other charges. For predictable, steady usage, a provider may also offer commitments: with Google Cloud's committed use discounts, for example, you commit to a minimum amount of resource usage or spend for one or three years in return for discounted prices.

Hypothetical scenario: your team creates a performance-test environment with many servers for a two-hour benchmark, then forgets to delete it before the weekend. The resources keep running and accumulating charges.

Cloud cost thinking also prepares you for Kubernetes. Kubernetes can run multiple copies of an application, mount storage, expose services, and replace workloads after failures. Adding machines automatically, or creating cloud load balancers and disks, depends on the cluster's integrations with its provider and on its configuration. Ask both reliability and budget questions: how many copies do we need, where do they run, and what tells us to scale back down?

Cost visibility is a technical practice, not only an accounting practice. Engineers influence cost through the choices that pricing pages charge for, such as the instance type and how long it runs, how much data is stored, how many requests are made, and how much data is transferred. Use ownership tags, budgets, alerts, dashboards, and cleanup reviews to track resources and their costs.

A useful beginner habit is to ask what should happen when nobody is using a resource. A production database may need to stay available, but a practice VM, temporary load test, preview environment, or throwaway storage bucket probably does not. Cloud platforms make it easy to create those resources, so the cleanup rule must be designed before the environment exists. This habit will matter later when Kubernetes creates resources indirectly: deleting an application's storage claim can delete the underlying disk or retain it, depending on the volume's reclaim policy.

Pause and predict: your new app gets ten times more traffic on weekends than on weekdays. Which resource would you consider scaling up for the weekend, and what signal would tell you it is safe to scale back down? Commit to an answer in your own words before opening the reveal.

<details>
<summary>Check your prediction</summary>

Compute is one candidate: run more copies of the application, or more machines, to share the extra work. Autoscaling can follow a schedule or measured utilization, such as CPU or memory use. Utilization-based autoscaling creates copies in response to load and removes them once the load decreases, so falling utilization is the signal to scale back down.
</details>

## Where Kubernetes Fits

Kubernetes helps manage containerized applications across machines. A single server can run a small app, but other systems need multiple copies, extra capacity, rolling updates, and recovery when machines fail. These capabilities require suitable application design, capacity, and configuration; downtime is not automatically prevented.

```
Module 0.1: You learned about one computer (one kitchen)
Module 0.3: You learned to give commands to that kitchen
Module 0.5: You learned to write instructions (recipes/scripts)
Module 0.8: You learned to connect to remote kitchens (servers and SSH)
Module 0.9: You learned to install software and manage packages on those kitchens
Module 0.10: You learned that the cloud has MANY kitchens for rent

Kubernetes can coordinate workloads on a set of those machines.
```

Kubernetes, often written as K8s because there are eight letters between the K and the s, is an open source platform for managing containerized workloads. Google open-sourced it in 2014, building on Google's experience running production workloads at scale, and it became the Cloud Native Computing Foundation's first hosted project in 2016. Its job is not to replace cloud providers. Its job is to give you a declarative control system for running applications across available machines, whether those machines are virtual machines from a cloud provider or physical servers in your own data center.

Without Kubernetes, an engineer may choose a specific server and place the app there manually. That can work while the system is tiny, but the operational burden grows quickly. The engineer must notice failures, decide where to restart the app, ensure the new server has capacity, update routing, and avoid breaking other applications. Kubernetes automates that work: its scheduler places workloads on suitable machines, and its controllers replace workloads that fail.

Synthetic dialogue:

```
Engineer: "Deploy the app to server-42."
*server-42 crashes at 3 AM*
Engineer's phone: *RING RING*
Engineer: "Ugh... let me move it to server-43 manually."
```

With Kubernetes, the engineer describes desired state: for example, keep three copies of this application running. Kubernetes watches actual state and takes action when actual state diverges from desired state. If one server fails, the cluster can place a replacement copy elsewhere, subject to the capacity and policy available. The important mental shift is that you stop thinking only in commands to individual machines and start thinking in declarations to a system that reconciles reality.

Synthetic dialogue; recovery depends on capacity and configuration:

```
Engineer: "I need 3 copies of this app running."
Kubernetes: "Done. Running on server-42, server-67, and server-91."
*server-42 crashes at 3 AM*
Kubernetes: "Server-42 is down. A replacement can be scheduled on an available node."
```

Pause and predict: an app runs three copies on three servers. One server fails at 3 AM, and the two remaining servers are already full. What does Kubernetes do about the missing copy, and what would you check first in the morning? Commit to an answer in your own words before opening the reveal.

<details>
<summary>Check your prediction</summary>

Kubernetes tries to restore the desired number of copies by creating a replacement, but the scheduler can place it only on a node with room for it. If no node fits, the replacement stays unscheduled until the scheduler can place it, for example after the failed server returns or a new machine joins the cluster. In the morning, check whether all three copies are running and whether the cluster has enough spare capacity to absorb the loss of one machine. Desired state does not create capacity on its own.
</details>

This is why cloud concepts matter before Kubernetes concepts. If you do not understand rented compute, storage, networking, and pay-as-you-go capacity, Kubernetes can feel like a pile of strange objects and commands. If you do understand the cloud model, Kubernetes becomes easier to place: it is the restaurant manager coordinating many kitchens, not the kitchen building itself. It decides where work should run, watches for failure, and helps teams operate applications at a scale where manual placement is too slow.

Managed Kubernetes services make this relationship even clearer. The Kubernetes control plane manages the cluster and is separate from the provider's infrastructure control plane described earlier. A provider can manage the scale, availability, patches, and upgrades of the Kubernetes control plane for you, while you still decide what workloads to deploy, what permissions to grant, and how much capacity the cluster needs. Compare that split with the shared responsibility model earlier in this module.

Kubernetes also shows that an abstraction hides layers without removing them. A Deployment can describe three copies of an application without naming the exact machines, which is much easier than hand-picking servers. Under the abstraction, real CPU, memory, disk, network routes, load balancers, and credentials still exist. When something breaks, you may need to move between layers: inspect the Kubernetes object, then the node, then the cloud resource, then the application logs. The cloud mental model helps you avoid getting lost during that movement.

You have also reached the point where the Zero to Terminal track turns into cloud-native work. After the Zero to Terminal capstone, Cloud Native 101 introduces containers, Docker fundamentals, and Kubernetes, and Kubernetes Basics follows with your first cluster. Those topics will add commands and objects, but the foundation remains the same: software runs on computers, computers need storage and networks, and reliable systems require deliberate operating models.

```
Zero to Terminal (YOU ARE HERE -- almost done!)
  ✓ Understand computers
  ✓ Use the terminal
  ✓ Edit files
  ✓ Understand servers and SSH
  ✓ Understand cloud computing
  → Capstone next: Module 0.11 (Your First Server)

        ↓

Next track: Cloud Native 101
```

## When This Doesn't Apply

Weigh the deployment model for each workload instead of choosing cloud by default. Google Cloud's overview says private clouds hosted in an organization's own data centers, commonly known as on-premises, provide greater control, security, and management of data. AWS's overview says on-premises deployment doesn't provide many of the benefits of cloud computing but is sometimes sought for its ability to provide dedicated resources. A hybrid setup, which connects cloud resources with existing resources that are not in the cloud, is another option. The question is not "cloud or no cloud" as a slogan; the question is which model gives the organization enough speed, control, reliability, compliance, and cost predictability for the work at hand.

The same caution applies inside the cloud. A virtual machine may be better than a managed platform when the team needs low-level control, while a managed service may be better when the team wants the provider to handle routine operations. Object storage may work well for uploaded files and backups, but it may not meet an application's need for structured transactions. Match the service to the problem.

A useful pattern is to start uncertain workloads in the cloud because rented capacity lowers the cost of learning. Early prototypes, training environments, temporary test systems, bursty data-processing jobs, and applications with unknown demand can benefit from fast provisioning and teardown. As experiments become permanent, review their production requirements.

Another pattern is to use managed services when operations are not the product differentiator. A managed database may reduce operational work, but it can create dependencies on provider behavior, pricing, limits, and features. Document those dependencies and assess how they affect portability.

The main anti-pattern is cloud adoption by hype. Moving a workload only because a provider is popular, a conference talk sounded convincing, or a competitor announced a migration skips the engineering work. A better alternative is to write down the workload shape, data needs, failure tolerance, expected traffic, compliance concerns, team skills, and cost model before choosing the platform. Cloud is a tool, not a maturity badge.

Another anti-pattern is treating the first working setup as the final architecture. Before production, remove unneeded public access, add backups, define monitoring, and test recovery. Apply the cost and cleanup practices described above.

## When You'd Use This vs Alternatives

Compare providers on workload needs, contracts, compliance, support, staffing, integration, and exit strategy, using the tradeoffs above.

A simple decision framework is to separate reversible decisions from sticky decisions. For each choice, ask what you would have to change if you moved to another provider next year, and write the answer down. If the answer is "delete a temporary lab VM and create one elsewhere," the choice is reversible and a good place to learn quickly. If the answer lists application code, stored data, operations runbooks, and team skills, the choice is sticky and deserves slower review and clearer documentation.

## Did You Know?

- NIST published Special Publication 800-145, The NIST Definition of Cloud Computing, in September 2011. It describes the cloud model through five essential characteristics, three service models, and four deployment models.
- The name Kubernetes comes from Greek and means helmsman or pilot.
- Kubernetes joined the Cloud Native Computing Foundation on March 10, 2016, and on March 6, 2018, it became the first CNCF project to graduate.

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Treating the cloud as magic instead of physical infrastructure | The interface is software, so beginners forget that real machines, disks, networks, power, and cooling are underneath | Keep mapping every service back to compute, storage, networking, data, or operations responsibilities |
| Assuming cloud is always cheaper | Pay-as-you-go sounds inexpensive, but running instances and retained resources such as disks can continue to incur charges | Compare the workload shape, set budgets, shut down temporary systems, and review costs as part of normal operations |
| Choosing a provider only because it is popular | Brand familiarity can hide mismatches in team skills, compliance needs, regions, support, or service limits | Evaluate AWS, Azure, Google Cloud, and alternatives against the actual workload and organization constraints |
| Trying to learn every service at once | A provider's catalog can be large, as the AWS count in the provider snapshot shows | Start with compute, storage, networking, identity, and one database option, then add services when a real design needs them |
| Forgetting shared responsibility | Rented infrastructure can feel fully managed, so teams may skip access control, backups, monitoring, or patch decisions | Separate what the provider operates from what your team configures, owns, tests, and reviews |
| Ignoring vendor lock-in until migration hurts | Managed services are convenient, but deep provider-specific design choices can make later moves expensive | Decide deliberately where lock-in is worth it, prefer open interfaces when portability matters, and document the tradeoff |
| Scaling without a cost signal | Automation can add capacity faster than humans notice the bill | Pair scaling rules with budgets, alerts, cleanup jobs, ownership tags, and regular review of unused resources |

## Quiz

<details>
<summary>1. Your team needs a server for a customer demo this week, but purchasing hardware would take weeks. How would you explain why cloud computing is a valid alternative?</summary>

Cloud computing is a valid alternative because it lets the team rent compute, storage, and networking from a provider that has already built the physical infrastructure. The key advantage is not that the computers are mysterious; it is that capacity can be requested quickly through software and paid for as it is used. A good answer should mention both speed and the responsibility to manage configuration, access, and cost.
</details>

<details>
<summary>2. A retail site needs far more capacity during a holiday sale than during ordinary weeks. Which infrastructure model fits that demand pattern, and what risk must the team still manage?</summary>

The cloud usually fits bursty demand because the team can add capacity for the sale and reduce it afterward instead of buying enough hardware for the annual peak. That changes the budget from a large fixed purchase into a more flexible operating cost. The risk is that resources can remain running, scale too far, or move data in expensive ways if nobody sets controls. The team should pair scaling with budgets, monitoring, cleanup procedures, and a clear owner for cost review.
</details>

<details>
<summary>3. Your company already relies heavily on one vendor's identity system and administration tools, and that vendor also sells a public cloud. Does that automatically make that vendor's cloud the correct provider for every new workload?</summary>

No. Start by checking how well the company's existing identity system and administration tools work with that cloud, and compare the administration work each candidate provider would need. A good fit can earn the provider a serious hearing, but the workload may still need regions, managed services, pricing, portability, or operational patterns where another provider fits better. The right decision compares actual requirements rather than choosing by brand familiarity.
</details>

<details>
<summary>4. A startup needs to run application code, store uploaded videos, route public traffic, and keep customer account records. How would you map those needs to cloud service categories?</summary>

The application code needs compute, such as virtual machines, containers, or another runtime that provides CPU and memory. Uploaded videos need storage, most likely object storage because large files should not depend on one server's local disk. Public traffic needs networking, including virtual networks, firewall rules, DNS, and possibly a load balancer. Customer account records need a database, and a managed database may be appropriate if the team wants the provider to handle part of the operational burden.
</details>

<details>
<summary>5. An app runs on one cloud server, and every server failure requires a person to move it manually at night. What problem does Kubernetes address in this situation?</summary>

Kubernetes addresses the gap between desired state and actual state across multiple machines. Instead of telling one specific server to run the app forever, the team tells Kubernetes how many copies should exist and lets the control plane place those copies on available nodes. When a node fails, Kubernetes can schedule replacement work elsewhere if enough capacity remains. It does not remove the need for good application design, but it reduces manual placement and recovery work.
</details>

<details>
<summary>6. A team says, "We should move everything to the cloud because cloud is modern." How would you challenge that plan constructively?</summary>

I would ask for the workload shape, cost model, data requirements, compliance constraints, reliability goals, and team skills before accepting the plan. Cloud can be the right choice for speed, elasticity, and managed services, but those benefits are not automatic for every system. I would also ask whether a steady or specialized workload would fit better on owned infrastructure once the full cost is compared, and who will own security, backups, and costs after the move. A constructive challenge turns the slogan into an engineering comparison.
</details>

## Hands-On Exercise: Explore Free Cloud Tiers

This exercise is about reading provider documentation like an operator, not signing up for an account. You do not need to create any cloud account for this exercise, and you should not enter payment details just to complete the module. Free offers change over time, and their rules can depend on whether you are a new customer, the account plan, the region, the machine type, credit, or monthly usage limits.

Hypothetical scenario: a friend asks you to host a two-week demo. It needs one small Linux virtual machine that serves a web page and object storage for a few gigabytes of uploaded images. They have no budget and have not entered payment details anywhere. Your job is to decide, from the providers' own documentation, whether a free offer could cover the demo, what could still cost money, and whether those pages are enough evidence to choose a provider.

### Step 1: Set up your notes

Use a Bash-compatible terminal, including an authorized WSL or lab shell on Windows. Run this block to create a new, empty workspace for your notes. The `&&` between commands runs each command only after the previous one succeeded, so if the directory name is already taken, `mkdir` fails and nothing after it runs. In that case, choose another name, run the whole block again with that name in both places, and continue only after `pwd` prints a path ending in the new name. Do not reuse or delete a directory you did not just create.

```bash
cd ~ &&
mkdir kubedojo-cloud-notes &&
cd kubedojo-cloud-notes &&
pwd &&
ls -a
```

`pwd` should print a path ending in `kubedojo-cloud-notes`, and `ls -a` should list only `.` and `..`. Next, write the starting template for your notes. `test ! -e cloud-notes.txt` succeeds only when the name `cloud-notes.txt` does not lead to an existing file; for a symbolic link, `-e` checks the file the link points to. The `&&` after it lets Bash run the rest of the command only when that test succeeds. Bash then opens `cloud-notes.txt` for writing, creating the file if it does not exist, and `cat` copies its standard input to standard output, which now goes to that file. The standard input is every line between the first line and the closing `NOTES` line, exactly as written. If `-e` finds an existing file, the test fails, and the command writes nothing and leaves that file alone. A symbolic link whose target is missing does not count as an existing file, so the test succeeds and Bash goes on to the redirection. If the file cannot be created, the redirection fails and you get no notes file. In any of these three cases, run `pwd` and return to the setup block.

```bash
test ! -e cloud-notes.txt && cat > cloud-notes.txt <<'NOTES'
Cloud Offer Notes
=================
Date:
Demo: one small Linux VM for two weeks, plus a few GB of object storage

AWS offers (credit, time-limited or always-free):
- Compute:
- Object storage:
- Conditions:

Google Cloud offers (credit, time-limited or always-free):
- Compute:
- Object storage:
- Conditions:

Azure offers (credit, time-limited or always-free):
- Compute:
- Object storage:
- Conditions:

Decision for the demo, and what could still cost money:

Evidence the free-offer pages do not give me:

Transfer: what the object storage pricing page bills for:

Differences from the module's provider snapshot:
NOTES
```

Whenever you have something to record in the next steps, open the file in `nano`, fill in the matching line, then save and exit with `Ctrl + O`, Enter, then `Ctrl + X`:

```bash
nano cloud-notes.txt
```

### Step 2: Read one offer closely

Open the AWS Free Tier documentation in your browser: [https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier.html](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier.html). Treat it as live documentation rather than a static promise from this module.

Classify every offer the page describes as one of three types. A credit is a temporary budget that you can spend on many services until it runs out or expires. A time-limited offer is free only for a period that starts at an event the page names, such as creating the account or, for some trials, activating the service. An always-free allowance repeats each month, but only within its limits. Record each offer under the AWS lines of your notes, together with any condition that decides who gets it, such as new customers only or the account plan. Also record what the page says happens when the credit or free plan ends: whether the account closes or its resources stop unless you upgrade, or whether usage continues at paid prices.

### Step 3: Compare the other two pages

Repeat the classification for the Google Cloud Free Program, [https://docs.cloud.google.com/free/docs/free-cloud-features](https://docs.cloud.google.com/free/docs/free-cloud-features), and the Azure free account article, [https://learn.microsoft.com/en-us/azure/cost-management-billing/manage/create-free-services](https://learn.microsoft.com/en-us/azure/cost-management-billing/manage/create-free-services). This time also look for limits on the machine type and the region, because the demo needs one specific VM and one place to store images. If a page does not mention object storage, write "not listed on this page". Do not assume that a headline applies to every region, every account, every machine type, or every storage class.

### Step 4: Decide for the demo

Write your decision under the decision line of your notes: could a free offer cover the two-week demo, and what could still cost money? Then list the evidence that these pages do not give you before you would choose a provider.

<details>
<summary>Hint 1</summary>

Compare each credit's time limit with the two weeks the demo needs, and compare each always-free allowance with the VM and storage the demo needs.
</details>

<details>
<summary>Hint 2</summary>

Look again at what the pages say about specific machine types and regions, and at what happens when a credit or a free plan ends. Then think about the charges a stopped VM can still create, from the provider snapshot.
</details>

<details>
<summary>Check your decision</summary>

A credit that lasts longer than two weeks could cover a small demo, as long as the demo stays within the credit and ends before the credit does. An always-free allowance could also fit, but only if the VM and the storage match the machine types, regions, and monthly limits that the page names. What happens at the end differs by provider and plan. A page may say that a free account closes, or that its resources stop, unless you upgrade; that ends the demo rather than billing for it. On a paid account, usage that the applicable free allowances and any remaining credits do not cover, including resources left running, is charged at pay-as-you-go prices. The free-offer pages alone are not enough to choose a provider. They do not tell you which regions your users need, what your team already knows, what support you will get, or what the demo would cost after the free period.
</details>

### Step 5: Transfer the reading to a pricing page

Open one provider's object storage pricing page from the pricing row of the provider snapshot. Find the separate things it bills for, such as stored data, operations or requests, and data transfer, and write them on the transfer line. Then ask which of them the free offers you read about actually covered.

### Step 6: Check your notes

```bash
cat cloud-notes.txt
```

The first line printed should be `Cloud Offer Notes`, followed by the lines you filled in. Compare your notes with the [provider snapshot](#provider-snapshot-as-of-december-2026) and record any difference on the last line, such as a changed amount, a renamed service, or an offer that is gone. If a page feels confusing, that is useful information rather than a failure. Real cloud work includes reading conditions carefully, checking current provider documentation, and asking what a promise means in the specific region, account, and service you plan to use.

### Success criteria

- [ ] You classified the offers on each page you read as credit, time-limited, or always-free.
- [ ] You recorded at least one condition, such as new-customer status, account plan, region, or machine type, that would change whether an offer covers the demo.
- [ ] You wrote a decision for the two-week demo that names what could still cost money.
- [ ] You listed evidence that the free-offer pages do not give you before you would choose a provider.
- [ ] You found at least two separately billed items on one object storage pricing page.
- [ ] You saved `cloud-notes.txt` in your new workspace, checked it with `cat`, and compared it with the dated provider snapshot.

## Sources

- [The NIST Definition of Cloud Computing (SP 800-145)](https://csrc.nist.gov/pubs/sp/800/145/final), with NIST glossary entries for [on-demand self-service](https://csrc.nist.gov/glossary/term/on_demand_self_service), [broad network access](https://csrc.nist.gov/glossary/term/broad_network_access), [resource pooling](https://csrc.nist.gov/glossary/term/resource_pooling), [rapid elasticity](https://csrc.nist.gov/glossary/term/rapid_elasticity), [measured service](https://csrc.nist.gov/glossary/term/measured_service), [IaaS](https://csrc.nist.gov/glossary/term/infrastructure_as_a_service), [PaaS](https://csrc.nist.gov/glossary/term/platform_as_a_service), [SaaS](https://csrc.nist.gov/glossary/term/software_as_a_service), [public cloud](https://csrc.nist.gov/glossary/term/public_cloud), [private cloud](https://csrc.nist.gov/glossary/term/private_cloud), [community cloud](https://csrc.nist.gov/glossary/term/community_cloud), and [hybrid cloud](https://csrc.nist.gov/glossary/term/hybrid_cloud)
- [AWS: Six advantages of cloud computing](https://docs.aws.amazon.com/whitepapers/latest/aws-overview/six-advantages-of-cloud-computing.html), [Overview of Amazon Web Services](https://docs.aws.amazon.com/whitepapers/latest/aws-overview/introduction.html), and [Types of cloud computing](https://docs.aws.amazon.com/whitepapers/latest/aws-overview/types-of-cloud-computing.html); [Google Cloud: What is cloud computing?](https://cloud.google.com/learn/what-is-cloud-computing)
- [AWS EC2: Stop and start instances, including retained-resource charges](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/how-ec2-instance-stop-start-works.html), [Azure VM states and billing](https://learn.microsoft.com/en-us/azure/virtual-machines/states-billing), and [Google Cloud: stop and start a VM](https://docs.cloud.google.com/compute/docs/instances/stop-start-instance)
- [AWS EC2 On-Demand pricing](https://aws.amazon.com/ec2/pricing/on-demand/), the object storage pricing pages for [Amazon S3](https://aws.amazon.com/s3/pricing/), [Azure Blob Storage](https://azure.microsoft.com/en-us/pricing/details/storage/blobs/), and [Cloud Storage](https://cloud.google.com/storage/pricing), and [Google Cloud committed use discounts](https://docs.cloud.google.com/compute/docs/instances/committed-use-discounts-overview)
- [AWS Shared Responsibility Model](https://aws.amazon.com/compliance/shared-responsibility-model/), [Microsoft Azure shared responsibility in the cloud](https://learn.microsoft.com/en-us/azure/security/fundamentals/shared-responsibility), and [Google Cloud shared responsibility and shared fate](https://docs.cloud.google.com/architecture/framework/security/shared-responsibility-shared-fate)
- [AWS Identity and Access Management](https://docs.aws.amazon.com/IAM/latest/UserGuide/introduction.html) and [What is Microsoft Entra?](https://learn.microsoft.com/en-us/entra/fundamentals/whatis)
- [Amazon EC2 Auto Scaling: choose your scaling method](https://docs.aws.amazon.com/autoscaling/ec2/userguide/scale-your-group.html) and [Kubernetes autoscaling workloads](https://kubernetes.io/docs/concepts/workloads/autoscaling/)
- [OpenTelemetry observability primer](https://opentelemetry.io/docs/concepts/observability-primer/) and [OpenTelemetry metrics](https://opentelemetry.io/docs/concepts/signals/metrics/)
- Shell and editor behavior in the exercise: [bash(1)](https://manpages.debian.org/bookworm/bash/bash.1.en.html), [ls(1)](https://manpages.debian.org/bookworm/coreutils/ls.1.en.html), [pwd(1)](https://manpages.debian.org/bookworm/coreutils/pwd.1.en.html), [mkdir(1)](https://manpages.debian.org/bookworm/coreutils/mkdir.1.en.html), [cat(1)](https://manpages.debian.org/bookworm/coreutils/cat.1.en.html), and the [GNU nano manual](https://www.nano-editor.org/dist/latest/nano.html)
- [Kubernetes Overview](https://kubernetes.io/docs/concepts/overview/), [Deployments](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/), [Controllers](https://kubernetes.io/docs/concepts/architecture/controller/), [ReplicaSet](https://kubernetes.io/docs/concepts/workloads/controllers/replicaset/), [kube-scheduler](https://kubernetes.io/docs/concepts/scheduling-eviction/kube-scheduler/), [Kubernetes self-healing](https://kubernetes.io/docs/concepts/architecture/self-healing/), [Cloud Controller Manager](https://kubernetes.io/docs/concepts/architecture/cloud-controller/), [Node autoscaling](https://kubernetes.io/docs/concepts/cluster-administration/node-autoscaling/), [Persistent Volumes](https://kubernetes.io/docs/concepts/storage/persistent-volumes/), and [Production environment](https://kubernetes.io/docs/setup/production-environment/)
- [Kubernetes Project Journey Report](https://www.cncf.io/reports/kubernetes-project-journey-report/)
- Provider snapshot sources: the service, billing, and free-offer pages linked in the [provider snapshot](#provider-snapshot-as-of-december-2026), captured 2026-12-05, including the [Azure free account article](https://learn.microsoft.com/en-us/azure/cost-management-billing/manage/create-free-services).

## Next Module

[Module 0.11: Your First Server](../module-0.11-your-first-server/) continues the capstone path by putting the pieces together: terminal skills, remote machines, files, and cloud thinking become your first deployed website.
