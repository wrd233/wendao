/** Native, visible-projectile-directed play, separate from fixed policy and natural frequency. */
import assert from 'node:assert/strict';import {read,put,E,get,mount,wood,item,hash,play,roster,collect} from './engine.mjs';import {resolve,join} from 'node:path';import {pathToFileURL} from 'node:url';
const bound=(n,mi,ma)=>Math.max(mi,Math.min(ma,n)),distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function manual(set,family,rep){
 const a=E.createArena(set),tape=[];let shotTicks=0,nearTicks=0,guards=0,moves=0;
 const send=input=>{E.queueInput(a,input);tape.push({tick:a.tick+1,input});};
 while(a.status==='running'){
  const p=a.player,t=a.tick+1,liveShots=a.shots.filter(z=>a.enemies.some(e=>e.id===z.source&&e.hp>0&&e.spawnTick<=a.tick));if(liveShots.length)shotTicks++;
  const incoming=liveShots.find(v=>distance(v,p)<(1+rep*.14)&&distance({x:v.x+v.vx,y:v.y+v.vy},p)<distance(v,p));if(incoming)nearTicks++;
  if(family==='water_mirror'){
   if(incoming&&p.ready.guard<=t&&p.guardUntil<t&&t-p.lastMove>=18){send({type:'guard'});guards++;}
   if(t===1&&rep)send({type:'point',x:rep%2?-.9:1.5,y:rep%2?.7:-.85});
   if(t%(192+rep*16)===0)send({type:'q'});
  }else{
    const e=a.enemies.filter(v=>v.hp>0&&v.spawnTick<=a.tick).sort((x,y)=>distance(x,p)-distance(y,p))[0];const span=31+rep*14;
    if(e&&t%span===1){const angle=(Math.floor(t/span)+rep)*Math.PI/2,R=1.7+rep*.26;send({type:'point',x:bound(e.x+Math.cos(angle)*R,-4.8,4.8),y:bound(e.y+Math.sin(angle)*R,-2.9,2.9)});moves++;}
    if(t%(2*span)===12)send({type:'q'});if(t%(5*span)===19)send({type:'art'});if(rep%2&&incoming&&p.ready.guard<=t&&p.guardUntil<t){send({type:'guard'});guards++;}
  }
  E.stepArena(a);
 }
 return {shotTicks,nearTicks,guards,moves,sample:collect(a,set.living.find(l=>l.aspect27===2).objectId),tape};
}
export function intercepts(out){
 put(join(out,'intercepts-plan.json'),{sample:'dedicated observable-shot drill for two hard-to-trigger physical mechanisms; not a natural frequency and not a pooled grid row',floors:[40,45,50,55,60,65,70,75,80,85,90,95,100,32,37,42,47,52,57,62,67,72,77,82,87,92,97],reps:6,censor:'all specified cases even if earlier successful; formal Store confirm first actual contact, then replay the same tape without that aspect, never edit the opponent or inject a shot'});
 for(const fam of ['water_mirror','silk_sword']){const file=read(join(out,'fork',fam+'-2-0.json.gz')),state=E.parseSave(file.raw[1],JSON.parse(file.raw[1]).lastSavedAt),rows=[],samples=[];
  const spec=read(join(out,'intercepts-plan.json'));
  for(const floor of spec.floors)for(let rep=0;rep<spec.reps;rep++){const plan={form:'sword',stance:'B',auto:false},st=E.makeHordeSetup(state,plan,floor),m=manual(st,fam,rep),uid=file.id,d=m.sample.fact;
   const row={floor,rep,uid,source:file.src,roster:roster(st),set:hash(st),ticks:m.sample.ticks,reason:m.sample.reason,shotTicks:m.shotTicks,nearTicks:m.nearTicks,manualGuards:m.guards,moves:m.moves,submitted:hash(m.tape),fact:d,first:m.sample.result};rows.push(row);
   if(d.turned>0&&samples.length<2){const disk=mount(file.raw[1],file.seed),q=get().beginInk(plan,floor,'chosen');assert(q&&get().launchInk(q));const {sample,final}=play(q,m.tape,uid);assert.equal(sample.result,m.sample.result);assert(get().settleInk(q,final));assert(!get().settleInk(q,final));
    const off=structuredClone(state);const o=off.relicLifetime.items.find(x=>x.id===uid);delete o.aspect27;
    const so=E.makeHordeSetup(off,plan,floor);assert.equal(roster(so),row.roster);const no=play(so,m.tape,uid);assert.equal(no.sample.fact,null);samples.push({floor,rep,uid,source:file.src,tape:m.tape,direct:m.sample,ablateOnlyAspect:no.sample,end:hash(disk())});}
  }put(join(out,'intercepts',fam+'.json.gz'),{rows,samples});console.log(fam,'targeted samples',rows.length,'true intercepts',rows.filter(r=>r.fact.turned>0).length);
 }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)intercepts(resolve(process.argv[2]));
