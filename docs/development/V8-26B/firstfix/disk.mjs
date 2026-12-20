// This is a read-only isolated *old A-owned Store* check shared with integrators.
// The temporary fake localStorage below exists only in this process. Nothing is injected into a browser.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {resolve,join} from 'node:path'
const root=resolve(process.env.V826_SOURCE??process.cwd())
const {build}=createRequire(join(root,'package.json'))('esbuild')
const bundle=await build({write:false,bundle:true,platform:'node',format:'esm',target:'node24',define:{'import.meta.env.DEV':'false'},stdin:{resolveDir:root,contents:`
export {useWorldStore} from './src/store/worldStore'
export {saveSession} from './src/store/saveSession'
export {createInitialState,SAVE_KEY} from './src/engine/saveEngine'
export {seededRandom} from './src/utils/random'
export {equipRelicSlot} from './src/engine/gearSetEngine'
`}})
const E=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'))
const day=1798471800000;Date.now=()=>day;Math.random=E.seededRandom(17)
const mem=new Map();let full=false
const storage={getItem:k=>mem.get(k)??null,setItem(k,v){if(full&&k===E.SAVE_KEY)throw Error('isolated test volume full');mem.set(k,v)}}
globalThis.window={localStorage:storage};globalThis.localStorage=storage
mem.set(E.SAVE_KEY,JSON.stringify(E.createInitialState(day)))
const {state}=E.saveSession.load(),get=E.useWorldStore.getState
E.useWorldStore.setState({...state,saveStatus:'ready',saveEpoch:33,soundEnabled:false})
const read=()=>({status:get().saveStatus,species:get().equippedBySlot.weapon,original:get().relicLifetime?.slots.weapon??null,
 diskSpecies:JSON.parse(mem.get(E.SAVE_KEY)).equippedBySlot.weapon})
const before=read(),objectBefore=get(),copy=JSON.stringify(objectBefore),patch=E.equipRelicSlot(objectBefore,'weapon',null)
assert(patch&&patch.equippedBySlot.weapon===null);assert.equal(JSON.stringify(objectBefore),copy,'B calculator modified input')
full=true;const reported=get().equipRelicSlot('weapon',null),rejected=read(),oldReferenceClean=JSON.stringify(objectBefore)===copy
assert(oldReferenceClean,'B operation mutated original snapshot');assert.equal(rejected.diskSpecies,before.diskSpecies)
full=false;get().saveNow();const savedAgain=read()
const fault=before.species!==rejected.species||before.original!==rejected.original||before.diskSpecies!==savedAgain.diskSpecies
const result={caseId:'old-store-disk-full-unequip',status:fault?'known-A-cross-line-failure':'passed',reported,before,rejected,savedAgain,oldReferenceClean}
console.log(JSON.stringify(result))
if(process.argv.includes('--strict'))assert(!fault,'old-store-published-unwritten-equipment')
if(process.argv.includes('--negative')){const forged={...result,oldReferenceClean:false};assert(forged.oldReferenceClean,'forged-existing-object-mutated')}
