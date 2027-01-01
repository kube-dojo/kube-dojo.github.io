/**
 * Daily Dojo pack registry: the only place a pack is registered.
 *
 * Register a pack only when both hold (docs/daily-dojo/pack-spec.md, rule G1): its lesson has source
 * acceptance recorded in docs/content-upgrade/page-reviews.json, and the pack was written to the pack
 * specification and approved at an exact head. tests/daily-state.test.ts checks the first condition.
 *
 * To add a pack:
 *   1. Create src/data/daily/<pack-id>.ts exporting one `DailyPack` constant (copy the shape of
 *      cka-module-2.1.ts; import types from './types'). Every unit id must be new and unique across
 *      all packs, because saved progress is keyed by unit id; a retired unit id is never reused.
 *   2. Add ONE line below, for example:
 *        export { CKA_MODULE_2_1_PACK } from './cka-module-2.1';
 *   3. If the id is in withdrawn.ts (a rebuilt pack keeps its old id), remove that record.
 *
 * Nothing else changes: the hub /daily/, the page /daily/<pack-id>/, the lesson banner and
 * tests/daily-state.test.ts read DAILY_PACKS (packs.ts). Export only DailyPack constants from this file.
 */
export { ZTT_MODULE_0_1_PACK } from './ztt-module-0.1';
export { ZTT_MODULE_0_2_PACK } from './ztt-module-0.2';
export { ZTT_MODULE_0_3_PACK } from './ztt-module-0.3';
export { ZTT_MODULE_0_4_PACK } from './ztt-module-0.4';
export { ZTT_MODULE_0_5_PACK } from './ztt-module-0.5';
export { ZTT_MODULE_0_6_PACK } from './ztt-module-0.6';
export { ZTT_MODULE_0_7_PACK } from './ztt-module-0.7';
export { ZTT_MODULE_0_8_PACK } from './ztt-module-0.8';
export { ZTT_MODULE_0_9_PACK } from './ztt-module-0.9';
export { ZTT_MODULE_0_10_PACK } from './ztt-module-0.10';
export { ZTT_MODULE_0_11_PACK } from './ztt-module-0.11';
export { CLOUD_NATIVE_101_MODULE_1_1_PACK } from './cloud-native-101-module-1.1';
export { CLOUD_NATIVE_101_MODULE_1_2_PACK } from './cloud-native-101-module-1.2';
export { CLOUD_NATIVE_101_MODULE_1_3_PACK } from './cloud-native-101-module-1.3';
export { CLOUD_NATIVE_101_MODULE_1_4_PACK } from './cloud-native-101-module-1.4';
export { CLOUD_NATIVE_101_MODULE_1_5_PACK } from './cloud-native-101-module-1.5';
export { KUBERNETES_BASICS_MODULE_1_1_PACK } from './kubernetes-basics-module-1.1';
export { KUBERNETES_BASICS_MODULE_1_2_PACK } from './kubernetes-basics-module-1.2';
export { KUBERNETES_BASICS_MODULE_1_3_PACK } from './kubernetes-basics-module-1.3';
export { KUBERNETES_BASICS_MODULE_1_4_PACK } from './kubernetes-basics-module-1.4';
export { KUBERNETES_BASICS_MODULE_1_5_PACK } from './kubernetes-basics-module-1.5';
export { KUBERNETES_BASICS_MODULE_1_6_PACK } from './kubernetes-basics-module-1.6';
export { KUBERNETES_BASICS_MODULE_1_7_PACK } from './kubernetes-basics-module-1.7';
export { KUBERNETES_BASICS_MODULE_1_8_PACK } from './kubernetes-basics-module-1.8';
export { PHILOSOPHY_WHY_KUBERNETES_WON_PACK } from './philosophy-design-module-1.1';
export { PHILOSOPHY_DECLARATIVE_VS_IMPERATIVE_PACK } from './philosophy-design-module-1.2';
export { PHILOSOPHY_STUDY_SCOPE_PACK } from './philosophy-design-module-1.3';
export { PHILOSOPHY_DEAD_ENDS_PACK } from './philosophy-dead-ends';
export { GIT_DEEP_DIVE_INTERNALS_PACK } from './git-deep-dive-internals';
export { GIT_DEEP_DIVE_ADVANCED_MERGING_PACK } from './git-deep-dive-advanced-merging';
export { GIT_DEEP_DIVE_INTERACTIVE_REBASING_PACK } from './git-deep-dive-interactive-rebasing';
export { GIT_DEEP_DIVE_UNDO_RECOVERY_PACK } from './git-deep-dive-undo-recovery';
export { GIT_DEEP_DIVE_WORKTREES_STASHING_PACK } from './git-deep-dive-worktrees-stashing';
export { GIT_DEEP_DIVE_TROUBLESHOOTING_PACK } from './git-deep-dive-troubleshooting';
export { GIT_DEEP_DIVE_REMOTES_PRS_PACK } from './git-deep-dive-remotes-prs';
export { GIT_DEEP_DIVE_SCALE_PACK } from './git-deep-dive-scale';
export { GIT_DEEP_DIVE_HOOKS_RERERE_PACK } from './git-deep-dive-hooks-rerere';
export { GIT_DEEP_DIVE_GITOPS_BRIDGE_PACK } from './git-deep-dive-gitops-bridge';
export { MODERN_DEVOPS_MODULE_1_1_PACK } from './modern-devops-module-1.1';
export { MODERN_DEVOPS_MODULE_1_2_PACK } from './modern-devops-module-1.2';
export { MODERN_DEVOPS_MODULE_1_4_PACK } from './modern-devops-module-1.4';
export { MODERN_DEVOPS_MODULE_1_5_PACK } from './modern-devops-module-1.5';
export { MODERN_DEVOPS_MODULE_1_6_PACK } from './modern-devops-module-1.6';
export { CKA_MODULE_2_1_PACK } from './cka-module-2.1';
export { CKA_MODULE_2_2_PACK } from './cka-module-2.2';
export { CKA_MODULE_2_6_PACK } from './cka-module-2.6';
