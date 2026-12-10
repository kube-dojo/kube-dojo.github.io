# Modern DevOps 1.3 fix-3 repetition census

Census input, not an editorial of record. This file records the list the census returned. It does not score the page and it does not approve or refuse it.

Claude Opus 5.5 (Anthropic), read-only at high effort, listed remaining repetition pairs on the whole pass-1 page. Task `turn-kd-42-md13fix3d-census`. Pinned head `685efd003101e40d20c6b6524080f538a240e560`. Reply SHA-256 `241967ea652b99d27ca6026c41bcb64ee6098052e549ab3a20c4ea6deb5aa59c`.

Recorded 2026-12-10T04:26:43Z.

## List

1. **Lines 33, 35, 42, 45, 52, 58, 166**
   - Fact: Continuous integration ends with a tested artifact that a CD system can consume.
   - Keep: line 35.

2. **Lines 35, 37, 166, 211**
   - Fact: Continuous integration comes before continuous delivery, so changes merge cleanly before they are tested and deployed.
   - Keep: line 35.

3. **Lines 37, 166, 583**
   - Fact: Continuous delivery automates deployment to an acceptance environment.
   - Keep: line 37.

4. **Lines 39, 166, 211, 583**
   - Fact: Continuous deployment automatically releases finished software to production.
   - Keep: line 39.

5. **Lines 19, 47**
   - Fact: You say which stopping point has finished and which automatic path has not started.
   - Keep: line 19.

6. **Lines 27, 58, 194, 216, 252**
   - Fact: A rebuild reuses the filename, so the gate must compare an identity, not the name.
   - Keep: line 27.

7. **Lines 60, 170, 186, 239, 577, 584**
   - Fact: A tag can be moved to different bytes, and a digest stays fixed.
   - Keep: line 60.

8. **Lines 60, 64, 170, 185, 239, 584**
   - Fact: If the tag is omitted, Kubernetes assumes `latest`, which is harder to track and roll back.
   - Keep: line 60.

9. **Lines 60, 64, 185**
   - Fact: Specify a meaningful tag or a digest instead of `latest` or no tag.
   - Keep: line 60.

10. **Lines 60, 239**
    - Fact: A meaningful tag is readable but can still be moved later.
    - Keep: line 60.

11. **Lines 60, 170, 239, 577**
    - Fact: When a later environment must prove it has the promoted bytes, the digest is the identity to promote and compare.
    - Keep: line 60.

12. **Lines 23, 570**
    - Fact: The outcome is deciding whether a tag or a digest is the identity to promote.
    - Keep: line 23.

13. **Lines 20, 23**
    - Fact: The gate refuses to promote a copy whose checksum changed.
    - Keep: line 20.

14. **Lines 62, 131**
    - Fact: Retrieved OCI content is verified against its descriptor's digest.
    - Keep: line 62.

15. **Lines 68, 263, 423**
    - Fact: `sha256sum` prints a SHA-256 checksum for each file it reads.
    - Keep: line 263.

16. **Lines 68, 263**
    - Fact: The default output line is the checksum, a space, an input-mode character, and the filename.
    - Keep: line 263.

17. **Lines 190, 263**
    - Fact: Text mode is the default, and on GNU binary mode gives the same checksum.
    - Keep: line 263.

18. **Lines 29, 190, 256**
    - Fact: The exercise needs Bash and the GNU coreutils long options.
    - Keep: line 256.

19. **Lines 45, 70, 80, 129, 194, 204, 218, 375, 382, 523**
    - Fact: Task 2 compares the changed file's SHA-256 with the recorded checksum, copies the file only on a match, and refuses it otherwise.
    - Keep: line 382.

20. **Lines 365, 404**
    - Fact: The v1 and v2 lines give different checksums, so Task 2 takes the refusal branch.
    - Keep: line 404.

21. **Lines 20, 82, 88, 126, 131, 218, 585**
    - Fact: Trivy is a scanner that lists targets and findings such as known vulnerabilities, IaC issues and misconfigurations.
    - Keep: line 126.

22. **Lines 20, 82, 127, 131, 218, 585**
    - Fact: Cosign signs content and verifies a signature that binds an image digest.
    - Keep: line 131.

23. **Lines 252, 353, 577**
    - Fact: The exercise checksum is a local stand-in. It is not an OCI image digest and not a Cosign signature.
    - Keep: line 252.

24. **Lines 20, 252, 588**
    - Fact: The exercise stores the original bytes, refuses the changed copy, and promotes the stored bytes.
    - Keep: line 252.

25. **Lines 84, 86, 93**
    - Fact: The tool snapshot is dated 2026-12-09.
    - Keep: line 84.

26. **Lines 88, 96**
    - Fact: Argo Workflows is implemented as a Kubernetes CRD.
    - Keep: line 96.

27. **Lines 21, 92, 100, 120, 230, 232, 586**
    - Fact: GitHub Actions jobs have no dependencies by default and run in parallel, and a job with a dependency waits for that job to complete.
    - Keep: line 92.

