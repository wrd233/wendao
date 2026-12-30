// Seeded research fixtures shared by W1-D/W2-A; never game-state writers.
import type {GameState} from '../../../../src/types/game'
import {DAO_IDS, DAO_LADDER} from '../../../../src/data/daoLadder'
import {MERIDIAN_NODES, ALL_MERIDIANS} from '../../../../src/data/meridians'
import {CODEX_ENTRIES} from '../../../../src/data/codex'
import {REINCARNATION_ARTIFACTS} from '../../../../src/data/playerLoopContract'
import {createInitialState} from '../../../../src/engine/saveEngine'
import {readLifetime} from '../../../../src/engine/natalCraft/lifetime/core'
import {wornOriginals23} from '../../../../src/engine/natalCraft/growth/battle'
import {createStarGuardiansState, grantGuardianCopy} from '../../../../src/engine/starGuardians/engine'

const seed=1403
export function fixture(r=10,lv=180):GameState{
  const s=createInitialState(seed),w='relic_wooden_sword'
  Object.assign(s,{grandTowerScale:600,realmIndex:r,realmSubStage:0,minorSubStage:0,domainSegment:0,bestTowerWave:599,towerPeakWave:599,
    meridianFlowFocus:'sword',goldenCoreGrade:r>=4?8:0,unlockedMeridians:MERIDIAN_NODES.map(n=>n.id),caveLeylines:[],
    equippedBySlot:{weapon:w,armor:null,artifact:null,ornament:null,natal:null},starterReplicaIds:[],ownedRelics:[w],equippedRelics:[w],
    equippedTechniques:['tech_qingyun_sword'],unlockedTechniques:['tech_qingyun_sword']})
  delete s.relicLifetime;s.relicLifetime=readLifetime(s)
  const m=wornOriginals23(s).find(o=>o.id===s.relicLifetime!.slots.weapon)!
  m.enhance=lv; m.stars=5
  return s
}
export function maximal(old:boolean){
  const s=fixture(10,200)
  Object.assign(s,{bestTowerWave:599,towerPeakWave:old?600:599,reincarnationCount:4,realmSubStage:2,minorSubStage:3,goldenCoreGrade:1,
    demonTribulationBonus:.25,daoTiers:Object.fromEntries(DAO_IDS.map(id=>[id,DAO_LADDER[id].maxTier])),lifeDoctrine:'sword',
    awakenedSingularities:[...DAO_IDS],activeSingularities:['gear_soul','meridian_innate','cave_world','alchemy_sage','talent_sovereign'],
    unlockedMeridians:ALL_MERIDIANS.map(n=>n.id),discoveredCodex:CODEX_ENTRIES.map(e=>e.id),tribulationFoundation:24,
    daoUpgrades:{dao_sword_mult:4,dao_sect_resonance:2},leylineLevel:75,swordVaultLevel:75,starDustLevel:75,bodyTemperExp:250000,
    pillToxicity:650,heartDemon:100,litConstellations:['tianfu','ziwei','qinglong'],activeConstellations:['tianfu','ziwei','qinglong'],
    learnedLaws:['double_pupil','incense_mandate'],equippedLaws:['double_pupil','incense_mandate'],
    reincarnationArtifacts:{owned:Object.fromEntries(REINCARNATION_ARTIFACTS.map(a=>[a.id,5])),pendingChoices:[]}})
  s.starGuardians=createStarGuardiansState(); for(const id of ['long_gong','xing_su','lu_weiyin'] as const)s.starGuardians=grantGuardianCopy(s.starGuardians,id).sg
  s.starGuardians.activeSquad=['long_gong','xing_su','lu_weiyin'];return s
}
