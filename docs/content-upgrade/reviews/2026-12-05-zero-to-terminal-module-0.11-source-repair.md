# Zero to Terminal 0.11 source repair (#2278)

## Baseline

The English page at main `cd61097da23bb1ae0c3a6a62c5e65e2d8517773c` has blob `2ed4cb103c6744c180108fec5e59000353b24b93` and SHA-256 `a29369f5a269246dc00e3a39fb357a7e0328e93ebef43301dd998c19bb795af9`. The November whole-page reviews provide diagnostic leads. This repair prepares the page for a fresh source round under the standing [#2278 single-page repair exception](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627).

The scratch-HOME `lab_proof.py inventory` on the baseline found two exercise blocks. Block 1 at line 484 supplies sample HTML. Block 2 at line 520 renames the VM's index file for the break exercise and needs an authorized disposable VM. The local Docker sequence sits outside the exercise section and the default inventory does not include it. The repair preserves the local deploy, observation, break, repair and cleanup sequence and gives the harness the commands needed to prove it.
