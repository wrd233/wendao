import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {engine} from '../../V8-22B/combat/api.mjs'
const E=await engine("export * from './src/engine/natalCraft/lifetime/actions';export * from './src/engine/natalCraft/combat/formalForge';")
if(!process.argv[2])throw Error('Supply the output directory from forge/audit.mjs')
const d=process.argv[2]+'/'
const {owner,original:id}=JSON.parse(await readFile(d+'nine-witnesses.json','utf8')),builds=JSON.parse(await readFile(d+'choices-and-budgets.json','utf8'))
const scenarios=['wood','three','nine'].map(name=>builds.find(x=>x.label===name))
const adapted={...scenarios[1],label:'three-silk',shape:{...scenarios[1].shape,tether:true}}
const setups=[...scenarios,adapted].map(row=>{let s=structuredClone(owner)
for(let i=0;i<9;i++) {const f=E.applyLifetime(s,{kind:row.mask&1<<i?'take':'decline',id,rite:row.scars[i]});assert(f.ok);s={...s,...f.patch}}
const q=E.quoteForge23(s,id,row.shape,row.label),p=E.confirmForge23(s,q,true);assert(p.ok);return [row.label,{...s,...p.patch}]})
const rows=[]
for(const floor of [22,33,36,42,43,46,47,48,49,51,52,53,54,56,57,58,59,63,64,66,67,68,69]){
 const v=setups.map(([n,s])=>{const a=E.runInkDuel(E.makeHordeSetup(s,{form:'sword',stance:'B',auto:true},floor));return [n,a.reason,a.ticks]});console.log(floor,...v.map(a=>a.slice(1).join(':')));rows.push([floor,v])
}
await writeFile(d+'screening-all.json',JSON.stringify(rows))