28. **Lines 21, 93, 100, 230, 232, 586**
    - Fact: GitLab CI runs stages and jobs from a file at the project root, and the stages define the order of execution.
    - Keep: line 93.

29. **Lines 21, 95, 230, 232, 586**
    - Fact: Each Tekton Task in a Pipeline runs as a Pod.
    - Keep: line 95.

30. **Lines 21, 96, 230, 232, 586**
    - Fact: Argo Workflows steps are containers in a custom resource.
    - Keep: line 96.

31. **Lines 21, 94, 230, 232, 586**
    - Fact: Jenkins lists building, tests, static analysis, and deployment as its uses.
    - Keep: line 94.

32. **Lines 137, 180**
    - Fact: RollingUpdate is the default strategy type.
    - Keep: line 137.

33. **Lines 139, 150, 172, 178, 198, 246, 587**
    - Fact: On an upgrade, Recreate removes all old Pods before it creates new ones, which leaves a gap.
    - Keep: line 139.

34. **Lines 22, 139, 178, 179, 198, 246, 587**
    - Fact: After a manual Pod delete, the ReplicaSet creates the replacement immediately, even while the old Pod is Terminating.
    - Keep: line 139.

35. **Lines 139, 179, 198, 246**
    - Fact: For an at-most guarantee, the Deployment page names a StatefulSet.
    - Keep: line 139.

36. **Lines 141, 150, 172, 180, 223, 225**
    - Fact: RollingUpdate scales the old ReplicaSet down and the new one up, so old and new revisions overlap and old Pods keep serving.
    - Keep: line 141.

37. **Lines 141, 150, 172, 180, 225**
    - Fact: `maxUnavailable` bounds how many Pods may be unavailable, and `maxSurge` bounds how many Pods may exist above the desired count.
    - Keep: line 141.

38. **Lines 141, 180**
    - Fact: A percentage for `maxUnavailable` rounds down, a percentage for `maxSurge` rounds up, and each defaults to 25%.
    - Keep: line 141.

39. **Lines 143, 181, 225, 587**
    - Fact: Both fields cannot be 0 at once, because that closes both openings a rolling update needs.
    - Keep: line 143.

40. **Lines 22, 154, 182, 225, 587**
    - Fact: A canary is multiple Deployments, one per release, serving a subset of users or servers.
    - Keep: line 154.

41. **Lines 22, 156, 184, 200, 246**
    - Fact: Setting `revisionHistoryLimit` to 0 cleans up the history, and that Deployment cannot roll back.
    - Keep: line 156.

42. **Lines 156, 184, 200, 246**
    - Fact: The history cleanup starts only after the Deployment reaches a complete state.
    - Keep: line 156.

43. **Lines 156, 184**
    - Fact: A rollout still creates a new ReplicaSet before the old one is removed.
    - Keep: line 156.

44. **Lines 156, 184, 246**
    - Fact: Scaling does not create a revision.
    - Keep: line 156.

45. **Lines 156, 184, 200**
    - Fact: A rollback restores the Pod template.
    - Keep: line 156.

46. **Lines 29, 158, 160, 162, 183, 225**
    - Fact: OpenGitOps principle 3 is software agents automatically pulling desired-state declarations from the source.
    - Keep: line 158.

47. **Lines 160, 202**
    - Fact: A job that receives a manifest and submits it to the API is not an automatic read from the desired-state source.
    - Keep: line 160.

48. **Lines 22, 135, 162, 225, 587**
    - Fact: Pod replacement strategy is separate from the GitOps pull, so a strategy type is not principle 3.
    - Keep: line 135.

49. **Lines 29, 160**
    - Fact: Module 1.2 teaches the OpenGitOps principles.
    - Keep: line 29.

50. **Lines 310, 321, 328, 335, 353**
    - Fact: Task 1 stores the original file under `store/$digest`, and that copy keeps the recorded checksum.
    - Keep: line 335.

51. **Lines 408, 415, 423, 428, 435**
    - Fact: Task 3 copies the stored file, checksums the copy, and writes `promoted/current` only when that checksum matches `digest`.
    - Keep: line 435.

52. **Lines 463, 472, 479**
    - Fact: Task 4 restores the promoted file by copying the stored bytes back and rewrites the pointer only after the checksum matches.
    - Keep: line 479.

53. **Lines 274, 368, 419**
    - Fact: If `digest` is missing or the stored values changed, start a fresh workspace and run Setup and Task 1 again.
    - Keep: line 274.

54. **Lines 256, 274, 276**
    - Fact: Run every block in the same shell where you ran Setup.
    - Keep: line 256.

55. **Lines 272, 281, 288**
    - Fact: Setup creates a private `mktemp` directory under `/tmp` and writes one artifact line.
    - Keep: line 288.

56. **Lines 306, 531, 533, 538**
    - Fact: Use the exact workspace path printed by Setup to identify the directory for cleanup.
    - Keep: line 533.

57. **Lines 538, 545**
    - Fact: The cleanup block checks the parent path, the basename pattern, and the directory type before it removes anything.
    - Keep: line 545.