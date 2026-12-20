/* Cloud Atlas + Kube Isles offline prototype engine (v1, council-approved)
 * Zero external requests, no mode query parameters, no global slash shortcut,
 * confirmed-write storage gating, sibling aria-describedby status chips,
 * and deterministic 4-landmark Kube Isles art kit.
 */
(function () {
  'use strict';

  const STORAGE_KEY = 'kd-proto-v1';
  const MODES = ['atlas', 'isles'];
  const THEMES = ['light', 'dark'];

  const PARTS = [
    {
      key: 'prerequisites/zero-to-terminal',
      track: 'Fundamentals',
      name: 'Zero to Terminal',
      island: 'Cedar Key',
      art: 0,
      lessons: [
        { code: '0.1', title: 'What is a Computer?', lab: '', text: 'Hypothetical scenario: an app is down. One person suggests the server is out of memory, another says its disk is full, and a third suggests restarting it. Knowing the roles of memory, storage, processing, and the operating system helps you choose what to check before taking action.' },
        { code: '0.2', title: 'What is a Terminal?', lab: '', text: 'A terminal displays text and accepts input. A shell is the program that reads and runs commands you enter in a terminal. The prompt is the text the shell shows when it is ready for more input.' },
        { code: '0.3', title: 'First Terminal Commands', lab: '20 min', text: 'You will practice `pwd`, `ls`, `cd`, `mkdir`, `touch`, `cp`, `mv`, `rm`, and `clear`, then use pipes to connect commands. Check your location and targets before acting, and verify the results.' },
        { code: '0.4', title: 'Files and Directories', lab: '', text: 'When a command reports a file path, you need to know where it starts, how to inspect the file, and whether your account can reach it. These skills apply to notes and project files as well as system logs.' },
        { code: '0.5', title: 'Editing Files', lab: '', text: 'Real systems use text files for shell scripts, package lists, service configuration, environment files, documentation notes, and eventually Kubernetes manifests. Editing text safely is an operations skill.' },
        { code: '0.6', title: 'Git Basics — Track Your Work', lab: '', text: 'Git records snapshots, called commits, in a repository on your machine. You can inspect history and commit while offline, then exchange commits with another repository.' },
        { code: '0.7', title: 'What is Networking?', lab: '', text: 'Imagine someone tells you a small internal app is down. One teammate can open it from their laptop, another sees a browser error, and a third sees page not found. Which report chooses your first check?' },
        { code: '0.8', title: 'Servers and SSH', lab: '25 min', text: 'A server is a computer that provides data, resources, or services to other computers, its clients, such as web pages or shared files.' },
        { code: '0.9', title: 'Software and Packages', lab: '20 min', text: 'A Debian package carries files, version and dependency metadata, and installation scripts. Debian dpkg keeps a record of installed packages.' },
        { code: '0.10', title: 'What is the Cloud?', lab: '', text: 'Renting compute, storage, and networking on demand turns a hardware procurement project into a software capacity decision you can test today.' },
        { code: '0.11', title: 'Your First Server — Putting It All Together', lab: '', text: 'A web server accepts requests and sends responses. In this lesson nginx listens on a port and uses its configuration to decide which content to send.' }
      ]
    },
    {
      key: 'k8s/cka/part2-workloads-scheduling',
      track: 'CKA',
      name: 'Workloads & Scheduling',
      island: 'Beacon Bay',
      art: 1,
      lessons: [
        {
          code: '2.1',
          title: 'Pods Deep-Dive',
          lab: '40 min',
          text: 'Pods are the atomic unit of deployment in Kubernetes. Every container you run lives inside a pod, and every Deployment, StatefulSet, DaemonSet, and Job creates pods as the execution objects that land on nodes.',
          more: [
            'Think of a pod like an apartment. Containers share its network addresses and can mount shared volumes while keeping separate filesystem views. When one process binds a TCP port in that shared network namespace, a second process binding the same port hits an address-in-use error.',
            'Creating Pods Quickly Without Losing Control',
            'Generate a valid starting manifest with `kubectl run --dry-run=client -o yaml`, then inspect and edit the fields that matter before applying it.',
            '# Create a bare Pod (--restart defaults to Always)\nkubectl run nginx --image=nginx:1.30 --dry-run=client -o yaml',
            'Debugging Pods from Symptom to Evidence',
            'Start with the visible symptom, inspect events and logs for the next layer, and avoid mutating the Pod before you capture the evidence that distinguishes image pull, scheduling, and probe failures.'
          ],
          goals: [
            'Implement pods imperatively and declaratively with resource requests, probes, and security contexts',
            'Diagnose pod failures systematically across Pending, ImagePullBackOff, CrashLoopBackOff, readiness failures, and OOMKilled',
            'Configure liveness, readiness, and startup probes for applications with different startup behavior'
          ]
        },
        { code: '2.2', title: 'Deployments & ReplicaSets', lab: '40 min', text: 'A Deployment makes rollout and rollback declarative: you describe the desired Pod template and replica count, and Kubernetes continuously reconciles the real cluster toward that state.', splitDemo: '2 of 3 required lessons' },
        { code: '2.3', title: 'DaemonSets & StatefulSets', lab: '', text: 'Stateful workloads need stable ordinal identity, predictable network names, and persistent storage paired with each replica.', revisionPending: true },
        { code: '2.4', title: 'Jobs & CronJobs', lab: '30 min', text: 'A Job gives a one-off task such as a migration a completion target and retry budget; a CronJob runs Jobs on a schedule.' },
        { code: '2.5', title: 'Resource Management', lab: '40 min', text: 'Requests reserve node capacity for scheduling; limits bound runtime usage and protect neighboring workloads during memory pressure.' },
        { code: '2.6', title: 'Scheduling', lab: '45 min', text: 'Placement combines resource requests, taints and tolerations, node affinity, topology spread, and Pod disruption budgets.' },
        { code: '2.7', title: 'ConfigMaps & Secrets', lab: '45 min', text: 'Separating runtime configuration from container images lets the same verified image move from staging to production without rebuilding.' },
        { code: '2.8', title: 'Scheduler & Pod Lifecycle Theory', lab: '30 min', text: 'Inside the control plane, pending Pods trace through filtering, scoring, preemption, eviction, and container lifecycle hooks.' },
        { code: '2.9', title: 'Workload Autoscaling', lab: '40 min', text: 'Horizontal Pod Autoscaling adjusts replica counts from observed metrics instead of manual guesses.' }
      ]
    },
    {
      key: 'k8s/ckad/part1-design-build',
      track: 'CKAD',
      name: 'Design & Build',
      island: 'Copper Cove',
      art: 2,
      lessons: [
        { code: '1.1', title: 'Container Images', lab: '75 min', text: 'Container images are the handoff point between application development and Kubernetes operations: immutable digests and clear entrypoints prevent runtime drift.' },
        { code: '1.2', title: 'Jobs and CronJobs', lab: '45-50 min', text: 'Jobs run to a completion count and stop; CronJobs schedule Jobs with explicit concurrency and history policies.' },
        { code: '1.3', title: 'Multi-Container Pods', lab: '55 min', text: 'Multi-container Pods couple helper processes that must share a node, network namespace, and local volumes.' },
        { code: '1.4', title: 'Volumes for Developers', lab: '30 min', text: 'Storage lifecycle decides whether files survive container restarts or Pod rescheduling.' }
      ]
    },
    {
      key: 'platform/disciplines/reliability-engineering',
      track: 'Platform',
      name: 'Reliability Engineering',
      island: 'North Peak',
      art: 3,
      lessons: [
        { code: '2.1', title: 'What is Reliability?', lab: '', text: 'Users experience whether a click, payment, or upload succeeds within a reasonable time, not internal component uptime.' },
        { code: '2.2', title: 'Failure Modes and Effects', lab: '', text: 'Shared thread pools and global database connection pools couple non-critical features to checkout availability.' },
        { code: '2.3', title: 'Redundancy and Fault Tolerance', lab: '', text: 'True redundancy requires current state, fast failure detection, and failure-domain isolation.' },
        { code: '2.4', title: 'Measuring and Improving Reliability', lab: '', text: 'MTBF and MTTR explain why fast automatic recovery often beats chasing zero failures.' },
        { code: '2.5', title: 'SLIs, SLOs, and Error Budgets — The Theory', lab: '', text: 'Service level indicators and error budgets align release velocity with user-visible reliability.' }
      ]
    }
  ];

  const QUIZZES = [
    {
      part: 0,
      lesson: 0,
      name: 'A Full Desk Slows Everything Down',
      question: 'Your computer stalls for a few seconds whenever you switch from a photo editor to a spreadsheet while a music app and chat app are also open. What should you check first?',
      options: [
        ['How much free storage space is left on the disk.', false, 'Free disk space does not show whether RAM can hold the active data of everything you have open.'],
        ['Memory pressure and swap activity during the pause.', true, 'Pauses when switching between many open programs fit RAM running short. Checking memory pressure and swap activity during the pause confirms it.'],
        ['How many programs you have open at the moment.', false, 'Counting programs does not measure their memory footprint; memory pressure does.']
      ]
    },
    {
      part: 1,
      lesson: 4,
      name: 'Requests Place the Pod, Limits Bound It',
      question: 'A node has 600Mi of memory not yet requested by other Pods, and live memory use is low. Pod A requests 256Mi and Pod B requests 1Gi; both set a 1Gi limit. Which Pod can the scheduler place there?',
      options: [
        ['Neither, since each Pod has a 1Gi limit above 600Mi.', false, 'Limits do not replace requests. Placement is decided by the request, while the limit applies at runtime.'],
        ['Both, since the node has low live memory use.', false, 'The scheduler places Pods by requested capacity, not live usage; 1Gi does not fit in 600Mi.'],
        ['Pod A, since its 256Mi request fits in the 600Mi.', true, 'A request is the scheduling promise: Pod A (256Mi) fits in the unrequested 600Mi, whereas Pod B (1Gi) does not.']
      ]
    }
  ];

  const SVG_DEFS = `<svg aria-hidden="true" class="defs" width="0" height="0"><defs>
<linearGradient id="sky" x2="0" y2="1"><stop stop-color="var(--sky-0)"/><stop offset=".48" stop-color="var(--sky-1)"/><stop offset="1" stop-color="var(--sky-2)"/></linearGradient>
<linearGradient id="sea" x2=".22" y2="1"><stop stop-color="var(--sea-0)"/><stop offset=".52" stop-color="var(--sea-1)"/><stop offset="1" stop-color="var(--sea-2)"/></linearGradient>
<linearGradient id="sunset" x2="0" y2="1"><stop stop-color="#6572ae"/><stop offset=".5" stop-color="#ef9081"/><stop offset="1" stop-color="#ffc465"/></linearGradient>
<linearGradient id="night" x2="0" y2="1"><stop stop-color="#192d64"/><stop offset=".62" stop-color="#805c9e"/><stop offset="1" stop-color="#f0a182"/></linearGradient>
<linearGradient id="tide" x2="0" y2="1"><stop stop-color="#5ca7b8"/><stop offset=".45" stop-color="#1b7599"/><stop offset="1" stop-color="#103f69"/></linearGradient>
<linearGradient id="beam"><stop stop-color="#ffffac" stop-opacity="0"/><stop offset="1" stop-color="#fff189"/></linearGradient>
<pattern id="ripple" width="148" height="46" patternUnits="userSpaceOnUse"><path d="M5 6h21m5 0h4m44 19h36m-30 6h13m40-20h7M47 41h7m-39-8h8" stroke="#c6ffef" opacity=".48" stroke-width="1.7" stroke-linecap="round"/><path d="M50 17h20m35-8h9M4 35h34" stroke="#075776" stroke-width="3" opacity=".25" stroke-linecap="round"/></pattern>
<g id="fir"><path fill="#123548" d="M-1 0v-7h-7l5-9h-3l4-9h-2l4-12 5 14H3l4 9H4l5 8H1v6z"/><path fill="#236257" d="M0-37l-4 12h2l-4 9h3l-5 9h6l2-8z"/></g>
<g id="cabin"><path d="M-15 0v-14L-5-25l8 3 12 11V0z" fill="#fff1c1"/><path d="M-5-25l13 1 11 12H5z" fill="#d34926"/><path d="M4-12h11V0H4" fill="#c08442"/><path d="M-19-11l14-15 12 15M-7 0v-10m7 1v5m10-5v5" stroke="#253b47" fill="none" stroke-width="3"/></g>
<g id="flag"><path d="M0 0v-28" stroke="#153342" stroke-width="2"/><path fill="#ef542d" d="M0-28l21 4-6 3 5 4-20-2z"/></g>
<g id="cliff"><path fill="#92eee2" d="M-137-3l18-6 50-7 37-3L88-9l44 6-14 8-59 3 27 3-110 1-41-4-42 1z"/><path fill="#136078" d="M-116-4l9-15 15-2 28-23 27-9 48-7 43-6 12 20 30 14 17 26-9 10L32 2l-11 5-57-4-23 3-22-9z"/><path fill="#285368" d="M-101-6l12-24 13-9 19-4 18-22 32-19 25 7 28-2 29 32 19 6 19 24L99-3 17 0l-28 4-40-11z"/><path fill="#769534" d="M-97-23l10-13 13-7 19-20 25-16 24-11 39 5 31 12 6 10-21-9-21 1-18-3-23 5-26 5-18 17-22 10z"/><use href="#fir" transform="translate(79 -47) scale(1.3)"/><use href="#fir" transform="translate(66 -57) scale(1.8)"/><use href="#fir" transform="translate(-48 -53) scale(0.8)"/></g>
<g id="tower"><path d="M-21 1l8-69h29l8 69z" fill="#fff2cc"/><path d="M-18-25l2-18h35l2 18zM-22 0l2-12h42l2 12z" fill="#ed5128"/><path d="M-15-61l-7-8h44l-6 8M-10-68v-20h21v20M-15-87v-3L0-101l15 11v3z" fill="#142d42"/><path d="M-17-90L0-102l13 12" fill="#e34426"/><path d="M-8-84H8v12H-8z" fill="#ffb332"/></g>
<g id="land0"><use href="#cliff"/><use href="#fir" transform="translate(18 -76) scale(2.2)"/><use href="#fir" transform="translate(-17 -74) scale(2.6)"/><use href="#cabin" transform="translate(-1 -65) scale(1.3)"/><use href="#flag" transform="translate(24 -80) scale(0.9)"/></g>
<g id="land1"><use href="#cliff"/><use href="#tower" transform="translate(2 -78)"/><use href="#cabin" transform="translate(32 -69) scale(0.82)"/><use href="#fir" transform="translate(46 -64) scale(1.3)"/></g>
<g id="land2"><use href="#cliff"/><path fill="#f3bd76" d="M-31-68l7-57h20l9 54z"/><path fill="#a7322a" d="M-34-121l21-18 18 18z"/><g transform="translate(-14 -113) rotate(34)"><path d="M0-51V51M-51 0H51" stroke="#103951" stroke-width="4"/><path d="M2-51h12L3-11M51 2v13L10 3M-2 51h-12l11-40M-51-2v-12l40 11" fill="#fff9cf"/><circle r="5" fill="#ffb233"/></g><use href="#cabin" transform="translate(25 -68)"/></g>
<g id="land3"><path fill="#1e526e" d="M-110-23l32-56 12-9 18-41 22 21 33-80 32 64 10-6 47 97z"/><path fill="#fffce1" d="M-35-77L7-188l32 64-15-8 4 17-18-35-9 28-4-15-16 32 11-6z"/><use href="#cliff"/><use href="#cabin" transform="translate(-13 -75)"/><use href="#flag" transform="translate(5 -84)"/></g>
<g id="sail"><path d="M-33-10h68L22 1h-46z" fill="#102b46"/><path d="M-33-10h68l-5 4h-60z" fill="#fb6532"/><path d="M-5-10v-73" stroke="#122e43" stroke-width="3"/><path fill="#fffde4" d="M-2-75Q22-51 30-17L-2-14zM-9-66l-21 51h21z"/><path d="M-6-83l-22 5 22 5z" fill="#f44a27"/></g>
<g id="whale"><path d="M-44 1q14-29 47-22T51-29q-22 0-23-16 19-1 26 9 7-18 28-15-4 19-25 23-2 22-14 29" fill="#183451"/><path fill="#98dcd8" d="M-42 0q18-1 27-6l9 7"/><circle r="2" cy="-9" cx="-21" fill="#fff"/><path stroke="#defff2" fill="none" stroke-linecap="round" stroke-width="3" d="M-49 1h69m9 0h24m-66-31q0-20-14-17m16 13q3-16 11-15"/></g>
<g id="pier"><path d="M-110 4h-52m10-6V9m18-11V9m17-11V9" stroke="#512e29" stroke-width="4"/><path d="M-110 2h-52" stroke="#fac270" stroke-width="3"/><use href="#flag" transform="translate(-155 4)"/></g>
<g id="buoy"><path stroke="#fff4b1" stroke-width="2" d="M0 0v-15M-8 1H8"/><path d="M-5-1l2-10h6L5 0z" fill="#ff592c"/><path stroke="#fff" stroke-width="3" d="M-4-5h8"/></g>
<g id="lit" class="beacon-glow"><path fill="url(#beam)" d="M-226-24L0-5V5l-226 28z"/><circle r="24" fill="#fffabc" opacity=".32"/><circle r="10" fill="#ffca34"/><circle r="6" fill="#fffada"/></g>
<g id="gulls"><path stroke="#173f50" stroke-width="2.4" fill="none" stroke-linecap="round" d="M-30-14q9-2 13 6 3-10 13-11M7 2Q14 1 18 7q3-8 10-8"/></g>
<g id="cloud"><path fill="#fffbe4" d="M0 0q1-9 18-10 6-15 21-9 12-36 45-27 21 5 22 25 20-4 25 9 26-4 33 12z"/></g>
<g id="horizon">
<path fill="var(--day,url(#sky))" d="M0 0h600v221H0z"/>
<g opacity="var(--stars,0)" fill="#fffde1"><circle cx="38" cy="29" r="1.8"/><circle cx="118" cy="64" r="1.8"/><circle cx="192" cy="52" r="1.8"/><circle cx="275" cy="14" r="1.8"/><circle cx="405" cy="72" r="1.8"/><circle cx="492" cy="48" r="1.8"/><circle cx="552" cy="19" r="1.8"/></g>
<g transform="translate(181 147)"><g style="transform:var(--sun,none)"><g transform="translate(-181 -147)"><circle cx="181" cy="147" r="78" fill="#fff8b6" opacity=".35"/><circle cx="181" cy="147" r="62" fill="#fff5bb"/></g></g></g>
<g opacity="var(--haze,1)"><use href="#cloud" transform="translate(-56 98) scale(1.2)"/><use href="#cloud" transform="translate(423 102) scale(1.15)"/></g>
<path fill="var(--ridge,#6eacaf)" d="M0 161l49 15 35-5 49 5 75 18 53-18 39 1 117-2 60-7 64-34 59-9v106H0z"/>
<path fill="var(--middle,#397f94)" d="M0 131l40 27 58 19 57 24 168-27 88 16 73-3 116-39v75H0z"/>
<path fill="var(--water,url(#sea))" d="M0 210h600v150H0z"/><path fill="url(#ripple)" d="M0 210h600v150H0z"/>
<use href="#gulls" transform="translate(253 55) scale(0.94)"/>
<path fill="#0c465e" d="M0 297l25-6 28 24 32 18 66 27H0zm600-20-55 50-57 33h112z"/>
</g></defs></svg>`;

  const ATLAS_PLATE = `<svg aria-hidden="true" class="plate" viewBox="0 0 600 360" fill="none" stroke="var(--blue)" stroke-linejoin="round">
<defs>
<pattern id="grid" width="32" height="18" patternUnits="userSpaceOnUse"><path d="M0 0l32 18M0 18L32 0" opacity=".18" stroke-width=".7"/></pattern>
<pattern id="hashes" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M0 0v5" stroke-width="2.2"/></pattern>
<g id="cube" stroke-width="1.7"><path fill="var(--panel)" d="M0-40l37 20v42L0 42l-37-20v-42z"/><path fill="var(--soft)" d="M-37-20L0 0v42l-37-20z"/><path fill="var(--blue)" d="M0 0l37-20v42L0 42z"/><path d="M-33-13L-4 3v32l-29-16z" fill="url(#hashes)" stroke="none"/></g>
</defs>
<circle cx="294" cy="177" r="152" fill="var(--soft)" stroke="none"/>
<path d="M8 193L290 32 593 201 303 357z" stroke="none" fill="url(#grid)"/>
<circle cx="294" cy="177" r="164" stroke-dasharray="1 6" stroke-width="2"/>
<ellipse cx="292" cy="195" rx="257" ry="78" transform="rotate(-17 292 195)" stroke-dasharray="5 6" stroke-width="1.4"/>
<path d="M139 208l153-83 152 83v14l-152 84-153-84z" fill="var(--blue)" stroke-width="2"/>
<path d="M139 208l153 84v14l-153-84z" fill="var(--soft)" stroke-width="2"/>
<path d="M139 208l153 84 152-84-152-83z" fill="var(--panel)" stroke-width="2"/>
<path d="M217 121v102m151-102v102m-76-64v102" stroke-dasharray="4 4" stroke-width="1.7"/>
<use href="#cube" transform="translate(292 114)"/><use href="#cube" transform="translate(216 155)"/><use href="#cube" transform="translate(368 155)"/><use href="#cube" transform="translate(292 196)"/>
<path d="M292 74V18" stroke-width="3"/><path d="M293 18c16 9 23-5 49 2l-11 12 11 11c-24-9-33 7-49-2z" stroke="none" fill="#ee6a39"/>
<path d="M46 186h75l30-26m243 43 27 33h64m-98-131 38-21h96" stroke-width="1.5"/>
</svg>`;

  const LOGO_SVG = `<svg width="29" height="32" viewBox="0 0 40 44" aria-hidden="true"><path fill="currentColor" d="M20 0l19 11v22L20 44 1 33V11z"/><path fill="#fff" d="M7 16l11 6v14L7 30zm15 6 11-6v14l-11 6z"/><path d="M10 12l10-6 10 6-10 6z" fill="#ffa142"/></svg>`;
  const ARROW_SVG = `<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="M4 12h16m-7-7 7 7-7 7"/></svg>`;

  function defaultState() {
    return {
      mode: 'atlas',
      theme: 'light',
      part: 1,
      lesson: 0,
      last: [1, 0],
      read: { '0-0': true, '0-1': true },
      reading: { '1-0': true },
      labs: { '1-0': 1 },
      daily: {},
      selectedPort: 1,
      labsOnly: false
    };
  }

  function loadState() {
    try {
      const raw = window.sessionStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      const parsed = JSON.parse(raw);
      const base = defaultState();
      if (MODES.includes(parsed.mode)) base.mode = parsed.mode;
      if (THEMES.includes(parsed.theme)) base.theme = parsed.theme;
      if (Number.isInteger(parsed.part) && PARTS[parsed.part]) base.part = parsed.part;
      if (Number.isInteger(parsed.lesson) && PARTS[base.part].lessons[parsed.lesson]) base.lesson = parsed.lesson;
      if (Array.isArray(parsed.last) && PARTS[parsed.last[0]] && PARTS[parsed.last[0]].lessons[parsed.last[1]]) base.last = parsed.last;
      if (parsed.read && typeof parsed.read === 'object') base.read = parsed.read;
      if (parsed.reading && typeof parsed.reading === 'object') base.reading = parsed.reading;
      if (parsed.labs && typeof parsed.labs === 'object') base.labs = parsed.labs;
      if (parsed.daily && typeof parsed.daily === 'object') base.daily = parsed.daily;
      if (Number.isInteger(parsed.selectedPort) && PARTS[parsed.selectedPort]) base.selectedPort = parsed.selectedPort;
      base.labsOnly = Boolean(parsed.labsOnly);
      return base;
    } catch {
      return defaultState();
    }
  }

  function commitState(nextState) {
    try {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
      setWarn('');
      return true;
    } catch {
      setWarn('Browser storage could not be written. Your change was not saved.');
      return false;
    }
  }

  function setWarn(msg) {
    const el = document.getElementById('storage-warn');
    if (!el) return;
    el.textContent = msg;
    el.hidden = !msg;
  }

  function announce(msg) {
    const el = document.getElementById('announce');
    if (el) el.textContent = msg;
  }

  function esc(str) {
    return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function fmt(str) {
    return esc(str).replace(/`([^`]+)`/g, '<code>$1</code>');
  }

  function partCounts(state, pIdx) {
    const part = PARTS[pIdx];
    let readDone = 0;
    let labsTotal = 0;
    let labsDone = 0;
    let labsInProg = 0;
    part.lessons.forEach((l, i) => {
      const k = `${pIdx}-${i}`;
      if (state.read[k]) readDone++;
      if (l.lab) {
        labsTotal++;
        if (state.labs[k] === 2) labsDone++;
        else if (state.labs[k] === 1) labsInProg++;
      }
    });
    return { readDone, total: part.lessons.length, labsDone, labsInProg, labsTotal };
  }

  function renderMeter(state, pIdx) {
    const part = PARTS[pIdx];
    const c = partCounts(state, pIdx);
    const segs = part.lessons.map((_, i) => `<i class="${state.read[`${pIdx}-${i}`] ? 'yes' : ''}"></i>`).join('');
    return `<div class="meter" aria-hidden="true">${segs}</div>
<div class="stat"><span><b>${c.readDone} of ${c.total}</b> lessons read</span>${c.labsTotal ? `<span><b>${c.labsDone} of ${c.labsTotal}</b> labs done${c.labsInProg ? ` · ${c.labsInProg} in progress` : ''}</span>` : ''}</div>`;
  }

  function quizIndexForPart(pIdx) {
    return QUIZZES.findIndex((q) => q.part === pIdx);
  }

  function hasSavedDailyForPart(state, pIdx) {
    const qIdx = quizIndexForPart(pIdx);
    return qIdx >= 0 && Boolean(state.daily[qIdx]);
  }

  function resolveLabTarget(state) {
    const pIdx = state.part;
    const part = PARTS[pIdx];
    if (!part) return null;
    let lIdx = state.lesson;
    if (!part.lessons[lIdx] || !part.lessons[lIdx].lab) {
      lIdx = part.lessons.findIndex((l) => Boolean(l.lab));
      if (lIdx < 0) return null;
    }
    return { pIdx, lIdx, part, les: part.lessons[lIdx], key: `${pIdx}-${lIdx}` };
  }

  function renderIslandScene(state, pIdx, compact) {
    const part = PARTS[pIdx];
    const c = partCounts(state, pIdx);
    const hasWhale = hasSavedDailyForPart(state, pIdx);
    const skyCls = c.readDone === c.total ? 'night' : c.readDone > 0 ? 'sunset' : '';
    const litCount = Math.min(c.readDone, 10);
    const buoyCount = Math.min(c.labsDone, 8);
    const buoys = Array.from({ length: buoyCount }, (_, b) => `<use href="#buoy" transform="translate(${120 + b * 24} 285) scale(0.85)"/>`).join('');
    const vb = compact ? '0 25 600 260' : '0 0 600 340';
    return `<svg aria-hidden="true" class="picture ${skyCls}" viewBox="${vb}" preserveAspectRatio="xMidYMid slice">
<use href="#horizon"/>
<g transform="translate(365 268) scale(1.12)">
  <use href="#land${part.art}"/>
  ${litCount > 0 ? '<use href="#lit" transform="translate(2 -156)"/>' : ''}
  ${c.labsDone > 0 ? '<use href="#pier"/>' : ''}
</g>
${buoys}
<use href="#sail" transform="translate(125 266) scale(0.92)"/>
${hasWhale ? '<use href="#whale" transform="translate(220 308) scale(0.76)"/>' : ''}
</svg>`;
  }

  function applyRootAttrs(state) {
    document.documentElement.setAttribute('data-mode', state.mode);
    document.documentElement.setAttribute('data-theme', state.theme);
  }

  function renderHeader(state, page) {
    const header = document.querySelector('header.site-header');
    if (!header) return;
    const isDaily = page === 'daily';
    const isIndex = page === 'index';
    const navHtml = isIndex
      ? '<span class="over">Offline design preview</span>'
      : `<nav class="global" aria-label="Study navigation">
          <a href="home.html" ${page === 'home' ? 'aria-current="page"' : ''}>Home</a>
          <a href="map.html" ${page === 'map' || page === 'part' ? 'aria-current="page"' : ''}>Course map</a>
          <a href="daily.html" ${isDaily ? 'aria-current="page"' : ''}>Daily Dojo</a>
          <a href="index.html">Compare modes</a>
        </nav>`;
    const toolsHtml = `<div class="tools">
      <div class="modes" role="group" aria-label="Study mode">
        <button type="button" data-action="mode" data-val="atlas" aria-pressed="${state.mode === 'atlas'}">Cloud Atlas</button>
        <button type="button" data-action="mode" data-val="isles" aria-pressed="${state.mode === 'isles'}">Kube Isles</button>
      </div>
      <button type="button" class="theme-btn" data-action="theme" aria-pressed="${state.theme === 'dark'}">Theme: ${state.theme === 'dark' ? 'Dark' : 'Light'}</button>
    </div>`;
    header.innerHTML = `<div class="wrap"><a class="brand" href="home.html">${LOGO_SVG}<span>KubeDojo</span></a>${navHtml}${toolsHtml}</div>`;
  }

  function renderFooter(state) {
    const footer = document.querySelector('footer.site-footer');
    if (!footer) return;
    footer.innerHTML = `<span>Mode: <b>${state.mode === 'isles' ? 'Kube Isles' : 'Cloud Atlas'}</b> · Theme: <b>${state.theme === 'dark' ? 'Dark' : 'Light'}</b> · Offline tab-only preview (zero external requests)</span>
      <a class="spacer" href="index.html">All preview pages</a>
      <button type="button" data-action="reset">Reset demo</button>`;
  }

  function nextAction(state) {
    const [pIdx, lIdx] = state.last;
    const k = `${pIdx}-${lIdx}`;
    const les = PARTS[pIdx].lessons[lIdx];
    if (les.lab && state.labs[k] === 1) {
      return { cta: 'Return to lab briefing', href: 'lab.html', note: 'Killercoda opens externally and restarts its live cluster on return.', pIdx, lIdx };
    }
    if (!state.read[k]) {
      return { cta: 'Continue lesson', href: 'lesson.html', note: 'Resume where you stopped reading.', pIdx, lIdx };
    }
    if (les.lab && !state.labs[k]) {
      return { cta: 'Open lab briefing', href: 'lab.html', note: 'Launch the hands-on lab when ready.', pIdx, lIdx };
    }
    return { cta: 'Open course part', href: 'part.html', note: 'Pick the next unread lesson.', pIdx, lIdx };
  }

  function renderIndex(state) {
    const pages = [
      ['01', 'Landing & resume', 'home.html'],
      ['02', 'Course map', 'map.html'],
      ['03', 'Course part · CKA Part 2', 'part.html'],
      ['04', 'Lesson · Pods Deep-Dive', 'lesson.html'],
      ['05', 'Lab briefing · Pods', 'lab.html'],
      ['06', 'Lesson finished', 'finish.html'],
      ['07', 'Daily Dojo check', 'daily.html']
    ];
    const strip = (mode) => pages.map(([num, label, href]) =>
      `<a href="${href}" data-set-mode="${mode}"><b aria-hidden="true">${num}</b><span>${label}</span>${ARROW_SVG}</a>`
    ).join('');
    return `<div class="flow">
      <div class="over">Cloud Atlas + Kube Isles · Offline prototype (v1)</div>
      <h1>One course, two ways to study.</h1>
      <p class="lead">Switch between <b>Cloud Atlas</b> (default) and <b>Kube Isles</b> on any page, in light or dark theme. Your place, reading marks, lab states, and Daily Dojo outcomes travel with you in this tab without rewriting URLs.</p>
    </div>
    <div class="pairing">
      <section class="preview" aria-label="Cloud Atlas mode">
        <a href="home.html" data-set-mode="atlas">
          <div class="cover">${ATLAS_PLATE}</div>
          <div class="pane"><div><div class="over">Default mode</div><h2>Cloud Atlas</h2></div><span class="btn">Open home ${ARROW_SVG}</span></div>
        </a>
        <nav class="strip" aria-label="Cloud Atlas pages">${strip('atlas')}</nav>
      </section>
      <section class="preview" aria-label="Kube Isles mode">
        <a href="home.html" data-set-mode="isles">
          <div class="cover">${renderIslandScene(state, 1, true)}</div>
          <div class="pane"><div><div class="over">Switchable mode</div><h2>Kube Isles</h2></div><span class="btn">Open home ${ARROW_SVG}</span></div>
        </a>
        <nav class="strip" aria-label="Kube Isles pages">${strip('isles')}</nav>
      </section>
    </div>`;
  }

  function renderHome(state) {
    const resume = nextAction(state);
    const part = PARTS[resume.pIdx];
    const les = part.lessons[resume.lIdx];
    const partQIdx = quizIndexForPart(resume.pIdx);
    const qIdx = partQIdx >= 0 ? partQIdx : 0;
    const solved = Boolean(state.daily[qIdx]);
    const resumeAttr = resume.href === 'part.html'
      ? `data-select-part="${resume.pIdx}"`
      : `data-select-lesson="${resume.pIdx}:${resume.lIdx}"`;
    return `<section class="hero">
      <div class="flow">
        <div class="over">Pick up where you left off</div>
        <h1>${esc(les.code)}: ${esc(les.title)}</h1>
        <p class="lead">${esc(part.track)} · ${esc(part.name)}. ${esc(resume.note)}</p>
        ${renderMeter(state, resume.pIdx)}
        <div class="actions">
          <a class="btn" href="${resume.href}" ${resumeAttr}>${esc(resume.cta)} ${ARROW_SVG}</a>
          <a class="plain" href="part.html" data-select-part="${resume.pIdx}">View part outline</a>
          <a class="plain" href="map.html">Course map</a>
        </div>
      </div>
      <div class="print">
        <div class="atlas-only">${ATLAS_PLATE}</div>
        <div class="isle-only">${renderIslandScene(state, resume.pIdx, false)}</div>
        <div class="placard">
          <span class="atlas-only">${esc(part.track)} · ${esc(part.name)}</span>
          <span class="isle-only">${esc(part.island)} · ${esc(part.name)}</span>
        </div>
      </div>
    </section>
    <section class="flow" aria-labelledby="parts-heading">
      <h2 id="parts-heading">Course parts (4-part preview of 138 production parts)</h2>
      <div class="choices">${PARTS.map((p, idx) => `
        <a class="choice" href="part.html" data-select-part="${idx}">
          <span class="over">${esc(p.track)}</span>
          <h3>${esc(p.name)}</h3>
          <span class="hint isle-only">Landmark: ${esc(p.island)}</span>
          ${renderMeter(state, idx)}
        </a>`).join('')}
      </div>
    </section>
    <section class="practice" aria-labelledby="daily-heading">
      <div class="flow">
        <div class="over">Daily Dojo · ${solved ? 'Saved outcome recorded' : '4 min check'}</div>
        <h2 id="daily-heading">${esc(QUIZZES[qIdx].name)}</h2>
        <p>${solved ? 'Eligible saved outcome recorded. In Kube Isles mode, the whale is spotted on this part.' : 'Zero analytics. Separate from lesson reading and lab credit.'}</p>
      </div>
      <a class="btn" href="daily.html" data-select-part="${QUIZZES[qIdx].part}">${solved ? 'Review check' : 'Try Daily Dojo'} ${ARROW_SVG}</a>
    </section>`;
  }

  function renderMap(state) {
    const sel = state.selectedPort;
    const part = PARTS[sel];
    const c = partCounts(state, sel);
    const qIdx = quizIndexForPart(sel);
    const hasWhale = qIdx >= 0 && Boolean(state.daily[qIdx]);
    return `<div class="flow">
      <div class="over">Course map · ${state.mode === 'isles' ? 'Kube Isles archipelago' : 'Cloud Atlas overview'}</div>
      <h1>Navigate by part, keep your place.</h1>
      <p class="lead">Production mounts this view inline with zero new URLs. All 138 parts share the deterministic 4-landmark art kit in Kube Isles mode, while text progress and interrupted-lab status stay visible in both modes.</p>
    </div>
    <div class="split" style="margin-top:24px">
      <div class="ports" role="group" aria-label="Course parts">${PARTS.map((p, idx) => {
        const pc = partCounts(state, idx);
        return `<button type="button" class="port-card" data-action="port" data-val="${idx}" aria-pressed="${idx === sel}">
          <span class="over">${esc(p.track)}${state.mode === 'isles' ? ` · ${esc(p.island)}` : ''}</span>
          <span class="port-title">${esc(p.name)}</span>
          <span class="chips">
            <span class="chip ${pc.readDone === pc.total ? 'ok' : pc.readDone > 0 ? 'prog' : ''}">${pc.readDone}/${pc.total} read</span>
            ${pc.labsInProg ? `<span class="chip prog">Lab in progress (${pc.labsInProg})</span>` : ''}
            ${pc.labsDone ? `<span class="chip ok">${pc.labsDone}/${pc.labsTotal} labs done</span>` : ''}
          </span>
        </button>`;
      }).join('')}</div>
      <aside class="panel flow" id="portdetails">
        <div class="over">${esc(part.track)}${state.mode === 'isles' ? ` · ${esc(part.island)}` : ''}</div>
        <h2>${esc(part.name)}</h2>
        <div class="print">
          <div class="atlas-only">${ATLAS_PLATE}</div>
          <div class="isle-only">${renderIslandScene(state, sel, true)}</div>
        </div>
        ${renderMeter(state, sel)}
        <div class="chips">
          ${c.labsInProg ? '<span class="chip prog">Interrupted lab waiting</span>' : ''}
          ${qIdx < 0 ? '<span class="chip">No Daily Dojo sample for this part</span>' : hasWhale ? '<span class="chip ok">Daily Dojo outcome saved · Whale spotted</span>' : '<span class="chip">Daily Dojo not yet saved</span>'}
        </div>
        <div class="actions">
          <a class="btn" href="part.html" data-select-part="${sel}">Open part ${ARROW_SVG}</a>
          <a class="plain" href="home.html">Back to Home</a>
        </div>
      </aside>
    </div>`;
  }

  function renderPart(state) {
    const pIdx = state.part;
    const part = PARTS[pIdx];
    const rows = part.lessons.map((les, idx) => {
      if (state.labsOnly && !les.lab) return '';
      const k = `${pIdx}-${idx}`;
      const isRead = Boolean(state.read[k]);
      const isReading = !isRead && Boolean(state.reading[k]);
      const labState = state.labs[k] || 0;
      const isCur = state.last[0] === pIdx && state.last[1] === idx;
      const statusId = `st-${pIdx}-${idx}`;
      const readChip = isRead
        ? '<span class="chip ok"><span aria-hidden="true">✓</span> Read</span>'
        : isReading
          ? '<span class="chip prog"><span aria-hidden="true">◔</span> Reading in progress</span>'
          : '<span class="chip"><span aria-hidden="true">○</span> Unread</span>';
      const splitChip = les.splitDemo ? `<span class="chip info"><span aria-hidden="true">◒</span> Split: ${esc(les.splitDemo)}</span>` : '';
      const revChip = les.revisionPending ? '<span class="chip warn"><span aria-hidden="true">!</span> Revision pending</span>' : '';
      let labLink = '';
      if (les.lab) {
        const labCls = labState === 2 ? 'state-ok' : labState === 1 ? 'state-prog' : '';
        const labPrefix = labState === 2 ? '✓ Lab done' : labState === 1 ? '◔ Return to lab' : `▷ Lab available · ${les.lab}`;
        labLink = `<a class="tiny ${labCls}" href="lab.html" data-select-lesson="${pIdx}:${idx}">${esc(labPrefix)}<span class="sr"> — ${esc(les.title)}</span></a>`;
      }
      return `<li class="${isCur ? 'current' : ''}">
        <span class="num ${isRead ? 'ok' : isReading ? 'prog' : ''}" aria-hidden="true">${isRead ? '✓' : esc(les.code)}</span>
        <div class="row-main">
          <a class="titlelink" href="lesson.html" data-select-lesson="${pIdx}:${idx}" aria-describedby="${statusId}">${esc(les.code)}: ${esc(les.title)}</a>
          <span class="chips" id="${statusId}">${readChip}${splitChip}${revChip}</span>
        </div>
        ${labLink}
      </li>`;
    }).join('');

    return `<nav class="crumb" aria-label="Breadcrumb"><a href="map.html">← Course map</a><span>/</span><span>${esc(part.track)} · ${esc(part.name)}</span></nav>
    <div class="split">
      <div class="flow">
        <div class="over">${esc(part.track)}${state.mode === 'isles' ? ` · ${esc(part.island)}` : ''}</div>
        <h1>${esc(part.name)}</h1>
        ${renderMeter(state, pIdx)}
        <div class="actions">
          <a class="btn" href="lesson.html" data-select-lesson="${pIdx}:0">Open first lesson ${ARROW_SVG}</a>
          <button type="button" class="tiny" data-action="filter" aria-pressed="${state.labsOnly}">${state.labsOnly ? 'Show all lessons' : 'Labs only'}</button>
        </div>
        <ol class="rows">${rows}</ol>
      </div>
      <aside class="rail">
        <div class="print">
          <div class="atlas-only">${ATLAS_PLATE}</div>
          <div class="isle-only">${renderIslandScene(state, pIdx, true)}</div>
        </div>
        <div class="panel flow">
          <div class="over">Switch preview part</div>
          ${PARTS.map((p, idx) => idx === pIdx
            ? `<p><b>${esc(p.track)} · ${esc(p.name)}</b> (current)</p>`
            : `<a class="plain" href="part.html" data-select-part="${idx}">${esc(p.track)} · ${esc(p.name)}</a>`
          ).join('')}
        </div>
      </aside>
    </div>`;
  }

  function renderLesson(state) {
    const pIdx = state.part;
    const lIdx = state.lesson;
    const part = PARTS[pIdx];
    const les = part.lessons[lIdx];
    const k = `${pIdx}-${lIdx}`;
    const isRead = Boolean(state.read[k]);
    const labState = state.labs[k] || 0;
    const moreHtml = les.more
      ? `<p>${fmt(les.more[0])}</p><h2>${esc(les.more[1])}</h2><p>${fmt(les.more[2])}</p><pre>${esc(les.more[3])}</pre><h2>${esc(les.more[4])}</h2><p>${fmt(les.more[5])}</p>`
      : '';
    return `<nav class="crumb" aria-label="Breadcrumb"><a href="part.html" data-select-part="${pIdx}">← ${esc(part.track)} · ${esc(part.name)}</a><span>/</span><span>${esc(les.code)}</span></nav>
    <div class="split">
      <article class="flow">
        <div class="over">Lesson · ${esc(les.code)}</div>
        <h1>${esc(les.title)}</h1>
        <div class="chips">
          <span class="chip ${isRead ? 'ok' : 'prog'}">${isRead ? '✓ Read' : '◔ Reading in progress'}</span>
          ${les.revisionPending ? '<span class="chip warn">! Revision pending</span>' : ''}
          ${les.splitDemo ? `<span class="chip info">◒ Split module: ${esc(les.splitDemo)}</span>` : ''}
          ${les.lab ? `<a class="tiny ${labState === 2 ? 'state-ok' : labState === 1 ? 'state-prog' : ''}" href="lab.html" data-select-lesson="${pIdx}:${lIdx}">${labState === 2 ? '✓ Lab done' : labState === 1 ? '◔ Return to lab' : `▷ Lab · ${les.lab}`}</a>` : ''}
        </div>
        <p class="lead">${fmt(les.text)}</p>
        ${moreHtml}
        <section class="panel flow" id="kd-finish" aria-labelledby="end-heading">
          <div class="over">Explicit reversible credit</div>
          <h2 id="end-heading">Record your reading progress</h2>
          <p>UI marks update only after browser storage confirms the write.</p>
          <div class="actions">
            <button type="button" class="btn ${isRead ? 'secondary' : ''}" data-action="toggle-read" aria-pressed="${isRead}">${isRead ? '✓ Read · Undo mark' : 'Mark lesson read'}</button>
            <a class="plain" href="finish.html">Preview inline finish state ${ARROW_SVG}</a>
            ${les.lab ? `<a class="plain" href="lab.html" data-select-lesson="${pIdx}:${lIdx}">Go to lab briefing</a>` : ''}
          </div>
        </section>
      </article>
      <aside class="rail">
        <div class="print">
          <div class="atlas-only">${ATLAS_PLATE}</div>
          <div class="isle-only">${renderIslandScene(state, pIdx, true)}</div>
        </div>
        <div class="panel flow">
          <div class="over">${esc(part.name)}</div>
          ${renderMeter(state, pIdx)}
          <a class="plain" href="part.html" data-select-part="${pIdx}">Back to part outline</a>
        </div>
      </aside>
    </div>`;
  }

  function renderLab(state) {
    const target = resolveLabTarget(state);
    if (!target) {
      const part = PARTS[state.part];
      return `<nav class="crumb" aria-label="Breadcrumb"><a href="part.html" data-select-part="${state.part}">← ${esc(part.track)} · ${esc(part.name)}</a><span>/</span><span>Lab panel (#kd-lab)</span></nav>
      <div class="split">
        <div class="flow">
          <div class="over">${esc(part.track)} · ${esc(part.name)}</div>
          <h1>No hands-on lab in this part</h1>
          <section class="panel flow" id="kd-lab">
            <div class="chip">No lab assigned</div>
            <h2>This part has reading lessons only</h2>
            <p>None of the lessons in ${esc(part.name)} define a Killercoda lab, so no lab progress can be recorded here.</p>
            <div class="actions">
              <a class="btn" href="part.html" data-select-part="${state.part}">Back to ${esc(part.name)}</a>
              <a class="plain" href="lab.html" data-select-lesson="1:0">Preview CKA Pods lab ${ARROW_SVG}</a>
            </div>
          </section>
        </div>
        <aside class="rail">
          <div class="print">
            <div class="atlas-only">${ATLAS_PLATE}</div>
            <div class="isle-only">${renderIslandScene(state, state.part, true)}</div>
          </div>
          <div class="panel flow">
            <div class="over">${esc(part.name)}</div>
            ${renderMeter(state, state.part)}
          </div>
        </aside>
      </div>`;
    }
    const { pIdx, lIdx, part, les, key: k } = target;
    const labState = state.labs[k] || 0;
    const body = labState === 2
      ? `<div class="chip ok">✓ Lab complete</div>
         <h2>${state.mode === 'isles' ? `Pier built at ${esc(part.island)}` : 'Lab completion recorded'}</h2>
         <p>You explicitly marked this lab complete. ${state.read[k] ? 'The lesson is also marked read.' : 'The lesson remains unread until you mark it separately.'}</p>
         <div class="actions"><button type="button" class="btn secondary" data-action="lab-undo">Undo lab completion</button><a class="plain" href="finish.html" data-select-lesson="${pIdx}:${lIdx}">Continue to finish summary</a></div>`
      : labState === 1
        ? `<div class="chip prog">◔ Lab in progress</div>
           <h2>Did you finish the Killercoda scenario?</h2>
           <p>Killercoda runs externally and restarts a fresh cluster when reopened. Opening the lab never awards credit — mark it complete only when you finish.</p>
           <div class="actions"><button type="button" class="btn" data-action="lab-done">Mark lab complete</button><button type="button" class="btn secondary" data-action="lab-reset">Clear in-progress state</button></div>`
        : `<div class="chip">▷ Lab available · ${esc(les.lab)}</div>
           <h2>Before you launch Killercoda</h2>
           <p>The live environment opens in a new tab on Killercoda and resets between sessions. Return to this module page to record your result; launching gives no credit by itself.</p>
           <div class="actions"><button type="button" class="btn" data-action="lab-start">Simulate lab launch ↗</button></div>`;

    return `<nav class="crumb" aria-label="Breadcrumb"><a href="lesson.html" data-select-lesson="${pIdx}:${lIdx}">← ${esc(les.code)}: ${esc(les.title)}</a><span>/</span><span>Lab panel (#kd-lab)</span></nav>
    <div class="split">
      <div class="flow">
        <div class="over">Hands-on lab · ${esc(les.lab)}</div>
        <h1>${esc(les.title)}</h1>
        <section class="panel flow" id="kd-lab">${body}</section>
        ${les.goals ? `<section class="panel flow"><h2>Learning objectives</h2><ul>${les.goals.map((g) => `<li>${esc(g)}</li>`).join('')}</ul></section>` : ''}
      </div>
      <aside class="rail">
        <div class="print">
          <div class="atlas-only">${ATLAS_PLATE}</div>
          <div class="isle-only">${renderIslandScene(state, pIdx, true)}</div>
        </div>
        <div class="panel flow">
          <div class="over">${esc(part.name)}</div>
          ${renderMeter(state, pIdx)}
        </div>
      </aside>
    </div>`;
  }

  function renderFinish(state) {
    const pIdx = state.part;
    const lIdx = state.lesson;
    const part = PARTS[pIdx];
    const les = part.lessons[lIdx];
    const nextIdx = lIdx + 1 < part.lessons.length ? lIdx + 1 : 0;
    const nextLes = part.lessons[nextIdx];
    return `<nav class="crumb" aria-label="Breadcrumb"><a href="part.html" data-select-part="${pIdx}">← ${esc(part.track)} · ${esc(part.name)}</a><span>/</span><span>Inline finish preview (#kd-finish)</span></nav>
    <div class="split">
      <div class="flow">
        <div class="over">${state.mode === 'isles' ? `Beacon lit · ${esc(part.island)}` : 'Lesson finished'}</div>
        <h1 tabindex="-1" id="finish-heading">${esc(les.code)}: ${esc(les.title)}</h1>
        <p class="lead">Production renders this summary inline inside the module page at <code>#kd-finish</code> with zero new URLs. Focus moves to the heading with a visible focus ring; reduced motion hides animation and the replay control purely via CSS.</p>
        ${renderMeter(state, pIdx)}
        <div class="actions">
          <a class="btn" href="lesson.html" data-select-lesson="${pIdx}:${nextIdx}">Next: ${esc(nextLes.code)} ${esc(nextLes.title)} ${ARROW_SVG}</a>
          <button type="button" class="tiny" id="replay" data-action="replay">Replay beacon cue</button>
          <a class="plain" href="daily.html">Try Daily Dojo check</a>
        </div>
      </div>
      <aside class="rail">
        <div class="print">
          <div class="atlas-only">${ATLAS_PLATE}</div>
          <div class="isle-only">${renderIslandScene(state, pIdx, false)}</div>
        </div>
      </aside>
    </div>`;
  }

  function renderDaily(state) {
    const partQIdx = quizIndexForPart(state.part);
    const qIdx = partQIdx >= 0 ? partQIdx : 0;
    const q = QUIZZES[qIdx];
    const solved = Boolean(state.daily[qIdx]);
    return `<div class="split">
      <div class="flow">
        <div class="over">Daily Dojo · Zero analytics · EN-only</div>
        <h1>${esc(q.name)}</h1>
        <p class="lead">Lesson reading and lab credit stay separate. Recording a correct Daily Dojo check saves an eligible outcome that unlocks the whale sighting in Kube Isles mode.</p>
        <section class="panel flow">
          <p><b>${esc(q.question)}</b></p>
          <div class="quiz-options">${q.options.map(([label], idx) => `
            <button type="button" class="quiz-opt" data-action="answer" data-val="${idx}" aria-pressed="false">
              <b>${'ABC'[idx]}</b><span>${esc(label)}</span>
            </button>`).join('')}
          </div>
          <div class="result-box" id="quiz-result" role="status">${solved ? '<b>Eligible saved outcome recorded.</b> Check the Course map in Kube Isles mode to see the whale sighting.' : ''}</div>
        </section>
        <div class="actions">
          <a class="btn" href="lesson.html" data-select-lesson="${q.part}:${q.lesson}">Return to parent lesson ${ARROW_SVG}</a>
          <button type="button" class="tiny" data-action="swap-quiz">Switch sample check</button>
        </div>
      </div>
      <aside class="rail">
        <div class="print">
          <div class="atlas-only">${ATLAS_PLATE}</div>
          <div class="isle-only">${renderIslandScene(state, q.part, true)}</div>
        </div>
        <div class="panel flow">
          <div class="over">Preserved /daily/ invariants</div>
          <p>Zero analytics requests (#3919), closed-book reading gate (#4417), existing streak counter untouched, and no language switcher on EN-only Daily pages.</p>
        </div>
      </aside>
    </div>`;
  }

  function init() {
    const page = document.body.dataset.page || 'home';
    const PAGE_OWNS_TARGET = ['part', 'lesson', 'lab', 'finish', 'daily'].includes(page);
    document.body.insertAdjacentHTML('afterbegin', SVG_DEFS);

    let entryTarget = null;

    function pinEntryTarget(pIdx, lIdx) {
      if (!PAGE_OWNS_TARGET) return;
      entryTarget = { part: pIdx, lesson: lIdx };
      try {
        window.history.replaceState({ kdProtoPart: pIdx, kdProtoLesson: lIdx }, '');
      } catch {
        // Ignore restricted history API environments.
      }
    }

    function readEntryTarget() {
      if (!PAGE_OWNS_TARGET) return null;
      const hs = window.history.state;
      if (hs && Number.isInteger(hs.kdProtoPart) && PARTS[hs.kdProtoPart]) {
        const lIdx = Number.isInteger(hs.kdProtoLesson) && PARTS[hs.kdProtoPart].lessons[hs.kdProtoLesson] ? hs.kdProtoLesson : 0;
        entryTarget = { part: hs.kdProtoPart, lesson: lIdx };
        return entryTarget;
      }
      if (entryTarget && PARTS[entryTarget.part]) {
        pinEntryTarget(entryTarget.part, entryTarget.lesson);
        return entryTarget;
      }
      return null;
    }

    function refreshSharedState() {
      const fresh = loadState();
      const pinned = readEntryTarget();
      if (pinned) {
        fresh.part = pinned.part;
        fresh.lesson = pinned.lesson;
      }
      return fresh;
    }

    let state = refreshSharedState();
    pinEntryTarget(state.part, state.lesson);
    if (page === 'lesson') {
      const k = `${state.part}-${state.lesson}`;
      if (!state.read[k] && !state.reading[k]) {
        const next = Object.assign({}, state, { reading: Object.assign({}, state.reading, { [k]: true }), last: [state.part, state.lesson] });
        if (commitState(next)) state = next;
      }
    }

    function render() {
      applyRootAttrs(state);
      renderHeader(state, page);
      renderFooter(state);
      const main = document.getElementById('main');
      const map = { index: renderIndex, home: renderHome, map: renderMap, part: renderPart, lesson: renderLesson, lab: renderLab, finish: renderFinish, daily: renderDaily };
      if (main && map[page]) main.innerHTML = map[page](state);
      if (page === 'finish') {
        const h1 = document.getElementById('finish-heading');
        if (h1) h1.focus();
      }
    }

    window.addEventListener('pageshow', (e) => {
      if (e.persisted) {
        state = refreshSharedState();
        render();
      }
    });

    window.addEventListener('popstate', () => {
      state = refreshSharedState();
      render();
      window.scrollTo(0, 0);
      document.getElementById('main')?.focus({ preventScroll: true });
    });

    document.addEventListener('click', (e) => {
      const skip = e.target.closest('a.skip');
      if (skip) {
        e.preventDefault();
        const main = document.getElementById('main');
        if (main) {
          main.scrollIntoView({ block: 'start' });
          main.focus({ preventScroll: true });
        }
        return;
      }

      const link = e.target.closest('a[data-set-mode], a[data-select-part], a[data-select-lesson]');
      if (link) {
        const next = loadState();
        if (link.dataset.setMode && MODES.includes(link.dataset.setMode)) next.mode = link.dataset.setMode;
        if (link.dataset.selectPart !== undefined) {
          const p = Number(link.dataset.selectPart);
          if (PARTS[p]) { next.part = p; next.lesson = 0; next.selectedPort = p; }
        }
        if (link.dataset.selectLesson) {
          const [p, l] = link.dataset.selectLesson.split(':').map(Number);
          if (PARTS[p] && PARTS[p].lessons[l]) { next.part = p; next.lesson = l; next.last = [p, l]; }
        }
        commitState(next);
        const unmodified = !e.defaultPrevented && e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && !link.target;
        if (unmodified) {
          try {
            if (new URL(link.href, window.location.href).pathname === window.location.pathname) {
              e.preventDefault();
              state = next;
              entryTarget = PAGE_OWNS_TARGET ? { part: state.part, lesson: state.lesson } : null;
              window.history.pushState({ kdProtoPart: state.part, kdProtoLesson: state.lesson }, '', link.href);
              render();
              window.scrollTo(0, 0);
              document.getElementById('main')?.focus({ preventScroll: true });
            }
          } catch {
            // Fall through to standard navigation.
          }
        }
        return;
      }

      const btn = e.target.closest('button[data-action]');
      if (!btn) return;
      state = refreshSharedState();
      const action = btn.dataset.action;
      const next = Object.assign({}, state, {
        read: Object.assign({}, state.read),
        reading: Object.assign({}, state.reading),
        labs: Object.assign({}, state.labs),
        daily: Object.assign({}, state.daily)
      });

      if (action === 'mode') {
        const val = btn.dataset.val;
        if (!MODES.includes(val) || val === state.mode) return;
        next.mode = val;
        if (commitState(next)) {
          state = next;
          render();
          announce(val === 'isles' ? 'Kube Isles mode active.' : 'Cloud Atlas mode active.');
          document.querySelector(`button[data-action="mode"][data-val="${val}"]`)?.focus({ preventScroll: true });
        }
      } else if (action === 'theme') {
        next.theme = state.theme === 'dark' ? 'light' : 'dark';
        if (commitState(next)) {
          state = next;
          render();
          announce(next.theme === 'dark' ? 'Dark theme active.' : 'Light theme active.');
          document.querySelector('button[data-action="theme"]')?.focus({ preventScroll: true });
        }
      } else if (action === 'reset') {
        const fresh = defaultState();
        if (commitState(fresh)) {
          state = fresh;
          pinEntryTarget(state.part, state.lesson);
          render();
          announce('Demo state reset.');
        }
      } else if (action === 'port') {
        const idx = Number(btn.dataset.val);
        if (!PARTS[idx]) return;
        next.selectedPort = idx;
        if (commitState(next)) {
          state = next;
          render();
          announce(`Selected ${PARTS[idx].name}.`);
          document.querySelector(`button[data-action="port"][data-val="${idx}"]`)?.focus({ preventScroll: true });
        }
      } else if (action === 'filter') {
        next.labsOnly = !state.labsOnly;
        if (commitState(next)) {
          state = next;
          render();
          announce(next.labsOnly ? 'Showing lessons with labs only.' : 'Showing all lessons.');
          document.querySelector('button[data-action="filter"]')?.focus({ preventScroll: true });
        }
      } else if (action === 'toggle-read') {
        const k = `${state.part}-${state.lesson}`;
        if (next.read[k]) delete next.read[k];
        else { next.read[k] = true; delete next.reading[k]; }
        if (commitState(next)) {
          state = next;
          render();
          announce(state.read[k] ? 'Lesson marked read.' : 'Read mark removed.');
          document.querySelector('button[data-action="toggle-read"]')?.focus({ preventScroll: true });
        }
      } else if (action === 'lab-start' || action === 'lab-undo') {
        const target = resolveLabTarget(next);
        if (!target) return;
        next.part = target.pIdx;
        next.lesson = target.lIdx;
        next.labs[target.key] = 1;
        next.last = [target.pIdx, target.lIdx];
        if (commitState(next)) {
          state = next;
          pinEntryTarget(state.part, state.lesson);
          render();
          announce('Lab marked in progress.');
          document.querySelector('button[data-action="lab-done"]')?.focus({ preventScroll: true });
        }
      } else if (action === 'lab-done') {
        const target = resolveLabTarget(next);
        if (!target) return;
        next.part = target.pIdx;
        next.lesson = target.lIdx;
        next.labs[target.key] = 2;
        if (commitState(next)) {
          state = next;
          pinEntryTarget(state.part, state.lesson);
          render();
          announce('Lab marked complete.');
          document.querySelector('button[data-action="lab-undo"]')?.focus({ preventScroll: true });
        }
      } else if (action === 'lab-reset') {
        const target = resolveLabTarget(next);
        if (!target) return;
        next.part = target.pIdx;
        next.lesson = target.lIdx;
        delete next.labs[target.key];
        if (commitState(next)) {
          state = next;
          pinEntryTarget(state.part, state.lesson);
          render();
          announce('Lab progress cleared.');
          document.querySelector('button[data-action="lab-start"]')?.focus({ preventScroll: true });
        }
      } else if (action === 'replay') {
        const glow = document.querySelector('.beacon-glow');
        if (glow) {
          glow.style.animation = 'none';
          void glow.getBoundingClientRect();
          glow.style.animation = '';
        }
        announce('Replayed lighthouse cue.');
      } else if (action === 'swap-quiz') {
        const curQ = quizIndexForPart(state.part);
        const nextQ = curQ === 1 ? 0 : 1;
        next.part = QUIZZES[nextQ].part;
        next.lesson = QUIZZES[nextQ].lesson;
        if (commitState(next)) {
          state = next;
          pinEntryTarget(state.part, state.lesson);
          render();
          announce('Switched Daily Dojo sample check.');
          document.querySelector('button[data-action="swap-quiz"]')?.focus({ preventScroll: true });
        }
      } else if (action === 'answer') {
        const partQIdx = quizIndexForPart(state.part);
        const qIdx = partQIdx >= 0 ? partQIdx : 0;
        const optIdx = Number(btn.dataset.val);
        const opt = QUIZZES[qIdx].options[optIdx];
        if (!opt) return;
        document.querySelectorAll('.quiz-opt').forEach((el) => el.setAttribute('aria-pressed', String(el === btn)));
        const box = document.getElementById('quiz-result');
        if (opt[1]) {
          next.daily[qIdx] = true;
          if (commitState(next)) {
            state = next;
            if (box) box.innerHTML = `<b>Correct.</b> ${esc(opt[2])} Eligible saved outcome recorded.`;
            announce('Correct answer saved.');
          }
        } else {
          if (box) box.innerHTML = `<b>Try again.</b> ${esc(opt[2])}`;
          announce('Incorrect option selected. Try again.');
        }
      }
    });

    render();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
