// Follow-up to a failed controller, not a replacement for the frozen five-policy matrix.
// This operator leaves auto alone unless a visible danger is closing. No damage/HP oracle or recorded future cue.
import assert from 'node:assert/strict'
import {join,resolve} from 'node:path'
import {E,json,dump,closureId} from './runtime.mjs'
import {families,holdout,seedList,hash,when,key} from './protocol.mjs'
import {setup,fight} from './fight.mjs'
import {records} from './verify.mjs'
const out=resolve(process.argv.at(-1)),labels=['plain','facet1','facet2','old','borrow'],after=join(out,'cue-handoff'),stage='formed'
function control(x,floor,rep){
 const a=E.createArena(setup(x,'plain',floor,'entrusted')),sent=[],seen=[],latency=rep===173?11:22,hold=rep===173?18:34
 let resume=0,nextRead=4;
 const press=(t,input)=>{E.queueInput(a,input);sent.push({tick:t,input})}
 while(a.status==='running'){
  const t=a.tick+1,p=a.player
  if(t===resume)press(t,{type:'mode',mode:'auto'})
  if(t>=nextRead&&t%6===0){
   const h=a.hazards.find(z=>!z.barrage&&z.end>=a.tick&&z.end-a.tick<=latency)
   const shot=a.shots.find(s=>Math.hypot(s.x-p.x,s.y-p.y)<=1.65&&(p.x-s.x)*s.vx+(p.y-s.y)*s.vy>0)
   let type=null;if(h?.white&&p.ready.q<=a.tick)type='q';else if((h||shot)&&p.ready.guard<=a.tick)type='guard'
   if(type){
    seen.push({t,cue:shot?'converging-shot':h.white?'white-warning':'cast-warning',source:h?.source??null,delta:h?h.end-a.tick:null,command:type});press(t,{type});resume=t+hold;nextRead=resume+64
   }
  }
  E.stepArena(a)
 }
 return {seen,sent}
}
function inspect(input,rgt){
 const x=input,which=(v,z)=>v.reason==='won'&&z.reason!=='won'?'up':v.reason!=='won'&&z.reason==='won'?'down':'same',acc={total:0,up:0,down:0,same:0,changed:0,noCue:0,accepted:0,matchedSetups:0,examples:[],byFamily:{}}
 for(const c of x){
  const canonical=rgt.get(c.key),v=acc.byFamily[c.family]??={up:0,down:0,same:0}
  for(const id of labels){const r=c.rows[id],b=canonical.rows.find(q=>q.arm===id);assert.equal(r.roster,b.roster);const k=which(r,b);v[k]++;acc[k]++;acc.total++;acc.changed+=r.trace!==b.trace?1:0;acc.noCue+=c.controls.seen.length===0?1:0;acc.accepted+=r.actions;acc.matchedSetups+=c.sameSetup[id]?1:0
   if(k!=='same'&&!acc.examples.some(e=>e.family===c.family&&e.outcome===k))acc.examples.push({k:c.key,arm:id,family:c.family,outcome:k,firstCue:c.controls.seen[0]??null,practice:[r.reason,r.ticks,r.hp,r.enemyHp],auto:[b.reason,b.ticks,b.hp,b.enemyHp]})}
 }return acc
}
const main=records(out)
if(process.argv.includes('--full')){
 const data=[]
 for(const f of families){const x=json(join(out,'stock',f+'-'+stage+'.json'))
  for(const floor of holdout)for(const rep of seedList){
   const ct=control(x,floor,rep),rows={},sameSetup={}
   for(const arm of labels){
    sameSetup[arm]=hash(setup(x,arm,floor,'read'))===hash(setup(x,arm,floor,'entrusted'))
    assert(sameSetup[arm],'active/entrusted setup mismatch: not an input-only test');rows[arm]=fight(x,arm,floor,'read',rep,ct.sent)
   }
   data.push({key:key(f,stage,floor,'entrusted',rep),family:f,floor,rep,rows,sameSetup,controls:ct})
  }
 }
 dump(join(after,'rows.json'),{closure:closureId,protocol:'visible guard or white cue then resume after 18/34 ticks, min quiet period64; all six held-out floors, both seeds, all seven +3 families and five choices',data})
}
const src=json(join(after,'rows.json'));assert.equal(src.data.length,84);const result=inspect(src.data,main);assert.equal(result.total,420);if(process.argv.includes('--write-summary'))dump(join(after,'summary.json'),result);console.log(JSON.stringify(result))
