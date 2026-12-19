import {createHash} from 'node:crypto'
import {createRequire} from 'node:module'
import {readFile,stat,readdir} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {here} from './io.mjs'
import {hash} from './cases.mjs'
// Hash the actual imported ESBuild dependencies (not the branch name; a dirty source can alter only one strike).
export async function stamp(){
 const root=resolve(process.env.V826_MATRIX_TREE??process.cwd()),r=createRequire(join(root,'package.json'))
 const {build}=r('esbuild')
 const x=await build({absWorkingDir:root,platform:'node',bundle:true,write:false,format:'esm',target:'node24',metafile:true,logLevel:'silent',
  stdin:{resolveDir:root,contents:`export * from './src/store/natalCraft';export {useGameStore} from './src/store/useGameStore';export * from './src/engine/natalCraft/lifetime/core';export * from './src/engine/equipmentJourney/lifetime/trial';export * from './src/engine/equipmentJourney/lifetime/battleFacts';export * from './docs/development/V8-22B/identity/rites';export * from './src/engine/towerFusion';export * from './src/engine/towerInk';export * from './src/engine/towerInk/lifetime';export * from './src/engine/combat/runRules';export * from './src/data/roguelike';`}})
 const files=Object.keys(x.metafile.inputs).filter(p=>p.startsWith('src/')||p.startsWith('docs/')).sort()
 const aux=['docs/development/V8-24B/combat/fixtures.mjs','docs/development/V8-22B/combat/api.mjs','docs/development/V8-25B/matrix/protocol.mjs']
 const digest=bytes=>createHash('sha256').update(bytes).digest('hex'),entries={}
 for(const n of new Set([...files,...aux]))entries[n]=digest(await readFile(join(root,n.split('?')[0])))
 const experimental={};for(const p of ['cases.mjs','stock.mjs','sim.mjs','run.mjs','schedule.json'])experimental[p]=digest(await readFile(join(here,p)))
 return {modelHash:hash(entries),experimentHash:hash(experimental),files:entries,scripts:experimental}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))console.log(JSON.stringify(await stamp()))
