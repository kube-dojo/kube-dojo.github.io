# Git Deep Dive 9 fix-3 repair

[Fix-round-2 record](2026-12-09-git-deep-dive-module-9-fix-round-2-record.md)

## Author

gpt-6.2-sol (OpenAI, Codex) authored the repair under issue #2278.
Claude Opus 5.5 (Anthropic) independently verifies the fix round.

## Prior evidence

Fix round 2 found six unsupported claims of 225. The parent seed SHA-256 is
`a63347abe7660beca255b9f11b39087d882f0a350ea5f728092d3ea4a81bf714`. The
prior verdict set SHA-256 is
`35549d1d1392dee64c482ee90b49a2c442ff5a3f42092b688970987579d1c097`.
The original page SHA-256 is
`6de51506fed629ada66b97bcb57c7a95eecce0cb5d110ff66baf9e7ce5354946`.

## Candidate

| Input | Value |
| --- | --- |
| Page blob | `fb14fa9c636e41ba7286c094894236c3789038db` |
| Page SHA-256 | `1fff5d49fce70a6a6e8aff70f053a35494555d8323544771db44779ee232ed52` |
| Seed SHA-256 | `4b0ae48009cbf8c308061ceea18d741ea2e761af75a7d9bafdbe192401b4ed91` |
| Lab proof SHA-256 | `aeceb107fda8799154c546b47a902cff012790b23a83b905cc9d83162c18f1ad` |
| Claims | 226, including 26 guidance |
| Source snapshots | 28 |
| Carried and reopened | 95 carried, 131 reopened |

## Findings

| Claim | Repair |
| --- | --- |
| GDD9-029 | Added the Conventional Commits 1.0.0 capture alongside the committed first-line check. |
| GDD9-067 | Added the full consequences of a hard reset and specified that an alias running both commands starts with `!`. |
| GDD9-068 | Specified that `GIT_CONFIG_NOSYSTEM` must be true and affects reading. The committed setup shows the origin check and Git's global-write regression binds the write destination. |
| GDD9-139 | Added the named hook lookup rule. The Task 4 block shows both commit commands, the rename, the permission change and restored state. |
| GDD9-179 | Kept the cleanup check in GDD9-179. GDD9-216 binds the separate global-write assurance to the setup block, the one-file rule in git-config and Git's global-write regression. |
| GDD9-188 | Added the named lookup rule and the Task 4 block that stages the token and commits with the hook renamed and with its execute bit cleared. |

The prose changes cover lines 227, 229, 239, 338, 347, 563, 587, 596, 610,
652 and 710. Eleven prose replacements preserve all nine lab blocks and their
line numbers. The proof changes only its page digest. Git's upstream
`write to overridden global and system config` regression documents the
destination of the global write. The setup's origin check documents the
read that follows the writes.

## Claim census

Each class was checked against the full page and seed. Claims can belong to
more than one class. For each class, the table lists claims with a change and
remaining claims whose existing evidence or hypothetical wording applies.

