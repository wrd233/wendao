// Node 24, from any working directory. Bundle the *checkout's current* production modules; no altered source copy.
import {fileURLToPath} from 'node:url'
import {build} from 'esbuild'
export async function engine(contents=''){
 const root=fileURLToPath(new URL('../../../../',import.meta.url))
 const result=await build({absWorkingDir:root,stdin:{resolveDir:root,contents:`
 export * from './src/engine/natalCraft/combat/replay';export * from './src/engine/natalCraft/combat/shaping';
 export {createInitialState,serializeSave,parseSave} from './src/engine/saveEngine';
 export {collectRelics} from './src/engine/equipmentCollection';export {equipRelicSlot} from './src/engine/gearSetEngine';
 export {makeHordeSetup} from './src/engine/towerFusion';
 export {createArena,stepArena,inkResult,queueInput,ARENA_LIMIT,runInkDuel} from './src/engine/towerInk';
 export {seededRandom} from './src/utils/random';export {setPowerMode,powerProfile,PaintCadence} from './src/utils/powerProfile';
 export {RELIC_MAP} from './src/data/relicsAndTechniques';`+contents},bundle:true,platform:'node',target:'node24',format:'esm',write:false,logLevel:'silent'})
 return import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'))
}
