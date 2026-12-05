# Editorial baseline for Zero to Terminal 0.5

The baseline page on `main` at `95693c4a6adfff1c6d2624122ab193dd2c79ab1e` has blob `332bab4baba8dd1f046508ed933f7a0a93a509b0` and SHA-256 `eb3eb519e647f72af8d7ce04836596d1ab39fe19ef606be8a7c6bac7e489bea4`.

The first attempt, `turn-kd-26-ztt05-ed1` (nonce `eac6f7f8b1b243d1a1f829d673b79363`), ran Gemini 4 Neon High through AGY and finished at `2026-12-05T06:32:59Z`. Its sealed reply digest is `b905040b2e38bfbee85bdd4a66a6d779724002eb0a5eb8427066f99bb600426b`. The launch omitted the review branch binding. The dispatcher returned `not_a_done_review` when asked for the sealed reply. This attempt supplied no usable verdict or findings.

A second launch request pinned the branch at the `main` tip. The dispatcher refused it before creating a task because the branch had no authored commits. This record supplies an attributed commit for the next launch. The lesson at that commit still has the baseline blob and digest above.
