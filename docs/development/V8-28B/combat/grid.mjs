import assert from 'node:assert/strict';import {join,resolve} from 'node:path';import {pathToFileURL} from 'node:url';import {existsSync} from 'node:fs';
import {E,hash,get,mount,snap,read,put,wood,held,families,item,engineHash,tape,plan,roster,play} from './engine.mjs';import {arms} from './stock.mjs';
const getS=raw=>E.parseSave(raw,JSON.parse(raw).lastSavedAt);
export function grid(out,family,small=false){
 const found=read(join(out,'stock.json')).found,catalog={};
 for(let a=0;a<=2;a++)for(const growth of a===2?[0,3]:[0]){
  const row=found[family+'/'+a],body=read(join(out,row.path));assert.equal(body.seed,row.seed);
  const fork=arms(body.raw,row.uid,row.seed,{lab:true,realm:4,growth});assert.equal(fork.facet,a);
  const states=fork.raw.map(getS);const off=structuredClone(states[1]),o=off.relicLifetime.items.find(o=>o.id===row.uid);assert.equal(o.aspect27??0,a);delete o.aspect27;states.push(off);
  const meta={...fork,raw:undefined,seats:states.slice(0,3).map(s=>E.readLifetime(s).slots),opening:fork.raw.map(hash),seed:row.seed,path:row.path};put(join(out,'fork',family+'-'+a+'-'+growth+'.json.gz'),{...meta,raw:fork.raw});
  catalog[a+'-'+growth]={states,meta};
 }
 const run=(name,floor,p,a,growth,rep)=>{
  const {states,meta}=catalog[a+'-'+growth],uid=meta.uid,t=tape(p,floor,rep),sp=plan(p),draw=states.map(s=>E.makeHordeSetup(s,sp,floor));
  const R=draw.map(roster);assert.equal(new Set(R).size,1,'different opponent');assert.equal(new Set(draw.map(s=>hash([s.enemy,s.pills,s.floor,s.auto,s.form,s.stance]))).size,1);
  if(a){assert(draw[1].living?.some(l=>l.objectId===uid&&l.aspect27===a));assert(!draw[3].living?.some(l=>l.objectId===uid&&l.aspect27));}
  assert(draw[2].living?.some(l=>l.objectId===wood&&l.shape.branches===1&&l.shape.payload==='native'));
  const z=draw.map((s,i)=>play(s,t,i===1||i===3?uid:wood).sample);if(!a)assert.equal(z[1].result,z[3].result);
  if(a)assert(z[1].fact&&z[1].fact.id===uid&&!z[3].fact);
  return {name,floor,p,rep,seed:meta.seed,world:meta.world,id:uid,origin:meta.src,species:meta.species,facet:a,innate:meta.innate,growth,budget:meta.budget,tape:hash(t),roster:R[0],start:draw.map(d=>hash(d)),z};
 };
 for(const name of ['grid','boss']){
  let n=0;const rows=[];const floors=name==='grid'?Array.from({length:44},(_,i)=>i+32):[40,45,50,55,60,65];
  for(const floor of (small?floors.slice(0,1):floors))for(const growth of name==='grid'?[0]:[0,3])for(let p=0;p<8;p++){
   const ix=families.indexOf(family),a=name==='grid'?(floor+p+ix)%3:2;rows.push(run(name,floor,p,a,growth,0));n++;
  }
  put(join(out,name,family+'.json.gz'),rows);console.log(family,name,n);
 }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){const out=resolve(process.argv[2]);for(const family of process.argv.slice(3).filter(s=>s!=='--small'))grid(out,family,process.argv.includes('--small'));}
