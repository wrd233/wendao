import assert from 'node:assert/strict';import {join,resolve} from 'node:path';import {pathToFileURL} from 'node:url';import {existsSync} from 'node:fs';
import {E,read,put,hash,wood,engineHash,get,mount,snap,tx,cmd,item,held,families,plan,play,roster} from './engine.mjs';import {arms} from './stock.mjs';
export const criteria={id:'recover-natural-v1',anchors:'V27B 24 keep histories; no edits to real V21',input:'6 fixed, reproducible active strategies with a small cadence offset; keep only one identical world/opening/input; no policy designed to forfeit',near:'only actual losses/timeouts on genuinely open floors, positive real damage; at most 30 percent remaining total MaxHP OR at most one enemy still alive',precommit:'no alternative is run until the full losing list is on disk; no row replaced after observing a new sword',limit:320,capped:18000,offsets:[0,1,2,3,4,5,7,9,11,13,16,18,22,25,28],canSee:'no future HP, crits, or alternate results; same handed input for three arms, naturally unused tails disclosed'};
export function inputs(p,rep){
 const auto=(p%3===0),stance=p<3?'A':'B',mode=p%3;const tape=[],add=(tick,input)=>tape.push({tick,input});
 if(mode===0){const span=154+rep*9;for(let t=36+rep*3;t<=4800;t+=span){add(t,{type:'q'});add(t+41,{type:'art'});add(t+79,{type:'guard'});}}
 if(mode===1){const span=131+rep*7;for(let t=31+rep*2,n=0;t<=4800;t+=span,n++){add(t,{type:'point',x:n%2===0?0.75:-.75,y:n%2===0?.3:-.3});add(t+40,{type:'q'});add(t+75,{type:n%2?'art':'guard'});}}
 if(mode===2){const span=141+rep*7;for(let t=7+rep*2,n=0;t<=4800;t+=span,n++){add(t,{type:'point',x:n%2===0?2.3:-2.3,y:n%3===0?-1.3:.4});add(t+12,{type:'dash'});add(t+62,{type:'guard'});add(t+90,{type:'q'});if(n%3===0)add(t+123,{type:'art'});}}
 return {plan:{form:'sword',stance,auto},tape};
}
const parse=raw=>E.parseSave(raw,JSON.parse(raw).lastSavedAt);
const raw=(out,sha)=>JSON.stringify(read(join(out,'input',sha+'.json.gz')));
export function pick(out,n=320,which='upper'){
 const c=which==='upper'?read(join(out,'upper.json')):read(join(out,'cohort.json')).cohort,lookup=new Map(c.map(a=>[a.sha,parse(raw(out,a.sha))])),seen=new Set(),selected=[],probes=[],locked=join(out,'near-lock.json.gz');
 put(join(out,'near-protocol.json'),criteria);const mid=[1,4,2,5,0,3];let duplicates=0;
 // Round-robin across *all* worlds before a second cadence or a different floor distance.
 outer: for(let rep=0;rep<8;rep++)for(const df of criteria.offsets)for(const p of mid)for(const a of c){
  const s=lookup.get(a.sha),floor=Math.max(1,a.best+1-df),ip=inputs(p,rep);if(!E.openInkFloor(s,floor))continue;
  const set=E.makeHordeSetup(s,ip.plan,floor),k=hash([a.world,set,ip.tape]);if(seen.has(k)){duplicates++;continue;}seen.add(k);
  const ar=E.createArena(set),maxHp=ar.enemies.reduce((n,e)=>n+e.maxHp,0),enemies=ar.enemies.length;
  const r=play(set,ip.tape,wood).sample,remaining=enemies-r.defeated,ratio=r.enemyHp/maxHp;
  // Use the actual initial roster maximum, including reserve spawns, not damage/nominal DPS.
  const eligible=!r.won&&r.damage>0&&(ratio<=.30||remaining<=1);
  const caseKey=hash([a.sha,k,a.seed,p,rep,floor]),e={key:caseKey,sha:a.sha,world:a.world,seed:a.seed,p,rep,floor,df,roster:roster(set),opening:hash(set),tape:hash(ip.tape),old:r.result,reason:r.reason,hp:r.hp,enemyHp:r.enemyHp,ticks:r.ticks,remaining,enemies,damage:r.damage,ratio,eligible};
  probes.push(e);if(eligible){const target=a.eligible[(a.seed+p+df+rep)%a.eligible.length];selected.push({...e,target});}
  if(selected.length>=n||probes.length>=criteria.capped)break outer;
 }
 put(locked,{version:criteria.id,which,target:n,doubles:duplicates,source:engineHash,criteria:hash(criteria),probes,selected});console.log('natural locked before alternatives',selected.length,'of',probes.length,'last',probes.at(-1)?.seed);
}
export function live(out,part=0,parts=1){
 const lock=read(join(out,'near-lock.json.gz'));assert.equal(lock.criteria,hash(criteria));assert.equal(lock.source,engineHash);const cache=new Map(),rows=[];
 for(const [i,e] of lock.selected.entries()){
  if(i%parts!==part)continue;const key=e.sha+'/'+e.target.id,source=raw(out,e.sha);if(!cache.has(key)){
   assert.equal(hash(source),e.sha);const body=e.target,orig=parse(source),arrival=parse(raw(out,body.after)),o=item(orig,body.id),d=item(arrival,body.id);
   assert(held(o)&&held(d)&&d.source===body.src&&o.source===body.src&&o.species===body.species&&(o.aspect27??0)===body.facet&&o.innate===body.innate&&Object.values(E.readLifetime(orig).slots).includes(wood));
   const fork=arms(source,body.id,e.seed);assert.deepEqual(E.readLifetime(parse(fork.raw[0])).slots,E.readLifetime(orig).slots);cache.set(key,fork);
  }
  const fork=cache.get(key),ip=inputs(e.p,e.rep),z=[];
  for(const [arm,bytes] of fork.raw.entries()){
   const disk=mount(bytes,e.seed),sub=arm===1?e.target.id:wood,startState=get(),opening=startState.beginInk(ip.plan,e.floor,'chosen');assert(opening&&startState.launchInk(opening),'formal Store refusal '+e.key);
   assert.equal(roster(opening),e.roster);if(!arm)assert.equal(hash(opening),e.opening);
   const {final,sample}=play(opening,ip.tape,sub);if(!arm)assert.equal(sample.result,e.old);
   assert(get().settleInk(opening,final));const after=disk(),first=item(get(),sub);assert(!get().settleInk(opening,final),'duplicate accepted');
   z.push({...sample,opening:hash(opening),afterSave:hash(after),usedBefore:item(startState,sub).used,usedAfter:first.used,unused:ip.tape.length-final.tape.length});
  }
  rows.push({i,key:e.key,src:e.target.src,id:e.target.id,world:e.world,floor:e.floor,seed:e.seed,facet:e.target.facet,species:e.target.species,roster:e.roster,budget:fork.budget,z});
  if(rows.length%40===0){put(join(out,'near',part+'.json.gz'),rows);console.log('settled',rows.length,'triplets');}
 }
 put(join(out,'near',part+'.json.gz'),rows);console.log('formal',rows.length,'complete');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){const [mode,out,n,m]=process.argv.slice(2);if(mode==='pick')pick(resolve(out),n?Number(n):320,m??'upper');else if(mode==='live')live(resolve(out),Number(n??0),Number(m??1));else throw Error('pick|live');}
