/**
 * Daily Dojo pack registry: the only place a pack is registered.
 *
 * To add a pack:
 *   1. Create src/data/daily/<pack-id>.ts exporting one `DailyPack` constant (copy the shape of
 *      cka-module-5.1.ts; import types from './types'). Every unit id must be unique across all
 *      packs, because saved progress is keyed by unit id.
 *   2. Add ONE line below, for example:
 *        export { CKA_MODULE_5_2_PACK } from './cka-module-5.2';
 *   3. Link the parent module's Daily Dojo banner to /daily/<pack-id>/ (older banners use
 *      /daily/#<pack-id>, which the hub sends to the same page).
 *
 * Nothing else changes: the hub /daily/, the page /daily/<pack-id>/ and tests/daily-state.test.ts
 * read DAILY_PACKS (packs.ts). Export only DailyPack constants from this file.
 */
export { CKA_MODULE_1_1_PACK } from './cka-module-1.1';
export { CKA_MODULE_1_2_PACK } from './cka-module-1.2';
export { CKA_MODULE_1_3_PACK } from './cka-module-1.3';
export { CKA_MODULE_1_4_PACK } from './cka-module-1.4';
export { CKA_MODULE_1_5_PACK } from './cka-module-1.5';
export { CKA_MODULE_1_6_PACK } from './cka-module-1.6';
export { CKA_MODULE_1_7_PACK } from './cka-module-1.7';
export { CKA_MODULE_2_1_PACK } from './cka-module-2.1';
export { CKA_MODULE_2_2_PACK } from './cka-module-2.2';
export { CKA_MODULE_2_3_PACK } from './cka-module-2.3';
export { CKA_MODULE_2_4_PACK } from './cka-module-2.4';
export { CKA_MODULE_2_5_PACK } from './cka-module-2.5';
export { CKA_MODULE_2_6_PACK } from './cka-module-2.6';
export { CKA_MODULE_3_1_PACK } from './cka-module-3.1';
export { CKA_MODULE_3_2_PACK } from './cka-module-3.2';
export { CKA_MODULE_3_3_PACK } from './cka-module-3.3';
export { CKA_MODULE_3_4_PACK } from './cka-module-3.4';
export { CKA_MODULE_3_5_PACK } from './cka-module-3.5';
export { CKA_MODULE_3_6_PACK } from './cka-module-3.6';
export { CKA_MODULE_3_7_PACK } from './cka-module-3.7';
export { CKA_MODULE_3_8_PACK } from './cka-module-3.8';
export { CKA_MODULE_5_1_PACK } from './cka-module-5.1';
export { CKA_MODULE_5_2_PACK } from './cka-module-5.2';
export { CKA_MODULE_5_3_PACK } from './cka-module-5.3';
export { CKA_MODULE_5_4_PACK } from './cka-module-5.4';
export { CKA_MODULE_5_5_PACK } from './cka-module-5.5';
export { CKA_MODULE_5_6_PACK } from './cka-module-5.6';
export { CKA_MODULE_5_7_PACK } from './cka-module-5.7';
export { CKAD_MODULE_2_5_PACK } from './ckad-module-2.5';
export { CKAD_MODULE_4_1_PACK } from './ckad-module-4.1';
export { CKAD_MODULE_4_2_PACK } from './ckad-module-4.2';
export { CKAD_MODULE_4_3_PACK } from './ckad-module-4.3';
export { CKAD_MODULE_4_4_PACK } from './ckad-module-4.4';
export { CKAD_MODULE_4_5_PACK } from './ckad-module-4.5';
export { CKAD_MODULE_4_6_PACK } from './ckad-module-4.6';
export { CKAD_MODULE_4_7_PACK } from './ckad-module-4.7';
export { CKAD_MODULE_5_2_PACK } from './ckad-module-5.2';
export { CKS_MODULE_1_3_PACK } from './cks-module-1.3';
export { CKS_MODULE_2_4_PACK } from './cks-module-2.4';
export { CKS_MODULE_4_5_PACK } from './cks-module-4.5';
export { CKS_MODULE_5_4_PACK } from './cks-module-5.4';
export { GIT_DEEP_DIVE_INTERACTIVE_REBASING_PACK } from './git-deep-dive-interactive-rebasing';
export { GIT_DEEP_DIVE_INTERNALS_PACK } from './git-deep-dive-internals';
export { GIT_DEEP_DIVE_UNDO_RECOVERY_PACK } from './git-deep-dive-undo-recovery';
export { PHILOSOPHY_DEAD_ENDS_PACK } from './philosophy-dead-ends';
export { PHILOSOPHY_WHY_KUBERNETES_WON_PACK } from './philosophy-why-kubernetes-won';
export { ZTT_MODULE_0_1_PACK } from './ztt-module-0.1';
export { ZTT_MODULE_0_2_PACK } from './ztt-module-0.2';
export { ZTT_MODULE_0_3_PACK } from './ztt-module-0.3';
export { ZTT_MODULE_0_4_PACK } from './ztt-module-0.4';
export { ZTT_MODULE_0_5_PACK } from './ztt-module-0.5';
export { ZTT_MODULE_0_6_PACK } from './ztt-module-0.6';
export { ZTT_MODULE_0_7_PACK } from './ztt-module-0.7';
export { ZTT_MODULE_0_10_PACK } from './ztt-module-0.10';
export { ZTT_MODULE_0_11_PACK } from './ztt-module-0.11';
