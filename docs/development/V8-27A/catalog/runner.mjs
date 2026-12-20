// Load actual frozen repository modules; no need to modify node's loader or the package lock.
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
export const repo=fileURLToPath(new URL('../../../../',import.meta.url));
export async function engine(){
  const {build}=createRequire(new URL('../../../../package.json',import.meta.url))('esbuild');
  const result=await build({stdin:{contents:`
  export * from './src/engine/hunt27/catalog';export * from './src/engine/hunt27/catalogOdds';
  export {RELICS,RELIC_MAP} from './src/data/relicsAndTechniques';export {ARENA_MASTERS} from './src/data/arena';
  export {createInitialState,serializeSave,parseSave} from './src/engine/saveEngine';
  export {seededRandom} from './src/utils/random';
  export {towerRelicFloor,towerFrontierLoot,towerHallTarget,excludedTowerRelics} from './src/engine/battleRewards/tower';
  export {readLifetime,projectLifetime,newOriginal} from './src/engine/natalCraft/lifetime/core';
  export {synthesizeRecipe} from './src/engine/curioEngine';export {applyGrowth} from './src/engine/natalCraft/growth';
  export {calculateOfflineProgress} from './src/engine/offlineEngine';export {rollUpperRelic} from './src/engine/ascensionEngine';export {readArenaRelicChance27,settleArenaEncounter} from './src/engine/battleRewards/encounter23';
  export {claimSideQuestStage} from './src/engine/questEngine';export {forgeFragmentRelic,resolveJourney,rivalBid} from './src/engine/cloneEngine';
  export {JOURNEY_MAP} from './src/data/clones';export {exchangeHeavenShards,drawTreasurePool,setTreasureUp} from './src/engine/gachaEngine';
  export {makeBazaarSlot,buyBazaarSlot} from './src/engine/bazaarEngine';export {BAZAAR_PRODUCT_MAP,ODDITY_SLOT_INDEX} from './src/data/bazaar';
  export {resolveCuratedPick} from './src/engine/curatedPickEngine';export {REALMS} from './src/data/realms';`,
    resolveDir:repo,loader:'ts'},bundle:true,write:false,platform:'node',format:'esm',define:{'import.meta.env.DEV':'false','import.meta.env.PROD':'true'}});
  return import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'));
}
