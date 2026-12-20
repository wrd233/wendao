import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs'
import {resolve,join,dirname} from 'node:path'
import {createRequire} from 'node:module'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {hash,when} from './protocol.mjs'
export const root=resolve(process.env.V827_MATRIX_TREE??process.cwd()),here=dirname(fileURLToPath(import.meta.url))
const dependencies=createRequire(join(root,'package.json'))
const {build}=dependencies('esbuild')
const imports=`export * from './src/engine/towerInk';export {makeHordeSetup,autoHordeSetup} from './src/engine/towerFusion';
export {createInitialState,serializeSave,parseSave,SAVE_KEY} from './src/engine/saveEngine';
export {seededRandom} from './src/utils/random';export {setPowerMode,powerProfile} from './src/utils/powerProfile';
export {useWorldStore as store} from './src/store/worldStore';export {saveSession} from './src/store/saveSession';
export * from './src/store/natalCraft';export {readLifetime} from './src/engine/natalCraft/lifetime/core';
export {stocks,ore} from './src/data/natalCraft/lifetimeGrowth/templates';export {relicTrail} from './src/engine/towerInk/lifetime';
export {readAspectCombat27,readAspectRule27} from './src/engine/treasures27/fieldFacts';
export {readTreasureChoices27} from './src/engine/treasures27/choice';
export {trialBattleFacts24} from './src/engine/equipmentJourney/lifetime/battleFacts';
export {RELIC_MAP} from './src/data/relicsAndTechniques'`
const result=await build({absWorkingDir:root,stdin:{resolveDir:root,contents:imports},bundle:true,platform:'node',target:'node24',format:'esm',metafile:true,write:false,logLevel:'silent'})
const inputFiles=Object.keys(result.metafile.inputs).filter(p=>p.startsWith('src/')).sort()
export const closure=Object.fromEntries(inputFiles.map(p=>[p,hash(readFileSync(join(root,p.split('?')[0])))])),closureId=hash(closure)
export const E=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'))
export const get=E.store.getState
export const json=p=>JSON.parse(readFileSync(p,'utf8')), dump=(p,value)=>{mkdirSync(dirname(p),{recursive:true});writeFileSync(p,JSON.stringify(value)+'\n')}
export function mount(raw){
 const disk=new Map([[E.SAVE_KEY,typeof raw==='string'?raw:E.serializeSave(raw,when)]])
 const localStorage={getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v),removeItem:k=>disk.delete(k)}
 globalThis.localStorage=localStorage;globalThis.window={localStorage}
 const start=E.saveSession.load();assert.equal(start.saveStatus,'ready','controlled V21 refused')
 E.store.setState({...start.state,saveEpoch:(get().saveEpoch??0)+1,saveStatus:'ready',soundEnabled:false})
 return ()=>disk.get(E.SAVE_KEY)
}
export const snap=()=>E.serializeSave(get(),when)
export function tx(a){const q=E.previewOriginalAction23(a);assert(q.ok,JSON.stringify([a,q.reason]));const r=E.commitOriginalAction23(q.ticket,{deliberate:true});assert(r.ok,JSON.stringify([a,r]));return {op:a,receipt:r.receipt??null,debit:E.readOriginalDebit24(q.ticket)??null}}
export const equip=id=>tx({type:'life',action:{kind:'equip',id}}),grow=action=>tx({type:'growth',action}), row=id=>E.readLifetime(get()).items.find(i=>i.id===id)
export const wallet=s=>({stones:s.spiritStones,essence:s.relicEssence,ore:Object.fromEntries([...new Set(Object.values(E.ore))].map(x=>[x,s.herbs[x]??0]))})
export function lock(out,make=false){
 const p=join(out,'matrix-lock.json'), scripts=['protocol.mjs','runtime.mjs','prepare.mjs','fight.mjs','run.mjs']
 const script=Object.fromEntries(scripts.map(f=>[f,hash(readFileSync(join(here,f)))])),stamp={engine:closureId,files:closure,scripts:script,protocol:hash(script)}
 if(!existsSync(p)&&make)dump(p,stamp)
 else {const before=json(p);assert.equal(before.engine,closureId,'matrix engine closure drift: do NOT append');assert.deepEqual(before.scripts,script,'matrix protocol drift: do NOT append')}
 return stamp
}
