# Software and Packages source verification fix round 1

The source receipt builder refused acceptance with `claim_verdict`. Fourteen Gemini 4 Neon High batches through AGY reviewed 165 claims and the builder carried 39 prior judgments. The combined result is 202 supported, two unsupported, zero contradicted and zero unreadable claims. Batch 1 checked the whole page and reported zero omissions. The fix round has zero verdict flips.

## Bound evidence

- [Repair #4322](https://github.com/kube-dojo/kube-dojo.github.io/pull/4322) merged at `85167a6fe987277bd06ed892dcdeac17452e343b`. The English lesson blob is `00b807cfcf944b9fd5d7f5237bbbcff10aade83e` and its SHA-256 is `37b753f5d696db674b1c2f91ecd51b4f999febdddf86ce4dcde4a17384649b71`.
- The [canonical seed](../../citation-seeds/prerequisites-zero-to-terminal-module-0.9-software-and-packages.json) has SHA-256 `56cbf23db31b366fa8ef800cc88c29742a9062789b132a2893954ffcd7188c3a`. The [prior verdict set](2026-12-06-zero-to-terminal-module-0.9-fix6-full-source-verdicts.json) has SHA-256 `88c5f8c89428efbe827bd4e5d9c3f727d7646f0ed669a7fc2509ea8fa8f3356a`.
- Main's builder reproduced packet SHA-256 `d301fdfe190d391fe52a4a96a1654fe23b6c2a861e5048104282a070cbbc98cc` from the merged inputs, including the two existing Killercoda link waivers. The local pin `4e6d92a824508d40e3f4f3c5b00580e02d47783e` bound every batch. Each sealed reply passed the model, pin, digest and literal-quote checks. The combined audit also checked the retained quotes of the carried claims. All 64 web captures replayed against the packet, including one re-derived redaction. The [combined verdicts](2026-12-07-zero-to-terminal-module-0.9-fix1-source-verdicts.json) have SHA-256 `61bae66695151d9fdd1f0593e7454efcd62bc390ebfcb0a94dd0173433c74d77`.
- The [repair's independent editorial confirmation](https://github.com/kube-dojo/kube-dojo.github.io/pull/4322) approved with nits at the exact page digest and scored the lesson 34/40 and the lab 22/25. Its sealed reply SHA-256 is `32c69fe4b744b73a51b7f224ba17a083e814db80fc4fd525a92de081e7d1d67b`. The [hosted lab](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47748284486/job/146395009568) passed 19 of 19 statements at repair head `7787652148b73e93657ed41c56c0dfef7beb213e`.
- The [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47753677593) deployed the same lesson bytes at `c67f58bcf102e62b21084c631a3d9783c5a23164`. The [live smoke](2026-12-07-zero-to-terminal-module-0.9-fix1-source-deployed-smoke.json) returned HTTP 200 and matched all six strings. Its SHA-256 is `b18a487739150c9dcb9c4a4ab103be55152661b420b0993b161dd545be1d6412`.
- The module verifier's command-output arithmetic check passed. It repeated the repair's existing `structure_order_correct` diagnostic.

## Negative verdicts

| Class | Meaning | Claims |
| --- | --- | --- |
| APT package availability | The candidates explain how APT installs packages. They do not establish that the specific packages named in the exercise are available from the stated package system. | S09-205, S09-208 |
| Ubuntu applicability | The candidates describe Debian APT. The claim also applies the same instruction to Ubuntu. | S09-205 |

### S09-205, line 524

> The supplied Debian APT manpage and source files (apt.8.en.html, cmdline/apt.cc, private-install.cc, private-output.cc) support that Debian `apt install` prints a change plan, conditionally prompts for confirmation, and accepts localized yes input ([Y/n], YESEXPR). However, two material details are unproven by the external candidates: none establishes that `tree` is an APT package installable through `apt`, and none establishes that `apt` applies on Ubuntu (only Debian appears). The lesson itself cannot certify its own technical assertions.

### S09-208, line 701

> The supplied Homebrew snapshots (Manpage.md, Formula/h/htop.rb, Formula/t/tree.rb) prove `htop` and `tree` are Homebrew formulae installable via Homebrew, and apt.8.en.html proves `apt install` installs packages. However, no supplied external candidate for this claim establishes that `htop` or `tree` are packages available through APT, and the lesson itself cannot certify its own technical assertions.
