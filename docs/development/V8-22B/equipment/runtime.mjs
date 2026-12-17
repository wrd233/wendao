// Portable fixture runner; no disk-loaded personal store or real browser. Bundle reads only checked-out sources.
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../../../../',import.meta.url));
export async function engine(){
  const r=await build({absWorkingDir:root,stdin:{resolveDir:root,contents:`
  export * from './docs/development/V8-22B/equipment/old-journey';
  export {browserInputs} from './docs/development/V8-21B/fixtures/browser-inputs';
  export {projectEquipmentBudget} from './src/engine/equipmentJourney/budget';
  export * from './src/engine/equipmentJourney';
  export {readEquipmentInventory} from './src/engine/equipmentJourney/inventory';
  export {useGameStore} from './src/store/useGameStore';
  export {parseSave,serializeSave} from './src/engine/saveEngine';
  export {seededRandom} from './src/utils/random';
  export {GEAR_SET_PIECES,GEAR_SETS,EQUIPMENT_SLOTS} from './src/data/gearSets';
  export {RELICS,RELIC_MAP} from './src/data/relicsAndTechniques';
  export {queueCuratedPick,resolveCuratedPick,CURATED_OPTION_MAP} from './src/engine/curatedPickEngine';
  export {grantTreasure} from './src/engine/gachaEngine';
  export {calculateOfflineProgress} from './src/engine/offlineEngine';
  export {swordForms} from './src/engine/swordDeck/equipment';
  export {inkForms} from './src/engine/towerFusion';
  export {gearSlots} from './src/engine/gearSetEngine';
  export {prepareBattleMedicine} from './src/engine/battleMedicine';
  export {readTowerSettlement} from './src/engine/lootReceipt';
  export {activeArenaPacts,applyArenaPacts,duelPlayerStats} from './src/engine/arenaRules';
  export {arenaVictoryReceipt,previewCuratedPick} from './src/engine/treasurePreview';
  export {collectRelics} from './src/engine/equipmentCollection';
  export {activeGearSets,equipRelicSlot} from './src/engine/gearSetEngine';
  export {setNatalWeapon,upgradeNatalWeapon} from './src/engine/gearDepthEngine';
  export {previewLoadout} from './src/engine/loadoutPreview';
  export {karmaBattleProfile} from './src/engine/karmaEngine';
  export {DuelEngine} from './src/engine/combat/DuelEngine';
  export {ARENA_MASTER_MAP} from './src/data/arena';
  export {openInkFloor,makeHordeSetup} from './src/engine/towerFusion';
  export {replayTower} from './src/engine/natalCraft/combat/replay';
  export {runInkDuel} from './src/engine/towerInk';
  `},
    bundle:true,platform:'node',target:'node24',format:'esm',write:false,logLevel:'silent',define:{'import.meta.env.DEV':'false'}});
  return import('data:text/javascript;base64,'+Buffer.from(r.outputFiles[0].contents).toString('base64'));
}
