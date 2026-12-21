/** True near-loss = <=30% remaining enemy HP. A one-enemy boss is never sufficient.
 * Freeze old-only encounters and globally unique native hit traces before evaluating any alternative. */
import assert from 'node:assert/strict';import {join,resolve} from 'node:path';import {pathToFileURL} from 'node:url';
import {E,read,put,hash,wood,item,held,plan,play,roster,get,mount} from './engine.mjs';import {arms} from './stock.mjs';
export const strictSpec={version:'28-real-frontier-hp-v1',from:'all 24 real V27B keep world first-defeats after Store ascent; same genuine frontier, no edits to stats/world/floors/resources',gate:'old honestly lost or timed out with 0 < remaining total actual enemy HP <= 30% starting total; globally distinct physical hit trace, not just filename, seed, or terminal tape. All unselected observations retained; no selection on alternative win.',policy:'Entrusted unassisted auto control and one- to three-beat manual intervention during a visible real warning; regain auto movement/action afterward. Pilot rules frozen before trying direct/drop and self-shape.',n:320,peakChecks:[.1,.2,.3,.5]};
export function reactive(s,policy,r){
 if(policy===0)return [];
 const a=E.createArena(s),tape=[];const fam=['guard','q','dash','art','point'][policy-1],lead=[10,16,22,29,37,44][r%6],returnDelay=[1,4,8,12,18][Math.floor(r/6)%5],skip=(r%5),max=1+(r%3),gap=220+(r%9)*17;
 let visits=0,served=0,last=-1000,restore=0,inWindow=false;
 const send=input=>{E.queueInput(a,input);tape.push({tick:a.tick+1,input})};
 while(a.status==='running'){
  const next=a.tick+1;if(restore===next){send({type:'mode',mode:'auto'});restore=0;}
  const incoming=a.hazards.some(h=>h.end>=next&&h.end-next<=lead),born=incoming&&!inWindow;inWindow=incoming;
  if(born&&served<max&&next-last>gap){if(visits++>=skip){let input={type:fam};if(fam==='point'){const p=a.player;input={type:'point',x:Math.max(-5,Math.min(5,p.x+(r%2?.85:-.85))),y:Math.max(-3,Math.min(3,p.y+(r%2?-.75:.75)))}}send(input);restore=next+returnDelay;served++;last=next;}}
  E.stepArena(a);
 }
 return tape;
}
const open=(sha,out)=>JSON.stringify(read(join(out,'input',sha+'.json.gz')));
export function strictPick(out){
 put(join(out,'strict-protocol.json'),strictSpec);const as=read(join(out,'upper.json')),cache=new Map(),probes=[],selected=[],seenOpen=new Set(),seenPhysics=new Set();let repeats=0,repeatedPhysics=0;const target=strictSpec.n;
 for(const a of as)cache.set(a.sha,E.parseSave(open(a.sha,out),JSON.parse(open(a.sha,out)).lastSavedAt));
 loops: for(let r=0;r<48;r++)for(const policy of [0,1,3,2,4,5])for(const a of as){
  if(policy===0&&r>0)continue;const s=cache.get(a.sha),floor=a.best+1,sp=plan(a.stair),st=E.makeHordeSetup(s,sp,floor);assert(E.openInkFloor(s,floor));
  const t=reactive(st,policy,r),k=hash([a.world,st,t]);if(seenOpen.has(k)){repeats++;continue;}seenOpen.add(k);
  const arena=E.createArena(st),maxHp=arena.enemies.reduce((n,e)=>n+e.maxHp,0),enemies=arena.enemies.length;const sam=play(st,t,wood).sample,ratio=sam.enemyHp/maxHp;
  const hpNear=!sam.won&&sam.damage>0&&ratio>0&&ratio<=.30,geometry=hash([floor,sam.nativeTrace,sam.flights,sam.reason,sam.ticks,sam.enemyHp]);const novel=!seenPhysics.has(geometry);
  if(hpNear&&!novel)repeatedPhysics++;if(hpNear)seenPhysics.add(geometry);
  const e={key:k,sha:a.sha,seed:a.seed,world:a.world,p:a.stair,floor,regime:policy,rep:r,roster:roster(st),opening:hash(st),tape:hash(t),native:sam.nativeTrace,old:sam.result,reason:sam.reason,hp:sam.hp,enemyHp:sam.enemyHp,ticks:sam.ticks,damage:sam.damage,maxHp,remaining:enemies-sam.defeated,enemies,ratio,geometry,hpNear,novel,eligible:hpNear&&novel};
  probes.push(e);if(e.eligible){const choice=a.eligible[(a.seed+a.stair+policy+r)%a.eligible.length];selected.push({...e,target:choice,submitted:t});}
  if(selected.length%40===0&&e.eligible)console.log('HP-locked',selected.length,'of',probes.length);
  if(selected.length>=target)break loops;
 }
 put(join(out,'strict-lock.json.gz'),{source:read(join(out,'engine.json')).id,criteria:hash(strictSpec),probes,selected,repeats,repeatedPhysics});console.log('STRICT PRELOCK',selected.length,'of',probes.length,'other identical histories',repeatedPhysics);
}
export function strictLive(out,verifyIndices=null){
 const L=read(join(out,'strict-lock.json.gz')),rows=[],cache=new Map();assert.equal(L.criteria,hash(strictSpec));
 for(const [i,e] of L.selected.entries()){
  if(verifyIndices&&!verifyIndices.includes(i))continue;
  const key=e.sha+'/'+e.target.id;if(!cache.has(key)){const pre=open(e.sha,out);assert.equal(hash(pre),e.sha);const o=item(JSON.parse(pre),e.target.id);const acquire=item(JSON.parse(open(e.target.after,out)),e.target.id);assert(held(o)&&held(acquire)&&o.source===e.target.src&&acquire.source===o.source&&acquire.species===o.species&&(o.aspect27??0)===e.target.facet);cache.set(key,arms(pre,e.target.id,e.seed));}
  const fork=cache.get(key),z=[];
  for(const [arm,bytes] of fork.raw.entries()){
   const disk=mount(bytes,e.seed),s=get(),uid=arm===1?e.target.id:wood,old=item(s,uid);const st=s.beginInk(plan(e.p),e.floor,'chosen');assert(st&&s.launchInk(st));assert.equal(roster(st),e.roster,'wrong opponent');assert.equal(hash(e.submitted),e.tape,'wrong input');if(!arm)assert.equal(hash(st),e.opening,'wrong old opening');
   const {final,sample}=play(st,e.submitted,uid);if(!arm){assert.equal(sample.result,e.old);assert.equal(sample.nativeTrace,e.native);}
   assert(get().settleInk(st,final));assert(!get().settleInk(st,final));const u=item(get(),uid);
   z.push({...sample,opening:hash(st),afterSave:hash(disk()),usedBefore:old.used,usedAfter:u.used,unused:e.submitted.length-final.tape.length});
  }
  rows.push({i,key:e.key,world:e.world,roster:e.roster,seed:e.seed,p:e.p,floor:e.floor,id:e.target.id,src:e.target.src,facet:e.target.facet,species:e.target.species,budget:fork.budget,z});
  if(!verifyIndices&&rows.length%50===0){put(join(out,'strict-settled.json.gz'),rows);console.log('strict confirmed',rows.length);}
 }if(verifyIndices){const old=read(join(out,'strict-settled.json.gz'));for(const x of rows)assert.deepEqual(x,old[x.i],'official settlement differs');return rows.length;}put(join(out,'strict-settled.json.gz'),rows);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){if(process.argv[2]==='pick')strictPick(resolve(process.argv[3]));else strictLive(resolve(process.argv[3]));}
