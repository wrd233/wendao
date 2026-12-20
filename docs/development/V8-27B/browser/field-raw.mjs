// Recompute the two registered field pairs from raw Chromium receipts, not a stored summary.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
const sha=v=>createHash('sha256').update(v).digest('hex'), rd=f=>JSON.parse(fs.readFileSync(f)), digest=f=>sha(fs.readFileSync(f));
const eq=(a,b,reason)=>assert.deepStrictEqual(a,b,reason);
const expected={
  'field-gourd':{id:'r54',species:'relic_venom_gourd',aspect:2,source:'smith:field:91',life:0,floor:50,w:[true,3659],l:[false,3197],cost:80,hits:20,debit:7360.2738},
  'frontier-robe':{id:'r29',species:'relic_jiuxiao_armor',aspect:1,source:'tower:29:0:1:tower:29:frontier:0',life:1,floor:72,w:[true,4837],l:[false,4729],cost:20,hits:5,debit:3796.377},
};
function media(file,kind){
 const m=JSON.parse(execFileSync('ffprobe',['-v','error','-select_streams','v:0','-show_entries','stream=codec_name,width,height:format=duration','-of','json',file],{encoding:'utf8'}));
 const s=m.streams[0];eq(s.codec_name,kind);
 return [s.width,s.height,Number(m.format?.duration??0)];
}
function ledger(s,id){
 const l=s.relicLifetime.items.find(o=>o.id===id);assert(l);
 return {original:id,source:l.source,species:l.species,innate:l.innate,aspect:l.aspect27??0,used:l.used,slots:s.relicLifetime.slots,life:s.reincarnationCount,bouts:s.towerInk.bouts,stones:s.spiritStones,essence:s.relicEssence};
}
function readPair(root,negativeWall){
 const inputs=rd(path.join(root,'inputs.json')),sources=rd(path.join(root,'sources.json')),ref=new Map,ObjectCopy=structuredClone;
 eq(Object.keys(inputs).sort(),Object.keys(expected).sort());
 const seen=new Set;for(const [f,h]of sources){assert(typeof f==='string'&&!seen.has(f)&&/^[0-9a-f]{64}$/.test(h));seen.add(f);}
 assert([...seen].some(f=>f.endsWith('src/engine/treasures27/fieldFacts.ts'))&&[...seen].some(f=>f.endsWith('src/store/worldStore.ts')));
 const rows=[];
 for(const [k,c]of Object.entries(inputs)){
   const e=expected[k];eq([c.id,c.source,c.floor,c.aspect],[e.id,e.source,e.floor,e.aspect]);
   const paid=JSON.parse(c.paid),minus=JSON.parse(c.counterfactual),copy=ObjectCopy(paid),actor=copy.relicLifetime.items.find(o=>o.id===e.id);
   eq([actor.species,actor.aspect27,actor.source,copy.reincarnationCount],[e.species,e.aspect,e.source,e.life]);delete actor.aspect27;eq(copy,minus,'negative changed something besides the same original’s aspect');
   let stock=null;
   for(const control of [false,true]){
    for(const dev of ['desktop','phone']){
     const phone=dev==='phone',role=control?'control':'original',dir=path.join(root,dev+'-'+k+'-'+role),q=n=>rd(path.join(dir,n)),o=q('observations.json'),x=q('inspect.json'),z=q('battle.json');
     const r=z.result,f=z.facts,pre=q('inspect.v21.json'),post=q('battle.v21.json'),vp=phone?[390,844]:[1280,800],v=media(path.join(dir,'continuous.webm'),'vp8');
     eq([o.ok,o.dev,o.scenario,o.control,o.viewport.width,o.viewport.height,o.errors],[true,dev,k,control,...vp,[]]);assert(/^\d+\./.test(o.chrome));eq([v[0],v[1]],phone?vp:[800,500]);assert(v[2]>0);
     assert(fs.statSync(path.join(dir,'input-trace.zip')).size>1024);eq(o.events.map(a=>[a.id,a.t,a.p]),['inspect','battle'].map(id=>[id,true,phone?'touch':'mouse']));
     eq(o.steps.map(a=>a.id),['inspect','battle']); for(const a of o.steps){eq(a.visible,true);eq([a.data,a.photo,a.sha],[digest(path.join(dir,a.id+'.json')),digest(path.join(dir,a.id+'.jpg')),digest(path.join(dir,a.id+'.v21.json'))]);eq(media(path.join(dir,a.id+'.jpg'),'mjpeg').slice(0,2),vp);}
     eq(o.fixture,sha(control?c.counterfactual:c.paid));eq(digest(path.join(dir,'inspect.v21.json')),o.fixture);
     const before=ledger(pre,e.id),after=ledger(post,e.id);eq(x.s,x.s2);eq(x.s,z.pre);eq(x.rule?.aspect??0,control?0:e.aspect);eq(z.pre.trusted,'ready');eq(z.post.trusted,'ready');eq(Object.fromEntries(Object.entries(z.pre).filter(([k])=>k!=='trusted')),before);eq(Object.fromEntries(Object.entries(z.post).filter(([k])=>k!=='trusted')),after);
     eq(after.bouts,before.bouts+1);eq(after.used,before.used+1);eq([after.stones,after.essence,after.slots],[before.stones,before.essence,before.slots]);eq([after.original,after.species,after.source,after.aspect,after.life],[e.id,e.species,e.source,control?0:e.aspect,e.life]);
     if(stock===null)stock=z.roster;else eq(z.roster,stock,'enemy lineup changed with device or original');assert(stock.length>0);
     eq([r.won,r.ticks],control?e.l:e.w);eq(r.tape,c.tape.filter(a=>a.tick<=r.ticks));eq(z.cursor,r.tape.length);
     assert(!z.absent.ok&&z.absent.objectId==='no-such-object27');if(control)eq([f.ok,f.objectId,f.reason],[false,e.id,'no-sealed-direct-aspect']);else{
       eq([f.ok,f.objectId,f.rule.aspect,f.rule.species,f.releaseCount,f.abilityChargeSpent],[true,e.id,e.aspect,e.species,e.hits,e.cost]);eq(f.contacts.length,e.hits);eq(f.abilityChargeSpent,f.releaseCount*f.rule.chargePerRelease);
       let sum=0;const used=new Set;for(const h of f.contacts){eq([h.objectId,h.phase],[e.id,'hit']);const li=z.log.findIndex((a,i)=>!used.has(i)&&a.tick===h.tick&&a.target===h.target&&a.kind===h.mechanism&&Math.abs(a.actual-h.amount)<1e-8);assert(li>=0,'unmatched real target debit');used.add(li);sum+=z.log[li].actual;}
       assert(Math.abs(sum-f.actualHealthDebited)<1e-6&&Math.abs(sum-e.debit)<1e-6);
       const moves=f.positionWitnesses.filter(w=>w.before.x!==w.after.x||w.before.y!==w.after.y).length;eq(moves,f.displacements);if(k==='frontier-robe'){
         eq(f.displacementRequests,5);eq(moves,negativeWall?5:4,'wall-push has no displacement without a change of coordinates');
       }
     }
     const key=k+'/'+role, deterministic=[z,x,post];if(ref.has(key))eq(deterministic,ref.get(key),'desktop and handheld terminal ledger/tape differ');else ref.set(key,deterministic);
     rows.push({dev,k,role,uid:e.id,source:e.source,life:e.life,floor:e.floor,won:r.won,ticks:r.ticks,hits:f.contacts?.length||0,debit:f.actualHealthDebited||0,charge:f.abilityChargeSpent||0,shoves:[f.displacementRequests||0,f.displacements||0],screenshot:o.steps[1].photo,video:digest(path.join(dir,'continuous.webm')),before:o.steps[0].sha,after:o.steps[1].sha});
    }
   }
 }
 return {source:digest(path.join(root,'sources.json')),inputs:digest(path.join(root,'inputs.json')),rows};
}
export const verifyField27=(root)=>readPair(path.resolve(root),false);
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
 const root=process.argv[2];if(!root)throw Error('Usage: node field-raw.mjs RAW/final-field [--negative-wall]');
 if(process.argv.includes('--negative-wall')){
  readPair(root,false);
  try{readPair(root,true);}catch(e){if(!(e.code==='ERR_ASSERTION'&&e.message.includes('wall-push has no displacement')))throw e;console.error('EXPECTED REJECTION: five pushes are not five witnessed displacements.');process.exitCode=1;}
  if(!process.exitCode)throw Error('false five-push claim accepted');
 } else console.log(JSON.stringify(readPair(root,false)));
}
