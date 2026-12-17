// Run from the candidate OR its clean combined baseline; observations use the respective
// checkout's arena and actual HP damage, not a second damage formula. No player storage.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {join,resolve} from 'node:path'
import {writeFileSync} from 'node:fs'
const root=resolve(process.env.V826_SOURCE??process.cwd()),req=createRequire(join(root,'package.json'))
const {build}=req('esbuild'), bundle=await build({stdin:{contents:`
 export {createInitialState} from './src/engine/saveEngine'
 export {applyGrowth} from './src/engine/natalCraft/growth'
 export {readTraditionalProgress25} from './src/engine/natalCraft/growth/milestone'
 export {makeHordeSetup} from './src/engine/towerFusion'
 export {createArena,stepArena} from './src/engine/towerInk'
 export {readLifetime,projectLifetime,newOriginal} from './src/engine/natalCraft/lifetime/core'
 export {RELICS} from './src/data/relicsAndTechniques'
 `,loader:'ts',resolveDir:root},bundle:true,platform:'node',format:'esm',write:false,define:{'import.meta.env.DEV':'false','import.meta.env.PROD':'true'}})
const E=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'))
const baseline=process.argv.includes('--baseline'), rows=[], id='old:relic_wooden_sword'
const fresh=()=>({...E.createInitialState(1024,()=>.35),realmIndex:6,bestTowerWave:60,spiritStones:50_000,relicEssence:3000,saveEpoch:1,saveStatus:'ready'})
const item=(s,species,equip=false)=>{const b=E.readLifetime(s),o=E.newOriginal(b,species,'controlled:bridge');b.seq++;b.items.push(o)
 if(equip)b.slots[E.RELICS.find(x=>x.id===species).slot]=o.id
 return [{...s,...E.projectLifetime(s,b)},o.id]}
const up=(s,kind,objectId,n=1)=>{for(let i=0;i<n;i++){const v=E.applyGrowth(s,{kind,objectId});assert(v.ok,kind+': '+v.reason);s={...s,...v.patch}}return s}
function view(s,objectId,channel,floor){
 const was=JSON.stringify(s),setup=E.makeHordeSetup(s,s.towerInk,floor),state=E.stepArena(E.createArena(setup),2400)
 const first=state.log.find(x=>x.actual>0&&state.enemies.some(e=>e.id===x.target)), firstFoe=state.enemies.find(e=>e.id===first?.target)
 const fact=E.readTraditionalProgress25(s,objectId)?.effects26?.find(x=>x.key===channel)
 const coefficient=channel==='opening-echo'?setup.gear.openingEcho:setup.gear.retaliation
 if(!baseline){assert(fact,objectId+':'+channel);assert.equal(fact.effective,coefficient,'effect disagrees with formal battle')}
 const kind=channel==='opening-echo'?'剑影':'反震', hit=state.log.find(x=>x.kind===kind&&x.actual>0)
 assert.equal(JSON.stringify(s),was,'read or trial wrote to original')
 return {value:coefficient,actual:hit?.actual??null,reason:fact?.state??null,won:state.status,
   realDamages:state.log.filter(x=>x.actual>0).length,openingKilled:!!firstFoe&&first.actual>=firstFoe.maxHp-1e-4&&firstFoe.hp===0}
}
function pair(caseId,objectId,floor,channel,s0,s1,reason){
 const a=view(s0,objectId,channel,floor),z=view(s1,objectId,channel,floor)
 const row={caseId,objectId,floor,channel,before:a.value,after:z.value,observedBefore:a.actual,observedAfter:z.actual,reason}
 if(caseId.startsWith('wood-55-star')){assert(z.value>a.value);assert(a.actual>0&&z.actual>a.actual,'expected a real effective echo')}
 if(reason==='same-kind-other-body'||reason==='unworn'){assert.equal(z.value,a.value);assert.equal(z.actual,a.actual)}
 if(reason==='legendary-mask'){assert.equal(z.value,a.value);assert(z.actual>0&&a.actual>0)}
 if(reason==='target-already-slain'){assert(z.realDamages>0&&z.openingKilled,'opening hit did not kill its target');assert.equal(z.actual,null);assert(z.value>0)}
 if(reason==='armor-answered'){assert.equal(a.actual,null);assert(z.value>a.value&&z.actual>0)}
 rows.push(row);return z
}
let s=fresh(),silk;[s,silk]=item(s,'relic_silk_sword')
s=up(up(up(s,'star',silk,4),'refine',silk,10),'enhance',id,5)
for(let n=2;n<=5;n++){const after=up(s,'star',id);pair('wood-55-star-'+n,id,55,'opening-echo',s,after,'personal-open-hit');s=after}
let a=fresh(),armor;[a,armor]=item(a,E.RELICS.find(r=>r.slot==='armor'&&!r.legendaryEffect).id,true)
pair('armor-55-answer',armor,55,'on-hit-answer',a,up(a,'enhance',armor,3),'armor-answered')
let m=fresh();[m]=item(m,E.RELICS.find(x=>x.slot==='armor'&&x.legendaryEffect==='sword_echo').id,true)
m=up(m,'enhance',id,3)
pair('other-item-masks-wood',id,55,'opening-echo',m,up(m,'star',id),'legendary-mask')
let twin=fresh(),other;[twin,other]=item(twin,'relic_wooden_sword')
pair('same-kind-other-body',other,55,'opening-echo',twin,up(twin,'enhance',other,3),'same-kind-other-body')
let idle=fresh(),loose;[idle,loose]=item(idle,'relic_silk_sword');pair('not-worn',loose,55,'opening-echo',idle,up(idle,'enhance',loose,3),'unworn')
// A target slain on the opening hit cannot pay the conditional echo. This legal
// unlocked first-floor trial uses a controlled high-training (not a natural) save.
const early={...s,realmIndex:9,realmSubStage:8}
pair('opening-kill-no-echo',id,1,'opening-echo',s,early,'target-already-slain')
if(process.argv.includes('--negative')){rows[0].observedAfter=0;assert(rows[0].observedAfter>rows[0].observedBefore,'unwitnessed-opening-echo')}
const json=rows.map(r=>JSON.stringify(r)).join('\n')+'\n';process.stdout.write(json)
const at=process.argv.indexOf('--out');if(at>=0){const path=process.argv[at+1];assert(path?.startsWith('/')&&!path.startsWith(root+'/'));writeFileSync(path,json)}
