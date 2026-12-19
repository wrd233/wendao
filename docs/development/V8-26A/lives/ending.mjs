// No native gameplay command is issued. Derive the real remaining gates from each saved V21.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
const d=process.argv[2],m=JSON.parse(await readFile(join(d,'manifest.json'))),out={}
let t=1790000000000,r=17;Date.now=()=>t;Math.random=()=>((r=(Math.imul(r,1664525)+1013904223)>>>0)/4294967296)
const disk=new Map();globalThis.localStorage={getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v),removeItem:k=>disk.delete(k)};globalThis.window={localStorage,matchMedia:()=>({matches:true,addEventListener(){},removeEventListener(){}})}
const g=await import(pathToFileURL(join(d,'native-engine.mjs')))
for(const x of m.rows){
 const id=(x.profile??x.route)+'-'+x.seed,raw=await readFile(join(d,id,'terminal.v21.json'),'utf8'),v=JSON.parse(raw);t=v.lastSavedAt;r=x.seed
 const s=g.parseSave(raw,t);assert(s&&s.realmIndex===v.realmIndex,'lives26.native-terminal-parse')
 const q=g.cultivationGoal(s),missing=q.gates.filter(p=>p.current<p.required).map(p=>({id:p.id,current:p.current,required:p.required}))
 out[id]={realm:s.realmIndex,substage:s.realmSubStage,immortal:s.realmIndex===11,ready:s.realmIndex<11&&q.ready,missing,sweepFloor:s.imprintedSweepWave,afterReset:s.reincarnationCount>0}
}
console.log(JSON.stringify(out))
