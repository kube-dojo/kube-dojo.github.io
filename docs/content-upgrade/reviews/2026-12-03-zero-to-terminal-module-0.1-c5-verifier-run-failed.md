# Verifier run (failed): Zero to Terminal 0.1 at digest a40f65d8 (cycle 5)

This is the record of a FAILED verifier run. The run produced no reply, so it is not a source verdict and no
receipt can be built from it. It is kept because negative and incomplete runs are preserved
([review contract](../../review-contract.md#evidence-and-decisions)). The cycle-5 brief allowed one verifier run, and a
failed run blocks acceptance, so this cycle ends without a source verdict at this digest.

## Provenance

- Task `cto-a6f9-ztt01e-opus-verify-r1`, run nonce `7ec3c637426e43d0ad2fabc4879f7518`, read-only, worktree start
  `80eb8a39b1eeacd20d6798c4b496399e045e0717` (`main` after #4074 landed). Seat `gemini-4-neon-high` (family google),
  native AGY harness, effort high, under claude-cto's cycle-5 grant (dispatch `cto-a6f9-ztt01e-opus`). The route was
  confirmed with `--dry-run` first.
- Author of the claims: `claude-opus-5-5` (family anthropic). The verifier family differs.
- Inputs: page digest `sha256:a40f65d80709ebb4a14d122bc81381341ba309dff074a49d3130528f0dbcc24a`, seed digest
  `sha256:e9a87e61f27449fe037026a7d681f88c426337af43cefe582d1014b6a7c85c27` (the canonical seed landed by #4074,
  226 claims, 124 sources), packet digest `sha256:c0b0fef2fbc685f1fabf95d6ec0cadf3a4b6ea1ccfd4baa86ee00965044a3bb0`
  (3,262,516 bytes; not committed; `build_source_receipt packet` rebuilds the same bytes from the seed). The brief's
  sha256 is `48ee1a17f5c57e3d45e2b59cc36864b01056e4f2ba32c005a4a87a9ac4404bf8`, equal to the dispatcher's
  `prompt_sha256`. It asked for one `kubedojo.source_verdicts.v1` object covering all 226 claims and an inspection
  of the whole page for omitted claims.

## Outcome

- Dispatcher: status `failed`, return code 3, started 14:54:55Z, finished 15:25:21Z (1,825 s). Error: "agy: exited
  with status 3; terminal result unsuccessful (ERROR): unclassified error". No result file was written
  (`result_sha256` is empty).
- Provider result event: status `ERROR`, `finished_reason` `error`, empty `response`, error text "There was a network
  issue connecting to the server, please try again." after 1,733 s in one turn (usage: 393,296 input, 86,922 output
  and 35,638 thinking tokens).
- Cause: the model request to the provider's API ended with an unexpected end of stream (EOF). AGY classified it
  as status `UNKNOWN`, retryable. This is a transport failure: nothing in the page, seed or packet caused it, and
  no claim was judged.

## Consequence

- `technical_source` stays `unknown` at this digest: there are no verdicts, positive or negative. The previous
  run's verdicts (`turn-kd-16-ztt01d-opus-verify-r1`, 224/226 at digest `caabf4e7`) are bound to the old page and
  seed and cannot be reused.
- Smallest next step: one verifier run on the unchanged seed and packet (same digests as above). No page or seed
  change is needed for it.