| Class | Changed evidence or wording | Retained |
| --- | --- | --- |
| Comparison with Conventional Commits 1.0.0 | Committed exercise block (GDD9-006)<br>Conventional commits 1.0.0 capture (GDD9-029) | GDD9-030, GDD9-031, GDD9-034, GDD9-G03, GDD9-G24 |
| Claims about what the exercise does | Committed exercise block (GDD9-006, GDD9-025, GDD9-060, GDD9-067, GDD9-068, GDD9-069, GDD9-070, GDD9-071, GDD9-073, GDD9-094, GDD9-095, GDD9-097, GDD9-106, GDD9-122, GDD9-128, GDD9-131, GDD9-132, GDD9-133, GDD9-137, GDD9-140, GDD9-154, GDD9-156, GDD9-162, GDD9-165, GDD9-167, GDD9-188, GDD9-189, GDD9-193)<br>Event-name lookup in git-hook (GDD9-060, GDD9-070, GDD9-095, GDD9-131, GDD9-132, GDD9-133, GDD9-137, GDD9-139, GDD9-154, GDD9-184, GDD9-188)<br>Git write regression and git-config files (GDD9-060, GDD9-068, GDD9-096, GDD9-097, GDD9-099, GDD9-103, GDD9-104, GDD9-108, GDD9-110, GDD9-112)<br>Wording narrowed (GDD9-067, GDD9-068, GDD9-070, GDD9-096, GDD9-099, GDD9-130, GDD9-133, GDD9-137, GDD9-144, GDD9-158)<br>Cleanup checked separately in the committed block (GDD9-179, GDD9-216)<br>Isolated global write bound to setup and git write regression (GDD9-216) | GDD9-005, GDD9-023, GDD9-024, GDD9-026, GDD9-027, GDD9-034, GDD9-035, GDD9-038, GDD9-065, GDD9-066, GDD9-101, GDD9-115, GDD9-119, GDD9-121, GDD9-135, GDD9-142, GDD9-146, GDD9-148, GDD9-152, GDD9-159, GDD9-161, GDD9-163, GDD9-168, GDD9-172, GDD9-174, GDD9-175, GDD9-177, GDD9-181, GDD9-186, GDD9-187, GDD9-190, GDD9-191, GDD9-192 |
| Conditions and exceptions in Git's rules | Event-name lookup in git-hook (GDD9-014, GDD9-058, GDD9-060, GDD9-070, GDD9-086, GDD9-133, GDD9-137, GDD9-139, GDD9-154)<br>Committed exercise block (GDD9-060, GDD9-067, GDD9-068, GDD9-069, GDD9-070, GDD9-071, GDD9-094, GDD9-128, GDD9-133, GDD9-137, GDD9-154, GDD9-162, GDD9-165, GDD9-167)<br>Git write regression and git-config files (GDD9-060, GDD9-068, GDD9-096, GDD9-099)<br>Wording narrowed (GDD9-067, GDD9-068, GDD9-070, GDD9-096, GDD9-099, GDD9-126, GDD9-130, GDD9-133, GDD9-137, GDD9-144, GDD9-158) | GDD9-015, GDD9-017, GDD9-020, GDD9-021, GDD9-022, GDD9-023, GDD9-028, GDD9-042, GDD9-043, GDD9-044, GDD9-045, GDD9-046, GDD9-048, GDD9-052, GDD9-053, GDD9-064, GDD9-066, GDD9-072, GDD9-074, GDD9-077, GDD9-078, GDD9-079, GDD9-080, GDD9-081, GDD9-082, GDD9-088, GDD9-090, GDD9-092, GDD9-170 |
| Hook names, lookup and Task 4 | Event-name lookup in git-hook (GDD9-009, GDD9-014, GDD9-058, GDD9-060, GDD9-070, GDD9-086, GDD9-095, GDD9-131, GDD9-132, GDD9-133, GDD9-137, GDD9-139, GDD9-154, GDD9-184, GDD9-188, GDD9-G06, GDD9-G07)<br>Committed exercise block (GDD9-060, GDD9-070, GDD9-071, GDD9-094, GDD9-095, GDD9-131, GDD9-132, GDD9-133, GDD9-137, GDD9-154, GDD9-156, GDD9-162, GDD9-188)<br>Git write regression and git-config files (GDD9-060, GDD9-103)<br>Wording narrowed (GDD9-070, GDD9-133, GDD9-137, GDD9-144) | GDD9-012, GDD9-017, GDD9-018, GDD9-020, GDD9-024, GDD9-035, GDD9-059, GDD9-061, GDD9-064, GDD9-065, GDD9-085, GDD9-093, GDD9-101, GDD9-123, GDD9-124, GDD9-134, GDD9-135, GDD9-136, GDD9-152, GDD9-153, GDD9-161, GDD9-186, GDD9-190, GDD9-G05, GDD9-G20, GDD9-G25 |
| Global configuration writes | Committed exercise block (GDD9-060, GDD9-067, GDD9-068, GDD9-097)<br>Event-name lookup in git-hook (GDD9-060)<br>Git write regression and git-config files (GDD9-060, GDD9-068, GDD9-096, GDD9-097, GDD9-099, GDD9-103, GDD9-104, GDD9-108, GDD9-110, GDD9-112)<br>Wording narrowed (GDD9-067, GDD9-068, GDD9-096, GDD9-099)<br>Cleanup checked separately in the committed block (GDD9-179, GDD9-216)<br>Isolated global write bound to setup and git write regression (GDD9-216) | GDD9-186 |

## Fix-round batch plan

The pinned main builder generated the scratch packet with the parent seed
and fix-round-2 verdicts. Candidate coverage admitted the packet without a
literal or unwaived link gap. Batch 1 owns the omission census for lines
197–246 and 334–900.

| Batch | Claim IDs |
| --- | --- |
| 1 | GDD9-215, GDD9-006, GDD9-009, GDD9-010, GDD9-014, GDD9-024, GDD9-025, GDD9-026, GDD9-027, GDD9-029, GDD9-030, GDD9-031 |
| 2 | GDD9-032, GDD9-033, GDD9-034, GDD9-035, GDD9-038, GDD9-048, GDD9-050, GDD9-056, GDD9-057, GDD9-058, GDD9-059, GDD9-060 |
| 3 | GDD9-061, GDD9-062, GDD9-063, GDD9-064, GDD9-065, GDD9-066, GDD9-067, GDD9-068, GDD9-069, GDD9-G05, GDD9-G06, GDD9-070 |
| 4 | GDD9-071, GDD9-072, GDD9-073, GDD9-074, GDD9-G07, GDD9-G09, GDD9-083, GDD9-086, GDD9-094, GDD9-095, GDD9-096, GDD9-097 |
| 5 | GDD9-098, GDD9-099, GDD9-100, GDD9-101, GDD9-102, GDD9-103, GDD9-104, GDD9-105, GDD9-106, GDD9-107, GDD9-108, GDD9-109 |
| 6 | GDD9-110, GDD9-112, GDD9-113, GDD9-114, GDD9-115, GDD9-117, GDD9-118, GDD9-119, GDD9-121, GDD9-122, GDD9-123, GDD9-124 |
| 7 | GDD9-125, GDD9-126, GDD9-127, GDD9-128, GDD9-130, GDD9-131, GDD9-132, GDD9-133, GDD9-134, GDD9-135, GDD9-136, GDD9-137 |
| 8 | GDD9-139, GDD9-140, GDD9-141, GDD9-142, GDD9-143, GDD9-144, GDD9-145, GDD9-146, GDD9-148, GDD9-149, GDD9-151, GDD9-152 |
| 9 | GDD9-153, GDD9-154, GDD9-155, GDD9-156, GDD9-157, GDD9-158, GDD9-159, GDD9-161, GDD9-162, GDD9-163, GDD9-164, GDD9-165 |
| 10 | GDD9-166, GDD9-167, GDD9-168, GDD9-170, GDD9-172, GDD9-174, GDD9-175, GDD9-177, GDD9-179, GDD9-216, GDD9-180, GDD9-181 |
| 11 | GDD9-182, GDD9-184, GDD9-185, GDD9-186, GDD9-187, GDD9-188, GDD9-189, GDD9-190, GDD9-191, GDD9-192, GDD9-193 |
