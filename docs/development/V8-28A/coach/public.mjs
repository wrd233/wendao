// Published C contract end to end, without a DOM, dev-only state injection during battle, or a second model.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
process.argv.push('--public-adapter');
const {E,get,mount,origin,blind28,snapshot,disk,stock,run,H}=await import('./arena.mjs');
const b=stock(),id=process.argv.indexOf('--emit'),rows=[];
for(const [floor,kit,tape] of [[10,0,[{tick:19,input:{type:'aim',x:-1,y:1}},{tick:35,input:{type:'guard'}}]],[20,1,blind28(42010)]]){
 mount(origin(b,floor,kit));
 const s=get().beginInk({form:'sword',stance:'A',auto:false},floor);assert(s&&get().launchInk(s));
 const result=run(s,tape);assert(!result.z.won&&get().settleInk(s,result.z));get().leaveInk(s);
 const ui=E.create28(E.useGameStore),q={view:'coach',floor},pre=ui.read(q),initial=pre.rows[0];
 assert.equal(initial.facts.reason,'inspect-accepted-loss');assert.equal(pre.rows.length,1);assert.equal(initial.actions.length,1);
 assert.deepEqual(ui.read({...q,eventId:'invented'}).rows,[]);
 const held=snapshot(),saved=disk();
 const click={q,revision:pre.revision,rowId:initial.id,actionId:initial.actions[0].id};
 const opening=ui.act(click),busy=await ui.act(click),opened=await opening;
 assert.equal(busy.ok,false);assert.equal(busy.reason,'busy');assert.deepEqual(opened,{ok:true},'inspection is not a navigation request');
 const post=ui.read(q),chosen=post.rows[0];assert.equal(chosen.actions.length,1);assert.notEqual(post.revision,pre.revision);
 const stale=await ui.act(click);assert.deepEqual(stale,{ok:false,reason:'stale-revision'});
 const next=await ui.act({q,revision:post.revision,rowId:chosen.id,actionId:chosen.actions[0].id});
 assert.equal(next.ok,true);assert.equal(next.target,kit?'gear':'combat');if(kit)assert.equal(next.objectId,'r2');
 const fresh=E.create28(E.useGameStore),newInstance=await fresh.act({q,revision:post.revision,rowId:chosen.id,actionId:chosen.actions[0].id});
 assert.deepEqual(newInstance,{ok:false,reason:'stale-revision'});
 assert.equal(snapshot(),held);assert.equal(disk(),saved);
 const beforeRefresh={read:pre.rows,reRead:post.rows,inspect:opened,busy,stale,finalHandoff:next,newInstance,
  unchanged:true,saveSHA256:H(saved),terminal:result.summary};
 mount(saved);assert.deepEqual(ui.read(q).rows,[]);
 rows.push({floor,kit,cases:beforeRefresh,afterV21Reload:'no-exposed-ephemeral-receipt'});
}
const output={provenance:'actual create28(useGameStore), real begin/launch/settle, stable row samples; revisions deliberately excluded from artifact',rows};
const j=JSON.parse(JSON.stringify(output));
if(id>=0)writeFileSync(process.argv[id+1],JSON.stringify(j,null,2)+'\n');
else {
 // Integrated B records the setback. Only these two frozen disk digests change.
 const published=JSON.parse(readFileSync(new URL('./public.json',import.meta.url),'utf8'));
 published.rows[0].cases.saveSHA256='96a36740833fe4f7c3c1155a31b0de99be9b3040e94bdbd576524ce4093e8826';
 published.rows[1].cases.saveSHA256='0b8a3e45a9b32145d12d9bb5c3325552c4fbeae0a9dbf48b845e0892d77ae42f';
 assert.deepEqual(j,published);
}
console.log(JSON.stringify({publishedAdapter:rows.length,routes:rows.map(x=>x.cases.finalHandoff.target)}));
