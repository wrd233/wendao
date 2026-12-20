// Register first, then look. Eligibility is read from issued setup, not floor names.
import assert from 'node:assert/strict'
import {mkdir,writeFile,readFile,stat} from 'node:fs/promises'
import {resolve,join,relative,isAbsolute} from 'node:path'
import {fileURLToPath} from 'node:url'
import {arms,groups,heldFloors,floors,hash} from './cases.mjs'
import {stock,opening} from './stock.mjs'
import {runOpened} from './sim.mjs'
const median=v=>{const x=[...v].sort((a,b)=>a-b);return x[Math.floor(x.length/2)]??null}
const base=x=>x.name
import {eligible,exposed} from './criteria.mjs'
export async function discover(out){
 assert(isAbsolute(out)&&relative(resolve(process.env.V826_MATRIX_TREE??process.cwd()),out).startsWith('..'),'outside absolute evidence directory only')
 await mkdir(out,{recursive:true});try{await stat(join(out,'schedule.json'));throw Error('discovery is sealed')}catch(e){if(e.code!=='ENOENT')throw e}
 const ks=['traditional','heavy-bare','net-bare','guard-bare','wedge-bare','return-bare']
 const probeArms=arms.filter(x=>ks.includes(x.id)).map(b=>b.id==='heavy-bare'?{...b,shape:{...b.shape,trigger:'outward'}}:b)
 const rows=[],world=stock('pilot',probeArms),meta={}
 for(const realm of [4,5,6])for(const floor of floors){
  for(const armId of ks){const a=world.get(armId),field=opening(a,floor,realm);const k=realm+':'+floor;meta[k]??=field.meta;assert.equal(field.meta.enemyDigest,meta[k].enemyDigest)
   if(heldFloors.has(floor))break
   for(let rep=0;rep<2;rep++)rows.push({...runOpened(field.setup,field.meta,a.record.b,'discovery',rep).row,realm})
  }
 }
 const put=(n,v)=>writeFile(join(out,n+'.json'),JSON.stringify(v)+'\n');await put('rosters',meta);await writeFile(join(out,'pilot.jsonl'),rows.map(r=>JSON.stringify(r)).join('\n')+'\n')
 const publicUsed=new Set(),heldUsed=new Set(),schedule=[],bins={}
 for(const g of ['armored-solo','projectiles','short-windows','high-speed-chase','dense','endurance']){
  const qualified=Object.values(meta).filter(m=>eligible(g,m))
  const publicRank=qualified.filter(m=>!heldFloors.has(m.floor)).map(m=>{const {realm,floor}=m,q=rows.filter(r=>r.floor===floor&&r.realm===realm);return {floor,realm,wins:q.filter(v=>v.reason==='won').length,n:q.length,seen:q.filter(v=>g==='high-speed-chase'?v.abilities.activePeakSampled>=12&&v.ticks>120:g==='short-windows'?v.abilities.whiteLast30Sampled>0&&v.abilities.terrainTags.some(tag=>['露','群','会','隙','渡','真'].includes(tag)):g==='projectiles'?v.abilities.volleyEmissions>0:exposed(g,v)).length,ticks:median(q.map(v=>v.ticks))}})
  const usable=publicRank.filter(x=>x.seen>0)
  assert(usable.length,'no demonstrated pressure '+g)
  const score=x=>Math.abs(.5-x.wins/x.n),mixed=x=>x.wins>0&&x.wins<x.n
  usable.sort((a,b)=>Number(mixed(b))-Number(mixed(a))||Number(publicUsed.has(a.floor))-Number(publicUsed.has(b.floor))||score(a)-score(b)||b.seen-a.seen||a.floor-b.floor||a.realm-b.realm)
  const p=usable[0],other=qualified.filter(m=>m.realm===p.realm&&heldFloors.has(m.floor)).sort((a,b)=>Number(heldUsed.has(a.floor))-Number(heldUsed.has(b.floor))||Math.abs(a.floor-p.floor)-Math.abs(b.floor-p.floor)||a.floor-b.floor)[0]?.floor
  assert(other&&other!==p.floor);publicUsed.add(p.floor);heldUsed.add(other)
  schedule.push({context:g,realm:p.realm,validation:p.floor,heldout:other,discovery:p,selection:'mixed discovery before unique floor, rank near 1/2; nearest reserved same class by roster, never held outcome'});bins[g]=publicRank
 }
 await put('schedule',{id:hash(schedule),total:rows.length,heldFloors:[...heldFloors],seedsExcluded:true,schedule,bins})
 console.log(JSON.stringify({total:rows.length,schedule}))
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))await discover(resolve(process.argv[2]))
