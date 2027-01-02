# A plan for the English lessons

Start with CKAD. Protect students' work first. Then finish a sequence from the first explanation to an unfamiliar problem in the quiz and a question the student can answer a week later. For a lesson in a Daily Dojo track, count it as upgraded only when both the lesson and its practice work online.

## The first three lessons

**1. CKAD 0.1, Exam Overview.** In the [version we inspected](https://github.com/kube-dojo/kube-dojo.github.io/blob/c0c2b83bd2c288f50fb0934de4532d0200cfabed/src/content/docs/k8s/ckad/part0-environment/module-0.1-ckad-overview.md#L255-L260), setup accepts an existing practice directory, the student writes a manifest there, and [cleanup](https://github.com/kube-dojo/kube-dojo.github.io/blob/c0c2b83bd2c288f50fb0934de4532d0200cfabed/src/content/docs/k8s/ckad/part0-environment/module-0.1-ckad-overview.md#L541-L548) deletes the whole directory. A successful lab can end with the student's own work gone.

**2. CKAD 1.4, Volumes.** The same hazard appears in [a lesson about keeping data](https://github.com/kube-dojo/kube-dojo.github.io/blob/c0c2b83bd2c288f50fb0934de4532d0200cfabed/src/content/docs/k8s/ckad/part1-design-build/module-1.4-volumes.md#L775-L783). Put a note and a student's manifest in the practice directory, run the supplied solution twice, and follow cleanup. Both files must survive. Point the cleanup check at a different disposable Docker engine and confirm it refuses to delete anything.

Check for repairs already in progress. Verify any fix on the live page. Prevent further loss at once, then finish the whole lesson. Search other pages and waiting drafts for the same pattern. Inspect matches in context. A write inside a disposable Pod and a write over a student's laptop file can look alike.

**3. CKAD 4.1, ConfigMaps.** Start from version A in the anonymous trial. Keep its three readings, the broken Pods and the exercise that preserves a neighbouring file. Follow one setting throughout and fold setup checks away from the task. Add one check from B. After the file changes, ask the application what it serves over HTTP. Now the student can tell the difference between a file reaching the container and the program using it. Preserve useful depth from the 14,765-word public lesson. There is no word-count floor.

## Finish a useful part of the course

Follow ConfigMaps with 4.2, Secrets. Ask what changes when a setting is a credential. Finish Part 4. Use the cumulative quiz to distinguish a missing file, a missing environment key and a scheduling failure from new evidence.

Walk the remaining CKAD sections in learner order, checking their quizzes, indexes and links. Even CKAD 1.1, Container Images, which the existing list marks finished, gets a fresh reading. If the lesson holds up, keep it unchanged and supply the missing practice.

The handover listed 31 held drafts and ten recently published pages. Refresh that list when work starts. Compare each draft with its live page when its turn arrives. Keep useful parts and get agreement before retiring unused work. Leave the other drafts on hold.

## What should students remember next week?

The [Daily Dojo hub](https://kube-dojo.github.io/daily/) lists 46 playable packs and preserves 38 old links with notices. All nine CKAD links are notices. The [ConfigMaps address](https://kube-dojo.github.io/daily/ckad-module-4.1/) opens, but there is no question to answer. Of the ten recently published pages, seven have withdrawn packs and three have none. Recheck all ten before counting any as finished.

**One pack per lesson, sized by what matters.** We propose 196 lessons for Daily Dojo now. These are Fundamentals (44), CKA (41), CKAD (26), CKS (31), KCNA (28) and KCSA (26). That leaves 150 without a playable pack. Review practice in the other courses on its merits and ask before extending Daily Dojo there. A quiz checks a whole section. Daily Dojo brings a decision back on another day. Writing and running a manifest stays in the lab.

The [December review](https://github.com/kube-dojo/kube-dojo.github.io/blob/ecfb85924dc64f33a451edb1eaea3b3a182c628f/docs/daily-dojo/coverage-review-2026-12.md) found questions covering 294 of 830 ideas worth remembering. In Kubernetes Basics 1.6 a student can answer the questions on environment variables and single-file mounts without ever deciding when a directory mount refreshes. Start the backfill with the eight Fundamentals outcomes that had no question at all. Verify each gap against today's lesson. Review the 32 packs still waiting for question variants as we reach them.

Before writing new packs, align the old three-to-six rule with the [approved coverage decision](https://github.com/kube-dojo/kube-dojo.github.io/issues/4880#issuecomment-7992675350). List each outcome and mark what must be remembered, what belongs in the lab and what can be looked up. Each outcome and each essential idea must be needed to answer a question. Give each decision one unit with two to four different situations. Make each side of a choice right at least once. If more than twelve units remain, check the selection again and plan a split. Keep uncovered ideas visible. Spread practice across days. The player allows five minutes today. The approved exam target of twenty minutes, mixing packs and longer review intervals are separate player work.

For ConfigMaps, show a changed file and a stale HTTP response. What should you check next? Now change the evidence. The API has the new value but the mounted file still has the old one. Does the same answer work? Use realistic alternatives and explain each mistake. For hands-on exams, give at least half the questions commands, YAML, output or a fault to diagnose.

## The rest of the site

At revision `ecfb85924dc6` the course inventory has **840 lessons and 8,007,634 words**. A confirmed risk to students jumps the queue anywhere.

| Order | Lessons | Why here |
| --- | ---: | --- |
| 1. CKAD | 26 | Measure the work from an exam task to a tested lesson, a quiz and publication. |
| 2. CKA and CKS | 41 + 31 | These share the exam version with CKAD and account for 18 of the 31 waiting drafts. Check shared examples while we know them well. |
| 3. Prerequisites and Linux | 44 + 37 | Check the first experience of a student working alone with files, shells, containers and networks. Reuse valid evidence from the 55 existing lab proofs. |
| 4. Remaining Kubernetes | 109 | Check the other certificate and specialist paths against their own objectives. Reconcile conflicting guidance across courses. |
| 5. Cloud and on-premises | 92 + 57 | Separate free practice from work that costs money or requires equipment. In Cloud DNS, for instance, show what the learner can predict about two different DNS answers before asking for a billing account. |
| 6. Platform | 242 | Follow one complete route at a time. In the Helm and Kustomize lab, compare the Deployment name the chart produces with the one the overlay tries to change. |
| 7. AI and AI/ML engineering | 37 + 124 | Give students decisions they can check. In the opening travel example, let them catch the wrong city in a booking preview. Then move on to building and evaluating systems with clear hardware requirements. |

The [existing list](https://github.com/kube-dojo/kube-dojo.github.io/blob/ecfb85924dc64f33a451edb1eaea3b3a182c628f/docs/content-upgrade/every-lesson.csv) has **937 entries**. Alongside the 840 are 12 cumulative quizzes, six Release Radar and policy pages, six guides and bridges, and 73 AI History chapters. Another 165 indexes and five site pages bring the English Markdown total to 1,107. Check the guides and navigation with the lessons they serve. Include the five site pages in the final walk through the site. Recount additions and moves at handover.

Release Radar follows upstream releases even when an exam uses an earlier version. Check it whenever the release or exam target changes. After the CKAD trial week, put the first AI History chapter through its full source check to measure that work early. Then schedule chapters in order alongside the courses within the same limit on open pages. Check each claim that carries the story against its source. Preserve uncertainty and the thread between chapters.

### Where repetition helps

Compare related pages when we reach the first one. A [KCNA diagram](https://github.com/kube-dojo/kube-dojo.github.io/blob/ecfb85924dc64f33a451edb1eaea3b3a182c628f/src/content/docs/k8s/kcna/part2-container-orchestration/module-2.4-configuration.md#L431) says a ConfigMap has no size limit. [Kubernetes documents a 1 MiB limit](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/). Correct contradictions. Give each encounter a job. A beginner identifies settings that belong together. A CKAD student wires them into a program. A CKA student diagnoses a broken rollout.

CKA 1.3 and CKAD 2.2 spend 26,538 words between them on Helm. Both teach installation, upgrades and rollback. Keep enough context for someone coming from search. Where two pages still ask the same person to do the same work, propose one home and show how old links and exercises will survive.

## How a lesson reaches a reader

1. **Open a fresh judgment.** Yellow means we owe this page a decision. Keep earlier checks, versions and known risks visible. One person owns the lesson and its practice until both are usable.
2. **Read and verify.** Start with the student and the final task. Check explanations, diagrams, tables, quiz answers and commands against primary sources for the version taught. Record the source for each material claim. Keep, polish or rewrite according to what failed.
3. **Prove it.** Run every command on an isolated system. For Kubernetes use the hosted kind job. Test wrong answers and cleanup too. Compare the entire page with the run. One trial passed all 20 exercise blocks while three more command blocks sat outside it.
4. **Review and repair.** Use one lesson per pull request. The independent reader sends one list. The writer tackles it in one pass. Rerun the proof. Require green checks and an eligible reviewer from another model family on the same commit.
5. **Finish the practice.** Plan it with the text. If an edit invalidates an existing pack, withdraw it in the same change and keep the old address working. Publish and verify the English lesson first. Once that version has recorded acceptance, release the independently approved pack in a linked change. Check answers and explanations against the accepted claims. Link to the section that teaches them. Keep pack addresses and give rebuilt units fresh identifiers to protect saved progress.
6. **Check online.** After authorised publication, check the page on small and large screens. Open hints, follow links and try the lab entry. Reach practice from the lesson and the hub, answer a question, try a due review with the example hidden and follow the link back. Record the deployment. Reopen any mismatch. Ukrainian follows finished English.

The inventory classifies 665 lessons as runnable, 30 as partly runnable, 83 as unable to run and 62 as having no commands. Verify that label on opening each page. For paid services or special hardware, run the free portion and identify exactly what was only compared with documentation. Ask before spending. A required result we cannot demonstrate stays open. For a conceptual lesson, give the learner a worked choice followed by a different case and an explained answer.

## How many a week?

We took about **52 minutes together** from choosing ConfigMaps to both revised lab results. In parallel we produced two independent drafts, two reviews, two repairs and four hosted runs.

| Exercise time from the hosted logs | First draft | After review | Total |
| --- | ---: | ---: | ---: |
| One lesson | [133 seconds](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/53282000519/job/165011842443) | [138 seconds](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/53286048107/job/165019768370) | 4 min 31 s |
| The other | [168 seconds](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/53282288560/job/165012613356) | [179 seconds](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/53285968265/job/165019498595) | 5 min 47 s |

One writer estimated about ten minutes of active work to write, review the other lesson and repair their own. One workflow took nearly 25 minutes to return a result including waiting and setup. We did not measure a full claim record, Daily Dojo work, formal approval or publication. We finished zero public lessons in this experiment.

**Aim for the first three lessons with their packs in week one, subject to the CTO's capacity reading.** Include writing, checking and publishing practice in every estimate. A safety repair can go first. It earns no completion credit on its own. Start with one active page. A second may start only while the first waits on a machine and its next reader is free. Repairs and public checks come first.

Measure time for writing, source records, practice, review, waiting and publication, plus account use. Separate a retained lesson, a polish, a rewrite and a chapter. The CTO sets the next weekly number from the tightest allowance. If writing covers ten similar pages, independent reading covers six and practice and publication cover eight, plan for at most six. Those are example numbers. At seven lessons per week, 840 alone would take 120 weeks. Measure the mix and reopenings before promising a finish date.

## What you see and decide

Each week you get links to finished lessons and playable packs, what students can now do, one before-and-after example, what we kept, missing checks and actual costs. Show which outcomes still lack practice. Claims about students learning faster need evidence from students.

Your decision now is whether to start with this order, our working agreement and the 196-lesson Daily Dojo scope. We handle individual edits and disputes. We come back for spending, scope or rule changes and proposals to merge or retire material.
