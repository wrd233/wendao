// GENERATED. No hand edits.
export const PINS = {
 "c1-guardians-105-nodes.json": "d344bc0a592994033b39b17ce451fca3b1edae9e744de455bc97f1c456fb8105",
 "c2-weapon-kit-synergies.json": "da260955d748565bc4c6c63ff9eeffc36ae5805c6055fd41d60898b52fe69901",
 "c3-interactive-windows.json": "4c2ebefb6413bc9b2013863d387bffb9a327cfdcdd9048b8548bcfbf90260398",
 "c4-48-exams-and-fixes.json": "b40f87311b38d7f9f23d598809b51646fb8dbc56a479c1101db7d97a0e9febaa",
 "r15-defeat-diagnosis-rules.json": "5cef31fff4d9594eb202ac5f87e9fa26c318c45b143c7e87c474434740d8d9e0",
 "r15-worldboss-15kings.json": "12c461d02651ab72bc66515f3e8f1638166c8caf918ba2d91d4f71ecd91b53af"
} as const
export const LIVE = {
 "preferences": {
  "K6": [
   {
    "requires": "openPartReachableOnThisShot",
    "prefer": "QH_RETURN"
   },
   {
    "requires": "interceptWouldSaveThreatenedAlly",
    "prefer": "LG_INTERCEPT"
   }
  ],
  "K1": [
   {
    "requires": "atLeastTwoMobileTargetsInSelectedFan",
    "prefer": "WY_GATHER"
   },
   {
    "requires": "legalAllyPendingSmallSkill",
    "prefer": "FJ_RELAY"
   }
  ],
  "K3": [
   {
    "requires": "realSideGuardBlockingBrokenShellLane",
    "prefer": "HL_BREACH"
   },
   {
    "requires": "legalSeamOnSameBrokenGeneration",
    "prefer": "BQ_FRACTURE"
   }
  ]
 },
 "synergyLimits": {
  "hardLockTicks": 360,
  "capPerWave": 2,
  "capPerBattle": 4
 },
 "hz": 120,
 "familyLimits": {
  "intercept": {
   "hardLockTicks": 240,
   "maxChargesPerBattle": 3,
   "targetRecoveryTicks": 120
  },
  "tempo": {
   "hardLockTicks": 480,
   "maxChargesPerBattle": 2,
   "targetRecoveryTicks": 120
  },
  "rescue": {
   "hardLockTicks": 720,
   "maxChargesPerBattle": 1,
   "targetRecoveryTicks": 720
  },
  "breach": {
   "hardLockTicks": 360,
   "maxChargesPerBattle": 3,
   "targetRecoveryTicks": 192
  },
  "interrupt": {
   "hardLockTicks": 720,
   "maxChargesPerBattle": 2,
   "targetRecoveryTicks": 192
  },
  "gather": {
   "hardLockTicks": 480,
   "maxChargesPerBattle": 3,
   "targetRecoveryTicks": 240
  },
  "anchor": {
   "hardLockTicks": 1200,
   "maxChargesPerBattle": 1,
   "targetRecoveryTicks": 1200
  },
  "movement": {
   "hardLockTicks": 720,
   "maxChargesPerBattle": 2,
   "targetRecoveryTicks": 120
  },
  "conversion": {
   "hardLockTicks": 480,
   "maxChargesPerBattle": 3,
   "targetRecoveryTicks": 180
  }
 },
 "nativeKinds": {
  "nativeAttack": "attack",
  "nativeHitTaken": "hit",
  "nativeCast": "cast",
  "nativeProjectile": "projectile"
 },
 "nodes": [
  {
   "guardianId": "long_gong",
   "nodeKey": "G0",
   "primitiveId": "LG_INTERCEPT",
   "rarity": "elite",
   "unlockRealmIdx": 0,
   "family": "intercept",
   "rootTrigger": "nativeProjectile",
   "cooldownTicks": 360,
   "hardLockTicks": 240,
   "maxChargesPerBattle": 3,
   "maxTargets": 1,
   "windowTicks": 96,
   "maxRangeWorld": 2.4,
   "observationType": "projectile.block",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "long_gong",
   "nodeKey": "G10",
   "primitiveId": "LG_INTERCEPT",
   "rarity": "elite",
   "unlockRealmIdx": 4,
   "family": "intercept",
   "rootTrigger": "nativeProjectile",
   "cooldownTicks": 360,
   "hardLockTicks": 240,
   "maxChargesPerBattle": 3,
   "maxTargets": 1,
   "windowTicks": 96,
   "maxRangeWorld": 2.4,
   "observationType": "projectile.block",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "long_gong",
   "nodeKey": "G20",
   "primitiveId": "LG_INTERCEPT",
   "rarity": "elite",
   "unlockRealmIdx": 4,
   "family": "intercept",
   "rootTrigger": "nativeProjectile",
   "cooldownTicks": 360,
   "hardLockTicks": 240,
   "maxChargesPerBattle": 3,
   "maxTargets": 1,
   "windowTicks": 96,
   "maxRangeWorld": 2.7,
   "observationType": "projectile.block",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "long_gong",
   "nodeKey": "G30",
   "primitiveId": "LG_INTERCEPT",
   "rarity": "elite",
   "unlockRealmIdx": 4,
   "family": "intercept",
   "rootTrigger": "nativeProjectile",
   "cooldownTicks": 312,
   "hardLockTicks": 240,
   "maxChargesPerBattle": 3,
   "maxTargets": 1,
   "windowTicks": 96,
   "maxRangeWorld": 2.4,
   "observationType": "projectile.block",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "long_gong",
   "nodeKey": "A3",
   "primitiveId": "LG_INTERCEPT",
   "rarity": "elite",
   "unlockRealmIdx": 6,
   "family": "intercept",
   "rootTrigger": "nativeProjectile",
   "cooldownTicks": 360,
   "hardLockTicks": 240,
   "maxChargesPerBattle": 3,
   "maxTargets": 1,
   "windowTicks": 96,
   "maxRangeWorld": 2.4,
   "observationType": "projectile.block",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "long_gong",
   "nodeKey": "A9",
   "primitiveId": "LG_INTERCEPT",
   "rarity": "elite",
   "unlockRealmIdx": 6,
   "family": "intercept",
   "rootTrigger": "nativeProjectile",
   "cooldownTicks": 360,
   "hardLockTicks": 240,
   "maxChargesPerBattle": 3,
   "maxTargets": 1,
   "windowTicks": 96,
   "maxRangeWorld": 2.4,
   "observationType": "projectile.block",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "long_gong",
   "nodeKey": "E30",
   "primitiveId": "LG_INTERCEPT",
   "rarity": "elite",
   "unlockRealmIdx": 7,
   "family": "intercept",
   "rootTrigger": "nativeProjectile",
   "cooldownTicks": 360,
   "hardLockTicks": 240,
   "maxChargesPerBattle": 3,
   "maxTargets": 1,
   "windowTicks": 96,
   "maxRangeWorld": 2.4,
   "observationType": "projectile.block",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "long_gong",
   "nodeKey": "E60",
   "primitiveId": "LG_INTERCEPT",
   "rarity": "elite",
   "unlockRealmIdx": 7,
   "family": "intercept",
   "rootTrigger": "nativeProjectile",
   "cooldownTicks": 360,
   "hardLockTicks": 240,
   "maxChargesPerBattle": 3,
   "maxTargets": 1,
   "windowTicks": 96,
   "maxRangeWorld": 2.4,
   "observationType": "projectile.block",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "feng_jiuge",
   "nodeKey": "G0",
   "primitiveId": "FJ_RELAY",
   "rarity": "elite",
   "unlockRealmIdx": 0,
   "family": "tempo",
   "rootTrigger": "nativeAttack",
   "cooldownTicks": 600,
   "hardLockTicks": 480,
   "maxChargesPerBattle": 2,
   "maxTargets": 1,
   "windowTicks": 96,
   "maxRangeWorld": 5,
   "observationType": "ally.skillAdvance",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "feng_jiuge",
   "nodeKey": "G10",
   "primitiveId": "FJ_RELAY",
   "rarity": "elite",
   "unlockRealmIdx": 4,
   "family": "tempo",
   "rootTrigger": "nativeAttack",
   "cooldownTicks": 600,
   "hardLockTicks": 480,
   "maxChargesPerBattle": 2,
   "maxTargets": 1,
   "windowTicks": 96,
   "maxRangeWorld": 5,
   "observationType": "ally.skillAdvance",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "feng_jiuge",
   "nodeKey": "G20",
   "primitiveId": "FJ_RELAY",
   "rarity": "elite",
   "unlockRealmIdx": 4,
   "family": "tempo",
   "rootTrigger": "nativeAttack",
   "cooldownTicks": 600,
   "hardLockTicks": 480,
   "maxChargesPerBattle": 2,
   "maxTargets": 1,
   "windowTicks": 96,
   "maxRangeWorld": 5.5,
   "observationType": "ally.skillAdvance",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "feng_jiuge",
   "nodeKey": "G30",
   "primitiveId": "FJ_RELAY",
   "rarity": "elite",
   "unlockRealmIdx": 4,
   "family": "tempo",
   "rootTrigger": "nativeAttack",
   "cooldownTicks": 552,
   "hardLockTicks": 480,
   "maxChargesPerBattle": 2,
   "maxTargets": 1,
   "windowTicks": 96,
   "maxRangeWorld": 5,
   "observationType": "ally.skillAdvance",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "feng_jiuge",
   "nodeKey": "A3",
   "primitiveId": "FJ_RELAY",
   "rarity": "elite",
   "unlockRealmIdx": 6,
   "family": "tempo",
   "rootTrigger": "nativeAttack",
   "cooldownTicks": 600,
   "hardLockTicks": 480,
   "maxChargesPerBattle": 2,
   "maxTargets": 1,
   "windowTicks": 96,
   "maxRangeWorld": 5,
   "observationType": "ally.skillAdvance",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "feng_jiuge",
   "nodeKey": "A9",
   "primitiveId": "FJ_RELAY",
   "rarity": "elite",
   "unlockRealmIdx": 6,
   "family": "tempo",
   "rootTrigger": "nativeAttack",
   "cooldownTicks": 600,
   "hardLockTicks": 480,
   "maxChargesPerBattle": 2,
   "maxTargets": 1,
   "windowTicks": 96,
   "maxRangeWorld": 5,
   "observationType": "ally.skillAdvance",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "feng_jiuge",
   "nodeKey": "E30",
   "primitiveId": "FJ_RELAY",
   "rarity": "elite",
   "unlockRealmIdx": 7,
   "family": "tempo",
   "rootTrigger": "nativeAttack",
   "cooldownTicks": 600,
   "hardLockTicks": 480,
   "maxChargesPerBattle": 2,
   "maxTargets": 1,
   "windowTicks": 96,
   "maxRangeWorld": 4,
   "observationType": "ally.skillAdvance",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "feng_jiuge",
   "nodeKey": "E60",
   "primitiveId": "FJ_RELAY",
   "rarity": "elite",
   "unlockRealmIdx": 7,
   "family": "tempo",
   "rootTrigger": "nativeAttack",
   "cooldownTicks": 600,
   "hardLockTicks": 480,
   "maxChargesPerBattle": 2,
   "maxTargets": 1,
   "windowTicks": 96,
   "maxRangeWorld": 5,
   "observationType": "ally.skillAdvance",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "chen_yi",
   "nodeKey": "G0",
   "primitiveId": "CY_LANTERN",
   "rarity": "elite",
   "unlockRealmIdx": 0,
   "family": "rescue",
   "rootTrigger": "nativeHitTaken",
   "cooldownTicks": 720,
   "hardLockTicks": 720,
   "maxChargesPerBattle": 1,
   "maxTargets": 1,
   "windowTicks": 120,
   "maxRangeWorld": 4,
   "observationType": "lantern.pull",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "chen_yi",
   "nodeKey": "G10",
   "primitiveId": "CY_LANTERN",
   "rarity": "elite",
   "unlockRealmIdx": 4,
   "family": "rescue",
   "rootTrigger": "nativeHitTaken",
   "cooldownTicks": 720,
   "hardLockTicks": 720,
   "maxChargesPerBattle": 1,
   "maxTargets": 1,
   "windowTicks": 120,
   "maxRangeWorld": 4,
   "observationType": "lantern.pull",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "chen_yi",
   "nodeKey": "G20",
   "primitiveId": "CY_LANTERN",
   "rarity": "elite",
   "unlockRealmIdx": 4,
   "family": "rescue",
   "rootTrigger": "nativeHitTaken",
   "cooldownTicks": 720,
   "hardLockTicks": 720,
   "maxChargesPerBattle": 1,
   "maxTargets": 1,
   "windowTicks": 120,
   "maxRangeWorld": 4.4,
   "observationType": "lantern.pull",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "chen_yi",
   "nodeKey": "G30",
   "primitiveId": "CY_LANTERN",
   "rarity": "elite",
   "unlockRealmIdx": 4,
   "family": "rescue",
   "rootTrigger": "nativeHitTaken",
   "cooldownTicks": 720,
   "hardLockTicks": 720,
   "maxChargesPerBattle": 1,
   "maxTargets": 1,
   "windowTicks": 120,
   "maxRangeWorld": 4,
   "observationType": "lantern.pull",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "chen_yi",
   "nodeKey": "A3",
   "primitiveId": "CY_LANTERN",
   "rarity": "elite",
   "unlockRealmIdx": 6,
   "family": "rescue",
   "rootTrigger": "nativeHitTaken",
   "cooldownTicks": 720,
   "hardLockTicks": 720,
   "maxChargesPerBattle": 1,
   "maxTargets": 1,
   "windowTicks": 120,
   "maxRangeWorld": 4,
   "observationType": "lantern.pull",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "chen_yi",
   "nodeKey": "A9",
   "primitiveId": "CY_LANTERN",
   "rarity": "elite",
   "unlockRealmIdx": 6,
   "family": "rescue",
   "rootTrigger": "nativeHitTaken",
   "cooldownTicks": 720,
   "hardLockTicks": 720,
   "maxChargesPerBattle": 1,
   "maxTargets": 1,
   "windowTicks": 120,
   "maxRangeWorld": 4,
   "observationType": "lantern.pull",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "chen_yi",
   "nodeKey": "E30",
   "primitiveId": "CY_LANTERN",
   "rarity": "elite",
   "unlockRealmIdx": 7,
   "family": "rescue",
   "rootTrigger": "nativeHitTaken",
   "cooldownTicks": 720,
   "hardLockTicks": 720,
   "maxChargesPerBattle": 1,
   "maxTargets": 1,
   "windowTicks": 120,
   "maxRangeWorld": 4,
   "observationType": "lantern.pull",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "chen_yi",
   "nodeKey": "E60",
   "primitiveId": "CY_LANTERN",
   "rarity": "elite",
   "unlockRealmIdx": 7,
   "family": "rescue",
   "rootTrigger": "nativeHitTaken",
   "cooldownTicks": 720,
   "hardLockTicks": 720,
   "maxChargesPerBattle": 1,
   "maxTargets": 1,
   "windowTicks": 120,
   "maxRangeWorld": 4,
   "observationType": "lantern.pull",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "bo_qing",
   "nodeKey": "G0",
   "primitiveId": "BQ_FRACTURE",
   "rarity": "elite",
   "unlockRealmIdx": 0,
   "family": "breach",
   "rootTrigger": "nativeAttack",
   "cooldownTicks": 480,
   "hardLockTicks": 360,
   "maxChargesPerBattle": 3,
   "maxTargets": 1,
   "windowTicks": 96,
   "maxRangeWorld": 4.5,
   "observationType": "break.exposeSeam",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "bo_qing",
   "nodeKey": "G10",
   "primitiveId": "BQ_FRACTURE",
   "rarity": "elite",
   "unlockRealmIdx": 4,
   "family": "breach",
   "rootTrigger": "nativeAttack",
   "cooldownTicks": 480,
   "hardLockTicks": 360,
   "maxChargesPerBattle": 3,
   "maxTargets": 1,
   "windowTicks": 96,
   "maxRangeWorld": 4.5,
   "observationType": "break.exposeSeam",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "bo_qing",
   "nodeKey": "G20",
   "primitiveId": "BQ_FRACTURE",
   "rarity": "elite",
   "unlockRealmIdx": 4,
   "family": "breach",
   "rootTrigger": "nativeAttack",
   "cooldownTicks": 480,
   "hardLockTicks": 360,
   "maxChargesPerBattle": 3,
   "maxTargets": 1,
   "windowTicks": 96,
   "maxRangeWorld": 4.9,
   "observationType": "break.exposeSeam",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "bo_qing",
   "nodeKey": "G30",
   "primitiveId": "BQ_FRACTURE",
   "rarity": "elite",
   "unlockRealmIdx": 4,
   "family": "breach",
   "rootTrigger": "nativeAttack",
   "cooldownTicks": 432,
   "hardLockTicks": 360,
   "maxChargesPerBattle": 3,
   "maxTargets": 1,
   "windowTicks": 96,
   "maxRangeWorld": 4.5,
   "observationType": "break.exposeSeam",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "bo_qing",
   "nodeKey": "A3",
   "primitiveId": "BQ_FRACTURE",
   "rarity": "elite",
   "unlockRealmIdx": 6,
   "family": "breach",
   "rootTrigger": "nativeAttack",
   "cooldownTicks": 480,
   "hardLockTicks": 360,
   "maxChargesPerBattle": 3,
   "maxTargets": 1,
   "windowTicks": 96,
   "maxRangeWorld": 4.5,
   "observationType": "break.exposeSeam",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "bo_qing",
   "nodeKey": "A9",
   "primitiveId": "BQ_FRACTURE",
   "rarity": "elite",
   "unlockRealmIdx": 6,
   "family": "breach",
   "rootTrigger": "nativeAttack",
   "cooldownTicks": 480,
   "hardLockTicks": 360,
   "maxChargesPerBattle": 3,
   "maxTargets": 1,
   "windowTicks": 96,
   "maxRangeWorld": 4.5,
   "observationType": "break.exposeSeam",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "bo_qing",
   "nodeKey": "E30",
   "primitiveId": "BQ_FRACTURE",
   "rarity": "elite",
   "unlockRealmIdx": 7,
   "family": "breach",
   "rootTrigger": "nativeAttack",
   "cooldownTicks": 480,
   "hardLockTicks": 360,
   "maxChargesPerBattle": 3,
   "maxTargets": 1,
   "windowTicks": 96,
   "maxRangeWorld": 3.8,
   "observationType": "break.exposeSeam",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "bo_qing",
   "nodeKey": "E60",
   "primitiveId": "BQ_FRACTURE",
   "rarity": "elite",
   "unlockRealmIdx": 7,
   "family": "breach",
   "rootTrigger": "nativeAttack",
   "cooldownTicks": 480,
   "hardLockTicks": 360,
   "maxChargesPerBattle": 3,
   "maxTargets": 1,
   "windowTicks": 96,
   "maxRangeWorld": 4.5,
   "observationType": "break.exposeSeam",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "bai_ningbing",
   "nodeKey": "G0",
   "primitiveId": "BN_FROST",
   "rarity": "elite",
   "unlockRealmIdx": 0,
   "family": "intercept",
   "rootTrigger": "nativeProjectile",
   "cooldownTicks": 480,
   "hardLockTicks": 240,
   "maxChargesPerBattle": 3,
   "maxTargets": 1,
   "windowTicks": 96,
   "maxRangeWorld": 1.8,
   "observationType": "frost.channel",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "bai_ningbing",
   "nodeKey": "G10",
   "primitiveId": "BN_FROST",
   "rarity": "elite",
   "unlockRealmIdx": 4,
   "family": "intercept",
   "rootTrigger": "nativeProjectile",
   "cooldownTicks": 480,
   "hardLockTicks": 240,
   "maxChargesPerBattle": 3,
   "maxTargets": 1,
   "windowTicks": 96,
   "maxRangeWorld": 1.8,
   "observationType": "frost.channel",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "bai_ningbing",
   "nodeKey": "G20",
   "primitiveId": "BN_FROST",
   "rarity": "elite",
   "unlockRealmIdx": 4,
   "family": "intercept",
   "rootTrigger": "nativeProjectile",
   "cooldownTicks": 480,
   "hardLockTicks": 240,
   "maxChargesPerBattle": 3,
   "maxTargets": 1,
   "windowTicks": 96,
   "maxRangeWorld": 2.1,
   "observationType": "frost.channel",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "bai_ningbing",
   "nodeKey": "G30",
   "primitiveId": "BN_FROST",
   "rarity": "elite",
   "unlockRealmIdx": 4,
   "family": "intercept",
   "rootTrigger": "nativeProjectile",
   "cooldownTicks": 432,
   "hardLockTicks": 240,
   "maxChargesPerBattle": 3,
   "maxTargets": 1,
   "windowTicks": 96,
   "maxRangeWorld": 1.8,
   "observationType": "frost.channel",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "bai_ningbing",
   "nodeKey": "A3",
   "primitiveId": "BN_FROST",
   "rarity": "elite",
   "unlockRealmIdx": 6,
   "family": "intercept",
   "rootTrigger": "nativeProjectile",
   "cooldownTicks": 480,
   "hardLockTicks": 240,
   "maxChargesPerBattle": 3,
   "maxTargets": 1,
   "windowTicks": 96,
   "maxRangeWorld": 1.8,
   "observationType": "frost.channel",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "bai_ningbing",
   "nodeKey": "A9",
   "primitiveId": "BN_FROST",
   "rarity": "elite",
   "unlockRealmIdx": 6,
   "family": "intercept",
   "rootTrigger": "nativeProjectile",
   "cooldownTicks": 480,
   "hardLockTicks": 240,
   "maxChargesPerBattle": 3,
   "maxTargets": 1,
   "windowTicks": 96,
   "maxRangeWorld": 1.8,
   "observationType": "frost.channel",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "bai_ningbing",
   "nodeKey": "E30",
   "primitiveId": "BN_FROST",
   "rarity": "elite",
   "unlockRealmIdx": 7,
   "family": "intercept",
   "rootTrigger": "nativeProjectile",
   "cooldownTicks": 480,
   "hardLockTicks": 240,
   "maxChargesPerBattle": 3,
   "maxTargets": 1,
   "windowTicks": 96,
   "maxRangeWorld": 1.8,
   "observationType": "frost.channel",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "bai_ningbing",
   "nodeKey": "E60",
   "primitiveId": "BN_FROST",
   "rarity": "elite",
   "unlockRealmIdx": 7,
   "family": "intercept",
   "rootTrigger": "nativeProjectile",
   "cooldownTicks": 480,
   "hardLockTicks": 240,
   "maxChargesPerBattle": 3,
   "maxTargets": 1,
   "windowTicks": 96,
   "maxRangeWorld": 1.3,
   "observationType": "frost.channel",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "zi_shan",
   "nodeKey": "G0",
   "primitiveId": "ZS_INTERRUPT",
   "rarity": "elite",
   "unlockRealmIdx": 0,
   "family": "interrupt",
   "rootTrigger": "nativeCast",
   "cooldownTicks": 960,
   "hardLockTicks": 720,
   "maxChargesPerBattle": 2,
   "maxTargets": 1,
   "windowTicks": 96,
   "maxRangeWorld": 5,
   "observationType": "cast.interrupt",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "zi_shan",
   "nodeKey": "G10",
   "primitiveId": "ZS_INTERRUPT",
   "rarity": "elite",
   "unlockRealmIdx": 4,
   "family": "interrupt",
   "rootTrigger": "nativeCast",
   "cooldownTicks": 960,
   "hardLockTicks": 720,
   "maxChargesPerBattle": 2,
   "maxTargets": 1,
   "windowTicks": 96,
   "maxRangeWorld": 5,
   "observationType": "cast.interrupt",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "zi_shan",
   "nodeKey": "G20",
   "primitiveId": "ZS_INTERRUPT",
   "rarity": "elite",
   "unlockRealmIdx": 4,
   "family": "interrupt",
   "rootTrigger": "nativeCast",
   "cooldownTicks": 960,
   "hardLockTicks": 720,
   "maxChargesPerBattle": 2,
   "maxTargets": 1,
   "windowTicks": 96,
   "maxRangeWorld": 5.4,
   "observationType": "cast.interrupt",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "zi_shan",
   "nodeKey": "G30",
   "primitiveId": "ZS_INTERRUPT",
   "rarity": "elite",
   "unlockRealmIdx": 4,
   "family": "interrupt",
   "rootTrigger": "nativeCast",
   "cooldownTicks": 888,
   "hardLockTicks": 720,
   "maxChargesPerBattle": 2,
   "maxTargets": 1,
   "windowTicks": 96,
   "maxRangeWorld": 5,
   "observationType": "cast.interrupt",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "zi_shan",
   "nodeKey": "A3",
   "primitiveId": "ZS_INTERRUPT",
   "rarity": "elite",
   "unlockRealmIdx": 6,
   "family": "interrupt",
   "rootTrigger": "nativeCast",
   "cooldownTicks": 960,
   "hardLockTicks": 720,
   "maxChargesPerBattle": 2,
   "maxTargets": 1,
   "windowTicks": 96,
   "maxRangeWorld": 5,
   "observationType": "cast.interrupt",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "zi_shan",
   "nodeKey": "A9",
   "primitiveId": "ZS_INTERRUPT",
   "rarity": "elite",
   "unlockRealmIdx": 6,
   "family": "interrupt",
   "rootTrigger": "nativeCast",
   "cooldownTicks": 960,
   "hardLockTicks": 720,
   "maxChargesPerBattle": 2,
   "maxTargets": 1,
   "windowTicks": 96,
   "maxRangeWorld": 5,
   "observationType": "cast.interrupt",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "zi_shan",
   "nodeKey": "E30",
   "primitiveId": "ZS_INTERRUPT",
   "rarity": "elite",
   "unlockRealmIdx": 7,
   "family": "interrupt",
   "rootTrigger": "nativeCast",
   "cooldownTicks": 960,
   "hardLockTicks": 720,
   "maxChargesPerBattle": 2,
   "maxTargets": 1,
   "windowTicks": 96,
   "maxRangeWorld": 5,
   "observationType": "cast.interrupt",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "zi_shan",
   "nodeKey": "E60",
   "primitiveId": "ZS_INTERRUPT",
   "rarity": "elite",
   "unlockRealmIdx": 7,
   "family": "interrupt",
   "rootTrigger": "nativeCast",
   "cooldownTicks": 960,
   "hardLockTicks": 720,
   "maxChargesPerBattle": 2,
   "maxTargets": 1,
   "windowTicks": 96,
   "maxRangeWorld": 5,
   "observationType": "cast.interrupt",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "wu_yong",
   "nodeKey": "G0",
   "primitiveId": "WY_GATHER",
   "rarity": "elite",
   "unlockRealmIdx": 0,
   "family": "gather",
   "rootTrigger": "nativeAttack",
   "cooldownTicks": 600,
   "hardLockTicks": 480,
   "maxChargesPerBattle": 3,
   "maxTargets": 4,
   "windowTicks": 120,
   "maxRangeWorld": 3.2,
   "observationType": "gather.pulse",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "wu_yong",
   "nodeKey": "G10",
   "primitiveId": "WY_GATHER",
   "rarity": "elite",
   "unlockRealmIdx": 4,
   "family": "gather",
   "rootTrigger": "nativeAttack",
   "cooldownTicks": 600,
   "hardLockTicks": 480,
   "maxChargesPerBattle": 3,
   "maxTargets": 4,
   "windowTicks": 120,
   "maxRangeWorld": 3.2,
   "observationType": "gather.pulse",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "wu_yong",
   "nodeKey": "G20",
   "primitiveId": "WY_GATHER",
   "rarity": "elite",
   "unlockRealmIdx": 4,
   "family": "gather",
   "rootTrigger": "nativeAttack",
   "cooldownTicks": 600,
   "hardLockTicks": 480,
   "maxChargesPerBattle": 3,
   "maxTargets": 4,
   "windowTicks": 120,
   "maxRangeWorld": 3.5,
   "observationType": "gather.pulse",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "wu_yong",
   "nodeKey": "G30",
   "primitiveId": "WY_GATHER",
   "rarity": "elite",
   "unlockRealmIdx": 4,
   "family": "gather",
   "rootTrigger": "nativeAttack",
   "cooldownTicks": 552,
   "hardLockTicks": 480,
   "maxChargesPerBattle": 3,
   "maxTargets": 4,
   "windowTicks": 120,
   "maxRangeWorld": 3.2,
   "observationType": "gather.pulse",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "wu_yong",
   "nodeKey": "A3",
   "primitiveId": "WY_GATHER",
   "rarity": "elite",
   "unlockRealmIdx": 6,
   "family": "gather",
   "rootTrigger": "nativeAttack",
   "cooldownTicks": 600,
   "hardLockTicks": 480,
   "maxChargesPerBattle": 3,
   "maxTargets": 4,
   "windowTicks": 120,
   "maxRangeWorld": 3.2,
   "observationType": "gather.pulse",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "wu_yong",
   "nodeKey": "A9",
   "primitiveId": "WY_GATHER",
   "rarity": "elite",
   "unlockRealmIdx": 6,
   "family": "gather",
   "rootTrigger": "nativeAttack",
   "cooldownTicks": 600,
   "hardLockTicks": 480,
   "maxChargesPerBattle": 3,
   "maxTargets": 3,
   "windowTicks": 120,
   "maxRangeWorld": 3.2,
   "observationType": "gather.pulse",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "wu_yong",
   "nodeKey": "E30",
   "primitiveId": "WY_GATHER",
   "rarity": "elite",
   "unlockRealmIdx": 7,
   "family": "gather",
   "rootTrigger": "nativeAttack",
   "cooldownTicks": 600,
   "hardLockTicks": 480,
   "maxChargesPerBattle": 3,
   "maxTargets": 4,
   "windowTicks": 120,
   "maxRangeWorld": 3.2,
   "observationType": "gather.pulse",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "wu_yong",
   "nodeKey": "E60",
   "primitiveId": "WY_GATHER",
   "rarity": "elite",
   "unlockRealmIdx": 7,
   "family": "gather",
   "rootTrigger": "nativeAttack",
   "cooldownTicks": 600,
   "hardLockTicks": 480,
   "maxChargesPerBattle": 3,
   "maxTargets": 4,
   "windowTicks": 120,
   "maxRangeWorld": 3.2,
   "observationType": "gather.pulse",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "lu_weiyin",
   "nodeKey": "G0",
   "primitiveId": "LW_WALL",
   "rarity": "elite",
   "unlockRealmIdx": 0,
   "family": "intercept",
   "rootTrigger": "nativeHitTaken",
   "cooldownTicks": 600,
   "hardLockTicks": 240,
   "maxChargesPerBattle": 2,
   "maxTargets": 1,
   "windowTicks": 96,
   "maxRangeWorld": 2.4,
   "observationType": "wall.payForHit",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "lu_weiyin",
   "nodeKey": "G10",
   "primitiveId": "LW_WALL",
   "rarity": "elite",
   "unlockRealmIdx": 4,
   "family": "intercept",
   "rootTrigger": "nativeHitTaken",
   "cooldownTicks": 600,
   "hardLockTicks": 240,
   "maxChargesPerBattle": 2,
   "maxTargets": 1,
   "windowTicks": 96,
   "maxRangeWorld": 2.4,
   "observationType": "wall.payForHit",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "lu_weiyin",
   "nodeKey": "G20",
   "primitiveId": "LW_WALL",
   "rarity": "elite",
   "unlockRealmIdx": 4,
   "family": "intercept",
   "rootTrigger": "nativeHitTaken",
   "cooldownTicks": 600,
   "hardLockTicks": 240,
   "maxChargesPerBattle": 2,
   "maxTargets": 1,
   "windowTicks": 96,
   "maxRangeWorld": 2.7,
   "observationType": "wall.payForHit",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "lu_weiyin",
   "nodeKey": "G30",
   "primitiveId": "LW_WALL",
   "rarity": "elite",
   "unlockRealmIdx": 4,
   "family": "intercept",
   "rootTrigger": "nativeHitTaken",
   "cooldownTicks": 552,
   "hardLockTicks": 240,
   "maxChargesPerBattle": 2,
   "maxTargets": 1,
   "windowTicks": 96,
   "maxRangeWorld": 2.4,
   "observationType": "wall.payForHit",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "lu_weiyin",
   "nodeKey": "A3",
   "primitiveId": "LW_WALL",
   "rarity": "elite",
   "unlockRealmIdx": 6,
   "family": "intercept",
   "rootTrigger": "nativeHitTaken",
   "cooldownTicks": 600,
   "hardLockTicks": 240,
   "maxChargesPerBattle": 2,
   "maxTargets": 1,
   "windowTicks": 96,
   "maxRangeWorld": 2.4,
   "observationType": "wall.payForHit",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "lu_weiyin",
   "nodeKey": "A9",
   "primitiveId": "LW_WALL",
   "rarity": "elite",
   "unlockRealmIdx": 6,
   "family": "intercept",
   "rootTrigger": "nativeHitTaken",
   "cooldownTicks": 600,
   "hardLockTicks": 240,
   "maxChargesPerBattle": 2,
   "maxTargets": 1,
   "windowTicks": 96,
   "maxRangeWorld": 2.4,
   "observationType": "wall.payForHit",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "lu_weiyin",
   "nodeKey": "E30",
   "primitiveId": "LW_WALL",
   "rarity": "elite",
   "unlockRealmIdx": 7,
   "family": "intercept",
   "rootTrigger": "nativeHitTaken",
   "cooldownTicks": 600,
   "hardLockTicks": 240,
   "maxChargesPerBattle": 2,
   "maxTargets": 1,
   "windowTicks": 96,
   "maxRangeWorld": 2.4,
   "observationType": "wall.payForHit",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "lu_weiyin",
   "nodeKey": "E60",
   "primitiveId": "LW_WALL",
   "rarity": "elite",
   "unlockRealmIdx": 7,
   "family": "intercept",
   "rootTrigger": "nativeHitTaken",
   "cooldownTicks": 600,
   "hardLockTicks": 240,
   "maxChargesPerBattle": 2,
   "maxTargets": 1,
   "windowTicks": 96,
   "maxRangeWorld": 2.4,
   "observationType": "wall.payForHit",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "hei_loulan",
   "nodeKey": "G0",
   "primitiveId": "HL_BREACH",
   "rarity": "elite",
   "unlockRealmIdx": 0,
   "family": "breach",
   "rootTrigger": "nativeAttack",
   "cooldownTicks": 600,
   "hardLockTicks": 360,
   "maxChargesPerBattle": 3,
   "maxTargets": 1,
   "windowTicks": 96,
   "maxRangeWorld": 2.8,
   "observationType": "shell.markGap",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "hei_loulan",
   "nodeKey": "G10",
   "primitiveId": "HL_BREACH",
   "rarity": "elite",
   "unlockRealmIdx": 4,
   "family": "breach",
   "rootTrigger": "nativeAttack",
   "cooldownTicks": 600,
   "hardLockTicks": 360,
   "maxChargesPerBattle": 3,
   "maxTargets": 1,
   "windowTicks": 96,
   "maxRangeWorld": 2.8,
   "observationType": "shell.markGap",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "hei_loulan",
   "nodeKey": "G20",
   "primitiveId": "HL_BREACH",
   "rarity": "elite",
   "unlockRealmIdx": 4,
   "family": "breach",
   "rootTrigger": "nativeAttack",
   "cooldownTicks": 600,
   "hardLockTicks": 360,
   "maxChargesPerBattle": 3,
   "maxTargets": 1,
   "windowTicks": 96,
   "maxRangeWorld": 3.2,
   "observationType": "shell.markGap",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "hei_loulan",
   "nodeKey": "G30",
   "primitiveId": "HL_BREACH",
   "rarity": "elite",
   "unlockRealmIdx": 4,
   "family": "breach",
   "rootTrigger": "nativeAttack",
   "cooldownTicks": 552,
   "hardLockTicks": 360,
   "maxChargesPerBattle": 3,
   "maxTargets": 1,
   "windowTicks": 96,
   "maxRangeWorld": 2.8,
   "observationType": "shell.markGap",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "hei_loulan",
   "nodeKey": "A3",
   "primitiveId": "HL_BREACH",
   "rarity": "elite",
   "unlockRealmIdx": 6,
   "family": "breach",
   "rootTrigger": "nativeAttack",
   "cooldownTicks": 600,
   "hardLockTicks": 360,
   "maxChargesPerBattle": 3,
   "maxTargets": 1,
   "windowTicks": 96,
   "maxRangeWorld": 2.8,
   "observationType": "shell.markGap",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "hei_loulan",
   "nodeKey": "A9",
   "primitiveId": "HL_BREACH",
   "rarity": "elite",
   "unlockRealmIdx": 6,
   "family": "breach",
   "rootTrigger": "nativeAttack",
   "cooldownTicks": 600,
   "hardLockTicks": 360,
   "maxChargesPerBattle": 3,
   "maxTargets": 1,
   "windowTicks": 96,
   "maxRangeWorld": 2.8,
   "observationType": "shell.markGap",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "hei_loulan",
   "nodeKey": "E30",
   "primitiveId": "HL_BREACH",
   "rarity": "elite",
   "unlockRealmIdx": 7,
   "family": "breach",
   "rootTrigger": "nativeAttack",
   "cooldownTicks": 600,
   "hardLockTicks": 360,
   "maxChargesPerBattle": 3,
   "maxTargets": 1,
   "windowTicks": 96,
   "maxRangeWorld": 2.2,
   "observationType": "shell.markGap",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "hei_loulan",
   "nodeKey": "E60",
   "primitiveId": "HL_BREACH",
   "rarity": "elite",
   "unlockRealmIdx": 7,
   "family": "breach",
   "rootTrigger": "nativeAttack",
   "cooldownTicks": 600,
   "hardLockTicks": 360,
   "maxChargesPerBattle": 3,
   "maxTargets": 1,
   "windowTicks": 96,
   "maxRangeWorld": 2.8,
   "observationType": "shell.markGap",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "dongfang_changfan",
   "nodeKey": "G0",
   "primitiveId": "DF_ORB",
   "rarity": "elite",
   "unlockRealmIdx": 0,
   "family": "tempo",
   "rootTrigger": "nativeAttack",
   "cooldownTicks": 600,
   "hardLockTicks": 480,
   "maxChargesPerBattle": 2,
   "maxTargets": 1,
   "windowTicks": 96,
   "maxRangeWorld": 3,
   "observationType": "orb.assign",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "dongfang_changfan",
   "nodeKey": "G10",
   "primitiveId": "DF_ORB",
   "rarity": "elite",
   "unlockRealmIdx": 4,
   "family": "tempo",
   "rootTrigger": "nativeAttack",
   "cooldownTicks": 600,
   "hardLockTicks": 480,
   "maxChargesPerBattle": 2,
   "maxTargets": 1,
   "windowTicks": 96,
   "maxRangeWorld": 3,
   "observationType": "orb.assign",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "dongfang_changfan",
   "nodeKey": "G20",
   "primitiveId": "DF_ORB",
   "rarity": "elite",
   "unlockRealmIdx": 4,
   "family": "tempo",
   "rootTrigger": "nativeAttack",
   "cooldownTicks": 600,
   "hardLockTicks": 480,
   "maxChargesPerBattle": 2,
   "maxTargets": 1,
   "windowTicks": 96,
   "maxRangeWorld": 3.4,
   "observationType": "orb.assign",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "dongfang_changfan",
   "nodeKey": "G30",
   "primitiveId": "DF_ORB",
   "rarity": "elite",
   "unlockRealmIdx": 4,
   "family": "tempo",
   "rootTrigger": "nativeAttack",
   "cooldownTicks": 528,
   "hardLockTicks": 480,
   "maxChargesPerBattle": 2,
   "maxTargets": 1,
   "windowTicks": 96,
   "maxRangeWorld": 3,
   "observationType": "orb.assign",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "dongfang_changfan",
   "nodeKey": "A3",
   "primitiveId": "DF_ORB",
   "rarity": "elite",
   "unlockRealmIdx": 6,
   "family": "tempo",
   "rootTrigger": "nativeAttack",
   "cooldownTicks": 600,
   "hardLockTicks": 480,
   "maxChargesPerBattle": 2,
   "maxTargets": 1,
   "windowTicks": 96,
   "maxRangeWorld": 3,
   "observationType": "orb.assign",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "dongfang_changfan",
   "nodeKey": "A9",
   "primitiveId": "DF_ORB",
   "rarity": "elite",
   "unlockRealmIdx": 6,
   "family": "tempo",
   "rootTrigger": "nativeAttack",
   "cooldownTicks": 600,
   "hardLockTicks": 480,
   "maxChargesPerBattle": 2,
   "maxTargets": 1,
   "windowTicks": 96,
   "maxRangeWorld": 3,
   "observationType": "orb.assign",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "dongfang_changfan",
   "nodeKey": "E30",
   "primitiveId": "DF_ORB",
   "rarity": "elite",
   "unlockRealmIdx": 7,
   "family": "tempo",
   "rootTrigger": "nativeAttack",
   "cooldownTicks": 600,
   "hardLockTicks": 480,
   "maxChargesPerBattle": 2,
   "maxTargets": 1,
   "windowTicks": 96,
   "maxRangeWorld": 3,
   "observationType": "orb.assign",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "dongfang_changfan",
   "nodeKey": "E60",
   "primitiveId": "DF_ORB",
   "rarity": "elite",
   "unlockRealmIdx": 7,
   "family": "tempo",
   "rootTrigger": "nativeAttack",
   "cooldownTicks": 600,
   "hardLockTicks": 480,
   "maxChargesPerBattle": 2,
   "maxTargets": 1,
   "windowTicks": 96,
   "maxRangeWorld": 3,
   "observationType": "orb.assign",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "qihai_laozu",
   "nodeKey": "G0",
   "primitiveId": "QH_RETURN",
   "rarity": "elite",
   "unlockRealmIdx": 0,
   "family": "intercept",
   "rootTrigger": "nativeProjectile",
   "cooldownTicks": 480,
   "hardLockTicks": 240,
   "maxChargesPerBattle": 3,
   "maxTargets": 1,
   "windowTicks": 120,
   "maxRangeWorld": 2.2,
   "observationType": "projectile.returnToCore",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "qihai_laozu",
   "nodeKey": "G10",
   "primitiveId": "QH_RETURN",
   "rarity": "elite",
   "unlockRealmIdx": 4,
   "family": "intercept",
   "rootTrigger": "nativeProjectile",
   "cooldownTicks": 480,
   "hardLockTicks": 240,
   "maxChargesPerBattle": 3,
   "maxTargets": 1,
   "windowTicks": 120,
   "maxRangeWorld": 2.2,
   "observationType": "projectile.returnToCore",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "qihai_laozu",
   "nodeKey": "G20",
   "primitiveId": "QH_RETURN",
   "rarity": "elite",
   "unlockRealmIdx": 4,
   "family": "intercept",
   "rootTrigger": "nativeProjectile",
   "cooldownTicks": 480,
   "hardLockTicks": 240,
   "maxChargesPerBattle": 3,
   "maxTargets": 1,
   "windowTicks": 120,
   "maxRangeWorld": 2.5,
   "observationType": "projectile.returnToCore",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "qihai_laozu",
   "nodeKey": "G30",
   "primitiveId": "QH_RETURN",
   "rarity": "elite",
   "unlockRealmIdx": 4,
   "family": "intercept",
   "rootTrigger": "nativeProjectile",
   "cooldownTicks": 432,
   "hardLockTicks": 240,
   "maxChargesPerBattle": 3,
   "maxTargets": 1,
   "windowTicks": 120,
   "maxRangeWorld": 2.2,
   "observationType": "projectile.returnToCore",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "qihai_laozu",
   "nodeKey": "A3",
   "primitiveId": "QH_RETURN",
   "rarity": "elite",
   "unlockRealmIdx": 6,
   "family": "intercept",
   "rootTrigger": "nativeProjectile",
   "cooldownTicks": 480,
   "hardLockTicks": 240,
   "maxChargesPerBattle": 3,
   "maxTargets": 1,
   "windowTicks": 120,
   "maxRangeWorld": 2.2,
   "observationType": "projectile.returnToCore",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "qihai_laozu",
   "nodeKey": "A9",
   "primitiveId": "QH_RETURN",
   "rarity": "elite",
   "unlockRealmIdx": 6,
   "family": "intercept",
   "rootTrigger": "nativeProjectile",
   "cooldownTicks": 480,
   "hardLockTicks": 240,
   "maxChargesPerBattle": 3,
   "maxTargets": 1,
   "windowTicks": 120,
   "maxRangeWorld": 2.2,
   "observationType": "projectile.returnToCore",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "qihai_laozu",
   "nodeKey": "E30",
   "primitiveId": "QH_RETURN",
   "rarity": "elite",
   "unlockRealmIdx": 7,
   "family": "intercept",
   "rootTrigger": "nativeProjectile",
   "cooldownTicks": 480,
   "hardLockTicks": 240,
   "maxChargesPerBattle": 3,
   "maxTargets": 1,
   "windowTicks": 120,
   "maxRangeWorld": 2.2,
   "observationType": "projectile.returnToCore",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "qihai_laozu",
   "nodeKey": "E60",
   "primitiveId": "QH_RETURN",
   "rarity": "elite",
   "unlockRealmIdx": 7,
   "family": "intercept",
   "rootTrigger": "nativeProjectile",
   "cooldownTicks": 480,
   "hardLockTicks": 240,
   "maxChargesPerBattle": 3,
   "maxTargets": 1,
   "windowTicks": 120,
   "maxRangeWorld": 2.2,
   "observationType": "projectile.returnToCore",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "chu_du",
   "nodeKey": "G0",
   "primitiveId": "CD_ANCHOR",
   "rarity": "elite",
   "unlockRealmIdx": 0,
   "family": "anchor",
   "rootTrigger": "nativeHitTaken",
   "cooldownTicks": 1200,
   "hardLockTicks": 1200,
   "maxChargesPerBattle": 1,
   "maxTargets": 1,
   "windowTicks": 120,
   "maxRangeWorld": 2.2,
   "observationType": "anchor.holdLine",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "chu_du",
   "nodeKey": "G10",
   "primitiveId": "CD_ANCHOR",
   "rarity": "elite",
   "unlockRealmIdx": 4,
   "family": "anchor",
   "rootTrigger": "nativeHitTaken",
   "cooldownTicks": 1200,
   "hardLockTicks": 1200,
   "maxChargesPerBattle": 1,
   "maxTargets": 1,
   "windowTicks": 120,
   "maxRangeWorld": 2.2,
   "observationType": "anchor.holdLine",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "chu_du",
   "nodeKey": "G20",
   "primitiveId": "CD_ANCHOR",
   "rarity": "elite",
   "unlockRealmIdx": 4,
   "family": "anchor",
   "rootTrigger": "nativeHitTaken",
   "cooldownTicks": 1200,
   "hardLockTicks": 1200,
   "maxChargesPerBattle": 1,
   "maxTargets": 1,
   "windowTicks": 120,
   "maxRangeWorld": 2.6,
   "observationType": "anchor.holdLine",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "chu_du",
   "nodeKey": "G30",
   "primitiveId": "CD_ANCHOR",
   "rarity": "elite",
   "unlockRealmIdx": 4,
   "family": "anchor",
   "rootTrigger": "nativeHitTaken",
   "cooldownTicks": 1200,
   "hardLockTicks": 1200,
   "maxChargesPerBattle": 1,
   "maxTargets": 1,
   "windowTicks": 120,
   "maxRangeWorld": 2.2,
   "observationType": "anchor.holdLine",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "chu_du",
   "nodeKey": "A3",
   "primitiveId": "CD_ANCHOR",
   "rarity": "elite",
   "unlockRealmIdx": 6,
   "family": "anchor",
   "rootTrigger": "nativeHitTaken",
   "cooldownTicks": 1200,
   "hardLockTicks": 1200,
   "maxChargesPerBattle": 1,
   "maxTargets": 1,
   "windowTicks": 120,
   "maxRangeWorld": 2.2,
   "observationType": "anchor.holdLine",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "chu_du",
   "nodeKey": "A9",
   "primitiveId": "CD_ANCHOR",
   "rarity": "elite",
   "unlockRealmIdx": 6,
   "family": "anchor",
   "rootTrigger": "nativeHitTaken",
   "cooldownTicks": 1200,
   "hardLockTicks": 1200,
   "maxChargesPerBattle": 1,
   "maxTargets": 1,
   "windowTicks": 120,
   "maxRangeWorld": 2.2,
   "observationType": "anchor.holdLine",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "chu_du",
   "nodeKey": "E30",
   "primitiveId": "CD_ANCHOR",
   "rarity": "elite",
   "unlockRealmIdx": 7,
   "family": "anchor",
   "rootTrigger": "nativeHitTaken",
   "cooldownTicks": 1200,
   "hardLockTicks": 1200,
   "maxChargesPerBattle": 1,
   "maxTargets": 1,
   "windowTicks": 120,
   "maxRangeWorld": 2.2,
   "observationType": "anchor.holdLine",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "chu_du",
   "nodeKey": "E60",
   "primitiveId": "CD_ANCHOR",
   "rarity": "elite",
   "unlockRealmIdx": 7,
   "family": "anchor",
   "rootTrigger": "nativeHitTaken",
   "cooldownTicks": 1200,
   "hardLockTicks": 1200,
   "maxChargesPerBattle": 1,
   "maxTargets": 1,
   "windowTicks": 120,
   "maxRangeWorld": 2.2,
   "observationType": "anchor.holdLine",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "xing_su",
   "nodeKey": "G0",
   "primitiveId": "XS_GRID",
   "rarity": "venerable",
   "unlockRealmIdx": 2,
   "family": "gather",
   "rootTrigger": "nativeAttack",
   "cooldownTicks": 840,
   "hardLockTicks": 480,
   "maxChargesPerBattle": 2,
   "maxTargets": 3,
   "windowTicks": 120,
   "maxRangeWorld": 3.6,
   "observationType": "grid.relocate",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "xing_su",
   "nodeKey": "G10",
   "primitiveId": "XS_GRID",
   "rarity": "venerable",
   "unlockRealmIdx": 4,
   "family": "gather",
   "rootTrigger": "nativeAttack",
   "cooldownTicks": 840,
   "hardLockTicks": 480,
   "maxChargesPerBattle": 2,
   "maxTargets": 3,
   "windowTicks": 120,
   "maxRangeWorld": 3.6,
   "observationType": "grid.relocate",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "xing_su",
   "nodeKey": "G20",
   "primitiveId": "XS_GRID",
   "rarity": "venerable",
   "unlockRealmIdx": 4,
   "family": "gather",
   "rootTrigger": "nativeAttack",
   "cooldownTicks": 840,
   "hardLockTicks": 480,
   "maxChargesPerBattle": 2,
   "maxTargets": 3,
   "windowTicks": 120,
   "maxRangeWorld": 3.9,
   "observationType": "grid.relocate",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "xing_su",
   "nodeKey": "G30",
   "primitiveId": "XS_GRID",
   "rarity": "venerable",
   "unlockRealmIdx": 4,
   "family": "gather",
   "rootTrigger": "nativeAttack",
   "cooldownTicks": 768,
   "hardLockTicks": 480,
   "maxChargesPerBattle": 2,
   "maxTargets": 3,
   "windowTicks": 120,
   "maxRangeWorld": 3.6,
   "observationType": "grid.relocate",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "xing_su",
   "nodeKey": "A3",
   "primitiveId": "XS_GRID",
   "rarity": "venerable",
   "unlockRealmIdx": 6,
   "family": "gather",
   "rootTrigger": "nativeAttack",
   "cooldownTicks": 840,
   "hardLockTicks": 480,
   "maxChargesPerBattle": 2,
   "maxTargets": 3,
   "windowTicks": 120,
   "maxRangeWorld": 3.6,
   "observationType": "grid.relocate",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "xing_su",
   "nodeKey": "A9",
   "primitiveId": "XS_GRID",
   "rarity": "venerable",
   "unlockRealmIdx": 6,
   "family": "gather",
   "rootTrigger": "nativeAttack",
   "cooldownTicks": 840,
   "hardLockTicks": 480,
   "maxChargesPerBattle": 2,
   "maxTargets": 3,
   "windowTicks": 120,
   "maxRangeWorld": 3.6,
   "observationType": "grid.relocate",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "xing_su",
   "nodeKey": "E30",
   "primitiveId": "XS_GRID",
   "rarity": "venerable",
   "unlockRealmIdx": 7,
   "family": "gather",
   "rootTrigger": "nativeAttack",
   "cooldownTicks": 840,
   "hardLockTicks": 480,
   "maxChargesPerBattle": 2,
   "maxTargets": 3,
   "windowTicks": 120,
   "maxRangeWorld": 3.6,
   "observationType": "grid.relocate",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "xing_su",
   "nodeKey": "E60",
   "primitiveId": "XS_GRID",
   "rarity": "venerable",
   "unlockRealmIdx": 7,
   "family": "gather",
   "rootTrigger": "nativeAttack",
   "cooldownTicks": 840,
   "hardLockTicks": 480,
   "maxChargesPerBattle": 2,
   "maxTargets": 3,
   "windowTicks": 120,
   "maxRangeWorld": 3.6,
   "observationType": "grid.relocate",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "hong_lian",
   "nodeKey": "G0",
   "primitiveId": "HLT_REWIND",
   "rarity": "venerable",
   "unlockRealmIdx": 2,
   "family": "movement",
   "rootTrigger": "nativeProjectile",
   "cooldownTicks": 960,
   "hardLockTicks": 720,
   "maxChargesPerBattle": 2,
   "maxTargets": 1,
   "windowTicks": 144,
   "maxRangeWorld": 4.5,
   "observationType": "rewind.position",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "hong_lian",
   "nodeKey": "G10",
   "primitiveId": "HLT_REWIND",
   "rarity": "venerable",
   "unlockRealmIdx": 4,
   "family": "movement",
   "rootTrigger": "nativeProjectile",
   "cooldownTicks": 960,
   "hardLockTicks": 720,
   "maxChargesPerBattle": 2,
   "maxTargets": 1,
   "windowTicks": 144,
   "maxRangeWorld": 4.5,
   "observationType": "rewind.position",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "hong_lian",
   "nodeKey": "G20",
   "primitiveId": "HLT_REWIND",
   "rarity": "venerable",
   "unlockRealmIdx": 4,
   "family": "movement",
   "rootTrigger": "nativeProjectile",
   "cooldownTicks": 960,
   "hardLockTicks": 720,
   "maxChargesPerBattle": 2,
   "maxTargets": 1,
   "windowTicks": 144,
   "maxRangeWorld": 4.9,
   "observationType": "rewind.position",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "hong_lian",
   "nodeKey": "G30",
   "primitiveId": "HLT_REWIND",
   "rarity": "venerable",
   "unlockRealmIdx": 4,
   "family": "movement",
   "rootTrigger": "nativeProjectile",
   "cooldownTicks": 888,
   "hardLockTicks": 720,
   "maxChargesPerBattle": 2,
   "maxTargets": 1,
   "windowTicks": 144,
   "maxRangeWorld": 4.5,
   "observationType": "rewind.position",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "hong_lian",
   "nodeKey": "A3",
   "primitiveId": "HLT_REWIND",
   "rarity": "venerable",
   "unlockRealmIdx": 6,
   "family": "movement",
   "rootTrigger": "nativeProjectile",
   "cooldownTicks": 960,
   "hardLockTicks": 720,
   "maxChargesPerBattle": 2,
   "maxTargets": 1,
   "windowTicks": 144,
   "maxRangeWorld": 4.5,
   "observationType": "rewind.position",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "hong_lian",
   "nodeKey": "A9",
   "primitiveId": "HLT_REWIND",
   "rarity": "venerable",
   "unlockRealmIdx": 6,
   "family": "movement",
   "rootTrigger": "nativeProjectile",
   "cooldownTicks": 960,
   "hardLockTicks": 720,
   "maxChargesPerBattle": 2,
   "maxTargets": 1,
   "windowTicks": 144,
   "maxRangeWorld": 4.5,
   "observationType": "rewind.position",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "hong_lian",
   "nodeKey": "E30",
   "primitiveId": "HLT_REWIND",
   "rarity": "venerable",
   "unlockRealmIdx": 7,
   "family": "movement",
   "rootTrigger": "nativeProjectile",
   "cooldownTicks": 960,
   "hardLockTicks": 720,
   "maxChargesPerBattle": 2,
   "maxTargets": 1,
   "windowTicks": 144,
   "maxRangeWorld": 3.2,
   "observationType": "rewind.position",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "hong_lian",
   "nodeKey": "E60",
   "primitiveId": "HLT_REWIND",
   "rarity": "venerable",
   "unlockRealmIdx": 7,
   "family": "movement",
   "rootTrigger": "nativeProjectile",
   "cooldownTicks": 960,
   "hardLockTicks": 720,
   "maxChargesPerBattle": 2,
   "maxTargets": 1,
   "windowTicks": 144,
   "maxRangeWorld": 4.5,
   "observationType": "rewind.position",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "you_hun",
   "nodeKey": "G0",
   "primitiveId": "YH_CHAIN",
   "rarity": "venerable",
   "unlockRealmIdx": 2,
   "family": "conversion",
   "rootTrigger": "nativeAttack",
   "cooldownTicks": 600,
   "hardLockTicks": 480,
   "maxChargesPerBattle": 3,
   "maxTargets": 2,
   "windowTicks": 120,
   "maxRangeWorld": 2.4,
   "observationType": "hole.spill",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "you_hun",
   "nodeKey": "G10",
   "primitiveId": "YH_CHAIN",
   "rarity": "venerable",
   "unlockRealmIdx": 4,
   "family": "conversion",
   "rootTrigger": "nativeAttack",
   "cooldownTicks": 600,
   "hardLockTicks": 480,
   "maxChargesPerBattle": 3,
   "maxTargets": 2,
   "windowTicks": 120,
   "maxRangeWorld": 2.4,
   "observationType": "hole.spill",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "you_hun",
   "nodeKey": "G20",
   "primitiveId": "YH_CHAIN",
   "rarity": "venerable",
   "unlockRealmIdx": 4,
   "family": "conversion",
   "rootTrigger": "nativeAttack",
   "cooldownTicks": 600,
   "hardLockTicks": 480,
   "maxChargesPerBattle": 3,
   "maxTargets": 2,
   "windowTicks": 120,
   "maxRangeWorld": 2.7,
   "observationType": "hole.spill",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "you_hun",
   "nodeKey": "G30",
   "primitiveId": "YH_CHAIN",
   "rarity": "venerable",
   "unlockRealmIdx": 4,
   "family": "conversion",
   "rootTrigger": "nativeAttack",
   "cooldownTicks": 552,
   "hardLockTicks": 480,
   "maxChargesPerBattle": 3,
   "maxTargets": 2,
   "windowTicks": 120,
   "maxRangeWorld": 2.4,
   "observationType": "hole.spill",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "you_hun",
   "nodeKey": "A3",
   "primitiveId": "YH_CHAIN",
   "rarity": "venerable",
   "unlockRealmIdx": 6,
   "family": "conversion",
   "rootTrigger": "nativeAttack",
   "cooldownTicks": 600,
   "hardLockTicks": 480,
   "maxChargesPerBattle": 3,
   "maxTargets": 2,
   "windowTicks": 120,
   "maxRangeWorld": 2.4,
   "observationType": "hole.spill",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "you_hun",
   "nodeKey": "A9",
   "primitiveId": "YH_CHAIN",
   "rarity": "venerable",
   "unlockRealmIdx": 6,
   "family": "conversion",
   "rootTrigger": "nativeAttack",
   "cooldownTicks": 600,
   "hardLockTicks": 480,
   "maxChargesPerBattle": 3,
   "maxTargets": 2,
   "windowTicks": 120,
   "maxRangeWorld": 2.4,
   "observationType": "hole.spill",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "you_hun",
   "nodeKey": "E30",
   "primitiveId": "YH_CHAIN",
   "rarity": "venerable",
   "unlockRealmIdx": 7,
   "family": "conversion",
   "rootTrigger": "nativeAttack",
   "cooldownTicks": 600,
   "hardLockTicks": 480,
   "maxChargesPerBattle": 3,
   "maxTargets": 2,
   "windowTicks": 120,
   "maxRangeWorld": 2.4,
   "observationType": "hole.spill",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  },
  {
   "guardianId": "you_hun",
   "nodeKey": "E60",
   "primitiveId": "YH_CHAIN",
   "rarity": "venerable",
   "unlockRealmIdx": 7,
   "family": "conversion",
   "rootTrigger": "nativeAttack",
   "cooldownTicks": 600,
   "hardLockTicks": 480,
   "maxChargesPerBattle": 3,
   "maxTargets": 2,
   "windowTicks": 120,
   "maxRangeWorld": 2.4,
   "observationType": "hole.spill",
   "permanentMultiplierAdded": 0,
   "producesRoot": false,
   "energyRefund": 0
  }
 ],
 "nodeParameters": [
  {
   "kind": "base"
  },
  {
   "kind": "variant",
   "parameter": "aimBufferTicks",
   "from": 0,
   "to": 8,
   "unit": "tick",
   "coupledParameters": {}
  },
  {
   "kind": "variant",
   "parameter": "maxRangeWorld",
   "from": 2.4,
   "to": 2.7,
   "unit": "worldUnit",
   "coupledParameters": {
    "ifDistanceOverWorld": 2.4,
    "selfPlantTicks": 36
   }
  },
  {
   "kind": "variant",
   "parameter": "cooldownTicks",
   "from": 360,
   "to": 312,
   "unit": "tick",
   "coupledParameters": {}
  },
  {
   "kind": "variant",
   "parameter": "landingSide",
   "from": "contact",
   "to": "behindContact",
   "unit": "enum",
   "coupledParameters": {
    "offsetWorld": 0.45
   }
  },
  {
   "kind": "variant",
   "parameter": "laneHalfWidthWorld",
   "from": 0.38,
   "to": 0.5,
   "unit": "worldUnit",
   "coupledParameters": {}
  },
  {
   "kind": "variant",
   "parameter": "aimBufferTicks",
   "from": 0,
   "to": 16,
   "unit": "tick",
   "coupledParameters": {}
  },
  {
   "kind": "variant",
   "parameter": "landingSide",
   "from": "contact",
   "to": "nearMuzzle",
   "unit": "enum",
   "coupledParameters": {
    "offsetWorld": 0.5
   }
  },
  {
   "kind": "base"
  },
  {
   "kind": "variant",
   "parameter": "inputGraceTicks",
   "from": 0,
   "to": 8,
   "unit": "tick",
   "coupledParameters": {}
  },
  {
   "kind": "variant",
   "parameter": "maxRangeWorld",
   "from": 5,
   "to": 5.5,
   "unit": "worldUnit",
   "coupledParameters": {
    "ifDistanceOverWorld": 5,
    "selfPauseTicks": 24
   }
  },
  {
   "kind": "variant",
   "parameter": "cooldownTicks",
   "from": 600,
   "to": 552,
   "unit": "tick",
   "coupledParameters": {}
  },
  {
   "kind": "variant",
   "parameter": "receiverSelector",
   "from": "nearestPending",
   "to": "focusAdjacent",
   "unit": "enum",
   "coupledParameters": {
    "receiverToFocusMaxWorld": 1.8
   }
  },
  {
   "kind": "variant",
   "parameter": "aimConeDegrees",
   "from": 90,
   "to": 120,
   "unit": "degree",
   "coupledParameters": {}
  },
  {
   "kind": "variant",
   "parameter": "maxRangeWorld",
   "from": 5,
   "to": 4,
   "unit": "worldUnit",
   "coupledParameters": {
    "advanceTicks": 30
   }
  },
  {
   "kind": "variant",
   "parameter": "receiverSelector",
   "from": "nearestPending",
   "to": "rearHalfPlane",
   "unit": "enum",
   "coupledParameters": {}
  },
  {
   "kind": "base"
  },
  {
   "kind": "variant",
   "parameter": "orderBufferTicks",
   "from": 0,
   "to": 10,
   "unit": "tick",
   "coupledParameters": {}
  },
  {
   "kind": "variant",
   "parameter": "maxRangeWorld",
   "from": 4,
   "to": 4.4,
   "unit": "worldUnit",
   "coupledParameters": {
    "ifDistanceOverWorld": 4,
    "pullWorld": 1
   }
  },
  {
   "kind": "variant",
   "parameter": "pullWorld",
   "from": 1.2,
   "to": 1.5,
   "unit": "worldUnit",
   "coupledParameters": {
    "maxReviveProgressGrant": 42
   }
  },
  {
   "kind": "variant",
   "parameter": "landingSide",
   "from": "towardPlayer",
   "to": "playerLeft",
   "unit": "enum",
   "coupledParameters": {
    "perpendicularOffsetWorld": 0.55
   }
  },
  {
   "kind": "variant",
   "parameter": "landingSide",
   "from": "towardPlayer",
   "to": "playerRight",
   "unit": "enum",
   "coupledParameters": {
    "perpendicularOffsetWorld": 0.55
   }
  },
  {
   "kind": "variant",
   "parameter": "orderBufferTicks",
   "from": 0,
   "to": 18,
   "unit": "tick",
   "coupledParameters": {}
  },
  {
   "kind": "variant",
   "parameter": "pullWorld",
   "from": 1.2,
   "to": 0.7,
   "unit": "worldUnit",
   "coupledParameters": {}
  },
  {
   "kind": "base"
  },
  {
   "kind": "variant",
   "parameter": "aimSnapWorld",
   "from": 0.18,
   "to": 0.28,
   "unit": "worldUnit",
   "coupledParameters": {}
  },
  {
   "kind": "variant",
   "parameter": "maxRangeWorld",
   "from": 4.5,
   "to": 4.9,
   "unit": "worldUnit",
   "coupledParameters": {
    "ifDistanceOverWorld": 4.5,
    "anchorMaxTicks": 72
   }
  },
  {
   "kind": "variant",
   "parameter": "cooldownTicks",
   "from": 480,
   "to": 432,
   "unit": "tick",
   "coupledParameters": {}
  },
  {
   "kind": "variant",
   "parameter": "aimOffsetMode",
   "from": "fixed",
   "to": "alongTangent",
   "unit": "enum",
   "coupledParameters": {
    "aimOffsetWorld": 0.5
   }
  },
  {
   "kind": "variant",
   "parameter": "aimOffsetMode",
   "from": "fixed",
   "to": "towardRetreat",
   "unit": "enum",
   "coupledParameters": {
    "aimOffsetWorld": 0.6
   }
  },
  {
   "kind": "variant",
   "parameter": "aimSnapWorld",
   "from": 0.18,
   "to": 0.34,
   "unit": "worldUnit",
   "coupledParameters": {
    "maxRangeWorld": 3.8
   }
  },
  {
   "kind": "variant",
   "parameter": "aimOffsetMode",
   "from": "fixed",
   "to": "stationaryHold",
   "unit": "enum",
   "coupledParameters": {
    "reaims": 1,
    "reaimCostTicks": 12
   }
  },
  {
   "kind": "base"
  },
  {
   "kind": "variant",
   "parameter": "aimBufferTicks",
   "from": 0,
   "to": 8,
   "unit": "tick",
   "coupledParameters": {}
  },
  {
   "kind": "variant",
   "parameter": "maxRangeWorld",
   "from": 1.8,
   "to": 2.1,
   "unit": "worldUnit",
   "coupledParameters": {
    "ifDistanceOverWorld": 1.8,
    "pauseTicks": 36
   }
  },
  {
   "kind": "variant",
   "parameter": "cooldownTicks",
   "from": 480,
   "to": 432,
   "unit": "tick",
   "coupledParameters": {}
  },
  {
   "kind": "variant",
   "parameter": "frostOffset",
   "from": "onDash",
   "to": "leftRail",
   "unit": "enum",
   "coupledParameters": {
    "perpendicularOffsetWorld": 0.45
   }
  },
  {
   "kind": "variant",
   "parameter": "frostOffset",
   "from": "onDash",
   "to": "rightRail",
   "unit": "enum",
   "coupledParameters": {
    "perpendicularOffsetWorld": 0.45
   }
  },
  {
   "kind": "variant",
   "parameter": "railHalfWidthWorld",
   "from": 0.3,
   "to": 0.44,
   "unit": "worldUnit",
   "coupledParameters": {}
  },
  {
   "kind": "variant",
   "parameter": "pauseTicks",
   "from": 48,
   "to": 60,
   "unit": "tick",
   "coupledParameters": {
    "maxRangeWorld": 1.3
   }
  },
  {
   "kind": "base"
  },
  {
   "kind": "variant",
   "parameter": "orderBufferTicks",
   "from": 0,
   "to": 12,
   "unit": "tick",
   "coupledParameters": {}
  },
  {
   "kind": "variant",
   "parameter": "maxRangeWorld",
   "from": 5,
   "to": 5.4,
   "unit": "worldUnit",
   "coupledParameters": {
    "ifDistanceOverWorld": 5,
    "stationaryTicks": 12
   }
  },
  {
   "kind": "variant",
   "parameter": "cooldownTicks",
   "from": 960,
   "to": 888,
   "unit": "tick",
   "coupledParameters": {}
  },
  {
   "kind": "variant",
   "parameter": "sourceFilter",
   "from": "focusRay",
   "to": "leftCast",
   "unit": "enum",
   "coupledParameters": {}
  },
  {
   "kind": "variant",
   "parameter": "sourceFilter",
   "from": "focusRay",
   "to": "rightCast",
   "unit": "enum",
   "coupledParameters": {}
  },
  {
   "kind": "variant",
   "parameter": "orderBufferTicks",
   "from": 0,
   "to": 20,
   "unit": "tick",
   "coupledParameters": {}
  },
  {
   "kind": "variant",
   "parameter": "nearCastMaxRemainingTicks",
   "from": 48,
   "to": 60,
   "unit": "tick",
   "coupledParameters": {
    "ifDistanceAtMostWorld": 2.3,
    "normalMaxRemainingTicks": 48
   }
  },
  {
   "kind": "base"
  },
  {
   "kind": "variant",
   "parameter": "aimSnapWorld",
   "from": 0.2,
   "to": 0.32,
   "unit": "worldUnit",
   "coupledParameters": {}
  },
  {
   "kind": "variant",
   "parameter": "maxRangeWorld",
   "from": 3.2,
   "to": 3.5,
   "unit": "worldUnit",
   "coupledParameters": {
    "ifDistanceOverWorld": 3.2,
    "pullWorld": 1
   }
  },
  {
   "kind": "variant",
   "parameter": "cooldownTicks",
   "from": 600,
   "to": 552,
   "unit": "tick",
   "coupledParameters": {}
  },
  {
   "kind": "variant",
   "parameter": "anchorMode",
   "from": "focusCenter",
   "to": "forwardWedge",
   "unit": "enum",
   "coupledParameters": {
    "anchorOffsetWorld": 0.8
   }
  },
  {
   "kind": "variant",
   "parameter": "anchorMode",
   "from": "focusCenter",
   "to": "rearRelease",
   "unit": "enum",
   "coupledParameters": {
    "anchorOffsetWorld": 0.6,
    "exemptNearest": 1,
    "maxTargets": 3
   }
  },
  {
   "kind": "variant",
   "parameter": "aimSnapWorld",
   "from": 0.2,
   "to": 0.4,
   "unit": "worldUnit",
   "coupledParameters": {}
  },
  {
   "kind": "variant",
   "parameter": "pullWorld",
   "from": 1.2,
   "to": 0.8,
   "unit": "worldUnit",
   "coupledParameters": {}
  },
  {
   "kind": "base"
  },
  {
   "kind": "variant",
   "parameter": "lineHalfWidthWorld",
   "from": 0.3,
   "to": 0.38,
   "unit": "worldUnit",
   "coupledParameters": {}
  },
  {
   "kind": "variant",
   "parameter": "maxRangeWorld",
   "from": 2.4,
   "to": 2.7,
   "unit": "worldUnit",
   "coupledParameters": {
    "ifDistanceOverWorld": 2.4,
    "minWallDurability": 2
   }
  },
  {
   "kind": "variant",
   "parameter": "cooldownTicks",
   "from": 600,
   "to": 552,
   "unit": "tick",
   "coupledParameters": {}
  },
  {
   "kind": "variant",
   "parameter": "wallSelector",
   "from": "incomingRay",
   "to": "leftWall",
   "unit": "enum",
   "coupledParameters": {}
  },
  {
   "kind": "variant",
   "parameter": "wallSelector",
   "from": "incomingRay",
   "to": "rightWall",
   "unit": "enum",
   "coupledParameters": {}
  },
  {
   "kind": "variant",
   "parameter": "orderBufferTicks",
   "from": 0,
   "to": 16,
   "unit": "tick",
   "coupledParameters": {}
  },
  {
   "kind": "variant",
   "parameter": "wallSelector",
   "from": "incomingRay",
   "to": "frontAnchor",
   "unit": "enum",
   "coupledParameters": {
    "testAnchorOffsetWorld": 0.6,
    "requiresActualHit": true
   }
  },
  {
   "kind": "base"
  },
  {
   "kind": "variant",
   "parameter": "aimBufferTicks",
   "from": 0,
   "to": 8,
   "unit": "tick",
   "coupledParameters": {}
  },
  {
   "kind": "variant",
   "parameter": "maxRangeWorld",
   "from": 2.8,
   "to": 3.2,
   "unit": "worldUnit",
   "coupledParameters": {
    "ifDistanceOverWorld": 2.8,
    "pushWorld": 0.8
   }
  },
  {
   "kind": "variant",
   "parameter": "cooldownTicks",
   "from": 600,
   "to": 552,
   "unit": "tick",
   "coupledParameters": {}
  },
  {
   "kind": "variant",
   "parameter": "pushVector",
   "from": "awayFromLane",
   "to": "leftOfLane",
   "unit": "enum",
   "coupledParameters": {}
  },
  {
   "kind": "variant",
   "parameter": "pushVector",
   "from": "awayFromLane",
   "to": "rightOfLane",
   "unit": "enum",
   "coupledParameters": {}
  },
  {
   "kind": "variant",
   "parameter": "pushWorld",
   "from": 1,
   "to": 1.3,
   "unit": "worldUnit",
   "coupledParameters": {
    "maxRangeWorld": 2.2
   }
  },
  {
   "kind": "variant",
   "parameter": "pushWorld",
   "from": 1,
   "to": 0.6,
   "unit": "worldUnit",
   "coupledParameters": {}
  },
  {
   "kind": "base"
  },
  {
   "kind": "variant",
   "parameter": "orderBufferTicks",
   "from": 0,
   "to": 8,
   "unit": "tick",
   "coupledParameters": {}
  },
  {
   "kind": "variant",
   "parameter": "maxRangeWorld",
   "from": 3,
   "to": 3.4,
   "unit": "worldUnit",
   "coupledParameters": {
    "ifDistanceOverWorld": 3,
    "recipientStationaryTicks": 12
   }
  },
  {
   "kind": "variant",
   "parameter": "cooldownTicks",
   "from": 600,
   "to": 528,
   "unit": "tick",
   "coupledParameters": {}
  },
  {
   "kind": "variant",
   "parameter": "receiverFilter",
   "from": "frontAlly",
   "to": "behindPlayer",
   "unit": "enum",
   "coupledParameters": {}
  },
  {
   "kind": "variant",
   "parameter": "receiverFilter",
   "from": "frontAlly",
   "to": "aimSide",
   "unit": "enum",
   "coupledParameters": {}
  },
  {
   "kind": "variant",
   "parameter": "orderBufferTicks",
   "from": 0,
   "to": 18,
   "unit": "tick",
   "coupledParameters": {}
  },
  {
   "kind": "variant",
   "parameter": "receiverFilter",
   "from": "frontAlly",
   "to": "nearestCastTarget",
   "unit": "enum",
   "coupledParameters": {
    "receiverToCastMaxWorld": 2.8
   }
  },
  {
   "kind": "base"
  },
  {
   "kind": "variant",
   "parameter": "orderBufferTicks",
   "from": 0,
   "to": 8,
   "unit": "tick",
   "coupledParameters": {}
  },
  {
   "kind": "variant",
   "parameter": "maxRangeWorld",
   "from": 2.2,
   "to": 2.5,
   "unit": "worldUnit",
   "coupledParameters": {}
  },
  {
   "kind": "variant",
   "parameter": "cooldownTicks",
   "from": 480,
   "to": 432,
   "unit": "tick",
   "coupledParameters": {}
  },
  {
   "kind": "variant",
   "parameter": "returnVia",
   "from": "straight",
   "to": "playerWaypoint",
   "unit": "enum",
   "coupledParameters": {
    "viaPlayerWaypoints": 1
   }
  },
  {
   "kind": "variant",
   "parameter": "returnVia",
   "from": "straight",
   "to": "nearPillar",
   "unit": "enum",
   "coupledParameters": {
    "maxWaypointDeviationWorld": 0.6
   }
  },
  {
   "kind": "variant",
   "parameter": "orderBufferTicks",
   "from": 0,
   "to": 14,
   "unit": "tick",
   "coupledParameters": {}
  },
  {
   "kind": "variant",
   "parameter": "returnVia",
   "from": "straight",
   "to": "reverseSource",
   "unit": "enum",
   "coupledParameters": {
    "reverseStepWorld": 0.5
   }
  },
  {
   "kind": "base"
  },
  {
   "kind": "variant",
   "parameter": "orderBufferTicks",
   "from": 0,
   "to": 10,
   "unit": "tick",
   "coupledParameters": {}
  },
  {
   "kind": "variant",
   "parameter": "maxRangeWorld",
   "from": 2.2,
   "to": 2.6,
   "unit": "worldUnit",
   "coupledParameters": {
    "ifDistanceOverWorld": 2.2,
    "stanceWarmupTicks": 24
   }
  },
  {
   "kind": "variant",
   "parameter": "stanceWarmupTicks",
   "from": 18,
   "to": 12,
   "unit": "tick",
   "coupledParameters": {}
  },
  {
   "kind": "variant",
   "parameter": "exitRoute",
   "from": "stay",
   "to": "backstep",
   "unit": "enum",
   "coupledParameters": {
    "exitDistanceWorld": 0.6
   }
  },
  {
   "kind": "variant",
   "parameter": "exitRoute",
   "from": "stay",
   "to": "sideStep",
   "unit": "enum",
   "coupledParameters": {
    "exitDistanceWorld": 0.6
   }
  },
  {
   "kind": "variant",
   "parameter": "orderBufferTicks",
   "from": 0,
   "to": 20,
   "unit": "tick",
   "coupledParameters": {}
  },
  {
   "kind": "variant",
   "parameter": "holdTicks",
   "from": 120,
   "to": 96,
   "unit": "tick",
   "coupledParameters": {}
  },
  {
   "kind": "base"
  },
  {
   "kind": "variant",
   "parameter": "aimSnapWorld",
   "from": 0.2,
   "to": 0.3,
   "unit": "worldUnit",
   "coupledParameters": {}
  },
  {
   "kind": "variant",
   "parameter": "maxRangeWorld",
   "from": 3.6,
   "to": 3.9,
   "unit": "worldUnit",
   "coupledParameters": {
    "ifDistanceOverWorld": 3.6,
    "gridStepWorld": 0.9
   }
  },
  {
   "kind": "variant",
   "parameter": "cooldownTicks",
   "from": 840,
   "to": 768,
   "unit": "tick",
   "coupledParameters": {}
  },
  {
   "kind": "variant",
   "parameter": "gridShape",
   "from": "same",
   "to": "singleFile",
   "unit": "enum",
   "coupledParameters": {
    "gridCellSpacingWorld": 0.6
   }
  },
  {
   "kind": "variant",
   "parameter": "gridShape",
   "from": "same",
   "to": "crossLane",
   "unit": "enum",
   "coupledParameters": {
    "rotationDegrees": 90
   }
  },
  {
   "kind": "variant",
   "parameter": "gridStepWorld",
   "from": 1.2,
   "to": 1.5,
   "unit": "worldUnit",
   "coupledParameters": {
    "stationaryTicks": 18
   }
  },
  {
   "kind": "variant",
   "parameter": "gridShape",
   "from": "same",
   "to": "offsetPair",
   "unit": "enum",
   "coupledParameters": {
    "outerCellDisplacementWorld": 0.8
   }
  },
  {
   "kind": "base"
  },
  {
   "kind": "variant",
   "parameter": "aimSnapWorld",
   "from": 0.18,
   "to": 0.3,
   "unit": "worldUnit",
   "coupledParameters": {}
  },
  {
   "kind": "variant",
   "parameter": "maxRangeWorld",
   "from": 4.5,
   "to": 4.9,
   "unit": "worldUnit",
   "coupledParameters": {
    "ifDistanceOverWorld": 4.5,
    "footprintMemoryTicks": 96
   }
  },
  {
   "kind": "variant",
   "parameter": "cooldownTicks",
   "from": 960,
   "to": 888,
   "unit": "tick",
   "coupledParameters": {}
  },
  {
   "kind": "variant",
   "parameter": "footprintChoice",
   "from": "mark",
   "to": "midpoint",
   "unit": "enum",
   "coupledParameters": {
    "returnFraction": 0.5
   }
  },
  {
   "kind": "variant",
   "parameter": "footprintChoice",
   "from": "mark",
   "to": "threeQuarter",
   "unit": "enum",
   "coupledParameters": {
    "returnFraction": 0.75
   }
  },
  {
   "kind": "variant",
   "parameter": "footprintMemoryTicks",
   "from": 144,
   "to": 168,
   "unit": "tick",
   "coupledParameters": {
    "maxRangeWorld": 3.2
   }
  },
  {
   "kind": "variant",
   "parameter": "footprintChoice",
   "from": "mark",
   "to": "quarter",
   "unit": "enum",
   "coupledParameters": {
    "returnFraction": 0.25
   }
  },
  {
   "kind": "base"
  },
  {
   "kind": "variant",
   "parameter": "aimBufferTicks",
   "from": 0,
   "to": 8,
   "unit": "tick",
   "coupledParameters": {}
  },
  {
   "kind": "variant",
   "parameter": "maxRangeWorld",
   "from": 2.4,
   "to": 2.7,
   "unit": "worldUnit",
   "coupledParameters": {
    "ifDistanceOverWorld": 2.4,
    "ceilingOfOriginalPacket": 0.2
   }
  },
  {
   "kind": "variant",
   "parameter": "cooldownTicks",
   "from": 600,
   "to": 552,
   "unit": "tick",
   "coupledParameters": {}
  },
  {
   "kind": "variant",
   "parameter": "spillSide",
   "from": "nearest",
   "to": "onAttackAxis",
   "unit": "enum",
   "coupledParameters": {
    "coneFullAngleDegrees": 60
   }
  },
  {
   "kind": "variant",
   "parameter": "spillSide",
   "from": "nearest",
   "to": "leftCluster",
   "unit": "enum",
   "coupledParameters": {}
  },
  {
   "kind": "variant",
   "parameter": "searchHalfAngleDegrees",
   "from": 180,
   "to": 45,
   "unit": "degree",
   "coupledParameters": {}
  },
  {
   "kind": "variant",
   "parameter": "spillSide",
   "from": "nearest",
   "to": "behindAim",
   "unit": "enum",
   "coupledParameters": {
    "maxHops": 1
   }
  }
 ],
 "forms": [
  {
   "weaponFormId": "sword",
   "combatFormId": "flying_sword",
   "moveTableKey": "御剑",
   "arenaForm": "御剑",
   "styles": {
    "A": {
     "arenaStance": "甲",
     "name": "照水",
     "parts": [
      {
       "beat": 3,
       "kind": "去"
      },
      {
       "beat": 9,
       "kind": "回"
      }
     ]
    },
    "B": {
     "arenaStance": "乙",
     "name": "迟归",
     "parts": [
      {
       "beat": 3,
       "kind": "去"
      },
      {
       "beat": 16,
       "kind": "回"
      }
     ]
    }
   }
  },
  {
   "weaponFormId": "blade",
   "combatFormId": "heavy_melee",
   "moveTableKey": "斩岳",
   "arenaForm": "斩岳",
   "styles": {
    "A": {
     "arenaStance": "甲",
     "name": "分潮",
     "parts": [
      {
       "beat": 4,
       "kind": "扫"
      },
      {
       "beat": 12,
       "kind": "劈"
      }
     ]
    },
    "B": {
     "arenaStance": "乙",
     "name": "听山",
     "parts": [
      {
       "beat": 15,
       "kind": "劈"
      }
     ]
    }
   }
  },
  {
   "weaponFormId": "thunder",
   "combatFormId": "thunder_cast",
   "moveTableKey": "引雷",
   "arenaForm": "引雷",
   "styles": {
    "A": {
     "arenaStance": "甲",
     "name": "响雷",
     "parts": [
      {
       "beat": 2,
       "kind": "霆"
      },
      {
       "beat": 7,
       "kind": "余"
      }
     ]
    },
    "B": {
     "arenaStance": "乙",
     "name": "留云",
     "parts": [
      {
       "beat": 6,
       "kind": "霆"
      },
      {
       "beat": 11,
       "kind": "余"
      },
      {
       "beat": 16,
       "kind": "余"
      }
     ]
    }
   }
  },
  {
   "weaponFormId": "gu",
   "combatFormId": "venom_aura",
   "moveTableKey": "千蛊",
   "arenaForm": "千蛊",
   "styles": {
    "A": {
     "arenaStance": "甲",
     "name": "行雾",
     "parts": [
      {
       "beat": 2,
       "kind": "蛊"
      },
      {
       "beat": 7,
       "kind": "蛊"
      },
      {
       "beat": 12,
       "kind": "蛊"
      },
      {
       "beat": 17,
       "kind": "爆"
      }
     ]
    },
    "B": {
     "arenaStance": "乙",
     "name": "抱丹",
     "parts": [
      {
       "beat": 4,
       "kind": "蛊"
      },
      {
       "beat": 10,
       "kind": "蛊"
      },
      {
       "beat": 16,
       "kind": "爆"
      }
     ]
    }
   }
  },
  {
   "weaponFormId": "star",
   "combatFormId": "orbit_array",
   "moveTableKey": "星轨",
   "arenaForm": "周天",
   "styles": {
    "A": {
     "arenaStance": "甲",
     "name": "绕身",
     "parts": [
      {
       "beat": 1,
       "kind": "环"
      },
      {
       "beat": 6,
       "kind": "环"
      },
      {
       "beat": 11,
       "kind": "环"
      },
      {
       "beat": 16,
       "kind": "束"
      }
     ]
    },
    "B": {
     "arenaStance": "乙",
     "name": "合曜",
     "parts": [
      {
       "beat": 4,
       "kind": "环"
      },
      {
       "beat": 9,
       "kind": "环"
      },
      {
       "beat": 14,
       "kind": "环"
      },
      {
       "beat": 19,
       "kind": "束"
      }
     ]
    }
   }
  }
 ],
 "kits": [
  {
   "signature": {
    "weaponFormId": "star",
    "stance": "A"
   },
   "kitId": "K1",
   "guardianIds": [
    "wu_yong",
    "feng_jiuge"
   ],
   "gateId": "K1",
   "anyOfPrecedingPrimitives": [
    "WY_GATHER"
   ],
   "authoritativeStateKey": "lastGatherImpact"
  },
  {
   "signature": {
    "weaponFormId": "thunder",
    "stance": "A"
   },
   "kitId": "K2",
   "guardianIds": [
    "dongfang_changfan",
    "zi_shan"
   ],
   "gateId": "K2",
   "anyOfPrecedingPrimitives": [
    "DF_ORB",
    "ZS_INTERRUPT"
   ],
   "authoritativeStateKey": "lastOrbOrInterrupt"
  },
  {
   "signature": {
    "weaponFormId": "blade",
    "stance": "B"
   },
   "kitId": "K3",
   "guardianIds": [
    "bo_qing",
    "hei_loulan"
   ],
   "gateId": "K3",
   "anyOfPrecedingPrimitives": [
    "BQ_FRACTURE",
    "HL_BREACH"
   ],
   "authoritativeStateKey": "currentBreach"
  },
  {
   "signature": {
    "weaponFormId": "blade",
    "stance": "A"
   },
   "kitId": "K4",
   "guardianIds": [
    "chu_du",
    "chen_yi"
   ],
   "gateId": "K4",
   "anyOfPrecedingPrimitives": [
    "CD_ANCHOR",
    "CY_LANTERN"
   ],
   "authoritativeStateKey": "currentAnchorOrLantern"
  },
  {
   "signature": {
    "weaponFormId": "gu",
    "stance": "B"
   },
   "kitId": "K5",
   "guardianIds": [
    "bai_ningbing",
    "lu_weiyin"
   ],
   "gateId": "K5",
   "anyOfPrecedingPrimitives": [
    "LW_WALL",
    "BN_FROST"
   ],
   "authoritativeStateKey": "currentShelter"
  },
  {
   "signature": {
    "weaponFormId": "sword",
    "stance": "B"
   },
   "kitId": "K6",
   "guardianIds": [
    "qihai_laozu",
    "long_gong"
   ],
   "gateId": "K6",
   "anyOfPrecedingPrimitives": [
    "QH_RETURN",
    "LG_INTERCEPT"
   ],
   "authoritativeStateKey": "lastInterceptOrCoreHit"
  }
 ],
 "cells": [
  {
   "synergyId": "SY_SWORD_K1",
   "weaponFormId": "sword",
   "kitId": "K1",
   "gateId": "K1",
   "classification": "neutral",
   "preferredStance": "either",
   "allowedPartsByStance": {
    "A": [
     "回"
    ],
    "B": [
     "回"
    ]
   },
   "triggerRootFamily": "nativeAttack",
   "consumeTicketFamily": "synergy",
   "windowTicks": 96,
   "maxProcsPerWave": 1,
   "maxProcsPerBattle": 2,
   "maxTargets": 1,
   "hardLockTicks": 360,
   "observationType": "synergy.sword.k1",
   "generatesRoot": false,
   "energyRefund": 0,
   "permanentMultiplierAdded": 0,
   "outputOrigin": "derived",
   "terminal": true,
   "op": {
    "op": "routeExistingPacket",
    "shareBps": [
     4000
    ],
    "delayTicks": [
     0
    ],
    "keepAtDonorBps": 6000,
    "selection": "otherGathered",
    "geometry": {
     "kind": "lane",
     "maxRangeU": 4,
     "widthOrRadiusU": 0.65
    },
    "maxScheduledPackets": 1
   }
  },
  {
   "synergyId": "SY_SWORD_K2",
   "weaponFormId": "sword",
   "kitId": "K2",
   "gateId": "K2",
   "classification": "neutral",
   "preferredStance": "either",
   "allowedPartsByStance": {
    "A": [
     "去"
    ],
    "B": [
     "回"
    ]
   },
   "triggerRootFamily": "nativeAttack",
   "consumeTicketFamily": "synergy",
   "windowTicks": 96,
   "maxProcsPerWave": 1,
   "maxProcsPerBattle": 2,
   "maxTargets": 1,
   "hardLockTicks": 360,
   "observationType": "synergy.sword.k2",
   "generatesRoot": false,
   "energyRefund": 0,
   "permanentMultiplierAdded": 0,
   "outputOrigin": "derived",
   "terminal": true,
   "op": {
    "op": "routeExistingPacket",
    "shareBps": [
     5000
    ],
    "delayTicks": [
     0
    ],
    "keepAtDonorBps": 5000,
    "selection": "interruptibleSourceOrPart",
    "geometry": {
     "kind": "lane",
     "maxRangeU": 6,
     "widthOrRadiusU": 0.65
    },
    "maxScheduledPackets": 1
   }
  },
  {
   "synergyId": "SY_SWORD_K3",
   "weaponFormId": "sword",
   "kitId": "K3",
   "gateId": "K3",
   "classification": "neutral",
   "preferredStance": "either",
   "allowedPartsByStance": {
    "A": [
     "回"
    ],
    "B": [
     "回"
    ]
   },
   "triggerRootFamily": "nativeAttack",
   "consumeTicketFamily": "synergy",
   "windowTicks": 84,
   "maxProcsPerWave": 1,
   "maxProcsPerBattle": 2,
   "maxTargets": 1,
   "hardLockTicks": 360,
   "observationType": "synergy.sword.k3",
   "generatesRoot": false,
   "energyRefund": 0,
   "permanentMultiplierAdded": 0,
   "outputOrigin": "derived",
   "terminal": true,
   "op": {
    "op": "routeExistingPacket",
    "shareBps": [
     5500
    ],
    "delayTicks": [
     0
    ],
    "keepAtDonorBps": 4500,
    "selection": "sameHostOpenHurtbox",
    "geometry": {
     "kind": "hurtbox",
     "maxRangeU": 0.85,
     "widthOrRadiusU": 0.65
    },
    "maxScheduledPackets": 1
   }
  },
  {
   "synergyId": "SY_SWORD_K4",
   "weaponFormId": "sword",
   "kitId": "K4",
   "gateId": "K4",
   "classification": "neutral",
   "preferredStance": "either",
   "allowedPartsByStance": {
    "A": [
     "回"
    ],
    "B": [
     "回"
    ]
   },
   "triggerRootFamily": "nativeAttack",
   "consumeTicketFamily": "synergy",
   "windowTicks": 108,
   "maxProcsPerWave": 1,
   "maxProcsPerBattle": 2,
   "maxTargets": 1,
   "hardLockTicks": 360,
   "observationType": "synergy.sword.k4",
   "generatesRoot": false,
   "energyRefund": 0,
   "permanentMultiplierAdded": 0,
   "outputOrigin": "derived",
   "terminal": true,
   "op": {
    "op": "routeExistingPacket",
    "shareBps": [
     5500
    ],
    "delayTicks": [
     0
    ],
    "keepAtDonorBps": 4500,
    "selection": "rescueLineThreat",
    "geometry": {
     "kind": "lane",
     "maxRangeU": 5,
     "widthOrRadiusU": 0.8
    },
    "maxScheduledPackets": 1
   }
  },
  {
   "synergyId": "SY_SWORD_K5",
   "weaponFormId": "sword",
   "kitId": "K5",
   "gateId": "K5",
   "classification": "negative",
   "preferredStance": "either",
   "allowedPartsByStance": {
    "A": [
     "回"
    ],
    "B": [
     "回"
    ]
   },
   "triggerRootFamily": "nativeAttack",
   "consumeTicketFamily": "synergy",
   "windowTicks": 72,
   "maxProcsPerWave": 1,
   "maxProcsPerBattle": 2,
   "maxTargets": 1,
   "hardLockTicks": 360,
   "observationType": "synergy.sword.k5",
   "generatesRoot": false,
   "energyRefund": 0,
   "permanentMultiplierAdded": 0,
   "outputOrigin": "derived",
   "terminal": true,
   "op": {
    "op": "routeExistingPacket",
    "shareBps": [
     4000
    ],
    "delayTicks": [
     6
    ],
    "keepAtDonorBps": 6000,
    "selection": "shelterEdgeEnemy",
    "geometry": {
     "kind": "lane",
     "maxRangeU": 3,
     "widthOrRadiusU": 0.65
    },
    "maxScheduledPackets": 1
   }
  },
  {
   "synergyId": "SY_SWORD_K6",
   "weaponFormId": "sword",
   "kitId": "K6",
   "gateId": "K6",
   "classification": "core",
   "preferredStance": "B",
   "allowedPartsByStance": {
    "A": [
     "回"
    ],
    "B": [
     "回"
    ]
   },
   "triggerRootFamily": "nativeAttack",
   "consumeTicketFamily": "synergy",
   "windowTicks": 120,
   "maxProcsPerWave": 2,
   "maxProcsPerBattle": 3,
   "maxTargets": 1,
   "hardLockTicks": 360,
   "observationType": "synergy.sword.k6",
   "generatesRoot": false,
   "energyRefund": 0,
   "permanentMultiplierAdded": 0,
   "outputOrigin": "derived",
   "terminal": true,
   "op": {
    "op": "routeExistingPacket",
    "shareBps": [
     7500
    ],
    "delayTicks": [
     0
    ],
    "keepAtDonorBps": 2500,
    "selection": "returnedCore",
    "geometry": {
     "kind": "returnLane",
     "maxRangeU": 6,
     "widthOrRadiusU": 0.65
    },
    "maxScheduledPackets": 1
   }
  },
  {
   "synergyId": "SY_BLADE_K1",
   "weaponFormId": "blade",
   "kitId": "K1",
   "gateId": "K1",
   "classification": "neutral",
   "preferredStance": "A",
   "allowedPartsByStance": {
    "A": [
     "扫"
    ],
    "B": [
     "劈"
    ]
   },
   "triggerRootFamily": "nativeAttack",
   "consumeTicketFamily": "synergy",
   "windowTicks": 84,
   "maxProcsPerWave": 1,
   "maxProcsPerBattle": 2,
   "maxTargets": 1,
   "hardLockTicks": 360,
   "observationType": "synergy.blade.k1",
   "generatesRoot": false,
   "energyRefund": 0,
   "permanentMultiplierAdded": 0,
   "outputOrigin": "derived",
   "terminal": true,
   "op": {
    "op": "routeExistingPacket",
    "shareBps": [
     3500
    ],
    "delayTicks": [
     0
    ],
    "keepAtDonorBps": 6500,
    "selection": "otherGathered",
    "geometry": {
     "kind": "sector",
     "maxRangeU": 3.2,
     "widthOrRadiusU": 105
    },
    "maxScheduledPackets": 1
   }
  },
  {
   "synergyId": "SY_BLADE_K2",
   "weaponFormId": "blade",
   "kitId": "K2",
   "gateId": "K2",
   "classification": "negative",
   "preferredStance": "either",
   "allowedPartsByStance": {
    "A": [
     "扫"
    ],
    "B": [
     "劈"
    ]
   },
   "triggerRootFamily": "nativeAttack",
   "consumeTicketFamily": "synergy",
   "windowTicks": 72,
   "maxProcsPerWave": 1,
   "maxProcsPerBattle": 2,
   "maxTargets": 1,
   "hardLockTicks": 360,
   "observationType": "synergy.blade.k2",
   "generatesRoot": false,
   "energyRefund": 0,
   "permanentMultiplierAdded": 0,
   "outputOrigin": "derived",
   "terminal": true,
   "op": {
    "op": "routeExistingPacket",
    "shareBps": [
     4000
    ],
    "delayTicks": [
     0
    ],
    "keepAtDonorBps": 6000,
    "selection": "interruptibleSourceOrPart",
    "geometry": {
     "kind": "sector",
     "maxRangeU": 3.2,
     "widthOrRadiusU": 80
    },
    "maxScheduledPackets": 1
   }
  },
  {
   "synergyId": "SY_BLADE_K3",
   "weaponFormId": "blade",
   "kitId": "K3",
   "gateId": "K3",
   "classification": "core",
   "preferredStance": "B",
   "allowedPartsByStance": {
    "A": [
     "劈"
    ],
    "B": [
     "劈"
    ]
   },
   "triggerRootFamily": "nativeAttack",
   "consumeTicketFamily": "synergy",
   "windowTicks": 72,
   "maxProcsPerWave": 2,
   "maxProcsPerBattle": 3,
   "maxTargets": 1,
   "hardLockTicks": 360,
   "observationType": "synergy.blade.k3",
   "generatesRoot": false,
   "energyRefund": 0,
   "permanentMultiplierAdded": 0,
   "outputOrigin": "derived",
   "terminal": true,
   "op": {
    "op": "routeExistingPacket",
    "shareBps": [
     8000
    ],
    "delayTicks": [
     0
    ],
    "keepAtDonorBps": 2000,
    "selection": "sameHostOpenHurtbox",
    "geometry": {
     "kind": "hurtbox",
     "maxRangeU": 3.2,
     "widthOrRadiusU": 0.75
    },
    "maxScheduledPackets": 1
   }
  },
  {
   "synergyId": "SY_BLADE_K4",
   "weaponFormId": "blade",
   "kitId": "K4",
   "gateId": "K4",
   "classification": "core",
   "preferredStance": "A",
   "allowedPartsByStance": {
    "A": [
     "扫"
    ],
    "B": [
     "劈"
    ]
   },
   "triggerRootFamily": "nativeAttack",
   "consumeTicketFamily": "synergy",
   "windowTicks": 120,
   "maxProcsPerWave": 2,
   "maxProcsPerBattle": 3,
   "maxTargets": 1,
   "hardLockTicks": 360,
   "observationType": "synergy.blade.k4",
   "generatesRoot": false,
   "energyRefund": 0,
   "permanentMultiplierAdded": 0,
   "outputOrigin": "derived",
   "terminal": true,
   "op": {
    "op": "routeExistingPacket",
    "shareBps": [
     6500
    ],
    "delayTicks": [
     0
    ],
    "keepAtDonorBps": 3500,
    "selection": "rescueLineThreat",
    "geometry": {
     "kind": "sector",
     "maxRangeU": 3.2,
     "widthOrRadiusU": 105
    },
    "maxScheduledPackets": 1
   }
  },
  {
   "synergyId": "SY_BLADE_K5",
   "weaponFormId": "blade",
   "kitId": "K5",
   "gateId": "K5",
   "classification": "neutral",
   "preferredStance": "A",
   "allowedPartsByStance": {
    "A": [
     "扫"
    ],
    "B": [
     "劈"
    ]
   },
   "triggerRootFamily": "nativeAttack",
   "consumeTicketFamily": "synergy",
   "windowTicks": 96,
   "maxProcsPerWave": 1,
   "maxProcsPerBattle": 2,
   "maxTargets": 1,
   "hardLockTicks": 360,
   "observationType": "synergy.blade.k5",
   "generatesRoot": false,
   "energyRefund": 0,
   "permanentMultiplierAdded": 0,
   "outputOrigin": "derived",
   "terminal": true,
   "op": {
    "op": "routeExistingPacket",
    "shareBps": [
     5000
    ],
    "delayTicks": [
     0
    ],
    "keepAtDonorBps": 5000,
    "selection": "shelterEdgeEnemy",
    "geometry": {
     "kind": "sector",
     "maxRangeU": 2.8,
     "widthOrRadiusU": 85
    },
    "maxScheduledPackets": 1
   }
  },
  {
   "synergyId": "SY_BLADE_K6",
   "weaponFormId": "blade",
   "kitId": "K6",
   "gateId": "K6",
   "classification": "negative",
   "preferredStance": "either",
   "allowedPartsByStance": {
    "A": [
     "扫"
    ],
    "B": [
     "劈"
    ]
   },
   "triggerRootFamily": "nativeAttack",
   "consumeTicketFamily": "synergy",
   "windowTicks": 72,
   "maxProcsPerWave": 1,
   "maxProcsPerBattle": 2,
   "maxTargets": 1,
   "hardLockTicks": 360,
   "observationType": "synergy.blade.k6",
   "generatesRoot": false,
   "energyRefund": 0,
   "permanentMultiplierAdded": 0,
   "outputOrigin": "derived",
   "terminal": true,
   "op": {
    "op": "routeExistingPacket",
    "shareBps": [
     4500
    ],
    "delayTicks": [
     0
    ],
    "keepAtDonorBps": 5500,
    "selection": "interceptedEmitter",
    "geometry": {
     "kind": "sector",
     "maxRangeU": 2.6,
     "widthOrRadiusU": 75
    },
    "maxScheduledPackets": 1
   }
  },
  {
   "synergyId": "SY_THUNDER_K1",
   "weaponFormId": "thunder",
   "kitId": "K1",
   "gateId": "K1",
   "classification": "core",
   "preferredStance": "A",
   "allowedPartsByStance": {
    "A": [
     "霆"
    ],
    "B": [
     "霆"
    ]
   },
   "triggerRootFamily": "nativeAttack",
   "consumeTicketFamily": "synergy",
   "windowTicks": 108,
   "maxProcsPerWave": 2,
   "maxProcsPerBattle": 3,
   "maxTargets": 2,
   "hardLockTicks": 360,
   "observationType": "synergy.thunder.k1",
   "generatesRoot": false,
   "energyRefund": 0,
   "permanentMultiplierAdded": 0,
   "outputOrigin": "derived",
   "terminal": true,
   "op": {
    "op": "routeExistingPacket",
    "shareBps": [
     3000,
     1500
    ],
    "delayTicks": [
     0,
     6
    ],
    "keepAtDonorBps": 5500,
    "selection": "otherGathered",
    "geometry": {
     "kind": "disc",
     "maxRangeU": 2.8,
     "widthOrRadiusU": 2.8
    },
    "maxScheduledPackets": 2
   }
  },
  {
   "synergyId": "SY_THUNDER_K2",
   "weaponFormId": "thunder",
   "kitId": "K2",
   "gateId": "K2",
   "classification": "core",
   "preferredStance": "A",
   "allowedPartsByStance": {
    "A": [
     "霆",
     "余"
    ],
    "B": [
     "霆",
     "余"
    ]
   },
   "triggerRootFamily": "nativeAttack",
   "consumeTicketFamily": "synergy",
   "windowTicks": 108,
   "maxProcsPerWave": 2,
   "maxProcsPerBattle": 3,
   "maxTargets": 1,
   "hardLockTicks": 360,
   "observationType": "synergy.thunder.k2",
   "generatesRoot": false,
   "energyRefund": 0,
   "permanentMultiplierAdded": 0,
   "outputOrigin": "derived",
   "terminal": true,
   "op": {
    "op": "routeExistingPacket",
    "shareBps": [
     6500
    ],
    "delayTicks": [
     0
    ],
    "keepAtDonorBps": 3500,
    "selection": "interruptibleSourceOrPart",
    "geometry": {
     "kind": "disc",
     "maxRangeU": 2.8,
     "widthOrRadiusU": 2.8
    },
    "maxScheduledPackets": 1
   }
  },
  {
   "synergyId": "SY_THUNDER_K3",
   "weaponFormId": "thunder",
   "kitId": "K3",
   "gateId": "K3",
   "classification": "neutral",
   "preferredStance": "either",
   "allowedPartsByStance": {
    "A": [
     "余"
    ],
    "B": [
     "余"
    ]
   },
   "triggerRootFamily": "nativeAttack",
   "consumeTicketFamily": "synergy",
   "windowTicks": 96,
   "maxProcsPerWave": 1,
   "maxProcsPerBattle": 2,
   "maxTargets": 1,
   "hardLockTicks": 360,
   "observationType": "synergy.thunder.k3",
   "generatesRoot": false,
   "energyRefund": 0,
   "permanentMultiplierAdded": 0,
   "outputOrigin": "derived",
   "terminal": true,
   "op": {
    "op": "routeExistingPacket",
    "shareBps": [
     4000
    ],
    "delayTicks": [
     6
    ],
    "keepAtDonorBps": 6000,
    "selection": "sameHostOpenHurtbox",
    "geometry": {
     "kind": "hurtbox",
     "maxRangeU": 2.8,
     "widthOrRadiusU": 0.6
    },
    "maxScheduledPackets": 1
   }
  },
  {
   "synergyId": "SY_THUNDER_K4",
   "weaponFormId": "thunder",
   "kitId": "K4",
   "gateId": "K4",
   "classification": "negative",
   "preferredStance": "either",
   "allowedPartsByStance": {
    "A": [
     "余"
    ],
    "B": [
     "余"
    ]
   },
   "triggerRootFamily": "nativeAttack",
   "consumeTicketFamily": "synergy",
   "windowTicks": 84,
   "maxProcsPerWave": 1,
   "maxProcsPerBattle": 2,
   "maxTargets": 1,
   "hardLockTicks": 360,
   "observationType": "synergy.thunder.k4",
   "generatesRoot": false,
   "energyRefund": 0,
   "permanentMultiplierAdded": 0,
   "outputOrigin": "derived",
   "terminal": true,
   "op": {
    "op": "routeExistingPacket",
    "shareBps": [
     3000
    ],
    "delayTicks": [
     12
    ],
    "keepAtDonorBps": 7000,
    "selection": "rescueLineThreat",
    "geometry": {
     "kind": "disc",
     "maxRangeU": 2.1,
     "widthOrRadiusU": 2.1
    },
    "maxScheduledPackets": 1
   }
  },
  {
   "synergyId": "SY_THUNDER_K5",
   "weaponFormId": "thunder",
   "kitId": "K5",
   "gateId": "K5",
   "classification": "neutral",
   "preferredStance": "either",
   "allowedPartsByStance": {
    "A": [
     "霆",
     "余"
    ],
    "B": [
     "霆",
     "余"
    ]
   },
   "triggerRootFamily": "nativeAttack",
   "consumeTicketFamily": "synergy",
   "windowTicks": 96,
   "maxProcsPerWave": 1,
   "maxProcsPerBattle": 2,
   "maxTargets": 1,
   "hardLockTicks": 360,
   "observationType": "synergy.thunder.k5",
   "generatesRoot": false,
   "energyRefund": 0,
   "permanentMultiplierAdded": 0,
   "outputOrigin": "derived",
   "terminal": true,
   "op": {
    "op": "routeExistingPacket",
    "shareBps": [
     4000
    ],
    "delayTicks": [
     0
    ],
    "keepAtDonorBps": 6000,
    "selection": "shelterEdgeEnemy",
    "geometry": {
     "kind": "disc",
     "maxRangeU": 2.8,
     "widthOrRadiusU": 2.8
    },
    "maxScheduledPackets": 1
   }
  },
  {
   "synergyId": "SY_THUNDER_K6",
   "weaponFormId": "thunder",
   "kitId": "K6",
   "gateId": "K6",
   "classification": "core",
   "preferredStance": "A",
   "allowedPartsByStance": {
    "A": [
     "霆"
    ],
    "B": [
     "余"
    ]
   },
   "triggerRootFamily": "nativeAttack",
   "consumeTicketFamily": "synergy",
   "windowTicks": 96,
   "maxProcsPerWave": 2,
   "maxProcsPerBattle": 3,
   "maxTargets": 1,
   "hardLockTicks": 360,
   "observationType": "synergy.thunder.k6",
   "generatesRoot": false,
   "energyRefund": 0,
   "permanentMultiplierAdded": 0,
   "outputOrigin": "derived",
   "terminal": true,
   "op": {
    "op": "routeExistingPacket",
    "shareBps": [
     5500
    ],
    "delayTicks": [
     6
    ],
    "keepAtDonorBps": 4500,
    "selection": "returnedCore",
    "geometry": {
     "kind": "returnLane",
     "maxRangeU": 2.8,
     "widthOrRadiusU": 0.8
    },
    "maxScheduledPackets": 1
   }
  },
  {
   "synergyId": "SY_GU_K1",
   "weaponFormId": "gu",
   "kitId": "K1",
   "gateId": "K1",
   "classification": "core",
   "preferredStance": "B",
   "allowedPartsByStance": {
    "A": [
     "爆"
    ],
    "B": [
     "爆"
    ]
   },
   "triggerRootFamily": "nativeAttack",
   "consumeTicketFamily": "synergy",
   "windowTicks": 120,
   "maxProcsPerWave": 2,
   "maxProcsPerBattle": 3,
   "maxTargets": 2,
   "hardLockTicks": 360,
   "observationType": "synergy.gu.k1",
   "generatesRoot": false,
   "energyRefund": 0,
   "permanentMultiplierAdded": 0,
   "outputOrigin": "derived",
   "terminal": true,
   "op": {
    "op": "routeExistingPacket",
    "shareBps": [
     2500,
     1500
    ],
    "delayTicks": [
     0,
     8
    ],
    "keepAtDonorBps": 6000,
    "selection": "otherGatheredWithOwnMark",
    "geometry": {
     "kind": "disc",
     "maxRangeU": 2.2,
     "widthOrRadiusU": 2.2
    },
    "maxScheduledPackets": 2
   }
  },
  {
   "synergyId": "SY_GU_K2",
   "weaponFormId": "gu",
   "kitId": "K2",
   "gateId": "K2",
   "classification": "negative",
   "preferredStance": "either",
   "allowedPartsByStance": {
    "A": [
     "爆"
    ],
    "B": [
     "爆"
    ]
   },
   "triggerRootFamily": "nativeAttack",
   "consumeTicketFamily": "synergy",
   "windowTicks": 84,
   "maxProcsPerWave": 1,
   "maxProcsPerBattle": 2,
   "maxTargets": 1,
   "hardLockTicks": 360,
   "observationType": "synergy.gu.k2",
   "generatesRoot": false,
   "energyRefund": 0,
   "permanentMultiplierAdded": 0,
   "outputOrigin": "derived",
   "terminal": true,
   "op": {
    "op": "routeExistingPacket",
    "shareBps": [
     4500
    ],
    "delayTicks": [
     18
    ],
    "keepAtDonorBps": 5500,
    "selection": "interruptibleSourceOrPartWithOwnMark",
    "geometry": {
     "kind": "disc",
     "maxRangeU": 1.35,
     "widthOrRadiusU": 1.35
    },
    "maxScheduledPackets": 1
   }
  },
  {
   "synergyId": "SY_GU_K3",
   "weaponFormId": "gu",
   "kitId": "K3",
   "gateId": "K3",
   "classification": "negative",
   "preferredStance": "either",
   "allowedPartsByStance": {
    "A": [
     "爆"
    ],
    "B": [
     "爆"
    ]
   },
   "triggerRootFamily": "nativeAttack",
   "consumeTicketFamily": "synergy",
   "windowTicks": 72,
   "maxProcsPerWave": 1,
   "maxProcsPerBattle": 2,
   "maxTargets": 1,
   "hardLockTicks": 360,
   "observationType": "synergy.gu.k3",
   "generatesRoot": false,
   "energyRefund": 0,
   "permanentMultiplierAdded": 0,
   "outputOrigin": "derived",
   "terminal": true,
   "op": {
    "op": "routeExistingPacket",
    "shareBps": [
     3000
    ],
    "delayTicks": [
     12
    ],
    "keepAtDonorBps": 7000,
    "selection": "sameHostOpenHurtboxWithOwnMark",
    "geometry": {
     "kind": "hurtbox",
     "maxRangeU": 1.35,
     "widthOrRadiusU": 0.55
    },
    "maxScheduledPackets": 1
   }
  },
  {
   "synergyId": "SY_GU_K4",
   "weaponFormId": "gu",
   "kitId": "K4",
   "gateId": "K4",
   "classification": "neutral",
   "preferredStance": "either",
   "allowedPartsByStance": {
    "A": [
     "爆"
    ],
    "B": [
     "爆"
    ]
   },
   "triggerRootFamily": "nativeAttack",
   "consumeTicketFamily": "synergy",
   "windowTicks": 120,
   "maxProcsPerWave": 1,
   "maxProcsPerBattle": 2,
   "maxTargets": 2,
   "hardLockTicks": 360,
   "observationType": "synergy.gu.k4",
   "generatesRoot": false,
   "energyRefund": 0,
   "permanentMultiplierAdded": 0,
   "outputOrigin": "derived",
   "terminal": true,
   "op": {
    "op": "routeExistingPacket",
    "shareBps": [
     3500,
     2000
    ],
    "delayTicks": [
     0,
     12
    ],
    "keepAtDonorBps": 4500,
    "selection": "rescueLineThreatWithOwnMark",
    "geometry": {
     "kind": "disc",
     "maxRangeU": 2.2,
     "widthOrRadiusU": 2.2
    },
    "maxScheduledPackets": 2
   }
  },
  {
   "synergyId": "SY_GU_K5",
   "weaponFormId": "gu",
   "kitId": "K5",
   "gateId": "K5",
   "classification": "core",
   "preferredStance": "B",
   "allowedPartsByStance": {
    "A": [
     "爆"
    ],
    "B": [
     "爆"
    ]
   },
   "triggerRootFamily": "nativeAttack",
   "consumeTicketFamily": "synergy",
   "windowTicks": 120,
   "maxProcsPerWave": 2,
   "maxProcsPerBattle": 3,
   "maxTargets": 1,
   "hardLockTicks": 360,
   "observationType": "synergy.gu.k5",
   "generatesRoot": false,
   "energyRefund": 0,
   "permanentMultiplierAdded": 0,
   "outputOrigin": "derived",
   "terminal": true,
   "op": {
    "op": "routeExistingPacket",
    "shareBps": [
     5500,
     3000
    ],
    "delayTicks": [
     0,
     18
    ],
    "keepAtDonorBps": 1500,
    "selection": "sameHostOwnMark",
    "geometry": {
     "kind": "deferOnHost",
     "maxRangeU": 3.1,
     "widthOrRadiusU": 3.1
    },
    "maxScheduledPackets": 2
   }
  },
  {
   "synergyId": "SY_GU_K6",
   "weaponFormId": "gu",
   "kitId": "K6",
   "gateId": "K6",
   "classification": "negative",
   "preferredStance": "either",
   "allowedPartsByStance": {
    "A": [
     "爆"
    ],
    "B": [
     "爆"
    ]
   },
   "triggerRootFamily": "nativeAttack",
   "consumeTicketFamily": "synergy",
   "windowTicks": 84,
   "maxProcsPerWave": 1,
   "maxProcsPerBattle": 2,
   "maxTargets": 1,
   "hardLockTicks": 360,
   "observationType": "synergy.gu.k6",
   "generatesRoot": false,
   "energyRefund": 0,
   "permanentMultiplierAdded": 0,
   "outputOrigin": "derived",
   "terminal": true,
   "op": {
    "op": "routeExistingPacket",
    "shareBps": [
     3500
    ],
    "delayTicks": [
     18
    ],
    "keepAtDonorBps": 6500,
    "selection": "interceptedEmitterWithOwnMark",
    "geometry": {
     "kind": "disc",
     "maxRangeU": 1.35,
     "widthOrRadiusU": 1.35
    },
    "maxScheduledPackets": 1
   }
  },
  {
   "synergyId": "SY_STAR_K1",
   "weaponFormId": "star",
   "kitId": "K1",
   "gateId": "K1",
   "classification": "core",
   "preferredStance": "A",
   "allowedPartsByStance": {
    "A": [
     "环",
     "束"
    ],
    "B": [
     "环"
    ]
   },
   "triggerRootFamily": "nativeAttack",
   "consumeTicketFamily": "synergy",
   "windowTicks": 120,
   "maxProcsPerWave": 2,
   "maxProcsPerBattle": 3,
   "maxTargets": 2,
   "hardLockTicks": 360,
   "observationType": "synergy.star.k1",
   "generatesRoot": false,
   "energyRefund": 0,
   "permanentMultiplierAdded": 0,
   "outputOrigin": "derived",
   "terminal": true,
   "op": {
    "op": "routeExistingPacket",
    "shareBps": [
     2800,
     2200
    ],
    "delayTicks": [
     0,
     0
    ],
    "keepAtDonorBps": 5000,
    "selection": "otherGatheredInRing",
    "geometry": {
     "kind": "annulus",
     "maxRangeU": 3.2,
     "widthOrRadiusU": 1.8
    },
    "maxScheduledPackets": 2
   }
  },
  {
   "synergyId": "SY_STAR_K2",
   "weaponFormId": "star",
   "kitId": "K2",
   "gateId": "K2",
   "classification": "neutral",
   "preferredStance": "B",
   "allowedPartsByStance": {
    "A": [
     "束"
    ],
    "B": [
     "束"
    ]
   },
   "triggerRootFamily": "nativeAttack",
   "consumeTicketFamily": "synergy",
   "windowTicks": 96,
   "maxProcsPerWave": 1,
   "maxProcsPerBattle": 2,
   "maxTargets": 1,
   "hardLockTicks": 360,
   "observationType": "synergy.star.k2",
   "generatesRoot": false,
   "energyRefund": 0,
   "permanentMultiplierAdded": 0,
   "outputOrigin": "derived",
   "terminal": true,
   "op": {
    "op": "routeExistingPacket",
    "shareBps": [
     5500
    ],
    "delayTicks": [
     0
    ],
    "keepAtDonorBps": 4500,
    "selection": "interruptibleSourceOrPart",
    "geometry": {
     "kind": "lane",
     "maxRangeU": 4,
     "widthOrRadiusU": 0.65
    },
    "maxScheduledPackets": 1
   }
  },
  {
   "synergyId": "SY_STAR_K3",
   "weaponFormId": "star",
   "kitId": "K3",
   "gateId": "K3",
   "classification": "neutral",
   "preferredStance": "B",
   "allowedPartsByStance": {
    "A": [
     "束"
    ],
    "B": [
     "束"
    ]
   },
   "triggerRootFamily": "nativeAttack",
   "consumeTicketFamily": "synergy",
   "windowTicks": 84,
   "maxProcsPerWave": 1,
   "maxProcsPerBattle": 2,
   "maxTargets": 1,
   "hardLockTicks": 360,
   "observationType": "synergy.star.k3",
   "generatesRoot": false,
   "energyRefund": 0,
   "permanentMultiplierAdded": 0,
   "outputOrigin": "derived",
   "terminal": true,
   "op": {
    "op": "routeExistingPacket",
    "shareBps": [
     6000
    ],
    "delayTicks": [
     0
    ],
    "keepAtDonorBps": 4000,
    "selection": "sameHostOpenHurtbox",
    "geometry": {
     "kind": "hurtbox",
     "maxRangeU": 3.2,
     "widthOrRadiusU": 0.7
    },
    "maxScheduledPackets": 1
   }
  },
  {
   "synergyId": "SY_STAR_K4",
   "weaponFormId": "star",
   "kitId": "K4",
   "gateId": "K4",
   "classification": "negative",
   "preferredStance": "either",
   "allowedPartsByStance": {
    "A": [
     "环"
    ],
    "B": [
     "环"
    ]
   },
   "triggerRootFamily": "nativeAttack",
   "consumeTicketFamily": "synergy",
   "windowTicks": 96,
   "maxProcsPerWave": 1,
   "maxProcsPerBattle": 2,
   "maxTargets": 1,
   "hardLockTicks": 360,
   "observationType": "synergy.star.k4",
   "generatesRoot": false,
   "energyRefund": 0,
   "permanentMultiplierAdded": 0,
   "outputOrigin": "derived",
   "terminal": true,
   "op": {
    "op": "routeExistingPacket",
    "shareBps": [
     4000
    ],
    "delayTicks": [
     0
    ],
    "keepAtDonorBps": 6000,
    "selection": "rescueLineThreatInRing",
    "geometry": {
     "kind": "annulus",
     "maxRangeU": 3.2,
     "widthOrRadiusU": 1.8
    },
    "maxScheduledPackets": 1
   }
  },
  {
   "synergyId": "SY_STAR_K5",
   "weaponFormId": "star",
   "kitId": "K5",
   "gateId": "K5",
   "classification": "core",
   "preferredStance": "A",
   "allowedPartsByStance": {
    "A": [
     "环"
    ],
    "B": [
     "环",
     "束"
    ]
   },
   "triggerRootFamily": "nativeAttack",
   "consumeTicketFamily": "synergy",
   "windowTicks": 108,
   "maxProcsPerWave": 2,
   "maxProcsPerBattle": 3,
   "maxTargets": 2,
   "hardLockTicks": 360,
   "observationType": "synergy.star.k5",
   "generatesRoot": false,
   "energyRefund": 0,
   "permanentMultiplierAdded": 0,
   "outputOrigin": "derived",
   "terminal": true,
   "op": {
    "op": "routeExistingPacket",
    "shareBps": [
     4000,
     2000
    ],
    "delayTicks": [
     0,
     6
    ],
    "keepAtDonorBps": 4000,
    "selection": "shelterEdgeEnemyInRing",
    "geometry": {
     "kind": "annulus",
     "maxRangeU": 3.2,
     "widthOrRadiusU": 1.8
    },
    "maxScheduledPackets": 2
   }
  },
  {
   "synergyId": "SY_STAR_K6",
   "weaponFormId": "star",
   "kitId": "K6",
   "gateId": "K6",
   "classification": "neutral",
   "preferredStance": "B",
   "allowedPartsByStance": {
    "A": [
     "束"
    ],
    "B": [
     "束"
    ]
   },
   "triggerRootFamily": "nativeAttack",
   "consumeTicketFamily": "synergy",
   "windowTicks": 108,
   "maxProcsPerWave": 1,
   "maxProcsPerBattle": 2,
   "maxTargets": 1,
   "hardLockTicks": 360,
   "observationType": "synergy.star.k6",
   "generatesRoot": false,
   "energyRefund": 0,
   "permanentMultiplierAdded": 0,
   "outputOrigin": "derived",
   "terminal": true,
   "op": {
    "op": "routeExistingPacket",
    "shareBps": [
     6000
    ],
    "delayTicks": [
     0
    ],
    "keepAtDonorBps": 4000,
    "selection": "returnedCore",
    "geometry": {
     "kind": "returnLane",
     "maxRangeU": 4,
     "widthOrRadiusU": 0.75
    },
    "maxScheduledPackets": 1
   }
  }
 ],
 "windows": [
  {
   "examId": "Q1",
   "windowId": "WIN_Q1",
   "visualCueRef": "AV_Q1",
   "family": "gather",
   "openTick": 72,
   "closeTick": 192,
   "telegraphTicks": 72,
   "windowTicks": 120,
   "geometry": {
    "shape": "convergenceDisk",
    "radiusWorld": 1.6,
    "maxTargets": 3
   },
   "followthrough": 0,
   "witness": "exam.cluster.contact",
   "maxAffectedTargets": 3
  },
  {
   "examId": "Q2",
   "windowId": "WIN_Q2",
   "visualCueRef": "AV_Q2",
   "family": "interrupt",
   "openTick": 80,
   "closeTick": 176,
   "telegraphTicks": 80,
   "windowTicks": 96,
   "geometry": {
    "shape": "casterSideLane",
    "maxLineWorld": 5.2,
    "maxHalfWidthWorld": 0.55
   },
   "followthrough": 0,
   "witness": "exam.backline.cut",
   "maxAffectedTargets": 1
  },
  {
   "examId": "Q3",
   "windowId": "WIN_Q3",
   "visualCueRef": "AV_Q3",
   "family": "breach",
   "openTick": 84,
   "closeTick": 192,
   "telegraphTicks": 84,
   "windowTicks": 108,
   "geometry": {
    "shape": "flankWedge",
    "halfAngleDeg": 40,
    "maxRangeWorld": 1.7
   },
   "followthrough": 0,
   "witness": "exam.shell.open",
   "maxAffectedTargets": 1
  },
  {
   "examId": "Q4",
   "windowId": "WIN_Q4",
   "visualCueRef": "AV_Q4",
   "family": "interrupt",
   "openTick": 72,
   "closeTick": 168,
   "telegraphTicks": 72,
   "windowTicks": 96,
   "geometry": {
    "shape": "activeCasterContact",
    "maxRangeWorld": 1.35,
    "attackGeometryOwner": "C4 Q4（此处1.35仅为反断者的近身响应资格，并非敌方突袭半径）"
   },
   "followthrough": 24,
   "witness": "exam.ambush.reversed",
   "maxAffectedTargets": 1
  },
  {
   "examId": "Q5",
   "windowId": "WIN_Q5",
   "visualCueRef": "AV_Q5",
   "family": "anchor",
   "openTick": 96,
   "closeTick": 240,
   "telegraphTicks": 96,
   "windowTicks": 144,
   "geometry": {
    "shape": "phaseSideWedge",
    "halfAngleDeg": 45,
    "maxRangeWorld": 2.4
   },
   "followthrough": 0,
   "witness": "exam.phase.contact",
   "maxAffectedTargets": 1
  },
  {
   "examId": "Q6",
   "windowId": "WIN_Q6",
   "visualCueRef": "AV_Q6",
   "family": "interrupt",
   "openTick": 72,
   "closeTick": 168,
   "telegraphTicks": 72,
   "windowTicks": 96,
   "geometry": {
    "shape": "livePartOrCaster",
    "maxRangeWorld": 4,
    "requiresNativeActionReach": true
   },
   "followthrough": 0,
   "witness": "exam.part.denied",
   "maxAffectedTargets": 1
  },
  {
   "examId": "Q7",
   "windowId": "WIN_Q7",
   "visualCueRef": "AV_Q7",
   "family": "interrupt",
   "openTick": 64,
   "closeTick": 148,
   "telegraphTicks": 64,
   "windowTicks": 84,
   "geometry": {
    "shape": "liveLampOrCaster",
    "maxRangeWorld": 3.1,
    "requiresNativeActionReach": true
   },
   "followthrough": 0,
   "witness": "exam.lantern.cut",
   "maxAffectedTargets": 1
  },
  {
   "examId": "Q8",
   "windowId": "WIN_Q8",
   "visualCueRef": "AV_Q8",
   "family": "intercept",
   "openTick": 60,
   "closeTick": 132,
   "telegraphTicks": 60,
   "windowTicks": 72,
   "geometry": {
    "shape": "sweptBoltContact",
    "maxCatchRadiusWorld": 0.7,
    "requiresSweptOverlap": true
   },
   "followthrough": 18,
   "witness": "exam.return.contact",
   "maxAffectedTargets": 1
  }
 ],
 "exams": [
  {
   "floor": 15,
   "domain": 1,
   "slot": 15,
   "encounterId": "F015",
   "role": "wall",
   "questionId": "Q1",
   "secondaryQuestionIds": [
    "Q7"
   ],
   "windowId": "WIN_Q1",
   "cueId": "AV_Q1",
   "bossId": null,
   "formation": [
    {
     "kind": "mob",
     "beastId": "mite",
     "archetypeId": "swarm_mite",
     "count": 3,
     "placement": "cohortLane",
     "hpShareBps": 5000
    },
    {
     "kind": "mob",
     "beastId": "wolf",
     "archetypeId": "wolf_stalker",
     "count": 2,
     "placement": "cohortLane",
     "hpShareBps": 3333
    },
    {
     "kind": "mob",
     "beastId": "brood",
     "archetypeId": "bomber_spider",
     "count": 1,
     "placement": "cohortLane",
     "hpShareBps": 1667
    }
   ],
   "placementWorld": {
    "layoutId": "gate_cross",
    "anchorWorld": [
     [
      -4,
      2
     ],
     [
      -4,
      -2
     ],
     [
      4,
      2
     ],
     [
      4,
      -2
     ],
     [
      0,
      4
     ],
     [
      0,
      -4
     ]
    ],
    "mirrorX": false,
    "rule": "coordinates local to arena center; rotate neither collider nor target after locking",
    "stageNote": "六个可杀目标从三条斜线汇合。首轮各有同一批次 UID，不把王/尸体/第二批计入。"
   },
   "timing": {
    "firstTellTick": 144,
    "repeatEveryTicks": 720,
    "telegraphTicks": 72,
    "windowTicks": 120,
    "closeOffsetTicks": 192,
    "deadlineTicks": 5400,
    "maxCycles": 8
   },
   "primaryParams": {
    "batchSize": 6,
    "finishDeadlineOffsetTicks": 360,
    "cohortSpacingWorld": 1.4
   },
   "autoPass": {
    "metric": "cohortUniqueDefeats",
    "op": ">=",
    "value": 3,
    "unit": "count",
    "where": "首批开始后360刻内击破至少3个不同带标活体；下一波正常出，漏题不锁王。",
    "sourceRule": "nearest 3 valid live cohort UIDs",
    "anyOf": [
     {
      "metric": "cohortUniqueDefeats",
      "op": ">=",
      "value": 3,
      "where": "首批开始后360刻内击破至少3个不同带标活体；下一波正常出，漏题不锁王。"
     }
    ]
   },
   "mastery": {
    "metric": "cohortVolleyFinish",
    "op": ">=",
    "value": 1,
    "where": "聚线一击命中至少3个不同活体；240刻内另一原生攻击至少完成一次带标终结。",
    "manualWitnessType": "exam.cluster.contact",
    "witnessRule": "manualWitnessType 是可选的单窗事实，只有满足 C3 同型 predicate 才发；不以关终mastery倒推或补发。该层mastery聚合按本行where与真实来源判断，不强制手动。"
   },
   "diagnosisKey": "v15.F15.Q1.explain",
   "routeIds": [
    "R_Q1_rank",
    "R_Q1_band",
    "R_Q1_fuse"
   ],
   "rewardIdentity": {
    "stageRewardKey": "floor:15",
    "keySemantics": "conceptual reference to existing floor; do not create this as a new key",
    "newFirstKillIds": [],
    "newRewards": false,
    "guestDoesNotIssueBossFirstKill": false
   }
  },
  {
   "floor": 30,
   "domain": 1,
   "slot": 30,
   "encounterId": "F030",
   "role": "wall",
   "questionId": "Q2",
   "secondaryQuestionIds": [
    "Q3"
   ],
   "windowId": "WIN_Q2",
   "cueId": "AV_Q2",
   "bossId": null,
   "formation": [
    {
     "kind": "mob",
     "beastId": "archer",
     "archetypeId": "archer_spirit",
     "count": 2,
     "placement": "separatedFiringPoints",
     "hpShareBps": 2857
    },
    {
     "kind": "mob",
     "beastId": "archer",
     "archetypeId": "shaman_lantern",
     "count": 1,
     "placement": "visibleCaster",
     "hpShareBps": 2857
    },
    {
     "kind": "mob",
     "beastId": "shield",
     "archetypeId": "shield_guard",
     "count": 1,
     "placement": "escortOrThreatAnchor",
     "hpShareBps": 4286
    }
   ],
   "placementWorld": {
    "layoutId": "split_sight",
    "anchorWorld": [
     [
      -3.1,
      1.8
     ],
     [
      3.1,
      -1.8
     ],
     [
      -0.6,
      0.4
     ]
    ],
    "mirrorX": false,
    "rule": "coordinates local to arena center; rotate neither collider nor target after locking",
    "stageNote": "两端各一个独立活射源/施术点，距离≥5wu；中央有半宽0.45、高1.15wu的有限掩体，保留侧路。"
   },
   "timing": {
    "firstTellTick": 144,
    "repeatEveryTicks": 960,
    "telegraphTicks": 80,
    "windowTicks": 96,
    "closeOffsetTicks": 176,
    "deadlineTicks": 5400,
    "maxCycles": 6
   },
   "primaryParams": {
    "minimumFiringPointSeparationWorld": 5,
    "coverDurability": 2,
    "minimumLiveProjectiles": 2
   },
   "autoPass": {
    "metric": "remoteThreatsStopped",
    "op": ">=",
    "value": 1,
    "unit": "count",
    "where": "同轮止住其一（真击破或合法中断），或同发射轮让掩体/合法拦截消去2枚原生弹。",
    "sourceRule": "visible interruptible source or actual obstacle intercept",
    "anyOf": [
     {
      "metric": "remoteThreatsStopped",
      "op": ">=",
      "value": 1,
      "where": "同一原生远点施术者在实际活动的读条/发射前被击破或正式中断"
     },
     {
      "metric": "destroyedProjectileCount",
      "op": ">=",
      "value": 2,
      "sameVolley": true,
      "distinct": "projectileUID",
      "where": "同源同轮两枚真实原生箭被已登记拦截者/活柱销毁，未触弹的躲避不算。"
     }
    ]
   },
   "mastery": {
    "metric": "twoSourcesStopped",
    "op": ">=",
    "value": 1,
    "where": "先阻第一源，再在360刻内对第二个不同源造成有效阻断/终结；无第二源则NA。",
    "manualWitnessType": "exam.backline.cut",
    "witnessRule": "manualWitnessType 是可选的单窗事实，只有满足 C3 同型 predicate 才发；不以关终mastery倒推或补发。该层mastery聚合按本行where与真实来源判断，不强制手动。"
   },
   "diagnosisKey": "v15.F30.Q2.explain",
   "routeIds": [
    "R_Q2_flank",
    "R_Q2_cover",
    "R_Q2_windup"
   ],
   "rewardIdentity": {
    "stageRewardKey": "floor:30",
    "keySemantics": "conceptual reference to existing floor; do not create this as a new key",
    "newFirstKillIds": [],
    "newRewards": false,
    "guestDoesNotIssueBossFirstKill": false
   }
  },
  {
   "floor": 45,
   "domain": 1,
   "slot": 45,
   "encounterId": "F045",
   "role": "wall",
   "questionId": "Q3",
   "secondaryQuestionIds": [
    "Q4"
   ],
   "windowId": "WIN_Q3",
   "cueId": "AV_Q3",
   "bossId": null,
   "formation": [
    {
     "kind": "mob",
     "beastId": "shield",
     "archetypeId": "shield_guard",
     "count": 1,
     "placement": "escortOrThreatAnchor",
     "hpShareBps": 5000
    },
    {
     "kind": "mob",
     "beastId": "shield",
     "archetypeId": "juggernaut_ram",
     "count": 1,
     "placement": "escortOrThreatAnchor",
     "hpShareBps": 5000
    }
   ],
   "placementWorld": {
    "layoutId": "shield_gate",
    "anchorWorld": [
     [
      0,
      0
     ],
     [
      2.9,
      0
     ],
     [
      -2.9,
      0
     ]
    ],
    "mirrorX": false,
    "rule": "coordinates local to arena center; rotate neither collider nor target after locking",
    "stageNote": "前向一层盾或定力体在中央，保留可诱撞石柱及一面空门纹。盾与定力账不混。"
   },
   "timing": {
    "firstTellTick": 144,
    "repeatEveryTicks": 840,
    "telegraphTicks": 84,
    "windowTicks": 108,
    "closeOffsetTicks": 192,
    "deadlineTicks": 5400,
    "maxCycles": 7
   },
   "primaryParams": {
    "seamRadiusWorld": 0.48,
    "chargeRangeWorld": 4.2,
    "minNaturalPillars": 1,
    "maxOpeningsPerCast": 1
   },
   "autoPass": {
    "metric": "realOpenings",
    "op": ">=",
    "value": 1,
    "unit": "count",
    "where": "至少打开一个真实空门：对应盾/定完成消费，或同一锁向冲撞实碰柱；完全未开也保持常规可伤。",
    "sourceRule": "real shield/poise depletion or obstacle contact",
    "anyOf": [
     {
      "metric": "realOpenings",
      "op": ">=",
      "value": 1,
      "where": "至少打开一个真实空门：对应盾/定完成消费，或同一锁向冲撞实碰柱；完全未开也保持常规可伤。"
     }
    ]
   },
   "mastery": {
    "metric": "sameOpeningTwoNativeHits",
    "op": ">=",
    "value": 1,
    "where": "同一 openUID 里两次独立本体实击；不能重复点亮同一空门，也不奖励永久破防。",
    "manualWitnessType": "exam.shell.open",
    "witnessRule": "manualWitnessType 是可选的单窗事实，只有满足 C3 同型 predicate 才发；不以关终mastery倒推或补发。该层mastery聚合按本行where与真实来源判断，不强制手动。"
   },
   "diagnosisKey": "v15.F45.Q3.explain",
   "routeIds": [
    "R_Q3_pressure",
    "R_Q3_column",
    "R_Q3_hinge"
   ],
   "rewardIdentity": {
    "stageRewardKey": "floor:45",
    "keySemantics": "conceptual reference to existing floor; do not create this as a new key",
    "newFirstKillIds": [],
    "newRewards": false,
    "guestDoesNotIssueBossFirstKill": false
   }
  },
  {
   "floor": 50,
   "domain": 1,
   "slot": 50,
   "encounterId": "F050",
   "role": "domainBoss",
   "questionId": "Q8",
   "secondaryQuestionIds": [
    "Q2"
   ],
   "windowId": "WIN_Q8",
   "cueId": "AV_Q8",
   "bossId": "python_king",
   "formation": [
    {
     "kind": "boss",
     "beastId": "wolf",
     "archetypeId": null,
     "bossId": "python_king",
     "count": 1,
     "placement": "centralPrincipal",
     "hpShareBps": 9230
    },
    {
     "kind": "mob",
     "beastId": "archer",
     "archetypeId": "archer_spirit",
     "count": 1,
     "placement": "separatedFiringPoints",
     "hpShareBps": 770
    }
   ],
   "placementWorld": {
    "layoutId": "spaced_fan",
    "anchorWorld": [
     [
      -2.8,
      0
     ],
     [
      2.8,
      0
     ],
     [
      0,
      1.5
     ]
    ],
    "mirrorX": false,
    "rule": "coordinates local to arena center; rotate neither collider nor target after locking",
    "stageNote": "弹列有真弹序号，永留一条≥1.2wu无冲刺安全扇；可拆场景挡片挡一发，地火/激光不计。"
   },
   "timing": {
    "firstTellTick": 120,
    "repeatEveryTicks": 840,
    "telegraphTicks": 60,
    "windowTicks": 72,
    "closeOffsetTicks": 132,
    "deadlineTicks": 7200,
    "maxCycles": 9
   },
   "primaryParams": {
    "minimumFreeGapWidthWorld": 1.2,
    "maxNativeProjectileParentsPerVolley": 5,
    "coverDurability": 1,
    "returnCore": {
     "kind": "live_emitter_part",
     "entityBind": "以原生射手/在场域王作为已计入本关预算的活核；cast封存時将 emitterUID 与其可打的 originPartUID 和 phaseID 绑定，不额外生新血条。",
     "validFromOffsetTicks": 60,
     "launchWindowEndExclusiveTicks": 132,
     "flightMaxTicks": 96,
     "coreRadiusWorld": 0.45,
     "accept": "由实际截到的那一枚可截原生弹消费一次根，保留parentID。派生返线与仍活、同相、未换代核的当刻身体真正相交，造成正作用才发exam.return.contact；最长飞行96刻，过期、错线、空屏或源死亡只保留原真实截弹。",
     "score": "真实走隙/擦弹/截弹可过及格或按本关where达两轮汇总精通，但它们不能自行触发exam.return.contact。"
    }
   },
   "autoPass": {
    "metric": "liveVolleysAnswered",
    "op": ">=",
    "value": 1,
    "unit": "count",
    "where": "真弹列激活后穿出缺口、截住一枚真弹，或一次有记录的擦弹（射线之外原地站不计）。",
    "sourceRule": "active native projectile, crossing, graze or interception",
    "anyOf": [
     {
      "metric": "liveVolleysAnswered",
      "op": ">=",
      "value": 1,
      "where": "真弹列激活后穿出缺口、截住一枚真弹，或一次有记录的擦弹（射线之外原地站不计）。"
     }
    ]
   },
   "mastery": {
    "metric": "twoSafeVolleys",
    "op": ">=",
    "value": 1,
    "where": "两轮不同 castUID 或扇序均安全，且有至少一枚可追踪的正向拦截/擦弹/反线；空屏点技能记拒绝。",
    "manualWitnessType": "exam.return.contact",
    "witnessRule": "manualWitnessType 是可选的单窗事实，只有满足 C3 同型 predicate 才发；不以关终mastery倒推或补发。该层mastery聚合按本行where与真实来源判断，不强制手动。"
   },
   "diagnosisKey": "v15.F50.Q8.explain",
   "routeIds": [
    "R_Q8_gap",
    "R_Q8_graze",
    "R_Q8_mirror"
   ],
   "rewardIdentity": {
    "stageRewardKey": "floor:50",
    "keySemantics": "conceptual reference to existing floor; do not create this as a new key",
    "newFirstKillIds": [],
    "newRewards": false,
    "guestDoesNotIssueBossFirstKill": false
   }
  },
  {
   "floor": 65,
   "domain": 2,
   "slot": 15,
   "encounterId": "F065",
   "role": "wall",
   "questionId": "Q4",
   "secondaryQuestionIds": [
    "Q2"
   ],
   "windowId": "WIN_Q4",
   "cueId": "AV_Q4",
   "bossId": null,
   "formation": [
    {
     "kind": "mob",
     "beastId": "grunt",
     "archetypeId": "blink_assassin",
     "count": 2,
     "placement": "lockedThreatLane",
     "hpShareBps": 10000
    }
   ],
   "placementWorld": {
    "layoutId": "sealed_cross",
    "anchorWorld": [
     [
      -3.2,
      0
     ],
     [
      2.2,
      1.6
     ],
     [
      -2,
      -1.2
     ]
    ],
    "mirrorX": true,
    "rule": "coordinates local to arena center; rotate neither collider nor target after locking",
    "stageNote": "同轮两次独立锁向，相距360刻；至少一条无须冲刺也能侧穿的安全走廊。"
   },
   "timing": {
    "firstTellTick": 168,
    "repeatEveryTicks": 1020,
    "telegraphTicks": 72,
    "windowTicks": 96,
    "closeOffsetTicks": 168,
    "deadlineTicks": 5400,
    "maxCycles": 5
   },
   "primaryParams": {
    "secondaryRootOffsetTicks": 360,
    "resolveAtOffsetsTicks": [
     168,
     528
    ],
    "rollsPerRoot": 1,
    "minimumNaturalPillars": 1,
    "minimumSafeLateralOffsetWorld": 1.15,
    "heroExitPolicy": "相应净距针对本次被点演员的身体中心；若点后排，玩家自身避让不算其脱线。应让真实后排在成段轨迹外，或让柱/合法代承者先成交。"
   },
   "autoPass": {
    "metric": "resolvedSurvivedAssaults",
    "op": ">=",
    "value": 1,
    "unit": "count",
    "where": "两次不同锁向中，真实躲避/化解/由合格者代承至少一次且主角仍存活；无第二根只记样本不全。",
    "sourceRule": "commit two separate castUIDs, outside trajectory approved",
    "anyOf": [
     {
      "metric": "resolvedSurvivedAssaults",
      "op": ">=",
      "value": 1,
      "where": "两次不同锁向中，真实躲避/化解/由合格者代承至少一次且主角仍存活；无第二根只记样本不全。"
     }
    ]
   },
   "mastery": {
    "metric": "twoRootSurvived",
    "op": ">=",
    "value": 1,
    "where": "两根均落地或合法取消；第二次命中的盾/红血前后值及原目标存活可追溯，首锁后再换防或留出第二次位移。",
    "manualWitnessType": "exam.ambush.reversed",
    "witnessRule": "manualWitnessType 是可选的单窗事实，只有满足 C3 同型 predicate 才发；不以关终mastery倒推或补发。该层mastery聚合按本行where与真实来源判断，不强制手动。"
   },
   "diagnosisKey": "v15.F65.Q4.explain",
   "routeIds": [
    "R_Q4_walk",
    "R_Q4_guard",
    "R_Q4_body"
   ],
   "rewardIdentity": {
    "stageRewardKey": "floor:65",
    "keySemantics": "conceptual reference to existing floor; do not create this as a new key",
    "newFirstKillIds": [],
    "newRewards": false,
    "guestDoesNotIssueBossFirstKill": false
   }
  },
  {
   "floor": 80,
   "domain": 2,
   "slot": 30,
   "encounterId": "F080",
   "role": "wall",
   "questionId": "Q7",
   "secondaryQuestionIds": [
    "Q1"
   ],
   "windowId": "WIN_Q7",
   "cueId": "AV_Q7",
   "bossId": null,
   "formation": [
    {
     "kind": "mob",
     "beastId": "archer",
     "archetypeId": "shaman_lantern",
     "count": 1,
     "placement": "visibleCaster",
     "hpShareBps": 4000
    },
    {
     "kind": "mob",
     "beastId": "brood",
     "archetypeId": "brood_mother",
     "count": 1,
     "placement": "escortOrThreatAnchor",
     "hpShareBps": 2000
    },
    {
     "kind": "mob",
     "beastId": "mite",
     "archetypeId": "swarm_mite",
     "count": 2,
     "placement": "markedPair",
     "hpShareBps": 4000
    }
   ],
   "placementWorld": {
    "layoutId": "two_lamps",
    "anchorWorld": [
     [
      -1.8,
      0
     ],
     [
      1.4,
      1.2
     ],
     [
      1.4,
      -1.2
     ]
    ],
    "mirrorX": true,
    "rule": "coordinates local to arena center; rotate neither collider nor target after locking",
    "stageNote": "活施术者标两只可清除实体；根记录点名身份，生命链/孵化计时不按光束帧数重复触发。"
   },
   "timing": {
    "firstTellTick": 168,
    "repeatEveryTicks": 840,
    "telegraphTicks": 64,
    "windowTicks": 84,
    "closeOffsetTicks": 148,
    "deadlineTicks": 5400,
    "maxCycles": 6
   },
   "primaryParams": {
    "markedTargets": 2,
    "deadlineToFeedOffsetTicks": 300,
    "maxFeedsPerCast": 1
   },
   "autoPass": {
    "metric": "deniedSupplyRounds",
    "op": ">=",
    "value": 1,
    "unit": "count",
    "where": "断掉一轮续命/生产，或同轮两名标记对象均有真实击破终局；自然到期/转场清屏无效。",
    "sourceRule": "two tagged targets OR true source cancelled before feed",
    "anyOf": [
     {
      "metric": "deniedSupplyRounds",
      "op": ">=",
      "value": 1,
      "where": "断掉一轮续命/生产，或同轮两名标记对象均有真实击破终局；自然到期/转场清屏无效。"
     }
    ]
   },
   "mastery": {
    "metric": "twoStoppedFeeds",
    "op": ">=",
    "value": 1,
    "where": "至少两轮、两种不同 castUID 的供给都被真正阻止；单轮抢杀只算击杀，不虚拟第二轮。",
    "manualWitnessType": "exam.lantern.cut",
    "witnessRule": "manualWitnessType 是可选的单窗事实，只有满足 C3 同型 predicate 才发；不以关终mastery倒推或补发。该层mastery聚合按本行where与真实来源判断，不强制手动。"
   },
   "diagnosisKey": "v15.F80.Q7.explain",
   "routeIds": [
    "R_Q7_killcaster",
    "R_Q7_cull",
    "R_Q7_cut"
   ],
   "rewardIdentity": {
    "stageRewardKey": "floor:80",
    "keySemantics": "conceptual reference to existing floor; do not create this as a new key",
    "newFirstKillIds": [],
    "newRewards": false,
    "guestDoesNotIssueBossFirstKill": false
   }
  },
  {
   "floor": 95,
   "domain": 2,
   "slot": 45,
   "encounterId": "F095",
   "role": "wall",
   "questionId": "Q5",
   "secondaryQuestionIds": [
    "Q3"
   ],
   "windowId": "WIN_Q5",
   "cueId": "AV_Q5",
   "bossId": null,
   "formation": [
    {
     "kind": "mob",
     "beastId": "shield",
     "archetypeId": "shield_guard",
     "count": 1,
     "placement": "centralPrincipal",
     "hpShareBps": 10000
    }
   ],
   "placementWorld": {
    "layoutId": "two_faces",
    "anchorWorld": [
     [
      0,
      0
     ],
     [
      2.45,
      0
     ],
     [
      -2.45,
      0
     ]
    ],
    "mirrorX": true,
    "rule": "coordinates local to arena center; rotate neither collider nor target after locking",
    "stageNote": "一具孤体，不派小怪供充能。两个相位朝向轮替，屏前显露偏侧与下一相位侧；露侧中心均可步行到。"
   },
   "timing": {
    "firstTellTick": 240,
    "repeatEveryTicks": 960,
    "telegraphTicks": 96,
    "windowTicks": 144,
    "closeOffsetTicks": 240,
    "deadlineTicks": 5400,
    "maxCycles": 6
   },
   "primaryParams": {
    "phaseIDs": [
     "A",
     "B"
    ],
    "phasePeriodTicks": 960,
    "phaseEpoch": "each new exposure obtains its own immutable generation",
    "repeatBreakNeeded": false,
    "spawnsFromMechanic": 0,
    "markedArrival": "可见、与露相不同的原生重击；合格陆墙仅处理这一下，否则横撤。",
    "optionalHeavy": {
     "root": "separateNativeHeavyCast",
     "offsetTicks": 96,
     "nominalReferenceEhpFraction": 0.28,
     "otherCasterOrNativeAuto": true,
     "gate": "Lu only if actual projected debit after other shields/mitigation reaches 0.25×hero maxHP; no paid wall in any native route"
    }
   },
   "autoPass": {
    "metric": "distinctExposedPhasesHit",
    "op": ">=",
    "value": 2,
    "unit": "count",
    "where": "两个不同 phaseID 的暴露体各至少一次真实正伤；打壳、走位、护盾、首相重复均不能顶替第二相。",
    "sourceRule": "two distinct exposed generations, positive actual hits",
    "anyOf": [
     {
      "metric": "distinctExposedPhasesHit",
      "op": ">=",
      "value": 2,
      "where": "两个不同 phaseID 的暴露体各至少一次真实正伤；打壳、走位、护盾、首相重复均不能顶替第二相。"
     }
    ]
   },
   "mastery": {
    "metric": "twoCleanPhaseHits",
    "op": ">=",
    "value": 1,
    "where": "两相各实击且均未在封闭侧浪费主攻；二相不迟于首轮再开交替相位；提前真杀记胜/未见相记NA。",
    "manualWitnessType": "exam.phase.contact",
    "witnessRule": "manualWitnessType 是可选的单窗事实，只有满足 C3 同型 predicate 才发；不以关终mastery倒推或补发。该层mastery聚合按本行where与真实来源判断，不强制手动。"
   },
   "diagnosisKey": "v15.F95.Q5.explain",
   "routeIds": [
    "R_Q5_rear",
    "R_Q5_orbit",
    "R_Q5_castoff",
    "R_Q5_wall"
   ],
   "rewardIdentity": {
    "stageRewardKey": "floor:95",
    "keySemantics": "conceptual reference to existing floor; do not create this as a new key",
    "newFirstKillIds": [],
    "newRewards": false,
    "guestDoesNotIssueBossFirstKill": false
   }
  },
  {
   "floor": 100,
   "domain": 2,
   "slot": 50,
   "encounterId": "F100",
   "role": "domainBoss",
   "questionId": "Q4",
   "secondaryQuestionIds": [
    "Q8"
   ],
   "windowId": "WIN_Q4",
   "cueId": "AV_Q4",
   "bossId": "tiger_king",
   "formation": [
    {
     "kind": "boss",
     "beastId": "wolf",
     "archetypeId": null,
     "bossId": "tiger_king",
     "count": 1,
     "placement": "centralPrincipal",
     "hpShareBps": 10000
    }
   ],
   "placementWorld": {
    "layoutId": "sealed_cross",
    "anchorWorld": [
     [
      -3.2,
      0
     ],
     [
      2.2,
      1.6
     ],
     [
      -2,
      -1.2
     ]
    ],
    "mirrorX": true,
    "rule": "coordinates local to arena center; rotate neither collider nor target after locking",
    "stageNote": "同轮两次独立锁向，相距360刻；至少一条无须冲刺也能侧穿的安全走廊。"
   },
   "timing": {
    "firstTellTick": 144,
    "repeatEveryTicks": 900,
    "telegraphTicks": 72,
    "windowTicks": 96,
    "closeOffsetTicks": 168,
    "deadlineTicks": 7200,
    "maxCycles": 8
   },
   "primaryParams": {
    "secondaryRootOffsetTicks": 360,
    "resolveAtOffsetsTicks": [
     168,
     528
    ],
    "rollsPerRoot": 1,
    "minimumNaturalPillars": 1,
    "impactGeometry": "locked_leap_disc_with_prior_body_block",
    "allowWorldBlock": true,
    "allowWhiteGuard": true,
    "allowWalkExit": true,
    "selectLiveBody": true,
    "explainSubset": "Q4 的时窗、有限压力与代承共享；鬼影昔日漏判只属于 blink_assassin，王不复制其瞬移。",
    "minimumSafeLateralOffsetWorld": 1.5,
    "leapDiscRadiiWorld": [
     0.82,
     1
    ],
    "coverResolution": "跃击按锁定平面投影走一次有向扫掠。若地形先相交，扑击止于柱前、取消落点圆；否则使用封存圆心/半径只判一次，禁双扣。",
    "heroExitPolicy": "相应净距针对本次被点演员的身体中心；若点后排，玩家自身避让不算其脱线。应让真实后排在成段轨迹外，或让柱/合法代承者先成交。"
   },
   "autoPass": {
    "metric": "resolvedSurvivedAssaults",
    "op": ">=",
    "value": 1,
    "unit": "count",
    "where": "两次不同锁向中，真实躲避/化解/由合格者代承至少一次且主角仍存活；无第二根只记样本不全。",
    "sourceRule": "commit two separate castUIDs, outside trajectory approved",
    "anyOf": [
     {
      "metric": "resolvedSurvivedAssaults",
      "op": ">=",
      "value": 1,
      "where": "两次不同锁向中，真实躲避/化解/由合格者代承至少一次且主角仍存活；无第二根只记样本不全。"
     }
    ]
   },
   "mastery": {
    "metric": "twoRootSurvived",
    "op": ">=",
    "value": 1,
    "where": "两根均落地或合法取消；第二次命中的盾/红血前后值及原目标存活可追溯，首锁后再换防或留出第二次位移。",
    "manualWitnessType": "exam.ambush.reversed",
    "witnessRule": "manualWitnessType 是可选的单窗事实，只有满足 C3 同型 predicate 才发；不以关终mastery倒推或补发。该层mastery聚合按本行where与真实来源判断，不强制手动。"
   },
   "diagnosisKey": "v15.F100.Q4.explain",
   "routeIds": [
    "R_Q4_walk",
    "R_Q4_guard",
    "R_Q4_body"
   ],
   "rewardIdentity": {
    "stageRewardKey": "floor:100",
    "keySemantics": "conceptual reference to existing floor; do not create this as a new key",
    "newFirstKillIds": [],
    "newRewards": false,
    "guestDoesNotIssueBossFirstKill": false
   }
  },
  {
   "floor": 115,
   "domain": 3,
   "slot": 15,
   "encounterId": "F115",
   "role": "wall",
   "questionId": "Q1",
   "secondaryQuestionIds": [
    "Q3"
   ],
   "windowId": "WIN_Q1",
   "cueId": "AV_Q1",
   "bossId": null,
   "formation": [
    {
     "kind": "mob",
     "beastId": "wolf",
     "archetypeId": "wolf_stalker",
     "count": 3,
     "placement": "cohortLane",
     "hpShareBps": 5000
    },
    {
     "kind": "mob",
     "beastId": "mite",
     "archetypeId": "swarm_mite",
     "count": 2,
     "placement": "cohortLane",
     "hpShareBps": 3333
    },
    {
     "kind": "mob",
     "beastId": "brood",
     "archetypeId": "bomber_spider",
     "count": 1,
     "placement": "cohortLane",
     "hpShareBps": 1667
    }
   ],
   "placementWorld": {
    "layoutId": "gate_cross",
    "anchorWorld": [
     [
      -4,
      2
     ],
     [
      -4,
      -2
     ],
     [
      4,
      2
     ],
     [
      4,
      -2
     ],
     [
      0,
      4
     ],
     [
      0,
      -4
     ]
    ],
    "mirrorX": false,
    "rule": "coordinates local to arena center; rotate neither collider nor target after locking",
    "stageNote": "六个可杀目标从三条斜线汇合。首轮各有同一批次 UID，不把王/尸体/第二批计入。"
   },
   "timing": {
    "firstTellTick": 120,
    "repeatEveryTicks": 720,
    "telegraphTicks": 72,
    "windowTicks": 120,
    "closeOffsetTicks": 192,
    "deadlineTicks": 5400,
    "maxCycles": 8
   },
   "primaryParams": {
    "batchSize": 6,
    "finishDeadlineOffsetTicks": 360,
    "cohortSpacingWorld": 1.4
   },
   "autoPass": {
    "metric": "cohortUniqueDefeats",
    "op": ">=",
    "value": 3,
    "unit": "count",
    "where": "首批开始后360刻内击破至少3个不同带标活体；下一波正常出，漏题不锁王。",
    "sourceRule": "nearest 3 valid live cohort UIDs",
    "anyOf": [
     {
      "metric": "cohortUniqueDefeats",
      "op": ">=",
      "value": 3,
      "where": "首批开始后360刻内击破至少3个不同带标活体；下一波正常出，漏题不锁王。"
     }
    ]
   },
   "mastery": {
    "metric": "cohortVolleyFinish",
    "op": ">=",
    "value": 1,
    "where": "聚线一击命中至少3个不同活体；240刻内另一原生攻击至少完成一次带标终结。",
    "manualWitnessType": "exam.cluster.contact",
    "witnessRule": "manualWitnessType 是可选的单窗事实，只有满足 C3 同型 predicate 才发；不以关终mastery倒推或补发。该层mastery聚合按本行where与真实来源判断，不强制手动。"
   },
   "diagnosisKey": "v15.F115.Q1.explain",
   "routeIds": [
    "R_Q1_rank",
    "R_Q1_band",
    "R_Q1_fuse"
   ],
   "rewardIdentity": {
    "stageRewardKey": "floor:115",
    "keySemantics": "conceptual reference to existing floor; do not create this as a new key",
    "newFirstKillIds": [],
    "newRewards": false,
    "guestDoesNotIssueBossFirstKill": false
   }
  },
  {
   "floor": 130,
   "domain": 3,
   "slot": 30,
   "encounterId": "F130",
   "role": "wall",
   "questionId": "Q8",
   "secondaryQuestionIds": [
    "Q4"
   ],
   "windowId": "WIN_Q8",
   "cueId": "AV_Q8",
   "bossId": null,
   "formation": [
    {
     "kind": "mob",
     "beastId": "archer",
     "archetypeId": "archer_spirit",
     "count": 2,
     "placement": "separatedFiringPoints",
     "hpShareBps": 10000
    }
   ],
   "placementWorld": {
    "layoutId": "spaced_fan",
    "anchorWorld": [
     [
      -2.8,
      0
     ],
     [
      2.8,
      0
     ],
     [
      0,
      1.5
     ]
    ],
    "mirrorX": false,
    "rule": "coordinates local to arena center; rotate neither collider nor target after locking",
    "stageNote": "弹列有真弹序号，永留一条≥1.2wu无冲刺安全扇；可拆场景挡片挡一发，地火/激光不计。"
   },
   "timing": {
    "firstTellTick": 120,
    "repeatEveryTicks": 840,
    "telegraphTicks": 60,
    "windowTicks": 72,
    "closeOffsetTicks": 132,
    "deadlineTicks": 5400,
    "maxCycles": 7
   },
   "primaryParams": {
    "minimumFreeGapWidthWorld": 1.2,
    "maxNativeProjectileParentsPerVolley": 5,
    "coverDurability": 1,
    "returnCore": {
     "kind": "live_emitter_part",
     "entityBind": "以原生射手/在场域王作为已计入本关预算的活核；cast封存時将 emitterUID 与其可打的 originPartUID 和 phaseID 绑定，不额外生新血条。",
     "validFromOffsetTicks": 60,
     "launchWindowEndExclusiveTicks": 132,
     "flightMaxTicks": 96,
     "coreRadiusWorld": 0.45,
     "accept": "由实际截到的那一枚可截原生弹消费一次根，保留parentID。派生返线与仍活、同相、未换代核的当刻身体真正相交，造成正作用才发exam.return.contact；最长飞行96刻，过期、错线、空屏或源死亡只保留原真实截弹。",
     "score": "真实走隙/擦弹/截弹可过及格或按本关where达两轮汇总精通，但它们不能自行触发exam.return.contact。"
    }
   },
   "autoPass": {
    "metric": "liveVolleysAnswered",
    "op": ">=",
    "value": 1,
    "unit": "count",
    "where": "真弹列激活后穿出缺口、截住一枚真弹，或一次有记录的擦弹（射线之外原地站不计）。",
    "sourceRule": "active native projectile, crossing, graze or interception",
    "anyOf": [
     {
      "metric": "liveVolleysAnswered",
      "op": ">=",
      "value": 1,
      "where": "真弹列激活后穿出缺口、截住一枚真弹，或一次有记录的擦弹（射线之外原地站不计）。"
     }
    ]
   },
   "mastery": {
    "metric": "twoSafeVolleys",
    "op": ">=",
    "value": 1,
    "where": "两轮不同 castUID 或扇序均安全，且有至少一枚可追踪的正向拦截/擦弹/反线；空屏点技能记拒绝。",
    "manualWitnessType": "exam.return.contact",
    "witnessRule": "manualWitnessType 是可选的单窗事实，只有满足 C3 同型 predicate 才发；不以关终mastery倒推或补发。该层mastery聚合按本行where与真实来源判断，不强制手动。"
   },
   "diagnosisKey": "v15.F130.Q8.explain",
   "routeIds": [
    "R_Q8_gap",
    "R_Q8_graze",
    "R_Q8_mirror"
   ],
   "rewardIdentity": {
    "stageRewardKey": "floor:130",
    "keySemantics": "conceptual reference to existing floor; do not create this as a new key",
    "newFirstKillIds": [],
    "newRewards": false,
    "guestDoesNotIssueBossFirstKill": false
   }
  },
  {
   "floor": 145,
   "domain": 3,
   "slot": 45,
   "encounterId": "F145",
   "role": "wall",
   "questionId": "Q6",
   "secondaryQuestionIds": [
    "Q2"
   ],
   "windowId": "WIN_Q6",
   "cueId": "AV_Q6",
   "bossId": null,
   "formation": [
    {
     "kind": "mob",
     "beastId": "archer",
     "archetypeId": "laser_obelisk",
     "count": 2,
     "placement": "pairedBreakableParts",
     "hpShareBps": 6666
    },
    {
     "kind": "mob",
     "beastId": "archer",
     "archetypeId": "shaman_lantern",
     "count": 1,
     "placement": "visibleCaster",
     "hpShareBps": 3334
    }
   ],
   "placementWorld": {
    "layoutId": "part_cast",
    "anchorWorld": [
     [
      -2,
      0
     ],
     [
      2.1,
      0
     ],
     [
      0,
      1.2
     ]
    ],
    "mirrorX": false,
    "rule": "coordinates local to arena center; rotate neither collider nor target after locking",
    "stageNote": "两枚可选部件 + 可取消的守部件者与可站断的近端开关；本体或免控的仪式不直接吃硬断。"
   },
   "timing": {
    "firstTellTick": 120,
    "repeatEveryTicks": 960,
    "telegraphTicks": 72,
    "windowTicks": 96,
    "closeOffsetTicks": 168,
    "deadlineTicks": 5400,
    "maxCycles": 6
   },
   "primaryParams": {
    "targetableParts": 2,
    "nativeInterruptibleCustodians": 1,
    "nearSwitchHoldTicks": 72,
    "switchRadiusWorld": 0.8,
    "castDeadlineOffsetTicks": 300,
    "fullMasteryCutoffOffsetTicks": 240,
    "auxiliaryWriteRule": "站印达标：部件关闭且绑定次要cast由active转cancelled；只走原生及格，不伪报manual击破"
   },
   "autoPass": {
    "metric": "componentOrCastStops",
    "op": ">=",
    "value": 1,
    "unit": "count",
    "where": "一枚有实体UID的部件被破/关闭，或可断副读条正式取消；只记部分阻断，绝不跳过剩余部件。",
    "sourceRule": "target part UID, actual disable, not global boss interrupt",
    "anyOf": [
     {
      "metric": "componentOrCastStops",
      "op": ">=",
      "value": 1,
      "where": "一枚有实体UID的部件被破/关闭，或可断副读条正式取消；只记部分阻断，绝不跳过剩余部件。"
     }
    ]
   },
   "mastery": {
    "metric": "allPartsClosedEarly",
    "op": ">=",
    "value": 1,
    "where": "同一次 castUID 的两枚部件均实际关闭，最后一枚在明确截止前≥60刻关闭；看见特效不算断法。",
    "manualWitnessType": "exam.part.denied",
    "witnessRule": "manualWitnessType 是可选的单窗事实，只有满足 C3 同型 predicate 才发；不以关终mastery倒推或补发。该层mastery聚合按本行where与真实来源判断，不强制手动。"
   },
   "diagnosisKey": "v15.F145.Q6.explain",
   "routeIds": [
    "R_Q6_part",
    "R_Q6_switchplate",
    "R_Q6_agent"
   ],
   "rewardIdentity": {
    "stageRewardKey": "floor:145",
    "keySemantics": "conceptual reference to existing floor; do not create this as a new key",
    "newFirstKillIds": [],
    "newRewards": false,
    "guestDoesNotIssueBossFirstKill": false
   }
  },
  {
   "floor": 150,
   "domain": 3,
   "slot": 50,
   "encounterId": "F150",
   "role": "domainBoss",
   "questionId": "Q7",
   "secondaryQuestionIds": [
    "Q1"
   ],
   "windowId": "WIN_Q7",
   "cueId": "AV_Q7",
   "bossId": "lantern_ape",
   "formation": [
    {
     "kind": "boss",
     "beastId": "brood",
     "archetypeId": null,
     "bossId": "lantern_ape",
     "count": 1,
     "placement": "centralPrincipal",
     "hpShareBps": 7500
    },
    {
     "kind": "mob",
     "beastId": "archer",
     "archetypeId": "shaman_lantern",
     "count": 1,
     "placement": "visibleCaster",
     "hpShareBps": 1250
    },
    {
     "kind": "mob",
     "beastId": "mite",
     "archetypeId": "swarm_mite",
     "count": 2,
     "placement": "markedPair",
     "hpShareBps": 1250
    }
   ],
   "placementWorld": {
    "layoutId": "two_lamps",
    "anchorWorld": [
     [
      -1.8,
      0
     ],
     [
      1.4,
      1.2
     ],
     [
      1.4,
      -1.2
     ]
    ],
    "mirrorX": false,
    "rule": "coordinates local to arena center; rotate neither collider nor target after locking",
    "stageNote": "活施术者标两只可清除实体；根记录点名身份，生命链/孵化计时不按光束帧数重复触发。"
   },
   "timing": {
    "firstTellTick": 168,
    "repeatEveryTicks": 960,
    "telegraphTicks": 64,
    "windowTicks": 84,
    "closeOffsetTicks": 148,
    "deadlineTicks": 7200,
    "maxCycles": 8
   },
   "primaryParams": {
    "markedTargets": 2,
    "deadlineToFeedOffsetTicks": 300,
    "maxFeedsPerCast": 1
   },
   "autoPass": {
    "metric": "deniedSupplyRounds",
    "op": ">=",
    "value": 1,
    "unit": "count",
    "where": "断掉一轮续命/生产，或同轮两名标记对象均有真实击破终局；自然到期/转场清屏无效。",
    "sourceRule": "two tagged targets OR true source cancelled before feed",
    "anyOf": [
     {
      "metric": "deniedSupplyRounds",
      "op": ">=",
      "value": 1,
      "where": "断掉一轮续命/生产，或同轮两名标记对象均有真实击破终局；自然到期/转场清屏无效。"
     }
    ]
   },
   "mastery": {
    "metric": "twoStoppedFeeds",
    "op": ">=",
    "value": 1,
    "where": "至少两轮、两种不同 castUID 的供给都被真正阻止；单轮抢杀只算击杀，不虚拟第二轮。",
    "manualWitnessType": "exam.lantern.cut",
    "witnessRule": "manualWitnessType 是可选的单窗事实，只有满足 C3 同型 predicate 才发；不以关终mastery倒推或补发。该层mastery聚合按本行where与真实来源判断，不强制手动。"
   },
   "diagnosisKey": "v15.F150.Q7.explain",
   "routeIds": [
    "R_Q7_killcaster",
    "R_Q7_cull",
    "R_Q7_cut"
   ],
   "rewardIdentity": {
    "stageRewardKey": "floor:150",
    "keySemantics": "conceptual reference to existing floor; do not create this as a new key",
    "newFirstKillIds": [],
    "newRewards": false,
    "guestDoesNotIssueBossFirstKill": false
   }
  },
  {
   "floor": 165,
   "domain": 4,
   "slot": 15,
   "encounterId": "F165",
   "role": "wall",
   "questionId": "Q2",
   "secondaryQuestionIds": [
    "Q7"
   ],
   "windowId": "WIN_Q2",
   "cueId": "AV_Q2",
   "bossId": null,
   "formation": [
    {
     "kind": "mob",
     "beastId": "archer",
     "archetypeId": "archer_spirit",
     "count": 1,
     "placement": "separatedFiringPoints",
     "hpShareBps": 1666
    },
    {
     "kind": "mob",
     "beastId": "archer",
     "archetypeId": "shaman_lantern",
     "count": 1,
     "placement": "visibleCaster",
     "hpShareBps": 3333
    },
    {
     "kind": "mob",
     "beastId": "shield",
     "archetypeId": "shield_guard",
     "count": 1,
     "placement": "escortOrThreatAnchor",
     "hpShareBps": 5001
    }
   ],
   "placementWorld": {
    "layoutId": "split_sight",
    "anchorWorld": [
     [
      -3.1,
      1.8
     ],
     [
      3.1,
      -1.8
     ],
     [
      -0.6,
      0.4
     ]
    ],
    "mirrorX": true,
    "rule": "coordinates local to arena center; rotate neither collider nor target after locking",
    "stageNote": "两端各一个独立活射源/施术点，距离≥5wu；中央有半宽0.45、高1.15wu的有限掩体，保留侧路。"
   },
   "timing": {
    "firstTellTick": 144,
    "repeatEveryTicks": 960,
    "telegraphTicks": 80,
    "windowTicks": 96,
    "closeOffsetTicks": 176,
    "deadlineTicks": 5400,
    "maxCycles": 6
   },
   "primaryParams": {
    "minimumFiringPointSeparationWorld": 5,
    "coverDurability": 2,
    "minimumLiveProjectiles": 2
   },
   "autoPass": {
    "metric": "remoteThreatsStopped",
    "op": ">=",
    "value": 1,
    "unit": "count",
    "where": "同轮止住其一（真击破或合法中断），或同发射轮让掩体/合法拦截消去2枚原生弹。",
    "sourceRule": "visible interruptible source or actual obstacle intercept",
    "anyOf": [
     {
      "metric": "remoteThreatsStopped",
      "op": ">=",
      "value": 1,
      "where": "同一原生远点施术者在实际活动的读条/发射前被击破或正式中断"
     },
     {
      "metric": "destroyedProjectileCount",
      "op": ">=",
      "value": 2,
      "sameVolley": true,
      "distinct": "projectileUID",
      "where": "同源同轮两枚真实原生箭被已登记拦截者/活柱销毁，未触弹的躲避不算。"
     }
    ]
   },
   "mastery": {
    "metric": "twoSourcesStopped",
    "op": ">=",
    "value": 1,
    "where": "先阻第一源，再在360刻内对第二个不同源造成有效阻断/终结；无第二源则NA。",
    "manualWitnessType": "exam.backline.cut",
    "witnessRule": "manualWitnessType 是可选的单窗事实，只有满足 C3 同型 predicate 才发；不以关终mastery倒推或补发。该层mastery聚合按本行where与真实来源判断，不强制手动。"
   },
   "diagnosisKey": "v15.F165.Q2.explain",
   "routeIds": [
    "R_Q2_flank",
    "R_Q2_cover",
    "R_Q2_windup"
   ],
   "rewardIdentity": {
    "stageRewardKey": "floor:165",
    "keySemantics": "conceptual reference to existing floor; do not create this as a new key",
    "newFirstKillIds": [],
    "newRewards": false,
    "guestDoesNotIssueBossFirstKill": false
   }
  },
  {
   "floor": 180,
   "domain": 4,
   "slot": 30,
   "encounterId": "F180",
   "role": "wall",
   "questionId": "Q4",
   "secondaryQuestionIds": [
    "Q3"
   ],
   "windowId": "WIN_Q4",
   "cueId": "AV_Q4",
   "bossId": null,
   "formation": [
    {
     "kind": "mob",
     "beastId": "grunt",
     "archetypeId": "blink_assassin",
     "count": 2,
     "placement": "lockedThreatLane",
     "hpShareBps": 4000
    },
    {
     "kind": "mob",
     "beastId": "shield",
     "archetypeId": "shield_guard",
     "count": 1,
     "placement": "lockedThreatLane",
     "hpShareBps": 6000
    }
   ],
   "placementWorld": {
    "layoutId": "sealed_cross",
    "anchorWorld": [
     [
      -3.2,
      0
     ],
     [
      2.2,
      1.6
     ],
     [
      -2,
      -1.2
     ]
    ],
    "mirrorX": true,
    "rule": "coordinates local to arena center; rotate neither collider nor target after locking",
    "stageNote": "同轮两次独立锁向，相距360刻；至少一条无须冲刺也能侧穿的安全走廊。"
   },
   "timing": {
    "firstTellTick": 144,
    "repeatEveryTicks": 900,
    "telegraphTicks": 72,
    "windowTicks": 96,
    "closeOffsetTicks": 168,
    "deadlineTicks": 5400,
    "maxCycles": 6
   },
   "primaryParams": {
    "secondaryRootOffsetTicks": 360,
    "resolveAtOffsetsTicks": [
     168,
     528
    ],
    "rollsPerRoot": 1,
    "minimumNaturalPillars": 1,
    "minimumSafeLateralOffsetWorld": 1.15,
    "heroExitPolicy": "相应净距针对本次被点演员的身体中心；若点后排，玩家自身避让不算其脱线。应让真实后排在成段轨迹外，或让柱/合法代承者先成交。"
   },
   "autoPass": {
    "metric": "resolvedSurvivedAssaults",
    "op": ">=",
    "value": 1,
    "unit": "count",
    "where": "两次不同锁向中，真实躲避/化解/由合格者代承至少一次且主角仍存活；无第二根只记样本不全。",
    "sourceRule": "commit two separate castUIDs, outside trajectory approved",
    "anyOf": [
     {
      "metric": "resolvedSurvivedAssaults",
      "op": ">=",
      "value": 1,
      "where": "两次不同锁向中，真实躲避/化解/由合格者代承至少一次且主角仍存活；无第二根只记样本不全。"
     }
    ]
   },
   "mastery": {
    "metric": "twoRootSurvived",
    "op": ">=",
    "value": 1,
    "where": "两根均落地或合法取消；第二次命中的盾/红血前后值及原目标存活可追溯，首锁后再换防或留出第二次位移。",
    "manualWitnessType": "exam.ambush.reversed",
    "witnessRule": "manualWitnessType 是可选的单窗事实，只有满足 C3 同型 predicate 才发；不以关终mastery倒推或补发。该层mastery聚合按本行where与真实来源判断，不强制手动。"
   },
   "diagnosisKey": "v15.F180.Q4.explain",
   "routeIds": [
    "R_Q4_walk",
    "R_Q4_guard",
    "R_Q4_body"
   ],
   "rewardIdentity": {
    "stageRewardKey": "floor:180",
    "keySemantics": "conceptual reference to existing floor; do not create this as a new key",
    "newFirstKillIds": [],
    "newRewards": false,
    "guestDoesNotIssueBossFirstKill": false
   }
  },
  {
   "floor": 195,
   "domain": 4,
   "slot": 45,
   "encounterId": "F195",
   "role": "guest",
   "questionId": "Q1",
   "secondaryQuestionIds": [
    "Q7"
   ],
   "windowId": "WIN_Q1",
   "cueId": "AV_Q1",
   "bossId": "calamity_lotus",
   "formation": [
    {
     "kind": "boss",
     "beastId": "brood",
     "archetypeId": null,
     "bossId": "calamity_lotus",
     "count": 1,
     "placement": "centralPrincipal",
     "hpShareBps": 6666
    },
    {
     "kind": "mob",
     "beastId": "mite",
     "archetypeId": "swarm_mite",
     "count": 3,
     "placement": "cohortLane",
     "hpShareBps": 1666
    },
    {
     "kind": "mob",
     "beastId": "brood",
     "archetypeId": "bomber_spider",
     "count": 2,
     "placement": "cohortLane",
     "hpShareBps": 1111
    },
    {
     "kind": "mob",
     "beastId": "wolf",
     "archetypeId": "wolf_stalker",
     "count": 1,
     "placement": "cohortLane",
     "hpShareBps": 557
    }
   ],
   "placementWorld": {
    "layoutId": "gate_cross",
    "anchorWorld": [
     [
      -4,
      2
     ],
     [
      -4,
      -2
     ],
     [
      4,
      2
     ],
     [
      4,
      -2
     ],
     [
      0,
      4
     ],
     [
      0,
      -4
     ]
    ],
    "mirrorX": true,
    "rule": "coordinates local to arena center; rotate neither collider nor target after locking",
    "stageNote": "六个可杀目标从三条斜线汇合。首轮各有同一批次 UID，不把王/尸体/第二批计入。"
   },
   "timing": {
    "firstTellTick": 144,
    "repeatEveryTicks": 840,
    "telegraphTicks": 72,
    "windowTicks": 120,
    "closeOffsetTicks": 192,
    "deadlineTicks": 5400,
    "maxCycles": 7
   },
   "primaryParams": {
    "batchSize": 6,
    "finishDeadlineOffsetTicks": 360,
    "cohortSpacingWorld": 1.4
   },
   "autoPass": {
    "metric": "cohortUniqueDefeats",
    "op": ">=",
    "value": 3,
    "unit": "count",
    "where": "首批开始后360刻内击破至少3个不同带标活体；下一波正常出，漏题不锁王。",
    "sourceRule": "nearest 3 valid live cohort UIDs",
    "anyOf": [
     {
      "metric": "cohortUniqueDefeats",
      "op": ">=",
      "value": 3,
      "where": "首批开始后360刻内击破至少3个不同带标活体；下一波正常出，漏题不锁王。"
     }
    ]
   },
   "mastery": {
    "metric": "cohortVolleyFinish",
    "op": ">=",
    "value": 1,
    "where": "聚线一击命中至少3个不同活体；240刻内另一原生攻击至少完成一次带标终结。",
    "manualWitnessType": "exam.cluster.contact",
    "witnessRule": "manualWitnessType 是可选的单窗事实，只有满足 C3 同型 predicate 才发；不以关终mastery倒推或补发。该层mastery聚合按本行where与真实来源判断，不强制手动。"
   },
   "diagnosisKey": "v15.F195.Q1.explain",
   "routeIds": [
    "R_Q1_rank",
    "R_Q1_band",
    "R_Q1_fuse"
   ],
   "rewardIdentity": {
    "stageRewardKey": "floor:195",
    "keySemantics": "conceptual reference to existing floor; do not create this as a new key",
    "newFirstKillIds": [],
    "newRewards": false,
    "guestDoesNotIssueBossFirstKill": true
   }
  },
  {
   "floor": 200,
   "domain": 4,
   "slot": 50,
   "encounterId": "F200",
   "role": "domainBoss",
   "questionId": "Q6",
   "secondaryQuestionIds": [
    "Q8"
   ],
   "windowId": "WIN_Q6",
   "cueId": "AV_Q6",
   "bossId": "bone_furnace",
   "formation": [
    {
     "kind": "boss",
     "beastId": "archer",
     "archetypeId": null,
     "bossId": "bone_furnace",
     "count": 1,
     "placement": "centralPrincipal",
     "hpShareBps": 6666
    },
    {
     "kind": "mob",
     "beastId": "archer",
     "archetypeId": "laser_obelisk",
     "count": 2,
     "placement": "pairedBreakableParts",
     "hpShareBps": 2222
    },
    {
     "kind": "mob",
     "beastId": "archer",
     "archetypeId": "shaman_lantern",
     "count": 1,
     "placement": "visibleCaster",
     "hpShareBps": 1112
    }
   ],
   "placementWorld": {
    "layoutId": "part_cast",
    "anchorWorld": [
     [
      -2,
      0
     ],
     [
      2.1,
      0
     ],
     [
      0,
      1.2
     ]
    ],
    "mirrorX": true,
    "rule": "coordinates local to arena center; rotate neither collider nor target after locking",
    "stageNote": "两枚可选部件 + 可取消的守部件者与可站断的近端开关；本体或免控的仪式不直接吃硬断。"
   },
   "timing": {
    "firstTellTick": 120,
    "repeatEveryTicks": 960,
    "telegraphTicks": 72,
    "windowTicks": 96,
    "closeOffsetTicks": 168,
    "deadlineTicks": 7200,
    "maxCycles": 8
   },
   "primaryParams": {
    "targetableParts": 2,
    "nativeInterruptibleCustodians": 1,
    "nearSwitchHoldTicks": 72,
    "switchRadiusWorld": 0.8,
    "castDeadlineOffsetTicks": 300,
    "fullMasteryCutoffOffsetTicks": 240,
    "auxiliaryWriteRule": "站印达标：部件关闭且绑定次要cast由active转cancelled；只走原生及格，不伪报manual击破"
   },
   "autoPass": {
    "metric": "componentOrCastStops",
    "op": ">=",
    "value": 1,
    "unit": "count",
    "where": "一枚有实体UID的部件被破/关闭，或可断副读条正式取消；只记部分阻断，绝不跳过剩余部件。",
    "sourceRule": "target part UID, actual disable, not global boss interrupt",
    "anyOf": [
     {
      "metric": "componentOrCastStops",
      "op": ">=",
      "value": 1,
      "where": "一枚有实体UID的部件被破/关闭，或可断副读条正式取消；只记部分阻断，绝不跳过剩余部件。"
     }
    ]
   },
   "mastery": {
    "metric": "allPartsClosedEarly",
    "op": ">=",
    "value": 1,
    "where": "同一次 castUID 的两枚部件均实际关闭，最后一枚在明确截止前≥60刻关闭；看见特效不算断法。",
    "manualWitnessType": "exam.part.denied",
    "witnessRule": "manualWitnessType 是可选的单窗事实，只有满足 C3 同型 predicate 才发；不以关终mastery倒推或补发。该层mastery聚合按本行where与真实来源判断，不强制手动。"
   },
   "diagnosisKey": "v15.F200.Q6.explain",
   "routeIds": [
    "R_Q6_part",
    "R_Q6_switchplate",
    "R_Q6_agent"
   ],
   "rewardIdentity": {
    "stageRewardKey": "floor:200",
    "keySemantics": "conceptual reference to existing floor; do not create this as a new key",
    "newFirstKillIds": [],
    "newRewards": false,
    "guestDoesNotIssueBossFirstKill": false
   }
  },
  {
   "floor": 215,
   "domain": 5,
   "slot": 15,
   "encounterId": "F215",
   "role": "wall",
   "questionId": "Q7",
   "secondaryQuestionIds": [
    "Q2"
   ],
   "windowId": "WIN_Q7",
   "cueId": "AV_Q7",
   "bossId": null,
   "formation": [
    {
     "kind": "mob",
     "beastId": "brood",
     "archetypeId": "brood_mother",
     "count": 1,
     "placement": "escortOrThreatAnchor",
     "hpShareBps": 2000
    },
    {
     "kind": "mob",
     "beastId": "archer",
     "archetypeId": "shaman_lantern",
     "count": 1,
     "placement": "visibleCaster",
     "hpShareBps": 4000
    },
    {
     "kind": "mob",
     "beastId": "wolf",
     "archetypeId": "wolf_stalker",
     "count": 2,
     "placement": "markedPair",
     "hpShareBps": 4000
    }
   ],
   "placementWorld": {
    "layoutId": "two_lamps",
    "anchorWorld": [
     [
      -1.8,
      0
     ],
     [
      1.4,
      1.2
     ],
     [
      1.4,
      -1.2
     ]
    ],
    "mirrorX": false,
    "rule": "coordinates local to arena center; rotate neither collider nor target after locking",
    "stageNote": "活施术者标两只可清除实体；根记录点名身份，生命链/孵化计时不按光束帧数重复触发。"
   },
   "timing": {
    "firstTellTick": 168,
    "repeatEveryTicks": 840,
    "telegraphTicks": 64,
    "windowTicks": 84,
    "closeOffsetTicks": 148,
    "deadlineTicks": 5400,
    "maxCycles": 6
   },
   "primaryParams": {
    "markedTargets": 2,
    "deadlineToFeedOffsetTicks": 300,
    "maxFeedsPerCast": 1
   },
   "autoPass": {
    "metric": "deniedSupplyRounds",
    "op": ">=",
    "value": 1,
    "unit": "count",
    "where": "断掉一轮续命/生产，或同轮两名标记对象均有真实击破终局；自然到期/转场清屏无效。",
    "sourceRule": "two tagged targets OR true source cancelled before feed",
    "anyOf": [
     {
      "metric": "deniedSupplyRounds",
      "op": ">=",
      "value": 1,
      "where": "断掉一轮续命/生产，或同轮两名标记对象均有真实击破终局；自然到期/转场清屏无效。"
     }
    ]
   },
   "mastery": {
    "metric": "twoStoppedFeeds",
    "op": ">=",
    "value": 1,
    "where": "至少两轮、两种不同 castUID 的供给都被真正阻止；单轮抢杀只算击杀，不虚拟第二轮。",
    "manualWitnessType": "exam.lantern.cut",
    "witnessRule": "manualWitnessType 是可选的单窗事实，只有满足 C3 同型 predicate 才发；不以关终mastery倒推或补发。该层mastery聚合按本行where与真实来源判断，不强制手动。"
   },
   "diagnosisKey": "v15.F215.Q7.explain",
   "routeIds": [
    "R_Q7_killcaster",
    "R_Q7_cull",
    "R_Q7_cut"
   ],
   "rewardIdentity": {
    "stageRewardKey": "floor:215",
    "keySemantics": "conceptual reference to existing floor; do not create this as a new key",
    "newFirstKillIds": [],
    "newRewards": false,
    "guestDoesNotIssueBossFirstKill": false
   }
  },
  {
   "floor": 230,
   "domain": 5,
   "slot": 30,
   "encounterId": "F230",
   "role": "wall",
   "questionId": "Q5",
   "secondaryQuestionIds": [
    "Q4"
   ],
   "windowId": "WIN_Q5",
   "cueId": "AV_Q5",
   "bossId": null,
   "formation": [
    {
     "kind": "mob",
     "beastId": "shield",
     "archetypeId": "juggernaut_ram",
     "count": 1,
     "placement": "centralPrincipal",
     "hpShareBps": 10000
    }
   ],
   "placementWorld": {
    "layoutId": "two_faces",
    "anchorWorld": [
     [
      0,
      0
     ],
     [
      2.45,
      0
     ],
     [
      -2.45,
      0
     ]
    ],
    "mirrorX": false,
    "rule": "coordinates local to arena center; rotate neither collider nor target after locking",
    "stageNote": "一具孤体，不派小怪供充能。两个相位朝向轮替，屏前显露偏侧与下一相位侧；露侧中心均可步行到。"
   },
   "timing": {
    "firstTellTick": 240,
    "repeatEveryTicks": 960,
    "telegraphTicks": 96,
    "windowTicks": 144,
    "closeOffsetTicks": 240,
    "deadlineTicks": 5400,
    "maxCycles": 6
   },
   "primaryParams": {
    "phaseIDs": [
     "A",
     "B"
    ],
    "phasePeriodTicks": 960,
    "phaseEpoch": "each new exposure obtains its own immutable generation",
    "repeatBreakNeeded": false,
    "spawnsFromMechanic": 0,
    "markedArrival": "可见、与露相不同的原生重击；合格陆墙仅处理这一下，否则横撤。",
    "optionalHeavy": {
     "root": "separateNativeHeavyCast",
     "offsetTicks": 96,
     "nominalReferenceEhpFraction": 0.28,
     "otherCasterOrNativeAuto": true,
     "gate": "Lu only if actual projected debit after other shields/mitigation reaches 0.25×hero maxHP; no paid wall in any native route"
    }
   },
   "autoPass": {
    "metric": "distinctExposedPhasesHit",
    "op": ">=",
    "value": 2,
    "unit": "count",
    "where": "两个不同 phaseID 的暴露体各至少一次真实正伤；打壳、走位、护盾、首相重复均不能顶替第二相。",
    "sourceRule": "two distinct exposed generations, positive actual hits",
    "anyOf": [
     {
      "metric": "distinctExposedPhasesHit",
      "op": ">=",
      "value": 2,
      "where": "两个不同 phaseID 的暴露体各至少一次真实正伤；打壳、走位、护盾、首相重复均不能顶替第二相。"
     }
    ]
   },
   "mastery": {
    "metric": "twoCleanPhaseHits",
    "op": ">=",
    "value": 1,
    "where": "两相各实击且均未在封闭侧浪费主攻；二相不迟于首轮再开交替相位；提前真杀记胜/未见相记NA。",
    "manualWitnessType": "exam.phase.contact",
    "witnessRule": "manualWitnessType 是可选的单窗事实，只有满足 C3 同型 predicate 才发；不以关终mastery倒推或补发。该层mastery聚合按本行where与真实来源判断，不强制手动。"
   },
   "diagnosisKey": "v15.F230.Q5.explain",
   "routeIds": [
    "R_Q5_rear",
    "R_Q5_orbit",
    "R_Q5_castoff",
    "R_Q5_wall"
   ],
   "rewardIdentity": {
    "stageRewardKey": "floor:230",
    "keySemantics": "conceptual reference to existing floor; do not create this as a new key",
    "newFirstKillIds": [],
    "newRewards": false,
    "guestDoesNotIssueBossFirstKill": false
   }
  },
  {
   "floor": 245,
   "domain": 5,
   "slot": 45,
   "encounterId": "F245",
   "role": "wall",
   "questionId": "Q8",
   "secondaryQuestionIds": [
    "Q2"
   ],
   "windowId": "WIN_Q8",
   "cueId": "AV_Q8",
   "bossId": null,
   "formation": [
    {
     "kind": "mob",
     "beastId": "archer",
     "archetypeId": "archer_spirit",
     "count": 3,
     "placement": "separatedFiringPoints",
     "hpShareBps": 10000
    }
   ],
   "placementWorld": {
    "layoutId": "spaced_fan",
    "anchorWorld": [
     [
      -2.8,
      0
     ],
     [
      2.8,
      0
     ],
     [
      0,
      1.5
     ]
    ],
    "mirrorX": false,
    "rule": "coordinates local to arena center; rotate neither collider nor target after locking",
    "stageNote": "弹列有真弹序号，永留一条≥1.2wu无冲刺安全扇；可拆场景挡片挡一发，地火/激光不计。"
   },
   "timing": {
    "firstTellTick": 168,
    "repeatEveryTicks": 720,
    "telegraphTicks": 60,
    "windowTicks": 72,
    "closeOffsetTicks": 132,
    "deadlineTicks": 5400,
    "maxCycles": 8
   },
   "primaryParams": {
    "minimumFreeGapWidthWorld": 1.2,
    "maxNativeProjectileParentsPerVolley": 5,
    "coverDurability": 1,
    "returnCore": {
     "kind": "live_emitter_part",
     "entityBind": "以原生射手/在场域王作为已计入本关预算的活核；cast封存時将 emitterUID 与其可打的 originPartUID 和 phaseID 绑定，不额外生新血条。",
     "validFromOffsetTicks": 60,
     "launchWindowEndExclusiveTicks": 132,
     "flightMaxTicks": 96,
     "coreRadiusWorld": 0.45,
     "accept": "由实际截到的那一枚可截原生弹消费一次根，保留parentID。派生返线与仍活、同相、未换代核的当刻身体真正相交，造成正作用才发exam.return.contact；最长飞行96刻，过期、错线、空屏或源死亡只保留原真实截弹。",
     "score": "真实走隙/擦弹/截弹可过及格或按本关where达两轮汇总精通，但它们不能自行触发exam.return.contact。"
    }
   },
   "autoPass": {
    "metric": "liveVolleysAnswered",
    "op": ">=",
    "value": 1,
    "unit": "count",
    "where": "真弹列激活后穿出缺口、截住一枚真弹，或一次有记录的擦弹（射线之外原地站不计）。",
    "sourceRule": "active native projectile, crossing, graze or interception",
    "anyOf": [
     {
      "metric": "liveVolleysAnswered",
      "op": ">=",
      "value": 1,
      "where": "真弹列激活后穿出缺口、截住一枚真弹，或一次有记录的擦弹（射线之外原地站不计）。"
     }
    ]
   },
   "mastery": {
    "metric": "twoSafeVolleys",
    "op": ">=",
    "value": 1,
    "where": "两轮不同 castUID 或扇序均安全，且有至少一枚可追踪的正向拦截/擦弹/反线；空屏点技能记拒绝。",
    "manualWitnessType": "exam.return.contact",
    "witnessRule": "manualWitnessType 是可选的单窗事实，只有满足 C3 同型 predicate 才发；不以关终mastery倒推或补发。该层mastery聚合按本行where与真实来源判断，不强制手动。"
   },
   "diagnosisKey": "v15.F245.Q8.explain",
   "routeIds": [
    "R_Q8_gap",
    "R_Q8_graze",
    "R_Q8_mirror"
   ],
   "rewardIdentity": {
    "stageRewardKey": "floor:245",
    "keySemantics": "conceptual reference to existing floor; do not create this as a new key",
    "newFirstKillIds": [],
    "newRewards": false,
    "guestDoesNotIssueBossFirstKill": false
   }
  },
  {
   "floor": 250,
   "domain": 5,
   "slot": 50,
   "encounterId": "F250",
   "role": "domainBoss",
   "questionId": "Q3",
   "secondaryQuestionIds": [
    "Q4"
   ],
   "windowId": "WIN_Q3",
   "cueId": "AV_Q3",
   "bossId": "iron_general",
   "formation": [
    {
     "kind": "boss",
     "beastId": "shield",
     "archetypeId": null,
     "bossId": "iron_general",
     "count": 1,
     "placement": "centralPrincipal",
     "hpShareBps": 8000
    },
    {
     "kind": "mob",
     "beastId": "shield",
     "archetypeId": "juggernaut_ram",
     "count": 1,
     "placement": "escortOrThreatAnchor",
     "hpShareBps": 2000
    }
   ],
   "placementWorld": {
    "layoutId": "shield_gate",
    "anchorWorld": [
     [
      0,
      0
     ],
     [
      2.9,
      0
     ],
     [
      -2.9,
      0
     ]
    ],
    "mirrorX": false,
    "rule": "coordinates local to arena center; rotate neither collider nor target after locking",
    "stageNote": "前向一层盾或定力体在中央，保留可诱撞石柱及一面空门纹。盾与定力账不混。"
   },
   "timing": {
    "firstTellTick": 144,
    "repeatEveryTicks": 960,
    "telegraphTicks": 84,
    "windowTicks": 108,
    "closeOffsetTicks": 192,
    "deadlineTicks": 7200,
    "maxCycles": 8
   },
   "primaryParams": {
    "seamRadiusWorld": 0.48,
    "chargeRangeWorld": 4.2,
    "minNaturalPillars": 1,
    "maxOpeningsPerCast": 1
   },
   "autoPass": {
    "metric": "realOpenings",
    "op": ">=",
    "value": 1,
    "unit": "count",
    "where": "至少打开一个真实空门：对应盾/定完成消费，或同一锁向冲撞实碰柱；完全未开也保持常规可伤。",
    "sourceRule": "real shield/poise depletion or obstacle contact",
    "anyOf": [
     {
      "metric": "realOpenings",
      "op": ">=",
      "value": 1,
      "where": "至少打开一个真实空门：对应盾/定完成消费，或同一锁向冲撞实碰柱；完全未开也保持常规可伤。"
     }
    ]
   },
   "mastery": {
    "metric": "sameOpeningTwoNativeHits",
    "op": ">=",
    "value": 1,
    "where": "同一 openUID 里两次独立本体实击；不能重复点亮同一空门，也不奖励永久破防。",
    "manualWitnessType": "exam.shell.open",
    "witnessRule": "manualWitnessType 是可选的单窗事实，只有满足 C3 同型 predicate 才发；不以关终mastery倒推或补发。该层mastery聚合按本行where与真实来源判断，不强制手动。"
   },
   "diagnosisKey": "v15.F250.Q3.explain",
   "routeIds": [
    "R_Q3_pressure",
    "R_Q3_column",
    "R_Q3_hinge"
   ],
   "rewardIdentity": {
    "stageRewardKey": "floor:250",
    "keySemantics": "conceptual reference to existing floor; do not create this as a new key",
    "newFirstKillIds": [],
    "newRewards": false,
    "guestDoesNotIssueBossFirstKill": false
   }
  },
  {
   "floor": 265,
   "domain": 6,
   "slot": 15,
   "encounterId": "F265",
   "role": "wall",
   "questionId": "Q6",
   "secondaryQuestionIds": [
    "Q3"
   ],
   "windowId": "WIN_Q6",
   "cueId": "AV_Q6",
   "bossId": null,
   "formation": [
    {
     "kind": "mob",
     "beastId": "archer",
     "archetypeId": "laser_obelisk",
     "count": 2,
     "placement": "pairedBreakableParts",
     "hpShareBps": 4444
    },
    {
     "kind": "mob",
     "beastId": "archer",
     "archetypeId": "shaman_lantern",
     "count": 1,
     "placement": "visibleCaster",
     "hpShareBps": 2222
    },
    {
     "kind": "mob",
     "beastId": "shield",
     "archetypeId": "shield_guard",
     "count": 1,
     "placement": "escortOrThreatAnchor",
     "hpShareBps": 3334
    }
   ],
   "placementWorld": {
    "layoutId": "part_cast",
    "anchorWorld": [
     [
      -2,
      0
     ],
     [
      2.1,
      0
     ],
     [
      0,
      1.2
     ]
    ],
    "mirrorX": true,
    "rule": "coordinates local to arena center; rotate neither collider nor target after locking",
    "stageNote": "两枚可选部件 + 可取消的守部件者与可站断的近端开关；本体或免控的仪式不直接吃硬断。"
   },
   "timing": {
    "firstTellTick": 120,
    "repeatEveryTicks": 1080,
    "telegraphTicks": 72,
    "windowTicks": 96,
    "closeOffsetTicks": 168,
    "deadlineTicks": 5400,
    "maxCycles": 5
   },
   "primaryParams": {
    "targetableParts": 2,
    "nativeInterruptibleCustodians": 1,
    "nearSwitchHoldTicks": 72,
    "switchRadiusWorld": 0.8,
    "castDeadlineOffsetTicks": 300,
    "fullMasteryCutoffOffsetTicks": 240,
    "auxiliaryWriteRule": "站印达标：部件关闭且绑定次要cast由active转cancelled；只走原生及格，不伪报manual击破"
   },
   "autoPass": {
    "metric": "componentOrCastStops",
    "op": ">=",
    "value": 1,
    "unit": "count",
    "where": "一枚有实体UID的部件被破/关闭，或可断副读条正式取消；只记部分阻断，绝不跳过剩余部件。",
    "sourceRule": "target part UID, actual disable, not global boss interrupt",
    "anyOf": [
     {
      "metric": "componentOrCastStops",
      "op": ">=",
      "value": 1,
      "where": "一枚有实体UID的部件被破/关闭，或可断副读条正式取消；只记部分阻断，绝不跳过剩余部件。"
     }
    ]
   },
   "mastery": {
    "metric": "allPartsClosedEarly",
    "op": ">=",
    "value": 1,
    "where": "同一次 castUID 的两枚部件均实际关闭，最后一枚在明确截止前≥60刻关闭；看见特效不算断法。",
    "manualWitnessType": "exam.part.denied",
    "witnessRule": "manualWitnessType 是可选的单窗事实，只有满足 C3 同型 predicate 才发；不以关终mastery倒推或补发。该层mastery聚合按本行where与真实来源判断，不强制手动。"
   },
   "diagnosisKey": "v15.F265.Q6.explain",
   "routeIds": [
    "R_Q6_part",
    "R_Q6_switchplate",
    "R_Q6_agent"
   ],
   "rewardIdentity": {
    "stageRewardKey": "floor:265",
    "keySemantics": "conceptual reference to existing floor; do not create this as a new key",
    "newFirstKillIds": [],
    "newRewards": false,
    "guestDoesNotIssueBossFirstKill": false
   }
  },
  {
   "floor": 280,
   "domain": 6,
   "slot": 30,
   "encounterId": "F280",
   "role": "wall",
   "questionId": "Q3",
   "secondaryQuestionIds": [
    "Q6"
   ],
   "windowId": "WIN_Q3",
   "cueId": "AV_Q3",
   "bossId": null,
   "formation": [
    {
     "kind": "mob",
     "beastId": "shield",
     "archetypeId": "juggernaut_ram",
     "count": 1,
     "placement": "escortOrThreatAnchor",
     "hpShareBps": 5000
    },
    {
     "kind": "mob",
     "beastId": "shield",
     "archetypeId": "shield_guard",
     "count": 1,
     "placement": "escortOrThreatAnchor",
     "hpShareBps": 5000
    }
   ],
   "placementWorld": {
    "layoutId": "shield_gate",
    "anchorWorld": [
     [
      0,
      0
     ],
     [
      2.9,
      0
     ],
     [
      -2.9,
      0
     ]
    ],
    "mirrorX": true,
    "rule": "coordinates local to arena center; rotate neither collider nor target after locking",
    "stageNote": "前向一层盾或定力体在中央，保留可诱撞石柱及一面空门纹。盾与定力账不混。"
   },
   "timing": {
    "firstTellTick": 120,
    "repeatEveryTicks": 840,
    "telegraphTicks": 84,
    "windowTicks": 108,
    "closeOffsetTicks": 192,
    "deadlineTicks": 5400,
    "maxCycles": 7
   },
   "primaryParams": {
    "seamRadiusWorld": 0.48,
    "chargeRangeWorld": 4.2,
    "minNaturalPillars": 1,
    "maxOpeningsPerCast": 1
   },
   "autoPass": {
    "metric": "realOpenings",
    "op": ">=",
    "value": 1,
    "unit": "count",
    "where": "至少打开一个真实空门：对应盾/定完成消费，或同一锁向冲撞实碰柱；完全未开也保持常规可伤。",
    "sourceRule": "real shield/poise depletion or obstacle contact",
    "anyOf": [
     {
      "metric": "realOpenings",
      "op": ">=",
      "value": 1,
      "where": "至少打开一个真实空门：对应盾/定完成消费，或同一锁向冲撞实碰柱；完全未开也保持常规可伤。"
     }
    ]
   },
   "mastery": {
    "metric": "sameOpeningTwoNativeHits",
    "op": ">=",
    "value": 1,
    "where": "同一 openUID 里两次独立本体实击；不能重复点亮同一空门，也不奖励永久破防。",
    "manualWitnessType": "exam.shell.open",
    "witnessRule": "manualWitnessType 是可选的单窗事实，只有满足 C3 同型 predicate 才发；不以关终mastery倒推或补发。该层mastery聚合按本行where与真实来源判断，不强制手动。"
   },
   "diagnosisKey": "v15.F280.Q3.explain",
   "routeIds": [
    "R_Q3_pressure",
    "R_Q3_column",
    "R_Q3_hinge"
   ],
   "rewardIdentity": {
    "stageRewardKey": "floor:280",
    "keySemantics": "conceptual reference to existing floor; do not create this as a new key",
    "newFirstKillIds": [],
    "newRewards": false,
    "guestDoesNotIssueBossFirstKill": false
   }
  },
  {
   "floor": 295,
   "domain": 6,
   "slot": 45,
   "encounterId": "F295",
   "role": "wall",
   "questionId": "Q1",
   "secondaryQuestionIds": [
    "Q8"
   ],
   "windowId": "WIN_Q1",
   "cueId": "AV_Q1",
   "bossId": null,
   "formation": [
    {
     "kind": "mob",
     "beastId": "brood",
     "archetypeId": "bomber_spider",
     "count": 2,
     "placement": "cohortLane",
     "hpShareBps": 3333
    },
    {
     "kind": "mob",
     "beastId": "wolf",
     "archetypeId": "wolf_stalker",
     "count": 2,
     "placement": "cohortLane",
     "hpShareBps": 3333
    },
    {
     "kind": "mob",
     "beastId": "mite",
     "archetypeId": "swarm_mite",
     "count": 2,
     "placement": "cohortLane",
     "hpShareBps": 3334
    }
   ],
   "placementWorld": {
    "layoutId": "gate_cross",
    "anchorWorld": [
     [
      -4,
      2
     ],
     [
      -4,
      -2
     ],
     [
      4,
      2
     ],
     [
      4,
      -2
     ],
     [
      0,
      4
     ],
     [
      0,
      -4
     ]
    ],
    "mirrorX": true,
    "rule": "coordinates local to arena center; rotate neither collider nor target after locking",
    "stageNote": "六个可杀目标从三条斜线汇合。首轮各有同一批次 UID，不把王/尸体/第二批计入。"
   },
   "timing": {
    "firstTellTick": 120,
    "repeatEveryTicks": 840,
    "telegraphTicks": 72,
    "windowTicks": 120,
    "closeOffsetTicks": 192,
    "deadlineTicks": 5400,
    "maxCycles": 7
   },
   "primaryParams": {
    "batchSize": 6,
    "finishDeadlineOffsetTicks": 360,
    "cohortSpacingWorld": 1.4
   },
   "autoPass": {
    "metric": "cohortUniqueDefeats",
    "op": ">=",
    "value": 3,
    "unit": "count",
    "where": "首批开始后360刻内击破至少3个不同带标活体；下一波正常出，漏题不锁王。",
    "sourceRule": "nearest 3 valid live cohort UIDs",
    "anyOf": [
     {
      "metric": "cohortUniqueDefeats",
      "op": ">=",
      "value": 3,
      "where": "首批开始后360刻内击破至少3个不同带标活体；下一波正常出，漏题不锁王。"
     }
    ]
   },
   "mastery": {
    "metric": "cohortVolleyFinish",
    "op": ">=",
    "value": 1,
    "where": "聚线一击命中至少3个不同活体；240刻内另一原生攻击至少完成一次带标终结。",
    "manualWitnessType": "exam.cluster.contact",
    "witnessRule": "manualWitnessType 是可选的单窗事实，只有满足 C3 同型 predicate 才发；不以关终mastery倒推或补发。该层mastery聚合按本行where与真实来源判断，不强制手动。"
   },
   "diagnosisKey": "v15.F295.Q1.explain",
   "routeIds": [
    "R_Q1_rank",
    "R_Q1_band",
    "R_Q1_fuse"
   ],
   "rewardIdentity": {
    "stageRewardKey": "floor:295",
    "keySemantics": "conceptual reference to existing floor; do not create this as a new key",
    "newFirstKillIds": [],
    "newRewards": false,
    "guestDoesNotIssueBossFirstKill": false
   }
  },
  {
   "floor": 300,
   "domain": 6,
   "slot": 50,
   "encounterId": "F300",
   "role": "domainBoss",
   "questionId": "Q2",
   "secondaryQuestionIds": [
    "Q8"
   ],
   "windowId": "WIN_Q2",
   "cueId": "AV_Q2",
   "bossId": "mirage_immortal",
   "formation": [
    {
     "kind": "boss",
     "beastId": "archer",
     "archetypeId": null,
     "bossId": "mirage_immortal",
     "count": 1,
     "placement": "centralPrincipal",
     "hpShareBps": 8000
    },
    {
     "kind": "mob",
     "beastId": "archer",
     "archetypeId": "archer_spirit",
     "count": 1,
     "placement": "separatedFiringPoints",
     "hpShareBps": 666
    },
    {
     "kind": "mob",
     "beastId": "archer",
     "archetypeId": "shaman_lantern",
     "count": 1,
     "placement": "visibleCaster",
     "hpShareBps": 1334
    }
   ],
   "placementWorld": {
    "layoutId": "split_sight",
    "anchorWorld": [
     [
      -3.1,
      1.8
     ],
     [
      3.1,
      -1.8
     ],
     [
      -0.6,
      0.4
     ]
    ],
    "mirrorX": true,
    "rule": "coordinates local to arena center; rotate neither collider nor target after locking",
    "stageNote": "两端各一个独立活射源/施术点，距离≥5wu；中央有半宽0.45、高1.15wu的有限掩体，保留侧路。"
   },
   "timing": {
    "firstTellTick": 168,
    "repeatEveryTicks": 840,
    "telegraphTicks": 80,
    "windowTicks": 96,
    "closeOffsetTicks": 176,
    "deadlineTicks": 7200,
    "maxCycles": 9
   },
   "primaryParams": {
    "minimumFiringPointSeparationWorld": 5,
    "coverDurability": 2,
    "minimumLiveProjectiles": 2
   },
   "autoPass": {
    "metric": "remoteThreatsStopped",
    "op": ">=",
    "value": 1,
    "unit": "count",
    "where": "同轮止住其一（真击破或合法中断），或同发射轮让掩体/合法拦截消去2枚原生弹。",
    "sourceRule": "visible interruptible source or actual obstacle intercept",
    "anyOf": [
     {
      "metric": "remoteThreatsStopped",
      "op": ">=",
      "value": 1,
      "where": "同一原生远点施术者在实际活动的读条/发射前被击破或正式中断"
     },
     {
      "metric": "destroyedProjectileCount",
      "op": ">=",
      "value": 2,
      "sameVolley": true,
      "distinct": "projectileUID",
      "where": "同源同轮两枚真实原生箭被已登记拦截者/活柱销毁，未触弹的躲避不算。"
     }
    ]
   },
   "mastery": {
    "metric": "twoSourcesStopped",
    "op": ">=",
    "value": 1,
    "where": "先阻第一源，再在360刻内对第二个不同源造成有效阻断/终结；无第二源则NA。",
    "manualWitnessType": "exam.backline.cut",
    "witnessRule": "manualWitnessType 是可选的单窗事实，只有满足 C3 同型 predicate 才发；不以关终mastery倒推或补发。该层mastery聚合按本行where与真实来源判断，不强制手动。"
   },
   "diagnosisKey": "v15.F300.Q2.explain",
   "routeIds": [
    "R_Q2_flank",
    "R_Q2_cover",
    "R_Q2_windup"
   ],
   "rewardIdentity": {
    "stageRewardKey": "floor:300",
    "keySemantics": "conceptual reference to existing floor; do not create this as a new key",
    "newFirstKillIds": [],
    "newRewards": false,
    "guestDoesNotIssueBossFirstKill": false
   }
  },
  {
   "floor": 315,
   "domain": 7,
   "slot": 15,
   "encounterId": "F315",
   "role": "wall",
   "questionId": "Q5",
   "secondaryQuestionIds": [
    "Q8"
   ],
   "windowId": "WIN_Q5",
   "cueId": "AV_Q5",
   "bossId": null,
   "formation": [
    {
     "kind": "mob",
     "beastId": "shield",
     "archetypeId": "shield_guard",
     "count": 1,
     "placement": "centralPrincipal",
     "hpShareBps": 10000
    }
   ],
   "placementWorld": {
    "layoutId": "two_faces",
    "anchorWorld": [
     [
      0,
      0
     ],
     [
      2.45,
      0
     ],
     [
      -2.45,
      0
     ]
    ],
    "mirrorX": false,
    "rule": "coordinates local to arena center; rotate neither collider nor target after locking",
    "stageNote": "一具孤体，不派小怪供充能。两个相位朝向轮替，屏前显露偏侧与下一相位侧；露侧中心均可步行到。"
   },
   "timing": {
    "firstTellTick": 240,
    "repeatEveryTicks": 960,
    "telegraphTicks": 96,
    "windowTicks": 144,
    "closeOffsetTicks": 240,
    "deadlineTicks": 5400,
    "maxCycles": 6
   },
   "primaryParams": {
    "phaseIDs": [
     "A",
     "B"
    ],
    "phasePeriodTicks": 960,
    "phaseEpoch": "each new exposure obtains its own immutable generation",
    "repeatBreakNeeded": false,
    "spawnsFromMechanic": 0,
    "markedArrival": "可见、与露相不同的原生重击；合格陆墙仅处理这一下，否则横撤。",
    "optionalHeavy": {
     "root": "separateNativeHeavyCast",
     "offsetTicks": 96,
     "nominalReferenceEhpFraction": 0.28,
     "otherCasterOrNativeAuto": true,
     "gate": "Lu only if actual projected debit after other shields/mitigation reaches 0.25×hero maxHP; no paid wall in any native route"
    }
   },
   "autoPass": {
    "metric": "distinctExposedPhasesHit",
    "op": ">=",
    "value": 2,
    "unit": "count",
    "where": "两个不同 phaseID 的暴露体各至少一次真实正伤；打壳、走位、护盾、首相重复均不能顶替第二相。",
    "sourceRule": "two distinct exposed generations, positive actual hits",
    "anyOf": [
     {
      "metric": "distinctExposedPhasesHit",
      "op": ">=",
      "value": 2,
      "where": "两个不同 phaseID 的暴露体各至少一次真实正伤；打壳、走位、护盾、首相重复均不能顶替第二相。"
     }
    ]
   },
   "mastery": {
    "metric": "twoCleanPhaseHits",
    "op": ">=",
    "value": 1,
    "where": "两相各实击且均未在封闭侧浪费主攻；二相不迟于首轮再开交替相位；提前真杀记胜/未见相记NA。",
    "manualWitnessType": "exam.phase.contact",
    "witnessRule": "manualWitnessType 是可选的单窗事实，只有满足 C3 同型 predicate 才发；不以关终mastery倒推或补发。该层mastery聚合按本行where与真实来源判断，不强制手动。"
   },
   "diagnosisKey": "v15.F315.Q5.explain",
   "routeIds": [
    "R_Q5_rear",
    "R_Q5_orbit",
    "R_Q5_castoff",
    "R_Q5_wall"
   ],
   "rewardIdentity": {
    "stageRewardKey": "floor:315",
    "keySemantics": "conceptual reference to existing floor; do not create this as a new key",
    "newFirstKillIds": [],
    "newRewards": false,
    "guestDoesNotIssueBossFirstKill": false
   }
  },
  {
   "floor": 330,
   "domain": 7,
   "slot": 30,
   "encounterId": "F330",
   "role": "wall",
   "questionId": "Q2",
   "secondaryQuestionIds": [
    "Q8"
   ],
   "windowId": "WIN_Q2",
   "cueId": "AV_Q2",
   "bossId": null,
   "formation": [
    {
     "kind": "mob",
     "beastId": "archer",
     "archetypeId": "archer_spirit",
     "count": 2,
     "placement": "separatedFiringPoints",
     "hpShareBps": 5000
    },
    {
     "kind": "mob",
     "beastId": "archer",
     "archetypeId": "shaman_lantern",
     "count": 1,
     "placement": "visibleCaster",
     "hpShareBps": 5000
    }
   ],
   "placementWorld": {
    "layoutId": "split_sight",
    "anchorWorld": [
     [
      -3.1,
      1.8
     ],
     [
      3.1,
      -1.8
     ],
     [
      -0.6,
      0.4
     ]
    ],
    "mirrorX": false,
    "rule": "coordinates local to arena center; rotate neither collider nor target after locking",
    "stageNote": "两端各一个独立活射源/施术点，距离≥5wu；中央有半宽0.45、高1.15wu的有限掩体，保留侧路。"
   },
   "timing": {
    "firstTellTick": 144,
    "repeatEveryTicks": 960,
    "telegraphTicks": 80,
    "windowTicks": 96,
    "closeOffsetTicks": 176,
    "deadlineTicks": 5400,
    "maxCycles": 6
   },
   "primaryParams": {
    "minimumFiringPointSeparationWorld": 5,
    "coverDurability": 2,
    "minimumLiveProjectiles": 2
   },
   "autoPass": {
    "metric": "remoteThreatsStopped",
    "op": ">=",
    "value": 1,
    "unit": "count",
    "where": "同轮止住其一（真击破或合法中断），或同发射轮让掩体/合法拦截消去2枚原生弹。",
    "sourceRule": "visible interruptible source or actual obstacle intercept",
    "anyOf": [
     {
      "metric": "remoteThreatsStopped",
      "op": ">=",
      "value": 1,
      "where": "同一原生远点施术者在实际活动的读条/发射前被击破或正式中断"
     },
     {
      "metric": "destroyedProjectileCount",
      "op": ">=",
      "value": 2,
      "sameVolley": true,
      "distinct": "projectileUID",
      "where": "同源同轮两枚真实原生箭被已登记拦截者/活柱销毁，未触弹的躲避不算。"
     }
    ]
   },
   "mastery": {
    "metric": "twoSourcesStopped",
    "op": ">=",
    "value": 1,
    "where": "先阻第一源，再在360刻内对第二个不同源造成有效阻断/终结；无第二源则NA。",
    "manualWitnessType": "exam.backline.cut",
    "witnessRule": "manualWitnessType 是可选的单窗事实，只有满足 C3 同型 predicate 才发；不以关终mastery倒推或补发。该层mastery聚合按本行where与真实来源判断，不强制手动。"
   },
   "diagnosisKey": "v15.F330.Q2.explain",
   "routeIds": [
    "R_Q2_flank",
    "R_Q2_cover",
    "R_Q2_windup"
   ],
   "rewardIdentity": {
    "stageRewardKey": "floor:330",
    "keySemantics": "conceptual reference to existing floor; do not create this as a new key",
    "newFirstKillIds": [],
    "newRewards": false,
    "guestDoesNotIssueBossFirstKill": false
   }
  },
  {
   "floor": 345,
   "domain": 7,
   "slot": 45,
   "encounterId": "F345",
   "role": "wall",
   "questionId": "Q4",
   "secondaryQuestionIds": [
    "Q1"
   ],
   "windowId": "WIN_Q4",
   "cueId": "AV_Q4",
   "bossId": null,
   "formation": [
    {
     "kind": "mob",
     "beastId": "grunt",
     "archetypeId": "blink_assassin",
     "count": 2,
     "placement": "lockedThreatLane",
     "hpShareBps": 6666
    },
    {
     "kind": "mob",
     "beastId": "wolf",
     "archetypeId": "wolf_stalker",
     "count": 1,
     "placement": "lockedThreatLane",
     "hpShareBps": 3334
    }
   ],
   "placementWorld": {
    "layoutId": "sealed_cross",
    "anchorWorld": [
     [
      -3.2,
      0
     ],
     [
      2.2,
      1.6
     ],
     [
      -2,
      -1.2
     ]
    ],
    "mirrorX": false,
    "rule": "coordinates local to arena center; rotate neither collider nor target after locking",
    "stageNote": "同轮两次独立锁向，相距360刻；至少一条无须冲刺也能侧穿的安全走廊。"
   },
   "timing": {
    "firstTellTick": 144,
    "repeatEveryTicks": 900,
    "telegraphTicks": 72,
    "windowTicks": 96,
    "closeOffsetTicks": 168,
    "deadlineTicks": 5400,
    "maxCycles": 6
   },
   "primaryParams": {
    "secondaryRootOffsetTicks": 360,
    "resolveAtOffsetsTicks": [
     168,
     528
    ],
    "rollsPerRoot": 1,
    "minimumNaturalPillars": 1,
    "minimumSafeLateralOffsetWorld": 1.15,
    "heroExitPolicy": "相应净距针对本次被点演员的身体中心；若点后排，玩家自身避让不算其脱线。应让真实后排在成段轨迹外，或让柱/合法代承者先成交。"
   },
   "autoPass": {
    "metric": "resolvedSurvivedAssaults",
    "op": ">=",
    "value": 1,
    "unit": "count",
    "where": "两次不同锁向中，真实躲避/化解/由合格者代承至少一次且主角仍存活；无第二根只记样本不全。",
    "sourceRule": "commit two separate castUIDs, outside trajectory approved",
    "anyOf": [
     {
      "metric": "resolvedSurvivedAssaults",
      "op": ">=",
      "value": 1,
      "where": "两次不同锁向中，真实躲避/化解/由合格者代承至少一次且主角仍存活；无第二根只记样本不全。"
     }
    ]
   },
   "mastery": {
    "metric": "twoRootSurvived",
    "op": ">=",
    "value": 1,
    "where": "两根均落地或合法取消；第二次命中的盾/红血前后值及原目标存活可追溯，首锁后再换防或留出第二次位移。",
    "manualWitnessType": "exam.ambush.reversed",
    "witnessRule": "manualWitnessType 是可选的单窗事实，只有满足 C3 同型 predicate 才发；不以关终mastery倒推或补发。该层mastery聚合按本行where与真实来源判断，不强制手动。"
   },
   "diagnosisKey": "v15.F345.Q4.explain",
   "routeIds": [
    "R_Q4_walk",
    "R_Q4_guard",
    "R_Q4_body"
   ],
   "rewardIdentity": {
    "stageRewardKey": "floor:345",
    "keySemantics": "conceptual reference to existing floor; do not create this as a new key",
    "newFirstKillIds": [],
    "newRewards": false,
    "guestDoesNotIssueBossFirstKill": false
   }
  },
  {
   "floor": 350,
   "domain": 7,
   "slot": 50,
   "encounterId": "F350",
   "role": "domainBoss",
   "questionId": "Q7",
   "secondaryQuestionIds": [
    "Q2"
   ],
   "windowId": "WIN_Q7",
   "cueId": "AV_Q7",
   "bossId": "nether_dragon",
   "formation": [
    {
     "kind": "boss",
     "beastId": "brood",
     "archetypeId": null,
     "bossId": "nether_dragon",
     "count": 1,
     "placement": "centralPrincipal",
     "hpShareBps": 7500
    },
    {
     "kind": "mob",
     "beastId": "archer",
     "archetypeId": "shaman_lantern",
     "count": 1,
     "placement": "visibleCaster",
     "hpShareBps": 1250
    },
    {
     "kind": "mob",
     "beastId": "mite",
     "archetypeId": "swarm_mite",
     "count": 2,
     "placement": "markedPair",
     "hpShareBps": 1250
    }
   ],
   "placementWorld": {
    "layoutId": "two_lamps",
    "anchorWorld": [
     [
      -1.8,
      0
     ],
     [
      1.4,
      1.2
     ],
     [
      1.4,
      -1.2
     ]
    ],
    "mirrorX": false,
    "rule": "coordinates local to arena center; rotate neither collider nor target after locking",
    "stageNote": "活施术者标两只可清除实体；根记录点名身份，生命链/孵化计时不按光束帧数重复触发。"
   },
   "timing": {
    "firstTellTick": 120,
    "repeatEveryTicks": 960,
    "telegraphTicks": 64,
    "windowTicks": 84,
    "closeOffsetTicks": 148,
    "deadlineTicks": 7200,
    "maxCycles": 8
   },
   "primaryParams": {
    "markedTargets": 2,
    "deadlineToFeedOffsetTicks": 300,
    "maxFeedsPerCast": 1
   },
   "autoPass": {
    "metric": "deniedSupplyRounds",
    "op": ">=",
    "value": 1,
    "unit": "count",
    "where": "断掉一轮续命/生产，或同轮两名标记对象均有真实击破终局；自然到期/转场清屏无效。",
    "sourceRule": "two tagged targets OR true source cancelled before feed",
    "anyOf": [
     {
      "metric": "deniedSupplyRounds",
      "op": ">=",
      "value": 1,
      "where": "断掉一轮续命/生产，或同轮两名标记对象均有真实击破终局；自然到期/转场清屏无效。"
     }
    ]
   },
   "mastery": {
    "metric": "twoStoppedFeeds",
    "op": ">=",
    "value": 1,
    "where": "至少两轮、两种不同 castUID 的供给都被真正阻止；单轮抢杀只算击杀，不虚拟第二轮。",
    "manualWitnessType": "exam.lantern.cut",
    "witnessRule": "manualWitnessType 是可选的单窗事实，只有满足 C3 同型 predicate 才发；不以关终mastery倒推或补发。该层mastery聚合按本行where与真实来源判断，不强制手动。"
   },
   "diagnosisKey": "v15.F350.Q7.explain",
   "routeIds": [
    "R_Q7_killcaster",
    "R_Q7_cull",
    "R_Q7_cut"
   ],
   "rewardIdentity": {
    "stageRewardKey": "floor:350",
    "keySemantics": "conceptual reference to existing floor; do not create this as a new key",
    "newFirstKillIds": [],
    "newRewards": false,
    "guestDoesNotIssueBossFirstKill": false
   }
  },
  {
   "floor": 365,
   "domain": 8,
   "slot": 15,
   "encounterId": "F365",
   "role": "wall",
   "questionId": "Q3",
   "secondaryQuestionIds": [
    "Q2"
   ],
   "windowId": "WIN_Q3",
   "cueId": "AV_Q3",
   "bossId": null,
   "formation": [
    {
     "kind": "mob",
     "beastId": "shield",
     "archetypeId": "shield_guard",
     "count": 2,
     "placement": "escortOrThreatAnchor",
     "hpShareBps": 6666
    },
    {
     "kind": "mob",
     "beastId": "shield",
     "archetypeId": "juggernaut_ram",
     "count": 1,
     "placement": "escortOrThreatAnchor",
     "hpShareBps": 3334
    }
   ],
   "placementWorld": {
    "layoutId": "shield_gate",
    "anchorWorld": [
     [
      0,
      0
     ],
     [
      2.9,
      0
     ],
     [
      -2.9,
      0
     ]
    ],
    "mirrorX": true,
    "rule": "coordinates local to arena center; rotate neither collider nor target after locking",
    "stageNote": "前向一层盾或定力体在中央，保留可诱撞石柱及一面空门纹。盾与定力账不混。"
   },
   "timing": {
    "firstTellTick": 168,
    "repeatEveryTicks": 960,
    "telegraphTicks": 84,
    "windowTicks": 108,
    "closeOffsetTicks": 192,
    "deadlineTicks": 5400,
    "maxCycles": 6
   },
   "primaryParams": {
    "seamRadiusWorld": 0.48,
    "chargeRangeWorld": 4.2,
    "minNaturalPillars": 1,
    "maxOpeningsPerCast": 1
   },
   "autoPass": {
    "metric": "realOpenings",
    "op": ">=",
    "value": 1,
    "unit": "count",
    "where": "至少打开一个真实空门：对应盾/定完成消费，或同一锁向冲撞实碰柱；完全未开也保持常规可伤。",
    "sourceRule": "real shield/poise depletion or obstacle contact",
    "anyOf": [
     {
      "metric": "realOpenings",
      "op": ">=",
      "value": 1,
      "where": "至少打开一个真实空门：对应盾/定完成消费，或同一锁向冲撞实碰柱；完全未开也保持常规可伤。"
     }
    ]
   },
   "mastery": {
    "metric": "sameOpeningTwoNativeHits",
    "op": ">=",
    "value": 1,
    "where": "同一 openUID 里两次独立本体实击；不能重复点亮同一空门，也不奖励永久破防。",
    "manualWitnessType": "exam.shell.open",
    "witnessRule": "manualWitnessType 是可选的单窗事实，只有满足 C3 同型 predicate 才发；不以关终mastery倒推或补发。该层mastery聚合按本行where与真实来源判断，不强制手动。"
   },
   "diagnosisKey": "v15.F365.Q3.explain",
   "routeIds": [
    "R_Q3_pressure",
    "R_Q3_column",
    "R_Q3_hinge"
   ],
   "rewardIdentity": {
    "stageRewardKey": "floor:365",
    "keySemantics": "conceptual reference to existing floor; do not create this as a new key",
    "newFirstKillIds": [],
    "newRewards": false,
    "guestDoesNotIssueBossFirstKill": false
   }
  },
  {
   "floor": 380,
   "domain": 8,
   "slot": 30,
   "encounterId": "F380",
   "role": "wall",
   "questionId": "Q1",
   "secondaryQuestionIds": [
    "Q7"
   ],
   "windowId": "WIN_Q1",
   "cueId": "AV_Q1",
   "bossId": null,
   "formation": [
    {
     "kind": "mob",
     "beastId": "mite",
     "archetypeId": "swarm_mite",
     "count": 4,
     "placement": "cohortLane",
     "hpShareBps": 6666
    },
    {
     "kind": "mob",
     "beastId": "brood",
     "archetypeId": "bomber_spider",
     "count": 1,
     "placement": "cohortLane",
     "hpShareBps": 1666
    },
    {
     "kind": "mob",
     "beastId": "wolf",
     "archetypeId": "wolf_stalker",
     "count": 1,
     "placement": "cohortLane",
     "hpShareBps": 1668
    }
   ],
   "placementWorld": {
    "layoutId": "gate_cross",
    "anchorWorld": [
     [
      -4,
      2
     ],
     [
      -4,
      -2
     ],
     [
      4,
      2
     ],
     [
      4,
      -2
     ],
     [
      0,
      4
     ],
     [
      0,
      -4
     ]
    ],
    "mirrorX": true,
    "rule": "coordinates local to arena center; rotate neither collider nor target after locking",
    "stageNote": "六个可杀目标从三条斜线汇合。首轮各有同一批次 UID，不把王/尸体/第二批计入。"
   },
   "timing": {
    "firstTellTick": 168,
    "repeatEveryTicks": 720,
    "telegraphTicks": 72,
    "windowTicks": 120,
    "closeOffsetTicks": 192,
    "deadlineTicks": 5400,
    "maxCycles": 8
   },
   "primaryParams": {
    "batchSize": 6,
    "finishDeadlineOffsetTicks": 360,
    "cohortSpacingWorld": 1.4
   },
   "autoPass": {
    "metric": "cohortUniqueDefeats",
    "op": ">=",
    "value": 3,
    "unit": "count",
    "where": "首批开始后360刻内击破至少3个不同带标活体；下一波正常出，漏题不锁王。",
    "sourceRule": "nearest 3 valid live cohort UIDs",
    "anyOf": [
     {
      "metric": "cohortUniqueDefeats",
      "op": ">=",
      "value": 3,
      "where": "首批开始后360刻内击破至少3个不同带标活体；下一波正常出，漏题不锁王。"
     }
    ]
   },
   "mastery": {
    "metric": "cohortVolleyFinish",
    "op": ">=",
    "value": 1,
    "where": "聚线一击命中至少3个不同活体；240刻内另一原生攻击至少完成一次带标终结。",
    "manualWitnessType": "exam.cluster.contact",
    "witnessRule": "manualWitnessType 是可选的单窗事实，只有满足 C3 同型 predicate 才发；不以关终mastery倒推或补发。该层mastery聚合按本行where与真实来源判断，不强制手动。"
   },
   "diagnosisKey": "v15.F380.Q1.explain",
   "routeIds": [
    "R_Q1_rank",
    "R_Q1_band",
    "R_Q1_fuse"
   ],
   "rewardIdentity": {
    "stageRewardKey": "floor:380",
    "keySemantics": "conceptual reference to existing floor; do not create this as a new key",
    "newFirstKillIds": [],
    "newRewards": false,
    "guestDoesNotIssueBossFirstKill": false
   }
  },
  {
   "floor": 395,
   "domain": 8,
   "slot": 45,
   "encounterId": "F395",
   "role": "guest",
   "questionId": "Q6",
   "secondaryQuestionIds": [
    "Q2"
   ],
   "windowId": "WIN_Q6",
   "cueId": "AV_Q6",
   "bossId": "abyss_lord",
   "formation": [
    {
     "kind": "boss",
     "beastId": "archer",
     "archetypeId": null,
     "bossId": "abyss_lord",
     "count": 1,
     "placement": "centralPrincipal",
     "hpShareBps": 6666
    },
    {
     "kind": "mob",
     "beastId": "archer",
     "archetypeId": "laser_obelisk",
     "count": 2,
     "placement": "pairedBreakableParts",
     "hpShareBps": 2222
    },
    {
     "kind": "mob",
     "beastId": "archer",
     "archetypeId": "shaman_lantern",
     "count": 1,
     "placement": "visibleCaster",
     "hpShareBps": 1112
    }
   ],
   "placementWorld": {
    "layoutId": "part_cast",
    "anchorWorld": [
     [
      -2,
      0
     ],
     [
      2.1,
      0
     ],
     [
      0,
      1.2
     ]
    ],
    "mirrorX": true,
    "rule": "coordinates local to arena center; rotate neither collider nor target after locking",
    "stageNote": "两枚可选部件 + 可取消的守部件者与可站断的近端开关；本体或免控的仪式不直接吃硬断。"
   },
   "timing": {
    "firstTellTick": 168,
    "repeatEveryTicks": 1080,
    "telegraphTicks": 72,
    "windowTicks": 96,
    "closeOffsetTicks": 168,
    "deadlineTicks": 5400,
    "maxCycles": 5
   },
   "primaryParams": {
    "targetableParts": 2,
    "nativeInterruptibleCustodians": 1,
    "nearSwitchHoldTicks": 72,
    "switchRadiusWorld": 0.8,
    "castDeadlineOffsetTicks": 300,
    "fullMasteryCutoffOffsetTicks": 240,
    "auxiliaryWriteRule": "站印达标：部件关闭且绑定次要cast由active转cancelled；只走原生及格，不伪报manual击破"
   },
   "autoPass": {
    "metric": "componentOrCastStops",
    "op": ">=",
    "value": 1,
    "unit": "count",
    "where": "一枚有实体UID的部件被破/关闭，或可断副读条正式取消；只记部分阻断，绝不跳过剩余部件。",
    "sourceRule": "target part UID, actual disable, not global boss interrupt",
    "anyOf": [
     {
      "metric": "componentOrCastStops",
      "op": ">=",
      "value": 1,
      "where": "一枚有实体UID的部件被破/关闭，或可断副读条正式取消；只记部分阻断，绝不跳过剩余部件。"
     }
    ]
   },
   "mastery": {
    "metric": "allPartsClosedEarly",
    "op": ">=",
    "value": 1,
    "where": "同一次 castUID 的两枚部件均实际关闭，最后一枚在明确截止前≥60刻关闭；看见特效不算断法。",
    "manualWitnessType": "exam.part.denied",
    "witnessRule": "manualWitnessType 是可选的单窗事实，只有满足 C3 同型 predicate 才发；不以关终mastery倒推或补发。该层mastery聚合按本行where与真实来源判断，不强制手动。"
   },
   "diagnosisKey": "v15.F395.Q6.explain",
   "routeIds": [
    "R_Q6_part",
    "R_Q6_switchplate",
    "R_Q6_agent"
   ],
   "rewardIdentity": {
    "stageRewardKey": "floor:395",
    "keySemantics": "conceptual reference to existing floor; do not create this as a new key",
    "newFirstKillIds": [],
    "newRewards": false,
    "guestDoesNotIssueBossFirstKill": true
   }
  },
  {
   "floor": 400,
   "domain": 8,
   "slot": 50,
   "encounterId": "F400",
   "role": "domainBoss",
   "questionId": "Q8",
   "secondaryQuestionIds": [
    "Q2"
   ],
   "windowId": "WIN_Q8",
   "cueId": "AV_Q8",
   "bossId": "glaze_crow",
   "formation": [
    {
     "kind": "boss",
     "beastId": "archer",
     "archetypeId": null,
     "bossId": "glaze_crow",
     "count": 1,
     "placement": "centralPrincipal",
     "hpShareBps": 9230
    },
    {
     "kind": "mob",
     "beastId": "archer",
     "archetypeId": "archer_spirit",
     "count": 1,
     "placement": "separatedFiringPoints",
     "hpShareBps": 770
    }
   ],
   "placementWorld": {
    "layoutId": "spaced_fan",
    "anchorWorld": [
     [
      -2.8,
      0
     ],
     [
      2.8,
      0
     ],
     [
      0,
      1.5
     ]
    ],
    "mirrorX": true,
    "rule": "coordinates local to arena center; rotate neither collider nor target after locking",
    "stageNote": "弹列有真弹序号，永留一条≥1.2wu无冲刺安全扇；可拆场景挡片挡一发，地火/激光不计。"
   },
   "timing": {
    "firstTellTick": 144,
    "repeatEveryTicks": 720,
    "telegraphTicks": 60,
    "windowTicks": 72,
    "closeOffsetTicks": 132,
    "deadlineTicks": 7200,
    "maxCycles": 10
   },
   "primaryParams": {
    "minimumFreeGapWidthWorld": 1.2,
    "maxNativeProjectileParentsPerVolley": 5,
    "coverDurability": 1,
    "returnCore": {
     "kind": "live_emitter_part",
     "entityBind": "以原生射手/在场域王作为已计入本关预算的活核；cast封存時将 emitterUID 与其可打的 originPartUID 和 phaseID 绑定，不额外生新血条。",
     "validFromOffsetTicks": 60,
     "launchWindowEndExclusiveTicks": 132,
     "flightMaxTicks": 96,
     "coreRadiusWorld": 0.45,
     "accept": "由实际截到的那一枚可截原生弹消费一次根，保留parentID。派生返线与仍活、同相、未换代核的当刻身体真正相交，造成正作用才发exam.return.contact；最长飞行96刻，过期、错线、空屏或源死亡只保留原真实截弹。",
     "score": "真实走隙/擦弹/截弹可过及格或按本关where达两轮汇总精通，但它们不能自行触发exam.return.contact。"
    }
   },
   "autoPass": {
    "metric": "liveVolleysAnswered",
    "op": ">=",
    "value": 1,
    "unit": "count",
    "where": "真弹列激活后穿出缺口、截住一枚真弹，或一次有记录的擦弹（射线之外原地站不计）。",
    "sourceRule": "active native projectile, crossing, graze or interception",
    "anyOf": [
     {
      "metric": "liveVolleysAnswered",
      "op": ">=",
      "value": 1,
      "where": "真弹列激活后穿出缺口、截住一枚真弹，或一次有记录的擦弹（射线之外原地站不计）。"
     }
    ]
   },
   "mastery": {
    "metric": "twoSafeVolleys",
    "op": ">=",
    "value": 1,
    "where": "两轮不同 castUID 或扇序均安全，且有至少一枚可追踪的正向拦截/擦弹/反线；空屏点技能记拒绝。",
    "manualWitnessType": "exam.return.contact",
    "witnessRule": "manualWitnessType 是可选的单窗事实，只有满足 C3 同型 predicate 才发；不以关终mastery倒推或补发。该层mastery聚合按本行where与真实来源判断，不强制手动。"
   },
   "diagnosisKey": "v15.F400.Q8.explain",
   "routeIds": [
    "R_Q8_gap",
    "R_Q8_graze",
    "R_Q8_mirror"
   ],
   "rewardIdentity": {
    "stageRewardKey": "floor:400",
    "keySemantics": "conceptual reference to existing floor; do not create this as a new key",
    "newFirstKillIds": [],
    "newRewards": false,
    "guestDoesNotIssueBossFirstKill": false
   }
  },
  {
   "floor": 415,
   "domain": 9,
   "slot": 15,
   "encounterId": "F415",
   "role": "wall",
   "questionId": "Q2",
   "secondaryQuestionIds": [
    "Q4"
   ],
   "windowId": "WIN_Q2",
   "cueId": "AV_Q2",
   "bossId": null,
   "formation": [
    {
     "kind": "mob",
     "beastId": "archer",
     "archetypeId": "shaman_lantern",
     "count": 1,
     "placement": "visibleCaster",
     "hpShareBps": 2857
    },
    {
     "kind": "mob",
     "beastId": "archer",
     "archetypeId": "archer_spirit",
     "count": 2,
     "placement": "separatedFiringPoints",
     "hpShareBps": 2857
    },
    {
     "kind": "mob",
     "beastId": "shield",
     "archetypeId": "shield_guard",
     "count": 1,
     "placement": "escortOrThreatAnchor",
     "hpShareBps": 4286
    }
   ],
   "placementWorld": {
    "layoutId": "split_sight",
    "anchorWorld": [
     [
      -3.1,
      1.8
     ],
     [
      3.1,
      -1.8
     ],
     [
      -0.6,
      0.4
     ]
    ],
    "mirrorX": false,
    "rule": "coordinates local to arena center; rotate neither collider nor target after locking",
    "stageNote": "两端各一个独立活射源/施术点，距离≥5wu；中央有半宽0.45、高1.15wu的有限掩体，保留侧路。"
   },
   "timing": {
    "firstTellTick": 120,
    "repeatEveryTicks": 840,
    "telegraphTicks": 80,
    "windowTicks": 96,
    "closeOffsetTicks": 176,
    "deadlineTicks": 5400,
    "maxCycles": 7
   },
   "primaryParams": {
    "minimumFiringPointSeparationWorld": 5,
    "coverDurability": 2,
    "minimumLiveProjectiles": 2
   },
   "autoPass": {
    "metric": "remoteThreatsStopped",
    "op": ">=",
    "value": 1,
    "unit": "count",
    "where": "同轮止住其一（真击破或合法中断），或同发射轮让掩体/合法拦截消去2枚原生弹。",
    "sourceRule": "visible interruptible source or actual obstacle intercept",
    "anyOf": [
     {
      "metric": "remoteThreatsStopped",
      "op": ">=",
      "value": 1,
      "where": "同一原生远点施术者在实际活动的读条/发射前被击破或正式中断"
     },
     {
      "metric": "destroyedProjectileCount",
      "op": ">=",
      "value": 2,
      "sameVolley": true,
      "distinct": "projectileUID",
      "where": "同源同轮两枚真实原生箭被已登记拦截者/活柱销毁，未触弹的躲避不算。"
     }
    ]
   },
   "mastery": {
    "metric": "twoSourcesStopped",
    "op": ">=",
    "value": 1,
    "where": "先阻第一源，再在360刻内对第二个不同源造成有效阻断/终结；无第二源则NA。",
    "manualWitnessType": "exam.backline.cut",
    "witnessRule": "manualWitnessType 是可选的单窗事实，只有满足 C3 同型 predicate 才发；不以关终mastery倒推或补发。该层mastery聚合按本行where与真实来源判断，不强制手动。"
   },
   "diagnosisKey": "v15.F415.Q2.explain",
   "routeIds": [
    "R_Q2_flank",
    "R_Q2_cover",
    "R_Q2_windup"
   ],
   "rewardIdentity": {
    "stageRewardKey": "floor:415",
    "keySemantics": "conceptual reference to existing floor; do not create this as a new key",
    "newFirstKillIds": [],
    "newRewards": false,
    "guestDoesNotIssueBossFirstKill": false
   }
  },
  {
   "floor": 430,
   "domain": 9,
   "slot": 30,
   "encounterId": "F430",
   "role": "wall",
   "questionId": "Q7",
   "secondaryQuestionIds": [
    "Q1"
   ],
   "windowId": "WIN_Q7",
   "cueId": "AV_Q7",
   "bossId": null,
   "formation": [
    {
     "kind": "mob",
     "beastId": "archer",
     "archetypeId": "shaman_lantern",
     "count": 1,
     "placement": "visibleCaster",
     "hpShareBps": 4000
    },
    {
     "kind": "mob",
     "beastId": "brood",
     "archetypeId": "brood_mother",
     "count": 1,
     "placement": "escortOrThreatAnchor",
     "hpShareBps": 2000
    },
    {
     "kind": "mob",
     "beastId": "mite",
     "archetypeId": "swarm_mite",
     "count": 2,
     "placement": "markedPair",
     "hpShareBps": 4000
    }
   ],
   "placementWorld": {
    "layoutId": "two_lamps",
    "anchorWorld": [
     [
      -1.8,
      0
     ],
     [
      1.4,
      1.2
     ],
     [
      1.4,
      -1.2
     ]
    ],
    "mirrorX": false,
    "rule": "coordinates local to arena center; rotate neither collider nor target after locking",
    "stageNote": "活施术者标两只可清除实体；根记录点名身份，生命链/孵化计时不按光束帧数重复触发。"
   },
   "timing": {
    "firstTellTick": 120,
    "repeatEveryTicks": 960,
    "telegraphTicks": 64,
    "windowTicks": 84,
    "closeOffsetTicks": 148,
    "deadlineTicks": 5400,
    "maxCycles": 6
   },
   "primaryParams": {
    "markedTargets": 2,
    "deadlineToFeedOffsetTicks": 300,
    "maxFeedsPerCast": 1
   },
   "autoPass": {
    "metric": "deniedSupplyRounds",
    "op": ">=",
    "value": 1,
    "unit": "count",
    "where": "断掉一轮续命/生产，或同轮两名标记对象均有真实击破终局；自然到期/转场清屏无效。",
    "sourceRule": "two tagged targets OR true source cancelled before feed",
    "anyOf": [
     {
      "metric": "deniedSupplyRounds",
      "op": ">=",
      "value": 1,
      "where": "断掉一轮续命/生产，或同轮两名标记对象均有真实击破终局；自然到期/转场清屏无效。"
     }
    ]
   },
   "mastery": {
    "metric": "twoStoppedFeeds",
    "op": ">=",
    "value": 1,
    "where": "至少两轮、两种不同 castUID 的供给都被真正阻止；单轮抢杀只算击杀，不虚拟第二轮。",
    "manualWitnessType": "exam.lantern.cut",
    "witnessRule": "manualWitnessType 是可选的单窗事实，只有满足 C3 同型 predicate 才发；不以关终mastery倒推或补发。该层mastery聚合按本行where与真实来源判断，不强制手动。"
   },
   "diagnosisKey": "v15.F430.Q7.explain",
   "routeIds": [
    "R_Q7_killcaster",
    "R_Q7_cull",
    "R_Q7_cut"
   ],
   "rewardIdentity": {
    "stageRewardKey": "floor:430",
    "keySemantics": "conceptual reference to existing floor; do not create this as a new key",
    "newFirstKillIds": [],
    "newRewards": false,
    "guestDoesNotIssueBossFirstKill": false
   }
  },
  {
   "floor": 445,
   "domain": 9,
   "slot": 45,
   "encounterId": "F445",
   "role": "wall",
   "questionId": "Q5",
   "secondaryQuestionIds": [
    "Q3"
   ],
   "windowId": "WIN_Q5",
   "cueId": "AV_Q5",
   "bossId": null,
   "formation": [
    {
     "kind": "mob",
     "beastId": "shield",
     "archetypeId": "juggernaut_ram",
     "count": 1,
     "placement": "centralPrincipal",
     "hpShareBps": 10000
    }
   ],
   "placementWorld": {
    "layoutId": "two_faces",
    "anchorWorld": [
     [
      0,
      0
     ],
     [
      2.45,
      0
     ],
     [
      -2.45,
      0
     ]
    ],
    "mirrorX": false,
    "rule": "coordinates local to arena center; rotate neither collider nor target after locking",
    "stageNote": "一具孤体，不派小怪供充能。两个相位朝向轮替，屏前显露偏侧与下一相位侧；露侧中心均可步行到。"
   },
   "timing": {
    "firstTellTick": 240,
    "repeatEveryTicks": 960,
    "telegraphTicks": 96,
    "windowTicks": 144,
    "closeOffsetTicks": 240,
    "deadlineTicks": 5400,
    "maxCycles": 6
   },
   "primaryParams": {
    "phaseIDs": [
     "A",
     "B"
    ],
    "phasePeriodTicks": 960,
    "phaseEpoch": "each new exposure obtains its own immutable generation",
    "repeatBreakNeeded": false,
    "spawnsFromMechanic": 0,
    "markedArrival": "可见、与露相不同的原生重击；合格陆墙仅处理这一下，否则横撤。",
    "optionalHeavy": {
     "root": "separateNativeHeavyCast",
     "offsetTicks": 96,
     "nominalReferenceEhpFraction": 0.28,
     "otherCasterOrNativeAuto": true,
     "gate": "Lu only if actual projected debit after other shields/mitigation reaches 0.25×hero maxHP; no paid wall in any native route"
    }
   },
   "autoPass": {
    "metric": "distinctExposedPhasesHit",
    "op": ">=",
    "value": 2,
    "unit": "count",
    "where": "两个不同 phaseID 的暴露体各至少一次真实正伤；打壳、走位、护盾、首相重复均不能顶替第二相。",
    "sourceRule": "two distinct exposed generations, positive actual hits",
    "anyOf": [
     {
      "metric": "distinctExposedPhasesHit",
      "op": ">=",
      "value": 2,
      "where": "两个不同 phaseID 的暴露体各至少一次真实正伤；打壳、走位、护盾、首相重复均不能顶替第二相。"
     }
    ]
   },
   "mastery": {
    "metric": "twoCleanPhaseHits",
    "op": ">=",
    "value": 1,
    "where": "两相各实击且均未在封闭侧浪费主攻；二相不迟于首轮再开交替相位；提前真杀记胜/未见相记NA。",
    "manualWitnessType": "exam.phase.contact",
    "witnessRule": "manualWitnessType 是可选的单窗事实，只有满足 C3 同型 predicate 才发；不以关终mastery倒推或补发。该层mastery聚合按本行where与真实来源判断，不强制手动。"
   },
   "diagnosisKey": "v15.F445.Q5.explain",
   "routeIds": [
    "R_Q5_rear",
    "R_Q5_orbit",
    "R_Q5_castoff",
    "R_Q5_wall"
   ],
   "rewardIdentity": {
    "stageRewardKey": "floor:445",
    "keySemantics": "conceptual reference to existing floor; do not create this as a new key",
    "newFirstKillIds": [],
    "newRewards": false,
    "guestDoesNotIssueBossFirstKill": false
   }
  },
  {
   "floor": 450,
   "domain": 9,
   "slot": 50,
   "encounterId": "F450",
   "role": "domainBoss",
   "questionId": "Q4",
   "secondaryQuestionIds": [
    "Q3"
   ],
   "windowId": "WIN_Q4",
   "cueId": "AV_Q4",
   "bossId": "iron_rhino",
   "formation": [
    {
     "kind": "boss",
     "beastId": "shield",
     "archetypeId": null,
     "bossId": "iron_rhino",
     "count": 1,
     "placement": "centralPrincipal",
     "hpShareBps": 10000
    }
   ],
   "placementWorld": {
    "layoutId": "sealed_cross",
    "anchorWorld": [
     [
      -3.2,
      0
     ],
     [
      2.2,
      1.6
     ],
     [
      -2,
      -1.2
     ]
    ],
    "mirrorX": false,
    "rule": "coordinates local to arena center; rotate neither collider nor target after locking",
    "stageNote": "同轮两次独立锁向，相距360刻；至少一条无须冲刺也能侧穿的安全走廊。"
   },
   "timing": {
    "firstTellTick": 168,
    "repeatEveryTicks": 1020,
    "telegraphTicks": 72,
    "windowTicks": 96,
    "closeOffsetTicks": 168,
    "deadlineTicks": 7200,
    "maxCycles": 7
   },
   "primaryParams": {
    "secondaryRootOffsetTicks": 360,
    "resolveAtOffsetsTicks": [
     168,
     528
    ],
    "rollsPerRoot": 1,
    "minimumNaturalPillars": 1,
    "impactGeometry": "two_short_charge_lanes",
    "allowWorldBlock": true,
    "allowWhiteGuard": true,
    "allowWalkExit": true,
    "selectLiveBody": true,
    "explainSubset": "Q4 的时窗、有限压力与代承共享；鬼影昔日漏判只属于 blink_assassin，王不复制其瞬移。",
    "minimumSafeLateralOffsetWorld": 1.15,
    "heroExitPolicy": "相应净距针对本次被点演员的身体中心；若点后排，玩家自身避让不算其脱线。应让真实后排在成段轨迹外，或让柱/合法代承者先成交。"
   },
   "autoPass": {
    "metric": "resolvedSurvivedAssaults",
    "op": ">=",
    "value": 1,
    "unit": "count",
    "where": "两次不同锁向中，真实躲避/化解/由合格者代承至少一次且主角仍存活；无第二根只记样本不全。",
    "sourceRule": "commit two separate castUIDs, outside trajectory approved",
    "anyOf": [
     {
      "metric": "resolvedSurvivedAssaults",
      "op": ">=",
      "value": 1,
      "where": "两次不同锁向中，真实躲避/化解/由合格者代承至少一次且主角仍存活；无第二根只记样本不全。"
     }
    ]
   },
   "mastery": {
    "metric": "twoRootSurvived",
    "op": ">=",
    "value": 1,
    "where": "两根均落地或合法取消；第二次命中的盾/红血前后值及原目标存活可追溯，首锁后再换防或留出第二次位移。",
    "manualWitnessType": "exam.ambush.reversed",
    "witnessRule": "manualWitnessType 是可选的单窗事实，只有满足 C3 同型 predicate 才发；不以关终mastery倒推或补发。该层mastery聚合按本行where与真实来源判断，不强制手动。"
   },
   "diagnosisKey": "v15.F450.Q4.explain",
   "routeIds": [
    "R_Q4_walk",
    "R_Q4_guard",
    "R_Q4_body"
   ],
   "rewardIdentity": {
    "stageRewardKey": "floor:450",
    "keySemantics": "conceptual reference to existing floor; do not create this as a new key",
    "newFirstKillIds": [],
    "newRewards": false,
    "guestDoesNotIssueBossFirstKill": false
   }
  },
  {
   "floor": 465,
   "domain": 10,
   "slot": 15,
   "encounterId": "F465",
   "role": "wall",
   "questionId": "Q8",
   "secondaryQuestionIds": [
    "Q6"
   ],
   "windowId": "WIN_Q8",
   "cueId": "AV_Q8",
   "bossId": null,
   "formation": [
    {
     "kind": "mob",
     "beastId": "archer",
     "archetypeId": "archer_spirit",
     "count": 2,
     "placement": "separatedFiringPoints",
     "hpShareBps": 5000
    },
    {
     "kind": "mob",
     "beastId": "archer",
     "archetypeId": "laser_obelisk",
     "count": 1,
     "placement": "escortOrThreatAnchor",
     "hpShareBps": 5000
    }
   ],
   "placementWorld": {
    "layoutId": "spaced_fan",
    "anchorWorld": [
     [
      -2.8,
      0
     ],
     [
      2.8,
      0
     ],
     [
      0,
      1.5
     ]
    ],
    "mirrorX": true,
    "rule": "coordinates local to arena center; rotate neither collider nor target after locking",
    "stageNote": "弹列有真弹序号，永留一条≥1.2wu无冲刺安全扇；可拆场景挡片挡一发，地火/激光不计。"
   },
   "timing": {
    "firstTellTick": 144,
    "repeatEveryTicks": 840,
    "telegraphTicks": 60,
    "windowTicks": 72,
    "closeOffsetTicks": 132,
    "deadlineTicks": 5400,
    "maxCycles": 7
   },
   "primaryParams": {
    "minimumFreeGapWidthWorld": 1.2,
    "maxNativeProjectileParentsPerVolley": 5,
    "coverDurability": 1,
    "returnCore": {
     "kind": "live_emitter_part",
     "entityBind": "以原生射手/在场域王作为已计入本关预算的活核；cast封存時将 emitterUID 与其可打的 originPartUID 和 phaseID 绑定，不额外生新血条。",
     "validFromOffsetTicks": 60,
     "launchWindowEndExclusiveTicks": 132,
     "flightMaxTicks": 96,
     "coreRadiusWorld": 0.45,
     "accept": "由实际截到的那一枚可截原生弹消费一次根，保留parentID。派生返线与仍活、同相、未换代核的当刻身体真正相交，造成正作用才发exam.return.contact；最长飞行96刻，过期、错线、空屏或源死亡只保留原真实截弹。",
     "score": "真实走隙/擦弹/截弹可过及格或按本关where达两轮汇总精通，但它们不能自行触发exam.return.contact。"
    }
   },
   "autoPass": {
    "metric": "liveVolleysAnswered",
    "op": ">=",
    "value": 1,
    "unit": "count",
    "where": "真弹列激活后穿出缺口、截住一枚真弹，或一次有记录的擦弹（射线之外原地站不计）。",
    "sourceRule": "active native projectile, crossing, graze or interception",
    "anyOf": [
     {
      "metric": "liveVolleysAnswered",
      "op": ">=",
      "value": 1,
      "where": "真弹列激活后穿出缺口、截住一枚真弹，或一次有记录的擦弹（射线之外原地站不计）。"
     }
    ]
   },
   "mastery": {
    "metric": "twoSafeVolleys",
    "op": ">=",
    "value": 1,
    "where": "两轮不同 castUID 或扇序均安全，且有至少一枚可追踪的正向拦截/擦弹/反线；空屏点技能记拒绝。",
    "manualWitnessType": "exam.return.contact",
    "witnessRule": "manualWitnessType 是可选的单窗事实，只有满足 C3 同型 predicate 才发；不以关终mastery倒推或补发。该层mastery聚合按本行where与真实来源判断，不强制手动。"
   },
   "diagnosisKey": "v15.F465.Q8.explain",
   "routeIds": [
    "R_Q8_gap",
    "R_Q8_graze",
    "R_Q8_mirror"
   ],
   "rewardIdentity": {
    "stageRewardKey": "floor:465",
    "keySemantics": "conceptual reference to existing floor; do not create this as a new key",
    "newFirstKillIds": [],
    "newRewards": false,
    "guestDoesNotIssueBossFirstKill": false
   }
  },
  {
   "floor": 480,
   "domain": 10,
   "slot": 30,
   "encounterId": "F480",
   "role": "wall",
   "questionId": "Q5",
   "secondaryQuestionIds": [
    "Q8"
   ],
   "windowId": "WIN_Q5",
   "cueId": "AV_Q5",
   "bossId": null,
   "formation": [
    {
     "kind": "mob",
     "beastId": "shield",
     "archetypeId": "shield_guard",
     "count": 1,
     "placement": "centralPrincipal",
     "hpShareBps": 10000
    }
   ],
   "placementWorld": {
    "layoutId": "two_faces",
    "anchorWorld": [
     [
      0,
      0
     ],
     [
      2.45,
      0
     ],
     [
      -2.45,
      0
     ]
    ],
    "mirrorX": true,
    "rule": "coordinates local to arena center; rotate neither collider nor target after locking",
    "stageNote": "一具孤体，不派小怪供充能。两个相位朝向轮替，屏前显露偏侧与下一相位侧；露侧中心均可步行到。"
   },
   "timing": {
    "firstTellTick": 240,
    "repeatEveryTicks": 960,
    "telegraphTicks": 96,
    "windowTicks": 144,
    "closeOffsetTicks": 240,
    "deadlineTicks": 5400,
    "maxCycles": 6
   },
   "primaryParams": {
    "phaseIDs": [
     "A",
     "B"
    ],
    "phasePeriodTicks": 960,
    "phaseEpoch": "each new exposure obtains its own immutable generation",
    "repeatBreakNeeded": false,
    "spawnsFromMechanic": 0,
    "markedArrival": "可见、与露相不同的原生重击；合格陆墙仅处理这一下，否则横撤。",
    "optionalHeavy": {
     "root": "separateNativeHeavyCast",
     "offsetTicks": 96,
     "nominalReferenceEhpFraction": 0.28,
     "otherCasterOrNativeAuto": true,
     "gate": "Lu only if actual projected debit after other shields/mitigation reaches 0.25×hero maxHP; no paid wall in any native route"
    }
   },
   "autoPass": {
    "metric": "distinctExposedPhasesHit",
    "op": ">=",
    "value": 2,
    "unit": "count",
    "where": "两个不同 phaseID 的暴露体各至少一次真实正伤；打壳、走位、护盾、首相重复均不能顶替第二相。",
    "sourceRule": "two distinct exposed generations, positive actual hits",
    "anyOf": [
     {
      "metric": "distinctExposedPhasesHit",
      "op": ">=",
      "value": 2,
      "where": "两个不同 phaseID 的暴露体各至少一次真实正伤；打壳、走位、护盾、首相重复均不能顶替第二相。"
     }
    ]
   },
   "mastery": {
    "metric": "twoCleanPhaseHits",
    "op": ">=",
    "value": 1,
    "where": "两相各实击且均未在封闭侧浪费主攻；二相不迟于首轮再开交替相位；提前真杀记胜/未见相记NA。",
    "manualWitnessType": "exam.phase.contact",
    "witnessRule": "manualWitnessType 是可选的单窗事实，只有满足 C3 同型 predicate 才发；不以关终mastery倒推或补发。该层mastery聚合按本行where与真实来源判断，不强制手动。"
   },
   "diagnosisKey": "v15.F480.Q5.explain",
   "routeIds": [
    "R_Q5_rear",
    "R_Q5_orbit",
    "R_Q5_castoff",
    "R_Q5_wall"
   ],
   "rewardIdentity": {
    "stageRewardKey": "floor:480",
    "keySemantics": "conceptual reference to existing floor; do not create this as a new key",
    "newFirstKillIds": [],
    "newRewards": false,
    "guestDoesNotIssueBossFirstKill": false
   }
  },
  {
   "floor": 495,
   "domain": 10,
   "slot": 45,
   "encounterId": "F495",
   "role": "wall",
   "questionId": "Q3",
   "secondaryQuestionIds": [
    "Q4"
   ],
   "windowId": "WIN_Q3",
   "cueId": "AV_Q3",
   "bossId": null,
   "formation": [
    {
     "kind": "mob",
     "beastId": "shield",
     "archetypeId": "shield_guard",
     "count": 1,
     "placement": "escortOrThreatAnchor",
     "hpShareBps": 3333
    },
    {
     "kind": "mob",
     "beastId": "shield",
     "archetypeId": "juggernaut_ram",
     "count": 2,
     "placement": "escortOrThreatAnchor",
     "hpShareBps": 6667
    }
   ],
   "placementWorld": {
    "layoutId": "shield_gate",
    "anchorWorld": [
     [
      0,
      0
     ],
     [
      2.9,
      0
     ],
     [
      -2.9,
      0
     ]
    ],
    "mirrorX": true,
    "rule": "coordinates local to arena center; rotate neither collider nor target after locking",
    "stageNote": "前向一层盾或定力体在中央，保留可诱撞石柱及一面空门纹。盾与定力账不混。"
   },
   "timing": {
    "firstTellTick": 144,
    "repeatEveryTicks": 960,
    "telegraphTicks": 84,
    "windowTicks": 108,
    "closeOffsetTicks": 192,
    "deadlineTicks": 5400,
    "maxCycles": 6
   },
   "primaryParams": {
    "seamRadiusWorld": 0.48,
    "chargeRangeWorld": 4.2,
    "minNaturalPillars": 1,
    "maxOpeningsPerCast": 1
   },
   "autoPass": {
    "metric": "realOpenings",
    "op": ">=",
    "value": 1,
    "unit": "count",
    "where": "至少打开一个真实空门：对应盾/定完成消费，或同一锁向冲撞实碰柱；完全未开也保持常规可伤。",
    "sourceRule": "real shield/poise depletion or obstacle contact",
    "anyOf": [
     {
      "metric": "realOpenings",
      "op": ">=",
      "value": 1,
      "where": "至少打开一个真实空门：对应盾/定完成消费，或同一锁向冲撞实碰柱；完全未开也保持常规可伤。"
     }
    ]
   },
   "mastery": {
    "metric": "sameOpeningTwoNativeHits",
    "op": ">=",
    "value": 1,
    "where": "同一 openUID 里两次独立本体实击；不能重复点亮同一空门，也不奖励永久破防。",
    "manualWitnessType": "exam.shell.open",
    "witnessRule": "manualWitnessType 是可选的单窗事实，只有满足 C3 同型 predicate 才发；不以关终mastery倒推或补发。该层mastery聚合按本行where与真实来源判断，不强制手动。"
   },
   "diagnosisKey": "v15.F495.Q3.explain",
   "routeIds": [
    "R_Q3_pressure",
    "R_Q3_column",
    "R_Q3_hinge"
   ],
   "rewardIdentity": {
    "stageRewardKey": "floor:495",
    "keySemantics": "conceptual reference to existing floor; do not create this as a new key",
    "newFirstKillIds": [],
    "newRewards": false,
    "guestDoesNotIssueBossFirstKill": false
   }
  },
  {
   "floor": 500,
   "domain": 10,
   "slot": 50,
   "encounterId": "F500",
   "role": "domainBoss",
   "questionId": "Q6",
   "secondaryQuestionIds": [
    "Q8"
   ],
   "windowId": "WIN_Q6",
   "cueId": "AV_Q6",
   "bossId": "tribulation_corpse",
   "formation": [
    {
     "kind": "boss",
     "beastId": "archer",
     "archetypeId": null,
     "bossId": "tribulation_corpse",
     "count": 1,
     "placement": "centralPrincipal",
     "hpShareBps": 6666
    },
    {
     "kind": "mob",
     "beastId": "archer",
     "archetypeId": "laser_obelisk",
     "count": 2,
     "placement": "pairedBreakableParts",
     "hpShareBps": 2222
    },
    {
     "kind": "mob",
     "beastId": "archer",
     "archetypeId": "shaman_lantern",
     "count": 1,
     "placement": "visibleCaster",
     "hpShareBps": 1112
    }
   ],
   "placementWorld": {
    "layoutId": "part_cast",
    "anchorWorld": [
     [
      -2,
      0
     ],
     [
      2.1,
      0
     ],
     [
      0,
      1.2
     ]
    ],
    "mirrorX": true,
    "rule": "coordinates local to arena center; rotate neither collider nor target after locking",
    "stageNote": "两枚可选部件 + 可取消的守部件者与可站断的近端开关；本体或免控的仪式不直接吃硬断。"
   },
   "timing": {
    "firstTellTick": 120,
    "repeatEveryTicks": 960,
    "telegraphTicks": 72,
    "windowTicks": 96,
    "closeOffsetTicks": 168,
    "deadlineTicks": 7200,
    "maxCycles": 8
   },
   "primaryParams": {
    "targetableParts": 2,
    "nativeInterruptibleCustodians": 1,
    "nearSwitchHoldTicks": 72,
    "switchRadiusWorld": 0.8,
    "castDeadlineOffsetTicks": 300,
    "fullMasteryCutoffOffsetTicks": 240,
    "auxiliaryWriteRule": "站印达标：部件关闭且绑定次要cast由active转cancelled；只走原生及格，不伪报manual击破"
   },
   "autoPass": {
    "metric": "componentOrCastStops",
    "op": ">=",
    "value": 1,
    "unit": "count",
    "where": "一枚有实体UID的部件被破/关闭，或可断副读条正式取消；只记部分阻断，绝不跳过剩余部件。",
    "sourceRule": "target part UID, actual disable, not global boss interrupt",
    "anyOf": [
     {
      "metric": "componentOrCastStops",
      "op": ">=",
      "value": 1,
      "where": "一枚有实体UID的部件被破/关闭，或可断副读条正式取消；只记部分阻断，绝不跳过剩余部件。"
     }
    ]
   },
   "mastery": {
    "metric": "allPartsClosedEarly",
    "op": ">=",
    "value": 1,
    "where": "同一次 castUID 的两枚部件均实际关闭，最后一枚在明确截止前≥60刻关闭；看见特效不算断法。",
    "manualWitnessType": "exam.part.denied",
    "witnessRule": "manualWitnessType 是可选的单窗事实，只有满足 C3 同型 predicate 才发；不以关终mastery倒推或补发。该层mastery聚合按本行where与真实来源判断，不强制手动。"
   },
   "diagnosisKey": "v15.F500.Q6.explain",
   "routeIds": [
    "R_Q6_part",
    "R_Q6_switchplate",
    "R_Q6_agent"
   ],
   "rewardIdentity": {
    "stageRewardKey": "floor:500",
    "keySemantics": "conceptual reference to existing floor; do not create this as a new key",
    "newFirstKillIds": [],
    "newRewards": false,
    "guestDoesNotIssueBossFirstKill": false
   }
  },
  {
   "floor": 515,
   "domain": 11,
   "slot": 15,
   "encounterId": "F515",
   "role": "wall",
   "questionId": "Q1",
   "secondaryQuestionIds": [
    "Q8"
   ],
   "windowId": "WIN_Q1",
   "cueId": "AV_Q1",
   "bossId": null,
   "formation": [
    {
     "kind": "mob",
     "beastId": "wolf",
     "archetypeId": "wolf_stalker",
     "count": 2,
     "placement": "cohortLane",
     "hpShareBps": 3333
    },
    {
     "kind": "mob",
     "beastId": "mite",
     "archetypeId": "swarm_mite",
     "count": 3,
     "placement": "cohortLane",
     "hpShareBps": 5000
    },
    {
     "kind": "mob",
     "beastId": "brood",
     "archetypeId": "bomber_spider",
     "count": 1,
     "placement": "cohortLane",
     "hpShareBps": 1667
    }
   ],
   "placementWorld": {
    "layoutId": "gate_cross",
    "anchorWorld": [
     [
      -4,
      2
     ],
     [
      -4,
      -2
     ],
     [
      4,
      2
     ],
     [
      4,
      -2
     ],
     [
      0,
      4
     ],
     [
      0,
      -4
     ]
    ],
    "mirrorX": false,
    "rule": "coordinates local to arena center; rotate neither collider nor target after locking",
    "stageNote": "六个可杀目标从三条斜线汇合。首轮各有同一批次 UID，不把王/尸体/第二批计入。"
   },
   "timing": {
    "firstTellTick": 168,
    "repeatEveryTicks": 720,
    "telegraphTicks": 72,
    "windowTicks": 120,
    "closeOffsetTicks": 192,
    "deadlineTicks": 5400,
    "maxCycles": 8
   },
   "primaryParams": {
    "batchSize": 6,
    "finishDeadlineOffsetTicks": 360,
    "cohortSpacingWorld": 1.4
   },
   "autoPass": {
    "metric": "cohortUniqueDefeats",
    "op": ">=",
    "value": 3,
    "unit": "count",
    "where": "首批开始后360刻内击破至少3个不同带标活体；下一波正常出，漏题不锁王。",
    "sourceRule": "nearest 3 valid live cohort UIDs",
    "anyOf": [
     {
      "metric": "cohortUniqueDefeats",
      "op": ">=",
      "value": 3,
      "where": "首批开始后360刻内击破至少3个不同带标活体；下一波正常出，漏题不锁王。"
     }
    ]
   },
   "mastery": {
    "metric": "cohortVolleyFinish",
    "op": ">=",
    "value": 1,
    "where": "聚线一击命中至少3个不同活体；240刻内另一原生攻击至少完成一次带标终结。",
    "manualWitnessType": "exam.cluster.contact",
    "witnessRule": "manualWitnessType 是可选的单窗事实，只有满足 C3 同型 predicate 才发；不以关终mastery倒推或补发。该层mastery聚合按本行where与真实来源判断，不强制手动。"
   },
   "diagnosisKey": "v15.F515.Q1.explain",
   "routeIds": [
    "R_Q1_rank",
    "R_Q1_band",
    "R_Q1_fuse"
   ],
   "rewardIdentity": {
    "stageRewardKey": "floor:515",
    "keySemantics": "conceptual reference to existing floor; do not create this as a new key",
    "newFirstKillIds": [],
    "newRewards": false,
    "guestDoesNotIssueBossFirstKill": false
   }
  },
  {
   "floor": 530,
   "domain": 11,
   "slot": 30,
   "encounterId": "F530",
   "role": "wall",
   "questionId": "Q6",
   "secondaryQuestionIds": [
    "Q7"
   ],
   "windowId": "WIN_Q6",
   "cueId": "AV_Q6",
   "bossId": null,
   "formation": [
    {
     "kind": "mob",
     "beastId": "archer",
     "archetypeId": "laser_obelisk",
     "count": 2,
     "placement": "pairedBreakableParts",
     "hpShareBps": 5714
    },
    {
     "kind": "mob",
     "beastId": "archer",
     "archetypeId": "shaman_lantern",
     "count": 1,
     "placement": "visibleCaster",
     "hpShareBps": 2857
    },
    {
     "kind": "mob",
     "beastId": "brood",
     "archetypeId": "brood_mother",
     "count": 1,
     "placement": "escortOrThreatAnchor",
     "hpShareBps": 1429
    }
   ],
   "placementWorld": {
    "layoutId": "part_cast",
    "anchorWorld": [
     [
      -2,
      0
     ],
     [
      2.1,
      0
     ],
     [
      0,
      1.2
     ]
    ],
    "mirrorX": false,
    "rule": "coordinates local to arena center; rotate neither collider nor target after locking",
    "stageNote": "两枚可选部件 + 可取消的守部件者与可站断的近端开关；本体或免控的仪式不直接吃硬断。"
   },
   "timing": {
    "firstTellTick": 168,
    "repeatEveryTicks": 1080,
    "telegraphTicks": 72,
    "windowTicks": 96,
    "closeOffsetTicks": 168,
    "deadlineTicks": 5400,
    "maxCycles": 5
   },
   "primaryParams": {
    "targetableParts": 2,
    "nativeInterruptibleCustodians": 1,
    "nearSwitchHoldTicks": 72,
    "switchRadiusWorld": 0.8,
    "castDeadlineOffsetTicks": 300,
    "fullMasteryCutoffOffsetTicks": 240,
    "auxiliaryWriteRule": "站印达标：部件关闭且绑定次要cast由active转cancelled；只走原生及格，不伪报manual击破"
   },
   "autoPass": {
    "metric": "componentOrCastStops",
    "op": ">=",
    "value": 1,
    "unit": "count",
    "where": "一枚有实体UID的部件被破/关闭，或可断副读条正式取消；只记部分阻断，绝不跳过剩余部件。",
    "sourceRule": "target part UID, actual disable, not global boss interrupt",
    "anyOf": [
     {
      "metric": "componentOrCastStops",
      "op": ">=",
      "value": 1,
      "where": "一枚有实体UID的部件被破/关闭，或可断副读条正式取消；只记部分阻断，绝不跳过剩余部件。"
     }
    ]
   },
   "mastery": {
    "metric": "allPartsClosedEarly",
    "op": ">=",
    "value": 1,
    "where": "同一次 castUID 的两枚部件均实际关闭，最后一枚在明确截止前≥60刻关闭；看见特效不算断法。",
    "manualWitnessType": "exam.part.denied",
    "witnessRule": "manualWitnessType 是可选的单窗事实，只有满足 C3 同型 predicate 才发；不以关终mastery倒推或补发。该层mastery聚合按本行where与真实来源判断，不强制手动。"
   },
   "diagnosisKey": "v15.F530.Q6.explain",
   "routeIds": [
    "R_Q6_part",
    "R_Q6_switchplate",
    "R_Q6_agent"
   ],
   "rewardIdentity": {
    "stageRewardKey": "floor:530",
    "keySemantics": "conceptual reference to existing floor; do not create this as a new key",
    "newFirstKillIds": [],
    "newRewards": false,
    "guestDoesNotIssueBossFirstKill": false
   }
  },
  {
   "floor": 545,
   "domain": 11,
   "slot": 45,
   "encounterId": "F545",
   "role": "wall",
   "questionId": "Q8",
   "secondaryQuestionIds": [
    "Q4"
   ],
   "windowId": "WIN_Q8",
   "cueId": "AV_Q8",
   "bossId": null,
   "formation": [
    {
     "kind": "mob",
     "beastId": "archer",
     "archetypeId": "archer_spirit",
     "count": 2,
     "placement": "separatedFiringPoints",
     "hpShareBps": 4000
    },
    {
     "kind": "mob",
     "beastId": "shield",
     "archetypeId": "shield_guard",
     "count": 1,
     "placement": "escortOrThreatAnchor",
     "hpShareBps": 6000
    }
   ],
   "placementWorld": {
    "layoutId": "spaced_fan",
    "anchorWorld": [
     [
      -2.8,
      0
     ],
     [
      2.8,
      0
     ],
     [
      0,
      1.5
     ]
    ],
    "mirrorX": false,
    "rule": "coordinates local to arena center; rotate neither collider nor target after locking",
    "stageNote": "弹列有真弹序号，永留一条≥1.2wu无冲刺安全扇；可拆场景挡片挡一发，地火/激光不计。"
   },
   "timing": {
    "firstTellTick": 168,
    "repeatEveryTicks": 720,
    "telegraphTicks": 60,
    "windowTicks": 72,
    "closeOffsetTicks": 132,
    "deadlineTicks": 5400,
    "maxCycles": 8
   },
   "primaryParams": {
    "minimumFreeGapWidthWorld": 1.2,
    "maxNativeProjectileParentsPerVolley": 5,
    "coverDurability": 1,
    "returnCore": {
     "kind": "live_emitter_part",
     "entityBind": "以原生射手/在场域王作为已计入本关预算的活核；cast封存時将 emitterUID 与其可打的 originPartUID 和 phaseID 绑定，不额外生新血条。",
     "validFromOffsetTicks": 60,
     "launchWindowEndExclusiveTicks": 132,
     "flightMaxTicks": 96,
     "coreRadiusWorld": 0.45,
     "accept": "由实际截到的那一枚可截原生弹消费一次根，保留parentID。派生返线与仍活、同相、未换代核的当刻身体真正相交，造成正作用才发exam.return.contact；最长飞行96刻，过期、错线、空屏或源死亡只保留原真实截弹。",
     "score": "真实走隙/擦弹/截弹可过及格或按本关where达两轮汇总精通，但它们不能自行触发exam.return.contact。"
    }
   },
   "autoPass": {
    "metric": "liveVolleysAnswered",
    "op": ">=",
    "value": 1,
    "unit": "count",
    "where": "真弹列激活后穿出缺口、截住一枚真弹，或一次有记录的擦弹（射线之外原地站不计）。",
    "sourceRule": "active native projectile, crossing, graze or interception",
    "anyOf": [
     {
      "metric": "liveVolleysAnswered",
      "op": ">=",
      "value": 1,
      "where": "真弹列激活后穿出缺口、截住一枚真弹，或一次有记录的擦弹（射线之外原地站不计）。"
     }
    ]
   },
   "mastery": {
    "metric": "twoSafeVolleys",
    "op": ">=",
    "value": 1,
    "where": "两轮不同 castUID 或扇序均安全，且有至少一枚可追踪的正向拦截/擦弹/反线；空屏点技能记拒绝。",
    "manualWitnessType": "exam.return.contact",
    "witnessRule": "manualWitnessType 是可选的单窗事实，只有满足 C3 同型 predicate 才发；不以关终mastery倒推或补发。该层mastery聚合按本行where与真实来源判断，不强制手动。"
   },
   "diagnosisKey": "v15.F545.Q8.explain",
   "routeIds": [
    "R_Q8_gap",
    "R_Q8_graze",
    "R_Q8_mirror"
   ],
   "rewardIdentity": {
    "stageRewardKey": "floor:545",
    "keySemantics": "conceptual reference to existing floor; do not create this as a new key",
    "newFirstKillIds": [],
    "newRewards": false,
    "guestDoesNotIssueBossFirstKill": false
   }
  },
  {
   "floor": 550,
   "domain": 11,
   "slot": 50,
   "encounterId": "F550",
   "role": "domainBoss",
   "questionId": "Q3",
   "secondaryQuestionIds": [
    "Q6"
   ],
   "windowId": "WIN_Q3",
   "cueId": "AV_Q3",
   "bossId": "immovable_king",
   "formation": [
    {
     "kind": "boss",
     "beastId": "shield",
     "archetypeId": null,
     "bossId": "immovable_king",
     "count": 1,
     "placement": "centralPrincipal",
     "hpShareBps": 8000
    },
    {
     "kind": "mob",
     "beastId": "shield",
     "archetypeId": "juggernaut_ram",
     "count": 1,
     "placement": "escortOrThreatAnchor",
     "hpShareBps": 2000
    }
   ],
   "placementWorld": {
    "layoutId": "shield_gate",
    "anchorWorld": [
     [
      0,
      0
     ],
     [
      2.9,
      0
     ],
     [
      -2.9,
      0
     ]
    ],
    "mirrorX": false,
    "rule": "coordinates local to arena center; rotate neither collider nor target after locking",
    "stageNote": "前向一层盾或定力体在中央，保留可诱撞石柱及一面空门纹。盾与定力账不混。"
   },
   "timing": {
    "firstTellTick": 144,
    "repeatEveryTicks": 960,
    "telegraphTicks": 84,
    "windowTicks": 108,
    "closeOffsetTicks": 192,
    "deadlineTicks": 7200,
    "maxCycles": 8
   },
   "primaryParams": {
    "seamRadiusWorld": 0.48,
    "chargeRangeWorld": 4.2,
    "minNaturalPillars": 1,
    "maxOpeningsPerCast": 1
   },
   "autoPass": {
    "metric": "realOpenings",
    "op": ">=",
    "value": 1,
    "unit": "count",
    "where": "至少打开一个真实空门：对应盾/定完成消费，或同一锁向冲撞实碰柱；完全未开也保持常规可伤。",
    "sourceRule": "real shield/poise depletion or obstacle contact",
    "anyOf": [
     {
      "metric": "realOpenings",
      "op": ">=",
      "value": 1,
      "where": "至少打开一个真实空门：对应盾/定完成消费，或同一锁向冲撞实碰柱；完全未开也保持常规可伤。"
     }
    ]
   },
   "mastery": {
    "metric": "sameOpeningTwoNativeHits",
    "op": ">=",
    "value": 1,
    "where": "同一 openUID 里两次独立本体实击；不能重复点亮同一空门，也不奖励永久破防。",
    "manualWitnessType": "exam.shell.open",
    "witnessRule": "manualWitnessType 是可选的单窗事实，只有满足 C3 同型 predicate 才发；不以关终mastery倒推或补发。该层mastery聚合按本行where与真实来源判断，不强制手动。"
   },
   "diagnosisKey": "v15.F550.Q3.explain",
   "routeIds": [
    "R_Q3_pressure",
    "R_Q3_column",
    "R_Q3_hinge"
   ],
   "rewardIdentity": {
    "stageRewardKey": "floor:550",
    "keySemantics": "conceptual reference to existing floor; do not create this as a new key",
    "newFirstKillIds": [],
    "newRewards": false,
    "guestDoesNotIssueBossFirstKill": false
   }
  },
  {
   "floor": 565,
   "domain": 12,
   "slot": 15,
   "encounterId": "F565",
   "role": "wall",
   "questionId": "Q4",
   "secondaryQuestionIds": [
    "Q8"
   ],
   "windowId": "WIN_Q4",
   "cueId": "AV_Q4",
   "bossId": null,
   "formation": [
    {
     "kind": "mob",
     "beastId": "grunt",
     "archetypeId": "blink_assassin",
     "count": 2,
     "placement": "lockedThreatLane",
     "hpShareBps": 6666
    },
    {
     "kind": "mob",
     "beastId": "archer",
     "archetypeId": "archer_spirit",
     "count": 1,
     "placement": "lockedThreatLane",
     "hpShareBps": 3334
    }
   ],
   "placementWorld": {
    "layoutId": "sealed_cross",
    "anchorWorld": [
     [
      -3.2,
      0
     ],
     [
      2.2,
      1.6
     ],
     [
      -2,
      -1.2
     ]
    ],
    "mirrorX": true,
    "rule": "coordinates local to arena center; rotate neither collider nor target after locking",
    "stageNote": "同轮两次独立锁向，相距360刻；至少一条无须冲刺也能侧穿的安全走廊。"
   },
   "timing": {
    "firstTellTick": 120,
    "repeatEveryTicks": 1020,
    "telegraphTicks": 72,
    "windowTicks": 96,
    "closeOffsetTicks": 168,
    "deadlineTicks": 5400,
    "maxCycles": 5
   },
   "primaryParams": {
    "secondaryRootOffsetTicks": 360,
    "resolveAtOffsetsTicks": [
     168,
     528
    ],
    "rollsPerRoot": 1,
    "minimumNaturalPillars": 1,
    "minimumSafeLateralOffsetWorld": 1.15,
    "heroExitPolicy": "相应净距针对本次被点演员的身体中心；若点后排，玩家自身避让不算其脱线。应让真实后排在成段轨迹外，或让柱/合法代承者先成交。"
   },
   "autoPass": {
    "metric": "resolvedSurvivedAssaults",
    "op": ">=",
    "value": 1,
    "unit": "count",
    "where": "两次不同锁向中，真实躲避/化解/由合格者代承至少一次且主角仍存活；无第二根只记样本不全。",
    "sourceRule": "commit two separate castUIDs, outside trajectory approved",
    "anyOf": [
     {
      "metric": "resolvedSurvivedAssaults",
      "op": ">=",
      "value": 1,
      "where": "两次不同锁向中，真实躲避/化解/由合格者代承至少一次且主角仍存活；无第二根只记样本不全。"
     }
    ]
   },
   "mastery": {
    "metric": "twoRootSurvived",
    "op": ">=",
    "value": 1,
    "where": "两根均落地或合法取消；第二次命中的盾/红血前后值及原目标存活可追溯，首锁后再换防或留出第二次位移。",
    "manualWitnessType": "exam.ambush.reversed",
    "witnessRule": "manualWitnessType 是可选的单窗事实，只有满足 C3 同型 predicate 才发；不以关终mastery倒推或补发。该层mastery聚合按本行where与真实来源判断，不强制手动。"
   },
   "diagnosisKey": "v15.F565.Q4.explain",
   "routeIds": [
    "R_Q4_walk",
    "R_Q4_guard",
    "R_Q4_body"
   ],
   "rewardIdentity": {
    "stageRewardKey": "floor:565",
    "keySemantics": "conceptual reference to existing floor; do not create this as a new key",
    "newFirstKillIds": [],
    "newRewards": false,
    "guestDoesNotIssueBossFirstKill": false
   }
  },
  {
   "floor": 580,
   "domain": 12,
   "slot": 30,
   "encounterId": "F580",
   "role": "wall",
   "questionId": "Q2",
   "secondaryQuestionIds": [
    "Q7"
   ],
   "windowId": "WIN_Q2",
   "cueId": "AV_Q2",
   "bossId": null,
   "formation": [
    {
     "kind": "mob",
     "beastId": "archer",
     "archetypeId": "archer_spirit",
     "count": 1,
     "placement": "separatedFiringPoints",
     "hpShareBps": 1111
    },
    {
     "kind": "mob",
     "beastId": "archer",
     "archetypeId": "shaman_lantern",
     "count": 1,
     "placement": "visibleCaster",
     "hpShareBps": 2222
    },
    {
     "kind": "mob",
     "beastId": "shield",
     "archetypeId": "shield_guard",
     "count": 2,
     "placement": "escortOrThreatAnchor",
     "hpShareBps": 6667
    }
   ],
   "placementWorld": {
    "layoutId": "split_sight",
    "anchorWorld": [
     [
      -3.1,
      1.8
     ],
     [
      3.1,
      -1.8
     ],
     [
      -0.6,
      0.4
     ]
    ],
    "mirrorX": true,
    "rule": "coordinates local to arena center; rotate neither collider nor target after locking",
    "stageNote": "两端各一个独立活射源/施术点，距离≥5wu；中央有半宽0.45、高1.15wu的有限掩体，保留侧路。"
   },
   "timing": {
    "firstTellTick": 120,
    "repeatEveryTicks": 840,
    "telegraphTicks": 80,
    "windowTicks": 96,
    "closeOffsetTicks": 176,
    "deadlineTicks": 5400,
    "maxCycles": 7
   },
   "primaryParams": {
    "minimumFiringPointSeparationWorld": 5,
    "coverDurability": 2,
    "minimumLiveProjectiles": 2
   },
   "autoPass": {
    "metric": "remoteThreatsStopped",
    "op": ">=",
    "value": 1,
    "unit": "count",
    "where": "同轮止住其一（真击破或合法中断），或同发射轮让掩体/合法拦截消去2枚原生弹。",
    "sourceRule": "visible interruptible source or actual obstacle intercept",
    "anyOf": [
     {
      "metric": "remoteThreatsStopped",
      "op": ">=",
      "value": 1,
      "where": "同一原生远点施术者在实际活动的读条/发射前被击破或正式中断"
     },
     {
      "metric": "destroyedProjectileCount",
      "op": ">=",
      "value": 2,
      "sameVolley": true,
      "distinct": "projectileUID",
      "where": "同源同轮两枚真实原生箭被已登记拦截者/活柱销毁，未触弹的躲避不算。"
     }
    ]
   },
   "mastery": {
    "metric": "twoSourcesStopped",
    "op": ">=",
    "value": 1,
    "where": "先阻第一源，再在360刻内对第二个不同源造成有效阻断/终结；无第二源则NA。",
    "manualWitnessType": "exam.backline.cut",
    "witnessRule": "manualWitnessType 是可选的单窗事实，只有满足 C3 同型 predicate 才发；不以关终mastery倒推或补发。该层mastery聚合按本行where与真实来源判断，不强制手动。"
   },
   "diagnosisKey": "v15.F580.Q2.explain",
   "routeIds": [
    "R_Q2_flank",
    "R_Q2_cover",
    "R_Q2_windup"
   ],
   "rewardIdentity": {
    "stageRewardKey": "floor:580",
    "keySemantics": "conceptual reference to existing floor; do not create this as a new key",
    "newFirstKillIds": [],
    "newRewards": false,
    "guestDoesNotIssueBossFirstKill": false
   }
  },
  {
   "floor": 595,
   "domain": 12,
   "slot": 45,
   "encounterId": "F595",
   "role": "guest",
   "questionId": "Q7",
   "secondaryQuestionIds": [
    "Q1"
   ],
   "windowId": "WIN_Q7",
   "cueId": "AV_Q7",
   "bossId": "star_devourer",
   "formation": [
    {
     "kind": "boss",
     "beastId": "brood",
     "archetypeId": null,
     "bossId": "star_devourer",
     "count": 1,
     "placement": "centralPrincipal",
     "hpShareBps": 7500
    },
    {
     "kind": "mob",
     "beastId": "archer",
     "archetypeId": "shaman_lantern",
     "count": 1,
     "placement": "visibleCaster",
     "hpShareBps": 1250
    },
    {
     "kind": "mob",
     "beastId": "mite",
     "archetypeId": "swarm_mite",
     "count": 2,
     "placement": "markedPair",
     "hpShareBps": 1250
    }
   ],
   "placementWorld": {
    "layoutId": "two_lamps",
    "anchorWorld": [
     [
      -1.8,
      0
     ],
     [
      1.4,
      1.2
     ],
     [
      1.4,
      -1.2
     ]
    ],
    "mirrorX": true,
    "rule": "coordinates local to arena center; rotate neither collider nor target after locking",
    "stageNote": "活施术者标两只可清除实体；根记录点名身份，生命链/孵化计时不按光束帧数重复触发。"
   },
   "timing": {
    "firstTellTick": 120,
    "repeatEveryTicks": 960,
    "telegraphTicks": 64,
    "windowTicks": 84,
    "closeOffsetTicks": 148,
    "deadlineTicks": 5400,
    "maxCycles": 6
   },
   "primaryParams": {
    "markedTargets": 2,
    "deadlineToFeedOffsetTicks": 300,
    "maxFeedsPerCast": 1
   },
   "autoPass": {
    "metric": "deniedSupplyRounds",
    "op": ">=",
    "value": 1,
    "unit": "count",
    "where": "断掉一轮续命/生产，或同轮两名标记对象均有真实击破终局；自然到期/转场清屏无效。",
    "sourceRule": "two tagged targets OR true source cancelled before feed",
    "anyOf": [
     {
      "metric": "deniedSupplyRounds",
      "op": ">=",
      "value": 1,
      "where": "断掉一轮续命/生产，或同轮两名标记对象均有真实击破终局；自然到期/转场清屏无效。"
     }
    ]
   },
   "mastery": {
    "metric": "twoStoppedFeeds",
    "op": ">=",
    "value": 1,
    "where": "至少两轮、两种不同 castUID 的供给都被真正阻止；单轮抢杀只算击杀，不虚拟第二轮。",
    "manualWitnessType": "exam.lantern.cut",
    "witnessRule": "manualWitnessType 是可选的单窗事实，只有满足 C3 同型 predicate 才发；不以关终mastery倒推或补发。该层mastery聚合按本行where与真实来源判断，不强制手动。"
   },
   "diagnosisKey": "v15.F595.Q7.explain",
   "routeIds": [
    "R_Q7_killcaster",
    "R_Q7_cull",
    "R_Q7_cut"
   ],
   "rewardIdentity": {
    "stageRewardKey": "floor:595",
    "keySemantics": "conceptual reference to existing floor; do not create this as a new key",
    "newFirstKillIds": [],
    "newRewards": false,
    "guestDoesNotIssueBossFirstKill": true
   }
  },
  {
   "floor": 600,
   "domain": 12,
   "slot": 50,
   "encounterId": "F600",
   "role": "domainBoss",
   "questionId": "Q5",
   "secondaryQuestionIds": [
    "Q3"
   ],
   "windowId": "WIN_Q5",
   "cueId": "AV_Q5",
   "bossId": "ancient_emperor",
   "formation": [
    {
     "kind": "boss",
     "beastId": "shield",
     "archetypeId": null,
     "bossId": "ancient_emperor",
     "count": 1,
     "placement": "centralPrincipal",
     "hpShareBps": 10000
    }
   ],
   "placementWorld": {
    "layoutId": "two_faces",
    "anchorWorld": [
     [
      0,
      0
     ],
     [
      2.45,
      0
     ],
     [
      -2.45,
      0
     ]
    ],
    "mirrorX": true,
    "rule": "coordinates local to arena center; rotate neither collider nor target after locking",
    "stageNote": "一具孤体，不派小怪供充能。两个相位朝向轮替，屏前显露偏侧与下一相位侧；露侧中心均可步行到。"
   },
   "timing": {
    "firstTellTick": 240,
    "repeatEveryTicks": 960,
    "telegraphTicks": 96,
    "windowTicks": 144,
    "closeOffsetTicks": 240,
    "deadlineTicks": 7200,
    "maxCycles": 8
   },
   "primaryParams": {
    "phaseIDs": [
     "A",
     "B"
    ],
    "phasePeriodTicks": 960,
    "phaseEpoch": "each new exposure obtains its own immutable generation",
    "repeatBreakNeeded": false,
    "spawnsFromMechanic": 0,
    "markedArrival": "可见、与露相不同的原生重击；合格陆墙仅处理这一下，否则横撤。",
    "optionalHeavy": {
     "root": "separateNativeHeavyCast",
     "offsetTicks": 96,
     "nominalReferenceEhpFraction": 0.28,
     "otherCasterOrNativeAuto": true,
     "gate": "Lu only if actual projected debit after other shields/mitigation reaches 0.25×hero maxHP; no paid wall in any native route"
    }
   },
   "autoPass": {
    "metric": "distinctExposedPhasesHit",
    "op": ">=",
    "value": 2,
    "unit": "count",
    "where": "两个不同 phaseID 的暴露体各至少一次真实正伤；打壳、走位、护盾、首相重复均不能顶替第二相。",
    "sourceRule": "two distinct exposed generations, positive actual hits",
    "anyOf": [
     {
      "metric": "distinctExposedPhasesHit",
      "op": ">=",
      "value": 2,
      "where": "两个不同 phaseID 的暴露体各至少一次真实正伤；打壳、走位、护盾、首相重复均不能顶替第二相。"
     }
    ]
   },
   "mastery": {
    "metric": "twoCleanPhaseHits",
    "op": ">=",
    "value": 1,
    "where": "两相各实击且均未在封闭侧浪费主攻；二相不迟于首轮再开交替相位；提前真杀记胜/未见相记NA。",
    "manualWitnessType": "exam.phase.contact",
    "witnessRule": "manualWitnessType 是可选的单窗事实，只有满足 C3 同型 predicate 才发；不以关终mastery倒推或补发。该层mastery聚合按本行where与真实来源判断，不强制手动。"
   },
   "diagnosisKey": "v15.F600.Q5.explain",
   "routeIds": [
    "R_Q5_rear",
    "R_Q5_orbit",
    "R_Q5_castoff",
    "R_Q5_wall"
   ],
   "rewardIdentity": {
    "stageRewardKey": "floor:600",
    "keySemantics": "conceptual reference to existing floor; do not create this as a new key",
    "newFirstKillIds": [],
    "newRewards": false,
    "guestDoesNotIssueBossFirstKill": false
   }
  }
 ],
 "routes": [
  {
   "routeId": "R_Q1_rank",
   "tacticId": "gate_cross.rank",
   "questionId": "Q1",
   "requiredGuardians": [],
   "requiresGu": 0,
   "requiresVenerable": false,
   "requiresRepeatBreak": false,
   "weaponFormIds": [
    "sword"
   ]
  },
  {
   "routeId": "R_Q1_band",
   "tacticId": "gate_cross.band",
   "questionId": "Q1",
   "requiredGuardians": [],
   "requiresGu": 0,
   "requiresVenerable": false,
   "requiresRepeatBreak": false,
   "weaponFormIds": [
    "star"
   ]
  },
  {
   "routeId": "R_Q1_fuse",
   "tacticId": "gate_cross.fuse",
   "questionId": "Q1",
   "requiredGuardians": [],
   "requiresGu": 0,
   "requiresVenerable": false,
   "requiresRepeatBreak": false,
   "weaponFormIds": [
    "gu"
   ]
  },
  {
   "routeId": "R_Q2_flank",
   "tacticId": "split_sight.flank",
   "questionId": "Q2",
   "requiredGuardians": [],
   "requiresGu": 0,
   "requiresVenerable": false,
   "requiresRepeatBreak": false,
   "weaponFormIds": [
    "sword"
   ]
  },
  {
   "routeId": "R_Q2_cover",
   "tacticId": "split_sight.cover",
   "questionId": "Q2",
   "requiredGuardians": [],
   "requiresGu": 0,
   "requiresVenerable": false,
   "requiresRepeatBreak": false,
   "weaponFormIds": [
    "sword",
    "blade",
    "thunder",
    "gu",
    "star"
   ]
  },
  {
   "routeId": "R_Q2_windup",
   "tacticId": "split_sight.windup",
   "questionId": "Q2",
   "requiredGuardians": [],
   "requiresGu": 0,
   "requiresVenerable": false,
   "requiresRepeatBreak": false,
   "weaponFormIds": [
    "thunder"
   ]
  },
  {
   "routeId": "R_Q3_pressure",
   "tacticId": "shield_gate.pressure",
   "questionId": "Q3",
   "requiredGuardians": [],
   "requiresGu": 0,
   "requiresVenerable": false,
   "requiresRepeatBreak": false,
   "weaponFormIds": [
    "blade"
   ]
  },
  {
   "routeId": "R_Q3_column",
   "tacticId": "shield_gate.column",
   "questionId": "Q3",
   "requiredGuardians": [],
   "requiresGu": 0,
   "requiresVenerable": false,
   "requiresRepeatBreak": false,
   "weaponFormIds": [
    "sword",
    "blade",
    "thunder",
    "gu",
    "star"
   ]
  },
  {
   "routeId": "R_Q3_hinge",
   "tacticId": "shield_gate.hinge",
   "questionId": "Q3",
   "requiredGuardians": [],
   "requiresGu": 0,
   "requiresVenerable": false,
   "requiresRepeatBreak": false,
   "weaponFormIds": [
    "star"
   ]
  },
  {
   "routeId": "R_Q4_walk",
   "tacticId": "sealed_cross.walk",
   "questionId": "Q4",
   "requiredGuardians": [],
   "requiresGu": 0,
   "requiresVenerable": false,
   "requiresRepeatBreak": false,
   "weaponFormIds": [
    "sword",
    "blade",
    "thunder",
    "gu",
    "star"
   ]
  },
  {
   "routeId": "R_Q4_guard",
   "tacticId": "sealed_cross.guard",
   "questionId": "Q4",
   "requiredGuardians": [],
   "requiresGu": 0,
   "requiresVenerable": false,
   "requiresRepeatBreak": false,
   "weaponFormIds": [
    "sword",
    "blade",
    "thunder",
    "gu",
    "star"
   ]
  },
  {
   "routeId": "R_Q4_body",
   "tacticId": "sealed_cross.body",
   "questionId": "Q4",
   "requiredGuardians": [],
   "requiresGu": 0,
   "requiresVenerable": false,
   "requiresRepeatBreak": false,
   "weaponFormIds": [
    "sword",
    "blade",
    "thunder",
    "gu",
    "star"
   ]
  },
  {
   "routeId": "R_Q5_rear",
   "tacticId": "two_faces.rear",
   "questionId": "Q5",
   "requiredGuardians": [],
   "requiresGu": 0,
   "requiresVenerable": false,
   "requiresRepeatBreak": false,
   "weaponFormIds": [
    "blade"
   ]
  },
  {
   "routeId": "R_Q5_orbit",
   "tacticId": "two_faces.orbit",
   "questionId": "Q5",
   "requiredGuardians": [],
   "requiresGu": 0,
   "requiresVenerable": false,
   "requiresRepeatBreak": false,
   "weaponFormIds": [
    "star"
   ]
  },
  {
   "routeId": "R_Q5_castoff",
   "tacticId": "two_faces.castoff",
   "questionId": "Q5",
   "requiredGuardians": [],
   "requiresGu": 0,
   "requiresVenerable": false,
   "requiresRepeatBreak": false,
   "weaponFormIds": [
    "sword"
   ]
  },
  {
   "routeId": "R_Q5_wall",
   "tacticId": "two_faces.wall",
   "questionId": "Q5",
   "requiredGuardians": [
    "lu_weiyin"
   ],
   "requiresGu": 0,
   "requiresVenerable": false,
   "requiresRepeatBreak": false,
   "weaponFormIds": [
    "thunder"
   ]
  },
  {
   "routeId": "R_Q6_part",
   "tacticId": "part_cast.part",
   "questionId": "Q6",
   "requiredGuardians": [],
   "requiresGu": 0,
   "requiresVenerable": false,
   "requiresRepeatBreak": false,
   "weaponFormIds": [
    "sword"
   ]
  },
  {
   "routeId": "R_Q6_switchplate",
   "tacticId": "part_cast.switchplate",
   "questionId": "Q6",
   "requiredGuardians": [],
   "requiresGu": 0,
   "requiresVenerable": false,
   "requiresRepeatBreak": false,
   "weaponFormIds": [
    "sword",
    "blade",
    "thunder",
    "gu",
    "star"
   ]
  },
  {
   "routeId": "R_Q6_agent",
   "tacticId": "part_cast.agent",
   "questionId": "Q6",
   "requiredGuardians": [],
   "requiresGu": 0,
   "requiresVenerable": false,
   "requiresRepeatBreak": false,
   "weaponFormIds": [
    "thunder"
   ]
  },
  {
   "routeId": "R_Q7_killcaster",
   "tacticId": "two_lamps.killcaster",
   "questionId": "Q7",
   "requiredGuardians": [],
   "requiresGu": 0,
   "requiresVenerable": false,
   "requiresRepeatBreak": false,
   "weaponFormIds": [
    "sword"
   ]
  },
  {
   "routeId": "R_Q7_cull",
   "tacticId": "two_lamps.cull",
   "questionId": "Q7",
   "requiredGuardians": [],
   "requiresGu": 0,
   "requiresVenerable": false,
   "requiresRepeatBreak": false,
   "weaponFormIds": [
    "gu"
   ]
  },
  {
   "routeId": "R_Q7_cut",
   "tacticId": "two_lamps.cut",
   "questionId": "Q7",
   "requiredGuardians": [],
   "requiresGu": 0,
   "requiresVenerable": false,
   "requiresRepeatBreak": false,
   "weaponFormIds": [
    "blade"
   ]
  },
  {
   "routeId": "R_Q8_gap",
   "tacticId": "spaced_fan.gap",
   "questionId": "Q8",
   "requiredGuardians": [],
   "requiresGu": 0,
   "requiresVenerable": false,
   "requiresRepeatBreak": false,
   "weaponFormIds": [
    "sword",
    "blade",
    "thunder",
    "gu",
    "star"
   ]
  },
  {
   "routeId": "R_Q8_graze",
   "tacticId": "spaced_fan.graze",
   "questionId": "Q8",
   "requiredGuardians": [],
   "requiresGu": 0,
   "requiresVenerable": false,
   "requiresRepeatBreak": false,
   "weaponFormIds": [
    "sword",
    "blade",
    "thunder",
    "gu",
    "star"
   ]
  },
  {
   "routeId": "R_Q8_mirror",
   "tacticId": "spaced_fan.mirror",
   "questionId": "Q8",
   "requiredGuardians": [],
   "requiresGu": 0,
   "requiresVenerable": false,
   "requiresRepeatBreak": false,
   "weaponFormIds": [
    "sword",
    "blade",
    "thunder",
    "gu",
    "star"
   ]
  }
 ]
} as const
